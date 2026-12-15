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

### 6. Login screen (Plasma Login Manager) uses the Plug wallpaper.
# The greeter only reads its wallpaper from /etc/plasmalogin.conf (drop-in dirs are ignored by
# the current release), so append it there. Verified in a VM on Dec 12 2026.
PLC=/etc/plasmalogin.conf
touch "$PLC"
if ! grep -q 'PlugOS/contents/images' "$PLC"; then
  cat >> "$PLC" <<'PLCEOF'

[Greeter]
WallpaperPluginId=org.kde.image

[Greeter][Wallpaper][org.kde.image][General]
Image=file:///usr/share/wallpapers/PlugOS/contents/images/1920x1080.png
PLCEOF
fi

### 7. Boot splash: Plug logo instead of Bazzite's.
# Bazzite's Plymouth theme (bgrt) draws the spinner theme's watermark under the firmware logo.
cp -f /usr/share/plug-os/plymouth/watermark.png /usr/share/plymouth/themes/spinner/watermark.png
# The splash runs from the initramfs, so rebuild it with the new image inside.
KVER="$(ls /usr/lib/modules | sort -V | tail -n1)"
/usr/bin/dracut --no-hostonly --kver "$KVER" --reproducible --zstd -v --add ostree -f "/usr/lib/modules/$KVER/initramfs.img"
chmod 0600 "/usr/lib/modules/$KVER/initramfs.img"

### 8. Identity: image-info + terminal welcome banner (MOTD)
INFO=/usr/share/ublue-os/image-info.json
if [[ -f "$INFO" ]]; then
  BASE_NAME="$(jq -r '."image-name"' "$INFO")"
  PLUG_NAME="plug-os"
  [[ "$BASE_NAME" == *nvidia* ]] && PLUG_NAME="plug-os-nvidia"
  jq --arg n "$PLUG_NAME" \
     '."image-name"=$n | ."image-vendor"="vcarey7" | ."image-ref"=("ostree-image-signed:docker://ghcr.io/vcarey7/" + $n) | ."image-tag"="latest" | ."image-branch"="latest"' \
     "$INFO" > /tmp/image-info.json && cp -f /tmp/image-info.json "$INFO"
fi
MOTD=/usr/share/ublue-os/motd
if [[ -d "$MOTD" ]]; then
  for t in "$MOTD/template.md" "$MOTD/template.sv.md"; do
    [[ -f "$t" ]] && cp -f /usr/share/plug-os/motd/template.md "$t"
  done
  rm -f "$MOTD"/tips/*.md
  cp -f /usr/share/plug-os/motd/tips/*.md "$MOTD/tips/"
fi

### 9. Plug Office (ONLYOFFICE Desktop Editors from Flathub, launched as "Plug Office")
# Bazzite's flatpak manager installs this list on first boot, and again whenever the list changes,
# so existing installs pick up Plug Office on their next boot after updating.
FPL=/usr/share/ublue-os/bazzite/flatpak/install
if [[ -f "$FPL" ]] && ! grep -qx 'org.onlyoffice.desktopeditors' "$FPL"; then
  echo 'org.onlyoffice.desktopeditors' >> "$FPL"
fi
# Office files open in Plug Office by default.
KMA=/etc/xdg/kde-mimeapps.list
if [[ ! -f "$KMA" ]] || ! grep -q 'plug-office.desktop' "$KMA"; then
  {
    grep -q '^\[Default Applications\]' "$KMA" 2>/dev/null || echo '[Default Applications]'
    for m in application/vnd.openxmlformats-officedocument.wordprocessingml.document application/msword \
             application/vnd.oasis.opendocument.text application/rtf \
             application/vnd.openxmlformats-officedocument.spreadsheetml.sheet application/vnd.ms-excel \
             application/vnd.oasis.opendocument.spreadsheet \
             application/vnd.openxmlformats-officedocument.presentationml.presentation application/vnd.ms-powerpoint \
             application/vnd.oasis.opendocument.presentation; do
      echo "$m=plug-office.desktop;"
    done
  } >> "$KMA"
fi
gtk-update-icon-cache -f /usr/share/icons/hicolor 2>/dev/null || true

### 10. Fonts that match Microsoft Office's (Calibri -> Carlito, Cambria -> Caladea; Liberation covers Arial/Times/Courier)
dnf5 -y install --skip-unavailable google-carlito-fonts google-crosextra-caladea-fonts liberation-fonts
fc-cache -f >/dev/null 2>&1 || true

### 11. Plug Store (Bazaar, renamed) with Plug Picks on its front page, plus Chrome and Edge preinstalled
BZD=/usr/share/applications/io.github.kolunmi.Bazaar.desktop
if [[ -f "$BZD" ]]; then
  sed -i -e '/^Name\[/d' -e 's/^Name=.*/Name=Plug Store/' -e 's/^Icon=.*/Icon=plug-store/' "$BZD"
