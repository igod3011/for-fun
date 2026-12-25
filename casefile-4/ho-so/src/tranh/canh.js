// The places of case 4 and the map, 800x560. Outdoors we always look north: West is left, East is right.
const K = require('./kit'), { C, setSeed, R, f1, range, mix, dim, lit, lerp, poly, open, box, round, oval, curve, path, rect, line, circ, ell, clip, g, nib, S, hat, shade, dots, strokes, rows, cols, cam, serif, scrawl, bars, wrap } = K;
const D = require('./do'), { at } = D, A = {};
const put = (c, X, Y, Z, k, o, rot) => { const p = c.p(X, Y, Z); return at(p[0], p[1], c.s(Z) * k, o, rot); };
// a room in one-point perspective: back wall at zb, half widths l and r, height h; dado = painted lower half
const room = ({ cx = 400, hy = 226, l = 330, r = 330, h = 290, zb = 620, wall = C.wall, dado = C.green, tile = '#C98A6A', dh = 120, light = 'l' } = {}) => { const c = cam(cx, hy, 150, 620), n = 250;
  const side = (x, k) => S(c.q([x, 0, n], [x, h, n], [x, h, zb], [x, 0, zb]), dim(wall, k), { h: k > .1 ? 1 : 0 }) + S(c.q([x, 0, n], [x, dh, n], [x, dh, zb], [x, 0, zb]), dim(dado, k + .04), { h: k > .1 ? 1 : 0 });
  return { ...c, l, r, h, zb, back: S(c.q([-l, h, n], [r, h, n], [r, h, zb], [-l, h, zb]), lit(wall, .45)) + S(c.q([-l, 0, zb], [r, 0, zb], [r, h, zb], [-l, h, zb]), wall) + S(c.q([-l, 0, zb], [r, 0, zb], [r, dh, zb], [-l, dh, zb]), dado) + side(-l, light === 'l' ? .2 : .04) + side(r, light === 'l' ? .04 : .2) + dots(c.p(-l, h, zb)[0], c.p(0, h, zb)[1], l + r, 160, 40, dim(wall, .3), 1.6, .35)
    + S(c.q([-l, 0, n], [r, 0, n], [r, 0, zb], [-l, 0, zb]), tile) + line(range(9).map(i => { const X = -l + (l + r) * (i + 1) / 10; return open(c.p(X, 0, zb), c.p(X, 0, n)); }).join('') + [540, 470, 410, 360, 318, 284].map(z => open(c.p(-l, 0, z), c.p(r, 0, z))).join(''), dim(tile, .35), 1.5, 'opacity=".6"') }; };
// flat things on the back wall, X Y in centimetres
const onWall = (c, X, Y, w, h, col, o = {}, z = c.zb) => { const a = c.p(X, Y + h, z), s = c.s(z); return S(box(a[0], a[1], w * s, h * s), col, o); };
const win = (c, X, Y, w, h, { sky = '#D9E4E6', bars: b = 1, view = '' } = {}) => { const a = c.p(X, Y + h, c.zb), W = w * c.s(c.zb), H = h * c.s(c.zb); return S(box(a[0] - 7, a[1] - 7, W + 14, H + 14), C.green2, { h: 1 }) + S(box(a[0], a[1], W, H), sky, { c2: g(`translate(${f1(a[0])} ${f1(a[1])})`, view) }) + line(`M${f1(a[0] + W / 2)} ${f1(a[1])}v${f1(H)}M${f1(a[0])} ${f1(a[1] + H * .3)}h${f1(W)}`, C.green2, 6) + (b ? line(range(7).map(i => `M${f1(a[0] + W * (i + 1) / 8)} ${f1(a[1])}v${f1(H)}`).join(''), C.iron, 2.2) : '') + path(poly([a[0] - 4, a[1] + H + 8], [a[0] + W + 4, a[1] + H + 8], [a[0] + W + 12, a[1] + H + 16], [a[0] - 12, a[1] + H + 16]), C.green2) + nib(`M${f1(a[0] - 12)} ${f1(a[1] + H + 16)}h${f1(W + 24)}`); };
const table = (c, x0, x1, y, z0, z1, col = C.wood, dr = 0) => { const lg = (X, Z) => c.bx(X, X + 6, 0, y - 6, Z, Z + 6, dim(col, .15), { w: 1.8 }); return shade(c.q([x0, 0, z0], [x1 + 14, 0, z0], [x1 + 14, 0, z1], [x0, 0, z1]), .22) + lg(x0 + 3, z1 - 8) + lg(x1 - 9, z1 - 8) + lg(x0 + 3, z0 + 2) + lg(x1 - 9, z0 + 2) + (dr ? c.bx(x0 + 4, x1 - 4, y - 22, y - 5, z0 + 1, z1 - 2, dim(col, .08), { w: 2 }) + range(dr).map(i => { const w = (x1 - x0 - 16) / dr, X = x0 + 8 + i * w; return S(c.q([X + 2, y - 20, z0 + 1], [X + w - 2, y - 20, z0 + 1], [X + w - 2, y - 7, z0 + 1], [X + 2, y - 7, z0 + 1]), lit(col, .06), { w: 1.8 }) + put(c, X + w / 2, y - 14, z0, 1, circ(0, 0, 2.6, C.ink)); }).join('') : '') + c.bx(x0, x1, y - 5, y, z0, z1, col, { top: lit(col, .22) }); };
const chair = (c, x, z, back = 1, col = '#8A5A3A') => { const w = 40, b = c.bx; return b(x, x + 4, 0, 44, z + 36, z + 40, col, { w: 1.6 }) + b(x + w - 4, x + w, 0, 44, z + 36, z + 40, col, { w: 1.6 }) + (back === 1 ? b(x, x + w, 60, 88, z + 37, z + 40, col, { w: 1.8 }) + b(x, x + 4, 44, 90, z + 36, z + 40, col, { w: 1.6 }) + b(x + w - 4, x + w, 44, 90, z + 36, z + 40, col, { w: 1.6 }) : '') + b(x, x + w, 41, 45, z, z + 40, lit(col, .1), { w: 1.8 }) + b(x, x + 4, 0, 41, z, z + 4, col, { w: 1.6 }) + b(x + w - 4, x + w, 0, 41, z, z + 4, col, { w: 1.6 }) + (back === 2 ? b(x, x + 4, 44, 92, z, z + 4, col, { w: 1.6 }) + b(x + w - 4, x + w, 44, 92, z, z + 4, col, { w: 1.6 }) + b(x, x + w, 62, 90, z, z + 3, col, { w: 1.8 }) : ''); };
const shelf = (c, x0, x1, h, n, { z0 = 585, z1 = 620, col = C.wood, fill = () => '' } = {}) => c.bx(x0, x1, 0, h, z0, z1, col) + range(n).map(i => { const y0 = 6 + i * (h - 8) / n, y1 = y0 + (h - 8) / n - 5, a = c.p(x0 + 5, y1, z0), b = c.p(x1 - 5, y0, z0); return S(box(a[0], a[1], b[0] - a[0], b[1] - a[1]), dim(col, .62), { w: 2, h: 1 }) + fill(i, a[0], b[1], b[0] - a[0], b[1] - a[1]); }).join('');
const books = (x, y, w, h, full = 1) => { let s = '', X = x + 2; while (X < x + w * full - 8) { const bw = R(5, 11), bh = h * R(.62, .92); s += S(box(X, y - bh, bw, bh), ['#8C3F3A', '#4B6A84', '#C9A65A', '#5E7F62', '#6E5A86', '#D8CBA6'][Math.floor(R(6))], { w: 1.4, rim: 0 }); X += bw; } return s; };
const sheet = (c, X, Y, Z, w, d, sk = 0, n = 4, col = C.paper, inkc = C.blue) => { const q = [[X, Y, Z + d], [X + w, Y, Z + d + sk], [X + w - sk * .3, Y, Z + sk], [X, Y, Z]].map(v => c.p(...v)); return S(poly(...q), col, { w: 1.8, rim: .08 }) + rows(lerp(q[0], q[1], .12), lerp(q[0], q[1], .88), lerp(q[3], q[2], .88), lerp(q[3], q[2], .12), n + 1, inkc, 1.5, 'opacity=".75"'); };
const doorway = (c, X, w, h, col = C.green) => { const a = c.p(X, h, c.zb), b = c.p(X + w, 0, c.zb); return S(box(a[0] - 6, a[1] - 6, b[0] - a[0] + 12, b[1] - a[1] + 6), dim(col, .3), { h: 1 }) + S(box(a[0], a[1], b[0] - a[0], b[1] - a[1]), col) + [.08, .54].map(k => S(box(a[0] + 8, a[1] + (b[1] - a[1]) * k, b[0] - a[0] - 16, (b[1] - a[1]) * .38), lit(col, .1), { w: 1.8, h: 1 })).join('') + circ(b[0] - 9, (a[1] + b[1]) / 2 + 6, 4, C.gold, `stroke="${C.ink}" stroke-width="1.6"`); };
const skyline = (y, col, n = 14, x0 = -5, x1 = 805) => { let d = `M${x0} ${y + 60}V${y}`, X = x0; while (X < x1) { const w = R(34, 80), h = R(6, 40); d += `V${f1(y - h)}H${f1(X + w)}V${f1(y - R(8))}`; X += w; } return path(d + `H${x1}V${y + 60}Z`, col); };
const sky = (h, a = '#E9D9B8', b = '#B9CBD3') => rect(-5, -5, 810, h, b) + range(9).map(i => path(`M-5 ${h * (.3 + i * .08)}Q200 ${h * (.26 + i * .08)} 420 ${h * (.31 + i * .08)}T805 ${h * (.28 + i * .08)}V${h}H-5Z`, a, 'opacity=".2"')).join('') + strokes(0, 10, 700, h * .5, 12, '#FFFFFF', { len: 160, t: 4, o: .35 });
const chimney = (x, y, h, w = 20) => S(`M${x - w * .5} ${y}L${x - w * .34} ${y - h}H${x + w * .34}L${x + w * .5} ${y}Z`, '#9C6A5A', { w: 1.8, h: 1, c2: line(`M${x - w} ${y - h + 14}h${w * 2}M${x - w} ${y - h + 22}h${w * 2}`, '#E8DCC6', 3) });

