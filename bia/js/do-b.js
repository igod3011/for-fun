/* Bia.Models, second half (maker b): laptop, robot, skull, brain, heart, medicine, burger, coffee, bottle, sneaker, car,
   airliner, container ship, rocket, factory, tower, house, globe, oil drum, balloon, iceberg, and the faceless figure in a suit.
   Everything is built in code: signed distance fields polygonised with surface nets for the organic shapes, bevelled solids,
   lathes and lofts for the hard ones. Deterministic by seed. Classic script: needs THREE and Bia.Mat. */
(function (root) {
  'use strict';
  const Bia = root.Bia = root.Bia || {}, T = root.THREE;
  const Models = Bia.Models = Bia.Models || {};
  const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, sqrt, floor, atan2, hypot, pow, exp, round } = Math;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const V = (x, y, z) => new T.Vector3(x, y, z);

  /* ---------- colour, materials, textures ---------- */
  const _c = {};
  const C = h => _c[h] || (_c[h] = (c => [c.r, c.g, c.b])(new T.Color(h)));
  const cmix = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  // material from Bia.Mat; x: more options, vc = vertex colours carry the variation (so the second colour is off)
  function Mt(name, o, x) { const q = Object.assign({}, o, x); if (q.vc) { delete q.vc; q.vertexColors = true; if (q.wear === undefined) q.wear = 0; if (!q.color) q.color = '#ffffff'; } return Bia.Mat.get(name, q); }
  const _t = new Map();
  function tex(key, w, h, draw, o) {
    let t = _t.get(key); if (t) return t;
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    t = new T.CanvasTexture(c); o = o || {};
    if (!o.data) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    _t.set(key, t); return t;
  }

  /* ---------- noise ---------- */
  const _h = new Float32Array(65536); { let s = 12345; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; const q = Math.imul(s ^ s >>> 13, 0x297a2d39); _h[i] = ((q ^ q >>> 16) >>> 0) / 4294967296 * 2 - 1; } }
  const hs = (x, y, z) => _h[(x * 73 + y * 7129 + z * 31337 + (y * z ^ x) * 17) & 65535];
  function noise(x, y, z) {
    const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const a = hs(i, j, k), b = hs(i + 1, j, k), c = hs(i, j + 1, k), d = hs(i + 1, j + 1, k), e = hs(i, j, k + 1), f = hs(i + 1, j, k + 1), g = hs(i, j + 1, k + 1), h = hs(i + 1, j + 1, k + 1);
    const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v;
    return m + (n - m) * w;
  }
  const fbm = (x, y, z, o) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 3.1; y = y * 2.03 + 1.7; z = z * 2.03 + 9.2; a *= .5; } return s; };

  /* ---------- meshes: plain {p,n,u,c,i} arrays; merged by material at the end ---------- */
  const G = () => ({ p: [], n: [], u: [], c: null, i: [] });
  function fromThree(g) {
    const o = G(); o.p = Array.from(g.attributes.position.array); o.n = Array.from(g.attributes.normal.array);
    o.u = g.attributes.uv ? Array.from(g.attributes.uv.array) : new Array(o.p.length / 3 * 2).fill(0);
    if (g.index) o.i = Array.from(g.index.array); else for (let i = 0; i < o.p.length / 3; i++) o.i.push(i);
    g.dispose(); return o;
  }
  function join() { const o = G(); for (const g of arguments) append(o, g); return o; }
  function append(o, g, m) {
    const b = o.p.length / 3, P = g.p, N = g.n, n = P.length;
    if (m) {
      const e = m.elements, nm = new T.Matrix3().getNormalMatrix(m).elements;
      for (let i = 0; i < n; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], c = N[i + 1], d = N[i + 2];
        o.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
        const p = nm[0] * a + nm[3] * c + nm[6] * d, q = nm[1] * a + nm[4] * c + nm[7] * d, r = nm[2] * a + nm[5] * c + nm[8] * d, l = 1 / (sqrt(p * p + q * q + r * r) || 1);
        o.n.push(p * l, q * l, r * l);
      }
    } else { for (let i = 0; i < n; i++) { o.p.push(P[i]); o.n.push(N[i]); } }
    for (let i = 0; i < g.u.length; i++) o.u.push(g.u[i]);
    if (g.c || o.c) { if (!o.c) o.c = new Array(b * 3).fill(1); if (g.c) for (let i = 0; i < g.c.length; i++) o.c.push(g.c[i]); else for (let i = 0; i < n; i++) o.c.push(1); }
    const flip = m && m.determinant() < 0, I = g.i;
    for (let i = 0; i < I.length; i += 3) flip ? o.i.push(b + I[i], b + I[i + 2], b + I[i + 1]) : o.i.push(b + I[i], b + I[i + 1], b + I[i + 2]);
    return o;
  }
  // colour a mesh: constant or function (x,y,z,nx,ny,nz) -> [r,g,b]
  function paint(g, f) { const n = g.p.length, c = new Array(n); for (let i = 0; i < n; i += 3) { const q = typeof f === 'function' ? f(g.p[i], g.p[i + 1], g.p[i + 2], g.n[i], g.n[i + 1], g.n[i + 2], i / 3) : f; c[i] = q[0]; c[i + 1] = q[1]; c[i + 2] = q[2]; } g.c = c; return g; }
  function warp(g, f) { for (let i = 0; i < g.p.length; i += 3) { const q = f(g.p[i], g.p[i + 1], g.p[i + 2]); g.p[i] = q[0]; g.p[i + 1] = q[1]; g.p[i + 2] = q[2]; } return renormal(g); }
  function renormal(g) { // smooth normals over coincident vertices that had close normals before
    const P = g.p, I = g.i, n = P.length, N = new Float64Array(n);
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    const H = new Map(), key = i => round(P[i] * 2e4) + ',' + round(P[i + 1] * 2e4) + ',' + round(P[i + 2] * 2e4);
    for (let i = 0; i < n; i += 3) { const k = key(i), l = H.get(k); l ? l.push(i) : H.set(k, [i]); }
    const O = new Array(n), un = (i) => { const l = 1 / (hypot(N[i], N[i + 1], N[i + 2]) || 1); return [N[i] * l, N[i + 1] * l, N[i + 2] * l]; };
    for (const l of H.values()) for (const i of l) { const a = un(i); let x = 0, y = 0, z = 0; for (const j of l) { const b = un(j); if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > .7) { x += N[j]; y += N[j + 1]; z += N[j + 2]; } } const q = 1 / (hypot(x, y, z) || 1); O[i] = x * q; O[i + 1] = y * q; O[i + 2] = z * q; }
    g.n = O; return g;
  }
  const uvScale = (g, a, b) => { for (let i = 0; i < g.u.length; i += 2) { g.u[i] *= a; g.u[i + 1] *= b; } return g; };
  const m4 = (x, y, z, rx, ry, rz, s, sy, sz) => new T.Matrix4().compose(V(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), V(s === undefined ? 1 : s, sy === undefined ? (s === undefined ? 1 : s) : sy, sz === undefined ? (s === undefined ? 1 : s) : sz));
  const place = (g, x, y, z, rx, ry, rz, s, sy, sz) => append(G(), g, m4(x, y, z, rx, ry, rz, s, sy, sz));
  const aim = (from, to) => { const d = to.clone().sub(from), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); return new T.Matrix4().compose(from, q, V(1, 1, 1)); };

  class Kit {
    constructor() { this.parts = new Map(); }
    add(g, mat, part, m) { if (Bia.soi && g.p.some(v => v !== v)) console.warn('NaN', mat.name, new Error().stack.split('\n')[2]);  part = part || 'than'; let P = this.parts.get(part); if (!P) this.parts.set(part, P = new Map()); let o = P.get(mat); if (!o) P.set(mat, o = G()); append(o, g, m); return this; }
    // scale the longest side to `size`, centre on x/z, put the base on y=0, one group per part, one mesh per material
    done(o) {
      o = o || {}; const g = new T.Group(); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
      for (const P of this.parts.values()) for (const q of P.values()) for (let i = 0; i < q.p.length; i += 3) for (let k = 0; k < 3; k++) { const v = q.p[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
      const s = (o.size || 2) / (o.byHeight ? b[1] - a[1] : max(b[0] - a[0], b[1] - a[1], b[2] - a[2])), cx = o.keepX ? 0 : (a[0] + b[0]) / 2, cz = o.keepZ ? 0 : (a[2] + b[2]) / 2, parts = {};
      for (const [name, P] of this.parts) {
        const sub = new T.Group(); sub.name = name; parts[name] = sub; g.add(sub);
        for (const [mat, q] of P) {
          const n = q.p.length, p = new Float32Array(n); for (let i = 0; i < n; i += 3) { p[i] = (q.p[i] - cx) * s; p[i + 1] = (q.p[i + 1] - a[1]) * s; p[i + 2] = (q.p[i + 2] - cz) * s; }
          const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.BufferAttribute(p, 3)); bg.setAttribute('normal', new T.BufferAttribute(new Float32Array(q.n), 3)); bg.setAttribute('uv', new T.BufferAttribute(new Float32Array(q.u), 2));
          if (mat.vertexColors) { const col = q.c ? new Float32Array(q.c) : new Float32Array(n).fill(1); bg.setAttribute('color', new T.BufferAttribute(col, 3)); }
          bg.setIndex(new T.BufferAttribute(n / 3 > 65535 ? new Uint32Array(q.i) : new Uint16Array(q.i), 1));
          const me = new T.Mesh(bg, mat); me.castShadow = !(mat.userData && mat.userData.noShadow) ; me.receiveShadow = true; if (mat.transparent && mat.opacity < .7 || mat.transmission > .5) me.castShadow = false; sub.add(me);
        }
      }
      g.userData = { parts, hero: o.hero || { yaw: .5, pitch: .2 } };
      if (o.split) g.userData.split = o.split.map(n => { if (!Array.isArray(n)) return parts[n]; const h = new T.Group(); for (const k of n) h.add(parts[k]); g.add(h); return h; });
      return g;
    }
  }

  /* ---------- solids ---------- */
  // box with rounded edges; uv in model units
  function rbox(w, h, d, r, s) {
    const o = G(), H = [w / 2, h / 2, d / 2]; r = min(r, H[0], H[1], H[2]); s = s || 1;
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, L = [u, v].map(k => { const l = []; for (let i = 0; i <= s; i++) l.push(-(H[k] - r) - r * Math.tan(PI / 4 * (1 - i / s))); for (let i = s; i >= 0; i--) l.push((H[k] - r) + r * Math.tan(PI / 4 * (1 - i / s))); return l; });
      const b = o.p.length / 3, n = 2 * s + 2;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const p = [0, 0, 0], q = [0, 0, 0]; p[ax] = sg * H[ax]; p[u] = L[0][i]; p[v] = L[1][j];
        for (let k = 0; k < 3; k++) q[k] = clamp(p[k], -(H[k] - r), H[k] - r);
        let x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], l = hypot(x, y, z); if (l < 1e-9) { x = y = z = 0; if (ax === 0) x = sg; else if (ax === 1) y = sg; else z = sg; l = 1; } x /= l; y /= l; z /= l;
        o.p.push(q[0] + x * r, q[1] + y * r, q[2] + z * r); o.n.push(x, y, z);
        if (ax === 0) o.u.push(-sg * p[2], p[1]); else if (ax === 1) o.u.push(p[0], -sg * p[2]); else o.u.push(sg * p[0], p[1]);
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = b + j * n + i; sg > 0 ? o.i.push(a, a + 1, a + n + 1, a, a + n + 1, a + n) : o.i.push(a, a + n + 1, a + 1, a, a + n, a + n + 1); }
    }
    return o;
  }
  // plain box, for things too small to show a bevel
  function box(w, h, d) { const o = G(), H = [w / 2, h / 2, d / 2]; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const u = (a + 1) % 3, v = (a + 2) % 3, b = o.p.length / 3; for (const q of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s * H[a]; p[u] = q[0] * H[u]; p[v] = q[1] * H[v]; n[a] = s; o.p.push(...p); o.n.push(...n); o.u.push(q[0] / 2 + .5, q[1] / 2 + .5); } s > 0 ? o.i.push(b, b + 1, b + 2, b, b + 2, b + 3) : o.i.push(b, b + 2, b + 1, b, b + 3, b + 2); } return o; }
  // round the corners of a polyline [[x,y,radius],...]
  function fillet(P, n, closed) {
    const o = [], N = P.length; n = n || 4;
    for (let i = 0; i < N; i++) {
      const p = P[i], r = p[2] || 0; if (!r || (!closed && (i === 0 || i === N - 1))) { o.push([p[0], p[1]]); continue; }
      const a = P[(i + N - 1) % N], b = P[(i + 1) % N]; let ax = a[0] - p[0], ay = a[1] - p[1], bx = b[0] - p[0], by = b[1] - p[1]; const la = hypot(ax, ay), lb = hypot(bx, by); ax /= la; ay /= la; bx /= lb; by /= lb;
      const t = Math.acos(clamp(ax * bx + ay * by, -1, 1)); if (t > PI - .02) { o.push([p[0], p[1]]); continue; }
      const d = min(r / Math.tan(t / 2), la * .49, lb * .49), R = d * Math.tan(t / 2), cx = p[0] + (ax + bx) / hypot(ax + bx, ay + by) * R / sin(t / 2), cy = p[1] + (ay + by) / hypot(ax + bx, ay + by) * R / sin(t / 2);
      let s0 = atan2(p[1] + ay * d - cy, p[0] + ax * d - cx), s1 = atan2(p[1] + by * d - cy, p[0] + bx * d - cx), q = s1 - s0; while (q > PI) q -= TAU; while (q < -PI) q += TAU;
      for (let k = 0; k <= n; k++) o.push([cx + cos(s0 + q * k / n) * R, cy + sin(s0 + q * k / n) * R]);
    }
    return o;
  }
  // body of revolution; profile [[r,y],...] bottom to top with the outside on the right; sharp where the turn is over `cr`
  function lathe(P, seg, o) {
    o = o || {}; const cr = cos(o.crease === undefined ? .6 : o.crease), out = G(), arc = o.arc || TAU, a0 = o.start || 0, rows = [];
    const pts = P.filter((p, i) => !i || hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 1e-7), dn = []; let len = 0;
    for (let i = 0; i < pts.length - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = hypot(dx, dy); dn.push([dy / l, -dx / l, l]); }
    for (let i = 0; i < pts.length; i++) {
      const a = dn[i - 1], b = dn[i]; if (a) len += a[2];
      if (a && b && a[0] * b[0] + a[1] * b[1] > cr) { const x = a[0] + b[0], y = a[1] + b[1], l = hypot(x, y); rows.push([pts[i], x / l, y / l, len, 1]); }
      else { if (a) rows.push([pts[i], a[0], a[1], len, 1]); if (b) rows.push([pts[i], b[0], b[1], len, 0]); }
    }
    const f = o.mod; // mod(angle, r, y) -> radius
    for (const r of rows) for (let k = 0; k <= seg; k++) { const t = a0 + arc * k / seg, c = cos(t), s = sin(t), R = f ? f(t, r[0][0], r[0][1]) : r[0][0]; out.p.push(s * R, r[0][1], c * R); out.n.push(s * r[1], r[2], c * r[1]); out.u.push(o.uv01 ? k / seg : k / seg * (o.ru || max(pts[0][0], pts[pts.length >> 1][0], .1)) * arc, o.uv01 ? (r[0][1] - pts[0][1]) / ((pts[pts.length - 1][1] - pts[0][1]) || 1) : r[3]); }
    for (let j = 1; j < rows.length; j++) if (rows[j][4]) for (let k = 0; k < seg; k++) { const a = (j - 1) * (seg + 1) + k, b = a + seg + 1; if (rows[j - 1][0][0] > 1e-6) out.i.push(a, a + 1, b + 1); if (rows[j][0][0] > 1e-6) out.i.push(a, b + 1, b); }
    return f ? renormal(out) : out;
  }
  // surface through rings of points [[x,y,z],...]; closed rings; caps are fans
  function loft(R, o) {
    o = o || {}; const g = G(), n = R[0].length, m = R.length, cl = o.open ? 0 : 1, W = n + cl; let L = 0;
    for (let j = 0; j < m; j++) {
      if (j) L += hypot(R[j][0][0] - R[j - 1][0][0], R[j][0][1] - R[j - 1][0][1], R[j][0][2] - R[j - 1][0][2]); let l = 0;
      for (let i = 0; i < W; i++) { const p = R[j][i % n]; if (i) { const q = R[j][i - 1]; l += hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } g.p.push(p[0], p[1], p[2]); g.u.push(o.uv01 ? i / (W - 1) : l, o.uv01 ? j / (m - 1) : L); }
    }
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; o.flip ? g.i.push(a, b + 1, a + 1, a, b, b + 1) : g.i.push(a, a + 1, b + 1, a, b + 1, b); }
    g.n = new Array(g.p.length).fill(0); renormal(g);
    if (o.sharp) Object.assign(g, creased(g, o.sharp));
    const cap = (j, up) => { const r = R[j], c = [0, 0, 0]; for (const p of r) for (let k = 0; k < 3; k++) c[k] += p[k] / n; const q = G(); q.p.push(c[0], c[1], c[2]); q.u.push(0, 0); for (const p of r) { q.p.push(p[0], p[1], p[2]); q.u.push(p[0] - c[0], p[2] - c[2]); } for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + (i + 1) % n; (up !== !!o.flip) ? q.i.push(0, a, b) : q.i.push(0, b, a); } q.n = new Array(q.p.length).fill(0); renormal(q); append(g, q); };
    if (o.cap0) cap(0, false); if (o.cap1) cap(m - 1, true);
    return g;
  }
  function creased(g, ang) {
    const P = g.p, I = g.i, cr = cos(ang), F = [], H = new Map(), key = i => round(P[i * 3] * 2e4) + ',' + round(P[i * 3 + 1] * 2e4) + ',' + round(P[i * 3 + 2] * 2e4);
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z) || 1e-12; F.push([x / l, y / l, z / l, l]); for (let k = 0; k < 3; k++) { const q = key(I[t + k]), s = H.get(q); s ? s.push(t / 3) : H.set(q, [t / 3]); } }
    const o = G(); if (g.c) o.c = [];
    for (let t = 0; t < I.length; t += 3) { const f = F[t / 3]; if (f[3] < 1e-11) continue; for (let k = 0; k < 3; k++) { const i = I[t + k]; let x = 0, y = 0, z = 0; for (const j of H.get(key(i))) { const q = F[j]; if (f[0] * q[0] + f[1] * q[1] + f[2] * q[2] > cr) { x += q[0] * q[3]; y += q[1] * q[3]; z += q[2] * q[3]; } } const l = 1 / (hypot(x, y, z) || 1); o.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); o.n.push(x * l, y * l, z * l); o.u.push(g.u[i * 2], g.u[i * 2 + 1]); if (g.c) o.c.push(g.c[i * 3], g.c[i * 3 + 1], g.c[i * 3 + 2]); o.i.push(o.i.length); } }
    return o;
  }
  // flat outline [[x,y],...] pushed along z (centred) with bevel
  function slab(P, depth, bev, o) {
    o = o || {}; const s = new T.Shape(P.map(p => new T.Vector2(p[0], p[1]))); for (const h of o.holes || []) s.holes.push(new T.Path(h.map(p => new T.Vector2(p[0], p[1]))));
    bev = bev || 0; const g = new T.ExtrudeGeometry(s, { depth: depth - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: o.bs || 2, steps: 1, curveSegments: 1 }); g.translate(0, 0, -depth / 2 + bev);
    return creased(fromThree(g), o.crease || .7);
  }
  const ring = (n, f) => { const r = []; for (let i = 0; i < n; i++) r.push(f(i / n * TAU, i)); return r; };
  // tube along points; radius may be fn(t); section scale optional
  function tube(pts, rad, seg, rs, o) {
    o = o || {}; const cv = new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(p[0], p[1], p[2])), !!o.closed, 'centripetal'), fr = cv.computeFrenetFrames(seg, !!o.closed), R = [];
    for (let j = 0; j <= seg; j++) { const c = cv.getPointAt(j / seg), r = typeof rad === 'function' ? rad(j / seg) : rad, N = fr.normals[j], B = fr.binormals[j]; R.push(ring(rs, a => { const x = cos(a) * r, y = sin(a) * r * (o.flat || 1); return [c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y]; })); }
    return loft(R, { cap0: !o.closed && !o.nocap, cap1: !o.closed && !o.nocap });
  }
  const cyl = (r, h, seg, bev, o) => { bev = bev === undefined ? min(r, h) * .08 : bev; return lathe(bev ? fillet([[0, 0], [r, 0, bev], [r, h, bev], [0, h]], (o && o.bs) || 2) : [[0, 0], [r, 0], [r, h], [0, h]], seg || 24, o); };
  const ball = (r, a, b) => { const P = []; for (let i = 0; i <= b; i++) P.push([max(0, sin(PI * i / b) * r), -cos(PI * i / b) * r]); P[0][0] = P[b][0] = 0; return lathe(P, a, { crease: 2 }); };
  const torus = (R, r, a, b, arc) => { const P = []; for (let i = 0; i <= b; i++) P.push([R + cos(TAU * i / b) * r, sin(TAU * i / b) * r]); return lathe(P, a, { crease: 2, arc }); };
  // flat-ish quad grid: f(u,v) -> [x,y,z]
  function sheet(nu, nv, f, o) { const g = G(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); g.p.push(q[0], q[1], q[2]); g.u.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; g.i.push(a, a + 1, b + 1, a, b + 1, b); } g.n = new Array(g.p.length).fill(0); renormal(g); return g; }
  const quad = (w, h) => ({ p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], u: [0, 0, 1, 0, 1, 1, 0, 1], c: null, i: [0, 1, 2, 0, 2, 3] });
  const disc = (r, n) => { const g = G(); g.p.push(0, 0, 0); g.n.push(0, 1, 0); g.u.push(.5, .5); for (let i = 0; i <= n; i++) { const a = TAU * i / n; g.p.push(sin(a) * r, 0, cos(a) * r); g.n.push(0, 1, 0); g.u.push(.5 + sin(a) / 2, .5 - cos(a) / 2); if (i) g.i.push(0, i, i + 1); } return g; };

  /* ---------- signed distance fields ---------- */
  const smin = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? (a < b ? a : b) - h * h / (4 * k) : a < b ? a : b; };
  const smax = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? (a > b ? a : b) + h * h / (4 * k) : a > b ? a : b; };
  const ell = (x, y, z, a, b, c) => { const p = x / a, q = y / b, r = z / c, k = sqrt(p * p + q * q + r * r), u = x / (a * a), v = y / (b * b), w = z / (c * c), l = sqrt(u * u + v * v + w * w); return l < 1e-9 ? -min(a, b, c) : k * (k - 1) / l; };
  const sph = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
  // round cone from a to b
  const cone = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1), u = x - ax - dx * t, v = y - ay - dy * t, w = z - az - dz * t; return sqrt(u * u + v * v + w * w) - (r1 + (r2 - r1) * t); };
  const bx3 = (x, y, z, a, b, c, r) => { const p = abs(x) - a + r, q = abs(y) - b + r, s = abs(z) - c + r, P = max(p, 0), Q = max(q, 0), S = max(s, 0); return sqrt(P * P + Q * Q + S * S) + min(max(p, max(q, s)), 0) - r; };
  // distance to polygon [[x,y]...]
  const poly = (P) => { const n = P.length, X = P.map(p => p[0]), Y = P.map(p => p[1]); return (x, y) => { let d = 1e18, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) { const ex = X[j] - X[i], ey = Y[j] - Y[i], wx = x - X[i], wy = y - Y[i], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t; d = min(d, bx * bx + by * by); const c1 = y >= Y[i], c2 = y < Y[j], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * sqrt(d); }; };

  let _g = new Float32Array(0), _vi = new Int32Array(0);
  /* Surface nets over a sparse grid: blocks of 6 cells that cannot hold the surface are skipped. Vertices are pulled onto the
     field and take its gradient as normal. o: {lip, uv, steps, color(x,y,z,nx,ny,nz)} */
  function carve(f, lo, hi, h, o) {
    o = o || {}; const lip = o.lip || 1.3, B = 6, gx = ((hi[0] - lo[0]) / h / B | 0) * B + B, gy = ((hi[1] - lo[1]) / h / B | 0) * B + B, gz = ((hi[2] - lo[2]) / h / B | 0) * B + B, X = gx + 1, Y = gy + 1, Z = gz + 1, XY = X * Y, tot = XY * Z;
    if (_g.length < tot) { _g = new Float32Array(tot); _vi = new Int32Array(tot); } const D = _g, VI = _vi; D.fill(NaN, 0, tot);
    const act = [], rad = B * h * .8661 * lip;
    for (let k = 0; k < gz; k += B) for (let j = 0; j < gy; j += B) for (let i = 0; i < gx; i += B) if (abs(f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h)) < rad) {
      act.push(i, j, k);
      for (let c = k; c <= k + B; c++) for (let b = j; b <= j + B; b++) { let q = c * XY + b * X + i; for (let a = i; a <= i + B; a++, q++) if (D[q] !== D[q]) D[q] = f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h); }
    }
    const g = G(), P = [], N = [];
    for (let t = 0; t < act.length; t += 3) for (let c = act[t + 2]; c < act[t + 2] + B; c++) for (let b = act[t + 1]; b < act[t + 1] + B; b++) for (let a = act[t]; a < act[t] + B; a++) {
      const q = c * XY + b * X + a, d0 = D[q], d1 = D[q + 1], d2 = D[q + X], d3 = D[q + X + 1], d4 = D[q + XY], d5 = D[q + XY + 1], d6 = D[q + XY + X], d7 = D[q + XY + X + 1];
      const m = (d0 < 0) + (d1 < 0) + (d2 < 0) + (d3 < 0) + (d4 < 0) + (d5 < 0) + (d6 < 0) + (d7 < 0); if (m === 0 || m === 8) { VI[q] = -1; continue; }
      let x = 0, y = 0, z = 0, n = 0, w;
      if (d0 < 0 !== d1 < 0) { x += d0 / (d0 - d1); n++; } if (d2 < 0 !== d3 < 0) { x += d2 / (d2 - d3); y++; n++; } if (d4 < 0 !== d5 < 0) { x += d4 / (d4 - d5); z++; n++; } if (d6 < 0 !== d7 < 0) { x += d6 / (d6 - d7); y++; z++; n++; }
      if (d0 < 0 !== d2 < 0) { y += d0 / (d0 - d2); n++; } if (d1 < 0 !== d3 < 0) { y += d1 / (d1 - d3); x++; n++; } if (d4 < 0 !== d6 < 0) { y += d4 / (d4 - d6); z++; n++; } if (d5 < 0 !== d7 < 0) { y += d5 / (d5 - d7); x++; z++; n++; }
      if (d0 < 0 !== d4 < 0) { z += d0 / (d0 - d4); n++; } if (d1 < 0 !== d5 < 0) { z += d1 / (d1 - d5); x++; n++; } if (d2 < 0 !== d6 < 0) { z += d2 / (d2 - d6); y++; n++; } if (d3 < 0 !== d7 < 0) { z += d3 / (d3 - d7); x++; y++; n++; }
      VI[q] = P.length / 3; w = h / n; P.push(lo[0] + a * h + x * w, lo[1] + b * h + y * w, lo[2] + c * h + z * w);
    }
    // pull onto the surface, normals
    const e = h * (o.eps || .35), st = o.steps || 2; N.length = P.length;
    for (let i = 0; i < P.length; i += 3) {
      let x = P[i], y = P[i + 1], z = P[i + 2], nx = 0, ny = 1, nz = 0;
      for (let s = 0; s < st; s++) {
        const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
        nx = a - b - c + d; ny = -a - b + c + d; nz = -a + b - c + d; const l = sqrt(nx * nx + ny * ny + nz * nz) || 1e-9, gr = l / (4 * e); nx /= l; ny /= l; nz /= l;
        if (s < st - 1 || st === 1) { const k = clamp((a + b + c + d) / 4 / max(gr, .4), -h * .6, h * .6); x -= nx * k; y -= ny * k; z -= nz * k; }
      }
      P[i] = x; P[i + 1] = y; P[i + 2] = z; N[i] = nx; N[i + 1] = ny; N[i + 2] = nz;
    }
    const I = [], tri = (a, b, c, d) => { // quad, split on the shorter diagonal
      const A = a * 3, E = b * 3, F = c * 3, K = d * 3, p = (P[A] - P[F]) ** 2 + (P[A + 1] - P[F + 1]) ** 2 + (P[A + 2] - P[F + 2]) ** 2, q = (P[E] - P[K]) ** 2 + (P[E + 1] - P[K + 1]) ** 2 + (P[E + 2] - P[K + 2]) ** 2; p < q ? I.push(a, b, c, a, c, d) : I.push(a, b, d, b, c, d); };
    for (let t = 0; t < act.length; t += 3) for (let c = act[t + 2]; c < act[t + 2] + B; c++) for (let b = act[t + 1]; b < act[t + 1] + B; b++) for (let a = act[t]; a < act[t] + B; a++) {
      const q = c * XY + b * X + a, s = D[q] < 0;
      if (b && c && s !== D[q + 1] < 0) { const v0 = VI[q - X - XY], v1 = VI[q - XY], v2 = VI[q], v3 = VI[q - X]; s ? tri(v0, v1, v2, v3) : tri(v0, v3, v2, v1); }
      if (a && c && s !== D[q + X] < 0) { const v0 = VI[q - 1 - XY], v1 = VI[q - 1], v2 = VI[q], v3 = VI[q - XY]; s ? tri(v0, v1, v2, v3) : tri(v0, v3, v2, v1); }
      if (a && b && s !== D[q + XY] < 0) { const v0 = VI[q - 1 - X], v1 = VI[q - X], v2 = VI[q], v3 = VI[q - 1]; s ? tri(v0, v1, v2, v3) : tri(v0, v3, v2, v1); }
    }
    // box-projected uv: a vertex is doubled where the projection axis changes
    const us = o.uv || 1, mp = new Int32Array(P.length).fill(-1), col = o.color ? g.c = [] : null;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = abs(N[a] + N[b] + N[c]), y = abs(N[a + 1] + N[b + 1] + N[c + 1]), z = abs(N[a + 2] + N[b + 2] + N[c + 2]), ax = !o.uv ? 0 : x > y && x > z ? 0 : y > z ? 1 : 2;
      for (let k = 0; k < 3; k++) { const v = I[t + k], w = v * 3 + ax; if (mp[w] < 0) { mp[w] = g.p.length / 3; const i = v * 3, X0 = P[i], Y0 = P[i + 1], Z0 = P[i + 2]; g.p.push(X0, Y0, Z0); g.n.push(N[i], N[i + 1], N[i + 2]); !o.uv ? g.u.push(0, 0) : ax === 0 ? g.u.push(Z0 * us, Y0 * us) : ax === 1 ? g.u.push(X0 * us, Z0 * us) : g.u.push(X0 * us, Y0 * us); if (col) { const q = o.color(X0, Y0, Z0, N[i], N[i + 1], N[i + 2]); col.push(q[0], q[1], q[2]); } } g.i.push(mp[w]); }
    }
    return g;
  }
  // openness of a point on the field (1 = free, 0 = buried)
  const open = (f, x, y, z, nx, ny, nz, r) => { let o = 0, s = 1, w = 0; for (let i = 1; i <= 4; i++) { const t = r * i / 4; o += s * clamp(f(x + nx * t, y + ny * t, z + nz * t) / t, 0, 1); w += s; s *= .75; } return o / w; };
  // march from a point along a direction to the field
  function drop(f, x, y, z, dx, dy, dz, far) { let t = 0; for (let i = 0; i < 60; i++) { const d = f(x + dx * t, y + dy * t, z + dz * t); if (d < 2e-4) break; t += d * .8; if (t > (far || 9)) return null; } return [x + dx * t, y + dy * t, z + dz * t]; }
  function grad(f, x, y, z, e) { e = e || .002; const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d; const l = 1 / (hypot(nx, ny, nz) || 1); return [nx * l, ny * l, nz * l]; }
  /* Ribbon lying on a field: seam, stripe, stitch line. pts: 3D start points, dir: direction of projection, w: width (or fn t) */
  function seam(f, pts, dir, w, lift, o) {
    o = o || {}; const Q = [], n = pts.length; for (let i = 0; i < n; i++) { const d = typeof dir === 'function' ? dir(pts[i]) : dir, q = drop(f, pts[i][0], pts[i][1], pts[i][2], d[0], d[1], d[2], o.far); if (q) Q.push([q, grad(f, q[0], q[1], q[2], o.e)]); }
    const m = Q.length, R = []; if (m < 2) return G(); const prof = o.round ? [[-1, -.6], [-.72, .55], [0, 1], [.72, .55], [1, -.6]] : [[-1, .2], [-.8, 1], [.8, 1], [1, .2]];
    for (let i = 0; i < m; i++) {
      const a = Q[o.closed ? (i + m - 1) % m : max(0, i - 1)][0], b = Q[o.closed ? (i + 1) % m : min(m - 1, i + 1)][0], N = Q[i][1], p = Q[i][0]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; let sx = N[1] * tz - N[2] * ty, sy = N[2] * tx - N[0] * tz, sz = N[0] * ty - N[1] * tx; const l = 1 / (hypot(sx, sy, sz) || 1); sx *= l; sy *= l; sz *= l; const W = (typeof w === 'function' ? w(i / (m - 1)) : w) / 2;
      R.push(prof.map(q => { const X = q[0] * W, h = q[1] * lift; return [p[0] + sx * X + N[0] * h, p[1] + sy * X + N[1] * h, p[2] + sz * X + N[2] * h]; }));
    }
    if (o.closed) R.push(R[0]); const c = prof.length >> 1, A = R[0][c - 1], B_ = R[0][c], D_ = R[1][c - 1], N0 = Q[0][1]; // wind it so that it faces away from the field
    return loft(R, { open: true, flip: facing(A, B_, D_, N0) < 0 });
  }
  const facing = (a, b, c, n) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; };
  /* Panel lying on a field, from a closed outline that is star-shaped about its middle. o: {rings, lift, edge, c:[x,y,z]} */
  function patch(f, out, dir, o) {
    o = o || {}; const n = out.length, c = o.c || [0, 1, 2].map(k => out.reduce((s, p) => s + p[k], 0) / n), K = o.rings || 5, lift = o.lift || .01, ed = o.edge === undefined ? lift : o.edge, R = [];
    const at = (p, h) => { const q = drop(f, p[0], p[1], p[2], dir[0], dir[1], dir[2], o.far) || p, N = grad(f, q[0], q[1], q[2], o.e); return [q[0] + N[0] * h, q[1] + N[1] * h, q[2] + N[2] * h]; };
    const mean = out.reduce((s, p) => s + hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), 0) / n, k1 = 1 - ed / mean * .35, k2 = 1 - ed / mean;
    const lv = [[1, -lift * .3], [1, lift * .55], [k1, lift * .9], [k2, lift]]; for (let j = 1; j < K; j++) lv.push([k2 * (1 - j / K), lift]);
    for (const [k, h] of lv) R.push(out.map(p => at([mix(c[0], p[0], k), mix(c[1], p[1], k), mix(c[2], p[2], k)], h)));
    const m = at(c, lift), lr = R[lv.length - 1], rev = facing(m, lr[0], lr[(n / 4) | 0], dir) > 0, g = loft(R, { flip: rev }); // centre fan
    const b = g.p.length / 3, W = n + 1, base = (lv.length - 1) * W; g.p.push(m[0], m[1], m[2]); g.u.push(0, 0); g.n.push(0, 0, 0); for (let i = 0; i < n; i++) rev ? g.i.push(base + i, b, base + i + 1) : g.i.push(base + i, base + i + 1, b);
    for (let i = 0; i < g.p.length; i += 3) { g.u[i / 3 * 2] = abs(dir[0]) > .6 ? g.p[i + 2] : g.p[i]; g.u[i / 3 * 2 + 1] = abs(dir[1]) > .6 ? g.p[i + 2] : g.p[i + 1]; }
    return renormal(g);
  }
  // smooth a closed or open polyline of 2D or 3D points
  function curve(P, n, closed) { const c = new T.CatmullRomCurve3(P.map(p => V(p[0], p[1], p[2] || 0)), !!closed, 'centripetal'), o = []; for (let i = 0; i < n; i++) { const q = c.getPointAt(closed ? i / n : i / (n - 1)); o.push([q.x, q.y, q.z]); } return o; }
  // monotone-ish interpolation through [[x,y],...]
  const graph = P => x => { const n = P.length; if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const a = P[i], b = P[i + 1], h = b[0] - a[0], t = (x - a[0]) / h, s = (b[1] - a[1]) / h, s0 = i ? (a[1] - P[i - 1][1]) / (a[0] - P[i - 1][0]) : s, s1 = i < n - 2 ? (P[i + 2][1] - b[1]) / (P[i + 2][0] - b[0]) : s, ma = s0 * s <= 0 ? 0 : 2 * s0 * s / (s0 + s), mb = s1 * s <= 0 ? 0 : 2 * s1 * s / (s1 + s), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * (i ? ma : s) + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * (i < n - 2 ? mb : s); };
  const def = (id, f) => { Models[id] = o => { o = o || {}; const g = f({ seed: o.seed === undefined ? 1 : o.seed, lod: o.lod ? 1 : 0, mau: o.mau, pose: o.pose }, Bia.rng(id + ':' + (o.seed === undefined ? 1 : o.seed))); g.name = id; return g; }; };

  /* Land outlines, 0.25 degree: Natural Earth 1:50m (public domain) by way of ../ghim/js/worldmap.js, simplified.
     Rings split by spaces: "lon,lat," then two characters per step. Hoang Sa and Truong Sa are drawn as their own dots. */
  const LAND = "125,-90,HQORLQORPRNPORMRLWVOUTSRQRSQSPPOSPWMPJOMQLNMPN 122,-63,JOONLNLLJQOQJOKUO_XPPYRMSQQNROSPRRQMSOSMSOPUOONQMSRSOVRSWQQOVMSNRMNNPLQONNOMRNDL 212,67,MNPNMNGNNMMPKNLOMNJPOTNVPTSUROUQVOROTUSQ]R 215,51,SOMONQ 432,86,MNNPPOMMNLUITLQPSMSDOQOJIMOQPOOPPOOPQOOOORQNPOMRRNKMOOQVNRQPQRSPRONTSPPQTQPQOWRTNRQQLSJWQQKRPRRORRMRQQNQOOMQOQQROPNSQQRORQROSQRRROTOOOQN 416,42,PNPQ -240,34,QOLMPORPOOMOOMTLOOHMONORJQRMQLRPPOHJPQMOMROUNRRRNTQWHONTHPNRPTNSOPRVSTSPMORMNLQMRQQRNTWSNPPRQQQMTPQOQMXQRNROVRNQYPLOQNQQQNQQQOQQSMNMOPQP 667,-59,PNQQPNOPOS 670,-64,QNOPOR 284,169,QPLMUOQQQOTNKNKPQROQMOOPONNPQPNNMONOSOQMNLKPQSNQHSJSLVKPNQQQOQPQJROPQNNQLMPNLPP`ZRZLTL]QSMQPPLRPQMUPPNRORS -213,-135,NMKNJQMQNPMSRSPVRUQPRQSMPORPWLSMNN -265,74,SONOMPNPPR -299,180,^PQQQPSSQSTSPOSPROPKQOPORNLONPPOOPPQONKONLQONORNRPPQPOKOOQPOJONOMNQOPOMLMRQQOPRKLKQSNRQPORRRMOPLOQRNLRQQOOTNOONQSNPOOPQOLQUOQMORPNOPOOOQPOSPPOQQPONNMQROOOOQPOSPOOMPMMMOKKMPQPOOMLPLTIPOORSIOIMPORNRPROOPRNPORQQOPPULTOPKONQQQOPMQQPLOQQOPMOQPORONLPOPNPNPSPQOQONOSOOOLRPNOQOPNPMROOLQNPPQOOMOQPNQPNMNNOQQMPQOLMQPONOQQOQKPOISNTHYLPMMKSNTJTIPPNEPAUPQFOOSLRPQGRPRKUPSNQPRRONRSPMQPNNQPRMROSORQUNUQTQZSPMPPRQQMTORSOUPPONNSRPNNOSPPSNTvPuPvPPQRPQNVOVNSQVOSQ_KRNQPQNRPPOTNQIOLMORN`TPQORRPXQRR -520,224,PMNNNRQPOSMPONQSQPMQMRNQORSONQQQMPPROONQNQPSOORLMQOQQQNPPOMQTNNOCUQRQNPQOQLOLQQPDPMQQQMPNPQQMPPQQPOQLONPQQNOOOQPOORPNNLPPOOQKMMPPQSQMPRSPQSQVPLQSQNPINKMOPQOMOMNSOPOMNGLOOINPOQPOOPQKNKONPPQMMOQPOMPVTVOOQQQVRPQTRQPOQQQQQOQRQQRKNNPRQNPOPONMROOOQLOLPRPPQOQQQMSRRMNQOJOKSRRROPOSQNPQQKPNPMSSPOQRRRPQQOOPQQRSPPOUQQQTPRQORNQRQMPLNNRPONPKPJQPQNQSPIRYQQQOPUQSPOOQO[QMPMSQPSNUPJQQQHPNRESQQQR[QVTQPOPTPTQPOQPPQQPNQQPWPVSTNMPROSQSOWQQOOPSOOP[PaNXPYOP*XPOOWMPOTQQQSQXKWHWN -612,231,RPQOOPNPQOLOOOQQNPNQQQRQQNPROP -534,225,UMOPROPNNQNQPQMQRQNP -622,76,NPPSQRRORN -686,255,TPWNNPNOMRKOPR -543,233,QORPPOOPQONQOOMQPQ -665,242,ROQOKOMR -539,233,RPQNOQQNPONONU -540,229,QLOQQQNPPQOQOOPQRQ -654,220,ROJONPRR -524,222,OOOQOOPRRQ -290,164,JNPQ -533,228,QPPNOQPOOPNR -666,216,QPOOQPKNSROQ -610,233,RPNPLOSR -536,227,QPONOPQQOQ -672,213,LNQRSQQP -528,224,MPQR -626,84,RONOOR -631,86,POOPOQQQ -591,239,RRQP 691,212,SONPNQ -148,-216,TNQONPOQJR -235,-205,RORPNONONPQONPOP -241,-206,TPLMMQSQOPQPOR -11,206,MPIRURPRMPTQSPPSQQNPOQRRHOOPRSOQQQQPLPOMQSQSNONQRPQROQQPOQQQQPPQQPPQXQKKYQQOMLMPROLOVPRNRMUMPNOQRNOOVPQNNMNPQONPTOKNIQNNJQPNMQKNUUTP -25,216,NPORONNQOQRQRRSPSMOPQO -25,233,OOOPOQSQ -25,230,PORPOONQOPQQ -5,242,QPONPQNP 225,103,QMNOPQOOPNQONPNJFRLUZORQVW 134,184,IQQQNPTPNQORPNOPMONMMPQNLPNQSRPRUPOQNQPQOQORJRFMNQJPMRQRQPPRUTOSPRVQ_NVPQOQRQQ[QSNNPQNTORMSPTQRNQPWNPOOOQOOOQOONMPMOPNBMRLUQPNLPINOPPRLRUR 136,-4,CPKNRYUVNQPTRQQPQPROSRRORRRNPNRMPMLJ 224,165,TPPRTSROORQPVNPOQOOOROTPRORLUM]KOMMQOOMPOLJNPOMOOQMPOUMPLSLQLRIOMNMOPVORNPPQQPPRNPORQRSOSPOPRQMRORMPOMORVRSOSM 166,166,UPTNPMROROOPPONPRKOOQOQNNOPQJPNOPQJOJOLQMOMPPNNNOQOQRROQNNLQMNLOJSNPONKPORJPSQLPQQOQPRLQQRPORPOQQQOQQQLPQRRRYPOPQQSPNPORYOTSUQWPPOSPRNXOWP 112,168,QNSOPOJPKLPQRRMORTOQTQ 46,133,PMKMOOQMMNNWMRMUPQSSQROUQRUQRPQNRQQOMNRLLK -244,41,LORQORSP 4,44,ONRNQLPHQMNONROQPSQSNRQSOPQSNRPQ 500,-38,QROPQQUQSPOO 400,81,QQQNPOSOPNOJUSRORRSOSMPLSMPKNOOQJOLMSILSLPPTLOPLMHPNPNRPRMQKORQNRNRPRNONOQNOPRMROONSOPMTOPRZSTNUQSLTPRQQPRRQOPKYQPQUTPRR 132,-38,GTNUMTPWRQSTPQOQPQRQNU_P`HONWKNKSLOJRMPMSNKNMNNQNNIQMPNRPTNRPO 158,-25,POOQPR 271,149,RTORQQLQRQSQRROPRPQRQPSQQOONRPNONQNOOPPNWPRPROQPVQPLTPQLPOKPOQHMPTOQPQOQMNPOMOONOQLO 484,90,ONMUTVRRRONI 144,144,QORRPRSPSQTO]RPOLNPKOM?GLRQTRRPQNQ 38,190,PNSOPQQNNPQOLQOMMSONMPMRNORSRRRPTQ 46,236,QPPRSRPRORRPQQMRPWSRUQOQOPSSPTTPPQTRORRRRPSPQQPQWOQQOPQROPRP^LONQOOPRNOORMHPOONPPOONQOMMMOHMPOOPOPQOONOOPMSOSNQOLNRPOOKOMPSOOPOJNMKPNNPOKPPQNRQPPQQPNRLUOPPS 76,231,OPQOMNPRQQ 66,225,PQQRQQ 128,-104,PKMPNRPQSS -217,21,OOPNRLNLJPOOQONPNROTOONTPRSRQS[PQO 136,17,NNNQMNNQNPNOLTJONRMTNQOSLSNSNQSWSQSLVPPOSPUTSNRPUUOSOQUQPJSNPIMPOMTORNSJ 136,38,PSMRPVNPPOMPQOQMKKNPMRKLMPPQJPMTMONKOONPOQPTMTQQNROTNPRRORRRPQRSPQTQPbTPPXjPPQQOfPRLQGTMLLNPL?NONMPLNQON 320,39,SNTHPMLNNPNSPUQVRP -7,174,QOPOTOUPUNUQPNFKQPKKRMLNPNLONMHPJMOQNRQQKQPRRROQQRNSRPQROSSROQPQJOORMOQQNTVRSO 13,159,QPOONPNP -65,114,NNOQ -57,113,OORSPN -62,113,PNOPPR 507,151,QRTPRQSKQNPMOMMOPOMQPOOPOOPQMNORQPORRSOSOPSQ 505,133,RQPO 117,-89,XOSHPKOONQNMQNTOPRTPMILLLJFHKMMPOODPMOKONOKRPQOOPRMTRQPSI^RRROPNWOSRP`SKPMTPSRRTUNUPRTSRQSUS 196,45,TQSRROOKRPNOOKLLMILILKLMGIGFNTP_TVSPSRVQ]]LPDTKVRTULRPSQSPTR 639,-37,ROROPOLQOQ 643,-33,RKNR 640,-34,JTTN 647,-42,QPQONPNR 630,-29,NPOQORRN 631,-33,POOQOPQQ 90,196,ONIPOOHNKROQRQSQRRSPQPQOXQ 66,186,MOPNNPPOMQLORPNQQROPQQSPVQ -41,34,NMMMJSOSQPOPQQOQRQQRUQSLOM 91,177,NNSMNOONMPQRMQNQONLSQQOQQPOQPSOOPRRPNQPRUQSLRPOOQPOOSORQ -49,59,QNPNRMPNAQJNPQQPOPPSTPRQSOSPKRJOMUOPSRRUXPROQP 208,76,DNMOLKNQJQKONQMKH_JUOTPROSNSMQMWKVORMQRTTPSRSQRRLTYSUOVL[I[OQNSPQMVLOMTJRPOOQPTK[ORMMH -689,-54,POOPOQ 118,-6,RPRRQNPMNOOQONMPQT 523,169,ORRQQROUSRUPSTRTRRPRNPINJPNTLSJPNQPRJZOQGRFOLNSOPNMNNNONPOPOJNBSJMHOGPNQPRKQKQKOLPLQOSDSLMOORNPOLNEQORHQGMLNMPOOMOMRQQNOLQOQMQORMQIOPQNPQQNPMNG[KRPQQQKNKNLPQRLQPONQLPQQNSNPKQKMIPMN@OONRPOOSOLPOOQNLOVMPNNPLPNOIRKPMNLRONKTMPOQLONQGKQNOOLSNMONQOONQOQNSPTLNPPOSONOKNNMOPPOROQMQROLTKMNNPNRLRPQLQMOLRJQMQMPKSKRLRRPOPPQTPQRRPMSSPSQLPPQSRSPQROQQQOQQQPQIROPNRLOMPNSLQORRPMRHOOSOQQQSORRNQNPPQMROQQQPRMQMPOQLQOQOQPRNQRQOTSRORUQTPKQNRMO^WRSJSRQPQNPPRNQQPPSQPLTTTKROQQQOQWSROPQTPQQTOLPROTPONRQVPhJQNPOKMKO?RKQOQLQ[JOOQNPN[MRQPQMQMQRRZMTQMRPQZTTPSNRSOQNQRSPQMRZOSMKPNNVNUQQRTQOP^SQORQNPVRSPMPPOQOMOVPSQWPWRQOOOTPPQTQMRSQ^OaKTSMPNRLQPOOQRQPSNPPQVSSTSQ]OPMLNSOQNONPKTNOOONKMNPQOMOOPQQIPROZOWSQQSRPQORPQRPVQSNPMSOTPJQQRQPOSIQHONSSSKTSQURPQOQRPRNNOQOON^ORPJQKQORYPMQTQTPXMVPQPLNPMQRRPOMQOPQSQNRQSESPQPQOQPQkRPOKNTOMRVQJRUPJRTPSQNPQQlSLPYQSOOPSPYQTOOOQRLQ[PNPPR^SWOIN^PLNcQVOQOPORQQOQPONLQUOMN9JHMUR^QTQLPPQVPTOTPQPOOQOONRPNPSRNQWQ^ORPNORO]PUPQQOQUQXNUQUNNPSOMOTOOOJQUNRPMPTMVOSRSSUNXQXNQPOQQPWPORNPTQLPWQOR[O[OJPNOQPYPMOQQNPPONPOOQPSPURUPVOLOVOOOUPROOPSObQZOSNONUOQNNNSRPRSQWP]OSQRNTOQOVQNROQQPPQ[OZQ]NZMSNQPNQ]MPNRPOMTPPOQQNQQPNQSQROPORQOPUPVMRPMOONMQQOJQRONOROMPRNNPPOOPPQOOHROQORFPNRQPQRNOOPNORNKMLOJROPQPPOLQJOVQQOPOUQQNRPRNOOTNOPQONNHRQO>LONHNONLRHPLMPQPRKNPOKQOOONKKROQQRONNPNRPPNNOPQQQOPMNOMQNKOMOONQNNPMOOPPMNNKMK`QUQSTSOQVQaZVROPRQOQRSUQLQKOOMQPOONQILNPQQMPRTMOOQGOEHPOSPQOHPOOKOMQTQFRNPQONPQONPHQNONQCOJLONIMLMFKPOROTPPMRPORSPNORPNNURONQPQSTPWLOONPROPNQPLJPMOJLNJGFGHMLQPQOOOQNNNP 271,305,6LIMLPQOOPMOPONPQPNNEPNRYSNQTQMPQQROZSXQQQYPcSTO 571,218,RJPMPMVENRKPNJSLQPPNPOORMQNMORQTQRNSRSPWNRPRPTSQQRNQ 221,293,UPNNNOONULTOLPOPQOHQLPSQLRJPORUQQRNPSQPQ 560,303,SPSR`MNOQPLOMPNQQRLPQNSOQPMONQFPNOLPLRQPPRRPOQVQ 391,321,QOOOSQVOONMPTOFO>SXR 386,324,UOMOROAOJQMPWRMPRQ[Q 412,317,NNURVNPOBOFOUSQPRRTPPQ 587,301,aPNNHPHRQQ 84,221,NORPQPPQUOQOPOPOCQRR -720,286,WPSOOOIPIOPQQQ 201,324,VOAMKQYQQQ 569,296,TNQOEQLPUQ 201,277,MNLPORRQ 249,323,OOLPKPNPQQ 219,324,]OHPIP 253,323,MPYRSO 242,280,OOKQNQQQ 371,319,JQTPVP 231,326,SPMOQPKPKP 190,323,UPKPMOIP 283,292,MPPQUQQO 454,298,MNLQOPRQ 232,320,MQOQRPWO 677,278,JRWP 234,324,QOLQNP 594,181,KNSSPOSQ 655,234,OPQRRPQQPO 228,321,POKPQQ 311,289,MPRRSO 564,296,MPOQRPRP 552,220,QPNONPQR 624,201,NOOQSR 214,321,MPRQRO 318,291,MQRPQP 585,178,QPLM 667,219,NPNRRP 212,285,QPOONQOP 245,324,KPRPTP 544,302,NPQQRO 320,323,LPQQ 599,183,OOQQRRQP 646,276,NRRQ 233,327,OPQPTP 239,320,MPSP 386,305,NPNP 113,182,VOONNQNKJRJNFPPQNRQPMPMRQQNPMSSQTUURUPROURSPUJOK 205,98,OPOQPSQRQQQOPL -35,168,RQQNVQPOQOMNQMONNPRMONQOOOONPOOOKPQROTQPNPQRNOPRSSPS 94,206,RLKLPNLRJPOOOPOQNPNRLQQPMQPONOORPQKQOOQRNRPSORQQORQPOQaSSNbPSKOONNRO 484,74,SORQPMQMOMMOPMQLQORQQPQNQPPQRPPOOPSLOOPROPKTQMLSNONPORRRNQPNNQOVROPWQS 504,37,QPPNQJONPNNTONQNONOQOOMRORQSMQPONQOOOQOMOPQTSQRRQOPNRQQQQPPRSPPS 493,36,MSPQQPQSQQQOOL 501,50,QOQLNPLU 469,34,XXQSPM 490,46,SPOONNNOPU 483,54,RPQOPLNQMT 498,45,RPQLOPPOOQPROQOR 493,38,SWPL 498,39,NOOQRRQO 495,49,QNNROOPR -280,-17,MPGMOLPNNNPOOOTJONSPQNTPSROJUPSJONPMPNONPNOOQMRPLLQOOOPOMOHVFULSORPRPRLUPQNRK]LVKSQQOVTSPNOPPNSPSNQRRTVTUTQTNQRQVKRLSOSQQPRPTNMLRP -233,-81,RMOLYOQISQRONELNNPPOGQRTRSOQCVIVRWRS[RSN 564,-36,Pk_KULPMWNQNMOQMTNQLSPPNSOOPPOTOOPQONONRHQIXJROONQQNNPPOLPROROMN 608,-17,RPPNNOPNNPLMKPMRPQUPRRONSPTROS 624,-27,NPMTPQQP 612,-19,MUJSUNTMQO 588,-8,RPNONPQQ -309,35,OOQNONOQONNSRRQOOQNOPRNQNPLMRMMOOSONNSNPNPOOQVRPQNQPOQSNWSRPTO 307,143,QMNOMOIQONQOQPOOPNQNRPPOROMNQMMNPONOOMLNNMMONQLMPNROPNSOQKKOLPPOLONTNPOSIOMPFPQTVRPQNQPTKRMTWOVPYQQUQQTPOQSQRPRQQTSQNSUPPRRSOSTS[QSOQM 212,67,LY]TSXNTQTRPOQPRQQPORQSLUOUKPOKIOPNOPKLOOMLONMLP 225,103,OQRQ 82,276,NPQPONQPOOIQPOOOMPNPNNQNLNPOLPPLMMQPQOKOMNPISNOONPQNPNMNPNLQOROMNPJMKOJSPQSPOPQRLOPRTPNPSSPOQQNOKNQQRPNQPQQQOOORWQQORQGOOQPQQPOQPQWOJQPQUQOPUPRQKPSQTOORQPPQQQRORQQOSPPQRPPQLNOPOQOPRQVSOPQQVQLPTSOPUQLPQRSPOQQPVQLPRQSPLQURQOQPOQUQLPVSQQSONQSQRPPORRPMRQORTPROMRVPSOPQUSTONOONWTONRPRRTPNOQPPNRRYOMNJQSOQOTPPONQKMOQRQPQKQKPMOOMMNKQKPLR 67,320,TOPOSPQPPOWPTNHONNNPONMPONOOOOET[REOOQ_RMPQQKOOQMPQOMOMPHSUPNPPQMONRPQ]PKOSPSORRWMNSRQ 84,321,UOQRRPQPOOUP]OOOKOIOHQGPTQGPOQRPMQUOQQOPRPOQ 86,314,RPROTPNOXOFNQQHPTRJR 63,274,RRQONOIOUQPRRQOOQO 70,278,RPMNNP 77,280,QPOOLOOQSPRR 45,314,SOLQNR 61,276,QOOOLQ 94,283,MOMQ 514,154,NOLPONMPOQNOOQQPNQSROPPSNQPOORVTRSRPUOORUQRQQRQPRMLNPLGLPN 54,55,RMQNRNONNONMHAOONRNPKLNKOQPNLQOOOQPNMPNROSQPLSLQQPLOP[QPSVOTQTQRQRUQTORNSQTOSOTRXO 54,55,LMHQLNOPJRMONRLQMPNOONONOMNRMPQONQPRNPNQPQQPMROSPRTQYPRRQUPYVQWUc[VOSMSRQJSLNBHF -333,60,OKPKPQOOPMPNPOPOIROOHXSPQQPRRPQQQOSTRP 692,-165,TQOOQQQOOPQNIIRNLQQOMOMJLMKPOQJPQQNPRQOQQPOPQQQPOQTQQSTPWURTRQQSRQ 693,-140,QQSNRLPNSNPSRNPNUNSRRONJNQNOPNONMLMONQRTOQKSSRRTNSRPNPORQPPQNQPONSQQOONQQQNRQP 673,-187,POMOQR 24,203,OPPRMQJPSPOQRRQSSQUQROONOPQNOOMOQOON 352,111,PKMOHRKSKPEURUURQOVLRPSMRPOOSPQORPSO 94,-71,VQQOIMNRHOPALPP6MNLPMQPRNQNNKTNWPSOSPWEcPSUQTNcPROWO 125,-90,UUPRRSOTQSPVISMPOT]TRNRPQMOMSKQQPRPQRQQTMTMSOURRTPWORRROXTPOPNPJPOQIOMMLFKLLJLPMQOQIQRPNOKQPOMGLNNQOQQPMLPPTPU -9,140,ROPJSMONIPPOMPPMKNNNGMLMPJMPOOIQOLOPNKJLOJNNPOGPPRSRQUUTQVTRQTRQURWUPQOSQSRTSSVSTWRQSMWQQO -35,111,PICPPFLNPI@PPNPSYPRSPRQTVTRUQPQTWOQQSP 77,174,TNONOQNNPNPQMRPR 351,197,cVXOQN[OTRPQNRQQTS]MQMTOTPUQUOUOPNROYPXQVSUOSPROKIROSPRPRQSPUMPNLPHOLLKOLNJQNMRNLNNNLOEOIMNQPQMOIRNQ<QKUPQNPJSGQOQQTMUIRNQ 106,193,TQVNQNQOPOROQONPNPMLOPOPQUKV -469,130,ZQPO`K[PPRWPVLRLUMSSTPXGRLWNNJPHRLOOOSPNWESPSNXRRPQORPORSQRWRQVQVPPNLKQOOKORKLIPPNNPTMPNKPNMPMHWQOLRQOINKQLRLQGUJQIVNSRPOQQSOPOUHWQPNPORQPLRPQNPQSKSPRNQMRLVOUHSRHWJPMTLPOPRQOSFROPQSMPONOORJTNRQRNSMSOOJTSPQSIUOTMSQQ 231,-82,NPQRQO -49,59,KVOPNQHPOMRYOTOQQTORNQPOPRaPPWTRPZ^PPUaGIPS.ROOMAPPQOOLPNONROM -46,50,PRNSPRORRQQSRNRQTPQQPO`PQSNQMsWPi@POROVMPMTQPEOMNNGPLOMPKNOONPMLMQONPOONMNOKNOORNPONMQOOOSNPQROQNSNNNQNOOQOO 470,17,NPKPOKNOQONOOMLOLQMNKOMSPRQOTOQTQPPQVRTTPQRNQRPQQQPNQPPRQPPRQPTVPNRRRNONRPPOQPTOPNLPQNMO 400,26,QQROQOPNRQQOQRTMRMPIQNRLOPNOGWPQNS 133,-56,NRQSRROQPTRRMTRPRPRNQMOORNOPNNQKSMSLOLNOPOPNOOMUQSPSOPNP 198,-50,RNRFONOROPPLOMPMG5IMKQNTPSNVUXNZRUTQQQSOPRRQPORSPORQORQRSRPSRR 86,169,SPSNONMONONPNRPR 24,200,ROOOOPOR 91,217,PROQKQOSSQ^QVMPNQPLNONQPOPMOLP 38,121,SROSQQUSPSSNTQXNRLXNUMQPSRQQOTQRVRRPSNQOWOQONNQNONQLP+LPPN0aILMSJQNSKQMVRSOYNT -46,28,SSRSRPQOPMROQRRLOOTMOJJS 115,-120,OONNNRNRSSTRRNPN 144,139,ROPONMNNNP 106,223,JSDPLNPSSSSQUMRQPRSQUNTPROPNRNMN 409,90,RMQPONQOSOQQROOOSNNNNQPNUNOOVITMOORNOMMOOQOPOOPOMPPQQQPUMSPTMSMQNNNQKMQVPRMQPQOROOQRTSPORPPRORQQ 284,161,SPURLROQOOKQTSOPQRTPUOPRSQVNUQYOTMGLKPNMNPORMOMNONJOMQNPIPPRQPRQRO 194,114,MPORLPSTRPQPQNNPQO 81,171,QRROSOONLNPRNQ 136,-4,PUTVPSLWUUROPNQOSPUMVORRSQROSPLKPBRLKLMHITPS 284,169,HLNNOPORKPOSNPPTOPMSDOLTFTFNPANPMSMQJNPTKRNTNQUPNQRRWPNQRSORIQHMMQPQRPNRNRMPMSRROQQRRSTMQQORYUROTQQOSPULQRTNSRUPWNRQTPRPPRJSTQORSQRPMQQQNPQRaQSRWPUSUORPRMOOTPROPQTOONTPURUROOPOUNYESRRPOORPPOWQSOQNSOQOTORQOOSONOONMPONPLMOIRMIQPPNMQHOSOOMRMOOPOOPPNLRBPJRMOPNIQNP 143,131,TNXTQLQPGMTLOOILLPRXPV 565,165,QQPLQOQMNLNOPMNKQNNNOOOQQQOQPNNPONPQNPONKPQQNQOOQNNPNMNROQQRLPJNNPPNNQMPPQWUZQROQQPQSSPSRPOOPNURUTRUPQOQQQPQQQQRQNRQNQPQ 575,176,TPRQONQNRQINMLJRMONQOORORONPNONTSRPQSPRVPSQP 525,134,QQPNRPPNMKOPPOOOPSONOPPSRROQORPNNOPRQOORTS 537,137,RPPNNNNQLMPQOPPRNOSS -309,74,TOPOMPOOLRPQ 28,184,SPRRSMQSTOOQRPPQWQQOUOOOQPONROMQLOQNOOQNTMRMSMVPONXMRMOONRMQNMROQNNPMLOPQSQPNUMQORNOQQMRMPKTNQMRNTKRKMQQMQPROQQQOR 62,153,NMQNOOHSNQQRTO 39,164,PNOKNPPOOPORPQOUQOSR 143,134,PMOONPPOQNNOSPPONIMWSWRP 142,130,PLMPRQOQPR -29,220,MNSNQRQNRPQLNMQPKOINNPQQNOQQMPRQOQRPOQQPTQKOTSLQRQNPPRVPQRNPRRRPPORQQP 169,148,RQVPPORQRKTOOOQOMMPNSMOOTNSMPMQPPNRNKPLLJQEWJTKQOPOTYUQUPS 216,149,SQSRWQTNTOTMSPQKNLQONOPORONOQITPPMLLSLUNPLROPOJNOKLRJPIQNUMQKMLQKSMQIZNONRPNNPNRPROPPSNSKRQQMSPRSSOQQQLQMWOQQQNURPPQTMTPVSQOOMSOQMUOQNUNYROOQP 439,8,PNSMUQSRTOTQQSRQOQRQQUUPRPPOQONPSJOOULNONQNMPLNNMNQMOPOLKMNTNOMRNNOQNOPRJPOWMRPSOQPT 386,21,TPROQLVMSLROOQQPVJRONOTQQNOOPOQNRPQMQOPNSPRNPOOOPGLQONHWJWMWMSOQMWMQORNSNQLTORQR 564,-10,P6LSPQKOQSOQQPNQQQMULRIRNRMQOQPROLNPOSMRRPSQRPQRIOOQPRLPQSURVNQJQNQQQMRPTTSQOQSQ 500,4,NNMOMQFPOOOLSNRPQRROURQOPOMPNNLNTLPNSNPOMOOONPPSNRPQPRMPQEMONRQSPTNPOQSYQQPTRSQORRROYOUTQO 429,-24,TORNWORRVNQNWOPLOQLQGPIRMPHRPQKQQPRS 511,3,RSRPPNNOSNLQPORKMSOVRT 519,-11,SOQNPOLRMPNOOQOOQS 491,-34,LNIQPQQQXNRSQO 473,-33,SPQNMPLOMPPRRQSNQQNQ 500,-36,QPOMNNMPPSQQQO 424,-7,QMRPONNQPQOQNQPQ 554,-33,MOQSRQRP 480,-38,SNOONQLR 507,-12,RMNPNQOQ 462,-33,QONONQOR 467,-34,ONMQQPPQRQQO 433,-12,MOQSQP 455,-28,LPUQPO 493,-18,ONQOOOOOOQQT 390,6,RNPOOOOQNS 539,-23,PNNQQR 397,-7,MRQQ 525,-32,OPQRRRPN 523,0,ROMQRNMQ 500,-7,QONPOPPQ 491,-21,NPPRRQ 507,-31,OOMPQQ 542,-3,SOOO 538,-26,ONOS 513,-7,MPQR 542,-6,VONO 514,8,OQPQRP 498,-33,RPNO 521,-7,PONQ 493,-5,POQQOONP 465,-15,OOPQQR 510,-1,RNNPOQ 433,15,OPQPOQQQQO 273,95,RQPQTPUQOUMQQRMQPRTSROSQRSTRQSRQPQSROSSRNQPQNPORPRQQOPOQQRWOSQUSQPQMSNOOPNQOQMMPQNPMQQRNSOPOSONNNL[KUPUMXNSQPVRPQOPMROZPQQPQNQQQTQRRUSTORRQOOOQPQPPOOOTOPOONPOOPMPMMPNMNQNNLLPQOOJOONPOWOPNMOPPRPRSQRSEQPTNOOROONQQONOTMNPNNSNONQNQPPJOOPROOOOOQQQNOMOOOQNMMMOPQONQQJJIKPNLOONOQNOOMQJOPQONIPKNPOMQOMOONMNLTOTKZNXLVM[QQOSQTNSRQNPQQOPQQNPONQOOOKNIVPQUPQRKOMSQQNO 371,46,OQRWPL -62,265,TPNOQPPOQPPOTPOOQOJMAMJPOQMQJOPQSPQROOPQRQFPXQQQMPRQFPSPOQSPNPQQOPQPPQTONQRPNPPQVNQPNORNRRQOQRSOPQRQSNPRSOQQSPPQQP 89,194,SNLNLKJPLNLQMRMQRQQROQRPQQTOXRQQ -333,60,KONPMLOQOONPPNOOMRPRMOMSPRUTTOXQSOROOPSO -287,79,PNOMQNOQHONRQQWOORPRMQRQ -243,21,MSQSSQQQNPPQTSOQVKPMQRTMPLMNPMRMQQQLRNNPLNOPNOLRORQUQROROPPR -67,49,VRVPPNOPQNLOONPQOOORRPNQRQMONQPQ -41,34,NOQSMTLPLLNRPRMQPRNQQRTQORQPPRVNSQQNQQQORQRORRRMQOONRPQMOMQPPMQONPQOOMNQONNQPSOQ -369,58,PSRSUPPRLSRPPRWPPISOPQQOLMPNMMJQ 105,167,QONMLQKOPORONPQONQQOOPNROPONSMOPPONPVMPNNQNPRNMPRLNQOPPONRPOOPPRNRRRUOQQMQJPOQQQOPMSSQQRPQ]SXO 95,142,ROVPRPPOJPLQOQ 94,156,ROQNQPPONRKQ 106,157,POOPNQ 111,144,PQQPQQ 0,44,PORNOMQPOMRNOJSMOOMPKNLNLQQQPQNUSVO[ 38,190,LQLOQSRSJQNQQQNQQRORQROQSQQQORQPQQORTQROPRUNLSQQORTOQOOPUPONSPTRUOPNRPQNOOQNPMRNONNQGMSMTMLMQNMQLOMPOONQ 55,218,NOPQQQ 174,164,MRKPQROSJSSP[MROSQTOPOSOONROJQNO -66,54,VQUNMPMQJNPRQOTQMO 53,9,PLTPQOMKSOPJNNOQOONQNRPNLPPNRNONOQONOQIXORQNQQNQOSRQPRROQQMQQPPRWPPU 30,190,NPLKSQQNOORONNQOPNSOOOJMHRMOOOQNNOHRMPJQPQOQQPRUPSQNNSPRMRORQPGRNQRQOPQPNPPQVQROUQOTRPPOWPOPPQURQSQPRPQOQPQOTOPORQPNSOSPROVONM -218,9,RUNTPRRSTOSMQOQPPNLILPNO 38,171,PNOMMRQRRQPQ 223,-85,NPPQRP 657,-81,[IONNRIU 277,-196,UPONOQOOQPQPOOKPPTQP 97,263,NSQQNRQPOQQRCTTQTNUPUOSRQSXQUNNOQONPQOOOQOUNLLTLOPPMOPTMNNVMIJGLLPPQMNENQQNQOOPRLPORQRNTSROQSPPQYUSPPSNQ 713,-69,RMKOORQQ 720,-65,NNRQPOMPOOOPOR 141,22,MVJTQRSPQXQRROPTRSRQRVSQQORRRORQUOTLULMLPNUPONSLRN]LTPDDJOJMMPNQMONNJQKSMPOQPR 109,230,LPLRLOQRMPOSPQTQTQZOQOMNQL 90,234,SPLNNR 92,235,NPNQRP 146,57,PTRWRPTTSHRLPRRNTNUKRNOOOPJVMRKQNONQNNOQ 45,9,PKKPNQQT 35,15,QPONOP -357,58,SMQQROONOPIR 147,88,;POQPO7PPnOTQRORRRSO]MXSTPQOOQOOQOVQSPSINJOONQNRMVOOSKRNRKUGRNOOQM -301,0,NOROOLKLJLNLONMRMPPRQPPRQRPROOMRQQOTSROQRRPRQQSQQQTMQOTOQQ -365,0,RMOONPQROR -287,72,ORQQPTQQVOQNRPOORPSNNONQKOOPOPNN 173,46,ONKPPSSSQPQQQOPNNN -120,334,bO7OmQUNXPQOLP2NdPTO[QQPPNIM^TYOXQaODNQOOPGOSPNODPMOPOTPOOROGNQOMMYPKOVOSPQPPO?OTNVPRNPNEOUPQOOPTQSNPOHOMQQQOPOOQOWOOOIOHRNOMQSOKOKQSOLP_QXNOLIRMRHOXPPOOOQQ[MNOPOQQRPQLLPPQOONPNPMSFRUOPOLOJPQPOOMOYPQPLNXQ^O>K@NQONPKRPNLOLKLONQPOMNPQOOKPSRLQRONOOPQOHOSOMOMPSNNOMPTPPNLMMQROOOLPSOPOQNNPQPNLOOLPSOQOLPQOOPNQQQNOMQQPRRMONPOQRRLNJPRQMPMRORSPMPPQMQPQRQMOLTPQUQOPLOQRTQQOPQNPNRQNNPMNOTOPVRJOMPQRNPYTGMPRTPKQOQQQTQXONQQPKPJORSWOQQGPRQWPRQNPQRSPMPSSHPGSWPXOLRSPHQURIOQQMRRNNPPOJPQRRQMPQPOQRPQQLQRRMPQQNRLOTRGTQPOQ<RCPOPQOJPKRUQJPOPQQMOMQ]RWOQQNQFOKQRPER`S]QRPSSRPJPKPOQ[SVPOPQQUORQPRSQUP[MESRPcQRPQNRPPRXOVPJRTPfMQPPRQPKRaP=POQQP]QXOTQXOQQMPTQ -211,280,SNMOLPNQRPLQPQRPNPPQSP -102,284,POMOIPQR -179,328,FRWPSP -70,319,KPOPPQVP -72,302,RNMPMPQQ -74,304,NRPQQP -220,291,NOMQQP -76,312,OQQQ -204,278,OPPRRO 39,219,LQOROPPTTQPQNONPSRVROKSPMOPNOPNOPN 50,223,OOQONPPNMRORRQQOPQSP 43,222,POMPOQ 45,220,ROOPNPPQ 75,198,ILHRONMPJUPQNQSQVRROQQUOPOQNRQPQSOOPTO 131,141,QQVQNNPOLNMR -327,93,WOSNWMQOVNPOVNMOEORRPRMPMSNPHSNPOQQPOQMPMNKNRQPRQQ -330,86,NPPRQP 54,182,TQSOPQRPPRRQVMUQPNRONPPNOQKPNQMONQPNWINRLPLSRPLTOPNN -32,41,QQSOQRRPPNSQTMUQRNQKMJRJNPNPJPGLPVLSQRORQPQSOQRPOQPSOP -330,38,NPQNOLOROQQONPPRLSPQNQQNPOMRPRPQOQRQUNRQTK 123,-33,IONMQJNMSMROQQPKNPLTMQOSNNMPNQORMONSINPSNTPYKPPQMPOOOMIPLX@POQQPPSSRQOQQRQQNQOTTRRPUVWQZRUPTRSSPSNXOQRZQQQUOQQULVQTLPLROKJNGMLRNQCSL 45,-16,QRQOQRNRPRTPPRRNROQQQORRPVMQSUOQLPPTUPWNOQSVWPPONKOFJIPKNNLLOQORNOOONQLN -285,47,MPMLNJROQNPLRNXPRLXQOIRLNNRNQKOSMOOQPOJPPMRPPOMOPMQOQMNDORNPSTLRHOMULTJSOOLQOQKSQQQPPSSQSUNQQROSQQPSMSQRQOQRORQQRMORUTQSOPTSQPPORRSPWUQO 432,86,KRORQQLQNQNNMONQNONQOONPOOQNPNNPORMOORMQQSMQPSKPQUTSPVNPOSOQNOLPQRPQOPOPQQOQNNLQKMNNMOHRNONMOSOPMOKQNPOQMPQQNPMSNPJTNPNOHVOOPSORSPOSOQPRQQMROSKQOQOOOQOSJRSQOTLPPTQRSRSQQNRPRSUPYTPSQPPQQQNSQSMQXQSOPROPSWWNSQPTQRSPRRSQQMROWNSKOLQOYOVMRPPOUKeOROWNSQPOROWS[QTQRRTRNRRSVOTRUQTTXQTPPRKSMPNONPMPNQUWTOVRPQPQQRRRSRPRMQSR[QYNQOVFPNROVPTMRLVPWRQPQNNNNLMLKPMNQKONNOPONRONNOKOQNKQLMHKOQJMNNMQSPPRNPTSNSNPMMLNNNKPOMROTOPMSPRRRPTOSPOMOQKNPOMOQPLLPOTNRJTMPOLQNPRPULIMUPRNNORPPONPQOOOPNOPNOMKNPRNMOQPPMOQPOOPNMNQOOQPONNNOQNMFNNQPROOQMNPNNNPJNONQONOOSQRNQPONPNRPN 444,80,POLKNOMQPSRSVQ -282,-73,RPQRQQRNPLRNOOPMRMQJSPQOOLKMPOPNPMPOQNNOKHQMMJQNQLQOPLMLPMMMRIMNPOONPNONQKOOOOPNROPKRPPOMPSNNOPNOOQOOOPNOOPMONLMQKTPOMRNXPVOMPJNOLOOKRRQQORSOPLMNQQRUQKPONMQSQLOOSROTQPOQPPROQNPSOLOMQQRMQOQQPPRTMQQOQOOOQQPMQSQORQPPRONOSQQOPPRTOOROOMQRQOPQQPRMPPQNOPOOQSRPQSQQQQPNMRROMQPPTSPNQSSNQQRPRQQPSQOPROPRQJPQQNRQTRRNYRPRWRRSZOWRTOSS[Q[PQRW -275,-211,PHDPPQSQSONRQQPOOPRNUPLROQTQLPORQPOQSPQQ -295,-173,NPQVROPOOOQN -298,-197,PMNQQQOONPPQSSQP -279,-220,UPPORNNQMQPOOPNQ -295,-178,OPQMNQOQPQRQ -292,-214,SONNPROOMR -286,-216,RPOOMPOQ -298,-194,NOOSRQ -268,-221,LPOQQP -302,-195,PSQN -292,-179,OPPQRP -299,-207,QOOOOR -284,-219,ROPOLQ -297,-183,NPQQQQ -300,-201,NPQQQP -300,-195,MNQQ 96,78,PALOPONMPONNQNNNRPQLRNOOMOIJKNNMMPLNOQLOPQNSLTQRVPMSPTOSKUPSXZR_MTOVTR 97,35,PNRPRMTMQMRORMHQOOFOONHQOQMRLLPMLQMONKOQPRKWOUTVTQQOTRSPRSURUSQRSRQPSLPK -520,224,IRIXHUMOOOLOPQISQQHPPwhLMQRPNPVRPQROOOcTPODMMOQORPPQTRSPPOSRUQOOQPURNQQPSOUMROQQPQRQOPRQPNRPNOQOSQRQVP_M]OTOKOOOQO]PYQUNQPRONOUNNQQQQPMSQQUQSQIOOPLPRQXRROQOTNTPXOZPRPOQUNQQMQMQVQQORPOOSQOMSNMPROOQSPPQNRQQSPURNRPONPRROPSPOQJQKQPQRQNQPRTPPQOPTRVNQOPNVNMPOORPLOZOMOSNPOQOTTUNQONOPOSMTQRRQSTPOPQQMQPR]PQPNOVNMPSOKOULONHMMRNQOPSOQNLPNQKPQORPPOKMMPISIPWOSNXPLLMOKQQONPQOMODSQNUPOOSQSOQNMOMPQPMOQOMPQPNOQOMOMLPJROPNQRSPSKONYQZMSNXMPOQQTPWOPHSNOOTNQOOOSPROOQRRQNQQOQRRNVPQMSWRSRSRPTNRJTSSPQQOQROPORQPOQQPMPSSNRPQSQZNTRTOPNRPQPOORPQOVNRQONPNMPSPQOONRPONMPWPQNMORPRRPOQQPNVSQOPQRQPRQPOQRRRPOORPPOROOPRONORPSOMNTQMNSQRNPONPSPOOSOOOLPTNOPRPOOUOPOONSQQPOORQRNSQRNDMROOOYSOPPQSPQNOPQOSQSNPNNORPOOQPKMJOJLIOLQCPLOOMLPJLKQUNJKMPJLMOQOKOJKFOQNPOBLMQSRQTOWLRPQNPOROPNRCULOJQMOJRJQORNPPO+P+P+POQQPOPPROONQQPOQOONQORPQPOJPRQNPPQNOMRQQSQMPOOPQPRRQRONQQQMNONORQPPQOOQSNPMRRQQOQPNPPQQPNPNNMRQRRPLQTTOPON -346,284,WPPSKQSQTONQQQMPNQRQTOKQ[SUPTMQOLNSQNOQOOPQPSQQQRPSNOPPQUPLQTQYOQONORPSPLORPONRQSQNORPROPQQQUOROJNXQOOLOSPOORQTQVOQPNOKOUQOOQPTQRNHOSPWOIPNOUPOOKPZOOOPOSQONRQRPPOQQRPOOUOOPPOMPWPMNWQSOMPRNLQRNNPPOOPMPOPROPOOOMQPQONLSTRKOPQMPNROOPONQRNJQROQNTPOORNQQQOQQSOOORPOOOPSOQOPNMRRMNPPOHRMRQOLQRNYLPODRNQMPKRNQRPMQPQOOLSQPMPLQQOHOLPNQQRSQPQVOQNQQNQYQLSYTLTMQQQMONQQQIOPQSQMQQQLPRPMPORKQOORONPFPSONQ?PNQOQJOMQMRYPFRORQQPQRRVS[PLNMNSLTN -278,332,]PHOdPSOOPXO2LaQ=LKPROIOVPLOEQNOUPQOAPZOPO@PaOIOTONOGPONGOKQROMP`OQOOOFOOPQQNPKQQOIPOQPNLPKQOPMPLPPQPOLPPQ[RLQOQTQYMTQTQJOLPORUQMPQQMNMPQQJPSReQEPTPHSNPNPPR[PXNUORQDRjSHPWR@M;OOQQP]RFOHOJQbQ>ONPSQNPQQXPEPRPHQ`Q]PJQVQgMDSSPOQUONQQPYPKQZPVNRPIR]PVOMQSP -458,290,WRVOMNQPVRNQSPTOSLRPRQNQNSQQYOUJPN_LPOGPQOPORQSOPOIOJQKQNQMNJO?ONSEQMRgQHRAPLQ^RFPNPRQKPPQSQOQQQaRQN -268,181,MRPUJRIGOPOOCPURQRUSVQVUZTWPROOOQPPOLNMQMOTOTPNMRPOPRMRPPOQOUORQRPQOOORPEMNPKLMQPRQQWSPOTQIPSRNQPOKNOPOO -479,296,YQXMBMNNMPOMKPLNMQNRIQUTOPTSLR_QWO -368,325,UMVPPORPROOQPQSOOOTPONVPSOFNOPPQNOQOMPQPOOKQROFPMQTPJPNQRPLQ]QAPMQUQKPMQOQZPHPSPMRYOJQYQLQ -377,308,TOOOWQUOLPYOHPWNQPNOSPRQZOXQWPXPSNMOSPMPPOPOJPKPNRQOOOLP@PQQOPLOJQNPNPNSRQOPMRGPMQQPKQRPOQTP -433,304,RPOORQROQQUPPOONJOJP?NJQ_REOOQRQNPMNJPKQZRGPYQIPRQUPMPQQ[OWMXPPQMPQQMQVRQPPORO -222,206,NOQOLLPNRRSPMNTPPNSRPOTPMNRPOOTPMMQPRRPMQQPOOMNPPRMORRNQONPQOPNNNOPQSRLPQPPQOPLOKQMOOQTSLPURORRPOQUV -400,296,SOXPQPNOQPKNTPQOSPPOOOQNMPLPOPQOLOKTKPLRSQSOSPPQRPNQRPJQTPNQ -340,261,RQZMQNOOUPROMOJQPQNQNOKMMOOSJOTSPQRURPPO -373,297,]NILGPSOOONOLPOTOSTPOPPQ -462,309,MORPNOQPOOMPNONQQQNPNOPOOPMPQONONPORHOQQNPSQSPZSWPRQOPQP -391,306,QMNPRPQOMPQOOPPOGPOQQPNQVQBOSRSONQQQMPRQWNQPOPRQJQXPQQ -414,317,RPROSPROUPROOPPOSOLOLRJPGPOQQPTPQPNQSPGQPQ -509,203,WNSMUMQOOOKQNQRRMOMROPQQMQOQNPOQRPMPPQ -318,295,YOUNIPGOORNQPQ -390,279,YLKOHQLQPQRPRPPQQPPQQP -374,300,PONPFQSRSPUO -385,314,UPPOOPQOHOMQSQKQQPOQ -303,273,RPQNNNOPKPORRR -442,312,SPLORPPOLPLOLQPR -421,292,IRRQVPRO -244,184,QPOOQPQQOPRQRPMNMOORSSQQPM -439,315,QNGPJPRQ -247,196,KQJRWPTN -328,252,POLNMPOQRR -531,217,ROOOQPPQRQPNONNPNS -382,311,YPOOFPOQ -409,304,LOQQOPMPQPNQUPRP -255,186,VPQPNOPOMQKRRQPO -318,250,QNMOOPPR -473,302,KPSRUP -359,309,KPOQTPRP -418,309,LPNRRPTN -527,213,POOOSNOPLT -323,211,LQOPQQRP -395,320,POJQ -416,300,LQSQRO -416,306,TPNOLPPQ -514,212,OMPROPOQQQ -294,271,LPOQQPTP -316,225,OOPQNNQQNPRQQQ -455,311,KQSPSO -393,295,KQRPUP -312,254,RONONR -407,311,MPRQTO -317,275,OQQPSQQP -346,271,NQRQ -318,279,NPPOMQ -359,306,MQRPQP -335,263,RPMPNR -259,245,MQQQRO -308,277,NPQQRO -339,262,NRRO -316,304,MPSQQO -281,250,LRRO -519,213,MQRP 34,19,RUUTRPRNRRRURSSVRSRQQRNRORRPQNQMPLSMJPONQOUJLIQJUJQKIR>POPQTNRQPMQPRNP 430,59,PFLOPOMPRLNQMPONOPMPOSOOLZSSQPVQUNPQQQQPQO 400,81,NPNNLPOKOPUGQPNOPNOOPNTLOMRKLIPSRTOPOVOSPONTPWOPNSNMOPPQPOMMOQPOOPOQPRNNQVNWPONQQPQQOQNQPOOSPOOQPONTRPOSRPQQPWTPRTORSRPRSSSPQOPRQRQRROQMRPPMPMLLOLUPPMSOOMSOQNSQQOLM 122,-10,POQOPOMLNOOUOSSOQR 4,44,APPJNRKOLSQUSRQRPQQRSOSTRPPQVRSPPNQMSNOPPORORPPNRONNNP 112,168,JPNOQOOOMPMQJOOSNQQRRRMRRRQOPOZPTQVPROLK 460,20,OOPOONOQOQ -268,5,RNSQQOXVPQNPOTNSVOQNRSVQRROQSOPNQPQNONOKQNTNRQQPTRTOPQOQQQTPSNRQSPVXQORISNPNKKMJMPSPTRQMQOUQOMQRRRQPPQRRRPXNQNQQQOQOOOQPOLRSQPOOSQYNUQVLUKWOSHOKLJLMLINNORPOOMPGOHNNPKLJOLMOOMLPPQOOJPQONONONPMNJKOQOOQPOMQLOKLMKHLMPQSQSTPQNPOQPOOMNNMINNORRRMSITNPPQMSNOOPWWPQXUPSORNQQVNQMOOWGQQTNSRQNQSVOSMQQTHPPSORQPOUNQMPKSJQNRNSPVLOKMLOHPQVMNLPORMPQRLVQQPQRRPRQTYSSPR]OSOQPSSQPQNPPSVPPQQOSQQM -199,-1,UPOLNOOPOOMPORQQOPPS -207,-6,QSQP -199,1,POOPOPPQ 101,-71,TISNQNRPPNQNTOQNLNKLONMNNMNOHRLKOOLPPSMUP[TPP`XQRN 77,174,MNPNMRHWPRQPQOSQYOPMQOOPQO -278,-70,OQTTNPOSQQPRQRPRPSQRMVUPWTTQPJRMRNVOUMSPROQMPNOPQNPMXPOLSOQMMJRONOPRMRENNMNIPQKPOMORKQNQLLMPOVNSPSQQNRPT 367,111,OOROPOGONPNQPQUTVO 6,25,QPOSPXOTNRPQSSRPRROQSPQOQOPOQLMJOPPE -357,71,TSQNONPMMMOP 17,206,RPTOPNROPONOPNLQPRNOPQLQOQOPOQSRSO 127,208,MPOOONOQFPFRINQRNQSRNUUPSQQPOPQSSQPRRPRPSRTOQOTPROPNOOQOSNPORPRONNMQOOQO 356,88,PUOPORQRMRRRRPLSRQOQROQQQNRQPL[ONMMOPNPNQPRSQPRFNPPNMYNNNTOPQOPLONOQQQOOPRNMPRON 363,88,OPQQORQO -311,99,ONNRQPPR -311,97,QNOPOR 195,154,MQQSOQJMPRLRRQNRNQQQOPQQROTPNQQRSMRPSRTLSOMO 179,159,QPSOQNNP 38,189,PQQPROQQSPTQSOOSTRTOQRXOQMOONPQOONHNHQOQJOMQ 573,-48,OORNQJSPSMQJRNQMONQOPOZJQOOPRNRJQPPQROPQQKUMUIOKRLPNNENLMNLJPNNMOIHNKMNPQNLSPQNOOQQQJMKRMOLRMSPTMSQPLPQSNROLMPPQRPPSRSOTNKMONMPOOPNRQPORNSNQPRDTHOHNKPIMNM@OOOHMLPJSPSQORRPUMVOUNUOSMTQQPNQPOSPQQNROPRMURZPQQMRSXTTPUSRPWRTVPSSSRLPRQOPROQPQQOTQOPQROOPRQQQOOQRQPQQRROPRRORRQOTMONRRSOPQRNPRORSTPQQRQPRRQOTPQQPQMR]LSQPOQPQOPQQQRONLNPPLNNPOUMYKQOSNRPSTRWOUPSRQORRUQQQL 580,-163,UNXRPJPQOOPLOPORPONOOOMPQQMQOSQOPQMUPQ 522,-46,SQQONNNROQ 550,-143,RPNOLPSR 547,-55,QPPNMPQR 592,-159,QNOPOR 179,159,NQNQPSOPVQRNRNNOTNPNNPOR -230,-121,MIPLOMPNQNTNOMSOPNMKMNENJQRNNLPMMOIROOQKTOOQRQQMNOORMOSOLMPNNNPONPMONMPOSMTOPONOROILNLOPNQPOQONOONQNOPQORNJQHPNRQSLPOSPSQPSRQRPSQQQWRQOQNQSPPQNPPUNQQSQQOURWSRNWSSPSSTPTOQOTORSVOSQSRRRSRQORPQPSPRPQUSQVSSROUOQNQSUPWI^JQONMNLYOPQRPTRQUROQNPMHKPO -275,-219,PXROOOYKTOOO 96,-43,PGHPQBUKEOIQNQ>PLRKOPVSYUWPSNVORRSKYSQ^PRNQLRMWPQSQQSPPOUPPGRNPK 52,-19,NOPMOPOSRRRP 34,148,ONQKONMMPOSKSNRIOORMQFNMSJUORM>EIKFNPSJSNQPQ(jPUTSYSRRURPSSPPQWPQRMSPVNQYTTRXQWQSOTQRPQPSO 77,167,PRRRSNPLRMOPPNNPQONPMSQOPV 266,149,TPROTQQOQRSQPQSRQOPOQOPLXSQOUPMPQONOJPLOONQMNMPNLPOPRMMOONPNOOMPMOQOLPOOOKGOJPIQTTPSLPOWRQNQPQRQOQQQQSSPQORPQQPQVRQTSPQQ 308,140,OSQOSP";
  const QDAO = [[112.33, 16.83], [112.73, 16.67], [111.6, 16.45], [111.2, 15.78], [112.35, 16.95], [111.92, 8.64], [114.33, 11.43], [114.29, 11.05], [114.37, 10.38], [113.83, 9.9], [112.9, 8.9], [114.1, 10.7], [115.5, 9.9]];
  let _land; const land = () => _land || (_land = LAND.split(' ').map(s => { const m = /^(-?\d+),(-?\d+),/.exec(s); let x = +m[1], y = +m[2]; const P = [[x / 4, y / 4]], f = i => { let c = s.charCodeAt(i); if (c > 92) c--; return c - 35 - 45; }; for (let i = m[0].length; i < s.length; i += 2) { x += f(i); y += f(i + 1); P.push([x / 4, y / 4]); } return P; }));

  /* ================= skull ================= */
  def('dauLau', (o) => {
    const K = new Kit(), L = o.lod, h = L ? .1 : .0365;
    const cran = (x0, y, z) => {
      const x = abs(x0); let d = ell(x, y - .33, z + .14, .69, .7, .83);
      d = smin(d, ell(x, y - .22, z + .42, .63, .6, .56), .2); d = smin(d, ell(x, y - .37, z - .24, .56, .57, .55), .4);
      d = smax(d, -(y + .3 + z * .1), .22);                                    // flat base
      d = smin(d, ell(x - .24, y - .5, z - .55, .2, .16, .16), .3);          // frontal bosses
      d = smax(d, -ell(x - .83, y - .04, z - .46, .25, .4, .32), .16);         // temples pinched behind the eyes
      // upper jaw
      let m = ell(x, y + .36, z - .46, .36, .34, .36); m = smin(m, ell(x, y + .56, z - .4, .335, .15, .42), .1); m = smin(m, smax(hypot(x / .335, (z - .36) / .44) * .36 - .375, smax(y + .42, -(y + .655), .05), .07), .08); m = smax(m, -(y + .668), .035);
      d = smin(d, m, .14);
      // cheekbones and arches
      let c = cone(x, y, z, .43, -.27, .66, .58, -.17, .5, .105, .1); c = smin(c, cone(x, y, z, .58, -.17, .5, .59, .08, .53, .09, .065), .08); c = smin(c, cone(x, y, z, .58, -.19, .48, .71, -.2, .2, .075, .046), .06); c = smin(c, cone(x, y, z, .71, -.2, .2, .7, -.17, -.06, .046, .05), .05); c = smin(c, cone(x, y, z, .34, -.4, .58, .5, -.27, .58, .1, .09), .1);
      d = smin(d, c, .07);
      // brow ridge, nose bridge
      let b = cone(x, y, z, .1, .17, .82, .38, .235, .775, .075, .07); b = smin(b, cone(x, y, z, .38, .235, .775, .585, .09, .58, .07, .06), .06); b = smin(b, cone(x, y, z, 0, .16, .8, 0, -.14, .96, .085, .05), .07); b = smin(b, cone(x, y, z, .05, .02, .84, .17, -.34, .74, .07, .09), .07);
      d = smin(d, b, .075);
      // mastoids, rear line
      d = smin(d, cone(x, y, z, .57, -.12, -.2, .53, -.44, -.14, .13, .06), .1); d = smin(d, ell(x, y + .02, z + .93, .12, .06, .08), .12);
      // orbits: rounded square funnels turned outwards
      { const ox = x - .315, oy = y + .0 + ox * .18, oz = z - .8, px = ox * .96 - oz * .28, pz = oz * .96 + ox * .28, s = 1 + clamp(pz, -.5, .2) * .85, q = pow(pow(abs(px) / .212, 2.7) + pow(abs(oy) / .188, 2.7), 1 / 2.7) / s; let e = (q - 1) * .18 * s; e = smax(e, -pz - .5, .1); d = smax(d, -e, .035); }
      // nose: pear-shaped opening with a thin septum
      { let n = ell(x - .062, y + .34, z - .86, .078, .1, .34); n = smin(n, ell(x, y + .2, z - .86, .062, .15, .34), .06); let s = max(abs(x0 + .006 + sin(y * 9) * .006) - .012, z - .72 - (y + .3) * .25); d = min(smax(d, -n, .025), smax(s, abs(y + .28) - .16, .02)); d = smin(d, cone(x, y, z, 0, -.455, .8, 0, -.445, .9, .035, .012), .03); }
      d = smax(d, -sph(x - .7, y + .13, z + .13, .045), .03);                  // ear holes
      d = smax(d, -ell(x, y + .66, z - .36, .2, .13, .26), .04);               // palate
      d = smax(d, -sph(x - .17, y + .17 - .0, z - .99, .02), .02);
      const r = abs(d) < .1 ? noise(x0 * 5, y * 5, z * 5) * .008 + noise(x0 * 17, y * 17, z * 17) * .0025 : 0;
      // roots of the teeth press through the bone
      if (abs(d) < .1 && y < -.44 && y > -.72 && z > .3) return d + r - .011 * max(0, sin(atan2(x, z - .36) * 19 + 1.57)) * sst(-.44, -.56, y);
      return d + r;
    };
    const jaw = (x0, y, z) => {
      const x = abs(x0), az = z - .36, t = atan2(x, az), rr = hypot(x / .335, az / .43);
      let d = smax(abs(rr - 1) * .36 - .075, smax(abs(y + .915) - .125, -(z - .2), .1), .05);      // tooth-bearing arch
      d = smin(d, cone(x, y, z, .3, -.97, .55, .53, -.84, .08, .085, .085), .1);
      d = smin(d, cone(x, y, z, .03, -1.06, .8, .17, -1.07, .74, .085, .07), .08); d = smin(d, ell(x, y + 1.01, z - .83, .1, .1, .06), .07);
      { const k = (y + .84) / .6, cz = .03 - k * .07, w = .17 - k * .02; let r = smax(hypot(max(0, abs(z - cz) - w + .05), x - .53 - k * .05) - .05, abs(y + .54) - .32, .05); r = smax(r, -ell(x - .56, y + .2, z - .03, .3, .13, .095), .04); d = smin(d, r, .08); }
      d = smin(d, ell(x - .585, y + .235, z + .1, .09, .055, .055), .05); d = smin(d, cone(x, y, z, .53, -.4, .15, .55, -.21, .17, .045, .018), .05);
      d = smax(d, -sph(x - .24, y + .97, z - .8, .02), .02);
      if (abs(d) < .1) { d += noise(x0 * 6, y * 6, z * 6) * .007; if (z > .3 && y > -1) d -= .01 * max(0, sin(t * 20 + 1.57)) * sst(-1, -.9, y); }
      return d;
    };
    const bone = C('#d8c6a0'), pale = C('#efe5cd'), dark = C('#3a2413'), brown = C('#8d6a3e'), mB = Mt('xuong', { rough: .5, vc: 1, bump: .55 });
    const col = (f, r) => (x, y, z, nx, ny, nz) => { const a = open(f, x, y, z, nx, ny, nz, r || .22), n = fbm(x * 3.1, y * 3.1, z * 3.1, 3); let c = cmix(bone, pale, clamp(.55 + n * 1.1 + ny * .25, 0, 1)); c = cmix(c, brown, clamp(.55 - a * .75 + noise(x * 9, y * 9, z * 9) * .12 + max(0, -y - .2) * .12, 0, .8)); const X = abs(x), od = hypot((X - .33) / .25, (y + .0) / .23), nd = hypot(x / .16, (y + .29) / .2); const k = y > -.3 && od < 1 ? sst(.62, .36, z) : 0, q = nd < 1 ? sst(.74, .5, z) : 0; c = cmix(dark, c, sst(.08, .62, a)); return cmix(c, [.012, .007, .004], max(k, q) * .96); };
    K.add(carve(cran, [-.86, -.78, -1.1], [.86, 1.12, 1.06], h, { color: col(cran), uv: 1.2, lip: 1.5 }), mB, 'so');
    const open2 = .0; K.add(carve(jaw, [-.74, -1.22, -.24], [.74, -.1, .98], h * (L ? 1 : .95), { color: col(jaw, .16), uv: 1.2, lip: 1.5 }), mB, 'ham', m4(0, -.02, 0, .035 + open2));
    // teeth
    const mT = Mt('su', { rough: .3, vc: 1, clearcoat: .5 }), W = [.094, .078, .086, .077, .079, .108, .102], HT = [.175, .16, .18, .145, .13, .115, .1];
    for (const up of [1, 0]) for (const sd of [1, -1]) {
      let t = 0; const A = up ? .335 : .315, B = up ? .445 : .425; for (let i = 0; i < (L ? 5 : 7); i++) {
        const w = W[i] * (up ? 1 : i < 2 ? .78 : .97), hh = HT[i] * (up ? 1 : .95), dp = i > 4 ? .11 : i > 2 ? .095 : .07, st = (t0) => w / hypot(A * cos(t0), B * sin(t0)), tm = t + st(t) / 2; t += st(tm) * .985;
        const x = sin(tm) * A, z = cos(tm) * B + .36, ya = atan2(sin(tm) * B, cos(tm) * A) * .97;
        const g = warp(rbox(w * .97, hh, dp, min(w, dp) * .33, L ? 1 : 2), (a, b, c) => { const k = (b / hh + .5), top = up ? k : 1 - k, s = 1 - .32 * top * top, e = top < .5 ? 1 - .55 * (1 - top * 2) * (i < 3 ? 1 : .15) : 1; return [a * s * (i === 2 && top < .4 ? .55 + top * 1.1 : 1), b - (i > 2 && top < .2 ? abs(abs(a) - w * .2) * -.25 : 0) * (up ? 1 : -1), c * s * e + (1 - top) * .006]; });
        paint(g, (a, b) => { const k = b / hh + .5, top = up ? k : 1 - k; return cmix(C('#f2ead6'), C('#a98750'), clamp(top * 1.15 - .35 + (i * .03), 0, .85)); });
        const y = up ? -.675 - hh * .28 : -.845 + hh * .22; append0(g, sd * x, y, z, sd * ya, up ? .06 : -.05, up ? 'so' : 'ham', up);
      }
    }
    function append0(g, x, y, z, ry, rx, part, up) { const m = m4(x, y, z, rx, ry, 0); K.add(g, mT, part, up ? m : m4(0, -.02, 0, .035).multiply(m)); }
    if (!L) { // sutures
      const mS = Mt('xuong', { color: '#4a3018', rough: .9, wear: 0 }), sq = (i, s) => noise(i * .9, s, 1) * .022 + (i % 2 ? .012 : -.012);
      const cor = []; for (let i = 0; i <= 90; i++) { const a = -1.25 + 2.5 * i / 90, zz = .12 - abs(a) * .1 + sq(i, 3); cor.push([sin(a) * 1.3, .2 + cos(a) * 1.3, zz]); }
      K.add(seam(cran, cor, p => { const l = hypot(p[0], p[1] - .2); return [-p[0] / l, -(p[1] - .2) / l, 0]; }, .012, .0015), mS, 'so');
      const sag = []; for (let i = 0; i <= 70; i++) { const a = -.1 + 1.75 * i / 70; sag.push([sq(i, 7), .3 + cos(a) * 1.4, .1 - sin(a) * 1.5]); } K.add(seam(cran, sag, p => { const l = hypot(p[1] - .3, p[2] + .1); return [0, -(p[1] - .3) / l, -(p[2] + .1) / l]; }, .012, .0015), mS, 'so');
      for (const s of [1, -1]) { const te = []; for (let i = 0; i <= 50; i++) { const a = -.35 + 2.9 * i / 50; te.push([s * 1.1, .12 + sin(a) * .34 + sq(i, 11) * .6, -.16 + cos(a) * .42]); } K.add(seam(cran, te, [-s, 0, 0], .01, .0015), mS, 'so'); }
    }
    return K.done({ hero: { yaw: .55, pitch: .06 }, split: ['so', 'ham'] });
  });

  /* ================= brain =================
     The folds are a real reaction-diffusion labyrinth grown on the surface, then pushed into it. */
  function folds(g, rnd, mask, o) {
    const n = g.p.length / 3, nb = new Int32Array(n * 8).fill(-1), cnt = new Uint8Array(n), I = g.i;
    const link = (a, b) => { const c = cnt[a]; for (let k = 0; k < c; k++) if (nb[a * 8 + k] === b) return; if (c < 8) { nb[a * 8 + c] = b; cnt[a]++; } };
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; link(a, b); link(b, c); link(c, a); link(b, a); link(c, b); link(a, c); }
    let u = new Float32Array(n), v = new Float32Array(n), w = new Float32Array(n); for (let i = 0; i < n; i++) u[i] = noise(g.p[i * 3] * 6 + 9 * rnd.k, g.p[i * 3 + 1] * 6, g.p[i * 3 + 2] * 6) + mask[i];
    const blur = (src, dst) => { for (let i = 0; i < n; i++) { let s = 0; const c = cnt[i], b = i * 8; for (let k = 0; k < c; k++) s += src[nb[b + k]]; dst[i] = src[i] * .25 + s / c * .75; } };
    for (let it = 0; it < o.it; it++) { blur(u, v); blur(v, w); let t = v; v = w; w = t; const near = Float32Array.from(v); for (let k = 0; k < o.far; k++) { blur(v, w); t = v; v = w; w = t; } for (let i = 0; i < n; i++) u[i] = Math.tanh((near[i] - v[i]) * 5 + o.bias + mask[i]); }
    blur(u, v); blur(v, u); blur(u, v); blur(v, u); return { u, n, blur };
  }
  def('nao', (o, rnd) => {
    const K = new Kit(), L = o.lod, h = L ? .1 : .0262;
    const shape = (x, y, z) => { // one hemisphere, x>0
      let d = ell(x - .29, y - .05, z - .02, .42, .57, .88); d = smin(d, ell(x - .27, y - .02, z - .45, .35, .42, .45), .12); d = smin(d, ell(x - .28, y - .08, z + .42, .37, .46, .47), .1);
      d = smax(d, -(y + .25 + abs(z) * .03), .18); let t = ell(x - .42, y + .28, z - .17, .25, .2, .5); t = smin(t, ell(x - .4, y + .24, z + .25, .26, .19, .36), .15);
      d = smin(d, t, .035); return smax(d, -(x - .012), .07);
    };
    const A = o.mau ? C(o.mau) : C('#d07f76'), hi = cmix(A, [1, .86, .74], .38), lo = cmix(A, C('#33060a'), .93), mat = Mt('sap', { rough: .3, vc: 1, bump: .5, clearcoat: .55, clearcoatRoughness: .22 });
    const base = carve(shape, [-.05, -.62, -1.02], [.84, .74, 1.02], h, {}), n = base.p.length / 3;
    for (const sd of [1, -1]) {
      const g = { p: base.p.slice(), n: base.n.slice(), u: base.u, i: base.i, c: null }, m = new Float32Array(n), P = g.p, N = g.n;
      for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], s = (y + .13 + (z - .2) * .3) / .035, c = (z - .1 - (y - .1) * .42 + noise(x * 5, y * 5, sd * 3) * .05) / .03; m[i] = -2.4 * exp(-s * s) * sst(-.3, -.05, z) * sst(.22, .4, x) - 2 * exp(-c * c) * sst(0, .15, y) * sst(.05, .12, x); }
      const col = new Array(n * 3); rnd.k = sd + (o.seed || 1) * .37;
      if (!L) {
        const f = folds(g, rnd, m, { it: 14, far: 7, bias: .24 }), u = f.u;
        for (let i = 0; i < n; i++) { const q = sst(-1, .12, u[i]), top = clamp(u[i], 0, 1), d = (q - 1) * .09 + top * (2 - top) * .022; for (let k = 0; k < 3; k++) P[i * 3 + k] += N[i * 3 + k] * d; const e = clamp(q + noise(P[i * 3] * 5, P[i * 3 + 1] * 5, P[i * 3 + 2] * 5) * .12, 0, 1), c = cmix(lo, cmix(A, hi, e * e), sst(.2, .95, e)); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
        renormal(g);
      } else for (let i = 0; i < n; i++) { const c = cmix(lo, hi, clamp(.75 + noise(P[i * 3] * 9, P[i * 3 + 1] * 9, P[i * 3 + 2] * 9), 0, 1)); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
      g.c = col; K.add(g, mat, sd > 0 ? 'phai' : 'trai', new T.Matrix4().makeScale(sd, 1, 1));
    }
    const stem = (x, y, z) => { let d = cone(x, y, z, 0, -.25, -.1, 0, -.52, -.2, .17, .135); d = smin(d, ell(x, y + .42, z + .08, .2, .15, .15), .06); d = smin(d, cone(x, y, z, 0, -.5, -.2, 0, -.86, -.32, .1, .075), .08); return smax(d, -(y + .84), .03); };
    const leaf = (x, y, z) => { const q = (y + .41) + (z + .5) * .3 + abs(x) * abs(x) * .3; return pow(abs(sin(q * 46)), .7); };
    const cer = (x, y, z) => { const ax = abs(x); let d = ell(ax - .22, y + .43, z + .53, .32, .21, .29); d = smin(d, ell(x, y + .44, z + .55, .14, .17, .24), .04); if (abs(d) < .1) d += .022 * (1 - leaf(x, y, z)); return d; };
    K.add(carve(cer, [-.6, -.7, -.88], [.6, -.14, -.2], h * (L ? 1 : .9), { color: (x, y, z) => cmix(lo, cmix(A, C('#c79a80'), .5), .25 + .75 * sst(.1, .8, leaf(x, y, z))), lip: 1.8, steps: 3 }), mat, 'phai');
    K.add(carve(stem, [-.3, -.95, -.5], [.3, -.1, .16], h * 1.7, { color: () => cmix(A, C('#e8c9a8'), .5) }), mat, 'phai');
    return K.done({ hero: { yaw: 1.05, pitch: .3 }, split: ['trai', 'phai'] });
  });

  // small things used by several objects
  const capsule = (r, l, a, b) => { const P = [[0, -l / 2 - r]]; for (let i = 1; i <= b; i++) P.push([sin(PI / 2 * i / b) * r, -l / 2 - cos(PI / 2 * i / b) * r]); for (let i = 0; i < b; i++) P.push([cos(PI / 2 * i / b) * r, l / 2 + sin(PI / 2 * i / b) * r]); P.push([0, l / 2 + r]); return lathe(P, a, { crease: 2 }); };
  // rounded plate through rings of an outline f(angle) -> [x,z]; thickness t, n rings, centred on y=0
  function plate(out, t, n, e) { const R = [], r = e || t / 2, lv = []; for (let i = 1; i <= n; i++) lv.push([i / n, -t / 2, 0]); for (let i = 1; i < 6; i++) { const a = -PI / 2 + PI * i / 6; lv.push([1, sin(a) * t / 2, cos(a) * r]); } for (let i = n; i >= 1; i--) lv.push([i / n, t / 2, 0]); for (const [k, y, d] of lv) R.push(out.map(p => { const l = hypot(p[0], p[1]); return [p[0] * k * (1 + d / l), y, p[1] * k * (1 + d / l)]; })); return loft(R, { cap0: 1, cap1: 1, flip: 0 }); }

  /* ================= burger ================= */
  def('burger', (o, rnd) => {
    const K = new Kit(), L = o.lod, sg = L ? 18 : 72;
    const crust = C('#b5601c'), deep = C('#7a3209'), pale = C('#f2d193'), crumb = C('#f6dfae');
    const mBun = Mt('banhmi', { vc: 1, rough: .33, bump: .7, clearcoat: .35, clearcoatRoughness: .3 }), mCrumb = Mt('banhmi', { color: '#f0cf96', color2: '#d79a4e', rough: .8, clearcoat: 0, bump: 1.6 });
    const bun = (P, top) => { const g = lathe(fillet(P, L ? 2 : 7), sg, { crease: .9, mod: (a, r, y) => r * (1 + .02 * sin(a * 2 + 1) + .012 * noise(cos(a) * 3, y * 3 + top * 7, sin(a) * 3)) }); return paint(g, (x, y, z, nx, ny, nz) => { const n = fbm(x * 2.2, y * 2.2 + top * 5, z * 2.2, 3); if (top) { const h = clamp((y - .02) / .6, 0, 1); return cmix(cmix(pale, crust, sst(.06, .36, h + n * .12)), deep, sst(.5, 1.15, h + n * .55)); } return cmix(cmix(pale, crust, sst(.3, .02, y + n * .05)), deep, clamp(n * .35, 0, .3)); }); };
    K.add(bun([[0, 0], [.95, 0, .16], [1.04, .2, .1], [1.0, .3, .03], [0, .3]], 0), mBun, 'duoi');
    // patties: coarse ground meat
    const patty = (s) => { const f = (x, y, z) => { const a = atan2(x, z), r = hypot(x, z), R = 1.0 + .035 * noise(cos(a) * 2 + s, 3, sin(a) * 2); let d = hypot(max(0, r - R + .12), max(0, abs(y) - .015)) - .12; if (abs(d) < .12) d -= .035 * noise(x * 8 + s, y * 8, z * 8) + .022 * abs(noise(x * 17, y * 17 + s, z * 17)) - .006; return d; }; return carve(f, [-1.2, -.24, -1.2], [1.2, .24, 1.2], L ? .17 : .06, { lip: 1.7, color: (x, y, z, nx, ny, nz) => { const a = open(f, x, y, z, nx, ny, nz, .09), n = noise(x * 9, y * 9, z * 9); return cmix(C('#1c0a04'), cmix(C('#5a2612'), C('#8d4522'), clamp(.4 + n * .7, 0, 1)), sst(.2, .9, a)); } }); };
    const mPat = Mt('thit', { vc: 1, rough: .36, bump: .45, scale: 2.1, clearcoat: .5, clearcoatRoughness: .25 });
    // cheese: a square plate that falls over the edge of what is under it
    const cheese = (ry, s) => { const q = []; for (let i = 0; i < 48; i++) { const a = TAU * i / 48, c = cos(a), d = sin(a), k = pow(pow(abs(c), 7) + pow(abs(d), 7), -1 / 7) * 1.0; q.push([c * k, d * k]); } const g = plate(q, .05, L ? 5 : 13, .025), R0 = .985; return place(warp(g, (x, y, z) => { const r = hypot(x, z), e = r - R0; if (e <= 0) return [x, y + .01 * noise(x * 3, s, z * 3), z]; const rho = .11, am = 1.45, an = min(e / rho, am), rr = R0 + rho * sin(an) + max(0, e - rho * am) * cos(am), yy = -rho * (1 - cos(an)) - max(0, e - rho * am) * sin(am) * 1.1, k = (rr + sin(an) * y) / r; return [x * k, yy + cos(an) * y, z * k]; }), 0, 0, 0, 0, ry); };
    const mChe = Mt('phomai', { color: '#ffab1a', rough: .27, clearcoat: .5, clearcoatRoughness: .2, bump: .35 });
    // lettuce: ruffled rings
    const leafy = (y, R, s, am) => sheet(L ? 40 : 180, L ? 2 : 6, (u, v) => { const a = -u * TAU, k = v * v, w = sin(a * 9 + s) * .6 + sin(a * 17 + s * 2.3) * .45 + sin(a * 31 + s) * .22, r = .62 + (R - .62) * v + k * (.05 * sin(a * 5 + s) + .035 * cos(a * 23 + s)); return [sin(a) * r, y - k * .09 + k * am * w + .012 * noise(u * 90, v * 6, s), cos(a) * r]; });
    const mLet = Mt('rau', { vc: 1, side: 'hai', rough: .32, bump: .9 }), lc = (x, y, z) => { const r = hypot(x, z); return cmix(C('#c3e070'), C('#2f7a0e'), sst(.93, 1.22, r + noise(x * 7, y * 7, z * 7) * .08 + .03 * abs(sin(atan2(x, z) * 24)))); };
    K.add(paint(leafy(.37, 1.2, 1.3, .07), lc), mLet, 'duoi');
    K.add(patty(3), mPat, 'duoi', m4(0, .52, 0)); K.add(cheese(.62, 1), mChe, 'duoi', m4(0, .715, 0)); K.add(patty(8), mPat, 'duoi', m4(.02, .87, .01, .01, 2)); K.add(cheese(-.02, 2), mChe, 'duoi', m4(.02, 1.065, 0));
    // tomato, onion, pickles
    const tom = L ? cyl(.52, .1, 14, .03) : lathe(fillet([[0, 0], [.52, 0, .035], [.535, .05, .03], [.52, .1, .035], [0, .1]], 3), 40), mTo = Mt('nhuabong', { color: '#c81e10', rough: .18, bump: .3 });
    for (let i = 0; i < 4; i++) { const a = .5 + i * TAU / 4; K.add(tom, mTo, 'tren', m4(sin(a) * .56, 1.09 + (i % 2) * .02, cos(a) * .56, .05 * (i % 2 ? 1 : -1), i, .05)); }
    if (!L) { const on = lathe(ring(8, a => [.5 + cos(a) * .035, sin(a) * .045]).concat([[.535, 0]]), 48, { crease: 2 }), mOn = Mt('sap', { color: '#efe2ee', rough: .2, clearcoat: .6 }); for (let i = 0; i < 4; i++) { const a = 1.2 + i * TAU / 4; K.add(on, mOn, 'tren', m4(sin(a) * .55, 1.225 + i * .012, cos(a) * .55, .06 * cos(a), 0, -.06 * sin(a), 1 - .1 * (i % 2))); }
      const pk = lathe(fillet([[0, 0], [.24, 0, .02], [.24, .055, .02], [0, .055]], 2), 48, { mod: (a, r) => r * (1 + (r > .2 ? .035 * sin(a * 12) : 0)) }), mPk = Mt('nhuabong', { color: '#6d8a1e', rough: .25 }); for (let i = 0; i < 6; i++) { const a = .15 + i * TAU / 6; K.add(pk, mPk, 'tren', m4(sin(a) * .86, .0 + 1.1, cos(a) * .86, .14 * cos(a), i, -.14 * sin(a))); }
      // sauce with slow drips
      const dr = []; for (let i = 0; i < 9; i++) dr.push([i * TAU / 9 + rnd() * .5, .01 + rnd() * .07, .03 + rnd() * .02]); const sc = (x, y, z) => { const a = atan2(x, z), r = hypot(x, z), R = 1.0 + .07 * noise(cos(a) * 4, 1, sin(a) * 4); let d = hypot(max(0, abs(r - R + .12) - .12), (y - 1.262) * 1.2) - .038; for (const q of dr) { const X = sin(q[0]) * (R + .012), Z = cos(q[0]) * (R + .012); d = smin(d, cone(x, y, z, X, 1.25, Z, X * 1.012, 1.24 - q[1], Z * 1.012, q[2] * .75, q[2]), .05); } return d; };
      K.add(carve(sc, [-1.2, 1.04, -1.2], [1.2, 1.36, 1.2], .042, { lip: 1.6 }), Mt('nhuabong', { color: '#a81c08', rough: .12 }), 'tren'); }
    K.add(paint(leafy(1.325, 1.2, 4.1, .06), lc), mLet, 'tren');
    // top bun and sesame
    const P = [[0, 0], [1.0, 0, .05], [1.05, .06]]; for (let i = 1; i <= (L ? 6 : 18); i++) { const a = PI / 2 * i / (L ? 6 : 18); P.push([pow(cos(a), .8) * 1.07 * (i === (L ? 6 : 18) ? 0 : 1), .1 + pow(sin(a), 1.12) * .58]); } const tb = bun(P, 1); K.add(tb, mBun, 'tren', m4(0, 1.36, 0)); K.add(lathe([[0, -.003], [.96, -.003], [.99, .006]], sg), mCrumb, 'tren', m4(0, 1.358, 0));
    const seed = warp(ball(1, L ? 5 : 8, L ? 4 : 6), (x, y, z) => { const k = 1 - .42 * y; return [x * .027 * k, y * .05, z * .017 * k]; }), mSe = Mt('sap', { vc: 1, rough: .35 }), pts = []; let tries = 0;
    while (pts.length < (L ? 24 : 150) && tries++ < 6000) { const i = (rnd() * tb.p.length / 3 | 0) * 3, y = tb.p[i + 1]; if (y < .26 || rnd() > hypot(tb.p[i], tb.p[i + 2]) * 1.3) continue; const p = [tb.p[i], y, tb.p[i + 2]]; if (pts.some(q => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 < (L ? .05 : .0085))) continue; pts.push(p); const n = V(tb.n[i], tb.n[i + 1], tb.n[i + 2]), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), rnd() * TAU)); const c = cmix(C('#f4e3b6'), C('#d9ab62'), rnd() * .8); K.add(paint(seed, c), mSe, 'tren', new T.Matrix4().compose(V(p[0], p[1] + 1.36, p[2]).addScaledVector(n, .008), q, V(1, 1, 1))); }
    return K.done({ hero: { yaw: .3, pitch: .12 }, split: ['tren', 'duoi'] });
  });

  /* ================= coffee to go ================= */
  def('tachcafe', (o, rnd) => {
    const K = new Kit(), L = o.lod, sg = L ? 20 : 80, H = 2.15, r0 = .56, r1 = .8, R = y => mix(r0, r1, y / H), bs = L ? 1 : 4;
    const mCup = Mt('giay', { color: '#f4f0e8', rough: .5, bump: .35 }), mLid = Mt('nhuabong', { color: o.mau || '#1b1a1c', rough: .28, clearcoat: .35, clearcoatRoughness: .2 });
    K.add(lathe(fillet([[0, .06], [r0 - .05, .06], [r0 - .04, 0], [r0, 0, .012], [r1, H, .01], [r1 - .03, H]], bs), sg, { crease: .5 }), mCup, 'coc');
    const ro = []; for (let i = 0; i <= 10; i++) ro.push([r1 + .012 + cos(TAU * i / 10) * .032, H + sin(TAU * i / 10) * .032]); K.add(lathe(ro, sg, { crease: 2 }), mCup, 'coc');
    // kraft sleeve: shallow vertical flutes, glued seam, printed bean
    const y0 = .62, y1 = 1.52, kr = (k) => lathe([[R(y0) + .012, y0], [R(y0) + .045, y0], [R(y1) + .045, y1], [R(y1) + .012, y1]], L ? 20 : 240, { crease: .5, uv01: 1, mod: (a, r, y) => r + (L ? 0 : .0045 * sin(a * 60)) });
    const sl = tex('bia-coc', 1024, 512, (g, w, h) => {
      g.fillStyle = '#b98a58'; g.fillRect(0, 0, w, h); const r = Bia.rng('kraft'); for (let i = 0; i < 5200; i++) { g.globalAlpha = .05 + r() * .12; g.fillStyle = r() < .6 ? '#7d5428' : '#e0b987'; g.fillRect(r() * w, r() * h, 2 + r() * 14, 1); } g.globalAlpha = .9;
      g.fillStyle = g.strokeStyle = '#3b2414'; for (const cx of [256, 768]) { g.save(); g.translate(cx, 250); g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 112, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 98, 0, 7); g.stroke(); g.rotate(.5); g.beginPath(); g.ellipse(0, 0, 44, 68, 0, 0, 7); g.fill(); g.strokeStyle = '#b98a58'; g.lineWidth = 8; g.beginPath(); g.moveTo(4, -70); g.bezierCurveTo(-26, -24, 26, 24, -4, 70); g.stroke(); g.strokeStyle = '#3b2414'; g.restore(); }
      g.globalAlpha = .55; g.fillRect(0, 26, w, 5); g.fillRect(0, h - 31, w, 5);
    });
    K.add(kr(), Mt('bia', { map: sl, rough: .85, bump: .6 }), 'coc', m4(0, 0, 0, 0, PI / 2));
    // lid: skirt with grooves, raised drinking rim, sunken top, sip hole
    const lp = fillet([[r1 - .01, -.1], [r1 + .05, -.1, .01], [r1 + .06, -.03, .02], [r1 + .045, -.01, .008], [r1 + .06, .012, .012], [r1 + .045, .05, .02], [r1 - .035, .075, .03], [r1 - .07, .27, .035], [r1 - .125, .275, .03], [r1 - .16, .13, .04], [.08, .15, .03], [.06, .165], [0, .165]], bs);
    K.add(lathe(lp, sg, { crease: .55 }), mLid, 'nap', m4(0, H, 0));
    if (!L) { const hole = ring(20, a => [cos(a) * .085, sin(a) * .03]); K.add(slab(hole, .012, .004), Mt('nhuamo', { color: '#050505' }), 'nap', m4(0, H + .276, r1 - .098, -PI / 2)); K.add(torus(.045, .008, 24, 6), mLid, 'nap', m4(-.3, H + .155, -.2)); K.add(cyl(.016, .006, 12), Mt('nhuamo', { color: '#050505' }), 'nap', m4(.33, H + .146, -.24));
      for (let i = 0; i < 40; i++) { const a = TAU * i / 40; K.add(rbox(.02, .07, .014, .006), mLid, 'nap', m4(sin(a) * (r1 + .054), H - .062, cos(a) * (r1 + .054), 0, a)); } }
    // beans
    const bean = (() => { const f = (x, y, z) => { let d = ell(x, y, z, .105, .07, .15); d = smax(d, -(y + .012), .03); return smax(d, -(hypot(x - .016 * sin(z * 24), (y + .012) * .8) - .014), .012); }; return carve((x, y, z) => f(x, -y, z), [-.13, -.1, -.17], [.13, .1, .17], L ? .06 : .017, {}); })(), mBe = Mt('go', { color: '#4a2411', color2: '#24100a', rough: .3, clearcoat: .5, clearcoatRoughness: .3, bump: .4 });
    const at = [[.98, .2, .2, 0], [.72, .62, 1.9, .2], [1.16, .5, .9, .1], [-.95, .42, 2.5, 0], [-.7, .74, .4, .3], [.34, .92, 1.2, 0], [1.02, -.2, 2.2, .1]]; at.forEach((p, i) => K.add(bean, mBe, 'coc', m4(p[0], .062 + (i === 1 ? .0 : 0), p[1], i % 3 === 1 ? 2.9 : p[3], p[2], i % 3 ? .1 : -.1)));
    return K.done({ hero: { yaw: .25, pitch: .2 }, split: ['nap', 'coc'] });
  });

  /* ================= bottle ================= */
  def('chai', (o, rnd) => {
    const K = new Kit(), L = o.lod, sg = L ? 20 : 72, bs = L ? 2 : 8, col = o.mau || '#3f9a58';
    const P = fillet([[0, .05], [.3, .03, .1], [.36, 0, .03], [.42, 0, .05], [.45, .1, .1], [.45, 1.5, .3], [.34, 1.92, .5], [.17, 2.3, .6], [.15, 2.86, .1], [.172, 2.88, .02], [.172, 2.96, .02], [.15, 2.98, .02], [.15, 3.08]], bs);
    const glass = Mt('kinhmau', { color: col, rough: .04, thickness: .1, attenuationDistance: 1.1 }); K.add(lathe(P, sg, { crease: .8 }), glass, 'chai');
    const In = fillet([[0, .11], [.37, .1, .07], [.405, .2, .1], [.405, 1.5, .3], [.3, 1.92, .5], [.13, 2.3, .5], [.118, 2.44], [0, 2.44]], bs); K.add(paint(lathe(In, sg, { crease: .8 }), (x, y, z, nx, ny, nz) => cmix(C('#7a2c04'), C('#e89a1e'), clamp(.2 + .5 * sst(0, 2.4, y) + .3 * abs(nx), 0, 1))), Mt('nhuabong', { vc: 1, rough: .1, emissive: '#3a1400', glow: .5 }), 'chai');
    const R0 = .456, lab = tex('nhan-chai', 1024, 512, (g, w, h) => { g.fillStyle = '#efe6d0'; g.fillRect(0, 0, w, h); const r = Bia.rng('nc'); for (let i = 0; i < 1500; i++) { g.globalAlpha = r() * .07; g.fillStyle = '#6a4a20'; g.fillRect(r() * w, r() * h, r() * 30, 1.5); } g.globalAlpha = 1; g.strokeStyle = '#7d1d18'; g.fillStyle = '#7d1d18'; g.lineWidth = 10; g.strokeRect(20, 20, w - 40, h - 40); g.lineWidth = 3; g.strokeRect(38, 38, w - 76, h - 76); g.save(); g.translate(w / 2, h / 2 - 20); for (let i = 0; i < 24; i++) { g.rotate(TAU / 24); g.beginPath(); g.moveTo(-7, -72); g.lineTo(0, -126); g.lineTo(7, -72); g.fill(); } g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); g.restore(); g.fillRect(190, h - 112, w - 380, 12); g.fillRect(290, h - 84, w - 580, 7); for (const s of [0, 1]) for (let i = 0; i < 5; i++) g.fillRect(s ? w - 270 : 90, 150 + i * 34, 180 - i * 14, 8); });
    K.add(lathe([[R0, .42], [R0, 1.22]], 48, { arc: 2.5, start: -1.25, uv01: 1 }), Mt('giay', { map: lab, side: 'hai', rough: .65 }), 'chai');
    K.add(lathe([[.158, 2.36], [.158, 2.72]], 40, { uv01: 1 }), Mt('vang', { color: '#c9a04a', rough: .32, side: 'hai' }), 'chai');
    // crown cap with flutes
    K.add(lathe(fillet([[.14, 2.99], [.196, 2.985], [.19, 3.03, .02], [.172, 3.115, .03], [.02, 3.14, .02], [0, 3.14]], bs), L ? 21 : 168, { crease: .9, mod: (a, r, y) => r + (y < 3.08 && r > .15 ? .011 * cos(a * 21) * (3.09 - y) / .1 : 0) }), Mt('sonxuoc', { color: '#a81f1a', rough: .3 }), 'nap');
    if (!L) { // cold drops that gather and run
      const d = warp(ball(1, 7, 4), (x, y, z) => [x, y * 1.12 - .1 * (1 - z * z), z * .55]), mD = Mt('kinh', { color: '#eafff2', transmission: 0, opacity: .34, rough: .02, clearcoat: 1, castShadow: 0 });
      const prof = y => { let r = .45; for (let i = 1; i < P.length; i++) if (P[i - 1][1] <= y && P[i][1] >= y && P[i][0] > .1) { const t = (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1); r = mix(P[i - 1][0], P[i][0], t); } return r; };
      for (let i = 0; i < 420; i++) { const a = rnd() * TAU, y = .1 + rnd() * 2.1; const aa = a > PI ? a - TAU : a; if (abs(aa) < 1.3 && y > .38 && y < 1.26) continue; const s = .006 + rnd() * rnd() * rnd() * .03, r = prof(y), sl = atan2(prof(y - .02) - prof(y + .02), .04); K.add(d, mD, 'chai', new T.Matrix4().makeRotationY(a).multiply(m4(0, y, r, -sl, 0, 0, s, s * (1 + rnd()), s))); }
    }
    return K.done({ hero: { yaw: .25, pitch: .1 }, split: ['nap', 'chai'] });
  });

  /* ================= medicine ================= */
  def('thuoc', (o, rnd) => {
    const K = new Kit(), L = o.lod, sg = L ? 24 : 72, bs = L ? 2 : 4, H = 1.72, R = .62;
    K.add(lathe(fillet([[0, .04], [R - .1, .04, .03], [R - .06, 0, .02], [R, 0, .06], [R, H - .12, .1], [R - .1, H, .06], [R - .1, H + .3], [R - .16, H + .3], [R - .16, H, .05], [R - .055, H - .14, .08], [R - .055, .1, .08], [0, .1]], bs), sg, { crease: .6 }), Mt('kinhmau', { color: o.mau || '#ff8a1e', rough: .07, thickness: .05, attenuationDistance: 2.2 }), 'lo');
    // cap with grip ribs
    const cr = (a, r, y) => r + (r > R - .01 && y > .07 && y < .42 && !L ? .012 * pow(.5 + .5 * cos(a * 44), .6) : 0);
    K.add(lathe(fillet([[R - .07, 0], [R + .02, 0, .02], [R + .035, .05, .01], [R + .005, .065, .01], [R + .005, .25], [R + .005, .43, .02], [R - .05, .5, .05], [R - .13, .5, .02], [R - .15, .475, .01], [0, .475]], L ? 1 : 3), L ? 24 : 264, { crease: .55, mod: cr }), Mt('nhua', { color: '#f1f1ee', rough: .34 }), 'nap', m4(0, H - .02, 0));
    if (!L) K.add(torus(.3, .012, 48, 6), Mt('nhua', { color: '#f1f1ee', rough: .34 }), 'nap', m4(0, H + .455, 0));
    const lab = tex('nhan-thuoc', 1024, 560, (g, w, h) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4261d'; g.fillRect(0, 0, w, 84); g.fillStyle = '#f5c518'; g.fillRect(0, h - 56, w, 56); g.save(); g.translate(150, 0); g.scale(.72, 1); g.fillStyle = '#fff'; g.font = '800 52px Arial,sans-serif'; g.fillText('THUỐC KÊ ĐƠN', 44, 61); g.save(); g.translate(w - 90, 42); g.fillRect(-9, -28, 18, 56); g.fillRect(-28, -9, 56, 18); g.restore(); g.fillStyle = '#16181c'; g.font = '800 88px Arial,sans-serif'; g.fillText('500 mg', 42, 200); g.font = '600 32px Arial,sans-serif'; g.fillText('60 viên nén', 46, 254); g.fillStyle = '#8b9097'; for (let i = 0; i < 6; i++) g.fillRect(46, 292 + i * 30, [520, 560, 430, 540, 500, 260][i], 9); g.fillStyle = '#111'; const r = Bia.rng('mv'); let x = 660; while (x < 960) { const q = 2 + (r() * 4 | 0) * 2; g.fillRect(x, 286, q, 170); x += q + 3 + (r() * 3 | 0) * 2; } g.fillStyle = '#16181c'; g.font = '700 34px Arial,sans-serif'; g.fillText('ĐỂ XA TẦM TAY TRẺ EM', 46, h - 16); g.restore(); });
    K.add(lathe([[R + .006, .3], [R + .006, 1.38]], 64, { arc: 2.9, start: -1.3, uv01: 1 }), Mt('giay', { map: lab, side: 'hai', rough: .42, bump: .2 }), 'lo');
    // pills: filling and spilled
    const tab = lathe(fillet([[0, -.055], [.1, -.045, .05], [.135, -.03, .01], [.135, .03, .01], [.1, .045, .05], [0, .055]], L ? 1 : 2), L ? 8 : 18, { crease: .6 }), mTa = Mt('su', { color: '#f6f3ec', rough: .45, clearcoat: .15 });
    const half = (top) => { const g = capsule(.085, .2, L ? 6 : 16, L ? 2 : 4), b = G(); return g; }, cap2 = paint(half(), (x, y) => y > .012 ? C('#c81e1e') : C('#f4f1ea')), mCa = Mt('nhuabong', { vc: 1, rough: .14 }), band = lathe([[.088, -.1], [.0895, -.095], [.0895, .0], [.088, .005]], 20);
    const pill = (m, kind, p) => { if (kind) { K.add(cap2, mCa, p, m); } else { K.add(tab, mTa, p, m); if (!L) K.add(rbox(.2, .006, .012, .002), Mt('nhua', { color: '#b9b3a6' }), p, m.clone().multiply(m4(0, .0545, 0))); } };
    for (let i = 0; i < (L ? 6 : 52); i++) { const y = .2 + i / 52 * (L ? 8 : 1) * 1.15, a = i * 2.4, r = (i % 5 ? .43 : .2); pill(m4(sin(a) * r, y, cos(a) * r, rnd() * 3, rnd() * 3, rnd() * 3), i % 3 === 0, 'lo'); }
    const sp = [[.95, .55, 1, .4], [1.25, .2, 0, 1], [.72, .95, 0, 2], [1.2, .85, 1, 1.9], [.25, 1.0, 1, 2.9], [1.5, .58, 0, .2], [-.9, .62, 1, 1.1], [.98, -.15, 0, 0], [-.5, .98, 0, 0]]; for (const q of sp) pill(q[2] ? m4(q[0], .085, q[1], 0, q[3], PI / 2) : m4(q[0], .056, q[1], 0, q[3], 0), q[2], 'lo'); pill(m4(.86, .15, .9, .1, .4, .55), 0, 'lo');
    return K.done({ hero: { yaw: .15, pitch: .22 }, split: ['nap', 'lo'] });
  });

  /* ================= balloon ================= */
  def('bongbay', (o) => {
    const K = new Kit(), L = o.lod, sg = L ? 24 : 96, P = [];
    const N = L ? 14 : 60; for (let i = 0; i <= N; i++) { const t = i / N, y = mix(-1.34, 1.045, .5 - .5 * cos(PI * pow(t, .96))); { const u = (y + .0) / (y > 0 ? 1.045 : 1.36); P.push([y > 0 ? 1.0 * pow(max(0, 1 - pow(u, 2.15)), .5) : mix(.055, 1.0, pow(max(0, cos(u * PI / 2)), 1.05 - .12 * u)), y]); }; }
    const mB = Mt('bongbay', { color: o.mau || '#d8101f', rough: .1 }); K.add(lathe(P, sg, { crease: 2, mod: (a, r, y) => r * (1 + .008 * sin(a * 2 + y) + (y < -1 ? .1 * sst(-1.05, -1.34, y) * cos(a * 9) : 0)) }), mB, 'bong');
    K.add(torus(.062, .036, L ? 12 : 30, L ? 6 : 12), mB, 'bong', m4(0, -1.365, 0, .1));
    K.add(lathe([[.045, -1.38], [.07, -1.43], [.13, -1.5], [.165, -1.56], [.172, -1.575], [.16, -1.58], [.1, -1.5], [.03, -1.43]].reverse(), L ? 14 : 54, { crease: 2, mod: (a, r, y) => r * (1 + (-1.4 - y) * .9 * cos(a * 5 + 1)) }), Object.assign(mB), 'bong');
    const st = []; for (let i = 0; i <= 26; i++) { const t = i / 26, r = .02 + .13 * sst(.1, .5, t) * (1 - t * .3); st.push([sin(t * 15) * r, -1.38 - t * 1.25, cos(t * 15) * r - .02]); } K.add(tube(st, .0075, L ? 24 : 150, L ? 3 : 6), Mt('vai', { color: '#ece6da', rough: .6 }), 'day'); K.add(torus(.064, .011, 18, 6), Mt('vai', { color: '#ece6da', rough: .6 }), 'day', m4(0, -1.395, 0));
    return K.done({ hero: { yaw: .4, pitch: .04 } });
  });

  /* ================= oil drum ================= */
  def('dau', (o, rnd) => {
    const K = new Kit(), L = o.lod, sg = L ? 24 : 128, H = 2.7, R = .9, bs = L ? 1 : 4, hoop = y => [[R, y - .09], [R + .012, y - .07, .02], [R + .055, y, .035], [R + .012, y + .07, .02], [R, y + .09]];
    const P = fillet([[0, .05], [R - .06, .05, .02], [R - .045, 0, .01], [R + .03, 0, .02], [R + .03, .06, .02], [R, .085, .02], ...[.24, .31, .38].flatMap(y => [[R, y - .03], [R + .014, y, .03], [R, y + .03]]), ...hoop(.95), ...hoop(1.75), ...[2.32, 2.39, 2.46].flatMap(y => [[R, y - .03], [R + .014, y, .03], [R, y + .03]]), [R, H - .085, .02], [R + .03, H - .06, .02], [R + .03, H, .02], [R - .045, H, .012], [R - .06, H - .07, .02], ...(L ? [] : [.72, .6, .48, .36, .24, .12].map(r => [r, H - .07])), [0, H - .07]], bs);
    const dent = (a, r, y) => { const q = (A, Y, w, h, d) => { let t = a - A; t = atan2(sin(t), cos(t)); return -d * exp(-(t * t) / (w * w) - (y - Y) ** 2 / (h * h)); }; return r < R - .07 ? r : r + q(.75, 1.38, .2, .22, .07) + q(-.5, .6, .3, .14, .035) + q(2.4, 2.1, .4, .3, .06) + q(-1.5, 1.4, .25, .3, .06) + .004 * noise(cos(a) * 2, y * 2, sin(a) * 2); };
    const g = lathe(P, sg, { crease: .7, mod: L ? null : dent }), paintC = C(o.mau || '#123a66'), rust = C('#5d2b12'), steel = C('#8c8f92');
    paint(g, (x, y, z, nx, ny, nz) => { const n = fbm(x * 4, y * 4, z * 4, 4), e = max(sst(.2, .0, y), sst(H - .2, H, y), sst(.035, .055, hypot(x, z) - R) * .8), top = ny > .8 && y > 2 ? .35 : 0; const r = sst(.42, .6, e * .62 + n * .8 + top); return cmix(cmix(paintC, [paintC[0] * .5, paintC[1] * .5, paintC[2] * .5], clamp(n + .2, 0, 1)), cmix(rust, C('#2c1409'), clamp(.5 + 2 * noise(x * 14, y * 14, z * 14), 0, 1)), r); });
    K.add(g, Mt('sonmo', { vc: 1, rough: .36, metal: .25, clearcoat: .35, clearcoatRoughness: .3, bump: .9 }), 'thung');
    const lab = tex('nhan-dau', 1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); const r = Bia.rng('dau'); c.fillStyle = '#e9e4d6'; c.fillRect(0, 130, w, 250); c.save(); c.translate(w / 2, h / 2); c.rotate(PI / 4); c.fillStyle = '#e8b60f'; c.fillRect(-150, -150, 300, 300); c.strokeStyle = '#141414'; c.lineWidth = 12; c.strokeRect(-130, -130, 260, 260); c.restore(); c.fillStyle = '#141414'; c.beginPath(); c.moveTo(w / 2, h / 2 - 118); c.bezierCurveTo(w / 2 + 30, h / 2 - 60, w / 2 + 74, h / 2 - 10, w / 2 + 74, h / 2 + 34); c.arc(w / 2, h / 2 + 34, 74, 0, PI); c.bezierCurveTo(w / 2 - 74, h / 2 - 10, w / 2 - 30, h / 2 - 60, w / 2, h / 2 - 118); c.fill(); c.font = '900 96px Arial,sans-serif'; c.textAlign = 'center'; c.fillText('DẦU', 190, 290); c.fillText('THÔ', 834, 290); c.font = '700 26px Arial,sans-serif'; c.fillText('200 L  /  55 GAL', 190, 340); c.fillText('UN 1267  ·  3', 834, 340); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { c.globalAlpha = r() * .9; const x = r() * w, y = r() * h, s = r() * r() * 16; c.beginPath(); c.ellipse(x, y, s * 1.6, s * .7, r() * 3, 0, 7); c.fill(); } c.lineWidth = 2; for (let i = 0; i < 50; i++) { c.globalAlpha = .8; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + r() * 120 - 60, y + r() * 40 - 20); c.stroke(); } });
    const lg = lathe([[R + .004, 1.06], [R + .004, 1.64]], 64, { arc: 1.9, start: -.95, uv01: 1, mod: L ? null : (a, r, y) => dent(a, r, y) + .004 }); K.add(lg, Mt('sonmo', { map: lab, transparent: true, alphaTest: .35, rough: .5, side: 'hai', bump: .5 }), 'thung');
    const mS = Mt('thepxuoc', {}); K.add(cyl(.13, .05, L ? 12 : 28, .012), mS, 'thung', m4(0, H - .075, .56)); K.add(cyl(.065, .05, 20, .01), mS, 'thung', m4(0, H - .075, -.6)); if (!L) { K.add(rbox(.2, .05, .035, .01, 2), mS, 'thung', m4(0, H - .02, .56, 0, .5)); for (let i = 0; i < 8; i++) K.add(rbox(.02, .03, .02, .004), mS, 'thung', m4(sin(i * TAU / 8) * .135, H - .05, .56 + cos(i * TAU / 8) * .135, 0, i * TAU / 8)); }
    // crude oil running down and spreading on the floor
    const runs = [[.0, 2.75, .12], [.21, 1.5, .075], [-.19, 1.0, .07], [-.34, 1.75, .05], [.36, .7, .05]];
    const oil = (x, y, z) => { const a = atan2(x, z), r = hypot(x, z), R1 = dent(a, R, y) + .012 + (y > H - .09 && y < H + .01 || y < .07 ? .025 : 0) + (abs(y - .95) < .09 ? .055 * pow(1 - abs(y - .95) / .09, .7) : 0) + (abs(y - 1.75) < .09 ? .055 * pow(1 - abs(y - 1.75) / .09, .7) : 0); let d = 9; for (const q of runs) { const w = q[2] * (1 + .25 * sin(y * 5 + q[0] * 9)), t = (a - q[0]) * R, yb = H - q[1]; const e = hypot(t, max(0, yb - y)) - w * (y < yb + .12 ? 1.25 : 1); d = smin(d, e, .06); } d = max(d, y - H - .012); let s = smax(d, abs(r - R1) - .034, .04); s = smax(s, -(r - R + .03), .01); const tp = smax(hypot(x - .02, (z - .78) * .9) - .24 - .03 * sin(a * 9), abs(y - H + .03) - .045, .03); s = smin(s, smax(tp, r - R - .045, .02), .03);
      if (y < .2) { const pr = hypot(x - .12, z - 1.0) - .5 - .09 * sin(atan2(x - .12, z - 1) * 3 + 1) - .05 * sin(atan2(x - .12, z - 1) * 7); s = smin(s, smax(pr, abs(y) - .035, .05), .06); } return s; };
    if (!L) K.add(carve(oil, [-.7, -.06, .3], [.85, H + .1, 1.75], .042, { lip: 2.2, steps: 3 }), Mt('kinhden', { color: '#060504', rough: .05 }), 'thung');
    return K.done({ hero: { yaw: .35, pitch: .26 } });
  });

  const rrect = (w, h, r, n) => fillet([[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]], n || 6, true);
  const moved = (P, x, y) => P.map(p => [p[0] + x, p[1] + y]);

  /* ================= laptop ================= */
  def('maytinh', (o) => {
    const K = new Kit(), L = o.lod, W = 3.1, D = 2.12, n = L ? 2 : 7, alu = Mt('nhom', { color: o.mau || '#d3d6da', rough: .38, wear: .25, bump: .6 }), dark = Mt('nhuamo', { color: '#0b0c0e', rough: .55 }), flat = -PI / 2;
    // base: upper deck with real wells for keys and touchpad, lower shell
    const kw = [2.72, .98], kc = [0, .3], tp = [1.02, .62], tc = [0, -.62];
    const well = moved(rrect(kw[0], kw[1], .04, 3), kc[0], kc[1]).reverse(), well2 = moved(rrect(tp[0], tp[1], .045, 4), tc[0], tc[1]).reverse();
    K.add(slab(rrect(W, D, .16, n), .055, .008, { holes: L ? [] : [well, well2], bs: L ? 1 : 2 }), alu, 'than', m4(0, .1275, 0, flat));
    K.add(slab(rrect(W, D, .16, n), .07, .03, { bs: L ? 1 : 3 }), alu, 'than', m4(0, .066, 0, flat)); K.add(slab(rrect(W - .012, D - .012, .155, n), .03, .002, { bs: 1 }), Mt('nhuamo', { color: '#26282c' }), 'than', m4(0, .1, 0, flat));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add(cyl(.07, .035, L ? 8 : 20, .01), dark, 'than', m4(sx * 1.35, 0, sz * .85));
    if (!L) {
      K.add(slab(rrect(tp[0] - .012, tp[1] - .012, .04, 5), .03, .005), Mt('nhom', { color: '#c3c6cb', rough: .24, metal: .8, wear: .2, bump: .3 }), 'than', m4(tc[0], .1365, -tc[1], flat));
      K.add(slab(rrect(kw[0], kw[1], .04, 3), .01, .001, { bs: 1 }), dark, 'than', m4(kc[0], .119, -kc[1], flat));
      // keys
      const rows = [['esc,1', ...'123456789012'.split('').map((c, i) => 'F' + (i + 1) + ',1'), '⏻,1'], ['`,1', ...'1234567890-='.split('').map(c => c + ',1'), '⌫,1.5'], ['⇥,1.5', ...'QWERTYUIOP[]'.split('').map(c => c + ',1'), '\\,1'], ['⇪,1.75', ...'ASDFGHJKL;\''.split('').map(c => c + ',1'), '⏎,1.75'], ['⇧,2.25', ...'ZXCVBNM'.split('').map(c => c + ',1'), '<,1', '>,1', '/,1', '⇧,2.25'], ['fn,1', 'ctrl,1', '⌥,1', '⌘,1.25', ' ,5', '⌘,1.25', '⌥,1', '◀,1', '▼,1', '▶,1']];
      const hs_ = [.095, .165, .165, .165, .165, .165], U = 2.66 / 14.5; let z = -kc[1] - .98 / 2 + .022; const leg = [], cap = Mt('nhuamo', { color: '#141518', rough: .52, bump: .25 });
      rows.forEach((r, j) => { const tot = r.reduce((s, k) => s + +k.slice(k.lastIndexOf(',') + 1), 0), u = 2.66 / tot; let x = -1.33; const hh = (.98 - .04 - 6 * .0) * hs_[j] / .92; for (const k of r) { const c = k.lastIndexOf(','), w = +k.slice(c + 1) * u; K.add(rbox(w - .018, .034, hh - .018, .011, 1), cap, 'than', m4(x + w / 2, .139, z + hh / 2)); leg.push([x + w / 2, z + hh / 2, k.slice(0, c), hh]); x += w; } z += hh; });
      const lt = tex('phim', 1536, 560, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f5fa'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const k of leg) { g.font = '600 ' + (k[2].length > 1 ? 18 : j0(k[3])) + 'px Arial,sans-serif'; g.fillText(k[2], (k[0] / 2.72 + .5) * w, ((k[1] + kc[1]) / .98 + .5) * h); } function j0(hh) { return hh < .12 ? 24 : 38; } });
      K.add(quad(2.72, .98), Mt('nhua', { map: lt, transparent: true, rough: .5, emissive: '#dfe8ff', emissiveMap: lt, glow: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 'than', m4(0, .1572, -kc[1], flat));
      // speaker holes, ports, lip for the thumb
      const sp = tex('loa', 128, 1024, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#050505'; for (let y = 0; y < 64; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(8 + x * 16, 8 + y * 16, 4.2, 0, 7); g.fill(); } }); for (const s of [-1, 1]) K.add(quad(.11, .94), Mt('nhua', { map: sp, transparent: true, rough: .9, depthWrite: false }), 'than', m4(s * 1.455, .1556, -kc[1], flat));
      for (const s of [-1, 1]) for (const q of s < 0 ? [[-.72, .1], [-.55, .1], [-.3, .05]] : [[-.72, .17], [-.5, .05]]) K.add(rbox(.02, .034, q[1], .016, 2), dark, 'than', m4(s * (W / 2 - .008), .098, q[0]));
      K.add(slab(rrect(.56, .05, .024, 5), .02, .003), Mt('nhuamo', { color: '#3a3c40' }), 'than', m4(0, .146, D / 2 - .004, flat));
    }
    // hinge and lid, opened to 108 degrees
    const th = -.31, hz = -D / 2 + .05, hy = .15, M = m4(0, hy, hz, th), put = (g, m, x, y, z, rx) => K.add(g, m, 'nap', M.clone().multiply(m4(x, y, z, rx || 0))), HH = 2.02;
    for (const s of L ? [0] : [-1, 1]) K.add(place(cyl(.045, L ? 2.2 : .5, L ? 8 : 20, .006), L ? 1.1 : .25, 0, 0, 0, 0, PI / 2), Mt('thepden', {}), 'nap', m4(s * 1.0, hy + .0, hz));
    put(slab(rrect(W, HH, .16, n), .058, .02, { bs: L ? 1 : 3 }), alu, 0, HH / 2 + .04, -.01); put(slab(rrect(W - .05, HH - .05, .14, n), .012, .003, { bs: 1 }), Mt('kinhden', { rough: .12 }), 0, HH / 2 + .04, .0195);
    const scr = tex('man-laptop', 1280, 800, (g, w, h) => {
      const r = Bia.rng('lap'), bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0b1020'); bg.addColorStop(1, '#090a12'); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#141a2c'; g.fillRect(0, 0, w, 46); g.fillRect(0, 46, 74, h); ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(30 + i * 30, 23, 8, 0, 7); g.fill(); }); g.fillStyle = '#1d2640'; g.fillRect(240, 8, 360, 38);
      for (let i = 0; i < 6; i++) { g.fillStyle = i ? '#33405f' : '#4da3ff'; g.beginPath(); g.roundRect(22, 74 + i * 62, 30, 30, 7); g.fill(); }
      const pal = ['#ff7ab8', '#6fc1ff', '#9be38a', '#ffd479', '#b9c4dc', '#b9c4dc', '#b39bff']; let ind = 0; for (let y = 78, k = 1; y < h - 30; y += 27, k++) { g.fillStyle = '#3b4766'; g.fillRect(96, y, 18, 8); ind = clamp(ind + (r() * 3 | 0) - 1, 0, 4); let x = 140 + ind * 30; if (r() < .1) continue; const m = 1 + r() * 5; for (let i = 0; i < m && x < 640; i++) { const q = 22 + r() * 92; g.fillStyle = pal[r() * 7 | 0]; g.beginPath(); g.roundRect(x, y - 3, q, 13, 5); g.fill(); x += q + 13; } }
      g.fillStyle = '#0f1526'; g.fillRect(700, 46, 580, h); g.fillStyle = '#e9f0ff'; g.font = '800 62px Arial,sans-serif'; g.fillText('+128,6%', 740, 138); g.fillStyle = '#3ddc97'; g.font = '700 25px Arial,sans-serif'; g.fillText('▲ 24h', 742, 178); const P = []; let v = 470; for (let i = 0; i <= 60; i++) { v = 480 - 210 * pow(i / 60, 1.8) + (r() - .5) * 46; P.push([740 + i * 8.4, v]); } g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = '#3ddc97'; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); g.lineTo(1244, 520); g.lineTo(740, 520); const q = g.createLinearGradient(0, 240, 0, 520); q.addColorStop(0, '#3ddc9788'); q.addColorStop(1, '#3ddc9700'); g.fillStyle = q; g.fill(); for (let i = 0; i < 18; i++) { const H = 40 + r() * 140; g.fillStyle = i === 13 ? '#ffb02e' : '#4da3ff'; g.globalAlpha = .9; g.fillRect(742 + i * 28, 740 - H, 18, H); } g.globalAlpha = 1;
    });
    const sc = quad(W - .17, HH - .2); put(sc, Mt('manhinh', { map: scr, emissiveMap: scr, glow: 1.15, color: '#000000' }), 0, HH / 2 + .055, .0262); if (!L) { put(cyl(.012, .003, 14, .0005), Mt('kinhden', { color: '#16324a' }), 0, HH - .005, .026, PI / 2); put(slab(rrect(.5, .012, .005, 2), .004, .001), dark, 0, .075, .026); }
    return K.done({ hero: { yaw: -.5, pitch: .3 }, split: ['nap', 'than'] });
  });

  /* ================= robot head ================= */
  def('robot', (o) => {
    const K = new Kit(), L = o.lod, h = L ? .1 : .034, glow = o.mau || '#37c8ff';
    const core = (x, y, z) => { x = abs(x); let d = ell(x, y - .42, z + .1, .74, .74, .86); d = smin(d, ell(x, y + .1, z - .16, .6, .68, .66), .25); d = smin(d, ell(x, y + .56, z - .3, .36, .24, .46), .2); return smax(d, -(y + .78), .1); };
    // visor opening: wide above, closing to the chin
    const vis = (x, y) => { x = abs(x); const w = .57 - .1 * sst(.1, -.45, y); return pow(pow(x / w, 3.4) + pow(abs(y - .16) / .47, 3.4), 1 / 3.4); };
    const shell = (x, y, z) => { let d = core(x, y, z); if (d > .12) return d; if (z > .1) { const v = (vis(x, y) - 1) * .46; d = smax(d, -max(v, -d - .07), .035); } return d; };
    const white = Mt('son', { color: '#e9ebee', rough: .3, metal: 0, clearcoat: 1, clearcoatRoughness: .08, vc: 1 }), black = Mt('kinhden', { rough: .05 }), gun = Mt('thepden', { rough: .34 }), steel = Mt('thep', { rough: .25 }), em = Mt('den', { emissive: glow, glow: 7 });
    K.add(carve(shell, [-.86, -.86, -1.04], [.86, 1.24, .96], h, { lip: 1.5, steps: 3, color: (x, y, z, a, b, c) => { const q = open(shell, x, y, z, a, b, c, .08); return cmix(C('#1a1c20'), [1, 1, 1], sst(.25, .75, q)); } }), white, 'so');
    const inner = (x, y, z) => core(x, y, z) + .038; K.add(carve((x, y, z) => smax(inner(x, y, z), -(z - .05), .02), [-.66, -.42, 0], [.66, .76, .9], h * 1.5, {}), black, 'so');
    // eyes: lit rings on the visor with a lens inside
    for (const s of [1, -1]) { const ey = ring(L ? 14 : 48, a => [s * .245 + cos(a) * .125, .2 + sin(a) * .125, 2]), e2 = ring(L ? 8 : 28, a => [s * .245 + cos(a) * .05, .2 + sin(a) * .05, 2]); K.add(seam(inner, ey, [0, 0, -1], .034, .012, { closed: 1, round: 1, rev: 0 }), em, 'so'); K.add(patch(inner, e2, [0, 0, -1], { lift: .012, rings: 2 }), em, 'so'); if (!L) { const e3 = ring(48, a => [s * .245 + cos(a) * .165, .2 + sin(a) * .165, 2]); K.add(seam(inner, e3, [0, 0, -1], .01, .004, { closed: 1 }), gun, 'so'); } }
    if (!L) {
      // shut lines, visor rim, jaw vents
      const ink = Mt('nhuamo', { color: '#07080a', rough: .7 }), cs = []; for (let i = 0; i <= 60; i++) { const a = -2.35 + 4.7 * i / 60; cs.push([sin(a) * 1.4, .25 + cos(a) * 1.4, -.24 + cos(a) * .1]); } const rad = p => { const l = hypot(p[0], p[1] - .25); return [-p[0] / l, -(p[1] - .25) / l, 0]; }; K.add(seam(core, cs, rad, .016, .0022), ink, 'so');
      const rim = ring(110, a => { const c = cos(a), d = sin(a), y = .16 + d * .47 * pow(pow(abs(c), 3.4) + pow(abs(d), 3.4), -1 / 3.4), w = .57 - .1 * sst(.1, -.45, y); return [c * w * 1.0 * pow(pow(abs(c), 3.4) + pow(abs(d), 3.4), -1 / 3.4), y, 1.6]; }); K.add(seam(core, rim, [0, 0, -1], .04, .016, { closed: 1, round: 1 }), gun, 'so');
      for (const s of [1, -1]) { const jl = []; for (let i = 0; i <= 30; i++) { const a = .12 + 1.5 * i / 30; jl.push([s * sin(a) * 1.5, -.3 - .1 * cos(a), .05 + cos(a) * 1.5]); } K.add(seam(core, jl, p => { const l = hypot(p[0], p[2]); return [-p[0] / l, 0, -p[2] / l]; }, .014, .0022), ink, 'so'); }
      for (const q of [-.46, -.53, -.6]) { const v = []; for (let i = 0; i <= 14; i++) v.push([(i / 7 - 1) * (.2 + (q + .46) * .5), q, 2]); K.add(seam(core, v, [0, 0, -1], t => .034 * pow(max(.001, 1 - pow(abs(t * 2 - 1), 6)), .5), .003), ink, 'so'); }
      const ln = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * 2 - 1; ln.push([t * .3, -.17 - .05 * (.2 - .2 * t * t), 2]); } K.add(seam(inner, ln, [0, 0, -1], .012, .005), em, 'so');
      // raised crest along the top
      const cr = []; for (let i = 0; i <= 44; i++) { const a = -.72 + 2.35 * i / 44; cr.push([0, .42 + cos(a) * 1.6, -.1 - sin(a) * 1.6]); } const dirc = p => { const l = hypot(p[1] - .42, p[2] + .1); return [0, -(p[1] - .42) / l, -(p[2] + .1) / l]; }; K.add(seam(core, cr, dirc, t => .17 * sst(0, .12, t) * sst(1, .9, t) + .01, .022), gun, 'so'); K.add(seam(core, cr.slice(3, -6), dirc, .035, .03), em, 'so');
      for (const s of [1, -1]) for (const q of [[.5, .78, 1], [.4, -.47, 1]]) { const p = drop(core, s * q[0] * 3, q[1] + (q[1] - .3) * 1, .9, -s * .74, -(q[1] - .3) * .5, -.45, 9); if (p) { const N = grad(core, p[0], p[1], p[2]); K.add(cyl(.026, .012, 18, .004), steel, 'so', aim(V(...p), V(p[0] + N[0], p[1] + N[1], p[2] + N[2]))); } }
    }
    // ear drums
    for (const s of [1, -1]) { const E = (g, m, d) => K.add(g, m, 'so', m4(s * (.64 + d), .16, -.1, 0, 0, -s * PI / 2)), n = L ? 16 : 56; E(cyl(.33, .12, n, .03), gun, 0); E(lathe(fillet([[0, .0], [.27, 0], [.27, .1, .035], [.2, .12, .01], [.185, .07, .01], [0, .07]], L ? 1 : 4), n), white, .11); if (!L) { E(torus(.155, .014, 48, 8), em, .186); E(cyl(.105, .05, 40, .012), steel, .17); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; K.add(cyl(.016, .012, 10, .003), steel, 'so', m4(s * .224 + s * .532, .16 + sin(a) * .235, -.1 + cos(a) * .235, 0, 0, -s * PI / 2)); } } }
    // neck: column of rings, pistons, hoses, collar
    const np = [[0, -1.32]]; for (let i = 0; i < 7; i++) { const y = -1.32 + i * .1; np.push([.27, y, .02], [.27, y + .065, .02], [.235, y + .07, .005], [.235, y + .098, .005]); } np.push([0, -.62]); K.add(lathe(fillet(np, L ? 1 : 3), L ? 14 : 48), Mt('caosu', { color: '#15161a', rough: .55 }), 'co', m4(0, 0, -.06));
    for (const s of [1, -1]) for (const q of [[.37, .2], [.34, -.34]]) { const a = V(s * q[0], -1.3, q[1]), b = V(s * q[0] * .8, -.62, q[1] * .75 - .02), m = aim(a, b), l = a.distanceTo(b); K.add(cyl(.062, l * .6, L ? 8 : 24, .012), gun, 'co', m); K.add(cyl(.032, l, L ? 6 : 18, .004), Mt('crom', {}), 'co', m); if (!L) K.add(cyl(.074, .04, 24, .01), steel, 'co', m.clone().multiply(m4(0, l * .58, 0))); }
    if (!L) for (const s of [1, -1]) for (const q of [0, 1, 2]) K.add(tube([[s * (.12 + q * .1), -.66, -.42 - q * .03], [s * (.16 + q * .13), -.9, -.56 + q * .02], [s * (.22 + q * .12), -1.15, -.5 + q * .08], [s * (.24 + q * .1), -1.32, -.34 + q * .06]], .026, 20, 8), Mt('caosu', { color: ['#c43a1e', '#1b1c20', '#26282d'][q], rough: .45 }), 'co');
    K.add(lathe(fillet([[0, -1.5], [.66, -1.5, .03], [.7, -1.43, .03], [.66, -1.33, .05], [.5, -1.27, .03], [.3, -1.25], [0, -1.25]], L ? 1 : 5), L ? 20 : 72), white, 'co', m4(0, 0, -.02)); if (!L) { K.add(torus(.585, .011, 72, 6), em, 'co', m4(0, -1.3, -.02)); for (let i = 0; i < 12; i++) { const a = (i + .5) * TAU / 12; K.add(cyl(.024, .012, 6, .003), steel, 'co', m4(sin(a) * .43, -1.266, cos(a) * .43 - .02)); } }
    return K.done({ hero: { yaw: -.5, pitch: .04 }, split: ['so', 'co'] });
  });

  /* ================= clockwork heart ================= */
  const gearShape = (n, r, t) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, s = TAU / n; for (const [k, q] of [[-.27, 0], [-.14, 1], [.14, 1], [.27, 0]]) P.push([cos(a + k * s) * (r + q * t), sin(a + k * s) * (r + q * t)]); } return P; };
  function gear(n, r, t, th, sp, hub) { const H = [ring(14, a => [cos(-a) * hub * .45, sin(-a) * hub * .45])]; if (sp) for (let i = 0; i < sp; i++) { const a0 = i / sp * TAU, w = TAU / sp / 2 - .17, P = []; for (let k = 0; k <= 6; k++) P.push([a0 + w - 2 * w * k / 6, r * .78]); const w2 = w * .75; for (let k = 0; k <= 4; k++) P.push([a0 - w2 + 2 * w2 * k / 4, r * .36]); H.push(P.map(p => [cos(p[0]) * p[1], sin(p[0]) * p[1]])); } const g = slab(gearShape(n, r, t), th, th * .14, { holes: H, bs: 1 }); return append(g, place(cyl(hub, th * 1.5, 20, th * .15), 0, 0, -th * .75, PI / 2)); }
  def('tim', (o) => {
    const K = new Kit(), L = o.lod, h = L ? .11 : .044;
    const heart = (x, y, z) => { x = abs(x); const t = clamp((.42 - y) / 1.45, 0, 1), cx = .47 * (1 - t) * (1 - t * .1), r = mix(.585, .1, pow(t, 1.12)), dy = y - clamp(y, -1.03, .42); let d = sqrt((x - cx) ** 2 + dy * dy + (z / .86) ** 2) - r; d = smin(d, sqrt((x + cx) ** 2 + dy * dy + (z / .86) ** 2) - r, .1); return d * .86; };
    const win = [-.2, .1, .4], port = (x, y) => hypot(x - win[0], y - win[1]) - win[2];
    const body = (x, y, z) => { let d = heart(x, y, z); if (d > .15) return d; if (z > 0) d = smax(d, -max(port(x, y), -z + .05), .025); return d; };
    const red = Mt('son', { vc: 1, color: '#ffffff', rough: .34, metal: .35, clearcoatRoughness: .1 }), br = Mt('dong', {}), br2 = Mt('dongcu', {}), cu = Mt('dongdo', {}), st = Mt('thepxuoc', {}), base = C(o.mau || '#a30d14');
    K.add(carve(body, [-1.16, -1.22, -.62], [1.16, 1.12, .62], h, { lip: 1.6, steps: 3, color: (x, y, z, a, b, c) => { if (z < .25 && port(x, y) < .02 && z > -.1 && heart(x, y, z) < -.05) return C('#160a08'); const q = open(body, x, y, z, a, b, c, .09), n = fbm(x * 3, y * 3, z * 3, 3); return cmix(C('#120204'), cmix(base, [base[0] * .45, base[1] * .4, base[2] * .4], clamp(.3 + n, 0, 1)), sst(.3, .8, q)); } }), red, 'than');
    // brass porthole with bolts
    const fz = .5; K.add(lathe(fillet([[.375, 0], [.37, .05, .02], [.4, .08, .02], [.46, .075, .02], [.485, .03, .02], [.485, -.12]], L ? 1 : 4), L ? 20 : 80), br, 'than', m4(win[0], win[1], fz - .03, PI / 2));
    K.add(lathe([[.375, .05], [.375, -.4]], L ? 16 : 48), br2, 'than', m4(win[0], win[1], fz - .03, PI / 2)); const mIn = Mt('dongcu', { side: 'hai' }); K.add(lathe([[.38, -.46], [.38, .02]], 40), mIn, 'than', m4(win[0], win[1], fz, PI / 2));
    for (let i = 0; i < (L ? 0 : 10); i++) { const a = i * TAU / 10 + .2; K.add(cyl(.027, .022, 6, .006), st, 'than', m4(win[0] + cos(a) * .43, win[1] + sin(a) * .43, fz + .045, PI / 2)); }
    // works: gear train, ruby core, balance wheel
    const G_ = (n, r, t, th, sp, hub, x, y, z, rot, m) => K.add(gear(n, r, t, th, sp, hub), m, 'than', m4(win[0] + x, win[1] + y, z, 0, 0, rot));
    if (L) G_(10, .26, .05, .06, 0, .06, 0, 0, .4, 0, br); else {
      G_(26, .215, .03, .045, 5, .045, -.12, .1, .36, 0, br); G_(16, .125, .03, .05, 0, .035, .165, .16, .39, .12, st); G_(20, .165, .028, .04, 4, .04, .135, -.14, .33, .1, cu); G_(12, .088, .026, .06, 0, .03, -.145, -.18, .41, .2, br2); G_(34, .33, .025, .03, 6, .05, .02, 0, .22, 0, br2); G_(10, .06, .022, .05, 0, .02, .0, .29, .42, 0, st);
      for (const q of [[-.12, .1, .41], [.135, -.14, .37], [.165, .16, .43]]) { K.add(ball(.024, 14, 8), Mt('nhuabong', { color: '#d01030', rough: .05 }), 'than', m4(win[0] + q[0], win[1] + q[1], q[2])); }
      K.add(disc(.375, 40), Mt('den', { emissive: '#ff4a12', glow: 2.6 }), 'than', m4(win[0], win[1], .1, PI / 2));
      const ink = Mt('nhuamo', { color: '#120405', rough: .7 }), s1 = [], s2 = [], s3 = []; for (let i = 0; i <= 34; i++) { const x = .14 + i * .03; s1.push([x, .2 + .42 * (x - .1) + .12 * sin(x * 3), 2]); } for (let i = 0; i <= 40; i++) { const x = -.8 + i * .038; s2.push([x, -.52 - .3 * x, 2]); s3.push([x, -.52 - .3 * x, -2]); } const pf = (x, y, z) => min(heart(x, y, z), 9); K.add(seam(pf, s1, [0, 0, -1], .018, .003), ink, 'than'); K.add(seam(pf, s2.filter(p => abs(heart(p[0], p[1], 0)) > .06), [0, 0, -1], .018, .003), ink, 'than'); K.add(seam(pf, s3.filter(p => abs(heart(p[0], p[1], 0)) > .06), [0, 0, 1], .018, .003, { rev: 0 }), ink, 'than');
      // rivets along the seams
      const rv = ball(.018, 8, 4), put = (x, y, back) => { const p = drop(heart, x, y, back ? -2 : 2, 0, 0, back ? 1 : -1, 3); if (!p || (!back && port(x, y) < .1)) return; const n = grad(heart, p[0], p[1], p[2]); if (abs(n[2]) < .25) return; K.add(rv, br, 'than', m4(p[0], p[1], p[2])); };
      for (let i = 0; i <= 13; i++) { const x = .17 + i * .066, y = .2 + .42 * (x - .1) + .12 * sin(x * 3); put(x, y + .06); put(x, y - .06); } for (let i = 0; i <= 15; i++) { const x = -.68 + i * .085, y = -.52 - .3 * x; put(x, y + .055); put(x, y - .055); put(x, y + .055, 1); }
      for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, X = cos(a) * 2, Y = sin(a) * 2, p = drop(heart, X, Y - .1, .085, -cos(a), -sin(a), 0, 4); if (p && !(p[1] > .5 && abs(p[0]) < .25)) K.add(rv, br, 'than', m4(p[0], p[1], p[2])); }
      // pressure gauge
      const gd = tex('dongho', 256, 256, (g, w) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, w, w); g.translate(128, 128); g.strokeStyle = '#1b1410'; for (let i = 0; i <= 30; i++) { const a = -3.9 + i * 4.7 / 30; g.lineWidth = i % 5 ? 2 : 5; g.beginPath(); g.moveTo(cos(a) * 104, sin(a) * 104); g.lineTo(cos(a) * (i % 5 ? 92 : 80), sin(a) * (i % 5 ? 92 : 80)); g.stroke(); } g.strokeStyle = '#c0160f'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 112, -.2, .8); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(-18, 14); g.lineTo(74, -56); g.stroke(); g.fillStyle = '#1b1410'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); });
      const gp = drop(heart, .52, -.12, 2, 0, 0, -1, 3), gn = grad(heart, ...gp), ga = aim(V(...gp), V(gp[0] + gn[0], gp[1] + gn[1], gp[2] + gn[2])); K.add(lathe(fillet([[.17, -.05], [.17, .09, .02], [.145, .1, .01], [.14, .075], [0, .075]], 4), 48), br, 'than', ga); K.add(disc(.14, 40), Mt('giay', { map: gd, rough: .25, clearcoat: 1, clearcoatRoughness: .03 }), 'than', ga.clone().multiply(m4(0, .077, 0)));
    }
    // vessels: bent copper pipes with flanges
    const pipe = (P, r, m, fl) => { K.add(tube(P, r, L ? 8 : 40, L ? 8 : 24), m, 'than'); const cv = new T.CatmullRomCurve3(P.map(p => V(...p)), false, 'centripetal'); for (const t of fl) { const a = cv.getPointAt(t), d = cv.getTangentAt(t), M0 = aim(a, a.clone().add(d)); K.add(cyl(r * 1.38, .05, L ? 10 : 32, .01), br, 'than', M0); K.add(cyl(r * 1.38, .05, L ? 10 : 32, .01), br2, 'than', M0.clone().multiply(m4(0, -.058, 0))); if (!L) for (let i = 0; i < 8; i++) { const q = i * TAU / 8; K.add(cyl(r * .13, .135, 6, .004), st, 'than', M0.clone().multiply(m4(cos(q) * r * 1.2, -.072, sin(q) * r * 1.2))); } } };
    pipe([[.08, .5, .02], [.1, .95, .0], [-.05, 1.33, -.03], [-.42, 1.42, -.06], [-.72, 1.2, -.1], [-.75, .98, -.1]], .15, cu, [.2, .62]); pipe([[-.3, .7, -.1], [-.28, 1.2, -.2], [-.2, 1.68, -.24]], .1, br, [.55, .97]); pipe([[.36, .8, .08], [.42, 1.2, .1], [.72, 1.42, .1], [1.0, 1.4, .08]], .115, cu, [.35, .97]); pipe([[-.02, 1.3, -.02], [0, 1.52, -.02], [.0, 1.74, -.02]], .07, br2, [.96]);
    if (!L) { pipe([[.95, .5, .05], [1.17, .32, .05], [1.16, -.05, .05], [.86, -.42, .03]], .05, cu, [.5]); pipe([[-1.0, .35, 0], [-1.16, .1, .02], [-1.05, -.25, .04], [-.72, -.5, .05]], .04, cu, [.45]); }
    return K.done({ hero: { yaw: .22, pitch: .08 } });
  });

  /* ================= globe ================= */
  def('quacau', (o) => {
    const K = new Kit(), L = o.lod, tw = L ? 512 : 2048, th = tw / 2;
    const draw = (kind) => (g, w, h) => {
      const X = l => (l + 180) / 360 * w, Y = b => (90 - b) / 180 * h; g.lineJoin = 'round';
      if (kind === 'c') { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#123a58'); q.addColorStop(.5, '#0a2744'); q.addColorStop(1, '#123550'); g.fillStyle = q; } else g.fillStyle = kind === 'b' ? '#000' : '#003300'; g.fillRect(0, 0, w, h);
      if (!L) { g.lineWidth = w / 2048 * 1.6; g.strokeStyle = kind === 'c' ? '#1d4a63' : kind === 'b' ? '#1a1a1a' : '#004400'; for (let i = -180; i <= 180; i += 15) { g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), h); g.stroke(); } for (let i = -75; i < 90; i += 15) { g.beginPath(); g.moveTo(0, Y(i)); g.lineTo(w, Y(i)); g.stroke(); } }
      const p = new Path2D(); for (const r of land()) { r.forEach((q, i) => i ? p.lineTo(X(q[0]), Y(q[1])) : p.moveTo(X(q[0]), Y(q[1]))); p.closePath(); }
      const s = w / 2048; if (kind === 'b' && !L) { g.strokeStyle = '#444'; g.lineWidth = 7 * s; g.stroke(p); g.strokeStyle = '#999'; g.lineWidth = 4 * s; g.stroke(p); } if (kind === 'c' && !L) { g.strokeStyle = '#2f7f96'; g.globalAlpha = .35; g.lineWidth = 12 * s; g.stroke(p); g.globalAlpha = 1; g.strokeStyle = '#04101c'; g.lineWidth = 4 * s; g.stroke(p); }
      g.fillStyle = kind === 'c' ? (o.mau || '#dba24a') : kind === 'b' ? '#fff' : '#0055ff'; g.fill(p, 'evenodd'); g.strokeStyle = kind === 'c' ? '#8a5a20' : kind === 'b' ? '#a8a8a8' : '#0077ff'; g.lineWidth = 1.7 * s; g.stroke(p);
      for (const q of QDAO) { g.fillStyle = kind === 'c' ? '#f0b95a' : kind === 'b' ? '#fff' : '#0055ff'; g.beginPath(); g.arc(X(q[0]), Y(q[1]), 2.1 * s, 0, 7); g.fill(); }
    };
    const k = tw + (o.mau || ''), mc = tex('dat-c' + k, tw, th, draw('c'), { repeat: 1 }), mo = { map: mc, metalness: 1, metalnessMap: 0, rough: 1, metal: 1, wear: 0, bump: .25, clearcoat: .55, clearcoatRoughness: .1 }, rm = tex('dat-r' + k, tw, th, draw('r'), { repeat: 1, data: 1 }); mo.metalnessMap = rm; mo.roughnessMap = rm; delete mo.metalness; if (!L) { mo.bumpMap = tex('dat-b' + k, tw, th, draw('b'), { repeat: 1, data: 1 }); mo.bumpScale = 1.1; }
    const na = L ? 28 : 112, nb = L ? 16 : 64, P = []; for (let i = 0; i <= nb; i++) P.push([i % nb ? sin(PI * i / nb) : 0, -cos(PI * i / nb)]); const s = lathe(P, na, { crease: 2, uv01: 1 }); for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) s.u[(j * (na + 1) + i) * 2 + 1] = j / nb;
    // tilt 23.4 degrees; turn so that Asia and the Indian Ocean face the viewer
    const tilt = new T.Matrix4().makeRotationZ(-.41), at = new T.Matrix4().makeTranslation(0, 1.62, 0).multiply(tilt); K.add(s, Mt('su', mo), 'cau', at.clone().multiply(new T.Matrix4().makeRotationY(PI - 1.55)));
    const br = Mt('dong', {}), br2 = Mt('dongcu', {}); // half meridian with degree marks, pins
    const me = []; for (let i = 0; i <= (L ? 16 : 72); i++) me.push(-PI / 2 + PI * i / (L ? 16 : 72)); const sec = [[1.07, -.045], [1.075, -.05], [1.135, -.05], [1.14, -.045], [1.14, .045], [1.135, .05], [1.075, .05], [1.07, .045]]; K.add(creased(loft(me.map(a => sec.map(q => [-cos(a * 1.04) * q[0], sin(a * 1.04) * q[0], q[1]])), { cap0: 1, cap1: 1, flip: 1 }), .6), br, 'de', at);
    if (!L) { for (let i = -17; i <= 17; i++) { const a = i * PI / 36, w = i % 3 ? .022 : .045; for (const z of [1]) K.add(rbox(w, .006, .004, .001), br2, 'de', at.clone().multiply(new T.Matrix4().makeRotationZ(-a)).multiply(m4(-1.075 - w / 2 - .008, 0, z * .0505))); } }
    for (const q of [1, -1]) { K.add(cyl(.032, .17, L ? 8 : 20, .006), br, 'de', at.clone().multiply(m4(0, q > 0 ? .985 : -1.155, 0))); K.add(L ? ball(.05, 10, 6) : lathe(fillet([[0, 0], [.07, 0, .01], [.07, .03, .01], [.04, .045, .01], [.05, .09, .03], [0, .12]], 4), 32), br, 'de', at.clone().multiply(q > 0 ? m4(0, 1.13, 0) : m4(0, -1.13, 0, PI))); }
    // stem and turned wooden foot
    const sg = L ? 20 : 80, wd = Mt('gotoi', { clearcoat: .6 }); K.add(lathe(fillet([[0, 0], [.66, 0, .02], [.69, .05, .03], [.62, .1, .03], [.6, .115, .005], [.46, .15, .1], [.24, .2, .05], [.2, .24, .01], [0, .24]], L ? 1 : 6), sg), wd, 'de'); K.add(lathe(fillet([[0, .23], [.14, .23, .01], [.15, .26, .015], [.1, .3, .03], [.055, .36, .05], [.075, .42, .03], [.11, .45, .02], [.11, .49, .02], [0, .5]], L ? 1 : 5), L ? 12 : 48), br, 'de', m4(0, 0, 0)); K.add(torus(.612, .012, sg, 6), br, 'de', m4(0, .108, 0));
    K.add(rbox(.17, .14, .15, .03, 2), br, 'de', m4(-.0, .5, 0));
    return K.done({ hero: { yaw: .12, pitch: .12 }, split: ['cau', 'de'] });
  });

  /* ================= rocket ================= */
  def('tenlua', (o) => {
    const K = new Kit(), L = o.lod, sg = L ? 18 : 56, bs = L ? 1 : 3, acc = o.mau || '#d8431c';
    const skin = (key, w, h, f) => tex(key, w, h, (g) => { const r = Bia.rng(key); g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); f(g, w, h, r); g.strokeStyle = 'rgba(40,42,48,.5)'; g.lineWidth = 2; for (let y = 64; y < h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.fillStyle = 'rgba(40,42,48,.4)'; for (let x = 6; x < w; x += 16) { g.fillRect(x, y - 6, 2, 2); g.fillRect(x, y + 5, 2, 2); } } for (let i = 0; i < 9; i++) { const x = (r() * 8 | 0) * w / 8 + 3, y = (r() * (h / 128) | 0) * 128 + 64; g.strokeRect(x, y, w / 8, 128); } const q = g.createLinearGradient(0, h, 0, h * .62); q.addColorStop(0, 'rgba(18,14,12,.85)'); q.addColorStop(.35, 'rgba(40,30,24,.4)'); q.addColorStop(1, 'rgba(40,30,24,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.globalAlpha = r() * .16; g.fillStyle = '#231c18'; const x = r() * w, y = h * (.3 + r() * .7); g.fillRect(x, y, 1 + r() * 3, 40 + r() * 190); } g.globalAlpha = 1; });
    const blk = '#17181b', cSkin = skin('tl-than', 1024, 1536, (g, w, h) => { g.fillStyle = blk; for (let i = 0; i < 8; i++) if (i % 2) { g.fillRect(i * w / 8, 150, w / 8, 150); } else g.fillRect(i * w / 8, 300, w / 8, 150); g.fillRect(0, 0, w, 70); g.fillStyle = acc; g.fillRect(0, 92, w, 26); g.fillStyle = blk; g.font = '900 150px Arial,sans-serif'; for (const x of [.08, .58]) { g.save(); g.translate(w * x + 80, 1000); g.rotate(-PI / 2); g.fillText('SAO 07', 0, 60); g.restore(); } });
    const bSkin = skin('tl-phu', 512, 1024, (g, w, h) => { g.fillStyle = blk; g.fillRect(0, 40, w, 60); for (let i = 0; i < 4; i++) g.fillRect(i * w / 4, 640, w / 8, 120); g.fillStyle = acc; g.fillRect(0, 116, w, 20); });
    const pt = (m) => Mt('sonmo', Object.assign({ rough: .38, clearcoat: .3, clearcoatRoughness: .25, bump: .3 }, m)), mC = pt({ map: cSkin }), mB = pt({ map: bSkin }), mW = pt({ color: '#eceae4' }), mK = pt({ color: blk }), mA = pt({ color: acc }), gun = Mt('thepden', {}), nz = Mt('thepxuoc', { color: '#77726c', side: 'hai' });
    const ogive = (r, h, n, p) => { const P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([r * pow(max(0, 1 - pow(t, 1.9)), .78), h * t]); } P[n][0] = 0; return P; };
    const bell = (r, x, z, y, part) => { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([r * (1 - .62 * pow(t, 1.7)), t * r * 1.75]); } const q = P.map(p => [p[0] - .012, p[1]]).reverse(); K.add(lathe(q.concat(P), L ? 10 : 24, { crease: 1 }), nz, part, m4(x, y, z)); if (!L) { for (const t of [.18, .42, .66]) K.add(torus(r * (1 - .62 * pow(t, 1.7)) + .004, .007, 24, 4), gun, part, m4(x, y + t * r * 1.75, z)); K.add(cyl(r * .42, r * .5, 20, .01), gun, part, m4(x, y + r * 1.72, z)); K.add(disc(r * .3, 16), Mt('than', {}), part, m4(x, y + r * 1.7, z, PI)); } };
    // core
    const R = .46, y0 = .42, y1 = 3.5; K.add(lathe([[R, y0], [R, y1]], sg, { uv01: 1 }), mC, 'than'); K.add(lathe(fillet([[0, y0 - .03], [R - .04, y0 - .03, .02], [R + .015, y0 + .04, .01], [R + .015, y0 + .16, .01], [R, y0 + .17]], bs), sg), gun, 'than');
    K.add(lathe(fillet([[R, y1], [R + .02, y1 + .015, .01], [R + .02, y1 + .07, .01], [R - .02, y1 + .09, .01], [R - .02, y1 + .15, .01], [R + .05, y1 + .3, .05], [R + .05, y1 + .36]], bs), sg), mK, 'than'); // interstage flare
    const og = ogive(R + .05, 1.15, L ? 8 : 30); K.add(lathe(og, sg, { crease: 2 }), mW, 'mui', m4(0, y1 + .72, 0)); K.add(lathe([[R + .05, y1 + .36], [R + .05, y1 + .72]], sg), mW, 'mui'); if (!L) { K.add(torus(R + .052, .007, sg, 5), gun, 'mui', m4(0, y1 + .72, 0)); K.add(lathe(og.filter(p => p[1] > .96), 40, { crease: 2 }), mA, 'mui', m4(0, y1 + .726, 0, 0, 0, 0, 1.012)); for (const s of [0, PI]) { const P = og.slice(0, -2).map(p => [sin(s) * (p[0] + .002), y1 + .72 + p[1], cos(s) * (p[0] + .002)]); K.add(tube([[sin(s) * (R + .052), y1 + .37, cos(s) * (R + .052)], ...P], .006, 40, 5), gun, 'mui'); } }
    if (L) bell(.24, 0, 0, 0, 'than'); else { bell(.15, 0, 0, .1, 'than'); for (let i = 0; i < 6; i++) bell(.125, sin(i * TAU / 6) * .3, cos(i * TAU / 6) * .3, .14, 'than'); }
    // side boosters
    for (const s of [1, -1]) { const x = s * .78, r = .27, b = .34, t = 2.55; K.add(lathe([[r, b], [r, t]], L ? 14 : 56, { uv01: 1 }), mB, 'than', m4(x, 0, 0)); K.add(lathe(ogive(r, .72, L ? 6 : 22), L ? 14 : 56, { crease: 2 }), mW, 'than', m4(x, t, 0)); if (!L) K.add(lathe(ogive(r, .72, 22).filter(p => p[1] > .5), 40, { crease: 2 }), mA, 'than', m4(x, t + .005, 0, 0, 0, 0, 1.012)); K.add(lathe(fillet([[0, b - .02], [r - .03, b - .02, .02], [r + .05, b - .1, .02], [r + .06, b + .02, .02], [r, b + .2]], bs), L ? 14 : 56), gun, 'than', m4(x, 0, 0)); bell(.2, x, 0, .0, 'than'); if (!L) { for (const y of [.9, 2.35]) { K.add(rbox(.16, .1, .12, .02), gun, 'than', m4(s * .49, y, 0)); for (const z of [-.13, .13]) K.add(tube([[s * .4, y + .1, z * 1.4], [s * .62, y - .02, z]], .018, 4, 8), gun, 'than'); } for (const y of [.9, 1.45, 2.0, 2.53]) K.add(torus(r + .002, .008, 56, 5), y > 2.5 ? gun : mW, 'than', m4(x, y, 0)); }
      // swept fins
      const fin = slab([[0, 0], [.36, -.14], [.38, .12], [.0, .72]], .045, .016); for (const a of [0, 1, -1]) K.add(fin, a ? mK : mA, 'than', m4(x, .42, 0).multiply(new T.Matrix4().makeRotationY(s > 0 ? a * 1.25 : PI + a * 1.25)).multiply(m4(r - .01, 0, 0))); }
    if (!L) { // cable tunnels, feed line, umbilical plates, grid fins
      for (const a of [PI / 2 - .55, PI / 2 + .55 + 1.2, -1.2]) { K.add(rbox(.05, 2.7, .045, .018), mW, 'than', new T.Matrix4().makeRotationY(a).multiply(m4(0, 2.0, R + .012))); } K.add(tube([[0, .7, R + .03], [0, 1.2, R + .03], [0, 2.9, R + .03], [.0, 3.2, R + .0], [0, 3.28, R - .06]], .028, 30, 10), Mt('thep', {}), 'than', new T.Matrix4().makeRotationY(-.42)); for (let y = .95; y < 3; y += .42) K.add(rbox(.11, .03, .07, .008), gun, 'than', new T.Matrix4().makeRotationY(-.42).multiply(m4(0, y, R + .025)));
      for (const a of [.75, -.75, PI + .75, PI - .75]) { K.add(rbox(.1, .1, .05, .015), gun, 'than', new T.Matrix4().makeRotationY(a).multiply(m4(0, 3.28, R + .02))); const GF = new T.Matrix4().makeRotationY(a).multiply(m4(0, 3.28, R + .17, .5)); K.add(slab(rrect(.26, .24, .02, 2), .035, .005, { holes: [0, 1, 2, 3].flatMap(i => [0, 1, 2, 3].map(j => moved(rrect(.046, .042, .004, 1), -.0855 + i * .057, -.078 + j * .052).reverse())), bs: 1 }), gun, 'than', GF.multiply(m4(0, 0, 0, PI / 2))); }
      for (const y of [.72, 1.3, 2.42]) K.add(torus(R + .001, .009, sg, 5), y > 2 ? gun : mW, 'than', m4(0, y, 0)); K.add(slab(rrect(.13, .17, .03, 4), .012, .004), mK, 'than', m4(0, 2.62, R + .003)); }
    return K.done({ hero: { yaw: .45, pitch: .02 }, split: ['mui', 'than'] });
  });

  /* ================= sneaker (toe to +z) ================= */
  def('giay', (o) => {
    const K = new Kit(), L = o.lod, acc = o.mau || '#d3201c';
    const wO = graph([[-1.531, .0], [-1.47, .2], [-1.3, .37], [-.9, .42], [-.3, .4], [.2, .45], [.65, .54], [1.0, .52], [1.3, .38], [1.46, .22], [1.531, 0]]), cx = z => .06 * sin(z * 1.3) + .05 * sst(.2, 1.5, z), lift = z => .17 * sst(.55, 1.6, z) ** 1.5 + .05 * sst(-1.0, -1.6, z);
    const plan = (() => { const P = [], n = L ? 14 : 60; for (let i = 0; i <= n; i++) { const a = PI * i / n, z = -cos(a) * 1.53; P.push([cx(z) + wO(z), z]); } for (let i = n - 1; i > 0; i--) { const a = PI * i / n, z = -cos(a) * 1.53; P.push([cx(z) - wO(z), z]); } return P; })();
    const off = (d) => plan.map((p, i) => { const a = plan[(i + plan.length - 1) % plan.length], b = plan[(i + 1) % plan.length], tx = b[0] - a[0], tz = b[1] - a[1], l = hypot(tx, tz); return [p[0] + tz / l * d, p[1] - tx / l * d]; });
    const sole = (lv) => loft(lv.map(([y, d]) => off(d).map(p => [p[0], typeof y === 'function' ? y(p[1]) : y + lift(p[1]), p[1]])), { cap0: 1, cap1: 1, flip: 1 }), hT = z => .3 + .14 * sst(.4, -1.3, z) + lift(z) * .95;
    const mid = Mt('caosu', { color: '#f3f0e8', rough: .5, wear: .25, bump: .3 }), out = Mt('caosu', { color: '#1a1a1c', rough: .7 });
    K.add(sole([[-.0, -.1], [.0, .02], [.012, .05], [.075, .065], [.085, .055]]), out, 'than');
    const fr = (t) => z => mix(.085 + lift(z), hT(z), t); K.add(sole([[fr(0), .045], [fr(.03), .062], [fr(.3), .078], [fr(.42), .074], [fr(.45), .058], [fr(.5), .058], [fr(.53), .072], [fr(.84), .06], [fr(.95), .045], [fr(1), .02], [fr(1), -.05]]), mid, 'than');
    if (!L) { const st = []; for (const s of [1, -1]) { const t = plan.filter((p, i) => s > 0 ? i <= 60 : i >= 60); } // tread blocks and a stitched line round the foxing
      for (let i = 0; i < 46; i++) { const z = -1.42 + i * .0625; for (const s of [1, -1]) K.add(box(.07, .035, .034), out, 'than', m4(cx(z) + s * (wO(z) + .03), .008 + lift(z), z)); }
      const Q = off(.066), n = Q.length, sg = box(.006, .008, .03); for (let i = 0; i < n * 2; i++) { const a = Q[(i >> 1) % n], b = Q[((i >> 1) + 1) % n], t = i % 2 / 2, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t); K.add(sg, mid, 'than', m4(x, fr(.9)(z), z, 0, atan2(b[0] - a[0], b[1] - a[1]))); } }
    // the upper: one field for the outside, hollowed for the foot
    const top = graph([[-1.5, 1.2], [-1.38, 1.36], [-1.2, 1.4], [-.6, 1.5], [-.15, 1.52], [.15, 1.27], [.5, 1.0], [.85, .84], [1.15, .74], [1.38, .58], [1.5, .36]]), wU = graph([[-1.47, .0], [-1.42, .2], [-1.25, .33], [-.8, .37], [-.2, .37], [.3, .43], [.7, .5], [1.0, .48], [1.28, .35], [1.43, .17], [1.48, 0]]);
    const col = graph([[-1.6, 1.33], [-1.38, 1.3], [-1.15, 1.17], [-.75, 1.06], [-.35, 1.12], [-.05, 1.3], [.2, 1.5]]);
    const hull = (x, y, z) => { const yb = .16 + lift(z), T_ = top(z), w = max(.03, wU(z)), u = (y - yb) / max(.1, T_ - yb), lean = 1 - .42 * sst(.25, 1, u) * sst(-1.5, -.2, z) * sst(1.5, .5, z) - .1 * sst(-.5, -1.3, z) * u, X = (x - cx(z) * (1 - u * .5)) / (w * lean * (1.0 + .09 * sin(clamp(u, 0, 1) * PI)) + .0), k = pow(pow(abs(X), 2.5) + pow(max(0, u), z > -.1 ? mix(4, 2.3, sst(-.1, .6, z)) : 5), 1 / 2.4); let d = (k - 1) * min(w + .05, .36); const ez = max(z - 1.44, -1.43 - z - .07 * sin(clamp(u, 0, 1.2) * 2.6)); d = smax(d, ez, .16); return smax(d, .14 + lift(z) - y, .02); };
    const puff = (x, y, z) => hull(x, y, z) - .028 * exp(-pow((col(z) - .06 - y) / .1, 2)) * sst(.1, -.2, z);
    const upper = (x, y, z) => { let d = puff(x, y, z); d = smax(d, y - col(z), .07); const In = hull(x, y, z) + .085; d = smax(d, -smax(smax(In, .42 - y, .1), z - .12 - (y - 1) * .1, .1), .05);
      // throat: slot for the tongue
      const s = .1 + .05 * sst(.7, 0, z); const sl = max(max(abs(x - .02) - s, abs(z - .22) - .56), .5 - y); d = smax(d, -max(sl, -d - .075), .03); if (abs(d) < .06) d += .004 * noise(x * 6, y * 6, z * 6) + .006 * sin(z * 24 + y * 9) * exp(-pow((z - .78) / .13, 2)) * sst(.5, .75, y); return d; };
    const lea = Mt('da', { vc: 1, rough: .42, bump: .3, scale: 2.2 }), body = C('#f1eee7'), lin = C('#22242a');
    K.add(carve(upper, [-.66, .1, -1.62], [.72, 1.66, 1.62], L ? .13 : .0385, { lip: 2.0, steps: 3, color: (x, y, z, a, b, c) => { const In = hull(x, y, z) + .05; return In < 0 && z < .1 && y > .36 ? lin : cmix(C('#8b857a'), body, sst(.2, .8, open(upper, x, y, z, a, b, c, .09))); } }), lea, 'than');
    K.add(sheet(8, L ? 4 : 10, (u, v) => { const z = mix(-1.3, 1.1, v), w = wU(z) * .8; return [cx(z) + (.5 - u) * -2 * w, .46, z]; }), Mt('vai', { color: '#22242a', side: 'hai' }), 'than');
    // tongue
    const ton = (x, y, z) => { const t = clamp((z + .36) / 1.15, 0, 1), yc = top(z) - .045 + .12 * sst(.25, 0, t), w = mix(.25, .13, t); let d = hypot(max(0, abs(x - .015) - w + .05), max(0, abs(y - yc + (x - .015) ** 2 * 1.5) - .012)) - .05 + .01 * sin(z * 30) * sst(-.05, -.2, z) * 0; return smax(d * .8, abs(z - .2) - .56, .06); };
    K.add(carve(ton, [-.34, .55, -.46], [.38, 1.8, .84], L ? .1 : .04, { lip: 1.6 }), Mt('vaisoi', { color: L ? '#22242a' : '#26282e' }), 'than');
    // overlays cut from a second material; outlines are drawn from the side in (z, y)
    const side = (P, s, n) => curve(P.map(p => [0, p[1], p[0]]), n || (L ? 16 : 54), true).map(q => [s * 1.2, q[1], q[2]]), red = Mt('da', { color: acc, rough: .36, bump: .35, scale: 2.2 }), blk = Mt('da', { color: '#17181b', rough: .4, bump: .35, scale: 2.2 });
    const LAP = { heel: [[-1.42, .5], [-1.0, .47], [-.72, .5], [-.88, .78], [-1.08, 1.0], [-1.2, 1.12], [-1.36, 1.2], [-1.44, .9]], eye: [[.78, .78], [.5, .74], [.15, .9], [-.2, 1.0], [-.3, 1.08], [-.2, 1.17], [-.02, 1.22], [.2, 1.09], [.5, .93], [.76, .85]], bolt: [[-.78, .52], [-.36, .5], [.1, .66], [.52, .69], [.3, .78], [-.05, .84], [-.3, .74], [-.62, .68]], toe: [[1.38, .42], [1.1, .44], [.72, .44], [.5, .48], [.62, .6], [.86, .64], [1.1, .6], [1.34, .5]] };
    for (const s of [1, -1]) {
      const pj = (n, m, l) => { const P = side(LAP[n], s), dir = [-s, 0, 0], q = P.filter(p => drop(puff, p[0], p[1], p[2], -s, 0, 0, 1.3)); if (q.length > P.length * .8) { K.add(patch(puff, q, dir, { lift: l || .016, edge: .02, rings: L ? 2 : 7, far: 1.3, rev: s > 0 ? 1 : 0 }), m, 'than'); if (!L) stitch(q, dir, l || .016); } };
      const stitch = (P, dir, l) => { const c = [0, 1, 2].map(k => P.reduce((a, p) => a + p[k], 0) / P.length), Q = P.map(p => { const e = [0, p[1] - c[1], p[2] - c[2]], r = hypot(e[1], e[2]), k = (r - .045) / r; return [p[0], c[1] + e[1] * k, c[2] + e[2] * k]; }); let acc_ = 0; const S = [], f = (x, y, z) => puff(x, y, z) - l; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], le = hypot(a[1] - b[1], a[2] - b[2]); for (let t = acc_; t < le; t += .042) S.push([a[0], mix(a[1], b[1], t / le), mix(a[2], b[2], t / le), atan2(b[1] - a[1], b[2] - a[2])]); acc_ = (acc_ - le) % .042; if (acc_ < 0) acc_ += .042; }
        const bit = box(.006, .007, .027), mt = Mt('vai', { color: '#efe9da' }); for (const q of S) { const p = drop(f, q[0], q[1], q[2], dir[0], 0, 0, 1.3); if (!p) continue; const N = grad(f, p[0], p[1], p[2]), zA = V(0, sin(q[3]), cos(q[3])), xA = V(...N), y = zA.clone().cross(xA).normalize(); zA.crossVectors(xA, y); K.add(bit, mt, 'than', new T.Matrix4().makeBasis(xA, y, zA).setPosition(p[0], p[1], p[2])); } };
      pj('heel', red, .02); pj('eye', blk, .02); pj('bolt', red, .015); pj('toe', blk, .016);
      if (!L) for (let i = 0; i < 16; i++) { const a = i % 4, b = i >> 2, p = drop(puff, s * (.07 + b * .075), 2, 1.2 - a * .095 - b * .035, 0, -1, 0, 3); if (p) { const N = grad(puff, ...p); K.add(disc(.012, 8), Mt('than', { color: '#101010' }), 'than', aim(V(p[0] + N[0] * .003, p[1] + N[1] * .003, p[2] + N[2] * .003), V(p[0] + N[0], p[1] + N[1], p[2] + N[2]))); } }
    }
    // laces: eyelets and bars that arch over the tongue, then a bow
    const la = Mt('vai', { color: '#f6f3ec', rough: .85, scale: 1.6 }), nE = L ? 4 : 6, eye = []; for (let i = 0; i < nE; i++) { const t = i / (nE - 1), z = mix(.66, -.1, t), y = top(z) - .1 - .02 * t; eye.push([1, -1].map(s => { const p = drop(puff, s * 1.2, y, z, -s, 0, 0, 1.4) || [s * .2, y, z]; return p; })); }
    const over = (a, b, h, n, fl) => { const P = []; for (let i = 0; i <= n; i++) { const t = i / n, x = mix(a[0], b[0], t), z = mix(a[2], b[2], t), yb = mix(a[1], b[1], t); P.push([x, yb + .0 + (top(z) + h - yb) * pow(sin(PI * t), .55), z]); } return tube(P, .03, L ? 8 : 26, L ? 4 : 8, { flat: fl || .45 }); };
    eye.forEach((e, i) => { K.add(over([e[0][0] + .012, e[0][1], e[0][2]], [e[1][0] - .012, e[1][1], e[1][2]], .035, 10), la, 'than'); if (i < nE - 1 && !L) { const f = eye[i + 1]; K.add(over([e[0][0] + .012, e[0][1], e[0][2]], [f[1][0], f[1][1], f[1][2]], .05, 10), la, 'than'); K.add(over([e[1][0] - .012, e[1][1], e[1][2]], [f[0][0], f[0][1], f[0][2]], .062, 10), la, 'than'); }
      if (!L) for (const k of [0, 1]) { const p = e[k], N = grad(puff, ...p); K.add(torus(.034, .01, 18, 6), Mt('thep', {}), 'than', aim(V(p[0] + N[0] * .021, p[1] + N[1] * .021, p[2] + N[2] * .021), V(p[0] + N[0], p[1] + N[1], p[2] + N[2]))); } });
    if (!L) { const k = [.015, top(-.16) + .075, -.14]; K.add(warp(ball(.06, 14, 10), (x, y, z) => [x * 1.2, y * .7, z]), la, 'than', m4(...k)); for (const s of [1, -1]) { K.add(tube([k, [k[0] + s * .14, k[1] + .1, k[2] + .05], [k[0] + s * .34, k[1] + .06, k[2] + .12], [k[0] + s * .41, k[1] - .08, k[2] + .17], [k[0] + s * .28, k[1] - .09, k[2] + .17], [k[0] + s * .1, k[1] - .01, k[2] + .08], k], .03, 40, 8, { flat: .45 }), la, 'than'); K.add(tube([k, [k[0] + s * .1, k[1] + .04, k[2] + .12], [k[0] + s * .25, k[1] - .09, k[2] + .27], [k[0] + s * .36, k[1] - .34, k[2] + .33], [k[0] + s * .43, k[1] - .52, k[2] + .3]], .026, 30, 8, { flat: .5 }), la, 'than'); K.add(cyl(.017, .08, 10, .004), Mt('nhua', { color: '#dfe3e6' }), 'than', aim(V(k[0] + s * .43, k[1] - .51, k[2] + .3), V(k[0] + s * .46, k[1] - .7, k[2] + .29))); } 
      // pull tab
      K.add(tube([[-.05, 1.28, -1.36], [-.05, 1.45, -1.44], [.0, 1.47, -1.46], [.03, 1.28, -1.47]].map(p => [p[0] * .2, p[1], p[2]]), .05, 16, 8, { flat: .22 }), red, 'than'); }
    return K.done({ hero: { yaw: -1.12, pitch: .22 } });
  });

  /* ================= car (nose to +z), an invented electric coupe ================= */
  def('oto', (o) => {
    const K = new Kit(), L = o.lod, WZ = [1.43, -1.4], WR = .355;
    const wid = graph([[-2.34, .74], [-1.95, .875], [-1.4, .935], [-.6, .905], [.5, .905], [1.4, .925], [1.85, .86], [2.12, .77], [2.34, .66]]), yT = graph([[-2.34, .95], [-2.15, .985], [-1.8, 1.0], [-1.2, .985], [0, .93], [.9, .9], [1.3, .86], [1.8, .765], [2.15, .665], [2.34, .6]]), yB = graph([[-2.3, .42], [-2.05, .24], [-1.7, .17], [1.6, .16], [2.1, .18], [2.3, .26]]);
    const rf = graph([[-2.5, .1], [-2.12, .9], [-1.7, 1.1], [-1.2, 1.27], [-.6, 1.385], [-.1, 1.415], [.35, 1.35], [.8, 1.15], [1.22, .88], [1.5, .5], [1.8, 0]]);
    const body = (x0, y, z) => {
      const x = abs(x0), w = wid(z), hp = exp(-pow((z - WZ[1]) / .5, 2)) * .035 + exp(-pow((z - WZ[0]) / .46, 2)) * .035, t = (y - .56) / .42; let s = x - (w + hp) * (1 - .05 * t * t - (y > .74 ? .55 * (y - .74) * (y - .74) : 0)) + .018 * sst(.5, .36, y) * sst(.18, .3, y);
      s = s + .014 * exp(-pow((y - .5 - z * .02) / .09, 2)) * sst(1.2, .6, abs(z + .02));            // scooped door
      const hood = y - yT(z) + .1 * x * x - .075 * exp(-pow((x - .76) / .17, 2)) * exp(-pow((z - 1.36) / .5, 2)) - .03 * exp(-pow((x - .72) / .15, 2)) * sst(-.9, -1.5, z); let d = smax(s * .96, hood * .95, .075); d = smax(d, yB(z) - y, .07); d = smax(d, max(z - 2.3 + .18 * x * x + .5 * pow(max(0, y - .5), 1.5), -2.28 + .1 * x * x - z + .22 * max(0, .62 - y)), .1);
      const wc = mix(.835, .6, clamp((y - .9) / .5, 0, 1.2)) * (1 - .1 * sst(-.9, -2, z) - .07 * sst(.4, 1.2, z)); let c = smax((x - wc) * .9, (y - rf(z) + .09 * x * x) * .86, .1); c = smax(c, .7 - y, .05); d = smin(d, c, .035);
      for (const q of WZ) { const r = hypot(y - WR, z - q) - .405; d = smax(d, -max(r, .5 - x), .012); } return d; };
    const pc = C(o.mau || '#b3101a'), dk = [.004, .004, .005], paint_ = Mt('son', { vc: 1, rough: .32, metal: .35, clearcoatRoughness: .035, bump: .03 });
    let g = carve(body, [-1.02, .08, -2.42], [1.02, 1.5, 2.42], L ? .17 : .054, { lip: 1.9, steps: 3, color: (x, y, z, a, b, c) => { for (const q of WZ) if (hypot(y - WR, z - q) < .402 && abs(x) < .96 && y < .8) return dk; if (b < -.75) return dk; return pc; } });
    const keep = []; for (let i = 0; i < g.i.length; i += 3) { const a = g.i[i], b = g.i[i + 1], c = g.i[i + 2]; if (g.p[a * 3 + 1] < .24 && g.n[a * 3 + 1] < -.9 && g.n[b * 3 + 1] < -.9 && g.n[c * 3 + 1] < -.9) continue; keep.push(a, b, c); } g.i = keep; K.add(g, paint_, 'than'); K.add(rbox(1.7, .06, 4.0, .02), Mt('nhuamo', {}), 'than', m4(0, .22, 0));
    const gl = Mt('kinhden', { rough: .04, color: '#05070a' }), ink = Mt('nhuamo', { color: '#050506', rough: .6 }), trim = Mt('thepden', { rough: .3 }), crom = Mt('crom', {});
    const sd = (P, s, n) => fillet(P, 5, true).map(q => [s * 1.3, q[1], q[0]]), dens = (P, st) => { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), n = max(1, round(l / st)); for (let k = 0; k < n; k++) Q.push([0, 1, 2].map(j => mix(a[j], b[j], k / n))); } return Q; }, st = L ? .3 : .07;
    for (const s of [1, -1]) {
      const D = [-s, 0, 0], f1 = [[1.02, .965, .03], [-.12, 1.0, .02], [-.12, 1.345, .03], [.24, 1.325, .2], [.6, 1.2, .2]], f2 = [[-.19, 1.0, .02], [-1.3, 1.045, .04], [-1.52, 1.085, .03], [-1.1, 1.225, .2], [-.62, 1.325, .2], [-.19, 1.348, .03]];
      for (const P of [f1, f2]) { K.add(patch(body, dens(sd(P, s), st), D, { lift: .007, edge: .012, rings: L ? 1 : 5, rev: s > 0, far: 1.4, e: .004 }), gl, 'than'); }
      if (!L) {
        const all = fillet([[1.07, .945, .03], [-1.34, 1.02, .04], [-1.62, 1.075, .03], [-1.1, 1.25, .25], [-.5, 1.365, .3], [.1, 1.37, .3], [.62, 1.225, .3]], 6, true).map(q => [s * 1.3, q[1], q[0]]); K.add(seam(body, dens(all, .05), D, .02, .009, { closed: 1, round: 1, rev: s < 0, far: 1.4 }), trim, 'than');
        K.add(seam(body, dens([[s * 1.3, 1.0, -.155], [s * 1.3, 1.35, -.155]], .03).slice(0, 12), D, .075, .008, { rev: s > 0, far: 1.4 }), ink, 'than');
        const ln = (P, w, m, l) => { const q = []; const Z = curve(P.map(p => [s * 1.3, p[1], p[0]]), 50); K.add(seam(body, Z, D, w || .0095, l || .0016, { far: 1.4, rev: s < 0 }), m || ink, 'than'); };
        ln([[1.0, .93], [.98, .8], [.96, .55], [.9, .3], [.84, .245]]); ln([[-.155, .985], [-.16, .7], [-.18, .4], [-.17, .245]]); ln([[-.95, 1.0], [-.94, .86], [-.88, .74], [-.92, .6], [-1.02, .45]]); ln([[.84, .245], [0, .235], [-.96, .245]]);
        ln([[1.75, .83], [1.35, .865], [.95, .885], [.9, .9]]); // bonnet shut line seen from the side
        ln([[.95, .2], [0, .185], [-.95, .2]], .075, ink, .012); ln([[.9, .175], [0, .16], [-.9, .175]], .022, crom, .02);
        for (const z of [.1, -.78]) { K.add(patch(body, dens(fillet([[z + .0, .8, .015], [z - .2, .805, .015], [z - .2, .835, .015], [z, .83, .015]], 4, true).map(q => [s * 1.3, q[1], q[0]]), .05), D, { lift: .006, edge: .008, rings: 2, rev: s > 0, far: 1.4 }), paint_, 'than'); }
        // arch lips
        for (const q of WZ) { const A = []; for (let i = 0; i <= 44; i++) { const a = -.28 + (PI + .56) * i / 44; A.push([s * 1.3, WR + sin(a) * .428, q + cos(a) * .428]); } K.add(seam(body, A.slice(2, -2), D, .034, .008, { round: 1, far: 1.4, rev: s < 0 }), ink, 'than'); }
        // mirror
        const mi = (x, y, z) => smin(smax(ell(x - 1.03, y - 1.0, z - .78, .115, .075, .1), z - .79 - (x - 1.03) * .4 > 0 ? -9 : -9, .02), cone(x, y, z, .82, .945, .8, .98, .985, .79, .022, .03), .03); const mg = carve(mi, [.75, .88, .62], [1.2, 1.12, .94], .03, { color: () => pc }); K.add(mg, paint_, 'than', s > 0 ? undefined : new T.Matrix4().makeScale(-1, 1, 1));
      } else K.add(rbox(.2, .12, .12, .03), ink, 'than', m4(s * .98, 1.0, .78));
    }
    // windscreen, roof glass, rear window
    const scr = (P, dir, ry, yy) => dens(fillet(P, 5, true).map(q => [q[0], q[1] * dir[1] * -3 + yy, q[1]]), st);
    K.add(patch(body, dens(fillet([[-.7, 1.12, .06], [.7, 1.12, .06], [.55, .5, .1], [-.55, .5, .1]], 5, true).map(q => [q[0] * 1, 2.2, q[1]]), st), [0, -1, 0], { lift: .006, edge: .012, rings: L ? 2 : 9, far: 2, rev: 1 }), gl, 'than');
    K.add(patch(body, dens(fillet([[-.53, .44, .08], [.53, .44, .08], [.52, -.62, .12], [-.52, -.62, .12]], 5, true).map(q => [q[0], 2.2, q[1]]), st), [0, -1, 0], { lift: .005, edge: .012, rings: L ? 2 : 9, far: 2, rev: 1 }), gl, 'than');
    K.add(patch(body, dens(fillet([[-.52, -.72, .1], [.52, -.72, .1], [.62, -1.78, .08], [-.62, -1.78, .08]], 5, true).map(q => [q[0], 2.2, q[1]]), st), [0, -1, 0], { lift: .006, edge: .012, rings: L ? 2 : 9, far: 2, rev: 1 }), gl, 'than');
    // face: lamps, light line, intakes; tail: light bar, diffuser
    const em = Mt('den', { emissive: '#eaf4ff', glow: 6 }), rd = Mt('den', { emissive: '#ff1a10', glow: 4.5 }), fz = (P, n, z) => curve(P.map(p => [p[0], p[1], z || 3]), n);
    for (const s of [1, -1]) { K.add(patch(body, dens(fillet([[s * .44, .575, .02], [s * .8, .615, .03], [s * .86, .7, .03], [s * .44, .645, .02]], 4, true).map(q => [q[0], q[1], 3]), st), [0, 0, -1], { lift: .005, edge: .01, rings: 3, rev: s < 0, far: 1.9 }), gl, 'than'); K.add(seam(body, fz([[s * .45, .652], [s * .65, .672], [s * .84, .712]], 14), [0, 0, -1], .016, .012, { far: 1.9, rev: s < 0 }), em, 'than'); if (!L) { for (const q of [.55, .66, .76]) K.add(seam(body, fz([[s * (q - .03), .612 + (q - .5) * .13], [s * (q + .03), .618 + (q - .5) * .13]], 4), [0, 0, -1], .034, .008, { far: 1.9, rev: s < 0 }), em, 'than'); K.add(patch(body, dens(fillet([[s * .5, .25, .03], [s * .78, .3, .03], [s * .8, .43, .03], [s * .62, .4, .04]], 4, true).map(q => [q[0], q[1], 3]), st), [0, 0, -1], { lift: .004, edge: .01, rings: 3, rev: s < 0, far: 1.9 }), ink, 'than'); } }
    K.add(patch(body, dens(fillet([[-.44, .235, .03], [.44, .235, .03], [.5, .37, .04], [-.5, .37, .04]], 4, true).map(q => [q[0], q[1], 3]), st), [0, 0, -1], { lift: .004, edge: .012, rings: L ? 2 : 5, far: 1.9 }), ink, 'than');
    if (!L) for (let i = 0; i < 4; i++) K.add(seam(body, fz([[-.46, .262 + i * .028], [0, .262 + i * .028], [.46, .262 + i * .028]], 20), [0, 0, -1], .008, .014, { far: 1.9 }), trim, 'than');
    K.add(seam(body, fz([[-.8, .8], [-.4, .835], [0, .84], [.4, .835], [.8, .8]], 40, -3), [0, 0, 1], .03, .012, { far: 1.9 }), rd, 'than');
    if (!L) { K.add(seam(body, fz([[-.8, .8], [-.4, .835], [0, .84], [.4, .835], [.8, .8]], 40, -3), [0, 0, 1], .075, .005, { far: 1.9 }), gl, 'than'); K.add(patch(body, dens(fillet([[-.62, .3, .03], [.62, .3, .03], [.7, .44, .04], [-.7, .44, .04]], 4, true).map(q => [q[0], q[1], -3]), st), [0, 0, 1], { lift: .004, rings: 4, rev: 1, far: 1.9 }), ink, 'than'); for (let i = -3; i <= 3; i++) K.add(rbox(.018, .13, .22, .006), ink, 'than', m4(i * .15, .28, -2.16)); K.add(rbox(.5, .11, .012, .006), Mt('giay', { color: '#e9ebee' }), 'than', m4(0, .6, -2.27, .12)); K.add(rbox(.5, .11, .012, .006), Mt('giay', { color: '#e9ebee' }), 'than', m4(0, .43, 2.302, 0)); K.add(seam(body, fz([[-.58, -1.84], [0, -1.9], [.58, -1.84]], 30).map(p => [p[0], 2.2, p[1]]), [0, -1, 0], .03, .012, { round: 1, far: 2, rev: 0 }), ink, 'than');
      K.add(seam(body, curve([[-.8, 1.2], [-.74, 1.7], [-.6, 1.98], [0, 2.1], [.6, 1.98], [.74, 1.7], [.8, 1.2]].map(p => [p[0], 2, p[1]]), 70), [0, -1, 0], .009, .0016, { far: 2 }), ink, 'than'); }
    // wheels
    const ty = lathe(fillet([[.24, -.11], [.3, -.118, .02], [.345, -.108, .03], [.355, -.08, .02], ...(L ? [] : [-.045, 0, .045].flatMap(y => [[.355, y - .008], [.343, y - .006], [.343, y + .006], [.355, y + .008]])), [.355, .08, .02], [.345, .108, .03], [.3, .118, .02], [.24, .11]], L ? 1 : 3), L ? 18 : 60, { crease: .7 }), rim = lathe(fillet([[.205, -.1], [.25, -.1], [.255, .1, .01], [.24, .112, .01], [.228, .1, .01], [.222, .02]], 2), L ? 16 : 56), rt = Mt('caosu', { color: '#121214' }), rm = Mt('nhom', { color: '#8d9097', rough: .28 });
    const spk = slab([[-.03, .02], [.03, .02], [.014, .13], [.05, .232], [.022, .236], [.0, .16], [-.022, .236], [-.05, .232], [-.014, .13]], .03, .007);
    for (const s of [1, -1]) for (const q of WZ) { const M = new T.Matrix4().makeTranslation(s * .815, WR, q).multiply(new T.Matrix4().makeRotationZ(-s * PI / 2)); K.add(ty, rt, 'than', M); K.add(rim, rm, 'than', M); K.add(cyl(.215, .02, L ? 12 : 36, .004), trim, 'than', M.clone().multiply(m4(0, -.03, 0))); if (!L) K.add(cyl(.18, .016, 40, .004), Mt('thepxuoc', {}), 'than', M.clone().multiply(m4(0, .01, 0))); for (let i = 0; i < 5; i++) K.add(spk, rm, 'than', M.clone().multiply(m4(0, .085, 0, -PI / 2, 0, 0)).multiply(new T.Matrix4().makeRotationZ(i * TAU / 5))); K.add(cyl(.042, .03, 20, .008), rm, 'than', M.clone().multiply(m4(0, .078, 0))); if (!L) { K.add(rbox(.09, .05, .16, .015, 2), Mt('son', { color: '#d8a013' }), 'than', M.clone().multiply(m4(.15 * -s * 0 + .0, .03, q > 0 ? -.15 : .15))); for (let i = 0; i < 5; i++) K.add(cyl(.009, .012, 6, .002), crom, 'than', M.clone().multiply(m4(sin(i * TAU / 5 + .6) * .028, .104, cos(i * TAU / 5 + .6) * .028))); } }
    return K.done({ hero: { yaw: .72, pitch: .16 } });
  });

  /* ================= airliner (nose to +z) ================= */
  def('maybay', (o) => {
    const K = new Kit(), L = o.lod, acc = o.mau || '#0d4fa8', acc2 = '#f2a21c';
    const rr = graph([[-2.12, .012], [-2.0, .045], [-1.6, .115], [-1.1, .18], [-.7, .2], [1.45, .2], [1.68, .187], [1.85, .155], [1.97, .105], [2.04, .05], [2.06, .004]]), cy = graph([[-2.12, .135], [-1.6, .085], [-1.1, .022], [-.7, 0], [1.4, 0], [1.75, -.018], [2.06, -.055]]), z0 = -2.12, z1 = 2.06, Y = .62;
    const fus = (x, y, z) => { const c = clamp(z, z0, z1); return hypot(x, y - Y - cy(c)) - rr(c); };
    const fw = L ? 512 : 2048, fh = L ? 256 : 1024, skin = tex('mb' + fw + acc, fw, fh, (g, w, h) => { // u: round the tube from the top... v: along z
      g.scale(w / 2048, h / 1024); const ZX = z => (z - z0) / (z1 - z0) * 2048, AY = a => a / TAU * 1024; g.fillStyle = '#f3f4f5'; g.fillRect(0, 0, 2048, 1024);
      // angle 0 = top, .25 = right side, .5 = belly
      g.fillStyle = '#c9cdd2'; g.fillRect(0, AY(PI * .78), 2048, AY(PI * .44)); g.fillStyle = acc; for (const m of [0, 1]) { const f = a => m ? 1024 - AY(a) : AY(a); g.beginPath(); g.moveTo(0, f(0)); g.lineTo(ZX(-1.15), f(0)); g.bezierCurveTo(ZX(-1.0), f(1.2), ZX(-.9), f(1.9), ZX(-.1), f(PI * .78)); g.lineTo(0, f(PI * .78)); g.fill(); g.fillStyle = acc2; g.beginPath(); g.moveTo(ZX(-1.15), f(0)); g.bezierCurveTo(ZX(-1.0), f(1.2), ZX(-.9), f(1.9), ZX(-.1), f(PI * .78)); g.lineTo(ZX(.02), f(PI * .78)); g.bezierCurveTo(ZX(-.84), f(1.85), ZX(-.95), f(1.2), ZX(-1.09), f(0)); g.fill(); g.fillStyle = acc; }
      for (const m of [0, 1]) { const f = a => m ? 1024 - AY(a) : AY(a), wy = f(1.28); // windows and doors
        const doors = [1.55, .55, .42, -.52, -1.28]; for (let z = 1.42; z > -1.35; z -= .0445) { if (doors.some(d => abs(d - z) < .04)) continue; g.fillStyle = '#aeb4bb'; g.beginPath(); g.roundRect(ZX(z) - 6.4, wy - 11, 12.8, 22, 6); g.fill(); g.fillStyle = '#10151d'; g.beginPath(); g.roundRect(ZX(z) - 4.6, wy - 9, 9.2, 18, 4.6); g.fill(); }
        g.strokeStyle = 'rgba(60,66,74,.85)'; g.lineWidth = 2; for (const z of [1.55, -1.28]) { g.beginPath(); g.roundRect(ZX(z) - 13, wy - 34, 26, 68, 6); g.stroke(); g.fillStyle = '#10151d'; g.fillRect(ZX(z) - 3, wy - 14, 6, 9); } for (const z of [.55, .42]) { g.beginPath(); g.roundRect(ZX(z) - 9, wy - 17, 18, 36, 5); g.stroke(); } g.beginPath(); g.roundRect(ZX(1.1), f(1.95) - 26, 74, 52, 5); g.stroke(); g.beginPath(); g.roundRect(ZX(-.85), f(1.95) - 24, 66, 48, 5); g.stroke(); }
      g.strokeStyle = 'rgba(70,76,86,.28)'; g.lineWidth = 1.4; for (const z of [1.72, 1.25, .85, .4, -.1, -.55, -.95, -1.35, -1.7]) { g.beginPath(); g.moveTo(ZX(z), 0); g.lineTo(ZX(z), 1024); g.stroke(); } for (const a of [.55, 1.62, 2.3]) for (const m of [0, 1]) { g.beginPath(); g.moveTo(ZX(-1.7), m ? 1024 - AY(a) : AY(a)); g.lineTo(ZX(1.7), m ? 1024 - AY(a) : AY(a)); g.stroke(); }
      // cockpit glass
      for (const m of [0, 1]) { const f = a => m ? 1024 - AY(a) : AY(a), P = (Q) => { g.beginPath(); Q.forEach((q, i) => i ? g.lineTo(ZX(q[0]), f(q[1])) : g.moveTo(ZX(q[0]), f(q[1]))); g.closePath(); g.fillStyle = '#080c12'; g.strokeStyle = '#5b626b'; g.lineWidth = 2.5; g.lineJoin = 'round'; g.fill(); g.stroke(); }; P([[1.9, .05], [1.855, .55], [1.795, .6], [1.825, .05]]); P([[1.848, .62], [1.8, 1.02], [1.745, 1.05], [1.785, .67]]); P([[1.785, 1.1], [1.728, 1.2], [1.69, 1.18], [1.725, .98], [1.738, 1.1]]); }
      g.fillStyle = 'rgba(40,44,52,.75)'; g.fillRect(ZX(2.0), 0, 2, 1024);
    });
    const paint_ = Mt('son', { map: skin, rough: .3, metal: 0, clearcoatRoughness: .07, color: '#ffffff', wear: 0, bump: .04 }), wht = Mt('son', { color: '#eceef0', rough: .3, metal: 0, clearcoatRoughness: .08, wear: 0, bump: .05 }), ac = Mt('son', { color: acc, rough: .3, metal: .1, clearcoatRoughness: .06, bump: .05 }), gr = Mt('sonmo', { color: '#b4b9bf', rough: .4, metal: .3, bump: .2 }), ln = Mt('nhuamo', { color: '#565c64' }), met = Mt('thep', { color: '#d5d8dc', rough: .2 }), dk = Mt('nhuamo', { color: '#101216' });
    const N = L ? 16 : 56, M = L ? 18 : 84, zs = []; for (let i = 0; i <= M; i++) { const t = i / M; zs.push(z0 + (z1 - z0) * (t < .8 ? t * 1.03 : .824 + (.176) * sin((t - .8) / .2 * PI / 2))); }
    const fg = loft(zs.map(z => ring(N, a => [sin(a) * rr(z), Y + cy(z) + cos(a) * rr(z), z])), { cap0: 1, uv01: 1, flip: 1 }); for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const k = (j * (N + 1) + i) * 2; fg.u[k] = (zs[j] - z0) / (z1 - z0); fg.u[k + 1] = 1 - i / N; } K.add(fg, paint_, 'than');
    K.add(cyl(.014, .02, 10), dk, 'than', m4(0, Y + .135, z0 - .012, PI / 2));
    // wing sections: span s 0..1 -> leading edge, chord, height, thickness
    const foil = (n) => { const P = []; for (let i = 0; i <= n; i++) { const t = .5 - .5 * cos(PI * i / n); P.push([t, 5 * .12 * (.2969 * sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) + .018 * sin(PI * t)]); } const q = P.slice(1, -1).reverse().map(p => [p[0], -(p[1] - .036 * sin(PI * p[0])) * .62 + .0]); return P.concat(q); }, F = foil(L ? 5 : 14);
    const X = [[0, .62, .94, -.075], [.18, .5, .84, -.075], [.66, .13, .5, -.02], [1.3, -.28, .33, .05], [1.78, -.585, .21, .11], [1.84, -.63, .185, .125], [1.885, -.69, .15, .17], [1.915, -.77, .1, .265], [1.925, -.83, .06, .33]];
    const wing = (S, th, vert) => S.map(q => F.map(p => { const z = q[1] - p[0] * q[2], t = p[1] * q[2] * th; return vert ? [t, q[0], z] : [q[0], q[3] + t, z]; }));
    for (const s of [1, -1]) {
      const m = new T.Matrix4().makeScale(s, 1, 1).setPosition(0, Y, 0), W = wing(X, 1.0); K.add(loft(W.slice(0, 6), { flip: 1 }), gr, 'than', m); K.add(loft(W.slice(5), { flip: 1, cap1: 1 }), ac, 'than', m);
      if (!L) { const top = (x, t, up) => { let i = 0; while (i < X.length - 2 && x > X[i + 1][0]) i++; const a = X[i], b = X[i + 1], k = (x - a[0]) / (b[0] - a[0]), c = mix(a[2], b[2], k), T_ = t; return [x, mix(a[3], b[3], k) + (up === -1 ? -(5 * .12 * (.2969 * sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) - .018 * sin(PI * t)) * .62 : 5 * .12 * (.2969 * sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) + .018 * sin(PI * t)) * c, mix(a[1], b[1], k) - t * c]; };
        const line = (P, w) => { const q = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 8; k++) { const t = k / 8; q.push(top(mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t))); } q.push(top(...P[P.length - 1])); K.add(tube(q.map(p => [p[0], p[1] + .0003, p[2]]), w || .0022, q.length * 2, 4, { nocap: 1 }), ln, 'than', m); };
        line([[.22, .7], [.66, .72]]); line([[.66, .72], [1.3, .74]]); line([[1.34, .74], [1.72, .74]]); for (const x of [.66, .98, 1.3, 1.34, 1.72]) line([[x, .74], [x, .99]]); line([[.24, .11], [1.76, .12]]); for (const x of [.5, .8, 1.1, 1.45]) line([[x, .01], [x, .12]]); for (const x of [.7, .9, 1.1]) line([[x, .56], [x, .72]], .0016); line([[.3, .5], [1.7, .5]], .0012);
        for (const x of [.42, .86, 1.2]) { const p = top(x, .8, -1); K.add(ball(1, 12, 8), wht, 'than', m.clone().multiply(m4(p[0], p[1] - .008, p[2] - .03, 0, 0, 0, .018, .024, .15))); } const tp = top(1.84, .1); K.add(ball(.009, 10, 6), Mt('den', { emissive: s > 0 ? '#ff2418' : '#22ff66', glow: 8 }), 'than', m.clone().multiply(m4(tp[0] + .01, tp[1], tp[2] + .01))); }
      // engine: cowl, polished lip, fan, core, pylon
      const E = new T.Matrix4().makeTranslation(s * .64, Y - .175, .36).multiply(new T.Matrix4().makeRotationX(PI / 2)), n = L ? 14 : 48, e = (P, mt, mm) => K.add(lathe(fillet(P, L ? 1 : 5), n, { crease: .7 }), mt, 'than', mm ? E.clone().multiply(mm) : E); // axis +y -> +z
      e([[.082, -.3], [.1, -.28], [.126, -.05, .2], [.13, .1, .2], [.121, .2]], wht); e([[.121, .2], [.115, .222, .02], [.1, .223, .015], [.094, .18], [.094, .1]], met); e([[.046, -.4], [.075, -.29], [.08, -.2]], met); e([[0, -.47], [.02, -.44], [.04, -.34], [.046, -.3]], dk); K.add(disc(.096, n), dk, 'than', E.clone().multiply(m4(0, .1, 0))); e([[.094, .05], [.094, .11]], dk);
      e([[.03, .1], [.026, .14, .01], [.012, .17, .01], [0, .178]], gr); if (!L) { const bl = slab([[-.006, .02], [.006, .02], [.013, .093], [-.009, .093]], .004, .0008, { bs: 1 }), bm = Mt('thepden', { color: '#7b828c' }); for (let i = 0; i < 20; i++) K.add(bl, bm, 'than', E.clone().multiply(new T.Matrix4().makeRotationY(i * TAU / 20)).multiply(m4(0, .125, 0, PI / 2, .5))); K.add(torus(.1275, .0016, 48, 4), ln, 'than', E.clone().multiply(m4(0, .05, 0))); K.add(torus(.119, .0016, 48, 4), ln, 'than', E.clone().multiply(m4(0, -.12, 0))); }
      K.add(loft([[.27, .02, .0], [.3, .035, .06], [.42, .03, .12]].map((q, i) => ring(10, a => [cos(a) * .014, -.11 + i * .055, .28 + sin(a) * .25 - i * .1])), { flip: 1 }), wht, 'than', new T.Matrix4().makeTranslation(s * .64, Y, 0));
      // tailplane
      const Tp = [[.03, -1.62, .36, .1], [.3, -1.78, .27, .13], [.68, -2.03, .13, .165], [.7, -2.06, .1, .167]]; K.add(loft(wing(Tp, .85), { cap1: 1, flip: 1 }), gr, 'than', m);
    }
    const Fi = [[.13, -1.15, .8], [.2, -1.36, .62], [.28, -1.46, .55], [.72, -1.86, .27], [.755, -1.92, .2]]; K.add(loft(wing(Fi, .9, 1), { cap1: 1 }), ac, 'than', m4(0, Y, 0));
    if (!L) { K.add(loft([[.5, -1.655, .0], [.6, -1.75, 0]].map(q => F.map(p => [(p[1]) * .385 * .93 * 1.0, q[0], mix(-1.66, -1.752, (q[0] - .5) * 10) - p[0] * mix(.41, .342, (q[0] - .5) * 10)])), {}), Mt('son', { color: acc2, rough: .3, metal: .1 }), 'than', m4(0, Y, 0, 0, 0, 0, 1.03, 1, 1)); K.add(ball(1, 24, 14), wht, 'than', m4(0, Y - .135, .2, 0, 0, 0, .17, .1, .62)); for (const z of [1.2, .6, -.4]) K.add(slab([[0, 0], [.05, 0], [.015, .05], [-.005, .05]], .006, .002), wht, 'than', m4(0, Y + .195, z, 0, PI / 2)); K.add(ball(.008, 10, 6), Mt('den', { emissive: '#ff2418', glow: 8 }), 'than', m4(0, Y + .205, .2)); }
    return K.done({ hero: { yaw: .7, pitch: .22 } });
  });

  /* ================= container ship (bow to +z) ================= */
  def('tau', (o, rnd) => {
    const K = new Kit(), L = o.lod, LZ = 2.35, D = .46, WL = .17, hc = o.mau || '#12263c';
    const beam = graph([[-2.35, .28], [-2.2, .315], [-1.7, .33], [1.3, .33], [1.75, .28], [2.1, .17], [2.35, .02]]), low = graph([[-2.35, .0], [-2.1, .03], [-1.6, .2], [-1.0, .315], [1.0, .315], [1.5, .2], [1.95, .05], [2.2, .008], [2.35, .004]]);
    const sheer = z => .035 * sst(1.2, 2.3, z), bowZ = (y) => .0 - .3 * sst(.5, .1, y), HW = (z, y) => { const t = clamp(y / D, 0, 1.2), zz = z; const a = low(zz), b = beam(zz); const k = pow(t, zz > 1 ? 1.5 : .55); return max(.003, mix(a * sst(-.05, .25, t + .1), b, k)) * (y < .05 ? sqrt(max(.02, 1 - pow(1 - y / .05, 2))) : 1); };
    const nz = L ? 16 : 70, ny = L ? 5 : 12, part = (y0, y1, m, cap) => { const R = []; for (let j = 0; j <= ny; j++) { const t = j / ny, r = []; for (let i = 0; i <= nz; i++) { const u = .5 - .5 * cos(PI * i / nz), y = mix(y0, y1, t), z = mix(-LZ + .22 * sst(.3, .02, y), LZ + bowZ(y), u), Y_ = y + sheer(z) * t * (y1 > .4 ? 1 : 0); r.push([HW(z, y), Y_, z]); } for (let i = nz - 1; i > 0; i--) r.push([-r[i][0], r[i][1], r[i][2]]); R.push(r); } K.add(loft(R, { flip: 1, cap1: cap }), m, 'than'); };
    const navy = Mt('sonmo', { color: hc, color2: '#4a2a1a', rough: .42, wear: .55, clearcoat: .3, clearcoatRoughness: .3, bump: .8 }), red = Mt('sonmo', { color: '#8e1f18', color2: '#3f1a10', rough: .55, wear: .8 }), wht = Mt('sonmo', { color: '#ecebe6', color2: '#a98d72', rough: .45, wear: .35 }), gry = Mt('sonmo', { color: '#6f7479', rough: .55 }), dk = Mt('nhuamo', { color: '#15171a' }), org = Mt('sonmo', { color: '#d8541a', rough: .5 }), win = Mt('kinhden', { rough: .08 });
    part(0, WL, red); part(WL, WL + .008, wht); part(WL + .008, D, navy, 1); const bulb = warp(ball(1, L ? 10 : 28, L ? 6 : 18), (x, y, z) => [x * .05, y * .062, z * .2]); K.add(bulb, red, 'than', m4(0, .075, 2.0));
    K.add(loft([0, 1].map(j => { const r = []; for (let i = 0; i <= 30; i++) { const z = mix(-2.33, 2.33, i / 30); r.push([beam(z) * .985, D + sheer(z) + j * .035 * (z > 1.55 ? 1.7 : .35), z]); } for (let i = 29; i > 0; i--) r.push([-r[i][0], r[i][1], r[i][2]]); return r; }), { flip: 1 }), Mt('sonmo', { color: hc, side: 'hai', rough: .5 }), 'than');
    // propeller and rudder
    K.add(slab([[0, 0], [.13, .01], [.15, .2], [.02, .2]], .02, .006), red, 'than', m4(0, .02, -2.22, 0, PI / 2)); for (let i = 0; i < 5; i++) K.add(ball(1, 8, 6), Mt('dong', {}), 'than', m4(0, .1, -2.13).multiply(new T.Matrix4().makeRotationZ(i * TAU / 5)).multiply(m4(0, .042, 0, 0, .5, 0, .024, .045, .006)));
    // containers with corrugated sides
    const ct = tex('cont', 512, 256, (g, w, h) => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h); for (let x = 16; x < w - 16; x += 16) { const q = g.createLinearGradient(x, 0, x + 16, 0); q.addColorStop(0, '#8d8d8d'); q.addColorStop(.3, '#ffffff'); q.addColorStop(.6, '#f2f2f2'); q.addColorStop(1, '#7d7d7d'); g.fillStyle = q; g.fillRect(x, 20, 16, h - 40); } g.strokeStyle = '#8a8a8a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#3b3b3b'; for (const x of [0, w - 22]) for (const y of [0, h - 22]) g.fillRect(x, y, 22, 22); const r = Bia.rng('ct'); for (let i = 0; i < 90; i++) { g.globalAlpha = r() * .25; g.fillStyle = '#4b2a16'; g.fillRect(r() * w, r() * h, 2 + r() * 4, 10 + r() * 60); } });
    const cm = Mt('sonmo', { map: ct, vc: 1, rough: .5, bump: .3 }), pal = ['#a3281c', '#1d4e86', '#c96a16', '#d8d6cf', '#27694a', '#6a2430', '#7b8188', '#d2a11c', '#16324f', '#2f8c8c'].map(C), ch = .0655, cw = .0665, cl = .3; const bays = []; for (let i = 0, z = -2.08; z < 1.72; i++) { const br = z > -1.3 && z < -.98; if (br) { z = -.97; continue; } bays.push([z + cl / 2, i]); z += cl + (i % 2 ? .035 : .012); }
    const H = {}, key = (b, i, j) => b + '.' + i + '.' + j, put = []; bays.forEach(([z, q], b) => { const nn = min(9, floor(beam(z + .16) * 2 * .97 / cw)), lim = z > 1.3 ? 3 : z > .9 ? 5 : 6; for (let i = 0; i < nn; i++) { const t = max(1, round(lim - rnd() * rnd() * 3 - (i === 0 || i === nn - 1 ? rnd() * 1.4 : 0))); for (let j = 0; j < t; j++) { H[key(b, i, j)] = 1; put.push([b, i, j, z, nn]); } } });
    const ba = D + .055, cb = L ? G() : null; for (const [b, i, j, z, nn] of put) { const c = pal[floor(rnd() * pal.length)], k = .75 + rnd() * .35, edge = !H[key(b, i, j + 1)] || !H[key(b, i - 1, j)] || !H[key(b, i + 1, j)] || !H[key(b - 1, i, j)] || !H[key(b + 1, i, j)]; if (!edge || L && rnd() < 0) continue; const g = box(cw * .965, ch * .975, cl * .985); const F = []; const hid = [H[key(b, i - 1, j)], H[key(b, i + 1, j)], j > 0, H[key(b, i, j + 1)], 0, 0]; for (let f = 0; f < 6; f++) if (!hid[f]) F.push(...g.i.slice(f * 6, f * 6 + 6)); g.i = F; for (const f of [0, 1]) { const u = f * 8; for (let q = 0; q < 4; q++) { const t = g.u[u + q * 2]; g.u[u + q * 2] = g.u[u + q * 2 + 1]; g.u[u + q * 2 + 1] = t; } } for (let q = 32; q < 48; q += 2) g.u[q] *= .3; if (L && (j < 2)) { g.i = g.i.slice(0, 12); } K.add(paint(g, [c[0] * k, c[1] * k, c[2] * k]), cm, 'than', m4((i - (nn - 1) / 2) * cw, ba + (j + .5) * ch, z)); }
    K.add(box(.6, .05, 3.5), gry, 'than', m4(0, D + .024, -.25));
    if (!L) { // lashing bridges, hatch rails
      bays.forEach(([z, q], b) => { if (q % 2 === 0) return; const zz = z + cl / 2 + .017, w = beam(zz) * .95; for (let x = -w; x <= w + .001; x += w * 2 / 9) K.add(box(.006, .17, .014), gry, 'than', m4(x, D + .13, zz)); for (const y of [.11, .2]) K.add(box(w * 2, .007, .02), gry, 'than', m4(0, D + y, zz)); });
      for (const s of [1, -1]) { const P1 = []; for (let i = 0; i <= 44; i++) { const z = mix(-2.3, 1.5, i / 44); P1.push([s * beam(z) * .975, D + .05, z]); if (i % 2 === 0) K.add(box(.003, .045, .003), wht, 'than', m4(s * beam(z) * .975, D + .035, z)); } K.add(tube(P1, .0022, 60, 4), wht, 'than'); K.add(tube(P1.map(p => [p[0], p[1] - .02, p[2]]), .0016, 60, 4), wht, 'than'); K.add(box(.012, .045, .03), dk, 'than', m4(s * .155, .36, 2.1, 0, s * .6)); K.add(torus(.018, .005, 12, 6), gry, 'than', m4(s * .165, .33, 2.11, 0, 0, PI / 2)); } }
    // superstructure
    const bz = -1.14, bw = .5, bh = .62, B = (w, h, d, x, y, z, m, r) => K.add(L ? box(w, h, d) : rbox(w, h, d, r || .006), m, 'than', m4(x, y, z)); B(bw, bh, .25, 0, D + bh / 2, bz, wht); B(.7, .055, .2, 0, D + bh + .02, bz + .01, wht, .01); B(.44, .07, .17, 0, D + bh + .075, bz, wht, .01); B(.68, .034, .204, 0, D + bh + .026, bz + .01, win, .004); B(.2, .1, .1, 0, D + bh + .15, bz - .02, wht);
    if (!L) { for (let f = 0; f < 7; f++) { const y = D + .07 + f * .082; B(bw + .03, .006, .28, 0, y - .038, bz, wht, .002); for (let i = 0; i < 9; i++) for (const s of [1, -1]) K.add(box(.026, .032, .004), win, 'than', m4((i - 4) * .052, y, bz + s * .1255)); for (let i = -1; i < 2; i++) for (const s of [1, -1]) K.add(box(.004, .032, .03), win, 'than', m4(s * .2505, y, bz + i * .07)); } for (let i = 1; i < 12; i++) K.add(box(.004, .036, .208), wht, 'than', m4(-.34 + i * .0567, D + bh + .026, bz + .01));
      K.add(cyl(.008, .24, 8), wht, 'than', m4(0, D + bh + .19, bz)); K.add(box(.1, .01, .014), wht, 'than', m4(0, D + bh + .36, bz)); K.add(box(.13, .014, .016), org, 'than', m4(0, D + bh + .3, bz + .02, 0, .4)); K.add(ball(.022, 14, 10), wht, 'than', m4(.12, D + bh + .16, bz - .02)); K.add(ball(.016, 12, 8), wht, 'than', m4(-.13, D + bh + .15, bz)); for (const s of [1, -1]) K.add(capsule(.026, .1, 14, 6), org, 'than', m4(s * .275, D + .2, bz + .0, PI / 2)); }
    // funnel
    const fz = -1.2; B(.17, .56, .14, 0, D + .5, bz - .185, navy, .02); B(.172, .09, .142, 0, D + .66, bz - .185, org, .02); for (const q of [[-.04, .02], [.04, .02], [0, -.03]]) K.add(cyl(.02, .1, L ? 6 : 16, .003), dk, 'than', m4(q[0], D + .76, bz - .185 + q[1]));
    if (!L) { // forecastle: mast, winches
      K.add(cyl(.009, .3, 8), wht, 'than', m4(0, D + .04, 1.95)); K.add(box(.06, .006, .01), wht, 'than', m4(0, D + .26, 1.95)); for (const s of [1, -1]) { K.add(cyl(.022, .07, 16, .004), gry, 'than', m4(s * .07 - .035, D + .07, 1.84, 0, 0, -PI / 2)); K.add(cyl(.01, .03, 10), dk, 'than', m4(s * .1, D + .035, 1.98)); } K.add(box(.4, .07, .01), gry, 'than', m4(0, D + .07, 1.7)); }
    return K.done({ hero: { yaw: .78, pitch: .2 } });
  });

  /* ================= iceberg ================= */
  def('tangbang', (o, rnd) => {
    const K = new Kit(), L = o.lod, WLY = 1.42; // most of it is under the line
    const mk = (c, r, n, ys, up) => { const P = []; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + rnd() * .9, s = sqrt(1 - y * y), q = V(cos(a) * s + (rnd() - .5) * .35, y * ys + (rnd() - .5) * .3, sin(a) * s + (rnd() - .5) * .35).normalize(); P.push([q.x, q.y, q.z, r * (.8 + rnd() * .34)]); } return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let d = -9; for (const p of P) { const e = x * p[0] + y * p[1] + z * p[2] - p[3]; if (e > d) d = e; } return d; }; };
    const below = [mk([0, .78, 0], .72, 26, .8), mk([.38, .85, .12], .48, 20, .8), mk([-.42, .9, -.1], .48, 20, .8), mk([.06, .3, .04], .42, 20, 1), mk([-.1, .98, .38], .4, 18, .8)], tall = (c, h, w, n) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * .5, t = .28 + rnd() * .3; P.push([cos(a) * cos(t), sin(t), sin(a) * cos(t), w * (.8 + rnd() * .4) + .0]); } for (let i = 0; i < 3; i++) { const a = rnd() * 6; P.push([cos(a) * .5, .87, sin(a) * .5, h * (.72 + rnd() * .1)]); } return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let d = -y - .6; for (const p of P) { const e = x * p[0] + y * p[1] + z * p[2] - p[3]; if (e > d) d = e; } return d; }; };
    const above = [tall([.02, WLY, -.02], .95, .36, 9), tall([-.38, WLY, .06], .5, .3, 8), tall([.42, WLY, .06], .42, .28, 8), tall([.14, WLY, .3], .3, .24, 7)];
    const f0 = (x, y, z) => { let d = 9; if (y > WLY - .35) for (const g of above) d = smin(d, g(x, y, z), .02); if (y < WLY + .25) for (const g of below) d = smin(d, max(g(x, y, z), y - WLY - .1), .03); else d = min(d, y - WLY - .1 + .0); return d; };
    const f = (x, y, z) => { let d = f0(x, y, z); if (abs(d) < .12) { const u = y < WLY - .03; const a = abs(noise(x * 4.3 + 3, y * 3.1, z * 4.3)), b = noise(x * 9, y * 9, z * 9); d += u ? .03 * (1 - a * 2) + .014 * b : .018 * (1 - a * 2.4) + .008 * b; d += .035 * exp(-pow((y - WLY + .015) / .035, 2)); if (!u) d += .012 * abs(sin(y * 26 + x * 3 + 2 * noise(x * 3, y * 3, z * 3))) * sst(.5, 0, abs(noise(x * 2, 5, z * 2)) * 2); } return d; };
    const deep = C('#021a33'), blue = C('#0a5f93'), cyan = C('#48b9d8'), snow = C('#f4fbff'), ice = C('#a9dcee');
    const col = (x, y, z, nx, ny, nz) => { const a = open(f, x, y, z, nx, ny, nz, .16), n = fbm(x * 4, y * 4, z * 4, 3); if (y > WLY - .02) { const s = sst(-.1, .55, ny + n * .5); return cmix(C('#1f7ea6'), cmix(ice, snow, s), sst(.1, .75, a + n * .15)); } const t = clamp((WLY - y) / 1.3, 0, 1); let c = cmix(cyan, blue, sst(0, .4, t + n * .12)); c = cmix(c, deep, sst(.3, 1, t + n * .1)); c = cmix(c, cmix(cyan, snow, .4), clamp(ny * .7 * (1 - t) + n * .25, 0, .7)); return cmix([c[0] * .25, c[1] * .3, c[2] * .4], c, sst(.1, .7, a)); };
    const g = carve(f, [-1.25, -.3, -1.1], [1.25, 2.5, 1.1], L ? .17 : .045, { lip: 1.5, steps: 2, eps: .18, color: col }), up = G(), dn = G(); // cut at the waterline by triangle
    for (const [q, t] of [[up, 1], [dn, 0]]) { q.c = []; const mp = new Int32Array(g.p.length / 3).fill(-1); for (let i = 0; i < g.i.length; i += 3) { const y = (g.p[g.i[i] * 3 + 1] + g.p[g.i[i + 1] * 3 + 1] + g.p[g.i[i + 2] * 3 + 1]) / 3; if ((y > WLY ? 1 : 0) !== t) continue; for (let k = 0; k < 3; k++) { const v = g.i[i + k]; if (mp[v] < 0) { mp[v] = q.p.length / 3; for (let m = 0; m < 3; m++) { q.p.push(g.p[v * 3 + m]); q.n.push(g.n[v * 3 + m]); q.c.push(g.c[v * 3 + m]); } q.u.push(0, 0); } q.i.push(mp[v]); } } }
    K.add(up, Mt('bang', { vc: 1, transmission: 0, rough: .42, bump: .5, clearcoat: .35, clearcoatRoughness: .3, color2: '#dff4fb' }), 'tren'); K.add(dn, Mt('bang', { vc: 1, transmission: 0, rough: .2, bump: .8, clearcoat: .7, clearcoatRoughness: .12, emissive: '#04304f', glow: .35 }), 'duoi');
    return K.done({ hero: { yaw: .4, pitch: .02 }, split: ['tren', 'duoi'] });
  });
})(typeof window !== 'undefined' ? window : globalThis);
