// Drawing kit of case 4. Style: steel-nib ink line in blue-black, wash of watercolour, nib hatching, paper grain.
// Winter light in an old housing block: lime-yellow walls, sea-green paint, concrete, carbon-paper violet.
const C = { ink: '#1E2238', night: '#1D2946', dusk: '#34466A', haze: '#8FA0AE', wall: '#DCC27F', wall2: '#C9A862', con: '#A9ABA2', con2: '#7E8482', green: '#5C8A7A', green2: '#3D665C',
  brick: '#A9523D', wood: '#9A6A43', wood2: '#6B452C', floor: '#B7654A', paper: '#F6EFDC', old: '#E3D2A4', violet: '#5C4B8A', lamp: '#F6CB6C', glow: '#FFE7A8', gold: '#D9A93A', red: '#B8382E',
  steel: '#8C9AA3', iron: '#4A525B', cloth: '#6C7F9A', blue: '#3E5F8F', skin: '#E2B68C', skin2: '#B98258', leaf: '#6E8A4E', soot: '#2A2A30', bone: '#EDE4CC' };
let seed = 7, id = 0;
const setSeed = s => { seed = s; };
const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const f1 = n => Math.round(n * 10) / 10, range = n => [...Array(Math.max(0, Math.round(n))).keys()];
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.max(0, Math.min(255, Math.round(v + (hex(b)[i] - v) * t))).toString(16).padStart(2, '0')).join('');
const dim = (c, t) => mix(c, C.ink, t), lit = (c, t) => mix(c, '#FFF6DC', t);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const pts = a => a.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L'), poly = (...a) => 'M' + pts(a) + 'Z', open = (...a) => 'M' + pts(a);
const box = (x, y, w, h) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}Z`;
const round = (x, y, w, h, r) => `M${f1(x + r)} ${f1(y)}h${f1(w - 2 * r)}q${r} 0 ${r} ${r}v${f1(h - 2 * r)}q0 ${r} ${-r} ${r}h${f1(2 * r - w)}q${-r} 0 ${-r} ${-r}v${f1(2 * r - h)}q0 ${-r} ${r} ${-r}Z`;
const oval = (x, y, a, b = a) => `M${f1(x - a)} ${f1(y)}a${f1(a)} ${f1(b)} 0 1 0 ${f1(2 * a)} 0a${f1(a)} ${f1(b)} 0 1 0 ${f1(-2 * a)} 0Z`;
const curve = (p, closed) => { const n = p.length, g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); d += `C${f1(b[0] + (c[0] - a[0]) / 6)} ${f1(b[1] + (c[1] - a[1]) / 6)} ${f1(c[0] - (e[0] - b[0]) / 6)} ${f1(c[1] - (e[1] - b[1]) / 6)} ${f1(c[0])} ${f1(c[1])}`; } return d + (closed ? 'Z' : ''); };
const path = (d, c, o = '') => `<path d="${d}" fill="${c}" ${o}/>`;
const rect = (x, y, w, h, c, o = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${c}" ${o}/>`;
const line = (d, c = C.ink, w = 2, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const circ = (x, y, r, c, o = '') => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" ${o}/>`;
const ell = (x, y, a, b, c, o = '') => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(a)}" ry="${f1(b)}" fill="${c}" ${o}/>`;
const clip = (d, inner) => { const k = 'k' + (++id); return `<clipPath id="${k}"><path d="${d}"/></clipPath><g clip-path="url(#${k})">${inner}</g>`; };
const g = (tr, s) => `<g transform="${tr}">${s}</g>`;
// nib line: one full stroke and a light second pass beside it
const nib = (d, w = 2.4, c = C.ink) => line(d, c, w) + (w > 1.7 ? line(d, c, f1(w * .38), 'opacity=".5" transform="translate(1.9 -1.5)"') : '');
// a washed shape: colour, darker rim where the water dried, nib hatching h: 1 light 2 middle 3 dark, ink line
const S = (d, c, { w = 2.4, h = 0, rim = .2, ha = 'a', o = '', c2 } = {}) => `<g ${o}>` + path(d, c) + (rim || h || c2 ? clip(d, (c2 || '') + (rim ? line(d, dim(c, .55), 9, `opacity="${rim}"`) : '') + (h ? path(d, `url(#${ha}${h})`) : '')) : '') + (w ? nib(d, w) : '') + '</g>';
const hat = (d, h = 1, ha = 'a', op = 1) => path(d, `url(#${ha}${h})`, `opacity="${op}"`);
const shade = (d, op = .22, c = C.ink) => path(d, c, `opacity="${op}"`);
const dots = (x, y, w, h, n, c, r = 2, o = .5) => { let d = ''; for (let i = 0; i < n; i++) d += `M${f1(R(x, x + w))} ${f1(R(y, y + h))}h0`; return line(d, c, r * 2, `opacity="${o}"`); };
const strokes = (x, y, w, h, n, c, { len = 40, ang = 0, t = 1.6, o = .5 } = {}) => { let d = ''; for (let i = 0; i < n; i++) { const L = R(len * .4, len), px = R(x, x + w), py = R(y, y + h); d += `M${f1(px)} ${f1(py)}q${f1(L / 2)} ${f1(L * ang / 2 + R(-2, 2))} ${f1(L)} ${f1(L * ang)}`; } return line(d, c, t, `opacity="${o}"`); };
// four-cornered plane helpers: a b along the top, d c along the bottom
const rows = (a, b, c, d, n, col, w = 1.6, o = '') => line(range(n - 1).map(i => { const t = (i + 1) / n; return open(lerp(a, d, t), lerp(b, c, t)); }).join(''), col, w, o);
const cols = (a, b, c, d, n, col, w = 1.6, o = '') => line(range(n - 1).map(i => { const t = (i + 1) / n; return open(lerp(a, b, t), lerp(d, c, t)); }).join(''), col, w, o);
// one-point perspective: X right, Y up from the floor, Z away from us, centimetres
const cam = (cx, hy, H, F = 600) => { const p = (X, Y, Z) => [cx + F * X / Z, hy + F * (H - Y) / Z], q = (...a) => poly(...a.map(v => p(...v)));
  const bx = (x0, x1, y0, y1, z0, z1, c, { top = lit(c, .25), side = dim(c, .25), w = 2.2, h = 1, front = {} } = {}) =>
    (x1 < 0 ? S(q([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]), side, { w, h: Math.min(3, h + 1) }) : x0 > 0 ? S(q([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]), side, { w, h }) : '')
    + (y1 < H ? S(q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]), top, { w }) : '') + S(q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]), c, { w, ...front });
  return { p, q, bx, s: Z => F / Z }; };
