import QtQuick
import QtQuick.Controls as QQC2
import org.kde.kirigami as Kirigami

Kirigami.FormLayout {
    property alias cfg_Speed: speed.value
    property alias cfg_Signals: signals.value
    QQC2.Slider { id: speed; Kirigami.FormData.label: "Signal speed:"; from: 0.3; to: 3.0; stepSize: 0.1 }
    QQC2.SpinBox { id: signals; Kirigami.FormData.label: "Signals:"; from: 0; to: 60 }
}
