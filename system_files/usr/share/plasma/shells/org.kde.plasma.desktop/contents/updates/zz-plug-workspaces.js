// Plug OS Phase 5: Plug menu + workspaces (runs once per user, new and existing).
const FAVS = ["org.mozilla.firefox.desktop", "plug-office.desktop", "org.kde.dolphin.desktop",
              "io.github.kolunmi.Bazaar.desktop", "com.google.Chrome.desktop", "steam.desktop",
              "systemsettings.desktop", "org.kde.konsole.desktop"];
const all = panels();
for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (p.location !== "top") continue;
    p.height = 36;   // room for the workspace names
    // 1. Plug menu: favourites grid first, apps as a plain list, labelled power buttons.
    const menus = p.widgets("org.kde.plasma.kickoff");
    for (let k = 0; k < menus.length; k++) {
        const m = menus[k];
        m.currentConfigGroup = ["General"];
        m.writeConfig("favorites", FAVS);
        m.writeConfig("favoritesPortedToKAstats", false);
        m.writeConfig("favoritesDisplay", 0);       // grid
        m.writeConfig("applicationsDisplay", 1);    // list
        m.writeConfig("showActionButtonCaptions", true);
        m.writeConfig("switchCategoryOnHover", true);
        m.reloadConfig();
    }
    // 2. Workspaces strip (Home / Work / Create / Play) just before the tray and clock.
    //    widgetIds is read-only, so the tray and clock are re-added after the strip.
    const old = [].concat(p.widgets("org.kde.plasma.pager"), p.widgets("org.kde.plasma.systemtray"),
                          p.widgets("org.kde.plasma.digitalclock"));
    for (let k = 0; k < old.length; k++) old[k].remove();
    const pager = p.addWidget("org.kde.plasma.pager");
    pager.currentConfigGroup = ["General"];
    pager.writeConfig("displayedText", 1);       // show workspace names
    pager.writeConfig("showWindowIcons", false);
    pager.writeConfig("showOnlyCurrentScreen", true);
    pager.reloadConfig();
    p.addWidget("org.kde.plasma.systemtray");
    const clock = p.addWidget("org.kde.plasma.digitalclock");
    clock.currentConfigGroup = ["Appearance"];
    clock.writeConfig("showDate", true);
    clock.writeConfig("dateFormat", "shortDate");
    clock.reloadConfig();
}
