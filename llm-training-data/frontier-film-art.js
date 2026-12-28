// The drawings that every figure shares: a pelican riding a bicycle that can be drawn right or wrong part by part,
// and the robot from the CDUP page. Everything is an SVG string. Colors come from post.css.

/** The five parts that a judge can check, in the order they are listed. */
export const PARTS = [
  ['wheels', '两个等大的车轮'],
  ['frame', '闭合车架'],
  ['seat', '坐在车座上'],
  ['feet', '双脚踩在踏板上'],
  ['beak', '带喉囊的鸟喙'],
];

/** Small seeded generator, so that the drawings are the same on every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n) => Number(n.toFixed(1));
const oval = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

/** The drawing is 240 × 196 units, and its top edge is at y = −16. */
export const BOX = { w: 240, h: 196, top: -16 };

/**
 * The pelican on its bicycle as a list of shapes from back to front, for SVG and for canvas.
 * Every key of `ok` is a part from PARTS, and a part is drawn wrong when its value is false.
 * `v` picks between two ways of getting a part wrong. A shape is { c: class, d: path, x, y: offset, part }.
 */
export function shapes(ok = {}, v = 0) {
  const is = (k) => ok[k] !== false;
  const out = [];
  const add = (part, c, d, x = 0, y = 0) => out.push({ part, c, d, x, y });
  const wheel = (x, y, r, spokes = 10) => {
    let s = '';
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.2;
      s += `M${x} ${y}L${f(x + Math.cos(a) * (r - 3))} ${f(y + Math.sin(a) * (r - 3))}`;
    }
    add('wheels', 'spoke', s);
    add('wheels', 'tire', oval(x, y, r));
    add('wheels', 'hub', oval(x, y, 3.4));
  };
  const dx = is('seat') ? 0 : v % 2 ? -14 : 10;               // off the saddle, the bird floats
  const dy = is('seat') ? 0 : -14;
  const hip = [104 + dx, 80 + dy];
  const front = is('wheels') || v % 2 ? '184 142' : '196 134';
  let fore = [];                                              // the leg in front of the frame and the bird

  add('ground', 'ground', 'M12 176H228');
  if (is('feet')) {
    add('feet', 'leg back', `M${hip[0] - 7} ${hip[1]}L122 101L107 122`);
    add('feet', 'foot back', 'M100 124H115L108 119Z');
    fore = [['leg', `M${hip[0] + 4} ${hip[1]}L133 116L121 153`], ['foot', 'M113 156H133L123 149Z']];
  } else if (v % 2) {
    fore = [['leg', `M${hip[0] + 2} ${hip[1]}L${hip[0] + 6} ${hip[1] + 20}`], ['foot', `M${hip[0]} ${hip[1] + 24}H${hip[0] + 18}L${hip[0] + 8} ${hip[1] + 17}Z`]];
  } else {
    add('feet', 'leg back', `M${hip[0] - 7} ${hip[1]}L${hip[0] - 26} ${hip[1] + 28}`);
    add('feet', 'foot back', `M${hip[0] - 38} ${hip[1] + 31}H${hip[0] - 20}L${hip[0] - 27} ${hip[1] + 24}Z`);
    fore = [['leg', `M${hip[0] + 4} ${hip[1]}L${hip[0] + 26} ${hip[1] + 26}`], ['foot', `M${hip[0] + 19} ${hip[1] + 30}H${hip[0] + 38}L${hip[0] + 26} ${hip[1] + 23}Z`]];
  }
  if (is('wheels')) { wheel(58, 142, 33); wheel(184, 142, 33); }
  else if (v % 2) { wheel(58, 142, 33); wheel(184, 153, 20, 7); }
  else { wheel(58, 142, 33); wheel(208, 128, 24, 8); }
  add('frame', 'tube', is('frame')
    ? `M58 142L98 92L114 142ZM98 92L160 86L114 142M157 74L166 100L${front}`
    : v % 2 ? `M58 142L98 92M124 134L160 86M157 74L166 100L${front}` : `M58 142L98 92L114 142M157 74L166 100L${front}M128 100L150 97`);
  add('frame', 'tube thin', 'M107 127L121 157');
  add('frame', 'ring', oval(114, 142, 8.5));
  add('frame', 'pedal', 'M99 126H113M114 158H129');
  add('frame', 'tube', 'M157 76L154 66Q153 61 159 61L172 62Q178 63 176 69');
  add('frame', 'saddle', 'M84 88Q97 82 112 86Q108 93 97 92Q88 93 84 88Z');
  const bird = (part, c, d) => add(part, c, d, dx, dy);
  bird('seat', 'tail', 'M66 62L42 54L50 65L40 71L62 76Z');
  bird('seat', 'body', 'M58 68C60 48 84 40 106 46C122 50 126 44 125 32C124 18 131 8 142 9C152 10 156 18 152 27C149 34 143 36 141 44C139 60 134 78 112 83C88 88 60 86 58 68Z');
  if (is('beak')) {
    bird('beak', 'pouch', 'M146 27C160 50 184 50 206 40L150 22Z');
    bird('beak', 'bill', 'M147 17C168 21 190 29 209 38C210 41 207 42 204 41C184 37 164 32 146 28Z');
  } else bird('beak', 'bill', v % 2 ? 'M147 16L170 24L147 31Z' : 'M146 20L186 6C189 6 189 9 187 10L149 29Z');
  bird('seat', 'eye', oval(143, 19, 2.6));
  bird('seat', 'crest', 'M131 11Q124 6 120 9M134 8Q129 1 124 2');
  bird('seat', 'wing', 'M76 58C92 50 112 54 124 60C138 66 150 68 162 63C158 74 142 80 126 77C108 78 84 80 76 58Z');
  bird('seat', 'feather', 'M92 66Q104 72 118 71M100 61Q112 66 126 66');
  fore.forEach(([c, d]) => add('feet', c, d));
  return out;
}

