#!/usr/bin/python3
"""Remy — the Plug OS assistant service (one per user).

Thinks with a local model through Ollama (default qwen3:4b) and, when allowed, with a cloud
model through OpenRouter. Controls the desktop through a small set of tools, asks before
anything risky, runs plain-English automations, and handles voice through voice.py.

Standard library only. Listens on 127.0.0.1:(20000 + uid) and requires the token stored in
~/.config/remy/endpoint (readable only by this user).
"""
import datetime as dt
import glob
import http.server
import json
import os
import re
import secrets
import shlex
import shutil
import signal
import subprocess
import threading
import time
import traceback
import urllib.error
import urllib.request
import uuid

HOME = os.path.expanduser("~")
CONF = os.path.join(os.environ.get("XDG_CONFIG_HOME", HOME + "/.config"), "remy")
DATA = os.path.join(os.environ.get("XDG_DATA_HOME", HOME + "/.local/share"), "remy")
os.makedirs(CONF, mode=0o700, exist_ok=True)
os.makedirs(DATA, mode=0o700, exist_ok=True)
SETTINGS_F = os.path.join(CONF, "settings.json")
SECRETS_F = os.path.join(CONF, "secrets.json")
AUTOS_F = os.path.join(CONF, "automations.json")
ENDPOINT_F = os.path.join(CONF, "endpoint")
LOG_F = os.path.join(DATA, "remy.log")

OLLAMA = os.environ.get("REMY_OLLAMA", "http://127.0.0.1:11434")
OPENROUTER = os.environ.get("REMY_OPENROUTER", "https://openrouter.ai/api/v1")
NVIDIA = os.environ.get("REMY_NVIDIA", "https://integrate.api.nvidia.com/v1")
GPU_CONF = os.path.join(os.environ.get("XDG_CONFIG_HOME", HOME + "/.config"), "plug-gpu")
VOICE_PY = os.environ.get("REMY_VOICE", "/usr/lib/remy/venv/bin/python3")
VOICE_SCRIPT = os.environ.get("REMY_VOICE_SCRIPT", "/usr/lib/remy/voice.py")
SYSTEM_MODEL_F = "/etc/remy/model"

DEFAULTS = {
    "mode": "auto",                     # auto | local | cloud
    "local_model": "qwen3:4b",
    "cloud_model": "openrouter/auto",
    "nvidia_model": "mistralai/mistral-large-4-1t-a52b",   # any build.nvidia.com model with tool calling
    "gpu_model": "",                    # empty = the biggest model on the connected GPU
    "voice_reply": True,
}
LOCK = threading.RLock()


def log(*a):
    line = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S ") + " ".join(str(x) for x in a)
    print(line, flush=True)
    try:
        with open(LOG_F, "a") as f:
            f.write(line + "\n")
    except OSError:
        pass


def jload(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def jsave(path, obj, private=False):
    tmp = path + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600 if private else 0o644)
    with os.fdopen(fd, "w") as f:
        json.dump(obj, f, indent=2)
    os.replace(tmp, path)


def settings():
    s = dict(DEFAULTS)
    try:
        sysmodel = open(SYSTEM_MODEL_F).read().strip()
        if sysmodel:
            s["local_model"] = sysmodel
    except OSError:
        pass
    s.update(jload(SETTINGS_F, {}))
    return s


def cloud_key():
    """True-ish when any cloud brain is configured (kept for old callers)."""
    sec = jload(SECRETS_F, {})
    return sec.get("nvidia_key", "") or sec.get("openrouter_key", "")


def cloud_providers(s=None):
    """Cloud brains in the order Remy tries them: NVIDIA's free tier first, then OpenRouter."""
    s = s or settings()
    sec = jload(SECRETS_F, {})
    out = []
    if sec.get("nvidia_key"):
        out.append({"name": "NVIDIA", "base": NVIDIA, "key": sec["nvidia_key"], "model": s["nvidia_model"], "headers": {}})
    if sec.get("openrouter_key"):
        out.append({"name": "OpenRouter", "base": OPENROUTER, "key": sec["openrouter_key"], "model": s["cloud_model"],
                    "headers": {"HTTP-Referer": "https://github.com/Vcarey7/plug-os", "X-Title": "Remy (Plug OS)"}})
    return out


# ------------------------------------------------------------------ desktop helpers
def run(cmd, timeout=15, check=False):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        if check and p.returncode != 0:
            raise RuntimeError((p.stderr or p.stdout or "failed").strip()[:300])
        return p.returncode, (p.stdout or "").strip(), (p.stderr or "").strip()
    except FileNotFoundError:
        raise RuntimeError(f"{cmd[0]} is not installed")
    except subprocess.TimeoutExpired:
        raise RuntimeError(f"{cmd[0]} timed out")


def spawn(cmd):
    """Start a program that should outlive Remy (own process group, no output)."""
    subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     stdin=subprocess.DEVNULL, start_new_session=True)


