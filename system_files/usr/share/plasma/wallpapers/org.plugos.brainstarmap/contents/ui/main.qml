// Plasma 6 wallpaper entry point for the Plug OS Brain Star Map.
import QtQuick
import org.kde.plasma.plasmoid

WallpaperItem {
    id: root
    StarMap {
        anchors.fill: parent
        background: "file:///usr/share/wallpapers/PlugOS/contents/images/3840x2160.png"
        speed: root.configuration.Speed || 1.0
        signalCount: root.configuration.Signals || 16
        // pause when the desktop is not shown
        running: root.visible
    }
}
