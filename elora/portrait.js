"use strict";
/* Draws Elora on a canvas, 400 x 500 units. Hair, cloth, and ribbons are curves that move with the wind.
   Elora.set(...) shows a state, Elora.swoop() summons the arms, Elora.bloom(...) grows a flower on the staff. */
const Elora = (() => {
  const W = 400, H = 500, CX = 200, CY = 200, TAU = Math.PI * 2;
  const canvas = document.getElementById("portrait"), ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let g = ctx, scale = 1, back = null;
  let t = 2, gust = 0, armsOn = false, armsA = 0, swoopT = -1, blooms = [], motes = [], last = 0, visible = true, raf = 0;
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
  const SH = [[164, 164], [237, 164]];
  function hands() {   // where each hand is: side 0 is on the left of the picture
    const rest = s => { const b = Math.sin(t * .9 + s) * 4; return s ? [322, 112 + b, -1.15] : [78, 112 - b, Math.PI + 1.15]; };
    if (swoopT < 0) return [0, 1].map(rest);
    // Down and together, out and all the way around, then settle.
    return [0, 1].map(s => {
      const k = swoopT, side = s ? 1 : -1, turn = ease(clamp((k - .1) / .68)), a = Math.PI / 2 - side * (.25 + turn * (TAU + 1.91)), R = 40 + 98 * out(clamp(k / .3));
      const p = [CX + Math.cos(a) * R, CY - 6 + Math.sin(a) * R, a], e = rest(s), q = ease(clamp((k - .68) / .3)); let da = (e[2] - p[2]) % TAU; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU;
      return [lerp(p[0], e[0], q), lerp(p[1], e[1], q), p[2] + da * q];
    });
  }
  function astralArm(s, [hx, hy, ang], alpha) {
    const [sx, sy] = SH[s], dx = hx - sx, dy = hy - sy, D = Math.max(20, Math.hypot(dx, dy)), up = Math.max(80, D / 2 + 2), h = Math.sqrt(Math.max(0, up * up - D * D / 4)), side = s ? 1 : -1;
    // The elbow always bends away from her body, or down when the hand is straight out.
    let ex = (sx + hx) / 2 - dy / D * h, ey = (sy + hy) / 2 + dx / D * h; const ex2 = (sx + hx) / 2 + dy / D * h, ey2 = (sy + hy) / 2 - dx / D * h;
    if (ex2 * side + ey2 * .6 > ex * side + ey * .6) { ex = ex2; ey = ey2; }
    const pts = []; for (let i = 0; i <= 18; i++) { const k = i / 18, q = 1 - k; pts.push([q * q * q * sx + 3 * q * q * k * lerp(sx, ex, .82) + 3 * q * k * k * lerp(hx, ex, .75) + k * k * k * hx, q * q * q * sy + 3 * q * q * k * lerp(sy, ey, .82) + 3 * q * k * k * lerp(hy, ey, .75) + k * k * k * hy]); }
    g.save(); g.globalAlpha = alpha;
    for (let i = 0; i < 3; i++) {   // wisps trailing off the arm
      const p = pts[5 + i * 4]; ribbon(drift(p[0], p[1], Math.PI / 2 + side * -.5, 34 + i * 7, side * -.9, .9, 1, i * 2 + s, 9), k => 5 * (1 - k), "rgba(120,190,245,.38)");
    }
    const w = k => lerp(24, 12, k) + Math.sin(k * Math.PI) * 4 - Math.exp(-Math.pow((k - .55) * 9, 2)) * 3;
    g.shadowColor = "#5db4ff"; g.shadowBlur = 14 * scale;
    ribbon(pts, w, lin(sx, sy, hx, hy, [0, "rgba(130,196,246,.15)"], [.25, "rgba(112,186,246,.62)"], [1, "rgba(158,214,255,.88)"]), "#4a9ee6"); g.shadowBlur = 0;
    ribbon(pts.map(([x, y]) => [x - 2, y - 2]), k => w(k) * .34, "rgba(255,255,255,.6)");
    for (const k of [13, 15]) { const p = pts[k], q = pts[k + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]); g.save(); g.translate(p[0], p[1]); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 2.4, w(k / 18) / 2 + 1.5, 0, 0, TAU); g.strokeStyle = "#f59a4a"; g.lineWidth = 1.7; g.stroke(); g.restore(); }
    // the hand
    g.translate(hx, hy); g.rotate(ang); g.scale(1, side);
    const finger = (y, a, l) => { const c = []; for (let i = 0; i <= 6; i++) { const k = i / 6, b = a + k * .28 * Math.sign(a || 1); c.push([9 + Math.cos(b) * l * k, y + Math.sin(b) * l * k]); } ribbon(c, k => lerp(5.6, 1.6, k * k), "rgba(168,219,255,.95)", "#4a9ee6"); };
    finger(-6, -.42, 21); finger(-2.4, -.13, 26); finger(1.6, .1, 25); finger(5.2, .34, 20);
    ribbon([[0, -4], [4, -10], [9, -16], [15, -20]], k => lerp(6, 1.8, k), "rgba(168,219,255,.95)", "#4a9ee6");
    g.beginPath(); g.ellipse(4.5, -.5, 10, 8.6, 0, 0, TAU); g.fillStyle = "rgba(176,223,255,.97)"; g.fill();
    g.beginPath(); g.arc(4, 0, 3, 0, TAU); g.fillStyle = "#fff"; g.fill(); g.restore();
  }
  function trails() {
    if (swoopT < 0) return;
    const now = swoopT; g.save(); g.lineCap = "round";
    for (let s = 0; s < 2; s++) for (let j = 0; j < 4; j++) {
      const pts = []; for (let i = 0; i < 40; i++) { swoopT = clamp(now - i * .0062, .02); const [x, y] = hands()[s], d = Math.hypot(x - CX, y - CY) || 1, o = 1 + (j - 1.5) * 9 / d + Math.sin(i * .25 + j) * .012; pts.push([CX + (x - CX) * o, CY + (y - CY) * o]); }
      g.globalAlpha = .75 * clamp((1 - now) * 4); ribbon(pts, k => (j === 1 ? 7 : 3) * (1 - k), ["#ffc08a", "#79c0fa", "#ffffff", "#a9d8ff"][j]);
    }
    swoopT = now; g.restore();
  }

  /* ---------- Elora ---------- */
  const HAIR = ["#7e2f17", "#97401f", "#b0522a", "#c4683a", "#8b3719"];
  function backHair() {
    const r = rng(9);
    for (let i = 0; i < 34; i++) {
      const k = i / 33, x = lerp(186, 219, r()), y = lerp(78, 108, r());
      ribbon(drift(x, y, lerp(-.15, 1.25, r()), 108 + r() * 84, lerp(0, .8, r()), 1.15 + r() * .35, 1.55, 1.3 + k * 1.3, 24), taper(9, 9 + r() * 5, .3), HAIR[i % 5], "rgba(90,30,14,.22)");
    }
    for (let i = 0; i < 11; i++) ribbon(drift(lerp(196, 217, r()), lerp(80, 104, r()), lerp(0, 1.1, r()), 120 + r() * 60, lerp(0, .7, r()), 1.25, 1.55, 1.4 + i * .13, 24), taper(.6, 1.7, .2), "rgba(240,168,116,.6)");
  }
  function backCloth() {
    // the empty left sleeve, loose in the wind
    const A = drift(231, 156, .35, 150, .5, .55, .8, .4), B = drift(228, 192, .75, 128, .25, .55, .8, .8);
    cloth(A, B, lin(232, 170, 350, 240, [0, "#f08a3c"], [.35, "#f9b47c"], [.8, "#fff1e4"], [1, "#ffffff"]), 4, "rgba(226,116,42,.42)", "rgba(255,255,255,.7)", 4, 1);
    for (let i = 0; i < 3; i++) ribbon(drift(218, 232, .1 + i * .34, 170 - i * 22, .55, .85, 1.15, i * 1.4), k => Math.sin(k * Math.PI * .92 + .16) * (9 - i * 1.5) + .4, ["#6fb1ec", "#a9d3f7", "#3f82cc"][i], "rgba(40,90,160,.35)");
    // the back of the robe
    cloth(drift(186, 240, 1.95, 214, -.5, .3, .7, 0), drift(222, 240, .62, 226, .55, .38, .75, .9), lin(200, 240, 250, 440, [0, "#e87a2c"], [.35, "#f6a668"], [.75, "#ffe6d2"], [1, "#ffffff"]), 9, "rgba(222,108,36,.34)", "rgba(255,255,255,.6)", 16, 2);
  }
  const skin = "#fae0d2", skinLine = "#cf8f78";
  function legs() {
    // loose pale blue pants, gathered at the ankle, with pointed feet
    const pant = (d, a, b) => { const p = P(d); g.fillStyle = lin(...a, ...b, [0, "#8dc0ec"], [.55, "#cbe4f9"], [1, "#f4faff"]); g.fill(p); g.strokeStyle = "#6ea5d6"; g.lineWidth = .8; g.stroke(p); };
    const foot = d => { const p = P(d); g.fillStyle = skin; g.fill(p); g.strokeStyle = skinLine; g.lineWidth = .8; g.stroke(p); };
    foot("M207 398C199 402 192 412 186 424C184 429 188 430 192 427C200 420 210 413 217 406Z");
    pant("M196 250C228 252 266 300 268 332C269 356 240 384 218 408C212 410 206 404 205 398C216 376 224 356 226 342C214 322 196 296 192 268Z", [215, 260], [225, 400]);
    foot("M171 440C169 452 165 466 159 480C158 485 163 486 166 482C174 470 181 456 184 444Z");
    pant("M182 250C162 280 156 316 160 350C158 384 160 416 168 442C173 447 181 447 186 443C196 412 206 384 206 352C212 316 214 284 212 254Z", [190, 260], [175, 440]);
    g.strokeStyle = "#f2934a"; g.lineWidth = 2.4; g.lineCap = "round"; g.stroke(P("M168 441C174 445 181 445 186 442")); g.stroke(P("M205 399C208 405 213 409 218 407"));
    g.strokeStyle = "rgba(80,140,200,.45)"; g.lineWidth = .9; g.stroke(P("M186 280C178 320 178 380 176 436M198 284C196 330 194 390 180 438M238 304C246 330 236 356 214 400"));
  }
  function frontCloth() {
    cloth(drift(180, 236, 2.05, 176, .28, .28, .7, .3), drift(196, 238, 1.62, 200, .22, .24, .7, .9), lin(180, 240, 140, 420, [0, "#ee8435"], [.4, "#fbbd8d"], [1, "#ffffff"]), 4, "rgba(224,110,38,.38)", "rgba(255,255,255,.65)", 8, 0);
    cloth(drift(203, 238, 1.36, 172, -.28, .28, .7, 1.1), drift(222, 236, .98, 196, -.1, .34, .7, 1.7), lin(210, 240, 270, 410, [0, "#f0893b"], [.45, "#fcc79d"], [1, "#ffffff"]), 4, "rgba(224,110,38,.34)", "rgba(255,255,255,.65)", 9, 3);
  }
  function torso() {
    g.fillStyle = skin; g.fill(P("M193 124L192.500 142C187 150 176 153 170 156L200 204L232 156C226 153 214 150 209 142L208.500 124Z"));
    g.fillStyle = "rgba(214,140,112,.35)"; g.fill(P("M193 128C198 138 205 138 208.500 130L209 142C203 146 197 144 192.500 138Z"));
    g.strokeStyle = skinLine; g.lineWidth = .8; g.stroke(P("M193 132L192.500 142C189 148 182 151 176 153M208.500 130L209 142C213 148 220 151 226 153M187 160C192 159 196 161 199 164M215 160C210 159 206 161 203 164"));
    const body = P("M179 150C168 152 158 156 155 165C156 178 164 188 167 196C169 210 176 220 178 232L225 232C226 220 232 208 234 196C238 186 246 176 246 165C243 156 234 152 224 150C222 170 212 188 202 200C190 186 181 168 179 150Z");
    g.fillStyle = lin(170, 150, 235, 235, [0, "#fbb880"], [.45, "#f4934a"], [1, "#e2742a"]); g.fill(body); g.strokeStyle = "rgba(178,76,16,.5)"; g.lineWidth = .8; g.stroke(body);
    g.strokeStyle = "rgba(178,76,16,.38)"; g.stroke(P("M171 178C178 194 186 206 188 230M166 190C174 202 178 214 181 230M233 180C226 196 220 210 214 230M210 200C206 212 203 222 201 230"));
    // white collar, crossed over
    const collar = d => { const p = P(d); g.fillStyle = "#fff"; g.fill(p); g.strokeStyle = "#9fc0dd"; g.lineWidth = .8; g.stroke(p); };
    collar("M224 149C222 170 212 188 199 202L192 210L186 204C200 190 213 172 217 148Z"); collar("M179 149C181 170 192 190 204 206L214 224L205 226C192 212 176 184 172 151Z");
    // sash
    const sash = P("M177 217C190 224 212 224 226 215L228 240C212 247 190 247 175 240Z"); g.fillStyle = lin(176, 0, 228, 0, [0, "#7fbdf0"], [.5, "#4d92da"], [1, "#2f6fb8"]); g.fill(sash); g.strokeStyle = "rgba(24,66,130,.5)"; g.stroke(sash);
    g.strokeStyle = "rgba(255,255,255,.65)"; g.stroke(P("M177 224C192 231 212 231 227 223M176 232C192 239 212 239 228 231"));
    flower(217, 229, 11, "#ffffff", 1, t * .02, 0);
    // knotted cord where the sleeve is tied off
    g.strokeStyle = "#4d92da"; g.lineWidth = 3; g.lineCap = "round"; g.stroke(P("M243 160C239 172 236 182 231 192"));
  }
  function staff(front) {
    if (!front) {
      ribbon([[129, 84], [126, 130], [122, 200], [117, 280], [112, 360], [107, 440]], k => lerp(6.5, 3.4, k), lin(118, 0, 132, 0, [0, "#8d6a52"], [.5, "#c9a488"], [1, "#8d6a52"]), "rgba(80,48,30,.55)");
      ribbon([[129, 88], [131, 74], [122, 64], [112, 70], [114, 80], [121, 79]], k => lerp(6.5, 2, k), "#b08a6e", "rgba(80,48,30,.55)");
      ribbon([[128, 98], [138, 90], [143, 80]], k => lerp(4, .8, k), "#b08a6e", "rgba(80,48,30,.5)");
      g.strokeStyle = "#8dbf9f"; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 40; i++) { const k = i / 40, y = 90 + k * 100; g[i ? "lineTo" : "moveTo"](lerp(129, 122, k) + Math.sin(k * 17) * 5, y); } g.stroke();
      for (let i = 0; i < 6; i++) leaf(lerp(129, 123, i / 5) + (i % 2 ? 4 : -4), 96 + i * 16, 9, i % 2 ? -.5 : Math.PI + .5, "#a5d1b2");
      const SPOTS = [[120, 72, 19], [142, 82, 12], [116, 98, 12], [137, 107, 12], [115, 124, 10], [133, 133, 10], [113, 150, 9], [130, 160, 9], [112, 236, 9], [125, 258, 9]];
      blooms.forEach((b, i) => { const [x, y, r] = SPOTS[i % 10]; flower(x, y, r * (b.age < 1 ? 1 + .25 * Math.sin(b.age * Math.PI) : 1), FLOWERS[b.color] || "#ffffff", b.age, b.turn + Math.sin(t * .6 + i) * .06, b.kind); });
      return;
    }
    // her right arm, sleeve, and hand
    const sway = Math.sin(t * .9) * 5 + gust * 12, sway2 = Math.sin(t * .9 - .8) * 6 + gust * 16;
    const sleeve = new Path2D(); sleeve.moveTo(163, 154); sleeve.bezierCurveTo(147, 164, 140, 184, 130, 196); sleeve.bezierCurveTo(127, 204, 124 + sway * .4, 236, 128 + sway, 272); sleeve.bezierCurveTo(130 + sway, 292, 138 + sway2, 306, 146 + sway2, 316); sleeve.bezierCurveTo(152 + sway2, 292, 160 + sway * .6, 262, 163, 236); sleeve.bezierCurveTo(166, 216, 170, 202, 171, 190); sleeve.closePath();
    g.fillStyle = lin(150, 165, 142 + sway, 312, [0, "#f8a968"], [.35, "#f4984f"], [.7, "#ffdcc2"], [1, "#ffffff"]); g.fill(sleeve); g.strokeStyle = "rgba(178,76,16,.45)"; g.lineWidth = .8; g.stroke(sleeve);
    g.strokeStyle = "rgba(200,92,28,.32)"; for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(142 + k * 8, 196 - k * 4); g.bezierCurveTo(138 + k * 7, 230, 140 + k * 5 + sway, 262, 137 + k * 6 + sway2, 294 - k * 9); g.stroke(); }
    const cuff = P("M137 186C132 192 129 196 128 201L139 209C142 203 144 198 146 193Z"); g.fillStyle = "#fff"; g.fill(cuff); g.strokeStyle = "#9fc0dd"; g.stroke(cuff);
    const hand = P("M136 192C131 188 125 187 119 189C115 191 115 195 118 196C115 198 115 201 118 203C117 205 118 208 121 208C122 211 127 211 131 208C135 207 138 204 140 200Z"); g.fillStyle = skin; g.fill(hand); g.strokeStyle = skinLine; g.stroke(hand); g.stroke(P("M118 196C122 195 126 196 128 198M118 203C122 201 125 202 127 203"));
  }
  function braid() {
    // the long braid, with blue and gold string woven through
    const pts = drift(217, 118, 1.35, 150, -.55, .5, .8, .2, 15);
    for (let i = 0; i < 14; i++) {
      const [x, y] = pts[i], [x2, y2] = pts[i + 1], a = Math.atan2(y2 - y, x2 - x), w = lerp(8.5, 4.5, i / 14);
      for (const s of i % 2 ? [1, -1] : [-1, 1]) { g.save(); g.translate(x, y); g.rotate(a + s * .5); g.beginPath(); g.ellipse(5, s * w * .34, 9, w * .56, 0, 0, TAU); g.fillStyle = s > 0 ? "#b0522a" : "#c86f42"; g.fill(); g.strokeStyle = "rgba(100,34,14,.6)"; g.lineWidth = .8; g.stroke(); g.restore(); }
    }
    for (let i = 1; i < 14; i += 2) {
      const [x, y] = pts[i], [x2, y2] = pts[i + 1], a = Math.atan2(y2 - y, x2 - x), w = lerp(8.5, 4.5, i / 14);
      { g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 1.5; g.lineCap = "round"; g.strokeStyle = "#5fa9ec"; g.beginPath(); g.moveTo(0, -w * .8); g.lineTo(5, w * .8); g.stroke(); g.strokeStyle = "#f0b840"; g.beginPath(); g.moveTo(5, -w * .8); g.lineTo(9, w * .7); g.stroke(); g.restore(); }
    }
    const e = pts[15]; for (let i = 0; i < 4; i++) ribbon(drift(e[0], e[1], 1.1 - i * .15, 26, .3, .6, 1, i, 8), k => 4 * (1 - k), HAIR[i + 1]);
    g.fillStyle = "#5fa9ec"; g.beginPath(); g.arc(e[0], e[1], 3.2, 0, TAU); g.fill();
  }
  function head() {
    g.save(); g.translate(200, 105); g.rotate(-.07); g.scale(1.2, 1.2);
    g.lineCap = "round"; g.lineJoin = "round";
    const ear = (d, inner) => { const p = P(d); g.fillStyle = skin; g.fill(p); g.strokeStyle = skinLine; g.lineWidth = .7; g.stroke(p); g.fillStyle = "rgba(226,150,124,.45)"; g.fill(P(inner)); };
    ear("M15 -3C21 -10 30 -16 41 -19C37 -9 28 3 15 8Z", "M18 -1C24 -8 30 -12 37 -16C32 -7 26 0 18 4Z");
    const face = P("M-16 -12C-18 -4 -17 4 -15 10C-12 17 -8 22 -4 25C-2 26.500 1 26.500 3 25C9 21 14 14 16 6C18 -2 17 -10 15 -16C6 -24 -10 -22 -16 -12Z");
    g.fillStyle = lin(-16, 0, 17, 6, [0, "#fdeade"], [.7, skin], [1, "#f0c4b0"]); g.fill(face); g.strokeStyle = skinLine; g.lineWidth = .7; g.stroke(face);
    for (const x of [-11, 9]) { const b = g.createRadialGradient(x, 9, 0, x, 9, 6); b.addColorStop(0, "rgba(245,140,120,.34)"); b.addColorStop(1, "rgba(245,140,120,0)"); g.fillStyle = b; g.fillRect(x - 7, 2, 14, 14); }
    const glow = armsA, blink = (t % 6.3) < .16 ? .12 : 1;
    for (const [x, w, s] of [[-9.2, 4.6, -1], [6, 5.4, 1]]) {
      g.save(); g.translate(x, 2.6); g.scale(1.1, 1.22); g.save(); g.scale(1, blink);
      const eye = P(`M${-w} .6C${-w * .5} -3.500 ${w * .5} -3.700 ${w} -.6C${w * .5} 2.700 ${-w * .4} 3 ${-w} .6Z`); g.fillStyle = "#fff"; g.fill(eye); g.save(); g.clip(eye);
      g.fillStyle = mix("#2f86d8", "#9fe0ff", glow); g.beginPath(); g.ellipse(-.4, -.4, 2.500, 3.100, 0, 0, TAU); g.fill(); g.strokeStyle = "#2f77bd"; g.lineWidth = .5; g.stroke(); g.fillStyle = mix("#12305e", "#ffffff", glow); g.beginPath(); g.ellipse(-.4, -.3, 1.150, 1.500, 0, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(.6, -1.500, .7, 0, TAU); g.fill(); g.restore(); g.restore();
      const lid = blink < 1 ? 1.500 : 0;   // lashes
      g.strokeStyle = "#4a1c12"; g.lineWidth = 1.250; g.stroke(P(s > 0 ? `M${-w} ${.4 + lid}C${-w * .5} ${-3.600 + lid * 2} ${w * .4} ${-4 + lid * 2} ${w} ${-.8 + lid}L${w + 2.400} -2.800` : `M${w} ${.2 + lid}C${w * .5} ${-3.600 + lid * 2} ${-w * .4} ${-4 + lid * 2} ${-w} ${-.2 + lid}L${-w - 1.800} -2.400`));
      g.restore();
    }
    g.strokeStyle = "#8b3a1c"; g.lineWidth = 1.250; g.stroke(P("M-14.500 -4.800C-12 -7.300 -8 -7.300 -4.800 -5.200M1.600 -5.200C5 -7.600 9.500 -7.600 13 -4.800"));
    g.strokeStyle = "#d08c74"; g.lineWidth = .8; g.stroke(P("M-3 1C-4 5 -5.500 8 -5 9.300C-4 10.200 -2.800 10 -2 9.800"));
    g.fillStyle = "#dc7468"; g.fill(P("M-7 15.300C-5.500 14 -4.200 14 -3.200 14.600C-2 13.900 .2 14.100 2 15.400C.6 15.900 -4.500 16 -7 15.300Z")); g.fillStyle = "#eb9084"; g.fill(P("M-6.300 15.700C-4 16.300 -.6 16.300 1.500 15.800C.4 18.500 -4.400 18.700 -6.300 15.700Z")); g.strokeStyle = "#9c453f"; g.lineWidth = .7; g.stroke(P("M-7 15.300C-4.500 16 .4 16 2.200 15.300"));
    g.fillStyle = glow > .05 ? `rgba(110,190,250,${glow})` : "rgba(95,169,236,.75)"; g.fill(P("M-2.400 -14L-.8 -11L-2.400 -8L-4 -11Z"));
    // hair swept off the face from a parting
    const lock = (d, c) => { const p = P(d); g.fillStyle = c; g.fill(p); g.strokeStyle = "rgba(100,34,14,.45)"; g.lineWidth = .6; g.stroke(p); };
    lock("M-3 -23C-15 -25 -22 -14 -20 0C-19.500 8 -21 16 -26 24C-17 20 -14 11 -15.500 2C-16 -8 -10 -15 -2 -19Z", "#a5491f");
    lock("M-5 -24C5 -30 20 -24 21 -9C21.500 -2 19 3 17 5C17 -6 10 -15 -4 -19Z", "#b0522a");
    lock("M-4 -22C5 -25 16 -18 18.500 -5C13 -13 6 -17 -4 -19Z", "#cf7a4c");
    lock("M-4 -22C-13 -21 -18 -12 -18 -2C-15 -10 -10 -16 -3 -19Z", "#c86f42");
    g.restore();
    // two loose waves in front, a braid over the crown, and flowers
    ribbon(drift(183, 92, 2.1, 100, -1.1, .8, 1, 2.1), taper(5, 7, .3), "#b0522a", "rgba(100,34,14,.4)"); ribbon(drift(181, 98, 1.95, 74, -.7, .8, 1, 2.9), taper(3, 4, .2), "#cf7a4c");
    for (let i = 0; i < 9; i++) { const a = lerp(-2.75, -.25, i / 8), x = 201 + Math.cos(a) * 26, y = 103 + Math.sin(a) * 28; g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2 + (i % 2 ? .45 : -.45)); g.beginPath(); g.ellipse(0, 0, 7, 3.700, 0, 0, TAU); g.fillStyle = i % 2 ? "#c86f42" : "#b0522a"; g.fill(); g.strokeStyle = "rgba(100,34,14,.55)"; g.lineWidth = .7; g.stroke(); g.restore(); }
    leaf(222, 92, 12, -.9); leaf(226, 100, 12, .4); flower(222, 90, 9.500, "#ffffff", 1, .3, 0); flower(227.500, 101, 7, "#ffd2ae", 1, 1, 2); flower(212, 80, 6, "#ffffff", 1, 2, 1);
  }
  function lucy() {
    const b = Math.sin(t * 1.1) * 4, x = 318, y = 356 + b, f = Math.sin(t * 2.4) * .22;
    for (let i = 0; i < 5; i++) ribbon(drift(x + 9, y + 7, .75 + i * .14, 88 - Math.abs(i - 2) * 12, -.7, .6, .9, i * .5), k => Math.sin(k * Math.PI * .85 + .3) * 5.500, ["#f7a55c", "#ffc983", "#ee7f33", "#ffd9a8", "#f59348"][i], "rgba(190,84,20,.3)");
    const wing = (r, c, s) => { g.save(); g.translate(x + 5, y); g.rotate(r + f * s); for (let i = 0; i < 6; i++) { g.save(); g.rotate(-i * .23); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(18, -7, 40 - i * 4, 0); g.quadraticCurveTo(18, 6, 0, 0); g.fillStyle = mix(c, "#ffffff", i * .1); g.fill(); g.strokeStyle = "rgba(190,84,20,.35)"; g.lineWidth = .6; g.stroke(); g.restore(); } g.restore(); };
    wing(.1, "#ffc27d", -1);
    g.fillStyle = lin(x - 14, y - 12, x + 14, y + 12, [0, "#ffd39a"], [.5, "#f59348"], [1, "#e56f25"]); g.fill(P(`M${x - 15} ${y - 17}C${x - 6} ${y - 24} ${x + 2} ${y - 14} ${x + 6} ${y - 6}C${x + 14} ${y} ${x + 16} ${y + 8} ${x + 12} ${y + 12}C${x} ${y + 14} ${x - 10} ${y + 6} ${x - 11} ${y - 4}C${x - 11} ${y - 10} ${x - 14} ${y - 12} ${x - 15} ${y - 17}Z`));
    g.fillStyle = "#4d92da"; g.fill(P(`M${x - 14.500} ${y - 17}L${x - 23} ${y - 13}L${x - 13} ${y - 11.500}Z`)); g.fillStyle = "#1f3a6b"; g.beginPath(); g.arc(x - 8.500, y - 15.500, 1.500, 0, TAU); g.fill();
    for (let i = 0; i < 3; i++) ribbon(drift(x - 5, y - 20, -1.3 + i * .4, 15, 1, .5, 1, i, 6), k => 3 * (1 - k) + .3, "#ee7f33");
    wing(-.62, "#f7a55c", 1);
  }
  function drawMotes() {
    for (const m of motes) { g.save(); g.globalAlpha = clamp(m.life * 1.6) * .95; g.translate(m.x, m.y); g.rotate(m.a); g.scale(1, .45 + .4 * Math.sin(m.a * 2)); g.beginPath(); g.moveTo(-m.r, 0); g.quadraticCurveTo(0, -m.r * .9, m.r, 0); g.quadraticCurveTo(0, m.r * .9, -m.r, 0); g.fillStyle = m.c; g.fill(); g.strokeStyle = "rgba(120,160,200,.45)"; g.lineWidth = .6; g.stroke(); g.restore(); }
  }
  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(back, 0, 0); ctx.scale(scale, scale); g = ctx;
    const s = g.createRadialGradient(200, 0, 0, 200, 0, 90); s.addColorStop(0, "rgba(120,165,210,.4)"); s.addColorStop(1, "rgba(120,165,210,0)"); g.save(); g.translate(0, 490); g.scale(1, .09); g.fillStyle = s; g.fillRect(100, -90, 200, 180); g.restore();
    const bob = Math.sin(t * .8) * 3 - gust * 7; g.save(); g.translate(0, bob);
    backHair(); backCloth();
    if (armsA > .01) { const h = hands(); astralArm(0, h[0], armsA); astralArm(1, h[1], armsA); }
    legs(); frontCloth(); torso(); braid(); head(); staff(false); staff(true); g.restore();
    lucy(); trails(); drawMotes();
  }

  /* ---------- time ---------- */
  function puff(x, y, n, c, speed) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (.3 + Math.random()); motes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 14, a: a, w: (Math.random() - .5) * 6, r: 2.5 + Math.random() * 4, life: 1 + Math.random() * .7, c: c[i % c.length] }); } }
  function advance(dt) {
    t += dt * (1 + gust * 2.6);
    if (swoopT >= 0) {
      swoopT += dt / 2.1; gust = Math.sin(clamp(swoopT) * Math.PI);
      if (swoopT > .12 && swoopT < .8) for (const [x, y] of hands()) if (Math.random() < dt * 34) puff(x, y, 1, ["#ffffff", "#ffd2ae", "#cfe6fb"], 26);
      if (swoopT >= 1) { swoopT = -1; gust = 0; }
    }
    armsA += ((armsOn ? 1 : 0) - armsA) * (1 - Math.exp(-dt * 6));
    blooms.forEach(b => { if (b.age < 1) b.age = Math.min(1, b.age + dt / 1.3); });
    if (motes.length < 3 && Math.random() < dt * .35) motes.push({ x: 60 + Math.random() * 280, y: 30 + Math.random() * 120, vx: 7, vy: 13, a: 0, w: 1.3, r: 3 + Math.random() * 2, life: 5, c: "#ffffff" });
    motes = motes.filter(m => (m.life -= dt) > 0); for (const m of motes) { m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - dt * .5; m.vy += 9 * dt; m.a += m.w * dt; }
  }
  function frame(now) {
    raf = 0; const dt = (now - last) / 1000;
    if (dt > (swoopT >= 0 || blooms.some(b => b.age < 1) ? 0 : .03)) { last = now; advance(Math.min(dt, .06)); paint(); }
    run();
  }
  function run() { if (!raf && visible && !document.hidden && !calm.matches) raf = requestAnimationFrame(frame); }
  const still = () => { if (calm.matches) { armsA = armsOn ? 1 : 0; swoopT = -1; gust = 0; motes = []; blooms.forEach(b => { b.age = 1; }); } if (back) paint(); };
  function size() { const w = canvas.clientWidth || 400, d = Math.min(devicePixelRatio || 1, 2.5), px = Math.round(w * d); if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round(px * H / W); scale = px / W; backdrop(); } still(); run(); }
  new ResizeObserver(size).observe(canvas); new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  document.addEventListener("visibilitychange", run); calm.addEventListener("change", () => { still(); run(); });

  const parse = s => s.split(";").filter(Boolean).slice(-10).map((b, i) => { const [color, kind] = b.split(","); return { color, kind: +kind || 0, turn: i * 1.7, age: 1 }; });
  const api = {
    colors: Object.keys(FLOWERS),
    // arms: true or false. flowers: "color,kind;color,kind"
    set({ arms, flowers }) { armsOn = arms; if (!arms) swoopT = -1; if (flowers !== blooms.map(b => b.color + "," + b.kind).join(";")) { if (blooms.length > 0 && !flowers && !calm.matches) blooms.forEach((b, i) => puff(118 + i % 2 * 14, 80 + i * 14, 4, [FLOWERS[b.color] || "#ffffff"], 24)); blooms = parse(flowers); } still(); run(); },
    swoop() { armsOn = true; if (calm.matches) return still(); armsA = .25; swoopT = 0; run(); },
    bloom() { const b = blooms[blooms.length - 1]; if (!b || calm.matches) return still(); b.age = 0; const at = [[120, 72], [142, 82], [116, 98], [137, 107], [115, 124], [133, 133], [113, 150], [130, 160], [112, 236], [125, 258]][(blooms.length - 1) % 10]; setTimeout(() => puff(at[0], at[1], 14, [FLOWERS[b.color] || "#ffffff", "#ffffff"], 44), 650); run(); },
    // For checking the drawing: jump to a moment.
    at(o) { cancelAnimationFrame(raf); raf = 1; if (o.t !== undefined) t = o.t; if (o.k !== undefined) { swoopT = o.k; gust = o.k < 0 ? 0 : Math.sin(o.k * Math.PI); } if (o.arms !== undefined) { armsOn = o.arms > 0; armsA = o.arms; } if (o.age !== undefined) blooms.forEach((b, i) => { if (i === blooms.length - 1) b.age = o.age; }); paint(); }
  };
  size(); return api;
})();