// ---------------- the back yard: chalk outline, washing, bicycle shed, ground-floor windows
setSeed(41);
A['c-sansau'] = wrap(800, 560, (() => { const floor = 330, W = (x, y, on) => S(box(x - 6, y - 6, 78, 78), C.green2, { h: 1 }) + S(box(x, y, 66, 66), on ? C.lamp : '#7F949C', { c2: path(`M${x} ${y}h40l-30 66h-10Z`, '#FFFFFF', 'opacity=".25"') }) + line(`M${x + 33} ${y}v66` + range(5).map(i => `M${x + 11 * (i + 1)} ${y}v66`).join(''), C.iron, 2) + line(`M${x + 33} ${y}v66M${x} ${y + 22}h66`, C.green2, 5) + S(box(x - 12, y + 72, 90, 9), '#BDB7A0', { w: 2 });
  return rect(-5, -5, 810, 570, C.wall) + rect(-5, 0, 810, 60, '#CDB273') + S(box(-5, 60, 810, 14), '#B9AE92', { h: 1 }) + S(box(-5, 300, 810, 34), '#8B8F84', { h: 1 })
    + strokes(0, 80, 760, 210, 40, '#A98A4C', { len: 50, o: .4 }) + dots(0, 74, 800, 220, 90, '#A98A4C', 1.6, .4) + path('M600 74Q590 170 606 300H640Q628 160 640 74Z', '#9C8A5E', 'opacity=".45"')
    + W(120, 130) + W(260, 130) + W(400, 130) + [150, 292, 434].map(x => S(box(x - 24, 6, 60, 38), '#7F949C', { w: 2 }) + line(`M${x - 24} 24h60M${x + 6} 6v38`, C.green2, 4)).join('')
    + S(box(566, 0, 13, 330), '#7E8890', { h: 1 }) + [60, 180, 290].map(y => S(box(561, y, 23, 9), C.iron, { w: 1.8 })).join('') + S('M566 322H579Q582 344 604 344V356Q568 356 566 322Z', '#7E8890')
    // back door of the ground-floor flat
    + S(box(676, 120, 92, 214), C.green2, { h: 1 }) + S(box(686, 130, 72, 204), C.green) + S(box(696, 142, 52, 76), '#7F949C', { w: 2.2 }) + line('M722 142v76M696 180h52', C.green2, 4) + S(box(696, 232, 52, 86), lit(C.green, .12), { w: 2, h: 1 }) + circ(694, 226, 5, C.gold, `stroke="${C.ink}" stroke-width="2"`) + S(box(662, 104, 120, 14), '#A9A596', { h: 1 }) + S(box(664, 330, 116, 14), '#A9A596')
    // ground
    + S(poly([-5, floor], [805, floor], [805, 565], [-5, 565]), '#B4B0A2', { w: 2.4 }) + line('M-5 398H805M-5 480H805M130 332L20 560M330 332L300 560M520 332L560 560M700 332L800 520', '#8A877A', 2, 'opacity=".7"') + dots(0, 340, 800, 220, 120, '#7D7A6E', 1.8, .4) + shade(poly([-5, 333], [805, 333], [805, 372], [-5, 352]), .2)
    // chalk ring on the ground at the foot of the wall, wet patch from the tank beside it
    + ell(470, 420, 130, 34, '#8E8E88', 'opacity=".45"') + g('translate(440 418)', line('M-104 -6Q-110 -28 -84 -30Q-62 -30 -58 -14Q-20 -26 26 -20Q58 -34 92 -26L94 -14L48 -8Q80 2 104 12L98 24Q56 18 26 8Q-20 16 -58 4Q-66 18 -88 14Q-104 10 -104 -6Z', '#FFFDF2', 6) + line('M-104 -6Q-110 -28 -84 -30Q-62 -30 -58 -14Q-20 -26 26 -20Q58 -34 92 -26L94 -14L48 -8Q80 2 104 12L98 24Q56 18 26 8Q-20 16 -58 4Q-66 18 -88 14Q-104 10 -104 -6Z', '#C8C4B4', 1.4))
    + range(4).map(i => { const p = [[300, 392], [580, 392], [620, 462], [276, 462]][i]; return S(`M${p[0] - 9} ${p[1]}L${p[0]} ${p[1] - 32}L${p[0] + 9} ${p[1]}Z`, '#D9682F', { w: 2, c2: rect(p[0] - 10, p[1] - 18, 20, 7, '#FFF') }); }).join('') + line('M300 372Q440 384 580 372Q606 400 620 442Q440 458 276 442Q286 400 300 372', '#E8C547', 3.4)
    // washing line
    + line('M262 238Q420 276 600 236', C.ink, 2) + S('M286 246L346 256L344 326L288 318Z', '#C96A5A', { h: 1 }) + S('M372 259H424L430 346H406L399 294L392 346H366Z', '#5F7E9C', { h: 1 }) + S('M452 258L518 250L520 322Q486 332 454 324Z', '#EDE5CC', { h: 1 }) + [[292, 246], [340, 254], [378, 258], [418, 258], [458, 256], [512, 249]].map(([x, y]) => line(`M${x} ${y - 5}v11`, C.wood2, 4)).join('')
    // bicycle shed, the rota in a plastic sleeve on its post
    + S(poly([-5, 226], [196, 236], [212, 272], [-5, 262]), '#7C8C92', { h: 1, c2: cols([-5, 226], [196, 236], [212, 272], [-5, 262], 13, C.iron, 1.8) }) + at(12, 458, .92, D.xedap()) + at(30, 500, 1, D.xedap()) + line('M196 270V500', C.ink, 13) + line('M196 270V500', C.wood, 8)
    + S(box(164, 290, 64, 84), '#DCE8EA', { w: 2.4 }) + S(box(170, 296, 52, 72), C.paper, { w: 1.6 }) + line('M178 306H214', C.red, 4) + line(range(6).map(i => `M177 ${316 + i * 8.4}h15M198 ${316 + i * 8.4}h${14 + (i * 5) % 6}`).join(''), C.violet, 2.2) + line('M168 294l16 -2M222 372l-14 0', '#FFFFFF', 3)
    + g('translate(520 10)', S(box(28, 470, 110, 60), '#A65F47', { h: 1, c2: line('M28 490h110M28 510h110M64 470v20M100 490v20M64 510v20', '#6E3A2C', 2) }) + S('M20 470H146V458H20Z', '#C9C2AE', { w: 2 }) + at(84, 460, .8, D.chau())); })());