def app_dirs():
    dirs = [os.path.join(os.environ.get("XDG_DATA_HOME", HOME + "/.local/share"), "applications")]
    for d in os.environ.get("XDG_DATA_DIRS", "/usr/local/share:/usr/share").split(":"):
        dirs.append(os.path.join(d, "applications"))
    for d in ("/var/lib/flatpak/exports/share/applications", HOME + "/.local/share/flatpak/exports/share/applications"):
        if d not in dirs:
            dirs.append(d)
    return dirs


def list_apps():
    apps = {}
    for d in app_dirs():
        for path in glob.glob(os.path.join(d, "*.desktop")):
            did = os.path.basename(path)
            if did in apps:
                continue
            info = {"id": did, "path": path, "name": "", "generic": "", "keywords": "", "hidden": False}
            try:
                section = None
                for line in open(path, encoding="utf-8", errors="ignore"):
                    line = line.strip()
                    if line.startswith("["):
                        section = line
                        continue
                    if section != "[Desktop Entry]" or "=" not in line:
                        continue
                    k, v = line.split("=", 1)
                    if k == "Name":
                        info["name"] = v
                    elif k == "GenericName":
                        info["generic"] = v
                    elif k == "Keywords":
                        info["keywords"] = v
                    elif k in ("NoDisplay", "Hidden") and v.lower() == "true":
                        info["hidden"] = True
                    elif k == "Type" and v != "Application":
                        info["hidden"] = True
            except OSError:
                continue
            apps[did] = info
    return [a for a in apps.values() if not a["hidden"] and a["name"]]


def find_app(query):
    q = query.lower().strip()
    best, score = None, 0
    for a in list_apps():
        name = a["name"].lower()
        hay = " ".join([name, a["generic"].lower(), a["keywords"].lower(), a["id"].lower()])
        s = 0
        if q == name:
            s = 100
        elif name.startswith(q):
            s = 80
        elif q in name:
            s = 60
        elif all(w in hay for w in q.split()):
            s = 40
        if s > score:
            best, score = a, s
    return best


def workspace_names():
    names = {}
    for f in (HOME + "/.config/kwinrc", "/etc/xdg/kwinrc"):
        try:
            sect = None
            for line in open(f):
                line = line.strip()
                if line.startswith("["):
                    sect = line
                elif sect == "[Desktops]" and line.startswith("Name_") and "=" in line:
                    k, v = line.split("=", 1)
                    names.setdefault(int(k[5:]), v)
        except (OSError, ValueError):
            pass
    return names


# ------------------------------------------------------------------ tools
def t_open_app(name):
    a = find_app(name)
    if not a:
        return f"No app matching '{name}' is installed. It may be available in the Plug Store."
    app_id = a["id"][:-8]
    if shutil.which("gtk-launch"):
        spawn(["gtk-launch", app_id])
    elif shutil.which("kioclient"):
        spawn(["kioclient", "exec", a["path"]])
    else:
        spawn(["gio", "launch", a["path"]])
    return f"Opened {a['name']}."


def t_open_url(url):
    if not re.match(r"^(https?://|mailto:)", url):
        url = "https://" + url
    spawn(["xdg-open", url])
    return f"Opened {url}."


def t_open_path(path):
    p = os.path.expanduser(path)
    if not os.path.exists(p):
        return f"{path} does not exist."
    spawn(["xdg-open", p])
    return f"Opened {p}."


def t_find_files(query, limit=15):
    q = query.lower()
    found, start = [], time.time()
    for root, dirs, files in os.walk(HOME):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("node_modules", "__pycache__")]
        for n in files + dirs:
            if q in n.lower():
                found.append(os.path.join(root, n))
                if len(found) >= limit:
                    return {"matches": found}
        if time.time() - start > 4:
            break
    return {"matches": found} if found else f"No files or folders named like '{query}' in your home folder."


def t_switch_workspace(workspace):
    names = workspace_names()
    n = None
    if str(workspace).strip().isdigit():
        n = int(workspace)
    else:
        for i, nm in names.items():
            if nm.lower() == str(workspace).lower().strip():
                n = i
    if not n:
        return f"No workspace called '{workspace}'. Workspaces: " + ", ".join(names.get(i, str(i)) for i in sorted(names))
    run(["busctl", "--user", "call", "org.kde.KWin", "/KWin", "org.kde.KWin", "setCurrentDesktop", "i", str(n)], check=True)
    return f"Switched to {names.get(n, n)}."


def t_set_volume(percent=None, change=None, mute=None):
    sink = "@DEFAULT_AUDIO_SINK@"
    if mute is not None:
        run(["wpctl", "set-mute", sink, "1" if mute else "0"], check=True)
    if percent is not None:
        run(["wpctl", "set-volume", "-l", "1.0", sink, f"{max(0, min(100, int(percent)))}%"], check=True)
    if change is not None:
        c = int(change)
        run(["wpctl", "set-volume", "-l", "1.0", sink, f"{abs(c)}%{'+' if c >= 0 else '-'}"], check=True)
    _, out, _ = run(["wpctl", "get-volume", sink])
    return out or "Volume changed."


