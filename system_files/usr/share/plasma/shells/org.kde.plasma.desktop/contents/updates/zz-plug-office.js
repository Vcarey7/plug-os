// Plug OS: pin Plug Office to the dock right after the browser (runs once per user).
const P = "applications:plug-office.desktop";
const all = panels();
for (let i = 0; i < all.length; i++) {
    const ws = all[i].widgets("org.kde.plasma.icontasks");
    for (let k = 0; k < ws.length; k++) {
        const w = ws[k];
        w.currentConfigGroup = ["General"];
        let l = w.readConfig("launchers", []);
        if (typeof l === "string") l = l.length ? l.split(",") : [];
        if (l.indexOf(P) >= 0) continue;
        const at = l.indexOf("applications:org.mozilla.firefox.desktop");
        l.splice(at >= 0 ? at + 1 : 0, 0, P);
        w.writeConfig("launchers", l);
        w.reloadConfig();
    }
}
