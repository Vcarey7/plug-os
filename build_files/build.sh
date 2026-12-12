#!/bin/bash
# Plug OS image build script — runs inside the Containerfile build.
set -ouex pipefail

### 1. Plug OS files (wallpapers, logo, Plasma defaults)
cp -avf "/ctx/system_files"/. /

### 2. Branding: name the OS "Plug OS" (ID stays the same so Fedora/Bazzite tooling keeps working)
OSR=/usr/lib/os-release
sed -i \
  -e 's|^NAME=.*|NAME="Plug OS"|' \
  -e 's|^PRETTY_NAME=.*|PRETTY_NAME="Plug OS (Sine Macula)"|' \
  -e 's|^HOME_URL=.*|HOME_URL="https://github.com/Vcarey7/plug-os"|' \
  -e 's|^LOGO=.*|LOGO=plug-os-logo|' \
  "$OSR"
grep -q '^LOGO=' "$OSR" || echo 'LOGO=plug-os-logo' >> "$OSR"
grep -q '^DEFAULT_HOSTNAME=' "$OSR" && sed -i 's|^DEFAULT_HOSTNAME=.*|DEFAULT_HOSTNAME="plug-os"|' "$OSR" || echo 'DEFAULT_HOSTNAME="plug-os"' >> "$OSR"

### 3. Plug look: Breeze Dark + Plug gold accent for every new user
if command -v kwriteconfig6 >/dev/null 2>&1; then
  kwriteconfig6 --file /etc/xdg/kdeglobals --group General --key ColorScheme "BreezeDark"
  kwriteconfig6 --file /etc/xdg/kdeglobals --group General --key AccentColor "232,184,74"
  kwriteconfig6 --file /etc/xdg/kdeglobals --group KDE --key LookAndFeelPackage "org.kde.breezedark.desktop"
  # Lock screen uses the Plug wallpaper too
  kwriteconfig6 --file /etc/xdg/kscreenlockerrc --group Greeter --group Wallpaper --group org.kde.image --group General \
    --key Image "file:///usr/share/wallpapers/PlugOS/contents/images/3840x2160.png"
fi

### 4. Packages
# Bazzite already ships Steam, Proton, Lutris, Waydroid, Distrobox and Flatpak.
# Plug-specific packages get added here as phases land (see STATUS.md).

### 5. Remove Bazzite-branded first-login popups (Plug OS ships its own onboarding later)
rm -f /etc/skel/.config/autostart/bazzite-portal.desktop
rm -f /etc/xdg/autostart/bazzite-announcement.desktop
# Drop the Bazzite setup app from the app-menu favorites
KFAV=/usr/share/kde-settings/kde-profile/default/xdg/kicker-extra-favoritesrc
[[ -f "$KFAV" ]] && sed -i 's|io.github.ublue_os.yafti_gtk.desktop;||' "$KFAV"

### 6. Services
systemctl enable podman.socket
