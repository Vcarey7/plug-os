// Plug OS Phase 6: put Remy in the top bar (before the workspaces, tray and clock), Meta+Space to open.
const all = panels();
for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (p.location !== "top" || p.widgets("org.plugos.remy").length) continue;
    // widgetIds is read-only, so the widgets that belong after Remy are re-added after it.
    const hadPager = p.widgets("org.kde.plasma.pager").length > 0;
    const old = [].concat(p.widgets("org.kde.plasma.pager"), p.widgets("org.kde.plasma.systemtray"),
                          p.widgets("org.kde.plasma.digitalclock"));
    for (let k = 0; k < old.length; k++) old[k].remove();
    const remy = p.addWidget("org.plugos.remy");
    remy.globalShortcut = "Meta+Space";
    if (hadPager) {
        const pager = p.addWidget("org.kde.plasma.pager");
        pager.currentConfigGroup = ["General"];
        pager.writeConfig("displayedText", 1);
        pager.writeConfig("showWindowIcons", false);
        pager.writeConfig("showOnlyCurrentScreen", true);
        pager.reloadConfig();
    }
    p.addWidget("org.kde.plasma.systemtray");
    const clock = p.addWidget("org.kde.plasma.digitalclock");
    clock.currentConfigGroup = ["Appearance"];
    clock.writeConfig("showDate", true);
    clock.writeConfig("dateFormat", "shortDate");
    clock.reloadConfig();
}
