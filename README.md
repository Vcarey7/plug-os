# Plug OS

**Never breaks. Never spies. Runs your games and your Office files.**

Plug OS is the sovereign desktop operating system from Digital Plug Co., under the motto *Sine Macula* (without stain). It is a real, installable OS: an immutable Linux system built on [Bazzite](https://bazzite.gg) / Fedora Atomic, with the Plug look, Plug Office, Sovereign Browser and the Remy assistant layered on top.

![Plug OS desktop prototype](docs/prototype-desktop.png)

## What you get today (Phase 1)

- Bootable, installable Plug OS image, rebuilt by GitHub Actions on every change and every morning
- Atomic updates with rollback: a bad update never bricks the machine; pick the previous version at boot
- Plug branding: OS name, logo, Living Gold wallpaper, dark theme with Plug gold accent
- From the Bazzite base: Steam + Proton for Windows games, Lutris, Waydroid for Android apps, Flatpak app store, Distrobox

## Install

1. Download the latest `install.iso` from the **Actions → Build disk images** run (or the Releases page once it exists).
2. Write it to a USB stick with [Fedora Media Writer](https://fedoraproject.org/workstation/download) or balenaEtcher.
3. Boot the PC from the USB stick and follow the installer.

Already running Bazzite, Bluefin, Aurora or Fedora Atomic? Switch in place:

```bash
sudo bootc switch ghcr.io/vcarey7/plug-os:latest
systemctl reboot
```

## How it is built

| Path | What it does |
| --- | --- |
| `Containerfile` | Starts from `ghcr.io/ublue-os/bazzite:stable` and runs the build script |
| `build_files/build.sh` | Branding, theme defaults, packages, services |
| `system_files/` | Files copied into the OS (wallpapers, logo, Plasma first-login defaults) |
| `disk_config/iso.toml` | Installer ISO settings |
| `.github/workflows/build.yml` | Builds and publishes the image to `ghcr.io/vcarey7/plug-os` |
| `.github/workflows/build-disk.yml` | Builds the installer ISO and a VM disk after each image build |
| `docs/prototype/` | The clickable desktop prototype of the full Plug OS experience |
| `PLUGOS_PLAN.md` / `STATUS.md` | The plan and the build loop's progress tracker |

## Roadmap

See [STATUS.md](STATUS.md). Next up: Plug desktop layout (top bar + centred dock), live wallpaper engine, Plug Office, Plug Store, and Remy as a system service.

Plug OS is built from open-source projects (Linux, Fedora, KDE Plasma, Universal Blue, Bazzite) and keeps their licences. Plug OS is not affiliated with Fedora, Red Hat, KDE or Universal Blue.
