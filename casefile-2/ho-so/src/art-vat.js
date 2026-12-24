// SPOILERS. The exhibits (480x320), second drawing. art.js calls this with its drawing helpers and these replace the first versions.
// One light for the whole set: from the upper left, so shade and cast shadows fall to the lower right.
module.exports = (kit) => {
const { C, R, f1, rect, path, line, circ, ell, clip, grain, hatch, item, setSeed } = kit;
const V = {};
const IT = (id, seed, bg, fn) => { setSeed(seed); V['v-' + id] = item(bg, fn()); };

// ---- small tools
const INK = C.soot;
const g = (tf, inner, o = '') => `<g transform="${tf}" ${o}>${inner}</g>`;
// a filled shape with its inside drawing and an ink outline
const obj = (d, fill, inner = '', w = 3.4) => path(d, fill) + (inner ? clip(d, inner) : '') + line(d, INK, w);
// many dots in one path: much lighter than one circle each
const dots = (x, y, w, h, n, c, r = 1.8, o = .6) => { let a = '', b = ''; for (let i = 0; i < n; i++) { const s = `M${Math.round(R(x, x + w))} ${Math.round(R(y, y + h))}h.1`; if (i % 3) a += s; else b += s; }
  return `<g fill="none" stroke="${c}" stroke-linecap="round" opacity="${o}"><path d="${a}" stroke-width="${f1(r * 1.3)}"/><path d="${b}" stroke-width="${f1(r * 2.3)}"/></g>`; };
// even slanted strokes: the shade side of a woodcut
const shade = (x, y, w, h, c = INK, { step = 9, t = 2.2, o = .38, k = -.6 } = {}) => { let d = ''; for (let a = x - Math.abs(k) * h; a < x + w + Math.abs(k) * h; a += step) d += `M${f1(a)} ${y}L${f1(a + k * h)} ${y + h}`; return line(d, c, t, `opacity="${o}"`); };
const cast = (d, dx = 9, dy = 10, o = .3) => path(d, INK, `opacity="${o}" transform="translate(${dx} ${dy})"`);
// several strokes and shapes melted into one body with one outline. part: [d, width] or [d] for a closed shape
const uni = (parts, fill, ow = 3.4) => {
  const one = (p, c, extra) => p[1] ? line(p[0], c, p[1] + extra) : `<path d="${p[0]}" fill="${c}"${extra ? ` stroke="${c}" stroke-width="${extra}" stroke-linejoin="round"` : ''}/>`;
  return parts.map(p => one(p, INK, ow * 2)).join('') + parts.map(p => one(p, fill, 0)).join('');
};
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const el = (x, y, a, b) => `M${x - a} ${y}A${a} ${b} 0 1 1 ${x + a} ${y}A${a} ${b} 0 1 1 ${x - a} ${y}Z`;
const num = (x, y, s, size, c, o = '') => `<text x="${f1(x)}" y="${f1(y)}" font-family="Georgia,'Times New Roman',serif" font-size="${size}" fill="${c}" ${o}>${s}</text>`;
// two views of one thing, like two photographs on one record sheet
const twoViews = (x, bg2, a, b) => clip(`M-5 -5H${x}V325H-5Z`, a) + clip(`M${x} -5H485V325H${x}Z`, rect(x, -5, 490 - x, 330, bg2) + b) + rect(x - 4, -5, 8, 330, C.paper) + line(`M${x - 4} -5V325M${x + 4} -5V325`, INK, 1.6, 'opacity=".6"');

const SKIN = '#DBAE84', SKIN2 = '#AD784F', WHITE = '#F7F2E6', PSH = '#C9C1AE';

// ---- the blouse: collarless, buttons down the front, two low pockets, side slits, long straight sleeves
const BODY = 'M-25 4Q-44 8 -60 17L-66 74L-71 226Q0 238 71 226L66 74L60 17Q44 8 25 4Q0 12 -25 4Z';
const BODYF = 'M-25 4Q-44 8 -60 17L-66 74L-71 226Q0 238 71 226L66 74L60 17Q44 8 25 4Q0 42 -25 4Z';
const slv = 'M-58 15Q-76 22 -83 48L-113 166Q-98 176 -80 172L-60 92Z';
const slvR = 'M58 15Q76 22 83 48L113 166Q98 176 80 172L60 92Z';
const CLOTH = '#7A5636', CLOTH2 = '#4E3520';
const blouse = (front, extra) => {
  const sh = [slv, slvR, BODY].map(d => cast(d, 8, 9, .22)).join('');
  const sleeve = (d, m) => obj(d, CLOTH, shade(m < 0 ? -90 : 88, 20, 34, 160, CLOTH2, { step: 8, o: .55, k: m < 0 ? -.25 : .25 }) + line(m < 0 ? 'M-111 158Q-96 168 -80 164' : 'M111 158Q96 168 80 164', CLOTH2, 2.4), 3);
  return sh + sleeve(slv, -1) + sleeve(slvR, 1)
    + (front ? path('M-27 3Q0 -9 27 3Q0 44 -27 3Z', '#33210F') + line('M-26 3Q0 -10 26 3', INK, 3) : '')
    + obj(front ? BODYF : BODY, CLOTH, path('M34 0H80V240H48Q60 120 34 0Z', CLOTH2, 'opacity=".45"') + shade(44, 20, 30, 210, CLOTH2, { step: 8, o: .6 }) + line('M-48 96Q-40 130 -52 170M-20 208Q-26 180 -18 160', CLOTH2, 2.6, 'opacity=".7"') + (extra || ''), 3.2)
    + line('M-69 188L-60 228M69 188L60 228', INK, 2.4);
};
IT('aobay', 121, '#98A07F', () => twoViews(206, '#8A9374',
  g('translate(101 38) scale(.86)', blouse(true,
    // left shoulder of the wearer: right side of the picture
    path('M24 -4L66 10L72 66Q60 74 52 60Q46 72 40 52Q30 48 32 34Q22 24 24 -4Z', PSH, 'transform="translate(2 4)"') + path('M24 -4L66 10L72 66Q60 74 52 60Q46 72 40 52Q30 48 32 34Q22 24 24 -4Z', WHITE))
    + line('M-7 30V232M7 28V232', CLOTH2, 2.4) + line('M-25 4Q0 42 25 4', '#A67C52', 3)
    + [48, 86, 124, 162, 200].map(y => circ(0, y, 6, '#E3D3B0') + circ(0, y, 6, 'none', `stroke="${INK}" stroke-width="2"`) + line(`M-1.6 ${y}h.1M2 ${y}h.1`, INK, 2)).join('')
    + [-60, 16].map(x => path(`M${x} 142h44v46q-22 9 -44 0Z`, '#86603E') + line(`M${x} 142h44v46q-22 9 -44 0ZM${x} 151h44`, INK, 2.4)).join('')),
  g('translate(344 26) scale(1.16)', blouse(false, (() => {
    const P = 'M-30 -4L-74 12L-76 88Q-66 96 -62 124Q-64 158 -44 176Q-30 190 -14 178Q4 198 22 181Q33 180 34 202L36 234L58 232Q60 186 50 146Q60 116 50 86Q54 56 36 40Q30 14 2 16Q-14 14 -30 -4Z';
    return path(P, '#3A2715', 'transform="translate(4 6)" opacity=".6"') + path(P, WHITE) + clip(P, path('M30 40Q50 90 40 180H80V20Z', PSH, 'opacity=".7"')
      // the row of straight parallel marks pressed into it, on the left shoulder blade
      + [...Array(9)].map((_, i) => { const x = -58 + i * 10; return line(`M${x} 38L${x - 5} 118`, '#8D8570', 4.4) + line(`M${x + 3.4} 38L${x - 1.6} 118`, '#FFFDF6', 2); }).join('')
      + line('M-66 34L34 34M-72 122L26 122', '#B7AF9B', 2.4)
      + line('M-20 132L-8 150L-18 172M10 134L26 150L22 168M-44 134L-52 152', '#8D8570', 2)
      + dots(-60, 126, 110, 56, 30, PSH, 1.6, .9)) + line(P, INK, 2.6); })()))));

// ---- a hand, palm to the viewer, fingers up, thumb on the left (that is a left hand; mirror it for a right one)
const PALM = 'M-41 -6Q-45 30 -37 58Q-31 76 -29 94L29 94Q32 76 38 52Q44 20 41 0Q0 -26 -41 -6Z';
const FINGERS = [['M-31 0L-34 -40L-39 -76', 19.5], ['M-10 -6L-11 -52L-12 -95', 20.5], ['M12 -4L15 -46L19 -84', 19.5], ['M32 6L39 -28L46 -56', 16.5], ['M-22 58L-44 30', 38], ['M-44 32L-64 6L-78 -22', 20]];
IT('taybay', 122, '#9AA39A', () => {
  const arm = (x, m) => g(`translate(${x} 112) scale(${m * .92} .92) rotate(-4)`, (() => {
    const F = 'M-30 88Q-30 120 -40 160Q-46 190 -46 240L46 240Q47 190 40 158Q31 120 30 88Z';
    const parts = [[F], [PALM], ...FINGERS];
    return `<g transform="translate(9 9)" opacity=".28">${parts.map(p => p[1] ? line(p[0], INK, p[1] + 4) : path(p[0], INK)).join('')}</g>`
      + uni(parts, SKIN)
      // shade along the side away from the light
      + clip(F, path(m > 0 ? 'M22 80Q26 130 34 160V240H60V80Z' : 'M-22 80Q-24 130 -32 160V240H-60V80Z', SKIN2, 'opacity=".55"'))
      + line('M-24 70Q-2 48 -8 14Q-12 -2 -40 4M-36 22Q-6 16 26 34M-34 10Q2 2 34 18', SKIN2, 2.6)
      + line('M-27 92Q0 98 27 92M-26 99Q0 105 26 99', SKIN2, 2.2)
      + line('M-43 -36L-25 -39M-44 -58L-28 -61M-20 -48L-2 -49M-21 -74L-3 -75M6 -42L24 -45M9 -64L26 -67M31 -24L47 -29M35 -41L51 -45M-70 14L-54 0', SKIN2, 2)
      + line('M-8 112Q-12 130 -6 146M10 110Q14 130 8 150', '#8FA08C', 2.4, 'opacity=".7"')
      // white powder on the five fingertips
      + clip(FINGERS.map(f => { const n = f[0].match(/-?\d+/g).map(Number), [a, b] = n.slice(-4, -2), [x, y] = n.slice(-2), L = Math.hypot(x - a, y - b), ux = (x - a) / L, uy = (y - b) / L, w = f[1] / 2; if (f[1] > 30) return '';
          const q = (l, s2) => `${f1(x + ux * l - uy * s2 * w)} ${f1(y + uy * l + ux * s2 * w)}`; return `M${q(-9, -1.05)}L${q(-13, -.5)}L${q(-7, -.1)}L${q(-12, .35)}L${q(-6, .7)}L${q(-10, 1.05)}L${q(3, 1.05)}Q${q(w * 1.6, .9)} ${q(w * 1.35, 0)}Q${q(w * 1.6, -.9)} ${q(3, -1.05)}Z`; }).join(''),
        rect(-100, -120, 170, 130, WHITE) + dots(-90, -112, 150, 100, 70, PSH, 1.7, .9))
      + dots(-46, -74, 8, 14, 5, WHITE, 1.6, .9) + dots(-18, -80, 12, 14, 6, WHITE, 1.6, .9) + dots(12, -70, 12, 14, 6, WHITE, 1.6, .9) + dots(36, -46, 10, 10, 5, WHITE, 1.6, .9) + dots(-72, -6, 10, 10, 5, WHITE, 1.6, .9)
      // one level bruise across the inner forearm
      + clip(F, path('M-60 160Q0 152 60 160V190Q0 183 -60 190Z', '#6A3B62', 'opacity=".5"') + path('M-34 163Q0 156 36 163V186Q0 180 -34 187Z', '#4E2850', 'opacity=".72"') + dots(-38, 162, 76, 22, 26, '#2F1634', 2, .5))
    ;
  })());
  return rect(-5, -5, 490, 330, '#A9B0A2') + shade(0, 0, 480, 320, '#8B9486', { step: 26, t: 2, o: .35, k: .12 }) + arm(140, 1) + arm(344, -1);
});

// ---- soles, seen from below, toes up. As written: a LEFT sole (big toe on the left when seen from below)
const SOLE = 'M-14 -125C20 -127 48 -92 49 -50C50 -15 38 10 37 45C36 70 38 85 34 100C28 128 -28 128 -33 98C-37 75 -26 55 -27 25C-28 0 -46 -20 -47 -58C-48 -95 -40 -123 -14 -125Z';
const SOLEIN = 'M-13 -115C16 -117 39 -88 40 -50C41 -18 29 8 28 44C27 70 29 82 26 96C22 116 -21 116 -25 95C-28 76 -18 56 -19 25C-20 -4 -38 -22 -39 -58C-40 -90 -34 -113 -13 -115Z';
const GROOVES = [-101, -87, -73, -59, -45, -31, -17, 50, 64, 78, 92];
const groove = (c, w, dy = 0) => line(GROOVES.map(y => `M-60 ${y + dy}Q0 ${y - 7 + dy} 60 ${y + dy}`).join(''), c, w);
const tabs = (L, c) => L.map(([x, y, w, h, r]) => path(rrect(x, y, w, h, 4), c, `stroke="${INK}" stroke-width="3" transform="rotate(${r} 0 ${y})"`)).join('');
const rubberSole = ({ fill, lite, fillIn, patch = '', out = '' }) =>
  // the heel strap and the ends of the cage straps show round the edge, so it reads as a sandal
  line('M-30 72C-46 156 48 156 34 72', INK, 15) + line('M-30 72C-46 156 48 156 34 72', '#4A4A42', 9)
  + tabs([[-54, -78, 108, 30, 4], [-52, -40, 108, 26, 4], [-34, 4, 78, 24, 2]], '#4A4A42')
  + path(SOLE, INK, 'transform="translate(3 0)"') + path(SOLE, fill)
  + clip(SOLE, path('M20 -130Q36 -60 22 20Q20 80 24 130H60V-130Z', INK, 'opacity=".28"') + out)
  + line(SOLE, INK, 3.4)
  + clip(SOLEIN, path(SOLEIN, lite) + groove(INK, 9, 1.6) + groove(fillIn, 5.6) + rect(-40, 4, 80, 34, fill) + line('M-24 6Q4 0 34 6M-22 36Q4 30 32 36', INK, 2.4) + patch)
  + line(SOLEIN, INK, 2.2);
const PATCH = (c, c2, st) => g('translate(-1 -58) rotate(4)', rect(-22, -22, 44, 44, INK, 'transform="translate(3 3)" opacity=".5"') + rect(-22, -22, 44, 44, c) + line('M-22 -22H22V22H-22Z', INK, 3) + line('M-14 12L8 -14M-4 16L16 -6', c2, 2, 'opacity=".6"')
  + line('M-16 -17H18M17 -14V18M14 17H-18M-17 14V-18', st, 3, 'stroke-dasharray="5 5"'));
const layFlat = (x, y, s, r, inner) => g(`translate(${x} ${y}) rotate(${r}) scale(${s})`, inner);
IT('depchuong', 137, '#9AA083', () => layFlat(232, 170, 1.5, -88, path(SOLE, INK, 'opacity=".3" transform="translate(-9 7)"')
    + rubberSole({ fill: '#3B3A35', lite: '#56554C', fillIn: WHITE, patch: PATCH('#6E6C60', '#8E8C7E', '#E9DDBE'), out: '' })
    // sand, then grey ash, stuck on the outside
    + clip(SOLE, dots(-48, -124, 98, 60, 60, '#D9B87C', 1.5, .95) + dots(-34, 70, 70, 52, 46, '#D9B87C', 1.5, .95) + dots(-30, -10, 68, 54, 46, '#D9B87C', 1.5, .9)
      + path('M-50 -20Q-36 -34 -30 -8Q-26 8 -36 22L-60 20ZM10 104Q26 92 40 104L36 130H4ZM30 -112Q44 -106 52 -84L56 -120Z', '#A3A7A2', 'opacity=".85"') + dots(-44, -26, 22, 46, 14, '#6F736E', 1.4, .8) + dots(2, 98, 36, 24, 14, '#6F736E', 1.4, .8)))
  + dots(60, 268, 330, 26, 46, '#D9B87C', 1.6, .8));
IT('deptam', 138, '#A98C66', () => layFlat(232, 170, 1.5, -88, path(SOLE, INK, 'opacity=".3" transform="translate(-9 7)"')
    + rubberSole({ fill: '#3B3A35', lite: '#56554C', fillIn: '#8A5A30',
      patch: line('M-60 -50L-34 -60L-18 -50L2 -62L20 -52L40 -62L60 -54', INK, 9) + line('M-60 -48L-34 -58L-18 -48L2 -60L20 -50L40 -60L60 -52', '#120D0A', 5)
        + line('M-33 -44L-26 -68L-17 -42L-8 -70L1 -44L10 -71L19 -43L28 -70', INK, 7) + line('M-33 -44L-26 -68L-17 -42L-8 -70L1 -44L10 -71L19 -43L28 -70', '#D3D8DA', 3.8) })
    + clip(SOLE, path('M-50 -100Q-30 -112 -26 -90Q-34 -74 -52 -76ZM16 70Q34 60 42 78Q34 100 14 92ZM-40 84Q-22 80 -20 100Q-24 116 -40 112ZM26 -20Q40 -28 50 -14L40 14Q24 8 26 -20Z', '#7A4E28') + dots(-46, -118, 92, 230, 60, '#5E3A1C', 1.7, .8)))
  + path('M70 276q26 -14 50 0q-8 14 -30 12ZM330 280q20 -12 44 -2q-6 12 -26 12Z', '#7A4E28'));

// the same patched sole as a print: mirrored, because a print is the mirror of the sole
IT('dauchanho', 133, '#7F7C70', () => {
  const FILM = 'M14 30Q60 10 130 22Q230 6 330 20Q420 8 470 34Q462 110 472 180Q466 260 470 300Q380 312 300 302Q180 316 90 304Q30 312 12 290Q22 200 10 130Z';
  return dots(0, 0, 480, 320, 90, '#5E5B50', 1.8, .6) + path(FILM, '#5E5B50', 'transform="translate(3 4)"') + path(FILM, '#E6E0D1')
    + clip(FILM, dots(10, 14, 460, 290, 110, '#CFC7B4', 2, .8)
      + line('M40 14L66 50L58 84M440 20L420 60L440 96M452 210L430 236M18 220L44 230L40 256', '#A39D8C', 2)
      // two long streaks where two heels were pulled along
      + [[104, 218], [70, 268]].map(([x, y]) => { const up = [], dn = []; for (let i = 0; i <= 9; i++) { const px = x + (486 - x) * i / 9, my = y - 26 * (i / 9) ** 2, h = i ? 12 : 4; up.push(`${f1(px)} ${f1(my - h - R(0, 5))}`); dn.unshift(`${f1(px + (i ? 0 : 8))} ${f1(my + h + R(0, 5))}`); }
        const P = 'M' + up.join('L') + 'L' + dn.join('L') + 'Z', mid = (o, a, z) => { let q = ''; for (let i = 0; i <= 8; i++) { const t = a + (z - a) * i / 8; q += `${i ? 'L' : 'M'}${f1(x + (486 - x) * t)} ${f1(y - 26 * t * t + o + R(-1, 1))}`; } return q; };
        return path(P, '#B9B19D', 'transform="translate(3 6)"') + path(P, '#8F8B7D') + line('M' + up.slice(1).join('L'), '#FFFDF6', 6) + line('M' + dn.slice(0, 8).join('L'), '#FFFDF6', 4) + line(mid(-6, .02, .7) + mid(-1, .1, 1) + mid(5, .04, .55) + mid(8, .5, 1), '#66624F', 2.2, 'opacity=".85"') + line(mid(-3, .3, .98) + mid(3, -.09, .5), '#CFC7B4', 3) + dots(x - 20, y - 14, 50, 26, 10, '#FFFDF6', 2.2, .95); }).join(''))
    + layFlat(244, 106, 1.22, -86, g('scale(-1 1)', path(SOLE, '#FFFDF6', 'transform="translate(-3 3)" stroke="#FFFDF6" stroke-width="7"') + path(SOLE, '#8F8B7D') + clip(SOLE, path(SOLEIN, '#7C786B') + clip(SOLEIN, groove('#F4EEDE', 6) + rect(-40, 4, 80, 34, '#8F8B7D')) + g('translate(-1 -58) rotate(4)', rect(-22, -22, 44, 44, '#7C786B') + line('M-22 -22H22V22H-22Z', '#FFFDF6', 5)) + dots(-46, -120, 94, 236, 40, '#5E5B50', 1.4, .6)) + line(SOLE, '#57544A', 2.6)));
});

IT('depbay', 123, '#9FA58C', () => {
  const P1 = '#9A6A43', P2 = '#6E4526', P3 = '#B98A5E';
  const top = path(SOLE, INK, 'opacity=".28" transform="translate(9 9)"') + path(SOLE, P2, `transform="translate(4 4)" stroke="${INK}" stroke-width="5"`)
    + obj(SOLE, P3, path('M-30 -60Q0 -96 34 -58Q30 0 22 60Q4 90 -18 66Q-14 10 -30 -60Z', P1, 'opacity=".55"') + dots(-30, -90, 60, 190, 30, P2, 1.6, .5))
    // two crossing bands over the toes, one across the instep, the strap behind the heel
    + uni([['M-52 -84Q-14 -108 52 -42', 22], ['M52 -92Q14 -108 -50 -40', 22]], P1) + line('M-46 -90Q-10 -106 48 -48M46 -96Q12 -104 -44 -48', P3, 3)
    + uni([['M-40 -8Q4 -28 44 2', 20]], P1) + line('M-34 -13Q4 -30 40 -4', P3, 3)
    + uni([['M-32 34Q-54 96 -28 118Q2 140 32 116Q54 92 40 36', 13]], P1) + obj(rrect(32, 48, 20, 24, 4), '#C9CDCE', rect(38, 54, 8, 12, P2), 2.6);
  const under = path(SOLE, INK, 'opacity=".28" transform="translate(9 9)"')
    + uni([['M-32 60C-50 158 50 158 38 60', 12]], P1) + tabs([[-54, -80, 110, 34, 4], [-36, -8, 82, 26, 2]], P1)
    + obj(SOLE, P1, path('M22 -130Q38 -60 24 20Q22 80 26 130H60V-130Z', P2, 'opacity=".6"')) 
    + clip(SOLEIN, path(SOLEIN, P2) + line(GROOVES.concat([8, 22, 36]).map((y, i) => `M-60 ${y}L-20 ${y - 7}L20 ${y}L60 ${y - 7}`).join(''), PSH, 11) + line(GROOVES.concat([8, 22, 36]).map((y, i) => `M-60 ${y - 1}L-20 ${y - 8}L20 ${y - 1}L60 ${y - 8}`).join(''), WHITE, 8.4)
      + path('M-40 -76Q-20 -92 -4 -76Q10 -92 24 -70Q14 -50 -6 -56Q-26 -46 -40 -76ZM-10 60Q10 50 22 66Q18 88 -2 86Q-18 78 -10 60Z', WHITE)) + line(SOLEIN, INK, 2.4) + dots(-40, -112, 80, 220, 30, WHITE, 1.8, .9);
  return g('translate(146 158) rotate(-9) scale(1.08)', top) + g('translate(326 158) rotate(8) scale(1.08)', under)
    + path('M228 292q14 -10 26 0q10 8 -8 10q-22 2 -18 -10ZM404 284q12 -8 22 2q-4 10 -18 8Z', WHITE) + dots(214, 270, 60, 30, 14, WHITE, 1.8, .9) + dots(388, 262, 50, 34, 12, WHITE, 1.8, .9);
});

IT('chiabay', 124, '#8E9478', () => {
  const note = (r, x, y) => g(`translate(${x} ${y}) rotate(${r})`, rect(-104, -48, 208, 96, INK, 'opacity=".25" transform="translate(6 7)"') + rect(-104, -48, 208, 96, '#C79F8C') + line('M-104 -48H104V48H-104Z', INK, 2.8) + line('M-94 -38H94V38H-94Z', '#8E5B4C', 2) + clip('M-92 -36H92V36H-92Z', shade(-90, -36, 180, 72, '#8E5B4C', { step: 12, t: 1.4, o: .35 }))
    + ell(-52, 2, 24, 29, '#E3C9B4') + line(el(-52, 2, 24, 29), '#8E5B4C', 2) + num(10, -8, '2000', 32, '#6B3529', 'font-weight="bold"') + line('M2 14H82M2 24H70', '#8E5B4C', 2.4));
  const KEY = 'M104 -30L108 -24H288L304 -8L294 8L280 10L272 22L260 10H246L238 24L226 12H214L204 26L192 12H178L170 22L158 24H108L104 30Q92 62 48 62Q-6 58 -6 0Q-6 -58 48 -62Q92 -62 104 -30Z';
  return note(-24, 352, 92) + note(-12, 344, 82) + note(0, 340, 74)
    // banana-fibre string through the hole
    + line('M66 190Q20 150 26 96Q34 44 82 52Q124 62 104 118Q92 152 78 184', INK, 13) + line('M66 190Q20 150 26 96Q34 44 82 52Q124 62 104 118Q92 152 78 184', '#C6A15E', 8) + line('M58 176Q24 140 32 96Q40 54 80 58', '#8A6238', 2)
    + g('translate(56 214) rotate(5)', cast(KEY, 7, 10, .35) + path(KEY + el(32, 0, 17, 19), '#7F898A', 'fill-rule="evenodd"')
      + clip(KEY, path('M-10 20Q40 70 110 26L300 20V70H-10Z', '#4B5556', 'opacity=".5"') + line('M112 -13H284', '#B9C1C1', 4) + line('M112 -4H280', '#4B5556', 3) + line('M0 -26Q16 -52 48 -54Q82 -54 96 -28', '#B9C1C1', 4) + dots(0, -56, 290, 110, 44, '#7A4A2C', 1.9, .65))
      + line(KEY, INK, 4) + line(el(32, 0, 17, 19), INK, 4))
    + line('M66 190Q76 206 86 214', INK, 13) + line('M66 190Q76 206 86 214', '#C6A15E', 8)
    // a stub of pencil
    + g('translate(384 276) rotate(-8)', rect(-44, -9, 88, 20, INK, 'opacity=".28" transform="translate(5 8)"') + obj('M-44 -10H26L56 0L26 10H-44Z', '#B2502F', rect(-46, 2, 72, 10, '#7B2B20', 'opacity=".6"') + path('M26 -12L58 0L26 12Z', '#E3C59A') + path('M44 -5L58 0L44 5Z', INK) + rect(-46, -12, 12, 24, '#D8C9A0'), 3));
});

// ---- the yard
const SAND = '#DCCBA8', SAND2 = '#BFA77F', SAND3 = '#8E7650';
// a small brown bowl lying about, for the yard
const pot = (x, y, r, s = 1, c = '#B98F6C') => g(`translate(${x} ${y}) rotate(${r}) scale(${s})`, obj('M-26 -8Q-20 20 -8 22H8Q20 20 26 -8Z', c, rect(6, -10, 30, 40, '#7E5B40', 'opacity=".5"'), 3) + obj(el(0, -8, 26, 9), '#8A6448', '', 3));
IT('gianphoi', 125, SAND, () => {
  const tarp = (x, w, c, c2) => line(`M${x + 12} 92V122M${x + w - 12} 92V122`, INK, 8) + path(`M${x} 104L${x + 12} 26Q${x + w / 2} 16 ${x + w - 12} 26L${x + w} 104Q${x + w * .8} 98 ${x + w * .66} 106T${x + w * .33} 105T${x} 104Z`, c) + clip(`M${x} 104L${x + 12} 26Q${x + w / 2} 16 ${x + w - 12} 26L${x + w} 104Z`, rect(x + w * .66, 0, w, 120, c2, 'opacity=".6"') + line(`M${x + w * .3} 24L${x + w * .22} 104M${x + w * .52} 22L${x + w * .54} 104M${x + w * .74} 24L${x + w * .82} 104M${x} 46H${x + w}`, c2, 3)) + line(`M${x} 104L${x + 12} 26Q${x + w / 2} 16 ${x + w - 12} 26L${x + w} 104Q${x + w * .8} 98 ${x + w * .66} 106T${x + w * .33} 105T${x} 104Z`, INK, 3);
  // one end frame: two posts; four boards with some depth
  const B = [-34, -84, -134, -184], D = [30, -26];
  const post = (x, y0, brk) => obj(brk ? `M${x - 6} -200H${x + 6}V-6L${x + 3} 2L${x + 1} -8L${x - 3} 4L${x - 6} -4Z` : `M${x - 6} -200H${x + 6}V${y0}H${x - 6}Z`, '#6E4C2E', '', 3);
  const rackD = g(`translate(${D[0]} ${D[1]})`, post(0, 0, 0) + post(196, 0, 0))
    + B.map(y => obj(`M-8 ${y}L${D[0] - 8} ${y + D[1]}H${204 + D[0]}L204 ${y}Z`, '#B78A57', line(`M0 ${y - 9}H210M12 ${y - 18}H220`, '#8A6238', 2), 3) + obj(`M-10 ${y}H206V${y + 10}H-10Z`, '#8A6238', '', 3)).join('')
    + post(0, 0, 1) + post(196, 0, 1);
  return rect(-5, -5, 490, 92, C.dawn) + rect(-5, 76, 490, 24, '#9A8C68') + rect(-5, 96, 490, 230, SAND) + dots(0, 104, 480, 216, 230, SAND2, 1.9, .7)
    + tarp(16, 128, '#4F7C86', '#345A64') + tarp(164, 128, '#55806A', '#38594A') + tarp(312, 128, '#4F7C86', '#345A64')
    // the tarp of this rack, folded on one side
    + g('translate(66 262)', cast('M-54 -16L34 -30L58 6L-34 26Z', 8, 9) + [16, 6, -4].map((d, i) => obj(`M-54 ${-16 + d}L34 ${-30 + d}L58 ${6 + d}L-34 ${26 + d}Z`, i === 2 ? '#5C8C97' : '#3F6A75', '', 3)).join('') + line('M-40 -14L-20 14M36 -26L-46 -12', '#A9C6CB', 2.4))
    // cast shadow, then the rack on its side
    + path('M176 296L452 292L470 262L420 250L170 270Z', INK, 'opacity=".3"')
    + g('translate(206 288) rotate(64) scale(.98) translate(-196 0)', rackD)
    // two snapped ends of the legs, thrown towards the path
    + [[136, 196, -28], [150, 306, 12]].map(([x, y, r]) => g(`translate(${x} ${y}) rotate(${r})`, cast('M-26 -6H18L26 -2L18 1L28 5H-26Z', 5, 6) + obj('M-26 -6H18L26 -2L18 1L28 5H-26Z', '#8A6238', '', 3))).join('')
    + pot(262, 288, -14, .9) + pot(330, 290, 160, .8) + pot(412, 288, 30, .9) + pot(456, 268, -30, .75)
    + path('M286 306l14 -8l6 10ZM372 306l10 -10l12 12Z', '#B98F6C', `stroke="${INK}" stroke-width="2.4"`);
});

IT('catsan', 126, SAND, () => dots(0, 0, 480, 320, 420, SAND2, 2, .7) + line('M-5 46Q80 34 170 46T340 40T490 50M-5 90Q60 80 120 90M380 88Q430 78 490 92M-5 292Q100 280 200 294T490 286', SAND2, 3, 'opacity=".8"')
  // the hole: rim, far wall in the light, near side in shade
  + path(el(210, 176, 146, 82), '#EBDDBC') + path(el(212, 180, 132, 72), INK)
  + obj(el(212, 180, 130, 70), '#A98D60', path(el(222, 196, 112, 56), '#C4AB7C') + path(el(232, 208, 84, 36), '#D6C195') + path('M82 180A130 70 0 0 1 250 112Q150 130 122 196Q104 230 130 236Q84 214 82 180Z', '#6E5836', 'opacity=".65"') + clip('M82 180A130 70 0 0 1 250 112Q150 130 122 196Q104 230 130 236Q84 214 82 180Z', shade(80, 100, 190, 140, INK, { step: 9, o: .4 })) + dots(90, 116, 246, 130, 110, SAND3, 1.8, .6), 3.4)
  // what came out of it
  + path('M330 262Q352 214 392 208Q438 214 470 266Q400 286 330 262Z', INK, 'opacity=".28" transform="translate(8 8)"') + obj('M330 262Q352 214 392 208Q438 214 470 266Q400 286 330 262Z', '#D6C195', path('M400 204Q430 236 424 280H480V200Z', '#A98D60', 'opacity=".7"') + dots(336, 212, 130, 60, 60, SAND3, 1.8, .6), 3)
  // the bamboo stick that dug it
  + line('M232 214L330 30', INK, 17, 'opacity=".25" transform="translate(12 6)"') + line('M232 214L330 30', INK, 17) + line('M232 214L330 30', '#C6A656', 11) + line('M229 212L326 30', '#E6D08C', 3)
  + line('M256 158l12 6M280 112l12 6M304 68l12 6', INK, 3.4) + path('M214 222Q236 208 256 222Q240 234 214 222Z', '#C4AB7C'));

IT('vetbanh', 127, SAND, () => {
  const IN = [[-20, 262], [170, 214], [500, 26]], OUT = [[-20, 160], [180, 150], [420, -30]];
  const at = (P, t) => { const [a, b, c] = P, u = 1 - t; return [0, 1].map(i => u * u * a[i] + 2 * u * t * b[i] + t * t * c[i]); };
  const ang = (P, t) => { const a = at(P, t - .01), b = at(P, t + .01); return Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3; };
  const d = P => `M${P[0].join(' ')}Q${P[1].join(' ')} ${P[2].join(' ')}`;
  const blot = (x, y, r, s, o) => g(`translate(${x} ${y}) rotate(${r}) scale(${s})`, path('M-10 -34C8 -36 18 -20 14 -4C10 10 14 22 8 32C2 40 -10 38 -12 28C-14 14 -10 6 -14 -8C-18 -22 -18 -32 -10 -34Z', SAND3, `opacity="${o}"`) + line('M-10 -34C8 -36 18 -20 14 -4', SAND3, 3, 'opacity=".8"') + line('M8 32C2 40 -10 38 -12 28', '#F2E6C8', 3));
  let feet = ''; for (let i = 0; i < 17; i++) { const t = (i % 9) / 9 + .06, up = i > 8, [x, y] = at(up ? OUT : IN, t); feet += blot(f1(x + R(-14, 14) + (up ? -34 : 26)), f1(y + (up ? -58 : 62) + R(-12, 12)), Math.round(R(30, 95)), f1(R(.8, 1.05)), f1(R(.16, .34))); }
  const nick = (P, ts, s, c) => ts.map(t => { const [x, y] = at(P, t); return g(`translate(${f1(x)} ${f1(y)}) rotate(${Math.round(ang(P, t))})`, path(`M-9 ${-s}L9 ${-s}L6 ${s * .1}Q0 ${s * .5} -6 ${s * .1}Z`, c) + line(`M-9 ${-s}L-6 ${s * .1}Q0 ${s * .5} 6 ${s * .1}L9 ${-s}`, '#5E4A2C', 2.6)); }).join('');
  return dots(0, 0, 480, 320, 330, SAND2, 1.9, .65) + feet
    // going out: shallow
    + line(d(OUT), '#EBDDBC', 40) + line(d(OUT), '#C9B48A', 32) + line(d(OUT), '#AE9566', 26, 'stroke-dasharray="4 11" style="stroke-linecap:butt"') + nick(OUT, [.2, .5, .8], 14, '#E3D4B0')
    // coming in: deep, sand pushed up on both sides
    + line(d(IN), SAND3, 72, 'opacity=".45" transform="translate(5 8)"') + line(d(IN), '#F2E6C8', 68) + line(d(IN), SAND2, 54) + line(d(IN), '#5E4A2C', 45) + line(d(IN), '#8E7248', 39, 'transform="translate(2 3)"') + line(d(IN), '#5E4A2C', 34, 'stroke-dasharray="6 10" style="stroke-linecap:butt"') + nick(IN, [.17, .45, .73], 20, '#DCC697');
});

// ---- the kiln and the wood shed
IT('demcui', 145, '#4A3828', () => {
  const end = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><path d="M${x} ${y}h.1" stroke="#8A5A30" stroke-width="3"/>`;
  const bundle = `<defs><g id="bo"><g stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"><path d="M12 -11L82 -9L86 -4H12Z" fill="#B07A48"/><path d="M14 -5L87 -4L85 4H14Z" fill="#8E5E34"/><path d="M12 3L86 3L82 11L12 11Z" fill="#6E4526"/></g><path d="M26 -8H74M30 -1H78M28 7H72" stroke="#5A371C" stroke-width="1.3" fill="none"/><g stroke="${INK}" stroke-width="1.7">${end(7, -6.6, 5.2, '#E6C492')}${end(16, -7, 4.8, '#D9B07A')}${end(5, 3, 4.6, '#D3A871')}${end(13.4, 1.4, 4.8, '#EACB9C')}${end(9, 8.4, 4.4, '#C99B66')}${end(18, 7, 4.8, '#D9B07A')}</g><path d="M53 -11.5Q59 0 53 11.5" stroke="${INK}" stroke-width="7" fill="none"/><path d="M53 -11Q59 0 53 11" stroke="#A9B56C" stroke-width="4" fill="none"/></g></defs>`;
  let s = '';
  // ten to a stack: four full stacks and one of eight
  for (let k = 0; k < 5; k++) for (let r = 0; r < (k < 4 ? 10 : 8); r++) s += `<use href="#bo" x="${5 + k * 95 + (r % 2) * 1.5}" y="${284 - r * 24.6}"/>`;
  return shade(0, 0, 480, 90, INK, { step: 40, t: 3, o: .4, k: 0 }) + rect(-5, 292, 490, 40, '#2C2017') + dots(0, 296, 480, 24, 60, '#8A6238', 1.8, .6)
    + bundle + [0, 1, 2, 3, 4].map(k => path(`M${6 + k * 95} 294h86l10 12h-94Z`, INK, 'opacity=".5"')).join('') + s;
});

IT('con7', 144, '#5A3425', () => {
  let br = ''; for (let r = 0; r < 9; r++) { br += `M-5 ${r * 38}H485`; for (let x = (r % 2) * 40; x < 490; x += 80) br += `M${x} ${r * 38}v38`; }
  const HOLE = el(240, 158, 146, 146);
  const cone = (x, y, r) => g(`translate(${x} ${y}) rotate(${r})`, obj('M-20 0L-5 -112Q0 -118 5 -112L20 0Z', '#A24A22', path('M2 -120L20 0H4Z', '#6E2C14') + line('M-13 -8L-3 -104', '#F0A552', 3), 3.4));
  return line(br, '#2E1910', 5) + dots(0, 0, 480, 320, 90, '#2E1910', 2, .5)
    + g('translate(16 14) scale(.935)', circ(240, 158, 160, INK) + circ(240, 158, 152, '#8C4A33') + obj(HOLE, '#C4481C', circ(240, 176, 128, '#E07A28') + circ(240, 190, 96, '#F3A63C') + circ(240, 206, 60, '#FADB84')
      + path('M110 230Q124 150 104 90Q150 130 146 230ZM340 230Q330 150 372 70Q372 150 390 230ZM210 230Q196 150 232 96Q236 160 262 230Z', '#F7C551', 'opacity=".55"')
      + rect(80, 232, 320, 90, '#3A1A0E') + rect(80, 232, 320, 9, '#8C3B1C'), 5)
    // 5 is down, 7 only just leans, 9 stands
    + g('translate(20 0)', obj('M126 234L166 234Q172 190 152 176Q124 162 102 190Q92 206 88 230Q98 236 104 226Q108 206 122 200Q134 198 126 234Z', '#A24A22', path('M150 170Q180 190 164 240H146Q160 200 140 180Z', '#6E2C14') + line('M96 224Q104 188 126 182', '#F0A552', 3), 3.4))
    + cone(254, 234, -9) + cone(334, 234, 0)
    + [[166, '5'], [254, '7'], [334, '9']].map(([x, t]) => num(x - 9, 270, t, 34, '#F7C551', 'font-weight="bold"')).join(''));
});

IT('vongnghia', 146, '#4A3A2B', () => {
  const IN = 'M84 92Q240 176 396 92Q392 190 330 236Q240 276 150 236Q88 190 84 92Z', OUT = 'M84 92Q92 206 150 236Q240 276 330 236Q388 206 396 92Q404 226 336 270Q240 310 144 270Q76 226 84 92Z';
  // the dry patch: someone curled up on one side, head to the left, knees drawn up
  const limb = (d, w) => line(d, '#2F6A7B', w + 5) + line(d, '#93C2CA', w);
  const dry = g('translate(256 176) scale(1.02)', limb('M24 14Q50 30 80 20', 32) + limb('M80 18L50 -14L94 -20L103 -12', 15) + limb('M28 8L37 -9L15 -14', 9) + limb('M0 0h.1', 25));
  let pl = ''; for (let x = 60; x < 420; x += 44) pl += `M${x} -5V262`;
  return line(pl, '#2C2017', 3) + rect(-5, 262, 490, 64, '#2C2017') + dots(0, 268, 480, 50, 50, '#8A6238', 2, .5)
    // the open door on the right, rain light outside
    + rect(424, -5, 62, 268, '#C6CDBF') + line('M440 6l-8 34M462 20l-8 34M478 70l-8 34M446 92l-8 34M466 136l-8 34M444 178l-8 34M476 200l-8 34', '#6F8A8A', 3)
    + obj('M22 -5H48V270H22Z', '#7A5636', rect(38, -5, 12, 280, '#4E3520'), 3.4) + obj('M404 -5H430V270H404Z', '#7A5636', rect(420, -5, 12, 280, '#4E3520'), 3.4)
    + line('M36 52L84 92M36 60L86 98M416 52L396 92M416 60L394 98', INK, 7) + line('M36 52L84 92M36 60L86 98M416 52L396 92M416 60L394 98', '#C9B88A', 3) + line('M24 50H48M24 58H48M406 50H430M406 58H430', '#C9B88A', 6)
    + path('M110 300Q240 330 380 298Q240 288 110 300Z', INK, 'opacity=".5"')
    + obj(OUT, '#3E7384', path('M250 240Q340 250 404 90V300H250Z', '#234A57') + shade(150, 230, 240, 70, INK, { step: 10, o: .3 }), 3.4)
    + obj(IN, '#6FA3AE', path('M232 60Q196 120 218 170Q200 210 236 280H420V60Z', '#2F5A68') + shade(236, 90, 190, 180, '#1C3C48', { step: 13, o: .6, k: -.3 }) + dry
      + line('M110 112Q130 190 176 228M150 124Q160 180 200 240', '#4E8492', 2.6), 3.4)
    // bark
    + [[176, 176, 20], [206, 204, -30], [146, 164, 60], [190, 232, 8], [318, 206, 24], [232, 212, 50]].map(([x, y, r]) => g(`translate(${x} ${y}) rotate(${r})`, path('M-9 -3L4 -5L10 1L-2 5Z', '#8A5A30', `stroke="${INK}" stroke-width="1.8"`))).join('')
    + [[344, 282], [372, 268], [390, 250]].map(([x, y]) => path(`M${x} ${y}q-6 12 0 14q6 -2 0 -14Z`, '#BFD8DA', `stroke="${INK}" stroke-width="1.6"`)).join('');
});

IT('aomua', 147, '#7A5C3E', () => {
  let pl = ''; for (let x = 36; x < 480; x += 74) pl += `M${x} -5V325`;
  const B = 'M196 74Q170 86 156 112L128 300Q240 322 352 300L324 112Q310 86 284 74Q240 100 196 74Z', S = 'M158 104Q126 126 118 168L92 252Q108 266 134 262L152 200Z', S2 = 'M322 104Q354 126 362 168L388 252Q372 266 346 262L328 200Z', H = 'M240 18Q286 24 292 72Q296 98 240 108Q184 98 188 72Q194 24 240 18Z';
  const c = '#3F8A7C', d = '#1F5449', l = '#8CC4B4';
  return line(pl, '#4A3322', 4) + hatch(0, 0, 480, 320, 40, '#5A4028', { len: 8, ang: 5, t: 2, o: .6 }) + rect(-5, 40, 490, 18, '#5A4028') + line('M-5 40H485M-5 58H485', INK, 2.4)
    + [S, S2, B, H].map(x => cast(x, 10, 11, .32)).join('')
    + line('M240 -2V22', INK, 13) + line('M240 -2V22', C.tin, 7) + circ(240, 4, 8, C.tin, `stroke="${INK}" stroke-width="3"`)
    + obj(S, c, path('M130 120L150 210L130 270H160V100Z', d, 'opacity=".55"') + line('M132 146L112 236', l, 4)) + obj(S2, c, path('M352 120L340 270H400V140Z', d, 'opacity=".7"')) + line('M96 244Q112 256 136 252M384 244Q368 256 344 252', INK, 2.6)
    + obj(B, c, path('M286 60Q300 200 292 330H370V60Z', d, 'opacity=".6"') + line('M184 110L164 290M206 130L196 220M268 130L276 300M306 120L322 280', d, 3.4) + line('M176 116L154 276M214 200L210 296', l, 4, 'opacity=".9"') + shade(296, 90, 60, 220, d, { step: 9, o: .7 }))
    + line('M236 104V312M246 104V312', INK, 2.6) + [132, 172, 212, 252, 292].map(y => circ(241, y, 5, '#E3D3B0', `stroke="${INK}" stroke-width="2"`)).join('')
    + obj(H, c, path('M240 40Q268 44 270 70Q270 90 240 96Q210 90 210 70Q212 44 240 40Z', '#12332C', `stroke="${INK}" stroke-width="3"`) + path('M276 30Q300 70 270 104H300V20Z', d, 'opacity=".7"') + line('M200 50Q208 34 226 28', l, 4))
    // a few white specks, rice-grain size, low on the front
    + [[186, 214, 20], [206, 236, -30], [176, 250, 50], [214, 262, 10], [194, 276, -15], [264, 244, 35], [280, 268, -25], [262, 284, 5]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="5.4" ry="3.2" fill="${WHITE}" stroke="${INK}" stroke-width="1.2" transform="rotate(${r} ${x} ${y})"/>`).join('');
});

IT('bantra', 148, '#A08C68', () => {
  const T = 'M20 150H460L500 330H-20Z', cup = (x, y) => path(el(x + 8, y + 24, 34, 11), INK, 'opacity=".32"') + obj(`M${x - 28} ${y}Q${x - 26} ${y + 34} ${x - 11} ${y + 38}H${x + 11}Q${x + 26} ${y + 34} ${x + 28} ${y}Z`, '#EFE6D4', rect(x + 8, y, 30, 50, '#B9AE96', 'opacity=".8"') + line(`M${x - 30} ${y + 18}H${x + 30}`, '#4F7C86', 4), 3) + obj(el(x, y, 28, 11), '#EFE6D4', path(el(x, y + 5, 21, 7), '#6E4526'), 3);
  // the coil: green where it is left, a ring of ash where it has burnt
  const sp = (a, b, k = 1) => { let d = ''; for (let i = 0; i <= (b - a) * 22; i++) { const t = a + i / 22, r = 6 + t * 13; d += `${i ? 'L' : 'M'}${f1(Math.cos(t * 6.283) * r)} ${f1(Math.sin(t * 6.283) * r * .52)}`; } return d; };
  return shade(0, 0, 480, 150, '#7E6B4A', { step: 60, t: 3, o: .5, k: 0 })
    + obj(T, '#9A6A3E', line('M-5 196H485M-5 256H485', '#5F3F22', 3) + hatch(0, 156, 470, 160, 34, '#7A5230', { len: 70, ang: .02, t: 2.2, o: .6 }))
    // thermos
    + path('M60 214Q120 236 172 216L160 200H70Z', INK, 'opacity=".32"') + line('M118 62Q172 66 166 130Q164 158 142 160', INK, 11) + line('M118 62Q172 66 166 130Q164 158 142 160', '#C9CDCE', 5)
    + obj('M58 84Q58 60 78 54H114Q134 60 134 84V206Q96 220 58 206Z', '#B2502F', rect(110, 50, 30, 170, '#6E2C1A', 'opacity=".7"') + line('M72 80V200', '#E39A6E', 6) + rect(50, 172, 90, 9, '#E9DDBE') + path('M84 130q12 -22 24 0q-12 18 -24 0ZM96 142v18', '#E9DDBE')) + obj('M76 34H116V56H76Z', '#D8C9A0', rect(102, 30, 20, 30, '#9A8A62')) + obj('M66 54H126V64H66Z', C.tin, '', 3)
    // oil lamp with a smoky chimney
    + path(el(236, 206, 48, 13), INK, 'opacity=".32"') + obj('M196 200Q200 184 218 180Q196 170 198 152Q202 138 226 138Q250 138 254 152Q256 170 234 180Q252 184 256 200Q226 212 196 200Z', '#4F7C86', path('M236 130V210H260V130Z', '#2A4F5C') + line('M206 150Q210 144 220 143', '#C6DDE0', 4)) + obj('M212 126H240V139H212Z', '#C6A15E', '', 3)
    + obj('M214 126Q196 100 212 74L214 34H238L240 74Q256 100 238 126Z', '#D9E0D4', path('M206 28H250V62Q238 84 222 78Q210 70 206 28Z', INK, 'opacity=".72"') + path('M208 80Q226 96 244 76L240 60H212Z', INK, 'opacity=".32"') + line('M210 96Q212 112 218 120', WHITE, 4), 3)
    + cup(300, 176) + cup(214, 238) + cup(300, 262)
    + g('translate(404 250)', path(el(8, 10, 68, 36), INK, 'opacity=".32"') + obj(el(0, 0, 66, 35), '#EFE6D4', path(el(0, 2, 54, 28), '#D8CDB4'), 3) + line(sp(2.2, 3.7), '#8D8778', 5, 'stroke-dasharray="1 7"') + line(sp(.3, 2.2), INK, 10) + line(sp(.3, 2.2), '#5E7D4A', 6) + line(sp(2.1, 2.2), INK, 9));
});

// ---- bowls, moulds
const GLAZE = '#8A5631', GLAZE2 = '#55331B', GLAZE3 = '#B77F4B', CREAM = '#EAD7A6';
// brown bowl with a vine band. ry: how much of the inside shows; h: height; fill: what lies inside
const vine = (y0, rx, ry, c = CREAM) => { const y = x => y0 + ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); let st = '', lf = ''; for (let i = 0; i <= 38; i++) { const x = -rx * .97 + i * rx * 1.94 / 38; st += `${i ? 'L' : 'M'}${f1(x)} ${f1(y(x) + 4.5 * Math.sin(i * .83))}`; }
  for (let i = 0; i < 10; i++) { const x = -rx * .9 + i * rx * 1.8 / 9, u = i % 2 ? 1 : -1; lf += `<ellipse cx="${f1(x)}" cy="${f1(y(x) + u * 7)}" rx="7" ry="3.6" transform="rotate(${u * 34 - x * .35} ${f1(x)} ${f1(y(x) + u * 7)})"/>`; }
  return line(st, c, 2.6) + `<g fill="${c}">${lf}</g>`; };
const bowl = ({ ry = 36, h = 96, inside = '', glaze = GLAZE, dull = '' } = {}) => {
  const B = `M-104 0Q-98 ${h * .72} -44 ${h}L44 ${h}Q98 ${h * .72} 104 0Z`, Ft = `M-42 ${h - 3}L-37 ${h + 15}Q0 ${h + 25} 37 ${h + 15}L42 ${h - 3}Z`;
  return obj(Ft, '#C19A6B', rect(8, h - 4, 40, 34, '#7E5B40', 'opacity=".7"')) + obj(B, glaze, path(`M40 0Q60 ${h * .6} 10 ${h + 4}H110V0Z`, GLAZE2, 'opacity=".75"') + line(`M-92 ${ry * .9}Q-80 ${h * .7} -46 ${h * .92}`, GLAZE3, 6, 'opacity=".8"') + shade(46, 0, 60, h + 4, INK, { step: 9, o: .35, k: -.5 }) + vine(h * .24, 101, ry * 1.04) + dull)
    + obj(el(0, 0, 104, ry), GLAZE3) + obj(el(0, 1, 95, ry * .88), GLAZE2, path(el(10, ry * .34, 82, ry * .72), GLAZE) + inside, 2.6);
};
// the raised line inside, about a fingernail long
const vein = (x, y, s = 1) => g(`translate(${x} ${y}) scale(${s})`, line('M3 19Q7 2 15 -15', INK, 9, 'opacity=".55"') + line('M0 18Q4 1 12 -16', '#E3B47C', 6) + line('M-1 16Q3 1 10 -14', '#FFE9C2', 2));
const WOODTOP = (y, c = '#8A6238', c2 = '#5F3F22') => rect(-5, y, 490, 330 - y, c) + line([0, 1, 2, 3].map(i => `M-5 ${y + 46 * i}H485`).join(''), c2, 3) + hatch(0, y + 6, 470, 318 - y, 34, c2, { len: 80, ang: .02, t: 2, o: .55 });

IT('tododang', 149, '#A08C68', () => shade(0, 0, 480, 90, '#7E6B4A', { step: 60, t: 3, o: .5, k: 0 }) + WOODTOP(86)
  + path('M24 276C20 260 44 252 58 260C70 246 98 250 102 264C124 262 126 284 108 288C104 304 78 300 70 292C54 304 26 296 24 276ZM300 296C300 286 314 284 322 288C334 280 350 288 346 298C342 308 304 310 300 296Z', WHITE, `stroke="${PSH}" stroke-width="3"`) + dots(20, 236, 330, 76, 40, WHITE, 2.4, .95)
  + path(el(210, 236, 112, 24), INK, 'opacity=".34"')
  + g('translate(186 118) scale(1.28)', bowl({ ry: 46, h: 88, inside:
      // set plaster, half way up the inside, a dull matt white
      path('M-90 6Q-60 -8 -40 18Q-20 6 0 12H92V60H-92Z', WHITE, 'opacity="0"') + path(el(4, 17, 73, 25), PSH) + path(el(1, 14, 72, 24), WHITE) + line('M-34 8Q-10 2 4 12T44 14M-50 20Q-30 26 -14 22M20 26Q36 28 50 20', PSH, 2.6) + line('M-72 -14Q-66 0 -62 6M66 -20Q62 -6 58 2M-20 -36Q-22 -20 -18 -10', WHITE, 4.6) }))
  // the plastic mug it was poured from
  + path(el(410, 262, 58, 14), INK, 'opacity=".34"') + line('M432 168Q480 164 474 206Q470 240 430 238', INK, 17) + line('M432 168Q480 164 474 206Q470 240 430 238', '#5E9B8E', 10)
  + obj('M340 146L350 254Q392 268 432 254L442 146Z', '#5E9B8E', rect(404, 140, 50, 130, '#2F6358', 'opacity=".7"') + line('M352 162L360 246', '#A9D6C8', 5) + path('M338 140H400V172Q398 202 390 202Q383 202 382 180Q378 168 372 178Q372 224 364 224Q355 224 356 190Q352 170 338 172Z', WHITE) + line('M400 172Q398 202 390 202Q383 202 382 180Q378 168 372 178Q372 224 364 224', PSH, 2.6)) + obj(el(391, 146, 51, 15), WHITE, path(el(391, 149, 42, 11), '#2F6358') + path('M352 150Q391 164 430 150L420 164H360Z', WHITE), 3));

IT('tomau', 143, '#B5A286', () => {
  const news = (x, y, r, w, h) => g(`translate(${x} ${y}) rotate(${r})`, rect(0, 0, w, h, INK, 'opacity=".25" transform="translate(6 7)"') + rect(0, 0, w, h, '#E9E1CC') + line(`M0 0H${w}V${h}H0Z`, INK, 2.6) + rect(12, 12, w - 24, 13, '#6B665A') + (() => { let d = ''; for (let c = 0; c < 3; c++) for (let i = 0; i < (h - 40) / 9; i++) d += `M${f1(12 + c * (w - 14) / 3)} ${36 + i * 9}h${f1((w - 14) / 3 - 12)}`; return line(d, '#A39D8C', 2.6); })());
  return twoViews(262, '#A79577',
    news(8, 118, -5, 236, 190) + path(el(140, 226, 104, 20), INK, 'opacity=".34"') + g('translate(130 124) scale(1.12)', bowl({ ry: 52, h: 92, inside: vein(-8, 12, 1.15) + line('M-70 -18Q-50 -40 -10 -46', GLAZE3, 5, 'opacity=".9"') })) + line('M50 150Q56 172 70 188', '#E3B47C', 5),
    news(276, 26, 4, 214, 270) + path(el(384, 172, 102, 100), INK, 'opacity=".34"')
      + obj(el(374, 160, 100, 98), GLAZE, path(el(404, 190, 96, 92), GLAZE2, 'opacity=".55"') + path(el(362, 146, 78, 76), GLAZE) + [...Array(16)].map((_, i) => { const t = i * .3927; return g(`translate(${f1(374 + Math.cos(t) * 84)} ${f1(160 + Math.sin(t) * 82)}) rotate(${Math.round(t * 57.3 + 90)})`, line('M-17 0Q-8 -7 0 0T17 0', CREAM, 2.4) + `<g fill="${CREAM}"><ellipse cx="-8" cy="4" rx="6" ry="3" transform="rotate(24 -8 4)"/><ellipse cx="8" cy="-4" rx="6" ry="3" transform="rotate(24 8 -4)"/></g>`); }).join('') + line('M296 128Q310 92 344 78', GLAZE3, 5))
      + obj(el(374, 160, 71, 69), '#D9B78A', path(el(378, 166, 62, 60), '#A57C52') + path(el(374, 160, 61, 59), '#E0C39A') + dots(322, 112, 104, 96, 30, '#B58F63', 1.6, .6)) + line(el(374, 160, 61, 59), INK, 2.4)
      + num(323, 168, 'ra lò 14/7', 25, '#4A4844', 'font-style="italic" transform="rotate(-6 374 160)"'));
});

IT('manhkhuon', 140, '#7D7C74', () => {
  const D = 'M-124 60C-118 -6 -92 -62 -58 -86Q0 -104 58 -86C92 -62 118 -6 124 60Q70 86 0 86Q-70 86 -124 60Z', SIDE = 'M-160 58V88Q-150 124 0 126Q150 124 160 88V58Z';
  const cr = 'M-20 -96L-34 -60L-14 -30L-52 8L-40 46L-62 78L-72 92L-68 118M-14 -30L34 -14L52 -52L78 -74M34 -14L58 26L46 80L62 94L58 120M58 26L92 14L120 26';
  return dots(0, 0, 480, 320, 240, '#B9B8AE', 2.2, .6) + dots(0, 0, 480, 320, 80, '#4B4A44', 2, .6)
    + obj('M30 210Q24 176 60 168L416 150Q458 156 462 196L470 288Q440 314 390 306L84 318Q26 312 30 210Z', '#B79B70', shade(330, 150, 150, 170, '#7E6644', { step: 12, o: .6 }) + line('M50 200Q160 180 220 196M70 290Q180 296 260 284M400 180Q420 230 408 290M60 240L110 262', '#7E6644', 3) + line('M52 178L60 306', '#EFE6D4', 3, 'stroke-dasharray="8 7"'))
    + path('M96 232Q240 300 392 226L404 262Q240 310 96 262Z', INK, 'opacity=".35"')
    + g('translate(236 134)', obj(SIDE, '#E3DBC8', path('M50 60L60 130H170V50Z', '#B3AA95', 'opacity=".9"')) + obj(el(0, 58, 160, 40), WHITE, path('M20 60L180 0V110H60Z', PSH) + path(el(14, 66, 128, 28), INK, 'opacity=".25"')) + obj(D, WHITE, path('M56 -100Q96 0 60 90H140V-100Z', PSH) + shade(76, -80, 60, 170, '#8D8570', { step: 9, o: .6 }) + dots(-120, -90, 230, 170, 40, PSH, 2, .8))
      // fresh breaks, with gaps between the pieces
      + line(cr, INK, 8) + line(cr, '#6A5A40', 3) + path('M-160 58L-126 76L-118 112L-152 102Z', '#6A5A40', `stroke="${INK}" stroke-width="3"`)
      // the old crack: filled long ago, a little sunk, no gap
      + line('M4 -84Q12 -68 6 -56T14 -32', '#A79A7C', 9) + line('M1 -84Q9 -68 3 -56T11 -32', '#756A50', 2) + line('M9 -83Q17 -67 11 -55T19 -32', '#FFFDF6', 2)
      + num(-12, 121, '9', 44, '#B2301F', 'font-weight="bold"'))
    + [[424, 262, 12, 1], [58, 272, -20, .9], [398, 292, 70, .6]].map(([x, y, r, k]) => g(`translate(${x} ${y}) rotate(${r}) scale(${k})`, cast('M-26 -12L4 -22L26 2L6 18L-20 12Z', 5, 6) + obj('M-26 -12L4 -22L26 2L6 18L-20 12Z', WHITE, path('M4 -22L26 2L6 18Z', PSH), 3))).join('');
});

IT('hungam', 141, '#6E7F5E', () => {
  const J = 'M-34 -74Q-58 -40 -50 20Q-46 62 -32 74Q0 84 32 74Q46 62 50 20Q58 -40 34 -74Z';
  const jar = (x, y, s, open) => g(`translate(${x} ${y}) scale(${s})`, path(el(10, 74, 52, 13), INK, 'opacity=".35"') + obj(J, '#7A5C42', path('M14 -80Q34 0 10 84H70V-80Z', '#3F2C1D', 'opacity=".75"') + line('M-40 -30Q-44 10 -34 50', '#B08A64', 6) + line('M-50 -34Q0 -20 52 -34M-54 -26Q0 -12 56 -26', '#3F2C1D', 2.6) + dots(-50, -60, 100, 130, 24, '#3F2C1D', 2, .5))
    + (open ? obj(el(0, -74, 38, 14), '#8A6A4C', path(el(0, -72, 30, 10), '#5A4A30') + line('M-18 -72q8 -4 16 0t16 0', '#9A8A62', 2.4)) : obj('M-42 -84V-74Q0 -58 42 -74V-84Z', '#9A7448', '', 3) + obj(el(0, -84, 42, 14), '#B78A57', line('M-34 -88H34M-38 -81H36', '#7A5230', 2.4), 3) + obj('M-10 -96H10V-86H-10Z', '#7A5230', '', 3)));
  return shade(0, 0, 480, 200, '#4C5C40', { step: 34, t: 3, o: .5, k: 0 }) + rect(-5, 196, 490, 130, '#6B5A44') + dots(0, 200, 480, 120, 120, '#4A3A2A', 2.2, .6)
    + jar(62, 142, 1.04) + jar(178, 142, 1.04, 1) + jar(300, 142, 1.04) + jar(418, 142, 1.04)
    // its lid, set aside
    + obj(el(82, 262, 46, 18), '#B78A57', line('M42 256H120M38 264H126M46 272H116', '#7A5230', 2.4), 3) + obj('M72 252H92V262H72Z', '#7A5230', '', 3)
    // the bowl that was lifted out: dull, crazed, mud on the foot, still dripping
    + path('M150 300Q250 324 370 300Q340 270 250 276Q170 276 150 300Z', '#4A3A2A', 'opacity=".8"') + path(el(266, 296, 86, 16), INK, 'opacity=".35"')
    + g('translate(254 212) scale(1.06)', bowl({ ry: 52, h: 74, glaze: '#7A5A3C', dull: path('M-60 90Q-50 58 -30 66Q-10 76 6 62Q26 54 60 90Z', '#8F7A54') + line('M-80 26l12 10l-4 14l14 8M-40 58l12 -8M62 40l-10 12', '#C9B48A', 1.6),
      inside: line('M-80 -10L-62 -16L-52 -4L-34 -12M-52 -4L-58 14L-40 24M30 -32L44 -18L64 -24M44 -18L48 2L72 8M-30 -34L-20 -22L-34 -12', '#C9B48A', 1.6) + vein(-6, 12, 1.2) })) + path('M196 302Q206 278 224 286Q254 296 284 284Q308 278 314 302Q256 316 196 302Z', '#8F7A54', `stroke="${INK}" stroke-width="2.6"`)
    + [[150, 246], [362, 250], [214, 276]].map(([x, y]) => path(`M${x} ${y}q-6 12 0 14q6 -2 0 -14Z`, '#8F7A54', `stroke="${INK}" stroke-width="1.6"`)).join('');
});

// ---- the mould room
IT('beloc', 128, '#9A6A4C', () => {
  let br = ''; for (let r = 0; r < 5; r++) { br += `M-5 ${r * 24}H485`; for (let x = (r % 2) * 30; x < 490; x += 60) br += `M${x} ${r * 24}v24`; }
  const RIM = 'M22 190L86 60H490V190Z', IN = 'M96 146L124 84H490V146Z';
  return line(br, '#6B3E28', 3) + rect(-5, 112, 490, 220, '#7E7969') + line('M-5 112H485', INK, 3) + dots(0, 116, 120, 200, 50, '#5E5A4E', 2, .7)
    + path('M22 300L-20 316V330H490V300Z', INK, 'opacity=".35"')
    // a cement tank: the rim, the clay water inside, the front wall
    + obj(RIM, '#B9B2A2', dots(24, 62, 460, 126, 90, '#8E8778', 1.8, .7)) + obj(IN, '#6E5236', path('M112 146L132 104H490V146Z', '#B08A60') + path('M124 84H490V96H132L104 150H92Z', INK, 'opacity=".35"') + line('M160 118h70M270 112h90M200 134h80M330 130h100M400 116h60', '#D3B08A', 4))
    // white dust on the rim, wiped away over one stretch
    + clip('M24 188L44 148H490V188Z', path('M20 146H176Q186 158 178 170Q190 180 180 192H20ZM490 146H346Q334 158 344 170Q332 182 342 192H490Z', WHITE) + dots(30, 148, 146, 40, 34, PSH, 2.2, .9) + dots(350, 148, 130, 40, 34, PSH, 2.2, .9) + dots(172, 148, 26, 42, 18, WHITE, 2.4, .9) + dots(328, 148, 26, 42, 18, WHITE, 2.4, .9) + line('M200 160Q250 154 320 162M196 172Q256 166 322 174', '#D9D3C5', 3)) + path('M24 186L84 64L98 84L70 146Z', WHITE, 'opacity=".9"')
    + line(RIM, INK, 3.4) + line(IN, INK, 3)
    + obj('M22 200H490V304H22Z', '#928B7C', dots(24, 214, 456, 88, 100, '#6E6A5C', 2, .7) + rect(20, 200, 480, 26, INK, 'opacity=".28"') + line('M70 246L92 270L86 304M420 240L410 268', '#5E5A4E', 2.4))
    + path('M190 187Q250 183 336 187V194H190Z', INK) + obj('M20 191H490V218H20Z', '#6C7879', rect(20, 191, 480, 7, '#B6C1C2') + rect(20, 211, 480, 10, '#3E4849') + dots(20, 192, 460, 24, 36, '#8A5A3C', 1.8, .7) + [52, 440].map(x => circ(x, 205, 4.6, '#3E4849')).join(''))
    // torch light on that stretch
    + path('M330 286L200 196Q200 150 258 142Q330 140 340 180L362 262Z', C.glow, 'opacity=".32"')
    // a dried dark smear in the gap and one silver hair
    + path('M236 184Q252 176 272 182Q286 186 280 194Q274 206 266 198Q258 208 252 196Q238 196 236 184Z', '#4E1E16')
    + line('M260 188Q272 128 312 136Q346 146 336 108', INK, 4.4, 'opacity=".55"') + line('M260 188Q272 128 312 136Q346 146 336 108', '#FBFCFA', 2.2)
    + g('translate(400 330) rotate(-140)', obj('M-70 -14H20L38 -22V22L20 14H-70Z', '#4A5758', rect(-70, -24, 120, 24, INK, 'opacity=".4"') + line('M-60 8H18', '#AEB9BA', 3)) + obj('M38 -25H50V25H38Z', '#C9CDCE', '', 3) + path('M50 -19Q60 0 50 19Z', C.glow, `stroke="${INK}" stroke-width="2.4"`));
});

IT('ranh', 129, '#B4AE9D', () => {
  // the drain runs across the floor, seen from above; bars lean a little towards the vanishing point
  const px = (x, y) => f1(240 + (x - 240) * (1 + (y - 160) * .0011));
  const quad = (x1, x2, y1, y2, c, o = '') => path(`M${px(x1, y1)} ${y1}L${px(x2, y1)} ${y1}L${px(x2, y2)} ${y2}L${px(x1, y2)} ${y2}Z`, c, o);
  let bars = ''; for (let x = 24; x < 356; x += 20.6) bars += quad(x + 2, x + 13, 98, 218, INK) + quad(x + 1, x + 11, 98, 218, '#667071') + quad(x + 1, x + 4, 98, 218, '#A9B3B3');
  return dots(0, 0, 480, 320, 150, '#8E8874', 2, .6) + dots(0, 0, 480, 30, 50, WHITE, 2.6, .8) + dots(0, 290, 480, 30, 60, WHITE, 2.6, .8)
    // the floor on both sides is wet and cleaner than the rest
    + path('M-5 44Q80 26 190 38T380 30T490 46V282Q400 298 280 284T90 292T-5 278Z', '#8F8B7B') + line('M40 58Q90 50 130 58M210 52Q260 46 300 54M360 58h50M30 262Q80 270 140 262M200 268h70M330 262Q380 272 430 262', '#DADDD0', 4, 'opacity=".95"')
    + [[96, 60, 20], [250, 56, 24], [330, 62, 18]].map(([x, y, h]) => path(`M${x - 7} ${y}Q${x - 2} ${y + h * .6} ${x - 5} ${y + h}H${x + 5}Q${x + 3} ${y + h * .5} ${x + 8} ${y}Z`, '#C3CFCB', 'opacity=".9"')).join('')
    // cement lips and the dark channel
    + obj('M-10 76H490V244H-10Z', '#C6BFAE', rect(-10, 232, 500, 14, '#8E8778')) + obj('M-10 88H490V230H-10Z', '#2A2620', rect(-10, 88, 500, 20, '#5E5A4E'))
    // white sediment at the far end of the channel, where the cover stops
    + clip('M372 90H490V228H372Z', path('M360 130Q400 116 430 128T490 120V232H360Z', WHITE) + path('M360 206Q420 190 490 204V232H360Z', PSH) + line('M392 150Q420 142 452 152M400 176Q430 168 470 178M388 196h30', PSH, 3.4) + path('M360 88H384Q392 160 380 232H360Z', INK, 'opacity=".45"'))
    // the cast-iron cover: one row of parallel bars in a frame
    + bars + obj('M-10 90H374V104H-10Z', '#7A8485', rect(-10, 90, 390, 5, '#B6C1C2')) + obj('M-10 212H378V230H-10Z', '#7A8485', rect(-10, 212, 390, 5, '#B6C1C2') + rect(-10, 224, 390, 8, '#3E4849')) + obj('M356 90H374L378 230H359Z', '#7A8485', rect(354, 90, 6, 140, '#B6C1C2')) + [97, 221].map(y => circ(367, y, 4, INK)).join('') + dots(0, 92, 360, 136, 46, '#8A5232', 1.9, .7);
});

IT('thungho', 130, '#A2805E', () => {
  const BK = 'M98 74L138 290Q220 312 302 290L342 74Z', blue = '#3E7FA0', b2 = '#1F4C66', b3 = '#8CC0D6';
  const SP = 'M196 92Q250 104 340 74L336 108Q330 170 318 216Q316 232 306 230Q298 228 298 214Q292 208 288 222Q288 262 274 264Q260 262 262 236Q256 222 246 232Q246 248 234 246Q222 242 224 214Q206 170 196 92Z';
  const HP = [[PALM], ...FINGERS];
  const hand = (c, w) => HP.map(p => p[1] ? line(p[0], c, p[1] + w) : path(p[0], c, w ? `stroke="${c}" stroke-width="${w}"` : '')).join('');
  return rect(-5, 236, 490, 90, '#8E8778') + line('M-5 236H485', INK, 3) + dots(0, 244, 480, 74, 90, '#6E6A5C', 2, .7) + hatch(0, 0, 480, 220, 26, '#7E5B40', { len: 60, ang: .05, t: 2.4, o: .5 })
    + path('M150 296Q300 326 420 282Q400 262 320 262Z', INK, 'opacity=".38"')
    // the wire handle, up behind the rim
    + line('M100 78Q110 6 220 4T340 78', INK, 9) + line('M100 78Q110 6 220 4T340 78', C.tin, 4)
    + obj(BK, blue, path('M262 60Q280 180 250 310H350V60Z', b2, 'opacity=".8"') + shade(262, 80, 80, 220, INK, { step: 9, o: .3, k: -.3 }) + line('M122 110L150 276', b3, 7) + line('M104 116Q220 146 336 116M112 158Q220 186 328 158', b2, 3))
    // the opening: set plaster sloping up to the right, blue wall showing on the left
    + obj(el(220, 74, 126, 34), b3) + obj(el(220, 75, 114, 28), b2, path('M112 112Q150 88 220 76T340 42V120H112Z', WHITE) + path('M112 112Q150 88 220 76T340 42', 'none') + line('M124 100Q160 84 222 74T332 48', PSH, 5) + line('M200 92Q240 84 280 84M260 72L306 66', PSH, 3), 3)
    // the spill down the side, over the rim
    + path(SP, INK, 'opacity=".35" transform="translate(7 7)"') + obj(SP, WHITE, path('M312 70Q314 160 296 236H350V70Z', PSH, 'opacity=".8"') + dots(200, 90, 130, 150, 26, PSH, 2, .8), 3)
    // a right hand pressed into it: thumb on the left, seen from outside
    + g('translate(274 168) scale(.56) rotate(3)', hand('#8D8570', 9) + hand('#C2B9A3', 0) + line('M-26 74Q-6 48 -12 10M-34 18Q0 8 32 24', '#8D8570', 3.4));
});

IT('baothachcao', 131, '#9A6A4C', () => {
  const wall = (() => { let d = ''; for (let r = 0; r < 9; r++) { d += `M-5 ${r * 26}H485`; for (let x = (r % 2) * 32; x < 490; x += 64) d += `M${x} ${r * 26}v26`; } return line(d, '#74452E', 3); })();
  const OLD = 'M36 282Q24 200 40 150Q56 118 100 104L112 88Q104 66 88 50Q122 62 128 58Q142 40 160 44Q150 66 148 88L160 104Q206 116 218 150Q232 210 220 282Q130 300 36 282Z';
  const NEW = 'M258 280Q248 190 260 96Q350 76 442 96Q456 190 444 280Q350 300 258 280Z', SLIT = 'M284 128Q320 96 372 104Q410 104 424 122Q396 146 352 142Q312 146 284 128Z';
  return wall + rect(-5, 226, 490, 100, '#99937F') + line('M-5 226H485', INK, 3) + dots(0, 232, 480, 84, 90, '#7E7969', 2, .7)
    + path('M30 286Q150 316 258 284L240 262H30ZM256 284Q360 316 474 280L450 256H260Z', INK, 'opacity=".35"')
    // last year's sack: twisted shut, stained; damp powder gone yellow and lumpy
    + obj(OLD, '#B39A6C', path('M160 100Q196 190 170 300H240V100Z', '#77603A', 'opacity=".8"') + path('M36 240Q70 216 110 244T220 236V300H30Z', '#8F7748', 'opacity=".7"') + line('M118 98Q96 130 90 170M130 100V180M142 98Q164 130 172 166M60 170Q70 210 60 250', '#77603A', 3) + dots(40, 120, 180, 170, 46, '#77603A', 2, .6))
    + line('M108 90Q130 98 152 90', INK, 12) + line('M108 90Q130 98 152 90', '#D8C9A0', 6)
    + obj('M22 304Q34 268 76 258Q104 240 134 260Q178 262 200 304Q110 322 22 304Z', '#D9BE78', path('M120 250Q160 280 150 320H210V250Z', '#AA8C48', 'opacity=".7"') + dots(40, 262, 150, 44, 30, '#AA8C48', 2.2, .8), 3)
    + [[60, 288, 12], [96, 272, 14], [134, 290, 11], [168, 298, 9], [40, 304, 8], [112, 304, 10]].map(([x, y, r]) => obj(`M${x - r} ${y}Q${x - r} ${y - r} ${x} ${y - r}Q${x + r + 2} ${y - r + 2} ${x + r} ${y + 3}Q${x + 2} ${y + r} ${x - r + 2} ${y + r * .6}Z`, '#E8D296', path(`M${x + 2} ${y - r}h${r}v${2 * r}h${-r}Z`, '#AA8C48', 'opacity=".6"'), 2.4)).join('')
    // the new sack: cut open with a knife, pure white
    + obj(NEW, '#D5BE92', path('M396 80Q420 190 392 300H460V80Z', '#93794E', 'opacity=".7"') + line('M260 250Q350 268 444 250M270 110Q262 180 270 260', '#93794E', 3) + rect(250, 196, 210, 12, '#A8442A', 'opacity=".8"'))
    + obj(SLIT, '#FFFFFF', path('M284 128Q350 116 424 122L420 140H290Z', '#ECE7DA')) + line('M284 128L272 132M424 122L434 118', INK, 3)
    + obj('M318 138Q316 180 296 232Q264 282 258 304Q350 322 452 302Q440 262 404 238Q382 190 380 138Q350 146 318 138Z', '#FFFFFF', path('M372 134Q384 220 420 320H460V134Z', '#DDD7C8') + line('M340 160Q336 210 312 260M356 176Q362 230 372 280', '#DDD7C8', 4), 3)
    + dots(250, 296, 220, 20, 26, '#FFFFFF', 2.4, .95)
    // the invoice stuck on it
    + g('translate(424 196) rotate(5)', rect(-36, -30, 72, 62, INK, 'opacity=".3" transform="translate(4 5)"') + rect(-36, -30, 72, 62, C.paper) + line('M-36 -30H36V32H-36Z', INK, 2.6) + line('M-28 -20H26M-28 14H28M-28 23H12', '#8D8570', 2.4) + num(-27, 7, '18/7', 26, '#33405E', 'font-weight="bold"'));
});

IT('tukhuon', 132, '#8C5A40', () => {
  // 24 pigeon-holes, 6 x 4. Slot number on the shelf edge, mould number on the mould.
  const X = 54, Y = 14, W = 62, H = 73, wrong = { 11: 16, 14: 11, 16: 14 };
  let out = '';
  for (let n = 1; n <= 24; n++) { const c = (n - 1) % 6, r = Math.floor((n - 1) / 6), x = X + c * W, y = Y + r * H, cx = x + W / 2, by = y + 49;
    out += rect(x + 2, y + 2, W - 4, 50, '#3A281A') + rect(x + 2, y + 38, W - 4, 14, '#6B4F32');
    if (n === 9) out += path(el(cx, y + 45, 21, 5.4), '#D8C9A0') + line(el(cx, y + 45, 21, 5.4), '#A08C68', 1.6);
    else { const off = wrong[n] ? (n === 14 ? -6 : 6) : 0, m = wrong[n] || n, t = String(m);
      out += (off ? path(el(cx, y + 45, 21, 5.4), '#D8C9A0') : '') + `<use href="#kh" x="${f1(cx + off)}" y="${by}"/>` + (off ? path(`M${cx + off - 20} ${by - 6}q5 -16 13 -12q0 10 -6 18Z`, '#FFFFFF') + dots(cx + off - 18, by - 2, 38, 6, 9, '#FFFFFF', 2, 1) : '') + `<text x="${f1(cx + off)}" y="${by - 7}">${t}</text>`; }
    out += rect(x, y + 52, W, 21, '#A8763F') + line(`M${x} ${y + 52}h${W}M${x} ${y + 73}h${W}`, INK, 2) + `<text x="${cx}" y="${y + 71}">${n}</text>` + rect(x - 2, y, 4, H, '#A8763F') + line(`M${x - 2} ${y}v${H}M${x + 2} ${y}v${H}`, INK, 1.4); }
  const door = m => g(m > 0 ? '' : 'translate(480 0) scale(-1 1)', obj('M4 2L48 12V308L4 322Z', '#8A5F36', path('M12 24L40 30V148L12 146ZM12 168L40 166V288L12 298Z', '#6B4526', `stroke="${INK}" stroke-width="2.4"`) + shade(4, 0, 44, 320, '#4A2E18', { step: 9, o: .5, k: .3 }))).replace('transform=""', '');
  return `<defs><g id="kh"><path d="M-22 -2Q-22 -32 -9 -38Q0 -41 9 -38Q22 -32 22 -2Q0 6 -22 -2Z" fill="${WHITE}" stroke="${INK}" stroke-width="2.4"/><path d="M8 -37Q20 -30 20 -2L10 0Q16 -20 8 -37Z" fill="${PSH}"/></g></defs>` + rect(-5, -5, 490, 330, '#7A4E36')
    + door(1) + door(-1) + rect(46, 4, 388, 312, '#5A3A20') + `<g font-family="Georgia,'Times New Roman',serif" font-size="24" font-weight="bold" text-anchor="middle" fill="#98261A">${out}</g>` + line('M46 6H434V314H46Z', INK, 5) + rect(46, 4, 388, 8, '#A8763F') + line('M46 13H434', INK, 2) + circ(40, 160, 5, C.tin, `stroke="${INK}" stroke-width="2"`) + circ(440, 160, 5, C.tin, `stroke="${INK}" stroke-width="2"`);
});

IT('voinuoc', 134, '#ADA791', () => {
  const hose = (d, w = 20) => line(d, INK, w) + line(d, '#4C7F4E', w - 7) + line(d, '#A5CB95', 3, 'transform="translate(-2 -3)"');
  return rect(-5, 262, 490, 70, '#7E7969') + line('M-5 262H485', INK, 3) + dots(0, 0, 480, 256, 90, '#8E8874', 2, .6) + line('M60 200L84 230L78 262M420 30L404 60', '#8E8874', 3)
    // tap on the wall
    + obj('M-6 78H50V104H-6Z', C.tin, rect(-6, 92, 60, 14, '#4B5556', 'opacity=".7"')) + obj('M46 68H98Q124 70 124 98V122H96V106H46Z', '#C6A15E', path('M46 92H100Q104 104 104 124H126V84H46Z', '#7E5F2A', 'opacity=".6"')) + obj('M66 50H80V70H66Z', '#C6A15E', '', 3) + g('rotate(-24 73 46)', obj(rrect(42, 38, 62, 15, 7), '#A8442A', '', 3)) + path('M112 126q-7 13 0 16q7 -3 0 -16Z', '#CFE4E4', `stroke="${INK}" stroke-width="1.8"`)
    // hook, and the hose thrown round it in uneven loops
    + path('M190 104Q190 260 280 266Q380 262 372 110Z', INK, 'opacity=".22" transform="translate(12 12)"')
    + hose('M110 122Q112 210 168 176Q214 140 270 82')
    + hose('M270 78Q180 96 186 172Q196 248 280 246Q366 240 362 160Q356 92 270 78') + hose('M272 82Q206 120 216 180Q232 224 286 218Q340 206 332 150Q322 100 272 82') + hose('M268 76Q160 120 166 206Q190 282 300 268Q392 250 390 176Q380 96 268 76')
    + obj('M258 40H282V62Q300 62 300 84Q300 104 278 104Q258 104 258 92H272Q286 92 286 84Q286 74 270 76H258Z', '#5E6A6B', '', 3.4) + obj('M250 26H290V44H250Z', '#5E6A6B', circ(270, 35, 4, INK), 3)
    + hose('M274 80Q350 60 408 100Q440 130 432 180')
    + g('translate(431 186) rotate(6)', obj('M-15 -8H15V16H-15Z', '#C6A15E', rect(2, -8, 20, 30, '#7E5F2A', 'opacity=".6"'), 3) + obj('M-10 16H10L6 42H-6Z', '#C6A15E', rect(2, 12, 20, 34, '#7E5F2A', 'opacity=".6"'), 3))
    + [[427, 236], [427, 262]].map(([x, y]) => path(`M${x} ${y}q-9 16 0 20q9 -4 0 -20Z`, '#CFE4E4', `stroke="${INK}" stroke-width="2"`)).join('')
    + obj(el(402, 298, 66, 14), '#A9C6CB', path(el(400, 296, 40, 7), '#E4EFEC') + path(el(400, 297, 29, 4), '#A9C6CB'), 2.6);
});

// ---- wood, tools, the river
const torch = (label) => obj('M-104 -20H52L78 -30V30L52 20H-104Q-112 0 -104 -20Z', '#A3AEB0', rect(-112, 12, 200, 30, '#56615F', 'opacity=".8"') + line('M-98 -15H52', '#E9EEED', 4)) + line('M-86 -20V20M-80 -20V20M40 -20V20M46 -20V20', INK, 2.4) + obj(rrect(4, -26, 24, 9, 4), '#A8442A', '', 2.6)
  + obj('M78 -32H92V32H78Z', '#C9CDCE', rect(78, 6, 16, 28, '#8E9494'), 3) + path('M92 -27L106 -20L98 -9L110 -2L97 6L104 17L92 27Z', '#DCE8E6', `stroke="${INK}" stroke-width="2.6"`) + line('M92 -8L82 0L92 8', INK, 2) + (label ? num(-70, 6, label, 25, INK, 'font-weight="bold"') : '');
// an open pine crate. Local size about 352 x 178, front face from 0,0 to 300,104
const crate = (inside) => {
  const straw = (n) => { let d = '', e = ''; for (let i = 0; i < n; i++) { const x = R(20, 316), y = R(-44, -4), k = R(-22, 22), t = `M${f1(x)} ${f1(y)}q${f1(k * .4)} ${f1(R(-9, 3))} ${f1(k)} ${f1(R(-7, 7))}`; i % 2 ? d += t : e += t; } return line(d, '#8A6A2A', 3) + line(e, '#E9CF7E', 2.6); };
  const O = 'M0 0L52 -58H352L300 0Z';
  return obj('M300 0L352 -58V46L300 106Z', '#8A6238', line('M300 36L352 -22M300 70L352 12', INK, 2.4) + shade(300, -60, 54, 170, INK, { step: 9, o: .35, k: -.5 })) + [[316, 0], [340, -26]].map(([x, y]) => circ(x, y, 4.6, INK)).join('') + line('M316 0q-3 12 3 20M340 -26q4 8 0 18', '#C9B88A', 5) + line('M319 20l-5 8M319 20l3 9M340 -8l-4 7M340 -8l5 7', '#C9B88A', 2)
    + obj(O, '#5A3E22', path('M52 -58H352L346 -40H50Z', '#A8763F') + path('M4 -2L44 -46Q120 -62 190 -48T344 -48L300 0Z', '#C9A24E') + straw(110))
    + inside + obj('M0 0H300V104H0Z', '#C99B66', path('M0 34H300M0 69H300', 'none') + line('M0 34.5H300M0 69.5H300', INK, 3) + hatch(8, 6, 270, 94, 26, '#8E5E34', { len: 60, ang: .02, t: 2, o: .7 }) + rect(0, 0, 24, 104, '#B98A56') + rect(276, 0, 24, 104, '#A87846') + line('M24 0V104M276 0V104', INK, 2.4) + rect(200, 0, 76, 104, '#8E5E34', 'opacity=".25"'))
    + [16, 52, 86].map(y => circ(12, y, 2.6, INK) + circ(288, y, 2.6, INK)).join('')
    + obj('M306 104L358 44V60L306 122Z', '#6E4526', '', 3) + obj('M-6 104H306V121H-6Z', '#E0BC88', rect(-6, 114, 312, 8, '#B98A56'), 3) + [20, 150, 280].map(x => circ(x, 112, 2.6, INK)).join('');
};
const shard = (x, y, r, k = 1) => g(`translate(${x} ${y}) rotate(${r}) scale(${k})`, obj('M-11 -4L2 -10L12 -2L5 9L-8 7Z', WHITE, path('M2 -10L12 -2L5 9Z', PSH), 2.6));

IT('ketgo', 136, '#4A3828', () => shade(0, 0, 480, 200, INK, { step: 52, t: 3, o: .45, k: 0 }) + rect(-5, 216, 490, 110, '#6B5138') + line('M-5 216H485', INK, 3) + dots(0, 222, 480, 96, 90, '#3E2C1C', 2.2, .7)
  // the heap of clay it was hidden behind
  + obj('M-10 226Q-6 92 60 66Q118 50 150 120Q176 180 210 226Z', '#9C6242', path('M60 60Q130 100 130 240H220V100Z', '#6B3E28', 'opacity=".7"') + line('M10 150Q40 130 66 140M50 100Q76 90 96 104', '#6B3E28', 3))
  + path('M40 268L20 290H410L474 214H440Z', INK, 'opacity=".5"')
  + g('translate(24 134) scale(1.2)', crate('')) 
  + g('translate(214 100) rotate(-5)', cast('M-100 -14H70V24H-96Z', 6, 9, .45) + torch('LẠC')) + shard(368, 84, 20, 1.1) + shard(92, 118, -24, 1) + dots(230, 74, 180, 44, 26, WHITE, 2.2, .95) + dots(64, 100, 50, 24, 9, WHITE, 2.2, .95)
  + line('M84 128q14 -14 28 -8M216 124q12 -12 28 -6M262 116q14 -10 28 -4M300 104q8 -12 24 -10M236 112q10 -10 20 -4', '#E9CF7E', 3.4));

IT('bancuoi', 150, '#A98C5E', () => {
  const T = 'M-10 150H490V330H-10Z', lines = (() => { let d = ''; for (let i = 0; i < 6; i++) { d += `M12 ${20 + i * 12}`; const n = i < 5 ? 16 : 6; for (let k = 0; k < n; k++) d += `q2.4 ${k % 3 ? -6 : -3} 4.8 0`; } return d; })();
  return shade(0, 0, 480, 150, '#7E6B4A', { step: 60, t: 3, o: .5, k: 0 }) + obj(T, '#94623A', line('M-5 206H485M-5 268H485', '#5F3F22', 3) + hatch(0, 156, 470, 160, 34, '#6E4526', { len: 70, ang: .02, t: 2.2, o: .6 }))
    // late sun, slanting in from the left
    + path('M-5 -5H90L420 330H150ZM140 -5H210L490 280V330H470Z', C.glow, 'opacity=".26"')
    + path('M128 214L170 232H420L470 206L380 150Z', INK, 'opacity=".42"')
    + g('translate(112 106) scale(.84)', crate('') + g('translate(0 0)', shard(110, -20, 20, 1.1) + shard(210, -30, -30, 1)))
    // the letter that stops half way
    + g('translate(40 218) rotate(-9)', rect(0, 0, 110, 92, INK, 'opacity=".38" transform="translate(9 8)"') + rect(0, 0, 110, 92, C.paper) + line('M0 0H110V92H0Z', INK, 2.8) + line('M0 46H110', '#D8CDB4', 2.4) + line(lines, '#33405E', 2))
    + g('translate(318 272) rotate(-7)', path('M-104 -12H92V34H-90Z', INK, 'opacity=".4" transform="translate(12 6)"') + torch('LẠC')) + shard(196, 282, 10, 1.5) + shard(178, 254, -40, 1.1) + shard(186, 306, 70, .9);
});

IT('xerua', 135, '#8A6E4E', () => {
  const TR = 'M92 96L404 88L336 190L168 198Z', bar = (d, w = 15) => line(d, INK, w) + line(d, '#5F7F8A', w - 7) + line(d, '#B6CBD0', 2, 'transform="translate(-1 -2)"');
  return shade(0, 0, 480, 200, '#5A4028', { step: 54, t: 3.4, o: .7, k: 0 }) + rect(-5, 238, 490, 90, '#A98C66') + line('M-5 238H485', INK, 3) + dots(0, 246, 480, 74, 110, '#6E5236', 2, .7)
    + path('M40 292Q200 316 400 290L372 272H70Z', INK, 'opacity=".35"')
    + bar('M118 226L300 168L474 118') // far handle
    // tray: the inside, then the near side, washed and shining
    + obj('M92 96L134 60H430L404 88Z', '#59666A', path('M134 60H430L420 72H128Z', '#8E9A9E') + path('M92 96L134 60L150 92Z', '#3E4849'), 3.4)
    + obj(TR, '#A9B5B9', path('M300 90L250 196H350L410 86Z', '#6A777B', 'opacity=".75"') + path('M128 94H166L206 198H176Z', '#EDF3F3', 'opacity=".85"') + path('M184 94H196L230 198H218Z', '#EDF3F3', 'opacity=".6"') + line('M250 92L262 196M330 90L304 192', '#6A777B', 2.6)) + line('M88 97L408 88', INK, 9) + line('M88 97L408 88', '#D3DCDD', 4)
    // white powder left in the seam
    + line('M166 200L338 191', INK, 11) + line('M168 200L336 191', WHITE, 6) + dots(168, 188, 168, 10, 26, WHITE, 2, .95)
    // legs, near handle
    + bar('M306 196L322 290H366L372 172') + bar('M104 246L250 214L466 160', 17) + line('M430 169L470 159', INK, 24) + line('M430 169L470 159', '#3A3330', 17) + line('M436 164L466 156', '#8E8778', 3)
    // the wheel, a piece missing from the tyre
    + circ(104, 246, 54, INK) + circ(104, 246, 50, '#4A443F') + circ(104, 246, 35, INK) + circ(104, 246, 31, '#A9B5B9') + line('M104 218V274M76 246H132M84 226L124 266M124 226L84 266', INK, 4) + circ(104, 246, 10, '#5F7F8A', `stroke="${INK}" stroke-width="3"`) + line('M66 222Q74 204 92 200', '#8E8778', 4)
    + g('rotate(-52 104 246)', path('M94 186H116L112 208Q104 214 97 208Z', '#8A6E4E') + line('M95 194L97 208Q104 214 112 208L114 194', INK, 3.4))
    // the bolt at the handle and what is caught on it
    + circ(398, 177, 8, '#D3DCDD', `stroke="${INK}" stroke-width="3"`) + line('M394 177H402', INK, 2.4) + line('M399 176Q414 204 396 220Q384 236 402 250', INK, 5, 'opacity=".6"') + line('M399 176Q414 204 396 220Q384 236 402 250', '#F7F8F6', 2.8)
    // still wet
    + [[226, 206], [286, 202], [154, 110], [240, 122], [352, 112], [204, 150], [322, 226]].map(([x, y]) => path(`M${x} ${y}q-6 11 0 14q6 -3 0 -14Z`, '#DCEBEC', `stroke="${INK}" stroke-width="1.6"`)).join('');
});

IT('depky', 139, '#8B8797', () => {
  const UP = 'M-166 44C-176 14 -150 -4 -112 -14C-74 -24 -48 -46 -22 -80L6 -92Q60 -78 118 -96Q128 -50 140 -14Q148 18 142 46Q60 50 0 48T-166 44Z';
  const shoe = g2 => cast('M-170 52H146V84H60V68H-170Z', 12, 10, .4) + obj('M-172 42Q-176 62 -160 64H52L58 84H146L146 40Z', '#5A3E28', rect(-172, 58, 330, 30, '#33210F', 'opacity=".7"'))
    + obj(UP, '#2C2826', path('M-166 44C-120 30 -40 34 10 20T142 -10V60H-166Z', '#151210') + line('M-150 14C-130 2 -106 -4 -88 -8M-70 -18Q-44 -32 -28 -58', '#8E8890', 5) + line('M100 -80Q108 -40 122 -6', '#6E6870', 4)
      + line('M-98 -20Q-84 14 -94 46M-22 -78Q-40 -30 -6 -8Q20 6 24 48M70 -84Q64 -20 84 48', '#6E6870', 2.4, 'stroke-dasharray="6 4"')
      + g2)
    + obj('M-22 -80L6 -92Q60 -78 118 -96L112 -84Q60 -66 2 -78Z', '#7A5A44', '', 3)
    + line('M-26 -70L0 -52M-38 -54L-10 -36M-52 -40L-24 -20M-24 -52L-2 -68M-36 -36L-12 -52M-50 -24L-26 -38', '#E9E1CC', 4.4) + line('M-10 -72Q-46 -106 -58 -82Q-54 -66 -14 -70M-8 -72Q14 -114 36 -96Q36 -78 -6 -70M-12 -70Q-34 -60 -44 -66M-8 -70Q14 -56 26 -62', INK, 8) + line('M-10 -72Q-46 -106 -58 -82Q-54 -66 -14 -70M-8 -72Q14 -114 36 -96Q36 -78 -6 -70', '#E9E1CC', 3.8);
  // plaster dust gone yellow, on the toe and on the heel only
  const Y = '#E3CD90', dust = path('M-176 60Q-176 0 -132 -12Q-140 4 -126 10Q-140 18 -124 26Q-138 34 -128 60ZM150 60H104Q112 44 102 36Q116 28 106 14Q122 12 120 -8L150 -20Z', Y) + dots(-170, -10, 74, 56, 46, Y, 2.4, .95) + dots(88, -20, 60, 66, 40, Y, 2.4, .95) + dots(-168, 6, 34, 40, 14, '#B59A55', 2, .8) + dots(112, 0, 34, 46, 14, '#B59A55', 2, .8);
  return shade(0, 0, 480, 320, '#6E6A7C', { step: 30, t: 2, o: .4, k: .2 }) + g('translate(286 126) rotate(-4) scale(.92)', shoe(dust)) + g('translate(214 218) rotate(2) scale(1.12)', shoe(dust)) + dots(20, 288, 110, 20, 16, Y, 2.2, .9) + dots(320, 300, 100, 16, 12, Y, 2.2, .9);
});

IT('benso', 142, C.river, () => {
  const HULL = 'M96 176Q130 206 190 210H400Q440 206 472 170Q470 236 420 270Q300 290 186 268Q118 240 96 176Z';
  const box = (x, y) => obj(`M${x} ${y}H${x + 62}V${y + 58}H${x}Z`, '#C99B66', line(`M${x} ${y + 20}h62M${x} ${y + 40}h62`, '#6E4526', 2.6) + rect(x + 44, y, 20, 60, '#6E4526', 'opacity=".4"'), 3) + obj(`M${x - 4} ${y - 8}H${x + 66}V${y + 3}H${x - 4}Z`, '#A87846', '', 3) + rect(x + 14, y + 12, 34, 34, C.paper) + line(`M${x + 14} ${y + 12}h34v34h-34Z`, INK, 2) + path(`M${x + 23} ${y + 17}h16l-3 12q-5 4 -10 0ZM${x + 29} ${y + 30}h4v7h5v3h-14v-3h5Z`, '#B2301F');
  return rect(-5, -5, 490, 66, C.dawn) + path('M-5 62Q60 34 130 48T270 44T400 50T490 40V80H-5Z', C.pine) + hatch(0, 48, 480, 24, 30, '#5E7352', { len: 26, ang: .3, t: 2.4, o: .7 }) + rect(-5, 72, 490, 256, C.river) + line('M-5 73H485', INK, 2.6) + hatch(0, 84, 460, 230, 60, '#A9C6BC', { len: 66, ang: .02, t: 2.4, o: .6 })
    + path('M110 268Q260 312 440 274L470 292Q300 326 100 296Z', '#2A4645', 'opacity=".55"')
    // landing: planks on bamboo posts
    + [[36, 150], [96, 146]].map(([x, y]) => line(`M${x} ${y - 60}V${y + 110}`, INK, 15) + line(`M${x} ${y - 60}V${y + 110}`, '#C6A656', 9) + line(`M${x - 5} ${y - 20}h10M${x - 5} ${y + 30}h10M${x - 5} ${y + 76}h10`, INK, 2.4)).join('')
    + obj('M-10 176L108 158L146 184L-10 214Z', '#A87846', line('M20 172L52 204M48 168L84 198M78 163L116 190M-10 190L6 208', INK, 2.6)) + obj('M-10 214L146 184V198L-10 230Z', '#6E4526', '', 3)
    // arched cover, then the hull with two nailed crates in front of the cover
    + obj('M296 214Q286 110 366 106Q446 110 438 208Z', '#B08A4E', path('M390 100Q420 150 400 220H450V100Z', '#6E5226', 'opacity=".7"') + line('M320 214Q312 122 366 108M346 214Q342 130 376 108M372 214Q376 140 386 110M400 212Q408 150 404 116M292 170H442M298 140H434', '#6E5226', 2.6)) + obj('M296 214Q286 110 346 107Q322 124 326 214Z', '#33251A', '', 3)
    + box(150, 158) + box(222, 160)
    + obj(HULL, '#4F7466', path('M180 240Q300 262 456 216L420 290H180Z', '#2A4338', 'opacity=".8"') + line('M100 184Q134 214 190 218H400Q440 214 470 182', '#E9DDBE', 5) + line('M150 244Q300 268 440 238', '#2A4338', 3))
    + path('M112 200q14 -6 20 4q-8 8 -20 -4Z', '#E9DDBE', `stroke="${INK}" stroke-width="2"`) + circ(123, 203, 3, INK)
    // the motor with its long shaft
    + line('M436 170L482 236', INK, 9) + line('M436 170L482 236', C.tin, 4) + obj('M420 146H456V176H420Z', '#8A3A26', line('M426 154H450M426 162H450', INK, 2.4), 3)
    // the rope is still tied
    + line('M106 184Q92 206 96 146', INK, 9) + line('M106 184Q92 206 96 146', '#E0CB94', 4.6) + line('M86 134H106M86 142H106M86 150H106', INK, 8) + line('M87 134H105M87 142H105M87 150H105', '#E0CB94', 4.4);
});

return V;
};
