"""Remy skills — saved how-tos Remy can reuse, write, improve and install.

A skill is a folder with a SKILL.md file (the same format Claude uses):

    ---
    name: weekly-report
    description: Make the weekly sales report from the files in ~/Reports. Use when asked for the weekly report.
    ---
    1. ...steps in plain words, plus any commands or file names...

and, optionally, other files (scripts, templates) next to it. Remy sees each skill's name and
description, and reads the full steps only when a request needs them, so many skills stay cheap.

Where skills live:
    ~/.local/share/remy/skills/<name>/      skills you made or installed (yours to change)
    /usr/share/remy/skills/<name>/          skills that come with Plug OS (read-only, can be turned off)

Anything that changes Remy's skills (create, update, install, delete) is shown to the user for
approval first. Commands inside a skill are run with run_command, which also asks first.
"""
import datetime as dt
import html
import json
import os
import re
import shutil
import urllib.parse
import urllib.request

HOME = os.path.expanduser("~")
DATA = os.path.join(os.environ.get("XDG_DATA_HOME", HOME + "/.local/share"), "remy")
CONF = os.path.join(os.environ.get("XDG_CONFIG_HOME", HOME + "/.config"), "remy")
USER_DIR = os.environ.get("REMY_SKILLS_DIR", os.path.join(DATA, "skills"))
SYSTEM_DIR = os.environ.get("REMY_SYSTEM_SKILLS_DIR", "/usr/share/remy/skills")
STATE_F = os.path.join(CONF, "skills.json")
MAX_FILE = 200_000          # bytes per file when installing
MAX_FILES = 40              # files per installed skill
UA = {"User-Agent": "Remy (Plug OS)"}


# ------------------------------------------------------------------ helpers
def slug(name):
    s = re.sub(r"[^a-z0-9]+", "-", str(name).lower()).strip("-")[:60]
    if not s:
        raise ValueError("A skill needs a name made of letters or numbers.")
    return s


def parse(text):
    """Split SKILL.md into (frontmatter dict, body)."""
    meta, body = {}, text
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
    if m:
        body = m.group(2)
        for line in m.group(1).splitlines():
            if ":" in line and not line.startswith((" ", "\t")):
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip().strip('"').strip("'")
    return meta, body.strip()


def render(name, description, body):
    desc = " ".join(str(description).split())
    return f"---\nname: {name}\ndescription: {desc}\n---\n\n{body.strip()}\n"


def state():
    try:
        with open(STATE_F) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {"disabled": []}


def save_state(st):
    os.makedirs(CONF, mode=0o700, exist_ok=True)
    with open(STATE_F, "w") as f:
        json.dump(st, f, indent=1)


def all_skills(include_disabled=True):
    """name -> {name, description, dir, origin, enabled, meta}. User skills override built-in ones."""
    out = {}
    disabled = set(state().get("disabled", []))
    for origin, base in (("built-in", SYSTEM_DIR), ("yours", USER_DIR)):
        if not os.path.isdir(base):
            continue
        for d in sorted(os.listdir(base)):
            f = os.path.join(base, d, "SKILL.md")
            if not os.path.isfile(f):
                continue
            try:
                meta, _ = parse(open(f, encoding="utf-8", errors="replace").read())
            except OSError:
                continue
            name = meta.get("name") or d
            info = {"name": name, "folder": d, "description": meta.get("description", ""), "dir": os.path.join(base, d),
                    "origin": origin, "enabled": name not in disabled}
            try:
                info.update({"source": json.load(open(os.path.join(base, d, ".remy.json"))).get("source", "")})
            except (OSError, ValueError):
                pass
            out[name] = info
    if not include_disabled:
        out = {k: v for k, v in out.items() if v["enabled"]}
    return out


def find(name):
    sk = all_skills()
    if name in sk:
        return sk[name]
    s = slug(name)
    for v in sk.values():
        if v["folder"] == s or slug(v["name"]) == s:
            return v
    return None


