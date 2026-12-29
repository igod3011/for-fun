/* Tau.Cabin – the carriage around the window: wall, frame, curtain, table, the traveller's things, the ticket and the specialties.
   Everything is procedural. The cabin is drawn in the world's scene but through its own lens (uP: off-axis projection laid out from the
   screen size and the UI insets), at the very front of the depth range, so it needs nothing from the world's camera.
   Nine draw calls: room, things, their shadows, clear glass, curtain, window pane, steam. The CPU only moves uniforms. */
(function (root) {
  'use strict';
  const Tau = root.Tau = root.Tau || {};
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---------------------------------------------------------------- mesh builder */
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const cc = {};
  // '#rrggbb' or a tint slot 'A'..'D' (per instance colour), optionally '*0.8' to darken
  function colour(c) {
    let r = cc[c]; if (r) return r;
    const [base, k] = c.split('*'), m = k ? parseFloat(k) : 1;
    if (base.length === 1) r = [m, m, m, 'ABCD'.indexOf(base) + 1];
    else { const h = parseInt(base.slice(1), 16); r = [lin(h >> 16 & 255) * m, lin(h >> 8 & 255) * m, lin(h & 255) * m, 0]; }
    return cc[c] = r;
  }
  class M {
    constructor(q) {
      this.q = q; this.p = []; this.n = []; this.c = []; this.ap = []; this.aq = []; this.ar = []; this.ix = [];
      this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; this.st = []; this.yaw = 0; this.sc = 1;
      this.j = null; this.glow = 0; this.bit = 0; this.walk = 0; this.lamp = null; this.nv = 0; this.uv = []; this.mat = 0; this.gloss = 0.2; this.slot = 0; this.ao = 0.5;
    }
    seg(n) { return max(3, Math.round(n * (this.q ? 0.86 : 0.6))); }
    // nested transform: translate, yaw, pitch(z), roll(x), scale
    push(x, y, z, ry = 0, rz = 0, rx = 0, s = 1) {
      this.st.push([this.m, this.yaw, this.sc]);
      const a = cos(ry), b = sin(ry), c = cos(rz), d = sin(rz), e = cos(rx), f = sin(rx);
      // Ry * Rz * Rx
      const r = [a * c, -a * d * e + b * f, a * d * f + b * e, d, c * e, -c * f, -b * c, b * d * e + a * f, -b * d * f + a * e], o = this.m, n = new Array(12), t = [x, y, z];
      for (let i = 0; i < 3; i++) {
        for (let k = 0; k < 3; k++) n[i * 4 + k] = (o[i * 4] * r[k] + o[i * 4 + 1] * r[3 + k] + o[i * 4 + 2] * r[6 + k]) * s;
        n[i * 4 + 3] = o[i * 4] * t[0] + o[i * 4 + 1] * t[1] + o[i * 4 + 2] * t[2] + o[i * 4 + 3];
      }
      this.m = n; this.yaw += ry; this.sc *= s; return this;
    }
    pop() { [this.m, this.yaw, this.sc] = this.st.pop(); return this; }
    tp(p) { const m = this.m; return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]]; }
    joint(t, x, y, z, amp = 1, ph = 0, freq = 1, fn) { this.j = t ? { t, p: this.tp([x, y, z]), amp, ph, freq, yaw: this.yaw, fn } : null; return this; }
    off() { this.j = null; return this; }
    with(f, bit) { const b = this.bit; this.bit = bit; f(); this.bit = b; return this; }
    v(P, N, c, k, u, w) {
      const m = this.m, p = this.tp(P), s = this.sc, j = this.j;
      const nx = (m[0] * N[0] + m[1] * N[1] + m[2] * N[2]) / s, ny = (m[4] * N[0] + m[5] * N[1] + m[6] * N[2]) / s, nz = (m[8] * N[0] + m[9] * N[1] + m[10] * N[2]) / s;
      const sh = (k === undefined ? 1 : k) * (this.ao ? (0.80 + 0.20 * (ny * 0.5 + 0.5)) * (0.72 + 0.28 * smooth(0, this.ao, p[1])) : 1);
      this.p.push(p[0], p[1], p[2]); this.n.push(nx, ny, nz); this.c.push(c[0] * sh, c[1] * sh, c[2] * sh); this.uv.push(u || 0, w || 0);
      this.aq.push(this.mat, this.gloss, this.glow, this.slot);
      if (j) { this.ap.push(j.t, j.p[0], j.p[1], j.p[2]); this.ar.push(j.fn ? j.fn(P) : j.amp, j.ph, j.yaw, j.freq); } else { this.ap.push(0, 0, 0, 0); this.ar.push(0, 0, 0, 0); }
      return this.nv++;
    }
    mt(mat, gloss) { this.mat = mat; if (gloss !== undefined) this.gloss = gloss; return this; }
    lathe(prof, col, o = {}) { return this.loft(prof.map(q => [o.x || 0, q[1], o.z || 0, q[0]]), col, Object.assign({ n: 26, cap: 'n', T: [0, 1, 0] }, o)); }
    quad(a, b, c, d, n, col, k = 1, uv = [0, 0, 1, 1]) { const C = colour(col), i = this.v(a, n, C, k, uv[0], uv[1]); this.v(b, n, C, k, uv[2], uv[1]); this.v(c, n, C, k, uv[2], uv[3]); this.v(d, n, C, k, uv[0], uv[3]); this.ix.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
    build(THREE) {
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.uv, 2));
      g.setAttribute('aP', f(this.ap, 4)); g.setAttribute('aQ', f(this.aq, 4)); g.setAttribute('aR', f(this.ar, 4)); g.setIndex(this.ix);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); return g;
    }
    /* loft: rings along a path. stations [x,y,z,a,b]: a = half width on the side axis (z by default), b = the other one.
       o: n segments, e superellipse exponent (2 round, 4 boxy), cap 'r' round | 'f' flat | 'n' none (or two letters start,end), side axis, k0/k1 shade */
    loft(st, col, o = {}) {
      let big = 0; for (const q of st) big = max(big, q[3], q[4] || 0); // thin parts get few segments: they are a pixel or two wide
      const c = colour(col), n = this.fine ? this.seg(o.n || 7) : big < 0.026 ? 3 : big < 0.036 ? 4 : big < 0.06 ? min(5, this.seg(o.n || 7)) : this.seg(o.n || 7), e = 2 / (o.e || 2), cap = o.cap || 'r', c0 = cap[0], c1 = cap[1] || cap[0];
      const A = st[0], Z = st[st.length - 1], dir = nrm([Z[0] - A[0], Z[1] - A[1], Z[2] - A[2]]);
      let side = o.side || (abs(dir[2]) > 0.86 ? [1, 0, 0] : [0, 0, 1]);
      const rings = [], fr = [];
      for (let i = 0; i < st.length; i++) {
        const a = st[max(0, i - 1)], b = st[min(st.length - 1, i + 1)];
        let T = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (o.T) T = o.T;
        const d = dot(side, T), S = nrm([side[0] - T[0] * d, side[1] - T[1] * d, side[2] - T[2] * d]), N = cross(T, S);
        fr.push([T, S, N]);
      }
      const ring = (s, f, off, k) => rings.push([s[0] + f[0][0] * off, s[1] + f[0][1] * off, s[2] + f[0][2] * off, s[3] * k, (s[4] === undefined ? s[3] : s[4]) * k, f]);
      const hem = !this.fine && big < 0.055 ? [] : this.q && big > 0.115 ? [[0.92, 0.42], [0.62, 0.8]] : [[0.75, 0.62]];
      const rc = s => min(s[3], s[4] === undefined ? s[3] : s[4]) * (o.ck || 1) * (hem.length ? 1 : 0.6);
      if (c0 === 'r') { ring(A, fr[0], -rc(A), 0.02); for (let i = hem.length - 1; i >= 0; i--) ring(A, fr[0], -rc(A) * hem[i][1], hem[i][0]); }
      st.forEach((s, i) => ring(s, fr[i], 0, 1));
      const lf = fr[fr.length - 1];
      if (c1 === 'r') { for (const h of hem) ring(Z, lf, rc(Z) * h[1], h[0]); ring(Z, lf, rc(Z), 0.02); }
      const R = rings.length, P = [], N = [];
      for (const g of rings) for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n * TAU, x = cos(t), y = sin(t), X = Math.sign(x) * Math.pow(abs(x), e) * g[3], Y = Math.sign(y) * Math.pow(abs(y), e) * g[4], S = g[5][1], Q = g[5][2];
        P.push([g[0] + S[0] * X + Q[0] * Y, g[1] + S[1] * X + Q[1] * Y, g[2] + S[2] * X + Q[2] * Y]); N.push([0, 0, 0]);
      }
      const F = []; const quad = (a, b, d, e2) => { F.push(a, b, d, a, d, e2); };
      for (let i = 0; i < R - 1; i++) for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; quad(i * n + k, i * n + k2, (i + 1) * n + k2, (i + 1) * n + k); }
      let sg = 0;
      for (let i = 0; i < F.length; i += 3) {
        const a = P[F[i]], b = P[F[i + 1]], d = P[F[i + 2]], u = cross(sub(b, a), sub(d, a));
        for (let k = 0; k < 3; k++) { const t = N[F[i + k]]; t[0] += u[0]; t[1] += u[1]; t[2] += u[2]; }
        const g = rings[Math.floor(F[i] / n)]; sg += dot(u, sub(a, g));
      }
      const s = sg < 0 ? -1 : 1, base = this.nv, k0 = o.k0 === undefined ? 1 : o.k0, k1 = o.k1 === undefined ? 1 : o.k1;
      for (let i = 0; i < P.length; i++) { const u = nrm(N[i]); this.v(P[i], [u[0] * s, u[1] * s, u[2] * s], c, lerp(k0, k1, Math.floor(i / n) / (R - 1))); }
      for (let i = 0; i < F.length; i++) this.ix.push(base + F[i]);
      const flat = (ri, sgn) => {
        const T = rings[ri][5][0], b2 = this.nv; for (let k = 0; k < n; k++) this.v(P[ri * n + k], [T[0] * sgn, T[1] * sgn, T[2] * sgn], c, ri ? k1 : k0);
        for (let k = 1; k < n - 1; k++) this.ix.push(b2, b2 + k, b2 + k + 1);
      };
      if (c0 === 'f') flat(0, -1); if (c1 === 'f') flat(R - 1, 1);
      return this;
    }
    limb(a, b, r0, r1, col, n = 6, cap = 'r') { return this.loft([[a[0], a[1], a[2], r0], [b[0], b[1], b[2], r1 === undefined ? r0 : r1]], col, { n, cap }); }
    rod(a, b, r, col, n = 4) { return this.loft([[a[0], a[1], a[2], r], [b[0], b[1], b[2], r]], col, { n, cap: 'n' }); }
    cyl(a, b, r0, r1, col, n = 9, o = {}) { return this.loft([[a[0], a[1], a[2], r0], [b[0], b[1], b[2], r1]], col, Object.assign({ n, cap: 'f' }, o)); }
    ball(x, y, z, rx, ry, rz, col, n = 8, o = {}) {
      const R0 = max(rx, ry, rz), h = o.rows ? (this.q ? o.rows : 3) : R0 < 0.06 && !this.fine ? 4 : this.q ? 6 : 4, s = [], a = o.a0 === undefined ? 0 : o.a0, b = o.a1 === undefined ? 1 : o.a1;
      for (let i = 0; i <= h; i++) { const t = lerp(a, b, i / h) * PI, k = max(0.02, sin(t)); s.push([x, y - cos(t) * ry, z, rz * k, rx * k]); }
      return this.loft(s, col, Object.assign({ n, cap: 'n', T: [0, 1, 0] }, o));
    }
    dot(x, y, z, r, col) { // octahedron: berries, petals
      const c = colour(col), b = this.nv, d = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1]];
      for (const k of d) this.v([x + k[0] * r, y + k[1] * r, z + k[2] * r], k, c);
      for (const f of [0, 1, 2, 1, 3, 2, 3, 4, 2, 4, 0, 2, 1, 0, 5, 3, 1, 5, 4, 3, 5, 0, 4, 5]) this.ix.push(b + f);
      return this;
    }
    bloom(x, y, z, d, r, col, k = 5) { // little flat flower looking along d
      const c = colour(col), t = nrm(abs(d[1]) < 0.9 ? cross([0, 1, 0], d) : cross([1, 0, 0], d)), u = cross(d, t), o = this.v([x + d[0] * r * 0.45, y + d[1] * r * 0.45, z + d[2] * r * 0.45], d, c, 0.72), b = this.nv, a0 = x * 31 + y * 17;
      for (let i = 0; i < k; i++) { const a = a0 + i / k * TAU, A = cos(a), B = sin(a); this.v([x + (t[0] * A + u[0] * B) * r, y + (t[1] * A + u[1] * B) * r, z + (t[2] * A + u[2] * B) * r], nrm([d[0] + (t[0] * A + u[0] * B) * 0.5, d[1] + (t[1] * A + u[1] * B) * 0.5, d[2] + (t[2] * A + u[2] * B) * 0.5]), c, 1.12); }
      for (let i = 0; i < k; i++) this.ix.push(o, b + i, b + (i + 1) % k); return this;
    }
    box(x, y, z, sx, sy, sz, col, r = 0.015) { // chamfered box, centre + full sizes
      const c = colour(col), h = [sx / 2, sy / 2, sz / 2], id = {}; r = min(r, h[0] * 0.8, h[1] * 0.8, h[2] * 0.8); if (!this.fine && r < (this.q ? 0.012 : 0.03)) r = 0;
      const at = (ax, s) => { // corner vertex belonging to face ax
        const k = ax + '' + s; if (id[k] !== undefined) return id[k];
        const p = [0, 1, 2].map(i => s[i] * (i === ax ? h[i] : h[i] - r)), n = [0, 0, 0]; n[ax] = s[ax];
        return id[k] = this.v([x + p[0], y + p[1], z + p[2]], n, c);
      };
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
        const b = (ax + 1) % 3, d = (ax + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => { const t = [0, 0, 0]; t[ax] = s; t[b] = k[0]; t[d] = k[1]; return at(ax, t); });
        this.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
      if (r > 0.0001) {
        for (let ax = 0; ax < 3; ax++) { const b = (ax + 1) % 3, d = (ax + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) {
          const u = [0, 0, 0], w = [0, 0, 0]; u[b] = w[b] = s; u[d] = w[d] = t; u[ax] = -1; w[ax] = 1;
          const q = [at(b, u), at(b, w), at(d, w), at(d, u)]; this.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
        } }
        if (this.q) for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) this.ix.push(at(0, [a, b, d]), at(1, [a, b, d]), at(2, [a, b, d]));
      }
      return this;
    }
    tube(pts, r, col, n = 5, cap = 'r') { return this.loft(pts.map(p => [p[0], p[1], p[2], p[3] || r]), col, { n, cap }); }
    torus(x, y, z, R, r, col, n = 16, k = 5, a0 = 0, a1 = TAU, rz = r) { // in the xy plane
      const c = colour(col), full = a1 - a0 > 6.2; n = this.seg(n); k = this.q ? k : 4; const b = this.nv, rows = full ? n : n + 1;
      for (let i = 0; i < rows; i++) { const t = a0 + (a1 - a0) * i / n; for (let s = 0; s < k; s++) { const u = (s + 0.5) / k * TAU, q = R + cos(u) * r; this.v([x + cos(t) * q, y + sin(t) * q, z + sin(u) * rz], [cos(t) * cos(u), sin(t) * cos(u), sin(u)], c); } }
      for (let i = 0; i < n; i++) for (let s = 0; s < k; s++) { const i2 = full ? (i + 1) % n : i + 1, s2 = (s + 1) % k; this.ix.push(b + i * k + s, b + i2 * k + s, b + i2 * k + s2, b + i * k + s, b + i2 * k + s2, b + i * k + s2); }
      return this;
    }
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // middle joint of a two bone limb, bending towards dir
  function ik(a, b, l1, l2, dir) {
    const d = sub(b, a), L = min(Math.hypot(d[0], d[1], d[2]), (l1 + l2) * 0.998), u = nrm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(max(0, l1 * l1 - x * x));
    const k = dot(dir, u), w = nrm([dir[0] - u[0] * k, dir[1] - u[1] * k, dir[2] - u[2] * k]);
    return [a[0] + u[0] * x + w[0] * h, a[1] + u[1] * x + w[1] * h, a[2] + u[2] * x + w[2] * h];
  }
  // regions of the paper atlas: [u0, v0, u1, v1]
  const AW = 1024, reg = (x, y, w, h) => [x / AW, 1 - (y + h) / AW, (x + w) / AW, 1 - y / AW];
  const ATL = { ve: reg(2, 2, 700, 408), vo: reg(2, 420, 640, 400), khoai: reg(716, 4, 300, 150), meside: reg(716, 162, 300, 56), me: reg(716, 226, 300, 150), bua: reg(716, 384, 120, 160) };

  Tau.Mesh = { M, colour, lin, ik, dot, sub, cross, nrm, lerp, clamp, smooth };

  /* ---------------------------------------------------------------- materials (aQ.x) */
  const PLAIN = 0, WALL = 1, STEEL = 2, WOOD = 3, FOOD = 4, ATLAS = 5, CLOTH = 6, LEAF = 7, GLAZE = 8, CANDY = 9, LIQUID = 10;
  const rng = s => Tau.rng(s);

  /* ---------------------------------------------------------------- the specialties. 1 unit = 10 cm, standing on y = 0, footprint about 1 unit wide.
     h: height, r: shadow radius, steam: hot */
  const plate = (m, r, col = '#f3efe2', rim) => { m.mt(GLAZE, 0.75); m.lathe([[r * 0.55, 0], [r * 0.6, 0.02], [r * 0.97, 0.085], [r, 0.095], [r * 0.985, 0.105], [r * 0.7, 0.05], [r * 0.4, 0.04], [0.004, 0.04]], col, { n: 24 }); if (rim) { m.lathe([[r * 0.93, 0.0945], [r * 0.9, 0.0885]], rim, { n: 24 }); } };
  const bowl = (m, r, h, col, band) => {
    m.mt(GLAZE, 0.8); m.lathe([[r * 0.42, 0], [r * 0.44, 0.05], [r * 0.5, 0.07], [r * 0.78, h * 0.42], [r * 0.95, h * 0.8], [r, h], [r * 0.965, h * 1.01], [r * 0.9, h * 0.86], [r * 0.8, h * 0.7]], col, { n: 24 });
    if (band) for (const b of band) m.lathe([[r * lerp(0.79, 0.955, b[0]) + 0.004, h * lerp(0.43, 0.8, b[0])], [r * lerp(0.79, 0.955, b[1]) + 0.004, h * lerp(0.43, 0.8, b[1])]], b[2], { n: 24 });
  };
  const soup = (m, r, y, col) => { m.mt(FOOD, 0.85); m.lathe([[r, y - 0.02], [r, y], [r * 0.6, y + 0.012], [0.004, y + 0.015]], col, { n: 24 }); };
  const leaf = (m, x, y, z, yaw, L, w, col, curl = 0.1, pitch = 0) => { // a blade along +x
    m.mt(LEAF, 0.45); m.push(x, y, z, yaw, pitch); const st = []; for (let i = 0; i <= 5; i++) { const u = i / 5; st.push([u * L, sin(u * PI) * curl, 0, max(0.004, w * Math.pow(sin(PI * min(1, u * 0.93 + 0.07)), 0.8)), 0.008]); } m.loft(st, col, { n: 6, cap: 'n', T: [1, 0, 0] }); m.pop();
  };
  const herb = (m, x, y, z, s, rnd, col = '#4f9a38') => { for (let i = 0; i < 3; i++) leaf(m, x, y, z, rnd() * TAU, s * (0.7 + rnd() * 0.5), s * 0.26, i % 2 ? col : '#6db648', s * 0.25, 0.3 * rnd()); };
  const scal = (m, n, r, y, rnd, col = '#58a53c') => { m.mt(FOOD, 0.5); for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * r, x = cos(a) * q, z = sin(a) * q; m.loft([[x, y, z, 0.026, 0.026], [x, y + 0.02, z, 0.026, 0.026]], i % 3 ? col : '#a9d66b', { n: 6, cap: 'f', T: [0, 1, 0] }); } };
  const chilli = (m, x, y, z, yaw, s = 1) => { m.mt(FOOD, 0.9); m.push(x, y, z, yaw, 0, 0, s); m.tube([[0, 0, 0, 0.032], [0.1, 0.012, 0.01, 0.034], [0.2, 0.0, 0.035, 0.02], [0.27, -0.005, 0.07, 0.004]], 0.03, '#d8281a', 6); m.tube([[0, 0, 0, 0.022], [-0.07, 0.015, 0, 0.009]], 0.01, '#4c8a34', 5); m.pop(); };
  const noodles = (m, r, y, col, rnd, n = 10) => { m.mt(FOOD, 0.55); for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = rnd() * r * 0.45, cx = cos(a) * q, cz = sin(a) * q, R = r * (0.25 + rnd() * 0.3), b = rnd() * TAU, pts = []; for (let k = 0; k <= 6; k++) { const t = b + k * 0.62; pts.push([cx + cos(t) * R, y + 0.045 * sin(k * 1.3 + i) + 0.05 * (1 - q / r), cz + sin(t) * R * 0.85]); } m.tube(pts, 0.03, i % 3 ? col : col + '*0.9', 5, 'r'); } };
  const pomelo = (m, r, col, pear) => {
    m.mt(FOOD, 0.35); const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * PI, k = sin(t), y = r * 0.94 * (1 - cos(t)); p.push([max(0.004, k * r * (pear ? 1 - 0.16 * smooth(0.45, 1, i / 14) : 1)), y + (pear ? 0.24 * r * smooth(0.5, 1, i / 14) : 0) - (i === 14 ? 0.02 : 0)]); }
    m.lathe(p, col, { n: 26, k0: 0.9 }); const top = p[14][1]; m.mt(PLAIN, 0.1); m.tube([[0, top - 0.02, 0, 0.03], [0.03, top + 0.1, 0, 0.022]], 0.02, '#6d5a34', 5);
    leaf(m, 0.02, top + 0.05, 0, 0.5, 0.52, 0.13, '#3c8036', 0.1, 0.12); leaf(m, 0.02, top + 0.05, 0, 2.9, 0.4, 0.11, '#4f9640', 0.06, 0.25);
  };
  const wedge = (m, x, y, z, yaw, s, flesh, roll = 0) => { // a peeled segment lying on its back: flesh crescent with a pale skin
    m.push(x, y, z, yaw, 0, roll, s); m.mt(CANDY, 0.75); const a = []; for (let i = 0; i <= 8; i++) { const t = lerp(-1.25, 1.25, i / 8); a.push([sin(t) * 0.36, 0.36 - cos(t) * 0.36 + 0.08, 0, 0.02 + 0.085 * cos(t * 1.2), 0.02 + 0.09 * cos(t * 1.2)]); } m.loft(a, flesh, { n: 8 });
    m.mt(PLAIN, 0.2); m.loft(a.map(q => [q[0] * 1.06, q[1] - 0.045, 0, q[3] * 0.75, q[4] * 0.62]), '#f6ecd2', { n: 7 }); m.mt(CANDY, 0.9);
    for (let i = 0; i < 9; i++) { const t = lerp(-1, 1, i / 8); m.push(sin(t) * 0.33, 0.36 - cos(t) * 0.3 + 0.11, (i % 2 - 0.5) * 0.05, 0, t); m.ball(0, 0, 0, 0.02, 0.05, 0.028, flesh, 5, { rows: 4 }); m.pop(); } m.pop();
  };

  const ITEMS = {
    tra: { h: 0.6, r: 0.5, steam: 1, f(m) { // blue and white cup with a lid ajar on its saucer
      plate(m, 0.5, '#f4f1e8', '#3565a8');
      m.push(0, 0.05, 0); m.mt(GLAZE, 0.9); m.lathe([[0.17, 0], [0.18, 0.04], [0.27, 0.14], [0.315, 0.3], [0.33, 0.43], [0.315, 0.435], [0.295, 0.36]], '#f7f5ee'); m.lathe([[0.302, 0.235], [0.312, 0.27]], '#3565a8'); m.lathe([[0.324, 0.36], [0.33, 0.385]], '#3565a8');
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; m.push(cos(a) * 0.316, 0.315, sin(a) * 0.316, -a); m.ball(0, 0, 0, 0.009, 0.028, 0.04, '#3f74bd', 6, { rows: 4 }); m.pop(); }
      m.mt(CANDY, 1); m.lathe([[0.3, 0.36], [0.2, 0.365], [0.004, 0.367]], '#a9671c'); m.pop();
      m.push(0.36, 0.1, 0.16, 0.4, -0.95); m.mt(GLAZE, 0.9); m.lathe([[0.004, 0.0], [0.1, 0.01], [0.24, 0.04], [0.27, 0.075], [0.255, 0.085], [0.1, 0.06], [0.05, 0.1], [0.055, 0.13], [0.004, 0.14]], '#f4f1e8', { n: 18 }); m.pop();
      m.mt(LEAF, 0.2); for (let i = 0; i < 3; i++) leaf(m, -0.1 + i * 0.07, 0.428, 0.05 - i * 0.06, i * 2, 0.1, 0.02, '#4a3a18', 0.01);
    } },
    banhcuon: { h: 0.35, r: 0.6, f(m) {
      const r = rng('bc'); plate(m, 0.62, '#eef0ea', '#6aa0b8'); m.mt(CANDY, 0.7);
      for (let i = 0; i < 6; i++) { const x = -0.34 + (i % 3) * 0.215, y = 0.11 + (i > 2 ? 0.12 : 0), z = i > 2 ? -0.02 : 0.03, L = 0.3; m.push(x + (i > 2 ? 0.08 : 0), y, z, PI / 2 + 0.25 + (r() - 0.5) * 0.12); m.loft([[-L, 0, 0, 0.075, 0.045], [-L * 0.7, 0.01, 0, 0.1, 0.075], [0, 0.015, 0, 0.105, 0.082], [L * 0.7, 0.01, 0, 0.1, 0.075], [L, 0, 0, 0.075, 0.045]], '#fbf6ea', { n: 10, ck: 0.4 }); m.pop(); }
      m.mt(FOOD, 0.4); for (let i = 0; i < 26; i++) { const x = -0.25 + r() * 0.42, z = -0.22 + r() * 0.42; m.push(x, 0.292 + r() * 0.02, z, r() * TAU, r() * 0.6); m.box(0, 0, 0, 0.065, 0.014, 0.022, i % 3 ? '#a8571b' : '#d98d35', 0); m.pop(); }
      for (let i = 0; i < 3; i++) { m.push(0.4 - i * 0.03, 0.12 + i * 0.035, 0.12 - i * 0.16, 0.3, 0.35); m.mt(FOOD, 0.5); m.cyl([0, -0.022, 0], [0, 0.022, 0], 0.125, 0.125, '#e9bfa0', 16); m.lathe([[0.128, -0.022], [0.128, 0.022]], '#b9713e', { n: 16 }); m.pop(); }
      herb(m, -0.42, 0.13, -0.2, 0.2, r); chilli(m, 0.28, 0.16, 0.36, 2.8, 0.7);
    } },
    keosiuchau: { h: 0.4, r: 0.5, f(m) {
      const r = rng('sc'); m.mt(PLAIN, 0.15); m.push(0, 0, 0, 0.18); m.box(0, 0.012, 0, 0.98, 0.016, 0.74, '#e9425a', 0); m.box(0, 0.022, 0, 0.9, 0.012, 0.66, '#fbf3df', 0); m.pop();
      for (let i = 0; i < 9; i++) { const l = i < 5 ? 0 : i < 8 ? 1 : 2, k = l === 0 ? i : l === 1 ? i - 5 : 0; m.push((l === 0 ? [-0.3, 0, 0.3, -0.15, 0.16][k] : l === 1 ? [-0.18, 0.13, 0.0][k] : 0.02), 0.09 + l * 0.115, (l === 0 ? [-0.14, -0.17, -0.12, 0.15, 0.17][k] : l === 1 ? [-0.02, -0.06, 0.15][k] : 0.02), (r() - 0.5) * 0.7 + l * 0.35, 0, 0); m.mt(CANDY, 0.75); m.box(0, 0, 0, 0.27, 0.1, 0.24, i % 2 ? '#d98a2b' : '#c97419', 0.03); m.mt(FOOD, 0.4); for (let q = 0; q < 7; q++) m.ball((r() - 0.5) * 0.2, 0.047, (r() - 0.5) * 0.17, 0.027, 0.014, 0.019, q % 3 ? '#f2d9a2' : '#e0b06a', 5, { rows: 3 }); m.pop(); }
      m.mt(PLAIN, 0); for (let i = 0; i < 24; i++) { const a = r() * TAU, q = 0.2 + r() * 0.24; m.dot(cos(a) * q, 0.034, sin(a) * q * 0.75, 0.01 + r() * 0.008, '#fffaf0'); }
    } },
    comchay: { h: 0.62, r: 0.55, f(m) {
      const r = rng('cc'), disc = (R, seed) => { m.mt(FOOD, 0.4); m.lathe([[0.004, 0], [R * 0.95, 0.0], [R, 0.035], [R * 0.95, 0.07], [0.004, 0.065]], '#e2a53f', { n: 22 }); for (let i = 0; i < 30; i++) { const a = i * 2.4, q = R * 0.95 * Math.sqrt((i + 0.5) / 30); m.ball(cos(a) * q, 0.066, sin(a) * q, 0.066, 0.03 + r() * 0.018, 0.05, ['#f3c868', '#e9b04a', '#f7d98a', '#d4902f'][i % 4], 5, { rows: 3 }); } };
      m.push(-0.03, 0.0, 0.03, 0.2); disc(0.46); m.pop(); m.push(0.06, 0.1, 0.0, 1.2, 0.04); disc(0.43); m.pop(); m.push(-0.02, 0.33, -0.2, 0, 0, 1.05); disc(0.36); m.pop();
      m.mt(CLOTH, 0.1); for (let i = 0; i < 22; i++) { const a = r() * TAU, q = r() * 0.2, x = 0.12 + cos(a) * q, z = 0.14 + sin(a) * q * 0.8; m.push(x, 0.2 + (0.2 - q) * 0.45, z, r() * TAU, (r() - 0.5)); m.box(0, 0, 0, 0.12, 0.013, 0.013, i % 3 ? '#c8702a' : '#e39a48', 0); m.pop(); } scal(m, 5, 0.1, 0.3, r);
    } },
    nemchua: { h: 0.4, r: 0.55, f(m) {
      const r = rng('nc');
      // rubber bands need to run around x: build them as thin tori
      const nem = (x, y, z, yaw, open) => { m.push(x, y, z, yaw); m.mt(LEAF, 0.55); const e = open ? 0.0 : 0.42; m.loft([[-0.43, 0, 0, 0.1, 0.095], [-0.4, 0, 0, 0.115, 0.108], [e - 0.02, 0, 0, 0.115, 0.108], [e, 0, 0, 0.1, 0.095]], open ? '#5b9a3c' : ['#3f7a30', '#4a8836', '#386f2c'][Math.floor(r() * 3)], { n: 9, cap: 'f', e: 2.6 }); m.mt(PLAIN, 0.45); for (const q of open ? [-0.27] : [-0.27, 0.0, 0.27]) { m.push(q, 0, 0, PI / 2); m.torus(0, 0, 0, 0.118, 0.016, '#e6402e', 11, 4); m.pop(); }
        if (open) { m.mt(CANDY, 0.6); m.loft([[-0.02, 0, 0, 0.075, 0.075], [0.34, 0, 0, 0.078, 0.078], [0.37, 0, 0, 0.066, 0.066]], '#e8756c', { n: 10, cap: 'f' }); m.mt(FOOD, 0.4); for (let i = 0; i < 8; i++) { const a = r() * TAU; m.dot(0.04 + r() * 0.28, cos(a) * 0.076, sin(a) * 0.076, 0.013, i % 2 ? '#fbe3d4' : '#c22a20'); } for (const s of [-1, 1]) leaf(m, 0.0, -0.02, s * 0.07, -s * 0.55, 0.4, 0.09, '#6aa848', 0.06, 0.12); } m.pop(); };
      nem(-0.02, 0.11, -0.24, 0.06); nem(0.0, 0.11, 0.01, -0.05); nem(-0.02, 0.29, -0.12, 0.1); nem(0.06, 0.11, 0.28, 0.16, true);
      chilli(m, -0.32, 0.04, 0.36, 0.1, 0.9); m.mt(PLAIN, 0.4); for (let i = 0; i < 3; i++) m.ball(-0.02 - i * 0.1, 0.045, 0.42, 0.045, 0.04, 0.035, '#f2e8d8', 7, { rows: 4 });
    } },
    luon: { h: 0.45, r: 0.5, steam: 1, f(m) {
      const r = rng('lu'); bowl(m, 0.52, 0.4, '#f1ece0', [[0.55, 0.62, '#b5483a'], [0.68, 0.9, '#b5483a']]); soup(m, 0.455, 0.33, '#f0b04a'); m.mt(FOOD, 0.8);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.3 * Math.sqrt(i / 16), t = r() * TAU; m.push(cos(a) * q, 0.355 + (0.3 - q) * 0.12, sin(a) * q, t); m.tube([[-0.11, -0.01, 0, 0.012], [-0.04, 0.02, 0.02, 0.028], [0.05, 0.022, 0.0, 0.028], [0.12, -0.01, -0.03, 0.01]], 0.02, ['#a4531a', '#c06a22', '#7c3a12'][i % 3], 5); m.pop(); }
      scal(m, 16, 0.32, 0.37, r); herb(m, 0.12, 0.38, -0.12, 0.15, r); chilli(m, -0.2, 0.39, 0.2, 0.6, 0.6); for (let i = 0; i < 10; i++) m.dot((r() - 0.5) * 0.6, 0.348, (r() - 0.5) * 0.6, 0.013, '#d8451a');
    } },
    buoi: { h: 0.95, r: 0.48, f(m) { m.push(-0.06, 0, -0.06); pomelo(m, 0.42, '#d9c545'); m.pop(); wedge(m, 0.3, 0.0, 0.32, 0.35, 0.95, '#f2b9a2'); } },
    khoaideo: { h: 0.7, r: 0.5, f(m) {
      const r = rng('kd'); m.mt(PLAIN, 0.25); m.loft([[0, 0, 0, 0.36, 0.2], [0, 0.03, 0, 0.4, 0.23], [0, 0.25, 0, 0.4, 0.22], [0, 0.42, 0, 0.38, 0.18], [0, 0.47, 0, 0.385, 0.185], [0, 0.4, 0, 0.36, 0.165]], '#d2a76a', { n: 14, e: 3.2, cap: 'fn', T: [0, 1, 0], side: [1, 0, 0] });
      m.mt(ATLAS, 0.2); m.quad([-0.25, 0.08, 0.232], [0.25, 0.08, 0.232], [0.25, 0.34, 0.215], [-0.25, 0.34, 0.215], [0, 0, 1], '#ffffff', 1, ATL.khoai);
      m.mt(CANDY, 0.55); for (let i = 0; i < 26; i++) { const x = -0.29 + (i % 9) * 0.072, z = -0.09 + Math.floor(i / 9) * 0.085, h = 0.5 + r() * 0.2, t = (r() - 0.5) * 0.18; m.loft([[x, 0.3, z, 0.034, 0.022], [x + t * 0.5, (0.3 + h) / 2 + 0.05, z + (r() - 0.5) * 0.05, 0.04, 0.02], [x + t, h, z + (r() - 0.5) * 0.12, 0.03, 0.016]], ['#a8481a', '#c4641f', '#8c3814', '#d47e30'][i % 4], { n: 5 }); }
      for (let i = 0; i < 3; i++) { m.push(0.2 + i * 0.08, 0.03, 0.33 + i * 0.03, 0.5 + i); m.loft([[-0.13, 0, 0, 0.035, 0.018], [0, 0.02, 0, 0.042, 0.02], [0.13, 0, 0.03, 0.03, 0.016]], '#bd5a1d', { n: 6 }); m.pop(); }
    } },
    banhbotloc: { h: 0.3, r: 0.58, steam: 1, f(m) {
      const r = rng('bl'); plate(m, 0.6, '#e9e4d4', '#8a5a38'); for (let i = 0; i < 4; i++) leaf(m, -0.5 + 0.02 * i, 0.09, -0.18 + i * 0.13, (r() - 0.5) * 0.3, 1.0, 0.16, i % 2 ? '#3f7f34' : '#559a42', 0.02);
      for (let i = 0; i < 7; i++) { const a = i / 6 * TAU, q = i === 6 ? 0 : 0.29, y = i === 6 ? 0.23 : 0.14; m.push(cos(a) * q, y, sin(a) * q * 0.85, -a + 0.8); m.mt(FOOD, 0.9); m.tube([[-0.09, 0.075, 0.0, 0.025], [0, 0.088, 0.02, 0.04], [0.08, 0.075, -0.01, 0.025]], 0.03, '#e8601f', 6); m.mt(CANDY, 1); m.loft([[-0.2, 0, 0, 0.02, 0.012], [-0.14, 0.01, 0, 0.09, 0.045], [0, 0.02, 0.01, 0.125, 0.075], [0.14, 0.01, 0, 0.09, 0.045], [0.2, 0, 0, 0.02, 0.012]], '#f0b98a', { n: 10 }); m.pop(); }
      scal(m, 12, 0.3, 0.255, r); chilli(m, 0.24, 0.23, 0.3, 2.5, 0.7);
    } },
    mexung: { h: 0.6, r: 0.55, f(m) {
      const r = rng('mx'); m.push(0, 0, 0, 0.16); m.mt(PLAIN, 0.4); m.box(0, 0.1, 0.05, 0.96, 0.2, 0.56, '#c9242c', 0.012); m.box(0, 0.19, 0.05, 0.9, 0.03, 0.5, '#7c1318', 0); m.mt(ATLAS, 0.4); m.quad([-0.46, 0.012, 0.3315], [0.46, 0.012, 0.3315], [0.46, 0.188, 0.3315], [-0.46, 0.188, 0.3315], [0, 0, 1], '#ffffff', 1, ATL.meside);
      m.push(0, 0.2, -0.25, 0, 0, -0.32); m.mt(PLAIN, 0.4); m.box(0, 0.24, 0, 0.98, 0.52, 0.05, '#b31d26', 0.012); m.mt(ATLAS, 0.4); m.quad([-0.45, 0.02, 0.0265], [0.45, 0.02, 0.0265], [0.45, 0.47, 0.0265], [-0.45, 0.47, 0.0265], [0, 0, 1], '#ffffff', 1, ATL.me); m.pop();
      for (let i = 0; i < 10; i++) { const x = -0.35 + (i % 5) * 0.175, z = -0.06 + Math.floor(i / 5) * 0.22; m.push(x, 0.235 + r() * 0.02, z, (r() - 0.5) * 0.2, (r() - 0.5) * 0.15); m.mt(CANDY, 0.55); m.box(0, 0, 0, 0.15, 0.08, 0.18, i % 2 ? '#d08a35' : '#bd7226', 0.022); m.mt(FOOD, 0.3); for (let q = 0; q < 7; q++) m.dot((r() - 0.5) * 0.13, 0.042, (r() - 0.5) * 0.15, 0.0125, '#fbf0d0'); m.pop(); } m.pop();
      m.push(0.5, 0.05, 0.42, 0.5); m.mt(CANDY, 0.55); m.box(0, 0, 0, 0.16, 0.085, 0.18, '#c67c2b', 0.022); m.mt(FOOD, 0.3); for (let q = 0; q < 16; q++) m.dot((r() - 0.5) * 0.14, 0.044, (r() - 0.5) * 0.16, 0.0125, '#fbf0d0'); m.pop();
    } },
    oc: { h: 0.55, r: 0.52, f(m) {
      // logarithmic spiral lying on its side, tip to the left, mouth to the viewer
      m.push(0.04, 0.27, 0, -0.62, 0.08); m.mt(GLAZE, 0.75); const N = 44, st = [], stripe = [];
      for (let i = 0; i <= N; i++) { const u = i / N, k = Math.pow(u, 1.6), a = u * TAU * 3.75 + 0.35, R = 0.15 * k, w = 0.03 + 0.225 * k; st.push([-0.52 + 0.60 * Math.pow(u, 0.72), cos(a) * R, sin(a) * R, w * 0.96, w]); }
      const c0 = m.nv; m.loft(st, '#f3dcc0', { n: 14, cap: 'n', T: [1, 0, 0], side: [0, 0, 1] }); void stripe;
      const A = colour('#b5673a'), B = colour('#f7e9d4'), C = colour('#e2a878'); for (let i = c0; i < m.nv; i++) { const row = Math.floor((i - c0) / m.seg(14)), k = (i - c0) % m.seg(14), t = 0.5 + 0.5 * sin(row * 1.35 + k * 0.5), s = t > 0.62 ? A : t > 0.35 ? C : B; for (let q = 0; q < 3; q++) m.c[i * 3 + q] = s[q] * 0.95; }
      const e = st[N]; m.push(e[0] - 0.02, e[1], e[2]); m.mt(GLAZE, 0.9); m.loft([[-0.02, 0, 0, 0.245, 0.255], [0.08, -0.01, 0.02, 0.28, 0.285], [0.15, -0.02, 0.05, 0.30, 0.30], [0.13, -0.01, 0.05, 0.235, 0.235], [0.0, 0, 0.02, 0.13, 0.14]], '#fbe6d2', { n: 18, cap: 'n', T: [1, 0, 0] }); m.loft([[0.10, 0, 0.04, 0.21, 0.21], [0.0, 0, 0.02, 0.004, 0.004]], '#d9805c', { n: 14, cap: 'n', T: [1, 0, 0] }); m.pop(); m.pop();
      const r = rng('oc'); m.mt(GLAZE, 0.6); m.push(-0.42, 0.0, 0.34, 0.5); for (let i = 0; i < 9; i++) { const a = lerp(-1.1, 1.1, i / 8); m.loft([[0, 0.03, 0, 0.016], [sin(a) * 0.12, 0.075, cos(a) * 0.12, 0.028], [sin(a) * 0.2, 0.03, cos(a) * 0.2, 0.026]], i % 2 ? '#f6e2cf' : '#e9b79a', { n: 5 }); } m.pop(); m.mt(PLAIN, 0); for (let i = 0; i < 26; i++) { const a = r() * TAU, q = 0.3 + r() * 0.25; m.dot(cos(a) * q, 0.006, sin(a) * q * 0.7, 0.014, '#ecd9ae'); }
    } },
    miquang: { h: 0.55, r: 0.55, steam: 1, f(m) {
      const r = rng('mq'); bowl(m, 0.56, 0.38, '#e9e1cd', [[0.3, 0.36, '#4d7a4a'], [0.8, 0.86, '#4d7a4a']]); soup(m, 0.49, 0.29, '#cf8a2c'); noodles(m, 0.46, 0.32, '#f4cf62', r, 12);
      m.mt(FOOD, 0.8); for (const [x, z, a] of [[-0.16, 0.2, 0.3], [0.1, 0.24, 0.9]]) { m.push(x, 0.42, z, a); const p = []; for (let i = 0; i <= 7; i++) { const t = i / 7 * 3.6; p.push([cos(t) * 0.085, sin(t) * 0.02, sin(t) * 0.085, 0.045 - i * 0.004]); } m.tube(p, 0.04, '#ef7a3a', 7); for (let i = 1; i < 6; i += 2) { const q = p[i]; m.dot(q[0], q[1] + 0.035, q[2], 0.018, '#fbd0a8'); } m.pop(); }
      m.push(0.26, 0.4, 0.0, 0, -0.3); m.ball(0, 0, 0, 0.12, 0.06, 0.1, '#fbf8ee', 12); m.ball(0, 0.032, 0, 0.07, 0.04, 0.06, '#f0951d', 10); m.pop();
      for (let i = 0; i < 9; i++) m.ball((r() - 0.5) * 0.5, 0.42 + r() * 0.02, (r() - 0.6) * 0.4, 0.034, 0.022, 0.024, i % 2 ? '#e0a45a' : '#c97f3a', 6, { rows: 4 }); herb(m, -0.22, 0.42, -0.12, 0.2, r); herb(m, 0.0, 0.43, 0.02, 0.16, r, '#3f8f3a'); scal(m, 8, 0.3, 0.43, r);
      m.push(-0.12, 0.55, -0.26, 0.35, 0.12, 1.25); m.mt(FOOD, 0.3); m.lathe([[0.004, 0], [0.32, 0.0], [0.34, 0.015], [0.32, 0.03], [0.004, 0.03]], '#e8c078', { n: 18 }); for (let i = 0; i < 40; i++) { const a = i * 2.4, q = 0.31 * Math.sqrt((i + 0.5) / 40); m.dot(cos(a) * q, 0.034, sin(a) * q, 0.014, i % 3 ? '#4a3420' : '#fdf0cf'); } m.pop();
    } },
    comga: { h: 0.45, r: 0.6, steam: 1, f(m) {
      const r = rng('cg'); plate(m, 0.62, '#f2eee2', '#3e7d6a'); m.mt(FOOD, 0.45); m.push(-0.16, 0.05, -0.05); const c0 = m.nv; m.lathe([[0.34, 0], [0.345, 0.06], [0.32, 0.17], [0.25, 0.27], [0.14, 0.325], [0.004, 0.34]], '#f0bb3a', { n: 20 }); void c0;
      for (let i = 0; i < 62; i++) { const a = i * 2.4, u = (i + 0.5) / 62, y = 0.325 * (1 - u * 0.98), q = 0.35 * Math.sqrt(1 - Math.pow(y / 0.345, 2.2)); m.push(cos(a) * q, y + 0.004, sin(a) * q, r() * TAU, (r() - 0.5)); m.box(0, 0, 0, 0.07, 0.026, 0.026, ['#f7d05a', '#fbe08a', '#e9a92c'][i % 3], 0); m.pop(); } m.pop();
      m.mt(FOOD, 0.55); for (let i = 0; i < 16; i++) { m.push(0.24 + (r() - 0.5) * 0.3, 0.1 + r() * 0.13, 0.06 + (r() - 0.5) * 0.4, r() * TAU, (r() - 0.5) * 0.5); m.loft([[-0.12, 0, 0, 0.012], [0, 0.015, 0, 0.032, 0.022], [0.12, 0, 0.01, 0.012]], ['#f6e3bd', '#eccb8c', '#fbeed4', '#d99a45'][i % 4], { n: 5 }); m.pop(); }
      herb(m, 0.3, 0.24, 0.0, 0.18, r); herb(m, 0.16, 0.22, 0.24, 0.16, r, '#3f8f3a'); m.mt(CANDY, 0.6); for (let i = 0; i < 5; i++) { m.push(0.3 + (r() - 0.5) * 0.24, 0.24, 0.1 + (r() - 0.5) * 0.3, r() * 3, 0, PI / 2 + (r() - 0.5) * 0.5); m.torus(0, 0, 0, 0.07, 0.012, i % 2 ? '#fbf2f0' : '#d8a0b8', 12, 4, 0, 4); m.pop(); } chilli(m, -0.3, 0.12, 0.36, 0.3, 0.8);
    } },
    keogung: { h: 0.55, r: 0.52, f(m) {
      const r = rng('kg'); m.mt(PLAIN, 0.2); m.box(0, 0.01, 0.02, 1.0, 0.016, 0.7, '#e8dcc0', 0); const pane = (x, y, z, yaw, tilt, s, c) => { m.push(x, y, z, yaw, 0, tilt, s); m.mt(CANDY, 1.0); m.loft([[0, -0.022, 0, 0.36, 0.25], [0, 0.022, 0, 0.36, 0.25]], c, { n: 9, e: 3.4, cap: 'f', T: [0, 1, 0], side: [1, 0, 0] }); m.mt(FOOD, 0.4); for (let i = 0; i < 26; i++) { const px = (r() - 0.5) * 0.62, pz = (r() - 0.5) * 0.42; if (i % 4 === 0) m.ball(px, 0.024, pz, 0.04, 0.018, 0.028, '#edc384', 6, { rows: 4 }); else m.dot(px, 0.024, pz, 0.014, '#fff3d6'); } m.pop(); };
      pane(-0.1, 0.045, 0.1, 0.2, 0, 1, '#e08a1c'); pane(0.12, 0.095, 0.06, -0.35, 0.06, 0.95, '#ec9d2a'); pane(-0.02, 0.27, -0.2, 0.12, 1.02, 1.0, '#f0a52e'); pane(0.34, 0.06, 0.3, 0.9, 0.05, 0.42, '#e8951f');
    } },
    dua: { h: 1.0, r: 0.48, f(m) {
      m.mt(FOOD, 0.5); m.lathe([[0.2, 0], [0.3, 0.04], [0.43, 0.2], [0.46, 0.4], [0.41, 0.6], [0.31, 0.7]], '#6fa63a', { n: 9 }); m.mt(PLAIN, 0.2); m.lathe([[0.31, 0.7], [0.3, 0.71], [0.2, 0.745], [0.19, 0.745]], '#f1e7c8', { n: 9 }); m.mt(FOOD, 0.6); m.lathe([[0.195, 0.746], [0.18, 0.75], [0.165, 0.68]], '#fdfaf0', { n: 18 }); m.mt(CANDY, 1); m.lathe([[0.172, 0.7], [0.004, 0.702]], '#cfd8c0', { n: 16 });
      m.mt(PLAIN, 0.5); m.tube([[0.03, 0.66, 0.02], [0.09, 1.0, 0.0], [0.115, 1.06, 0.0], [0.28, 1.13, 0.02]], 0.026, '#f04a5a', 8, 'n'); for (let i = 0; i < 3; i++) m.cyl([0.05 + i * 0.012, 0.8 + i * 0.07, 0.014], [0.056 + i * 0.012, 0.825 + i * 0.07, 0.012], 0.0285, 0.0285, '#fbf6ea', 8);
      m.push(-0.32, 0.03, 0.3, 0.3, 0.15); m.mt(FOOD, 0.5); m.loft([[0, 0, 0, 0.19, 0.19], [0, 0.05, 0, 0.12, 0.12], [0, 0.07, 0, 0.004, 0.004]], '#79ae42', { n: 9, cap: 'f', T: [0, 1, 0] }); m.pop();
    } },
    banhit: { h: 0.45, r: 0.55, f(m) {
      const pyr = (x, y, z, yaw, s, wrap) => { m.push(x, y, z, yaw, 0, 0, s); if (wrap) { m.mt(LEAF, 0.5); m.loft([[0, 0, 0, 0.27, 0.27], [0, 0.05, 0, 0.275, 0.275], [0, 0.4, 0, 0.03, 0.03]], '#3b7430', { n: 5, e: 9, cap: 'f', T: [0, 1, 0] }); m.push(0, 0, 0, PI / 4); for (let i = 0; i < 4; i++) { m.push(0, 0, 0, i * PI / 2); m.quad([-0.19, 0.03, 0.202], [0.02, 0.03, 0.202], [0.02, 0.4, 0.024], [-0.012, 0.4, 0.024], [0, 0.4, 0.9], i % 2 ? '#5f9e46' : '#4c8a39'); m.pop(); } m.pop(); }
        else { m.mt(GLAZE, 0.75); m.loft([[0, 0, 0, 0.2, 0.2], [0, 0.03, 0, 0.225, 0.225], [0, 0.1, 0, 0.2, 0.2], [0, 0.2, 0, 0.12, 0.12], [0, 0.265, 0, 0.05, 0.05], [0, 0.275, 0, 0.004, 0.004]], '#1f2a1c', { n: 16, e: 2.7, cap: 'n', T: [0, 1, 0] }); m.mt(PLAIN, 0.2); for (let i = 0; i < 9; i++) m.dot(cos(i * 2.4) * 0.03 * Math.sqrt(i), 0.272 - i * 0.004, sin(i * 2.4) * 0.03 * Math.sqrt(i), 0.013, '#f6ecd0'); } m.pop(); };
      pyr(-0.28, 0, -0.14, 0.3, 1, 1); pyr(0.22, 0, -0.2, 0.9, 1, 1); for (let i = 0; i < 5; i++) leaf(m, 0.06, 0.012, 0.2, i / 5 * TAU + 0.3, 0.42, 0.13, i % 2 ? '#5b9a42' : '#77b356', 0.03); pyr(0.06, 0.03, 0.2, 0.4, 1.0, 0);
    } },
    cangu: { h: 0.75, r: 0.5, steam: 1, f(m) {
      const r = rng('cn'); m.mt(GLAZE, 0.55); m.lathe([[0.24, 0], [0.28, 0.02], [0.44, 0.2], [0.47, 0.34], [0.41, 0.48], [0.4, 0.52], [0.43, 0.55], [0.4, 0.565], [0.36, 0.53], [0.37, 0.46]], '#8a4526', { n: 26 }); m.lathe([[0.452, 0.4], [0.427, 0.46]], '#d9a05a', { n: 26 }); m.lathe([[0.4735, 0.31], [0.4725, 0.335]], '#d9a05a', { n: 26 });
      for (const s of [-1, 1]) { m.push(s * 0.45, 0.4, 0, s > 0 ? 0 : PI); m.torus(0.0, 0, 0, 0.085, 0.028, '#7a3a20', 10, 6, -1.4, 1.4); m.pop(); }
      soup(m, 0.375, 0.49, '#6e2f12'); m.mt(GLAZE, 1); m.push(0.02, 0.53, 0.05, 0, 0, 0.35); m.ball(0, 0, 0, 0.2, 0.12, 0.2, '#efe6d8', 16); m.ball(0, 0.052, 0, 0.13, 0.085, 0.13, '#4a5a66', 14); m.ball(0, 0.09, 0, 0.075, 0.056, 0.075, '#0f1216', 12); m.pop();
      scal(m, 10, 0.32, 0.51, r); chilli(m, -0.27, 0.53, 0.12, 1.0, 0.75); herb(m, 0.24, 0.52, -0.12, 0.2, r); herb(m, -0.12, 0.52, -0.2, 0.2, r, '#3f8f3a');
    } },
    nemnuong: { h: 0.35, r: 0.62, steam: 1, f(m) {
      const r = rng('nn'); plate(m, 0.64, '#eef0ea', '#a85a3a'); for (let i = 0; i < 5; i++) leaf(m, -0.45, 0.09, -0.34 + i * 0.12, 0.1 * (r() - 0.5), 0.75, 0.13, i % 2 ? '#8cc65a' : '#6db044', 0.05);
      for (let i = 0; i < 4; i++) { m.push(-0.02, 0.17 + (i % 2) * 0.05, -0.27 + i * 0.145, 0.1 + (r() - 0.5) * 0.12); m.mt(WOOD, 0.1); m.tube([[-0.62, 0, 0], [0.4, 0, 0]], 0.013, '#e3c48c', 5); m.mt(FOOD, 0.85); const c0 = m.nv; m.loft([[-0.36, 0, 0, 0.06, 0.055], [-0.25, 0, 0, 0.085, 0.08], [-0.1, 0, 0, 0.08, 0.078], [0.08, 0, 0, 0.09, 0.082], [0.24, 0, 0, 0.08, 0.075], [0.34, 0, 0, 0.055, 0.05]], '#c5622c', { n: 11 }); for (let q = c0; q < m.nv; q++) { const t = Math.floor((q - c0) / 9) % 3 === 0 ? 0.55 : 1.05; for (let e = 0; e < 3; e++) m.c[q * 3 + e] *= t; } m.pop(); }
      m.push(0.42, 0.06, 0.18); m.mt(GLAZE, 0.8); m.lathe([[0.1, 0], [0.17, 0.07], [0.185, 0.13], [0.17, 0.13], [0.15, 0.1]], '#f4f0e6', { n: 18 }); m.mt(CANDY, 0.9); m.lathe([[0.16, 0.105], [0.004, 0.11]], '#d8691c', { n: 16 }); m.pop(); herb(m, 0.36, 0.13, -0.22, 0.24, r); chilli(m, 0.12, 0.13, 0.4, 0.2, 0.8);
    } },
    buncha: { h: 0.45, r: 0.55, steam: 1, f(m) {
      const r = rng('bh'); bowl(m, 0.55, 0.4, '#f5f3ec', [[0.45, 0.52, '#2f6fa8'], [0.6, 0.84, '#2f6fa8']]); soup(m, 0.48, 0.32, '#eca24a'); noodles(m, 0.42, 0.335, '#fbf7ea', r, 10);
      for (let i = 0; i < 5; i++) { const a = -0.4 + i * 0.75; m.push(cos(a) * 0.22, 0.41 + (i % 2) * 0.02, sin(a) * 0.2, -a, 0.18); m.mt(FOOD, 0.6); m.loft([[0, -0.02, 0, 0.13, 0.095], [0, 0.02, 0, 0.13, 0.095]], '#dd8d35', { n: 12, e: 2.8, cap: 'f', T: [0, 1, 0] }); m.loft([[0, 0.021, 0, 0.108, 0.075], [0, 0.026, 0, 0.1, 0.07]], '#f8dfae', { n: 12, e: 2.8, cap: 'f', T: [0, 1, 0] }); m.pop(); }
      m.mt(FOOD, 0.9); for (const [x, z, a] of [[-0.24, 0.17, 0.4], [-0.27, -0.05, 1.4]]) { m.push(x, 0.4, z, a); m.loft([[-0.11, 0, 0, 0.01], [-0.04, 0.02, 0, 0.05, 0.04], [0.04, 0.02, 0, 0.05, 0.04], [0.11, 0, 0, 0.01]], '#e23a22', { n: 7 }); m.pop(); } scal(m, 16, 0.34, 0.42, r); herb(m, -0.05, 0.43, -0.24, 0.24, r); chilli(m, 0.04, 0.46, 0.08, 2, 0.5);
    } },
    nho: { h: 0.4, r: 0.58, f(m) {
      const r = rng('nh'); m.mt(FOOD, 0.95); const P = []; for (let i = 0; i < 30; i++) { const u = i / 30, x = -0.36 + u * 0.92, w = 0.27 * Math.pow(1 - u, 0.55) + 0.03, a = i * 2.4; P.push([x, 0.12 + abs(cos(a)) * w * 0.85, sin(a) * w * 1.15]); }
      for (const p of P) m.ball(p[0], p[1], p[2], 0.115, 0.118, 0.115, ['#6b1f4a', '#8a2a56', '#551a45', '#9c3a5c'][Math.floor(r() * 4)], 8, { rows: 5 });
      m.mt(PLAIN, 0.2); m.tube([[-0.34, 0.26, 0, 0.026], [-0.5, 0.33, 0.02, 0.022], [-0.62, 0.31, 0.08, 0.026]], 0.02, '#7d8a3a', 6); m.mt(LEAF, 0.35); m.push(-0.42, 0.33, 0.02, 0.5, 0.05, 0.3); for (let i = 0; i < 5; i++) leaf(m, 0, 0, 0, -1.7 + i * 0.85, 0.36 - abs(i - 2) * 0.05, 0.13, i % 2 ? '#5b9a3c' : '#6fae49', 0.05); m.pop(); m.tube([[-0.45, 0.33, 0, 0.012], [-0.4, 0.44, 0.1, 0.01], [-0.32, 0.4, 0.16, 0.009], [-0.36, 0.34, 0.2, 0.008]], 0.01, '#8fb04a', 4);
    } },
    thanhlong: { h: 0.75, r: 0.58, f(m) {
      m.push(-0.14, 0.33, -0.1, 0.45, 0.32); m.mt(FOOD, 0.7); m.ball(0, 0, 0, 0.44, 0.31, 0.31, '#e0326e', 18, { rows: 9 });
      for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) { const a = (i + k * 0.5) / 5 * TAU, x = -0.26 + k * 0.17, q = 0.31 * Math.sqrt(max(0, 1 - x * x / 0.1936)); m.push(x, cos(a) * q * 0.97, sin(a) * q * 0.97, 0, 0, a); m.loft([[-0.08, -0.02, 0, 0.075, 0.03], [0.02, 0.03, 0, 0.06, 0.022], [0.11, 0.085, 0, 0.034, 0.014]], '#e8447c', { n: 5 }); m.loft([[0.1, 0.08, 0, 0.034, 0.014], [0.2, 0.15, 0, 0.004, 0.004]], '#8fbf4a', { n: 5, cap: 'n' }); m.pop(); } 
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; m.loft([[0.4, cos(a) * 0.08, sin(a) * 0.08, 0.04, 0.02], [0.62, cos(a) * 0.17, sin(a) * 0.17, 0.006, 0.004]], i % 2 ? '#a7cc58' : '#e8608a', { n: 5 }); } m.pop();
      m.push(0.3, 0.17, 0.28, 0, 0, 0.75); m.mt(FOOD, 0.7); m.ball(0, 0, 0, 0.23, 0.17, 0.23, '#d92c66', 18, { a1: 0.52 }); m.lathe([[0.232, 0.004], [0.215, 0.012]], '#f0709a', { n: 18 }); m.mt(CANDY, 0.8); m.lathe([[0.215, 0.012], [0.004, 0.02]], '#fbf7f2', { n: 18 }); m.mt(PLAIN, 0.5); for (let i = 0; i < 38; i++) { const q = 0.2 * Math.sqrt((i + 0.5) / 38); m.dot(cos(i * 2.4) * q, 0.019, sin(i * 2.4) * q, 0.0085, '#1c1418'); } m.pop();
    } },
    chomchom: { h: 0.5, r: 0.56, f(m) {
      const r = rng('ch'), one = (x, y, z, s, open) => { m.push(x, y, z, r() * 6, open ? 0 : (r() - 0.5) * 0.5, 0, s); m.mt(FOOD, 0.5); m.ball(0, 0, 0, 0.2, 0.2, 0.2, open ? '#c42a26' : ['#d2302a', '#c0282a', '#dc4a2a'][Math.floor(r() * 3)], 12, open ? { a1: 0.56 } : {}); const n = open ? 14 : 26; for (let i = 0; i < n; i++) { const yy = open ? -1 + (i + 0.5) / n * 1.05 : 1 - (i + 0.5) / n * 2, q = Math.sqrt(1 - min(1, yy * yy)), a = i * 2.4, d = [cos(a) * q, yy, sin(a) * q], c = i % 3 ? '#e8583a' : '#c9c84a'; m.loft([[d[0] * 0.18, d[1] * 0.18, d[2] * 0.18, 0.026], [d[0] * 0.27, d[1] * 0.27 - 0.01, d[2] * 0.27, 0.011], [d[0] * 0.31 + 0.02, d[1] * 0.31 - 0.045, d[2] * 0.31, 0.003]], c, { n: 3, cap: 'n' }); }
        if (open) { m.mt(CANDY, 0.95); m.ball(0, 0.05, 0, 0.165, 0.18, 0.165, '#f6f1ea', 14, { rows: 7 }); } m.pop(); };
      one(-0.27, 0.23, -0.16, 1); one(0.2, 0.23, -0.2, 1.05); one(-0.05, 0.22, 0.17, 0.98); one(0.36, 0.21, 0.2, 0.95, 1); one(-0.02, 0.55, -0.08, 0.95); leaf(m, -0.3, 0.1, 0.14, 3.5, 0.45, 0.13, '#3f8036', 0.08, 0.1); leaf(m, -0.36, 0.08, 0.02, 2.7, 0.4, 0.12, '#55994a', 0.08, 0.15);
    } },
    buoitanrieu: { h: 1.05, r: 0.5, f(m) { m.push(-0.08, 0, -0.08); pomelo(m, 0.4, '#8fb63c', true); m.pop(); wedge(m, 0.26, 0, 0.3, 0.5, 0.9, '#e8606a'); wedge(m, 0.4, 0, 0.08, 1.1, 0.8, '#ec7078'); } },
    caphe: { h: 1.15, r: 0.36, glass: [0.27, 0.2, 0.72], f(m) {
      m.mt(CANDY, 0.9); m.lathe([[0.18, 0.035], [0.196, 0.05], [0.202, 0.12]], '#e9cfa0', { n: 20 }); m.lathe([[0.202, 0.12], [0.215, 0.26]], '#c08a4c', { n: 20 }); m.lathe([[0.215, 0.26], [0.238, 0.52], [0.236, 0.525], [0.004, 0.53]], '#5e3216', { n: 20 });
      m.mt(CANDY, 1); for (let i = 0; i < 6; i++) { m.push(cos(i * 1.1) * 0.13, 0.52 + (i % 2) * 0.05, sin(i * 1.1) * 0.13, i, i * 0.4, 0.3); m.box(0, 0, 0, 0.11, 0.11, 0.11, i % 2 ? '#d8c4b0' : '#c9a98a', 0.02); m.pop(); }
      m.mt(STEEL, 0.8); m.lathe([[0.29, 0.725], [0.3, 0.735], [0.29, 0.745], [0.18, 0.745]], '#c9ced2', { n: 24 }); m.lathe([[0.19, 0.745], [0.19, 0.99], [0.2, 1.0], [0.19, 1.005]], '#d2d6d9', { n: 22 }); m.lathe([[0.205, 1.0], [0.2, 1.015], [0.05, 1.035], [0.035, 1.06], [0.04, 1.09], [0.004, 1.1]], '#dfe2e4', { n: 22 }); m.push(0.19, 0.88, 0); m.torus(0.03, 0, 0, 0.06, 0.012, '#c9ced2', 10, 5, -1.5, 1.5); m.pop();
      m.mt(FOOD, 1); m.tube([[0, 0.72, 0, 0.008], [0, 0.68, 0, 0.012]], 0.01, '#3a1c0a', 5);
    } },
  };
  const IDS = Object.keys(ITEMS);
  const S_TEA = 24, S_NOTE = 25, S_PEN = 26, S_VE = 27, S_KIM = 28, S_CAP = 29, S_NET = 30, S_CHAD = 31, NS = 32;
  const HOT = IDS.filter(k => ITEMS[k].steam);

  /* ---- the traveller's own things, same units (10 cm) */
  const J_SLOSH = 3, J_JAW = 5;
  function things(m) {
    // tea in a glass with a steel holder
    m.slot = S_TEA; m.ao = 0.4; m.mt(STEEL, 0.85);
    m.lathe([[0.004, 0.012], [0.30, 0.012], [0.335, 0], [0.35, 0.03], [0.325, 0.055], [0.315, 0.09]], '#c3c8c9'); m.lathe([[0.318, 0.09], [0.324, 0.1], [0.324, 0.16], [0.318, 0.17]], '#cfd3d3');
    m.lathe([[0.322, 0.47], [0.334, 0.475], [0.336, 0.525], [0.33, 0.56], [0.322, 0.56]], '#d4d7d6');
    for (let i = 0; i < 12; i++) { // pierced band: a row of arches
      const a = i / 12 * TAU; m.push(cos(a) * 0.322, 0.17, sin(a) * 0.322, -a + PI / 2); m.torus(0, 0.17, 0, 0.066, 0.013, '#c9cdcc', 10, 4, 0, PI, 0.009); m.tube([[-0.066, 0, 0], [-0.066, 0.17, 0]], 0.013, '#c9cdcc', 4, 'n'); m.tube([[0.066, 0, 0], [0.066, 0.17, 0]], 0.013, '#c9cdcc', 4, 'n'); m.tube([[0, 0.236, 0], [0, 0.3, 0]], 0.012, '#c9cdcc', 4, 'n'); m.ball(0, 0.10, 0, 0.022, 0.05, 0.01, '#d5d8d6', 6, { rows: 4 }); m.pop();
    }
    m.push(0.32, 0.31, 0, -0.55); m.tube([[0.0, 0.2, 0, 0.026], [0.13, 0.215, 0, 0.026], [0.225, 0.12, 0, 0.028], [0.21, -0.04, 0, 0.028], [0.11, -0.13, 0, 0.024], [0.0, -0.13, 0, 0.022]], 0.026, '#d0d4d3', 8); m.pop();
    m.mt(CANDY, 0.9); m.lathe([[0.004, 0.09], [0.26, 0.09], [0.275, 0.12]], '#7a2f08', { n: 24 }); m.lathe([[0.275, 0.12], [0.279, 0.32]], '#a8480c', { n: 24, k1: 1.25 }); m.joint(J_SLOSH, 0, 0.6, 0); m.lathe([[0.279, 0.32], [0.286, 0.6]], '#cf6a16', { n: 24 });
    m.mt(LIQUID, 1); { const c = colour('#b5560f'), b = m.nv; m.v([0, 0.602, 0], [0, 1, 0], c); for (let k = 1; k <= 3; k++) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, q = k / 3 * 0.286; m.v([cos(a) * q, 0.602, sin(a) * q], [0, 1, 0], c, k === 3 ? 1.35 : 1); } for (let i = 0; i < 24; i++) { const j = (i + 1) % 24; m.ix.push(b, b + 1 + j, b + 1 + i); for (let k = 0; k < 2; k++) { const p = b + 1 + k * 24; m.ix.push(p + i, p + j, p + 24 + j, p + i, p + 24 + j, p + 24 + i); } } }
    m.mt(LEAF, 0.2); for (const [x, z, a] of [[0.08, 0.05, 1], [-0.1, -0.04, 2.3], [0.02, -0.14, 0.2]]) { m.push(x, 0.612, z, a); m.loft([[-0.05, 0, 0, 0.006], [0, 0.004, 0, 0.02, 0.005], [0.05, 0, 0, 0.005]], '#3e2a10', { n: 4 }); m.pop(); } m.off();

    // open notebook, pages arching up towards the spine. v grows to the back
    m.slot = S_NOTE; m.ao = 0; m.mt(CLOTH, 0.25); m.box(0, 0.012, 0, 2.02, 0.022, 1.32, '#2f5d62', 0.008); m.mt(PLAIN, 0.1); m.box(0.5, 0.05, 0, 0.94, 0.05, 1.24, '#e4d9bd', 0); m.box(-0.5, 0.05, 0, 0.94, 0.05, 1.24, '#e4d9bd', 0); m.mt(ATLAS, 0.12);
    { const c = colour('#ffffff'), u = ATL.vo, N = 9; for (const s of [-1, 1]) { const b = m.nv; for (let i = 0; i <= N; i++) { const t = i / N, x = s * t * 0.975, y = 0.085 + 0.075 * Math.pow(sin(PI * Math.pow(1 - t, 1.5)), 1) * (1 - 0.35 * (s > 0)) + 0.01 - 0.03 * smooth(0.12, 0, t), sl = i ? 1 : 0, nx = s * (t < 0.35 ? -0.35 * (1 - t / 0.35) : 0.12); for (const z of [0.625, -0.625]) m.v([x, y, z], nrm([nx * sl, 1, 0]), c, lerp(0.72, 1, smooth(0, 0.16, t)), lerp(u[0], u[2], 0.5 + s * t * 0.5), z > 0 ? u[1] : u[3]); } for (let i = 0; i < N; i++) { const q = b + i * 2; m.ix.push(q, q + 2, q + 3, q, q + 3, q + 1); } } }
    m.mt(CLOTH, 0.2); m.push(0.02, 0.1, 0.62); m.loft([[0, 0.02, 0, 0.022, 0.004], [0.01, -0.04, 0.1, 0.022, 0.004], [0.03, -0.092, 0.26, 0.022, 0.004]], '#c8412f', { n: 4, side: [1, 0, 0], T: [0, -0.4, 1] }); m.pop();
    // ball pen
    m.slot = S_PEN; m.mt(PLAIN, 0.8); m.loft([[-0.5, 0.045, 0, 0.034], [-0.46, 0.045, 0, 0.042], [0.28, 0.045, 0, 0.042]], '#2355a5', { n: 10, cap: 'f' }); m.mt(STEEL, 0.9); m.loft([[0.28, 0.045, 0, 0.043], [0.32, 0.045, 0, 0.04], [0.46, 0.045, 0, 0.012], [0.5, 0.045, 0, 0.006]], '#cfd3d6', { n: 10, cap: 'n' }); m.loft([[-0.49, 0.09, 0, 0.016, 0.008], [-0.2, 0.095, 0, 0.016, 0.008]], '#cfd3d6', { n: 6 });
    // the ticket: a stiff card, a little bent, notches at the ends
    m.slot = S_VE; m.mt(ATLAS, 0.18); { const c = colour('#ffffff'), u = ATL.ve, N = 10, b = m.nv, f = t => 0.018 + 0.05 * Math.pow(abs(t * 2 - 1), 2.4); for (const s of [1, -1]) for (let i = 0; i <= N; i++) for (const v of [0, 1]) { const t = i / N; m.v([(t - 0.5) * 1.72, f(t) + (s < 0 ? -0.012 : 0), (0.5 - v) * 1.0], nrm([-(t - 0.5) * 0.35 * s, s, 0]), c, s < 0 ? 0.7 : 1, lerp(u[0], u[2], t), lerp(u[1], u[3], v)); }
      for (const s of [0, 1]) for (let i = 0; i < N; i++) { const q = b + s * (N + 1) * 2 + i * 2; if (!s) m.ix.push(q, q + 2, q + 3, q, q + 3, q + 1); else m.ix.push(q, q + 3, q + 2, q, q + 1, q + 3); } }
    // conductor's punch: origin at the die, handles to the right and up, jaws turn about the rivet
    m.slot = S_KIM; m.mt(STEEL, 0.9); const piv = [0.42, 0.06, 0], arm = (s) => { m.joint(J_JAW, piv[0], piv[1], piv[2], s); const Y = y => piv[1] + s * y; m.loft([[-0.12, Y(0.05), 0, 0.075, 0.03], [0.05, Y(0.055), 0, 0.085, 0.035], [0.3, Y(0.05), 0, 0.075, 0.05], [0.42, Y(0.0), 0, 0.07, 0.07], [0.52, Y(-0.09), 0, 0.055, 0.045], [0.75, Y(-0.17), 0, 0.045, 0.035], [1.2, Y(-0.26), 0, 0.045, 0.03], [1.7, Y(-0.22), 0, 0.04, 0.028], [1.78, Y(-0.17), 0, 0.03, 0.025]], s > 0 ? '#c4c9cc' : '#aeb4b8', { n: 8 }); if (s > 0) m.cyl([0, Y(0.02), 0], [0, Y(0.055), 0], 0.035, 0.05, '#dfe2e4', 10); };
    arm(1); arm(-1); m.off(); m.cyl([piv[0], piv[1], -0.09], [piv[0], piv[1], 0.09], 0.05, 0.05, '#8e9498', 12); m.tube([[0.75, -0.06, 0, 0.012], [0.68, 0.06, 0.01, 0.012], [0.75, 0.18, 0, 0.012]], 0.012, '#7d8388', 5);
    m.slot = S_CHAD; m.mt(PLAIN, 0.1); m.cyl([0, -0.008, 0], [0, 0.008, 0], 0.036, 0.036, '#f0e2bd', 10);
    // cap on its hook (hangs from y = 0)
    m.slot = S_CAP; m.ao = 0; m.mt(CLOTH, 0.12); m.push(-0.36, -0.52, 0.02, 0, -0.62, 0); const cap = '#5d7053';
    m.loft([[0, -0.02, 0, 0.42, 0.50], [0, 0.10, 0, 0.43, 0.515], [0.0, 0.28, 0, 0.40, 0.47], [0.02, 0.43, 0, 0.29, 0.33], [0.03, 0.5, 0, 0.12, 0.14], [0.03, 0.51, 0, 0.01, 0.01]], cap, { n: 22, cap: 'n', T: [0, 1, 0] }); m.loft([[0, -0.03, 0, 0.425, 0.505], [0, 0.05, 0, 0.433, 0.518]], '#45553d', { n: 22, cap: 'n', T: [0, 1, 0] });
    m.loft([[-0.34, 0.0, 0, 0.40, 0.026], [-0.62, -0.02, 0, 0.38, 0.026], [-0.86, -0.075, 0, 0.27, 0.022], [-0.94, -0.10, 0, 0.14, 0.018]], '#4a5b41', { n: 12, side: [0, 0, 1], ck: 0.4 }); m.ball(0.03, 0.51, 0, 0.04, 0.025, 0.04, '#45553d', 8, { rows: 4 }); for (const a of [0.9, 1.57, 2.3]) m.tube([[cos(a) * 0.522, 0.06, sin(a) * 0.435], [cos(a) * 0.47, 0.3, sin(a) * 0.41], [0.03 + cos(a) * 0.16, 0.495, sin(a) * 0.14]], 0.008, '#43523b', 4, 'n'); m.mt(PLAIN, 0.5); m.push(-0.30, 0.22, 0.325, -0.55, 0, -0.2); m.ball(0, 0, 0, 0.09, 0.09, 0.014, '#d9b04a', 12, { rows: 4 }); m.ball(0, 0, 0.01, 0.06, 0.06, 0.012, '#b03a2c', 10, { rows: 4 }); m.pop(); m.pop();
    // string net for the specialties that no longer fit
    m.slot = S_NET; m.mt(CLOTH, 0.1); const NR = 14, NY = 9, net = (i, k) => { const t = k / NY, a = (i + (k % 2) * 0.5) / NR * TAU, r = 0.62 * Math.pow(sin(PI * clamp(t * 0.93 + 0.05, 0, 1)), 0.62); return [cos(a) * r, -0.35 - t * 1.25, sin(a) * r * 0.72]; };
    for (let k = 0; k < NY; k++) for (let i = 0; i < NR; i++) for (const d of [0, 1]) m.tube([net(i, k), net(i + (k % 2 ? d : d - 1), k + 1)], 0.011, k < 1 ? '#c8412f' : '#e6dcc2', 3, 'n'); m.tube([[0, 0, 0], [-0.05, -0.2, 0], [-0.12, -0.4, 0.02]], 0.014, '#e6dcc2', 4); m.tube([[0, 0, 0], [0.05, -0.2, 0], [0.12, -0.4, 0.02]], 0.014, '#e6dcc2', 4);
  }

  /* ---- the clear things: glass walls, drawn last with blending */
  function glasses(m) {
    m.ao = 0; m.mt(GLAZE, 1); m.slot = S_TEA; m.lathe([[0.285, 0.1], [0.296, 0.5], [0.305, 0.82], [0.3, 0.835], [0.292, 0.82], [0.284, 0.6]], '#ffffff', { n: 28 });
    m.slot = IDS.indexOf('caphe'); m.lathe([[0.004, 0.0], [0.19, 0.0], [0.205, 0.02], [0.216, 0.12], [0.253, 0.52], [0.27, 0.72], [0.262, 0.73], [0.255, 0.7], [0.24, 0.53]], '#ffffff', { n: 28 });
  }

  /* ---------------------------------------------------------------- the paper atlas */
  const F = (px, fam, w) => `${w || 700} ${px}px ${fam}`, BC = "'Barlow Condensed','Arial Narrow',sans-serif", PH = "'Phudu','Barlow Condensed',Impact,sans-serif";
  function fit(g, s, x, y, w, px, fam, wt, min0 = 20) { let p = px; do { g.font = F(p, fam, wt); if (g.measureText(s).width <= w) break; p -= 2; } while (p > min0); g.fillText(s, x, y); return p; }
  function wrap2(g, s, w, px, fam, wt) { // at most two lines, as large as they go
    for (let p = px; p >= 24; p -= 2) { g.font = F(p, fam, wt); if (g.measureText(s).width <= w) return { p, l: [s] }; const W = s.split(/\s+/); let a = '', i = 0; while (i < W.length && g.measureText((a ? a + ' ' : '') + W[i]).width <= w) a += (a ? ' ' : '') + W[i++]; const b = W.slice(i).join(' '); if (a && p <= px * 0.82 && g.measureText(b).width <= w) return { p, l: [a, b] }; }
    g.font = F(24, fam, wt); let t = s; while (t.length > 4 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return { p: 24, l: [t + '…'] };
  }
  function paper(g, x, y, w, h, base, r, grain) { g.fillStyle = base; g.fillRect(x, y, w, h); for (let i = 0; i < grain; i++) { const a = r(); g.fillStyle = a < 0.5 ? `rgba(120,84,40,${0.03 + r() * 0.08})` : `rgba(255,250,235,${0.05 + r() * 0.1})`; const q = 1 + r() * 3; g.fillRect(x + r() * w, y + r() * h, q * (a < 0.1 ? 5 : 1), q * 0.6); } }
  function drawTicket(g, t) {
    const r = rng('ve' + (t.so || '')), X = 2, Y = 2, W = 700, H = 408, red = '#a5281f', ink = '#2a2440'; g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.translate(X, Y);
    paper(g, 0, 0, W, H, '#f0e1b9', r, 1500);
    // guilloche ground: fine interlaced waves in two pale inks
    g.lineWidth = 1.4; for (let k = 0; k < 22; k++) { g.strokeStyle = k % 2 ? 'rgba(70,128,110,.23)' : 'rgba(190,84,60,.17)'; g.beginPath(); for (let x = 0; x <= W; x += 10) { const y = H * 0.5 + sin(x * 0.0125 + k * 0.285) * H * 0.4 * cos(x * 0.0045 + 0.4) + (k - 11) * 5; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.strokeStyle = red; g.lineWidth = 5; g.strokeRect(15, 15, W - 30, H - 30); g.lineWidth = 1.6; g.strokeRect(24, 24, W - 48, H - 48);
    g.fillStyle = red; g.fillRect(24, 24, W - 48, 78); g.fillStyle = '#f6e9c6'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = F(62, PH, 800); g.fillText('VÉ TÀU', 44, 68);
    { const wT = g.measureText('VÉ TÀU').width; g.strokeStyle = '#f6e9c6'; g.lineWidth = 4; g.lineCap = 'round'; const tx = 44 + wT + 26; g.strokeRect(tx, 44, 44, 26); g.strokeRect(tx + 52, 44, 44, 26); g.beginPath(); for (const o of [10, 34, 62, 86]) { g.moveTo(tx + o + 5, 79); g.arc(tx + o, 79, 5, 0, TAU); } g.stroke(); g.fillRect(tx + 8, 51, 10, 9); g.fillRect(tx + 26, 51, 10, 9); g.fillRect(tx + 60, 51, 10, 9); g.fillRect(tx + 78, 51, 10, 9); }
    g.textAlign = 'right'; g.font = F(52, BC, 700); g.fillText('№ ' + (t.so || '0001'), W - 44, 66);
    g.fillStyle = ink; g.textAlign = 'left'; const A = (t.tu || '').toUpperCase(), B = (t.den || '').toUpperCase(); let p = 84; const aw = 74; for (; p > 34; p -= 2) { g.font = F(p, BC, 700); if (g.measureText(A).width + g.measureText(B).width + aw <= W - 100) break; }
    { const y = 152, wa = g.measureText(A).width; g.fillText(A, 48, y); g.fillText(B, 48 + wa + aw, y); g.strokeStyle = red; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; const ax = 48 + wa + 16; g.beginPath(); g.moveTo(ax, y); g.lineTo(ax + 42, y); g.moveTo(ax + 28, y - 13); g.lineTo(ax + 42, y); g.lineTo(ax + 28, y + 13); g.stroke(); }
    g.strokeStyle = 'rgba(165,40,31,.75)'; g.lineWidth = 3; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(46, 201); g.lineTo(W - 46, 201); g.moveTo(520, 214); g.lineTo(520, H - 38); g.stroke(); g.setLineDash([]);
    if (t.viec) { const q = wrap2(g, String(t.viec), 448, 76, BC, 700), lh = q.p * 1.02; g.fillStyle = '#1f3f86'; q.l.forEach((s, i) => g.fillText(s, 50, 292 + (i - (q.l.length - 1) / 2) * lh)); }
    g.textAlign = 'center'; g.fillStyle = red; g.font = F(104, PH, 800); g.fillText(String(t.phut || ''), 601, 258); g.font = F(40, BC, 700); g.fillText('PHÚT', 601, 322);
    // rubbed corners and a soft fold
    const f = g.createLinearGradient(338, 0, 362, 0); f.addColorStop(0, 'rgba(90,60,20,0)'); f.addColorStop(0.5, 'rgba(90,60,20,.10)'); f.addColorStop(0.55, 'rgba(255,250,230,.22)'); f.addColorStop(1, 'rgba(255,250,230,0)'); g.fillStyle = f; g.fillRect(330, 0, 40, H);
    for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) { const q = g.createRadialGradient(cx, cy, 4, cx, cy, 70); q.addColorStop(0, 'rgba(110,74,30,.38)'); q.addColorStop(1, 'rgba(110,74,30,0)'); g.fillStyle = q; g.fillRect(cx - 70, cy - 70, 140, 140); } g.restore();
  }
  function drawAtlas(g) {
    const r = rng('giay'); g.clearRect(0, 0, AW, AW); g.fillStyle = '#e9dcb8'; g.fillRect(0, 0, AW, AW);
    { const X = 2, Y = 420, W = 640, H = 400; paper(g, X, Y, W, H, '#f6efda', r, 700); g.lineWidth = 1.5; g.strokeStyle = 'rgba(70,120,170,.36)'; g.beginPath(); for (let y = 52; y < H - 14; y += 27) { g.moveTo(X, Y + y); g.lineTo(X + W, Y + y); } g.stroke(); g.strokeStyle = 'rgba(200,70,70,.5)'; g.beginPath(); for (const x of [46, W / 2 + 46]) { g.moveTo(X + x, Y); g.lineTo(X + x, Y + H); } g.stroke();
      const line = (x, y, w, c) => { g.strokeStyle = c; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); let q = x; while (q < x + w) { const L = 18 + r() * 40; for (let i = 0; i < L; i += 5) { const yy = y - 6 + sin(i * 0.9 + q) * 5 - (r() < 0.16 ? 10 : 0); i ? g.lineTo(q + i, yy) : g.moveTo(q, yy); } q += L + 9; } g.stroke(); };
      for (let i = 0; i < 9; i++) line(X + 56, Y + 52 + i * 27, (i === 8 ? 120 : 190 + r() * 60), '#27468f'); for (let i = 0; i < 3; i++) line(X + W / 2 + 56, Y + 52 + i * 27, 160 + r() * 70, '#27468f');
      g.strokeStyle = '#27468f'; g.lineWidth = 3; const bx = X + W / 2 + 60, by = Y + 268; g.strokeRect(bx, by - 40, 78, 36); g.strokeRect(bx + 88, by - 40, 78, 36); g.beginPath(); for (let i = 0; i < 3; i++) for (const o of [0, 88]) { g.rect(bx + o + 9 + i * 22, by - 32, 15, 13); } for (const o of [16, 60, 104, 148]) { g.moveTo(bx + o + 8, by + 4); g.arc(bx + o, by + 4, 8, 0, TAU); } g.moveTo(bx - 10, by + 14); g.lineTo(bx + 200, by + 14); g.moveTo(bx + 10, by - 46); g.bezierCurveTo(bx + 30, by - 90, bx + 60, by - 60, bx + 80, by - 100); g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    { g.fillStyle = '#f7ecd0'; g.fillRect(716, 4, 300, 150); g.strokeStyle = '#a8481a'; g.lineWidth = 6; g.strokeRect(724, 12, 284, 134); g.fillStyle = '#a8481a'; g.font = F(74, PH, 800); g.fillText('KHOAI', 866, 54); g.fillText('DEO', 866, 114); }
    { g.fillStyle = '#c9242c'; g.fillRect(716, 162, 300, 56); g.fillStyle = '#f6cf6a'; g.fillRect(716, 168, 300, 4); g.fillRect(716, 208, 300, 4); g.font = F(38, PH, 800); g.fillText('MÈ XỬNG', 866, 191); }
    { g.fillStyle = '#b31d26'; g.fillRect(716, 226, 300, 150); g.strokeStyle = '#f0c55c'; g.lineWidth = 4; g.strokeRect(728, 236, 276, 130); g.fillStyle = '#f6d680'; g.font = F(66, PH, 800); g.fillText('MÈ XỬNG', 866, 330, 250); g.lineWidth = 3.5; g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(866 + i * 24 - 18, 288); g.quadraticCurveTo(866 + i * 24, 246 + abs(i) * 10, 866 + i * 24 + 18, 288); } g.stroke(); }
    { g.fillStyle = '#c62a22'; g.fillRect(716, 384, 120, 160); g.fillStyle = '#fff4e2'; g.font = F(30, BC, 700); g.fillText('KHẨN CẤP', 776, 520); g.strokeStyle = '#fff4e2'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(752, 482); g.lineTo(800, 428); g.stroke(); g.lineWidth = 16; g.beginPath(); g.moveTo(784, 408); g.lineTo(816, 438); g.stroke(); }
  }
  /* ---------------------------------------------------------------- shaders */
  const UNI = `
uniform vec4 uWin; uniform float uWr,uZw,uExp,uEnc,uT,uDay; uniform vec3 uTop,uHor,uGnd,uInt,uSun,uSunC,uSunB,uLampP,uLampC,uSwP,uSwC,uCeil; uniform vec4 uBar; uniform vec4 uCur; uniform sampler2D uN;
`;
  const VP = `
uniform mat4 uP; uniform vec2 uSh; varying vec3 vP;
vec4 proj(vec3 p){ vP=p; vec4 c=uP*vec4(p,1.); c.xy+=uSh*c.w; return c; }
`;
  const LIT = `
float rbox(vec2 p,vec4 w,float r){ vec2 c=(w.xy+w.zw)*.5,h=(w.zw-w.xy)*.5,q=abs(p-c)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float win(vec2 q,float s){ return 1.-smoothstep(-s,s,rbox(q,uWin,uWr)); }
vec3 outside(float h){ vec3 c=mix(uGnd,uHor,smoothstep(-.3,.0,h)); return mix(c,uTop,smoothstep(.02,.75,h)); }
vec3 envr(vec3 P,vec3 R,float ro){ vec3 inn=uInt*(.55+.75*max(R.y,0.))+uCeil*smoothstep(.55,.95,R.y); if(R.z>-.03) return inn; float t=(uZw-P.z)/R.z; vec2 q=P.xy+R.xy*t; return mix(inn,outside(R.y),win(q,.012+ro*t)); }
// direct sun: through this window (morning) or through the one across the aisle (afternoon)
vec3 sunAt(vec3 P){
  if(uSun.z<-.02){ float t=(uZw-P.z)/uSun.z; vec2 q=P.xy+uSun.xy*t; float c=win(q,.004+.018*t);
    float cu=smoothstep(uCur.x-.03,uCur.x+.01,q.x)*(1.-smoothstep(uCur.y-.01,uCur.y+.03,q.x)); c*=mix(.16,1.,cu);
    float b=(q.x-uBar.x)/uBar.y; c*=1.-uBar.z*exp(-b*b); c*=.86+.14*texture2D(uN,q*vec2(.7,.9)+uBar.w).r*1.3; return uSunC*c; }
  if(uSun.z>.02){ float t=(1.7-P.z)/uSun.z; vec2 q=P.xy+uSun.xy*t; q.x=mod(q.x+.55+uBar.w*.0,1.25)-.62; float s=.012+.02*t; vec2 e=abs(q-vec2(0.,.42))-vec2(.44,.36)+.08; float d=length(max(e,0.))+min(max(e.x,e.y),0.)-.08; float c=1.-smoothstep(-s,s,d);
    c*=.7+.3*sin(uBar.w*31.+q.x*3.); vec2 h=(P.xy+uSun.xy*((.35-P.z)/uSun.z)-vec2(.05,.02)); c*=smoothstep(.9,1.25,length(h/vec2(.12,.16))); return uSunB*c; }
  return vec3(0.);
}
vec3 light(vec3 P,vec3 N,vec3 V,vec3 alb,float gl,float metal,float sss,float ao){
  vec2 c=clamp(P.xy,mix(uWin.xy,uWin.zw,.22),mix(uWin.xy,uWin.zw,.78)); vec3 L=vec3(c,uZw)-P; float d2=dot(L,L); L/=sqrt(d2+1e-5); float nl=dot(N,L), ff=1./(1.+d2*2.6);
  vec3 sky=(uHor*.55+uTop*.45), D=sky*max(0.,(nl+.32)/1.32)*ff*1.15*ao+uInt*(.72+.28*N.y)*ao;
  vec3 sc=sunAt(P), sl=normalize(uSun); D+=sc*max(0.,mix(dot(N,sl),1.,sss*.35));
  vec3 l=uLampP-P; float ld=dot(l,l); vec3 ln=l/sqrt(ld); float lf=smoothstep(.0014,.007,ld)/(.05+ld)*.072; D+=uLampC*max(0.,(dot(N,ln)+.18)/1.18)*lf*ao;
  D+=uCeil*max(0.,.35+.65*dot(N,normalize(vec3(.1,1.,.55))))*ao;
  vec3 w=uSwP-P; float wd=dot(w,w); vec3 wn=w/sqrt(wd); D+=uSwC*max(0.,(dot(N,wn)+.2)/1.2)*win(P.xy+wn.xy*((uZw-P.z)/min(wn.z,-.02)),.1);
  D+=sss*(sky*.42*ff+uLampC*.35*lf+sc*.25);
  vec3 col=alb*D*(1.-metal*.75);
  // reflections: the bright window, the lamp, the sun
  float ro=mix(.5,.012,gl*gl); vec3 R=reflect(-V,N); float f0=mix(.045,.62,metal), F=f0+(1.-f0)*pow(1.-max(0.,dot(N,V)),5.)*(.25+.75*gl);
  vec3 tint=mix(vec3(1.),alb*1.5+.1,metal); col+=envr(P,R,ro)*F*tint*mix(.35,1.,gl)*ao;
  float p=mix(14.,420.,gl*gl), n=(p+8.)*.04*(.15+.85*gl); vec3 h=normalize(ln+V); col+=uLampC*pow(max(0.,dot(N,h)),p)*n*F*2.2*lf*tint; h=normalize(sl+V); col+=sc*pow(max(0.,dot(N,h)),p)*n*F*tint; h=normalize(wn+V); col+=uSwC*pow(max(0.,dot(N,h)),p)*n*F*1.5*tint;
  return col;
}
vec4 fin(vec3 c,float a){ c=max(c*uExp,0.); if(uEnc<.5) return vec4(min(c,vec3(5.)),a); c=c*(1.+c*.14)/(1.+c*.72); c=mix(c*12.92,1.055*pow(c,vec3(.41666))-.055,step(.0031308,c)); return vec4(c,a); }
`;
  const TV = `
attribute vec3 color; attribute vec4 aP,aQ,aR; uniform vec4 uA[${NS}],uB[${NS}]; uniform vec2 uSlosh; uniform float uJaw; ${VP}
varying vec3 vN,vC,vO; varying vec2 vU; varying vec4 vQ;
void main(){ vec3 p=position,n=normal; vC=color; vU=uv; vQ=aQ;
  if(aP.x>4.5){ float a=uJaw*aR.x,c=cos(a),s=sin(a); vec2 q=p.xy-aP.yz; p.xy=aP.yz+vec2(q.x*c-q.y*s,q.x*s+q.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); }
  else if(aP.x>2.5){ float k=smoothstep(.4,.6,p.y); p.y+=dot(p.xz,uSlosh)*k; n=normalize(n-vec3(uSlosh.x,0.,uSlosh.y)*step(.9,n.y)); }
  vO=p;
  if(aQ.w>-.5){ int i=int(aQ.w+.5); vec4 a=uA[i],b=uB[i]; float q=inversesqrt(max(.3,b.y)); p*=vec3(q,b.y,q);
    float c=cos(b.w),s=sin(b.w); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); c=cos(b.z); s=sin(b.z); p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); c=cos(b.x); s=sin(b.x); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c); p=a.xyz+p*a.w; }
  vN=n; gl_Position=proj(p); }`;
  const TF = `
precision highp float; ${UNI} uniform sampler2D uTx; uniform vec4 uHole; uniform vec4 uTab; uniform float uKn,uLamp; varying vec3 vP,vN,vC,vO; varying vec2 vU; varying vec4 vQ; ${LIT}
void main(){ vec3 N=normalize(vN),V=normalize(-vP),a=vC; float m=floor(vQ.x+.5),g=vQ.y,met=0.,sss=0.,ao=1.;
  if(m==5.){ if(uHole.z>0.&&length((vU-uHole.xy)*vec2(1.,1.))<uHole.z) discard; vec4 t=texture2D(uTx,vU); a=t.rgb*t.rgb*(t.rgb*.305+.695)*vC; if(uHole.z>0.) a*=.55+.45*smoothstep(uHole.z,uHole.z*1.5,length(vU-uHole.xy)); }
  else if(m==1.){ vec4 q=texture2D(uN,vO.xy*2.3), r=texture2D(uN,vO.xy*vec2(9.,.9)); float sp=texture2D(uN,vO.xy*7.).b; a*=.93+.1*q.r+.035*(sp-.5); a=mix(a,a*vec3(.72,.66,.5),smoothstep(.62,.95,q.r*r.a*1.5)*.55); a*=1.-.13*smoothstep(.72,.8,r.a); g*=.6+.5*q.r; }
  else if(m==2.){ met=1.; float q=texture2D(uN,vO.xy*3.1+vO.z).r,s=texture2D(uN,vec2(vO.x*.4+vO.y*6.,vO.z*7.+vO.y)).b; a*=.86+.2*q; g*=.8+.25*q-.12*s; N=normalize(N+(s-.5)*.03); }
  else if(m==3.){ met=.06; vec2 q=vO.xz*vec2(1.1,9.); float w=texture2D(uN,q*vec2(.55,.32)+.13*texture2D(uN,vO.xz*vec2(1.1,2.)).r).r, l=texture2D(uN,q*vec2(.35,2.1)).b; a*=.62+.72*w; a=mix(a,a*vec3(.72,.60,.5),smoothstep(.62,.9,w)*.6); a*=.92+.16*l; a*=1.-.25*smoothstep(.7,.95,texture2D(uN,vO.xz*vec2(5.,2.4)).a)*.5; float st=length(vO.xz-uTab.xy)/uTab.z; a*=1.-.16*(smoothstep(.93,.97,st)*(1.-smoothstep(.99,1.03,st)))*(.4+texture2D(uN,vO.xz*3.).r); g*=.75+.45*texture2D(uN,vO.xz*4.).g; }
  else if(m==4.){ a*=.93+.14*texture2D(uN,vO.xy*.9+vO.z*.7).r; sss=.35; }
  else if(m==6.){ float q=sin(vO.x*190.+vO.y*60.)*sin(vO.y*190.-vO.z*60.); a*=.94+.07*q; }
  else if(m==7.){ sss=.45; a*=.86+.2*abs(sin((vO.x+vO.z*.6+vO.y*.4)*46.)); }
  else if(m==8.){ g=max(g,.8); sss=.12; }
  else if(m==9.){ sss=1.; g=max(g,.6); }
  else if(m==10.){ float r=length(vO.xz); vec2 d=vO.xz/(r+1e-4); N=normalize(N+vec3(d.x,0.,d.y)*sin(r*62.-uT*26.)*uKn*(.25+r*2.)); g=1.; sss=1.; a*=1.+1.6*smoothstep(.22,.286,r); }
  if(m!=5.&&dot(N,V)<-.12) N=-N;
  float w=vP.y-uTab.w; if(vQ.w<-.5&&w<-.03) ao*=.55+.4*smoothstep(-.3,-.03,w);
  vec3 c=light(vP,N,V,a,g,met,sss,ao); c+=a*vQ.z*uLampC*2.6; gl_FragColor=fin(c,uEnc<.5?2.:1.); }`;
  // soft shadows under and beside the things
  const SV = `attribute vec2 aK; uniform vec4 uA[${NS}],uS[${NS}]; uniform vec4 uCast; ${VP} varying vec2 vq; varying vec4 vk;
void main(){ int i=int(aK.x+.5); vec4 a=uA[i],s=uS[i]; vec2 q=position.xy; float r=s.x; vec3 p=vec3(a.x,s.y,a.z); float lift=max(0.,a.y-s.y);
  if(aK.y<.5){ r*=1.22+lift*6.; p.xz+=q*r*vec2(1.,i==${S_NOTE}?.66:.94); vk=vec4(.62/(1.+lift*18.),s.w,0.,s.x); }
  else { vec2 D=uCast.xy,E=vec2(-D.y,D.x); float len=r+s.z*uCast.z*.5; r*=1.02; p.xz+=D*(q.x*len+s.z*uCast.z*.5+lift*uCast.z)+E*q.y*r; vk=vec4(uCast.w,s.w,1.,s.x); }
  if(a.w<=0.||s.x<=0.) p=vec3(0.,9.,0.); vq=q; gl_Position=proj(p); }`;
  const SF = `precision highp float; varying vec2 vq; varying vec4 vk; varying vec3 vP; uniform vec3 uShC; void main(){ if(vP.z>vk.y) discard; float d=length(vq); float k=vk.z<.5?pow(max(0.,1.-d),1.35):smoothstep(1.,.45,d)*(1.-.35*(vq.x*.5+.5)); gl_FragColor=vec4(uShC,min(.9,k*vk.x*1.5)); }`;
  const GF = `precision highp float; ${UNI} varying vec3 vP,vN,vC,vO; varying vec2 vU; varying vec4 vQ; ${LIT}
void main(){ vec3 N=normalize(vN),V=normalize(-vP); if(!gl_FrontFacing) N=-N; float f=pow(1.-abs(dot(N,V)),2.6); vec3 c=envr(vP,reflect(-V,N),.02)*(.05+.6*f)+uLampC*pow(max(0.,dot(N,normalize(normalize(uLampP-vP)+V))),260.)*1.6; vec3 sc=sunAt(vP); c+=sc*pow(max(0.,dot(N,normalize(uSun+V))),200.)*3.;
  c+=uCeil*pow(max(0.,dot(N,normalize(vec3(-.35,.8,.6)+V))),160.)*3.; c+=(uHor*.10+uInt*.10)*f; vec4 o=fin(c,1.); gl_FragColor=vec4(o.rgb,.05+.16*f); }`;
  const CV = `attribute vec2 aF; uniform vec2 uSw; uniform float uT; ${VP} varying vec3 vN; varying vec2 vU,vF;
void main(){ vec3 p=position,n=normal; vU=uv; vF=aF; float k=aF.x; p.x+=(uSw.x*k*k*.05+sin(uT*1.7+p.y*7.+uv.x*3.)*.0022*k)*aF.y; p.z+=sin(uT*2.3+uv.x*9.+p.y*5.)*.0025*k+uSw.y*k*.02; n.x+=.12*sin(uT*2.1+uv.x*8.+p.y*5.)*k; vN=n; gl_Position=proj(p); }`;
  const CF = `precision highp float; ${UNI} varying vec3 vP,vN; varying vec2 vU,vF; ${LIT}
float pet(vec2 p,float n,float r){ float a=atan(p.y,p.x),d=length(p); return smoothstep(.02,-.02,d-r*(.62+.38*abs(cos(a*n*.5)))); }
void main(){ vec3 N=normalize(vN),V=normalize(-vP); if(!gl_FrontFacing) N=-N; vec2 q=vU*vec2(1.,1.); vec2 c=q/.036; float row=floor(c.y); c.x+=mod(row,2.)*.5; vec2 id=floor(c),f=fract(c)-.5; float h=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5);
  float ca=cos(h*6.28),sa=sin(h*6.28); vec2 r=mat2(ca,sa,-sa,ca)*f; vec3 cl=vec3(.80,.69,.50); float on=step(.42,fract(h*7.7)); float fl=pet(r,5.,.36)*on; vec3 fc=h>.35?vec3(.36,.10,.07):vec3(.09,.19,.22); cl=mix(cl,fc,fl*.72); cl=mix(cl,vec3(.80,.50,.16),smoothstep(.10,.06,length(r))*on); vec2 l=r-vec2(.0,-.42); cl=mix(cl,vec3(.16,.25,.11),smoothstep(.02,.0,abs(l.x-l.y*l.y*.8)-.018)*step(abs(l.y),.15)*(1.-fl)*.6*on);
  cl*=.93+.07*sin(vU.x*2600.)*sin(vU.y*2600.); float hem=smoothstep(.012,.010,abs(vF.x-.97)); cl=mix(cl,vec3(.055,.17,.21),hem*.6);
  float w=win(vP.xy,.03); vec3 tr=cl*(outside(.12)*.62+uHor*.25)*w*(.5+.5*abs(N.z)); if(uSun.z<0.) tr+=cl*uSunC*w*.30*(.4+.6*abs(N.z))*(1.-uBar.z*exp(-pow((vP.x-uBar.x)/uBar.y,2.))); tr+=cl*uSwC*w*.5;
  vec3 col=light(vP,N,V,cl,.08,0.,0.,1.)+tr; gl_FragColor=fin(col,uEnc<.5?2.:1.); }`;
  const PV = `${VP} varying vec2 q; void main(){ q=position.xy; gl_Position=proj(position); }`;
  // the pane: shutter mesh, reflections of the lit carriage, dust, breath, rain
  const PF = `precision highp float; ${UNI} uniform vec4 uG,uRn,uShu; uniform float uPx; uniform vec2 uHead; varying vec2 q; varying vec3 vP; ${LIT}
vec3 h3(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yxz+33.33); return fract((a.xxy+a.yzz)*a.zyx); }
// x: height, yz: offset of the drop's centre, w: trail
vec4 run(vec2 p,float t,float sc){ p.x+=.018*sin(p.y*9.+sc)+.007*sin(p.y*31.+sc*2.); vec2 g=p*sc*vec2(1.,.16); float cx=floor(g.x); float sh=h3(vec2(cx,3.+sc)).x; g.y+=t*(.25+sh*.75)+sh*17.; vec2 id=vec2(cx,floor(g.y)); vec3 n=h3(id); vec2 f=fract(g)-vec2(.5,0.); float x=(n.x-.5)*.62; float wob=sin(p.y*sc*2.3+n.z*6.)*.12; x+=wob*(.5-abs(x)); float ti=fract(n.z); float y=.16+.55*ti; vec2 d=(f-vec2(x,y))/vec2(1.,.16); d.y*=.8; float r=.10+.20*n.y*n.y; float dr=smoothstep(r,r*.55,length(d)); float tr=smoothstep(.07+.05*n.y,.0,abs(f.x-x))*smoothstep(y,y+.02,f.y)*smoothstep(1.,y,f.y); return vec4(dr,d/r,tr*step(.2,n.y))*step(.62,n.x*.6+sh*.7); }
void main(){ float sd=rbox(q,uWin,uWr); if(sd>.004) discard; vec3 V=normalize(-vP); vec3 add=vec3(0.); float al=0.; vec4 nz=texture2D(uN,q*1.35), n2=texture2D(uN,q*3.7+.3);
  float edge=smoothstep(-.07,.0,sd);
  // dust and finger marks: always a little, bright when the sun rakes across
  float glow=0.; if(uSun.z<0.){ glow=pow(max(0.,dot(-V,normalize(uSun))),7.); } float dirt=smoothstep(.45,.95,nz.r)*.5+n2.g*.55+edge*.5+.25*smoothstep(.70,.80,texture2D(uN,q*vec2(2.1,.5)).a); add+=dirt*(uHor*.020+uSunC*(.012+.10*glow)*(uSun.z<0.?1.:.0)+uSwC*.05); al+=dirt*.045;
  // the carriage mirrored in the glass
  if(uG.x>.004){ vec2 p=q-uHead+uG.zw; vec3 r=vec3(1.,.62,.30)*(.34+.20*smoothstep(-.4,.45,p.y)); vec2 o=abs(p-vec2(-.05,.05))-vec2(.27,.17)+.05; float ow=length(max(o,0.))+min(max(o.x,o.y),0.)-.05; r=mix(r,vec3(.05,.07,.10),smoothstep(.05,-.05,ow)*.6); r+=vec3(.5,.36,.2)*smoothstep(.03,.0,abs(ow))*.16; vec2 lm=abs(p-vec2(-.02,.36))-vec2(.17,.004); float ld=length(max(lm,0.)); r+=vec3(1.5,1.,.55)*(smoothstep(.014,.0,ld)*1.3+.35*exp(-ld*22.)); r+=vec3(.6,.4,.22)*smoothstep(.010,.0,abs(p.y-.27))*.35;
    vec2 h=(p-vec2(.012,0.))*1.36; float he=length(h/vec2(.078,.102))-1.; float sh=length((h+vec2(0.,.30))/vec2(.215,.17))-1.; sh=max(sh,-(h.y+.36)*9.); float nk=max(abs(h.x)-.036,abs(h.y+.12)-.06)*12.; float s=min(min(he,sh),nk); float si=smoothstep(.34,-.22,s); r=mix(r,vec3(.07,.045,.03),si*.8); r+=vec3(1.,.55,.25)*smoothstep(.34,.0,abs(s+.04))*smoothstep(-.06,.14,h.x+h.y*.4)*.12;
    vec3 L=vec3(1.4,.85,.4)*exp(-dot(q-uLampP.xy-vec2(-.03,.075),q-uLampP.xy-vec2(-.03,.075))*1500.)*uG.y*.12; add+=(r*.085+L*.5)*uG.x; al+=uG.x*.10*(.4+si*.6); }
  // breath of a cold morning, thick in the corners
  if(uRn.w>.01){ float f=smoothstep(.55,-.25,(q.y-uWin.y)/(uWin.w-uWin.y))*.6+smoothstep(-.16,.01,sd)*.7; f=smoothstep(.25,1.05,f+(nz.r-.5)*.55+(n2.r-.5)*.2)*uRn.w; f*=1.-.8*smoothstep(.74,.8,texture2D(uN,q*vec2(3.,.35)).a); f*=1.-.35*smoothstep(.55,.9,n2.b); add+=(uHor*.55+uInt*.3)*f*.62; al+=f*.66; }
  // rain
  if(uRn.x>.01){ vec2 c=(uWin.xy+uWin.zw)*.5,p=q-c; float a=uRn.z,ca=cos(a),sa=sin(a); p=mat2(ca,-sa,sa,ca)*p; vec4 A=run(p,uRn.y,13.),B=run(p+7.3,uRn.y*1.25,21.); vec2 g=q*58.+vec2(nz.r,n2.r)*vec2(5.,-6.)+vec2(sin(q.y*23.),sin(q.x*19.))*.8; vec2 id=floor(g); vec3 n=h3(id); vec2 d=fract(g)-.5-(n.xy-.5)*.7; d*=1.+.35*sin(vec2(n.x,n.y)*40.+d.yx*7.)*.5; d.y*=.86; float life=fract(n.z*9.+uT*.03*(.4+n.x)); float r=(.06+.30*n.y*n.y*n.y+.05*n.y)*smoothstep(0.,.15,life)*smoothstep(1.,.8,life); float C=smoothstep(r,r*.6,length(d))*step(n.z,.10+.32*uRn.x)*.62;
    vec2 of=vec2(0.); float k=0.; float m=smoothstep(.0,.45,uRn.x); B*=smoothstep(.3,.8,uRn.x); k=A.x*m; of=A.yz; if(B.x>k){k=B.x; of=B.yz;} if(C>k){k=C; of=d/max(r,.01);} of=mat2(ca,sa,-sa,ca)*of; if(C>=k&&C>0.) of=d/max(r,.01);
    float up=clamp(-of.y,-1.,1.); vec3 rf=mix(uGnd*.8+uHor*.12,uHor*.78+uTop*.1,smoothstep(-.55,.75,up)); float rim=smoothstep(.45,1.,length(of)); rf*=1.-.62*rim; rf+=(uHor*.45+uTop*.3+uSwC*2.+uLampC*.08)*smoothstep(.30,.06,length(of-vec2(-.30,.42))); float tr=max(A.w*m,B.w)*.5*(1.-k); float kd=k*mix(.42,.80,uDay); add+=rf*kd*1.1+uHor*tr*.13; al=mix(al,1.,kd)+tr*.14; float film=uRn.x*.05; add+=uHor*film*.6*(.6+.6*nz.r); al+=film; }
  // sliding shutter of pressed steel mesh, pushed up
  float ys=uShu.x; if(q.y>ys-.004&&uShu.y>0.){ float cs=uShu.z; vec2 g=q/cs; g.x+=mod(floor(g.y),2.)*.5; vec2 f=abs(fract(g)-.5); float d=max(f.x*1.02+f.y*.62,f.y*1.05); float px=uPx/cs; float hole=smoothstep(.36+px,.36-px,d); float w=(1.-hole)*smoothstep(ys-.001,ys+.001,q.y); float hi=smoothstep(-.1,.35,(fract(g.y)-.5))*.6+.4; vec3 st=vec3(.33,.36,.33)*(uInt*1.6+uCeil+uLampC*.02)*hi+uHor*.03+sunAt(vP-vec3(0.,0.,-.01))*.03; add=mix(add,st,w); al=mix(al,1.,w); }
  vec4 o=fin(add,1.); float s=smoothstep(.004,-.001,sd); gl_FragColor=vec4(o.rgb*s,clamp(al,0.,1.)*s); }`;
  const MV = `attribute vec4 aS; uniform vec4 uA[${NS}],uS[${NS}]; uniform float uH[${NS}]; uniform float uT; uniform vec2 uSw; ${VP} varying vec2 q; varying float vh,vs; void main(){ int i=int(aS.x+.5); vec4 a=uA[i]; float h=uH[i]; q=position.xy; float y=q.y; vec3 p=a.xyz+vec3((q.x*(.5+.55*y)*.62+sin(uT*.9+aS.y*4.+y*3.4)*.16*y+uSw.x*.12*y*y)*a.w, (aS.z+y*1.55)*a.w, aS.w*a.w); vh=h; vs=aS.y; if(h<.01||a.w<=0.) p=vec3(0.,9.,0.); gl_Position=proj(p); }`;
  const MF = `precision highp float; ${UNI} varying vec2 q; varying float vh,vs; varying vec3 vP; ${LIT} void main(){ float e=smoothstep(1.,.25,abs(q.x))*smoothstep(0.,.12,q.y)*smoothstep(1.,.25,q.y); float n=texture2D(uN,vec2(q.x*.16+vs*.37+.03*sin(q.y*6.+uT),q.y*.22-uT*.075)).r; float m=texture2D(uN,vec2(q.x*.33-vs,q.y*.4-uT*.13)).r; float k=smoothstep(.38,.85,n*.65+m*.45)*e*vh; vec3 c=uInt*1.1+uCeil+uHor*.35+uLampC*.05/(.05+dot(uLampP-vP,uLampP-vP))*.2+sunAt(vP)*.4; gl_FragColor=vec4(fin(c,1.).rgb,k*.34); }`;

  /* ---------------------------------------------------------------- layout: pixels first, then metres in front of the lens */
  function layout(W, H, ins) {
    const por = W < H, small = min(W, H) < 480 && !por, top = min(ins.top, H * 0.14), bot = clamp(ins.bottom, H * 0.06, H * (por ? 0.19 : 0.2)), free = H - top - bot;
    const L = { W, H, por, top, bot, f: por ? W / 0.56 : H * (small ? 1.12 : 1.06), cx: W / 2, yh: H * (por ? 0.16 : 0.12) };
    const yb = Math.round(top + free * (por ? 0.645 : 0.735)), px0 = por ? W * 0.032 : W * 0.047, px1 = W - (por ? px0 : W * 0.047), pt = por ? -6 : H * 0.022;
    L.X = (px, d) => (px - L.cx) * d / L.f; L.Y = (py, d) => (L.yh - py) * d / L.f; L.yb = yb;
    const dg = 1.045; L.zw = -dg; L.win = [L.X(px0, dg), L.Y(yb, dg), L.X(px1, dg), L.Y(pt, dg)]; L.r = por ? 0.062 : 0.085; // glass opening at the pane
    L.shut = L.Y(por ? max(26, top * 0.86) : H * 0.105, dg); L.cell = max(0.0088, 7.2 * dg / L.f);
    L.hs = -L.Y(yb + (por ? 13 : 14), 1); L.sd = 0.075;                                        // window ledge: height below the eye, depth
    L.ht = L.hs + 0.05; const pf = H - bot + (por ? 26 : 22); L.zf = -L.f * L.ht / (pf - L.yh); L.zb = -0.985; L.pf = pf;
    L.curL = por ? 58 : W * 0.125; L.curR = por ? 0 : W * 0.085;
    const T = (px, py) => { const d = L.f * L.ht / (py - L.yh); return [L.X(px, d), -L.ht, -d]; }; L.T = T;
    const ts = H - bot, y0 = L.yh + L.f * (L.hs + 0.022) / 0.925, u = (x, v) => T(x * W, lerp(y0, ts, v)), k = por ? 0.082 * min(1.1, (ts - y0) / 160) : 0.112 * clamp((ts - y0) / 150, 0.8, 1.1);
    L.k = k; // metres per item unit
    if (por) {
      L.tea = u(0.125, 0.80); L.note = u(0.525, 0.66); L.ve = u(0.50, 0.80); L.pen = u(0.5, 0.36);
      L.slots = [u(0.865, 0.80), u(0.865, 0.30), u(0.31, 0.245), u(0.62, 0.23), u(0.10, 0.28)]; L.sill = 6; L.sx = [L.X(L.curL + 32, 0.955), L.X(W - 34, 0.955)];
    } else {
      L.tea = u(0.225, 0.70); L.note = u(0.50, 0.55); L.ve = u(0.49, 0.72); L.pen = u(0.50, 0.2);
      L.slots = [u(0.665, 0.70), u(0.335, 0.70), u(0.76, 0.66), u(0.125, 0.68), u(0.612, 0.26), u(0.395, 0.25), u(0.712, 0.24), u(0.285, 0.26), u(0.86, 0.68), u(0.81, 0.24)]; L.sill = 11; L.sx = [L.X(L.curL + W * 0.07, 0.955), L.X(W - L.curR - W * 0.06, 0.955)];
    }
    L.sk = por ? 0.062 : 0.072; L.hook = por ? [L.X(W - 34, 0.96), L.Y(top + 22, 0.96), -0.955] : [L.X(W * 0.972, 0.95), L.Y(H * 0.10, 0.95), -0.955]; L.capK = por ? 0.062 : 0.088; L.netK = por ? 0.058 : 0.085;
    L.lampB = por ? [L.X(W + 6, 0.9), -L.hs - 0.012, -0.95] : [L.X(W * 0.955, 0.93), -L.hs - 0.005, -0.95]; L.lampH = por ? [L.X(W - 47, 0.86), L.Y(yb - 38, 0.86), -0.86] : [L.X(W * 0.90, 0.84), L.Y(yb - 92, 0.84), -0.84];
    // lens
    const n = 0.12, F = 3, kz = F / (F - n), e = L.f; L.P = [2 * e / W, 0, 0, 0, 0, 2 * e / H, 0, 0, -(2 * L.cx / W - 1), -(1 - 2 * L.yh / H), 1 - 0.1 * kz, -1, 0, 0, -0.1 * kz * n, 0];
    return L;
  }
  function rrect(x0, y0, x1, y1, r, seg) { const p = []; for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let i = 0; i <= seg; i++) { const t = (a + i / seg) * PI / 2; p.push([cx + cos(t) * r, cy + sin(t) * r, cos(t), sin(t)]); } return p; }
  function sweep(m, path, prof, col, k) { // prof [outward, z, no, nz]; path points carry their outward normal
    const c = colour(col), n = path.length, b = m.nv, w = prof.length; for (const p of path) for (const q of prof) m.v([p[0] + p[2] * q[0], p[1] + p[3] * q[0], q[1]], nrm([p[2] * q[2], p[3] * q[2], q[3]]), c, q[4] || k || 1);
    for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const a = b + i * w + j, d = b + ((i + 1) % n) * w + j; m.ix.push(a, a + 1, d + 1, a, d + 1, d); }
  }
  function room(m, L) {
    m.slot = -1; m.ao = 0; const s1 = 1 / 1.045, w = L.win, d = 0.001, x0 = w[0] * s1 - d, y0 = w[1] * s1 - d, x1 = w[2] * s1 + d, y1 = w[3] * s1 + d, r = L.r, P = rrect(x0, y0, x1, y1, r, 9), WALLC = '#c9cfac';
    // wall with the hole, slightly dished towards the frame
    m.mt(WALL, 0.42); sweep(m, P, [[0.02, -1, 0, 1], [0.05, -1, 0, 1], [1.6, -1, 0, 1]], WALLC);
    // frame: rubber, polished inner lip, painted outer ring
    m.mt(PLAIN, 0.05); sweep(m, P, [[0.004, -1.046, -0.4, 1], [-0.0065, -1.034, -0.2, 1], [-0.011, -1.02, -0.6, 0.6], [-0.012, -1.0, -1, 0.2]], '#23231f'); m.mt(STEEL, 0.78); sweep(m, P, [[-0.0125, -1.03, -1, 0.1], [-0.0125, -0.998, -1, 0.15], [-0.009, -0.990, -0.5, 1], [-0.002, -0.987, 0, 1], [0.006, -0.988, 0.2, 1], [0.012, -0.992, 0.7, 1], [0.0145, -1.0, 1, 0.3]], '#c5c9c4'); sweep(m, P, [[0.013, -0.997, 0, 1], [0.024, -0.996, 0.2, 1], [0.027, -1, 1, 0.4]], '#9aa19b');
    m.mt(STEEL, 0.6); for (let i = 0; i < P.length; i += 5) { const p = P[i]; m.ball(p[0] + p[2] * 0.0195, p[1] + p[3] * 0.0195, -0.995, 0.0035, 0.0035, 0.002, '#d6d8d2', 7, { rows: 4 }); }
    // bottom rail of the raised shutter with two finger pulls
    const X0 = w[0] + 0.004, X1 = w[2] - 0.004; m.mt(STEEL, 0.6); m.box((X0 + X1) / 2, L.shut - 0.006, -1.03, X1 - X0, 0.016, 0.01, '#8d968c', 0.003); for (const t of [0.24, 0.76]) { const x = lerp(X0, X1, t); m.box(x, L.shut - 0.008, -1.022, 0.045, 0.009, 0.012, '#c9cdc6', 0.003); }
    // ledge under the window: steel nose on a laminate shelf
    const yl = -L.hs, zf = -1 + L.sd, big = 1.5; m.mt(WALL, 0.55); m.quad([-big, yl, zf], [big, yl, zf], [big, yl, -1], [-big, yl, -1], [0, 1, 0], '#d5d7b8'); m.mt(STEEL, 0.75); m.tube([[-big, yl - 0.0045, zf], [big, yl - 0.0045, zf]], 0.0062, '#c3c7c2', 9, 'n'); m.mt(WALL, 0.4); m.quad([-big, yl - 0.022, zf + 0.001], [big, yl - 0.022, zf + 0.001], [big, yl - 0.006, zf + 0.001], [-big, yl - 0.006, zf + 0.001], [0, 0, 1], '#b9c09c'); m.quad([-big, yl - 0.022, -1], [big, yl - 0.022, -1], [big, yl - 0.022, zf], [-big, yl - 0.022, zf], [0, -1, 0], '#7e8468');
    // table: honey laminate, aluminium edge with grooves, folding strut below
    const yt = -L.ht, za = L.zb, zc = L.zf, tw = 1.4; m.mt(WOOD, 0.62); m.quad([-tw, yt, zc], [tw, yt, zc], [tw, yt, za], [-tw, yt, za], [0, 1, 0], '#ab7a4c');
    m.mt(STEEL, 0.75); m.tube([[-tw, yt - 0.002, zc], [tw, yt - 0.002, zc]], 0.0045, '#d3d6d2', 8, 'n'); m.quad([-tw, yt - 0.026, zc + 0.003], [tw, yt - 0.026, zc + 0.003], [tw, yt - 0.004, zc + 0.003], [-tw, yt - 0.004, zc + 0.003], [0, 0, 1], '#aab0ab'); for (const q of [0.010, 0.015, 0.020]) m.quad([-tw, yt - q - 0.001, zc + 0.0036], [tw, yt - q - 0.001, zc + 0.0036], [tw, yt - q, zc + 0.0036], [-tw, yt - q, zc + 0.0036], [0, 0, 1], '#5c625e');
    // under the table: only a dim wall, the heater grille and shade
    m.mt(PLAIN, 0.05); m.quad([-tw, yt - 1.4, zc - 0.12], [tw, yt - 1.4, zc - 0.12], [tw, yt - 0.01, zc - 0.12], [-tw, yt - 0.01, zc - 0.12], [0, 0, 1], '#a58f6a');
    // reading lamp: base, goose neck, bell shade
    const B = L.lampB, Q = L.lampH; m.mt(STEEL, 0.8); m.cyl([B[0], B[1], B[2]], [B[0], B[1] + 0.012, B[2]], 0.022, 0.019, '#b9beb9', 16); const up = [Q[0] + (B[0] > Q[0] ? 0.026 : -0.026), Q[1] + 0.052, Q[2] - 0.004], pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = [B[0], B[1], B[2]], b = [B[0] + 0.004, up[1] + 0.045, B[2]], e = up; pts.push([0, 1, 2].map(q => (1 - t) * (1 - t) * a[q] + 2 * t * (1 - t) * b[q] + t * t * e[q])); } m.tube(pts, 0.0042, '#c7cbc6', 7, 'n'); for (let i = 1; i < 14; i++) { const p = pts[i], e = pts[i + 1]; m.cyl(p, [lerp(p[0], e[0], 0.3), lerp(p[1], e[1], 0.3), lerp(p[2], e[2], 0.3)], 0.0052, 0.0052, '#a9aea9', 7, { cap: 'n' }); }
    m.push(Q[0], Q[1], Q[2], 0, B[0] > Q[0] ? -0.32 : 0.32, 0.22, L.por ? 0.84 : 1); m.mt(PLAIN, 0.6); m.glow = 0.55; m.lathe([[0.008, 0.066], [0.012, 0.062], [0.014, 0.045], [0.026, 0.030], [0.036, 0.006], [0.039, 0]], '#1f5a4c', { n: 24 }); m.glow = 0.5; m.lathe([[0.038, 0.0005], [0.034, 0.007], [0.022, 0.03], [0.010, 0.045]], '#f5e6c4', { n: 24 }); m.glow = 2.4; m.ball(0, 0.017, 0, 0.0135, 0.017, 0.0135, '#fff0cf', 12); m.glow = 0; m.pop();
    // coat hook
    const h = L.hook; m.mt(STEEL, 0.85); m.cyl([h[0], h[1] + 0.012, -1], [h[0], h[1] + 0.012, -0.99], 0.013, 0.011, '#c3c7c2', 14); m.tube([[h[0], h[1] + 0.012, -0.992], [h[0], h[1] - 0.006, -0.968], [h[0], h[1] - 0.004, -0.948], [h[0], h[1] + 0.014, -0.94]], 0.0036, '#cdd1cb', 7); m.ball(h[0], h[1] + 0.016, -0.94, 0.0055, 0.0055, 0.0055, '#cdd1cb', 8, { rows: 5 });
    // emergency hammer in its red box
    const hx = L.por ? L.X(L.W - 21, 0.98) : L.X(L.W * 0.0215, 0.98), hy = L.por ? L.Y(L.yb - 128, 0.98) : L.Y(L.H * 0.36, 0.98), k = L.por ? 0.62 : 0.86; m.push(hx, hy, -0.988, 0, 0, 0, k); m.mt(PLAIN, 0.55); m.box(0, 0, 0, 0.056, 0.078, 0.018, '#8f1c17', 0.004); m.mt(ATLAS, 0.5); m.quad([-0.025, -0.036, 0.0095], [0.025, -0.036, 0.0095], [0.025, 0.036, 0.0095], [-0.025, 0.036, 0.0095], [0, 0, 1], '#ffffff', 0.62, ATL.bua); m.mt(PLAIN, 0.5); m.tube([[-0.021, -0.06, 0.012], [0.013, 0.034, 0.018]], 0.0042, '#d8332a', 7); m.mt(STEEL, 0.8); m.push(0.014, 0.037, 0.019, 0, -0.35); m.loft([[-0.02, 0, 0, 0.002], [-0.013, 0, 0, 0.0062], [0.013, 0, 0, 0.0062], [0.02, 0, 0, 0.002]], '#d5d8d8', { n: 8 }); m.pop(); m.pop();
    // curtain rail
    if (!L.por) { const y = L.Y(9, 0.97); m.mt(STEEL, 0.8); m.tube([[-big, y, -0.968], [big, y, -0.968]], 0.0055, '#b9beb8', 8, 'n'); }
  }
  function curtain(L) { // position, normal, uv in metres of cloth, aF: distance from the rail 0..1, swing weight
    const p = [], n = [], u = [], f = [], ix = []; const one = (xa, xb, side) => {
      const NX = 44, NY = 26, yT = L.Y(L.por ? -12 : 10, 0.97), yB = L.Y(L.yb + (L.por ? 24 : 26), 0.95), full = abs(xb - xa), b0 = p.length / 3, tie = 0.60, folds = L.por ? 4.5 : 7;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const v = j / NY, a = i / NX, g = 1 - 0.42 * Math.exp(-Math.pow((v - tie) / 0.13, 2)), y = lerp(yT, yB, v), w = full * g * (0.93 + 0.12 * v), e = 0.0065 * (0.75 + 0.5 * v) * g, ph = a * folds * TAU + 0.7 * sin(v * 4 + a * 5), z = -0.965 + cos(ph) * e + (v > tie ? 0.01 * (v - tie) : 0), x = xa + side * w * a + side * sin(ph) * e * 0.35; p.push(x, y, z); const dz = -sin(ph) * e * folds * TAU / max(0.02, w); const q = nrm([-dz * side * 0.55, 0.12 * (v - tie) * Math.exp(-Math.pow((v - tie) / 0.2, 2)) * 4, 1]); n.push(q[0], q[1], q[2]); u.push(a * full * 2.1, y); f.push(v, a); }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = b0 + j * (NX + 1) + i; ix.push(q, q + 1, q + NX + 2, q, q + NX + 2, q + NX + 1); }
    };
    one(L.X(L.por ? -8 : L.W * 0.012, 0.965), L.X(L.curL, 0.965), 1); if (L.curR) one(L.X(L.W * (1 - 0.012), 0.965), L.X(L.W - L.curR, 0.965), -1); return { p, n, u, f, ix };
  }

  /* ---------------------------------------------------------------- noise map (r clouds, g finger marks, b grain, a scratches), tileable */
  function noiseTex(THREE) {
    const N = 256, d = new Uint8Array(N * N * 4), r = rng('kinh'), g = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return (x, y) => { x = x / N * n; y = y / N * n; const i = Math.floor(x), j = Math.floor(y); let f = x - i, h = y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); const q = (a0, b0) => a[((b0 % n + n) % n) * n + (a0 % n + n) % n]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), h); }; };
    const o = [g(4), g(8), g(16), g(32), g(64)], st = new Float32Array(N * N), fg = new Float32Array(N * N);
    for (let k = 0; k < 90; k++) { let x = r() * N, y = r() * N, a = PI / 2 + (r() - 0.5) * 0.5, L = 20 + r() * 90, w = 0.4 + r() * 0.6; for (let i = 0; i < L; i++) { const q = (Math.floor(y) & 255) * N + (Math.floor(x) & 255); st[q] = max(st[q], w * sin(PI * i / L)); x += cos(a); y += sin(a); } }
    for (let k = 0; k < 11; k++) { const cx = r() * N, cy = r() * N, ang = r() * PI, R = 6 + r() * 3; for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) { const u = (x * cos(ang) + y * sin(ang)) / R, v = (-x * sin(ang) + y * cos(ang)) / (R * 1.45), q = u * u + v * v; if (q > 1) continue; const ri = 0.5 + 0.5 * sin(Math.sqrt((u * 1.3) * (u * 1.3) + (v - 0.4) * (v - 0.4)) * 17); const i = ((Math.floor(cy + y) & 255) * N + (Math.floor(cx + x) & 255)); fg[i] = max(fg[i], (0.35 + 0.65 * ri) * (1 - q)); } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; let v = 0, a = 0.5; for (const q of o) { v += a * q(x, y); a *= 0.55; } d[i * 4] = clamp((v / 1.02 - 0.22) * 1.7, 0, 1) * 255; d[i * 4 + 1] = fg[i] * 255; d[i * 4 + 2] = r() * 255; d[i * 4 + 3] = clamp(st[i] * 0.9 + 0.1 * r(), 0, 1) * 255; }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  /* ---------------------------------------------------------------- create */
  function create(world) {
    const THREE = world.THREE || root.THREE, scene = world.scene, canvas = world.canvas || (world.renderer && world.renderer.domElement), group = new THREE.Group(); group.name = 'cabin'; scene.add(group);
    const v3 = (a, b, c) => ({ value: new THREE.Vector3(a, b, c) }), v4 = (a, b, c, d) => ({ value: new THREE.Vector4(a, b, c, d) }), num = v => ({ value: v });
    const A = new Float32Array(NS * 4), B = new Float32Array(NS * 4), Sh = new Float32Array(NS * 4), Hs = new Float32Array(NS); for (let i = 0; i < NS; i++) B[i * 4 + 1] = 1;
    const noise = noiseTex(THREE), cv = document.createElement('canvas'); cv.width = cv.height = AW; const g2 = cv.getContext('2d'); drawAtlas(g2); const atlas = new THREE.CanvasTexture(cv); atlas.anisotropy = 4; atlas.colorSpace = THREE.NoColorSpace || '';
    const U = {
      uP: { value: new THREE.Matrix4() }, uSh: { value: new THREE.Vector2() }, uWin: v4(0, 0, 0, 0), uWr: num(0.06), uZw: num(-1.045), uExp: num(1), uEnc: num(1), uT: num(0), uDay: num(1),
      uTop: v3(0, 0, 0), uHor: v3(0, 0, 0), uGnd: v3(0, 0, 0), uInt: v3(0, 0, 0), uSun: v3(0, 1, 0), uSunC: v3(0, 0, 0), uSunB: v3(0, 0, 0), uLampP: v3(0, 0, 0), uLampC: v3(0, 0, 0), uSwP: v3(0, 0, -1.4), uSwC: v3(0, 0, 0), uCeil: v3(0, 0, 0),
      uBar: v4(9, 0.1, 0, 0), uCur: v4(-9, 9, 0, 0), uN: { value: noise }, uTx: { value: atlas }, uA: { value: A }, uB: { value: B }, uS: { value: Sh }, uH: { value: Hs }, uSlosh: { value: new THREE.Vector2() }, uJaw: num(0), uHole: v4(0, 0, 0, 0), uTab: v4(0, 0, 1, 0), uKn: num(0), uLamp: num(0),
      uCast: v4(0, 1, 0.5, 0.3), uShC: v3(0.02, 0.012, 0.008), uSw: { value: new THREE.Vector2() }, uG: v4(0, 0, 0, 0), uRn: v4(0, 0, 0, 0), uShu: v4(9, 1, 0.01, 0), uPx: num(0.0015), uHead: { value: new THREE.Vector2() },
    };
    const sm = (vs, fs, o) => new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: U, toneMapped: false, fog: false, side: THREE.DoubleSide }, o));
    const pre = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneMinusDstAlphaFactor, blendDstAlpha: THREE.OneFactor };
    const soft = Object.assign({}, pre, { blendSrc: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor }); // alpha of the world's picture carries its motion blur: leave it alone
    const mats = { solid: sm(TV, TF), shadow: sm(SV, SF, Object.assign({}, soft)), glass: sm(TV, GF, Object.assign({}, pre)), cur: sm(CV, CF), pane: sm(PV, PF, Object.assign({}, pre)), steam: sm(MV, MF, Object.assign({}, soft)) };
    const mesh = (geo, mat, ro, name) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = ro; m.name = 'cabin-' + name; group.add(m); return m; };
    const attr = (g, k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n));
    // things: all specialties and belongings in one geometry
    const mk = f => { const m = new M(1); m.gloss = 0.3; f(m); return m.build(THREE); }, spans = {}, range = {};
    const gThings = mk(m => { IDS.forEach((k, i) => { m.slot = i; m.ao = 0.42; const a = m.ix.length; ITEMS[k].f(m); spans[k] = (m.ix.length - a) / 3; range[i] = [a, m.ix.length]; }); range.own = m.ix.length; things(m); }), gGlass = mk(glasses);
    const allIx = gThings.index.array.slice(), ownIx = allIx.subarray(range.own); // only what is on show is drawn
    const showOnly = () => { const d = gThings.index.array; d.set(ownIx, 0); let n = ownIx.length; for (let i = 0; i < IDS.length; i++) if (st[i].on) { const q = range[i]; d.set(allIx.subarray(q[0], q[1]), n); n += q[1] - q[0]; } gThings.setDrawRange(0, n); gThings.index.needsUpdate = true; };
    const shG = new THREE.BufferGeometry(), shp = [], shk = [], shi = []; const cs = []; for (let i = 0; i < NS; i++) if (![S_CAP, S_NET, S_CHAD, S_PEN].includes(i)) cs.push(i);
    for (const kind of [0, 1]) for (const i of cs) { const b = shp.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { shp.push(x, y, 0); shk.push(i, kind); } shi.push(b, b + 2, b + 1, b, b + 3, b + 2); } attr(shG, 'position', shp, 3); attr(shG, 'aK', shk, 2); shG.setIndex(shi);
    const stG = new THREE.BufferGeometry(), sp = [], sa = [], si = []; const wisps = (slot, h, z) => { for (let k = 0; k < 2; k++) { const b = sp.length / 3; for (let j = 0; j <= 6; j++) for (const x of [-1, 1]) { sp.push(x, j / 6, 0); sa.push(slot, k * 1.7 + slot, h, z + k * 0.08); } for (let j = 0; j < 6; j++) { const q = b + j * 2; si.push(q, q + 1, q + 3, q, q + 3, q + 2); } } }; wisps(S_TEA, 0.62, 0); HOT.forEach(k => wisps(IDS.indexOf(k), ITEMS[k].h * 0.8, 0)); attr(stG, 'position', sp, 3); attr(stG, 'aS', sa, 4); stG.setIndex(si);
    let mRoom = null, mCur = null, mPane = null; const mThings = mesh(gThings, mats.solid, -98, 'things'); mesh(shG, mats.shadow, -97, 'shadows'); const mGlass = mesh(gGlass, mats.glass, 902, 'glass'), mSteam = mesh(stG, mats.steam, 903, 'steam');

    /* ---- state */
    let dead = false, unhook = null, frameWorld = null, L = null, ins = { top: 66, bottom: 110 }, W = 0, H = 0, shift = 0, lampT = 0, lampK = 0, tick = null, punched = 0, pT = -1, ticketIn = 0, chad = -1, lastJoint = null, thud = 0, order = [], net = [], T0 = 0, spare = 0, sweepN = -1, sweepK = 0;
    const st = {}; for (let i = 0; i < NS; i++) st[i] = { on: false, x: 0, y: 0, z: 0, k: 0.08, yaw: 0, tx: 0, tz: 0, a: 0, va: 0, b: 0, vb: 0, sq: 1, vs: 0, in: 1, heat: 0, surf: 0, zmax: 9, r: 0.4, h: 0.5, dx: 0, hang: 0, X: 0, Y: 0, R: 0 };
    const set = (i, p, k, yaw, r, h, surf, zmax) => { const s = st[i]; s.on = true; s.x = p[0]; s.y = p[1]; s.z = p[2]; s.k = k; s.yaw = yaw; s.r = r * k; s.h = h * k; s.surf = surf === undefined ? p[1] : surf; s.zmax = zmax === undefined ? 9 : zmax; s.hang = 0; return s; };
    const yaws = IDS.map((k, i) => ({ mexung: 0.12, khoaideo: -0.18, keogung: 0.1, thanhlong: 0.1, caphe: 0.5, nemchua: 0.2 }[k] || (((i * 37) % 11) / 11 - 0.5) * 0.4));

    function place() { // newest on the table, then the ledge, the oldest in the string net
      for (let i = 0; i < IDS.length; i++) st[i].on = false; if (!L) return; const nT = L.slots.length, nS = L.sill, n = order.length; net.length = 0;
      for (let q = 0; q < n; q++) { const i = order[n - 1 - q]; if (q < nT) { const p = L.slots[q]; set(i, p, L.k, yaws[i], ITEMS[IDS[i]].r, ITEMS[IDS[i]].h, -L.ht, L.zf); }
        else if (q < nT + nS) { const m = min(nS, n - nT), t = m === 1 ? 0.5 : (q - nT) / (m - 1), sp1 = m < nS ? 0.5 + (t - 0.5) * (m - 1) / (nS - 1) : t; const x = lerp(L.sx[1], L.sx[0], m < nS ? sp1 : t); set(i, [x, -L.hs + 0.0006, -0.958], L.sk * min(1, 0.92 / ITEMS[IDS[i]].h), yaws[i] * 0.6, ITEMS[IDS[i]].r * 0.86, ITEMS[IDS[i]].h, -L.hs, -1 + L.sd); }
        else if (net.length < 7) { const j = net.length, r = 0.30 * Math.sqrt((j % 4 + 0.4) / 4), a = j * 2.4, lay = Math.floor(j / 4); set(i, L.hook, L.netK * 0.44, a, 0, 0); st[i].hang = 1; st[i].nx = cos(a) * r * L.netK; st[i].nz = sin(a) * r * 0.6 * L.netK; st[i].ny = (-1.5 + lay * 0.3) * L.netK; net.push(i); } }
      st[S_NET].on = net.length > 0; const h = L.hook; if (net.length) { set(S_NET, [h[0], h[1] + 0.004, -0.945], L.netK, 0, 0, 0); } set(S_CAP, [h[0], h[1] + 0.006, -0.952], L.capK * (net.length && L.por ? 0.001 : 1), 0.12, 0, 0); showOnly();
    }
    function relayout(soft) {
      const rect = canvas ? [canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height] : [innerWidth, innerHeight], old = L && soft && W === rect[0] && H === rect[1] ? L.yb : null; W = rect[0]; H = rect[1]; L = layout(W, H, ins); if (old !== null) shift += (old - L.yb);
      U.uP.value.fromArray(L.P); U.uWin.value.fromArray(L.win); U.uWr.value = L.r; U.uZw.value = L.zw; U.uTab.value.set(L.tea[0] - 0.052, L.tea[2] + 0.012, L.k * 0.36, -L.ht); U.uShu.value.set(L.shut, 1, L.cell, 0); U.uPx.value = 1.045 / L.f / (world.renderer && world.renderer.getPixelRatio ? world.renderer.getPixelRatio() : 1);
      const q = 0.965; U.uCur.value.set(L.X(L.curL, q), L.curR ? L.X(W - L.curR, q) : 9, 0, 0); U.uLampP.value.set(L.lampH[0], L.lampH[1] - 0.012, L.lampH[2]); U.uHead.value.set(L.por ? 0.03 : 0.10, lerp(L.win[1], L.win[3], L.por ? 0.42 : 0.44));
      for (const m of [mRoom, mCur, mPane]) if (m) { group.remove(m); m.geometry.dispose(); }
      const r = new M(1); r.fine = 1; room(r, L); mRoom = mesh(r.build(THREE), mats.solid, -99, 'room'); const c = curtain(L), cg = new THREE.BufferGeometry(); attr(cg, 'position', c.p, 3); attr(cg, 'normal', c.n, 3); attr(cg, 'uv', c.u, 2); attr(cg, 'aF', c.f, 2); cg.setIndex(c.ix); mCur = mesh(cg, mats.cur, -99, 'curtain');
      const pg = new THREE.BufferGeometry(), w = L.win, z = L.zw, e = 0.004; attr(pg, 'position', [w[0] - e, w[1] - e, z, w[2] + e, w[1] - e, z, w[2] + e, w[3] + e, z, w[0] - e, w[3] + e, z], 3); pg.setIndex([0, 1, 2, 0, 2, 3]); mPane = mesh(pg, mats.pane, 900, 'pane');
      if (frameWorld) frameWorld(); const k = L.k, f = 9; set(S_TEA, L.tea, k * 1.04, -0.15, 0.40, 0.8, -L.ht, L.zf); void f; const nk = k * (L.por ? 1.0 : 1.16); set(S_NOTE, L.note, nk, 0.07, 1.12, 0.1, -L.ht, L.zf); set(S_PEN, [L.pen[0] + 0.55 * k, L.pen[1] + 0.15 * nk, L.pen[2]], k, 0.5, 0, 0);
      set(S_VE, [L.ve[0], L.ve[1] + 0.05 * k, L.ve[2]], k * (L.por ? 1.10 : 1.34), 0.045, 0.80, 0.25, -L.ht, L.zf); place();
    }
    /* ---- weather, light: everything the shaders need from env, tolerant about names */
    const C = (o, f) => { if (o && o.isColor) { f.set(o.r, o.g, o.b); return true; } if (o && o.isVector3) { f.copy(o); return true; } if (Array.isArray(o)) { f.set(o[0], o[1], o[2]); return true; } return false; };
    const tmp = new THREE.Vector3(), sky0 = new THREE.Vector3(), rnd = rng('cabin'); let coldK = 0, wetK = 0, rainT = 0, barX = 9, treeN = 0;
    const month = new Date().getMonth();
    function light(dt, env) {
      const h = env.hour === undefined ? 12 : env.hour, night = env.night || 0, tun = env.tunnel || 0, rain = env.rain || 0, cloud = env.cloud || 0, day = 1 - night, open = 1 - 0.97 * tun, sp = env.speed || 0;
      const sun = U.uSun.value; if (env.sun) sun.copy(env.sun); else sun.set(-0.2, sin((h - 6) / 12 * PI), -cos((h - 6) / 12 * PI) * 0.9); sun.normalize(); const low = smooth(-0.03, 0.10, sun.y);
      if (!C(env.zen, U.uTop.value)) U.uTop.value.set(lerp(0.012, 0.20, day), lerp(0.018, 0.36, day), lerp(0.045, 0.72, day)); if (!C(env.hor, U.uHor.value)) U.uHor.value.set(lerp(0.03, 0.85, day), lerp(0.035, 0.80, day), lerp(0.06, 0.72, day)); if (!C(env.groundLight, U.uGnd.value)) U.uGnd.value.copy(U.uHor.value).multiplyScalar(0.28);
      U.uTop.value.multiplyScalar(open); U.uHor.value.multiplyScalar(open); U.uGnd.value.multiplyScalar(open);
      if (!C(env.sunColor, tmp)) tmp.set(1, 0.9, 0.74); const mx = max(tmp.x, tmp.y, tmp.z, 1e-3); tmp.multiplyScalar(1 / mx); const sk = low * smooth(0.6, 0.2, night) * (1 - 0.92 * smooth(0.35, 0.9, cloud)) * (1 - rain) * open; U.uSunC.value.copy(tmp).multiplyScalar(sk * 3.1 * smooth(0.02, 0.35, sun.y + 0.12)); U.uSunB.value.copy(tmp).multiplyScalar(sk * 1.25 * smooth(0.75, 0.3, sun.y));
      // poles, bridge members and trees cut the sunlight
      const S = env.S === undefined ? (env.km || 0) * 1000 : env.S, br = env.bridge || 0, step = br > 0.4 ? 5.5 : 46, ph = S / step - Math.floor(S / step), dir = sun.z < 0 ? 1 : 1; barX = (0.5 - ph) * step * dir; const trees = smooth(-0.15, 0.5, sin(S / 210) + 0.6 * sin(S / 61)) * (1 - br); treeN = 0.5 + 0.5 * sin(S * 0.31) * sin(S * 0.113 + 1); const fl = 1 - 0.34 * trees * treeN * smooth(0.6, 0.1, sun.y);
      U.uBar.value.set(barX, br > 0.4 ? 0.34 : 0.13, br > 0.4 ? 0.85 : 0.6, (S * 0.21) % 64); U.uSunC.value.multiplyScalar(fl); U.uSunB.value.multiplyScalar(fl);
      // lamps gliding past at night: denser near stations and towns
      const near = env.city !== undefined ? env.city : env.station ? 1 : (S / 1000 % 9 < 1.6 ? 0.8 : 0.12), dl = near > 0.5 ? 34 : 260, nI = Math.floor(S / dl); if (nI !== sweepN) { sweepN = nI; sweepK = (near > 0.5 ? 0.9 : 0.5) * (0.6 + 0.4 * rnd()); } const u = (S / dl - nI - 0.5) * dl; U.uSwP.value.set(-u * 0.16, 0.42 + abs(u) * 0.01, -1.75 - abs(u) * 0.05); const sw = sweepK * Math.exp(-u * u / 95) * smooth(0.25, 0.8, max(night, tun * 0.7)) * (0.15 + 0.85 * smooth(0, 0.2, sp)); U.uSwC.value.set(1.0, 0.62, 0.27).multiplyScalar(sw * 0.8);
      // the carriage: bounce of the day plus its own warm lamps
      const lum = (U.uHor.value.x + U.uHor.value.y + U.uHor.value.z) / 3; sky0.copy(U.uHor.value).multiplyScalar(0.20).addScaledVector(U.uTop.value, 0.08); U.uInt.value.set(0.012, 0.014, 0.022).add(sky0); const dark = 1 - smooth(0.02, 0.45, lum); lampK += (lampT - lampK) * (1 - Math.exp(-dt * 3.2)); const flick = tun > 0.2 ? 0.94 + 0.06 * sin(U.uT.value * 23) * sin(U.uT.value * 7.3) : 1, l = lampK * flick;
      U.uLampC.value.set(1, 0.61, 0.27).multiplyScalar(l * lerp(0.75, 1.25, dark)); U.uLamp.value = l; const cei = max(l, tun * 1.5) * lerp(0.05, 0.085, dark); U.uCeil.value.set(1, 0.70, 0.40).multiplyScalar(cei); U.uInt.value.x += cei * 0.55; U.uInt.value.y += cei * 0.36; U.uInt.value.z += cei * 0.2;
      U.uExp.value = lerp(1.0, 1.75, dark) / (world._ && world._.finU ? world._.finU.expo.value || 1 : 1); U.uDay.value = day; U.uG.value.set(clamp((l * 0.75 + tun * 0.55 + 0.06) * dark, 0, 1), l, sin(U.uT.value * 0.7) * 0.004, sin(U.uT.value * 0.43) * 0.003);
      // rain on the pane: gathers slowly, dries slowly; tunnels keep it off
      wetK += ((rain > 0.05 ? rain : 0) - wetK) * (1 - Math.exp(-dt * (rain > wetK ? 0.5 : 0.09))); rainT += dt * (0.10 + 0.5 * min(1.2, sp)) * (0.35 + wetK); U.uRn.value.x = wetK; U.uRn.value.y = rainT % 1000; U.uRn.value.z = -1.12 * min(1.1, sp) ; const km = env.km || 0, cold = env.cold !== undefined ? env.cold : smooth(3.5, 5.5, h) * smooth(9, 7, h) * (month > 9 || month < 3 ? 1 : 0.25) * smooth(800, 300, km); coldK += (max(cold, wetK * 0.35 * (1 - day * 0.4)) - coldK) * (1 - Math.exp(-dt * 0.4)); U.uRn.value.w = coldK * 0.85;
      // cast shadows: from the sun when it is in, otherwise from the window as a whole
      const c = U.uCast.value, s = sk * (sun.z < 0 ? 1 : 0.5), hl = Math.hypot(sun.x, sun.z) || 1; if (s > 0.12) c.set(-sun.x / hl, -sun.z / hl, clamp(hl / max(0.12, sun.y), 0.25, 2.2), 0.34 + 0.3 * s); else if (dark > 0.6) c.set(-0.62 * (L.por || U.uLampP.value.x > 0 ? 1 : -1), 0.78, 1.0, 0.2 + 0.28 * l); else c.set(0, 1, 0.85, 0.3);
    }

    /* ---- motion */
    const EASE = t => 1 - Math.pow(1 - t, 3); let sx = 0, sy = 0, vx = 0, vy = 0, lx = 0, ly = 0, wx = 0, wy = 0, sw = 0, vw = 0, hang = 0, vh = 0, lastSp = 0, kn = 0;
    function update(dt, t, env) {
      env = env || world.env; dt = min(dt || 0, 0.1); if (!L || !canvas ? !L : (canvas.clientWidth !== W || canvas.clientHeight !== H) && canvas.clientWidth > 0) relayout(false); T0 += dt; U.uT.value = T0; light(dt, env);
      const N = max(1, Math.ceil(dt / 0.0085)), h = dt / N, sp = env.speed || 0, S = env.S === undefined ? (env.km || 0) * 1000 : env.S, j = Math.floor(S / 12.5), f = S - j * 12.5, half = f > 2.5 ? 1 : 0, id = j * 2 + half; let kick = 0; if (lastJoint !== null && id !== lastJoint && abs(id - lastJoint) < 6) kick = (half ? 0.75 : 1) * min(1, sp * 1.2) * (0.7 + 0.3 * rnd()); lastJoint = id; const acc = dt > 0 ? clamp((sp - lastSp) / dt, -1, 1) : 0; lastSp = sp;
      // the carriage itself: springs hit by the joints, slow roll
      vy -= kick * 0.030; for (let q = 0; q < N; q++) { vy -= (sy * 420 + vy * 13) * h; sy += vy * h; } const roll = sin(T0 * 1.13) * 0.6 + sin(T0 * 0.47 + 1) * 0.8; sx = roll * sp * 0.0012; shift *= Math.exp(-dt * 5); if (abs(shift) < 0.2) shift = 0; U.uSh.value.set(sx, sy * 1.6 + sin(T0 * 1.9) * 0.0006 * sp + shift * -2 / H);
      vw += ((-acc * 0.5 + roll * 0.10 * sp) - sw * 7 - vw * 0.9) * dt + kick * 0.05 * (rnd() - 0.5); sw += vw * dt; U.uSw.value.set(sw + sin(T0 * 0.8) * 0.10 * sp, roll * 0.2 * sp); vh += ((-acc * 0.9 + roll * 0.16 * sp) - hang * 22 - vh * 0.8) * dt + kick * 0.16 * (rnd() - 0.42); hang += vh * dt;
      kn = max(kn * Math.exp(-dt * 2.6), kick * 0.55); U.uKn.value = kn + 0.035 * sp; lx += ((-acc * 0.55 + roll * 0.05 * sp) * 26 - wx * 60 - lx * 1.6) * dt + kick * 0.10 * (rnd() - 0.5); wx += lx * dt; ly += (-wy * 60 - ly * 1.6) * dt + kick * 0.16 * (rnd() - 0.4); wy += ly * dt; wx = clamp(wx, -0.22, 0.22); wy = clamp(wy, -0.22, 0.22); U.uSlosh.value.set(wx, wy);
      // ticket slides in, and the conductor's punch
      const tk = st[S_VE]; ticketIn = clamp(ticketIn + (tick ? dt / 0.75 : -dt / 0.4), 0, 1); let press = 0; st[S_KIM].on = false; st[S_CHAD].on = false;
      if (pT >= 0) { pT += dt; const a = EASE(clamp(pT / 0.62, 0, 1)), z = smooth(0.70, 0.80, pT) * (1 - smooth(0.92, 1.1, pT)), b = smooth(1.12, 1.75, pT), off = 1 - a + b; press = z; const px = tk.x + (0.68 * cos(0.045)) * tk.k, pk = tk.k * 1.0; set(S_KIM, [px + off * 0.34, tk.y + 0.05 * tk.k + off * 0.10 + 0.0, tk.z + 0.30 * tk.k - 0.01 + off * 0.05], pk, -0.34, 0.0, 0.1); st[S_KIM].tz = 0.10; st[S_KIM].tx = 0.42; U.uJaw.value = 0.135 * (1 - z) - 0.02 * z;
        if (!punched && pT > 0.79) { punched = 1; chad = 0; tk.va += 1.6; tk.vs -= 3.2; st[S_TEA].va += 0.5; kn = 0.7; } if (pT > 1.8) pT = -1; }
      if (chad >= 0) { chad += dt; const q = chad; if (q < 2.6) { const fall = min(q, 0.42); set(S_CHAD, [tk.x + 0.66 * tk.k + fall * 0.035, max(-L.ht + 0.001, tk.y + 0.5 * 0.35 * tk.k + 0.12 * fall - 0.62 * fall * fall), tk.z + 0.40 * tk.k + fall * 0.05], tk.k * 1.25, fall * 9, 0, 0); st[S_CHAD].tz = fall < 0.42 ? fall * 14 : 0; } else chad = -1; }
      U.uHole.value.set(lerp(ATL.ve[0], ATL.ve[2], 0.895), lerp(ATL.ve[1], ATL.ve[3], 0.105), punched ? 0.0225 : 0, 0);
      const ts = sp * 0.0016;
      for (let i = 0; i < NS; i++) { const s = st[i], o = i * 4; if (!s.on) { A[o + 3] = 0; Hs[i] = 0; continue; }
        if (i < IDS.length || i === S_TEA || i === S_VE || i === S_PEN) { if (kick) { s.va += kick * (0.55 * (((i * 7 + id) % 5) / 4 - 0.5)); s.vb += kick * (0.4 * (((i * 3 + id) % 7) / 6 - 0.5)); } for (let q = 0; q < N; q++) { s.va -= (s.a * 900 + s.va * 9) * h; s.vb -= (s.b * 760 + s.vb * 9) * h; s.a += s.va * h; s.b += s.vb * h; s.vs += ((1 - s.sq) * 520 - s.vs * 14) * h; s.sq += s.vs * h; } }
        let x = s.x, y = s.y, z = s.z, k = s.k, tx = s.b, tz = s.a, yaw = s.yaw; if (s.heat > 0) s.heat -= dt; const jit = ts * sin(T0 * 61 + i * 2.1) * 0.35; x += jit * 0.12; if (i === S_KIM || i === S_CHAD) { tx = s.tx; tz = s.tz; }
        if (s.in < 1) { s.in = min(1, s.in + dt / 0.72); const u = s.in, v = EASE(min(1, u / 0.8)); x += (1 - v) * (s.x < 0 ? -0.30 : 0.30); z += (1 - v) * 0.10; y += sin(min(1, u / 0.8) * PI) * 0.02; tz += (1 - v) * (s.x < 0 ? -0.2 : 0.2); if (u >= 0.8 && s.land) { s.land = 0; s.vs = -3.4; s.va += 0.9; thud = 1; kn = max(kn, 0.35); } }
        if (i === S_VE) { const v = EASE(ticketIn); x += (1 - v) * 0.05; z += (1 - v) * 0.30; y -= (1 - v) * 0.03; tx += 0.52 + (L.por ? 0.05 : 0) - press * 0.02; y += 0.32 * k; if (ticketIn <= 0) k = 0; }
        if (i === S_CAP) { tz = hang * 0.85; tx = 0; } if (i === S_NET) { tz = hang * 0.6; } if (s.hang) { const a = hang * 0.6, c = cos(a), q = sin(a); x += s.nx * c - s.ny * q; y += s.nx * q + s.ny * c; z = -0.945 + s.nz; }
        A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = k; B[o] = yaw; B[o + 1] = s.sq; B[o + 2] = tx; B[o + 3] = tz; Sh[o] = s.r * (k > 0 ? 1 : 0); Sh[o + 1] = s.surf + 0.0008; Sh[o + 2] = s.h; Sh[o + 3] = s.zmax;
        Hs[i] = i === S_TEA ? 0.75 : i < IDS.length && ITEMS[IDS[i]].steam && !s.hang ? smooth(0, 12, s.heat) * 0.9 : 0;
      }
      Sh[S_VE * 4 + 1] = -L.ht + 0.135 * L.k; Sh[S_VE * 4] *= 0.96; Sh[S_KIM * 4] = 0;
      mats.solid.uniformsNeedUpdate = true;
    }

    /* ---- the public part */
    function hit(i) { const s = st[i]; const x = A[i * 4], y = A[i * 4 + 1] + s.h * 0.5, z = A[i * 4 + 2]; s.X = L.cx + x * L.f / -z; s.Y = L.yh - y * L.f / -z; s.R = max(s.k * 0.62, s.h * 0.55) * L.f / -z; }
    const api = {
      group, update, ids: IDS.slice(),
      setItems(ids) { const want = (ids || []).map(k => IDS.indexOf(k)).filter((i, q, a) => i >= 0 && a.indexOf(i) === q); order = want; for (const i of want) { st[i].in = 1; } place(); },
      addItem(id, o) { const i = IDS.indexOf(id); if (i < 0) return false; order = order.filter(q => q !== i); order.push(i); place(); const s = st[i]; s.heat = 240; if (!o || o.animate !== false) { s.in = 0; s.land = 1; s.sq = 1; s.vs = 0; } return true; },
      setTicket(t) { punched = 0; pT = -1; chad = -1; if (t) { tick = Object.assign({}, t); drawTicket(g2, tick); atlas.needsUpdate = true; if (document.fonts && document.fonts.load) { const me = tick; Promise.all(['800 40px Phudu', "700 40px 'Barlow Condensed'"].map(f => document.fonts.load(f, 'VÉ TÀU ệữơđẳ 0129'))).then(() => { if (tick === me && !dead) { drawAtlas(g2); drawTicket(g2, tick); atlas.needsUpdate = true; } }).catch(() => {}); } } else tick = null; },
      punch() { if (!tick || pT >= 0) return false; punched = 0; pT = 0; return true; },
      lamp(k) { lampT = clamp(+k || 0, 0, 1); },
      knock(id) { const l = id === 'tra' ? [S_TEA, IDS.indexOf('tra')] : id === 've' ? [S_VE] : [IDS.indexOf(id)]; for (const i of l) if (i >= 0 && st[i].on) { const s = st[i]; s.va += 3.2 * (rnd() < 0.5 ? -1 : 1); s.vb += 1.6; s.vs -= 2.2; } kn = max(kn, id === 'tra' ? 1 : 0.4); if (id === 'tra') { lx += 1.1; ly += 0.8; } },
      pick(x, y) { if (!L) return null; let best = null, bd = 1e9; const r = canvas && canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0 }; x -= r.left; y -= r.top; for (let i = 0; i <= S_TEA; i++) { const s = st[i]; if (!s.on) continue; hit(i); const d = Math.hypot(x - s.X, y - s.Y) / max(s.R, 22); if (d < 1 && d < bd) { bd = d; best = i === S_TEA ? 'tra' : IDS[i]; } } return best; },
      setInsets(i) { const n = { top: i && i.top || 0, bottom: i && i.bottom || 0 }; if (n.top === ins.top && n.bottom === ins.bottom) return; ins = n; if (L) relayout(true); },
      setFrame() { relayout(false); }, resize() { relayout(false); }, view() { return L && { x0: L.cx + L.win[0] * L.f / 1.045, x1: L.cx + L.win[2] * L.f / 1.045, y0: 0, y1: L.yb, horizon: L.yh }; },
      stats() { let c = 0, n = 0; const per = spans; group.traverse(m => { if (m.isMesh && m.visible) { c++; n += min(m.geometry.index.count, m.geometry.drawRange.count) / 3; } }); return { calls: c, tris: n, per }; },
      output(linear) { U.uEnc.value = linear ? 0 : 1; }, uniforms: U,
      dispose() { dead = true; scene.remove(group); group.traverse(m => m.isMesh && m.geometry.dispose()); for (const k in mats) mats[k].dispose(); atlas.dispose(); noise.dispose(); cv.width = cv.height = 1; if (unhook) unhook(); },
    };
     void vx; void spare; void mThings; void mGlass; void mSteam; void thud;
    // follow the world's insets
    if (world.insets) ins = { top: world.insets.top || 0, bottom: world.insets.bottom || 0 };
    if (world.setInsets) { const own = world.setInsets, w = function (i) { if (dead) return own.apply(world, arguments); api.setInsets(i); }; world.setInsets = w; frameWorld = () => own.call(world, { top: ins.top, bottom: H - L.yb }); unhook = () => { if (world.setInsets === w) world.setInsets = own; }; }
    if (world.renderer && world.outside) U.uEnc.value = 0; // Tau.World grades a linear picture itself
    relayout(false); return api;
  }
  Tau.Cabin = { create, items: IDS.slice() };
})(typeof window !== 'undefined' ? window : globalThis);
