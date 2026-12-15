# Plug OS status

## Phase 1 — Bootable base
- [x] Start from the Universal Blue image template on the Bazzite base (Fedora Atomic + KDE)
- [x] Rebrand: OS name, logo, Living Gold wallpaper, Breeze Dark + gold accent, lock screen wallpaper
- [x] GitHub Actions builds the image on every push and daily; installer ISO builds after each pushed image build
- [x] First image build passes and is published to ghcr.io/vcarey7/plug-os (public)
- [x] Live installer ISO builds (Titanoboa) for plug-os (8.6 GB) and plug-os-nvidia (9.2 GB)
- [~] Install the ISO in a VM or spare PC; confirm `bootc upgrade` and `bootc rollback` — VirtualBox test 2026-12-12: live session boots with Plug wallpaper, installer shows "Plug OS (Sine Macula) installation", install running
- [ ] Host ISOs permanently (GitHub artifacts expire after 14 days and need a GitHub login; Release assets cap at 2 GB) — e.g. Cloudflare R2 via the S3 upload path
- [ ] Image signing: create a cosign key pair, add `SIGNING_SECRET` to repo secrets, commit `cosign.pub`
- [~] Login screen Plug wallpaper — Bazzite uses plasma-login (not SDDM); defaults.conf overridden, verify on install
- [~] About page shows Plug OS (kcm-about-distrorc)
- [ ] Boot splash (Plymouth) in Plug style
- [x] NVIDIA image variant `plug-os-nvidia` builds and publishes

## Phase 2 — The Plug desktop
- [~] Plasma layout: top bar + centred floating dock (zz-plug-layout.js) — built, needs VM check
- [ ] Live wallpaper plugin: particles, aurora, upload image/MP4, music pulse
- [ ] Plug menu: plain-English launcher (KRunner plugin) wired to a local model
- [ ] Workspaces: save and restore app/window sets

## Phase 3 — Compatibility
- [ ] Verify Steam/Proton with 5 popular games; Heroic for Epic/GOG preinstalled
- [ ] Bottles preinstalled; double-click .exe opens in Bottles
- [ ] Waydroid setup guide incl. Google Play
- [ ] One-click Windows VM for apps Wine can't run
- [ ] Browsers: Sovereign Browser default; Chrome, Edge, Firefox in Plug Store

## Phase 4 — Plug Office + Plug Store
- [ ] ONLYOFFICE packaged as Plug Write / Sheets / Deck with Plug templates
- [ ] Plug Store front end over Flathub plus a Plug repo
- [ ] Plug Drive (Nextcloud client) optional on first boot

## Phase 5 — Remy and AI
- [ ] Remy system service: local model, hotkey, voice
- [ ] Per-app AI permissions and a visible cloud-AI indicator
- [ ] Remy actions: open apps, find files, draft documents, change settings

## Phase 6 — Ship
- [ ] Setup wizard: local account, privacy choices, wallpaper, import from Windows
- [ ] Install on 3 real PCs (Core Ultra 7 laptop, older 8 GB PC, NVIDIA gaming PC)
- [ ] Website + download page; public beta

## Blockers
- Disk build #2: anaconda-iso via bootc-image-builder cannot build installers for Bazzite-based images ("requested repository not found for distribution bazzite-45"). Switched ISOs to Titanoboa, Universal Blue's own live-ISO builder, with a `live/` layer adapted from its Bazzite example.
- Disk build #1 failed: template `disk.toml` uses `customizations.filesystem` (unsupported by current bootc-image-builder for qcow2) and osbuild mounts were blocked on the ubuntu-26.04 runner. Fix pushed: plain podman call with AppArmor unconfined on ubuntu-24.04, btrfs rootfs, filesystem customization removed.

