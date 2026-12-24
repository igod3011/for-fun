// SPOILERS in places. The map, the cover, the places and the portraits, redrawn.
// Same print style as art.js: ink outline, flat warm fills, stipple grain, hatched shadow, light from the upper left.
module.exports = (kit) => {
const { C, R, f1, rect, path, line, circ, ell, clip, wrap, smoke, setSeed } = kit;
const out = {};

// ---------------- helpers of this file
// the same stipple and brush hatching as art.js, written shorter: a dot is a stroke of no length
const n0 = n => String(Math.round(n));
const grain = (x, y, w, h, n, c, { r = 2.1, o = .55 } = {}) => { const d = ['', '', '']; for (let i = 0; i < n; i++) d[i % 3] += `M${n0(R(x, x + w))} ${n0(R(y, y + h))}h0`; return `<g fill="none" stroke="${c}" stroke-linecap="round" opacity="${o}">${d.map((q, i) => q && `<path d="${q}" stroke-width="${f1(r * (.95 + i * .5))}"/>`).join('')}</g>`; };
const hatch = (x, y, w, h, n, c, { len = 34, ang = .5, t = 1.8, o = .6 } = {}) => { let d = ''; for (let i = 0; i < n; i++) { const L = R(len * .45, len); d += `M${n0(R(x, x + w))} ${n0(R(y, y + h))}q${n0(L / 2)} ${f1(L * ang / 2 - R(t))} ${n0(L)} ${n0(L * ang)}`; } return line(d, c, t, `opacity="${o}"`); };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const dim = (c, t) => mix(c, '#1A120C', t), lit = (c, t) => mix(c, '#FFF3D6', t);
const pts = a => a.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L');
const poly = (...a) => 'M' + pts(a) + 'Z';
const ink = (d, c, w = 2.6, o = '') => `<path d="${d}" fill="${c}" stroke="${C.ink}" stroke-width="${w}" stroke-linejoin="round" ${o}/>`;
const range = n => [...Array(n).keys()];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// smooth closed or open curve through points
const curve = (p, closed) => { const n = p.length, g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; }
  return d + (closed ? 'Z' : ''); };
// hatching kept inside a shape: the shadow of this set
const shadeIn = (d, x, y, w, h, n, { c = C.soot, o = .4, len = 40, ang = .7, t = 2 } = {}) => clip(d, hatch(x, y, w, h, n, c, { len, ang, t, o }));
// a grid laid on a four-cornered plane, a b along the top, d c along the bottom
const rows = (a, b, c, d, n, col, w = 2, o = '') => line(range(n - 1).map(i => { const t = (i + 1) / n; return 'M' + pts([lerp(a, d, t), lerp(b, c, t)]); }).join(''), col, w, o);
const cols = (a, b, c, d, n, col, w = 2, o = '') => line(range(n - 1).map(i => { const t = (i + 1) / n; return 'M' + pts([lerp(a, b, t), lerp(d, c, t)]); }).join(''), col, w, o);
// one-point perspective: X right, Y up from the floor, Z away from us, in centimetres
const cam = (cx, hy, H, F = 600) => {
  const p = (X, Y, Z) => [cx + F * X / Z, hy + F * (H - Y) / Z];
  const quad = (a, b, c, d) => poly(p(...a), p(...b), p(...c), p(...d));
  const box = (x0, x1, y0, y1, z0, z1, c, { top = lit(c, .22), side = dim(c, .3), w = 2.6 } = {}) =>
    (x1 < 0 ? ink(quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]), side, w) : x0 > 0 ? ink(quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]), side, w) : '')
    + (y1 < H ? ink(quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]), top, w) : '')
    + ink(quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]), c, w);
  return { p, quad, box, s: Z => F / Z };
};
const tuft = (x, y, s, c, w = 2.4) => line([-1, -.45, .1, .55, 1].map(k => `M${f1(x + k * 3 * s)} ${f1(y)}Q${f1(x + k * 5 * s)} ${f1(y - 9 * s)} ${f1(x + k * 11 * s)} ${f1(y - (16 - Math.abs(k) * 5) * s)}`).join(''), c, w);
// a coconut palm seen from the side
const palm = (x, y, h, s, c, lean = 14, lt) => { const tx = x + lean, ty = y - h; let d = '';
  const L = [[-46, 10], [-40, -12], [-26, -28], [-4, -34], [20, -30], [38, -14], [46, 8], [-28, 26], [30, 26]];
  for (const [a, b] of L) { const ex = tx + a * s, ey = ty + b * s, mx = tx + a * .5 * s, my = ty + (b - 15) * s * .8; d += `M${f1(tx)} ${f1(ty)}Q${f1(mx)} ${f1(my)} ${f1(ex)} ${f1(ey)}Q${f1(mx + 2 * s)} ${f1(my + 13 * s)} ${f1(tx)} ${f1(ty + 3)}Z`; }
  return line(`M${x} ${y}Q${x + lean * .2} ${y - h * .5} ${tx} ${ty}`, c, 4.4 * s) + path(d, c) + (lt ? line(L.slice(1, 6).map(([a, b]) => `M${f1(tx)} ${f1(ty)}Q${f1(tx + a * .5 * s)} ${f1(ty + (b - 13) * s * .8)} ${f1(tx + a * .9 * s)} ${f1(ty + (b - 1) * s)}`).join(''), lt, 1.6, 'opacity=".6"') : ''); };
// leaf thatch on a four-cornered slope, a b along the ridge, d c along the eave
const thatch = (a, b, c, d, n, col = '#A98650') => { let s = ink(poly(a, b, c, d), col, 2.6);
  for (let i = 1; i <= n; i++) { const t = i / n, l = lerp(a, d, t), r = lerp(b, c, t), l0 = lerp(a, d, t - .9 / n), r0 = lerp(b, c, t - .9 / n), k = Math.round(Math.abs(r[0] - l[0]) / 11); let g = '';
    for (let j = 0; j <= k; j++) { const u = Math.min(1, Math.max(0, (j + R(-.3, .3)) / k)), p = lerp(l0, r0, u), q = lerp(l, r, u); g += `M${f1(p[0])} ${f1(p[1])}L${f1(q[0] + R(-3, 3))} ${f1(q[1] + (i === n ? R(2, 9) : R(-2, 3)))}`; }
    s += line(g, i % 2 ? dim(col, .38) : lit(col, .28), 2, 'opacity=".75"') + line('M' + pts([l, r]), dim(col, .5), 1.8, 'opacity=".55"'); }
  return s; };
// corrugated iron or clay tiles on a slope
const metal = (a, b, c, d, n, col, w = 2.6) => ink(poly(a, b, c, d), col, w) + cols(a, b, c, d, n, dim(col, .34), 1.8, 'opacity=".8"') + cols(a, b, c, d, Math.ceil(n / 2), lit(col, .35), 1.6, 'opacity=".5"');
const tiles = (a, b, c, d, nr, nc, col) => { let s = ink(poly(a, b, c, d), col, 2.6), g = '', g2 = '';
  for (let i = 0; i < nr; i++) { const l = lerp(a, d, (i + 1) / nr), r = lerp(b, c, (i + 1) / nr), l0 = lerp(a, d, i / nr), r0 = lerp(b, c, i / nr); let k = 0;
    for (; k < nc; k++) { const p = lerp(l, r, k / nc), q = lerp(l, r, (k + 1) / nc), m = lerp(p, q, .5); g += `M${pts([p])}Q${f1(m[0])} ${f1(m[1] + (l[1] - l0[1]) * .34)} ${pts([q])}`; if (R(1) < .09) { const u = lerp(l0, r0, k / nc), v = lerp(l0, r0, (k + 1) / nc); g2 += 'M' + pts([u, v, q, p]) + 'Z'; } } }
  return s + path(g2, dim(col, .3), 'opacity=".55"') + line(g, dim(col, .46), 1.8, 'opacity=".85"'); };

// ---------------- MAP 800x560: the compound drawn by hand, seen from high in front
setSeed(1701);
out['bando'] = (() => {
  const ground = '#E9DDC0', sand = '#F1E6CB', path1 = '#D3BC8E', pathInk = '#9A7F52';
  // a house: front wall, near slope of the roof, gable side in shadow. x y = middle of the picture
  const house = (x, y, w, dep, h, roof, wall, { tile = 0, door = 0, win = [] } = {}) => { const l = x - w / 2, r = x + w / 2, eave = y + 12, k = 12;
    const a = [l + k, eave - dep], b = [r + k * .2, eave - dep], c = [r + 7, eave + 3], d = [l - 7, eave + 3];
    return path(poly([l + 4, eave + h + 3], [r + 4, eave + h + 3], [r + 26, eave + h - 9], [r + 22, eave - 4], [l + 4, eave]), C.ink, 'opacity=".16"')
      + ink(poly([l, eave], [r, eave], [r, eave + h], [l, eave + h]), wall, 2.2)
      + rect(l, eave, w, 9, C.ink, 'opacity=".28"')
      + win.map(q => rect(l + q * w - 6, eave + 11, 12, 10, C.dark)).join('') + (door ? rect(l + door * w - 7, eave + 9, 14, h - 9, C.dark) : '')
      + (tile ? tiles(a, b, c, d, 6, Math.round(w / 9), roof) : metal(a, b, c, d, Math.round(w / 11), roof, 2.4))
      + line('M' + pts([a, b]), lit(roof, .4), 3, 'opacity=".7"'); };
  // a covered walk: a narrow strip of roof on posts between two points
  const veranda = p => { let s = ''; for (let i = 0; i < p.length - 1; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1], n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 24)), len = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / len * 8, ny = (x1 - x0) / len * 8;
      const q = [[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]];
      s += path(poly(...q.map(([a, b]) => [a + 5, b + 11])), C.ink, 'opacity=".17"')
        + line(range(n + 1).map(j => { const t = lerp(q[3], q[2], j / n); return `M${pts([t])}v11`; }).join(''), C.dark, 2.6)
        + ink(poly(...q), '#B7A27A', 2) + cols(q[0], q[1], q[2], q[3], n * 2, '#7E6A48', 1.5) + line('M' + pts([lerp(q[0], q[3], .5), lerp(q[1], q[2], .5)]), '#EADBB6', 1.8, 'opacity=".9"'); }
    return s; };
  const tree = (x, y, r) => { const L = [[-.55, .1, .55], [.5, .15, .58], [-.1, -.35, .66], [.1, .35, .55]].map(([a, b, q]) => [x + a * r, y + b * r, q * r]);
    return ell(x + 6, y + r * .72, r * 1.05, r * .4, C.ink, 'opacity=".15"') + L.map(([a, b, q]) => circ(a, b, q + 1.4, C.ink)).join('') + L.map(([a, b, q]) => circ(a, b, q - .8, '#6B7F52')).join('') + line(`M${f1(x - r * .6)} ${f1(y - r * .1)}q${f1(r * .3)} ${f1(-r * .5)} ${f1(r * .7)} ${f1(-r * .45)}M${f1(x - r * .1)} ${f1(y + r * .2)}q${f1(r * .2)} ${f1(-r * .3)} ${f1(r * .5)} ${f1(-r * .2)}`, '#A9B77E', 2); };
  const coco = (x, y, r) => ell(x + 5, y + 5, r * .8, r * .5, C.ink, 'opacity=".14"') + line(range(9).map(i => { const a = i / 9 * 6.283 + .2, e = [x + Math.cos(a) * r, y + Math.sin(a) * r * .8]; return `M${x} ${y}Q${f1(x + Math.cos(a) * r * .6)} ${f1(y + Math.sin(a) * r * .45 - 4)} ${pts([e])}`; }).join(''), '#4F6A45', 4.6) + circ(x, y, 3, C.dark);
  const road = (d, w, o = '') => line(d, pathInk, w + 3.4, o) + line(d, path1, w, o);
  const back = 'M372 142C392 112 440 122 494 130C552 140 566 168 622 172C676 176 708 196 716 236C724 282 708 322 664 336C612 352 566 368 512 390';
  return wrap(800, 560,
    rect(-5, -5, 810, 570, ground) + grain(0, 60, 800, 500, 170, '#CDB98E', { r: 2.4, o: .5 })
    // rice field on the right and along the bottom
    + clip('M770 200L805 190L805 565L560 565Q640 520 742 500Q776 440 770 200Z', rect(540, 180, 270, 390, '#C6CB95') + range(15).map(i => line(`M${556 + i * 20} 566Q${640 + i * 14} ${520 - i * 12} ${760 + i * 6} ${500 - i * 18}`, '#93A168', 2)).join('') + grain(560, 200, 240, 360, 60, '#7F9058', { r: 2.2, o: .5 }))
    + line('M770 200Q776 440 742 500Q640 520 560 565', '#8A8A55', 3)
    // the river, from edge to edge
    + path('M-5 -5L805 -5L805 58Q700 74 590 62Q470 46 352 60Q220 78 110 66Q40 58 -5 68Z', C.river)
    + clip('M-5 -5L805 -5L805 58Q700 74 590 62Q470 46 352 60Q220 78 110 66Q40 58 -5 68Z', hatch(0, 0, 800, 62, 44, '#A9C6BB', { len: 70, ang: .02, t: 2.2, o: .55 }) + hatch(0, 0, 800, 24, 14, C.deep, { len: 90, ang: .02, t: 2, o: .4 }))
    + line('M-5 68Q40 58 110 66Q220 78 352 60Q470 46 590 62Q700 74 805 58', '#F4EBD2', 7, 'opacity=".55" transform="translate(0 5)"') + line('M-5 68Q40 58 110 66Q220 78 352 60Q470 46 590 62Q700 74 805 58', C.deep, 3.2)
    // landing and two boats
    + line('M744 100L734 58M756 98L746 56', C.dark, 3) + ink(poly([738, 108], [762, 106], [747, 44], [728, 46]), C.wood, 2) + rows([728, 46], [747, 44], [762, 106], [738, 108], 7, C.dark, 1.8)
    + ink('M754 34Q774 26 798 34Q792 48 772 48Q758 46 754 34Z', '#3E5A4A', 2) + ink('M768 28h16v10h-16Z', C.bone, 1.8) + ink('M686 40Q704 34 724 42Q714 52 698 51Q688 48 686 40Z', C.dark, 2)
    // the lane to the road
    + road('M140 410C126 432 104 456 92 492C84 520 76 540 70 572', 24) + line('M146 400C126 432 102 462 94 494C88 520 82 540 76 562', '#F6ECCF', 4, 'stroke-dasharray="1 12"')
    + path('M-5 540Q60 528 150 566L-5 566Z', path1) + line('M-5 540Q60 528 150 566', pathInk, 2.4)
    // earth in front of the house, joined to the drying yard
    + path('M86 384Q160 398 260 380L262 424Q180 420 104 412Z', sand) + grain(96, 386, 160, 28, 30, '#CDB582', { r: 2, o: .7 })
    // the path behind the kiln, from the back door of the mould room past the ash pit and round to the yard
    + road(back, 14) + line(back, '#F6ECCF', 3, 'stroke-dasharray="1 9"')
    // the drying yard: deep sand, four racks, the leaf hut at its edge
    + path('M262 360Q300 348 380 350Q470 350 506 360Q522 404 506 452Q400 466 268 454Q250 408 262 360Z', sand) + line('M262 360Q300 348 380 350Q470 350 506 360Q522 404 506 452Q400 466 268 454Q250 408 262 360Z', '#C2A976', 2.6) + clip('M262 360Q300 348 380 350Q470 350 506 360Q522 404 506 452Q400 466 268 454Q250 408 262 360Z', grain(255, 350, 260, 110, 110, '#CDB582', { r: 2, o: .75 }))
    + range(4).map(i => { const x = 318 + i * 46, y = 378; return path(poly([x + 4, y + 52], [x + 38, y + 52], [x + 44, y + 44], [x + 38, y + 2]), C.ink, 'opacity=".14"') + line(`M${x + 1} ${y + 34}v16M${x + 33} ${y + 34}v16`, C.dark, 3) + ink(poly([x, y + 4], [x + 6, y - 4], [x + 40, y - 4], [x + 34, y + 4]), '#A7B59A', 1.8) + ink(poly([x, y + 4], [x + 34, y + 4], [x + 34, y + 38], [x, y + 38]), '#7F9476', 1.8) + line(`M${x + 9} ${y + 8}l-2 26M${x + 20} ${y + 8}l1 27`, '#5C7055', 1.6); }).join('')
    + line('M276 414v22M306 414v22', C.dark, 3) + ink(poly([274, 428], [308, 428], [308, 433], [274, 433]), C.wood, 1.4) + thatch([274, 384], [304, 384], [313, 416], [267, 416], 3)
    // the covered veranda: house, mould room, mouth of the kiln
    + veranda([[206, 318], [262, 244], [296, 212]]) + veranda([[392, 208], [446, 246], [494, 290]])
    // the houses
    + house(152, 330, 132, 62, 36, '#A5563A', '#D9BE93', { tile: 1, door: .5, win: [.18, .82] })
    + house(344, 178, 104, 46, 32, '#8E9AA0', '#B97A5C', { door: .72, win: [.3] })
    // the kiln: three humps climbing to the right under a long roof, the fire at the left end
    + (() => { const g = [[522, 300, 26], [562, 292, 29], [606, 284, 32]]; return path(poly([500, 322], [642, 318], [660, 304], [650, 262]), C.ink, 'opacity=".16"') + g.map(([x, y, r]) => { const d = `M${x - r} ${y + 20}Q${x - r - 2} ${y - r} ${x} ${y - r}Q${x + r + 2} ${y - r} ${x + r} ${y + 20}Z`; return ink(d, '#A3603F', 2.4) + shadeIn(d, x, y - r, r, r * 2, 8, { o: .4, len: 18 }); }).join('')
      + ink('M510 321v-15q9 -11 18 0v15Z', C.soot, 2) + path('M513 321v-12q6 -8 12 0v12Z', C.ember) + path('M516 321v-8q3 -5 6 0v8Z', C.glow)
      + line('M500 288v34M572 250v18M646 268v40', C.dark, 3.4) + metal([510, 236], [644, 224], [656, 252], [496, 266], 13, '#7E6A5A', 2.4) + smoke(628, 226, .5, '#8D8872', .5); })()
    // the firewood store
    + house(680, 398, 104, 46, 36, '#8A8378', '#8A6238', {}) + rect(640, 420, 30, 24, C.soot) + range(3).map(r => range(3).map(k => ell(691 + k * 12, 440 - r * 8, 5.4, 3.8, '#D2A468', `stroke="${C.dark}" stroke-width="1.6"`)).join('')).join('')
    // the ash pit, on the bank and well clear of the water
    + ink(curve([[590, 122], [612, 105], [648, 101], [682, 108], [694, 124], [676, 142], [640, 148], [604, 141]], 1), '#A79F8B', 2.6) + clip(curve([[590, 122], [612, 105], [648, 101], [682, 108], [694, 124], [676, 142], [640, 148], [604, 141]], 1), ell(646, 132, 46, 19, '#79746A') + ell(650, 137, 32, 11, '#5F5B54') + grain(592, 100, 104, 48, 60, '#D8D2C0', { r: 2.2, o: .7 }))
    // trees and grass
    + [[30, 118, 20], [70, 150, 15], [26, 186, 14], [214, 152, 16], [44, 262, 13], [752, 260, 14], [560, 470, 15], [450, 506, 17], [596, 510, 12], [236, 480, 13], [30, 452, 14], [180, 208, 12]].map(a => tree(...a)).join('') + [[120, 112, 20], [240, 108, 17], [482, 96, 17], [776, 150, 17], [330, 512, 18], [28, 344, 16]].map(a => coco(...a)).join('')
    + [[100, 196], [150, 170], [430, 90], [560, 96], [460, 184], [540, 196], [740, 340], [560, 420], [400, 490], [280, 520], [190, 470], [520, 540], [60, 400], [700, 480], [220, 250]].map(([x, y]) => tuft(x, y, .7, '#7F8F58', 2)).join('')
    + kit.txt(150, 38, 'sông', 21, '#EAF1E4', 'font-style="italic"') + kit.txt(112, 544, 'ra đường cái', 18, '#6B5436', 'font-style="italic"'), 1.8);
})();