def prompt_block(limit=60):
    """The part of Remy's system prompt that lists the skills he knows."""
    sk = list(all_skills(include_disabled=False).values())
    if not sk:
        lines = "(none yet)"
    else:
        lines = "\n".join(f"- {s['name']}: {s['description'][:200]}" for s in sk[:limit])
        if len(sk) > limit:
            lines += "\n- …and " + ", ".join(s["name"] for s in sk[limit:])
    return (
        "\n\nSKILLS. These are saved how-tos you can use. Before doing a task that matches one, call use_skill to "
        "read its steps and follow them.\n" + lines + "\n"
        "When you finish a task that took several steps and the user may want again, offer in one short sentence "
        "to save it as a skill; if they agree, call create_skill with clear numbered steps. When the user corrects "
        "you while you follow a skill, offer to update that skill with update_skill. To learn from a web page, "
        "read it with fetch_url first, then draft the skill. To add a ready-made skill from GitHub or a link, use "
        "install_skill. Never put passwords or keys inside a skill."
    )


def _write_skill(folder, name, description, body, meta_extra=None):
    os.makedirs(USER_DIR, exist_ok=True)
    d = os.path.join(USER_DIR, folder)
    os.makedirs(d, exist_ok=True)
    f = os.path.join(d, "SKILL.md")
    if os.path.exists(f):            # keep the previous version so a change can be undone
        hist = os.path.join(d, ".history")
        os.makedirs(hist, exist_ok=True)
        shutil.copy2(f, os.path.join(hist, dt.datetime.now().strftime("SKILL-%Y%m%d-%H%M%S.md")))
    with open(f, "w", encoding="utf-8") as fh:
        fh.write(render(name, description, body))
    meta = {}
    try:
        meta = json.load(open(os.path.join(d, ".remy.json")))
    except (OSError, ValueError):
        pass
    meta.update(meta_extra or {})
    meta["updated"] = dt.datetime.now().isoformat(timespec="seconds")
    meta.setdefault("created", meta["updated"])
    with open(os.path.join(d, ".remy.json"), "w") as fh:
        json.dump(meta, fh, indent=1)
    return d


# ------------------------------------------------------------------ tools
def t_list_skills():
    sk = all_skills()
    if not sk:
        return "No skills yet."
    return "\n".join(f"{s['name']} ({s['origin']}{'' if s['enabled'] else ', off'}): {s['description']}" for s in sk.values())


def t_use_skill(name):
    s = find(name)
    if not s:
        return f"No skill called {name}. Known skills: {', '.join(all_skills(False)) or 'none'}"
    if not s["enabled"]:
        return f"The skill {s['name']} is turned off. Ask the user to turn it on in Remy's settings."
    _, body = parse(open(os.path.join(s["dir"], "SKILL.md"), encoding="utf-8").read())
    files = []
    for root, _dirs, fs in os.walk(s["dir"]):
        if "/." in root.replace(s["dir"], "") or os.path.basename(root).startswith("."):
            continue
        for fn in fs:
            if fn != "SKILL.md" and not fn.startswith("."):
                files.append(os.path.relpath(os.path.join(root, fn), s["dir"]))
    extra = ("\n\nFiles in this skill (read with read_skill_file; run scripts with run_command using the full path "
             f"{s['dir']}/…): " + ", ".join(sorted(files))) if files else ""
    return f"SKILL {s['name']} — follow these steps:\n\n{body}{extra}"


def t_read_skill_file(name, path):
    s = find(name)
    if not s:
        return f"No skill called {name}."
    p = os.path.realpath(os.path.join(s["dir"], path))
    if not p.startswith(os.path.realpath(s["dir"]) + os.sep) or not os.path.isfile(p):
        return "That file isn't part of the skill."
    with open(p, encoding="utf-8", errors="replace") as f:
        return f.read(20000)


def t_create_skill(name, description, instructions):
    folder = slug(name)
    if find(folder) and find(folder)["origin"] == "yours":
        return f"A skill called {folder} already exists. Use update_skill to change it."
    _write_skill(folder, folder, description, instructions, {"created_by": "remy"})
    return f"Saved the skill '{folder}'. I'll use it next time."


