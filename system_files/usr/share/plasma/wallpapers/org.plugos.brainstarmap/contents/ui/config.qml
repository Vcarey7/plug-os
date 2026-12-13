import QtQuick
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami

Kirigami.FormLayout {
    // provided by the wallpaper settings page
    property var configDialog
    property var wallpaperConfiguration
    property real cfg_SpeedDefault: 1.0
    property int cfg_TogetherDefault: 3
    property alias cfg_Speed: speed.value
    property alias cfg_Together: together.value
    QQC2.Slider { id: speed; Kirigami.FormData.label: "Drawing speed:"; from: 0.3; to: 3.0; stepSize: 0.1 }
    QQC2.SpinBox { id: together; Kirigami.FormData.label: "Constellations at once:"; from: 1; to: 8 }
}
