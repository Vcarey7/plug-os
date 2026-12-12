// Plug OS desktop layout: slim top bar + floating centered dock.
// Plasma runs each script in this folder once per user (alphabetical, so this runs after bazzite-pins.js).
const PLUG_LOGO = "/usr/share/pixmaps/plug-os-logo.png";
const DOCK_APPS = [
    "preferred://browser",
    "applications:org.kde.dolphin.desktop",
    "applications:steam.desktop",
    "applications:io.github.kolunmi.Bazaar.desktop",
    "applications:org.kde.konsole.desktop",
    "applications:systemsettings.desktop"
];

// 1. Turn the existing bottom panel into the dock: task icons only, centered, floating.
const existing = panels();
for (let i = 0; i < existing.length; ++i) {
    const p = existing[i];
    if (p.location !== "bottom") continue;
    const ws = p.widgets();
    for (let j = 0; j < ws.length; ++j) {
        const w = ws[j];
        if (w.type === "org.kde.plasma.icontasks" || w.type === "org.kde.plasma.taskmanager") {
            w.currentConfigGroup = ["General"];
            w.writeConfig("launchers", DOCK_APPS);
            w.writeConfig("iconSpacing", 2);
            w.writeConfig("maxStripes", 1);
            w.reloadConfig();
        } else {
            w.remove();
        }
    }
    p.height = 60;
    p.floating = true;
    p.lengthMode = "fit";
    p.alignment = "center";
    p.hiding = "none";
}

// 2. Add the top bar: Plug menu | app menu | spacer | tray | clock.
let hasTop = false;
for (let i = 0; i < existing.length; ++i) {
    if (existing[i].location === "top") hasTop = true;
}
if (!hasTop) {
    const top = new Panel;
    top.location = "top";
    top.height = 32;
    top.floating = false;
    top.lengthMode = "fill";
    top.hiding = "none";

    const menu = top.addWidget("org.kde.plasma.kickoff");
    menu.currentConfigGroup = ["General"];
    menu.writeConfig("icon", PLUG_LOGO);
    menu.writeConfig("menuLabel", "Plug");
    menu.reloadConfig();

    top.addWidget("org.kde.plasma.appmenu");
    top.addWidget("org.kde.plasma.panelspacer");
    top.addWidget("org.kde.plasma.systemtray");

    const clock = top.addWidget("org.kde.plasma.digitalclock");
    clock.currentConfigGroup = ["Appearance"];
    clock.writeConfig("showDate", true);
    clock.writeConfig("dateFormat", "shortDate");
    clock.reloadConfig();
}
