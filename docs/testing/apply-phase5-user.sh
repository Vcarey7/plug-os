#!/usr/bin/bash
# Test helper: apply Phase 5 settings to the current user without waiting for an image update.
set -u
c=~/.config
kwriteconfig6 --file $c/kwinrc --group Desktops --key Number 4
kwriteconfig6 --file $c/kwinrc --group Desktops --key Rows 1
n=1; for name in Home Work Create Play; do kwriteconfig6 --file $c/kwinrc --group Desktops --key "Name_$n" "$name"; n=$((n+1)); done
S=('' '!' '@' '#' '$')
for n in 1 2 3 4; do
  kwriteconfig6 --file $c/kglobalshortcutsrc --group kwin --key "Switch to Desktop $n" "Meta+$n,Ctrl+F$n,Switch to Desktop $n"
  kwriteconfig6 --file $c/kglobalshortcutsrc --group kwin --key "Window to Desktop $n" "Meta+${S[$n]},none,Window to Desktop $n"
  kwriteconfig6 --file $c/kglobalshortcutsrc --group plasmashell --key "activate task manager entry $n" "none,Meta+$n,Activate Task Manager Entry $n"
done
busctl --user call org.kde.KWin /KWin org.kde.KWin reconfigure
set -f; IFS=; S2=$(curl -fsSL "$1"); busctl --user call org.kde.plasmashell /PlasmaShell org.kde.PlasmaShell evaluateScript s $S2; unset IFS; set +f
echo applied