def t_set_brightness(percent):
    pct = max(5, min(100, int(percent)))
    if shutil.which("brightnessctl"):
        run(["brightnessctl", "set", f"{pct}%"], check=True)
        return f"Brightness set to {pct}%."
    # Plasma 6 screen brightness service
    code, out, err = run(["busctl", "--user", "call", "org.kde.ScreenBrightness", "/org/kde/ScreenBrightness",
                          "org.kde.ScreenBrightness", "SetBrightness", "iu", str(pct * 100), "0"])
    if code != 0:
        return "This screen's brightness can't be changed from software (common on desktops and VMs)."
    return f"Brightness set to {pct}%."


def t_take_screenshot():
    d = os.path.join(HOME, "Pictures", "Screenshots")
    os.makedirs(d, exist_ok=True)
    f = os.path.join(d, "remy-" + dt.datetime.now().strftime("%Y%m%d-%H%M%S") + ".png")
    run(["spectacle", "-b", "-n", "-f", "-o", f], timeout=20, check=True)
    return f"Saved a screenshot to {f}."


def t_media(action):
    if not shutil.which("playerctl"):
        return "Media control needs playerctl, which isn't installed."
    run(["playerctl", {"play_pause": "play-pause", "next": "next", "previous": "previous", "stop": "stop"}.get(action, "play-pause")])
    return f"Media: {action}."


def t_system_info():
    info = {}
    try:
        info["uptime_hours"] = round(float(open("/proc/uptime").read().split()[0]) / 3600, 1)
    except OSError:
        pass
    for b in glob.glob("/sys/class/power_supply/BAT*"):
        try:
            info["battery_percent"] = int(open(b + "/capacity").read())
            info["battery_status"] = open(b + "/status").read().strip()
        except OSError:
            pass
    du = shutil.disk_usage(HOME)
    info["disk_free_gb"] = round(du.free / 1e9, 1)
    info["disk_total_gb"] = round(du.total / 1e9, 1)
    try:
        mem = dict(l.split(":", 1) for l in open("/proc/meminfo"))
        info["memory_free_gb"] = round(int(mem["MemAvailable"].split()[0]) / 1e6, 1)
    except (OSError, KeyError, ValueError):
        pass
    info["time"] = dt.datetime.now().strftime("%A %d %B %Y, %H:%M")
    return info


def t_lock_screen():
    run(["loginctl", "lock-session"])
    return "Locked the screen."


def t_notify(message, title="Remy", urgent=False):
    # Urgent notifications stay on screen until dismissed (used for reminders).
    run(["notify-send", "-a", "Remy", "-i", "remy"] + (["-u", "critical"] if urgent else []) + [title, message])
    return "Notification shown."


def t_run_command(command):
    code, out, err = run(["bash", "-lc", command], timeout=60)
    text = (out + ("\n" + err if err else "")).strip()
    return {"exit_code": code, "output": text[-3000:]}


def t_create_automation(name, schedule, steps):
    autos = jload(AUTOS_F, [])
    a = {"id": uuid.uuid4().hex[:8], "name": name, "schedule": schedule, "steps": steps,
         "enabled": True, "created": dt.datetime.now().isoformat(timespec="seconds"), "last_run": None}
    if schedule.get("type") == "once" and schedule.get("in_minutes") is not None and not schedule.get("at"):
        a["schedule"]["at"] = (dt.datetime.now() + dt.timedelta(minutes=float(schedule["in_minutes"]))).isoformat(timespec="seconds")
    autos.append(a)
    jsave(AUTOS_F, autos)
    return f"Saved automation '{name}' ({describe_schedule(a['schedule'])})."


def t_list_automations():
    autos = jload(AUTOS_F, [])
    if not autos:
        return "No automations yet."
    return [{"id": a["id"], "name": a["name"], "when": describe_schedule(a["schedule"]), "enabled": a["enabled"]} for a in autos]


def t_delete_automation(id):
    autos = jload(AUTOS_F, [])
    keep = [a for a in autos if a["id"] != id and a["name"].lower() != str(id).lower()]
    if len(keep) == len(autos):
        return f"No automation '{id}'."
    jsave(AUTOS_F, keep)
    return "Deleted."


def S(props, req=()):
    return {"type": "object", "properties": props, "required": list(req)}