// ---------------- the roof: tank in the middle, west hut left, east hut right, low parapet in front of us
setSeed(52);
A['c-santhuong'] = wrap(800, 560, (() => { const c = cam(400, 150, 420, 600), hut = (x0, x1, z0, z1, h, dx, inner) => c.bx(x0, x1, 0, h, z0, z1, '#CDB77E', { h: 0 }) + c.bx(x0 - 14, x1 + 14, h, h + 12, z0 - 14, z1 + 10, '#A9A596') + inner;
  const door = (X, col, o = '') => { const a = c.p(X, 196, 1000), s = c.s(1000), w = 92 * s, h = 196 * s; return S(box(a[0] - 4, a[1] - 4, w + 8, h + 4), C.iron) + S(box(a[0], a[1], w, h), col, { h: 1, c2: strokes(a[0], a[1], w, h, 26, '#6E3A22', { len: 9, ang: 3, t: 2.4, o: .6 }) }) + line(`M${f1(a[0])} ${f1(a[1] + h * .5)}h${f1(w)}`, C.ink, 2) + o; };
  const L = c.p(-560, 0, 1000), T = c.s(820);
  return sky(290) + skyline(232, '#A9B4B8') + chimney(176, 236, 120, 22) + S(box(60, 196, 150, 40), '#9FA6A2', { w: 1.8, c2: line(range(5).map(i => `M${60 + i * 30} 214l15 -18v40`).join(''), C.con2, 2) }) + skyline(250, '#8E9BA0') + range(6).map(i => line(`M${90 + i * 120} 244v-22M${82 + i * 120} 222h16`, C.con2, 1.8)).join('')
    // north parapet and floor
    + c.bx(-800, 800, 0, 70, 1500, 1520, '#BDB9A9') + S(c.q([-900, 0, 560], [900, 0, 560], [900, 0, 1500], [-900, 0, 1500]), '#ADAEA6') + line([640, 740, 860, 1000, 1200].map(z => open(c.p(-900, 0, z), c.p(900, 0, z))).join('') + [-600, -400, -200, 0, 200, 400, 600].map(x => open(c.p(x, 0, 560), c.p(x, 0, 1500))).join(''), '#83857E', 1.6, 'opacity=".6"') + dots(0, 300, 800, 200, 140, '#7D7F78', 1.7, .4)
    // damp left by the overflow
    + path('M286 446Q240 470 300 496Q420 520 520 498Q600 478 540 446Z', '#7F8A90', 'opacity=".5"')
    // west hut: rusty door shut, a slot in its wall with a dead bulb behind it
    + shade(c.q([-640, 0, 1000], [-300, 0, 1000], [-260, 0, 880], [-600, 0, 880]), .16) + hut(-640, -380, 1000, 1240, 240, 0, door(-606, '#9A5C3C', (() => { const a = c.p(-520, 100, 1000); return line(`M${f1(a[0] - 6)} ${f1(a[1] - 6)}v14`, C.ink, 5); })()))
    + (() => { const a = c.p(-484, 196, 1000); return S(box(a[0], a[1], 44, 44), '#2E3344', { h: 1 }) + at(a[0] + 22, a[1], .62, D.bong(8, 0)) + line(range(3).map(i => `M${f1(a[0] + 11 * (i + 1))} ${f1(a[1])}v44`).join(''), C.iron, 2.4); })()
    // east hut: door open inwards, its bolt bent
    + shade(c.q([380, 0, 1000], [700, 0, 1000], [740, 0, 880], [420, 0, 880]), .16) + hut(380, 640, 1000, 1240, 240, 0, (() => { const a = c.p(420, 196, 1000), s = c.s(1000), w = 100 * s, h = 196 * s; return S(box(a[0] - 4, a[1] - 4, w + 8, h + 4), C.iron) + S(box(a[0], a[1], w, h), '#2A2E3C', { h: 2 }) + S(poly([a[0] + w, a[1]], [a[0] + w + 44, a[1] + 12], [a[0] + w + 44, a[1] + h + 16], [a[0] + w, a[1] + h]), '#6E8C88', { h: 1 }) + line(`M${f1(a[0] + w + 6)} ${f1(a[1] + h * .52)}l18 5l16 -14`, C.ink, 9) + line(`M${f1(a[0] + w + 6)} ${f1(a[1] + h * .52)}l18 5l16 -14`, C.steel, 5) + S(box(a[0] + w + 10, a[1] + h * .45, 9, 18), C.iron, { w: 1.8 }); })())
    // pigeon loft
    + (() => { const s = c.bx(210, 350, 60, 190, 960, 1040, '#A9764C') + [222, 336].map(x => c.bx(x, x + 8, 0, 60, 960, 968, C.wood2, { w: 1.6 })).join('') + c.bx(200, 360, 190, 200, 950, 1050, '#7C8C92'), a = c.p(218, 184, 960); return s + range(2).map(r => range(3).map(k => S(box(a[0] + k * 27, a[1] + r * 38, 23, 32), '#3A3030', { w: 1.8 })).join('')).join('') + line(range(14).map(i => `M${f1(a[0] + i * 6)} ${f1(a[1])}v70`).join(''), C.con, 1.2) + at(a[0] + 14, a[1] + 30, .42, D.chim()) + at(a[0] + 66, a[1] + 68, .42, D.chim('#E4E2D8')); })()
    // water tank with a rim and a tin lid roof
    + shade(c.q([-210, 0, 780], [230, 0, 780], [260, 0, 720], [-180, 0, 720]), .2)
    + c.bx(-210, 170, 0, 116, 780, 1010, '#B9B7AA', { top: '#8FA6AE' }) + S(c.q([-196, 116, 800], [156, 116, 800], [156, 116, 990], [-196, 116, 990]), '#5F8794', { w: 2 }) + strokes(300, 296, 190, 34, 16, '#CFE3E4', { len: 40, t: 2, o: .8 })
    + [[-196, 800], [152, 800], [-196, 985], [152, 985]].map(([x, z]) => c.bx(x, x + 7, 116, 210, z, z + 7, C.iron, { w: 1.6 })).join('') + S(c.q([-230, 212, 860], [190, 212, 860], [180, 240, 1040], [-220, 240, 1040]), '#8A979C', { h: 1, c2: cols(c.p(-220, 240, 1040), c.p(180, 240, 1040), c.p(190, 212, 860), c.p(-230, 212, 860), 14, C.iron, 1.8) }) 
    // flask, one cup, torch on the front rim
    + (() => { const a = c.p(-86, 116, 780), b = c.p(-30, 116, 780), d = c.p(56, 116, 780); return at(a[0], a[1] + 3, .3, D.phich()) + at(b[0], b[1] + 4, .5, D.chen({ tea: 1 })) + at(d[0], d[1] + 5, .36, D.denpin()); })()
    // valve and pipe on the right side
    + (() => { const a = c.p(196, 96, 790); return line(`M${f1(a[0] - 22)} ${f1(a[1])}H${f1(a[0] + 22)}V${f1(a[1] + 88)}`, C.ink, 14) + line(`M${f1(a[0] - 22)} ${f1(a[1])}H${f1(a[0] + 22)}V${f1(a[1] + 88)}`, '#7E8890', 9) + S(box(a[0] + 12, a[1] + 26, 20, 20), C.gold, { w: 2, h: 1 }) + line(`M${f1(a[0] + 32)} ${f1(a[1] + 36)}h14`, C.ink, 6) + line(oval(a[0] + 50, a[1] + 36, 7, 15), C.ink, 8) + line(oval(a[0] + 50, a[1] + 36, 7, 15), C.red, 4.4); })()
    + at(222, 470, .8, D.chim()) + at(640, 452, .7, D.chim('#E4E2D8'))
    // south parapet, 70 cm, then the drop
    + S(c.q([-900, 70, 640], [900, 70, 640], [900, 70, 662], [-900, 70, 662]), '#D3CFBD') + S(poly([-5, c.p(0, 70, 640)[1]], [805, c.p(0, 70, 640)[1]], [805, 565], [-5, 565]), '#C2B78F', { h: 1 }) + dots(0, 490, 800, 70, 50, '#8F8660', 1.8, .5) + shade(box(330, 478, 130, 8), .12) + line('M-5 532H805', '#8F8660', 5) ; })());

