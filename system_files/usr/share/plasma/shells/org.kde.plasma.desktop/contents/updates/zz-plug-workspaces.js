// Plug OS Phase 5: Plug menu + workspaces (runs once per user, new and existing).
const FAVS = ["org.mozilla.firefox.desktop", "plug-office.desktop", "org.kde.dolphin.desktop",
              "io.github.kolunmi.Bazaar.desktop", "com.google.Chrome.desktop", "steam.desktop",
              "systemsettings.desktop", "org.kde.konsole.desktop"];
const all = panels();
for (let i = 0; i < all.length; i++) {
    const p = all[i];
    if (p.location !== "top") continue;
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
    // 2. Workspaces strip (Home / Work / Create / Play) next to the tray.
    if (p.widgets("org.kde.plasma.pager").length === 0) {
        const pager = p.addWidget("org.kde.plasma.pager");
        pager.currentConfigGroup = ["General"];
        pager.writeConfig("displayedText", 1);       // show workspace names
        pager.writeConfig("showWindowIcons", false);
        pager.writeConfig("showOnlyCurrentScreen", true);
        pager.reloadConfig();
        // move it just before the system tray
        const ids = p.widgetIds;
        const tray = p.widgets("org.kde.plasma.systemtray");
        if (tray.length) {
            const order = [];
            for (let j = 0; j < ids.length; j++) {
                if (ids[j] === pager.id) continue;
                if (ids[j] === tray[0].id) order.push(pager.id);
                order.push(ids[j]);
            }
            p.widgetIds = order;
        }
    }
}