// ---------------- pictures
// ---------------- COVER 1200x800: the kiln at night, its mouth open, somebody standing before it
setSeed(1109);
out['bia'] = (() => {
  const dome = (x0, x1, yb, yt) => { const c = (x0 + x1) / 2, w = (x1 - x0) / 2, h = yb - yt; return curve([[x0, yb], [x0 + w * .02, yt + h * .52], [x0 + w * .2, yt + h * .2], [c - w * .32, yt + 9], [c, yt], [c + w * .32, yt + 9], [x1 - w * .2, yt + h * .2], [x1 - w * .02, yt + h * .52], [x1, yb]]) + 'Z'; };
  const chamber = (x0, x1, yb, yt, c, glow) => { const d = dome(x0, x1, yb, yt), cx = (x0 + x1) / 2, w = (x1 - x0) / 2; let g = ''; const n = Math.round((yb - yt) / 25); for (let i = 1; i < n; i++) { const t = i / n, y = yb - (yb - yt) * t, k = 8 + 32 * t; g += `M${n0(x0 - 10)} ${n0(y + k)}Q${n0(cx)} ${n0(y - k)} ${n0(x1 + 10)} ${n0(y + k)}`; for (let j = 0; j < 12; j++) if (R(1) < .5) { const u = (j + (i % 2) * .5) / 12; g += `M${n0(x0 + (x1 - x0) * u)} ${n0(y + k - 4 * k * u * (1 - u))}l${f1((u - .5) * 9)} 23`; } }
    return path(d, c) + clip(d, (glow ? path(`M${x0 - 10} ${yb}V${yt + 40}Q${cx - w * .5} ${yt - 30} ${cx - w * .05} ${yt - 10}Q${cx - w * .2} ${yt + 100} ${cx - w * .1} ${yb}Z`, '#A8532E', `opacity="${glow}"`) : '') + line(g, '#1A0F0A', 2.4, 'opacity=".7"') + path(`M${cx + w * .1} ${yt - 20}Q${x1 - w * .2} ${yt + 60} ${x1 - w * .4} ${yb}H${x1 + 20}V${yt - 20}Z`, '#120B07', 'opacity=".42"') + hatch(cx, yt, w, yb - yt, 26, '#120B07', { len: 60, ang: .9, t: 2.6, o: .55 })) + line(d, '#0D0805', 6); };
  const logs = (x, y, nx, ny, r) => range(ny).map(j => range(nx - (j > ny - 2 ? 2 : 0)).map(i => { const a = x + i * r * 2.02 + (j % 2) * r, b = y - j * r * 1.8; return circ(a, b, r, ['#8A5A34', '#744A2A', '#9A683C'][Math.floor(R(3))], 'stroke="#0D0805" stroke-width="3"') + circ(a - r * .12, b, r * .42, 'none', 'stroke="#4A2E1C" stroke-width="2"') + line(`M${f1(a - r * .74)} ${f1(b + r * .3)}A${r * .8} ${r * .8} 0 0 1 ${f1(a - r * .1)} ${f1(b - r * .78)}`, '#F0A04A', 2.6, 'opacity=".6"'); }).join('')).join('');
  const fire = (g, c) => path(`M${566 + g} 566V${448 + g * .9}Q650 ${368 + g * 1.5} ${734 - g} ${448 + g * .9}V566Z`, c);
  const man = 'M784 646L788 560Q786 540 782 520Q770 512 768 490L766 430Q766 402 790 394L806 388Q800 380 799 366Q797 340 822 338Q848 340 846 368Q845 382 838 389L856 395Q880 404 880 434L878 494Q876 514 866 522Q864 544 864 562L868 648L836 650L828 566H824L816 650Z';
  return wrap(1200, 800, rect(-5, -5, 1210, 810, '#131A20') + path('M-5 90Q300 60 640 110T1205 80V805H-5Z', '#1B2226') + path('M-5 250Q300 220 640 270T1205 240V805H-5Z', '#272521') + path('M-5 370Q300 350 640 380T1205 350V805H-5Z', '#3A2C21')
    + grain(0, 0, 1200, 330, 110, '#EADFBE', { r: 1.7, o: .85 }) + hatch(0, 30, 1150, 320, 34, '#3E4442', { len: 150, ang: .02, t: 3, o: .6 }) + circ(214, 128, 54, '#EADFBE', 'opacity=".1"') + path('M232 92A40 40 0 1 0 252 150A46 46 0 0 1 232 92Z', '#F0E2B6')
    // smoke going straight up from the last chamber, lit from below
    + path('M1010 210Q996 170 1016 130Q1038 84 1014 40Q1002 10 1012 -8L1066 -8Q1056 24 1066 52Q1086 98 1062 140Q1046 172 1052 210Z', '#4A443A', 'opacity=".75"') + line('M1026 200Q1018 166 1034 134Q1054 90 1034 46', '#7A6E5A', 5, 'opacity=".6"')
    // far bank, river, palms
    + path('M-5 420Q60 380 120 404Q180 368 250 398Q320 374 380 402Q440 380 520 408V480H-5Z', '#1A211C') + rect(-5, 446, 560, 46, '#2B3A3A') + hatch(0, 450, 500, 38, 26, '#6B6A55', { len: 70, ang: 0, t: 2, o: .6 }) + line('M190 456h54M176 466h78M196 476h44', '#E9DDB4', 3, 'opacity=".55"')
    + palm(84, 500, 236, 1.9, '#0F1410', 24) + palm(330, 480, 150, 1.25, '#141A15', -16) + palm(396, 480, 112, 1, '#161C16', 12)
    // drying racks and the yard on the left, only their edges lit
    + path('M-5 486Q300 474 620 500Q900 520 1205 486V805H-5Z', '#2C211A')
    + [[60, 566, 1], [216, 556, .92], [360, 548, .84]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})">` + path('M0 -104L16 -118H132L120 -104V-14Q104 -4 88 -14Q66 -2 44 -14Q24 -4 0 -14Z', '#2E3A34', 'stroke="#0D0805" stroke-width="4"') + line('M8 -20V10M112 -20V10', '#0D0805', 8) + line('M120 -102V-18', '#D07A34', 3.4, 'opacity=".7"') + line('M40 -98q-6 40 2 78M78 -98q6 40 -2 78', '#18201C', 3) + '</g>').join('')
    // roof over the kiln
    + [[540, 250, 610], [872, 214, 600], [1150, 190, 560]].map(([x, a, b]) => rect(x - 11, a, 22, b - a, '#1E130D', 'stroke="#0D0805" stroke-width="4"')).join('')
    + chamber(900, 1330, 560, 268, '#4A2A1C', 0) + chamber(708, 1010, 578, 300, '#5A3220', .34) + chamber(500, 806, 600, 330, '#6E3A22', .75)
    + [[930, 540], [1130, 526]].map(([x, y]) => path(`M${x - 24} ${y}V${y - 32}Q${x} ${y - 58} ${x + 24} ${y - 32}V${y}Z`, '#1A0D08', 'stroke="#0D0805" stroke-width="4"') + line(`M${x - 20} ${y - 14}h40M${x - 20} ${y - 30}h40M${x - 6} ${y}v-14M${x + 8} ${y - 14}v-16`, '#E8752C', 3)).join('')
    + path('M440 262L1240 150V206L420 306Z', '#2E2520', 'stroke="#0D0805" stroke-width="5"') + line(range(22).map(i => `M${n0(458 + i * 38)} ${n0(260 - i * 5.3)}L${n0(440 + i * 38.6)} ${n0(303 - i * 4.9)}`).join(''), '#17110D', 3) + line('M422 305L1210 210', '#C06A30', 4, 'opacity=".55"') + path('M520 294L760 264L740 284L540 308Z', '#E07A28', 'opacity=".25"')
    // the glow and the mouth
    + circ(650, 500, 180, '#F7A83E', 'opacity=".13"')
    + path('M540 574V440Q650 342 760 440V574Z', '#3A1B10', 'stroke="#0D0805" stroke-width="6"') + line(range(11).map(i => { const a = Math.PI * (1.04 + i * .092), c = Math.cos(a), s = Math.sin(a); return `M${f1(650 + c * 88)} ${f1(462 + s * 80)}L${f1(650 + c * 110)} ${f1(462 + s * 101)}`; }).join(''), '#0D0805', 4) + line('M556 440Q650 352 744 440', '#E08A44', 3.4, 'opacity=".7"')
    + fire(0, '#120805') + fire(7, '#A8321A') + fire(18, C.ember) + fire(34, C.glow)
    + clip('M573 566V452Q650 376 727 452V566Z', path('M596 570Q584 520 610 488Q612 514 626 524Q618 476 648 446Q652 486 672 502Q684 484 680 464Q712 500 702 570Z', '#FFF2C4') + path('M560 570Q556 520 578 496Q584 524 600 534L604 570ZM700 570Q720 540 716 506Q744 530 738 570Z', '#F7A83E') + line('M588 562L672 534M712 562L626 532M600 566H704', '#5A2212', 15) + line('M588 558L672 530M712 558L626 528', '#F9B84E', 4) + grain(576, 420, 150, 130, 34, '#FFFBE6', { r: 3.4, o: .9 }))
    + path('M520 574H780L806 606H494Z', '#5A3220', 'stroke="#0D0805" stroke-width="5"') + line('M524 577H776', '#F0A04A', 4, 'opacity=".8"')
    // the ground and the fan of light
    + path('M-5 600Q300 588 620 600Q900 612 1205 584V805H-5Z', '#241A14') + path('M494 606H806L1010 805H250Z', '#C2622C', 'opacity=".42"') + path('M530 606H770L880 805H400Z', '#F0A04A', 'opacity=".32"') + hatch(200, 620, 860, 170, 40, '#120B07', { len: 70, ang: .03, t: 3, o: .5 }) + grain(260, 612, 760, 180, 70, '#F7C98A', { r: 2.4, o: .5 })
    + range(34).map(() => circ(R(560, 800), R(250, 470), R(1.2, 3.4), '#F9C868', `opacity="${f1(R(.5, 1))}"`)).join('')
    // stacked firewood on the left of the mouth, an iron poker
    + ell(420, 640, 120, 12, '#0D0805', 'opacity=".5"') + logs(330, 624, 6, 5, 17)
    + line('M506 640L548 470', '#0D0805', 11) + line('M508 636L548 474', '#A9784A', 4)
    // the figure, back to us, an edge of fire along one side
    + path('M784 648H868L1010 800H900Z', '#0D0805', 'opacity=".55"') + path(man, '#17100C') + clip(man, path('M760 380Q786 470 778 660H740V330Z', '#8A4A2A', 'opacity=".5"') + line('M800 410Q792 480 798 520M846 410Q856 470 848 520M824 540V640', '#3A281C', 4)) + line('M799 366Q797 342 818 338M806 389L790 394Q766 402 766 430L768 490Q770 512 782 520Q786 540 788 560L784 642', '#F7A83E', 5.4) + line('M800 372Q802 384 806 389', '#F7A83E', 4) + path('M799 364Q796 334 822 332Q850 334 847 362Q836 354 822 354Q808 354 799 364Z', '#0D0805')
    // the top of the sky sinks into the colour of the page
    + '<linearGradient id="troi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140F0B"/><stop offset=".25" stop-color="#140F0B" stop-opacity=".85"/><stop offset="1" stop-color="#140F0B" stop-opacity="0"/></linearGradient>' + rect(-5, -5, 1210, 190, 'url(#troi)')
    , 2.4);
})();

// ---------------- outdoors: pieces shared by the places
const sky = (h, sun) => rect(-5, -5, 810, h + 10, '#D9C19A') + [['#E3CDA4', .2], ['#EBD7AE', .42], ['#F2E0B9', .62], ['#F7E7C6', .8]].map(([c, t], i) => path(`M-5 ${f1(h * t)}Q200 ${f1(h * t - 12 + i * 3)} 420 ${f1(h * t + 4)}Q640 ${f1(h * t + 14)} 805 ${f1(h * t - 4)}V${h + 5}H-5Z`, c)).join('')
  + (sun ? circ(sun[0], sun[1], sun[2] * 1.7, '#FBEBC0', 'opacity=".6"') + circ(sun[0], sun[1], sun[2], '#F6CF7E') : '') + hatch(0, 8, 740, h * .7, 16, '#C4A878', { len: 90, ang: .03, t: 2, o: .4 }) + grain(0, 0, 800, h, 40, '#FFF6DE', { r: 2.4, o: .5 });
const treeline = (y, h, c, n, lt) => { let d = `M-5 ${y + h}L-5 ${y}`, x = -5; while (x < 805) { const w = R(34, 74), k = R(.35, 1) * h * .7; d += `Q${f1(x + w * .12)} ${f1(y - k)} ${f1(x + w * .5)} ${f1(y - k)}Q${f1(x + w * .9)} ${f1(y - k)} ${f1(x + w)} ${f1(y - R(0, 5))}`; x += w; } d += `L805 ${y + h}Z`; return path(d, c) + clip(d, hatch(0, y - h * .6, 800, h * 1.4, n, lt, { len: 40, ang: .4, t: 2.4, o: .6 })); };
const footprint = (x, y, a, c = '#9C7F50') => { const r = a / 57.3, X = Math.cos(r), Y = Math.sin(r) * .55; return line(`M${n0(x)} ${n0(y)}l${f1(X * 9)} ${f1(Y * 9)}M${f1(x + X * 15)} ${f1(y + Y * 15)}h0`, c, 5.4, 'opacity=".55"'); };
const bowl = (x, y, s, a = 0, c = '#B48A62', broken) => { const d = broken ? 'M-15 -4L-6 -5L-2 -1L4 -6L15 -4Q12 10 0 11Q-12 10 -15 -4Z' : 'M-15 -4Q0 -1 15 -4Q12 10 0 11Q-12 10 -15 -4Z'; return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(a)}) scale(${s})">` + ink(d, c, 2.2) + (broken ? '' : ell(0, -4, 15, 5, c, `stroke="${C.ink}" stroke-width="2.2"`) + ell(0, -3.6, 10.5, 3, dim(c, .4))) + line('M-9 5q3 3 7 4', lit(c, .5), 1.8) + '</g>'; };
const cord = (a, b, sag, c = '#C2452C') => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag * 2], q = t => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]; };
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 46); return line(`M${pts([a])}Q${pts([m]).replace('L', ' ')} ${pts([b])}`, c, 3) + range(n).map(i => { const [x, y] = q((i + .5) / n); return path(`M${f1(x - 3)} ${f1(y)}l7 0l1 13l-4 -3l-4 4Z`, i % 2 ? '#F4EEDE' : c, `stroke="${C.ink}" stroke-width="1.2"`); }).join(''); };
const bamboo = (x, y0, y1, w = 7, c = '#B79A58') => ink(`M${x - w / 2} ${y0}L${x + w / 2} ${y0}L${x + w / 2 + 1} ${y1}L${x - w / 2 + 1} ${y1}Z`, c, 2) + line(range(Math.floor((y1 - y0) / 26)).map(i => `M${x - w / 2} ${y0 + 18 + i * 26}h${w}`).join(''), dim(c, .5), 2) + line(`M${x - w / 4} ${y0 + 4}V${y1 - 4}`, lit(c, .5), 1.4, 'opacity=".7"');