// ---------------- the teacher's room
setSeed(63);
A['c-p401'] = wrap(800, 560, (() => { const c = room({ wall: '#E2CB8C', dado: '#7DA294', tile: '#C08468' }); let s = c.back;
  s += path(c.q([-130, 0, 560], [70, 0, 560], [-30, 0, 330], [-240, 0, 330]), C.glow, 'opacity=".4"');
  s += win(c, -110, 112, 150, 118, { view: rect(0, 60, 160, 70, '#A9B7B4') + path('M0 70h40v-22h30v14h50v-26h30v80H0Z', '#8E9C9C') });
  s += S('M' + [[c.p(-128, 236, 620)[0], c.p(-128, 236, 620)[1]]].join() + 'h26q8 60 -8 128h-22Z', '#D9826A', { h: 1 }) + S('M' + c.p(62, 236, 620).join() + 'h-26q-8 60 8 128h22Z', '#D9826A', { h: 1 });
  // bookcase
  s += shelf(c, 92, 232, 210, 4, { fill: (i, x, y, w, h) => books(x, y, w, h, i === 3 ? .7 : 1) });
  // altar shelf with the photograph of his wife, key hangs behind it
  s += c.bx(-324, -206, 176, 183, 560, 618, C.wood2) + onWall(c, -286, 186, 44, 58, '#3A2A26') + onWall(c, -280, 192, 32, 46, '#D8CDB4') + (() => { const a = c.p(-264, 216, 620); return S(`M${a[0] - 13} ${a[1] + 22}q2 -17 13 -17q11 0 13 17Z`, '#5C6476', { w: 1.6 }) + S(oval(a[0], a[1] - 4, 8, 10), C.skin, { w: 1.6 }) + path(`M${a[0] - 9} ${a[1] - 4}q0 -13 9 -13q9 0 9 13q-4 -7 -9 -7q-5 0 -9 7Z`, '#3A3438'); })() + put(c, -304, 183, 570, .36, S('M-20 0Q-26 -40 0 -44Q26 -40 20 0Z', '#4F7FA0', { h: 1 }) + line('M-6 -44V-96M4 -44V-104M12 -44V-90', '#A8322A', 3)) + put(c, -222, 183, 570, .36, S('M-30 -10Q0 14 30 -10Z', '#EFE8D4') + [-14, 4, 18].map(x => S(oval(x, -16, 12), '#E0A33A', { w: 2 })).join(''));
  // small shelf with the page-a-day calendar
  s += c.bx(-194, -124, 122, 128, 580, 618, C.wood) + put(c, -160, 128, 590, 1, S('M-24 0L-20 -52H20L24 0Z', '#5C4034', { w: 2.4 }) + S('M-19 -4L-16 -46H16L19 -4Z', C.paper, { w: 1.8 }) + rect(-15, -46, 30, 9, C.red) + line('M-12 -28H12M-13 -21H13M-14 -14H4', C.violet, 2.2) + line('M-10 -50v8M10 -50v8', C.ink, 3));
  // bed with the chest under it
  s += c.bx(-326, -150, 34, 46, 330, 560, '#9C6E48') + c.bx(-326, -150, 46, 62, 332, 558, '#C6D2C8', { top: '#DCE4D6' }) + S(c.q([-326, 62, 470], [-160, 62, 470], [-160, 64, 555], [-326, 64, 555]), '#F1E9D2') + S(c.q([-326, 62, 332], [-150, 62, 332], [-150, 62, 440], [-326, 62, 440]), '#A65F6A', { h: 1, c2: '' }) + c.bx(-156, -150, 0, 90, 552, 560, C.wood2, { w: 1.6 });
  
  // writing desk at the window, seen from the side of the chair
  s += put(c, -196, 0, 420, .34, D.ruong(1));
  s += table(c, -112, 84, 76, 400, 520, '#A8744A', 3);
  s += put(c, -86, 76, 500, .5, D.denban(0)) + put(c, 50, 76, 450, .4, S('M-90 0L-70 -34H86L70 0Z', '#7A4B34', { h: 1 }) + [[-46, -16], [-4, -20], [38, -16], [10, -6]].map(([x, y]) => at(x, y, .8, D.chen())).join('')) + put(c, -42, 76, 480, .4, D.lomuc(C.violet, .6, 1)) + put(c, -8, 76, 496, .6, D.chong(60, 6, 5, '#C9D2DA'))
    + sheet(c, -88, 76, 410, 44, 34, 0, 5, C.paper, C.violet) ;
  s += chair(c, 6, 330, 2);
  // low table with the chessboard and score sheets
  s += table(c, 116, 236, 42, 400, 500, '#8A5A3A') + D.banco(c.p(130, 42, 488), c.p(204, 42, 488), c.p(204, 42, 412), c.p(130, 42, 412), 1, 5) + sheet(c, 210, 42, 420, 22, 40, 0, 4, '#E8DFC4', C.ink);
  // an envelope pinned by the door side, winter coat on a peg
  s += c.bx(262, 330, 0, 290, 560, 620, '#A65F47', { side: '#8A4A38', front: { c2: (() => { const a = c.p(262, 290, 560), b = c.p(330, 0, 560); return line(range(20).map(i => `M${f1(a[0])} ${f1(a[1] + i * 17)}H${f1(b[0])}` + [0, 1, 2].map(k => `M${f1(a[0] + 14 + k * 30 + (i % 2) * 14)} ${f1(a[1] + i * 17)}v17`).join('')).join(''), '#6E3A2C', 1.7); })() } });
  // shopping list pinned by the door, on the left wall
  s += S(c.q([-327, 118, 530], [-327, 178, 530], [-327, 178, 616], [-327, 118, 616]), C.paper, { w: 2.2 }) + line(range(6).map(i => open(c.p(-326, 168 - i * 8, 540), c.p(-326, 168 - i * 8, i % 2 ? 600 : 584))).join(''), C.violet, 2) + (() => { const a = c.p(-326, 175, 572); return circ(a[0], a[1], 4, C.red, `stroke="${C.ink}" stroke-width="1.4"`); })();
  return s; })());

// ---------------- the gate and the porter's lodge
setSeed(74);
A['c-cong'] = wrap(800, 560, (() => { let s = sky(250) + skyline(238, '#A9B4B8') + S(box(330, 206, 150, 64), '#C6A98C', { h: 1, w: 2 }) + S(range(5).reduce((d, i) => d + `L${330 + i * 30} 178L${360 + i * 30} 206`, 'M330 206') + 'Z', '#8A979C', { h: 1, w: 2 }) + range(5).map(i => rect(340 + i * 29, 222, 16, 20, '#5F6F78')).join('') + chimney(452, 206, 130, 26) + [[540, 226, 70], [612, 214, 60], [672, 222, 80]].map(([x, y, w]) => S(box(x, y, w, 50), '#E2D3A6', { w: 2 }) + S(poly([x - 6, y], [x + w + 6, y], [x + w - 6, y - 18], [x + 6, y - 18]), '#A9604A', { w: 2, h: 1 }) + rect(x + 12, y + 14, 14, 14, '#5F6F78')).join('');
  s += S(poly([-5, 270], [805, 270], [805, 565], [-5, 565]), '#B7AE98') + S(poly([416, 270], [474, 270], [760, 565], [200, 565]), '#A39F92', { w: 2 }) + dots(0, 300, 800, 260, 150, '#7E7A6C', 1.8, .4);
  // gate: pillars, two iron leaves shut
  const post = x => S(box(x, 168, 40, 290), '#C9A862', { h: 1 }) + S(box(x - 7, 154, 54, 18), '#A9A596', { h: 1 }) + S(oval(x + 20, 142, 14), '#EDE4CC');
  const leaf = (x, w) => S(box(x, 214, w, 9), C.green2, { w: 2 }) + S(box(x, 330, w, 9), C.green2, { w: 2 }) + S(box(x, 430, w, 9), C.green2, { w: 2 }) + range(Math.floor(w / 17)).map(i => line(`M${x + 9 + i * 17} 200V446`, C.ink, 7) + line(`M${x + 9 + i * 17} 200V446`, C.green, 4) + path(`M${x + 3 + i * 17} 202l6 -15l6 15Z`, C.ink)).join('');
  s += post(330) + post(646) + leaf(372, 134) + leaf(510, 134) + at(508, 372, .36, D.khoa());
  s += line('M690 440H805M690 220H805', C.ink, 3) + S(box(688, 200, 120, 260), '#B98F5C', { h: 1, c2: line(range(9).map(r => `M688 ${222 + r * 28}h120` + range(4).map(i => `M${700 + i * 36 + (r % 2) * 18} ${222 + r * 28}v28`).join('')).join(''), '#7C5636', 1.8) });
  // the lodge, wall open to the road: counter window, telephone, key ring
  s += S(poly([-5, 90], [300, 118], [300, 500], [-5, 545]), '#E2CB8C', { h: 0 }) + S(poly([-5, 66], [322, 100], [316, 124], [-5, 94]), '#9A5B45', { h: 1 }) + S(poly([-5, 400], [300, 392], [300, 500], [-5, 545]), '#6F9484', { h: 1 });
  s += S(box(20, 150, 112, 130), C.green2, { h: 1 }) + S(box(28, 158, 96, 114), '#3B4458') + at(76, 158, .7, D.bong(14, 1)) + line('M40 176h20M50 170v12', C.ink, 4) + S('M32 200Q34 178 52 178Q70 178 72 200Q52 192 32 200Z', '#8A9262', { w: 2, h: 1 }) + S('M24 206Q52 186 80 206Q52 198 24 206Z', '#7A8255', { w: 2 }) + S('M84 272V232L92 222H112L120 232V272Z', C.wood2, { w: 2, h: 1 }) + S(poly([6, 276], [148, 276], [160, 296], [-4, 296]), C.wood, { w: 2.4 }) + S(box(-4, 296, 164, 34), dim(C.wood, .12), { h: 1 }) + S(box(20, 301, 58, 22), C.wood, { w: 2 }) + circ(49, 312, 3.4, C.ink) + S(box(90, 301, 58, 22), C.wood, { w: 2 }) + circ(119, 312, 3.4, C.ink);
  // pigeonholes for the post, one row per floor
  s += S(poly([164, 150], [292, 156], [292, 330], [164, 338]), C.wood2, { h: 1 }) + range(4).map(r => range(8).map(i => { const q = (u, v) => lerp(lerp([168, 154], [288, 160], u), lerp([168, 334], [288, 326], u), v), a = q(i / 8 + .012, r / 4 + .03), b = q((i + 1) / 8 - .012, r / 4 + .03), d = q((i + 1) / 8 - .012, (r + 1) / 4 - .05), e = q(i / 8 + .012, (r + 1) / 4 - .05); const clean = r === 1 && i === 4; return S(poly(a, b, d, e), clean ? '#8A6A48' : '#33262A', { w: 1.6 }) + (clean ? '' : line(open(lerp(e, d, .1), lerp(e, d, .9)), '#B9B2A0', 3, 'opacity=".6"')) + (R(1) < .28 && !clean ? S(poly(lerp(e, a, .7), lerp(d, b, .6), d, e), C.paper, { w: 1.3 }) : '') + line(open(lerp(e, d, .25), lerp(e, d, .75)), '#F1E8CE', 3.4, 'transform="translate(0 6)"'); }).join('')).join('');
  s += S(box(176, 356, 96, 10), C.wood, { w: 2 }) + line('M184 366V470M262 366V462', C.ink, 7) + at(224, 356, .92, S('M-40 0L-30 -34H30L40 0Z', '#2A2C38', { h: 1 }) + circ(0, -16, 12, '#DDD', `stroke="${C.ink}" stroke-width="2"`) + range(8).map(i => circ(Math.cos(i * .785) * 8, -16 + Math.sin(i * .785) * 8, 1.6, C.ink)).join('') + S('M-52 -36Q-50 -58 0 -58Q50 -58 52 -36L34 -34Q0 -44 -34 -34Z', '#2A2C38')) + line('M258 354q14 22 4 48', C.ink, 2.4);
  s += at(610, 524, .9, D.xedap());
  return s; })());

