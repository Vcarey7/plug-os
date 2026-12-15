// Remy — top-bar panel for the Plug OS assistant. Talks to the per-user Remy service (remyd).
import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.components as PC
import org.kde.plasma.extras as PlasmaExtras
import org.kde.kirigami as Kirigami
import org.kde.plasma.plasma5support as P5Support

PlasmoidItem {
    id: root

    property string url: ""
    property string token: ""
    property var status: ({})
    property var pending: null
    property bool busy: false
    property bool listening: false
    property bool showSettings: false
    property var automations: []
    property var skills: []

    Plasmoid.icon: "remy"
    toolTipMainText: "Remy"
    toolTipSubText: "Your Plug OS assistant (Meta+Space)"

    ListModel { id: chat }

    // ---------- talking to remyd
    P5Support.DataSource {
        id: exec
        engine: "executable"
        connectedSources: []
        onNewData: function(source, data) {
            const parts = (data["stdout"] || "").trim().split(" ");
            if (parts.length === 2) { root.url = parts[0]; root.token = parts[1]; refresh(); }
            disconnectSource(source);
        }
    }
    function loadEndpoint() { exec.connectSource("cat \"$HOME/.config/remy/endpoint\" 2>/dev/null; true") }

    function api(method, path, body, cb, retried) {
        if (!root.url) { loadEndpoint(); cb({ error: "Remy is starting up. Try again in a moment." }); return; }
        const x = new XMLHttpRequest();
        x.open(method, root.url + path);
        x.setRequestHeader("X-Remy-Token", root.token);
        x.setRequestHeader("Content-Type", "application/json");
        x.onreadystatechange = function() {
            if (x.readyState !== XMLHttpRequest.DONE) return;
            if (x.status === 401 && !retried) {      // Remy restarted with a new token
                loadEndpoint();
                retryTimer.job = function() { api(method, path, body, cb, true) };
                retryTimer.start();
                return;
            }
            let r;
            try { r = JSON.parse(x.responseText) } catch (e) { r = { error: "Remy isn't running right now." } }
            cb(r);
        };
        x.send(body ? JSON.stringify(body) : null);
    }
    Timer { id: retryTimer; interval: 600; property var job; onTriggered: if (job) job() }

    function refresh() {
        api("GET", "/status", null, function(r) { if (!r.error) { root.status = r; root.pending = r.pending } });
    }
    function loadSkills() {
        api("GET", "/skills", null, function(r) { root.skills = r.skills || [] });
    }
    function loadAutomations() {
        api("GET", "/automations", null, function(r) { root.automations = r.automations || [] });
    }

    function add(role, text, cloud) { chat.append({ role: role, text: text, cloud: !!cloud }) }   // the list scrolls itself (onCountChanged)

    function handle(r) {
        root.busy = false;
        if (r.error) { add("system", r.error); return; }
        if (r.heard) add("you", r.heard);
        (r.actions || []).forEach(function(a) {
            const res = (a.result && String(a.result).trim().charAt(0) !== "{") ? " — " + a.result : "";
            add("action", (a.approved === false ? "✗ " : "✓ ") + a.tool.replace(/_/g, " ") + res);
        });
        if (r.reply) add("remy", r.reply, r.used === "cloud");
        root.pending = r.pending || null;
        refresh();
    }

    function send(text) {
        text = text.trim();
        if (!text || root.busy) return;
        add("you", text);
        root.busy = true;
        api("POST", "/chat", { message: text }, handle);
    }
    function confirm(ok) {
        if (!root.pending) return;
        const id = root.pending.id;
        root.pending = null;
        root.busy = true;
        api("POST", "/confirm", { id: id, approve: ok }, handle);
    }
    function toggleMic() {
        if (!root.listening) {
            api("POST", "/voice/start", null, function(r) {
                if (r.error) add("system", r.error); else root.listening = true;
            });
        } else {
            root.listening = false;
            root.busy = true;
            api("POST", "/voice/stop", null, handle);
        }
    }

    onExpandedChanged: function(expanded) {
        if (expanded) loadEndpoint();
    }
    Component.onCompleted: loadEndpoint()

    // ---------- the panel
    fullRepresentation: PlasmaExtras.Representation {
        Layout.preferredWidth: Kirigami.Units.gridUnit * 26
        Layout.preferredHeight: Kirigami.Units.gridUnit * 32
        Layout.minimumWidth: Kirigami.Units.gridUnit * 20
        Layout.minimumHeight: Kirigami.Units.gridUnit * 20
        collapseMarginsHint: true

        // put the cursor in the text box whenever the panel opens (Meta+Space)
        Connections {
            target: root
            function onExpandedChanged() { if (root.expanded) focusTimer.restart() }
        }
        Timer { id: focusTimer; interval: 50; onTriggered: input.forceActiveFocus(Qt.PopupFocusReason) }
        Component.onCompleted: focusTimer.restart()

        header: PlasmaExtras.PlasmoidHeading {
            RowLayout {
                anchors.fill: parent
                Kirigami.Icon { source: "remy"; Layout.preferredWidth: Kirigami.Units.iconSizes.medium; Layout.preferredHeight: width }
                ColumnLayout {
                    spacing: 0
                    Layout.fillWidth: true
                    PlasmaExtras.Heading { level: 3; text: "Remy" }
                    PC.Label {
                        Layout.fillWidth: true
                        elide: Text.ElideRight
                        opacity: 0.75
                        font.pointSize: Kirigami.Theme.smallFont.pointSize
                        text: !root.status.mode ? "Starting…"
                            : root.status.gpu_model ? "On your GPU · " + root.status.gpu_model
                              + ((root.status.cloud_brains || []).length ? " · cloud: " + root.status.cloud_brains.join(", ") : "")
                            : (root.status.local_ready ? "On this computer · " + root.status.local_model
                                                       : "Getting my on-device brain ready…")
                              + ((root.status.cloud_brains || []).length ? " · cloud: " + root.status.cloud_brains.join(", ") : "")
                    }
                }
                PC.ComboBox {
                    id: modeBox
                    model: ["Auto", "GPU", "Local", "Cloud"]
                    currentIndex: ["auto", "gpu", "local", "cloud"].indexOf(root.status.mode || "auto")
                    onActivated: function(i) {
                        api("POST", "/settings", { mode: ["auto", "gpu", "local", "cloud"][i] }, function(r) { if (!r.error) root.status = r });
                    }
                    PC.ToolTip.text: "Auto uses your GPU if one is connected, otherwise this computer, and the cloud for big jobs"
                    PC.ToolTip.visible: hovered
                }
                PC.ToolButton {
                    icon.name: "edit-clear-history"
                    onClicked: { chat.clear(); root.pending = null; api("POST", "/reset", null, function() {}) }
                    PC.ToolTip.text: "New conversation"; PC.ToolTip.visible: hovered
                }
                PC.ToolButton {
                    icon.name: "configure"
                    checkable: true
                    checked: root.showSettings
                    onClicked: { root.showSettings = !root.showSettings; if (root.showSettings) { loadAutomations(); loadSkills() } }
                    PC.ToolTip.text: "Settings and automations"; PC.ToolTip.visible: hovered
                }
            }
        }

        ColumnLayout {
            anchors.fill: parent
            spacing: Kirigami.Units.smallSpacing

            // ---- settings
            ColumnLayout {
                visible: root.showSettings
                Layout.fillWidth: true
                Layout.fillHeight: true
                spacing: Kirigami.Units.smallSpacing
                PC.TabBar {
                    id: settingsTabs
                    Layout.fillWidth: true
                    PC.TabButton { text: "Brains" }
                    PC.TabButton { text: "Skills"; onClicked: loadSkills() }
                    PC.TabButton { text: "Automations"; onClicked: loadAutomations() }
                }
                StackLayout {
                    currentIndex: settingsTabs.currentIndex
                    Layout.fillWidth: true
                    Layout.fillHeight: true

                    // brains: your GPU, NVIDIA, OpenRouter, voice
                    PC.ScrollView {
                        id: brainsScroll
                        PC.ScrollBar.horizontal.policy: PC.ScrollBar.AlwaysOff
                        ColumnLayout {
                            width: brainsScroll.availableWidth
                            spacing: Kirigami.Units.smallSpacing
                            PlasmaExtras.Heading { level: 4; text: "Your GPU" }
                            PC.Label {
                                Layout.fillWidth: true; wrapMode: Text.Wrap; opacity: 0.8
                                text: root.status.gpu_model ? "Connected · Remy thinks on your GPU with " + root.status.gpu_model + "."
                                    : root.status.gpu_connected ? "A GPU is saved, but it isn't answering. Is the server switched on?"
                                    : "Rent a GPU server, run the Plug GPU setup on it, and paste the code it prints here. Remy will think on it first."
                            }
                            RowLayout {
                                Layout.fillWidth: true
                                PC.TextField {
                                    id: gpuCodeField
                                    Layout.fillWidth: true
                                    echoMode: TextInput.Password
                                    placeholderText: root.status.gpu_connected ? "Paste a new code to replace it" : "plug-gpu:…"
                                }
                                PC.Button {
                                    text: "Connect"
                                    enabled: gpuCodeField.text.trim().length > 0
                                    onClicked: api("POST", "/settings", { gpu_code: gpuCodeField.text.trim() }, function(r) {
                                        gpuCodeField.text = "";
                                        if (r.error) add("system", r.error); else { root.status = r; add("system", r.gpu_model ? "GPU connected: " + r.gpu_model + "." : "GPU saved. It isn't answering yet.") }
                                    })
                                }
                                PC.Button {
                                    text: "Disconnect"
                                    visible: !!root.status.gpu_connected
                                    onClicked: api("POST", "/settings", { gpu_code: "" }, function(r) { if (!r.error) root.status = r })
                                }
                            }
                            Kirigami.Separator { Layout.fillWidth: true }
                            PlasmaExtras.Heading { level: 4; text: "Free cloud brain (NVIDIA)" }
                            PC.Label {
                                Layout.fillWidth: true; wrapMode: Text.Wrap; opacity: 0.8
                                text: "Get a free key at build.nvidia.com and paste it here. Remy tries NVIDIA first and only uses OpenRouter when NVIDIA is busy. Keys are saved only on this computer."
                            }
                            PC.TextField {
                                id: nvKeyField
                                Layout.fillWidth: true
                                echoMode: TextInput.Password
                                placeholderText: (root.status.cloud_brains || []).indexOf("NVIDIA") >= 0 ? "NVIDIA key saved — paste a new one to replace it" : "nvapi-…"
                            }
                            PC.TextField {
                                id: nvModelField
                                Layout.fillWidth: true
                                text: root.status.nvidia_model || ""
                                PC.ToolTip.text: "NVIDIA model id from build.nvidia.com (one that supports tool calling)"; PC.ToolTip.visible: hovered
                            }
                            PlasmaExtras.Heading { level: 4; text: "Backup cloud brain (OpenRouter)" }
                            PC.TextField {
                                id: keyField
                                Layout.fillWidth: true
                                echoMode: TextInput.Password
                                placeholderText: (root.status.cloud_brains || []).indexOf("OpenRouter") >= 0 ? "OpenRouter key saved — paste a new one to replace it" : "sk-or-…"
                            }
                            PC.TextField {
                                id: modelField
                                Layout.fillWidth: true
                                text: root.status.cloud_model || "openrouter/auto"
                                PC.ToolTip.text: "OpenRouter model id, e.g. openrouter/auto or a :free model"; PC.ToolTip.visible: hovered
                            }
                            PC.CheckBox {
                                id: voiceReply
                                text: "Speak replies after I talk to Remy"
                                checked: root.status.voice_reply !== false
                            }
                            RowLayout {
                                PC.Button {
                                    text: "Save"
                                    icon.name: "document-save"
                                    onClicked: {
                                        const b = { cloud_model: modelField.text.trim(), voice_reply: voiceReply.checked };
                                        if (nvModelField.text.trim().length) b.nvidia_model = nvModelField.text.trim();
                                        if (keyField.text.trim().length) b.openrouter_key = keyField.text.trim();
                                        if (nvKeyField.text.trim().length) b.nvidia_key = nvKeyField.text.trim();
                                        api("POST", "/settings", b, function(r) {
                                            keyField.text = ""; nvKeyField.text = "";
                                            if (r.error) add("system", r.error); else { root.status = r; add("system", "Settings saved.") }
                                        });
                                    }
                                }
                                PC.Button {
                                    text: "Remove NVIDIA key"
                                    visible: (root.status.cloud_brains || []).indexOf("NVIDIA") >= 0
                                    onClicked: api("POST", "/settings", { nvidia_key: "" }, function(r) { if (!r.error) root.status = r })
                                }
                                PC.Button {
                                    text: "Remove OpenRouter key"
                                    visible: (root.status.cloud_brains || []).indexOf("OpenRouter") >= 0
                                    onClicked: api("POST", "/settings", { openrouter_key: "" }, function(r) { if (!r.error) root.status = r })
                                }
                            }
                        }
                    }

                    // skills
                    ColumnLayout {
                        spacing: Kirigami.Units.smallSpacing
                        PC.Label {
                            Layout.fillWidth: true; wrapMode: Text.Wrap; opacity: 0.8
                            text: root.skills.length === 0
                                ? "No skills yet. After Remy does something for you, say “save that as a skill”. Or paste a GitHub link and say “install this skill”."
                                : "Saved how-tos Remy reuses. Say “save that as a skill”, “learn this from <link>”, or correct him while he uses one."
                        }
                        PC.ScrollView {
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            ListView {
                                model: root.skills
                                spacing: Kirigami.Units.smallSpacing
                                delegate: RowLayout {
                                    width: ListView.view.width
                                    PC.CheckBox {
                                        checked: modelData.enabled
                                        onToggled: api("POST", "/skills/toggle", { name: modelData.name, on: checked }, function(r) { root.skills = r.skills || [] })
                                    }
                                    PC.Label {
                                        Layout.fillWidth: true; wrapMode: Text.Wrap
                                        textFormat: Text.StyledText
                                        text: "<b>" + modelData.name + "</b>" + (modelData.origin === "built-in" ? " <i>(comes with Plug OS)</i>" : "")
                                              + "<br>" + modelData.description
                                    }
                                    PC.ToolButton {
                                        icon.name: modelData.origin === "built-in" ? "visibility" : "edit-delete"
                                        visible: modelData.origin !== "built-in"
                                        onClicked: api("POST", "/skills/delete", { name: modelData.name }, function(r) { root.skills = r.skills || [] })
                                        PC.ToolTip.text: "Delete this skill"; PC.ToolTip.visible: hovered
                                    }
                                }
                            }
                        }
                    }

                    // automations
                    ColumnLayout {
                        spacing: Kirigami.Units.smallSpacing
                        PC.Label {
                            visible: root.automations.length === 0
                            Layout.fillWidth: true; wrapMode: Text.Wrap; opacity: 0.8
                            text: "None yet. Ask Remy, e.g. “every weekday at 9 open Plug Office” or “remind me in 20 minutes to stretch”."
                        }
                        PC.ScrollView {
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            ListView {
                                model: root.automations
                                spacing: Kirigami.Units.smallSpacing
                                delegate: RowLayout {
                                    width: ListView.view.width
                                    PC.CheckBox {
                                        checked: modelData.enabled
                                        onToggled: api("POST", "/automations/toggle", { id: modelData.id }, function(r) { root.automations = r.automations || [] })
                                    }
                                    PC.Label {
                                        Layout.fillWidth: true; wrapMode: Text.Wrap
                                        text: "<b>" + modelData.name + "</b> — " + JSON.stringify(modelData.schedule).replace(/[{}"]/g, "").replace(/,/g, ", ")
                                        textFormat: Text.StyledText
                                    }
                                    PC.ToolButton {
                                        icon.name: "edit-delete"
                                        onClicked: api("POST", "/automations/delete", { id: modelData.id }, function() { loadAutomations() })
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // ---- conversation
            PC.ScrollView {
                visible: !root.showSettings
                Layout.fillWidth: true
                Layout.fillHeight: true
                ListView {
                    id: log
                    model: chat
                    onCountChanged: Qt.callLater(positionViewAtEnd)
                    spacing: Kirigami.Units.smallSpacing
                    PlasmaExtras.PlaceholderMessage {
                        anchors.centerIn: parent
                        width: parent.width - Kirigami.Units.gridUnit * 2
                        visible: chat.count === 0
                        iconName: "remy"
                        text: "Hi, I'm Remy"
                        explanation: "Ask me to open apps, find files, switch workspaces, change the volume, set reminders or automate your day. Press the mic to talk."
                    }
                    delegate: Item {
                        width: ListView.view.width
                        height: bubble.height
                        Rectangle {
                            id: bubble
                            readonly property bool mine: model.role === "you"
                            anchors.right: mine ? parent.right : undefined
                            anchors.left: mine ? undefined : parent.left
                            width: Math.min(parent.width * (model.role === "action" ? 1.0 : 0.86), txt.implicitWidth + Kirigami.Units.largeSpacing * 2)
                            height: txt.implicitHeight + Kirigami.Units.largeSpacing
                            radius: Kirigami.Units.cornerRadius * 2
                            color: mine ? "#4B2C8C"
                                 : model.role === "remy" ? Qt.rgba(1, 1, 1, 0.07)
                                 : "transparent"
                            border.color: model.role === "action" ? Qt.rgba(0.91, 0.72, 0.29, 0.5) : "transparent"
                            PC.Label {
                                id: txt
                                anchors.centerIn: parent
                                width: Math.min(implicitWidth, bubble.parent.width * 0.86 - Kirigami.Units.largeSpacing * 2)
                                wrapMode: Text.Wrap
                                textFormat: model.role === "remy" ? Text.MarkdownText : Text.PlainText
                                text: (model.cloud ? "☁ " : "") + model.text
                                opacity: model.role === "system" ? 0.7 : 1
                                font.pointSize: model.role === "action" ? Kirigami.Theme.smallFont.pointSize : Kirigami.Theme.defaultFont.pointSize
                                color: model.role === "action" ? "#E8B84A" : Kirigami.Theme.textColor
                            }
                        }
                    }
                }
            }

            // ---- approval card
            Rectangle {
                visible: !!root.pending && !root.showSettings
                Layout.fillWidth: true
                implicitHeight: card.implicitHeight + Kirigami.Units.largeSpacing * 2
                radius: Kirigami.Units.cornerRadius * 2
                color: Qt.rgba(0.91, 0.72, 0.29, 0.12)
                border.color: "#E8B84A"
                ColumnLayout {
                    id: card
                    anchors.fill: parent
                    anchors.margins: Kirigami.Units.largeSpacing
                    PC.Label { text: "Remy wants to:"; font.bold: true }
                    PC.Label { Layout.fillWidth: true; wrapMode: Text.Wrap; text: root.pending ? root.pending.description : "" }
                    RowLayout {
                        PC.Button { text: "Allow"; icon.name: "dialog-ok-apply"; onClicked: confirm(true) }
                        PC.Button { text: "Don't"; icon.name: "dialog-cancel"; onClicked: confirm(false) }
                    }
                }
            }

            // ---- input
            RowLayout {
                visible: !root.showSettings
                Layout.fillWidth: true
                PC.BusyIndicator { visible: root.busy; Layout.preferredWidth: Kirigami.Units.iconSizes.medium; Layout.preferredHeight: width }
                PC.TextField {
                    id: input
                    Layout.fillWidth: true
                    enabled: !root.busy && !root.pending
                    placeholderText: root.listening ? "Listening… press the mic again when you're done" : "Ask Remy…"
                    onAccepted: { send(text); text = "" }
                }
                PC.ToolButton {
                    icon.name: root.listening ? "media-record" : "audio-input-microphone"
                    icon.color: root.listening ? "#E8B84A" : Kirigami.Theme.textColor
                    enabled: !root.busy && !root.pending && root.status.voice !== false
                    onClicked: toggleMic()
                    PC.ToolTip.text: root.listening ? "Stop and send" : "Talk to Remy"; PC.ToolTip.visible: hovered
                }
                PC.ToolButton {
                    icon.name: "document-send"
                    enabled: !root.busy && !root.pending && input.text.length > 0
                    onClicked: { send(input.text); input.text = "" }
                }
            }
        }
    }
}