// ---------------- the drying yard
setSeed(2301);
out['c-sanphoi'] = (() => {
  // a rack still under its tarpaulin, x = left foot, y = ground
  const covered = (x, y, w, h, c) => { const d = `M${x + 4} ${y - h + 8}L${x + w * .16} ${y - h - 10}L${x + w * 1.1} ${y - h - 10}L${x + w} ${y - h + 8}L${x + w + 5} ${y - 26}Q${x + w * .84} ${y - 14} ${x + w * .7} ${y - 25}Q${x + w * .5} ${y - 12} ${x + w * .32} ${y - 24}Q${x + w * .16} ${y - 13} ${x - 5} ${y - 25}Z`;
    return path(poly([x, y], [x + w, y], [x + w + 62, y + 24], [x + 58, y + 26]), C.ink, 'opacity=".15"') + line(`M${x + 6} ${y - 30}V${y}M${x + w - 6} ${y - 30}V${y}M${x + w + 8} ${y - 34}V${y - 10}`, C.dark, 6) + rect(x + 4, y - 24, w - 8, 7, C.wood)
      + ink(d, c, 2.8) + path(`M${x + 4} ${y - h + 8}L${x + w * .16} ${y - h - 10}L${x + w * 1.1} ${y - h - 10}L${x + w} ${y - h + 8}Z`, lit(c, .28)) + line(`M${x + 4} ${y - h + 8}L${x + w} ${y - h + 8}`, dim(c, .35), 2)
      + clip(d, path(`M${x + w * .62} ${y - h + 8}L${x + w + 6} ${y - h + 8}V${y}H${x + w * .74}Z`, C.ink, 'opacity=".16"') + line(`M${x + w * .2} ${y - h + 14}q-8 34 2 ${h * .62}M${x + w * .42} ${y - h + 12}q8 30 -2 ${h * .66}M${x + w * .66} ${y - h + 12}q-6 32 4 ${h * .6}M${x + w * .86} ${y - h + 14}q6 26 -2 ${h * .6}`, dim(c, .38), 2.4) + line(`M${x + w * .28} ${y - h + 16}q-5 26 0 ${h * .4}M${x + w * .52} ${y - h + 16}q5 20 1 ${h * .36}`, lit(c, .4), 2))
      + line(`M${x - 3} ${y - h * .45}Q${x + w * .5} ${y - h * .38} ${x + w + 4} ${y - h * .45}`, '#E3D3A8', 2.4); };
  const T = '#6F8A78';
  // boards of the fallen rack: near corners pulled towards us
  const A0 = [424, 334], B0 = [566, 322], A1 = [404, 446], B1 = [580, 434];
  const board = t => { const a = lerp(A0, A1, t), b = lerp(B0, B1, t), h = 11 + t * 6; return path(poly([a[0] + 6, a[1] + 8], [b[0] + 16, b[1] + 8], [b[0] + 22, b[1] + 16], [a[0] + 12, a[1] + 16]), C.ink, 'opacity=".2"') + ink(poly([a[0] - 5, a[1] - h], [b[0] + 5, b[1] - h], [b[0] + 5, b[1] + 3], [a[0] - 5, a[1] + 3]), C.wood, 2.4) + line('M' + pts([[a[0] - 2, a[1] - h + 3], [b[0] + 2, b[1] - h + 3]]), lit(C.wood, .45), 2.4) + line(`M${f1(a[0] + 20)} ${f1(a[1] - 3)}l46 -4M${f1(a[0] + 84)} ${f1(a[1] - 6)}l38 -3`, dim(C.wood, .4), 1.8); };
  const pole = (a, b, w = 8) => { const n = [-(b[1] - a[1]), b[0] - a[0]], l = Math.hypot(...n) || 1, k = [n[0] / l * w / 2, n[1] / l * w / 2]; return ink(poly([a[0] - k[0], a[1] - k[1]], [b[0] - k[0], b[1] - k[1]], [b[0] + k[0], b[1] + k[1]], [a[0] + k[0], a[1] + k[1]]), C.dark, 2.2) + line('M' + pts([[a[0] - k[0] * .3, a[1] - k[1] * .3], [b[0] - k[0] * .3, b[1] - k[1] * .3]]), '#7A5A3C', 1.8); };
  // the old man face down, as the report says: head to the left, nose in the sand, white plaster set on his back, legs under the rack
  const man = path('M262 462Q300 478 420 472L588 470Q600 462 576 456L290 448Z', C.ink, 'opacity=".24"')
    + ink('M424 428Q480 424 540 434L566 436L566 460L470 466L420 466Z', '#2E2A2A', 2.6) + line('M440 448Q500 446 560 449', '#57504C', 2.2)
    + '<g transform="translate(0 880) scale(1 -1)">' + ink('M562 438Q572 424 582 420Q592 420 591 430Q590 446 584 458L562 460Z', '#B98258', 2.4) + ink('M578 418Q592 414 596 422Q599 442 590 462L583 460Q590 440 578 418Z', '#8A8F96', 2.2) + line('M572 430Q582 432 592 436', '#8A8F96', 4.4) + '</g>'
    + ink('M322 432Q340 414 372 412Q408 412 430 426L432 466Q380 474 326 464Q314 450 322 432Z', '#7A5638', 2.8) + shadeIn('M322 432Q340 414 372 412Q408 412 430 426L432 466Q380 474 326 464Q314 450 322 432Z', 330, 446, 100, 26, 10, { o: .45, len: 34, ang: .12 })
    + clip('M322 432Q340 414 372 412Q408 412 430 426L432 466Q380 474 326 464Q314 450 322 432Z', path('M318 440Q322 406 380 406Q424 408 440 424Q428 440 408 434Q398 450 380 440Q364 452 346 442Q330 452 318 440Z', '#F6F1E4') + line('M318 440Q330 452 346 442Q364 452 380 440Q398 450 408 434Q428 440 440 424', C.ink, 1.8) + line('M344 420l12 10M372 416l6 12M400 418l-4 9', '#B9AE96', 1.8))
    + ink('M314 434L330 430L332 456L314 456Z', '#B98258', 2)
    // the head, seen from behind the ear
    + '<g transform="translate(0 876) scale(1 -1)">' + ink('M320 430Q314 421 309 420Q311 416 307 415Q308 411 304 410Q302 401 296 401Q293 408 290 411Q284 411 276 415Q262 422 262 438Q264 456 282 460Q304 464 318 456Q322 444 320 430Z', '#C68F63', 2.6)
    + path('M288 411Q276 412 268 420Q260 430 262 442Q266 458 284 461Q298 463 306 460Q300 452 292 446Q286 440 288 428Q290 418 288 411Z', '#EDE8DA', `stroke="${C.ink}" stroke-width="2"`) + line('M270 428q4 14 16 22M278 420q0 16 14 28', '#B9B3A2', 1.8)
    + ink('M290 436q8 -4 10 3q0 8 -7 9q-5 -3 -3 -12Z', '#B87F55', 1.8) + line('M294 418q5 1 8 4', C.ink, 2.4) + line('M291 413q5 -1 8 2', '#F1ECDE', 3) + line('M311 420q-4 1 -6 3', '#7A4A30', 2) + '</g>'
    // the arm nearest to us, the hand flat on the sand
    + ink('M334 434Q346 428 354 438Q366 452 392 458L418 462L416 474L386 474Q350 468 336 452Q330 442 334 434Z', '#8A6442', 2.6) + ink('M414 462Q424 458 432 462L444 463L443 467L450 469L446 473L436 476Q424 478 414 474Z', '#C68F63', 2.2) + line('M432 467l10 1M431 471l11 0', '#8A5B3C', 1.6);
  const trail = range(22).map(i => { const t = i / 21, x = 392 - t * 336, y = 362 + Math.sin(t * 3) * 12 + t * 30 + (i % 2) * 7; return bowl(x, y, .8, [14, -20, 58, -46, 6, 112][i % 6] + R(-8, 8), i % 3 ? '#CDB392' : '#BC9E7A', i === 4 || i === 9 || i === 15 || i === 20); }).join('');
  return wrap(800, 560, sky(200, [262, 116, 22])
    + treeline(172, 46, '#6E8468', 18, '#8DA07E') + treeline(192, 34, '#3F5A46', 26, '#5C7859') + palm(214, 200, 92, .8, '#35503F', 10, '#6E8A66') + palm(526, 198, 104, .9, '#35503F', -14, '#6E8A66') + palm(560, 200, 74, .7, '#3F5A46', 12) + palm(784, 196, 118, .9, '#35503F', -10, '#6E8A66')
    // the kiln shed in the distance and its straight smoke
    + smoke(706, 132, .9, '#A9A491', .55).replace(/Q[^Z"]*/, () => 'Q712 108 704 84Q698 58 708 30Q714 8 706 -16')
    + rect(628, 176, 160, 34, '#4A3426') + [656, 698, 742].map((x, i) => ink(`M${x - 24} 210V${190 - i * 3}Q${x} ${164 - i * 3} ${x + 24} ${190 - i * 3}V210Z`, '#8C5236', 2)).join('') + line('M632 172V210M784 160V210', C.dark, 5) + metal([628, 146], [784, 130], [800, 160], [614, 178], 12, '#8A7868', 2.4)
    // sand
    + path('M-5 206Q200 198 420 206Q640 212 805 204V565H-5Z', '#E2CFA6') + path('M-5 300Q260 286 805 318V565H-5Z', '#E8D7B1') + path('M-5 420Q300 400 805 430V565H-5Z', '#EEDFBC') + line('M-5 206Q200 198 420 206Q640 212 805 204', '#A08A5E', 2.4)
    + grain(0, 214, 800, 344, 230, '#BFA271', { r: 2.2, o: .6 }) + grain(0, 340, 800, 215, 70, '#FFF6DD', { r: 2.4, o: .8 }) + hatch(20, 230, 740, 310, 26, '#CDB382', { len: 46, ang: .03, t: 1.8, o: .8 })
    // three racks under their covers, a gap where the third one stood
    + covered(208, 326, 92, 116, T) + covered(318, 330, 94, 118, mix(T, '#8A9A6E', .4)) + covered(612, 332, 98, 120, T)
    // the workers' hut: leaf roof, no walls, two bamboo beds
    + path('M10 366L196 366L262 392L70 398Z', C.ink, 'opacity=".14"') + rect(-5, 180, 176, 128, '#54432F') + rect(-5, 196, 170, 26, C.ink, 'opacity=".25"') + grain(0, 190, 166, 110, 30, '#7A6446', { r: 2, o: .6 }) + path('M-5 308H172V300H-5Z', '#3E3022')
    + bamboo(160, 180, 316, 7) + ink('M18 274H150L158 286H8Z', '#CDB06C', 2.2) + rows([18, 274], [150, 274], [158, 286], [8, 286], 3, '#8F7440', 1.6) + line('M20 286V312M146 286V312', '#7A6234', 5)
    + ink('M-5 320H170L182 336H-5Z', '#DCC180', 2.4) + cols([-5, 320], [170, 320], [182, 336], [-5, 336], 16, '#9A7F48', 1.6) + ink('M-5 336H182V342H-5Z', '#A78A4E', 2) + line('M20 342V372M168 342V372', '#7A6234', 7)
    + ink('M64 372Q58 352 66 348H112Q120 352 114 372Q90 378 64 372Z', '#A87F46', 2.2) + line('M66 356h46M64 364h50M76 349l-2 24M90 349v26M104 349l2 24', '#6E5028', 1.6) + ink('M62 350Q88 338 116 350Q112 358 102 354Q88 360 76 354Q68 358 62 350Z', '#D8CDB4', 2)
    + ink('M12 316Q22 306 46 308L52 318L14 320Z', '#B65C40', 2)
    + bamboo(190, 184, 366, 9) + thatch([-20, 84], [146, 84], [212, 196], [-30, 196], 6, '#A8854E') + line('M-20 84H146', '#6E5530', 7) + line('M-20 82H146', '#D2B478', 2.4)
    // track of one wheel, in and out again, with the sand trodden all about it
    + path('M592 462Q690 470 805 498V510Q690 482 592 472Z', '#A98A58') + line('M592 462Q690 470 805 498', '#7E6238', 2.6) + line('M592 474Q690 484 805 512', '#FFF4D6', 3.4) + line('M600 484Q700 500 805 536', '#B99B68', 5) + line('M600 487Q700 503 805 539', '#FFF4D6', 2)
    + range(26).map(() => { const x = R(600, 796); return footprint(x, 452 + (x - 600) * .19 + R(-22, 74), R(-50, 60), '#A98C5A'); }).join('') + range(14).map(() => footprint(R(250, 560), R(486, 530), R(-80, 80), '#B59A68')).join('')
    // the cover of the third rack, folded, on the sand
    + path('M600 372L664 372L676 380L614 382Z', C.ink, 'opacity=".18"') + ink('M596 352L650 348L664 362L608 368Z', lit(T, .24), 2.4) + ink('M596 352L608 368L608 377L596 361Z', dim(T, .25), 2.2) + ink('M608 368L664 362V371L608 377Z', T, 2.2) + line('M608 372L664 366', dim(T, .4), 1.6)
    + trail
    + bamboo(232, 312, 372) + bamboo(716, 306, 368) + cord([232, 322], [716, 316], 13)
    // broken feet of the rack
    + pole([432, 320], [444, 298], 8) + pole([574, 312], [600, 300], 8) + path('M430 324l-4 -9l7 4l1 -8l5 7l5 -5l0 10Z', '#D9B47C', `stroke="${C.ink}" stroke-width="1.6"`) + path('M572 316l4 -10l4 6l5 -6l1 9l-8 6Z', '#D9B47C', `stroke="${C.ink}" stroke-width="1.6"`)
    + pole([436, 330], [418, 444], 8) + pole([554, 322], [566, 434], 8)
    + man
    + board(.06) + board(.36) + board(.66) + board(.97) + pole([424, 332], [402, 450], 9) + pole([566, 320], [582, 438], 9)
    + bowl(470, 398, .9, 30, '#A67C56') + bowl(520, 372, .85, -20) + bowl(498, 420, .9, 100, '#B48A62', 1)
    + bamboo(182, 468, 548, 8) + bamboo(760, 470, 552, 8) + cord([182, 480], [760, 484], 17), 2);
})();

// ---------------- the main house, seen from its yard
setSeed(3101);
out['c-nhatren'] = (() => {
  const wood = '#6B4630', plank = '#A5794E', clayTile = '#B5583C';
  const post = (x, w, y0 = 96, y1 = 440) => ink(`M${x - w / 2} ${y0}H${x + w / 2}V${y1}H${x - w / 2}Z`, wood, 2.8) + path(`M${x + w * .14} ${y0}H${x + w / 2 - 1}V${y1}H${x + w * .14}Z`, C.ink, 'opacity=".22"') + line(`M${x - w * .28} ${y0 + 22}V${y1 - 8}`, lit(wood, .3), 2) + ink(`M${x - w * .8} ${y1 + 12}L${x - w * .62} ${y1 - 6}H${x + w * .62}L${x + w * .8} ${y1 + 12}Z`, '#B3A88D', 2.4);
  const pair = (x, y, c, a = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">` + [0, 15].map((dx, i) => ink(`M${dx - 6} ${6 + i}Q${dx - 8} -8 ${dx - 4} -12Q${dx + 2} -16 ${dx + 6} -11Q${dx + 8} -4 ${dx + 5} ${7 + i}Q${dx} 11 ${dx - 6} ${6 + i}Z`, c, 2) + line(`M${dx - 6} -5Q${dx} -11 ${dx + 6} -4M${dx - 6} 2q6 -5 12 0`, dim(c, .55), 2.4)).join('') + '</g>';
  const cup = (x, y) => ink(`M${x - 9} ${y - 12}H${x + 9}L${x + 6} ${y}H${x - 6}Z`, '#EFE6D0', 2) + ell(x, y - 12, 9, 3, '#7E5A34', `stroke="${C.ink}" stroke-width="1.8"`) + line(`M${x - 6} ${y - 6}h11`, '#6F8FA0', 1.8);
  const floor = poly([-5, 372], [805, 372], [805, 446], [-5, 446]);
  return wrap(800, 560, sky(60)
    // back walls of the three bays
    + rect(-5, 100, 810, 276, '#7A5A40')
    // left bay: plank wall, a shuttered window, a hat on a nail
    + ink(poly([-5, 100], [180, 100], [180, 374], [-5, 374]), plank, 2.4) + cols([-5, 100], [180, 100], [180, 374], [-5, 374], 8, dim(plank, .4), 2.2) + shadeIn(poly([-5, 100], [180, 100], [180, 150], [-5, 150]), 0, 100, 180, 44, 18, { o: .5, len: 40, ang: .2 })
    + ink('M20 190H126V292H20Z', '#33261C', 2.6) + rect(28, 198, 90, 88, '#584432') + ink('M8 186L48 194V290L8 298Z', '#8A5F3A', 2.4) + line('M14 208l28 4M14 232l28 2M14 256l28 -2M14 280l28 -4', '#5C3D26', 2.2) + line('M66 194V292M86 194V292M106 194V292', '#8A5F3A', 5) + ink('M14 292H134V302H14Z', wood, 2.2)
    + ell(150, 238, 22, 26, C.ink, 'opacity=".2"') + ink('M146 208Q170 214 168 240Q166 262 142 262Q126 254 126 234Q128 212 146 208Z', '#D9C083', 2.2) + line('M146 214Q160 220 158 238Q154 252 142 254Q134 248 134 234Q136 220 146 214Z', '#A98B50', 1.8) + circ(146, 234, 3, '#8A6B38')
    + ink('M16 344H150V354H16Z', '#8A6238', 2.2) + line('M28 354V378M138 354V378', C.dark, 6)
    // middle bay: the ancestors' altar in the half dark
    + rect(208, 100, 290, 274, '#4B3728') + grain(210, 104, 286, 266, 60, '#7A5C42', { r: 2.2, o: .5 }) + cols([208, 100], [498, 100], [498, 374], [208, 374], 9, '#37271B', 2)
    + ink('M268 136H436V160H268Z', '#8A2F22', 2.2) + rect(276, 142, 152, 12, '#C99A3A', 'opacity=".55"') + [238, 456].map(x => ink(`M${x - 11} 148H${x + 11}V318H${x - 11}Z`, '#8A2F22', 2.2) + range(5).map(i => line(`M${x - 5} ${166 + i * 31}h10M${x} ${162 + i * 31}v14M${x - 5} ${176 + i * 31}q5 -6 10 0`, '#E0B557', 2)).join('')).join('')
    + ink('M284 248H424V268H284Z', '#7A4028', 2.4) + ink('M292 268H416V372H292Z', '#5E2E1E', 2.4) + line('M354 268V372M300 282H346V362H300ZM362 282H408V362H362Z', '#9A5A38', 2.2)
    + ink('M334 178H374V226H334Z', '#C9A25A', 2.2) + rect(340, 184, 28, 36, '#CFC7B2') + ell(354, 198, 7, 8, '#6E675A') + path('M342 220Q344 208 354 208Q364 208 366 220Z', '#4A453C')
    + ink('M340 236H368L364 248H344Z', '#B98A3E', 2) + line('M350 236V214M354 236V210M358 236V215', '#A8432C', 2) + circ(354, 209, 2.4, C.glow) + circ(350, 213, 2, C.glow) + smoke(354, 204, .16, '#CFC4A8', .4)
    + [304, 404].map(x => ink(`M${x - 5} 248V230H${x + 5}V248Z`, '#C99A3A', 1.8) + ell(x, 222, 7, 10, '#F2C45A', `stroke="${C.ink}" stroke-width="1.8"`) + circ(x, 222, 18, '#F7C551', 'opacity=".16"')).join('') + ell(384, 242, 14, 5, '#E9DFC6', `stroke="${C.ink}" stroke-width="1.8"`) + circ(379, 236, 6, '#D98A3A', `stroke="${C.ink}" stroke-width="1.6"`) + circ(389, 236, 6, '#C7A13A', `stroke="${C.ink}" stroke-width="1.6"`)
    // right bay: the guest room, door open: a bed, a net, a closed suitcase, a pair of shoes
    + ink(poly([520, 100], [712, 100], [712, 374], [520, 374]), '#B08A5E', 2.4) + cols([520, 100], [712, 100], [712, 374], [520, 374], 8, '#7A5836', 2) + shadeIn(poly([520, 100], [712, 100], [712, 150], [520, 150]), 520, 100, 180, 44, 16, { o: .5, len: 40, ang: .2 })
    + ink('M544 156H690V374H544Z', '#3A2A1E', 3) + rect(550, 162, 134, 206, '#5A4330') + path('M550 330H684V372H550Z', '#8A4A34') + rows([550, 330], [684, 330], [684, 372], [550, 372], 3, '#5C2E20', 1.8)
    + path('M552 170Q600 196 684 172L684 300Q640 306 622 296Q612 230 588 206Q568 194 552 196Z', '#D9D8C6', 'opacity=".55"') + line('M590 180Q612 232 624 296M620 184Q640 240 648 300M654 180Q662 240 668 302', '#F2EEDC', 1.8, 'opacity=".55"')
    + ink('M560 296H684V312H560Z', '#CDB06C', 2.2) + ink('M560 312H684V320H560Z', '#8F7440', 2) + line('M568 320V350M676 320V348', '#7A6234', 6) + ink('M640 282Q664 276 684 282V297H640Z', '#EFE6D0', 2)
    + ink('M566 262H618V298H566Z', '#7A4028', 2.4) + line('M576 262V298M608 262V298', '#C9A25A', 3) + line('M584 262q8 -12 16 0', C.ink, 3) + rect(588, 268, 9, 6, '#D8C48A')
    + ink('M590 364Q590 352 600 352L618 356Q626 360 624 366H592Z', '#26201C', 2) + ink('M628 366Q628 354 638 354L656 358Q664 362 662 368H630Z', '#26201C', 2) + line('M602 355q8 0 12 4M640 357q8 0 12 4', '#6E6860', 2)
    + ink('M544 156L522 148V384L544 374Z', '#8A5F3A', 2.4) + ink('M690 156L710 148V384L690 374Z', '#7A5230', 2.4) + line('M528 170V360M704 170V360', '#5C3D26', 2)
    // the covered walk that leaves from the end of the veranda
    + rect(730, 100, 75, 274, '#C9D0B0') + path('M730 236Q760 216 805 230V310H730Z', '#6E8468') + path('M730 300H805V374H730Z', '#E2CFA6') + path('M730 100L805 100V190L760 212H730Z', '#8A6B46') + line('M730 118L805 132M730 140L805 156M730 164L805 178M730 190L800 196', '#5C442A', 2.4) + path('M730 374L748 296H776L805 340V374Z', '#B98A66') + line('M748 296V210M776 296V206M795 330V196', '#5C442A', 5)
    // floor of the veranda: square clay tiles
    + ink(floor, clayTile, 2.6) + rows([-5, 372], [805, 372], [805, 446], [-5, 446], 4, '#7E3A28', 2) + clip(floor, line(range(33).map(i => `M${400 + (i - 16) * 34} 372L${400 + (i - 16) * 54} 446`).join(''), '#7E3A28', 2) + range(16).map(i => path(`M${R(0, 780)} ${R(376, 436)}l24 0l3 14l-26 0Z`, i % 2 ? '#C97355' : '#9E4A33', 'opacity=".45"')).join('') + path('M-5 372H805V392H-5Z', C.ink, 'opacity=".2"'))
    // roof: clay tiles, and the dark under the eave
    + path('M-5 88H805V128H-5Z', '#2E2018', 'opacity=".75"') + ink('M-5 88H805V104H-5Z', wood, 2.4) + tiles([-40, -40], [840, -40], [860, 84], [-60, 84], 7, 34, '#A5563A') + ink('M-5 82H805V93H-5Z', '#7A3E2A', 2.2)
    // the table for tea, low, near the edge of the floor
    + ell(386, 446, 118, 12, C.ink, 'opacity=".2"') + line('M298 412V446M472 412V446', C.dark, 9) + ink('M288 392H480L494 412H274Z', '#8A6238', 2.6) + rows([288, 392], [480, 392], [494, 412], [274, 412], 3, '#5C3D22', 1.8) + ink('M274 412H494V421H274Z', '#6B4A2A', 2.4)
    + '<g transform="translate(-26 0)">' + ink('M322 398L324 362Q324 352 334 350L336 340H348L350 350Q360 352 360 362L362 398Q342 404 322 398Z', '#4F7A74', 2.4) + line('M326 372h32M326 384h33', '#E3D9BE', 2.4) + ink('M335 340V330H349V340Z', '#C2452C', 2) + line('M360 360q14 4 8 26l-6 3', C.ink, 3) + '</g>'
    + '<g transform="translate(-34 0)">' + ink('M384 398H404L401 388Q408 378 404 372H384Q380 378 387 388Z', '#B98A3E', 2.2) + path('M386 372Q382 356 390 346V332H398V346Q406 356 402 372Z', '#EAF0E4', `stroke="${C.ink}" stroke-width="2" opacity=".9"`) + path('M394 368q-6 -8 0 -18q6 10 0 18Z', '#F2A93A') + path('M390 340h8v-8h-8Z', '#4A4038', 'opacity=".7"') + '</g>'
    + cup(404, 404) + cup(438, 401) + cup(462, 398) + ell(464, 407, 15, 4.6, '#E9DFC6', `stroke="${C.ink}" stroke-width="1.8"`) + line('M456 406q8 -4 15 0q-2 4 -9 3q-3 -2 1 -3', '#3E6B4A', 2.2)
    + [250, 548].map(x => ink(`M${x - 22} 414H${x + 22}L${x + 18} 424H${x - 18}Z`, '#7A5230', 2.2) + line(`M${x - 14} 424l-4 26M${x + 14} 424l4 26`, C.dark, 6)).join('')
    // posts at the edge of the floor
    + post(192, 32) + post(505, 24) + post(720, 28)
    // the roster nailed on the thick post
    + path('M160 132L230 128L234 240L164 243Z', C.ink, 'opacity=".28"') + ink('M156 126L226 123L229 234L159 237Z', '#FBF6E8', 2.4) + rows([156, 126], [226, 123], [229, 234], [159, 237], 8, '#8E8062', 1.8) + line('M178 126L181 236M203 125L206 235', '#8E8062', 1.8) + line(range(7).map(i => `M162 ${146 + i * 13.5}q5 -4 11 0M184 ${145 + i * 13.5}q8 -4 15 0M209 ${144 + i * 13.5}q7 -4 13 0`).join(''), '#4A5A78', 2.2) + line('M162 133q26 -4 54 -2', '#A8432C', 3) + circ(191, 129, 3.4, C.steel, `stroke="${C.ink}" stroke-width="1.4"`)
    + path('M-5 464H805V516H-5Z', '#CDB88C') + path('M-5 464H805V474H-5Z', C.ink, 'opacity=".22"')
    // the step: where everybody leaves their sandals
    + ink('M-5 446H805V464H-5Z', '#A99C80', 2.6) + ink('M60 464H600L626 500H34Z', '#CFC4A8', 2.6) + ink('M34 500H626V514H34Z', '#9C8F73', 2.6) + grain(50, 466, 540, 34, 60, '#A39678', { r: 2, o: .7 }) + line('M120 470l30 14l-8 12M420 468l-20 12l12 14', '#9A8D70', 1.8)
    + pair(96, 484, '#4F6E8A', -8) + pair(164, 484, '#8A5A3C', -4) + pair(284, 482, '#3A3630', 8) + pair(330, 486, '#7E8A5A', -10) + pair(374, 481, '#A65A48', 4)
    + bamboo(26, 430, 522, 7) + bamboo(424, 434, 524, 7) + cord([26, 442], [424, 446], 7)
    // yard, lane
    + path('M-5 514H805V565H-5Z', '#D9C69C') + path('M34 514H626L640 522H20Z', C.ink, 'opacity=".2"') + path('M452 512H574Q640 536 690 565H356Q420 540 452 512Z', '#EBDCB6') + line('M452 514Q420 540 356 565M574 514Q640 536 690 565', '#A78D5E', 2.6) + line('M492 520Q470 542 440 565M538 520Q572 542 606 565', '#C4AB78', 4) + grain(0, 518, 800, 44, 90, '#AD9361', { r: 2, o: .7 })
    + [[330, 546], [396, 530], [298, 556], [652, 536], [700, 556], [20, 548], [70, 556], [160, 552]].map(([x, y]) => tuft(x, y, 1, '#7F8F58', 2.4)).join('')
    // behind the kitchen: the jackfruit tree, the brindled dog on its rope, the rain jar
    + ink('M772 565Q784 470 776 380Q768 260 784 150L812 150V565Z', '#6B5238', 3) + shadeIn('M772 565Q784 470 776 380Q768 260 784 150L812 150V565Z', 772, 180, 40, 380, 22, { o: .55, len: 26, ang: 1.2 }) + ink('M776 344Q756 340 752 362Q750 388 766 396Q782 396 784 372Q786 352 776 344Z', '#9AA04E', 2.4) + grain(754, 346, 28, 46, 26, '#5E6A2E', { r: 2, o: .8 })
    + ink('M722 548Q700 512 712 470Q716 458 730 452H768Q782 458 786 470Q798 512 776 548Q748 556 722 548Z', '#8A5F42', 2.8) + shadeIn('M722 548Q700 512 712 470Q716 458 730 452H768Q782 458 786 470Q798 512 776 548Q748 556 722 548Z', 748, 460, 50, 90, 12, { o: .5, len: 26, ang: .8 }) + ell(749, 452, 26, 8, '#6B4630', `stroke="${C.ink}" stroke-width="2.6"`) + ell(749, 453, 20, 5.4, '#6F958E') + line('M738 452q8 -3 16 0', '#DDEBE2', 1.8) + line('M716 484Q748 494 784 484', '#5C3B26', 2.4)
    + line('M642 500Q690 552 716 540', '#CBB27A', 3) + ell(622, 546, 48, 8, C.ink, 'opacity=".2"')
    + ink('M588 544Q578 508 602 488Q610 470 626 466Q652 470 656 500Q660 528 652 546H634L632 522Q622 530 618 546H604L600 540Q598 548 588 544Z', '#A87440', 2.8) + line('M604 494q8 10 4 24M618 482q10 14 6 32M634 480q8 14 4 30M646 492q6 14 2 30', '#5C3A20', 3.4) + line('M590 540q-22 -2 -18 -24', '#A87440', 8) + line('M590 540q-22 -2 -18 -24', C.ink, 1)
    + ink('M604 470Q598 450 606 440L602 422L618 434H630L646 422L642 442Q650 456 640 468L632 478Q622 484 614 478Z', '#A87440', 2.8) + line('M612 444q4 -3 8 0M630 444q4 -3 8 0', '#5C3A20', 2.4) + circ(614, 451, 2.8, C.ink) + circ(634, 451, 2.8, C.ink) + ink('M616 462Q624 456 632 462Q632 472 624 474Q616 472 616 462Z', '#6B4630', 2) + ell(624, 462, 4, 3, C.ink) + line('M608 482Q624 492 642 480', '#A8432C', 4), 2);
})();

// ---------------- the kiln, from the side
setSeed(4101);
out['c-lo'] = (() => {
  const brick = '#9A5638';
  // one chamber: a dome with courses of brick; x0 x1 = feet, yb = base, yt = top
  const chamber = (x0, x1, yb, yt, sh) => { const cx = (x0 + x1) / 2, w = (x1 - x0) / 2, d = curve([[x0, yb], [x0 + w * .03, yt + (yb - yt) * .52], [x0 + w * .24, yt + (yb - yt) * .18], [cx - w * .3, yt + 6], [cx, yt], [cx + w * .3, yt + 6], [x1 - w * .24, yt + (yb - yt) * .18], [x1 - w * .03, yt + (yb - yt) * .52], [x1, yb]]) + 'Z'; let g = '';
    const n = Math.round((yb - yt) / 17); for (let i = 1; i < n; i++) { const t = i / n, y = yb - (yb - yt) * t, k = 6 + 22 * t; g += `M${x0 - 10} ${f1(y + k)}Q${cx} ${f1(y - k)} ${x1 + 10} ${f1(y + k)}`; for (let j = 0; j < 12; j++) if (R(1) < .4) { const u = (j + (i % 2) * .5) / 12, xx = x0 + (x1 - x0) * u, yy = y + k - 4 * k * u * (1 - u); g += `M${f1(xx)} ${f1(yy)}l${f1((u - .5) * 6)} 15`; } }
    return ink(d, brick, 3.2) + clip(d, line(g, '#6B3422', 1.8, 'opacity=".8"') + path(`M${cx + w * .1} ${yt - 20}Q${x1 - w * .1} ${yt + 40} ${x1 - w * .3} ${yb}H${x1 + 20}V${yt - 20}Z`, C.ink, `opacity="${sh}"`) + hatch(cx + w * .2, yt, w, yb - yt, 18, C.soot, { len: 40, ang: .9, t: 2, o: .45 }) + path(`M${x0 + w * .16} ${yb - 40}Q${x0 + w * .14} ${yt + 40} ${cx - w * .1} ${yt + 8}`, 'none', `stroke="#D08A5E" stroke-width="7" opacity=".55" stroke-linecap="round"`) + grain(x0, yt, x1 - x0, yb - yt, 40, '#5A2C1C', { r: 2.2, o: .6 })); };
  const stoke = (x, y, s) => { const d = `M${x - 17 * s} ${y}V${y - 22 * s}Q${x} ${y - 42 * s} ${x + 17 * s} ${y - 22 * s}V${y}Z`; return ink(d, '#4A2418', 2.6) + clip(d, line(`M${x - 20} ${y - 11 * s}h40M${x - 20} ${y - 22 * s}h40M${x - 5} ${y}v${-11 * s}M${x + 7} ${y - 11 * s}v${-11 * s}M${x - 6} ${y - 22 * s}v-20`, '#F08A34', 2.2)); };
  // a bundle of split wood seen from its end, tied with a strip of banana stem
  const bundle = (x, y, w = 38, h = 24) => { let s = ink(`M${x} ${y + 5}Q${x + 2} ${y} ${x + 8} ${y}H${x + w - 8}Q${x + w - 2} ${y} ${x + w} ${y + 5}V${y + h - 5}Q${x + w - 2} ${y + h} ${x + w - 8} ${y + h}H${x + 8}Q${x + 2} ${y + h} ${x} ${y + h - 5}Z`, '#5C3D22', 2); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) s += path(`M${f1(x + 4 + i * (w - 8) / 4)} ${f1(y + 4 + j * 9)}l${f1((w - 12) / 4)} ${R(-1.4, 1.4).toFixed(1)}l-1 7l${f1(-(w - 14) / 4)} 0Z`, ['#D7A768', '#C48F52', '#E0B87C'][(i + j * 2) % 3]); return s + line(`M${x + w * .5} ${y}v${h}`, '#8FA05A', 3); };
  const mouth = (g, c) => path(`M${88 + g} 470V${404 + g}Q132 ${358 + g * 1.4} ${176 - g} ${404 + g}V470Z`, c);
  return wrap(800, 560,
    // the yard in the dawn, seen between the posts
    sky(230) + treeline(196, 60, '#7F927A', 14, '#A4B294') + treeline(222, 50, '#4A6450', 20, '#6A846A') + palm(330, 232, 104, .8, '#3F5A46', 12, '#7F9676') + palm(412, 230, 84, .7, '#3F5A46', -10) + rect(-5, 236, 810, 40, '#D9C69C') + line('M-5 236H805', '#8A7A56', 2)
    // the ground climbs to the right
    + path('M-5 268Q180 270 420 250Q640 232 805 226V565H-5Z', '#8A6B4C') + path('M-5 420Q200 420 400 400Q640 380 805 360V565H-5Z', '#6E5139') + path('M-5 486Q300 476 805 470V565H-5Z', '#5C4230') + grain(0, 270, 800, 290, 170, '#A98763', { r: 2.2, o: .5 }) + hatch(10, 420, 740, 130, 26, '#3E2B1E', { len: 50, ang: .04, t: 2, o: .5 })
    // stacks of ten along the back
    + path('M0 304H252V318H0Z', C.ink, 'opacity=".25"') + `<g transform="translate(12 301) scale(.6)">${range(5).map(k => range(k < 4 ? 5 : 4).map(r => bundle(k * 85, -26 - r * 26, 39, 25) + bundle(k * 85 + 40, -26 - r * 26, 39, 25)).join('')).join('')}</g>`
    // three chambers, the far one highest
    + path('M60 478L480 460L790 418L805 440L520 492L60 500Z', C.ink, 'opacity=".28"')
    + chamber(446, 768, 424, 196, .26) + chamber(256, 506, 448, 254, .24) + chamber(48, 310, 474, 296, .2)
    + stoke(382, 440, 1.05) + stoke(690, 412, 1.1) + [[186, 340], [376, 306]].map(([x, y]) => ink(`M${x - 9} ${y - 7}H${x + 9}V${y + 7}H${x - 9}Z`, '#6B3422', 2.4)).join('')
    // the spy hole in the last chamber, its plug of brick taken out and laid on the ledge
    + circ(600, 274, 58, '#F7A83E', 'opacity=".18"') + circ(600, 274, 40, '#F7B84E', 'opacity=".28"') + path('M600 274L518 316L540 344Z', '#F9C868', 'opacity=".4"') + ink('M576 250H624V298H576Z', '#7A4028', 2.6) + circ(600, 274, 15, C.soot, `stroke="${C.ink}" stroke-width="3"`) + circ(600, 274, 11, '#F9A83A') + circ(600, 274, 6, '#FFF0B8') + ink('M560 306H642V316H560Z', '#7A4028', 2.4) + ink('M626 292H648V306H626Z', '#C27A52', 2.2)
    // the fire mouth
    + ink('M70 472V396Q132 332 194 396V472Z', '#5C2E1E', 3.2) + line(range(9).map(i => { const a = Math.PI * (1.02 + i * .12), c = Math.cos(a), s = Math.sin(a); return `M${f1(132 + c * 46)} ${f1(410 + s * 46)}L${f1(132 + c * 62)} ${f1(410 + s * 60)}`; }).join(''), '#2A150E', 2.2)
    + mouth(0, C.soot) + mouth(6, '#B23A1A') + mouth(13, C.ember) + mouth(22, C.glow) + clip('M88 470V404Q132 358 176 404V470Z', path('M104 474q-2 -36 14 -56q0 22 10 28q-2 -34 12 -46q2 26 12 34q6 -10 4 -22q14 22 4 62Z', '#FFF2C4') + line('M98 468L150 452M166 468L116 450', '#6B2A14', 9) + line('M98 466L150 450', '#F7A83E', 2.4) + grain(94, 392, 78, 70, 24, '#FFF8DC', { r: 3, o: .8 }))
    + ink('M58 470H206L218 488H46Z', '#7A4A34', 2.6) + path('M46 488H218L420 565H-5V520Z', '#F08A34', 'opacity=".2"') + path('M70 488H194L290 565H40Z', '#F7B84E', 'opacity=".26"') + range(12).map(() => circ(R(70, 210), R(320, 400), R(1, 2.4), '#F9C868', 'opacity=".9"')).join('')
    // ash and a poker leaning
    + line('M226 486L250 398', C.steel, 5) + line('M226 486l-12 4', C.steel, 5)
    // posts and the low iron roof
    + [[284, 470], [752, 452], [-2, 500]].map(([x, y]) => ink(`M${x - 11} 70H${x + 11}V${y}H${x - 11}Z`, '#4A3322', 2.8) + path(`M${x + 2} 72H${x + 10}V${y - 2}H${x + 2}Z`, C.ink, 'opacity=".3"')).join('')
    + rect(-5, 60, 810, 40, C.ink, 'opacity=".28"') + metal([-30, -30], [840, -30], [870, 70], [-60, 70], 26, '#5E5A55') + ink('M-5 66H805V80H-5Z', '#3A2A1E', 2.6) + path('M560 60Q640 30 740 60Z', '#C96A2A', 'opacity=".2"')
    // the kiln log on its nail
    + line('M296 306L278 322M296 306L314 322', '#D8C48A', 2.4) + circ(296, 305, 4.4, C.steel, `stroke="${C.ink}" stroke-width="1.8"`) + path('M264 326L332 322L336 402L268 406Z', C.ink, 'opacity=".35"') + ink('M260 322L328 318L331 396L263 400Z', '#EFE6D0', 2) + ink('M260 319L326 315L329 392L263 396Z', '#4F6B7A', 2.6) + path('M329 392L327 360Q314 366 312 378Q298 380 296 394Z', '#1E1712') + line('M312 378Q298 380 296 394M327 360Q314 366 312 378', '#B2602F', 2.2) + ink('M274 332L314 330L315 350L275 352Z', '#F4EBD2', 2) + line('M280 339l28 -2M281 345l20 -1', '#4A5A78', 2) + line('M266 320L269 395', '#2E444F', 2.6)
    // the blower, its wind pipe to the mouth, the switch on the post
    + ink('M200 500Q380 512 612 500V520Q380 534 200 518Z', '#8E9499', 2.6) + line('M270 505v18M360 508v18M450 508v18M540 505v17', '#5E6A6B', 2.6) + line('M210 506Q400 518 610 505', '#D3D8D8', 2.2) + ink('M178 480L206 498V520L170 502Z', '#7A8286', 2.4)
    + line('M700 452Q742 470 750 424', C.ink, 4.4) + ell(660, 534, 92, 11, C.ink, 'opacity=".35"') + ink('M592 536V514H728V536Z', '#4A3322', 2.6) + ink('M606 498Q600 430 652 426Q706 428 704 478Q702 520 652 520H606Z', '#5F7F86', 3) + circ(652, 474, 30, '#33464A', `stroke="${C.ink}" stroke-width="2.6"`) + range(6).map(i => { const a = i * 1.047; return path(`M652 474L${f1(652 + 26 * Math.cos(a))} ${f1(474 + 26 * Math.sin(a))}L${f1(652 + 24 * Math.cos(a + .55))} ${f1(474 + 24 * Math.sin(a + .55))}Z`, '#A9B4B4'); }).join('') + circ(652, 474, 6, C.ink) + line('M612 470Q612 438 648 434', '#A5C0C2', 3) + ink('M702 462H738V498H702Z', '#4F6A70', 2.6) + line('M710 464v32M718 464v32M726 464v32', '#2E3E42', 2) + shadeIn('M606 498Q600 430 652 426Q706 428 704 478Q702 520 652 520H606Z', 650, 470, 60, 50, 9, { o: .45, len: 26 })
    + ink('M730 352H776V428H730Z', '#7A5634', 2.6) + ink('M738 362H768V376H738ZM738 404H768V418H738Z', '#E8E0CC', 2) + line('M746 412V368M760 412V368', '#B8763A', 5) + line('M753 366V346', C.ink, 7) + circ(753, 344, 5, '#A8432C', `stroke="${C.ink}" stroke-width="2"`) + line('M753 352V80', C.ink, 3)
    + smoke(420, 214, 1.1, '#6E6458', .3), 2);
})();

// ---------------- behind the kiln: the ash pit on the bank, the river, the landing
setSeed(9701);
out['c-hotro'] = (() => {
  const pit = [[26, 446], [52, 396], [130, 370], [236, 362], [346, 372], [430, 402], [452, 446], [430, 494], [340, 528], [224, 538], [104, 526], [44, 492]];
  const inner = pit.map(([x, y]) => [240 + (x - 240) * .84, 458 + (y - 450) * .78]);
  const nipa = (x, y, s, c) => line([-52, -34, -16, 2, 20, 38, 54].map(a => `M${x} ${y}Q${f1(x + a * s * .5)} ${f1(y - 50 * s)} ${f1(x + a * s * 1.1)} ${f1(y - (62 - Math.abs(a) * .5) * s)}`).join(''), c, 5 * s);
  const reed = (x, y, s) => line([-.5, -.1, .3, .7].map(k => `M${f1(x + k * 16 * s)} ${y}Q${f1(x + k * 20 * s)} ${f1(y - 50 * s)} ${f1(x + k * 46 * s)} ${f1(y - (96 - Math.abs(k) * 20) * s)}`).join(''), '#6E7F4A', 3) + [-.5, .3].map(k => ell(x + k * 44 * s, y - 92 * s, 4.4 * s, 13 * s, '#A98A5A', `transform="rotate(${k * 40} ${f1(x + k * 44 * s)} ${f1(y - 92 * s)})"`)).join('');
  const lily = (x, y) => range(5).map(i => ell(x + i * 11 - 22 + R(-3, 3), y + R(-3, 3), 8, 4.4, i % 2 ? '#7F9A56' : '#5F7F48', `stroke="#34472E" stroke-width="1.4"`)).join('') + circ(x + 2, y - 7, 3.4, '#B79AC4') + circ(x - 9, y - 6, 2.6, '#B79AC4');
  const D = curve(pit, 1), I = curve(inner, 1), water = 'M-5 170H805V330Q700 318 600 326Q500 338 380 322Q240 306 120 318Q50 324 -5 316Z';
  return wrap(800, 560, sky(150, [560, 74, 20])
    + treeline(132, 50, '#7E927C', 14, '#A4B294') + treeline(154, 40, '#4A6450', 22, '#6A846A') + [[330, 168, .62], [372, 170, .74], [420, 168, .6], [646, 168, .66], [700, 170, .8]].map(([x, y, s]) => nipa(x, y, s, '#3F5A46')).join('') + palm(270, 160, 84, .7, '#35503F', 12, '#6E8A66') + palm(478, 160, 98, .8, '#35503F', -12, '#6E8A66') + palm(770, 160, 90, .8, '#35503F', -8, '#6E8A66')
    // the river, wide and rising
    + path(water, C.river) + clip(water, path('M-5 170H805V186H-5Z', C.deep, 'opacity=".55"') + line(range(15).map(i => { const y = 182 + i * 9.6, w = R(18, 34) + i * 3.4, x = 560 + R(-12, 12); return `M${n0(x - w)} ${n0(y)}h${n0(w * 2)}`; }).join(''), '#F2DFA6', 4, 'opacity=".55"') + hatch(0, 178, 780, 140, 54, '#B4CEC2', { len: 80, ang: .01, t: 2.2, o: .6 }) + hatch(0, 178, 780, 140, 26, C.deep, { len: 70, ang: .01, t: 2, o: .55 })) + line('M-5 170H805', C.ink, 2)
    + lily(226, 236) + lily(420, 206) + lily(520, 300) + lily(322, 288)
    // the bank: a wet dark edge, then packed earth and grass
    + path('M-5 316Q50 324 120 318Q240 306 380 322Q500 338 600 326Q700 318 805 330V565H-5Z', '#A5906A') + path('M-5 316Q50 324 120 318Q240 306 380 322Q500 338 600 326Q700 318 805 330V352Q700 338 600 348Q500 360 380 344Q240 328 120 340Q50 346 -5 338Z', '#6B5B44') + line('M-5 316Q50 324 120 318Q240 306 380 322Q500 338 600 326Q700 318 805 330', '#EAF0E0', 6, 'opacity=".75"') + line('M-5 313Q50 321 120 315Q240 303 380 319Q500 335 600 323Q700 315 805 327', C.ink, 2.4)
    + path('M420 460Q600 420 805 440V565H380Z', '#B5A078') + grain(0, 350, 800, 210, 150, '#7E6B4A', { r: 2.2, o: .55 }) + hatch(420, 380, 370, 160, 20, '#84704E', { len: 44, ang: .04, t: 2, o: .6 })
    // small stakes that show how far the water has come
    + [[366, 352], [430, 366], [494, 362]].map(([x, y], i) => line(`M${x} ${y}v${-34 + i * 3}`, '#6B5334', 5) + line(`M${x - 7} ${y - 6}q7 4 14 0`, '#EAF0E0', 2.4)).join('')
    // the landing: planks on bamboo piles
    + [[612, 356, 30], [648, 350, 34], [676, 304, 30], [706, 300, 34], [724, 262, 26], [746, 260, 28]].map(([x, y, h]) => bamboo(x, y - h - 12, y + 12, 7)).join('') + ink('M590 372L650 380L752 246L716 240Z', '#9A7244', 2.8) + rows([716, 240], [752, 246], [650, 380], [590, 372], 11, '#5C3D22', 2.4) + ink('M590 372L650 380V388L590 380Z', '#5C3D22', 2.2) + line('M720 244L598 370', '#D2A96C', 2.4)
    // two boats: a covered motor boat, and a small sampan
    + ell(744, 296, 60, 7, C.deep, 'opacity=".6"') + ink('M680 262Q692 292 716 295H774Q790 290 797 260Q744 270 680 262Z', '#3E5A4A', 3) + line('M684 265Q744 273 794 263', '#EFE6D0', 4) + ink('M718 263V240Q720 224 740 222H764Q780 224 782 240V263Z', '#B98F52', 2.8) + rows([720, 224], [780, 224], [782, 263], [718, 263], 5, '#7A5A2E', 1.8) + cols([724, 224], [776, 224], [782, 263], [718, 263], 6, '#7A5A2E', 1.8) + line('M698 264L712 248', '#CBB27A', 3) + line('M790 262v-22M790 276l12 14', C.ink, 4) + circ(694, 276, 4, '#EFE6D0', `stroke="${C.ink}" stroke-width="1.8"`)
    + ell(590, 296, 62, 7, C.deep, 'opacity=".6"') + ink('M524 274Q590 290 664 270Q650 298 606 300H574Q540 298 524 274Z', '#6B4630', 3) + ink('M540 279Q592 291 648 276Q596 284 540 279Z', '#3A271A', 1.8) + line('M572 286l4 -8M612 285l-3 -8', '#A97E52', 5) + line('M556 276L630 262', '#C9A25A', 4.4) + line('M660 272L686 292', '#CBB27A', 3)
    // the back wall of the kiln and the path that comes round it
    + path('M-5 398L-5 358Q70 352 120 330L186 328Q176 356 128 384Q80 400 -5 420Z', '#C9B07C') + line('M-5 398Q80 392 130 370M186 328Q176 356 128 384', '#8F7646', 2.4) + line('M-5 384Q80 372 146 334', '#A98C58', 4)
    + ink('M-5 360V132Q86 124 116 196Q138 262 126 342Q60 352 -5 360Z', '#9A5638', 3.2) + clip('M-5 360V132Q86 124 116 196Q138 262 126 342Q60 352 -5 360Z', line(range(12).map(i => `M-5 ${150 + i * 18}Q70 ${140 + i * 18} 140 ${160 + i * 18}`).join('') + range(30).map(i => { const r = i % 12, x = R(0, 116); return `M${n0(x)} ${n0(150 + r * 18 - 4)}v14`; }).join(''), '#6B3422', 1.8, 'opacity=".8"') + path('M60 120Q116 200 96 360H160V120Z', C.ink, 'opacity=".22"') + hatch(50, 140, 90, 210, 18, C.soot, { len: 36, ang: .9, t: 2, o: .45 })) + smoke(40, 122, 1, '#8D8872', .5)
    // the pit: a shallow bowl of wet ash, raked loose at one place near the rim
    + path(D, C.ink, 'opacity=".2" transform="translate(6 7)"') + ink(D, '#C4B48E', 3) + clip(D, hatch(30, 366, 420, 170, 40, '#8F7D58', { len: 30, ang: .7, t: 2.2, o: .7 })) + ink(I, '#77736A', 2.6) + clip(I, path(curve(inner.map(([x, y]) => [250 + (x - 240) * .9, 470 + (y - 458) * .84]), 1), '#8A867B') + grain(60, 390, 370, 130, 130, '#5C5950', { r: 2.6, o: .55 }) + grain(60, 390, 370, 130, 70, '#B9B4A4', { r: 2.2, o: .6 }) + path('M60 396Q240 372 420 398L420 380H60Z', C.ink, 'opacity=".28"') + ell(120, 486, 42, 10, '#6F8A88', 'opacity=".75"') + line('M92 484q20 -6 44 -1M112 491q14 -3 26 0', '#CFDDD4', 2)
      + line('M150 420q20 8 44 4M166 508q30 8 60 2M88 446q14 6 30 4', '#5C5950', 2.6))
    + path(curve([[262, 424], [290, 408], [336, 404], [376, 414], [390, 432], [366, 448], [318, 452], [276, 444]], 1), '#B3AD9C', `stroke="#4F4B42" stroke-width="2.4"`) + line('M280 430l22 -14M298 438l28 -22M322 442l28 -24M346 440l24 -20', '#6B675C', 2.6) + grain(264, 406, 124, 44, 46, '#E0DACA', { r: 3, o: .9 }) + [[272, 452], [346, 456], [396, 440], [304, 400]].map(([x, y]) => ink(`M${x} ${y}l8 -6l9 3l1 7l-10 3Z`, '#A5A090', 1.6)).join('')
    + [[196, 356], [452, 384], [476, 470], [540, 420], [700, 420], [760, 480], [560, 510], [20, 548], [430, 548], [680, 540]].map(([x, y]) => tuft(x, y, 1.1, '#7A8A50', 2.6)).join('') + reed(214, 330, .9) + reed(250, 324, 1) + reed(772, 440, 1.1) + reed(738, 452, .8), 2);
})();

// ---------------- rooms
// a shaft of morning light on a wall or a floor
const beam = (d, o = .3) => path(d, '#FFF0C2', `opacity="${o}"`);
const jarS = (x, y, s, c) => { const d = `M${f1(x - 13 * s)} ${f1(y)}Q${f1(x - 22 * s)} ${f1(y - 18 * s)} ${f1(x - 9 * s)} ${f1(y - 32 * s)}V${f1(y - 39 * s)}H${f1(x + 9 * s)}V${f1(y - 32 * s)}Q${f1(x + 22 * s)} ${f1(y - 18 * s)} ${f1(x + 13 * s)} ${f1(y)}Z`; return ink(d, c, 2.4) + line(`M${f1(x - 11 * s)} ${f1(y - 24 * s)}q${f1(-4 * s)} ${f1(8 * s)} 0 ${f1(16 * s)}`, lit(c, .5), 2.4) + line(`M${f1(x - 15 * s)} ${f1(y - 14 * s)}Q${f1(x)} ${f1(y - 8 * s)} ${f1(x + 15 * s)} ${f1(y - 14 * s)}`, dim(c, .4), 1.8); };

// ---------------- the mould room, twice: cupboard locked, cupboard open
const buongkhuon = open => { setSeed(5301); const K = cam(400, 160, 160), { p, quad, box } = K, Zb = 500;
  const wall = [[-5, 0], [805, 0], [805, 352], [-5, 352]], br = '#B0694C';
  const bricks = (() => { let g = '', f = ''; for (let r = 0, y = 48; y < 352; y += 15.2, r++) { g += `M-5 ${f1(y)}H805`; for (let x = (r % 2) * 19 - 8; x < 805; x += 38) { g += `M${x} ${f1(y)}v15.2`; if (R(1) < .1) f += `M${x} ${f1(y)}h38v15h-38Z`; } } return path(f, '#C98463', 'opacity=".6"') + line(g, '#7E4430', 1.5, 'opacity=".75"'); })();
  // the bench where moulds are poured, a brown bowl on it, a plastic mug beside
  const bench = [box(126, 206, 80, 87, 385, 455, '#A07444'), line('M' + pts([p(131, 80, 452), p(131, 0, 452)]) + 'M' + pts([p(200, 80, 452), p(200, 0, 452)]), dim('#6B4A2A', .3), 8)];
  const cup = quad([22, 0, 455], [124, 0, 455], [124, 238, 455], [22, 238, 455]), cw = '#8A5F3A';
  const leaf = (h, e, t) => { const a = p(h[0], 236, h[1]), b = p(e[0], 236, e[1]), c = p(e[0], 6, e[1]), d = p(h[0], 6, h[1]); const q = (u, v) => lerp(lerp(a, b, u), lerp(d, c, u), v); return ink(poly(a, b, c, d), t, 3) + ink(poly(q(.16, .05), q(.84, .05), q(.84, .47), q(.16, .47)), lit(t, .12), 1.8) + ink(poly(q(.16, .53), q(.84, .53), q(.84, .95), q(.16, .95)), lit(t, .12), 1.8); };
  const mould = (x, y, w, k) => { const c = '#F4EEDE'; return kit.txt(n0(x - w - 1), n0(y - 27), k, 12, '#F0694E', 'font-weight="bold"') + ink(`M${f1(x - w)} ${f1(y)}V${f1(y - 5)}H${f1(x - w * .8)}Q${f1(x - w * .74)} ${f1(y - w * 1.35)} ${f1(x)} ${f1(y - w * 1.4)}Q${f1(x + w * .74)} ${f1(y - w * 1.35)} ${f1(x + w * .8)} ${f1(y - 5)}H${f1(x + w)}V${f1(y)}Z`, c, 1.8) + path(`M${f1(x + w * .2)} ${f1(y - w * 1.36)}Q${f1(x + w * .74)} ${f1(y - w * 1.2)} ${f1(x + w * .8)} ${f1(y - 5)}H${f1(x + w * .36)}Z`, '#B9AE96', 'opacity=".7"'); };
  const cupboard = `<g data-tt="${open ? 'mo' : 'dong'}">` + box(22, 124, 0, 238, 455, Zb, cw) + (() => { const [x0, y0] = p(22, 238, 455), [x1, y1] = p(124, 0, 455);
    if (!open) { const m = (x0 + x1) / 2, pan = (a, b, y, z) => ink(poly([a, y], [b, y], [b, z], [a, z]), lit(cw, .1), 2) + line(`M${a + 7} ${z - 6}V${y + 7}H${b - 6}`, dim(cw, .45), 2.2) + line(`M${b - 6} ${y + 7}V${z - 6}H${a + 7}`, lit(cw, .45), 1.6);
      return [[x0 + 6, m - 1.5], [m + 1.5, x1 - 6]].map(([a, b]) => ink(poly([a, y0 + 8], [b, y0 + 8], [b, y1 - 10], [a, y1 - 10]), mix(cw, '#7A5230', .4), 2.6) + pan(a + 9, b - 9, y0 + 20, y0 + 140) + pan(a + 9, b - 9, y0 + 172, y1 - 24)).join('') + line(range(5).map(i => `M${x0 + 14 + i * 26} ${y0 + 30 + (i % 3) * 22}v${40 + (i % 2) * 20}`).join(''), dim(cw, .3), 1.4, 'opacity=".6"')
        + [y0 + 40, y1 - 50].map(y => rect(x0 + 2, y, 8, 18, C.steel, `stroke="${C.ink}" stroke-width="1.6"`) + rect(x1 - 10, y, 8, 18, C.steel, `stroke="${C.ink}" stroke-width="1.6"`)).join('')
        + ink(`M${m - 17} ${y0 + 151}H${m + 17}V${y0 + 159}H${m - 17}Z`, '#8E9499', 2) + line(`M${m - 8} ${y0 + 166}v-8q0 -9 8 -9q8 0 8 9v8`, '#C9CED0', 4.4) + line(`M${m - 8} ${y0 + 166}v-8q0 -9 8 -9q8 0 8 9v8`, C.ink, 1.2) + ink(`M${m - 13} ${y0 + 164}H${m + 13}V${y0 + 186}H${m - 13}Z`, '#C09A45', 2.4) + circ(m, y0 + 173, 3, C.ink) + line(`M${m} ${y0 + 174}v6`, C.ink, 2.6); }
    let s = ink(poly([x0 + 6, y0 + 8], [x1 - 6, y0 + 8], [x1 - 6, y1 - 10], [x0 + 6, y1 - 10]), '#4A3322', 2.6); const W = (x1 - x0 - 12) / 6, Hh = (y1 - y0 - 18) / 4; // six by four, as in the exhibit
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const k = r * 6 + c + 1, x = x0 + 6 + c * W, y = y0 + 8 + r * Hh; s += rect(x + 2, y + 2, W - 4, 11, C.ink, 'opacity=".45"') + path(`M${f1(x + 2)} ${f1(y + Hh - 3)}l3 -8h${f1(W - 10)}l3 8Z`, '#7A5A3A');
      if (k === 9) s += ell(x + W / 2, y + Hh - 6.5, W * .3, 2.6, '#C9BC9E', 'opacity=".8"') + kit.txt(n0(x + W / 2 - W * .4 - 1), n0(y + Hh - 32), 9, 12, '#F0694E', 'font-weight="bold"'); else { const sh = [11, 14, 16].includes(k) ? 2.5 : 0; s += mould(x + W / 2 + sh, y + Hh - 5, W * .4, k); } }
    s += line(range(5).map(c => `M${f1(x0 + 6 + (c + 1) * W)} ${y0 + 8}V${y1 - 10}`).join('') + range(3).map(r => `M${x0 + 6} ${f1(y0 + 8 + (r + 1) * Hh)}H${x1 - 6}`).join(''), C.ink, 4.4) + line(range(5).map(c => `M${f1(x0 + 6 + (c + 1) * W)} ${y0 + 10}V${y1 - 12}`).join('') + range(3).map(r => `M${x0 + 8} ${f1(y0 + 8 + (r + 1) * Hh)}H${x1 - 8}`).join(''), '#9A6E44', 2.8);
    return s + leaf([22, 455], [8, 400], dim(cw, .08)) + leaf([124, 455], [131, 402], dim(cw, .3)); })() + '</g>';
  const sack = (x, y, w, h, c, o) => { const d = curve([[x - w * .5, y], [x - w * .56, y - h * .4], [x - w * .44, y - h * .78], [x - w * .3, y - h * .86], [x, y - h * .83], [x + w * .3, y - h * .87], [x + w * .45, y - h * .76], [x + w * .55, y - h * .38], [x + w * .5, y], [x, y + 5]], 1); return ink(d, c, 2.8) + shadeIn(d, x + w * .06, y - h * .8, w * .5, h * .8, 11, { o: .4, len: 34, ang: 1 }) + ink(poly([x - w * .27, y - h * .34], [x + w * .2, y - h * .37], [x + w * .21, y - h * .62], [x - w * .27, y - h * .6]), '#5F7F86', 2) + line(`M${f1(x - w * .19)} ${f1(y - h * .52)}h${f1(w * .3)}M${f1(x - w * .19)} ${f1(y - h * .43)}h${f1(w * .2)}`, '#EFE6D0', 3)
    + (o ? ink(`M${f1(x - w * .32)} ${f1(y - h * .84)}L${f1(x - w * .24)} ${f1(y - h * 1.02)}L${f1(x - w * .06)} ${f1(y - h * .95)}L${f1(x + w * .1)} ${f1(y - h * 1.03)}L${f1(x + w * .3)} ${f1(y - h * .85)}Q${f1(x)} ${f1(y - h * .76)} ${f1(x - w * .32)} ${f1(y - h * .84)}Z`, lit(c, .3), 2.4) + ell(x - w * .02, y - h * .87, w * .2, h * .05, '#F4EEDE') : ink(`M${f1(x - w * .2)} ${f1(y - h * .84)}Q${f1(x - w * .05)} ${f1(y - h * .92)} ${f1(x - w * .1)} ${f1(y - h * 1.08)}L${f1(x + w * .14)} ${f1(y - h * 1.06)}Q${f1(x + w * .06)} ${f1(y - h * .92)} ${f1(x + w * .22)} ${f1(y - h * .85)}Z`, dim(c, .12), 2.4) + line(`M${f1(x - w * .1)} ${f1(y - h * .92)}h${f1(w * .18)}`, '#8A5A3C', 4)); };
  return wrap(800, 560, rect(-5, -5, 810, 365, br) + bricks + grain(0, 60, 800, 290, 90, '#F1E3CB', { r: 2, o: .5 }) + path('M-5 320H805V352H-5Z', '#EFE6D4', 'opacity=".22"') + shadeIn('M-5 48H805V110H-5Z', 0, 48, 800, 50, 40, { o: .4, len: 60, ang: .25 })
    // iron roof seen from below, purlins, a bulb
    + metal([-60, -30], [860, -30], [805, 40], [-5, 40], 24, '#7A8286') + ink('M-5 36H805V52H-5Z', '#5C3D26', 2.6) + line('M262 52V92', C.ink, 2.4) + ink('M256 92h12v9h-12Z', '#4A4038', 1.8) + ink('M255 101q-6 12 7 18q13 -6 7 -18Z', '#EFE3BC', 2)
    // the back door stands open: a narrow way between the wall and the grass
    + ink(quad([-98, 0, Zb], [8, 0, Zb], [8, 200, Zb], [-98, 200, Zb]), '#5C3D26', 3) + clip(quad([-90, 0, Zb], [0, 0, Zb], [0, 193, Zb], [-90, 193, Zb]), rect(280, 110, 130, 250, '#F3E2B4') + path('M280 196Q296 168 312 188Q328 160 346 186Q362 158 380 184Q394 168 410 190V360H280Z', '#8FA47C') + path('M280 226Q300 200 320 224Q340 204 360 226Q384 204 410 230V360H280Z', '#5F7F4E') + path('M352 150H410V360H352Z', '#7A5636', 'opacity="0"') + path('M326 360Q340 320 344 280H360Q364 320 378 360Z', '#C9B07C') + range(24).map(i => { const r = Math.floor(i / 8); return tuft(286 + (i % 8) * 17 + (r % 2) * 7, 276 + r * 40, 2.3 + r * .35, ['#48663F', '#7F9A56', '#5F7F48'][(i + r) % 3], 3.4); }).join('')) + line('M' + pts([p(-90, 0, Zb), p(-90, 193, Zb), p(0, 193, Zb), p(0, 0, Zb)]), C.ink, 2.6)
    + ink(quad([-98, 0, Zb], [-98, 200, Zb], [-134, 200, 452], [-134, 0, 452]), '#7A5636', 2.8) + line('M' + pts([p(-104, 160, 492), p(-128, 160, 460)]) + 'M' + pts([p(-104, 40, 492), p(-128, 40, 460)]) + 'M' + pts([p(-116, 196, 476), p(-116, 4, 476)]), dim('#7A5636', .45), 2.6)
    // floor of cement, the light of the door on it
    + path('M-5 352H805V565H-5Z', '#BDB5A2') + line('M-5 352H805', C.ink, 2.6) + beam('M292 352H400L470 565H170Z', .34) + grain(0, 358, 800, 200, 130, '#857E6C', { r: 2.2, o: .5 }) + hatch(0, 366, 760, 180, 24, '#948C78', { len: 60, ang: .02, t: 2, o: .6 })
    + [[250, 420, 30], [600, 440, 38], [676, 500, 30], [540, 392, 20], [300, 520, 26], [720, 410, 22]].map(([x, y, r]) => path(curve(range(8).map(i => { const a = i * .785, q = r * R(.7, 1.15); return [x + Math.cos(a) * q, y + Math.sin(a) * q * .34]; }), 1), '#EDE6D6', 'opacity=".75"')).join('')
    // the drain down the middle and its iron lid of parallel bars
    + ink(quad([-27, 0, 226], [27, 0, 226], [27, 0, 455], [-27, 0, 455]), '#8E8876', 2.8) + ink(quad([-20, 0, 226], [20, 0, 226], [20, 0, 448], [-20, 0, 448]), '#1E1A16', 2.2) + range(26).map(i => { const z = 229 + i * i * .24 + i * 2.6; return line('M' + pts([p(-19, 0, z), p(19, 0, z)]), i % 2 ? '#7F898B' : '#98A2A3', f1(1900 / z - 1.4)); }).join('') + line('M' + pts([p(-20, 0, 226), p(-20, 0, 448)]) + 'M' + pts([p(20, 0, 226), p(20, 0, 448)]), '#5E6A6B', 4)
    // hose on its hook, the tap
    + circ(214, 150, 6, C.steel) + [30, 22, 14].map((r, i) => circ(214 + i, 176 + i * 2, r, 'none', `stroke="${C.ink}" stroke-width="9"`) + circ(214 + i, 176 + i * 2, r, 'none', `stroke="#5C8A5A" stroke-width="5.6"`)).join('') + line('M240 192Q262 210 252 236', C.ink, 9) + line('M240 192Q262 210 252 236', '#5C8A5A', 5.6) + ink('M158 140h26v10h-8v12h-10v-12h-8Z', '#A9B0B2', 2) + line('M164 134h14M171 134v6', C.ink, 4) + line('M171 48V140', '#7A8286', 5)
    // the settling tank along the left wall
    + path(quad([-330, 0, 372], [-112, 0, 372], [-104, 0, 372], [-104, 0, 490]), C.ink, 'opacity=".25"') + box(-330, -122, 0, 90, 380, 492, '#A8A08E', { top: '#C9C1AE', side: '#7E7666' }) + ink(quad([-320, 90, 390], [-131, 90, 390], [-131, 90, 484], [-320, 90, 484]), '#B79B72', 2.4) + clip(quad([-320, 90, 390], [-131, 90, 390], [-131, 90, 484], [-320, 90, 484]), line('M10 262q40 -6 84 0M90 254q40 -5 70 0M30 268q60 -4 130 1', '#DCC8A0', 2.6)) + line('M' + pts([p(-330, 90, 380), p(-122, 90, 380), p(-122, 90, 492)]), '#5E6A6B', 5) + line('M' + pts([p(-330, 91, 380), p(-122, 91, 380)]), '#C9CED0', 1.6)
    + clip(quad([-330, 0, 380], [-122, 0, 380], [-122, 86, 380], [-330, 86, 380]), grain(0, 278, 208, 130, 60, '#6E6658', { r: 2.2, o: .5 }) + path('M30 278q4 40 -2 66q10 6 12 -4q2 -30 4 -62ZM120 278q2 26 -2 44q8 4 9 -4l5 -40Z', '#D8CDB8', 'opacity=".8"') + hatch(0, 370, 200, 40, 14, '#5E5648', { len: 40, ang: .1, t: 2, o: .5 }))
    // a paddle left in the tank
    + line('M64 262L40 172', C.ink, 9) + line('M64 262L40 172', '#A97E52', 5.6)
    // the heap of old plaster by the door
    + ink('M262 398Q280 376 302 380Q322 372 336 396Q300 408 262 398Z', '#D9C48F', 2.2) + grain(270, 382, 60, 14, 12, '#A98F58', { r: 2, o: .8 })
    // two sacks, one tall, one short
    + ell(150, 496, 112, 13, C.ink, 'opacity=".22"') + sack(106, 490, 82, 96, '#CDB680', 0) + sack(190, 496, 92, 128, '#E4DCC6', 1)
    + cupboard
    // bench, bowl, mug
    + bench[1] + bench[0] + line('M' + pts([p(131, 80, 388), p(131, 0, 388)]) + 'M' + pts([p(201, 80, 388), p(201, 0, 388)]), C.ink, 12) + line('M' + pts([p(131, 80, 388), p(131, 1, 388)]) + 'M' + pts([p(201, 80, 388), p(201, 1, 388)]), '#7A5636', 8)
    + path(quad([140, 87, 400], [190, 87, 398], [196, 87, 436], [150, 87, 440]), '#F4EEDE', 'opacity=".75"') + line('M610 284q2 14 0 22M650 285q3 18 1 30M676 284q0 10 -2 16', '#F4EEDE', 5)
    + ink('M650 232H698Q696 258 682 264H666Q652 258 650 232Z', '#7E4E2C', 2.8) + ell(674, 232, 24, 6.4, '#F1EADB', `stroke="${C.ink}" stroke-width="2.6"`) + line('M656 244q7 6 11 0t11 0t11 0', '#D2A468', 2.4) + ink('M615 246H638L636 268H617Z', '#C9584A', 2.4) + line('M638 250q10 2 0 12', C.ink, 3) + ell(626.5, 246, 11.5, 3, '#F1EADB', `stroke="${C.ink}" stroke-width="2"`)
    // the blue bucket on its brick step
    + box(206, 262, 0, 62, 395, 450, '#A8654A') + rows(p(206, 62, 395), p(262, 62, 395), p(262, 0, 395), p(206, 0, 395), 5, '#6B3422', 1.8) + ink('M712 226H782L773 296Q746 304 721 296Z', '#3F7390', 3) + path('M758 227H781L772 296Q764 299 758 299Z', C.ink, 'opacity=".2"') + ell(747, 226, 35, 9, '#5A8FA8', `stroke="${C.ink}" stroke-width="2.8"`) + ell(747, 227, 28, 6, '#F1EADB') + path('M716 230Q724 232 731 232L733 262Q729 270 726 260L724 246Q720 250 719 242Z', '#F1EADB', `stroke="${C.ink}" stroke-width="1.6"`) + line('M714 236Q704 272 732 288', C.steel, 3) + line('M716 246h60', '#6FA5BC', 2, 'opacity=".7"')
    , 2);
};
out['c-buongkhuon'] = buongkhuon(false);
out['c-buongkhuon-mo'] = buongkhuon(true);

// ---------------- the firewood store: we stand inside and look out at the kiln
setSeed(6101);
out['c-khocui'] = (() => {
  const K = cam(400, 190, 165), { p } = K, w = '#6B4C30';
  const end = (x, y, r) => circ(x, y, r, ['#D2A468', '#C08B52', '#DDB47A', '#B47E48'][Math.floor(R(4))], `stroke="${C.ink}" stroke-width="2"`) + `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * .45)}" fill="none" stroke="#7A5230" stroke-width="1.4"/>`;
  const wood = () => { let s = ink('M344 386V166H612V386Z', '#2E2016', 2.6); for (let r = 0; r < 11; r++) for (let c = 0; c < 13; c++) s += end(355 + c * 20.4 + (r % 2) * 9.6 + R(-1, 1), 376 - r * 19.4, 10); return s; };
  const planks = (x0, x1, y0, y1, n) => { let s = rect(x0, y0, x1 - x0, y1 - y0, w); const W = (x1 - x0) / n; for (let i = 0; i < n; i++) s += rect(x0 + i * W, y0, W, y1 - y0, [w, dim(w, .12), lit(w, .07)][i % 3]); return s + line(range(n + 1).map(i => `M${f1(x0 + i * W)} ${y0}V${y1}`).join(''), '#2A1C12', 3) + line(range(n).filter(i => i % 4 === 1).map(i => `M${f1(x0 + i * W)} ${y0 + 30 + (i % 3) * 30}v${60 + (i % 5) * 16}`).join(''), '#F3D998', 2, 'opacity=".75"'); };
  const door = poly([24, 58], [140, 92], [140, 384], [24, 452]);
  const heap = [[566, 446], [578, 376], [606, 310], [640, 250], [690, 206], [742, 194], [790, 212], [830, 250], [840, 450], [700, 460]], H = curve(heap, 1);
  return wrap(800, 560, planks(-5, 805, 44, 384, 26)
    // outside: morning, and the fire mouth thirty paces away
    + ink('M138 78H344V386H138Z', '#4A3322', 3) + clip('M150 90H332V386H150Z', rect(150, 90, 182, 300, '#F4E3BA') + circ(196, 128, 16, '#F6CF7E') + path('M150 206Q176 178 200 200Q226 172 256 198Q286 176 332 200V260H150Z', '#8FA48A') + path('M150 222H332V390H150Z', '#E8D7B1') + path('M196 390Q214 300 226 232H248Q276 310 316 390Z', '#D3BC8E')
      + '<g transform="translate(4 -34)">' + path('M214 262V236Q232 214 252 236V262ZM246 262V230Q268 204 292 230V262ZM284 262V224Q310 196 340 224V262Z', '#9A5638', `stroke="${C.ink}" stroke-width="2.2"`) + ink('M222 262V248Q232 238 242 248V262Z', '#E07A28', 2) + circ(232, 256, 4, C.glow) + circ(232, 252, 20, '#F7A83E', 'opacity=".28"') + metal([206, 176], [340, 160], [340, 184], [198, 202], 9, '#7E746A', 2.2) + line('M212 200V262', C.dark, 3) + '</g>' + grain(150, 268, 180, 110, 30, '#BFA271', { r: 2, o: .7 }))
    + line('M150 386V90H332V386', C.ink, 3)
    // roof underside
    + metal([-60, -40], [860, -40], [805, 34], [-5, 34], 22, '#5A5550') + ink('M-5 32H805V50H-5Z', '#3E2C1E', 2.6)
    // earth floor and the light that comes in with the door
    + path('M-5 384H805V565H-5Z', '#6E553C') + line('M-5 384H805', C.ink, 2.6) + path('M150 384H332L520 565H120Z', '#F3D998', 'opacity=".42"') + grain(0, 390, 800, 170, 120, '#A98763', { r: 2.2, o: .5 }) + hatch(0, 396, 780, 150, 30, '#3E2B1E', { len: 56, ang: .04, t: 2, o: .5 })
    // spare wood stacked to the roof beam
    + path('M344 386H640L660 400H360Z', C.ink, 'opacity=".3"') + wood() + path('M520 166H612V386H560Z', C.ink, 'opacity=".28"') + bamboo(346, 140, 388, 8, '#8A6E3E') + bamboo(612, 140, 388, 8, '#8A6E3E')
    // the door leaf, hooks, hat, gloves, raincoat
    + ink(door, '#8A6440', 3) + cols([24, 58], [140, 92], [140, 384], [24, 452], 5, '#4A3322', 2.4) + ink(poly([24, 110], [140, 134], [140, 146], [24, 124]), '#5C3D26', 2.2) + ink(poly([24, 390], [140, 340], [140, 352], [24, 406]), '#5C3D26', 2.2) + [[46, 121], [84, 129], [124, 138]].map(([x, y]) => line(`M${x} ${y - 4}v10q0 6 6 4`, '#C9CED0', 3.4)).join('')
    + ell(44, 176, 25, 42, C.ink, 'opacity=".25"') + ink('M42 130Q68 150 66 178Q62 208 44 216Q22 206 20 174Q22 146 42 130Z', '#D9C083', 2.4) + line('M42 132L44 214M42 132Q56 168 58 206M42 132Q30 166 28 200', '#A98B50', 1.8)
    + (d => ink(d, '#3F7A5E', 3) + clip(d, path('M104 130Q132 200 124 352H150V130Z', C.ink, 'opacity=".2"') + line('M84 196Q80 270 82 346M104 190Q110 270 106 350M70 220Q66 290 70 340', '#28523F', 2.4) + line('M76 176Q68 200 70 236M94 200Q92 260 96 300', '#8FC2A2', 2.6, 'opacity=".8"')) + ink('M72 158Q74 134 90 132Q108 134 110 160Q92 172 72 158Z', '#28523F', 2.4) + line('M91 170V346', '#28523F', 2.4) + [196, 232, 268].map(y => circ(95, y, 2.6, '#DCE8D8')).join(''))('M66 162Q90 146 114 164L128 230L118 236L122 350Q92 360 62 344L64 232L52 226Z')
    + ink('M118 146Q116 178 122 182L132 180Q134 160 130 146Z', '#D8CDB4', 2) + line('M121 180v10M126 182v10M131 180v9', '#D8CDB4', 5)
    // two posts and the hammock across the doorway
    + [[136, 60, 404, 13], [424, 60, 404, 13]].map(([x, a, b, W]) => ink(`M${x - W / 2} ${a}H${x + W / 2}V${b}H${x - W / 2}Z`, '#4A3322', 2.6) + line(`M${x - 2} ${a + 8}V${b - 8}`, '#7A5A3C', 2)).join('')
    + '<g transform="translate(0 20)">' + line('M136 176L170 196M424 182L392 200', '#D8C48A', 4) + [0, 5, 10].map(k => line(`M136 ${172 + k}h1M424 ${178 + k}h1`, '#D8C48A', 13)).join('')
    + (d => ink(d, '#3E6E8A', 3) + clip(d, line('M190 212Q276 330 376 214M206 218Q280 300 360 220M176 204Q270 352 388 208', '#28506A', 2.4) + path('M170 196Q276 350 392 200L392 330H170Z', C.ink, 'opacity=".12"') + line('M214 232Q276 280 340 236', '#7FAFC6', 3)))('M170 194Q196 214 214 220Q280 244 350 222Q374 212 392 198Q374 300 282 304Q194 300 170 194Z')
    + line('M170 194Q196 214 214 220Q280 244 350 222Q374 212 392 198', '#A9CBD8', 3) + '</g>'
    // the clay heap under old sacks, black dark behind it
    + path('M590 60H805V440H600Q560 300 590 60Z', '#140E0A', 'opacity=".62"') + ink(H, '#8A6E52', 3) + clip(H, path('M740 180Q770 320 740 470H860V180Z', C.ink, 'opacity=".3"') + hatch(570, 220, 240, 230, 34, '#4A3826', { len: 36, ang: .9, t: 2.4, o: .6 })
      + [['M600 330L646 244L716 200L744 252L700 330L628 372Z', '#B59A6A'], ['M712 200L792 208L838 262V330L760 318L738 252Z', '#A2875A'], ['M640 366L712 322L776 330L770 410L660 420Z', '#BFA574']].map(([d, c]) => ink(d, c, 2.6) + clip(d, line(range(14).map(i => `M590 ${190 + i * 18}l260 26`).join('') + range(16).map(i => `M${590 + i * 17} 180l-24 260`).join(''), dim(c, .3), 1.4, 'opacity=".6"'))).join('')) + ell(610, 444, 24, 9, '#7A5E44', `stroke="${C.ink}" stroke-width="2.4"`) + ell(650, 456, 16, 7, '#8A6E52', `stroke="${C.ink}" stroke-width="2.4"`)
    // spade standing in the clay
    + line('M762 214L726 74', C.ink, 9) + line('M762 214L726 74', '#A97E52', 5.6) + ink('M714 68L736 62L738 74L718 80Z', '#8A6238', 2.2)
    // the wheelbarrow, one wheel, leaning back on its legs
    + ell(560, 514, 130, 11, C.ink, 'opacity=".3"') + line('M596 470L604 512M634 462L648 506', C.ink, 9) + line('M596 470L604 512M634 462L648 506', '#5E6A6B', 5) + circ(476, 484, 30, '#2A2523', `stroke="${C.ink}" stroke-width="3"`) + circ(476, 484, 16, '#9AA3A5', `stroke="${C.ink}" stroke-width="2.4"`) + line('M476 469v30M461 484h30', C.ink, 2.4) + circ(476, 484, 4, C.ink)
    + line('M476 484L592 462L712 414', C.ink, 12) + line('M476 484L592 462L712 414', '#7A8286', 7.6) + line('M690 423L716 412', '#3A3330', 13) + ink('M452 404L650 380L624 456L496 470Z', '#A9B4B8', 3.2) + ink('M452 404L650 380L636 392L468 414Z', '#5E6A6B', 2.4) + clip('M452 404L650 380L624 456L496 470Z', path('M600 380L560 470H650V380Z', C.ink, 'opacity=".16"') + line('M480 424L498 462M506 420L516 460', '#EAF0F0', 5, 'opacity=".9"') + line('M540 416L542 458M578 410L574 454', '#7A8286', 2.2)) + line('M452 404L650 380', '#E3E9EA', 2.6)
    + path('M-5 44H150Q80 200 60 565H-5Z', C.ink, 'opacity=".12"'), 2);
})();

// ---------------- the old potter's room
setSeed(7101);
out['c-phongbay'] = (() => {
  const K = cam(400, 104, 130), { p, quad, box } = K, wall = '#C9A878', Z = 375, fy = 312;
  const L = '#C9A25A';
  const legs = (x, z) => { const a = p(x, 42, z), b = p(x, 0, z); return ink(`M${f1(a[0] - 7)} ${f1(a[1])}H${f1(a[0] + 7)}V${f1(b[1])}H${f1(a[0] - 7)}Z`, L, 2.4) + line(`M${f1(a[0] - 7)} ${f1((a[1] + b[1]) / 2)}h14`, dim(L, .5), 2.4); };
  const pot = (x, y, s, c, lab) => jarS(x, y, s, c) + (lab ? ink(`M${x - 6} ${y - 17}h12v8h-12Z`, '#FBF6E8', 1.6) : '');
  return wrap(800, 560, rect(-5, -5, 810, 325, wall) + range(18).map(i => rect(-5 + i * 45, -5, 45, 320, i % 3 === 1 ? '#D2B386' : i % 3 ? '#C2A06E' : wall)).join('') + line(range(18).map(i => `M${40 + i * 45} -5V312`).join(''), '#8A6A42', 2.6) + line('M22 60v80M110 30v60M286 200v70M466 40v50M556 250v40M736 90v90M690 20v60', '#A8854E', 1.8) + grain(0, 0, 800, 310, 80, '#EBD5A8', { r: 2.2, o: .5 }) + ink('M-5 -5H805V16H-5Z', '#6B4630', 2.6) + ink('M-5 302H805V314H-5Z', '#8A6238', 2.4) + shadeIn('M560 16H805V120H560Z', 560, 16, 240, 100, 22, { o: .35, len: 46, ang: .5 })
    // floor: old clay tiles
    + path('M-5 312H805V565H-5Z', '#B0705084'.slice(0, 7)) + rows([-5, 312], [805, 312], [805, 565], [-5, 565], 6, '#7E4632', 2) + clip('M-5 312H805V565H-5Z', line(range(27).map(i => `M${400 + (i - 13) * 44} 312L${n0(400 + (i - 13) * 96)} 565`).join(''), '#7E4632', 2) + range(14).map(i => path(`M${n0(R(0, 760))} ${n0(R(330, 540))}l50 0l8 26l-54 0Z`, i % 2 ? '#C98A66' : '#94553E', 'opacity=".4"')).join('')) + grain(0, 318, 800, 240, 70, '#E3BE94', { r: 2.2, o: .4 })
    // window, shutters open, sun coming in across the bed
    + ink('M252 40H372V168H252Z', '#6B4630', 3) + clip('M262 50H362V158H262Z', rect(262, 50, 100, 110, '#F7E7C6') + circ(292, 84, 15, '#F6CF7E') + path('M262 128Q286 104 310 124Q336 102 362 122V160H262Z', '#7F9A7A') + palm(340, 152, 62, .5, '#48663F', -8)) + line('M312 50V158M262 104H362', '#6B4630', 6) + ink('M252 40L222 52V182L252 168Z', '#8A6238', 2.6) + ink('M372 40L402 52V182L372 168Z', '#7A5230', 2.6) + line('M230 66v98M240 62v100M382 62v100M392 66v98', '#5C3D26', 2)
    + beam('M262 60H362L470 312L520 560H250L270 312Z', .2)
    // mosquito net tied up in a knot over the bed
    + line('M120 16V34', '#D8C48A', 3) + ink('M108 32Q120 26 132 32Q140 80 150 112Q168 150 164 214Q148 228 132 218Q116 230 100 218Q84 228 72 214Q72 150 92 112Q102 80 108 32Z', '#EFEBDA', 2.4) + line('M112 40Q104 100 92 210M120 36Q118 120 116 216M128 40Q136 110 148 212', '#B9B39E', 2) + line('M92 112Q120 126 150 112', '#C2452C', 4)
    // work clothes on a nail
    + circ(440, 78, 3.4, C.steel, `stroke="${C.ink}" stroke-width="1.6"`) + ink('M420 92Q440 78 460 92L472 150L460 154L458 186Q440 192 424 186L420 154L408 150Z', '#5F6B52', 2.4) + line('M440 88V186', '#3E4836', 2) + [104, 124, 144, 164].map(y => circ(443, y, 2, '#E3D9BE')).join('')
    // bed of bamboo: far legs, the dark underneath and what is kept there, then the frame
    + path(quad([-155, 0, 268], [38, 0, 268], [38, 0, 360], [-155, 0, 360]), '#2A1A12', 'opacity=".62"') + legs(-150, 352) + legs(31, 352)
    + jarS(214, 368, .82, '#6B4630') + path('M204 334l6 6l5 -7l6 8l4 -5v-6h-21Z', '#2A1A12') + jarS(262, 374, .72, '#7E8A6A') + line('M254 352l10 8l-4 8', C.ink, 2.2) + ink('M280 374Q282 352 300 352L304 362L312 356Q318 366 316 376Z', '#8A5F42', 2.2)
    + ink('M374 380L368 350Q388 338 418 344L430 356L428 382Q402 388 374 380Z', '#D8D0BC', 2.4) + line('M378 358h34M380 366h28M381 373h36', '#8E8674', 2) + line('M398 341Q392 362 398 385', '#A98B50', 2.6)
    + ink(quad([-155, 45, 273], [35, 45, 273], [35, 45, 360], [-155, 45, 360]), '#DCC180', 2.8) + clip(quad([-155, 45, 273], [35, 45, 273], [35, 45, 360], [-155, 45, 360]), line(range(30).map(i => `M${60 + i * 15} 292L${142 + i * 11.2} 240`).join(''), '#B59552', 1.8) + line('M70 284H480M90 270H476M110 256H470', '#C2452C', 1.8, 'opacity=".45"') + beam('M330 236H450L480 296H330Z', .5))
    // headboard, pillow leaning on it, blanket folded square
    + (() => { const a = p(-153, 45, 273), b = p(-153, 84, 273), c = p(-153, 84, 360), d = p(-153, 45, 360); return line('M' + pts([a, b, c, d]), C.ink, 11) + line('M' + pts([a, b, c, d]), L, 7) + range(4).map(i => { const t = (i + 1) / 5; return line('M' + pts([lerp(a, d, t), lerp(b, c, t)]), L, 4); }).join(''); })()
    + path('M130 274Q170 282 262 268L268 254L150 250Z', C.ink, 'opacity=".22"') + ink('M126 262Q118 240 134 226Q160 214 214 212Q244 212 252 226Q262 246 250 260Q200 274 146 272Q130 272 126 262Z', '#F4EEDE', 2.8) + line('M140 262Q180 266 240 254M138 234Q134 246 140 256M240 222Q246 236 242 248', '#B9B09A', 2.2) + line('M150 232Q190 224 232 224', '#6F8FA0', 3) + line('M152 240Q190 232 236 232', '#6F8FA0', 2)
    + ink('M352 268L360 244L446 244L456 268V278L352 280Z', '#7F8F6E', 2.6) + line('M356 270L454 268M360 246L446 246M400 245L402 278', '#55633F', 2.2) + line('M368 254h64', '#C9D2B0', 2.4)
    + ink(quad([-155, 38, 273], [35, 38, 273], [35, 45, 273], [-155, 45, 273]), L, 2.8) + line(range(6).map(i => `M${100 + i * 66} 292v14`).join(''), dim(L, .5), 2.4) + legs(-150, 273) + legs(30, 273)
    // shelf of trial pieces on the wall
    + ink('M524 118H716V127H524Z', '#8A6238', 2.4) + line('M544 127l-10 14M698 127l10 14', C.dark, 5) + pot(552, 117, .8, '#7E4E2C', 1) + pot(590, 117, .66, '#5F7F6A', 1) + pot(626, 117, .86, '#A8683E', 1) + pot(664, 117, .7, '#6F8FA0', 1) + pot(696, 117, .74, '#8A5F42', 1)
    // the small table and his tools, each in its own place
    + line('M' + pts([p(52, 66, 356), p(52, 0, 356)]) + 'M' + pts([p(140, 66, 356), p(140, 0, 356)]), dim('#7A5230', .35), 9) + box(46, 146, 66, 71, 300, 362, '#9A6E44') + line('M' + pts([p(51, 66, 302), p(51, 0, 302)]) + 'M' + pts([p(141, 66, 302), p(141, 0, 302)]), C.ink, 13) + line('M' + pts([p(51, 66, 302), p(51, 1, 302)]) + 'M' + pts([p(141, 66, 302), p(141, 1, 302)]), '#7A5230', 9)
    + ink('M512 202H580L588 218H510Z', '#7A5636', 2.4) + range(10).map(i => { const x = 518 + (i % 5) * 13, y = 203 + Math.floor(i / 5) * 7; return path(`M${x} ${y}h9l1 5h-9Z`, ['#7E4E2C', '#5F7F6A', '#C99A3A', '#A8432C', '#E9DFC6'][(i * 2 + Math.floor(i / 5)) % 5], `stroke="${C.ink}" stroke-width="1.2"`); }).join('')
    + ell(626, 214, 32, 8, C.ink, 'opacity=".25"') + ink('M614 212L618 198H634L638 212Z', '#5E6A6B', 2.2) + ink('M594 190V197Q626 210 658 197V190Z', '#6B7678', 2.2) + ell(626, 190, 32, 9, '#A9B4B4', `stroke="${C.ink}" stroke-width="2.6"`) + ell(626, 190, 20, 5.4, 'none', `stroke="#6B7678" stroke-width="1.8"`)
    + line('M668 186L660 152M674 186L674 146M680 186L690 154M671 186L667 158', C.ink, 5) + line('M668 186L660 152M674 186L674 146M680 186L690 154', '#C9A25A', 2.6) + ink('M656 154l4 -14l7 11ZM670 146q-1 -12 4 -16q5 6 4 16ZM686 156l7 -14l3 14Z', '#EFE6D0', 1.8) + ink('M660 184H690L687 210H663Z', '#8E9499', 2.4) + line('M662 192h26', '#C9CED0', 2) + line('M596 220L560 226M640 222L676 219', '#C9CED0', 4) + line('M560 226l-14 2M676 219l12 -1', '#8A6238', 6)
    // stool
    + line('M516 392l-6 40M566 392l8 40', C.dark, 8) + ink('M502 380H578L584 394H496Z', '#9A6E44', 2.6)
    // the trunk
    + path(quad([80, 0, 240], [165, 0, 236], [165, 0, 300], [70, 0, 300]), C.ink, 'opacity=".28"') + box(85, 160, 0, 42, 245, 300, '#7A4E30', { top: '#A87850', side: '#4A2E1C' }) + (() => { const q = (X, Y) => p(X, Y, 245); return line('M' + pts([q(85, 30), q(160, 30)]), C.ink, 3) + ['96', '149'].map(x => ink(poly(q(+x - 2.4, 0), q(+x + 2.4, 0), q(+x + 2.4, 42), q(+x - 2.4, 42)), '#8E9499', 2)).join('') + ink(poly(q(116, 22), q(129, 22), q(129, 34), q(116, 34)), '#C09A45', 2.4) + circ(...q(122.5, 27), 3.4, C.ink) + [[86, 1], [156, 1], [86, 38], [156, 38]].map(([X, Y]) => ink(poly(q(X, Y), q(X + 3, Y), q(X + 3, Y + 3), q(X, Y + 3)), '#8E9499', 1.6)).join('') + line('M' + pts([q(100, 18), q(112, 17)]) + 'M' + pts([q(134, 14), q(146, 15)]) + 'M' + pts([q(102, 8), q(120, 9)]), '#5C3620', 2) + line('M' + pts([p(88, 42, 290), p(154, 42, 290)]), '#D2A878', 2.4); })()
    // a kettle on the stool
    + `<g transform="translate(72 -98)">` + ink('M452 470Q450 456 466 456Q486 458 484 470Q482 478 466 478Q454 478 452 470Z', '#8A8F96', 2.4) + ink('M456 456q12 -14 24 0M484 464l14 -10l4 5l-14 12', '#8A8F96', 2.4) + line('M456 456q12 -16 24 0', C.ink, 4) + '</g>', 2);
})();

// ---------------- the workshop's office
setSeed(8101);
out['c-phonggiay'] = (() => {
  const K = cam(400, 160, 132), { p, quad, box } = K, W = '#E4D3AC', wd = '#9A6A3E';
  const knob = (x, y) => ell(x, y, 11, 4.4, '#C9A25A', `stroke="${C.ink}" stroke-width="2"`);
  const drawer = (x0, y0, x1, y1) => ink(poly([x0, y0], [x1, y0], [x1, y1], [x0, y1]), lit(wd, .1), 2.4) + line(`M${x0 + 5} ${y1 - 5}V${y0 + 5}H${x1 - 5}`, lit(wd, .42), 1.8) + line(`M${x1 - 5} ${y0 + 5}V${y1 - 5}H${x0 + 5}`, dim(wd, .32), 1.8) + line(`M${x0 + 16} ${(y0 + y1) / 2 + 7}q${(x1 - x0) * .2} -4 ${(x1 - x0) * .34} 1`, dim(wd, .25), 1.6) + knob((x0 + x1) / 2, (y0 + y1) / 2);
  const ledger = (x, y, w, h, c) => ink(poly([x, y], [x + w, y], [x + w + 16, y - 15], [x + 18, y - 15]), lit(c, .28), 2.4) + ink(poly([x + w, y], [x + w + 16, y - 15], [x + w + 16, y - 15 + h], [x + w, y + h]), '#F1E8D0', 2.2) + line(`M${x + w + 3} ${y + h * .4}l11 -12M${x + w + 3} ${y + h * .7}l11 -12`, '#B9AE90', 1.6) + ink(poly([x, y], [x + w, y], [x + w, y + h], [x, y + h]), c, 2.4) + ink(poly([x + w * .28, y + 4], [x + w * .72, y + 4], [x + w * .72, y + h - 4], [x + w * .28, y + h - 4]), '#FBF6E8', 1.6) + line(`M${x + w * .34} ${y + h / 2}h${w * .3}`, '#4A5A78', 2);
  return wrap(800, 560,
    // limewashed wall, painted green below as in every office of the time
    rect(-5, -5, 810, 370, W) + grain(0, 0, 800, 230, 100, '#CDB988', { r: 2.4, o: .55 }) + rect(-5, 226, 810, 136, '#7F9A7E') + line('M-5 226H805', '#4F6A52', 4) + hatch(0, 236, 800, 110, 30, '#5F7F62', { len: 50, ang: .04, t: 2, o: .5 }) + path('M480 -5L805 -5V120Q640 90 480 -5Z', C.ink, 'opacity=".08"') + ink('M-5 -5H805V16H-5Z', '#6B4630', 2.6) + ink('M-5 346H805V360H-5Z', '#6B4630', 2.4) + line('M430 16q10 20 2 40l10 16M756 226l-8 -22l6 -16', '#A8935F', 2)
    // floor
    + path('M-5 358H805V565H-5Z', '#B9694C') + rows([-5, 358], [805, 358], [805, 565], [-5, 565], 5, '#7E3A28', 2) + clip('M-5 358H805V565H-5Z', line(range(25).map(i => `M${400 + (i - 12) * 48} 358L${n0(400 + (i - 12) * 100)} 565`).join(''), '#7E3A28', 2) + range(14).map(i => path(`M${n0(R(0, 760))} ${n0(R(368, 540))}l54 0l8 28l-58 0Z`, i % 2 ? '#CE8363' : '#9E4A33', 'opacity=".4"')).join('')) + beam('M150 400L380 400L560 565H230Z', .24)
    // barred window with a half curtain
    + ink('M44 42H164V186H44Z', '#6B4630', 3) + clip('M54 52H154V176H54Z', rect(54, 52, 100, 126, '#F7E7C6') + circ(84, 88, 15, '#F6CF7E') + path('M54 142Q80 116 104 138Q130 114 154 134V178H54Z', '#7F9A7A') + palm(138, 172, 76, .56, '#48663F', -10)) + line('M79 52V176M104 52V176M129 52V176', '#4A5052', 4.4) + line('M50 62H158', '#C9A25A', 4) + ink('M50 62Q48 110 60 126Q72 112 78 122Q84 96 80 62Z', '#C9584A', 2.2) + ink('M158 62Q160 110 148 126Q136 112 130 122Q124 96 128 62Z', '#C9584A', 2.2) + line('M60 66v48M70 66v44M138 66v44M148 66v48', '#8E3428', 2) + ink('M38 184H170V194H38Z', '#8A6238', 2.4)
    // tear-off calendar, licence in its frame, clock
    + circ(361, 62, 3, C.steel) + ink('M326 66H396V168H326Z', '#C2452C', 2.4) + ink('M332 90H390V160H332Z', '#FBF6E8', 2) + kit.txt(344, 138, '21', 34, '#B2301C', 'font-weight="bold"') + line('M340 150h42M346 100h30', '#8E8062', 2.4) + path('M332 160l58 0l-3 6l-52 0Z', '#D8CDB4') + kit.txt(342, 84, '2007', 16, '#FBF6E8', 'font-weight="bold"')
    + ink('M222 62H304V126H222Z', '#8A6238', 2.6) + ink('M230 70H296V118H230Z', '#F4EBD2', 1.8) + line('M242 82h42M238 92h50M238 100h50M238 108h24', '#8E8062', 2) + circ(280, 108, 6, '#C2452C', 'opacity=".85"')
    + circ(462, 92, 27, '#6B4630', `stroke="${C.ink}" stroke-width="2.8"`) + circ(462, 92, 21, '#FBF6E8', `stroke="${C.ink}" stroke-width="1.8"`) + line(range(12).map(i => { const a = i * .5236; return `M${f1(462 + 17 * Math.cos(a))} ${f1(92 + 17 * Math.sin(a))}L${f1(462 + 19.5 * Math.cos(a))} ${f1(92 + 19.5 * Math.sin(a))}`; }).join(''), C.ink, 2) + line('M462 92L452 84M462 92L470 78', C.ink, 3)
    // the photograph: the old master of the kiln beside the great jar
    + path('M530 90H694V216H530Z', C.ink, 'opacity=".25" transform="translate(5 6)"') + ink('M526 84H692V212H526Z', '#5C3D26', 3) + ink('M536 94H682V202H536Z', '#C9C4B2', 2) + clip('M536 94H682V202H536Z', rect(536, 94, 146, 60, '#DAD5C4') + path('M536 150Q560 116 590 126Q620 104 650 118Q672 110 690 124V170H536Z', '#A29D8C') + path('M536 164H690V204H536Z', '#B5B09E') + line('M600 104h40M548 108h28', '#EFEBDC', 3)
      + path('M548 204Q548 164 556 154Q564 148 578 148Q592 148 598 156L632 128L640 136L606 172L606 204Z', '#4A463E', `stroke="${C.ink}" stroke-width="2"`) + circ(578, 131, 13, '#9A9484', `stroke="${C.ink}" stroke-width="2"`) + path('M564 128Q566 112 580 114Q594 116 592 128Q580 120 564 128Z', '#2E2A25') + circ(636, 131, 5, '#9A9484', `stroke="${C.ink}" stroke-width="1.6"`)
      + path('M632 204Q614 172 630 148L634 136H670L674 148Q690 172 674 204Z', '#6E685A', `stroke="${C.ink}" stroke-width="2.4"`) + ell(652, 136, 18, 4.6, '#8E8878', `stroke="${C.ink}" stroke-width="2"`) + line('M626 166q13 8 26 0t28 0M628 176q12 8 24 0t28 0', '#A29D8C', 2.2)) + line('M609 84L604 66L609 60L614 66Z', '#8A6238', 2.2)
    // desk: far edge, top, two sides of drawers
    + path(quad([-172, 0, 272], [46, 0, 272], [46, 0, 350], [-172, 0, 350]), '#3A1E14', 'opacity=".5"') + rect(186, 330, 250, 60, '#3E2A1C') + line('M432 318V398', '#5C3D26', 14)
    + ink(quad([-172, 78, 276], [36, 78, 276], [36, 78, 348], [-172, 78, 348]), lit(wd, .24), 2.8) + clip(quad([-172, 78, 276], [36, 78, 276], [36, 78, 348], [-172, 78, 348]), hatch(40, 254, 420, 24, 18, dim(wd, .1), { len: 70, ang: 0, t: 1.4, o: .7 }) + beam('M160 250H300L330 280H150Z', .5)) + ink('M26 277H478V288H26Z', wd, 2.8)
    + ink('M36 288H188V442H36Z', dim(wd, .12), 2.8) + drawer(46, 294, 178, 326) + drawer(46, 330, 178, 362) + drawer(46, 368, 178, 434) + ink('M188 288H468V338H188Z', dim(wd, .12), 2.6) + drawer(200, 294, 456, 332) + ink('M452 338H468V442H452Z', wd, 2.6) + circ(424, 312, 3.6, C.ink)
    // three thick books wrapped in cement paper
    + path('M136 278H290L300 262H150Z', C.ink, 'opacity=".25"') + ledger(140, 252, 128, 24, '#B09A70') + ledger(146, 226, 124, 23, '#BCA780') + ledger(138, 201, 126, 22, '#A8936A')
    // on the desk: papers under a bowl, abacus, pens, tea
    + ink('M316 268L388 266L394 276L312 277Z', '#FBF6E8', 2) + line('M324 270h54M322 273h50', '#8E8062', 1.6) + ink('M334 252H368Q366 266 356 268H346Q336 266 334 252Z', '#7E4E2C', 2.4) + ell(351, 252, 17, 4.4, '#4A2E1C', `stroke="${C.ink}" stroke-width="2"`)
    + ink('M404 236H426L424 272H406Z', '#5F7F86', 2.4) + line('M409 238L404 206M415 238L416 200M421 238L428 210', C.ink, 5.4) + line('M409 238L404 206', '#C9A25A', 3) + line('M415 238L416 200', '#3E6B55', 3) + line('M421 238L428 210', '#C2452C', 3) + ink('M438 256H456L454 273H440Z', '#EFE6D0', 2.2) + ell(447, 256, 9, 2.8, '#8A5F3A', `stroke="${C.ink}" stroke-width="1.8"`)
    // filing cabinet, the fan on it
    + path(quad([106, 0, 312], [196, 0, 308], [196, 0, 390], [100, 0, 390]), '#3A1E14', 'opacity=".4"') + box(112, 192, 0, 88, 320, 392, '#6F8076', { top: '#A5B5A8', side: '#46564C' }) + (() => { const q = (X, Y) => p(X, Y, 320); return range(3).map(i => { const a = 4 + i * 28, b = a + 25; return ink(poly(q(116, a), q(188, a), q(188, b), q(116, b)), '#85978B', 2.4) + ink(poly(q(142, b - 11), q(162, b - 11), q(162, b - 4), q(142, b - 4)), '#FBF6E8', 1.8) + line('M' + pts([q(145, a + 8), q(159, a + 8)]), '#2E3A34', 5) + line('M' + pts([q(118, b - 2), q(186, b - 2)]), '#B9C8BC', 1.8); }).join(''); })()
    + ink('M702 240H756L750 230H708Z', '#4F6A70', 2.4) + ink('M724 232V214H734V232Z', '#4F6A70', 2.2) + circ(729, 190, 31, '#E3E0CE', `stroke="${C.ink}" stroke-width="3"`) + range(3).map(i => { const a = i * 2.094 - .5, x = 729 + 25 * Math.cos(a), y = 190 + 25 * Math.sin(a), x2 = 729 + 23 * Math.cos(a + 1.15), y2 = 190 + 23 * Math.sin(a + 1.15); return path(`M729 190Q${f1(x + 4 * Math.cos(a - .5))} ${f1(y + 4 * Math.sin(a - .5))} ${f1(x)} ${f1(y)}Q${f1((x + x2) / 2 + 8 * Math.cos(a + .6))} ${f1((y + y2) / 2 + 8 * Math.sin(a + .6))} ${f1(x2)} ${f1(y2)}Z`, '#6F9AA5', `stroke="${C.ink}" stroke-width="1.8"`); }).join('') + line(range(10).map(i => { const a = i * .628; return `M${f1(729 + 9 * Math.cos(a))} ${f1(190 + 9 * Math.sin(a))}L${f1(729 + 30 * Math.cos(a))} ${f1(190 + 30 * Math.sin(a))}`; }).join(''), '#4A5052', 1.5) + circ(729, 190, 20, 'none', 'stroke="#4A5052" stroke-width="1.5"') + circ(729, 190, 7, '#C2452C', `stroke="${C.ink}" stroke-width="2"`)
    + ink('M628 236L632 214H676L680 236Z', '#C9B07C', 2.2) + line('M632 214l6 -7h40l-2 7M640 224h28', '#7A6234', 2.4)
    // the chair, pushed back
    + ell(532, 494, 62, 9, C.ink, 'opacity=".25"') + line('M494 420L488 492M572 420L580 490M508 406V452M560 404V450', C.ink, 11) + line('M494 420L488 492M572 420L580 490M508 406V452M560 404V450', '#7A5230', 7) + line('M502 408L496 306M564 408L572 306', C.ink, 12) + line('M502 408L496 306M564 408L572 306', '#8A6238', 8) + ink('M492 304Q534 290 576 304L575 326Q534 314 494 326Z', '#A07444', 2.8) + ink('M497 344Q534 334 572 344L571 358Q534 348 498 358Z', '#A07444', 2.4) + ink('M494 400H572L586 420Q534 432 482 420Z', '#B08350', 2.8) + line('M500 412Q534 420 568 412', '#D2A878', 2.2)
    + [[214, 470, -14], [330, 500, 18]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${ink(`M${x} ${y}h38l6 14h-40Z`, '#FBF6E8', 2) + line(`M${x + 7} ${y + 5}h24M${x + 9} ${y + 9}h20`, '#A8996E', 1.5)}</g>`).join(''), 2);
})();

// ---------------- PORTRAITS 360x440, nine people, six moods each
// Every head has its own skull: top, temple, cheek, jaw, chin. Light falls from the upper left on all of them.
const FACE = {
  binh: { op: .86, bi: 0, bo: 0, bw: 1, gx: 0, gy: 0, tilt: 0, dy: 0 },
  canh: { op: .52, bi: 6, bo: -1, bw: 1.12, gx: 6, gy: 0, tilt: -3, dy: 0 },
  dong: { op: 1.36, bi: -13, bo: -1, bw: .95, gx: -2, gy: 1, tilt: -2, dy: -4, sweat: 1, pale: 1, sh: -7 },
  vo: { op: .5, bi: -14, bo: 7, bw: .9, gx: -1, gy: 5, tilt: 5, dy: 8, wet: 1, sh: 6 },
  gan: { op: .92, bi: 14, bo: -8, bw: 1.4, gx: 0, gy: 0, tilt: -4, dy: 4, flush: 1, k: 1.06 },
  guc: { op: 0, bi: -13, bo: 8, bw: .9, gx: 0, gy: 0, tilt: 9, dy: 26, tear: 1, bow: 13, sh: 12 },
};
const MOOD_N = Object.keys(FACE);
const portrait = (o, mood) => {
  setSeed(o.s * 101 + MOOD_N.indexOf(mood) * 17 + 3);
  const m = { ...FACE[mood], ...((o.m || {})[mood] || {}) }, cx = 180, sk = o.skin, sd = o.sh || dim(sk, .36), crease = mix(sk, '#5A2A16', .62), bow = m.bow || 0;
  const { top, fw, cw, jw, jy, kw, ch } = o.head, ey = (o.ey || 196) + bow, ex = o.ex || 37, my = ey + (o.mouthY || 76) - bow * .7;
  const half = [[fw * .6, top + 7], [fw * .96, top + 44], [cw * .99, 168], [cw, 206], [(cw + jw) / 2 + 3, (206 + jy) / 2 + 4], [jw, jy], [(jw + kw) / 2 + 2, (jy + ch) / 2 + 8], [kw * .8, ch - 3]];
  const sym = [[0, top], ...half, [0, ch], ...half.map(([x, y]) => [-x, y]).reverse()].map(([x, y]) => [cx + x, y]), head = curve(sym, 1);
  // the eye: s = -1 for the one on our left. inner corner towards the nose
  const eye = s => { const e = o.eye || {}, x = cx + s * ex, w = e.w || 21, h = (e.h || 12) * m.op, sl = e.slant || 0, ix = x - s * w, oxx = x + s * w, iy = ey + 2, oy = ey - sl;
    const bag = o.age > .4 || m.wet || e.puffy ? line(`M${ix + s * 3} ${ey + 14}Q${x} ${ey + 22 + (e.puffy ? 3 : 0)} ${oxx - s * 2} ${ey + 11 - sl}`, crease, 2.2, `opacity="${e.puffy ? .75 : .5}"`) : '';
    const crow = o.age > .5 ? line(`M${oxx + s * 5} ${oy - 1}l${s * 11} -6M${oxx + s * 5} ${oy + 5}l${s * 12} 2${o.age > .8 ? `M${oxx + s * 4} ${oy + 10}l${s * 9} 7` : ''}`, crease, 2, 'opacity=".6"') : '';
    if (m.op < .1) return ell(x, ey + 1, w + 3, 12, sd, 'opacity=".3"') + line(`M${ix} ${ey + 1}Q${x} ${ey + 14} ${oxx} ${ey + 2}`, C.ink, 5.4) + line(`M${ix + s * 10} ${ey + 9}l-1 6M${x + s * 3} ${ey + 11}l0 7M${oxx - s * 7} ${ey + 8}l${s * 4} 6`, C.ink, 2.6) + line(`M${ix} ${ey - 9}Q${x} ${ey - 5} ${oxx} ${ey - 8}`, crease, 2.2, 'opacity=".6"') + bag + crow;
    const up = `Q${f1(x - s * 4)} ${f1(ey - h * 1.55)} ${oxx} ${oy}`, ball = `M${ix} ${iy}${up}Q${x} ${f1(ey + h * .95 + 3)} ${ix} ${iy}Z`, r = o.eye && o.eye.r || 9.4;
    return ell(x, ey - 6, w + 4, 15, sd, 'opacity=".2"') + path(ball, e.red ? '#F3D9C6' : '#F8F1E2') + clip(ball, circ(x + m.gx, ey - h * .12 + m.gy, mood === 'dong' ? r * .86 : r, '#2E1B10') + circ(x + m.gx - 3, ey - h * .12 + m.gy - 3.4, 2.5, '#FFFDF4') + path(`M${ix} ${iy}${up}L${oxx} ${f1(oy + 4)}Q${f1(x - s * 4)} ${f1(ey - h * 1.55 + 7)} ${ix} ${iy + 4}Z`, C.ink, 'opacity=".28"') + (m.wet ? path(`M${ix} ${iy}Q${x} ${f1(ey + h * .95 + 3)} ${oxx} ${oy}L${oxx} ${oy + 12}H${ix}Z`, '#DCEBEE', 'opacity=".95" transform="translate(0 2)"') : ''))
      + line(`M${ix} ${iy}${up}`, C.ink, o.lash ? 5.6 : 5) + (o.lash ? line(`M${oxx - s * 2} ${oy - 1}l${s * 7} -4`, C.ink, 3.6) : line(`M${oxx - s} ${oy}l${s * 5} 1`, C.ink, 3.6)) + line(`M${ix + s * 4} ${f1(ey + h * .4 + 3)}Q${x} ${f1(ey + h * .95 + 4)} ${oxx - s * 2} ${oy + 3}`, crease, 2.2)
      + (e.fold === 0 ? '' : line(`M${ix + s * 2} ${f1(ey - h * .9 - 5)}Q${x} ${f1(ey - h * 1.2 - 8)} ${oxx + s * 3} ${f1(oy - 6 - (e.hood || 0))}`, crease, 2.4, 'opacity=".7"')) + bag + crow; };
  const brow = s => { const b = o.brow || {}, x = cx + s * ex, w = b.w || 25, t = (b.t || 8) * m.bw, y = ey - 30 - (b.up || 0), a = [x - s * w * .92, y + m.bi + 1], z = [x + s * (w + 3), y + m.bo + (b.drop || 3)], c = [x + s * 3, y - 7 + (m.bi + m.bo) * .32];
    return path(`M${f1(a[0])} ${f1(a[1] - t * .5)}Q${f1(c[0])} ${f1(c[1] - t * .55)} ${f1(z[0])} ${f1(z[1])}Q${f1(c[0])} ${f1(c[1] + t * .62)} ${f1(a[0])} ${f1(a[1] + t * .55)}Z`, b.c || o.hair, `stroke="${b.c || o.hair}" stroke-width="1.6" stroke-linejoin="round"`) + (b.bushy ? line(range(5).map(i => { const q = lerp(a, z, i / 5); return `M${f1(q[0])} ${f1(q[1] + 1)}l${s * 5} -${7 - i * .6}`; }).join(''), b.c, 3) : ''); };
  const N = { w: 15, l: 48, ...(o.nose || {}) }, ny = ey + N.l - bow * .5, fl = mood === 'gan' ? 3 : 0;
  const nose = path(`M${cx + 3} ${ey - 4}Q${cx + 8} ${ey + 20} ${cx + N.w + fl} ${ny - 6}Q${cx + N.w + 3} ${ny + 5} ${cx + 2} ${ny + 5}Q${cx + 9} ${ny - 10} ${cx + 3} ${ey - 4}Z`, sd, 'opacity=".5"')
    + (N.hook ? line(`M${cx + 5} ${ey + 2}Q${cx + 14} ${ey + 14} ${cx + 9} ${ny - 16}`, crease, 3) : line(`M${cx + 5} ${ey + 8}Q${cx + 7} ${ey + 20} ${cx + 10} ${ny - 14}`, crease, 2.6, 'opacity=".8"'))
    + line(`M${cx - N.w - fl} ${ny - 7}Q${cx - N.w - 4 - fl} ${ny + 3} ${cx - N.w * .5} ${ny + 3}Q${cx} ${ny + (N.drop || 8)} ${cx + N.w * .5} ${ny + 3}Q${cx + N.w + 4 + fl} ${ny + 3} ${cx + N.w + fl} ${ny - 7}`, crease, 3.6) + path(`M${cx - 9} ${ny}q-4 -4 -${4 + fl} 1q3 3 ${4 + fl} -1ZM${cx + 9} ${ny}q4 -4 ${4 + fl} 1q-3 3 -${4 + fl} -1Z`, '#4A2415') + line(`M${cx - 6} ${ny - 13}q3 -4 7 -3`, lit(sk, .55), 3, 'opacity=".9"');
  // mouths, each with the whole lower face behind it
  const mw = o.mouth && o.mouth.w || 26, lc = o.lip || mix(sk, '#9A3F34', .5), lt = o.mouth && o.mouth.t || 6;
  const lips = (a, b, k) => path(`M${cx - mw} ${my + a}Q${cx - 9} ${my - lt + b} ${cx} ${my - lt * .5 + b}Q${cx + 9} ${my - lt + b} ${cx + mw} ${my + a}Q${cx} ${my + lt * 1.7 + k} ${cx - mw} ${my + a}Z`, lc, 'opacity=".85"');
  const fold = (k = 1, op = .3 + o.age * .5) => line(`M${cx - N.w - 9} ${ny + 2}Q${cx - mw - 10 * k} ${my - 10} ${cx - mw - 8 * k} ${my + 9}M${cx + N.w + 9} ${ny + 2}Q${cx + mw + 10 * k} ${my - 10} ${cx + mw + 8 * k} ${my + 9}`, crease, 2.8, `opacity="${f1(Math.min(.95, op))}"`);
  const chinLine = line(`M${cx - 13} ${my + 21}Q${cx} ${my + 26} ${cx + 13} ${my + 21}`, crease, 2.6, 'opacity=".6"');
  const MOUTH = {
    binh: () => fold(1, .1 + o.age * .55) + lips(0, 0, 2) + line(`M${cx - mw - 1} ${my + (o.smile ? -3 : 0)}Q${cx - 8} ${my + 3} ${cx} ${my + 1.5}Q${cx + 8} ${my + 3} ${cx + mw + 1} ${my - (o.smile ? 4 : 1)}`, '#5A1F16', 3.8) + chinLine,
    canh: () => fold(1.1, .45 + o.age * .4) + path(`M${cx - mw + 3} ${my + 1}Q${cx} ${my - 5} ${cx + mw - 3} ${my - 1}Q${cx} ${my + 7} ${cx - mw + 3} ${my + 1}Z`, lc, 'opacity=".7"') + line(`M${cx - mw + 1} ${my + 3}Q${cx} ${my - 1} ${cx + mw - 1} ${my + 1}`, '#4A1810', 4.8) + line(`M${cx - mw - 3} ${my - 3}q-3 6 1 11M${cx + mw + 3} ${my - 5}q3 6 -1 11`, crease, 3) + line(`M${cx - 15} ${my + 17}Q${cx} ${my + 12} ${cx + 15} ${my + 16}`, crease, 3, 'opacity=".75"'),
    dong: () => fold(1.1, .4 + o.age * .4) + ink(`M${cx - mw * .62} ${my + 3}Q${cx - 6} ${my - 11} ${cx} ${my - 9}Q${cx + 6} ${my - 11} ${cx + mw * .62} ${my + 3}Q${cx + mw * .5} ${my + 21} ${cx} ${my + 22}Q${cx - mw * .5} ${my + 21} ${cx - mw * .62} ${my + 3}Z`, '#4A120C', 3.4) + path(`M${cx - mw * .42} ${my - 2}Q${cx} ${my - 8} ${cx + mw * .42} ${my - 2}L${cx + mw * .38} ${my + 3}Q${cx} ${my} ${cx - mw * .38} ${my + 3}Z`, '#F4EBDA') + line(`M${cx - mw * .4} ${my + 21}Q${cx} ${my + 27} ${cx + mw * .4} ${my + 21}`, lc, 4.4),
    vo: () => fold(1.2, .6 + o.age * .35) + ink(`M${cx - mw * .74} ${my + 9}Q${cx - 8} ${my - 7} ${cx + 1} ${my - 4}Q${cx + 12} ${my - 7} ${cx + mw * .78} ${my + 6}Q${cx + 8} ${my + 14} ${cx} ${my + 13}Q${cx - 10} ${my + 15} ${cx - mw * .74} ${my + 9}Z`, '#5A1A12', 3.2) + path(`M${cx - 11} ${my - 1}Q${cx} ${my - 4} ${cx + 12} ${my - 2}L${cx + 10} ${my + 3}H${cx - 9}Z`, '#F4EBDA') + line(`M${cx - mw * .4} ${my + 18}Q${cx} ${my + 22} ${cx + mw * .4} ${my + 17}`, lc, 4.4) + line(`M${cx - mw - 2} ${my + 8}l-5 8M${cx + mw + 2} ${my + 6}l5 8M${cx - 11} ${my + 28}q5 -4 10 0t11 0`, crease, 2.8),
    gan: () => fold(1.5, .9) + ink(`M${cx - mw - 3} ${my + 1}Q${cx - mw * .5} ${my - 14} ${cx} ${my - 10}Q${cx + mw * .5} ${my - 14} ${cx + mw + 3} ${my}Q${cx + mw} ${my + 27} ${cx} ${my + 28}Q${cx - mw} ${my + 27} ${cx - mw - 3} ${my + 1}Z`, '#3E0E0A', 4) + path(`M${cx - mw + 2} ${my - 1}Q${cx - mw * .5} ${my - 9} ${cx} ${my - 6}Q${cx + mw * .5} ${my - 9} ${cx + mw - 2} ${my - 2}L${cx + mw - 5} ${my + 5}Q${cx} ${my + 1} ${cx - mw + 5} ${my + 6}Z`, '#F8F0E0') + line(`M${cx - 13} ${my - 6}v8M${cx} ${my - 5}v7M${cx + 13} ${my - 7}v9`, '#B39C80', 1.8) + path(`M${cx - mw + 8} ${my + 21}Q${cx} ${my + 15} ${cx + mw - 8} ${my + 20}Q${cx} ${my + 27} ${cx - mw + 8} ${my + 21}Z`, '#E9DDC8') + line(`M${cx - 15} ${my + 36}Q${cx} ${my + 31} ${cx + 15} ${my + 35}`, crease, 3.4),
    guc: () => fold(1.1, .7 + o.age * .3) + lips(8, 2, 5) + line(`M${cx - mw + 1} ${my + 11}Q${cx} ${my - 4} ${cx + mw - 1} ${my + 10}`, '#4A1810', 4.6) + line(`M${cx - mw} ${my + 13}l-4 6M${cx + mw} ${my + 12}l4 6M${cx - 13} ${my + 21}q6 -5 13 0t13 0`, crease, 2.8),
  };
  const ages = (o.age > .3 ? line(`M${cx - 40} ${top + 62 + bow}Q${cx} ${top + 54 + bow} ${cx + 40} ${top + 62 + bow}${o.age > .6 ? `M${cx - 35} ${top + 76 + bow}Q${cx} ${top + 69 + bow} ${cx + 35} ${top + 76 + bow}` : ''}`, crease, 2.4, `opacity="${f1(.25 + o.age * .4)}"`) : '') + (o.hollow ? path(`M${cx - cw + 6} 222Q${cx - cw * .62} 238 ${cx - jw * .62} ${jy + 6}Q${cx - jw * .98} ${jy - 4} ${cx - cw + 6} 222Z`, sd, 'opacity=".4"') + line(`M${cx - cw + 12} ${224 + bow}Q${cx - cw * .66} ${236 + bow} ${cx - cw * .56} ${256 + bow}M${cx + cw - 12} ${224 + bow}Q${cx + cw * .66} ${236 + bow} ${cx + cw * .56} ${256 + bow}`, crease, 2.8, 'opacity=".7"') : '');
  const angry = m.bi > 10 ? line(`M${cx - 7} ${ey - 32}l3 17M${cx + 8} ${ey - 33}l-3 17M${cx - 1} ${ey - 40}v10`, crease, 3.2) + (m.flush ? line(`M${cx + fw * .62} ${top + 58}q8 9 3 18q9 7 4 19`, mix(sk, '#8A1E14', .6), 3.4) : '') : (m.bi < -10 ? line(`M${cx - 13} ${ey - 47}Q${cx} ${ey - 55} ${cx + 13} ${ey - 47}M${cx - 9} ${ey - 38}Q${cx} ${ey - 44} ${cx + 9} ${ey - 38}`, crease, 2.6, 'opacity=".7"') : '');
  const fk = m.flush || 0, RED = '#C2321E', body = o.body ? o.body(m, mood) : '', nk = o.neck || 38, hy = m.dy || 0, sy = m.sh || 0;
  const neck = `M${cx - nk} 250L${cx - nk - 2} ${318 + sy}Q${cx - nk - 8} ${340 + sy} ${cx - nk - 30} ${352 + sy}L${cx} ${410 + sy}L${cx + nk + 30} ${352 + sy}Q${cx + nk + 8} ${340 + sy} ${cx + nk + 2} ${318 + sy}L${cx + nk} 250Z`;
  const ew = o.ear || 14, ear = s => { const x = cx + s * (cw + ew * .42); return ink(`M${x - s * ew * .5} 184Q${x + s * ew * .4} 172 ${x + s * ew} 188Q${x + s * ew * 1.05} 210 ${x + s * ew * .3} 228Q${x - s * ew * .2} 232 ${x - s * ew * .6} 224Z`, fk ? mix(sk, RED, .4 * fk) : s < 0 ? sk : mix(sk, sd, .4), 3) + line(`M${x + s * ew * .1} 190Q${x + s * ew * .7} 194 ${x + s * ew * .3} 212`, crease, 2.4); };
  const face = path(head, m.pale ? mix(sk, '#E9E2CE', .3) : sk) + clip(head,
      path(`M${cx - cw - 12} 150Q${cx - cw * .5} ${top - 6} ${cx - 4} ${top + 26}Q${cx - 18} ${ey} ${cx - 44} ${ey + 46}Q${cx - 66} ${ey + 34} ${cx - cw - 12} ${ey - 20}Z`, lit(sk, .55), 'opacity=".5"')
      + (fk ? rect(60, 40, 240, 300, RED, `opacity="${(.36 * fk).toFixed(2)}"`) + [-1, 1].map(s => line(range(7).map(i => `M${cx + s * (ex + 8) - 24 + (i % 2) * 4} ${ey + 22 + i * 6}q22 -7 ${42 - Math.abs(i - 3) * 4} -3`).join(''), RED, 3.4, `opacity="${(.5 * fk).toFixed(2)}"`)).join('') : (o.blush ? ell(cx - ex - 8, ey + 38, 24, 15, '#C9553E', `opacity="${o.blush}"`) + ell(cx + ex + 8, ey + 38, 24, 15, '#C9553E', `opacity="${o.blush}"`) : ''))
      + path(`M${cx + 14} ${top - 10}Q${cx + cw * .8} ${top + 40} ${cx + cw * .6} 206Q${cx + cw * .5} 246 ${cx + jw * .56} ${jy + 8}Q${cx + 18} ${ch - 4} ${cx - 16} ${ch + 12}H${cx + cw + 20}V${top - 10}Z`, sd, 'opacity=".34"') + hatch(cx + cw * .62, 160, cw * .4, ch - 176, 13, sd, { len: 30, ang: .9, t: 2.4, o: .7 }) + hatch(cx - 8, ch - 30, jw, 24, 8, sd, { len: 26, ang: -.3, t: 2.2, o: .7 })
      + path(`M${cx - 15} ${my + 12}Q${cx} ${my + 18} ${cx + 15} ${my + 12}Q${cx} ${my + 21} ${cx - 15} ${my + 12}Z`, sd, 'opacity=".6"') + (o.skinIn ? o.skinIn({ cx, ey, my, crease, sd }) : ''))
    + ages + eye(-1) + eye(1) + angry + nose + MOUTH[mood]() + brow(-1) + brow(1)
    + (m.sweat ? [[cx - fw + 12, top + 66], [cx + fw - 16, top + 80], [cx + fw + 2, top + 118], [cx - cw + 14, 232]].map(([x, y]) => path(`M${x} ${y}q9 13 0 21q-9 -8 0 -21Z`, '#DDEEF2', `stroke="#5A7F8A" stroke-width="2"`)).join('') : '')
    + (m.tear ? [-1, 1].map(s => path(`M${cx + s * (ex - 5)} ${ey + 11}Q${cx + s * (ex + 1)} ${ey + 34} ${cx + s * (ex + 3)} ${ey + 58}Q${cx + s * (ex + 9)} ${ey + 66} ${cx + s * (ex + 11)} ${ey + 56}Q${cx + s * (ex + 9)} ${ey + 30} ${cx + s * (ex + 6)} ${ey + 11}Z`, '#DDEEF2', 'stroke="#5A7F8A" stroke-width="1.8"')).join('') : '')
    + (m.wet ? path(`M${cx - ex + 6} ${ey + 12}q8 16 1 27q-9 -8 -1 -27Z`, '#DDEEF2', 'stroke="#5A7F8A" stroke-width="1.8"') : '')
    + line(head, C.ink, 4);
  const q = { cx, ey, my, top, fw, cw, m, mood, bow, crease };
  return wrap(360, 440, rect(-5, -5, 370, 450, o.bg) + ell(172, 226, 164, 200, lit(o.bg, .3), 'opacity=".75"') + hatch(0, 10, 330, 420, 26, dim(o.bg, .25), { len: 60, ang: .5, t: 2.2, o: .5 }) + grain(0, 0, 360, 440, 80, lit(o.bg, .6), { r: 2.4, o: .55 })
    + `<g transform="translate(0 ${hy}) rotate(${m.tilt} 180 330)${m.k ? ` translate(180 300) scale(${m.k}) translate(-180 -300)` : ''}">${o.back ? o.back(q) : ''}</g>`
    + ink(neck, sk, 3.4) + clip(neck, (fk ? rect(80, 240, 200, 180, RED, `opacity="${f1(.42 * fk)}"`) : '') + path(`M${cx - 60} 240H${cx + 80}V${330 + hy}Q${cx + 10} ${346 + hy} ${cx - 34} ${300 + hy}Z`, C.ink, 'opacity=".3"') + (o.age > .4 || fk ? line(`M${cx - 18} ${330 + sy}L${cx - 10} ${366 + sy}M${cx + 20} ${330 + sy}L${cx + 11} ${366 + sy}`, crease, 3, 'opacity=".7"') : ''))
    + `<g transform="translate(0 ${sy})">${body}</g>`
    + `<g transform="translate(0 ${hy}) rotate(${m.tilt} 180 330)${m.k ? ` translate(180 300) scale(${m.k}) translate(-180 -300)` : ''}">` + ear(-1) + ear(1) + face + (o.front ? o.front(q) : '') + (o.over ? o.over(q) : '') + '</g>', 2);
};
// clothes
const torso = (c, w = 164, y = 336) => { const d = `M${180 - w} 460Q${180 - w + 4} ${y + 44} ${180 - w * .56} ${y + 12}L132 ${y - 8}Q180 ${y + 62} 228 ${y - 8}L${180 + w * .56} ${y + 12}Q${180 + w - 4} ${y + 44} ${180 + w} 460Z`; return ink(d, c, 4) + clip(d, path(`M196 ${y + 20}Q262 ${y + 8} 290 460H360V${y - 20}H228Z`, C.ink, 'opacity=".24"') + hatch(200, y, 150, 120, 16, dim(c, .5), { len: 40, ang: .8, t: 2.4, o: .7 }) + line(`M${180 - w + 26} 460Q${180 - w + 26} ${y + 60} ${180 - w * .5} ${y + 26}`, lit(c, .35), 5, 'opacity=".6"')); };
const collar = (l, r, open = 0) => ink(`M132 ${326}L${176 - open} ${384}L${142 - open} ${408}L112 ${344}Z`, l, 3.4) + ink(`M228 ${326}L${184 + open} ${384}L${218 + open} ${408}L248 ${344}Z`, r, 3.4);
const checks = (d, x, y, w, h, a = 11) => ink(d, '#F1EADB', 3.4) + clip(d, line(range(Math.ceil(w / a)).map(i => `M${x + i * a} ${y}v${h}`).join('') + range(Math.ceil(h / a)).map(i => `M${x} ${y + i * a}h${w}`).join(''), '#2E2A2A', 4.4, 'opacity=".72"') + path(`M${x + w * .5} ${y}h${w}v${h}h-${w * .7}Z`, C.ink, 'opacity=".18"'));
const hairIn = (d, c, x, y, w, h, n, hi, ang = .2, len = 50) => ink(d, c, 3.6) + clip(d, hatch(x, y, w, h, n, hi, { len, ang, t: 2.2, o: .75 }));
const fallen = q => (q.mood === 'guc' || q.mood === 'vo');

const PEOPLE = {
  // broad square jaw, straight heavy brows, side parting, pens in the pocket
  'p-chuong': { s: 12, age: .35, skin: '#D9A878', bg: '#5F7884', hair: '#1D1712', head: { top: 80, fw: 78, cw: 86, jw: 77, jy: 270, kw: 44, ch: 322 }, ex: 38, brow: { t: 10, w: 27, drop: 2 }, nose: { w: 16, l: 50 }, mouth: { w: 29, t: 6 }, neck: 46,
    m: { canh: { flush: .2, gx: 7 }, dong: { gx: 5 }, gan: { k: 1.09, dy: 8 }, vo: { dy: 14, tilt: 7 }, guc: { dy: 34, tilt: 12, bow: 18 } },
    body: (m, md) => torso('#4F6673', 172, md === 'guc' ? 344 : 334) + collar('#6F8794', '#5A717E', md === 'gan' || md === 'vo' || md === 'guc' ? 10 : 0) + line('M180 388V450', '#2A3840', 3) + circ(180, 412, 4, '#E6E0CE', `stroke="${C.ink}" stroke-width="1.8"`) + ink('M244 402H300V452H244Z', '#5A717E', 3) + ink('M256 384h9v34h-9Z', '#C99A3A', 2.2) + ink('M272 380h9v38h-9Z', '#2E5A4A', 2.2) + line('M268 384v14M284 380v14', '#E6E0CE', 2),
    front: q => hairIn(`M94 190Q84 130 100 104Q126 62 190 64Q250 66 266 112Q274 140 266 190Q262 160 250 ${138 + q.bow}Q200 ${140 + q.bow} 150 ${112 + q.bow}Q124 ${128 + q.bow} 108 ${150 + q.bow}Q98 166 94 190Z`, '#1D1712', 110, 70, 130, 50, 16, '#5E5348', .14, 70) + (fallen(q) ? path([[142, 110, 34, -12], [160, 114, 44, -4], [180, 122, 40, 5], [200, 130, 28, 9]].map(([x, y, h, k]) => `M${x} ${y + q.bow}Q${x + k} ${y + q.bow + h * .6} ${x + k + 4} ${y + q.bow + h}Q${x + k + 13} ${y + q.bow + h * .5} ${x + 21} ${y + q.bow + 6}Z`).join(''), '#1D1712') : q.mood === 'gan' ? path('M144 108Q138 128 146 142Q156 130 166 116ZM172 116Q170 134 180 144Q188 134 194 124Z', '#1D1712') : '') },
  // long and bony, hollow cheeks, grey at the temples, hair not yet put up, checked scarf on the shoulder
  'p-sau': { s: 5, age: 1, hollow: 1, skin: '#CF9F72', bg: '#828A6A', hair: '#4A433C', head: { top: 84, fw: 64, cw: 72, jw: 51, jy: 270, kw: 23, ch: 328 }, ex: 33, eye: { w: 19, h: 10.5, slant: -3, hood: -3 }, brow: { t: 5.4, w: 22, drop: 6, up: 2 }, nose: { w: 13, l: 54, hook: 1 }, mouth: { w: 22, t: 4 }, mouthY: 82, neck: 32, ear: 12,
    back: () => hairIn('M96 210Q72 92 180 70Q288 92 264 210Q272 300 292 372Q240 400 226 330H134Q120 400 68 372Q88 300 96 210Z', '#3A342E', 74, 180, 200, 190, 26, '#A39B8E', 2.4, 30),
    body: () => torso('#3E3E4C', 150, 340) + line('M132 332Q180 396 228 332', '#6A6A7C', 4) + line('M180 372V452', '#23232C', 3) + [388, 414, 440].map(y => circ(186, y, 3.6, '#D8CDB4', `stroke="${C.ink}" stroke-width="1.6"`)).join('') + checks('M222 330Q262 334 292 352L300 460H232Q240 400 222 330Z', 220, 326, 90, 134),
    front: q => { const b = q.bow, d = `M104 214Q92 128 116 100Q144 76 180 76Q216 76 244 100Q268 128 256 214Q250 168 228 ${138 + b}Q204 ${116 + b} 180 ${104 + b}Q156 ${116 + b} 132 ${138 + b}Q110 168 104 214Z`; return ink(d, '#3A342E', 3.6) + clip(d, hatch(104, 80, 140, 60, 12, '#8E867A', { len: 44, ang: .4, t: 2.2, o: .7 }) + line('M100 200Q96 150 124 118M108 206Q106 160 132 130M260 200Q264 150 236 118M252 206Q254 160 228 130', '#D3CDBF', 4.4)) + line(`M180 78V${104 + b}`, '#8E867A', 2.4) + (fallen(q) ? line(`M150 ${120 + b}Q128 180 138 236M214 ${126 + b}Q236 176 228 222`, '#5A5248', 3.4) : ''); } },
  // wide and heavy, broad nose, stubble, hair on end, face burnt red by the fire
  'p-tam': { s: 8, age: .7, skin: '#C17A4C', bg: '#8E5E3A', hair: '#2E2620', head: { top: 88, fw: 80, cw: 95, jw: 88, jy: 262, kw: 52, ch: 312 }, ex: 40, eye: { w: 19, h: 10, slant: -1, red: 1, puffy: 1, hood: -2 }, brow: { t: 11, w: 25, bushy: 1, c: '#2E2620' }, nose: { w: 22, l: 48, drop: 10 }, mouth: { w: 32, t: 7 }, neck: 52, ear: 17, m: { canh: { flush: .2 } },
    skinIn: q => ell(180, 246, 60, 22, '#A83A22', 'opacity=".2"') + ell(130, 236, 28, 20, '#A83A22', 'opacity=".3"') + ell(230, 236, 28, 20, '#A83A22', 'opacity=".3"') + range(70).map(() => { const a = R(.05, 3.09), k = R(.6, .98); return [180 + Math.cos(a) * 80 * k, 262 + Math.sin(a) * 50 * k]; }).filter(([x, y]) => Math.hypot(x - 180, (y - q.my) * 1.5) > 34).map(([x, y]) => `M${n0(x)} ${n0(y)}l1 4`).join('').replace(/^/, '').split('§').map(d => line(d, '#3A2A22', 2.4, 'opacity=".6"')).join(''),
    body: () => torso('#7E8A6E', 176, 338) + line('M96 372q20 30 14 80M262 372q-16 30 -10 80', '#5F6B52', 3) + checks('M112 338Q120 318 136 314Q180 372 226 312Q244 320 250 338Q222 404 180 404Q136 402 112 338Z', 108, 308, 150, 100) + checks('M160 392L196 398L206 456H150Z', 146, 388, 64, 72),
    front: q => { const b = q.bow, sp = range(13).map(i => { const a = Math.PI * (1.02 + i * .08); return [180 + Math.cos(a) * (i % 2 ? 92 : 106), 164 + Math.sin(a) * (i % 2 ? 84 : 104)]; }); return hairIn(`M88 190L${sp.map(p => pts([p])).join('L')}L272 190Q268 156 252 ${142 + b}L236 ${152 + b}L222 ${134 + b}L204 ${148 + b}L186 ${130 + b}L166 ${146 + b}L148 ${132 + b}L130 ${150 + b}L112 ${142 + b}Q94 158 88 190Z`, '#2E2620', 94, 74, 160, 60, 24, '#A59C8E', -.5, 34); } },
  // heart shape: wide brow, high cheekbones, small chin; bright eyes, brush stuck in the bun
  'p-tham': { s: 9, age: .2, skin: '#DDB184', bg: '#74845E', hair: '#231B15', lash: 1, blush: .16, lip: '#B2563F', head: { top: 84, fw: 75, cw: 78, jw: 48, jy: 262, kw: 17, ch: 308 }, ex: 36, eye: { w: 22, h: 14, slant: 5, r: 10.4 }, brow: { t: 5.6, w: 24, drop: 0, up: 3 }, nose: { w: 11, l: 45, drop: 6 }, mouth: { w: 21, t: 7 }, mouthY: 71, neck: 31, ear: 12,
    back: () => line('M214 60L300 24', C.ink, 9) + line('M214 60L300 24', '#C9A25A', 5) + ink('M298 18Q316 6 324 14Q318 28 304 32Z', '#EFE6D0', 2.6) + hairIn('M200 82Q196 34 238 30Q284 34 280 76Q272 112 232 108Q206 106 200 82Z', '#231B15', 206, 36, 60, 60, 8, '#6E5F50', .8, 30),
    body: () => torso('#6E4A6E', 142, 338) + line('M132 332Q150 372 180 392Q210 372 228 332', '#B58CAE', 5) + line('M180 392V456', '#3E2A40', 3.4) + [406, 432].map(y => circ(187, y, 3.8, '#E6D9BC', `stroke="${C.ink}" stroke-width="1.6"`)).join(''),
    front: q => { const b = q.bow; return hairIn(`M100 212Q90 140 108 112Q134 74 184 74Q238 76 254 114Q268 146 260 212Q258 172 246 ${146 + b}Q216 ${124 + b} 196 ${104 + b}Q150 ${116 + b} 118 ${148 + b}Q104 172 100 212Z`, '#231B15', 108, 78, 130, 60, 15, '#6E5F50', -.4, 60) + line(`M118 ${150 + b}Q102 190 110 226M250 ${150 + b}Q262 186 254 216`, '#231B15', 3.4); } },
  // a boy: narrow face, big ears, long thin neck, fringe in his eyes
  'p-nghia': { s: 14, age: 0, skin: '#DDA876', bg: '#A98C56', hair: '#17120E', head: { top: 90, fw: 65, cw: 68, jw: 49, jy: 256, kw: 21, ch: 302 }, ex: 33, eye: { w: 20, h: 13.5, slant: 0, r: 10.2 }, brow: { t: 6.4, w: 22, drop: 4 }, nose: { w: 12, l: 42, drop: 6 }, mouth: { w: 20, t: 6 }, mouthY: 68, neck: 27, ear: 21, m: { canh: { flush: .2 } },
    skinIn: () => [[140, 236], [150, 244], [214, 238], [160, 234], [205, 246]].map(([x, y]) => circ(x, y, 2, '#A8653E', 'opacity=".6"')).join(''),
    body: () => { const d = 'M34 460Q40 392 98 362L128 340Q180 430 232 340L262 362Q320 392 326 460Z'; return ink(d, '#EADFC2', 4) + clip(d, path('M204 380Q262 360 280 460H340V340H232Z', C.ink, 'opacity=".18"') + hatch(200, 360, 120, 90, 12, '#A8986E', { len: 36, ang: .8, t: 2.4, o: .7 })) + line('M122 346Q180 442 238 346', '#B9A878', 4.4) + line('M100 384q10 30 4 70M262 384q-8 30 -2 70', '#B9A878', 3); },
    front: q => { const b = q.bow; return hairIn(`M102 206Q86 140 106 102Q124 70 164 72Q184 50 214 70Q252 74 260 112Q272 150 258 206Q256 176 248 158L238 ${182 + b * .6}L226 ${140 + b}L210 ${178 + b * .6}L196 ${136 + b}L176 ${174 + b * .6}L164 ${138 + b}L142 ${180 + b * .6}L134 ${146 + b}L118 ${186 + b * .4}Q106 180 102 206Z`, '#17120E', 108, 74, 130, 70, 18, '#5E5144', 1.1, 34); } },
  // round and soft, double chin, thinning hair combed back, gold glasses
  'p-ky': { s: 10, age: .5, skin: '#E0BC96', bg: '#62627A', hair: '#4A443E', head: { top: 82, fw: 76, cw: 88, jw: 84, jy: 268, kw: 48, ch: 314 }, ex: 37, eye: { w: 18, h: 10, slant: 1, hood: -1 }, brow: { t: 5.4, w: 23, up: 9 }, nose: { w: 16, l: 46, drop: 9 }, mouth: { w: 24, t: 5 }, neck: 50, ear: 14, m: { canh: { flush: .2 } },
    body: () => ink('M126 300Q136 344 180 346Q224 344 234 300L240 330Q216 366 180 366Q144 366 120 330Z', '#D2A97F', 3.4) + torso('#EDE6D4', 168, 340) + collar('#FBF6E8', '#DDD4BE') + line('M180 390V456', '#A89E88', 3) + [410, 438].map(y => circ(180, y, 4, '#C9BFA6', `stroke="${C.ink}" stroke-width="1.6"`)).join('') + line('M96 372Q92 420 98 456M262 372Q270 420 264 456', '#B9AF98', 3),
    front: q => { const b = q.bow * .6; return hairIn(`M94 196Q84 142 100 114Q126 70 180 70Q236 70 260 114Q276 142 266 196Q262 160 246 ${134 + b}Q232 ${104 + b} 180 ${98 + b}Q128 ${104 + b} 114 ${134 + b}Q98 160 94 196Z`, '#4A443E', 104, 74, 140, 44, 22, '#B9B2A4', -.1, 56) + line(`M150 ${100 + b}Q160 84 184 74M176 ${98 + b}Q190 82 214 80M206 ${102 + b}Q220 90 236 94`, '#C9C2B4', 2.6, 'opacity=".8"'); },
    over: q => { const y = q.ey, G = '#D9A93C', r = x => `<rect x="${x - 29}" y="${y - 19}" width="58" height="42" rx="17"`; return r(143) + ' fill="#FFF6DA" opacity=".2"/>' + r(217) + ' fill="#FFF6DA" opacity=".2"/>' + [143, 217].map(x => r(x) + ` fill="none" stroke="${C.ink}" stroke-width="7"/>` + r(x) + ` fill="none" stroke="${G}" stroke-width="3.6"/>`).join('') + line(`M172 ${y - 4}Q180 ${y - 10} 188 ${y - 4}M114 ${y - 4}L92 ${y - 8}M246 ${y - 4}L268 ${y - 8}`, C.ink, 7) + line(`M172 ${y - 4}Q180 ${y - 10} 188 ${y - 4}M114 ${y - 4}L92 ${y - 8}M246 ${y - 4}L268 ${y - 8}`, G, 3.6) + line(`M124 ${y - 8}l12 -7M198 ${y - 8}l12 -7`, '#FFFDF4', 3.4, 'opacity=".85"'); } },
  // soft oval, full cheeks, lids swollen from crying, long hair tied low over one shoulder
  'p-lua': { s: 11, age: .1, skin: '#E2B68A', bg: '#8A6E7A', hair: '#1E1712', lash: 1, blush: .3, lip: '#B5583F', head: { top: 88, fw: 69, cw: 79, jw: 67, jy: 258, kw: 29, ch: 308 }, ex: 35, eye: { w: 20, h: 11.5, slant: -2, puffy: 1, red: 1 }, brow: { t: 5, w: 22, drop: 6, up: 2 }, nose: { w: 13, l: 44, drop: 7 }, mouth: { w: 20, t: 8 }, mouthY: 70, neck: 31, ear: 11,
    back: () => hairIn('M94 214Q76 86 180 70Q284 86 266 214Q270 280 262 330H190Q150 330 126 300Q92 270 94 214Z', '#1E1712', 96, 180, 160, 130, 14, '#5E5044', 2, 30),
    body: () => torso('#2F3F4A', 146, 338) + collar('#3E5260', '#2A3843') + line('M180 390V456', '#16202A', 3) + hairIn('M236 300Q262 306 262 334Q276 384 254 446Q236 462 224 440Q236 392 226 340Q222 312 236 300Z', '#1E1712', 224, 310, 36, 130, 12, '#6E5F50', 2.6, 22) + ink('M224 330Q242 322 264 332L264 346Q244 338 226 346Z', '#C2452C', 2.6),
    front: q => { const b = q.bow; return hairIn(`M98 226Q86 142 108 112Q138 76 182 76Q234 78 254 114Q272 146 262 226Q258 176 236 ${146 + b}Q210 ${134 + b} 158 ${108 + b}Q134 ${128 + b} 118 ${160 + b}Q104 186 98 226Z`, '#1E1712', 108, 80, 130, 60, 15, '#6E5F50', .3, 60) + line(`M112 ${176 + b}Q98 220 112 262M124 ${150 + b}Q108 200 118 240`, '#1E1712', 3.6); } },
  // the village policeman: broad kind face, moustache, soft cap
  'p-man': { s: 15, age: .65, smile: 1, skin: '#C98F5C', bg: '#6E7F56', hair: '#4A4238', head: { top: 88, fw: 80, cw: 90, jw: 74, jy: 268, kw: 38, ch: 320 }, ey: 200, ex: 38, eye: { w: 18, h: 9.6, slant: -3, hood: -3 }, brow: { t: 8, w: 24, drop: 6 }, nose: { w: 20, l: 48, drop: 11 }, mouth: { w: 28, t: 5 }, mouthY: 80, neck: 46, ear: 17,
    body: () => torso('#5F7A4A', 170, 336) + collar('#7A9660', '#5A7444') + [[88, 366, -14], [272, 366, 14]].map(([x, y, a]) => `<g transform="rotate(${a} ${x} ${y})">${ink(`M${x - 30} ${y - 9}h60v18h-60Z`, '#A8372A', 2.6) + line(`M${x - 22} ${y}h44`, C.glow, 3) + circ(x, y, 3.6, C.glow, `stroke="${C.ink}" stroke-width="1.4"`)}</g>`).join('') + line('M180 390V456', '#34472A', 3) + [412, 440].map(y => circ(180, y, 4.4, C.glow, `stroke="${C.ink}" stroke-width="1.8"`)).join('') + ink('M236 404H292V414H236Z', '#4E6A3C', 2.6) + ink('M240 414H288V456H240Z', '#5A7444', 2.6),
    front: q => { const y = q.my - 13; return line('M96 196Q94 180 100 168M264 196Q266 180 260 168', '#4A4238', 9) + ink(`M180 ${y - 7}Q160 ${y - 12} 143 ${y + 7}Q136 ${y + 13} 131 ${y + 11}Q150 ${y + 18} 180 ${y + 5}Q210 ${y + 18} 229 ${y + 11}Q224 ${y + 13} 217 ${y + 7}Q200 ${y - 12} 180 ${y - 7}Z`, '#5A5046', 2.6) + line(`M150 ${y + 6}l8 -7M164 ${y + 3}l6 -7M196 ${y + 3}l-6 -7M210 ${y + 6}l-8 -7`, '#B5AB9A', 2.4); },
    over: () => ink('M88 150Q72 92 118 66Q180 40 242 66Q288 92 272 150Q180 120 88 150Z', '#5F7A4A', 4) + shadeIn('M88 150Q72 92 118 66Q180 40 242 66Q288 92 272 150Q180 120 88 150Z', 190, 60, 80, 70, 12, { o: .4, len: 40, ang: .8 }) + line('M118 74Q180 52 242 74', '#8FAA74', 3) + ink('M86 150Q180 114 274 150L276 164Q180 130 84 164Z', '#A8372A', 3.4) + ink('M84 164Q180 128 276 164Q262 186 246 182Q180 150 114 182Q98 186 84 164Z', '#26301E', 4) + line('M104 168Q180 142 250 166', '#5A6A48', 3) + circ(180, 98, 17, '#A8372A', `stroke="${C.ink}" stroke-width="3"`) + path('M180 86l3.6 8.4l9 .8l-6.8 6l2 8.8l-7.8 -4.6l-7.8 4.6l2 -8.8l-6.8 -6l9 -.8Z', C.glow) },
  // the old potter: gaunt, big cheekbones, white crop and white eyebrows, a steady look
  'p-bay': { s: 6, age: 1, hollow: 1, skin: '#B98256', bg: '#77705E', hair: '#E6E0D0', head: { top: 82, fw: 75, cw: 83, jw: 60, jy: 270, kw: 34, ch: 328 }, ex: 37, eye: { w: 20, h: 11, slant: 0, hood: -3 }, brow: { t: 9, w: 26, drop: 3, bushy: 1, c: '#E6E0D0' }, nose: { w: 17, l: 54, hook: 1, drop: 10 }, mouth: { w: 26, t: 4 }, mouthY: 82, neck: 38, ear: 18,
    body: () => torso('#7A5638', 158, 338) + line('M132 332Q180 400 228 332', '#B08A62', 5) + line('M180 376V456', '#4A3220', 3.4) + [394, 420, 446].map(y => circ(187, y, 4, '#E9DDC0', `stroke="${C.ink}" stroke-width="1.6"`)).join(''),
    skinIn: q => line(`M${q.cx - 34} ${q.ey - 64}Q${q.cx} ${q.ey - 72} ${q.cx + 34} ${q.ey - 64}M${q.cx - 50} ${q.ey + 40}q10 14 8 32M${q.cx + 50} ${q.ey + 40}q-10 14 -8 32M${q.cx - 58} ${q.ey + 36}q6 18 4 34M${q.cx + 58} ${q.ey + 36}q-6 18 -4 34`, q.crease, 2.4, 'opacity=".55"'),
    front: q => { const b = q.bow; return hairIn(`M96 196Q84 134 104 104Q130 66 180 66Q232 66 256 104Q276 134 264 196L254 172Q254 146 242 ${132 + b}Q214 ${112 + b} 180 ${116 + b}Q146 ${112 + b} 118 ${132 + b}Q106 146 106 172Z`, '#E6E0D0', 102, 70, 140, 54, 30, '#9A9282', .9, 22); } },
};
for (const k in PEOPLE) for (const m of MOOD_N) out[k + '-' + m] = portrait(PEOPLE[k], m);

return out;
};
