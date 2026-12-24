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

//==PARTS==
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
  // the old man on his back: head to the left, face to the sky, legs under the rack
  const man = path('M262 462Q300 478 420 472L588 470Q600 462 576 456L290 448Z', C.ink, 'opacity=".24"')
    + ink('M424 428Q480 424 540 434L566 436L566 460L470 466L420 466Z', '#2E2A2A', 2.6) + line('M440 448Q500 446 560 449', '#57504C', 2.2)
    + ink('M562 438Q572 424 582 420Q592 420 591 430Q590 446 584 458L562 460Z', '#B98258', 2.4) + ink('M578 418Q592 414 596 422Q599 442 590 462L583 460Q590 440 578 418Z', '#8A8F96', 2.2) + line('M572 430Q582 432 592 436', '#8A8F96', 4.4)
    + ink('M322 432Q340 414 372 412Q408 412 430 426L432 466Q380 474 326 464Q314 450 322 432Z', '#7A5638', 2.8) + shadeIn('M322 432Q340 414 372 412Q408 412 430 426L432 466Q380 474 326 464Q314 450 322 432Z', 330, 446, 100, 26, 10, { o: .45, len: 34, ang: .12 })
    + line('M338 422Q372 408 426 428', '#A57B54', 2.2) + [350, 372, 394, 414].map((x, i) => circ(x, [419, 417, 419, 424][i], 2.4, '#E9DDC0', `stroke="${C.ink}" stroke-width="1"`)).join('')
    + ink('M314 434L330 430L332 456L314 456Z', '#B98258', 2)
    // the head
    + ink('M320 430Q314 421 309 420Q311 416 307 415Q308 411 304 410Q302 401 296 401Q293 408 290 411Q284 411 276 415Q262 422 262 438Q264 456 282 460Q304 464 318 456Q322 444 320 430Z', '#C68F63', 2.6)
    + path('M288 411Q276 412 268 420Q260 430 262 442Q266 458 284 461Q298 463 306 460Q300 452 292 446Q286 440 288 428Q290 418 288 411Z', '#EDE8DA', `stroke="${C.ink}" stroke-width="2"`) + line('M270 428q4 14 16 22M278 420q0 16 14 28', '#B9B3A2', 1.8)
    + ink('M290 436q8 -4 10 3q0 8 -7 9q-5 -3 -3 -12Z', '#B87F55', 1.8) + line('M294 418q5 1 8 4', C.ink, 2.4) + line('M291 413q5 -1 8 2', '#F1ECDE', 3) + line('M311 420q-4 1 -6 3', '#7A4A30', 2)
    // the arm nearest to us, palm up on the sand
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
    + ell(406, 446, 118, 12, C.ink, 'opacity=".2"') + line('M318 412V446M494 412V446', C.dark, 9) + ink('M308 392H504L520 412H294Z', '#8A6238', 2.6) + rows([308, 392], [504, 392], [520, 412], [294, 412], 3, '#5C3D22', 1.8) + ink('M294 412H520V421H294Z', '#6B4A2A', 2.4)
    + ink('M322 398L324 362Q324 352 334 350L336 340H348L350 350Q360 352 360 362L362 398Q342 404 322 398Z', '#4F7A74', 2.4) + line('M326 372h32M326 384h33', '#E3D9BE', 2.4) + ink('M335 340V330H349V340Z', '#C2452C', 2) + line('M360 360q14 4 8 26l-6 3', C.ink, 3)
    + ink('M384 398H404L401 388Q408 378 404 372H384Q380 378 387 388Z', '#B98A3E', 2.2) + path('M386 372Q382 356 390 346V332H398V346Q406 356 402 372Z', '#EAF0E4', `stroke="${C.ink}" stroke-width="2" opacity=".9"`) + path('M394 368q-6 -8 0 -18q6 10 0 18Z', '#F2A93A') + path('M390 340h8v-8h-8Z', '#4A4038', 'opacity=".7"')
    + cup(430, 404) + cup(454, 398) + cup(476, 405) + ell(500, 402, 13, 5, '#E9DFC6', `stroke="${C.ink}" stroke-width="1.8"`) + line('M493 401q7 -4 13 0q-2 4 -8 3q-3 -2 1 -3', '#3E6B4A', 2.2)
    + [270, 548].map(x => ink(`M${x - 22} 414H${x + 22}L${x + 18} 424H${x - 18}Z`, '#7A5230', 2.2) + line(`M${x - 14} 424l-4 26M${x + 14} 424l4 26`, C.dark, 6)).join('')
    // posts at the edge of the floor
    + post(192, 32) + post(505, 24) + post(720, 28)
    // the roster nailed on the thick post
    + path('M160 132L230 128L234 240L164 243Z', C.ink, 'opacity=".28"') + ink('M156 126L226 123L229 234L159 237Z', '#FBF6E8', 2.4) + rows([156, 126], [226, 123], [229, 234], [159, 237], 8, '#8E8062', 1.8) + line('M178 126L181 236M203 125L206 235', '#8E8062', 1.8) + line(range(7).map(i => `M162 ${146 + i * 13.5}q5 -4 11 0M184 ${145 + i * 13.5}q8 -4 15 0M209 ${144 + i * 13.5}q7 -4 13 0`).join(''), '#4A5A78', 2.2) + line('M162 133q26 -4 54 -2', '#A8432C', 3) + circ(191, 129, 3.4, C.steel, `stroke="${C.ink}" stroke-width="1.4"`)
    // the step: where everybody leaves their sandals
    + ink('M-5 446H805V464H-5Z', '#A99C80', 2.6) + ink('M60 464H600L626 500H34Z', '#CFC4A8', 2.6) + ink('M34 500H626V514H34Z', '#9C8F73', 2.6) + grain(50, 466, 540, 34, 60, '#A39678', { r: 2, o: .7 }) + line('M120 470l30 14l-8 12M420 468l-20 12l12 14', '#9A8D70', 1.8)
    + pair(96, 484, '#4F6E8A', -8) + pair(142, 480, '#3A3630', 5) + pair(186, 486, '#8A5A3C', -4) + pair(284, 482, '#3A3630', 8) + pair(330, 486, '#7E8A5A', -10) + pair(374, 481, '#A65A48', 4)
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
  const chamber = (x0, x1, yb, yt, sh) => { const cx = (x0 + x1) / 2, w = (x1 - x0) / 2, d = `M${x0} ${yb}Q${x0 - 8} ${yt + (yb - yt) * .34} ${x0 + w * .42} ${yt + 10}Q${cx} ${yt - 10} ${x1 - w * .42} ${yt + 10}Q${x1 + 8} ${yt + (yb - yt) * .34} ${x1} ${yb}Z`; let g = '';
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
    + path('M0 304H252V318H0Z', C.ink, 'opacity=".25"') + [[4, 5], [88, 5], [172, 3]].map(([x, n]) => range(n).map(r => bundle(x, 276 - r * 26, 39, 25) + bundle(x + 40, 276 - r * 26, 39, 25)).join('')).join('')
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
    + path(water, C.river) + clip(water, path('M-5 170H805V186H-5Z', C.deep, 'opacity=".55"') + path('M500 170H620L660 330H470Z', '#E9D9A8', 'opacity=".26"') + hatch(0, 178, 780, 140, 54, '#B4CEC2', { len: 80, ang: .01, t: 2.2, o: .6 }) + hatch(0, 178, 780, 140, 26, C.deep, { len: 70, ang: .01, t: 2, o: .55 })) + line('M-5 170H805', C.ink, 2)
    + lily(226, 236) + lily(420, 206) + lily(520, 300) + lily(322, 288)
    // the bank: a wet dark edge, then packed earth and grass
    + path('M-5 316Q50 324 120 318Q240 306 380 322Q500 338 600 326Q700 318 805 330V565H-5Z', '#A5906A') + path('M-5 316Q50 324 120 318Q240 306 380 322Q500 338 600 326Q700 318 805 330V352Q700 338 600 348Q500 360 380 344Q240 328 120 340Q50 346 -5 338Z', '#6B5B44') + line('M-5 316Q50 324 120 318Q240 306 380 322Q500 338 600 326Q700 318 805 330', '#EAF0E0', 6, 'opacity=".75"') + line('M-5 313Q50 321 120 315Q240 303 380 319Q500 335 600 323Q700 315 805 327', C.ink, 2.4)
    + path('M420 460Q600 420 805 440V565H380Z', '#B5A078') + grain(0, 350, 800, 210, 150, '#7E6B4A', { r: 2.2, o: .55 }) + hatch(420, 380, 370, 160, 20, '#84704E', { len: 44, ang: .04, t: 2, o: .6 })
    // small stakes that show how far the water has come
    + [[366, 352], [430, 366], [494, 362]].map(([x, y], i) => line(`M${x} ${y}v${-34 + i * 3}`, '#6B5334', 5) + line(`M${x - 7} ${y - 6}q7 4 14 0`, '#EAF0E0', 2.4)).join('')
    // the landing: planks on bamboo piles
    + [[612, 356, 30], [648, 350, 34], [676, 304, 30], [706, 300, 34], [724, 262, 26], [746, 260, 28]].map(([x, y, h]) => bamboo(x, y - h - 12, y + 12, 7)).join('') + ink('M590 372L650 380L752 246L716 240Z', '#9A7244', 2.8) + rows([716, 240], [752, 246], [650, 380], [590, 372], 11, '#5C3D22', 2.4) + ink('M590 372L650 380V388L590 380Z', '#5C3D22', 2.2) + line('M720 244L598 370', '#D2A96C', 2.4)
    // two boats: a covered motor boat, and a small sampan
    + ell(764, 292, 70, 8, C.deep, 'opacity=".6"') + ink('M690 262Q704 292 730 294H805V256Q760 268 690 262Z', '#3E5A4A', 3) + line('M694 264Q760 272 805 259', '#EFE6D0', 4) + ink('M734 262V240Q736 222 760 220H805V262Z', '#B98F52', 2.8) + rows([734, 222], [805, 220], [805, 262], [734, 262], 5, '#7A5A2E', 1.8) + cols([740, 222], [805, 220], [805, 262], [734, 262], 6, '#7A5A2E', 1.8) + line('M704 264L716 246', '#CBB27A', 3) + circ(702, 276, 4, '#EFE6D0', `stroke="${C.ink}" stroke-width="1.8"`)
    + ell(590, 296, 62, 7, C.deep, 'opacity=".6"') + ink('M524 274Q590 290 664 270Q650 298 606 300H574Q540 298 524 274Z', '#6B4630', 3) + ink('M540 279Q592 291 648 276Q596 284 540 279Z', '#3A271A', 1.8) + line('M572 286l4 -8M612 285l-3 -8', '#A97E52', 5) + line('M556 276L630 262', '#C9A25A', 4.4) + line('M660 272L686 292', '#CBB27A', 3)
    // the back wall of the kiln and the path that comes round it
    + path('M-5 398L-5 358Q70 352 120 330L186 328Q176 356 128 384Q80 400 -5 420Z', '#C9B07C') + line('M-5 398Q80 392 130 370M186 328Q176 356 128 384', '#8F7646', 2.4) + line('M-5 384Q80 372 146 334', '#A98C58', 4)
    + ink('M-5 360V132Q86 124 116 196Q138 262 126 342Q60 352 -5 360Z', '#9A5638', 3.2) + clip('M-5 360V132Q86 124 116 196Q138 262 126 342Q60 352 -5 360Z', line(range(12).map(i => `M-5 ${150 + i * 18}Q70 ${140 + i * 18} 140 ${160 + i * 18}`).join('') + range(30).map(i => { const r = i % 12, x = R(0, 116); return `M${n0(x)} ${n0(150 + r * 18 - 4)}v14`; }).join(''), '#6B3422', 1.8, 'opacity=".8"') + path('M60 120Q116 200 96 360H160V120Z', C.ink, 'opacity=".22"') + hatch(50, 140, 90, 210, 18, C.soot, { len: 36, ang: .9, t: 2, o: .45 })) + smoke(40, 122, 1, '#8D8872', .5)
    // the pit: a shallow bowl of wet ash, raked loose at one place near the rim
    + path(D, C.ink, 'opacity=".2" transform="translate(6 7)"') + ink(D, '#C4B48E', 3) + clip(D, hatch(30, 366, 420, 170, 40, '#8F7D58', { len: 30, ang: .7, t: 2.2, o: .7 })) + ink(I, '#77736A', 2.6) + clip(I, path(curve(inner.map(([x, y]) => [250 + (x - 240) * .9, 470 + (y - 458) * .84]), 1), '#8A867B') + grain(60, 390, 370, 130, 130, '#5C5950', { r: 2.6, o: .55 }) + grain(60, 390, 370, 130, 70, '#B9B4A4', { r: 2.2, o: .6 }) + path('M60 396Q240 372 420 398L420 380H60Z', C.ink, 'opacity=".28"') + ell(120, 486, 42, 10, '#6F8A88', 'opacity=".75"') + line('M92 484q20 -6 44 -1M112 491q14 -3 26 0', '#CFDDD4', 2)
      + line('M150 420q20 8 44 4M166 508q30 8 60 2M88 446q14 6 30 4', '#5C5950', 2.6))
    + path(curve([[262, 424], [290, 408], [336, 404], [376, 414], [390, 432], [366, 448], [318, 452], [276, 444]], 1), '#B3AD9C', `stroke="#4F4B42" stroke-width="2.4"`) + line('M280 430l22 -14M298 438l28 -22M322 442l28 -24M346 440l24 -20', '#6B675C', 2.6) + grain(264, 406, 124, 44, 46, '#E0DACA', { r: 3, o: .9 }) + [[272, 452], [346, 456], [396, 440], [304, 400]].map(([x, y]) => ink(`M${x} ${y}l8 -6l9 3l1 7l-10 3Z`, '#A5A090', 1.6)).join('')
    + [[196, 356], [452, 384], [476, 470], [540, 420], [700, 420], [760, 480], [560, 510], [20, 548], [430, 548], [680, 540]].map(([x, y]) => tuft(x, y, 1.1, '#7A8A50', 2.6)).join('') + reed(214, 330, .9) + reed(250, 324, 1) + reed(776, 392, 1.25) + reed(740, 410, 1), 2);
})();

return out;
};
