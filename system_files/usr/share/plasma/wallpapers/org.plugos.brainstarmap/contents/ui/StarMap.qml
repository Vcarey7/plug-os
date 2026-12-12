// Plug OS "Brain Star Map" live wallpaper.
// A brain drawn as a constellation: stars are neurons, faint lines are connections, and
// golden signals travel the network. Pure QtQuick so it can be previewed outside Plasma.
import QtQuick

Item {
    id: map
    property url background: ""
    property bool running: true
    property int seed: 1214
    property real speed: 1.0          // signal speed multiplier
    property int signalCount: 12

    // brain placement (fractions of the screen)
    readonly property real brainH: Math.min(height * 0.58, width * 0.62 / 1.32)
    readonly property real brainW: brainH * 1.32
    readonly property real brainX: width * 0.60 - brainW / 2
    readonly property real brainY: height * 0.44 - brainH / 2

    property var nodes: []            // [{x,y,r,c}] in pixels
    property var links: []            // [[i,j]]
    property var adj: []              // adjacency lists

    Rectangle { anchors.fill: parent; color: "#120c22" }
    Image {
        anchors.fill: parent
        source: map.background
        fillMode: Image.PreserveAspectCrop
        sourceSize: Qt.size(map.width, map.height)   // decode at screen size, not 4K
        asynchronous: true
        opacity: 0.9
        visible: map.background != ""
    }

    // ---------- geometry ----------
    function rng(s) { let a = s >>> 0; return function() { a = (a + 0x6D2B79F5) >>> 0; let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }
    function ell(u, v, cx, cy, rx, ry) { const a = (u - cx) / rx, b = (v - cy) / ry; return a * a + b * b; }
    function capsule(u, v, x1, y1, x2, y2, r) {
        const dx = x2 - x1, dy = y2 - y1; let t = ((u - x1) * dx + (v - y1) * dy) / (dx * dx + dy * dy);
        t = Math.max(0, Math.min(1, t)); const px = x1 + t * dx - u, py = y1 + t * dy - v;
        return px * px + py * py <= r * r; }
    // Side view of a brain in a 1.32 x 1 box, front on the left.
    function inside(u, v) {
        const cerebrum = ell(u, v, 0.64, 0.42, 0.62, 0.40) <= 1 && v < 0.70 - 0.10 * Math.max(0, (u - 0.75) / 0.5);
        const temporal = ell(u, v, 0.56, 0.60, 0.40, 0.18) <= 1;
        const notch = ell(u, v, 0.90, 0.70, 0.13, 0.09) <= 1;      // gap above the cerebellum
        const cerebellum = ell(u, v, 1.02, 0.76, 0.21, 0.13) <= 1;
        const stem = capsule(u, v, 0.84, 0.70, 0.90, 0.98, 0.055);
        return ((cerebrum || temporal) && !notch) || cerebellum || stem; }
    function region(u, v) {   // 0 cerebrum, 1 cerebellum, 2 stem
        if (ell(u, v, 1.02, 0.76, 0.21, 0.13) <= 1 && !(ell(u, v, 0.64, 0.42, 0.62, 0.40) <= 1)) return 1;
        if (v > 0.80) return 2; return 0; }

    function cortex(u, v) {
        const cerebrum = ell(u, v, 0.64, 0.42, 0.62, 0.40) <= 1 && v < 0.70 - 0.10 * Math.max(0, (u - 0.75) / 0.5);
        const temporal = ell(u, v, 0.56, 0.60, 0.40, 0.18) <= 1;
        return (cerebrum || temporal) && !(ell(u, v, 0.90, 0.70, 0.13, 0.09) <= 1); }

    function build() {
        if (width < 10 || height < 10) return;
        const R = rng(seed), pts = [], ls = [];
        const minD = 0.038;
        function far(u, v, d) { for (let k = 0; k < pts.length; k++) { const p = pts[k];
            const dx = p.u - u, dy = p.v - v; if (dx * dx + dy * dy < d * d) return false; } return true; }
        // a chain of stars along a path; consecutive stars are linked ("bright" lines)
        function chain(path, closed, spacing) {
            const sp = []; let acc = 0;
            for (let k = 0; k + 1 < path.length; k++) {
                const a = path[k], b = path[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
                while (acc <= L) { const t = acc / L; sp.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); acc += spacing; }
                acc -= L;
            }
            let first = -1, prev = -1;
            for (let k = 0; k < sp.length; k++) {
                const u = sp[k][0] + (R() - 0.5) * 0.008, v = sp[k][1] + (R() - 0.5) * 0.008;
                if (!far(u, v, spacing * 0.55)) continue;
                pts.push({ u: u, v: v, line: true }); const id = pts.length - 1;
                if (prev >= 0) ls.push([prev, id, 1]); else first = id;
                prev = id;
            }
            if (closed && first >= 0 && prev !== first) ls.push([prev, first, 1]);
        }
        function contour(test, cx, cy, n) {   // trace a shape's outline by casting rays from its centre
            const out = [];
            for (let k = 0; k <= n; k++) {
                const th = k / n * Math.PI * 2; let r = 0;
                for (let s = 0.002; s < 0.9; s += 0.002) { if (test(cx + Math.cos(th) * s, cy + Math.sin(th) * s)) r = s; }
                out.push([cx + Math.cos(th) * r, cy + Math.sin(th) * r]);
            }
            return out;
        }
        // silhouette: cortex, cerebellum, brain stem
        chain(contour(cortex, 0.62, 0.44, 160), true, 0.034);
        chain(contour(function(u, v) { return ell(u, v, 1.02, 0.76, 0.21, 0.13) <= 1 && !cortex(u, v); }, 1.03, 0.78, 80), false, 0.032);
        chain([[0.80, 0.72], [0.83, 0.86], [0.85, 0.99]], false, 0.034);
        chain([[0.92, 0.88], [0.94, 0.99]], false, 0.034);
        // folds: lateral fissure, central sulcus, gyri, cerebellum folia
        const folds = [
            [[0.26, 0.60], [0.45, 0.54], [0.62, 0.50], [0.78, 0.43], [0.90, 0.36]],
            [[0.60, 0.04], [0.65, 0.17], [0.61, 0.30], [0.66, 0.44]],
            [[0.12, 0.27], [0.24, 0.17], [0.38, 0.14], [0.50, 0.20]],
            [[0.08, 0.44], [0.20, 0.36], [0.34, 0.39], [0.47, 0.30], [0.53, 0.40]],
            [[0.75, 0.10], [0.84, 0.22], [0.98, 0.20], [1.10, 0.30]],
            [[0.76, 0.30], [0.92, 0.30], [1.04, 0.40], [1.18, 0.44]],
            [[0.32, 0.68], [0.50, 0.68], [0.66, 0.62]],
            [[0.88, 0.72], [1.02, 0.70], [1.16, 0.74]],
            [[0.90, 0.80], [1.04, 0.80], [1.18, 0.80]]
        ];
        for (let f = 0; f < folds.length; f++) chain(folds[f], false, 0.036);
        const lineCount = pts.length;
        // scattered interior stars
        for (let a = 0; a < 8000 && pts.length < lineCount + 110; a++) {
            const u = R() * 1.32, v = R();
            if (inside(u, v) && far(u, v, minD * 1.1)) pts.push({ u: u, v: v, line: false });
        }
        const ns = [], ad = [];
        for (let i = 0; i < pts.length; i++) {
            const p = pts[i], big = R() < 0.10;
            ns.push({ x: brainX + p.u / 1.32 * brainW, y: brainY + p.v * brainH,
                      r: (big ? 2.4 : (p.line ? 1.5 : 1.1) + R() * 0.8) * Math.max(1, brainH / 600),
                      gold: big || R() < (p.line ? 0.35 : 0.2), reg: region(p.u, p.v) });
            ad.push([]);
        }
        for (let k = 0; k < ls.length; k++) { ad[ls[k][0]].push(ls[k][1]); ad[ls[k][1]].push(ls[k][0]); }
        // faint web: every star reaches out to its nearest neighbours
        const maxD = minD * 2.2;
        for (let i = 0; i < pts.length; i++) {
            const near = [];
            for (let j = 0; j < pts.length; j++) { if (i === j) continue;
                const d = Math.hypot(pts[i].u - pts[j].u, pts[i].v - pts[j].v);
                if (d < maxD) near.push([d, j]); }
            near.sort(function(a, b) { return a[0] - b[0]; });
            for (let k = 0; k < Math.min(pts[i].line ? 1 : 3, near.length); k++) { const j = near[k][1];
                if (ad[i].indexOf(j) < 0) { ad[i].push(j); ad[j].push(i); ls.push([i, j, 0]); } }
        }
        nodes = ns; links = ls; adj = ad;
        sky.requestPaint();
        net.requestPaint();
    }
    onWidthChanged: rebuild.restart()
    onHeightChanged: rebuild.restart()
    Timer { id: rebuild; interval: 150; onTriggered: map.build() }
    Component.onCompleted: rebuild.restart()

    // faint extra stars around the brain (painted once)
    Canvas {
        id: sky
        anchors.fill: parent
        renderStrategy: Canvas.Cooperative
        onPaint: {
            const g = getContext("2d"); g.reset();
            const R = map.rng(map.seed + 7);
            // soft nebula behind the brain
            const cx = map.brainX + map.brainW * 0.5, cy = map.brainY + map.brainH * 0.45;
            const neb = g.createRadialGradient(cx, cy, 0, cx, cy, map.brainW * 0.75);
            neb.addColorStop(0, "rgba(120,80,220,0.22)");
            neb.addColorStop(0.5, "rgba(90,50,170,0.10)");
            neb.addColorStop(1, "rgba(40,20,80,0)");
            g.fillStyle = neb; g.fillRect(0, 0, width, height);
        }
    }

    // the network itself (painted once; animated by the layers above)
    Canvas {
        id: net
        anchors.fill: parent
        renderStrategy: Canvas.Cooperative
        onPaint: {
            const g = getContext("2d"); g.reset();
            const N = map.nodes, L = map.links;
            g.lineWidth = Math.max(0.8, map.brainH / 900);
            for (let k = 0; k < L.length; k++) {
                const a = N[L[k][0]], b = N[L[k][1]];
                const warm = a.reg === 1 || b.reg === 1, bright = L[k][2] === 1;
                g.strokeStyle = bright ? (warm ? "rgba(240,196,100,0.55)" : "rgba(196,170,255,0.55)")
                                       : (warm ? "rgba(232,182,76,0.14)" : "rgba(170,140,255,0.14)");
                g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
            }
            for (let i = 0; i < N.length; i++) {
                const n = N[i], col = n.gold ? "232,182,76" : "200,185,255";
                const glow = g.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 5);
                glow.addColorStop(0, "rgba(" + col + ",0.55)");
                glow.addColorStop(1, "rgba(" + col + ",0)");
                g.fillStyle = glow; g.beginPath(); g.arc(n.x, n.y, n.r * 5, 0, Math.PI * 2); g.fill();
                g.fillStyle = "rgba(" + col + ",1)";
                g.beginPath(); g.arc(n.x, n.y, n.r, 0, Math.PI * 2); g.fill();
            }
        }
    }

    // ---------- animation: one low-rate ticker drives everything ----------
    property int fps: 12
    property var sigs: []
    property var flashLevel: []

    function newSignal(sg) {
        sg.to = Math.floor(Math.random() * nodes.length); sg.hops = 6 + Math.floor(Math.random() * 14);
        nextHop(sg);
    }
    function nextHop(sg) {
        const nb = adj[sg.to]; sg.from = sg.to;
        if (!nb || nb.length === 0 || sg.hops <= 0) { sg.wait = Math.floor(Math.random() * fps * 2); sg.hops = -1; return; }
        sg.to = nb[Math.floor(Math.random() * nb.length)]; sg.hops--;
        const len = Math.hypot(nodes[sg.to].x - nodes[sg.from].x, nodes[sg.to].y - nodes[sg.from].y);
        sg.t = 0; sg.dt = Math.min(1, 1000 / fps / Math.max(250, len * 14 / speed));
    }
    function resetSignals() {
        const out = [];
        for (let i = 0; i < signalCount; i++) out.push({ from: 0, to: 0, t: 0, dt: 0, hops: -1, wait: i * 4 });
        sigs = out; flashLevel = new Array(nodes.length).fill(0);
    }
    onNodesChanged: resetSignals()
    onSignalCountChanged: resetSignals()

    Timer {
        interval: Math.round(1000 / map.fps); repeat: true
        running: map.running && map.nodes.length > 0
        onTriggered: {
            const S = map.sigs, F = map.flashLevel;
            for (let i = 0; i < S.length; i++) {
                const sg = S[i], it = sigItems.itemAt(i); if (!it) continue;
                if (sg.hops < 0) { if (sg.wait-- <= 0) map.newSignal(sg); it.visible = false; continue; }
                sg.t += sg.dt;
                if (sg.t >= 1) { F[sg.to] = 1; map.nextHop(sg); if (sg.hops < 0) { it.visible = false; continue; } }
                const a = map.nodes[sg.from], b = map.nodes[sg.to];
                it.x = a.x + (b.x - a.x) * sg.t; it.y = a.y + (b.y - a.y) * sg.t; it.visible = true;
            }
            for (let k = 0; k < F.length; k++) {
                if (F[k] <= 0) continue;
                const f = flashes.itemAt(k); F[k] = Math.max(0, F[k] - 1.5 / map.fps);
                if (f) f.opacity = F[k] * 0.75;
            }
        }
    }

    // neurons flash when a signal reaches them
    Repeater {
        id: flashes
        model: map.nodes.length
        delegate: Rectangle {
            readonly property var n: map.nodes[index]
            x: n ? n.x - width / 2 : 0; y: n ? n.y - height / 2 : 0
            width: (n ? n.r : 2) * 9; height: width; radius: width / 2
            color: "#ffd98a"; opacity: 0
        }
    }

    // travelling signals
    Repeater {
        id: sigItems
        model: map.signalCount
        delegate: Item {
            visible: false
            Rectangle { x: -7; y: -7; width: 14; height: 14; radius: 7; color: "#e8b64c"; opacity: 0.25 }
            Rectangle { x: -2.5; y: -2.5; width: 5; height: 5; radius: 2.5; color: "#fff3d6" }
        }
    }
}
