"use strict";
/* Draws Elora on a canvas, 400 x 470 units. She sits still; hair, cloth, and ribbons only move when her arms sweep.
   Elora.set(...) shows a state, Elora.swoop() summons the arms, Elora.bloom(...) grows a flower on the staff. */
const Elora = (() => {
  const W = 400, H = 470, CX = 200, CY = 200, TAU = Math.PI * 2;
  const canvas = document.getElementById("portrait"), ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let g = ctx, scale = 1, back = null;
  const REST = 2;
  let t = REST, gust = 0, armsOn = false, armsA = 0, swoopT = -1, blooms = [], motes = [], last = 0, visible = true, raf = 0;
  const FLOWERS = { rose: "#f59ab5", coral: "#ff8566", peach: "#ffb27a", sun: "#ffd75e", lilac: "#bfa2f0", violet: "#8d7be8", sky: "#7cc4f5", blue: "#4f8fe6", mint: "#8fdcc0", white: "#ffffff", red: "#e8536a", tangerine: "#ff9a3d" };

  /* ---------- small tools ---------- */
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, out = k => 1 - Math.pow(1 - k, 3);
  const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], k))).join()})`; };
  const rng = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  const lin = (x0, y0, x1, y1, ...stops) => { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => l.addColorStop(o, c)); return l; };
  const P = d => new Path2D(d);
  function smooth(pts, move = true) {
    if (move) g.moveTo(pts[0][0], pts[0][1]); else g.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    const e = pts[pts.length - 1]; g.lineTo(e[0], e[1]);
  }
  // A curve that starts somewhere and drifts: its direction bends steadily and ripples with time.
  function drift(x, y, dir, len, bend, wave, freq, phase, n = 16) {
    const pts = [[x, y]], s = len / n;
    for (let i = 1; i <= n; i++) {
      const k = i / n, a = dir + bend * k + (wave * (1 + gust * .9)) * k * Math.sin(freq * k * TAU - t * 1.15 + phase) - gust * .35 * k;
      x += Math.cos(a) * s; y += Math.sin(a) * s; pts.push([x, y]);
    }
    return pts;
  }
  // Fills a curve with a width that changes along it.
  function ribbon(pts, width, fill, line) {
    const L = [], R = [], n = pts.length - 1;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, w = width(i / n) / 2;
      L.push([p[0] - dy / m * w, p[1] + dx / m * w]); R.unshift([p[0] + dy / m * w, p[1] - dx / m * w]);
    });
    g.beginPath(); smooth(L); smooth(R, false); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.strokeStyle = line; g.lineWidth = .7; g.stroke(); }
  }
  const taper = (a, mid, b) => k => k < .35 ? lerp(a, mid, k / .35) : lerp(mid, b, (k - .35) / .65);
  // Cloth hanging between two drifting edges, with fold lines between them.
  function cloth(A, B, fill, folds, dark, light, hem = 0, phase = 0) {
    const n = A.length - 1, a = A[n], b = B[n], hemPts = [];
    for (let i = 0; i <= 10; i++) { const k = i / 10; hemPts.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * hem + Math.sin(k * 13 + t * 1.2 + phase) * 4 * Math.sin(k * Math.PI)]); }
    g.beginPath(); smooth(A); smooth(hemPts, false); smooth([...B].reverse(), false); g.closePath();
    g.fillStyle = fill; g.fill(); g.save(); g.clip();
    for (let f = 1; f <= folds; f++) {
      const k = f / (folds + 1) + .03 * Math.sin(f * 2.3 + phase), pts = A.map((p, i) => [lerp(p[0], B[i][0], k), lerp(p[1], B[i][1], k)]), w = Math.hypot(a[0] - b[0], a[1] - b[1]) / (folds + 1);
      g.globalAlpha = .5; const e = pts[n], c = f % 2 ? dark : light; ribbon(pts, q => .5 + q * w * .6, lin(pts[0][0], pts[0][1], e[0], e[1], [0, c], [.4, c], [.93, c.replace(/[\d.]+\)$/, "0)")])); g.globalAlpha = 1;
    }
    g.restore(); g.beginPath(); smooth(hemPts); g.strokeStyle = "rgba(150,186,220,.55)"; g.lineWidth = .9; g.stroke();
  }

  /* ---------- flowers ---------- */
  function flower(x, y, r, color, open = 1, turn = 0, kind = 0) {
    if (open <= 0) return;
    const pale = color === "#ffffff", edge = pale ? "#a9c8e4" : mix(color, "#8a2b52", .28), deep = pale ? "#cfe3f5" : mix(color, "#ffffff", .1), soft = pale ? "#ffffff" : mix(color, "#ffffff", .62);
    g.save(); g.translate(x, y); g.rotate(turn); g.lineJoin = "round";
    for (const [n, size, off] of [[[5, 1, 0], [8, 1, 0], [6, 1, 0]], [[5, .68, .6], [8, .66, .4], [6, .7, .52]], [[4, .4, .2], [5, .36, .2], [0, 0, 0]]].map(l => l[kind % 3])) {
      const o = clamp(open * 1.5 - (1 - size) * .4), L = r * size * out(o), wide = [.62, .36, .5][kind % 3] * o + .05;
      for (let i = 0; i < n; i++) {
        g.save(); g.rotate(off + i * TAU / n + (1 - o) * 1.2);
        const notch = kind % 3 === 0 ? .9 : 1.02;
        g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .25, -L * wide, L * .82, -L * wide * 1.35, L * notch, -L * .06); g.lineTo(L * (notch - (kind % 3 === 0 ? .05 : -.02)), 0); g.lineTo(L * notch, L * .06); g.bezierCurveTo(L * .82, L * wide * 1.35, L * .25, L * wide, 0, 0);
        const q = g.createRadialGradient(0, 0, 0, 0, 0, Math.max(L, .1)); q.addColorStop(0, deep); q.addColorStop(1, soft); g.fillStyle = q; g.fill(); g.strokeStyle = edge; g.lineWidth = Math.max(.45, r * .035); g.stroke();
        g.beginPath(); g.moveTo(L * .2, 0); g.lineTo(L * .6, 0); g.globalAlpha = .5; g.stroke(); g.restore();
      }
    }
    const c = clamp(open * 2 - 1); g.fillStyle = "#f6b45c";
    for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(Math.cos(i * TAU / 6) * r * .13 * (i < 6), Math.sin(i * TAU / 6) * r * .13 * (i < 6), r * .055 * c, 0, TAU); g.fill(); }
    g.restore();
  }
  function leaf(x, y, len, a, color = "#a9cbe2") {
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, -len * .32, len, 0); g.quadraticCurveTo(len * .5, len * .32, 0, 0); g.fillStyle = color; g.fill();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(len * .85, 0); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = .7; g.stroke(); g.restore();
  }

  /* ---------- the still part behind her ---------- */
  function backdrop() {
    back = document.createElement("canvas"); back.width = canvas.width; back.height = canvas.height;
    g = back.getContext("2d"); g.scale(scale, scale);
    const d = g.createRadialGradient(CX, CY - 20, 20, CX, CY, 150); d.addColorStop(0, "#ffffff"); d.addColorStop(.6, "#e6f2fc"); d.addColorStop(1, "#c5def4");
    g.fillStyle = d; g.beginPath(); g.arc(CX, CY, 146, 0, TAU); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 1.2; for (const r of [139, 118]) { g.beginPath(); g.arc(CX, CY, r, 0, TAU); g.stroke(); }
    const r = rng(77);
    for (let i = 0; i < 74; i++) { const a = r() * TAU, d = 143 + (r() - .5) * 20; leaf(CX + Math.cos(a) * d, CY + Math.sin(a) * d, 12 + r() * 13, a + (r() - .5) * 2.8, ["#b5d2e8", "#cfe2f1", "#9cc0dc"][Math.floor(r() * 3)]); }
    const spots = []; for (let i = 0; i < 46; i++) spots.push([i / 46 * TAU + r() * .1, 144 + (r() - .5) * 17, 6 + r() * r() * 14]);
    spots.sort((a, b) => a[2] - b[2]).forEach(([a, d, s], i) => flower(CX + Math.cos(a) * d, CY + Math.sin(a) * d, s, i % 9 === 4 ? "#ffd2ae" : i % 7 === 2 ? "#cfe3fb" : "#ffffff", 1, r() * 6, i));
    g = ctx;
  }

  /* ---------- astral arms ---------- */
  const SH = [[148, 214], [254, 214]];
  function hands() {   // where each hand is: side 0 is on the left of the picture
    const rest = s => s ? [321, 124, -1.32] : [79, 124, Math.PI + 1.32];
    if (swoopT < 0) return [0, 1].map(rest);
    // Down and together, out and one and a third times around, then settle.
    return [0, 1].map(s => {
      const k = swoopT, side = s ? 1 : -1, turn = ease(clamp((k - .1) / .68)), a = Math.PI / 2 - side * (.25 + turn * (TAU + 1.88)), R = 40 + 98 * out(clamp(k / .3));
      const p = [CX + Math.cos(a) * R, CY - 4 + Math.sin(a) * R, a], e = rest(s), q = ease(clamp((k - .68) / .3)); let da = (e[2] - p[2]) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
      return [lerp(p[0], e[0], q), lerp(p[1], e[1], q), p[2] + da * q];
    });
  }
  function astralArm(s, [hx, hy, ang], alpha) {
    const [sx, sy] = SH[s], dx = hx - sx, dy = hy - sy, D = Math.max(20, Math.hypot(dx, dy)), up = Math.max(80, D / 2 + 2), h = Math.sqrt(Math.max(0, up * up - D * D / 4)), side = s ? 1 : -1;
    let ex = (sx + hx) / 2 - dy / D * h, ey = (sy + hy) / 2 + dx / D * h; const ex2 = (sx + hx) / 2 + dy / D * h, ey2 = (sy + hy) / 2 - dx / D * h;
    if (ex2 * side + ey2 * .6 > ex * side + ey * .6) { ex = ex2; ey = ey2; }
    const pts = []; for (let i = 0; i <= 18; i++) { const k = i / 18, q = 1 - k; pts.push([q * q * q * sx + 3 * q * q * k * lerp(sx, ex, .82) + 3 * q * k * k * lerp(hx, ex, .75) + k * k * k * hx, q * q * q * sy + 3 * q * q * k * lerp(sy, ey, .82) + 3 * q * k * k * lerp(hy, ey, .75) + k * k * k * hy]); }
    g.save(); g.globalAlpha = alpha;
    for (let i = 0; i < 3; i++) { const p = pts[5 + i * 4]; ribbon(drift(p[0], p[1], Math.PI / 2 + side * -.5, 34 + i * 7, side * -.9, .9, 1, i * 2 + s, 9), k => 5 * (1 - k), "rgba(100,176,240,.4)"); }
    const w = k => lerp(26, 13, k) + Math.sin(k * Math.PI) * 5 - Math.exp(-Math.pow((k - .55) * 9, 2)) * 3;
    g.shadowColor = "#3d9cf5"; g.shadowBlur = 14 * scale;
    ribbon(pts, w, lin(sx, sy, hx, hy, [0, "rgba(110,180,240,.12)"], [.25, "rgba(84,164,238,.66)"], [1, "rgba(134,200,252,.92)"]), "#2f86d4"); g.shadowBlur = 0;
    ribbon(pts.map(([x, y]) => [x - 2, y - 2]), k => w(k) * .3, "rgba(255,255,255,.55)");
    for (const k of [12, 13.5, 15]) { const p = pts[Math.floor(k)], q = pts[Math.floor(k) + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]); g.save(); g.translate(lerp(p[0], q[0], k % 1), lerp(p[1], q[1], k % 1)); g.rotate(a + .22); g.beginPath(); g.ellipse(0, 0, 2, w(k / 18) / 2 + .8, 0, -Math.PI / 2, Math.PI / 2); g.strokeStyle = "#f08a3c"; g.lineWidth = 2; g.stroke(); g.restore(); }
    // an open palm: one silhouette in dark blue, then the same shape a little thinner in light blue
    g.translate(hx, hy); g.rotate(ang); g.scale(1.06, side * 1.06); g.lineCap = "round"; g.lineJoin = "round";
    const hand = (grow, color) => {
      g.strokeStyle = color; g.fillStyle = color;
      for (const [y, a, l, wd] of [[-7.6, -.2, 21, 4.6], [-2.6, -.06, 25, 4.8], [2.5, .08, 23, 4.7], [7.2, .26, 17, 4.1]]) { g.lineWidth = wd + grow; g.beginPath(); g.moveTo(12, y); g.lineTo(12 + Math.cos(a) * l * .55, y + Math.sin(a) * l * .55); g.lineTo(12 + Math.cos(a * 1.5) * l, y + Math.sin(a * 1.5) * l); g.stroke(); }
      g.lineWidth = 6.4 + grow; g.beginPath(); g.moveTo(1, -6); g.quadraticCurveTo(6, -13, 14, -17); g.stroke();
      g.lineWidth = 5 + grow; g.beginPath(); g.moveTo(-4, -4); g.lineTo(3, -7.5); g.lineTo(13, -7.6); g.lineTo(13, 6.8); g.lineTo(3, 7); g.lineTo(-4, 4); g.closePath(); g.fill(); g.stroke();
    };
    hand(1.7, "#2f86d4"); hand(0, "#a9d9ff");
    g.strokeStyle = "rgba(47,134,212,.55)"; g.lineWidth = .9; g.beginPath(); g.moveTo(11, -8); g.quadraticCurveTo(7, -2, 10, 7); g.moveTo(2, -7); g.quadraticCurveTo(8, -1, 3, 6); g.stroke();
    g.restore();
  }
  function trails() {
    if (swoopT < 0) return;
    const now = swoopT; g.save(); g.lineCap = "round";
    for (let s = 0; s < 2; s++) for (let j = 0; j < 4; j++) {
      const pts = []; for (let i = 0; i < 40; i++) { swoopT = clamp(now - i * .0062, .02); const [x, y] = hands()[s], d = Math.hypot(x - CX, y - CY) || 1, o = 1 + (j - 1.5) * 9 / d + Math.sin(i * .25 + j) * .012; pts.push([CX + (x - CX) * o, CY + (y - CY) * o]); }
      g.globalAlpha = .8 * clamp((1 - now) * 4); ribbon(pts, k => (j === 1 ? 7 : 3) * (1 - k), ["#f79a52", "#4f9fea", "#ffffff", "#8cc6fa"][j]);
    }
    swoopT = now; g.restore();
  }

  /* ---------- Elora ---------- */
  const HAIR = ["#5a1d10", "#742a15", "#8f3a1c", "#a84a25", "#64220f"], INK = "#2b1512";
  const SKIN = "#f1d3c3", SHADE = "#cf9a84", DEEP = "#a8654f";
  const shape = (d, fill, line, w = 1) => { const p = P(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } return p; };
  function thinBraid(pts, w0, w1) {
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [x, y] = pts[i], [x2, y2] = pts[i + 1], a = Math.atan2(y2 - y, x2 - x), w = lerp(w0, w1, i / n), l = Math.hypot(x2 - x, y2 - y), s = i % 2 ? 1 : -1;
      g.save(); g.translate(x, y); g.rotate(a + s * .42); g.beginPath(); g.ellipse(l * .5, s * w * .2, l * .85, w * .46, 0, 0, TAU); g.fillStyle = s > 0 ? "#9c4322" : "#bd6236"; g.fill(); g.strokeStyle = "rgba(50,16,8,.75)"; g.lineWidth = .7; g.stroke(); g.restore();
    }
    for (const [at, c] of [[.3, "#3f8fe0"], [.36, "#e8ab35"], [.62, "#3f8fe0"], [.68, "#e8ab35"], [.96, "#e8ab35"]]) {
      const i = Math.min(n - 1, Math.floor(at * n)), [x, y] = pts[i], a = Math.atan2(pts[i + 1][1] - y, pts[i + 1][0] - x), w = lerp(w0, w1, at); g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = c; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); g.moveTo(0, -w * .62); g.lineTo(1, w * .62); g.stroke(); g.restore();
    }
    const e = pts[n]; for (let i = 0; i < 3; i++) ribbon(drift(e[0], e[1], Math.atan2(e[1] - pts[n - 1][1], e[0] - pts[n - 1][0]) + (i - 1) * .3, 13, .2, .3, 1, i, 6), k => 2.6 * (1 - k), HAIR[i + 1]);
  }
  function backHair() {
    const r = rng(21);
    for (let i = 0; i < 46; i++) {
      const right = i % 5 !== 0, x = right ? lerp(196, 232, r()) : lerp(166, 190, r()), y = lerp(80, 128, r());
      ribbon(drift(x, y, right ? lerp(-.25, 1.35, r()) : lerp(1.75, 2.25, r()), right ? 105 + r() * 85 : 70 + r() * 50, right ? lerp(0, .75, r()) : -.5, 1.15 + r() * .5, 1.6, 1.2 + r() * 1.5, 26), taper(8, 8 + r() * 6, .2), HAIR[i % 5], "rgba(40,12,6,.35)");
    }
    for (let i = 0; i < 16; i++) ribbon(drift(lerp(205, 232, r()), lerp(82, 124, r()), lerp(-.1, 1.2, r()), 105 + r() * 70, lerp(0, .7, r()), 1.1, 1.4, 1.3 + r(), 24), taper(.5, 1.6, .1), i % 3 ? "rgba(214,124,72,.75)" : "rgba(40,12,6,.6)");
  }
  function backCloth() {
    // the loose end of her empty left sleeve
    cloth(drift(270, 250, .1, 118, .75, .55, .8, .5), drift(262, 264, .85, 104, .3, .5, .8, 1), lin(266, 255, 352, 330, [0, "#c9551a"], [.4, "#ee9a5e"], [.85, "#fdebdc"], [1, "#ffffff"]), 4, "rgba(150,56,12,.5)", "rgba(255,236,220,.6)", 4, 1);
    for (let i = 0; i < 2; i++) ribbon(drift(232, 306, .15 + i * .4, 142 - i * 22, .7, .7, 1.1, i * 1.4), k => Math.sin(k * Math.PI * .92 + .16) * (9 - i * 2) + .4, ["#2f6fb8", "#5fa3e2"][i], "rgba(16,44,92,.5)");
    // the back of the robe, falling behind her knees
    cloth(drift(176, 312, 2.75, 150, -1.15, .3, .7, 0), drift(214, 330, 1.75, 118, .2, .3, .7, .9), lin(170, 330, 110, 450, [0, "#b84a14"], [.5, "#ec9860"], [1, "#ffffff"]), 6, "rgba(140,50,10,.45)", "rgba(255,236,220,.5)", 12, 2);
    cloth(drift(186, 330, 1.4, 118, -.1, .3, .7, .4), drift(226, 312, .38, 166, 1.1, .34, .7, 1.2), lin(230, 330, 300, 450, [0, "#b84a14"], [.5, "#ec9860"], [1, "#ffffff"]), 6, "rgba(140,50,10,.45)", "rgba(255,236,220,.5)", 12, 3);
  }
  function lap() {
    // crossed legs in dark blue; the robe covers her feet
    const blue = lin(0, 312, 0, 402, [0, "#2c5c9c"], [.55, "#234a82"], [1, "#16305c"]);
    for (const m of [-1, 1]) {
      g.save(); g.translate(201, 0); g.scale(m, 1); g.lineCap = "round"; g.lineJoin = "round";
      // thigh out to the knee, then the shin folding back in and down
      shape("M24 304C62 304 104 322 121 346C130 360 124 372 110 377C80 387 44 402 4 412L-30 396L-20 340Z", blue, INK, 1.2);
      shape("M99 353C76 356 48 368 12 392", null, INK, 1.2);
      shape("M99 353C104 352 110 354 113 358M104 368C82 376 60 384 38 396M92 364C78 368 64 374 52 382M112 366C112 370 109 373 105 375", null, "rgba(8,20,46,.6)", 1.2);
      shape("M70 322C90 328 106 338 115 350M96 359C78 363 58 371 38 384", null, "rgba(150,196,240,.6)", 1.3);
      // robe thrown over the thigh
      shape("M30 302C58 304 88 316 104 334C90 338 76 348 64 362C52 374 38 384 18 390L-10 340Z", lin(30, 302, 60, 384, [0, m < 0 ? "#cf5a1c" : "#b84a14"], [.6, m < 0 ? "#e07a3a" : "#cd6728"], [1, "#f3b182"]), INK, 1.1);
      shape("M44 310C62 318 78 328 88 340M38 314C52 328 60 344 62 360M32 316C40 336 42 358 38 376", null, "rgba(84,28,6,.5)", 1.1); g.restore();
    }
    cloth(drift(180, 312, 1.74, 132, .1, .2, .7, .3), drift(222, 312, 1.4, 134, -.06, .2, .7, 1), lin(200, 312, 200, 440, [0, "#d9611f"], [.5, "#f2a26a"], [1, "#ffffff"]), 6, "rgba(150,56,12,.5)", "rgba(255,240,228,.6)", 7, 0);
  }
  function torso() {
    // neck and chest
    shape("M184 146L183 174C174 185 158 190 146 196L200 262L256 196C244 190 228 185 218 174L217 146Z", SKIN);
    shape("M184 150C190 166 210 168 217 152L218 174C222 182 234 187 246 192L222 226C214 210 208 192 206 180C196 178 188 170 184 160Z", SHADE);
    shape("M184 166C190 182 196 192 200 200M217 168C212 182 206 192 202 200M164 197C176 195 188 199 196 206M238 197C226 195 214 199 206 206", null, DEEP, 1.1);
    // dark wrap across the chest
    shape("M172 226C186 236 214 236 232 224L230 270L172 270Z", "#1b3a6b", INK, 1); shape("M174 238C190 246 214 246 230 236M174 250C190 258 214 258 230 248", null, "rgba(130,176,226,.6)", 1);
    // robe
    const L = "M176 180C160 188 146 192 138 206C132 222 140 246 152 264C160 278 165 290 167 306L206 306C212 290 208 276 198 258C184 236 176 208 176 180Z", R = "M226 180C242 188 256 192 264 206C270 222 262 246 250 264C242 278 237 290 235 306L196 306C192 288 202 268 212 250C222 230 227 206 226 180Z";
    shape(R, lin(210, 190, 262, 290, [0, "#cf5c1e"], [1, "#a9420f"]), INK, 1.1); shape("M232 181C234 210 226 240 206 272L196 262C213 238 223 206 222 178Z", "#dfe6ee", INK, .9);
    shape(L, lin(146, 196, 204, 300, [0, "#f08a45"], [.5, "#dc6a26"], [1, "#b84a14"]), INK, 1.1);
    shape("M148 214C156 236 166 254 176 300M160 200C164 230 178 258 190 300M254 214C246 236 238 256 228 300M242 202C240 226 228 256 214 298", null, "rgba(84,28,6,.5)", 1.1);
    shape("M170 182C168 214 180 242 194 262C204 276 207 292 203 306L212 306C217 290 213 274 203 256C190 234 180 208 180 178Z", "#f7f4ef", INK, .9);
    // sash, cord, and dagger
    shape("M240 262L246 266L238 288L230 285Z", "#5d3a28", INK, 1); shape("M233 283L243 288L241 292L230 287Z", "#c9ced6", INK, .9); shape("M241 259L248 262L247 267L239 264Z", "#c9ced6", INK, .9);
    shape("M165 292C186 300 216 300 237 291L240 318C216 327 186 327 162 318Z", lin(162, 0, 240, 0, [0, "#3a78bf"], [.45, "#27579a"], [1, "#163766"]), INK, 1.1);
    shape("M165 300C186 308 216 308 238 299M163 310C186 318 216 318 239 309", null, "rgba(150,196,240,.6)", 1);
    shape("M163 304C186 313 216 313 239 303", null, "#e8ab35", 2);
  }
  function emptySleeve() {
    shape("M250 194C270 200 282 222 284 250L262 262C254 248 248 232 246 214Z", lin(250, 200, 282, 256, [0, "#c9551a"], [1, "#9c3c0e"]), INK, 1.1);
    shape("M256 212C262 228 268 242 270 254M268 210C274 226 278 240 278 250", null, "rgba(70,22,4,.5)", 1);
    shape("M259 256C268 256 278 251 286 245L289 254C281 261 271 266 262 266Z", "#f7f4ef", INK, .9); shape("M261 261C270 260 280 256 287 250", null, "#8d9bb0", .9);
  }
  const SPOTS = [[108, 96, 17], [126, 106, 11], [97, 118, 11], [118, 126, 11], [101, 138, 10], [114, 147, 9], [98, 160, 8], [111, 170, 8], [90, 280, 8], [103, 300, 8]];
  const stick = k => [lerp(111, 86, k), lerp(112, 440, k)];
  function staff() {
    const line = []; for (let i = 0; i <= 8; i++) { const [x, y] = stick(i / 8); line.push([x + Math.sin(i * 2.1) * 1.3, y]); }
    ribbon(line, k => lerp(7.5, 4.5, k), lin(94, 0, 112, 0, [0, "#4d3224"], [.55, "#94694c"], [1, "#5d3d2b"]), INK);
    ribbon([[111, 116], [114, 102], [106, 90], [95, 95], [96, 106], [103, 106]], k => lerp(7.5, 2.4, k), "#7d573f", INK); ribbon([[110, 128], [119, 121], [124, 110]], k => lerp(4.5, .8, k), "#7d573f", INK);
    g.strokeStyle = "#5f9a78"; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= 40; i++) { const k = i / 40 * .3, [x, y] = stick(k); g[i ? "lineTo" : "moveTo"](x + Math.sin(i * .42) * 5.5, y); } g.stroke();
    for (let i = 0; i < 6; i++) { const [x, y] = stick(.03 + i * .05); leaf(x + (i % 2 ? 4 : -4), y, 10, i % 2 ? -.5 : Math.PI + .5, "#7fb894"); }
    blooms.forEach((b, i) => { const [x, y, r] = SPOTS[i % 10]; flower(x, y, r * (b.age < 1 ? 1 + .25 * Math.sin(b.age * Math.PI) : 1), FLOWERS[b.color] || "#ffffff", b.age, b.turn, b.kind); });
  }
  function rightArm() {
    const sway = gust * 14;
    // sleeve slid down to the elbow
    shape(`M154 193C134 199 126 226 112 258C103 272 96 284 97 296C${98 + sway * .5} 326 ${104 + sway} 352 ${114 + sway} 374C${126 + sway * .8} 350 142 324 151 300C158 282 162 262 160 240Z`, lin(140, 200, 116, 372, [0, "#f08a45"], [.45, "#dc6a26"], [.75, "#f3b182"], [1, "#ffffff"]), INK, 1.1);
    shape(`M146 208C140 236 130 262 122 284M154 226C150 254 142 280 132 302M108 312C${110 + sway * .4} 330 ${113 + sway * .8} 346 ${116 + sway} 360M122 306C${122 + sway * .3} 324 ${122 + sway * .6} 338 ${121 + sway * .8} 350`, null, "rgba(84,28,6,.5)", 1.1);
    shape("M98 292C96 280 106 270 116 270C126 272 130 284 124 296C116 304 102 304 98 292Z", "#6b260a", INK, 1);
    // forearm, wrapped to the knuckles
    shape("M104 294C98 278 94 262 95 247L110 244C114 256 121 272 122 288C118 298 109 300 104 294Z", "#f3efe8", INK, 1.1);
    shape("M112 245C116 258 121 272 122 288C119 295 115 298 111 298C114 280 111 262 106 246Z", "#cfd3da");
    shape("M96 256L112 250M96 266L116 258M98 276L119 267M101 286L121 277", null, "#8d93a0", 1.1);
    // fist closed around the staff
    shape("M90 219C89 213 94 210 101 210C108 209 114 212 115 219L115 238C114 246 108 249 101 249C94 249 90 245 90 239Z", "#ece7df", INK, 1.2);
    shape("M108 211C113 212 115 215 115 220L115 238C114 245 110 248 105 249C110 238 110 222 108 211Z", "#c3c8d1");
    shape("M91 220C96 218 101 219 105 221M91 229C96 227 101 228 105 230M91 238C96 236 101 237 105 239", null, INK, 1.1);
    shape("M115 217C110 213 103 213 97 216C95 219 97 222 101 222C106 222 111 224 114 227Z", SKIN, INK, 1);
  }
  function head() {
    g.save(); g.translate(201, 121); g.rotate(-.035); g.scale(.64, .64); g.lineCap = "round"; g.lineJoin = "round";
    const both = f => { for (const m of [1, -1]) { g.save(); g.scale(m, 1); f(m); g.restore(); } };
    both(m => { shape("M42 -4C52 -20 68 -30 86 -36C82 -14 66 10 44 20Z", m > 0 ? SHADE : SKIN, INK, 1.6); shape("M50 0C58 -14 68 -22 78 -28C72 -12 62 2 50 10Z", m > 0 ? DEEP : SHADE); });
    const face = "M-45 -34C-48 -14 -48 2 -44 15C-41 29 -33 42 -24 53C-16 62 -8 69 0 70C8 69 16 62 24 53C33 42 41 29 44 15C48 2 48 -14 45 -34C34 -72 -34 -72 -45 -34Z";
    const f = shape(face, SKIN); g.save(); g.clip(f);
    // shadow: one side of the face, under the hair, and hollow cheeks
    shape("M20 -72C30 -46 40 -30 38 -16C40 -4 44 2 40 12C32 20 24 30 24 42C20 52 14 58 12 74L60 74L60 -72Z", SHADE);
    shape("M-52 -72L52 -72L50 -30C36 -46 18 -52 -6 -52C-26 -50 -40 -40 -50 -20Z", "rgba(150,84,64,.55)");
    shape("M-50 12C-40 18 -30 28 -24 48C-34 46 -46 34 -50 12Z", "rgba(178,112,90,.55)"); shape("M-7 61C-3 59.500 3 59.500 7 61L5 63.500C2 62.500 -2 62.500 -5 63.500Z", "rgba(178,112,90,.45)");
    g.restore(); shape(face, null, INK, 1.8);
    // nose
    shape("M4 -8C5 6 7 16 10 24C12 30 7 34 1 34C4 26 2 8 0 -6Z", "rgba(168,101,79,.75)"); shape("M-9 28C-8 33 -4 34 -1 33C2 35 6 34 9 29", null, INK, 1.6); shape("M-3 -6C-4 -2 -4 2 -3 6", null, DEEP, 1.2);
    const glow = armsA;
    both(m => {
      // smudged kohl, eye, and heavy lid
      shape("M5 7C10 -8 26 -14 42 -10C46 -8 44 -2 38 2C32 12 14 16 5 7Z", "rgba(52,24,28,.42)");
      const eye = P("M9 5C14 -1 24 -4.500 35 -4C32 4 24 8 17 8C13 8 10 7 9 5Z"); g.fillStyle = mix("#e9ebee", "#c9ecff", glow); g.fill(eye); g.save(); g.clip(eye);
      const ix = 21 + m * -1.200; g.fillStyle = "#12305e"; g.beginPath(); g.arc(ix, .8, 7.200, 0, TAU); g.fill(); g.fillStyle = mix("#4fa6ea", "#dff6ff", glow); g.beginPath(); g.arc(ix, 1.200, 5.800, 0, TAU); g.fill(); g.fillStyle = mix("#0a1730", "#ffffff", glow); g.beginPath(); g.arc(ix, .8, 2.300, 0, TAU); g.fill();
      g.fillStyle = "rgba(20,14,24,.35)"; g.fillRect(5, -8, 34, 5.500); g.fillStyle = "#fff"; g.beginPath(); g.arc(ix - m * 2.400, -.4, 1.200, 0, TAU); g.fill(); g.restore();
      if (glow > .05) { g.save(); g.globalAlpha = glow; g.shadowColor = "#4db5ff"; g.shadowBlur = 16 * scale; g.fillStyle = "rgba(150,215,255,.55)"; g.fill(eye); g.restore(); }
      shape("M7 6.500C12 -2 24 -7.500 40 -7.500C36 -5.500 35 -3.500 34 -2C25 -3.500 15 0 7 6.500Z", INK); shape("M10 6C15 10.500 26 9.500 34 -1", null, "rgba(60,26,24,.9)", 1.300); shape("M12 -5C18 -9.500 28 -12 37 -11", null, "rgba(70,30,26,.7)", 1.200); shape("M15 13C20 15 26 14 30 11", null, "rgba(150,84,64,.35)", 1);
      // brow, low and hard
      shape("M5 -6C6 -10 9 -12 13 -13.500C22 -17 30 -22.500 36 -22.500C41 -21 45 -17 48 -11C42 -16 36 -18 31 -16.500C22 -13 13 -8.500 5 -6Z", "#4a1a0e", null); shape("M36 -6L45 -11M34 -4L43 -7", null, INK, 1.500);
      shape("M3.500 -9C2.600 -12 2.800 -15 3.600 -17", null, "rgba(110,54,40,.6)", 1.200);
    });
    // mouth: flat, one corner down
    shape("M-15 48C-10 43.500 -5 41 -2.500 42.500C-1 43.300 1 43.300 2.500 42.500C5 41 11 44 16 49C8 48.500 -7 48.500 -15 48Z", "#94423e"); shape("M-14 48.300C-6 49 8 49 15 49.300C9 58.500 -7 58.500 -14 48.300Z", "#b8605a"); shape("M-6 52.500C-2 54 4 54 7 52.500", null, "rgba(240,180,170,.6)", 1.300); shape("M-17 48.500C-9 47.200 -4 48.800 0 48.800C5 48.200 11 48.200 18 51", null, INK, 1.600);
    // old scar through the brow and down the cheek
    shape("M-31 -30L-26 -11", null, SKIN, 3); shape("M-31 -30L-26 -11M-22 14L-15 36", null, "#c4796a", 1.800); shape("M-21 18L-16 34", null, "#fbe7dc", .9);
    // hair around the face
    const lock = (d, c) => shape(d, c, "rgba(40,12,6,.7)", 1.100);
    lock("M-14 -78C-50 -82 -68 -52 -64 -18C-62 10 -70 40 -88 70C-60 52 -48 24 -48 0C-50 -24 -38 -46 -12 -56Z", "#742a15"); lock("M-14 -78C24 -90 66 -62 66 -22C68 2 74 20 88 34C62 28 50 8 49 -10C46 -32 24 -50 -14 -56Z", "#8f3a1c");
    lock("M-14 -76C-38 -70 -56 -48 -56 -20C-56 6 -58 26 -70 46C-52 26 -48 4 -48 -14C-46 -34 -34 -50 -12 -57Z", "#a84a25"); lock("M-14 -76C18 -78 48 -56 54 -24C38 -44 12 -56 -14 -57Z", "#a84a25");
    shape("M-14 -70C-34 -62 -50 -44 -53 -18M-14 -66C12 -68 38 -54 49 -34M-14 -73C22 -80 54 -58 60 -26", null, "rgba(226,140,88,.8)", 1.400); shape("M-14 -78L-13 -56M-30 -72C-44 -62 -56 -44 -60 -24M12 -80C38 -76 58 -56 63 -30M0 -72C22 -72 42 -58 52 -40", null, "rgba(40,12,6,.55)", 1.200); shape("M-20 -78C-40 -84 -62 -68 -72 -40M-4 -80C20 -94 52 -82 72 -56M-34 -74C-56 -66 -68 -40 -72 -12", null, "#8f3a1c", 1.600);
    // strands that have come loose across her face
    shape("M-10 -58C-20 -40 -34 -22 -38 4C-40 18 -38 26 -34 34C-36 20 -36 6 -32 -8C-26 -28 -14 -44 -8 -57Z", "#8f3a1c", "rgba(40,12,6,.5)", .800); shape("M-6 -58C8 -48 20 -38 24 -26", null, "#8f3a1c", 1.800); shape("M44 -24C54 -4 50 24 58 48", null, "#a84a25", 2.200);
    g.restore();
    thinBraid(drift(166, 116, 1.92, 112, -.42, .3, .9, 1, 26), 4.3, 2.8); thinBraid(drift(239, 128, 1.05, 128, .1, .5, .9, .5, 28), 4.3, 2.7); thinBraid(drift(236, 104, .55, 122, .35, .6, 1, 1.4, 28), 4, 2.6);
  }
  function drawMotes() {
    for (const m of motes) { g.save(); g.globalAlpha = clamp(m.life * 1.6) * .95; g.translate(m.x, m.y); g.rotate(m.a); g.scale(1, .45 + .4 * Math.sin(m.a * 2)); g.beginPath(); g.moveTo(-m.r, 0); g.quadraticCurveTo(0, -m.r * .9, m.r, 0); g.quadraticCurveTo(0, m.r * .9, -m.r, 0); g.fillStyle = m.c; g.fill(); g.strokeStyle = "rgba(120,160,200,.45)"; g.lineWidth = .6; g.stroke(); g.restore(); }
  }
  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(back, 0, 0); ctx.scale(scale, scale); g = ctx;
    backHair(); backCloth();
    if (armsA > .01) { const h = hands(); astralArm(0, h[0], armsA); astralArm(1, h[1], armsA); }
    lap(); emptySleeve(); torso(); head(); staff(); rightArm(); trails(); drawMotes();
  }

  /* ---------- time ---------- */
  function puff(x, y, n, c, speed) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (.3 + Math.random()); motes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, a: a, w: (Math.random() - .5) * 6, r: 2.5 + Math.random() * 4, life: 1 + Math.random() * .7, c: c[i % c.length] }); } }
  function advance(dt) {
    if (swoopT >= 0) {
      swoopT += dt / 2.1; gust = Math.sin(clamp(swoopT) * Math.PI); t = REST + 5 * Math.sin(ease(clamp(swoopT)) * Math.PI);
      if (swoopT > .12 && swoopT < .8) for (const [x, y] of hands()) if (Math.random() < dt * 34) puff(x, y, 1, ["#ffffff", "#ffd2ae", "#cfe6fb"], 26);
      if (swoopT >= 1) { swoopT = -1; gust = 0; t = REST; }
    }
    armsA += ((armsOn ? 1 : 0) - armsA) * (1 - Math.exp(-dt * 6)); if (Math.abs(armsA - armsOn) < .01) armsA = +armsOn;
    blooms.forEach(b => { if (b.age < 1) b.age = Math.min(1, b.age + dt / 1.3); });
    motes = motes.filter(m => (m.life -= dt) > 0); for (const m of motes) { m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - dt * .5; m.vy += 9 * dt; m.a += m.w * dt; }
  }
  const moving = () => swoopT >= 0 || armsA !== +armsOn || motes.length > 0 || blooms.some(b => b.age < 1);
  function frame(now) { raf = 0; const dt = (now - last) / 1000; last = now; advance(clamp(dt, 0, .05)); paint(); run(); }
  function run() { if (!raf && moving() && visible && !document.hidden && !calm.matches) raf = requestAnimationFrame(frame); }
  const still = () => { if (calm.matches) { armsA = armsOn ? 1 : 0; swoopT = -1; gust = 0; motes = []; blooms.forEach(b => { b.age = 1; }); } if (back) paint(); };
  function size() { const w = canvas.clientWidth || 400, d = Math.min(devicePixelRatio || 1, 2.5), px = Math.round(w * d); if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round(px * H / W); scale = px / W; backdrop(); } still(); run(); }
  new ResizeObserver(size).observe(canvas); new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  document.addEventListener("visibilitychange", run); calm.addEventListener("change", () => { still(); run(); });

  const parse = s => s.split(";").filter(Boolean).slice(-10).map((b, i) => { const [color, kind] = b.split(","); return { color, kind: +kind || 0, turn: i * 1.7, age: 1 }; });
  const api = {
    colors: Object.keys(FLOWERS),
    // arms: true or false. flowers: "color,kind;color,kind"
    set({ arms, flowers }) { armsOn = arms; if (!arms && swoopT >= 0) { swoopT = -1; gust = 0; t = REST; } if (flowers !== blooms.map(b => b.color + "," + b.kind).join(";")) { if (blooms.length > 0 && !flowers && !calm.matches) blooms.forEach((b, i) => puff(...SPOTS[i % 10].slice(0, 2), 4, [FLOWERS[b.color] || "#ffffff"], 24)); blooms = parse(flowers); } still(); run(); },
    swoop() { armsOn = true; if (calm.matches) return still(); armsA = .25; swoopT = 0; run(); },
    bloom() { const b = blooms[blooms.length - 1]; if (!b || calm.matches) return still(); b.age = 0; const at = SPOTS[(blooms.length - 1) % 10]; setTimeout(() => puff(at[0], at[1], 14, [FLOWERS[b.color] || "#ffffff", "#ffffff"], 44), 650); run(); },
    // For checking the drawing: jump to a moment.
    at(o) { cancelAnimationFrame(raf); raf = 1; if (o.t !== undefined) t = o.t; if (o.k !== undefined) { swoopT = o.k; gust = o.k < 0 ? 0 : Math.sin(o.k * Math.PI); } if (o.arms !== undefined) { armsOn = o.arms > 0; armsA = o.arms; } if (o.age !== undefined) blooms.forEach((b, i) => { if (i === blooms.length - 1) b.age = o.age; }); paint(); }
  };
  size(); return api;
})();