STR = {"type": "string"}
TOOLS = {
    "open_app": (t_open_app, False, "Open an installed app by name, e.g. 'Plug Office', 'Firefox', 'Steam', 'Files'.",
                 S({"name": STR}, ["name"])),
    "open_url": (t_open_url, False, "Open a website in the default browser.", S({"url": STR}, ["url"])),
    "open_path": (t_open_path, False, "Open a file or folder (path may start with ~).", S({"path": STR}, ["path"])),
    "find_files": (t_find_files, False, "Find files or folders in the user's home folder whose name contains the text.",
                   S({"query": STR, "limit": {"type": "integer"}}, ["query"])),
    "switch_workspace": (t_switch_workspace, False, "Switch to a workspace by name (Home, Work, Create, Play) or number.",
                         S({"workspace": STR}, ["workspace"])),
    "set_volume": (t_set_volume, False, "Set volume to a percent, change it by a signed amount, or mute/unmute.",
                   S({"percent": {"type": "integer"}, "change": {"type": "integer"}, "mute": {"type": "boolean"}})),
    "set_brightness": (t_set_brightness, False, "Set screen brightness percent.", S({"percent": {"type": "integer"}}, ["percent"])),
    "take_screenshot": (t_take_screenshot, False, "Take a screenshot of the whole screen.", S({})),
    "media": (t_media, False, "Control music/video players.",
              S({"action": {"type": "string", "enum": ["play_pause", "next", "previous", "stop"]}}, ["action"])),
    "system_info": (t_system_info, False, "Battery, disk space, memory, uptime and the current date/time.", S({})),
    "lock_screen": (t_lock_screen, False, "Lock the screen.", S({})),
    "notify": (t_notify, False, "Show a desktop notification.", S({"message": STR, "title": STR}, ["message"])),
    "run_command": (t_run_command, True, "Run a shell command. Only when no other tool fits. The user must approve it.",
                    S({"command": STR}, ["command"])),
    "create_automation": (t_create_automation, True,
                          "Save an automation. schedule: {type: once|daily|weekdays|weekly|interval|login, time:'HH:MM', "
                          "days:['mon',...], every_minutes:N, in_minutes:N, at:'YYYY-MM-DDTHH:MM'}. steps: list of "
                          "{tool: <tool name>, args: {...}} using the other tools (e.g. open_app, notify, switch_workspace). "
                          "For a reminder use type once + in_minutes and a notify step.",
                          S({"name": STR, "schedule": {"type": "object"}, "steps": {"type": "array", "items": {"type": "object"}}},
                            ["name", "schedule", "steps"])),
    "list_automations": (t_list_automations, False, "List saved automations.", S({})),
    "delete_automation": (t_delete_automation, True, "Delete an automation by id or name.", S({"id": STR}, ["id"])),
}


import sys as _sys
_sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skills  # noqa: E402  (Remy's skills: create, use, learn, install)
skills.register(TOOLS, S, STR)


def tool_specs():
    return [{"type": "function", "function": {"name": n, "description": d, "parameters": p}}
            for n, (_, _, d, p) in TOOLS.items()]


def call_tool(name, args):
    if name not in TOOLS:
        return f"Unknown tool {name}."
    fn = TOOLS[name][0]
    try:
        res = fn(**(args or {}))
    except TypeError as e:
        res = f"Bad arguments for {name}: {e}"
    except Exception as e:  # tool failures go back to the model as text
        res = f"{name} failed: {e}"
    return res if isinstance(res, str) else json.dumps(res)


def describe_call(name, args):
    d = skills.describe(name, args)
    if d:
        return d
    if name == "run_command":
        return "Run this command:\n" + args.get("command", "")
    if name == "create_automation":
        steps = "; ".join(f"{s.get('tool')} {json.dumps(s.get('args', {}), ensure_ascii=False)}" for s in args.get("steps", []))
        return f"Save automation “{args.get('name')}” — {describe_schedule(args.get('schedule', {}))}: {steps}"
    if name == "delete_automation":
        return f"Delete automation {args.get('id')}"
    return f"{name} {json.dumps(args, ensure_ascii=False)}"


# ------------------------------------------------------------------ brains
SYSTEM_PROMPT = """You are Remy, the assistant built into Plug OS (a Linux desktop by Digital Plug Co.).
Be brief and friendly; answer in one to three sentences unless asked for more.
Use the tools to act on the computer instead of explaining how. Workspaces are {ws}.
Apps include Plug Office (documents, spreadsheets, slides), Firefox, Chrome, Edge, Files, Plug Store, Steam, Settings, Terminal.
Never invent results: if a tool says something failed, say so plainly.
Today is {now}."""


def http_json(url, body, headers=None, timeout=300):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def local_ready(model):
    try:
        with urllib.request.urlopen(OLLAMA + "/api/tags", timeout=3) as r:
            tags = json.loads(r.read().decode()).get("models", [])
        names = {t.get("name") for t in tags} | {t.get("model") for t in tags}
        return model in names or (model + ":latest") in names
    except Exception:
        return False


# ------------------------------------------------------------------ your GPU (Plug GPU bridge)
def gpu_bridge():
    try:
        return open(os.path.join(GPU_CONF, "endpoint")).read().strip()
    except OSError:
        return f"http://127.0.0.1:{30000 + (os.getuid() % 20000)}"


def gpu_connected():
    return os.path.exists(os.path.join(GPU_CONF, "connection.json"))


