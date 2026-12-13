// Plasma 6 wallpaper entry point for Plug Constellations.
import QtQuick
import org.kde.plasma.plasmoid

WallpaperItem {
    id: root
    StarMap {
        anchors.fill: parent
        speed: root.configuration.Speed || 1.0
        signalCount: root.configuration.Together || 3
        running: root.visible      // pause when the desktop is not shown
    }
}
