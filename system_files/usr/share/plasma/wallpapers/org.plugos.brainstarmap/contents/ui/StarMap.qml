// Plug OS "Constellations" live wallpaper.
// A deep-space sky where stars draw themselves into constellations, one line at a time, hold with a
// glowing label, then fade while another forms. Moving the mouse links nearby stars to the cursor
// and wakes the constellation under it. Shooting stars cross now and then.
//
// Performance: the sky is painted once; everything that moves is a small item, so machines without
// a GPU (software renderer) only redraw the small areas that change.
import QtQuick

Item {
    id: map
    property bool running: true
    property int seed: 1214
    property real speed: 1.0              // drawing speed multiplier
    property int signalCount: 3           // constellations visible at the same time
    property int fps: 20
    property var testPointer: null        // previews/tests can set a point here
    property url background: ""           // unused (kept for compatibility)

    readonly property point pointer: testPointer ? testPointer
        : (hover.hovered ? hover.point.position : Qt.point(-9999, -9999))

    HoverHandler { id: hover }

    // ---------------------------------------------------------------- shapes
    // Points are in a unit box; edges index into points. gold = brand constellation.
    readonly property var shapes: [
        { name: "CASSIOPEIA", code: "CAS-01", at: [0.20, 0.20], size: 0.20,
          pts: [[0, 0.2], [0.25, 0.8], [0.5, 0.35], [0.75, 0.85], [1, 0.1]], edges: [[0,1],[1,2],[2,3],[3,4]] },
        { name: "THE PLUG", code: "DPC-00", at: [0.78, 0.22], size: 0.22, gold: true,
          pts: [[0, 1], [0, 0.38], [0, 0], [0.34, 0], [0.52, 0.19], [0.34, 0.38], [0.66, 0.1], [0.86, 0.1], [0.66, 0.29], [0.86, 0.29]],
          edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,1],[6,7],[8,9]] },
        { name: "ORION", code: "ORI-07", at: [0.50, 0.40], size: 0.30,
          pts: [[0.2, 0.05], [0.8, 0.1], [0.42, 0.5], [0.5, 0.53], [0.58, 0.56], [0.18, 1.0], [0.84, 0.95], [0.5, -0.12]],
          edges: [[7,0],[7,1],[0,2],[1,4],[2,3],[3,4],[2,5],[4,6]] },
        { name: "URSA MAJOR", code: "UMA-12", at: [0.27, 0.60], size: 0.26,
          pts: [[0, 0.3], [0.2, 0.25], [0.38, 0.35], [0.52, 0.5], [0.56, 0.85], [0.86, 0.95], [0.92, 0.58]],
          edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]] },
        { name: "CYGNUS", code: "CYG-03", at: [0.72, 0.60], size: 0.22,
          pts: [[0.5, 0.5], [0.5, 0], [0.5, 1.05], [0.05, 0.38], [0.95, 0.45]], edges: [[1,0],[0,2],[3,0],[0,4]] },
        { name: "LYRA", code: "LYR-09", at: [0.92, 0.50], size: 0.13,
          pts: [[0.5, 0], [0.3, 0.4], [0.7, 0.45], [0.25, 0.95], [0.65, 1]], edges: [[0,1],[0,2],[1,2],[1,3],[2,4],[3,4]] },
        { name: "SCORPIUS", code: "SCO-04", at: [0.08, 0.42], size: 0.22,
          pts: [[0.1, 0], [0.2, 0.15], [0.28, 0.35], [0.3, 0.55], [0.4, 0.75], [0.6, 0.88], [0.8, 0.85], [0.9, 0.7], [0.84, 0.58]],
          edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8]] },
        { name: "SINE MACULA", code: "SNM-01", at: [0.52, 0.76], size: 0.24, gold: true,
          pts: [[0, 0.5], [0.17, 0.12], [0.33, 0.5], [0.5, 0.88], [0.67, 0.5], [0.83, 0.12], [1, 0.5]],
          edges: [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6]] }
    ]

    property var cons: []        // placed constellations: {name, code, gold, pts:[{x,y}], edges, cx, cy, r}
    property var field: []       // interactive background stars {x, y}
    property var cstate: []      // per constellation: {phase, t, drawn, alpha, wait}

    function rng(s) { let a = s >>> 0; return function() { a = (a + 0x6D2B79F5) >>> 0; let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } }

    function build() {
        if (width < 50 || height < 50) return;
        const unit = Math.min(width, height * 1.6);
        const out = [];
        for (let i = 0; i < shapes.length; i++) {
            const sh = shapes[i], s = sh.size * unit * 0.62;
            const ox = sh.at[0] * width - s / 2, oy = sh.at[1] * height - s / 2;
            const pts = sh.pts.map(function(p) { return { x: ox + p[0] * s, y: oy + p[1] * s } });
            let cx = 0, cy = 0;
            pts.forEach(function(p) { cx += p.x; cy += p.y });
            cx /= pts.length; cy /= pts.length;
            let r = 0;
            pts.forEach(function(p) { r = Math.max(r, Math.hypot(p.x - cx, p.y - cy)) });
            let minX = 1e9, maxY = -1e9;
            pts.forEach(function(p) { minX = Math.min(minX, p.x); maxY = Math.max(maxY, p.y) });
            out.push({ name: sh.name, code: sh.code, gold: !!sh.gold, pts: pts, edges: sh.edges,
                       cx: cx, cy: cy, r: r + 30, lx: minX, ly: maxY + 18 });
        }
        const R = rng(seed), f = [];
        for (let k = 0; k < 220; k++) f.push({ x: R() * width, y: R() * height });
        const st = [];
        for (let j = 0; j < out.length; j++) st.push({ phase: 0, t: 0, drawn: 0, alpha: 0, wait: 40 + j * 70 });
        field = f; cstate = st; cons = out;
        sky.requestPaint();
    }
    onWidthChanged: rebuild.restart()
    onHeightChanged: rebuild.restart()
    Timer { id: rebuild; interval: 150; onTriggered: map.build() }
    Component.onCompleted: rebuild.restart()

    // ---------------------------------------------------------------- static sky (painted once)
    Canvas {
        id: sky
        anchors.fill: parent
        renderStrategy: Canvas.Cooperative
        onPaint: {
            const g = getContext("2d"); g.reset();
            const W = width, H = height, R = map.rng(map.seed + 3);
            const bg = g.createLinearGradient(0, 0, W * 0.35, H);
            bg.addColorStop(0, "#04050d"); bg.addColorStop(0.55, "#0a0a1f"); bg.addColorStop(1, "#140b2b");
            g.fillStyle = bg; g.fillRect(0, 0, W, H);
            function nebula(x, y, r, c, a) {
                const n = g.createRadialGradient(x, y, 0, x, y, r);
                n.addColorStop(0, "rgba(" + c + "," + a + ")"); n.addColorStop(0.5, "rgba(" + c + "," + a * 0.35 + ")");
                n.addColorStop(1, "rgba(" + c + ",0)");
                g.fillStyle = n; g.fillRect(x - r, y - r, r * 2, r * 2);
            }
            nebula(W * 0.70, H * 0.30, W * 0.45, "92,52,190", 0.22);
            nebula(W * 0.22, H * 0.70, W * 0.40, "28,150,190", 0.12);
            nebula(W * 0.50, H * 0.95, W * 0.50, "120,60,200", 0.14);
            nebula(W * 0.85, H * 0.80, W * 0.22, "232,180,74", 0.05);
            // milky-way band of fine dust
            for (let i = 0; i < 1400; i++) {
                const t = R(), x = t * W, y = H * (0.85 - 0.6 * t) + (R() - 0.5) * H * 0.22;
                g.fillStyle = "rgba(200,210,255," + (0.05 + R() * 0.12) + ")";
                g.fillRect(x, y, 1, 1);
            }
            // faint background stars
            for (let i = 0; i < 700; i++) {
                const x = R() * W, y = R() * H, r = R() < 0.9 ? 0.6 : 1.1;
                g.fillStyle = "rgba(220,226,255," + (0.15 + R() * 0.45) + ")";
                g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
            }
            // the interactive stars, a little brighter, with a soft halo
            const F = map.field;
            for (let i = 0; i < F.length; i++) {
                const s = F[i], warm = (i % 7) === 0;
                const col = warm ? "255,214,140" : "200,220,255";
                const h = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 5);
                h.addColorStop(0, "rgba(" + col + ",0.5)"); h.addColorStop(1, "rgba(" + col + ",0)");
                g.fillStyle = h; g.beginPath(); g.arc(s.x, s.y, 5, 0, Math.PI * 2); g.fill();
                g.fillStyle = "rgba(" + col + ",0.95)"; g.beginPath(); g.arc(s.x, s.y, 1.2, 0, Math.PI * 2); g.fill();
            }
            // constellation stars, always visible (lines come and go)
            const C = map.cons;
            for (let j = 0; j < C.length; j++) {
                const col = C[j].gold ? "255,205,110" : "170,235,255";
                for (let k = 0; k < C[j].pts.length; k++) {
                    const p = C[j].pts[k];
                    const h = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9);
                    h.addColorStop(0, "rgba(" + col + ",0.45)"); h.addColorStop(1, "rgba(" + col + ",0)");
                    g.fillStyle = h; g.beginPath(); g.arc(p.x, p.y, 9, 0, Math.PI * 2); g.fill();
                    g.fillStyle = "rgba(" + col + ",1)"; g.beginPath(); g.arc(p.x, p.y, 1.8, 0, Math.PI * 2); g.fill();
                }
            }
        }
    }

    // ---------------------------------------------------------------- twinkling stars
    Repeater {
        id: twinkles
        model: map.field.length ? 40 : 0
        delegate: Rectangle {
            readonly property var s: map.field[(index * 5 + 3) % map.field.length]
            x: s ? s.x - 2 : 0; y: s ? s.y - 2 : 0
            width: 4; height: 4; radius: 2
            color: index % 3 === 0 ? "#ffe2a8" : "#e4ecff"
            opacity: 0
        }
    }

    // ---------------------------------------------------------------- constellations
    Repeater {
        id: conItems
        model: map.cons.length
        delegate: Item {
            id: con
            anchors.fill: parent
            readonly property var c: map.cons[index]
            property real drawn: 0        // how many edges are drawn (fractional while drawing)
            property real alpha: 0
            readonly property color lineColor: c && c.gold ? "#ffcf6e" : "#8ff0ff"
            opacity: alpha
            visible: alpha > 0.01

            Repeater {
                model: con.c ? con.c.edges.length : 0
                delegate: Item {
                    readonly property var a: con.c.pts[con.c.edges[index][0]]
                    readonly property var b: con.c.pts[con.c.edges[index][1]]
                    readonly property real len: Math.hypot(b.x - a.x, b.y - a.y)
                    readonly property real prog: Math.max(0, Math.min(1, con.drawn - index))
                    x: a.x; y: a.y
                    rotation: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI
                    transformOrigin: Item.TopLeft
                    visible: prog > 0
                    Rectangle {   // glow
                        x: 0; y: -2.5; height: 5; width: parent.len * parent.prog
                        radius: 2.5; color: con.lineColor; opacity: 0.18
                    }
                    Rectangle {   // core line
                        x: 0; y: -0.6; height: 1.2; width: parent.len * parent.prog
                        color: con.lineColor; opacity: 0.85
                    }
                    Rectangle {   // bright tip while drawing
                        visible: parent.prog > 0 && parent.prog < 1
                        x: parent.len * parent.prog - 3; y: -3; width: 6; height: 6; radius: 3
                        color: "white"
                    }
                }
            }
            // star rings light up with the lines
            Repeater {
                model: con.c ? con.c.pts.length : 0
                delegate: Rectangle {
                    readonly property var p: con.c.pts[index]
                    x: p.x - 6; y: p.y - 6; width: 12; height: 12; radius: 6
                    color: "transparent"; border.width: 1; border.color: con.lineColor
                    opacity: 0.55
                }
            }
            // label
            Column {
                x: con.c ? con.c.lx : 0
                y: con.c ? con.c.ly : 0
                spacing: 1
                opacity: Math.max(0, Math.min(1, (con.drawn - (con.c ? con.c.edges.length : 0) + 1)))
                Text {
                    text: con.c ? con.c.name : ""
                    color: con.lineColor
                    font.pixelSize: Math.max(10, map.height * 0.012)
                    font.letterSpacing: 3
                    font.weight: Font.Light
                }
                Row {
                    spacing: 6
                    Rectangle { width: 18; height: 1; color: con.lineColor; opacity: 0.6; anchors.verticalCenter: parent.verticalCenter }
                    Text {
                        text: con.c ? con.c.code + " · " + Math.round(con.c.cx) + "," + Math.round(con.c.cy) : ""
                        color: con.lineColor; opacity: 0.55
                        font.pixelSize: Math.max(8, map.height * 0.009)
                        font.family: "monospace"
                    }
                }
            }
        }
    }

    // ---------------------------------------------------------------- mouse links
    Repeater {
        id: links
        model: 10
        delegate: Item {
            property real len: 0
            visible: false
            transformOrigin: Item.TopLeft
            Rectangle { x: 0; y: -0.5; height: 1; width: parent.len; color: "#a9f3ff"; opacity: 0.7 }
            Rectangle { x: parent.len - 4; y: -4; width: 8; height: 8; radius: 4; color: "transparent"; border.color: "#a9f3ff"; border.width: 1 }
        }
    }
    Rectangle {
        id: cursorRing
        width: 26; height: 26; radius: 13
        x: map.pointer.x - 13; y: map.pointer.y - 13
        color: "transparent"; border.color: "#8ff0ff"; border.width: 1; opacity: 0.35
        visible: map.pointer.x > -1000
    }

    // ---------------------------------------------------------------- shooting star
    Item {
        id: meteor
        property real t: -1
        property real sx: 0; property real sy: 0; property real ang: 0
        visible: t >= 0 && t <= 1
        x: sx + Math.cos(ang) * t * map.width * 0.35
        y: sy + Math.sin(ang) * t * map.width * 0.35
        rotation: ang * 180 / Math.PI
        opacity: t < 0.15 ? t / 0.15 : (1 - t)
        Rectangle {
            x: -140; y: -1; width: 140; height: 2; radius: 1
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0; color: "transparent" }
                GradientStop { position: 1; color: "#ffffff" }
            }
        }
        Rectangle { x: -2; y: -2; width: 4; height: 4; radius: 2; color: "white" }
    }

    // ---------------------------------------------------------------- one ticker drives everything
    property int frame: 0
    property real meteorWait: 200
    Timer {
        interval: Math.round(1000 / map.fps); repeat: true
        running: map.running && map.cons.length > 0
        onTriggered: map.tick()
    }

    function tick() {
        frame++;
        const dtSec = 1 / fps, P = pointer, C = cons, S = cstate;

        // twinkle: a few stars flare and fade
        for (let i = 0; i < twinkles.count; i++) {
            const it = twinkles.itemAt(i); if (!it) continue;
            const ph = (frame * 0.05 * (0.6 + (i % 5) * 0.15) + i * 1.7) % (Math.PI * 2);
            const v = Math.max(0, Math.sin(ph)); it.opacity = v * v * 0.9;
        }

        // how many are currently showing
        let showing = 0;
        for (let j = 0; j < S.length; j++) if (S[j].phase > 0) showing++;

        for (let j = 0; j < C.length; j++) {
            const s = S[j], c = C[j], item = conItems.itemAt(j); if (!item) continue;
            const near = Math.hypot(P.x - c.cx, P.y - c.cy) < c.r;
            if (s.phase === 0) {                                  // waiting
                s.wait--;
                if (near || (s.wait <= 0 && showing < signalCount)) { s.phase = 1; s.drawn = 0; showing++; }
            } else if (s.phase === 1) {                           // drawing lines
                s.alpha = Math.min(1, s.alpha + dtSec * 3);
                s.drawn += dtSec * 2.2 * speed * (near ? 2 : 1);
                if (s.drawn >= c.edges.length + 1) { s.phase = 2; s.t = 0; }
            } else if (s.phase === 2) {                           // holding
                s.t += dtSec;
                if (s.t > 7 && !near) s.phase = 3;
            } else if (s.phase === 3) {                           // fading
                s.alpha -= dtSec * 0.6;
                if (near) { s.phase = 2; s.alpha = 1; s.t = 0; }
                if (s.alpha <= 0) { s.alpha = 0; s.phase = 0; s.drawn = 0; s.wait = Math.round(fps * (4 + (j * 37 % 9))); }
            }
            item.alpha = s.alpha;
            item.drawn = s.drawn;
        }

        // mouse: link the nearest stars to the cursor
        const R = Math.min(width, height) * 0.16, near = [];
        if (P.x > -1000) {
            const F = field;
            for (let k = 0; k < F.length; k++) {
                const d = Math.hypot(F[k].x - P.x, F[k].y - P.y);
                if (d < R) near.push([d, F[k]]);
            }
            near.sort(function(a, b) { return a[0] - b[0] });
        }
        for (let k = 0; k < links.count; k++) {
            const l = links.itemAt(k); if (!l) continue;
            if (k < near.length) {
                const d = near[k][0], s2 = near[k][1];
                l.x = P.x; l.y = P.y; l.len = d;
                l.rotation = Math.atan2(s2.y - P.y, s2.x - P.x) * 180 / Math.PI;
                l.opacity = 0.9 * (1 - d / R);
                l.visible = true;
            } else l.visible = false;
        }

        // shooting star every so often
        if (meteor.t >= 0) {
            meteor.t += dtSec * 1.4;
            if (meteor.t > 1) { meteor.t = -1; meteorWait = fps * (8 + Math.random() * 14); }
        } else if (--meteorWait <= 0) {
            meteor.sx = width * (0.1 + Math.random() * 0.6);
            meteor.sy = height * (0.05 + Math.random() * 0.3);
            meteor.ang = (20 + Math.random() * 25) * Math.PI / 180;
            meteor.t = 0;
        }
    }
}