def gpu_model(s=None):
    """The model Remy uses on the GPU, or '' when no GPU is connected or it can't be reached."""
    if not gpu_connected():
        return ""
    s = s or settings()
    try:
        with urllib.request.urlopen(gpu_bridge() + "/api/tags", timeout=4) as r:
            tags = json.loads(r.read().decode()).get("models", [])
    except Exception:
        return ""
    names = [t.get("name") for t in tags if t.get("name")]
    if s.get("gpu_model") in names:
        return s["gpu_model"]
    # the largest model is usually the smartest one the GPU was set up for
    tags = sorted(tags, key=lambda t: t.get("size", 0), reverse=True)
    return tags[0]["name"] if tags else ""


def save_gpu_code(code):
    import base64
    code = (code or "").strip()
    if not code:
        try:
            os.remove(os.path.join(GPU_CONF, "connection.json"))
        except FileNotFoundError:
            pass
        return
    if not code.startswith("plug-gpu:"):
        raise ValueError("That isn't a Plug GPU code. It should start with plug-gpu:")
    raw = code[len("plug-gpu:"):]
    c = json.loads(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)))
    if not str(c.get("url", "")).startswith(("http://", "https://")) or not c.get("token"):
        raise ValueError("That GPU code is incomplete. Copy the whole line from the GPU server.")
    os.makedirs(GPU_CONF, mode=0o700, exist_ok=True)
    fd = os.open(os.path.join(GPU_CONF, "connection.json"), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump({"url": c["url"].rstrip("/"), "token": c["token"]}, f)


def local_options():
    """On machines without a GPU, leave one CPU core for the desktop so it never freezes while
    Remy thinks, and use a smaller context so the prompt is read faster."""
    opts = {"num_ctx": 8192}
    try:
        gpu = "OLLAMA_VULKAN=1" in open("/run/plug-os/ollama.env").read()
    except OSError:
        gpu = False
    if not gpu:
        opts["num_ctx"] = 4096
        opts["num_thread"] = max(1, (os.cpu_count() or 2) - 1)
    return opts


def ask_local(model, messages, base=None, options=None):
    msgs = []
    for m in messages:
        m2 = {k: v for k, v in m.items() if k in ("role", "content", "tool_calls")}
        if m2.get("tool_calls"):
            m2["tool_calls"] = [{"function": {"name": c["name"], "arguments": c["args"]}} for c in m2["tool_calls"]]
        msgs.append(m2)
    r = http_json((base or OLLAMA) + "/api/chat", {"model": model, "messages": msgs, "tools": tool_specs(),
                                                   "stream": False, "think": False, "keep_alive": "30m",
                                                   "options": options or local_options()}, timeout=900)
    msg = r.get("message", {})
    calls = [{"id": uuid.uuid4().hex[:8], "name": c["function"]["name"],
              "args": c["function"].get("arguments") or {}} for c in (msg.get("tool_calls") or [])]
    text = re.sub(r"<think>.*?</think>", "", msg.get("content") or "", flags=re.S).strip()
    return text, calls


def ask_cloud_any(messages, s=None):
    """Try each configured cloud brain; move on when one is rate-limited, out of credit or down."""
    last = None
    for p in cloud_providers(s):
        try:
            text, calls = ask_cloud(p["model"], messages, p["key"], p["base"], p["headers"])
            return text, calls, p["name"]
        except urllib.error.HTTPError as e:
            last = e
            log("cloud brain", p["name"], "error", e.code)
            if e.code in (401, 402, 403, 404, 408, 429) or e.code >= 500:
                continue
            raise
        except (urllib.error.URLError, TimeoutError) as e:
            last = e
            log("cloud brain", p["name"], "unreachable", repr(e))
    if last:
        raise last
    raise RuntimeError("no cloud brain is set up")


def ask_cloud(model, messages, key, base=OPENROUTER, extra_headers=None):
    msgs = []
    for m in messages:
        if m["role"] == "tool":
            msgs.append({"role": "tool", "tool_call_id": m["tool_call_id"], "content": m["content"]})
        elif m.get("tool_calls"):
            msgs.append({"role": "assistant", "content": m.get("content") or "",
                         "tool_calls": [{"id": c["id"], "type": "function",
                                         "function": {"name": c["name"], "arguments": json.dumps(c["args"])}}
                                        for c in m["tool_calls"]]})
        else:
            msgs.append({"role": m["role"], "content": m["content"]})
    r = http_json(base + "/chat/completions", {"model": model, "messages": msgs, "tools": tool_specs(),
                                               "max_tokens": 2048},
                  headers={"Authorization": "Bearer " + key, **(extra_headers or {})}, timeout=180)
    msg = r["choices"][0]["message"]
    calls = []
    for c in msg.get("tool_calls") or []:
        try:
            args = json.loads(c["function"].get("arguments") or "{}")
        except ValueError:
            args = {}
        calls.append({"id": c.get("id") or uuid.uuid4().hex[:8], "name": c["function"]["name"], "args": args})
    return (msg.get("content") or "").strip(), calls


HEAVY = re.compile(r"\b(research|essay|write (me )?a|business plan|analy[sz]e|summari[sz]e this|explain in detail|think hard)\b", re.I)


def pick_brain(text, mode):
    s = settings()
    if mode in ("auto", "gpu"):
        gm = gpu_model(s)
        if gm:
            return "gpu", dict(s, gpu_model=gm)
        if mode == "gpu":
            return "none", s
    key = cloud_key()
    local_ok = local_ready(s["local_model"])
    if mode == "cloud":
        return ("cloud" if key else "none"), s
    if mode == "local":
        return ("local" if local_ok else "none"), s
    if key and (len(text) > 600 or HEAVY.search(text) or not local_ok):
        return "cloud", s
    return ("local" if local_ok else "none"), s


# ------------------------------------------------------------------ conversation
class Conversation:
    def __init__(self):
        self.messages = []
        self.pending = None   # {"call":..., "brain":..., "settings":...}

    def system(self):
        ws = workspace_names()
        wtxt = ", ".join(ws[i] for i in sorted(ws)) or "Home, Work, Create, Play"
        return {"role": "system", "content": SYSTEM_PROMPT.format(ws=wtxt, now=dt.datetime.now().strftime("%A %d %B %Y %H:%M"))
                + skills.prompt_block()}

    def trim(self):
        self.messages = self.messages[-24:]
        while self.messages and self.messages[0]["role"] == "tool":
            self.messages.pop(0)

    def say(self, text, mode=None):
        with LOCK:
            if self.pending:
                return {"reply": "Please answer the pending request first (Allow or Don't).", "pending": self.pending_view()}
            mode = mode or settings()["mode"]
            brain, s = pick_brain(text, mode)
            if brain == "none":
                return {"reply": self.no_brain_message(mode, s), "used": "none"}
            self.messages.append({"role": "user", "content": text})
            return self.loop(brain, s)

    def no_brain_message(self, mode, s):
        if mode == "gpu":
            return ("GPU mode needs a connected GPU server that's switched on. Paste your GPU code in Remy's settings, "
                    "or check the server is running.")
        if mode == "cloud":
            return "Cloud mode needs a cloud brain. Add a free NVIDIA key or an OpenRouter key in Remy's settings (the gear)."
        return (f"My on-device brain ({s['local_model']}) is still downloading or the AI service isn't running yet. "
                "Try again in a few minutes, or add a free NVIDIA key in settings to use the cloud meanwhile.")

    def loop(self, brain, s, rounds=0):
        actions = []
        while rounds < 6:
            rounds += 1
            try:
                if brain == "gpu":
                    if not s.get("gpu_model") or s["gpu_model"] == settings().get("gpu_model") == "":
                        s = dict(s, gpu_model=gpu_model(s))
                    text, calls = ask_local(s["gpu_model"], [self.system()] + self.messages,
                                            base=gpu_bridge(), options={"num_ctx": 16384})
                elif brain == "local":
                    text, calls = ask_local(s["local_model"], [self.system()] + self.messages)
                else:
                    text, calls, provider = ask_cloud_any([self.system()] + self.messages, s)
                    s = dict(s, provider=provider)
            except urllib.error.HTTPError as e:
                detail = e.read().decode(errors="ignore")[:200]
                self.messages.pop() if self.messages and self.messages[-1]["role"] == "user" else None
                return {"reply": f"The {brain} brain returned an error ({e.code}). {detail}", "used": brain}
            except Exception as e:
                log("brain error", brain, repr(e))
                return {"reply": f"I couldn't reach my {brain} brain: {e}", "used": brain}
            if not calls:
                self.messages.append({"role": "assistant", "content": text})
                self.trim()
                return {"reply": text or "Done.", "used": brain, "actions": actions}
            self.messages.append({"role": "assistant", "content": text, "tool_calls": calls})
            for i, c in enumerate(calls):
                if TOOLS.get(c["name"], (None, False))[1]:
                    # stop and ask; remaining calls in this turn are dropped
                    self.pending = {"id": uuid.uuid4().hex[:8], "call": c, "brain": brain, "rounds": rounds}
                    self.messages[-1]["tool_calls"] = calls[:i + 1]
                    return {"reply": text, "used": brain, "actions": actions, "pending": self.pending_view()}
                result = call_tool(c["name"], c["args"])
                actions.append({"tool": c["name"], "args": c["args"], "result": result[:300]})
                log("tool", c["name"], json.dumps(c["args"]), "->", result[:200])
                self.messages.append({"role": "tool", "tool_call_id": c["id"], "name": c["name"], "content": result})
        self.trim()
        return {"reply": "I stopped after several steps; tell me what to do next.", "used": brain, "actions": actions}

    def pending_view(self):
        if not self.pending:
            return None
        c = self.pending["call"]
        return {"id": self.pending["id"], "tool": c["name"], "description": describe_call(c["name"], c["args"])}

    def confirm(self, pid, approve):
        with LOCK:
            if not self.pending or self.pending["id"] != pid:
                return {"reply": "Nothing is waiting for approval."}
            p, self.pending = self.pending, None
            c = p["call"]
            if approve:
                result = call_tool(c["name"], c["args"])
                log("approved tool", c["name"], json.dumps(c["args"]), "->", result[:200])
            else:
                result = "The user declined. Do not retry; ask what they want instead."
            self.messages.append({"role": "tool", "tool_call_id": c["id"], "name": c["name"], "content": result})
            out = self.loop(p["brain"], settings(), p["rounds"])
            out.setdefault("actions", []).insert(0, {"tool": c["name"], "args": c["args"], "result": result[:300],
                                                     "approved": approve})
            return out

    def reset(self):
        with LOCK:
            self.messages, self.pending = [], None


CONVO = Conversation()


# ------------------------------------------------------------------ automations
DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


def describe_schedule(s):
    t = s.get("type", "?")
    if t == "once":
        return "once at " + str(s.get("at") or f"in {s.get('in_minutes')} min")
    if t == "daily":
        return f"every day at {s.get('time')}"
    if t == "weekdays":
        return f"weekdays at {s.get('time')}"
    if t == "weekly":
        return f"{', '.join(s.get('days', []))} at {s.get('time')}"
    if t == "interval":
        return f"every {s.get('every_minutes')} minutes"
    if t == "login":
        return "when you sign in"
    return json.dumps(s, ensure_ascii=False)


def due(a, now):
    s, last = a["schedule"], a.get("last_run")
    last_dt = dt.datetime.fromisoformat(last) if last else None
    t = s.get("type")
    if t == "once":
        at = s.get("at")
        return bool(at) and not last and now >= dt.datetime.fromisoformat(at)
    if t == "interval":
        every = float(s.get("every_minutes") or 60)
        return not last_dt or (now - last_dt).total_seconds() >= every * 60
    if t in ("daily", "weekdays", "weekly"):
        try:
            hh, mm = [int(x) for x in str(s.get("time", "09:00")).split(":")[:2]]
        except ValueError:
            return False
        if t == "weekdays" and now.weekday() > 4:
            return False
        if t == "weekly" and DAYS[now.weekday()] not in [d[:3].lower() for d in s.get("days", [])]:
            return False
        target = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
        return now >= target and (now - target).total_seconds() < 600 and (not last_dt or last_dt < target)
    return False


def run_automation(a):
    log("automation", a["name"])
    out = []
    for st in a.get("steps", []):
        name = st.get("tool")
        # Every step, including any command, was shown to and approved by the user when the
        # automation was saved (create_automation always asks first).
        args = dict(st.get("args", {}))
        if name == "notify":
            args["urgent"] = True          # a reminder should stay until it's seen
        out.append(call_tool(name, args))
    return out


def scheduler(start_login=True):
    if start_login:
        time.sleep(20)
        for a in jload(AUTOS_F, []):
            if a.get("enabled") and a["schedule"].get("type") == "login":
                run_automation(a)
    while True:
        try:
            autos = jload(AUTOS_F, [])
            now, changed = dt.datetime.now(), False
            for a in autos:
                if a.get("enabled") and due(a, now):
                    run_automation(a)
                    a["last_run"] = now.isoformat(timespec="seconds")
                    if a["schedule"].get("type") == "once":
                        a["enabled"] = False
                    changed = True
            if changed:
                jsave(AUTOS_F, autos)
        except Exception:
            log("scheduler", traceback.format_exc())
        time.sleep(30)


# ------------------------------------------------------------------ voice
class Voice:
    def __init__(self):
        self.rec = None
        self.wav = os.path.join(DATA, "input.wav")

    def available(self):
        return os.path.exists(VOICE_PY) and os.path.exists(VOICE_SCRIPT) and shutil.which("pw-record")

    def start(self):
        if not self.available():
            return {"error": "Voice isn't installed on this machine."}
        self.stop_rec()
        self.rec = subprocess.Popen(["pw-record", "--rate", "16000", "--channels", "1", self.wav],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return {"listening": True}

    def stop_rec(self):
        if self.rec and self.rec.poll() is None:
            self.rec.send_signal(signal.SIGINT)
            try:
                self.rec.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.rec.kill()
        self.rec = None

    def stop(self):
        self.stop_rec()
        if not os.path.exists(self.wav):
            return {"error": "No audio was recorded."}
        p = subprocess.run([VOICE_PY, VOICE_SCRIPT, "stt", self.wav], capture_output=True, text=True, timeout=300)
        text = p.stdout.strip()
        if p.returncode != 0 or not text:
            return {"error": "I didn't catch that." + (" " + p.stderr.strip()[-200:] if p.returncode else "")}
        out = CONVO.say(text)
        out["heard"] = text
        if settings().get("voice_reply") and out.get("reply"):
            self.speak(out["reply"])
        return out

    def speak(self, text):
        def work():
            try:
                wav = os.path.join(DATA, "reply.wav")
                p = subprocess.run([VOICE_PY, VOICE_SCRIPT, "tts", wav], input=text[:1200], text=True,
                                   capture_output=True, timeout=300)
                if p.returncode == 0 and shutil.which("pw-play"):
                    subprocess.run(["pw-play", wav], timeout=300)
            except Exception as e:
                log("tts", repr(e))
        threading.Thread(target=work, daemon=True).start()


VOICE = Voice()


# ------------------------------------------------------------------ HTTP
TOKEN = secrets.token_urlsafe(24)
PORT = int(os.environ.get("REMY_PORT", 20000 + (os.getuid() % 40000)))


def status():
    s = settings()
    return {"mode": s["mode"], "local_model": s["local_model"], "local_ready": local_ready(s["local_model"]),
            "cloud_model": s["cloud_model"], "cloud_configured": bool(cloud_key()),
            "nvidia_model": s["nvidia_model"], "cloud_brains": [p["name"] for p in cloud_providers(s)],
            "gpu_connected": gpu_connected(), "gpu_model": gpu_model(s),
            "voice": bool(VOICE.available()), "voice_reply": s["voice_reply"],
            "pending": CONVO.pending_view(), "automations": len(jload(AUTOS_F, []))}


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *a):
        pass

    def send(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def authed(self):
        if self.headers.get("X-Remy-Token") != TOKEN:
            self.send({"error": "unauthorized"}, 401)
            return False
        return True

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            return json.loads(self.rfile.read(n).decode() or "{}") if n else {}
        except ValueError:
            return {}

    def do_GET(self):
        if not self.authed():
            return
        if self.path == "/status":
            return self.send(status())
        if self.path == "/automations":
            return self.send({"automations": jload(AUTOS_F, [])})
        if self.path == "/skills":
            return self.send({"skills": skills.panel_list()})
        if self.path == "/history":
            return self.send({"messages": [m for m in CONVO.messages if m["role"] in ("user", "assistant") and m.get("content")]})
        self.send({"error": "not found"}, 404)

    def do_POST(self):
        if not self.authed():
            return
        b = self.body()
        try:
            if self.path == "/chat":
                return self.send(CONVO.say(str(b.get("message", ""))[:4000], b.get("mode")))
            if self.path == "/confirm":
                return self.send(CONVO.confirm(b.get("id"), bool(b.get("approve"))))
            if self.path == "/reset":
                CONVO.reset()
                return self.send({"ok": True})
            if self.path == "/settings":
                s = jload(SETTINGS_F, {})
                if "gpu_code" in b:
                    try:
                        save_gpu_code(b["gpu_code"])
                    except (ValueError, json.JSONDecodeError, Exception) as e:
                        return self.send({"error": str(e) if isinstance(e, ValueError) else "That GPU code isn't valid."})
                for k in ("mode", "local_model", "cloud_model", "nvidia_model", "gpu_model", "voice_reply"):
                    if k in b:
                        s[k] = b[k]
                jsave(SETTINGS_F, s)
                for kk in ("openrouter_key", "nvidia_key"):
                    if kk in b:
                        sec = jload(SECRETS_F, {})
                        sec[kk] = str(b[kk]).strip()
                        jsave(SECRETS_F, sec, private=True)
                return self.send(status())
            if self.path == "/automations/toggle":
                autos = jload(AUTOS_F, [])
                for a in autos:
                    if a["id"] == b.get("id"):
                        a["enabled"] = not a.get("enabled", True)
                jsave(AUTOS_F, autos)
                return self.send({"automations": autos})
            if self.path == "/skills/toggle":
                skills.set_enabled(b.get("name", ""), bool(b.get("on")))
                return self.send({"skills": skills.panel_list()})
            if self.path == "/skills/delete":       # the user clicked Delete in the panel
                skills.t_delete_skill(b.get("name", ""))
                return self.send({"skills": skills.panel_list()})
            if self.path == "/automations/delete":
                return self.send({"result": t_delete_automation(b.get("id", ""))})
            if self.path == "/voice/start":
                return self.send(VOICE.start())
            if self.path == "/voice/stop":
                return self.send(VOICE.stop())
            if self.path == "/speak":
                VOICE.speak(str(b.get("text", ""))[:1200])
                return self.send({"ok": True})
        except Exception as e:
            log("handler", traceback.format_exc())
            return self.send({"error": str(e)}, 500)
        self.send({"error": "not found"}, 404)


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    fd = os.open(ENDPOINT_F, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(f"http://127.0.0.1:{PORT} {TOKEN}\n")
    threading.Thread(target=scheduler, daemon=True).start()
    log(f"Remy listening on 127.0.0.1:{PORT}")
    srv.serve_forever()


if __name__ == "__main__":
    main()
