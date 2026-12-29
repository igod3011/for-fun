/* Tàu – the world outside the window.  Part 1: Tau.Kit (shared modelling helpers).  Part 2: Tau.World (engine). */
(function (root) {
  'use strict';
  const Tau = root.Tau = root.Tau || {}; const T = root.THREE; Tau.Biomes = Tau.Biomes || {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
  /* ---- numbers ---- */
  const h1 = (i, seed) => { let h = Math.imul((i | 0) ^ 0x9E3779B9, 2246822507) ^ Math.imul((seed | 0) + 0x7F4A7C15, 3266489909); h = Math.imul(h ^ h >>> 15, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const h2 = (i, j, seed) => h1(Math.imul(i | 0, 73856093) ^ Math.imul(j | 0, 19349663), seed);
  function noise1(s, scale, seed) { const x = s / scale, i = Math.floor(x); let f = x - i; f = f * f * (3 - 2 * f); const a = h1(i, seed || 0); return (a + (h1(i + 1, seed || 0) - a) * f) * 2 - 1; }
  function noise2(s, z, scale, seed) {
    const x = s / scale, y = z / scale, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); seed = seed || 0;
    const a = h2(i, j, seed), b = h2(i + 1, j, seed), c = h2(i, j + 1, seed), d = h2(i + 1, j + 1, seed); return (a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g) * 2 - 1;
  }
  const fbm1 = (s, scale, seed, oct) => { let a = .5, r = 0, n = 0; for (let k = 0; k < (oct || 3); k++) { r += a * noise1(s, scale, (seed || 0) + k * 17); n += a; a *= .5; scale *= .47; } return r / n; };
  const fbm2 = (s, z, scale, seed, oct) => { let a = .5, r = 0, n = 0; for (let k = 0; k < (oct || 3); k++) { r += a * noise2(s, z, scale, (seed || 0) + k * 17); n += a; a *= .5; scale *= .47; } return r / n; };
  const col = c => { if (Array.isArray(c)) return c; if (c && c.isColor) return [c.r, c.g, c.b]; const n = typeof c === 'number' ? c : parseInt(String(c).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const lerpColor = (a, b, t, out) => { a = col(a); b = col(b); out = out || [0, 0, 0]; for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };
  const shade = (c, k) => col(c).map(v => clamp(v * k, 0, 1));
  const vary = (c, rng, d) => { d = d === undefined ? .08 : d; const k = 1 + (rng() - .5) * 2 * d, w = (rng() - .5) * d; c = col(c); return [clamp(c[0] * k + w * .5, 0, 1), clamp(c[1] * k, 0, 1), clamp(c[2] * k - w * .5, 0, 1)]; };

  /* ---- geometry: everything Kit returns is NON-INDEXED with position, normal, color, glow, sway. y = 0 is the foot. ---- */
  function norm(g) { // any BufferGeometry -> the kit's layout (in place where possible)
    if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; }
    const n = g.attributes.position.count, need = (k, sz, v) => { if (!g.attributes[k]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * sz).fill(v), sz)); };
    if (!g.attributes.normal) g.computeVertexNormals(); need('color', 3, 1); need('glow', 1, 0); need('sway', 1, 0); g.deleteAttribute('uv'); return g;
  }
  // o: ao 0..1 (darker foot), noise 0..1 (per-face colour variation), top: colour for faces that look up, glow 0..1, sway 0..1 (grows with height unless swayFlat), leafy: true (soft leafy edge: only for closed blobs), grad: colour at the top (blend by height)
  function paint(g, color, o) {
    g = norm(g); o = o || {}; const p = g.attributes.position, nn = g.attributes.normal, c = g.attributes.color, C = col(color), top = o.top && col(o.top), grad = o.grad && col(o.grad);
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; } const H = Math.max(1e-4, y1 - y0), v = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      const u = (p.getY(i) - y0) / H; let k = 1; if (o.noise) k += (h1(i / 3 | 0, 71) - .5) * o.noise; if (o.ao) k *= 1 - o.ao * (1 - u) * (1 - u);
      const t = top ? smooth(.25, .85, nn.getY(i)) : 0; for (let j = 0; j < 3; j++) { let q = C[j]; if (grad) q = lerp(q, grad[j], u); if (top) q = lerp(q, top[j], t); v[j] = clamp(q * k, 0, 1); }
      c.setXYZ(i, v[0], v[1], v[2]); if (o.glow !== undefined) g.attributes.glow.setX(i, o.glow);
      if (o.sway !== undefined) g.attributes.sway.setX(i, (o.leafy ? -1 : 1) * Math.max(.001, o.sway * (o.swayFlat ? 1 : u)));
    }
    return g;
  }
  const M4 = new T.Matrix4(), QE = new T.Euler(), QQ = new T.Quaternion(), V3 = new T.Vector3(), S3 = new T.Vector3();
  function at(g, x, y, z, o) { // o: rx ry rz, s (uniform) or sx sy sz
    o = o || {}; const s = o.s === undefined ? 1 : o.s; g.applyMatrix4(M4.compose(V3.set(x || 0, y || 0, z || 0), QQ.setFromEuler(QE.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), S3.set(o.sx || s, o.sy || s, o.sz || s))); return g;
  }
  const prim = (g, color, o) => { o = o || {}; g = paint(g, color || '#ffffff', o); return o.x || o.y || o.z || o.rx || o.ry || o.rz || o.s || o.sx || o.sy || o.sz ? at(g, o.x, o.y, o.z, o) : g; };
  const box = (w, h, d, c, o) => prim(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), c, o);
  const cyl = (r0, r1, h, c, o) => prim(new T.CylinderGeometry(r1, r0, h, (o && o.seg) || 7, 1, !(o && o.caps)).translate(0, h / 2, 0), c, o);
  const cone = (r, h, c, o) => prim(new T.ConeGeometry(r, h, (o && o.seg) || 8, 1, true).translate(0, h / 2, 0), c, o);
  // lumpy ball centred on the origin; o.det 0 (20 tris) | 1 (80), o.flat squash y, o.lump
  function blob(r, seed, c, o) {
    o = o || {}; const g = o.det < 0 ? new T.OctahedronGeometry(r, 0) : new T.IcosahedronGeometry(r, o.det === undefined ? 1 : o.det), p = g.attributes.position, n = g.attributes.normal, l = o.lump === undefined ? .22 : o.lump, fl = o.flat || 1;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + l * (noise2(x * 1.7 + z * 2.3, y * 1.9 - z * 1.1, .8, seed || 1)); n.setXYZ(i, x, y, z); p.setXYZ(i, x * r * k, y * r * k * fl, z * r * k); }
    return prim(g, c || '#5c7d3a', o);
  }
  const plane = (w, h, c, o) => prim(new T.PlaneGeometry(w, h).translate(0, o && o.centre ? 0 : h / 2, 0), c, o); // upright card facing +z (the train)
  const slab = (w, d, c, o) => prim(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), c, o);                         // flat on the ground
  function raw(pos, c, o) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return prim(g, c, o); } // your own triangles
  function tube(pts, r, c, o) { // pts [[x,y,z],...]; o.r2 end radius, o.sides
    o = o || {}; const n = o.sides || 5, P = pts.map(p => new T.Vector3(p[0], p[1], p[2])), rings = [], up = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3(), r2 = o.r2 === undefined ? r : o.r2;
    P.forEach((p, i) => { d.subVectors(P[Math.min(i + 1, P.length - 1)], P[Math.max(0, i - 1)]).normalize(); up.set(0, 1, 0); if (Math.abs(d.y) > .9) up.set(0, 0, 1); a.crossVectors(up, d).normalize(); b.crossVectors(d, a); const R = lerp(r, r2, i / (P.length - 1)), g = []; for (let k = 0; k < n; k++) { const t = k / n * 6.2832; g.push([p.x + (a.x * Math.cos(t) + b.x * Math.sin(t)) * R, p.y + (a.y * Math.cos(t) + b.y * Math.sin(t)) * R, p.z + (a.z * Math.cos(t) + b.z * Math.sin(t)) * R, a.x * Math.cos(t) + b.x * Math.sin(t), a.y * Math.cos(t) + b.y * Math.sin(t), a.z * Math.cos(t) + b.z * Math.sin(t)]); } rings.push(g); });
    const pos = [], nor = [], put = v => { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); };
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const q = (k + 1) % n, A = rings[i][k], B = rings[i][q], C2 = rings[i + 1][k], D = rings[i + 1][q]; put(A); put(B); put(C2); put(B); put(D); put(C2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return prim(g, c, o);
  }
  // a leaf that starts at the origin, goes along +x and droops; o.droop (m), o.rise, o.seg, o.fold (V section), o.tear (banana), o.sway; then o.ry/rz/x/y/z place it
  function leafCard(len, w, c, o) {
    o = Object.assign({ droop: len * .35, rise: len * .15, seg: 4, fold: .25, sway: .6 }, o); const pos = [], pt = t => [len * t * (1 - .12 * t), o.rise * Math.sin(t * 2.2) - o.droop * t * t, 0], wd = t => w * .5 * Math.sin(Math.PI * Math.min(1, .12 + t * .92)) ** .7, tri = (a, b, d) => pos.push(...a, ...b, ...d);
    for (let i = 0; i < o.seg; i++) { const t = i / o.seg, u = (i + 1) / o.seg, a = pt(t), b = pt(u), wa = wd(t), wb = i === o.seg - 1 ? 0 : wd(u) * (o.tear && i % 2 ? .72 : 1); for (const s of [-1, 1]) { const A = [a[0], a[1] - wa * o.fold, s * wa], B = [b[0], b[1] - wb * o.fold, s * wb]; if (s > 0) { tri(a, A, b); tri(A, B, b); } else { tri(a, b, A); tri(A, b, B); } } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const q = Object.assign({}, o); delete q.s; const S = o.sway; delete q.sway; delete q.x; delete q.y; delete q.z; delete q.rx; delete q.ry; delete q.rz; const h = paint(g, c, q), p = h.attributes.position; for (let i = 0; i < p.count; i++) h.attributes.sway.setX(i, S * (.25 + .75 * p.getX(i) / len));
    return at(h, o.x, o.y, o.z, { rx: o.rx, ry: o.ry, rz: o.rz, s: o.s });
  }
  // gable roof, ridge along x, eaves at y=0, ridge at y=h; o.over eave overhang, o.hip 0..1 (hipped ends), o.curve (lifted eaves), o.under colour
  function roof(w, d, h, c, o) {
    o = o || {}; const ov = o.over === undefined ? .35 : o.over, X = w / 2 + ov, Z = d / 2 + ov, y0 = -h * ov / (d / 2), R = (w / 2 + ov) - (o.hip || 0) * Z, e = o.curve || 0, pos = [], tri = (a, b, q) => pos.push(...a, ...b, ...q);
    const N = e ? 3 : 1, f = (x, t, s) => [x, lerp(h, y0, t) - e * 4 * t * (1 - t) * .5, s * Z * t];
    for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N, xa = lerp(R, X, t), xb = lerp(R, X, u); for (const s of [-1, 1]) { const a = f(-xa, t, s), b = f(xa, t, s), q = f(-xb, u, s), r = f(xb, u, s); if (s > 0) { tri(a, q, b); tri(q, r, b); } else { tri(a, b, q); tri(q, b, r); } } }
    if (o.hip) for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N, xa = s * lerp(R, X, t), xb = s * lerp(R, X, u), a = f(xa, t, 1), b = f(xa, t, -1), q = f(xb, u, 1), r = f(xb, u, -1); if (s > 0) { tri(a, q, b); tri(q, r, b); } else { tri(a, b, q); tri(q, b, r); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return prim(g, c, Object.assign({ noise: .06 }, o));
  }
  const gable = (w, h, c, o) => prim((() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, w / 2, 0, 0, -w / 2, 0, h, 0], 3)); g.computeVertexNormals(); return g; })(), c, o); // triangle wall under a gable roof (in the y-z plane)
  function merge(list) { // concatenates kit geometries (disposes the parts)
    const L = list.flat(9).filter(Boolean).map(norm); let n = 0; L.forEach(g => { n += g.attributes.position.count; }); const out = new T.BufferGeometry();
    for (const [k, sz] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1], ['sway', 1]]) { const a = new Float32Array(n * sz); let o = 0; L.forEach(g => { a.set(g.attributes[k].array.subarray(0, g.attributes[k].count * sz), o); o += g.attributes[k].count * sz; }); out.setAttribute(k, new T.BufferAttribute(a, sz)); }
    L.forEach(g => g.dispose()); return out;
  }
  const clone = g => norm(g.clone());

  /* ---- plants (rng: 0..1 function). All stand on y = 0, sizes in metres, triangle counts in brackets ---- */
  const cay = (rng, o) => { // round broadleaf tree [~250; o.det 0 -> ~90]
    o = Object.assign({ h: 7, r: 2.6, color: '#55773a', light: '#8aa24c', trunk: '#6b5743', n: 5, det: o && o.det }, o); const parts = [tube([[0, 0, 0], [.1 * o.h * (rng() - .5), o.h * .35, 0], [0, o.h * .62, 0]], o.h * .035, o.trunk, { r2: o.h * .018, sides: 5 })];
    for (let i = 0; i < o.n; i++) { const a = i / o.n * 6.28 + rng(), q = i ? o.r * .55 : 0, r = o.r * (i ? .5 + rng() * .22 : .72); parts.push(blob(r, i + 1 + (rng() * 99 | 0), vary(o.color, rng, .07), { grad: vary(o.light, rng, .05), flat: .78, sway: .35, swayFlat: true, leafy: true, det: i > 2 ? 0 : o.det, x: Math.cos(a) * q, z: Math.sin(a) * q * .8, y: o.h * (.68 + (i ? (rng() - .5) * .2 : .1)) })); }
    return merge(parts);
  };
  const xaCu = (rng, o) => cay(rng, Object.assign({ h: 13, r: 5.2, n: 7, color: '#46643a', light: '#84994c' }, o));     // big street tree
  const tre = (rng, o) => { // bamboo clump [~320]
    o = Object.assign({ h: 9, n: 9, color: '#6c8b3c', light: '#a9b95c', cane: '#8c9a4f' }, o); const parts = [];
    for (let i = 0; i < o.n; i++) { const a = rng() * 6.28, h = o.h * (.7 + rng() * .35), l = h * (.16 + rng() * .26), cx = Math.cos(a), sz = Math.sin(a), P = t => [cx * (.25 + l * t * t * t), h * (t - .13 * t * t * t), sz * (.25 + l * t * t * t)]; parts.push(tube([P(0), P(.4), P(.75), P(1)], .05, o.cane, { r2: .012, sides: 3, sway: .5 }));
      for (let k = 0; k < 4; k++) { const t = .45 + k * .17, p = P(t); parts.push(blob(h * (.105 - k * .014), i * 7 + k, vary(o.color, rng, .1), { det: -1, grad: o.light, flat: .6, sway: .4 + .5 * t, swayFlat: true, leafy: true, x: p[0] + (rng() - .5) * .8, y: p[1], z: p[2] + (rng() - .5) * .8 })); } }
    return merge(parts);
  };
  const chuoi = (rng, o) => { // banana clump [~200]
    o = Object.assign({ h: 3.4, n: 2, color: '#6f9a3a', light: '#a8c255' }, o); const parts = [];
    for (let s = 0; s < o.n; s++) { const x = s * 1.1 - .4 * o.n + rng() * .4, z = (rng() - .5) * 1.2, h = o.h * (.55 + rng() * .3) * (s ? .8 : 1); parts.push(cyl(.15, .09, h * .75, '#93a062', { x, z, seg: 5, ao: .4 })); for (let i = 0; i < 6; i++) parts.push(leafCard(h * (.62 + rng() * .25), h * .22, vary(o.color, rng, .1), { grad: o.light, ry: i * 1.05 + rng() * .5, rise: h * .33, droop: h * (.15 + rng() * .5), tear: true, seg: 4, x, y: h * .72, z, sway: .7 })); }
    return merge(parts);
  };
  const palm = (rng, o) => { // shared by cau and dừa
    const parts = [], b = o.bend, P = t => [b * t * t, o.h * t, 0]; parts.push(tube([P(0), P(.33), P(.66), P(1)], o.rt, o.trunk, { r2: o.rt * .7, sides: 5, ao: .3, sway: .12 })); const top = P(1);
    for (let i = 0; i < o.n; i++) { const a = i / o.n * 6.28 + rng() * .4, k = i % 2; parts.push(leafCard(o.l * (.85 + rng() * .3), o.lw, vary(o.color, rng, .1), { grad: o.light, ry: a, rise: o.l * (k ? .42 : .2), droop: o.l * (k ? .35 : .75), seg: 4, fold: .5, x: top[0], y: top[1], z: top[2], sway: .8 })); }
    return merge(parts.concat(o.extra ? o.extra(top) : []));
  };
  const cau = (rng, o) => palm(rng, Object.assign({ h: 8, bend: (rng() - .5) * .5, rt: .1, l: 1.7, lw: .5, n: 8, trunk: '#a9a48e', color: '#5f8238', light: '#93ab4e', extra: t => [cyl(.11, .13, .9, '#87a350', { x: t[0], y: t[1] - .8, seg: 5 })] }, o)); // areca [~110]
  const dua = (rng, o) => palm(rng, Object.assign({ h: 9, bend: 1 + rng() * 2.4, rt: .19, l: 3.6, lw: .95, n: 12, trunk: '#94836a', color: '#5b7f38', light: '#a3b356', extra: t => [0, 1, 2].map(i => blob(.2, i, '#a08a3c', { det: 0, x: t[0] + Math.cos(i * 2.1) * .3, y: t[1] - .28, z: Math.sin(i * 2.1) * .3 })) }, o)); // coconut [~180]
  const phiLao = (rng, o) => { // casuarina, feathery and sad [~110]
    o = Object.assign({ h: 11, color: '#5d7359', light: '#8b9b72' }, o); const parts = [tube([[0, 0, 0], [.15, o.h * .5, 0], [.4 * (rng() - .3), o.h * .95, 0]], .16, '#6f5f50', { r2: .03, sides: 4, sway: .15 })];
    for (let i = 0; i < 6; i++) { const t = .3 + i * .13; parts.push(blob(o.h * (.15 - i * .014), i + 9, vary(o.color, rng, .08), { det: 0, grad: o.light, flat: 1.15, sway: .5 + t * .4, swayFlat: true, leafy: true, x: (rng() - .5) * o.h * .16, z: (rng() - .5) * o.h * .14, y: o.h * t })); } return merge(parts);
  };
  const buiCo = (rng, o) => { o = Object.assign({ h: .7, n: 7, color: '#7d8f45', light: '#bcb968' }, o); const parts = []; for (let i = 0; i < o.n; i++) parts.push(leafCard(o.h * (.8 + rng() * .5), o.h * .12, vary(o.color, rng, .12), { grad: o.light, ry: rng() * 6.28, rise: o.h * .95, droop: o.h * (.2 + rng() * .5), seg: 2, x: (rng() - .5) * o.h, z: (rng() - .5) * o.h, sway: .7 })); return merge(parts); }; // tuft [~56]
  const bui = (rng, o) => { o = Object.assign({ r: 1, color: '#5f7b3a', light: '#97a654' }, o); return merge([0, 1, 2].map(i => blob(o.r * (.55 + rng() * .3), i + (rng() * 50 | 0), vary(o.color, rng, .1), { det: 0, grad: o.light, flat: .8, sway: .25, swayFlat: true, leafy: true, x: (i - 1) * o.r * .7, y: o.r * .35, z: (rng() - .5) * o.r * .6 }))); }; // bush [60]

  /* ---- things people make ---- */
  // A village house, front towards the train (+z). o: w d h floors wall roof('gable'|'flat'|'hip'|'ton') roofColor door lit(0..1) [~120-200]
  function nha(rng, o) {
    o = Object.assign({ w: 7, d: 6, h: 3, floors: 1, wall: '#e6d2a2', roof: 'gable', roofColor: '#a5533a', trim: '#efe6cf', shutter: '#4d7a70', rh: 1.6, porch: true, lit: 1 }, o); const H = o.h * o.floors, p = [box(o.w, H, o.d, o.wall, { ao: .28 })], zf = o.d / 2;
    const n = Math.max(1, Math.round(o.w / 2.3));
    for (let f = 0; f < o.floors; f++) for (let i = 0; i < n; i++) { const x = (i + .5) / n * o.w - o.w / 2, door = f === 0 && i === (n >> 1), ww = door ? 1.1 : .85, wh = door ? 2.1 : 1.15, y = f * o.h + (door ? .05 : 1); p.push(box(ww + .2, wh + .14, .05, o.trim, { x, y: y - .03, z: zf + .01 }), plane(ww, wh, rng() < .8 ? '#8b6a40' : '#6d7a78', { x, y, z: zf + .05, glow: rng() < .75 * o.lit ? .75 + rng() * .25 : 0 })); if (!door) for (const s of [-1, 1]) p.push(box(.32, wh, .05, o.shutter, { x: x + s * (ww / 2 + .22), y, z: zf + .05 })); }
    if (o.roof === 'flat') { p.push(box(o.w + .3, .18, o.d + .5, o.trim, { y: H }), box(o.w, .7, .12, o.wall, { y: H + .18, z: zf })); if (rng() < .6) p.push(cyl(.5, .5, 1.1, '#cfd6da', { x: o.w * .28, y: H + .6, z: -1, seg: 8, caps: true })); }
    else { const c = o.roof === 'ton' ? (o.roofColor === '#a5533a' ? '#7d8f95' : o.roofColor) : o.roofColor, rh = o.roof === 'ton' ? o.rh * .6 : o.rh; p.push(roof(o.w, o.d, rh, c, { y: H, hip: o.roof === 'hip' ? .7 : 0, over: .45, grad: shade(c, 1.15) })); if (o.roof !== 'hip') for (const s of [-1, 1]) p.push(gable(o.d, rh, o.wall, { x: s * o.w / 2, y: H })); }
    if (o.porch && o.floors === 1) { p.push(roof(o.w, 2, .5, o.roof === 'flat' ? '#8d9a9c' : o.roofColor, { y: H - .75, z: zf + .9, over: .1 })); for (let i = 0; i <= n; i++) p.push(box(.13, H - .7, .13, o.trim, { x: (i / n - .5) * (o.w - .3), z: zf + 1.75 })); }
    return merge(p);
  }
  // A person ~1.6 m. o: ao (shirt), quan (trousers), non: true conical hat, pose 'dung'|'cui' (bent, planting)|'ngoi', skin [~130]
  function nguoi(rng, o) {
    o = Object.assign({ ao: '#8a5a7c', quan: '#2f3038', non: true, pose: 'dung', skin: '#c08d69' }, o); const p = [], cui = o.pose === 'cui', ngoi = o.pose === 'ngoi', hip = ngoi ? .48 : .8, a = cui ? 1.25 : .06, hx = Math.sin(a) * .56, hy = hip + Math.cos(a) * .56;
    for (const s of [-1, 1]) p.push(tube(ngoi ? [[0, hip, s * .1], [.36, hip, s * .12], [.4, .02, s * .12]] : [[0, hip, s * .09], [.03, hip * .5, s * .1], [0, 0, s * .1]], .075, o.quan, { r2: .05, sides: 5 }));
    p.push(tube([[0, hip - .06, 0], [hx * .5, (hip + hy) / 2, 0], [hx, hy, 0]], .15, o.ao, { r2: .16, sides: 6 })); for (const s of [-1, 1]) p.push(tube([[hx, hy - .03, s * .17], [hx + .1, hy - .3, s * .22], [hx + (cui ? .12 : .24), hy - (cui ? .6 : .46), s * .16]], .05, o.ao, { r2: .035, sides: 4 }));
    const X = hx + Math.sin(a) * .16, Y = hy + .13 + (cui ? 0 : .06); p.push(blob(.115, 1, o.skin, { det: 0, lump: 0, x: X, y: Y })); p.push(o.non ? cone(.25, .19, '#e6d5a0', { seg: 9, x: X, y: Y + .02, rz: -a * .5 }) : blob(.128, 2, '#1d1a1a', { det: 0, lump: 0, x: X - .015, y: Y + .03 })); return merge(p);
  }
  // motorbike facing +x, o.nguoi: true adds the rider, o.sau: true a passenger [~220-480]
  function xeMay(rng, o) {
    o = Object.assign({ color: vary(['#a82c2c', '#2c4f8a', '#27282c', '#b9bcc2', '#2f6b57'][rng() * 5 | 0], rng), nguoi: true, sau: rng() < .3, mu: true }, o); const p = [];
    for (const x of [-.62, .62]) p.push(prim(new T.TorusGeometry(.25, .06, 4, 10), '#1b1b1d', { x, y: .3 }), cyl(.05, .05, .1, '#888888', { x, y: .3, z: .05, rx: Math.PI / 2, seg: 5 }));
    p.push(box(.72, .28, .2, o.color, { x: -.12, y: .38 }), box(.72, .1, .24, '#1f1f22', { x: -.24, y: .72 }), box(.14, .62, .16, o.color, { x: .5, y: .38, rz: .32 }), tube([[.42, 1.02, -.3], [.42, 1.0, 0], [.42, 1.02, .3]], .022, '#222222', { sides: 3 }), box(.06, .11, .15, '#efe3bd', { x: .56, y: .8, glow: 1 }), box(.05, .42, .36, o.color, { x: .46, y: .42, rz: .3 }), [-.33, .33].map(z => box(.02, .08, .12, '#2a2a2c', { x: .4, y: 1.14, z })), box(.05, .08, .16, '#c02a20', { x: -.62, y: .68, glow: .5 }));
    const rider = (x, c) => { const g = nguoi(rng, { pose: 'ngoi', non: false, ao: c, quan: ['#2b3550', '#30302f', '#57534a'][rng() * 3 | 0] }); const l = [at(g, x, .34, 0)]; if (o.mu) l.push(blob(.15, 3, vary(['#d8d8d4', '#a4303a', '#30507f', '#e2b23c'][rng() * 4 | 0], rng), { det: 0, lump: 0, x: x + .04, y: 1.66 })); return l; };
    if (o.nguoi) p.push(rider(-.05, vary(['#d7d2c4', '#6f8aa8', '#a86a55', '#4e6a55', '#c9a24a'][rng() * 5 | 0], rng))); if (o.nguoi && o.sau) p.push(rider(-.5, vary('#b98a9a', rng, .2))); return merge(p);
  }
  const Kit = Tau.Kit = { clamp, lerp, smooth, noise1, noise2, fbm1, fbm2, hash1: h1, hash2: h2, col, lerpColor, shade, vary, norm, paint, at, merge, clone, box, cyl, cone, blob, plane, slab, raw, tube, leafCard, roof, gable, cay, xaCu, tre, chuoi, cau, dua, phiLao, buiCo, bui, nha, nguoi, xeMay };

    /* ==================================================================== engine */
  const P = 8192, PR = 65536, CELL = 40, SMAX = 1726000, V0 = 14, ZEND = 900, mod = (a, n) => ((a % n) + n) % n, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const C = h => new T.Color(h);

  /* ---- the day, looking EAST: dawn is in the picture, dusk lights the scenery from behind and paints a rose band over the earth's shadow ---- */
  const KC = ['zen', 'mid', 'hor', 'sun', 'hs', 'hg'], KN = ['si', 'hi', 'night', 'mist', 'exp'];
  const HOURS = [
    { h: 0, zen: '#060b22', mid: '#152149', hor: '#33406f', sun: '#9db4ff', hs: '#4a63a4', hg: '#2c3350', si: .5, hi: .86, night: 1, mist: .2, exp: 1.05 },
    { h: 4.4, zen: '#0a1230', mid: '#1d2a56', hor: '#46487a', sun: '#9db4ff', hs: '#4c62a4', hg: '#30324e', si: .5, hi: .86, night: 1, mist: .6, exp: 1.05 },
    { h: 5.15, zen: '#22386e', mid: '#6d6a9c', hor: '#ee8f78', sun: '#ff9a86', hs: '#8288c4', hg: '#5d4f64', si: .45, hi: .8, night: .72, mist: .95, exp: 1.05 },
    { h: 5.75, zen: '#4a73ae', mid: '#d3a5ac', hor: '#ffb06a', sun: '#ff9550', hs: '#a9a9cf', hg: '#80655c', si: 1.7, hi: .95, night: .25, mist: 1, exp: 1.04 },
    { h: 6.7, zen: '#5f9ad0', mid: '#b9d2de', hor: '#ffdca4', sun: '#ffc27c', hs: '#bccfe4', hg: '#8f7f66', si: 2.4, hi: .9, night: 0, mist: .8, exp: 1.02 },
    { h: 8.5, zen: '#4b90cf', mid: '#a4cde4', hor: '#eaeee0', sun: '#ffeccb', hs: '#bfd8ee', hg: '#8f8a6c', si: 2.7, hi: 1, night: 0, mist: .25, exp: 1 },
    { h: 12, zen: '#3c86cb', mid: '#8dc1e2', hor: '#dcebec', sun: '#fff7e4', hs: '#c4dcf0', hg: '#969072', si: 2.6, hi: 1.1, night: 0, mist: .1, exp: .98 },
    { h: 15.3, zen: '#4488c6', mid: '#a3c9de', hor: '#f0e8cf', sun: '#ffe2aa', hs: '#bdd2ea', hg: '#9a8a66', si: 2.9, hi: .95, night: 0, mist: .12, exp: 1 },
    { h: 16.8, zen: '#4f7fbe', mid: '#b3bfd0', hor: '#f6d2a6', sun: '#ffbf76', hs: '#aab6de', hg: '#96785a', si: 3, hi: .98, night: .06, mist: .2, exp: 1.04 },
    { h: 17.6, zen: '#465f9f', mid: '#a893b8', hor: '#f0a99a', sun: '#ffa066', hs: '#8f96cc', hg: '#7d5f5c', si: 2.5, hi: 1.02, night: .34, mist: .3, exp: 1.06 },
    { h: 18.2, zen: '#293a78', mid: '#6c649c', hor: '#c487a0', sun: '#d98aa0', hs: '#707cba', hg: '#5c4d64', si: .7, hi: .92, night: .74, mist: .35, exp: 1.08 },
    { h: 19, zen: '#0f1a46', mid: '#26305f', hor: '#4c4872', sun: '#9db4ff', hs: '#5268a8', hg: '#383a58', si: .45, hi: .86, night: 1, mist: .25, exp: 1.07 },
    { h: 24, zen: '#060b22', mid: '#152149', hor: '#33406f', sun: '#9db4ff', hs: '#4a63a4', hg: '#2c3350', si: .5, hi: .86, night: 1, mist: .2, exp: 1.05 },
  ];
  HOURS.forEach(k => KC.forEach(c => { k[c] = C(k[c]); }));
  function skyAt(h, out) {
    h = mod(h, 24); let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1].h <= h) i++; const a = HOURS[i], b = HOURS[i + 1], k = smooth(0, 1, (h - a.h) / (b.h - a.h));
    for (let j = 0; j < KC.length; j++) { const c = KC[j]; (out[c] = out[c] || new T.Color()).copy(a[c]).lerp(b[c], k); } for (let j = 0; j < KN.length; j++) out[KN[j]] = lerp(a[KN[j]], b[KN[j]], k); return out;
  }
  // share of village windows that are lit: everybody eats at seven, the village sleeps at eleven, the market woman rises at four
  const LIT = [[0, .1], [3.5, .06], [4.6, .22], [5.5, .4], [6.3, .05], [6.6, 0], [17.1, 0], [17.7, .35], [18.4, .8], [19.2, .97], [21, .85], [22, .5], [23, .2], [24, .1]];
  const litAt = h => { let i = 0; while (i < LIT.length - 2 && LIT[i + 1][0] <= h) i++; return lerp(LIT[i][1], LIT[i + 1][1], clamp((h - LIT[i][0]) / (LIT[i + 1][0] - LIT[i][0]), 0, 1)); };

  /* ---- textures made once ---- */
  function noiseTexture() { // tileable 256²: r soft, g fine, ba = slope of a wave field (0.5 = flat)
    const N = 256, d = new Uint8Array(N * N * 4), lat = (n, seed) => { const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = h1(i, seed); return (u, v) => { u *= n; v *= n; const i = Math.floor(u), j = Math.floor(v); let f = u - i, g = v - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (x, y) => a[(y % n) * n + x % n]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); }; };
    const oct = (n, seed, k) => { const L = []; for (let i = 0; i < k; i++) L.push(lat(n << i, seed + i)); return (u, v) => { let a = .5, r = 0, w = 0; for (const l of L) { r += a * l(u, v); w += a; a *= .55; } return r / w; }; };
    const A = oct(4, 3, 5), B = oct(32, 40, 3), W = oct(8, 90, 4), w = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) w[y * N + x] = W(x / N, y / N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, u = x / N, v = y / N; d[o] = 255 * clamp((A(u, v) - .5) * 1.7 + .5, 0, 1); d[o + 1] = 255 * clamp((B(u, v) - .5) * 1.7 + .5, 0, 1); d[o + 2] = 255 * clamp(.5 + (w[y * N + (x + 1) % N] - w[y * N + (x + N - 1) % N]) * 4, 0, 1); d[o + 3] = 255 * clamp(.5 + (w[(y + 1) % N * N + x] - w[(y + N - 1) % N * N + x]) * 4, 0, 1); }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  function cloudTexture() { // 2 x 4 painted cumulus: rg = where the surface faces (screen x, y), b = thickness, a = cover
    const W = 256, H = 128, X = 2, Y = 4, d = new Uint8Array(W * X * H * Y * 4);
    for (let c = 0; c < X * Y; c++) {
      const R = Tau.rng('may' + c), puffs = [], flat = c >= 6, n = flat ? 16 : 26 + (R() * 10 | 0), hump = .28 + R() * .44;
      for (let i = 0; i < n; i++) { const u = R(), x = .1 + .8 * u, top = Math.exp(-Math.pow((u - hump) / (.2 + .1 * R()), 2)) + .45 * Math.exp(-Math.pow((u - (1 - hump)) / .16, 2)), q = R(), edge = Math.min(1, Math.min(u, 1 - u) * 5 + .35); puffs.push([x * W, (flat ? .3 + .06 * R() : .17 + q * top * .56) * H, (flat ? .05 + .05 * R() : .075 + .1 * R() * (1 - q * .4)) * H * 1.35 * edge * (flat ? 1.2 : 1.35), R()]); }
      puffs.sort((a, b) => b[1] - a[1]); const base = .15 * H;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const wx = x + noise2(x, y, 11, c + 5) * 3.4 + noise2(x, y, 5, c + 9) * 1.8, wy = y + noise2(x, y, 11, c + 25) * 3.4 + noise2(x, y, 5, c + 19) * 1.8; let a = 0, nx = 0, ny = 0, th = 0;
        for (let i = 0; i < n; i++) { const p = puffs[i], dx = (wx - p[0]) / (p[2] * (flat ? 3.2 : 1)), dy = (wy - p[1]) / p[2], r2 = dx * dx + dy * dy; if (r2 >= 1) continue; const z = Math.sqrt(1 - r2), k = smooth(0, .62, z); nx += (dx - nx) * k; ny += (dy - ny) * k; a = 1 - (1 - a) * (1 - k); th += z; }
        a *= smooth(0, 14, x) * smooth(W, W - 14, x) * smooth(H, H - 8, y); a *= smooth(base - 7, base + 7 + noise2(x, y, 14, c) * 5, wy); const o = (((c / X | 0) * H + y) * W * X + (c % X) * W + x) * 4; d[o] = 127 + 127 * clamp(nx, -1, 1); d[o + 1] = 127 + 127 * clamp(ny * .75 + (y / H - .35) * .8, -1, 1); d[o + 2] = 255 * clamp(th / 5, 0, 1); d[o + 3] = 255 * a;
      }
    }
    const t = new T.DataTexture(d, W * X, H * Y, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  /* ---- shader chunks ---- */
  const HASH = 'float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
  const COMMON = `uniform vec3 zen,mid,hor,sunC,sunD,sunT,hs,hg,hazeC,cityC,flashC;uniform float time,night,rain,cloud,haze,mist,speed,uScroll,uH,shut,mirror,clipY,sunUp,tunnel;uniform sampler2D tN;
    vec3 skyG(vec3 v){float y=max(v.y,0.);vec3 c=mix(hor,mid,smoothstep(.0,.24,y));c=mix(c,zen,smoothstep(.14,.62,y));
      float s=max(dot(v,sunT),0.);float g=(pow(s,5.)*.22+pow(s,28.)*.4)*sunUp*(1.-rain*.9)*(1.-cloud*.45);c+=sunC*g*.32;c+=cityC*exp(-y*7.);return c;}
    vec3 fogAt(vec3 v){return mix(skyG(normalize(vec3(v.x,.015,v.z))),hazeC,.3);}
    vec3 airy(vec3 c,vec3 w){vec3 d=w-cameraPosition;float l=length(d);vec3 v=d/l;float f=1.-exp(-l*haze);float low=mist*exp(-max(w.y+1.,0.)*.38)*(1.-exp(-l*.011));f=clamp(1.-(1.-f)*(1.-low*.75),0.,.985);return mix(c,fogAt(v),f)+flashC*(1.-f)*.06;}
    float smearV(float d,float v){float q=abs(speed-v);return 1.-min(q*shut*mix(.5,1.,smoothstep(8.,13.,q))*mix(.5,1.,smoothstep(7.,22.,d))/max(d,1.),.12)*8.;}float smear(float d){return smearV(d,0.);}`;
  const WRAP = `float wrapX(float x,float z){return mod(x-uScroll+${(P / 2).toFixed(1)},${P.toFixed(1)})-${(P / 2).toFixed(1)}+uH*z;}`;
  const LIGHT = `vec3 greenSun(vec3 b){return mix(sunC,vec3(dot(sunC,vec3(.3,.5,.2)))*vec3(1.05,1.,.85),.72*smoothstep(-.02,.30,(b.g-b.r)/max(b.g,.015)));} // low sun must gild a rice field, not turn it brown
    vec3 lightIt(vec3 base,vec3 n,vec3 v,float soft,float ao){vec3 sunC=greenSun(base);base*=1.-.24*smoothstep(.4,.9,dot(base,vec3(.33)));float d=dot(n,sunD);float k=mix(max(d,0.),max(d*.62+.38,0.),soft);vec3 L=mix(hg,hs,n.y*.5+.5)*ao+sunC*k*.62;L+=sunC*soft*pow(max(dot(v,sunD),0.),4.)*.55;L+=flashC*max(n.y*.5+.5,.2);return base*L;}`;
  const INST_V = `attribute float glow,sway;attribute vec3 spin;attribute vec4 a,b,c;varying vec3 vC,vN,vW;varying float vG,vS,vD,vP,vV;uniform float time,wind,uLit,uTall,uScroll,uH,night;${WRAP}
    void main(){vec3 q0=position,n0=normal;if(spin.z!=0.){float r=-time*spin.z+b.z*6.2832,rc=cos(r),rs=sin(r);vec2 e=q0.xy-spin.xy;q0.xy=spin.xy+vec2(rc*e.x-rs*e.y,rs*e.x+rc*e.y);n0.xy=vec2(rc*n0.x-rs*n0.y,rs*n0.x+rc*n0.y);}
      vec3 p=q0*b.xyx;float cs=cos(a.w),sn=sin(a.w);p=vec3(cs*p.x+sn*p.z,p.y,cs*p.z-sn*p.x);vec3 n=n0/b.xyx;n=normalize(vec3(cs*n.x+sn*n.z,n.y,cs*n.z-sn*n.x));
      float x=wrapX(a.x,a.z),g=abs(sway);float q=a.x*.07+a.z*.05;float w=(sin(time*1.1+q)*.55+sin(time*2.3+q*2.7+b.z*6.)*.3+sin(time*5.1+position.x*3.+position.z*2.+b.z*20.)*.15)*g*wind;p.x+=w*.5*b.x;p.y-=abs(w)*.08;p.z+=w*.22*b.x;
      vW=vec3(x+p.x,a.y+p.y,a.z+p.z);vN=n;vC=color*c.rgb;vS=sway;vP=b.z;vV=b.w;float on=c.w>1.5?step(.5,fract(time*.45+b.z)):max(c.w,step(b.z*.97+.015,uLit));vG=glow*on*smoothstep(.12+b.z*.3,.3+b.z*.45,night);
      vec4 mv=viewMatrix*vec4(vW,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
  const INST_F = `varying vec3 vC,vN,vW;varying float vG,vS,vD,vP,vV;${HASH}${COMMON}${LIGHT}
    void main(){if(mirror>.5&&vW.y<clipY)discard;vec3 n=normalize(vN),e=vW-cameraPosition;vec3 v=normalize(e);float leafy=step(vS,-.0005),soft=smoothstep(.0,.08,abs(vS))*.8;
      if(leafy<.5){if(!gl_FrontFacing)n=-n;}else{
        float s=clamp(vD*.02,.25,4.);vec4 t=texture2D(tN,vec2(vW.x+uScroll+vW.z*.5,vW.y*1.3+vW.z*.4)/(9.*s)+vP);float f=abs(dot(n,v));float fr=.42*(1.-smoothstep(150.,420.,vD));if(f<fr*(.25+1.5*t.g)-.06)discard;n=normalize(n+vec3(t.b-.5,t.a-.5,t.g-.5)*1.5);}
      vec3 B=pow(max(vC,0.),vec3(2.2));if(leafy>.5){float t=texture2D(tN,vec2(vW.x+uScroll,vW.y+vW.z)/(5.+vD*.05)+vP*3.).g;B*=.62+.76*t;}
      vec3 c=lightIt(B,n,v,soft,1.);c+=B*greenSun(B)*soft*.14;
      float hi=max(vC.r,max(vC.g,vC.b));vec3 E=pow(max(vC,0.)/max(hi,.05),vec3(2.2))*vec3(1.25,.92,.68);c+=E*vG*(.42+.5*night);
      vec3 o=airy(c,vW);o+=E*vG*.38*exp(-vD*haze*.5);gl_FragColor=vec4(o,smearV(vD,vV));}`;
  const TERR_V = `attribute vec4 a;attribute vec4 c;attribute vec3 n;varying vec3 vC,vN,vW;varying float vDep,vD,vSea,vM;varying vec4 vR;uniform float uScroll,uScrollR,uH;uniform mat4 reflM;${WRAP}
    void main(){vec3 p=vec3(wrapX(a.x,a.z),a.y,a.z);
#ifdef FARSTRIP
p.x=mod(a.x-uScrollR+${(PR / 2).toFixed(1)},${PR.toFixed(1)})-${(PR / 2).toFixed(1)}+uH*a.z;
#endif
vW=p;vC=c.rgb;vSea=c.w;vDep=a.w;vN=n;vR=reflM*vec4(p,1.);vec4 mv=viewMatrix*vec4(p,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`;
  const TERR_F = `varying vec3 vC,vN,vW;varying float vDep,vD,vSea;varying vec4 vR;uniform sampler2D tR;uniform float hasR;${HASH}${COMMON}${LIGHT}
    void main(){if(mirror>.5&&vW.y<clipY)discard;vec3 e=vW-cameraPosition,v=normalize(e);vec2 g=vec2(vW.x+uScroll-uH*vW.z,vW.z-max(vW.y+1.,0.)*.9);vec3 B=pow(max(vC,0.),vec3(2.2)),n=normalize(vN),c;
      vec4 t1=texture2D(tN,g/64.),t2=texture2D(tN,g/vec2(16.,8.)),t3=texture2D(tN,g/vec2(4.,2.));float near=1.-smoothstep(25.,110.,vD);
      if(vDep<=0.){float m=(t1.r-.5)*.5+(t2.g-.5)*.55*(1.-smoothstep(60.,400.,vD))+(t3.g-.5)*.6*near;B*=1.+m;n=normalize(n+vec3(t2.b-.5,0.,t2.a-.5)*.5*near);float damp=smoothstep(-.35,0.,vDep)*step(-90.,vDep);B*=1.-damp*.35;c=lightIt(B,n,v,.35,1.);if(hasR>.5&&rain>.2){float gr=1.-smoothstep(.05,.16,max(B.r,max(B.g,B.b))-min(B.r,min(B.g,B.b)));float wr=smoothstep(.2,.6,rain)*smoothstep(.985,.998,vN.y)*gr*(.35+.65*smoothstep(.35,.6,t2.r));vec2 q=vR.xy/vR.w;q.y=1.-q.y;q+=vec2(t3.b-.5,t3.a-.5)*vec2(.02,.05);vec3 T0=(texture2D(tR,q).rgb+texture2D(tR,q+vec2(0.,.02)).rgb+texture2D(tR,q-vec2(0.,.02)).rgb)*.333;c=mix(c*(1.-.35*wr),T0,wr*(.18+.6*pow(1.-clamp(-v.y,0.,1.),3.)));}
        c+=B*greenSun(B)*(1.-abs(sunD.y))*mix(.16,.26,step(0.,sunD.z))*step(0.,n.y);}
      else{float fz=clamp(-v.y,0.02,1.);float sea=vSea;
        vec2 w1=texture2D(tN,g/vec2(32.,16.)+vec2(time*.011,time*.017)).ba-.5,w2=texture2D(tN,g/vec2(8.,4.)+vec2(-time*.03,time*.041)).ba-.5,w3=texture2D(tN,g/vec2(256.,64.)+vec2(time*.004,time*.012)).ba-.5;
        vec2 W=(w1*.6+w2*.4*(1.-smoothstep(30.,260.,vD))+w3*.8*sea)*mix(.10+.1*rain,.62,sea);
        if(rain>.02&&vD<60.){vec2 q=g*1.6;vec2 id=floor(q);float a=h21(id),t=fract(time*(1.+a*.4)+a*9.);vec2 f=fract(q)-.5-(vec2(h21(id+3.7),h21(id+9.1))-.5)*.5;float l=length(f);W+=f/(l+.01)*sin((l-t*.4)*40.)*smoothstep(.1,0.,abs(l-t*.4))*(1.-t)*rain*.5;}
        vec3 wn=normalize(vec3(W.x,1.,W.y));float fr=mix(.24,.04,sea)+mix(.76,.96,sea)*pow(clamp(1.-dot(wn,-v),0.,1.),mix(3.6,4.6,sea));fr=clamp(fr,0.,mix(.93,mix(.60,.84,max(night,step(sunD.z,-.55)*smoothstep(.5,.2,sunD.y))),sea));
        vec3 rd=reflect(v,wn);rd.y=abs(rd.y)+.01;vec3 R=skyG(normalize(rd));
        if(hasR>.5){vec2 q=vR.xy/vR.w;q.y=1.-q.y;q+=vec2(W.x*.10,-abs(W.y)*.16)*(1.-.4*sea);vec3 T0=texture2D(tR,q).rgb;T0=(T0*2.+texture2D(tR,q+vec2(.002,.006)).rgb+texture2D(tR,q-vec2(.002,.006)).rgb)*.25;R=mix(R,T0,.94);}
        vec3 L=mix(hg,hs,.8)+sunC*max(sunD.y,.0)*.5;vec3 deep=B*L;
        float sh=exp(-vDep*mix(1.6,.55,sea));deep=mix(deep,deep*mix(vec3(1.),vec3(1.5,1.55,1.35),sea),sh)*mix(1.,1.35,sea);
        c=mix(deep,R,fr);
        vec3 h=normalize(sunD-v);float sp=pow(clamp(dot(normalize(vec3(W.x*1.6,1.,W.y*1.6)),h),1e-3,1.),mix(900.,190.,clamp(sea,0.,1.)));float tw=smoothstep(.45,.95,texture2D(tN,g/vec2(3.,1.5)+time*vec2(.05,.03)).g*.6+texture2D(tN,g/vec2(24.,6.)-time*.02).g*.6);
        c+=sunC*(sp*mix(1.2,2.4,sea)*(.35+1.6*tw))*(1.-rain)*(1.-cloud*.7);
        if(sea>.01){float ph=vDep*2.1-time*.55+t1.r*5.;float br=smoothstep(.72,1.,sin(ph))*smoothstep(1.7,.25,vDep);float edge=smoothstep(.2,.02,vDep);float lace=smoothstep(.35,.75,t3.g*.7+t2.g*.5);
          float cap=smoothstep(.80,.93,texture2D(tN,g/vec2(64.,14.)+vec2(time*.006,-time*.02)).g*.75+t1.r*.25)*wavy(vD)*.5;
          c=mix(c,(hs*.95+sunC*.5)*.86,clamp((br*lace+edge*(.4+.6*lace))*sea+cap*sea,0.,.92));}}
      gl_FragColor=vec4(airy(c,vW),smear(vD));}`.replace('void main(){if', 'float wavy(float d){return smoothstep(60.,160.,d)*(1.-smoothstep(1200.,3000.,d))*.8;}\nvoid main(){if');
  const RIDGE_V = `attribute vec4 a;attribute vec4 c;varying vec3 vC,vW;varying vec4 vI;uniform float uScrollR,uH;
    void main(){float x=mod(a.x-uScrollR+${(PR / 2).toFixed(1)},${PR.toFixed(1)})-${(PR / 2).toFixed(1)}+uH*a.z;vW=vec3(x,a.y,a.z);vC=c.rgb;vI=vec4(a.x,a.y,a.w,c.w);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
  const RIDGE_F = `varying vec3 vC,vW;varying vec4 vI;${COMMON}
    void main(){if(mirror>.5&&vW.y<clipY)discard;vec3 e=vW-cameraPosition,v=normalize(e);float l=length(e),k=l/1400.;vec4 t=texture2D(tN,vec2(vI.x+vI.y*.35,vI.y*1.15)/(260.*k)),t2=texture2D(tN,vec2(vI.x-vI.y*.5,vI.y*1.5)/(70.*k));
      float gul=(t.b-.5)*1.7+(t2.b-.5)*.6;vec3 n=normalize(vec3(vI.z*.8+gul,.55+(t.a-.5)*.8,.75));float d=max(dot(n,sunD)*.75+.25,0.);vec3 B=pow(max(vC,0.),vec3(2.2))*(.72+.4*t.r+.25*t2.g);
      vec3 c=B*(mix(hg,hs,n.y*.5+.5)+sunC*d*.62);c=mix(c,c*1.25,smoothstep(.0,1.,vI.w)*.4);
      float f=1.-exp(-l*haze*.55);f=max(f,1.-exp(-max(0.,l-300.)*.00022));float base=(1.-smoothstep(0.,1.,vI.w))*(.16+.55*mist);f=clamp(f+(1.-f)*base,0.,.97);
      gl_FragColor=vec4(mix(c,fogAt(v),f)+flashC*.05*(1.-f),1.);}`;
  const SKY_F = `varying vec3 d;uniform vec3 moonD;uniform float moonP,moonK,tSky;${HASH}${COMMON}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=skyG(v);
      vec2 p=v.xz/(y+.12);vec4 q=texture2D(tN,p*vec2(.05,.11)+vec2(tSky*.0011,0.)),q2=texture2D(tN,p*vec2(.16,.3)+vec2(tSky*.0019,.3));
      float ci=smoothstep(.62-cloud*.42,1.0-cloud*.25,q.r*.72+q2.g*.36)*smoothstep(.015,.2,y);float s=max(dot(v,sunT),0.);
      vec3 cc=mix(mix(mid,hor,.65)*1.12,sunC*.42+hor*.35,(.25+.6*pow(s,3.))*sunUp);cc=mix(cc,mix(vec3(.42,.46,.5),vec3(.045,.055,.1),night)*(.75+.5*q2.g),max(rain,cloud*.5));
      vec2 g=v.xy/max(-v.z,.2)*88.;vec2 id=floor(g);float st=h21(id);vec2 o=fract(g)-.5;c+=vec3(.9,.95,1.)*step(.972,st)*smoothstep(.22,.0,length(o+vec2(h21(id+7.),h21(id+2.))*.5-.25))*(.55+.45*sin(time*1.3+st*900.))*(.3+1.2*fract(st*917.))*smoothstep(.65,1.,night)*smoothstep(.05,.3,y)*(1.-cloud*.8)*(1.-rain);
      float sd=dot(v,sunT);c+=sunC*(smoothstep(.99965,.9998,sd)*2.6+pow(s,700.)*.7)*sunUp*(1.-rain)*(1.-cloud*.6);
      float m=dot(v,moonD);if(m>.99&&moonK>0.){vec3 r=normalize(cross(vec3(0.,1.,0.),moonD)),u=cross(moonD,r);vec2 z=vec2(dot(v,r),dot(v,u))/.0165;float l=length(z);float disc=smoothstep(1.,.94,l);vec3 mn=vec3(z,sqrt(max(0.,1.-dot(z,z))));float a=moonP*6.2832;float litm=smoothstep(-.06,.12,dot(mn,vec3(-sin(a),0.,-cos(a))));
        float sea=texture2D(tN,z*.11+.3).r;c=mix(c,c+vec3(1.,.95,.82)*(1.05-.45*smoothstep(.45,.7,sea))*litm*moonK*1.15,disc);}
      c+=vec3(.62,.7,1.)*moonK*(pow(max(m,0.),700.)*.28+pow(max(m,0.),40.)*.05);
      c=mix(c,cc,ci*mix(.62,.9,cloud));c=mix(c,mix(vec3(.44,.49,.53),vec3(.03,.036,.065),night)*(.82+.4*q.r),rain*.75);
      c=mix(c,fogAt(v),exp(-y*mix(26.,9.,clamp(mist*.6+haze*260.,0.,1.))));c+=flashC*(.5+q.r)*.5;
      gl_FragColor=vec4(c,1.);}`;
  const CLOUD_V = `attribute vec4 a,b;attribute vec2 q;varying vec2 u;varying vec3 vW;varying float vA;uniform float uH;
    void main(){float x=a.x+uH*a.z;vec3 p=vec3(x+q.x*b.x*.5,a.y+(q.y*.5+.5)*b.y,a.z);vW=p;u=(vec2(mod(b.z,2.),floor(b.z/2.))+vec2(q.x*sign(b.w)*.5+.5,q.y*.5+.5))/vec2(2.,4.);vA=abs(b.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  const CLOUD_F = `varying vec2 u;varying vec3 vW;varying float vA;uniform sampler2D tC;${COMMON}
    void main(){vec4 t=texture2D(tC,u);if(t.a<.01)discard;vec3 v=normalize(vW-cameraPosition);vec3 n=normalize(vec3((t.r-.5)*2.,(t.g-.5)*2.,.55));float d=dot(n,normalize(vec3(sunD.x,sunD.y*.8+.12,sunD.z)))*.5+.5;float s=max(dot(v,sunT),0.);
      vec3 sh=mix(mid,hor,.35)*.86,li=mix(hor,vec3(1.),.35*(1.-night))*.55+sunC*.34;vec3 c=mix(sh,li,smoothstep(.3,.95,d));c+=sunC*pow(s,6.)*(1.-t.b)*.5*sunUp;c=mix(c,mix(vec3(.4,.44,.48),vec3(.03,.036,.065),night)*(.7+.5*d),clamp(rain*.9+cloud*.35,0.,1.));
      float y=max(v.y,0.);c=mix(c,fogAt(v),exp(-y*9.)*.85);c+=flashC*.4;gl_FragColor=vec4(c,t.a*vA*(1.-rain*.6));}`;
  const SOFT_V = `attribute vec4 q,e;attribute vec4 a,b,c;varying vec2 u;varying vec3 vW,vT;varying float vA;uniform float time,uScroll,uH,wind;uniform vec3 softK;${WRAP}
    void main(){float kind=e.w,t=q.w;vec2 p=q.xy,s=e.xy;float al=1.;float ph=b.z;
      if(kind>.5&&kind<1.5){float f=fract(time*.028+t+ph);p=vec2(f*f*17.*(.6+wind),.5+13.*pow(f,.8));s=vec2(1.6+7.5*f,1.1+4.2*f);al=smoothstep(0.,.12,f)*pow(1.-f,1.3)*.6;}
      else if(kind>1.5){float f=fract(time*.09+t+ph);p.y+=f*3.;p.x+=sin(f*3.+t*9.)*1.2;s*=.7+.7*f;al=sin(f*3.1416)*.5;}
      else {p.x+=sin(time*.021+t*6.+ph*6.)*s.x*.12;al=.55+.25*sin(time*.033+t*17.+ph*9.);}
      al*=kind<.5?softK.x:kind<1.5?softK.y:softK.z;p*=b.xy;s*=b.xy;vec2 k=vec2(q.z>1.5?1.:-1.,mod(q.z,2.)>.5?1.:-1.);float cell=mod(e.z+floor(ph*3.)*2.,kind<.5?8.:6.);
      vW=vec3(wrapX(a.x,a.z)+p.x+k.x*s.x,a.y+p.y+k.y*s.y,a.z);u=(vec2(mod(cell,2.),floor(cell/2.))+k*.5+.5)/vec2(2.,4.);vA=al;vT=c.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);if(al<.004)gl_Position=vec4(2.,2.,2.,1.);}`;
  const SOFT_F = `varying vec2 u;varying vec3 vW,vT;varying float vA;uniform sampler2D tC;${COMMON}
    void main(){if(mirror>.5&&vW.y<clipY)discard;vec4 t=texture2D(tC,u);if(t.a<.01)discard;vec3 n=normalize(vec3((t.r-.5)*2.,(t.g-.5)*2.,.6));float d=dot(n,normalize(vec3(sunD.x,sunD.y*.8+.15,sunD.z)))*.5+.5;vec3 v=normalize(vW-cameraPosition);
      vec3 c=(mix(hg,hs,.7+.3*n.y)*.72+sunC*(.10+.26*d)+sunC*pow(max(dot(v,sunT),0.),5.)*.25*sunUp)*vT;gl_FragColor=vec4(airy(mix(c,fogAt(v),.35),vW),t.a*smoothstep(.0,.9,t.b*2.2)*vA);}`;
  // camera-facing puffs: kind 0 wreath of cloud, 1 rising smoke, 2 spray
  function softGeo(kind) { const L = kind === 0 ? [[-26, 1, 24, 5.5, 6], [-6, 3.5, 27, 7.5, 1], [18, 1.5, 26, 6.5, 7], [34, 3, 18, 4.5, 3], [4, -1.5, 34, 5, 6]] : kind === 1 ? Array.from({ length: 9 }, (_, i) => [0, 0, 1, 1, i % 6]) : [[-2, 0, 5, 3, 0], [2, .5, 5.5, 3.4, 2], [0, 1.5, 5, 3.6, 4], [0, 0, 7, 2.6, 1]], q = [], e = [], ix = []; L.forEach((p, i) => { for (let k = 0; k < 4; k++) { q.push(p[0], p[1], k, i / L.length); e.push(p[2], p[3], p[4], kind); } const b = i * 4; ix.push(b, b + 2, b + 3, b, b + 3, b + 1); }); const g = new T.BufferGeometry(); g.setAttribute('q', new T.Float32BufferAttribute(q, 4)); g.setAttribute('e', new T.Float32BufferAttribute(e, 4)); g.setIndex(ix); return g; }
  const SHAD_V = `attribute vec4 a,b;attribute vec2 q;varying vec2 u;varying vec3 vW;varying float vK,vP;uniform vec3 sunD;uniform float uScroll,uH;${WRAP}
    void main(){float x=wrapX(a.x,a.z);vec2 d=normalize(-sunD.xz+vec2(.0001));float L=min(b.y*length(sunD.xz)/max(sunD.y,.12),b.y*3.2+1.);vec2 s=vec2(-d.y,d.x);float t=q.y*.5+.5;vec2 p=d*mix(-b.x,L+b.x*.4,t)+s*q.x*b.x*1.25;u=vec2(q.x*1.25,mix(-b.x,L+b.x*.4,t));vK=L;vP=b.x;vW=vec3(x+p.x,a.y+.06,a.z+p.y);vec4 c=projectionMatrix*viewMatrix*vec4(vW,1.);c.z-=.0016*c.w*min(1.,c.w*.05);gl_Position=c;}`;
  const SHAD_F = `varying vec2 u;varying vec3 vW;varying float vK,vP;uniform float shK;${COMMON}
    void main(){float along=u.y/max(vK,.1),w=mix(.55,1.,smoothstep(.1,.7,along));float n=texture2D(tN,vec2(vW.x+uScroll,vW.z)/9.).g-.5;float body=smoothstep(1.,.55,abs(u.x)/w+n*.7)*smoothstep(-.12,.02,along)*smoothstep(1.12,.78,along+n*.3);vec2 r=vec2(u.x,u.y/vP);float foot=smoothstep(1.05,.1,length(r));
      float l=length(vW-cameraPosition);float k=max(body*shK,foot*.34)*exp(-l*haze*1.2);gl_FragColor=vec4(mix(vec3(.02,.03,.06),hg*.05,.5),k*.8);}`;
  function create(cv, opts) {
    opts = opts || {}; const reduce = opts.reduce !== undefined ? opts.reduce : !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const renderer = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    renderer.autoClear = false; renderer.info.autoReset = false; renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.setClearColor(0x0a0d18, 1); renderer.getPixelRatio = () => S.dpr;
    const scene = new T.Scene(), outside = new T.Group(), carriage = new T.Group(), camera = new T.PerspectiveCamera(50, 1, .12, 14000), mcam = new T.PerspectiveCamera(50, 1, .5, 14000); camera.rotation.order = mcam.rotation.order = 'YXZ'; mcam.layers.set(2); scene.add(outside, carriage); carriage.add(camera); scene.matrixAutoUpdate = outside.matrixAutoUpdate = false;
    const listeners = {}, emit = (n, a, b, c) => { const L = listeners[n]; if (L) for (let i = 0; i < L.length; i++) try { L[i](a, b, c); } catch (e) { console.error(e); } };
    const S = { w: 1, h: 1, dpr: 1, q: 2, auto: true, paused: false, lost: false, t: 0, frame: 0, hour: null, wx: null, S: 0, v: 0, vT: 1, tan: .6, tanY: .5, ins: { top: 0, bottom: 0, left: 0, right: 0 }, kick: 0, joint: 0, roll: 0, flash: 0, nextFlash: 20, sTime: 0, veil: 0, streamAt: -1e9, waterY: -1, waterN: 0 };
    const sky = skyAt(12, {}), V = new T.Vector3(), blk = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blk.needsUpdate = true; const col0 = () => new T.Color(0, 0, 0), u = v => ({ value: v });
    const U = { zen: u(col0()), mid: u(col0()), hor: u(col0()), sunC: u(col0()), sunD: u(new T.Vector3(0, 1, 0)), sunT: u(new T.Vector3(0, 1, 0)), hs: u(col0()), hg: u(col0()), hazeC: u(col0()), cityC: u(col0()), flashC: u(col0()), time: u(0), night: u(0), rain: u(0), cloud: u(0), haze: u(.0009), mist: u(0), speed: u(14), uScroll: u(0), uScrollR: u(0), uH: u(0), shut: u(.02), mirror: u(0), clipY: u(-99), sunUp: u(1), tunnel: u(0), tN: u(noiseTexture()), wind: u(.4), uLit: u(0), moonD: u(new T.Vector3(0, .3, -1)), moonP: u(.5), moonK: u(0), tSky: u(0), shK: u(.5), tR: u(blk), hasR: u(0), reflM: u(new T.Matrix4()), tC: u(cloudTexture()), softK: u(new T.Vector3()) };
    const mat = (vs, fs, o) => { const m = new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: vs, fragmentShader: fs }, o)); return m; };
    const soft = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }; // never touches alpha: alpha carries the motion blur
    const instM = mat(INST_V, INST_F, { vertexColors: true, side: T.DoubleSide }), terrM = mat(TERR_V, TERR_F, { side: T.DoubleSide }), farM = mat(TERR_V, TERR_F, { side: T.DoubleSide, defines: { FARSTRIP: 1 } }), ridgeM = mat(RIDGE_V, RIDGE_F, { side: T.DoubleSide }), shadM = mat(SHAD_V, SHAD_F, Object.assign({ side: T.DoubleSide }, soft)), softM = mat(SOFT_V, SOFT_F, Object.assign({ side: T.DoubleSide }, soft)), cloudM = mat(CLOUD_V, CLOUD_F, Object.assign({ side: T.DoubleSide }, soft)), skyM = mat('varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', SKY_F, { side: T.BackSide, depthWrite: false });
    const add = (g, m, order, mir, parent) => { const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; if (mir) o.layers.enable(2); (parent || outside).add(o); return o; };
    const skyMesh = add(new T.SphereGeometry(10, 32, 20), skyM, 50, true); skyMesh.matrixAutoUpdate = true;
    const hemi = new T.HemisphereLight(0xffffff, 0x888888, 1), sun = new T.DirectionalLight(0xffffff, 1); scene.add(hemi, sun, sun.target);

    /* ---- features and seeded rarities along the line ---- */
    const F = (Tau.FEATURES || []).map(f => ({ kind: f.kind, ten: f.ten, iron: !!f.iron, km: f.km, len: f.len, s0: f.km * 1000, s1: f.km * 1000 + f.len, f, on: false })), ST0 = (Tau.STOPS || Tau.STATIONS || []).map(s => ({ s: s.km * 1000, st: s })); let ST = ST0;
    let zone = null; const nearF = (s, m) => { if (m <= 260 && zone && !(zone[s > 0 ? s / 100 | 0 : 0] & 2)) return null; for (let i = 0; i < F.length; i++) if (s > F[i].s0 - m && s < F[i].s1 + m) return F[i]; return null; }, nearSt = (s, m) => { if (m <= 200 && zone && !(zone[s > 0 ? s / 100 | 0 : 0] & 1)) return null; for (let i = 0; i < ST.length; i++) if (Math.abs(s - ST[i].s) < m) return ST[i]; return null; };
    const WILD = { haivan: 1, nuiquangbinh: 1, cattrang: 1, dampha: 1, deoca: 1, camranh: 1 }, XS = 4300, LS = 26000, BL = Tau.blendAt;
    const loopAt = i => { const s = (i + .3 + .4 * h1(i, 511)) * LS; return s > 3000 && s < SMAX - 3000 && !nearF(s, 460) && !nearSt(s, 700) && !WILD[BL(s / 1000).a] ? s : -1; }, LG = [], XG = []; for (let i = 0; i * LS < SMAX; i++) { const l = loopAt(i); if (l > 0) LG.push(l); }
    for (let i = 0; i * XS < SMAX; i++) { const s = Math.round((i + .2 + .6 * h1(i, 501)) * XS / 20) * 20, id = BL(clamp(s / 1000, 0, 1725.9)).a, p = /saigon|bienhoa/.test(id) ? 0 : WILD[id] ? .12 : /phoduongtau|saigon|bienhoa|danang|nhatrang/.test(id) ? .95 : .62; if (h1(i, 502) < p && s > 900 && s < SMAX - 900 && !nearF(s, 140) && !nearSt(s, 340) && !LG.some(l => Math.abs(l - s) < 520)) XG.push(s); }
    const ZN = 100; const zone0 = new Uint8Array(Math.ceil(SMAX / ZN) + 20), mark = (a, b, f) => { for (let i = Math.max(0, Math.floor(a / ZN)); i <= b / ZN && i < zone0.length; i++) zone0[i] |= f; }; ST0.forEach(x => mark(x.s - 200, x.s + 200, 1)); F.forEach(f => mark(f.s0 - 520, f.s1 + 520, 2)); LG.forEach(l => mark(l - 480, l + 480, 4)); XG.forEach(x => mark(x - 60, x + 60, 8)); zone = zone0; const zn = s => zone[s > 0 ? s / ZN | 0 : 0];
    const loopNear = (s, m) => { if (!(zn(s) & 4)) return 0; for (let i = 0; i < LG.length; i++) if (Math.abs(s - LG[i]) < m) return LG[i]; return 0; }, xingNear = (s, m) => { if (!(zn(s) & 8)) return 0; for (let i = 0; i < XG.length; i++) if (Math.abs(s - XG[i]) < m) return XG[i]; return 0; };
    const heading = s => .15 * Math.sin(s / 351 + .6) * (.35 + .65 * (.5 + .5 * noise1(s, 5200, 9))) + .06 * Math.sin(s / 219); // radians: how far the line has turned

    /* ---- the ground: biomes + what the railway did to it ---- */
    const DEF = { ground(s, z, o) { o.h = -.9; o.c[0] = .42; o.c[1] = .5; o.c[2] = .28; o.wet = 0; o.w = -9; } }, bio = id => Tau.Biomes[id] || (opts.biomes && opts.biomes[id]) || DEF;
    const mkO = () => ({ h: 0, c: [0, 0, 0], wet: 0, w: 0, sea: 0 }), ga = mkO(), gb = mkO(), G = mkO(); let B = { a: 'x', b: 'x', k: 0 }, bA = DEF, bB = DEF, bS = -1e9;
    const setB = s => { if (Math.abs(s - bS) < 20) return; bS = s; B = BL(clamp(s, 0, SMAX - 1) / 1000); bA = bio(B.a); bB = bio(B.b); };
    const mixK = (s, z) => clamp(B.k * 1.7 - .35 + noise2(s, z, 170, 77) * .35 * Math.min(1, B.k * (1 - B.k) * 8), 0, 1);
    const ask = (b, s, z, o) => { o.wet = 0; o.w = -99; o.sea = b.sea ? 1 : 0; o.h = 0; b.ground(s, z, o); if (o.wet < .5) o.sea = 0; };
    function bioGround(s, z) { // -> G
      setB(s); const k = B.k > 0 && B.k < 1 ? mixK(s, z) : B.k; if (k <= 0) { ask(bA, s, z, G); return; } if (k >= 1) { ask(bB, s, z, G); return; }
      ask(bA, s, z, ga); ask(bB, s, z, gb); const wa = ga.wet > .5 && ga.h < ga.w, wb = gb.wet > .5 && gb.h < gb.w; G.h = lerp(ga.h, gb.h, k); let c = k; if (wa !== wb) { const p = wa ? ga : gb; G.w = p.w; G.sea = p.sea; G.wet = 1; c = (G.h < G.w) === wa ? 0 : 1; } else if (wa) { G.wet = 1; G.w = lerp(ga.w, gb.w, k); G.sea = lerp(ga.sea, gb.sea, k); } else { G.wet = 0; G.w = -99; G.sea = 0; } // the bed of a pond never colours dry land
      for (let i = 0; i < 3; i++) G.c[i] = lerp(ga.c[i], gb.c[i], c);
    }
    const tint = (r, g, b, k) => { G.c[0] = lerp(G.c[0], r, k); G.c[1] = lerp(G.c[1], g, k); G.c[2] = lerp(G.c[2], b, k); };
    function ground(s, z) { // the finished ground -> G (shared object, copy what you keep)
      const zz = z < -ZEND + 10 ? -ZEND + 10 : z; bioGround(s, zz); const d = -z;
      if (d > ZEND && !(G.wet > .5 && G.h < G.w)) G.h *= G.h > 0 ? Math.exp(-(d - ZEND) / 130) : 1; // beyond the last strip only the ridge lines rise
      const st = nearSt(s, 200); if (st) { const k = (1 - smooth(125, 190, Math.abs(s - st.s))) * (1 - smooth(26, 40, d)); if (k > 0) { G.h = lerp(G.h, -.32, k); if (k > .5) G.wet = 0; const m = noise2(s, z, 3, 5) * .03; tint(.52 + m, .49 + m, .44 + m, k * .85); } }
      const lp = loopNear(s, 480); if (lp && d < 12) { const k = (1 - smooth(380, 470, Math.abs(s - lp))) * (1 - smooth(7, 10, d)); G.h = lerp(G.h, -.3, k); if (k > .3) G.wet = 0; const m = noise2(s, z, .9, 5) * .05; tint(.46 + m, .42 + m, .39 + m, k * .9); }
      const xr = xingNear(s, 9); if (xr && d < 140) { const e = Math.abs(s - xr), k = (1 - smooth(3.1, 4.2, e)) * (1 - smooth(110, 140, d)); if (k > 0) { G.h = lerp(G.h, Math.max(-.25 - Math.min(1, d / 40) * .5, G.wet > .5 ? G.w + .3 : -9), k); if (k > .4) G.wet = 0; tint(.44, .42, .42, k * .9); } }
      let rail = 1 - smooth(3.4, 5.2, d); if (rail > 0 && !lp) { const m = noise2(s, z, .8, 3) * .06; G.h = lerp(G.h, -.28, rail); if (rail > .3) G.wet = 0; tint(.45 + m, .4 + m, .37 + m, rail); }
      const f = nearF(s, 260); if (f) {
        if (f.kind === 'cau' && G.h < -7) { /* a viaduct: nothing to carve */ } else if (f.kind === 'cau') { const wob = d * .10 * noise1(d, 160, f.km | 0), m = Math.min(s - f.s0, f.s1 - s) + (d > 30 ? (d - 30) * .05 : 0) + (d > 12 ? wob : 0), k = smooth(-7, 5, m); if (k > 0) { const depth = -5.4 - 1.6 * smooth(4, 20, m), W = -4.9; G.h = lerp(G.h, depth, k); tint(.36, .33, .25, smooth(-7, 0, m)); if (G.h < W + .02) { if (G.sea < .5 || d < 200) { G.wet = 1; G.w = W; G.sea = .12; tint(.23, .28, .24, .85); } } else if (k > .02) G.wet = 0; } }
        else { const e = s < f.s0 ? f.s0 - s : s > f.s1 ? s - f.s1 : 0, k = (1 - smooth(2, 95, e)) * (.75 + .25 * noise1(s, 23, 6)); if (k > 0) { const H = k * (3 + 15 * smooth(3.3, 9, d) + 26 * smooth(8, 60, d)) * (1 - smooth(160, 420, d) * .8); const base = lerp(Math.max(G.h, 0), G.h, smooth(-2, -5, G.h)), wasW = G.wet > .5 && G.h < G.w; G.h = lerp(G.h, base + H, smooth(3.3, 6, d)); if (wasW && G.h > G.w) tint(.36, .35, .27, 1); if (H > .4 && !(G.h < G.w)) G.wet = 0; tint(.33 + .05 * noise2(s, z, 6, 8), .36, .24, .55 * k * smooth(3, 6, d)); } }
      }
      return G;
    }
    const wAt = (s, z) => { ground(s, z); return G; };

    /* ---- ring strips: columns at fixed places along the line, rows across; only new columns are computed ---- */
    const reflU = U.reflM; let calcMs = 0;
    class Strip {
      constructor(o) { // o: ds, z[] rows, next: ds of the coarser neighbour, half: fn -> half width needed, P, order, mat, layer
        Object.assign(this, o); this.R = this.z.length; this.build();
      }
      build() {
        const N = this.N = Math.ceil(this.half() * 2 / this.ds) + 5, R = this.R, F0 = 11; this.data = new Float32Array(N * R * F0); this.hh = new Float32Array(N * R); this.wets = new Uint16Array(N); this.wsum = new Float32Array(N); this.col = new Float64Array(N).fill(-1e12); this.c0 = null;
        const ib = this.ib = new T.InterleavedBuffer(this.data, F0); ib.setUsage(T.DynamicDrawUsage); const g = new T.BufferGeometry(); g.setAttribute('a', new T.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('c', new T.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('n', new T.InterleavedBufferAttribute(ib, 3, 8));
        const ix = new (N * R > 65000 ? Uint32Array : Uint16Array)(N * 2 * (R - 1) * 6); let q = 0; for (let c = 0; c < N * 2; c++) { const a = c % N * R, b = (c + 1) % N * R; for (let r = 0; r < R - 1; r++) { ix[q++] = a + r; ix[q++] = b + r; ix[q++] = a + r + 1; ix[q++] = b + r; ix[q++] = b + r + 1; ix[q++] = a + r + 1; } } g.setIndex(new T.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
        if (this.mesh) { outside.remove(this.mesh); this.mesh.geometry.dispose(); } this.mesh = add(g, this.mat, this.order, false);
      }
      update(sc) { // sc: s of the picture's centre at this depth
        if (this.need !== undefined && this.need !== this.half()) this.build(); this.need = this.half(); const N = this.N, c0 = Math.round(sc / this.ds) - (N >> 1); if (c0 === this.c0) return; const lim = 1; if (this.c0 !== null && Math.abs(c0 - this.c0) < lim) return; const old = this.c0; this.c0 = c0; let any = 0;
        for (let i = 0; i < N; i++) { const c = c0 + i, k = mod(c, N); if (this.col[k] !== c) { this.col[k] = c; this.fill(c, k); any = 1; } } if (!any) return;
        for (let i = 0; i < N; i++) { const c = c0 + i; if (old === null || c <= old + 1 || c >= old + N - 2 || c < c0 + 2 || c > c0 + N - 3) this.normals(c, i); }
        this.ib.needsUpdate = true; const per = (this.R - 1) * 6; this.mesh.geometry.setDrawRange(mod(c0, N) * per, (N - 1) * per);
      }
      fill(c, k) {
        const s = c * this.ds, R = this.R, D = this.data, x = mod(s, this.P || P); let w = 0, ws = 0, lw = S.waterY;
        for (let r = 0; r < R; r++) { const z = this.z[r]; let h, dep, y; ground(s, z); if (r === R - 1 && this.next) { const s0 = Math.floor(s / this.next + 1e-6) * this.next, t = (s - s0) / this.next, r0 = G.c[0], g0 = G.c[1], b0 = G.c[2], sea = G.sea; ground(s0, z); const y0 = G.wet > .5 ? Math.max(G.h, G.w) : G.h, d0 = G.wet > .5 ? G.w - G.h : -99; ground(s0 + this.next, z); const y1 = G.wet > .5 ? Math.max(G.h, G.w) : G.h, d1 = G.wet > .5 ? G.w - G.h : -99; y = lerp(y0, y1, t); dep = lerp(Math.max(d0, -.3), Math.max(d1, -.3), t); h = y; G.c[0] = r0; G.c[1] = g0; G.c[2] = b0; G.sea = sea; }
          else { h = G.h; if (G.wet > .5) { lw = G.w; dep = G.w - h; y = Math.max(h, G.w); if (dep > 0) { w++; ws += G.w; } } else { dep = -clamp(h - lw, .06, 3); y = h; } }
          if (dep < -.5) dep = -.5; const o = (k * R + r) * 11; this.hh[k * R + r] = y; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = dep; D[o + 4] = clamp(G.c[0], 0, 1); D[o + 5] = clamp(G.c[1], 0, 1); D[o + 6] = clamp(G.c[2], 0, 1); D[o + 7] = G.sea; }
        this.wets[k] = w; this.wsum[k] = ws;
      }
      normals(c, i) {
        const N = this.N, R = this.R, H = this.hh, k = mod(c, N) * R, a = i > 0 ? mod(c - 1, N) * R : k, b = i < N - 1 ? mod(c + 1, N) * R : k, dx = this.ds * ((a !== k) + (b !== k)); for (let r = 0; r < R; r++) { const q = r > 0 ? r - 1 : r, p = r < R - 1 ? r + 1 : r, nx = -(H[b + r] - H[a + r]) / dx, nz = -(H[k + q] - H[k + p]) / (this.z[q] - this.z[p]), l = 1 / Math.hypot(nx, 1, nz), o = (k + r) * 11 + 8; this.data[o] = nx * l; this.data[o + 1] = l; this.data[o + 2] = nz * l; }
      }
      clear() { this.col.fill(-1e12); this.c0 = null; }
    }
    const rows = (a, b, n) => Array.from({ length: n }, (_, i) => -a * Math.pow(b / a, i / (n - 1))), half = z => () => S.tan * z + 6;
    const strips = [new Strip({ ds: .8, next: 1.6, z: [-1.5, ...rows(3.4, 14, 12)], half: half(14), mat: terrM, order: 9 }), new Strip({ ds: 1.6, next: 6.4, z: rows(14, 74, 34), half: half(74), mat: terrM, order: 8 }), new Strip({ ds: 6.4, next: 25.6, z: rows(74, 280, 26), half: half(280), mat: terrM, order: 7 }), new Strip({ ds: 25.6, next: 204.8, z: rows(280, ZEND, 14), half: half(ZEND), mat: terrM, order: 6 }), new Strip({ ds: 204.8, z: rows(ZEND, 9000, 9), half: half(9000), mat: farM, order: 5, P: PR })];

    /* ---- far relief: up to three ridge lines ---- */
    class Ridge {
      constructor(i) { this.i = i; this.ds = 1; this.R = 5; this.zc = [-1200, -2400, -4500][i]; this.build(); }
      build() {
        const N = this.N = 420, R = this.R; this.data = new Float32Array(N * R * 8); this.col = new Float64Array(N).fill(-1e12); this.c0 = null; this.top = new Float32Array(N); const ib = this.ib = new T.InterleavedBuffer(this.data, 8); ib.setUsage(T.DynamicDrawUsage); const g = new T.BufferGeometry(); g.setAttribute('a', new T.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('c', new T.InterleavedBufferAttribute(ib, 4, 4));
        const ix = new Uint16Array(N * 2 * (R - 1) * 6); let q = 0; for (let c = 0; c < N * 2; c++) { const a = c % N * R, b = (c + 1) % N * R; for (let r = 0; r < R - 1; r++) { ix[q++] = a + r; ix[q++] = b + r; ix[q++] = a + r + 1; ix[q++] = b + r; ix[q++] = b + r + 1; ix[q++] = a + r + 1; } } g.setIndex(new T.BufferAttribute(ix, 1)); g.setDrawRange(0, 0); this.mesh = add(g, ridgeM, 10 + this.i, true);
      }
      layer(b) { return b.far && b.far.relief && b.far.relief[this.i]; }
      sample(s, o) { // blended height, z, colour at s
        const q = BL(clamp(s, 0, SMAX - 1) / 1000), A = this.layer(bio(q.a)), D = this.layer(bio(q.b)), k = q.k; const ha = A ? Math.max(0, A.height(s)) : 0, hb = k > 0 ? (D ? Math.max(0, D.height(s)) : 0) : ha; o.h = lerp(ha, hb, k); const X = k < .5 ? A || D : D || A; o.z = X ? (A && D ? lerp(A.z, D.z, k) : X.z) : o.z || this.zc; o.rough = X ? X.rough || 0 : 0; const c = X ? X._c || (X._c = col(X.color)) : null; if (c) { o.r = c[0]; o.g = c[1]; o.b = c[2]; if (A && D && k > 0) { const ca = A._c || (A._c = col(A.color)), cb = D._c || (D._c = col(D.color)); o.r = lerp(ca[0], cb[0], k); o.g = lerp(ca[1], cb[1], k); o.b = lerp(ca[2], cb[2], k); } } return o;
      }
      update(s0, H) {
        const ds = Math.max(2, Math.abs(this.zc) * (S.tan * 2 + .12) / (this.N - 6)); if (Math.abs(ds - this.ds) > this.ds * .04) { this.ds = Math.pow(1.05, Math.round(Math.log(ds) / Math.log(1.05))); this.col.fill(-1e12); this.c0 = null; }
        const sc = s0 - H * this.zc, N = this.N, R = this.R, c0 = Math.round(sc / this.ds) - (N >> 1); if (c0 === this.c0) return; this.c0 = c0; const o = this.o || (this.o = { r: .4, g: .5, b: .4, z: this.zc }); let any = 0, mx = 0;
        for (let i = 0; i < N; i++) { const c = c0 + i, k = mod(c, N); if (this.col[k] === c) { mx = Math.max(mx, this.top[k]); continue; } this.col[k] = c; any = 1; const s = c * this.ds; this.sample(s, o); let h = o.h; if (o.rough && h > 0) h += o.rough * (noise1(s, 9 * this.ds, 3) * .5 + noise1(s, 3.1 * this.ds, 4) * .35 + (h1(c, 5) - .5) * .3) * Math.min(1, h / 20) * (o.rough <= 1 ? 6 : 1); this.top[k] = h; mx = Math.max(mx, h); const x = mod(s, PR); for (let r = 0; r < R; r++) { const p = (k * R + r) * 8, f = 1 - r / (R - 1); this.data[p] = x; this.data[p + 1] = lerp(-30, h, f); this.data[p + 2] = o.z - (1 - f) * -Math.min(60, h * .3); this.data[p + 4] = o.r; this.data[p + 5] = o.g; this.data[p + 6] = o.b; this.data[p + 7] = clamp(lerp(-30, h, f) / Math.max(30, h), 0, 1); } if (i === N >> 1) this.zc = o.z; }
        if (any) { for (let i = 1; i < N - 1; i++) { const k = mod(c0 + i, N), sl = (this.top[mod(c0 + i - 1, N)] - this.top[mod(c0 + i + 1, N)]) / (2 * this.ds); for (let r = 0; r < R; r++) this.data[(k * R + r) * 8 + 3] = sl; } this.ib.needsUpdate = true; const per = (R - 1) * 6; this.mesh.geometry.setDrawRange(mod(c0 + 1, N) * per, (N - 3) * per); } this.mesh.visible = mx > .5;
        const cm = this.o2 || (this.o2 = { z: this.zc }); this.sample(sc, cm); if (Math.abs(cm.z - this.zc) > Math.abs(this.zc) * .05) this.zc = cm.z;
      }
      clear() { this.col.fill(-1e12); this.c0 = null; this.sample(S.S, this.o || (this.o = { r: .4, g: .5, b: .4, z: this.zc })); this.zc = this.o.z; }
    }
    const ridges = [0, 1, 2].map(i => new Ridge(i));

    /* ---- instance pools ---- */
    const FL = 12, pools = new Map(), EN = {}; // EN: the engine's own protos
    function weld(g) { // non-indexed -> indexed, for the vertex cache
      if (g.index) return g; const names = ['position', 'normal', 'color', 'glow', 'sway', 'spin'].filter(k => g.attributes[k]), n = g.attributes.position.count, map = new Map(), ix = new Uint32Array(n), keep = []; for (let i = 0; i < n; i++) { let key = ''; for (const k of names) { const a = g.attributes[k], z = a.itemSize; for (let j = 0; j < z; j++) key += Math.round(a.array[i * z + j] * 2000) + ','; } let q = map.get(key); if (q === undefined) { q = keep.length; keep.push(i); map.set(key, q); } ix[i] = q; }
      const o = new T.BufferGeometry(); for (const k of names) { const a = g.attributes[k], z = a.itemSize, small = k !== 'position' && k !== 'spin', arr = !small ? new Float32Array(keep.length * z) : k === 'normal' || k === 'sway' ? new Int8Array(keep.length * z) : new Uint8Array(keep.length * z), sc = !small ? 1 : k === 'normal' || k === 'sway' ? 127 : 255; keep.forEach((v, i) => { for (let j = 0; j < z; j++) { const q = a.array[v * z + j]; arr[i * z + j] = small ? Math.round(clamp(q, -1, 1) * sc) || (k === 'sway' && q < 0 ? -1 : 0) : q; } }); o.setAttribute(k, new T.BufferAttribute(arr, z, small)); }
      o.setIndex(new T.BufferAttribute(keep.length > 65000 ? ix : new Uint16Array(ix), 1)); g.dispose(); return o;
    }
    class Pool {
      constructor(key, def, vi, bid) { const t0 = performance.now(); this.key = key; this.bid = bid; this.n = 0; this.mv = 0; this.max = def.max || 4000; this.cap = 0; let g; if (def.soft) { const kd = { may: 0, khoi: 1, suong: 2 }[def.soft] || 0; this.soft = true; this.base = softGeo(kd); this.r = [54, 26, 9][kd]; this.top = 10; this.tris = this.base.index.count / 3; this.mir = true; this.shadow = false; this.grow(8); return; } try { g = norm(def.build(T, Tau.rng(key + '/' + vi), vi)); } catch (e) { console.error('proto ' + key, e); g = box(.01, .01, .01, '#000000'); } g = weld(g); g.computeBoundingBox(); const b = g.boundingBox; this.r = Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z); this.top = b.max.y; this.foot = Math.max(.15, Math.min(this.r, (Math.min(b.max.x - b.min.x, 2 * (b.max.z - b.min.z)) || 1) * .42)); this.tris = g.index.count / 3; this.base = g; this.n = 0; this.mv = 0; this.dirty = false; this.max = def.max || 4000; this.mir = this.top > .9; this.shadow = def.shadow !== false && this.top > .5; this.cap = 0; this.grow(32); buildMs += performance.now() - t0; }
      grow(cap) { const old = this.data, g = new T.InstancedBufferGeometry(), b = this.base; g.index = b.index; for (const k in b.attributes) g.setAttribute(k, b.attributes[k]); this.data = new Float32Array(cap * FL); if (old) this.data.set(old); const e = this.ex; this.ex = new Float32Array(cap); if (e) this.ex.set(e); this.cap = cap; const ib = this.ib = new T.InstancedInterleavedBuffer(this.data, FL); ib.setUsage(T.DynamicDrawUsage); g.setAttribute('a', new T.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('b', new T.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('c', new T.InterleavedBufferAttribute(ib, 4, 8)); g.instanceCount = 0; if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else this.mesh = add(g, this.soft ? softM : instM, this.soft ? 25 : 0, this.mir); this.dirty = true; }
      slot() { if (this.n + this.mv >= this.cap) this.grow(this.cap * 2); this.dirty = true; return (this.n + this.mv) * FL; }
      dispose() { outside.remove(this.mesh); this.mesh.geometry.dispose(); }
    }
    let buildMs = 0;
    function poolOf(bid, name, vi) { const key = bid + '/' + name + '/' + vi; let p = pools.get(key); if (p) return p; const def = bid === '*' ? EN[name] : (bio(bid).protos || {})[name]; if (!def) return null; p = new Pool(key, def, vi, bid); pools.set(key, p); return p; }

    // shadows: one soft quad per upright thing
    const SQ = { cap: 2400, n: 0, data: new Float32Array(2400 * 8), ex: new Float64Array(2400) }; { const g = new T.InstancedBufferGeometry(); g.setAttribute('q', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); SQ.ib = new T.InstancedInterleavedBuffer(SQ.data, 8); SQ.ib.setUsage(T.DynamicDrawUsage); g.setAttribute('a', new T.InterleavedBufferAttribute(SQ.ib, 4, 0)); g.setAttribute('b', new T.InterleavedBufferAttribute(SQ.ib, 4, 4)); g.instanceCount = 0; SQ.mesh = add(g, shadM, 20, false); }

    /* ---- cells: scattered once far ahead, each thing joins its pool when its place comes into the picture ---- */
    const REC = 14, cells = new Map(), freeCells = []; // record: s-s0, z, y, rot, sx, sy, phase, r,g,b, lamp, poolIndex, v, half width needed
    const poolList = []; let cur = null, curW = 1, curBid = '', cellRng = Math.random;
    const newCell = () => freeCells.pop() || { i: 0, n: 0, left: 0, d: new Float32Array(REC * 160), p: new Array(160), done: new Uint8Array(160) };
    const api = {
      ground: (s, z) => wAt(s, z),
      put(name, s, z, o) {
        o = o || {}; const def = curBid === '*' ? EN[name] : (bio(curBid).protos || {})[name]; if (!def) { if (!api.warn) { api.warn = 1; console.warn('no proto', curBid, name); } return false; }
        const own = curBid === '*'; if (!own && !o.force) { if (z > -3.5) return false; const st = nearSt(s, 150); if (st && z > -27) return false; if (z > -9.5 && loopNear(s, 440)) return false; const xr = z > -130 && xingNear(s, 5.2); if (xr) return false; const f = nearF(s, 30); if (f) { if (f.kind === 'ham' && z > -14) return false; if (f.kind === 'cau' && !o.water) { ground(s, z); if (G.wet > .5 && G.sea > .1 && G.sea < .2) return false; } } if (B.k > 0 && B.k < 1) { const k = mixK(s, z); if ((curBid === B.a) !== k < .5) return false; } if (S.q < 2 && z < -40 && h2(s * 10 | 0, z * 10 | 0, 7) > (S.q ? .85 : .6)) return false; }
        const nv = def.variants || 1, vi = o.variant === undefined ? Math.min(nv - 1, cellRng() * nv | 0) : mod(o.variant | 0, nv), p = poolOf(curBid, name, vi); if (!p) return false; let y = o.y, wet = 0; if (y === undefined) { ground(s, z); wet = G.wet > .5 && G.w > G.h ? 1 : 0; y = G.wet > .5 ? Math.max(G.h, G.w) : G.h; }
        const c = cur; if (c.n * REC >= c.d.length) { const d = new Float32Array(c.d.length * 2); d.set(c.d); c.d = d; const e = new Uint8Array(c.done.length * 2); e.set(c.done); c.done = e; } const k = o.scale === undefined ? 1 : o.scale, sx = k * (o.sx || 1), sy = k * (o.sy || 1), q = c.n * REC, d = c.d, t = o.tint;
        d[q] = s - c.s0; d[q + 1] = z; d[q + 2] = y; d[q + 3] = o.rot || 0; d[q + 4] = sx; d[q + 5] = sy; d[q + 6] = o.phase === undefined ? cellRng() : mod(o.phase, 1); d[q + 7] = t ? t[0] : 1; d[q + 8] = t ? t[1] : 1; d[q + 9] = t ? t[2] : 1; d[q + 10] = o.blink ? 2 : o.lamp ? 1 : 0; d[q + 11] = wet; d[q + 12] = o.v || 0; d[q + 13] = p.r * sx; c.p[c.n] = p; c.done[c.n] = 0; c.n++; return true;
      },
    };
    const cellO = { s0: 0, len: CELL, seed: 0, rng: null, k: 1, i: 0, km: 0 };
    function scatterBio(id, i, k) { const b = bio(id); curBid = id; curW = k; cellO.k = k; cellO.seed = (h1(i, 900) * 1e9) | 0; cellO.rng = cellRng = Tau.rng(id + i); if (b.scatter) try { b.scatter(cellO, api); } catch (e) { if (!b._err) { b._err = 1; console.error('scatter ' + id, e); } }
      if (b.moments && k >= .5) for (let m = 0; m < b.moments.length; m++) { const M = b.moments[m], L = M.every * 1000, j = Math.floor((i + .5) * CELL / L); for (let q = j - 1; q <= j + 1; q++) { const s = (q + h1(q, 700 + m * 13 + id.length)) * L; if (s >= i * CELL && s < (i + 1) * CELL) try { M.run(s, api, Tau.rng(id + 'm' + m + q)); } catch (e) { console.error('moment ' + id, e); } } }
    }
    function makeCell(i) { api.hour = env.hour; api.month = month;
      const c = cur = newCell(); c.i = i; c.n = 0; c.s0 = i * CELL; bS = -1e9; const mid = c.s0 + CELL / 2, q = BL(clamp(mid, 0, SMAX - 1) / 1000); cellO.s0 = c.s0; cellO.i = i; cellO.km = mid / 1000; setB(mid); if (q.k < 1) scatterBio(q.a, i, 1 - q.k); if (q.k > 0) scatterBio(q.b, i, q.k); curBid = '*'; cellRng = Tau.rng('*' + i); railway(c.s0, i); c.left = c.n; cells.set(i, c);
    }
    const fHalf = z => S.tan * -z + 4;
    function activate(c, now) { // move records into the pools when they come within sight
      for (let k = 0; k < c.n; k++) { if (c.done[k]) continue; const q = k * REC, d = c.d, s = c.s0 + d[q], z = d[q + 1], x = s - S.S + S.H * z, w = fHalf(z) + d[q + 13]; if (x > w + 14) continue; c.done[k] = 1; c.left--; if (x < -w) continue; const p = c.p[k];
        if (d[q + 12]) { addMover(p, s, z, d, q); continue; } if (p.n >= p.max) continue; const o = p.slot(), D = p.data; if (p.mv) { /* movers live after the static ones: they are rewritten every frame anyway */ } const o2 = p.n * FL; D[o2] = mod(s, P); D[o2 + 1] = d[q + 2]; D[o2 + 2] = z; D[o2 + 3] = d[q + 3]; D[o2 + 4] = d[q + 4]; D[o2 + 5] = d[q + 5]; D[o2 + 6] = d[q + 6]; D[o2 + 7] = 0; D[o2 + 8] = d[q + 7]; D[o2 + 9] = d[q + 8]; D[o2 + 10] = d[q + 9]; D[o2 + 11] = d[q + 10]; p.ex[p.n] = d[q + 13]; p.n++;
        if (p.shadow && !d[q + 11] && z > -420 && SQ.n < SQ.cap) { const a = SQ.n * 8, X = SQ.data; X[a] = mod(s, P); X[a + 1] = d[q + 2]; X[a + 2] = z; X[a + 4] = p.foot * d[q + 4]; X[a + 5] = p.top * d[q + 5]; X[a + 7] = d[q + 13]; SQ.n++; SQ.dirty = true; } }
    }
    function prune() { // things that left the picture on the left
      const sc = mod(S.S, P), H = S.H; for (const p of pools.values()) { const D = p.data; for (let i = 0; i < p.n; i++) { const o = i * FL, z = D[o + 2], x = mod(D[o] - sc + P / 2, P) - P / 2 + H * z; if (x < -(fHalf(z) + p.ex[i] + 6) || x > fHalf(z) + p.ex[i] + 90) { const l = --p.n; if (l !== i) { D.copyWithin(o, l * FL, l * FL + FL); p.ex[i] = p.ex[l]; i--; } p.dirty = true; } } }
      const X = SQ.data; for (let i = 0; i < SQ.n; i++) { const o = i * 8, z = X[o + 2], x = mod(X[o] - sc + P / 2, P) - P / 2 + H * z; if (x < -(fHalf(z) + X[o + 7] + 20)) { const l = --SQ.n; if (l !== i) { X.copyWithin(o, l * 8, l * 8 + 8); i--; } SQ.dirty = true; } }
    }
    // things that move by themselves (o.v m/s along the line): a few, written every frame
    const movers = []; function addMover(p, s, z, d, q) { if (movers.length > 60) return null; const m = { p, s, z, y: d[q + 2], v: d[q + 12], rot: d[q + 3], sx: d[q + 4], sy: d[q + 5], ph: d[q + 6], r: d[q + 7], g: d[q + 8], b: d[q + 9], lamp: d[q + 10], w: d[q + 13], bob: 0, on: 0 }; movers.push(m); return m; }
    function moveAll(dt) {
      for (const p of pools.values()) if (p.mv) { p.mv = 0; p.dirty = true; }
      for (let i = movers.length - 1; i >= 0; i--) { const m = movers[i]; m.s += m.v * dt; const x = m.s - S.S + S.H * m.z, lim = fHalf(m.z) + m.w; if (x < -lim - 30 || x > lim + 260) { movers[i] = movers[movers.length - 1]; movers.pop(); continue; } if (Math.abs(x) > lim + 2) continue; const p = m.p, o = p.slot(), D = p.data; D[o] = mod(m.s, P); D[o + 1] = m.y; D[o + 2] = m.z; D[o + 3] = m.rot; D[o + 4] = m.sx; D[o + 5] = m.sy; D[o + 6] = m.ph; D[o + 7] = m.v; D[o + 8] = m.r; D[o + 9] = m.g; D[o + 10] = m.b; D[o + 11] = m.lamp; p.mv++; }
    }
    /* ---- the railway's own things ---- */
    EN.cot = { build: (_, R) => merge([cyl(.13, .085, 6.9, '#8f8a7c', { seg: 6, ao: .3 }), box(.08, .1, 1.5, '#5b5348', { y: 6.35 }), box(.08, .1, 1.2, '#5b5348', { y: 5.75 }), [-.62, -.25, .25, .62].map(z => cyl(.045, .03, .14, '#e6e4d8', { y: 6.45, z, seg: 5 })), [-.45, .45].map(z => cyl(.045, .03, .14, '#e6e4d8', { y: 5.85, z, seg: 5 }))]) };
    EN.ray = { shadow: false, build: () => merge([Array.from({ length: 16 }, (_, i) => box(.2, .12, 1.8, i % 5 ? '#8d8a82' : '#6e5a48', { x: (i - 7.5) * .625, noise: .1 })), [-.5, .5].map(z => box(10, .13, .06, '#6b4a3a', { y: .12, z, top: '#cfd0cf' }))]) };
    const iron = '#6b5f58', beam = (x0, y0, x1, y1, t, c) => box(Math.hypot(x1 - x0, y1 - y0), t, t, c || iron, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rz: Math.atan2(y1 - y0, x1 - x0) });
    EN.gian = { shadow: false, variants: 2, build: (_, R, v) => { const s = v ? -1 : 1, p = [box(8, .42, .22, iron, { y: -.35 }), box(8, .34, .3, iron, { y: 5.5 }), box(.3, 5.8, .24, iron, { x: -4, y: -.2 }), box(.18, 5.8, .16, iron, { x: 0, y: -.2 }), beam(-4 * s, 0, 4 * s, 5.5, .2), box(.7, .8, .05, '#5a4f49', { x: -4, y: -.2, z: .14 }), box(.7, .7, .05, '#5a4f49', { x: -4, y: 5.1, z: .14 })]; for (let i = 0; i < 6; i++) p.push(box(.05, .05, .05, '#8a5a4a', { x: -4.2 + (i % 3) * .2, y: .05 + (i > 2 ? .3 : 0), z: .18 })); return merge(p); } };
    EN.lancan = { shadow: false, build: () => merge([box(8, .28, .3, '#a9a496', { y: -.5 }), [.25, .62].map(y => box(8, .06, .06, '#8d9a9a', { y })), [-3, -1, 1, 3].map(x => box(.12, .95, .12, '#b9b4a6', { x, y: -.25 }))]) };
    EN.tru = { build: () => merge([box(2.2, 6, 3.4, '#8d8576', { y: -6.2, ao: .5 }), box(2.8, .5, 4, '#9c9484', { y: -.9 })]) };
    EN.chan = { build: () => merge([box(.34, 1.05, .34, '#d8d3c4', { x: -3.4, ao: .3 }), Array.from({ length: 12 }, (_, i) => box(.6, .1, .07, i % 2 ? '#f1ede2' : '#c8261f', { x: -3.1 + i * .6, y: .95 })), box(.1, .95, .08, '#d8d3c4', { x: 3.5 }), box(.12, .12, .1, '#ff3a22', { x: .2, y: 1.05, glow: 1 })]) };
    EN.gac = { build: (_, R) => { const g = nha(R, { w: 2.6, d: 2.4, h: 2.5, wall: '#e9cf8d', shutter: '#3f7a6b', porch: false, rh: .8, roofColor: '#9f4a35' }); return merge([g, cyl(.05, .04, 3.4, '#8d9294', { x: 2, z: 1.2, seg: 5 }), box(.26, .5, .16, '#2a2b2d', { x: 2, y: 2.7, z: 1.25 }), box(.17, .17, .05, '#ff4632', { x: 2, y: 2.95, z: 1.36, glow: 1 })]); } };
    EN.xe = { variants: 5, build: (_, R) => xeMay(R, {}) };
    EN.gacnguoi = { build: (_, R) => merge([nguoi(R, { non: false, ao: '#3c5a86', quan: '#24314a' }), box(.12, .07, .12, '#3c5a86', { x: .04, y: 1.62 }), tube([[.2, 1.0, -.16], [.62, 1.35, -.2]], .014, '#cbb58a', { sides: 3 }), plane(.42, .3, '#e8b820', { x: .72, y: 1.2, z: -.2, sway: .4 })]) };
    EN.toa = { variants: 2, build: (_, R, v) => { const L = 19.2, p = [box(L, 2.35, 2.6, '#a63d33', { y: 1.05, ao: .25 }), box(L + .02, .62, 2.64, '#e9e4d4', { y: 1.95 }), box(L + .02, .12, 2.66, '#34507f', { y: 1.72 }), prim(new T.CylinderGeometry(1.32, 1.32, L, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, .42, 1), '#8f979b', { y: 3.38 }), box(L * .94, .5, 1.9, '#26282b', { y: .5 })]; for (let i = 0; i < 9; i++) p.push(box(1.2, .72, 2.7, v ? '#7d684a' : '#6d5a42', { x: (i - 4) * 1.95, y: 2.08, glow: R() < .88 ? .55 : .08 })); for (const x of [-7, -5, 5, 7]) p.push(cyl(.42, .42, 2.1, '#2f2c2a', { x, y: .42, z: -1.05, rx: Math.PI / 2, seg: 9, caps: true })); return merge(p); } };
    EN.dau = { build: () => merge([box(15, 2.5, 2.6, '#34507f', { y: 1.1, ao: .25 }), box(15.02, .5, 2.64, '#c8332a', { y: 1.5 }), box(15.02, .09, 2.66, '#f0ead8', { y: 2.02 }), box(3, .8, 2.62, '#34507f', { x: -5.4, y: 3.5 }), box(1.1, .7, 2.68, '#d5c28a', { x: -5.8, y: 2.8, glow: .5 }), box(9, .4, 1.6, '#5a6066', { x: 1.5, y: 3.6 }), box(14, .55, 2, '#26282b', { y: .5 }), [.6, -.6].map(z => box(.1, .24, .24, '#fff4d0', { x: -7.55, y: 2.1, z, glow: 1 })), [-5.4, -3.8, 3.8, 5.4].map(x => cyl(.5, .5, 2.1, '#2f2c2a', { x, y: .5, z: -1.05, rx: Math.PI / 2, seg: 9, caps: true }))]) };
    EN.co = { variants: 2, shadow: false, build: (_, R) => { const p = []; for (let i = 0; i < 7; i++) { const x = Math.abs(i - 3) * -1.5 + R() * .5, z = (i - 3) * 1.7, y = R() * .8; for (const s of [-1, 1]) p.push(raw([0, 0, 0, .3, .02, 0, .1, .2, s * .75], '#f4f3ec', { x, y, z, sway: 1 })); p.push(raw([-.4, 0, 0, .45, .02, .06, .45, .02, -.06], '#e6e4da', { x, y, z })); } return merge(p); } };
    // the verge seen at the foot of the glass (8..26 m out): tufts and wild flowers tinted by the ground they stand on, kilometre stones
    EN.vco = { variants: 3, shadow: false, build: (_, R, v) => buiCo(R, { h: .5 + v * .22, n: 7 + v * 2, color: '#a8a8a8', light: '#ffffff' }) };
    EN.vhoa = { variants: 3, shadow: false, build: (_, R, v) => { const c = ['#ffffff', '#ffd23e', '#c98be0'][v], p = [buiCo(R, { h: .42, n: 6, color: '#5f7d3a', light: '#9db558' })]; for (let i = 0; i < 9; i++) p.push(blob(.05 + R() * .03, i, c, { det: -1, lump: 0, x: (R() - .5) * 1.1, y: .3 + R() * .32, z: (R() - .5) * .8, sway: .3, swayFlat: true })); return merge(p); } };
    EN.vbui = { variants: 2, build: (_, R) => bui(R, { r: .62, color: '#9a9a9a', light: '#f4f4f4' }) };
    EN.coc = { build: () => merge([box(.34, .62, .2, '#ece7da', { ao: .3 }), box(.34, .2, .2, '#c03a2c', { y: .62 })]) };
    const NOV = { phoduongtau: 1, saigon: 1, caosu: 1 };
    function verge(s0, i, R) {
      if (NOV[B.a] || S.q === 0 && i % 2) return; const wild = .45 + .55 * noise1(s0, 260, 91), n = (20 + 26 * clamp(wild, 0, 1)) * (S.q ? 1 : .6) | 0; for (let k = 0; k < n; k++) {
        const s = s0 + R() * 40, z = -(8.5 + R() * R() * 19), a = R(), b = R(), e = R(), ph = R(); if (nearSt(s, 140) || xingNear(s, 6) || loopNear(s, 440) && z > -11) continue; ground(s, z); if (G.wet > .5 && G.h < G.w + .06) continue; const c = G.c, mx = Math.max(c[0], c[1], c[2]), green = c[1] - Math.max(c[0] * .93, c[2]); if (mx - Math.min(c[0], c[1], c[2]) < .07) continue; // roads, yards, bare gravel
        const h0 = G.h, r = c[0], g = c[1], bl = c[2]; ground(s + 1.2, z); if (Math.abs(G.h - h0) > .5) continue; const f = green > 0 ? 1.45 : 1.2; if (green > .02 && a < .10 + .12 * noise1(s0, 420, 92)) put('vhoa', s, z, { y: h0 - .03, scale: .9 + b * .6, rot: e * 6.28, phase: ph, variant: Math.floor((noise1(s0, 900, 93) * .5 + .5) * 2.99) }); else if (green > .02 && a > .93) put('vbui', s, z, { y: h0 - .08, scale: .7 + b * .8, rot: e * 6.28, phase: ph, tint: [r * f, g * f, bl * f] }); else put('vco', s, z, { y: h0 - .04, scale: .75 + b * .75, rot: e * 6.28, phase: ph, tint: [Math.min(1, r * f * 1.05), Math.min(1, g * f), Math.min(1, bl * f * .95)] });
      }
    }
    const put = (n, s, z, o) => api.put(n, s, z, o);
    function railway(s0, i) {
      verge(s0, i, Tau.rng('ve' + i)); if (Math.floor(s0 / 200) !== Math.floor((s0 + CELL) / 200) && !nearF(s0, 40) && !nearSt(s0, 140)) put('coc', s0 + 40, -9.2, { scale: (s0 + CELL) % 1000 < 1 ? 1.35 : .85 });
      const R = cellRng, sm = s0 + 20, f = nearF(sm, 24); if (!f && !xingNear(sm, 6) && !nearSt(sm, 140)) put('cot', sm, -8.4, { rot: (R() - .5) * .05, phase: R() });
      for (let q = 0; q < F.length; q++) { const b = F[q]; if (b.kind !== 'cau' || b.s1 < s0 || b.s0 > s0 + CELL) continue; for (let k = 0; k < 5; k++) { const s = s0 + 4 + k * 8; if (s < b.s0 - 2 || s > b.s1 + 2) continue; if (b.iron) put('gian', s, -2.75, { y: 0, variant: Math.round(s / 8) & 1 }); else put('lancan', s, -2.7, { y: -.1 }); } if (sm > b.s0 && sm < b.s1) put('tru', sm, -1.6, { y: .1 }); }
      const l = loopNear(sm, 420); if (l) for (let k = 0; k < 4; k++) put('ray', s0 + 5 + k * 10, -4.7, { y: -.3 });
      for (let q = 0; q < XG.length; q++) { const x = XG[q]; if (x < s0 || x >= s0 + CELL) continue; const y = -.27; put('chan', x, -5.6, { y }); put('gac', x + 7.5, -7.6, { y: -.35, lamp: 1 }); if (R() < .8) put('gacnguoi', x + 4.6, -5.3, { y, rot: -1.4 }); const n = 2 + (R() * 5 | 0); for (let k = 0; k < n; k++) put('xe', x + (k % 3 - 1) * 1.25 + (R() - .5) * .3, -7.6 - (k / 3 | 0) * 2.3 - R() * .5, { rot: -Math.PI / 2 + (R() - .5) * .16, lamp: 1 }); if (R() < .4) put('xe', x + 1, -40 - R() * 40, { rot: -Math.PI / 2, lamp: 1 }); }
      if (h1(i, 31) < .012) put('co', sm, -60 - R() * 90, { y: 9 + R() * 16, v: 3 + R() * 4, scale: 1.1, phase: R() });
    }
    // wires: parabolas between the poles, one strip each, always at least a hair wide
    { const W = [[6.6, -.62], [6.6, -.25], [6.6, .25], [6.6, .62], [6, -.45], [6, .45]], SP = 9, SG = 14, pos = [], ix = []; W.forEach(w => { for (let k = 0; k <= SP * SG; k++) { for (const e of [-1, 1]) pos.push((k / SG - (SP - 1) / 2) * 40, w[0], w[1], e); if (k < SP * SG) { const a = pos.length / 4 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }); const g = new T.BufferGeometry(); g.setAttribute('a', new T.Float32BufferAttribute(pos, 4)); g.setIndex(ix); U.wireX = u(0); U.wireY = u(-.6); U.hpx = u(800);
      EN.wire = add(g, mat(`attribute vec4 a;uniform float wireX,wireY,uH,hpx,time,wind;varying float k,vD;varying vec3 vW;void main(){float t=fract(a.x/40.+.5);float sag=4.*t*(1.-t);vec3 p=vec3(a.x+wireX,a.y+wireY-1.05*sag+sin(time*1.7+a.x*.05+a.z*3.)*.03*wind*sag,-8.4+a.z);p.x+=uH*p.z;vW=p;vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);vD=c.w;float w=.0075*projectionMatrix[1][1]*hpx*.5/c.w;k=min(w/.6,1.);c.y+=a.w*max(w,.6)/hpx*2.*c.w;gl_Position=c;}`, `varying float k,vD;varying vec3 vW;${COMMON}void main(){gl_FragColor=vec4(airy(hs*.05+vec3(.012),vW),k*.8);}`, Object.assign({ side: T.DoubleSide }, soft)), 30, false); }
    // tunnels: a stone lining with lamps running past
    let tm = null; const TUN = F.filter(f => f.kind === 'ham').map(f => { const L = f.len, g = new T.BoxGeometry(L, 9.5, 11).translate(L / 2, 3.4, -8.65), m = add(g, tunM(), -1, false, scene); m.visible = false; return { f, m }; });
    function tunM() { return tm || (tm = mat(`varying vec3 vW,vN,vL;varying float vD;void main(){vL=position;vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`, `varying vec3 vW,vN,vL;varying float vD;${COMMON}${LIGHT}
      void main(){vec2 q=abs(vN.x)>.5?vL.zy:vL.xy;vec4 t=texture2D(tN,q/6.),t2=texture2D(tN,q/vec2(2.,1.3));vec2 b=q/vec2(1.1,.55);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float j=smoothstep(.5,.44,f.x)*smoothstep(.5,.4,f.y);vec3 B=mix(vec3(.10,.095,.085),vec3(.21,.185,.155),t.r)*(.86+.14*j)*(.45+t2.g);B=mix(B,vec3(.06,.09,.05),smoothstep(.55,.8,t.g)*smoothstep(3.,-1.,vL.y)*.6);
      vec3 v=normalize(vW-cameraPosition),c;if(vN.z>.5){float lx=mod(vL.x,22.)-11.;float d2=lx*lx*.22+pow(vL.y-3.7,2.)*.7;c=B*vec3(1.,.6,.25)*(1.9/(1.+d2*2.6))+B*vec3(.10,.14,.22)*.16;c+=vec3(1.,.72,.36)*smoothstep(.3,.1,length(vec2(lx*.5,vL.y-3.7)))*3.;c+=B*vec3(1.,.8,.5)*.10*smoothstep(3.2,.6,abs(vL.y-2.1));}
      else c=airy(lightIt(B*2.6,vN,v,.2,1.),vW);gl_FragColor=vec4(c,smear(vD));}`, {})); }

    /* ---- clouds ---- */
    const CN = 18, CD = new Float32Array(CN * 8), CB = []; let cloudIB; { const R = Tau.rng('troi'); for (let i = 0; i < CN; i++) { const far = i < 11, z = far ? -8500 - R() * 3000 : -4200 - R() * 2500, w = far ? 1700 + R() * 2600 : 2000 + R() * 2000, flat = R() < .22; CB.push({ x: R(), z, y: far ? 150 + R() * 900 : 1300 + R() * 1700, w, h: w * (flat ? .13 : .42), v: flat ? 6 + (R() * 2 | 0) : R() * 6 | 0, s: R() < .5 ? -1 : 1, c: R(), a: flat ? .4 : .75 + R() * .25 }); } CB.sort((a, b) => a.z - b.z);
      const g = new T.InstancedBufferGeometry(); g.setAttribute('q', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); cloudIB = new T.InstancedInterleavedBuffer(CD, 8); cloudIB.setUsage(T.DynamicDrawUsage); g.setAttribute('a', new T.InterleavedBufferAttribute(cloudIB, 4, 0)); g.setAttribute('b', new T.InterleavedBufferAttribute(cloudIB, 4, 4)); g.instanceCount = CN; add(g, cloudM, 60, true); }
    function clouds() { for (let i = 0; i < CN; i++) { const c = CB[i], W = S.tan * -c.z * 1.05 + c.w * .55 + 300 * 1, o = i * 8; CD[o] = mod(c.x * 2 * W - mod(S.S, 2 * W) + S.t * 5 * c.a + S.H * -c.z, 2 * W) - W + S.H * -c.z; CD[o + 1] = c.y; CD[o + 2] = c.z; CD[o + 4] = c.w; CD[o + 5] = c.h; CD[o + 6] = c.v; CD[o + 7] = c.s * c.a * smooth(c.c * .85 - .12, c.c * .85 + .12, .28 + env.cloud * .8) + 1e-4 * c.s; } cloudIB.needsUpdate = true; }
    /* ---- rain in the air ---- */
    { const N = 420, R = Tau.rng('mua'), d = new Float32Array(N * 4); for (let i = 0; i < N; i++) { d[i * 4] = R(); d[i * 4 + 1] = R(); d[i * 4 + 2] = R(); d[i * 4 + 3] = R(); } const g = new T.InstancedBufferGeometry(); g.setAttribute('q', new T.Float32BufferAttribute([-1, 0, 1, 0, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('a', new T.InstancedBufferAttribute(d, 4)); g.instanceCount = N; U.trav = u(0);
      EN.rain = add(g, mat(`attribute vec2 q;attribute vec4 a;uniform float time,speed,trav,rain;varying float k;varying float e;void main(){float z=-2.2-a.z*a.z*26.;float W=-z*.95+2.;float fall=11.+a.w*3.;float y=mod(a.y*14.-time*fall,14.)-3.;float x=mod(a.x*2.*W-trav+a.w*37.,2.*W)-W;vec2 dir=vec2(-speed,-fall)*.028*(1.+a.w*.6);vec3 p=vec3(x,y,z);p.xy+=dir*q.y;vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);vec2 n=normalize(vec2(-dir.y,dir.x));c.xy+=n*q.x*(.0045+.0008*-z)*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*.7;gl_Position=c;k=step(a.w,rain*1.1)*(1.-a.z*.55);e=q.x;}`, `varying float k,e;uniform vec3 hs;uniform float rain;void main(){gl_FragColor=vec4(hs*.8+.05,k*(1.-e*e)*.55);}`, Object.assign({ side: T.DoubleSide }, soft)), 70, false); EN.rain.visible = false; }

    /* ---- the live state everybody reads ---- */
    const env = { km: 0, S: 0, speed: 0, hour: 12, night: 0, rain: 0, cloud: .3, fog: 0, wind: .4, tunnel: 0, bridge: 0, iron: 0, flicker: 1, flash: 0, joint: 0, curve: 0, sun: new T.Vector3(0, 1, 0), sunUp: 1, sunColor: col0(), zen: col0(), mid: col0(), hor: col0(), haze: col0(), skyLight: col0(), groundLight: col0(), biome: '', biome2: '', k: 0, crossing: 0, oncoming: 0, station: null, sea: 0 };
    const W0 = { rain: 0, cloud: .3, fog: 0 }, grey = col0(), tc = col0();
    const now = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
    let dayN = 0, month = 0, dayT = 0; if (opts.date && Tau.thang == null) { const d = new Date(opts.date); Tau.thang = d.getMonth() + 1 + d.getDate() / 31; } const calendar = () => { const d = opts.date ? new Date(opts.date) : new Date(); if (Tau.thang != null && Math.floor(Tau.thang) !== d.getMonth() + 1) d.setMonth(Math.floor(Tau.thang) - 1, 1 + Math.floor((Tau.thang % 1) * 27)); dayN = Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); month = d.getMonth() + 1; S.moon = mod((d.getTime() / 864e5 - 10962.76) / 29.530588, 1); }; calendar(); // 2000-01-06 18:14 UTC was a new moon
    function weather(dt, snap) {
      const b = bA, km = S.S / 1000, w = b.weather || NIL, chance = w.rain === undefined ? .12 : w.rain, base = w.cloud === undefined ? .3 : w.cloud; let r = 0, c = base, f = 0;
      const north = 1 - smooth(560, 760, km), winter = month >= 11 || month <= 3 ? 1 : 0, wetC = month >= 9 && month <= 12 ? smooth(480, 600, km) * (1 - smooth(1250, 1330, km)) : 0, wetS = month >= 5 && month <= 11 ? smooth(1480, 1600, km) : 0, summerN = month >= 5 && month <= 9 ? north : 0;
      const p = clamp(chance * (.7 + .9 * wetC + .7 * wetS + .6 * summerN) , 0, .7), t = dayN * 24 + env.hour, n = .5 + .5 * fbm1(t, 2.3, 77 + (km / 160 | 0), 2) * 1.35; r = smooth(1 - p, 1 - p + .3, n); c = clamp(base + north * winter * .34 + .28 * noise1(t, 1.7, 78) + r * .7, 0, 1); f = north * winter * .3;
      if (S.wx) { const x = S.wx; r = x.rain === undefined ? r : x.rain; c = x.cloud === undefined ? Math.max(x.rain === undefined ? c : base, r * .9) : x.cloud; f = x.fog === undefined ? f : x.fog; } const k = snap ? 1 : 1 - Math.exp(-dt * (S.wx ? .5 : .04)); W0.rain = lerp(W0.rain, r, k); W0.cloud = lerp(W0.cloud, c, k); W0.fog = lerp(W0.fog, f, k);
      env.rain = W0.rain < .004 ? 0 : W0.rain; env.cloud = W0.cloud; env.fog = W0.fog; env.wind = .3 + .35 * (.5 + .5 * noise1(S.t, 23, 5)) + env.rain * .5 + (b.wind || 0);
    }
    const WH = [1, 1, 1], WM = [1, .62, .34], NIL = {}, ccol = (o, k, d) => { const v = o[k]; if (!v) return d; if (typeof v !== 'string' && Array.isArray(v)) return v; return o['_' + k] || (o['_' + k] = col(v)); }, bandTint = [1, 1, 1]; const solar = (ha, de, lat, out) => out.set(Math.sin(lat) * Math.cos(de) * Math.cos(ha) - Math.cos(lat) * Math.sin(de), Math.sin(lat) * Math.sin(de) + Math.cos(lat) * Math.cos(de) * Math.cos(ha), Math.sin(ha) * Math.cos(de)).normalize(), turn = v => { const cH = Math.cos(S.H), sH = Math.sin(S.H), x = v.x * cH + v.z * sH, z = v.z * cH - v.x * sH; v.x = x; v.z = z; }, sat = (c, src, k, mx) => { c.copy(src); c.r *= lerp(1, bandTint[0] / mx, .45); c.g *= lerp(1, bandTint[1] / mx, .45); c.b *= lerp(1, bandTint[2] / mx, .45); c.lerp(grey, k); }; let hazeK = 0, glowS = 0; const glowC = col0();
    function light(dt, snap) {
      const h = env.hour = S.hour === null ? now() : S.hour; skyAt(h, sky); const cl = smooth(.45, 1, env.cloud), r = env.rain, day = 1 - sky.night, lat = lerp(21, 10.8, S.S / SMAX) * .01745, dec = -23.4 * .5 * Math.cos((mod(dayN, 365.25) + 10) / 365.25 * 6.2832) * .01745;
      const ha = (h - 12 + .12) * .2618 * 1.0, sT = solar(ha, dec, lat, env.sun); turn(sT); if (sT.z < 0) { sT.x *= lerp(.45, 1, smooth(.1, .7, sT.y)); sT.normalize(); } U.sunT.value.copy(sT); const up = smooth(-.16, .06, sT.y); env.sunUp = U.sunUp.value = up * (1 - sky.night * .55);
      const mD = solar(ha - S.moon * 6.2832, .1, lat, U.moonD.value); turn(mD); if (mD.z < 0) mD.x *= .4; mD.y = Math.sin(Math.asin(clamp(mD.y, -1, 1)) * .6); mD.normalize(); U.moonP.value = S.moon; U.moonK.value = smooth(-.02, .12, mD.y) * smooth(.4, .9, sky.night) * (1 - r) * (1 - .7 * cl); env.moon = U.moonK.value * (.5 - .5 * Math.cos(S.moon * 6.2832));
      const kn = smooth(.55, .9, sky.night), sd = U.sunD.value.copy(sT); if (sd.y < .06) sd.y = .06; sd.normalize(); V.set(.45, .75, .5); if (mD.y > .08 && env.moon > .3) V.copy(mD).setY(Math.max(.35, mD.y)); V.normalize(); sd.lerp(V, kn).normalize();
      const q = B, ka = B.k, A = bA, D = bB, ea = A.sky || NIL, eb = D.sky || NIL, hz = lerp(ea.haze === undefined ? .35 : ea.haze, eb.haze === undefined ? .35 : eb.haze, ka); for (let i = 0; i < 3; i++) bandTint[i] = lerp(ccol(ea, 'tint', WH)[i], ccol(eb, 'tint', WH)[i], ka); env.sea = lerp(A.sea ? 1 : 0, D.sea ? 1 : 0, ka); env.biome = B.a; env.biome2 = B.b; env.k = ka;
      const mxT = Math.max(bandTint[0], bandTint[1], bandTint[2], .01); grey.setRGB(.60, .64, .67).multiplyScalar(lerp(1, .055, sky.night) * lerp(.86, .40, r));
      sat(U.zen.value, sky.zen, cl * .82, mxT); sat(U.mid.value, sky.mid, cl * .86, mxT); sat(U.hor.value, sky.hor, cl * .74, mxT); U.hazeC.value.copy(U.hor.value).lerp(U.mid.value, .35); const lum = U.hazeC.value; tc.setRGB(bandTint[0] / mxT, bandTint[1] / mxT, bandTint[2] / mxT); lum.multiply(tc);
      const tun = env.tunnel, si = sky.si * (1 - cl * .72) * (1 - r * .8) * (kn > 0 ? lerp(1, .5 + 1.1 * env.moon, kn) : 1); U.sunC.value.copy(sky.sun).multiplyScalar(si); if (cl) U.sunC.value.lerp(grey, 0); U.hs.value.copy(sky.hs).multiplyScalar(sky.hi * (1 + cl * .25 * day) * (1 - r * .25)); if (day > .1) U.hs.value.lerp(tc.copy(grey).multiplyScalar(1.25), cl * .4 * day); U.hg.value.copy(sky.hg).multiplyScalar(sky.hi * (1 - r * .3)); U.shK.value = clamp(si * .26, 0, .62) * smooth(-.02, .07, sT.y) * (1 - cl * .7) + .10 * env.moon * kn;
      U.night.value = env.night = sky.night; U.rain.value = r; U.cloud.value = env.cloud; const m = clamp(sky.mist * (.35 + hz * .75) + env.fog * .8 + r * .25, 0, 1.1); U.mist.value = m; U.haze.value = .00016 + hz * hz * .0010 + hz * .00025 + env.fog * .0008 + env.fog * env.fog * .008 + r * .0016 + sky.night * .00025; U.wind.value = env.wind; U.uLit.value = litAt(h); U.softK.value.set(clamp(Math.max(smooth(4.2, 5.4, h) * (1 - smooth(8, 10.5, h)), r * 1.2, cl * .55, .10) , 0, 1), clamp(smooth(15.6, 16.8, h) * (1 - smooth(18.8, 20.3, h)) + .35 * smooth(5, 6, h) * (1 - smooth(7.5, 9, h)), 0, 1) * (1 - r), 1.2);
      const na = A.night || NIL, nb = D.night || NIL; glowS = lerp(na.strength || 0, nb.strength || 0, ka); const gc = ccol(na, 'glow', WM), gd = ccol(nb, 'glow', WM); U.cityC.value.setRGB(lerp(gc[0], gd[0], ka), lerp(gc[1], gd[1], ka) * .8, lerp(gc[2], gd[2], ka) * .6).multiplyScalar(glowS * .16 * sky.night * (h > 22 || h < 4 ? .7 : 1));
      if (r > .5 && !reduce) { S.nextFlash -= dt; if (S.nextFlash < 0) { S.nextFlash = 14 + Math.random() * 40; S.fl = 0; S.flK = .35 + Math.random() * .65; emit('feature', { kind: 'sam', delay: 1.5 + Math.random() * 5, k: S.flK }); } } S.fl = (S.fl === undefined ? 9 : S.fl) + dt; const fl = S.fl < 1 ? S.flK * (Math.exp(-S.fl * 16) + .8 * Math.exp(-Math.max(0, S.fl - .14) * 9) * (S.fl > .14 ? 1 : 0)) : 0; env.flash = fl; U.flashC.value.setRGB(.55, .62, .85).multiplyScalar(fl * (1 - tun));
      // plain three.js lights for the carriage
      const dim = (1 - tun * .97) * (1 + fl); hemi.color.copy(U.hs.value); hemi.groundColor.copy(U.hg.value); hemi.intensity = 1.9 * dim * env.flicker; sun.color.copy(sky.sun); sun.intensity = si * .9 * dim * env.flicker; sun.position.copy(sd).multiplyScalar(30);
      env.sunColor.copy(U.sunC.value); env.zen.copy(U.zen.value); env.mid.copy(U.mid.value); env.hor.copy(U.hor.value); env.haze.copy(U.hazeC.value); env.skyLight.copy(U.hs.value); env.groundLight.copy(U.hg.value);
    }

    /* ---- streaming ---- */
    const votes = new Float32Array(80), vsum = new Float32Array(80);
    function reach() { return S.tan * ZEND + Math.abs(S.H) * ZEND + 90; }
    function stream(all) {
      const R = reach(), i0 = Math.floor((S.S - R) / CELL), i1 = Math.floor((S.S + R) / CELL); let made = 0; for (let i = i0; i <= i1; i++) if (!cells.has(i) && (all || i > (S.iMax === undefined ? -1e9 : S.iMax))) { makeCell(i); S.iMax = Math.max(S.iMax === undefined ? i : S.iMax, i); if (!all && ++made >= 2) break; }
      if (!all) prune(); for (const c of cells.values()) { if (c.i < i0 - 2) { cells.delete(c.i); if (freeCells.length < 60) freeCells.push(c); continue; } if (c.left > 0) activate(c); }
      for (const p of pools.values()) if (p.n > p.cap) console.error('pool', p.key);
    }
    function terrain() {
      for (let i = 0; i < 5; i++) { const st = strips[i], zc = st.z[st.R - 1]; st.update(S.S - S.H * zc * .75); st.mesh.geometry.index && 0; } for (const r of ridges) r.update(S.S, S.H);
      votes.fill(0); vsum.fill(0); let tot = 0; for (let j = 0; j < 3; j++) { const st = strips[j]; for (let k = 0; k < st.N; k++) if (st.wets[k]) { const w = st.wsum[k] / st.wets[k], b = clamp(Math.floor((w + 14) * 4), 0, 79); votes[b] += st.wets[k]; vsum[b] += st.wsum[k]; tot += st.wets[k]; } } let bi = -1, bv = 0; for (let b = 0; b < 80; b++) if (votes[b] > bv) { bv = votes[b]; bi = b; } S.waterN = tot; if (bi >= 0) S.waterY = vsum[bi] / votes[bi]; if (tot < 6 && env.rain > .2 && /phoduongtau|ngoaithanh|danang|nhatrang|bienhoa|saigon/.test(B.a)) { ground(S.S, -12); S.waterY = G.h; S.waterN = 6; }
    }
    function clearAll() { for (const p of pools.values()) { p.n = 0; p.mv = 0; p.dirty = true; } SQ.n = 0; SQ.dirty = true; movers.length = 0; for (const c of cells.values()) if (freeCells.length < 60) freeCells.push(c); cells.clear(); S.iMax = undefined; strips.forEach(s => s.clear()); ridges.forEach(r => r.clear()); S.train = 0; S.streamAt = -1e9; bS = -1e9; }
    function scroll() { U.uScroll.value = mod(S.S, P); U.uScrollR.value = mod(S.S, PR); S.H = heading(S.S); U.uH.value = S.H; U.wireX.value = -(mod(S.S, 40)); env.curve = (heading(S.S + 20) - heading(S.S - 20)) / 40; }
    function setKm(km) { const t0 = performance.now(); S.S = clamp(km, 0, 1725.99) * 1000; scroll(); clearAll(); setB(S.S); light(0, true); weather(0, true); light(0, true); stream(true); moveAll(0); terrain(); S.streamAt = S.S; lastF = null; for (const f of F) f.on = false; features(0, true); S.setMs = performance.now() - t0; publish(); }
    const preQ = []; let preB = ''; function prebuild() { // the next province's models, a few milliseconds at a time
      const km = S.S / 1000, seg = Tau.segmentAt(km), nx = (Tau.SEGMENTS || [])[seg.i + 1]; if (nx && seg.to - km < 7 && preB !== nx.id) { preB = nx.id; const b = Tau.Biomes[nx.id]; if (b) for (const n in b.protos) for (let v = 0; v < (b.protos[n].variants || 1); v++) preQ.push([nx.id, n, v]); }
      if (preQ.length && S.frame % 9 === 0) { const q = preQ.shift(); poolOf(q[0], q[1], q[2]); } if (S.frame % 900 === 0 && !preQ.length) for (const [k, p] of pools) if (p.bid !== '*' && !p.n && !p.mv && p.bid !== B.a && p.bid !== B.b && p.bid !== preB) { let used = false; for (const c of cells.values()) if (c.left) for (let i = 0; i < c.n; i++) if (c.p[i] === p && !c.done[i]) { used = true; break; } if (!used) { p.dispose(); p.base.dispose(); pools.delete(k); } }
    }

    /* ---- bridges, tunnels, crossings, the other train ---- */
    let lastF = null;
    function features(dt, snap) {
      const s = S.S; let tu = 0, br = 0, ir = 0; for (let i = 0; i < F.length; i++) { const f = F[i], on = s > f.s0 && s < f.s1; if (on !== f.on) { f.on = on; if (!snap) emit('feature', { kind: f.kind, ten: f.ten, iron: f.iron, len: f.len, km: f.km, on }); } if (f.kind === 'ham') tu = Math.max(tu, Math.min(smooth(f.s0 - 1.5, f.s0 + 2.5, s), 1 - smooth(f.s1 - 2.5, f.s1 + 1.5, s))); else { const k = Math.min(smooth(f.s0 - 4, f.s0 + 4, s), 1 - smooth(f.s1 - 4, f.s1 + 4, s)); br = Math.max(br, k); if (f.iron) ir = Math.max(ir, k); } }
      env.tunnel = tu; env.bridge = br; env.iron = ir; U.tunnel.value = tu; const x = mod(s, 4) / 4; env.flicker = 1 - ir * (reduce ? 0 : .22) * smooth(.62, .8, x) * (1 - smooth(.86, 1, x)) * smooth(1, 5, S.v); let full = false; for (const t of TUN) { const X = t.f.s0 - s, vis = X < 60 && X + t.f.len > -60; t.m.visible = vis; if (vis) { t.m.position.x = X; t.m.updateMatrix(); if (X < -3.5 * S.tan - 4 && X + t.f.len > 3.5 * S.tan + 4) full = true; } } outside.visible = !full; S.full = full;
      const st = nearSt(s, 160); if ((st && st.st) !== env.station) { if (!snap) emit('feature', { kind: 'ga', on: !!st, ga: st ? st.st : env.station }); env.station = st ? st.st : null; } env.crossing = 0; const xr = xingNear(s, 60); if (xr) { env.crossing = 1 - smooth(10, 60, Math.abs(s - xr)); if (S.xr !== xr && xr > s) { S.xr = xr; if (!snap) emit('feature', { kind: 'chan', on: true, km: xr / 1000 }); } }
      const l = loopNear(s, 330); if (l && s < l - 60 && S.train !== l && S.v > 8 && h1(l | 0, 88) < .7) { S.train = l; spawnTrain(); } let o = 0; for (const m of movers) if (m.train) o = Math.max(o, 1 - smooth(10, 50, Math.abs(m.s - s))); env.oncoming = damp(env.oncoming, o, 6, dt);
    }
    function spawnTrain() { const d = new Float32Array(REC), n = 9, s0 = S.S + 170; emit('feature', { kind: 'tauNguoc', on: true }); for (let i = 0; i <= n; i++) { d.fill(1); d[1] = -4.7; d[2] = -.1; d[3] = 0; d[4] = d[5] = 1; d[6] = .1; d[10] = 1; d[12] = -13; const p = poolOf('*', i ? 'toa' : 'dau', i % 2 && i ? 1 : 0); d[13] = p.r; const m = addMover(p, i ? s0 + 18 + (i - 1) * 20 : s0, -4.7, d, 0); if (m) m.train = true; } }

    /* ---- camera: a head on a swaying carriage ---- */
    function frameCam() {
      const po = S.w < S.h * .9, a = S.w / S.h; S.portrait = po; camera.fov = po ? 58 : clamp(46 - (a - 1.6) * 8, 34, 50); camera.aspect = a; camera.updateProjectionMatrix(); S.tanY = Math.tan(camera.fov * .00872665); S.tan = Math.min(S.tanY * a, 1.15); const mid = (S.ins.bottom - S.ins.top) / S.h; S.hy = opts.horizon !== undefined ? opts.horizon : mid + (po ? -.06 : -.14); S.hx = (S.ins.right - S.ins.left) / S.w * -1; camera.projectionMatrix.elements[9] = -S.hy; camera.projectionMatrix.elements[8] = -S.hx; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); S.tan += Math.abs(S.hx) * S.tan;
    }
    function camStep(dt) {
      const sp = clamp(S.v / 14, 0, 1.4), t = S.t, j = Math.floor(S.S / 12.5); if (j !== S.joint) { S.joint = j; S.kick = reduce ? 0 : 1; env.joint++; } S.kick *= Math.exp(-dt * 11); const k = reduce ? 0 : sp, ro = (Math.sin(t * 1.9) * .5 + Math.sin(t * 3.13 + 1) * .3 + Math.sin(t * .73) * .6) * .0042 * k, by = (Math.sin(t * 6.1) * .4 + Math.sin(t * 4.3 + 2) * .6) * .0055 * k - S.kick * .007 * Math.min(1, sp * 1.4) * Math.cos((mod(S.S, 12.5)) * 2.2);
      S.roll = damp(S.roll, clamp(env.curve * 40, -.03, .03) * (reduce ? .5 : 1), .8, dt); carriage.rotation.set(Math.sin(t * 1.1) * .0012 * k, 0, ro + S.roll); carriage.position.set(0, by, 0); camera.position.set(Math.sin(t * .41) * .008 * k, 2.3 - by * .55 + Math.sin(t * .29) * .004, 0); camera.rotation.set(0, 0, -ro * .45 - S.roll * .35); carriage.updateMatrixWorld(true);
    }
    /* ---- step ---- */
    function publish() { env.S = S.S; env.km = S.S / 1000; env.speed = S.v / V0; }
    function step(dt) {
      S.t += dt; S.frame++; U.time.value = S.t % 3600; U.tSky.value = S.t; const tg = S.vT * V0; S.v += clamp((tg - S.v) * .9, -.75, .55) * dt; if (Math.abs(tg - S.v) < .02) S.v = tg; const p0 = S.S; S.S = Math.min(S.S + S.v * dt, SMAX - 2); U.trav.value = (U.trav.value + S.v * dt) % 5000; U.speed.value = S.v; publish(); scroll(); setB(S.S); if (S.frame % 600 === 0) calendar(); weather(dt); features(dt); light(dt); if (S.S - S.streamAt > 2.5) { S.streamAt = S.S; if (!S.full || S.frame % 3 === 0) { stream(false); terrain(); } } moveAll(dt); prebuild(); camStep(dt); clouds(); skyMesh.position.set(0, 2.3, 0); EN.rain.visible = env.rain > .02; emit('tick', dt, S.t, env);
    }
    function flush() { for (const p of pools.values()) { const g = p.mesh.geometry; g.instanceCount = p.n + p.mv; p.mesh.visible = g.instanceCount > 0; if (p.dirty) { p.ib.needsUpdate = true; p.dirty = false; } } if (SQ.dirty) { SQ.ib.needsUpdate = true; SQ.dirty = false; } SQ.mesh.geometry.instanceCount = SQ.n; SQ.mesh.visible = SQ.n > 0 && S.q > 0; }

    /* ---- picture ---- */
    const RTT = { type: T.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }, rt = {}, freeRT = () => { for (const k in rt) { rt[k].dispose(); delete rt[k]; } };
    const fs = new T.Mesh(new T.PlaneGeometry(2, 2), null), fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); fs.frustumCulled = false; fsScene.add(fs); const pass = (un, f) => new T.ShaderMaterial({ uniforms: un, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false });
    const downM = pass({ t: u(null), d: u(new T.Vector2()), th: u(.8) }, 'uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(texture2D(t,u+o*d).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));c*=th>0.?smoothstep(th,th+.9,l):1.;gl_FragColor=vec4(c,1.);}'), blurM = pass({ t: u(null), d: u(new T.Vector2()) }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.2;c+=(texture2D(t,u+d*1.4).rgb+texture2D(t,u-d*1.4).rgb)*.18;c+=(texture2D(t,u+d*3.3).rgb+texture2D(t,u-d*3.3).rgb)*.125;c+=(texture2D(t,u+d*5.4).rgb+texture2D(t,u-d*5.4).rgb)*.065;c+=(texture2D(t,u+d*8.).rgb+texture2D(t,u-d*8.).rgb)*.03;gl_FragColor=vec4(c,1.);}');
    const finU = { t: u(null), tv: u(blk), b1: u(blk), b2: u(blk), bloom: u(0), expo: u(1), night: U.night, time: U.time, asp: u(1), warm: u(0), veil: u(0), mb: u(1), rain: U.rain }, finM = pass(finU, `uniform sampler2D t,b1,b2,tv;uniform float bloom,expo,night,time,asp,warm,veil,mb,rain;${HASH}
      vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec4 q=texture2D(t,u);vec3 c=q.rgb;float k=max(1.-q.a,0.)*.125/asp*mb;float j=h21(gl_FragCoord.xy+fract(time)*17.)-.5;
        float R=texture2D(tv,u).r*.125/asp*mb;if(q.a>1.02)R=0.; // the carriage writes alpha 2: never smeared, never smears

        if(R>0.&&k>.0012){vec3 s=c*.5;float w=.5;for(int i=0;i<8;i++){float o=((float(i)+.5+j*.9)/8.-.5)*k;vec4 p=texture2D(t,vec2(u.x+o,u.y));float a=step(p.a,1.02)*step(abs(u.x+o-.5),.5)*step((1.-p.a)*.125/asp*mb,k*1.2+.001);s+=min(p.rgb,vec3(5.))*a;w+=a;}c=s/w;} // the thing's own smear
        if(R>max(.0015,k*1.2)){vec3 s=vec3(0.);float n=0.;for(int i=0;i<14;i++){float o=((float(i)+.5+j*.9)/14.-.5)*R;vec4 p=texture2D(t,vec2(u.x+o,u.y));float kp=(1.-p.a)*.125/asp*mb;float a=step(abs(u.x+o-.5),.5)*step(p.a,1.02)*step(k*1.2+.001,kp)*smoothstep(-.0015,.0015,kp*.5-abs(o));s+=min(p.rgb,vec3(5.))*a;n+=a;}c=mix(c,s/max(n,.001),n/14.);} // nearer things smeared across it
        c+=(texture2D(b1,u).rgb*.5+texture2D(b2,u).rgb*.75)*bloom;c*=expo;
        c=mix(film(c*.92),1.-exp(-c*1.5),.5);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,mix(1.13,1.06,night));
        c+=mix(vec3(-.004,.002,.012),vec3(-.006,-.003,.022),night)*(1.-l);c*=mix(vec3(1.),vec3(1.035,1.005,.955),smoothstep(.2,.9,l)*(1.-rain*.8));c=mix(c,c*c*(3.-2.*c),.16);
        vec2 g=(u-.5)*vec2(min(asp,1.2),1.);c*=mix(mix(.86,.72,night),1.,smoothstep(.95,.3,length(g)));c*=1.-veil;c+=(h21(gl_FragCoord.xy+fract(time)*61.)-.5)/210.;gl_FragColor=vec4(max(c,0.),1.);
        #include <colorspace_fragment>
      }`);
    const velM = pass({ t: u(null), d: u(new T.Vector2()) }, 'uniform sampler2D t;uniform vec2 d;void main(){float m=0.;for(int y=0;y<2;y++)for(int i=0;i<8;i++)m=max(m,1.-texture2D(t,u+vec2((float(i)-3.5)/8.,float(y)-.5)*d).a);gl_FragColor=vec4(m,m,m,1.);}'), dilM = pass({ t: u(null), d: u(new T.Vector2()) }, 'uniform sampler2D t;uniform vec2 d;void main(){float m=0.;for(int i=-4;i<=4;i++)m=max(m,texture2D(t,u+vec2(float(i),0.)*d).r);gl_FragColor=vec4(m,m,m,1.);}');
    const QUAL = [{ dpr: 1.1, mirror: 0, bloom: 1, ms: 2, mb: .8 }, { dpr: 1.5, mirror: .33, bloom: 1, ms: 2, mb: 1 }, { dpr: 2, mirror: .5, bloom: 1, ms: 4, mb: 1 }], RQ = q => Math.max(1, Math.round(q));
    function targets(w, h) { const Q = QUAL[S.q], key = w + 'x' + h + '@' + S.q; if (rt.main && S.rtKey === key) return; S.rtKey = key; freeRT(); rt.main = new T.WebGLRenderTarget(w, h, Object.assign({}, RTT, { depthBuffer: true, samples: w * h > 1.7e6 ? Math.min(2, Q.ms) : Q.ms })); if (Q.mirror) rt.mirror = new T.WebGLRenderTarget(RQ(w * Q.mirror), RQ(h * Q.mirror), Object.assign({}, RTT, { depthBuffer: true })); const k = w / S.w > 1.3 ? 4 : 3; rt.a = new T.WebGLRenderTarget(RQ(w / k), RQ(h / k), RTT); rt.a2 = rt.a.clone(); rt.b = new T.WebGLRenderTarget(RQ(w / k / 3), RQ(h / k / 3), RTT); rt.b2 = rt.b.clone(); rt.v1 = new T.WebGLRenderTarget(RQ(S.w / 16), RQ(S.h / 8), RTT); rt.v2 = rt.v1.clone(); }
    const fsPass = (m, to) => { fs.material = m; renderer.setRenderTarget(to); renderer.render(fsScene, fsCam); }, set = (m, t, x, y) => { m.uniforms.t.value = t.texture; m.uniforms.d.value.set(x, y); };
    function mirror() { // the scene seen from under the water
      if (!rt.mirror || S.waterN < 6 || S.full) { U.hasR.value = 0; return; } const w = S.waterY; camera.getWorldPosition(V); mcam.position.set(V.x, 2 * w - V.y, V.z); mcam.rotation.set(-(carriage.rotation.x), 0, -(carriage.rotation.z + camera.rotation.z)); mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.projectionMatrix.elements[9] = S.hy; mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert(); mcam.updateMatrixWorld(true); reflU.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      U.mirror.value = 1; U.clipY.value = w - .05; U.tR.value = blk; U.hasR.value = 0; skyMesh.position.copy(mcam.position); skyMesh.updateMatrixWorld(); renderer.setRenderTarget(rt.mirror); renderer.clear(); renderer.render(scene, mcam); U.mirror.value = 0; U.clipY.value = -99; U.tR.value = rt.mirror.texture; U.hasR.value = 1; skyMesh.position.copy(V);
    }
    function render(w, h) {
      if (S.lost) return; renderer.info.reset(); targets(w, h); flush(); finU.asp.value = w / h; U.hpx.value = h; const Q = QUAL[S.q]; camera.matrixWorldInverse.copy(camera.matrixWorld).invert(); camera.getWorldPosition(skyMesh.position); mirror(); skyMesh.updateMatrixWorld(); renderer.setRenderTarget(rt.main); renderer.clear(); renderer.render(scene, camera); const A = rt.a, D = rt.b, th = lerp(1.05, .55, env.night); downM.uniforms.th.value = th; set(downM, rt.main, .9 / rt.main.width, .9 / rt.main.height); fsPass(downM, A); set(blurM, A, .8 / A.width, 0); fsPass(blurM, rt.a2); set(blurM, rt.a2, 0, .8 / A.height); fsPass(blurM, A); downM.uniforms.th.value = 0; set(downM, A, 1 / A.width, 1 / A.height); fsPass(downM, D); set(blurM, D, 1 / D.width, 0); fsPass(blurM, rt.b2); set(blurM, rt.b2, 0, 1 / D.height); fsPass(blurM, D);
      set(velM, rt.main, 1 / rt.v1.width, .5 / rt.v1.height); fsPass(velM, rt.v1); set(dilM, rt.v1, 1 / rt.v1.width, 0); fsPass(dilM, rt.v2); finU.tv.value = rt.v2.texture; finU.b1.value = A.texture; finU.b2.value = D.texture; finU.bloom.value = lerp(.34, .85, env.night); finU.expo.value = sky.exp * (1 + env.tunnel * .25); finU.mb.value = Q.mb * (opts.blur === false ? 0 : 1); finU.t.value = rt.main.texture; fsPass(finM, null);
    }
    /* ---- loop ---- */
    let last = 0, raf = 0, acc = [], accT = 0, fpsE = 60, ro = null; const off = [], on = (t, n, f, o) => { t.addEventListener(n, f, o); off.push(() => t.removeEventListener(n, f, o)); };
    function loop(n) { raf = 0; if (S.paused || S.lost || root.document.hidden) return; raf = requestAnimationFrame(loop); const raw = last ? n - last : 16; last = n; fpsE = lerp(fpsE, 1000 / Math.max(raw, 1), .06); step(clamp(raw / 1000, .001, .06)); render(cv.width, cv.height); measure(raw); }
    let ai = 0; const ring = new Float32Array(90), srt = new Float32Array(90); function measure(raw) { if (!S.auto || raw > 1500 || S.frame < 20) return; ring[ai++] = raw; accT += raw; if (ai < 90 && !(accT > 3000 && ai > 8)) return; const n = ai; ai = 0; accT = 0; const a = srt.subarray(0, n); a.set(ring.subarray(0, n)); a.sort(); const md = a[n >> 1], sp = a[Math.floor(n * .8)] - a[Math.floor(n * .2)], capped = md > 31 && md < 35.5 && sp < 3; if (S.q > 0 && (md > 23 && !capped || md > 40)) quality(S.q - 1); }
    function quality(q) { S.q = q; S.rtKey = ''; resize(true); emit('quality', ['low', 'medium', 'high'][q]); }
    function resize(force) { const w = Math.max(1, cv.clientWidth || root.innerWidth), h = Math.max(1, cv.clientHeight || root.innerHeight), dpr = Math.min(opts.dpr || root.devicePixelRatio || 1, QUAL[S.q].dpr); if (!force && w === S.w && h === S.h && dpr === S.dpr) return; const t = S.tan; S.w = w; S.h = h; S.dpr = dpr; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); renderer.setViewport(0, 0, cv.width, cv.height); frameCam(); if (S.ready && Math.abs(t - S.tan) > .01) setKm(S.S / 1000); emit('resize', S.w, S.h); }
    const kick = () => { if (!raf && !S.paused && !S.lost && !opts.manual && S.started) raf = requestAnimationFrame(loop); };
    on(root.document, 'visibilitychange', () => { last = 0; ai = 0; accT = 0; if (!root.document.hidden) kick(); }); on(cv, 'webglcontextlost', e => { e.preventDefault(); S.lost = true; }); on(cv, 'webglcontextrestored', () => { S.lost = false; S.rtKey = ''; freeRT(); last = 0; resize(true); kick(); }); on(root, 'resize', () => resize()); if (root.ResizeObserver) { ro = new ResizeObserver(() => resize()); ro.observe(cv); }
    const world = {
      THREE: T, canvas: cv, get insets() { return S.ins; }, scene, camera, carriage, outside, renderer, env, setKm(km) { setKm(+km || 0); camStep(.016); clouds(); }, km: () => S.S / 1000, setSpeed(v, o) { S.vT = clamp(+v || 0, 0, 1.6); if (o && o.now) S.v = S.vT * V0; publish(); }, setHour(h) { S.hour = h === null || h === undefined ? null : mod(+h, 24); light(0, true); weather(0, true); light(0, true); }, setWeather(w, o) { S.wx = w ? Object.assign({}, w) : null; if (o && o.now) { weather(0, true); light(0, true); } }, setInsets(o) { Object.assign(S.ins, o); frameCam(); },
      start() { S.started = true; S.paused = false; last = 0; kick(); }, pause(b) { S.paused = b === undefined ? true : !!b; last = 0; if (!S.paused) kick(); }, resize: () => resize(), on(n, f) { (listeners[n] = listeners[n] || []).push(f); return () => { listeners[n] = listeners[n].filter(x => x !== f); }; },
      setQuality(q) { S.auto = q === 'auto'; const n = { low: 0, medium: 1, high: 2, auto: 2 }[q]; if (n !== undefined && n !== S.q) quality(n); }, ground: (s, z) => { const g = wAt(s, z); return { h: g.h, wet: g.wet, w: g.w, c: g.c.slice() }; }, xOf: (s, z) => s - S.S + S.H * (z || 0),
      // which stops get a flat, empty station yard (metres along the line or km objects). Until this is called every stop has one.
      setStops(list) { ST = (list || []).map(x => { const m = typeof x === 'number' ? x : x.km * 1000; let b = ST0[0]; for (const q of ST0) if (Math.abs(q.s - m) < Math.abs(b.s - m)) b = q; return Math.abs(b.s - m) < 300 ? b : { s: m, st: { km: m / 1000 } }; }); ST.forEach(x => mark(x.s - 200, x.s + 200, 1)); const sig = ST.map(x => x.s).join(); if (sig !== S.stSig) { S.stSig = sig; if (S.ready) setKm(S.S / 1000); } },
      makeMesh(geom, o) { const g = weld(norm(geom)), m = new T.Mesh(g, statM()); m.frustumCulled = true; if (o && o.mirror) m.layers.enable(2); return m; }, noBlur(m) { m.blending = T.CustomBlending; m.blendSrc = m.premultipliedAlpha ? T.OneFactor : T.SrcAlphaFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; return m; },
      stats() { const i = renderer.info; let inst = 0; for (const p of pools.values()) inst += p.n + p.mv; return { fps: Math.round(fpsE), calls: i.render.calls, tris: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, programs: i.programs.length, pools: pools.size, instances: inst, shadows: SQ.n, cells: cells.size, movers: movers.length, waterY: +S.waterY.toFixed(2), waterN: S.waterN, setKmMs: +(S.setMs || 0).toFixed(1), buildMs: +buildMs.toFixed(1), quality: ['low', 'medium', 'high'][S.q], km: +(S.S / 1000).toFixed(3) }; },
      snapshot(w, h) { w = Math.round(w || 1080); h = Math.round(h || 1350); return new Promise((res, rej) => { const k = { w: S.w, h: S.h, cw: cv.width, ch: cv.height, tan: S.tan }; try { const sc = w / Math.min(w, 430); S.w = w / sc; S.h = h / sc; cv.width = w; cv.height = h; renderer.setViewport(0, 0, w, h); frameCam(); if (S.tan > k.tan * 1.02) { setKm(S.S / 1000); } render(w, h); const c = root.document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(cv, 0, 0); c.toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/png'); } catch (e) { rej(e); } finally { S.w = k.w; S.h = k.h; cv.width = k.cw; cv.height = k.ch; renderer.setViewport(0, 0, k.cw, k.ch); frameCam(); try { render(k.cw, k.ch); } catch (e) { } } }); },
      advance(ms, frames) { const n = frames || Math.max(1, Math.round(ms / 16.7)); for (let k = 0; k < n; k++) step(ms / n / 1000); render(cv.width, cv.height); },
      dispose() { S.paused = true; S.lost = true; if (raf) cancelAnimationFrame(raf); raf = 0; off.forEach(f => f()); if (ro) ro.disconnect(); freeRT(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); [U.tN.value, U.tC.value, blk].forEach(t => t.dispose()); pools.clear(); cells.clear(); renderer.dispose(); },
      _: { S, U, pools, cells, strips, ridges, movers, finU, XG, LG, F, setB, spawnTrain, ground: wAt },
    };
    let sm = null; function statM() { return sm || (sm = mat(`attribute float glow,sway;varying vec3 vC,vN,vW;varying float vG,vS,vD,vP,vV;uniform float time,wind,night;void main(){vV=0.;vec3 p=position;float g=abs(sway);p.x+=sin(time*1.7+p.y)*g*wind*.12;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vC=color;vS=sway;vP=.3;vG=glow*smoothstep(.2,.45,night);vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`, INST_F, { vertexColors: true, side: T.DoubleSide })); }
    S.auto = !opts.quality || opts.quality === 'auto'; S.q = { low: 0, medium: 1, high: 2 }[opts.quality]; if (S.q === undefined) S.q = root.navigator && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2 ? 1 : 2; if (opts.hour !== undefined) S.hour = opts.hour;
    resize(true); S.v = V0 * S.vT; world.setKm(opts.km || 0); S.ready = true; return world;
  }
  Tau.World = { create, HOURS, skyAt };


})(typeof window !== 'undefined' ? window : globalThis);