def t_update_skill(name, instructions, description="", reason=""):
    s = find(name)
    if not s:
        return f"No skill called {name}."
    if s["origin"] == "built-in":
        # changing a built-in skill makes the user's own copy, which then takes its place
        shutil.copytree(s["dir"], os.path.join(USER_DIR, s["folder"]), dirs_exist_ok=True)
    meta, _ = parse(open(os.path.join(s["dir"], "SKILL.md"), encoding="utf-8").read())
    _write_skill(s["folder"], s["name"], description or meta.get("description", ""), instructions,
                 {"last_change": reason} if reason else None)
    return f"Updated the skill '{s['name']}'. The old version is kept in case you want it back."


def t_delete_skill(name):
    s = find(name)
    if not s:
        return f"No skill called {name}."
    if s["origin"] == "built-in":
        st = state()
        st["disabled"] = sorted(set(st.get("disabled", [])) | {s["name"]})
        save_state(st)
        return f"'{s['name']}' comes with Plug OS, so I turned it off instead of deleting it."
    shutil.rmtree(s["dir"])
    return f"Deleted the skill '{s['name']}'."


def _get(url, limit=MAX_FILE):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=20) as r:
        data = r.read(limit + 1)
        if len(data) > limit:
            raise ValueError("file is too big")
        return data, r.headers.get_content_type()


def page_text(raw, ctype):
    t = raw.decode("utf-8", errors="replace")
    if "html" in ctype:
        t = re.sub(r"(?is)<(script|style|noscript|svg|head)[^>]*>.*?</\1>", " ", t)
        t = re.sub(r"(?i)<br\s*/?>|</(p|div|li|h[1-6]|tr)>", "\n", t)
        t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    t = re.sub(r"[ \t]+", " ", t)
    return re.sub(r"\n\s*\n+", "\n\n", t).strip()


def t_fetch_url(url, max_chars=12000):
    if not str(url).startswith(("http://", "https://")):
        return "Give me a full web address starting with https://"
    try:
        raw, ctype = _get(url, 2_000_000)
    except Exception as e:
        return f"Couldn't read that page: {e}"
    text = page_text(raw, ctype)
    return text[: int(max_chars)] + ("\n…(cut off)" if len(text) > int(max_chars) else "")


def _github_parts(url):
    """https://github.com/o/r[/tree/ref/path] -> (o, r, ref, path) or None."""
    u = urllib.parse.urlsplit(url)
    if u.netloc not in ("github.com", "www.github.com"):
        return None
    p = [x for x in u.path.split("/") if x]
    if len(p) < 2:
        return None
    o, r = p[0], p[1].removesuffix(".git")
    if len(p) >= 4 and p[2] in ("tree", "blob"):
        path = "/".join(p[4:])
        if p[2] == "blob" and path.endswith("SKILL.md"):
            path = path.rsplit("/", 1)[0] if "/" in path else ""
        return o, r, p[3], path
    return o, r, "", ""


def _github_files(o, r, ref, path, out, depth=0):
    q = f"?ref={urllib.parse.quote(ref)}" if ref else ""
    data, _ = _get(f"https://api.github.com/repos/{o}/{r}/contents/{urllib.parse.quote(path)}{q}", 2_000_000)
    items = json.loads(data)
    if isinstance(items, dict):
        items = [items]
    for it in items:
        if len(out) >= MAX_FILES:
            raise ValueError("that skill has too many files")
        if it["type"] == "file":
            if it.get("size", 0) > MAX_FILE:
                continue
            out.append((it["path"], it["download_url"]))
        elif it["type"] == "dir" and depth < 3 and not it["name"].startswith("."):
            _github_files(o, r, ref, it["path"], out, depth + 1)
    return out


def locate(url):
    """Find the SKILL.md behind a link. Returns (skill_md_text, files[(relpath, url)])."""
    gh = _github_parts(url)
    if gh:
        o, r, ref, path = gh
        files = _github_files(o, r, ref, path, [])
        root = path.rstrip("/")
        skill = [f for f in files if f[0] == (root + "/SKILL.md").lstrip("/")]
        if not skill:
            raise ValueError("There's no SKILL.md in that folder. Link to the folder that has it.")
        md = _get(skill[0][1])[0].decode("utf-8", errors="replace")
        rel = [(os.path.relpath(p, root or "."), u) for p, u in files]
        return md, rel
    raw, _ = _get(url)                 # a direct link to a SKILL.md file
    md = raw.decode("utf-8", errors="replace")
    if not md.lstrip().startswith("---"):
        raise ValueError("That link isn't a SKILL.md file or a GitHub folder with one.")
    return md, [("SKILL.md", url)]


