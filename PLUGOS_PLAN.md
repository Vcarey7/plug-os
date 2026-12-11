# Plug OS plan

Full blueprint (Windows analysis, flaws and fixes, architecture, Plug Office, look and feel): https://claude.ai/artifact/BGkoSEHQniHHRTVjHr3wFp

## Principles
1. Never breaks: immutable image, atomic updates, instant rollback.
2. Never spies: zero telemetry, local account by default, AI runs locally first.
3. No ads, no nags, the user's default browser is the default everywhere.
4. Runs what people already use: Linux apps natively, Windows games via Proton, Windows apps via Wine/Bottles or a Windows VM, Android apps via Waydroid, web apps in any browser.
5. Honest limit: macOS and iOS apps are not supported.

## Architecture (top to bottom)
- Apps and experience: Plug Office (ONLYOFFICE-based), Sovereign Browser + Chrome/Edge/Firefox, Plug Store (Flathub + Plug repo), Remy AI
- Compatibility: Proton, Wine/Bottles, Waydroid, Windows VM, Flatpak
- Plug desktop shell: KDE Plasma 6 themed — top bar, centred dock, live wallpaper, plain-English Plug menu, workspaces
- System: bootc/Fedora Atomic image, Flatpak sandboxing, no telemetry
- Linux kernel + drivers (Bazzite kernel; NVIDIA image variant)

## Brand
- Palette: base #0B0B12, Plug gold #E8B84A, violet #7C5CFF
- Fonts: Sora (titles), Inter (UI)
- Motto: Sine Macula

## The build loop
Each session: read this file and STATUS.md → do the first unchecked task only → test (image build + VM boot) → tick it, log it, commit → report the next task. Two failures on one task → write it under Blockers and stop.