// ---------------- the old reading room of the mill: empty shelves, one table, one chair, one lamp
setSeed(85);
A['c-phongdoc'] = wrap(800, 560, (() => { const c = room({ cx: 420, wall: '#B8BFB6', dado: '#8C8674', tile: '#9C8F80', light: 'r' }); let s = c.back;
  s += win(c, -60, 120, 130, 120, { sky: '#C9D6DA', view: rect(0, 70, 150, 60, '#A7AFA8') + chimney(100, 90, 74, 16) + path('M0 84h30l12 -14l12 14l12 -14l12 14h60v40H0Z', '#8C9A98') });
  s += line(open(c.p(-200, 290, 620), c.p(-190, 252, 620), c.p(-206, 226, 620)), C.ink, 1.8);
  // two shelves with nothing on them but dust, one fallen board
  s += shelf(c, -318, -92, 230, 5, { col: '#8C7560', fill: (i, x, y, w) => line(`M${x} ${y - 2}h${w}`, '#D8D2C2', 4, 'opacity=".7"') + (i === 1 ? books(x + w - 34, y, 34, 40) : '') });
  s += shelf(c, 118, 312, 230, 5, { col: '#8C7560', fill: (i, x, y, w) => line(`M${x} ${y - 2}h${w}`, '#D8D2C2', 4, 'opacity=".7"') });
  s += path(c.q([-250, 0, 300], [-60, 0, 300], [-10, 0, 372], [-90, 0, 400]), '#C9BBA4', 'opacity=".55"') + dots(110, 470, 120, 80, 1, '#000', 0, 0) + dots(80, 392, 640, 160, 170, '#D8D0BC', 1.7, .5);
  // pool of lamplight, table with ream, ink, pen, a typed page of rules; drawer in front
  s += ell(c.p(0, 0, 420)[0], c.p(0, 0, 420)[1], 260, 60, C.glow, 'opacity=".28"') + table(c, -106, 112, 78, 372, 490, '#8E6244', 1);
  s += put(c, -74, 78, 470, .5, D.denban(1, '#3E5F7A'));
  const p = c.p(20, 78, 430);
  s += S(c.q([-16, 78, 400], [44, 78, 400], [44, 78, 466], [-16, 78, 466]), '#D8D0BC', { w: 2 }) + c.bx(-14, 42, 78, 82, 402, 464, C.paper, { w: 1.8, h: 0, top: '#FBF6E6' });
  s += put(c, 66, 78, 440, .5, D.lomuc('#2B4A6A', .4)) + put(c, 66, 79, 396, .34, D.but()) + sheet(c, -88, 78, 382, 46, 46, 0, 7, C.paper, C.ink);
  s += chair(c, 74, 296, 2, '#7A5138');
  s += S(c.q([-328, 60, 300], [-328, 240, 300], [-328, 240, 420], [-328, 60, 420]).replace(/^/, ''), '#7E8C7A', { h: 1 }) + circ(c.p(-327, 120, 408)[0], c.p(-327, 120, 408)[1], 6, C.gold, `stroke="${C.ink}" stroke-width="2"`);
  return s; })());

// ---------------- the dressmaker's room: sewing machine, dress form, cloth, something square under a cover
setSeed(96);
A['c-p408'] = wrap(800, 560, (() => { const c = room({ cx: 390, wall: '#D9C7C9', dado: '#8878A0', tile: '#B98A78' }); let s = c.back;
  s += win(c, -40, 116, 132, 118, { view: rect(0, 66, 150, 60, '#A9B7B4') }) + S('M' + c.p(-62, 242, 620).join() + 'h34q10 70 -10 140h-24Z', '#7FA58A', { h: 1 }) + S('M' + c.p(114, 242, 620).join() + 'h-34q-10 70 10 140h24Z', '#7FA58A', { h: 1 });
  // rolls of cloth on a shelf
  s += shelf(c, -318, -128, 214, 4, { col: '#A97E58', fill: (i, x, y, w, h) => range(5).map(k => { const col = ['#B5475A', '#4F7A9A', '#E0B95A', '#6E9C72', '#8A6AA6', '#D98A62'][(i * 2 + k) % 6], X = x + 3 + k * (w - 6) / 5, bw = (w - 10) / 5; return S(round(X, y - h * .72, bw - 2, h * .7, 4), col, { w: 1.6, h: 1 }) + line(oval(X + bw / 2 - 1, y - h * .36, 5), C.ink, 1.4); }).join('') });
  // two ao dai on a rail, wall clock
  s += line(open(c.p(130, 236, 610), c.p(316, 236, 610)), C.ink, 6) + [[156, '#C9405A'], [214, '#F0E2D0'], [272, '#4E8FA6']].map(([X, col]) => { const a = c.p(X, 236, 610); return line(`M${a[0]} ${a[1] - 4}v12`, C.ink, 2.4) + S(`M${a[0] - 8} ${a[1] + 8}h16l22 12l8 62l-10 2l-9 -40l-2 44l12 72h-20l-5 -52l-5 52h-20l10 -72l-4 -44l-9 40l-10 -2l8 -62Z`, col, { h: 1, w: 2 }); }).join('');
  s += (() => { const a = c.p(-86, 236, 620); return S(oval(a[0], a[1], 24), '#8E5E3C') + S(oval(a[0], a[1], 18), C.paper) + line(`M${a[0]} ${a[1]}v-13M${a[0]} ${a[1]}l9 6`, C.ink, 2.6) + range(12).map(i => circ(a[0] + Math.cos(i * .5236) * 14.5, a[1] + Math.sin(i * .5236) * 14.5, 1.2, C.ink)).join(''); })();
  // appointment book on a nail
  s += (() => { const a = c.p(-104, 184, 620); return line(`M${a[0] + 17} ${a[1] - 12}L${a[0]} ${a[1]}M${a[0] + 17} ${a[1] - 12}L${a[0] + 34} ${a[1]}`, C.ink, 2) + S(box(a[0], a[1], 36, 48), '#3E6A8A', { w: 2.4, h: 1 }) + S(box(a[0] + 6, a[1] + 8, 24, 14), C.paper, { w: 1.6 }) + line(`M${a[0] + 4} ${a[1]}v48`, C.ink, 2) + line(`M${a[0] + 38} ${a[1] + 4}v36`, C.gold, 4); })();
  // dress form
  s += put(c, 196, 0, 470, 1, line('M0 0V-90M-30 0H30M-22 4L0 -14L22 4', C.ink, 7) + S('M-34 -92Q-38 -128 -24 -150Q-46 -186 -26 -212Q-12 -222 -8 -236H8Q12 -222 26 -212Q46 -186 24 -150Q38 -128 34 -92Q0 -80 -34 -92Z', '#D9BE9A', { h: 1 }) + S('M-34 -92Q-38 -128 -24 -150Q-46 -186 -26 -212L0 -196L26 -212Q46 -186 24 -150Q38 -128 34 -92L44 -30Q0 -16 -44 -30Z', '#B5475A', { h: 1 }) + line('M-12 -238H12', C.ink, 7) + line('M2 -196Q18 -190 24 -170', C.gold, 3));
  // work table: covered machine on the left, sewing machine on the right, fabrics between
  s += table(c, -186, 116, 76, 400, 520, '#A8744A', 2);
  s += put(c, -128, 76, 440, .95, D.khan(0));
  s += put(c, -40, 76, 470, .9, S('M-34 0Q-30 -22 6 -20Q36 -20 36 0Z', '#4E8FA6', { h: 1 }) + S('M-26 -16Q-10 -32 14 -28Q30 -24 28 -14Z', '#E0B95A', { h: 1 })) + put(c, -56, 76, 412, .3, line('M0 0L50 -22M0 -20L50 0', C.ink, 8) + line('M0 0L50 -22M0 -20L50 0', C.steel, 4) + S(oval(-10, 4, 12, 8) + oval(-10, -24, 12, 8), 'none', { rim: 0, w: 6 }));
  s += put(c, 56, 76, 450, .82, S('M-60 0H60V-12H-60Z', '#5C3B28', { h: 1 }) + S('M-46 -12V-30H20V-56H-40Q-52 -56 -52 -70Q-52 -80 -40 -80H34Q46 -80 46 -66V-12Z', '#23262F', { h: 1, c2: line('M-30 -68H30', C.gold, 3) }) + line('M-44 -56V-26', C.steel, 4) + S(oval(56, -52, 8, 20), C.steel, { h: 1 }) + S(box(-8, -98, 12, 18), '#C9405A', { w: 2 }));
  s += chair(c, 34, 322, 2) + (() => { const a = c.p(-66, 0, 420); return S(oval(a[0], a[1] + 20, 40, 16), '#C9A46A', { h: 1 }) + range(6).map(i => S(oval(a[0] - 22 + i * 9, a[1] + 6 + (i % 2) * 6, 9, 6), ['#B5475A', '#4F7A9A', '#E0B95A'][i % 3], { w: 1.6 })).join(''); })() + [[250, 508], [290, 522], [560, 516], [500, 540], [330, 500]].map(([x, y], i) => line(`M${x} ${y}q10 -8 20 0t14 4`, ['#B5475A', '#4F7A9A', '#E0B95A'][i % 3], 3)).join('');
  return s; })());