## Log
- 2026-12-11 — Phase 1 scaffold: repo created from the Universal Blue template, Bazzite base, Plug branding, wallpaper, logo, CI for image + ISO.
- 2026-12-11 — Image build #1 passed (≈25 min) and published to ghcr.io/vcarey7/plug-os. Disk build #1 failed; fixes pushed. Added NVIDIA variant, SDDM wallpaper, unique artifact names.
- 2026-12-11 — Image build #2 passed for plug-os and plug-os-nvidia. Moved installer ISOs to Titanoboa (live session + Anaconda). VM disk (qcow2) stays on bootc-image-builder.
- 2026-12-11 — First Plug OS live ISO produced by Titanoboa (Plug-OS-Live.iso, ~8.6 GB); upload step failed on a missing output folder (fixed). NVIDIA live build: nouveau check made a warning.
- 2026-12-11 — Both live ISOs built (plug-os, plug-os-nvidia) but Titanoboa writes the ISO under its own action folder, so the upload was empty. Fixed by collecting from the action's iso-dest output, with size/checksum checks.
- 2026-12-11 — Phase 1 milestone: both live ISOs uploaded as Actions artifacts (run 48776964585). VM disk (qcow2, 5.7 GB) also builds. Next: install test on real hardware or a VM with KVM.
- 2026-12-12 — First VM test (VirtualBox on Windows 11 Home, Hyper-V "snail" mode). Live boot OK, Plug branding OK. Found Bazzite Portal + Bazzite announcement popups and a Fedora-branded installer icon; fixed in build.sh and live hook.
- 2026-12-12 — Phase 2 started: floating centered dock + top bar layout script, plasma-login wallpaper, About-page branding, Bazzite setup app removed from favorites.
- 2026-12-12 — Phases 2–5 (roadmap as agreed with Vance): Brain Star Map live wallpaper (QML Plasma wallpaper, 12 fps ticker; light software renderer auto-enabled on machines with no NVIDIA/AMD/Intel GPU — VM CPU ~200% → ~33%); Plug terminal banner + image-info; Plug Office (ONLYOFFICE flatpak, Plug icon, default for office files) + Carlito/Caladea/Liberation fonts; Plug Store (Bazaar renamed, Plug Picks rows: Browsers / Work and Business / Create) with Chrome + Edge preinstalled; plug-os-flatpak-sync service installs new default apps on existing machines; Plug menu (favourites, Files/Terminal/Settings names, labelled power buttons) and four workspaces Home/Work/Create/Play with Meta+1..4, Meta+Shift+1..4 and a names strip in a 36px top bar. All verified in the VirtualBox test machine.
- 2026-12-13 — Phase 6 (Remy) built: remyd per-user service (Ollama qwen3:4b on device, optional OpenRouter with visible cloud badge, 16 PC tools, approval for commands/automations, scheduler for once/daily/weekdays/weekly/interval/login automations), local voice (faster-whisper base.en + Piper lessac, Python 3.13 venv), Remy top-bar panel on Meta+Space, remy-model.service downloads the model after first boot. Logic, approvals, automations and voice tested in the build sandbox; image builds pass (lean Ollama: engine + Vulkan only, ~135 MB instead of 6 GB). NOT yet tested in the VM — laptop went offline.

## 2026-12-13 — Remy end-to-end test in the VirtualBox VM
- Panel opens on Meta+Space, input focused, shows "On this computer · qwen3:4b".
- On this VM (4 vCPUs through Hyper-V/NEM, no GPU) a local reply takes many minutes and the
  desktop stops redrawing while the model runs. Fixes: Ollama now runs at lower CPU/IO priority
  (Nice=10, CPUWeight=20, IOWeight=20); on machines without a GPU Remy leaves one core free
  (num_thread = cores-1) and uses a 4K context; model kept loaded 30 min; local timeout 15 min.
- On real hardware (Arc iGPU via Vulkan) or with the OpenRouter brain this does not apply.

## 2026-12-14 — Remy tested end to end with the OpenRouter brain (VM)
- Fixed: panel never sent messages (add() referenced the list id from outside the panel).
- Fixed: OpenRouter 402 (no max_tokens → it reserved 131K); now max_tokens 2048.
- Reminders are urgent notifications (stay until dismissed); replies render markdown; clean action lines.
- Verified: battery/system info, switch workspace, create_automation with Allow card, reminder fires on time.
- VM has user-level dev copies that shadow the image: ~/.local/lib/remy/remyd.py +
  ~/.config/systemd/user/remyd.service.d/dev.conf, ~/.local/share/plasma/plasmoids/org.plugos.remy.
  Remove them after the VM updates to an image containing these fixes.

