// Plug OS: switch every desktop to the live "Constellations" wallpaper.
// Runs once per user (new and existing). Users can switch back in Desktop and Wallpaper settings.
const all = desktops();
for (let i = 0; i < all.length; i++) {
    const d = all[i];
    d.wallpaperPlugin = "org.plugos.brainstarmap";
    d.currentConfigGroup = ["Wallpaper", "org.plugos.brainstarmap", "General"];
    d.writeConfig("Speed", 1.0);
    d.writeConfig("Together", 3);
}