// ---------------- the gold shop: glass counter, safe, a big calendar over part of the wall, plaster dust under it
setSeed(107);
A['c-tiemvang'] = wrap(800, 560, (() => { const c = room({ cx: 380, wall: '#E6D3A0', dado: '#B0604C', tile: '#D3C8B0', dh: 90 }); let s = c.back;
  // calendar on the east side of the back wall (the right)
  s += onWall(c, 94, 88, 108, 160, '#FBF4E0') + (() => { const a = c.p(94, 248, 620); return S(box(a[0], a[1], 108, 92), '#C93E3A', { c2: range(3).map(i => circ(a[0] + 26 + i * 28, a[1] + 50 - (i % 2) * 14, 13, '#F2B9C4') + circ(a[0] + 26 + i * 28, a[1] + 50 - (i % 2) * 14, 5, C.gold)).join('') + line(`M${a[0] + 10} ${a[1] + 92}Q${a[0] + 50} ${a[1] + 40} ${a[0] + 100} ${a[1] + 26}`, '#5C3B28', 4) }) + line(range(4).map(r => range(7).map(i => `M${a[0] + 12 + i * 13} ${a[1] + 106 + r * 13}h7`).join('')).join(''), C.ink, 3) + line(`M${a[0] + 54} ${a[1]}v-9`, C.ink, 4); })();
  s += path(c.q([88, 0, 618], [214, 0, 618], [226, 0, 530], [84, 0, 540]), '#F2EEE2', 'opacity=".95"') + dots(c.p(90, 0, 600)[0], c.p(0, 0, 612)[1] - 4, 150, 34, 40, '#8E8A7C', 2, .7) + range(5).map(i => S(poly(...[[0, 0], [11, -8], [20, 1], [9, 8]].map(([x, y]) => [c.p(112 + i * 20, 0, 580)[0] + x, c.p(0, 0, 580)[1] + y + (i % 2) * 9])), '#B4664A', { w: 1.4 })).join('');
  // mirror shelf with jewellery, red lanterns, shop cat
  s += onWall(c, -190, 118, 230, 122, '#7A4A34', { h: 1 }) + onWall(c, -182, 126, 214, 106, '#C6D8DA') + [0, 1].map(r => line(open(c.p(-182, 162 + r * 36, 620), c.p(32, 162 + r * 36, 620)), C.wood2, 4) + range(6).map(i => { const a = c.p(-166 + i * 36, 163 + r * 36, 620); return i % 2 ? S(`M${a[0] - 10} ${a[1]}q0 -26 10 -26q10 0 10 26Z`, '#8E2E46', { w: 1.6 }) + line(`M${a[0] - 7} ${a[1] - 14}q7 14 14 0`, C.gold, 3) : line(oval(a[0], a[1] - 10, 9), C.ink, 6) + line(oval(a[0], a[1] - 10, 9), i % 4 ? '#5FA880' : C.gold, 3.4); }).join('')).join('');
  s += [-262, 262].map(X => { const a = c.p(X, 246, 560); return line(`M${a[0]} ${a[1] - 40}v20`, C.ink, 2) + S(oval(a[0], a[1], 26, 21), C.red, { h: 1, c2: line(`M${a[0] - 14} ${a[1] - 24}q-10 24 0 48M${a[0] + 14} ${a[1] - 24}q10 24 0 48`, '#7A1E1C', 2) }) + S(box(a[0] - 11, a[1] - 26, 22, 7), C.gold, { w: 1.8 }) + S(box(a[0] - 11, a[1] + 19, 22, 7), C.gold, { w: 1.8 }) + line(`M${a[0]} ${a[1] + 26}v20`, C.gold, 4); }).join('');
  // the safe
  s += c.bx(-322, -226, 0, 118, 500, 590, '#56687A') + (() => { const a = c.p(-274, 64, 500); return S(oval(a[0], a[1], 19), '#AEB9BE') + line(range(4).map(i => `M${a[0]} ${a[1]}L${f1(a[0] + Math.cos(i * 1.57 + .5) * 17)} ${f1(a[1] + Math.sin(i * 1.57 + .5) * 17)}`).join(''), C.ink, 3.4) + line(open(c.p(-316, 10, 500), c.p(-316, 110, 500), c.p(-232, 110, 500), c.p(-232, 10, 500)) + 'Z', C.ink, 2); })();
  // counter: glass case with trays
  s += shade(c.q([-200, 0, 360], [120, 0, 360], [120, 0, 340], [-200, 0, 340]), .25) + c.bx(-200, 104, 0, 52, 370, 450, '#8E5340') + c.bx(-200, 104, 52, 98, 370, 450, '#BFD6D8', { top: '#DCE9E8', h: 0 }) + range(4).map(i => { const X = -192 + i * 73; return S(c.q([X, 56, 371], [X + 66, 56, 371], [X + 62, 78, 371], [X + 4, 78, 371]), '#8E2E46', { w: 1.8 }) + range(6).map(k => { const a = c.p(X + 12 + k * 9, 68, 371); return line(oval(a[0], a[1], 5.4), i === 1 ? '#5FA880' : C.gold, 3.4); }).join(''); }).join('') + path(c.q([-180, 54, 370], [-120, 54, 370], [-90, 96, 370], [-150, 96, 370]), '#FFFFFF', 'opacity=".35"');
  // on the counter: scales, account book, abacus
  s += put(c, -138, 98, 410, .8, line('M0 0V-66M-42 -58H42', C.ink, 6) + line('M0 0V-66M-42 -58H42', C.gold, 3) + line('M-42 -58l-14 34h28ZM42 -58l-14 34h28Z', C.ink, 1.6) + S('M-60 -24H-24Q-28 -10 -42 -10Q-56 -10 -60 -24Z', C.gold, { w: 2 }) + S('M24 -24H60Q56 -10 42 -10Q28 -10 24 -24Z', C.gold, { w: 2 }) + S('M-20 0H20L14 -8H-14Z', C.gold, { w: 2 })) + S(c.q([-46, 98, 378], [44, 98, 378], [38, 98, 436], [-40, 98, 436]), '#2F5A78', { h: 1 }) + sheet(c, -40, 99, 384, 37, 46, 0, 6) + sheet(c, 0, 99, 384, 37, 46, 0, 6) + put(c, 78, 98, 424, .5, S(box(-36, -30, 72, 30), C.wood2, { w: 2 }) + line(range(4).map(i => `M-30 ${-25 + i * 7}h60`).join(''), '#E8D9B0', 1.4) + range(4).map(i => range(5).map(k => circ(-24 + k * 8 + (i % 2) * 14, -25 + i * 7, 3, '#C98A4A')).join('')).join(''));
  s += (() => { const a = c.p(226, 214, 620), b = c.p(322, 0, 620), w = b[0] - a[0], h = b[1] - a[1]; return S(box(a[0] - 7, a[1] - 7, w + 14, h + 7), C.wood2, { h: 1 }) + S(box(a[0], a[1], w, h), '#3A2A30') + range(8).map(i => S(`M${f1(a[0] + i * w / 8)} ${a[1]}h${f1(w / 8)}q${i < 4 ? -5 : 5} ${h * .5} ${i < 4 ? -4 : 4} ${f1(h * .93)}h${f1(-w / 8)}q${i < 4 ? 4 : -4} ${-h * .4} ${i < 4 ? 4 : -4} ${f1(-h * .93)}Z`, i % 2 ? '#C98A4A' : '#8E2E46', { w: 1.8, h: 1 })).join('') + S(box(a[0] - 3, a[1] - 2, w + 6, 12), C.gold, { w: 2 }); })(); return s; })());