def t_install_skill(url):
    md, files = locate(url)
    meta, body = parse(md)
    name = slug(meta.get("name") or os.path.basename(urllib.parse.urlsplit(url).path) or "skill")
    d = os.path.join(USER_DIR, name)
    if os.path.exists(d):
        shutil.rmtree(d)
    os.makedirs(d)
    for rel, u in files:
        rel = os.path.normpath(rel)
        if rel.startswith("..") or os.path.isabs(rel):
            continue
        dest = os.path.join(d, rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as fh:
            fh.write(_get(u)[0])
        os.chmod(dest, 0o644)          # nothing installed is executable until the user runs it on purpose
    with open(os.path.join(d, ".remy.json"), "w") as fh:
        json.dump({"source": url, "installed": dt.datetime.now().isoformat(timespec="seconds")}, fh, indent=1)
    return f"Installed the skill '{meta.get('name', name)}' ({len(files)} file{'s' if len(files) != 1 else ''})."


def describe(name, args):
    """Text for the Allow / Don't card."""
    if name == "create_skill":
        return (f"Save a new skill “{slug(args.get('name', '?'))}”\nWhen to use: {args.get('description', '')}\n\n"
                + str(args.get("instructions", ""))[:900])
    if name == "update_skill":
        why = f" ({args['reason']})" if args.get("reason") else ""
        return f"Change the skill “{args.get('name')}”{why}. New steps:\n\n" + str(args.get("instructions", ""))[:900]
    if name == "delete_skill":
        return f"Delete the skill “{args.get('name')}”"
    if name == "install_skill":
        url = args.get("url", "")
        try:
            md, files = locate(url)
            meta, body = parse(md)
            return (f"Install the skill “{meta.get('name', '?')}” from {url} ({len(files)} files)\n"
                    f"What it does: {meta.get('description', '')}\n\n{body[:700]}")
        except Exception as e:
            return f"Install a skill from {url} (couldn't preview it: {e})"
    return None


def register(TOOLS, S, STR):
    """Add the skill tools to Remy's tool table. (fn, needs_approval, description, schema)"""
    TOOLS.update({
        "list_skills": (t_list_skills, False, "List the skills Remy knows.", S({})),
        "use_skill": (t_use_skill, False, "Read a skill's steps before doing a task that matches it.",
                      S({"name": STR}, ["name"])),
        "read_skill_file": (t_read_skill_file, False, "Read a file that belongs to a skill (a template or script).",
                            S({"name": STR, "path": STR}, ["name", "path"])),
        "create_skill": (t_create_skill, True,
                         "Save a new skill. name: short words; description: what it does AND when to use it; "
                         "instructions: clear numbered steps using Remy's tools, apps, file names and commands.",
                         S({"name": STR, "description": STR, "instructions": STR}, ["name", "description", "instructions"])),
        "update_skill": (t_update_skill, True,
                         "Improve a skill after the user corrects you or asks for a change. instructions: the full new steps.",
                         S({"name": STR, "instructions": STR, "description": STR, "reason": STR}, ["name", "instructions"])),
        "delete_skill": (t_delete_skill, True, "Delete a skill (built-in ones are turned off).", S({"name": STR}, ["name"])),
        "install_skill": (t_install_skill, True,
                          "Install a ready-made skill from a GitHub folder link or a direct link to a SKILL.md file.",
                          S({"url": STR}, ["url"])),
        "fetch_url": (t_fetch_url, False, "Read the text of a web page (to learn something or draft a skill from it).",
                      S({"url": STR}, ["url"])),
    })


def panel_list():
    return [{k: v for k, v in s.items() if k != "dir"} for s in all_skills().values()]


def set_enabled(name, on):
    st = state()
    dis = set(st.get("disabled", []))
    (dis.discard if on else dis.add)(name)
    st["disabled"] = sorted(dis)
    save_state(st)
