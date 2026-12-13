// Plug OS desktop layout: slim top bar + floating centered dock.
// Plasma runs each script in this folder once per user (alphabetical, so this runs after bazzite-pins.js).
const PLUG_LOGO = "/usr/share/pixmaps/plug-os-logo.png";
const DOCK_APPS = [
    "applications:org.mozilla.firefox.desktop",
    "applications:plug-office.desktop",
    "applications:org.kde.dolphin.desktop",
    "applications:steam.desktop",
    "applications:io.github.kolunmi.Bazaar.desktop",
    "applications:org.kde.konsole.desktop",
    "applications:systemsettings.desktop"
];

// 1. Replace the bottom panel with a fresh floating dock. (Re-using Bazzite's panel left it
//    zero-width and invisible in testing, so it's removed and rebuilt instead.)
const existing = panels();
for (let i = 0; i < existing.length; ++i) {
    if (existing[i].location === "bottom") existing[i].remove();
}
const dock = new Panel;
dock.location = "bottom";
dock.height = 56;
dock.floating = true;
dock.lengthMode = "fit";
dock.alignment = "center";
dock.hiding = "none";
const tasks = dock.addWidget("org.kde.plasma.icontasks");
tasks.currentConfigGroup = ["General"];
tasks.writeConfig("launchers", DOCK_APPS);
tasks.writeConfig("iconSpacing", 2);
tasks.writeConfig("maxStripes", 1);
tasks.reloadConfig();

// 2. Add the top bar: Plug menu | app menu | spacer | tray | clock.
let hasTop = false;
for (let i = 0; i < existing.length; ++i) {
    if (existing[i].location === "top") hasTop = true;
}
if (!hasTop) {
    const top = new Panel;
    top.location = "top";
    top.height = 36;   // tall enough for the workspace names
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