## 2026-12-15 — Plug GPU (AI first)
- gpu-server/plug-gpu-server.sh + gpu_gate.py: run on any rented GPU; installs Ollama (127.0.0.1 only),
  pulls a model by VRAM (4B/8B/14B/32B), token gate on :8000 (/api,/v1 only; delete/push/create blocked),
  https via RunPod proxy or Cloudflare quick tunnel; prints a plug-gpu: code.
- Plug OS: /usr/lib/plug-gpu/bridge.py (user service, per-user localhost port, streams), /usr/bin/plug-gpu CLI.
- Remy: GPU brain, preferred in Auto; mode list Auto/GPU/Local/Cloud; "Your GPU" section in settings.
- Tested end to end with a fake engine (token, blocked paths, streaming, Remy tool call on GPU). Not yet on a real GPU.
- Also: free NVIDIA cloud brain tried before OpenRouter, with fallback.
- Next: games streaming (Sunshine/Moonlight) on the same "connect a GPU" idea.

## 2026-12-15 — Remy skills
- /usr/lib/remy/skills.py: SKILL.md folders (same format as Claude skills) in ~/.local/share/remy/skills
  (+ built-in /usr/share/remy/skills: start-my-workday, focus-mode).
- Tools: list/use/read_skill_file (free); create/update/delete/install_skill (Allow card); fetch_url (read pages).
- Remy offers to save multi-step tasks, updates a skill when corrected (old version kept in .history),
  installs from a GitHub folder or a SKILL.md link (files saved non-executable; scripts still go through run_command).
- Panel settings now tabs: Brains | Skills | Automations.
- Tested with a scripted brain: save, use, correct→update, install from GitHub, turn off, decline, path escape blocked.

## 2026-12-15 — NerdTV app, Netlify version (replaces the first pick)
- Vance meant the NerdTV first deployed to nerdtv-app.netlify.app (Home/Live/Watch/Music/My Stuff), not the
  React NerdTV.jsx shipped earlier. web/nerdtv is now that app, rebuilt as clean source from the deployed
  bundle (its stylesheet unchanged, plus a few added rules): React + react-router (hash routes) + idb-keyval + hls.js.
- Catalog swapped to free-to-stream sources: the Google sample-video bucket it used now returns 403.
  4 Blender open movies (CC BY, credited) + the 14 rights-review classics (silent ones forced muted),
  all from the Internet Archive. Durations measured with ffprobe so the scheduled channels stay in sync.
- Live: 5 scheduled channels (Open Movies, Sci-Fi 24/7, Animation Station, Cartoon Vault, Silent Cinema),
  NASA TV and Apple BipBop (the Akamai test stream is dead), uploads channel 8, M3U import from 20.
- Checked in Chromium: every page renders with no console errors; Live joined Tears of Steel mid-program
  on the shared clock; A Trip to the Moon plays muted.

## 2026-12-15 — NerdTV app (earlier: Claude's React design, now replaced)
- web/nerdtv: React/Vite NerdTV (Bebas Neue, NerdTV red, channel tabs, $PLUG preview), finished:
  14 public-domain classics from the rights review play from the exact reviewed Internet Archive copies
  (silent ones muted), Originals as "Coming soon", real player, Continue watching, My List, advisories.
- Published by the Plug Apps workflow to https://vcarey7.github.io/plug-os/nerdtv/ ; Flatpak
  io.github.vcarey7.NerdTV opens it in an app window; in the Plug Store "Plug Apps" row; preinstalled via
  plug-os-flatpak-sync (now supports remote:app-id lines).
- The live Railway player (Vcarey7/nerdtv-player) returned "Application not found" on 2026-12-15.