// ---------------- the common room: long table, cabinet, key board, newspaper rack
setSeed(118);
A['c-phongsh'] = wrap(800, 560, (() => { const c = room({ cx: 400, wall: '#C8D2C0', dado: '#5C8A7A', tile: '#B07C62', light: 'r' }); let s = c.back;
  s += win(c, -56, 122, 128, 112, { view: rect(0, 60, 150, 60, '#C2B27E') });
  // tin cabinet with files
  s += c.bx(-318, -176, 0, 200, 560, 618, '#5F7F6A') + (() => { const a = c.p(-318, 200, 560), b = c.p(-176, 0, 560), w = b[0] - a[0], h = b[1] - a[1]; return [0, 1].map(i => S(box(a[0] + 8 + i * (w / 2 - 3), a[1] + 8, w / 2 - 12, h - 20), '#6F9079', { h: 1 }) + line(range(4).map(k => `M${a[0] + 22 + i * (w / 2 - 3)} ${a[1] + 24 + k * 7}h${w / 2 - 40}`).join(''), C.ink, 2.4)).join('') + S(box(a[0] + w / 2 - 22, a[1] + h * .42, 44, 9), C.iron, { w: 2 }) + at(a[0] + w / 2, a[1] + h * .42 + 44, .36, D.khoa()); })();
  s += put(c, -246, 200, 580, .9, D.chong(90, 7, 5));
  // key board: hooks with keys, one hook empty
  s += onWall(c, 98, 140, 96, 92, C.wood2, { h: 1 }) + range(3).map(r => range(5).map(i => { const a = c.p(108 + i * 19, 220 - r * 28, 620); return circ(a[0], a[1], 2.6, C.gold) + (r === 1 && i === 3 ? '' : line(oval(a[0], a[1] + 6, 4), C.steel, 2.4) + line(`M${a[0]} ${a[1] + 10}v12h4`, C.steel, 2.6)); }).join('')).join('');
  // newspaper rack on the right
  s += (() => { const a = c.p(222, 178, 590), b = c.p(318, 0, 590), w = b[0] - a[0]; return line(`M${a[0]} ${a[1]}V${b[1]}M${b[0]} ${a[1]}V${b[1]}`, C.ink, 9) + line(`M${a[0]} ${a[1]}V${b[1]}M${b[0]} ${a[1]}V${b[1]}`, C.wood, 5) + range(4).map(i => { const y = a[1] + 8 + i * 38; return S(`M${a[0] + 6} ${y}h${w - 12}l-3 44h${-(w - 18)}Z`, i % 2 ? C.old : '#E9E4D4', { w: 1.8 }) + rect(a[0] + 14, y + 8, w - 30, 7, C.ink, 'opacity=".7"') + bars(a[0] + 14, y + 22, w - 30, 3, 6, C.con2, 2) + line(`M${a[0] - 4} ${y}h${w + 8}`, C.ink, 6) + line(`M${a[0] - 4} ${y}h${w + 8}`, C.wood, 3); }).join(''); })();
  // flag-red banner without letters, loudspeaker, wall clock
  s += onWall(c, -96, 252, 214, 24, C.red) + line(open(c.p(-80, 264, 620), c.p(100, 264, 620)), C.gold, 5, 'stroke-dasharray="14 9"') + put(c, 176, 252, 620, .6, S('M-20 -20L30 -44V34L-20 10Z', '#7E8890', { h: 1 }) + S(oval(30, -5, 10, 39), '#4A525B') + S(box(-36, -20, 16, 30), '#5F6A70'));
  // long table and benches
  s += range(3).map(i => chair(c, -130 + i * 100, 510, 1)).join('') + table(c, -170, 180, 76, 360, 500, '#A8744A');
  s += S(c.q([-128, 76, 392], [-34, 76, 392], [-34, 76, 456], [-128, 76, 456]), '#2F5A78', { h: 1 }) + sheet(c, -122, 77, 396, 40, 54, 0, 7) + sheet(c, -80, 77, 396, 40, 54, 0, 7) + put(c, 30, 76, 440, .3, S('M-50 -10Q-56 -70 0 -74Q56 -70 50 -10Q0 6 -50 -10Z', '#8A5A46', { h: 1 }) + S('M-22 -72Q0 -92 22 -72Z', '#9A6A54') + circ(0, -88, 7, C.ink) + line('M48 -40Q74 -44 82 -72', C.ink, 13) + line('M48 -40Q74 -44 82 -72', '#8A5A46', 8) + line('M-48 -54Q-82 -56 -76 -30Q-70 -14 -50 -20', C.ink, 8)) + [[66, 400], [88, 430], [108, 404]].map(([X, z]) => put(c, X, 76, z, .24, D.chen({ blue: 0 }))).join('') + put(c, 150, 76, 450, .8, D.chong(44, 5, 5));
  s += chair(c, -110, 296, 2) + chair(c, 60, 292, 2);
  return s; })());

// ---------------- the accountant's room seen from the gallery: stove and ash bucket outside, everything in order inside
setSeed(129);
A['c-p208'] = wrap(800, 560, (() => { const c = room({ cx: 440, l: 300, r: 300, wall: '#CFC59C', dado: '#6E8C94', tile: '#A9765E' }); let s = c.back;
  s += win(c, 20, 118, 128, 114, { view: rect(0, 60, 150, 60, '#B9C4C0') });
  s += c.bx(-150, 6, 40, 52, 470, 590, '#8E6244') + c.bx(-150, 6, 52, 62, 472, 588, '#7C93A6', { top: '#9DB1BE' }) + S(c.q([-146, 63, 520], [-104, 63, 520], [-104, 66, 584], [-146, 66, 584]), '#F1E9D2') + c.bx(-150, -144, 0, 86, 584, 590, C.wood2, { w: 1.6 }) + c.bx(0, 6, 0, 86, 584, 590, C.wood2, { w: 1.6 }) + c.bx(-150, -144, 0, 40, 470, 476, C.wood2, { w: 1.6 }) + c.bx(0, 6, 0, 40, 470, 476, C.wood2, { w: 1.6 });
  // stack of papers against the wall, shelf of ledgers
  s += shelf(c, 176, 290, 176, 4, { fill: (i, x, y, w, h) => i === 0 ? '' : range(Math.floor(w / 13)).map(k => S(box(x + 3 + k * 12.6, y - h * .8, 11, h * .8), ['#4F6E8C', '#8C3F3A'][i % 2], { w: 1.4, rim: 0 }) + rect(x + 5 + k * 12.6, y - h * .55, 7, 8, C.paper)).join('') });
  s += put(c, 216, 176, 600, 1, D.chau(1));
  s += onWall(c, -132, 158, 78, 70, C.wood2) + onWall(c, -125, 165, 64, 56, '#D8CDB4') + (() => { const a = c.p(-93, 165, 620); return S(box(a[0] - 11, a[1] - 52, 22, 26), '#9FB0B4', { w: 1.6 }) + line(`M${a[0]} ${a[1] - 52}v26`, '#5F6F78', 2) + [-1, 1].map(k => S(`M${a[0] + k * 14 - 12} ${a[1]}q0 -20 12 -21q12 1 12 21Z`, k < 0 ? '#6F665A' : '#8E8576', { w: 1.8 }) + S(oval(a[0] + k * 14, a[1] - 29, 7.5, 9), '#CDB494', { w: 1.8 }) + path(`M${a[0] + k * 14 - 8} ${a[1] - 30}q0 -11 8 -11q8 0 8 11q-4 -6 -8 -6q-4 0 -8 6Z`, '#3A3438') + (k > 0 ? line(oval(a[0] + 11, a[1] - 28, 3) + oval(a[0] + 18, a[1] - 28, 3), C.ink, 1.4) : '')).join(''); })();
  s += put(c, -52, 0, 440, .5, D.kebao());
  // table under the window with chessboard and radio
  s += table(c, 24, 214, 74, 420, 520, '#9A6A43', 2) + D.banco(c.p(60, 74, 508), c.p(140, 74, 508), c.p(140, 74, 430), c.p(60, 74, 430), 1, 5.6) + put(c, 180, 74, 470, .44, D.dai()) + S(c.q([34, 74, 440], [54, 74, 440], [54, 74, 486], [34, 74, 486]), '#C9D3D6', { w: 1.8 });
  s += chair(c, 78, 352, 2);
  // the wall of the gallery and the door frame in front of us
  s += S('M-5 -5H262V470L-5 520Z', '#D3BC80', { h: 1 }) + S('M-5 330L262 306V470L-5 520Z', '#6F9484', { h: 1 }) + S('M262 -5H296V446L262 470Z', C.green2, { h: 1 }) + S('M296 -5H805V22H296Z', C.green2, { h: 1 }) + S(poly([-5, 520], [262, 470], [296, 446], [340, 446], [420, 565], [-5, 565]), '#A7A397', { w: 2.4 }) + S('M738 -5H805V565H770L738 470Z', C.green, { h: 1, c2: line('M756 60V430M790 60V480', C.green2, 4) }) + circ(748, 288, 7, C.gold, `stroke="${C.ink}" stroke-width="2.4"`);
  s += S(box(96, 74, 96, 104), C.green2, { h: 1 }) + S(box(104, 82, 80, 88), '#8FA3A8') + line(range(5).map(i => `M${104 + 13.3 * (i + 1)} 82v88`).join('') + 'M104 120h80', C.iron, 3);
  s += at(74, 500, 1.02, D.bep(0)) + at(204, 512, 1, D.xo('208')) + S('M20 380L34 376L46 500L30 504Z', C.wood2, { w: 2 }) + S('M22 498q14 -10 30 0l4 26h-38Z', '#C9A46A', { h: 1 });
  s += at(330, 540, .4, S('M-60 0Q-64 -26 -20 -28Q40 -28 64 -8Q66 0 60 4Z', '#6B452C', { h: 1 }) + line('M-20 -28Q-8 -8 14 -26', C.ink, 7)) + at(376, 548, .4, S('M-60 0Q-64 -26 -20 -28Q40 -28 64 -8Q66 0 60 4Z', '#6B452C', { h: 1 }) + line('M-20 -28Q-8 -8 14 -26', C.ink, 7));
  return s; })());

