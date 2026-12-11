// Plug OS first-login defaults. Plasma runs each script in this folder once per user.
const wallpaper = "file:///usr/share/wallpapers/PlugOS/contents/images/3840x2160.png";
const all = desktops();
for (let i = 0; i < all.length; i++) {
  const d = all[i];
  d.wallpaperPlugin = "org.kde.image";
  d.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
  d.writeConfig("Image", wallpaper);
}
