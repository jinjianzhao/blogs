// The film at the top of the post, drawn live on a canvas. The drawing helpers come from the film of the CDUP page
// (repos/cdup-website/src/film.js), and the pelican comes from art.js. Every scene is a function of time, so the film
// can be paused and scrubbed.
import { BOX, PARTS, rng, shapes } from './frontier-film-art.js?v=6caa631323';

// 中文分章版依据 Shuyao Xu 的公开画布动画，保留原分镜及绘图逻辑。
/* Drawing helpers: easing, groups with opacity, text, captions, the robot, the shop pages. */
const W = 1080, H = 1080; let S = 1;
const INK = '#141413', INK2 = '#3D3D3A', INK3 = '#6B6A64', BG = '#FAF9F5', CARD = '#F1EFE6', RULE = '#D1CFC5', GREY = '#A5A297', SOFT = '#CFCCC0';
const ACC = '#C15F3C', ACC_INK = '#9A4527', TINT = '#F6E9E1';
const mk = () => { const c = document.createElement('canvas'); c.width = W * S; c.height = H * S; return c; };
let ctx;

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const io = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2, eo = x => 1 - (1 - x) ** 3, eo5 = x => 1 - (1 - x) ** 5, lin = x => x;
const back = x => 1 + 2.5 * (x - 1) ** 3 + 1.5 * (x - 1) ** 2;
const sg = (t, a, d, e = io) => e(cl((t - a) / d));                                    // progress of a move that starts at a and takes d
const vis = (t, a, b, i = .45, o = .35) => Math.min(eo(cl((t - a) / i)), 1 - io(cl((t - b) / o)));  // visible from a to b
const mix = (a, b, p) => a + (b - a) * p, mixR = (a, b, p) => a.map((v, i) => mix(v, b[i], p));
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mixC = (a, b, p) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], p))).join()})`; };
const commas = n => Math.round(n).toLocaleString('en-US');

// Draw fn as one object, with an opacity and a move. Overlapping parts do not show through while it fades.
const layers = []; let depth = 0;
function group(alpha, fn, { x = 0, y = 0, s = 1, cx = W / 2, cy = H / 2 } = {}) {
  if (alpha <= .004) return;
  const place = () => { ctx.translate(x + cx, y + cy); ctx.scale(s, s); ctx.translate(-cx, -cy); };
  if (alpha >= .996) { ctx.save(); place(); fn(); ctx.restore(); return; }
  const c = layers[depth] ??= mk(), up = ctx, m = up.getTransform(); depth++;
  ctx = c.getContext('2d'); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.setTransform(m); place(); fn(); ctx.restore();
  depth--; ctx = up; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.drawImage(c, 0, 0); ctx.restore();
}
const font = (size, weight = 400, serif = false) => `${weight} ${size}px ${serif ? '"Report Noto Serif", "Report Noto SC", "Noto Serif CJK SC", serif' : 'Inter, "Report Noto SC", "Noto Sans CJK SC", sans-serif'}`;
function txt(s, x, y, { size = 34, fill = INK2, weight = 400, serif = false, align = 'left' } = {}) {
  ctx.font = font(size, weight, serif); ctx.letterSpacing = serif ? `${-.01 * size}px` : '0px'; ctx.fillStyle = fill; ctx.textAlign = align; ctx.fillText(s, x, y);
}
const wid = (s, size, weight, serif) => { ctx.font = font(size, weight, serif); ctx.letterSpacing = serif ? `${-.01 * size}px` : '0px'; return ctx.measureText(s).width; };
function box(x, y, w, h, r, { fill, stroke, lw = 3, dash } = {}) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); }
}
const circ = (x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); };
function line(pts, { stroke = GREY, lw = 4, p = 1, dash } = {}) {                      // a polyline, drawn up to the share p of its length
  const L = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])); let left = L.reduce((a, b) => a + b, 0) * p;
  if (p <= 0) return; ctx.beginPath(); ctx.moveTo(...pts[0]);
  for (let i = 0; i < L.length && left > 0; i++) { const k = Math.min(1, left / L[i]); ctx.lineTo(mix(pts[i][0], pts[i + 1][0], k), mix(pts[i][1], pts[i + 1][1], k)); left -= L[i]; }
  ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round'; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
}
function arrow(x0, y0, x1, y1, { stroke = ACC, lw = 6, p = 1, head = 15 } = {}) {
  if (p <= 0) return; const x = mix(x0, x1, p), y = mix(y0, y1, p), a = Math.atan2(y1 - y0, x1 - x0); line([[x0, y0], [x, y]], { stroke, lw });
  line([[x - head * Math.cos(a - .7), y - head * Math.sin(a - .7)], [x, y], [x - head * Math.cos(a + .7), y - head * Math.sin(a + .7)]], { stroke, lw });
}
function check(x, y, r, p = 1, fill = INK, mark = BG) { if (p <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(p, p); circ(0, 0, r, fill); line([[-r * .42, r * .04], [-r * .1, r * .36], [r * .45, -r * .32]], { stroke: mark, lw: r * .2 }); ctx.restore(); }

/* Captions. Words rise in one after another; *word* is set in the accent color. */
function caption(t, t0, t1, lines, { size = 58, y = 116 } = {}) {
  if (t < t0 - .05 || t > t1 + .4) return;
  const off = io(cl((t - t1) / .3)); let k = 0, on = false;
  lines.forEach((line, i) => {
    let x = 64;
    for (const token of line.split(/(\*|SVG)/u).filter(Boolean)) {
      if (token === '*') { on = !on; continue; }
      for (const word of token === 'SVG' ? [token] : Array.from(token)) {
        const p = eo(cl((t - t0 - k++ * .035) / .5));
        ctx.save();
        ctx.globalAlpha = p * (1 - off);
        txt(word, x, y + i * size * 1.24 + (1 - p) * 22 - off * 14, { size, serif: true, fill: on ? ACC : INK });
        ctx.restore();
        x += wid(word, size, 400, true);
      }
    }
  });
}
const note = (s, a) => group(a, () => txt(s, 64, 1034, { size: 28, fill: INK3 }));

/* The agent. (x, y) is the center of its head, 100 px wide at scale 1. look: where the eyes point, −1 to 1. */
function bot(x, y, s, t, { mood = 'ok', look = [0, 0], fill = INK, seed = 0 } = {}) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 2.2 + seed) * 2.5); ctx.scale(s, s);
  box(-5, -62, 10, 26, 5, { fill }); circ(0, -64, 9, ACC); box(-62, -14, 14, 30, 7, { fill }); box(48, -14, 14, 30, 7, { fill }); box(-52, -42, 104, 84, 27, { fill }); box(-36, 50, 72, 34, 16, { fill });
  const b = (t * .31 + seed * .37) % 1, open = b > .96 ? Math.abs((b - .98) / .02) : 1, ex = look[0] * 8, ey = look[1] * 7;
  [-20, 20].forEach((q, i) => {
    if (mood === 'happy') { ctx.beginPath(); ctx.arc(q, 4, 11, Math.PI * 1.08, Math.PI * 1.92); ctx.strokeStyle = BG; ctx.lineWidth = 6.5; ctx.lineCap = 'round'; ctx.stroke(); }
    else if (mood === 'sad') line([[q - 10, i ? -3 : 3], [q + 10, i ? 3 : -3]], { stroke: BG, lw: 6.5 });
    else box(q - 6.5 + ex, -10 * open + ey, 13, 20 * open + 1, 6.5, { fill: BG });
  });
  ctx.restore();
}

/* The pelican. (x, y) is the top left corner and w the width. p: how much of it is drawn, from 0 to 1. */
const STYLE = {
  ground: [null, '#D1CFC5', 2.5], tire: [null, INK2, 4.6], spoke: [null, SOFT, 1.3], hub: [INK2], tube: [null, ACC, 4.8], 'tube thin': [null, INK2, 3.6], ring: [BG, INK2, 3], pedal: [null, INK2, 4.5], saddle: [INK2],
  body: ['#FFFEFC', INK, 3.2], tail: ['#FFFEFC', INK, 3.2], wing: ['#E4E1D7', INK, 3.2], feather: [null, INK, 2.2], crest: [null, INK, 2.2], bill: ['#D9A441', INK, 2.8], pouch: ['#EBC989', INK, 2.8], eye: [INK],
  leg: [null, '#D9A441', 5], 'leg back': [null, '#E8C88C', 5], foot: ['#D9A441', '#D9A441', 2.5], 'foot back': ['#E8C88C', '#E8C88C', 2.5],
};
const paths = new Map(), probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
const pathOf = d => { let q = paths.get(d); if (!q) { probe.setAttribute('d', d); paths.set(d, q = { d: new Path2D(d), n: probe.getTotalLength() }); } return q; };
const poses = new Map();
const pose = (ok, v) => { const k = PARTS.map(([p]) => (ok[p] === false ? 0 : 1)).join('') + v; if (!poses.has(k)) poses.set(k, shapes(ok, v)); return poses.get(k); };
function pel(x, y, w, ok = {}, { v = 0, p = 1 } = {}) {
  if (p <= 0) return; const list = pose(ok, v), k = w / BOX.w;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(0, -BOX.top); ctx.lineCap = ctx.lineJoin = 'round';
  list.forEach((s, i) => {
    const q = p >= 1 ? 1 : cl(p * (list.length + 3) - i, 0, 4) / 4; if (q <= 0) return; const { d, n } = pathOf(s.d), [fill, stroke, lw] = STYLE[s.c];
    ctx.save(); ctx.translate(s.x, s.y);
    if (fill) { ctx.globalAlpha *= cl(q * 2 - 1); ctx.fillStyle = fill; ctx.fill(d); }
    if (stroke) { if (fill && q < 1) ctx.globalAlpha = 1; ctx.strokeStyle = stroke; ctx.lineWidth = lw; if (q < 1) ctx.setLineDash([n * q, n]); ctx.stroke(d); }
    ctx.restore();
  });
  ctx.restore();
}
const PH = w => w * BOX.h / BOX.w;
/* A sheet of paper with a pelican on it. */
function sheet(x, y, w, ok, { v = 0, p = 1, stroke = '#BFBBAE', lw = 3, r = 22 } = {}) {
  const m = w * .045; box(x, y, w, PH(w), r, { fill: '#FFFEFC', stroke, lw }); pel(x + m, y + m * BOX.h / BOX.w, w - 2 * m, ok, { v, p });
}
const no = (...k) => Object.fromEntries(k.map(q => [q, false]));
const ring = (x, y, r, p) => { if (p <= 0) return; ctx.beginPath(); ctx.arc(x, y, r, -1.9, -1.9 + Math.PI * 2 * p); ctx.lineCap = 'round'; ctx.strokeStyle = '#FFFEFC'; ctx.lineWidth = 16; ctx.stroke(); ctx.strokeStyle = ACC; ctx.lineWidth = 8; ctx.stroke(); };
const tag = (s, x, y, a, { fill = ACC, ink = '#fff', size = 32, align = 'center' } = {}) => { if (a <= 0) return; const w = wid(s, size, 500) + 44, h = size * 1.85, X = align === 'center' ? x - w / 2 : x; group(cl(a * 1.5), () => { box(X, y, w, h, 16, { fill }); txt(s, X + 22, y + h * .66, { size, fill: ink, weight: 500 }); }, { s: mix(.86, 1, back(cl(a))), cx: X + w / 2, cy: y + h / 2 }); };

const T = { cov: 0, qual: 12.6, cmp: 32.2, svg: 44.8, one: 57.2, end: 67.4 }, LM = 64, RM = 1016;

/* 1. Task coverage. */
const REGION = new Path2D('M46 172C34 92 104 40 196 46C288 30 372 84 362 166C374 246 296 292 204 284C112 296 54 250 46 172Z'), MS = 2.42, MX = 30, MY = 232;
const at = ([x, y]) => [MX + x * MS, MY + y * MS];
const DOTS = (() => {
  const r = rng(11), n = () => (r() + r() + r() - 1.5) * .9, c = document.createElement('canvas').getContext('2d'), user = [], cur = [];
  const far = (x, y, d) => [...user, ...cur].every(([a, b]) => (a - x) ** 2 + (b - y) ** 2 > d * d);
  for (let i = 0; user.length < 13 && i < 4000; i++) { const x = 128 + n() * 40, y = 128 + n() * 34; if (c.isPointInPath(REGION, x, y) && far(x, y, 10)) user.push([x, y]); }
  for (let i = 0; user.length < 19 && i < 4000; i++) { const x = 262 + n() * 26, y = 214 + n() * 22; if (far(x, y, 10)) user.push([x, y]); }
  for (let i = 0; cur.length < 96 && i < 6000; i++) { const x = 212 + n() * 220, y = 164 + n() * 160; if (x > 24 && x < 398 && y > 38 && y < 310 && far(x, y, 12)) cur.push([x, y, r()]); }
  return { user, cur };
})();
const ASK = [['可爱的鹈鹕图标', 128, 128], ['自行车社团标志', 262, 100], ['一张校园地图', 268, 214], ['一张生日贺卡', 116, 208], ['幻灯片里的图表', 214, 160]];
function coverage(t) {
  const u = t - T.cov, end = T.qual - T.cov; if (u < -.3 || u > end + .5) return; const off = 1 - sg(u, end - .15, .45);
  caption(u, .1, 4.1, ['用户会想画', '*各种各样的图*。']); caption(u, 4.45, 7.8, ['我们只有*其中一部分*', '*真实请求*。']); caption(u, 8.15, end - .2, ['*专门构造的任务*', '可以补上缺口。']);
  group(off, () => {
    const a = sg(u, .1, .8, eo5); group(a, () => { ctx.save(); ctx.translate(MX, MY); ctx.scale(MS, MS); ctx.fillStyle = '#EAE7DC'; ctx.fill(REGION); ctx.restore(); }, { s: mix(.9, 1, a), cx: 530, cy: 636 });
    ASK.forEach(([s, x, y], i) => {
      const p = sg(u, .55 + i * .34, .5, eo), q = sg(u, 3.75 + i * .05, .6), [X, Y] = at([x, y]), w = wid(s, 34, 400) + 56, W2 = mix(w, 20, q), H2 = mix(70, 20, q);
      if (p > 0 && u < 5) group(p * (1 - sg(u, 4.4, .3)), () => { box(X - W2 / 2, Y - H2 / 2, W2, H2, 22, { fill: mixC('#FFFEFC', INK, q), stroke: mixC('#BFBBAE', INK, q), lw: 3 }); group(1 - cl(q * 3), () => txt(s, X, Y + 12, { size: 34, fill: INK, align: 'center' })); }, { s: mix(.8, 1, back(p)), cx: X, cy: Y });
    });
    DOTS.user.forEach((d, i) => { const p = back(sg(u, 4.25 + i * .035, .4, lin)); if (u > 4.25 + i * .035) circ(...at(d), 10 * p, INK); });
    const g = vis(u, 5.6, 7.9); group(g, () => { ctx.setLineDash([4, 16]); [[128, 128, 46, 38], [262, 214, 34, 29]].forEach(([x, y, rx, ry]) => { const [X, Y] = at([x, y]); ctx.beginPath(); ctx.ellipse(X, Y, rx * MS, ry * MS, 0, 0, 7); ctx.strokeStyle = INK3; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke(); }); ctx.setLineDash([]); });
    DOTS.cur.forEach(d => { const p = sg(u, 8.2 + d[2] * 1.9, .45, lin); if (p > 0) circ(...at(d), 10 * back(p), ACC); });
  });
  group(vis(u, 5, 8) , () => { circ(76, 1024, 9, INK); txt('真实请求', 98, 1034, { size: 28, fill: INK3 }); });
  group(vis(u, 8.4, end - .2), () => { circ(76, 1024, 9, INK); txt('真实请求', 98, 1034, { size: 28, fill: INK3 }); circ(316, 1024, 9, ACC); txt('构造的任务', 338, 1034, { size: 28, fill: INK3 }); });
}

/* 2. Trajectory quality: a single rollout, then four ways to get a better one. */
const SX = 398, SYY = 330, SW2 = 618, V0 = 5.3, VD = 3.5;
const WAYS = [['强教师蒸馏', '让更强的模型写出示范轨迹。'], ['拒绝采样', '让模型多试几次，由评审选出最好的结果。'], ['提示蒸馏', '造数据时加提示，训练前把它撤掉。'], ['流水线合成', '由外部流程反复发起检查和修图。']];
const TRY = (() => { const r = rng(5), out = []; for (let i = 0; i < 12; i++) { const bad = PARTS.map(([k]) => k).filter(() => r() < .34); out.push([i === 6 ? {} : no(...(bad.length ? bad : ['feet'])), i % 2]); } return out; })();
function quality(t) {
  const u = t - T.qual, end = T.cmp - T.qual; if (u < -.1 || u > end + .5) return;
  caption(u, .2, V0 - .35, ['模型只试一次，', '常会*漏掉细节*。']); caption(u, V0, end - .25, ['我们多花些*推理算力*，', '换取更好的轨迹。']);
  group(vis(u, .2, V0 - .3), () => {
    const p = sg(u, .7, 2.3, lin); bot(204, 610, 1.72, t, { look: [mix(.3, 1, Math.sin(u * 5) * .5 + .5), .2], mood: u > 3.5 ? 'sad' : 'ok' }); sheet(SX, SYY, SW2, no('wheels', 'feet'), { p });
    const k = SW2 * .91 / BOX.w, ox = SX + SW2 * .045, oy = SYY + SW2 * .045 * BOX.h / BOX.w; ring(ox + 206 * k, oy + 146 * k, 74, sg(u, 3.3, .45)); ring(ox + 104 * k, oy + 122 * k, 84, sg(u, 3.65, .45));
  });
  WAYS.forEach(([name, say], i) => {
    const w = u - V0 - i * VD, a = vis(w, .12, VD - .1, .35, .3); if (a <= 0) return;
    group(a, () => {
      txt(name, LM, 292, { size: 42, fill: INK, weight: 600 }); note(say, sg(w, .3, .4));
      if (i === 0) { bot(204, 640, 2, t, { fill: ACC, mood: 'happy' }); sheet(SX, SYY + 20, SW2, {}, { p: sg(w, .35, 1.7, lin) }); }
      if (i === 1) TRY.forEach(([ok, v], j) => {
        const x = LM + (j % 4) * 243, y = 334 + Math.floor(j / 4) * 216, p = sg(w, .2 + j * .085, .35, eo), q = sg(w, 1.75, .4), win = j === 6;
        group(p * (win ? 1 : mix(1, .26, q)), () => sheet(x, y, 223, ok, { v, r: 16, stroke: win && q > .5 ? INK : '#BFBBAE', lw: win ? mix(3, 7, q) : 3 }), { s: mix(.86, 1, p) * (win ? mix(1, 1.07, back(q)) : 1), cx: x + 111, cy: y + 91 });
        if (win) check(x + 222, y, 26, back(sg(w, 1.95, .35, lin)), INK, '#fff');
      });
      if (i === 2) {
        const h = sg(w, .3, .5, eo), out = sg(w, 2.5, .4); bot(204, 690, 1.72, t, { look: [.6, w < .9 ? -.9 : .3], mood: w > 2.2 ? 'happy' : 'ok' });
        group(h * (1 - out), () => { box(LM - 4, 400 - (1 - h) * 30, 300, 124, 20, { fill: TINT, stroke: ACC, lw: 4, dash: [10, 9] }); txt('看看各部件', LM + 146, 452 - (1 - h) * 30, { size: 34, fill: ACC_INK, align: 'center' }); txt('是否接对。', LM + 146, 496 - (1 - h) * 30, { size: 34, fill: ACC_INK, align: 'center' }); }, { y: -out * 26 });
        sheet(SX, SYY + 20, SW2, {}, { p: sg(w, .9, 1.5, lin) });
      }
      if (i === 3) {
        const st = w > 2 ? 2 : w > 1.1 ? 1 : 0, ok = [no('wheels', 'feet'), no('feet'), {}][st], x = 226, y = SYY - 8, W3 = 628, k = W3 * .91 / BOX.w, ox = x + W3 * .045, oy = y + W3 * .045 * BOX.h / BOX.w; sheet(x, y, W3, ok);
        ring(ox + 206 * k, oy + 146 * k, 76, w < 1.1 ? sg(w, .5, .35) : 0); ring(ox + 104 * k, oy + 122 * k, 86, w > 1.1 && w < 2 ? sg(w, 1.35, .35) : 0);
        tag('前轮悬空', 540, 880, w < 1.12 ? sg(w, .45, .3, lin) : 0); tag('双脚没踩在踏板上', 540, 880, w > 1.12 && w < 2 ? sg(w, 1.3, .3, lin) : 0); tag('各项检查均通过', 540, 880, sg(w, 2.15, .3, lin), { fill: INK });
      }
    });
  });
}

/* 3. How familiar the trajectories are, and what we gain. */
const ROW = [['强教师', 'xoxoxxooxoxxoxoxooxxoxoxxoxo'], ['流水线合成', 'xxoxxxoxxxxoxxoxxxoxxxxoxxxx'], ['提示蒸馏', 'ooooooooxxoooooooxxoooooooxo'], ['拒绝采样', 'oooooooooooooooooooooooooooo']];
const AX = [LM + 10, 330, 930, 940], PT = [[.4, .07], [.12, .4], [.46, .5], [.84, .77]].map(([x, y]) => [AX[0] + x * AX[2], AX[1] + y * (AX[3] - AX[1])]);
function compare(t) {
  const u = t - T.cmp, end = T.svg - T.cmp, M = 6.3; if (u < -.1 || u > end + .5) return; const off = 1 - sg(u, end - .2, .4), m = sg(u, M, .9);
  caption(u, .2, M - .2, ['有些轨迹的写法，', '对当前模型并不*熟悉*。']); caption(u, M + .15, end - .25, ['没有强教师时，', '提升越大，往往*越偏离当前策略*。']);
  group(vis(u, 1, M - .2), () => { box(LM, 1012, 18, 24, 4, { fill: ACC }); txt('当前模型在该提示下通常不会写出的词元', LM + 32, 1034, { size: 28, fill: INK3 }); });
  group(off, () => {
    group(m, () => { line([[AX[0], AX[1] - 20], [AX[0], AX[3]], [AX[0] + AX[2], AX[3]]], { stroke: RULE, lw: 4, p: m }); txt('收益', AX[0] + 16, AX[1] - 4, { size: 32, fill: INK2, weight: 600 }); txt('远离当前策略', AX[0], AX[3] + 52, { size: 32, fill: INK2, weight: 600 }); txt('接近当前策略', AX[0] + AX[2], AX[3] + 52, { size: 32, fill: INK2, weight: 600, align: 'right' }); });
    line([PT[1], [mix(PT[1][0], PT[2][0], .55), mix(PT[1][1], PT[2][1], .4)], PT[2], [mix(PT[2][0], PT[3][0], .5), mix(PT[2][1], PT[3][1], .53)], PT[3]], { stroke: SOFT, lw: 5, p: sg(u, M + .9, 1) });
    if (u > M + 1.9) { arrow(PT[0][0] + 34, PT[0][1], PT[0][0] + 380, PT[0][1], { stroke: INK, lw: 5, p: sg(u, M + 1.9, .8), head: 18 }); }
    ROW.forEach(([name, s], i) => {
      const y = 330 + i * 166, a = sg(u, .3 + i * .45, .4, eo), n = s.length, tw = (RM - LM + 6) / n;
      group(a * (1 - cl(m * 2.4)), () => txt(name, LM, y, { size: 38, fill: INK, weight: 600 }));
      [...s].forEach((c, j) => {
        const p = sg(u, .5 + i * .45 + j * .045, .25, eo); if (p <= 0) return; const lit = c === 'x' ? sg(u, 3.2 + (j % 7) * .07 + i * .1, .35) : 0, x = LM + j * tw, w = tw - 6;
        const X = mix(x, PT[i][0] - 14, m), Y = mix(y + 22 + (1 - p) * 14, PT[i][1] - 14, m), W4 = mix(w, 28, m), H4 = mix(56, 28, m); if (m > .98 && j) return;
        box(X, Y, W4, H4, mix(6, 14, m), { fill: m > 0 ? mixC(c === 'x' ? ACC : '#BDB9AB', i ? ACC : INK, m) : mixC('#BDB9AB', ACC, lit) });
      });
      const l = sg(u, M + .9 + i * .18, .5, eo), right = i === 3; group(l, () => { if (i === 1) txt(name, PT[i][0] - 14, PT[i][1] - 34, { size: 34, fill: INK, weight: 600 }); else if (i === 2) txt(name, PT[i][0] + 34, PT[i][1] - 16, { size: 34, fill: INK, weight: 600 }); else txt(name, PT[i][0] + (right ? 14 : -14), PT[i][1] + 62, { size: 34, fill: INK, weight: 600, align: right ? 'right' : 'left' }); });
    });
    group(sg(u, M + 2.5, .5, eo), () => txt('学生学会后就熟悉了', PT[0][0] + 34, PT[0][1] - 28, { size: 28, fill: INK3 }));
  });
}

/* 4. The SVG recipe: every step gets more parts of the drawing right. */
const STEP = [['教师示范', ['wheels', 'frame']], ['拒绝采样', ['seat', 'beak']], ['给提示', ['feet']], ['继续迭代', []]], SW4 = 1.7, S0 = 2.1, SD = 2.25;
function svgScene(t) {
  const u = t - T.svg, end = T.one - T.svg; if (u < -.1 || u > end + .5) return; const off = 1 - sg(u, end - .2, .4), n = Math.floor((u - S0) / SD), done = k => S0 + STEP.findIndex(([, l]) => l.includes(k)) * SD + 1.1 + (STEP.find(([, l]) => l.includes(k))[1].indexOf(k)) * .35;
  caption(u, .2, end - .25, ['案例：怎样用监督微调', '教模型画好 *SVG*？']);
  group(vis(u, .3, end) * off, () => {
    const ok = Object.fromEntries(PARTS.map(([k]) => [k, u > done(k)])), last = PARTS.map(([k]) => done(k)).filter(d => u > d).sort((a, b) => b - a)[0] ?? -9, hop = Math.max(0, 1 - (u - last) / .35);
    const all = PARTS.every(([k]) => ok[k]);
    bot(196, 366, 1.24, t, { look: [.9, .3], mood: all ? 'happy' : 'ok' });
    group(1, () => sheet(430, 262, 586, ok, { p: sg(u, .5, 1.4, lin), stroke: mixC('#BFBBAE', ACC, hop), lw: 3 + hop * 4 }), { s: 1 + hop * .012, cx: 723, cy: 500 });
    PARTS.forEach(([k, s], i) => { const y = 536 + i * 50, a = sg(u, 1 + i * .08, .35, eo), d = sg(u, done(k), .35, lin); group(a, () => { ctx.beginPath(); ctx.arc(LM + 16, y - 10, 15, 0, 7); ctx.strokeStyle = GREY; ctx.lineWidth = 3; ctx.stroke(); check(LM + 16, y - 10, 17, back(d), INK, '#fff'); txt(s, LM + 46, y, { size: 29, fill: mixC(INK3, INK, d) }); }); });
    const X = i => 150 + i * 260; line([[X(0), 876], [X(3), 876]], { stroke: RULE, lw: 5, p: sg(u, 1.2, .7) }); line([[X(0), 876], [X(3), 876]], { stroke: ACC, lw: 5, p: cl((u - S0 - .2) / SD / 3) });
    STEP.forEach(([s], i) => { const a = sg(u, 1.2 + i * .12, .4, eo), on = i === Math.min(3, n), past = i < n; group(a, () => { circ(X(i), 876, 30, on ? ACC : past ? INK2 : '#EFEDE4'); if (!on && !past) { ctx.beginPath(); ctx.arc(X(i), 876, 30, 0, 7); ctx.strokeStyle = RULE; ctx.lineWidth = 4; ctx.stroke(); } if (past) line([[X(i) - 12, 877], [X(i) - 3, 886], [X(i) + 13, 866]], { stroke: '#fff', lw: 6 }); else circ(X(i), 876, 9, on ? '#fff' : SOFT); txt(s, X(i), 950, { size: 30, fill: on ? INK : INK3, weight: on ? 600 : 400, align: 'center' }); }); });
  });
}

/* 5. The domains are merged into one model. */
const DOM = [['编程', '#2B2A26'], ['SVG', ACC], ['办公', '#7B7568'], ['搜索', '#A9A394'], ['对话', '#CDC8BA']], CW = 176, CG = 18, CX = i => LM + i * (CW + CG), PERD = 8;
const MIX = (() => { const r = rng(3), l = DOM.flatMap((_, i) => Array.from({ length: PERD }, (_, j) => [i, j, r()])); const o = [...l].sort((a, b) => a[2] - b[2]); return l.map(q => [...q, o.indexOf(q)]); })();
function icon(i, x, y) {
  const c = INK2, o = { stroke: c, lw: 6 };
  if (i === 0) { line([[x - 40, y - 26], [x - 18, y - 6], [x - 40, y + 14]], o); line([[x - 4, y + 18], [x + 40, y + 18]], o); }
  if (i === 1) pel(x - 68, y - 58, 136);
  if (i === 2) { box(x - 32, y - 44, 64, 84, 8, { stroke: c, lw: 6 }); [-20, 0, 20].forEach((q, j) => line([[x - 16, y + q - 2], [x + (j === 2 ? 4 : 16), y + q - 2]], { stroke: GREY, lw: 6 })); }
  if (i === 3) { ctx.beginPath(); ctx.arc(x - 8, y - 10, 28, 0, 7); ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.stroke(); line([[x + 13, y + 11], [x + 34, y + 32]], { stroke: c, lw: 8 }); }
  if (i === 4) { box(x - 42, y - 38, 84, 58, 18, { stroke: c, lw: 6 }); line([[x - 18, y + 20], [x - 18, y + 38], [x + 2, y + 20]], o); }
}
function oneModel(t) {
  const u = t - T.one, end = T.end - T.one; if (u < -.1 || u > end + .5) return; const off = 1 - sg(u, end - .15, .3);
  caption(u, .2, 5.2, ['最后，把*各领域*', '合到一个模型里。']); caption(u, 5.6, end - .2, ['让它能在一个任务中', '*同时用上多种技能*。']);
  group(off, () => {
    const glow = sg(u, 5.7, .5);
    DOM.forEach(([s, c], i) => { const a = sg(u, .35 + i * .12, .45, eo), x = CX(i), h = Math.max(0, 1 - Math.abs(u - 6 - i * .16) / .3); group(a, () => { box(x, 262 - h * 14, CW, 214, 20, { fill: '#FFFEFC', stroke: mixC('#BFBBAE', ACC, Math.max(h, glow * .0)), lw: 3 + h * 4 }); icon(i, x + CW / 2, 346 - h * 14); txt(s, x + CW / 2, 446 - h * 14, { size: 27, fill: INK, weight: 500, align: 'center' }); }, { y: (1 - a) * 20 }); });
    MIX.forEach(([i, j, r, o]) => {
      const a = sg(u, .8 + i * .12 + j * .04, .3, eo), m = sg(u, 2.3 + r * .7, .8), f = sg(u, 4 + o * .022, .55, x => x * x), tw = (RM - LM + 4) / MIX.length; if (a <= 0 || f >= 1) return;
      const x0 = CX(i) + (j % 4) * 45 + 1, y0 = 500 + Math.floor(j / 4) * 32, X = mix(mix(x0, LM + o * tw, m), 526, f), Y = mix(mix(y0, 632, m), 800, f), w = mix(mix(39, tw - 4, m), 20, f), h = mix(mix(25, 62, m), 20, f);
      ctx.globalAlpha = a * (1 - f * .4); box(X, Y, w, h, 6, { fill: DOM[i][1] }); ctx.globalAlpha = 1;
    });
    DOM.forEach((_, i) => { const p = sg(u, 5.9 + i * .16, .5); if (p <= 0) return; const { d, n } = pathOf(`M540 700C540 590 ${CX(i) + CW / 2} 610 ${CX(i) + CW / 2} 494`); ctx.setLineDash([n * p, n + 9]); ctx.strokeStyle = RULE; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke(d); ctx.setLineDash([]); });
    const e = sg(u, 3.4, .5, eo), feed = u > 4 && u < 5.4 ? Math.sin(u * 26) * .012 : 0; group(e, () => bot(540, 838, 2.05 * (1 + feed), t, { mood: u > 5.5 ? 'happy' : 'ok', look: [0, -.9] }));
  });
}

const SCENES = [coverage, quality, compare, svgScene, oneModel];
const starts = [T.cov, T.qual, T.cmp, T.svg, T.one, T.end];
export const durations = SCENES.map((_, i) => starts[i + 1] - starts[i]);

// Draw one chapter in isolation. Only the intermediate drawing layers are shared.
export function drawChapter(target, chapter, seconds) {
  const scale = target.width / W;
  if (scale !== S) { S = scale; layers.length = 0; }
  ctx = target.getContext('2d');
  depth = 0;
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  SCENES[chapter](starts[chapter] + seconds);
  ctx.restore();
}