// ---------------- the map: the block from the south, its yard, the gate, the shop, the mill far off to the left
setSeed(140);
A['bando'] = wrap(800, 560, (() => { const x0 = 250, x1 = 640, y0 = 146, fh = 58, dep = 26; let s = rect(-5, -5, 810, 570, '#D9CFAE') + dots(0, 0, 800, 560, 160, '#A89C74', 1.8, .35);
  const road = (d, w) => line(d, '#8A7E60', w + 4) + line(d, '#C6BA98', w) + line(d, '#F2EAD0', 2.4, 'stroke-dasharray="10 12"');
  s += road('M790 470H640Q560 478 470 500Q300 530 150 480Q60 440 70 330Q76 260 120 214', 26) + road('M712 480V566', 20);
  // fields, pond and houses around
  s += S('M-5 -5H210Q190 60 120 70Q40 84 -5 70Z', '#A9B98A', { w: 2, h: 1 }) + S('M560 -5H805V60Q700 90 620 60Q570 40 560 -5Z', '#A9B98A', { w: 2, h: 1 }) + [[238, 38], [300, 24], [360, 44], [420, 26], [486, 44], [700, 250], [752, 214], [742, 300], [26, 512], [218, 470], [760, 398], [22, 400]].map(([x, y]) => S(box(x, y, 40, 22), '#E2D3A6', { w: 1.8 }) + S(poly([x - 5, y], [x + 45, y], [x + 36, y - 15], [x + 6, y - 15]), '#A9604A', { w: 1.8, h: 1 })).join('') + [[196, 120], [212, 190], [30, 200], [18, 260], [196, 330], [206, 270], [690, 170], [780, 130], [360, 548], [560, 540], [620, 528]].map(([x, y]) => S(oval(x, y, 15, 14), '#7C9460', { w: 1.8, h: 1 }) + line(`M${x} ${y + 13}v9`, C.wood2, 3)).join('');
  // the mill: saw-tooth roof, chimney, reading room lit apart at its gate
  s += S(box(60, 128, 126, 50), '#C6A98C', { h: 1 }) + S(range(5).reduce((d, i) => d + `L${60 + i * 25.2} 104L${85.2 + i * 25.2} 128`, 'M60 128') + 'Z', '#8A979C', { h: 1 }) + range(5).map(i => S(box(68 + i * 24, 142, 13, 16), '#5F6F78', { w: 1.6 })).join('') + chimney(40, 178, 130, 20) + S(box(100, 178, 64, 36), '#E6D49E', { h: 0 }) + S(poly([94, 180], [170, 180], [160, 160], [104, 160]), '#A9523D', { h: 1 }) + S(box(110, 190, 14, 12), '#5F6F78', { w: 1.6 }) + S(box(138, 188, 14, 26), C.green2, { w: 1.6 });
  // the block
  s += shade(poly([x0, y0 + fh * 4], [x1 + 70, y0 + fh * 4 - 8], [x1 + 110, y0 + fh * 4 + 20], [x0 + 26, y0 + fh * 4 + 28]), .18) + S(poly([x0, y0], [x1, y0], [x1 + 22, y0 - dep], [x0 + 22, y0 - dep]), '#B9BAB0', { w: 2.6 }) + S(poly([x1, y0], [x1 + 22, y0 - dep], [x1 + 22, y0 - dep + fh * 4], [x1, y0 + fh * 4]), dim(C.wall, .25), { h: 1 }) + S(box(x0, y0, x1 - x0, fh * 4), C.wall, { w: 2.8 });
  s += range(4).map(r => { const y = y0 + r * fh; return S(box(x0 + 40, y + 6, x1 - x0 - 80, 8), '#A9A596', { w: 1.6 }) + range(8).map(i => { const X = x0 + 46 + i * 37.6; return S(box(X, y + 20, 26, 26), r === 0 && i === 7 ? C.lamp : '#7F949C', { w: 1.8 }) + line(`M${X + 13} ${y + 20}v26M${X} ${y + 30}h26`, C.green2, 2.6); }).join('') + line(`M${x0} ${y + fh}h${x1 - x0}`, '#9C8850', 2.4) + [x0 + 6, x1 - 36].map(X => S(box(X, y + 10, 30, 42), '#8F8258', { w: 1.8, c2: line(`M${X} ${y + 50}l30 -20M${X} ${y + 30}l30 -20`, '#DCD0A2', 5) })).join(''); }).join('');
  // roof: two stair heads, tank, pigeon loft
  s += [[x0 + 14, '#9A5C3C'], [x1 - 40, '#6E8C88']].map(([X, dcol]) => S(box(X, y0 - 52, 40, 42), '#CDB77E', { h: 1, w: 2 }) + S(box(X + 11, y0 - 40, 18, 30), dcol, { w: 1.8 }) + S(box(X - 4, y0 - 58, 48, 7), '#A9A596', { w: 1.8 })).join('') + S(box(418, y0 - 40, 66, 28), '#B9B7AA', { h: 1, w: 2 }) + S(oval(451, y0 - 40, 33, 6), '#5F8794', { w: 1.8 }) + S(poly([410, y0 - 58], [492, y0 - 58], [500, y0 - 50], [402, y0 - 50]), '#8A979C', { w: 1.8 }) + line(`M420 ${y0 - 50}v10M482 ${y0 - 50}v10`, C.ink, 2.4) + S(box(532, y0 - 34, 32, 22), '#A9764C', { w: 1.8, h: 1 }) + line(open([x0, y0], [x1, y0]), '#F2E8C8', 5);
  // the shop built onto the east end
  s += S(box(x1 + 2, y0 + fh * 3 - 6, 70, fh + 10), '#D98C5A', { h: 0 }) + S(poly([x1 - 4, y0 + fh * 3 - 4], [x1 + 80, y0 + fh * 3 - 4], [x1 + 72, y0 + fh * 3 - 22], [x1 + 6, y0 + fh * 3 - 22]), C.red, { h: 1 }) + S(box(x1 + 12, y0 + fh * 3 + 14, 28, 24), '#F6E2A0', { w: 1.8 }) + S(box(x1 + 48, y0 + fh * 3 + 12, 16, 42), C.green2, { w: 1.8 }) + circ(x1 + 26, y0 + fh * 3 + 26, 6, C.gold);
  // back yard in front, wall, washing, gate and lodge on the right
  s += S(poly([236, 386], [660, 386], [676, 462], [214, 462]), '#C2BDAE', { w: 2 }) + line('M300 400V430M400 400V430M300 404Q350 416 400 404', C.ink, 2.4) + [[314, '#C96A5A'], [340, '#5F7E9C'], [366, '#EDE5CC']].map(([x, k]) => S(box(x, 409, 18, 20), k, { w: 1.6 })).join('') + S(poly([470, 404], [560, 404], [566, 420], [464, 420]), '#7C8C92', { w: 1.8, h: 1 }) + line('M470 420v18M560 420v18', C.ink, 3);
  s += line('M214 462H640M676 462V386', C.ink, 9) + line('M214 462H640M676 462V386', '#B98F5C', 5.4) + [644, 700].map(x => S(box(x, 430, 13, 44), '#C9A862', { w: 2, h: 1 })).join('') + line(range(5).map(i => `M${663 + i * 8} 440v30`).join(''), C.green2, 4) + line('M657 444H700M657 464H700', C.green2, 3) + S(box(716, 424, 46, 40), '#E2CB8C', { w: 2 }) + S(poly([710, 426], [768, 426], [758, 410], [720, 410]), '#9A5B45', { w: 2, h: 1 }) + S(box(726, 436, 15, 14), C.lamp, { w: 1.6 });
  s += g('translate(752 74)', S(oval(0, 0, 30), '#EFE6CA') + S('M0 -25L7 0L0 25L-7 0Z', C.steel, { w: 1.8 }) + path('M0 -25L7 0H-7Z', C.red) + line('M-25 0H25', C.ink, 1.8)); return s; })(), { vig: .1 });
module.exports = A;