// lettering an object carries itself
const T = fam => (x, y, s, size, c = C.ink, o = '') => `<text x="${x}" y="${y}" font-family="${fam}" font-size="${size}" fill="${c}" ${o}>${s}</text>`;
const hand = T('Playpen'), type = T("Plex,'Liberation Mono',monospace"), serif = T("Literata,'Liberation Serif',serif"), italic = (x, y, s, size, c, o = '') => serif(x, y, s, size, c, o + ' font-style="italic"');
// unreadable writing: running loops, or printed grey bars
const scrawl = (x, y, w, c = C.blue, s = 1, t = 1.7) => { let d = `M${f1(x)} ${f1(y)}`, X = x; while (X < x + w) { const k = R(4, 7) * s, u = R(1) < .2 ? 9 : R(3, 6); d += `q${f1(k * .3)} ${f1(-u * s)} ${f1(k * .7)} ${f1(-u * s * .3)}t${f1(k * .3)} ${f1(u * s * .3)}`; X += k; if (R(1) < .16) { X += 6 * s; d += `m${f1(6 * s)} 0`; } } return line(d, c, f1(t * s)); };
const bars = (x, y, w, n, gap, c = C.con2, t = 2.6) => line(range(n).map(i => { let d = '', X = x; const e = x + w - (i % 5 === 4 ? w * R(.2, .5) : R(6)); while (X < e) { const k = Math.min(R(14, 40), e - X); d += `M${f1(X)} ${f1(y + i * gap)}h${f1(k)}`; X += k + 6; } return d; }).join(''), c, t, 'opacity=".75"').replace('stroke-linecap="round"', 'stroke-linecap="butt"');
const pat = (n, s, a, w, o, x) => `<pattern id="${n}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(${a})"><path d="M0 ${s / 2}H${s}${x ? `M${s / 2} 0V${s}` : ''}" stroke="${C.ink}" stroke-width="${w}" opacity="${o}"/></pattern>`;
// k = scale of the hatching for bigger canvases
const wrap = (w, h, body, { rough = 2.3, k = 1, vig = .16, wash = .3 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>`
  + pat('a1', 7 * k, -48, 1 * k, .3) + pat('a2', 5.4 * k, -48, 1.2 * k, .42) + pat('a3', 5.6 * k, -48, 1.2 * k, .48, 1) + pat('b1', 7 * k, 0, 1 * k, .28) + pat('b2', 5 * k, 0, 1.2 * k, .4) + pat('c1', 7 * k, 90, 1 * k, .28) + pat('c2', 5 * k, 88, 1.2 * k, .4)
  + `<filter id="w" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="${.024 / k}" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${rough}"/></filter>`
  + `<filter id="q" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${.011 / k}" numOctaves="4" seed="11"/><feColorMatrix values="0 0 0 0 .42  0 0 0 0 .4  0 0 0 0 .38  1.9 0 0 0 -.68"/></filter>`
  + `<radialGradient id="v" cx=".46" cy=".42" r=".78"><stop offset=".55" stop-color="${C.ink}" stop-opacity="0"/><stop offset="1" stop-color="${C.ink}" stop-opacity="${vig}"/></radialGradient></defs>`
  + `<g filter="url(#w)">${body}</g><rect width="${w}" height="${h}" filter="url(#q)" opacity="${wash}" style="mix-blend-mode:multiply"/><rect width="${w}" height="${h}" fill="url(#v)"/></svg>`;
module.exports = { C, setSeed, R, f1, range, mix, dim, lit, lerp, pts, poly, open, box, round, oval, curve, path, rect, line, circ, ell, clip, g, nib, S, hat, shade, dots, strokes, rows, cols, cam, hand, type, serif, italic, scrawl, bars, wrap };