/** The pelican as an SVG string. Colors come from post.css. */
export function pelican(ok = {}, { v = 0, cls = '', label = '', view = [0, BOX.top, BOX.w, BOX.h] } = {}) {
  const body = shapes(ok, v).map((s) => `<path class="${s.c}" d="${s.d}"${s.x || s.y ? ` transform="translate(${s.x} ${s.y})"` : ''}/>`).join('');
  return `<svg class="pel ${cls}" viewBox="${view.join(' ')}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${body}</svg>`;
}

/** Which of the five parts are right in n random drawings. A part is right when its draw in `u` is below the skill of the model. */
export function draws(n, seed) {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ u: PARTS.map(() => r()), v: Math.floor(r() * 2) }));
}
export const okAt = (d, skill) => Object.fromEntries(PARTS.map(([k], i) => [k, d.u[i] < skill]));

/** The robot. Its color is the text color around it. */
export function robot(mood = 'ok', cls = '') {
  const eye = (x) =>
    mood === 'happy' ? `<path class="smile" d="M${x - 10} 7a11 11 0 0 1 20 0"/>`
    : mood === 'sad' ? `<path class="smile" d="M${x - 10} ${x < 0 ? 3 : -3}L${x + 10} ${x < 0 ? -3 : 3}"/>`
    : `<rect class="eye" x="${x - 6.5}" y="-10" width="13" height="21" rx="6.5"/>`;
  return `<svg class="bot ${cls}" viewBox="-66 -76 132 164" aria-hidden="true"><g class="body"><rect x="-5" y="-62" width="10" height="26" rx="5"/><rect x="-62" y="-14" width="14" height="30" rx="7"/><rect x="48" y="-14" width="14" height="30" rx="7"/><rect x="-52" y="-42" width="104" height="84" rx="27"/><rect x="-36" y="50" width="72" height="34" rx="16"/></g><circle class="tip" cx="0" cy="-64" r="9"/><g class="eyes">${eye(-20)}${eye(20)}</g></svg>`;
}