fi
BZC=/usr/share/ublue-os/bazaar/content.yaml
if [[ -f "$BZC" ]] && ! grep -q 'plug-os/store' "$BZC"; then
  awk 'NR==FNR{rows=rows $0 "\n"; next} {print} /^rows:[[:space:]]*$/ && !done {printf "%s", rows; done=1}' \
      /usr/share/plug-os/store/plug-rows.yaml "$BZC" > /tmp/content.yaml && cp -f /tmp/content.yaml "$BZC"
fi
for app in com.google.Chrome com.microsoft.Edge; do
  if [[ -f "$FPL" ]] && ! grep -qx "$app" "$FPL"; then echo "$app" >> "$FPL"; fi
done
gtk-update-icon-cache -f /usr/share/icons/hicolor 2>/dev/null || true

### 12. Plug menu + workspaces (Phase 5)
# Plain-English names in the menu for the core KDE apps.
for pair in "org.kde.dolphin:Files" "org.kde.konsole:Terminal" "systemsettings:Settings"; do
  f="/usr/share/applications/${pair%%:*}.desktop"; n="${pair#*:}"
  [[ -f "$f" ]] && sed -i -e '/^Name\[en/d' -e "0,/^Name=.*/s//Name=$n/" "$f"
done
# Menu favourites for brand-new users.
cat > "$KFAV" <<'FAVEOF'
[General]
Prepend=org.mozilla.firefox.desktop;plug-office.desktop;org.kde.dolphin.desktop;io.github.kolunmi.Bazaar.desktop;com.google.Chrome.desktop;steam.desktop;systemsettings.desktop;org.kde.konsole.desktop;
IgnoreDefaults=true
FAVEOF
# Four named workspaces, one row; Meta+1..4 switches, Meta+Shift+1..4 (stored as Meta+!@#$) sends the window there.
KW=/etc/xdg/kwinrc
kwriteconfig6 --file "$KW" --group Desktops --key Number 4
kwriteconfig6 --file "$KW" --group Desktops --key Rows 1
n=1; for name in Home Work Create Play; do
  kwriteconfig6 --file "$KW" --group Desktops --key "Name_$n" "$name"; n=$((n+1))
done
kwriteconfig6 --file "$KW" --group Plugins --key desktopchangeosdEnabled true
KS=/etc/xdg/kglobalshortcutsrc
SHIFTED=('' '!' '@' '#' '$')   # KDE stores Meta+Shift+<digit> as the shifted symbol
for n in 1 2 3 4; do
  kwriteconfig6 --file "$KS" --group kwin --key "Switch to Desktop $n" "Meta+$n,Ctrl+F$n,Switch to Desktop $n"
  kwriteconfig6 --file "$KS" --group kwin --key "Window to Desktop $n" "Meta+${SHIFTED[$n]},none,Window to Desktop $n"
  kwriteconfig6 --file "$KS" --group plasmashell --key "activate task manager entry $n" "none,Meta+$n,Activate Task Manager Entry $n"
done

### 13. Remy, the Plug OS assistant (Phase 6)
# On-device brain: Ollama from Fedora; the model (qwen3:4b by default) downloads after first boot.
# Only the engine + Vulkan backend: the full "ollama" package drags in ~6 GB of ROCm.
dnf5 -y install --setopt=install_weak_deps=False ollama-base ollama-vulkan python3.13
command -v ollama
if [[ ! -f /usr/lib/systemd/system/ollama.service ]]; then
  install -m 0644 /usr/share/plug-os/remy/ollama.service /usr/lib/systemd/system/ollama.service
fi
systemctl enable ollama.service
systemctl enable remy-model.service
# Voice: speech-to-text (faster-whisper) and text-to-speech (Piper), both on this computer.
# Python 3.13: the speech libraries don't ship wheels for Fedora 45's default Python yet.
python3.13 -m venv /usr/lib/remy/venv
/usr/lib/remy/venv/bin/pip install --no-cache-dir --upgrade pip
/usr/lib/remy/venv/bin/pip install --no-cache-dir faster-whisper piper-tts
/usr/lib/remy/venv/bin/python3 -c "import faster_whisper, numpy; print('remy voice deps ok')"
chmod 0755 /usr/lib/remy/remyd.py /usr/lib/remy/voice.py; chmod 0644 /usr/lib/remy/skills.py
# The assistant service starts with every desktop session.
systemctl --global enable remyd.service
systemctl --global enable plug-gpu-bridge.service   # Plug GPU: makes a connected GPU server look local
gtk-update-icon-cache -f /usr/share/icons/hicolor 2>/dev/null || true

### 14. Plug Apps catalog (Digital Plug Co. apps, shown first in the Plug Store)
mkdir -p /etc/flatpak/remotes.d
if curl -fsSL --retry 3 https://vcarey7.github.io/plug-os/plug-apps.flatpakrepo -o /tmp/plug-apps.flatpakrepo \
   && grep -q '^GPGKey=' /tmp/plug-apps.flatpakrepo; then
  install -m 0644 /tmp/plug-apps.flatpakrepo /etc/flatpak/remotes.d/plug-apps.flatpakrepo
else
  echo "WARNING: Plug Apps catalog not published yet; skipping its remote"
fi

### 15. Services
systemctl enable podman.socket
systemctl enable plug-os-gpu-detect.service
systemctl enable plug-os-flatpak-sync.service
