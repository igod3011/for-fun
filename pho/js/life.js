/* Pho.Life – the people, bikes, vendors, cats and birds of the street.
   Everything is procedural: each model is one merged geometry (vertex colours + baked shade), drawn as one InstancedMesh and
   animated in the vertex shader. The CPU only moves instances. Models face +x, right-hand side is +z (towards the camera). */
(function (root) {
  'use strict';
  const Pho = root.Pho = root.Pho || {};
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

  /* ---------------------------------------------------------------- joints (animated in the shader) */
  const J = { WHEEL: 1, LEG: 2, SWING: 3, OSC: 4, YAW: 5, CLOTH: 6, SWAY: 7, THIGH: 8, SHIN: 9, RAISE: 10, WING: 11, BOB: 12, KICK: 13, SHUTTLE: 14, TAIL: 15, FLEX: 16 };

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
      this.j = null; this.glow = 0; this.bit = 0; this.walk = 0; this.lamp = null; this.nv = 0;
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
    v(P, N, c, k) {
      const m = this.m, p = this.tp(P), s = this.sc, j = this.j;
      const nx = (m[0] * N[0] + m[1] * N[1] + m[2] * N[2]) / s, ny = (m[4] * N[0] + m[5] * N[1] + m[6] * N[2]) / s, nz = (m[8] * N[0] + m[9] * N[1] + m[10] * N[2]) / s;
      // baked shade: undersides and things close to the ground are darker
      const sh = (k === undefined ? 1 : k) * (0.80 + 0.20 * (ny * 0.5 + 0.5)) * (0.80 + 0.20 * smooth(0, 0.5, p[1])) * (this.glow ? 1.15 : 1);
      this.p.push(p[0], p[1], p[2]); this.n.push(nx, ny, nz); this.c.push(c[0] * sh, c[1] * sh, c[2] * sh);
      let l = 0;
      if (this.lamp) {
        const L = this.lamp, dx = L[0] - p[0], dy = L[1] - p[1], dz = L[2] - p[2], d2 = dx * dx + dy * dy + dz * dz + 0.02, d = Math.sqrt(d2);
        l = L[3] * max(0, 0.35 + 0.65 * (nx * dx + ny * dy + nz * dz) / d) / (0.25 + d2);
      }
      this.aq.push(c[3] + (this.walk ? 10 : 0), this.glow, l, this.bit);
      if (j) { this.ap.push(j.t, j.p[0], j.p[1], j.p[2]); this.ar.push(j.fn ? j.fn(P) : j.amp, j.ph, j.t === J.SHUTTLE ? j.yaw2 : j.yaw, j.freq); }
      else { this.ap.push(0, 0, 0, 0); this.ar.push(0, 0, 0, 0); }
      return this.nv++;
    }
    /* loft: rings along a path. stations [x,y,z,a,b]: a = half width on the side axis (z by default), b = the other one.
       o: n segments, e superellipse exponent (2 round, 4 boxy), cap 'r' round | 'f' flat | 'n' none (or two letters start,end), side axis, k0/k1 shade */
    loft(st, col, o = {}) {
      let big = 0; for (const q of st) big = max(big, q[3], q[4] || 0); // thin parts get few segments: they are a pixel or two wide
      const c = colour(col), n = big < 0.026 ? 3 : big < 0.036 ? 4 : big < 0.06 ? min(5, this.seg(o.n || 7)) : this.seg(o.n || 7), e = 2 / (o.e || 2), cap = o.cap || 'r', c0 = cap[0], c1 = cap[1] || cap[0];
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
      const hem = big < 0.055 ? [] : this.q && big > 0.115 ? [[0.92, 0.42], [0.62, 0.8]] : [[0.75, 0.62]];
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
      const R0 = max(rx, ry, rz), h = o.rows ? (this.q ? o.rows : 3) : R0 < 0.06 ? 4 : this.q ? 6 : 4, s = [], a = o.a0 === undefined ? 0 : o.a0, b = o.a1 === undefined ? 1 : o.a1;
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
      const c = colour(col), h = [sx / 2, sy / 2, sz / 2], id = {}; r = min(r, h[0] * 0.8, h[1] * 0.8, h[2] * 0.8); if (r < (this.q ? 0.012 : 0.03)) r = 0;
      const at = (ax, s) => { // corner vertex belonging to face ax
        const k = ax + '' + s; if (id[k] !== undefined) return id[k];
        const p = [0, 1, 2].map(i => s[i] * (i === ax ? h[i] : h[i] - r)), n = [0, 0, 0]; n[ax] = s[ax];
        return id[k] = this.v([x + p[0], y + p[1], z + p[2]], n, c);
      };
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
        const b = (ax + 1) % 3, d = (ax + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(k => { const t = [0, 0, 0]; t[ax] = s; t[b] = k[0]; t[d] = k[1]; return at(ax, t); });
        this.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      }
      if (r > 0.001) {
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
    // letters from strokes in the plane z = const
    text(str, x, y, z, h, col, w = 0.035) {
      const G = { T: '0121 1110', R: '0001 0121 211a 0a1a 1a20', A: '0011 1120 0515', À: '0011 1120 0515 0d1c', Á: '0011 1120 0515 1c2d', Đ: '0001 0111 112h 2h2l 2l10 0010 xx', D: '', M: '0001 0112 1221 2120', B: '0001 0111 112h 2h1a 0a1a 1a2l 2l10 0010', I: '1011', Ì: '1011 0d1c', X: '0021 0120', E: '0001 0020 0121 0a2a', Ô: '0001 0121 2120 2000 0c1d 1d2c', N: '0001 0120 2021', H: '0001 2021 0a2a', O: '0001 0121 2120 2000', P: '0001 0121 212a 2a0a' };
      const yy = { 0: 0, 1: 1, 2: 0.45, 5: 0.35, a: 0.5, h: 0.75, l: 0.25, c: 1.15, d: 1.35 }; let cx = x;
      for (const ch of str) {
        if (ch === ' ') { cx += h * 0.4; continue; }
        for (const s of (G[ch] || '').split(' ')) {
          if (s.length !== 4) { if (s === 'xx') this.box(cx, y + h * 0.5, z, h * 0.3, w, 0.01, col, 0); continue; }
          let a = [cx + s[0] * h * 0.3, y + yy[s[1]] * h], b = [cx + s[2] * h * 0.3, y + yy[s[3]] * h];
          if (s === '0515') { a = [cx + h * 0.12, y + h * 0.35]; b = [cx + h * 0.48, y + h * 0.35]; }
          const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]);
          this.push((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z, 0, Math.atan2(d[1], d[0])); this.box(0, 0, 0, L + w * 0.7, w, 0.01, col, 0); this.pop();
        }
        cx += h * 0.85;
      }
      return this;
    }
    build(THREE) {
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3));
      g.setAttribute('aP', f(this.ap, 4)); g.setAttribute('aQ', f(this.aq, 4)); g.setAttribute('aR', f(this.ar, 4)); g.setIndex(this.ix);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4);
      return g;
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

  /* ---------------------------------------------------------------- people */
  const SKIN = '#e3ab7f', HAIR = '#1d1716', DARK = '#23232a', STRAW = '#ecd9a2';
  function head(m, x, y, z, o) {
    const sk = o.skin || SKIN, hat = o.hat, hs = (o.hs || 1) * 1.13;
    if (o.look !== 0) m.joint(J.YAW, x, y - 0.12, z, o.look === undefined ? 0.35 : o.look, o.lph || 0);
    m.push(x, y, z, o.yaw || 0, o.nod || 0, 0, hs);
    m.ball(0.005, 0, 0, 0.13, 0.158, 0.124, sk, 10);
    m.dot(0.134, -0.03, 0, 0.027, sk);
    if (!o.glasses) for (const s of [-1, 1]) { m.push(0.119, 0.018, s * 0.05, -s * 0.35); m.loft([[0, -0.026, 0, 0.005], [0, 0, 0, 0.017, 0.012], [0, 0.026, 0, 0.005]], '#1a1412', { n: 4, cap: 'n' }); m.pop(); }
    if (hat === 'hood' && o.glasses) m.ball(0.052, 0.012, 0, 0.106, 0.044, 0.152, '#17171c', 9, { rows: 4 }); else if (o.glasses) { for (const s of [-1, 1]) m.ball(0.104, 0.02, s * 0.056, 0.036, 0.036, 0.054, '#17171c', 7, { rows: 4 }); }
    if (o.brow) for (const s of [-1, 1]) m.box(0.125, 0.062, s * 0.05, 0.02, 0.014, 0.05, o.brow, 0);
    if (o.smile) m.box(0.118, -0.075, 0, 0.012, 0.012, 0.05, '#a5402f', 0);
    if (o.mask && hat === 'hood') m.ball(0.034, -0.088, 0, 0.132, 0.092, 0.122, o.mask, 9); else if (o.mask) m.with(() => m.ball(0.03, -0.064, 0, 0.126, 0.088, 0.124, o.mask, 9), o.maskBit || m.bit);
    if (o.beard) m.loft([[0.10, -0.09, 0, 0.055, 0.04], [0.11, -0.19, 0, 0.035, 0.03], [0.10, -0.27, 0, 0.012]], o.beard, { n: 6 });
    const hc = o.hairCol || HAIR;
    if (o.hair !== 'none' && hat !== 'hood') {
      if (o.hair === 'bald') m.torus(-0.02, 0.0, 0, 0.115, 0.03, hc, 8, 5, 2.3, 4.0, 0.115);
      else if (hat === 'helmet' || hat === 'non' || hat === 'cap' || hat === 'coi') m.ball(-0.028, 0.012, 0, 0.122, 0.13, 0.132, hc, 9);
      else m.loft([[-0.095, -0.075, 0, 0.085, 0.04], [-0.062, 0.02, 0, 0.134, 0.085], [-0.022, 0.085, 0, 0.135, 0.128], [-0.005, 0.15, 0, 0.085, 0.09]], hc, { n: 9, T: [0, 1, 0], ck: 0.45 });
      if (o.hair === 'bun') m.ball(-0.155, 0.05, 0, 0.065, 0.065, 0.065, hc, 7);
      if (o.hair === 'pony') m.loft([[-0.13, 0.04, 0, 0.04], [-0.2, -0.05, 0, 0.055], [-0.2, -0.2, 0, 0.02]], hc, { n: 6 });
      if (o.hair === 'long') m.loft([[-0.06, 0.05, 0, 0.13, 0.10], [-0.085, -0.12, 0, 0.13, 0.07], [-0.11, -0.32, 0, 0.10, 0.04]], hc, { n: 8 });
    }
    if (hat === 'non') {
      m.loft([[0, 0.045, 0, 0.30], [0, 0.12, 0, 0.19], [0, 0.2, 0, 0.095], [0, 0.285, 0, 0.006]], o.hatCol || STRAW, { n: 14, cap: 'n', k0: 0.86, k1: 1.1, T: [0, 1, 0] });
      m.loft([[0, 0.043, 0, 0.30], [0, 0.10, 0, 0.13]], '#a98f58', { n: 14, cap: 'n', T: [0, 1, 0], k0: 0.8, k1: 0.5 });
      m.torus(0, 0, 0, 0.13, 0.008, o.strap || '#e2577f', 10, 3, 3.6, 5.8);
    }
    if (hat === 'helmet') {
      const c = o.hatCol || 'C';
      m.loft([[-0.01, 0.0, 0, 0.158, 0.165], [-0.01, 0.06, 0, 0.16, 0.168], [-0.01, 0.13, 0, 0.128, 0.138], [-0.01, 0.175, 0, 0.07, 0.08]], c, { n: 11, cap: 'nr', T: [0, 1, 0], ck: 0.3 });
      m.loft([[0.10, 0.045, 0, 0.12, 0.012], [0.225, 0.02, 0, 0.085, 0.008]], o.visor || '#24242b', { n: 7, ck: 0.5 });
      m.torus(-0.01, 0.004, 0, 0.16, 0.012, '#24242b', 12, 4, PI * 0.5, PI * 1.5);
    }
    if (hat === 'cap') {
      m.loft([[-0.01, 0.04, 0, 0.14, 0.145], [-0.01, 0.11, 0, 0.125, 0.13], [-0.01, 0.15, 0, 0.06, 0.06]], o.hatCol || 'C', { n: 9, cap: 'nr', T: [0, 1, 0], ck: 0.2 });
      m.loft([[0.10, 0.052, 0, 0.09, 0.012], [0.22, 0.035, 0, 0.07, 0.01]], o.hatCol || 'C*0.8', { n: 6, ck: 0.5 });
    }
    if (hat === 'coi') { // mũ cối
      m.loft([[0, 0.035, 0, 0.205, 0.225], [0, 0.055, 0, 0.15, 0.16], [0, 0.13, 0, 0.125, 0.135], [0, 0.18, 0, 0.06, 0.065]], '#67703f', { n: 12, cap: 'nr', T: [0, 1, 0], ck: 0.3 });
    }
    if (o.over) { m.loft([[-0.035, 0.065, 0, 0.172, 0.172], [-0.035, 0.12, 0, 0.162, 0.164], [-0.035, 0.185, 0, 0.115, 0.118], [-0.035, 0.215, 0, 0.06, 0.06]], 'C', { n: 11, cap: 'nr', T: [0, 1, 0], ck: 0.3 }); m.loft([[0.08, 0.095, 0, 0.12, 0.012], [0.21, 0.085, 0, 0.09, 0.008]], 'C*0.7', { n: 7, ck: 0.5 }); }
    if (hat === 'hood') m.loft([[-0.05, -0.17, 0, 0.125, 0.125], [-0.035, -0.05, 0, 0.158, 0.14], [-0.025, 0.07, 0, 0.158, 0.15], [-0.03, 0.15, 0, 0.10, 0.105]], o.hoodCol || 'B', { n: 10, cap: 'nr', T: [0, 1, 0], ck: 0.45 });
    m.pop(); m.off();
  }
  const add = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
  /* o: hip [x,y,z], lean, top, sleeve 'long'|'short'|'none', bottom, shorts, foot colour, hands {r,l}, feet {r,l}, walk, head options, arm joints */
  function person(m, o) {
    const h = o.hip, L = o.lean || 0, dx = sin(L), dy = cos(L), sk = o.skin || SKIN, top = o.top || 'B', bot = o.bottom || '#33405c', w = o.w || 1, fat = o.fat || 0, fem = o.fem ? 1 : 0;
    const at = (t, f = 0, s = 0) => [h[0] + dx * t + dy * f, h[1] + dy * t - dx * f, h[2] + s];
    const S = (t, a, b, f = 0) => { const p = at(t, f); return [p[0], p[1], p[2], a * w, b * w]; };
    // legs
    for (const s of ['r', 'l']) {
      const sg = s === 'r' ? 1 : -1, H = [h[0], h[1], h[2] + sg * 0.085], low = o.shorts ? sk : bot, r = o.legR || 0.078;
      if (o.walk) {
        m.joint(o.kick && s === 'r' ? J.KICK : J.LEG, H[0], H[1], H[2], 1, o.kick && s === 'r' ? o.kick - 1 : s === 'r' ? 0 : PI);
        m.loft([[H[0], H[1], H[2], r + 0.012], [H[0] + 0.005, H[1] - 0.2, H[2], r], [H[0], H[1] - 0.37, H[2], r * 0.82]].concat(o.shorts ? [] : [[H[0], H[1] - 0.55, H[2], r * 0.78], [H[0], H[1] - 0.70, H[2], r * (o.flare || 0.72)]]), bot, { n: 7, cap: o.shorts ? 'rf' : 'rf' });
        if (o.shorts || o.bare) m.limb([H[0], H[1] - 0.34, H[2]], [H[0], H[1] - 0.72, H[2]], 0.055, 0.042, sk);
        m.loft([[H[0] - 0.035, H[1] - 0.755, H[2], 0.045, 0.04], [H[0] + 0.12, H[1] - 0.765, H[2], 0.05, 0.03]], o.foot || '#e9e4d6', { n: 6 });
      } else if (o.pedal) {
        m.joint(J.THIGH, H[0], H[1], H[2], 1, s === 'r' ? 0 : PI); m.loft([[H[0], H[1], H[2], r], [H[0], H[1] - 0.4, H[2], r * 0.8]], bot, { n: 7 });
        m.joint(J.SHIN, H[0], H[1], H[2], 1, s === 'r' ? 0 : PI); m.limb([H[0], H[1], H[2]], [H[0], H[1] - 0.36, H[2]], r * 0.78, 0.05, o.shorts ? sk : bot);
        m.loft([[H[0] - 0.03, H[1] - 0.40, H[2], 0.045, 0.035], [H[0] + 0.12, H[1] - 0.40, H[2], 0.048, 0.028]], o.foot || '#e9e4d6', { n: 6 });
      } else if (o.feet) {
        const F = o.feet[s]; if (!F) continue; const A = add(F, -0.03, 0.06, 0), K = ik(H, A, 0.4, 0.38, o.knee || [1, 0.35, sg * 0.25]);
        m.loft([[H[0], H[1], H[2], r + 0.01], [K[0], K[1], K[2], r * 0.88]].concat(o.shorts ? [] : [[A[0], A[1] + 0.03, A[2], r * 0.68]]), bot, { n: 7, cap: o.shorts ? 'rf' : 'rf' });
        if (o.shorts) m.limb(K, A, 0.056, 0.042, sk);
        const fd = o.footDir || 0; m.loft([[F[0] - 0.05, F[1] + 0.035, F[2], 0.045, 0.036], [F[0] + 0.12 * cos(fd), F[1] + 0.03 + 0.12 * sin(fd), F[2], 0.05, 0.028]], o.foot || '#e9e4d6', { n: 6 });
      }
      m.off();
    }
    // pelvis + torso
    m.loft([S(-0.05, 0.128, 0.10), S(0.03, 0.128 + fem * 0.012, 0.096 + fat * 0.3)], bot, { n: 9, ck: 0.5 });
    if (o.torso !== 0) m.loft([S(o.hem === undefined ? 0.0 : o.hem, 0.172 + fem * 0.014, 0.136 + fat * 0.6, fat * 0.4), S(0.14, 0.142 - fem * 0.012, 0.115 + fat, fat * 0.7), S(0.31, 0.172 - fem * 0.012, 0.128 + fat * 0.3, 0.008), S(0.42, 0.17 - fem * 0.014, 0.105), S(0.485, 0.075, 0.07)], top, { n: 10, k0: 0.88, ck: 0.4, cap: 'fr' });
    const nb = at(0.46), hc = [nb[0] + 0.025 + dx * 0.05, nb[1] + 0.215, nb[2]];
    m.limb(nb, [hc[0] - 0.01, hc[1] - 0.10, hc[2]], 0.055, 0.052, sk, 6, 'n');
    // arms
    for (const s of ['r', 'l']) {
      const sg = s === 'r' ? 1 : -1, sh = at(0.405, 0, sg * 0.168 * w), H = o.hands && o.hands[s]; if (H === null) continue;
      const E = H ? ik(sh, H, 0.255, 0.25, o.elbow || [-0.5, -1, sg * 0.45]) : add(sh, -0.035, -0.25, sg * 0.035), Hn = H || add(sh, 0.05, -0.47, sg * 0.03);
      const a = o.arm && o.arm[s]; if (a) m.joint(a[0], sh[0], sh[1], sh[2], a[1], a[2] || 0, a[3] || 1); else if (o.walk && !H) m.joint(J.SWING, sh[0], sh[1], sh[2], 0.85, s === 'r' ? PI : 0);
      const ur = 0.058, sl = o.sleeve || 'short', T = o.sleeveCol || top;
      if (sl === 'long') { m.loft([[sh[0], sh[1], sh[2], ur], [E[0], E[1], E[2], ur * 0.92], [lerp(E[0], Hn[0], 0.86), lerp(E[1], Hn[1], 0.86), lerp(E[2], Hn[2], 0.86), ur * 0.8]], T, { n: 6 }); }
      else {
        m.limb(sh, E, 0.045, 0.04, sk); m.limb(E, Hn, 0.04, 0.033, sk);
        if (sl === 'short') m.loft([[sh[0], sh[1], sh[2], ur + 0.006], [lerp(sh[0], E[0], 0.62), lerp(sh[1], E[1], 0.62), lerp(sh[2], E[2], 0.62), ur + 0.012]], T, { n: 6, cap: 'rf' });
      }
      m.ball(Hn[0], Hn[1], Hn[2], 0.042, 0.042, 0.036, o.glove || sk, 5, { rows: 3 });
      if (o.hold && o.hold[s]) o.hold[s](Hn);
      m.off();
    }
    head(m, hc[0], hc[1], hc[2], Object.assign({ skin: sk }, o.head));
    return { head: hc, at };
  }
  const flowerDots = (m, rnd, n, x0, x1, y0, y1, zf, cols, r = 0.022) => { for (let i = 0; i < n; i++) { const x = lerp(x0, x1, rnd()), y = lerp(y0, y1, rnd()), s = rnd() < 0.5 ? 1 : -1; m.bloom(x, y, s * zf(x, y), [0, 0, s], r * 1.35, cols[Math.floor(rnd() * cols.length)]); } };

  /* ---------------------------------------------------------------- vehicles */
  const TYRE = '#1c1c20', CHROME = '#c9ced6', RUBBER = '#2a2a30';
  function wheel(m, x, r, z = 0, tyre = 0.05, spokes = 5, rim = '#b9bec7') {
    m.joint(J.WHEEL, x, r, z, 1 / r);
    m.torus(x, r, z, r - tyre * 0.9, tyre, TYRE, 14, tyre > 0.03 ? 5 : 4, 0, TAU, tyre * 0.85); m.torus(x, r, z, r - tyre * 2, 0.016, rim, 12, 3, 0, TAU, 0.03);
    for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; m.rod([x, r, z], [x + cos(a) * (r - tyre * 1.8), r + sin(a) * (r - tyre * 1.8), z], tyre > 0.03 ? 0.018 : 0.008, rim, 4); }
    m.off(); m.cyl([x, r, z - 0.06], [x, r, z + 0.06], tyre > 0.03 ? 0.055 : 0.03, tyre > 0.03 ? 0.055 : 0.03, '#8b9099', 8);
  }
  function headlight(m, x, y, r = 0.07) { m.glow = m.parked ? 0 : 1; m.ball(x, y, 0, 0.035, r * 0.85, r, '#fff6dc', 8, { rows: 4 }); m.glow = 0; }
  function tail(m, x, y) { m.glow = m.parked ? 0 : 0.8; m.box(x, y, 0, 0.03, 0.05, 0.12, '#ff2a1c', 0.01); m.glow = 0; m.box(x - 0.015, y - 0.12, 0, 0.012, 0.12, 0.16, '#e9e9e4', 0); }
  function wave(m) {
    wheel(m, 0.64, 0.29); wheel(m, -0.60, 0.29);
    for (const s of [-1, 1]) { m.limb([0.64, 0.29, s * 0.075], [0.50, 0.74, s * 0.075], 0.024, 0.028, '#7d828c', 5); m.limb([-0.60, 0.29, s * 0.10], [-0.50, 0.66, s * 0.11], 0.026, 0.03, '#d7352a', 5); }
    m.torus(0.64, 0.29, 0, 0.325, 0.016, 'A', 9, 5, 0.35, 2.5, 0.07);
    m.torus(-0.60, 0.29, 0, 0.33, 0.014, DARK, 7, 4, 1.2, 3.0, 0.065);
    // leg shield, two wings hugging the knees
    m.loft([[0.50, 0.90, 0, 0.10, 0.075], [0.455, 0.74, 0, 0.165, 0.055], [0.38, 0.54, 0, 0.19, 0.045], [0.27, 0.36, 0, 0.14, 0.05]], 'A', { n: 10, e: 2.6, k1: 0.75 });
    m.loft([[0.44, 0.73, 0, 0.13, 0.04], [0.36, 0.53, 0, 0.155, 0.04]], '#e9ebee', { n: 8 });
    // body
    m.loft([[0.27, 0.40, 0, 0.075, 0.08], [0.05, 0.50, 0, 0.09, 0.10], [-0.18, 0.61, 0, 0.12, 0.11], [-0.48, 0.70, 0, 0.115, 0.085], [-0.80, 0.80, 0, 0.055, 0.035]], 'A', { n: 9, e: 2.6 });
    m.loft([[-0.05, 0.57, 0, 0.108, 0.03], [-0.36, 0.67, 0, 0.128, 0.028], [-0.66, 0.77, 0, 0.09, 0.016]], '#eef0f2', { n: 8 });
    m.loft([[0.10, 0.70, 0, 0.085, 0.05], [-0.10, 0.735, 0, 0.13, 0.055], [-0.38, 0.765, 0, 0.135, 0.05], [-0.66, 0.80, 0, 0.10, 0.045]], RUBBER, { n: 9, e: 2.6 });
    m.loft([[0.20, 0.30, 0, 0.09, 0.09], [-0.12, 0.30, 0, 0.10, 0.10]], '#8d939c', { n: 8, e: 3 }); m.loft([[0.19, 0.31, 0, 0.06, 0.07], [0.30, 0.33, 0, 0.055, 0.06]], '#6b7079', { n: 7, e: 3 });
    m.tube([[0.18, 0.22, 0.11, 0.025], [-0.15, 0.20, 0.14, 0.03], [-0.42, 0.26, 0.15, 0.052], [-0.86, 0.36, 0.15, 0.05]], 0.04, CHROME, 7);
    m.rod([0.0, 0.22, -0.2], [0.0, 0.22, 0.2], 0.018, RUBBER); m.rod([-0.38, 0.32, -0.2], [-0.38, 0.32, 0.2], 0.018, RUBBER);
    // cockpit
    m.loft([[0.60, 0.93, 0, 0.085, 0.075], [0.50, 0.97, 0, 0.115, 0.085], [0.41, 0.985, 0, 0.08, 0.05]], 'A', { n: 9 }); headlight(m, 0.655, 0.925, 0.08);
    m.tube([[0.36, 1.035, -0.33], [0.43, 1.01, -0.14], [0.43, 1.01, 0.14], [0.36, 1.035, 0.33]], 0.02, DARK, 5);
    for (const s of [-1, 1]) { m.rod([0.41, 1.03, s * 0.24], [0.42, 1.18, s * 0.31], 0.008, DARK); m.ball(0.42, 1.21, s * 0.32, 0.018, 0.045, 0.06, DARK, 6, { rows: 3 }); m.dot(0.63, 0.86, s * 0.075, 0.025, '#ff9a2a'); }
    m.tube([[-0.55, 0.84, -0.10], [-0.82, 0.90, -0.09], [-0.82, 0.90, 0.09], [-0.55, 0.84, 0.10]], 0.014, CHROME, 4); tail(m, -0.835, 0.765);
  }
  function scooter(m) { // round Italian-like scooter, own shape
    wheel(m, 0.60, 0.225, 0, 0.055, 0); wheel(m, -0.52, 0.225, 0, 0.055, 0);
    m.joint(J.WHEEL, 0.6, 0.225, 0, 1 / 0.225); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.dot(0.6 + cos(i * TAU / 5) * 0.09, 0.225 + sin(i * TAU / 5) * 0.09, s * 0.03, 0.03, '#d8dbe0'); m.off();
    m.loft([[0.78, 0.30, 0, 0.05, 0.03], [0.66, 0.42, 0, 0.085, 0.055], [0.52, 0.46, 0, 0.075, 0.06], [0.42, 0.34, 0, 0.05, 0.05]], 'A', { n: 9 });
    m.limb([0.56, 0.4, 0], [0.44, 0.95, 0], 0.05, 0.045, 'A');
    m.loft([[0.45, 0.88, 0, 0.13, 0.03], [0.47, 0.70, 0, 0.215, 0.035], [0.44, 0.48, 0, 0.21, 0.035], [0.33, 0.30, 0, 0.165, 0.035], [0.12, 0.255, 0, 0.16, 0.03], [-0.12, 0.27, 0, 0.15, 0.04]], 'A', { n: 10, e: 2.6 });
    m.box(0.12, 0.292, 0, 0.40, 0.02, 0.24, '#3b3b42', 0.006);
    m.loft([[-0.10, 0.44, 0, 0.12, 0.17], [-0.28, 0.49, 0, 0.205, 0.215], [-0.52, 0.50, 0, 0.215, 0.20], [-0.74, 0.48, 0, 0.13, 0.13]], 'A', { n: 11, k0: 0.95 });
    for (const s of [-1, 1]) m.loft([[-0.22, 0.48, s * 0.19, 0.03, 0.012], [-0.62, 0.47, s * 0.195, 0.03, 0.012]], CHROME, { n: 5 });
    m.loft([[0.02, 0.73, 0, 0.09, 0.045], [-0.22, 0.755, 0, 0.145, 0.06], [-0.44, 0.77, 0, 0.145, 0.055], [-0.64, 0.765, 0, 0.10, 0.045]], '#7a4327', { n: 9, e: 2.6 });
    m.loft([[0.50, 1.0, 0, 0.09, 0.085], [0.40, 1.02, 0, 0.09, 0.06]], 'A', { n: 9 }); headlight(m, 0.565, 0.995, 0.085); m.torus(0.565, 0.995, 0, 0.01, 0.01, CHROME, 5, 3);
    m.tube([[0.35, 1.045, -0.33], [0.42, 1.03, -0.12], [0.42, 1.03, 0.12], [0.35, 1.045, 0.33]], 0.022, CHROME, 5);
    for (const s of [-1, 1]) { m.rod([0.40, 1.04, s * 0.22], [0.40, 1.20, s * 0.30], 0.008, CHROME); m.ball(0.40, 1.23, s * 0.31, 0.018, 0.055, 0.055, CHROME, 8, { rows: 4 }); }
    m.tube([[-0.62, 0.72, -0.12], [-0.86, 0.78, -0.12], [-0.86, 0.78, 0.12], [-0.62, 0.72, 0.12]], 0.013, CHROME, 4); tail(m, -0.86, 0.56);
  }
  const RIDE = { hip: [-0.10, 0.83, 0], lean: 0.10, hands: { r: [0.36, 1.06, 0.30], l: [0.36, 1.06, -0.30] }, feet: { r: [0.04, 0.23, 0.17], l: [0.04, 0.23, -0.17] }, knee: [1, 0.5, 0.0] };
  const PILL = { hip: [-0.46, 0.88, 0], lean: 0.06, feet: { r: [-0.36, 0.33, 0.20], l: [-0.36, 0.33, -0.20] }, knee: [1, 0.4, 0.5], hands: { r: [-0.06, 1.0, 0.16], l: [-0.06, 1.0, -0.16] } };
  const P = (base, o) => Object.assign({}, base, o);
  function shirtTail(m, x = -0.24, y = 0.95, col = 'B') { // back of the shirt blown up by the wind
    m.joint(J.CLOTH, 0, 0, 0, 1, 0, 1, p => clamp((x + 0.02 - p[0]) * 0.7, 0, 0.12)); m.loft([[x + 0.05, y + 0.14, 0, 0.15, 0.04], [x + 0.01, y + 0.0, 0, 0.165, 0.05], [x - 0.08, y - 0.08, 0, 0.165, 0.022]], col, { n: 8 }); m.off();
  }
  function bicycle(m, col, w = 0.34) {
    wheel(m, 0.55, w, 0, 0.022, 7, '#b4bac4'); wheel(m, -0.55, w, 0, 0.022, 7, '#b4bac4');
    const a = [0.40, 0.88, 0], b = [-0.17, 0.82, 0], c = [-0.03, 0.30, 0], d = [-0.55, w, 0], e = [0.55, w, 0];
    m.rod(a, [-0.13, 0.62, 0], 0.02, col, 5); m.rod(a, c, 0.022, col, 5); m.rod(b, c, 0.02, col, 5); m.rod(d, c, 0.015, col, 5); m.rod(d, [-0.14, 0.66, 0], 0.014, col, 5); m.rod(e, [0.36, 1.0, 0], 0.02, col, 5);
    m.tube([[0.28, 1.04, -0.27], [0.38, 1.02, -0.1], [0.38, 1.02, 0.1], [0.28, 1.04, 0.27]], 0.014, CHROME, 4); m.loft([[-0.28, 0.86, 0, 0.09, 0.03], [-0.06, 0.86, 0, 0.03, 0.025]], RUBBER, { n: 7 });
    m.torus(0.55, w, 0, w + 0.03, 0.006, CHROME, 8, 4, 0.8, 2.6, 0.03); m.torus(-0.55, w, 0, w + 0.03, 0.006, CHROME, 8, 4, 0.6, 2.8, 0.03); m.cyl([-0.03, 0.30, -0.04], [-0.03, 0.30, 0.04], 0.07, 0.07, '#8d939c', 8);
  }
  function lump(m, x, y, z, rx, ry, rz, cols, rnd, n, r, leaf) { // bouquet: a dark core covered with blossoms
    m.ball(x, y, z, rx * 0.84, ry * 0.84, rz * 0.84, leaf || '#4c7a3c', 7, { rows: 4 }); n = Math.round(n * 2.3); r *= 1.36;
    if (!m.q) { n = Math.round(n * 0.5); r *= 1.3; }
    for (let i = 0; i < n; i++) { const u = 1 - (i + 0.5) / n * 1.72, a = i * 2.39996 + rnd() * 0.5, k = Math.sqrt(max(0, 1 - u * u)), d = [cos(a) * k, u, sin(a) * k], w = 0.88 + rnd() * 0.24, e = nrm([d[0] + rnd() - 0.5, d[1] + rnd() * 0.8 - 0.3, d[2] + rnd() - 0.5]); m.bloom(x + d[0] * rx * w, y + d[1] * ry * w, z + d[2] * rz * w, e, r * (0.8 + rnd() * 0.45), cols[Math.floor(rnd() * cols.length)]); }
  }
  function basket(m, x, y, z, r, h, col = '#b98a4c') { m.loft([[x, y, z, r * 0.72], [x, y + h * 0.5, z, r * 0.92], [x, y + h, z, r]], col, { n: 11, cap: 'fn', k0: 0.75, T: [0, 1, 0] }); m.push(x, y + h, z, 0, 0, PI / 2); m.torus(0, 0, 0, r, 0.016, '#94662f', 12, 4); m.pop(); m.cyl([x, y + h * 0.8, z], [x, y + h * 0.86, z], r * 0.93, r * 0.93, '#7a5528', 11); }
  function stool(m, x, z, col) { m.loft([[x, 0.25, z, 0.125], [x, 0.275, z, 0.13]], col, { n: 8, e: 3.4, cap: 'f', T: [0, 1, 0] }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.rod([x + a * 0.085, 0.25, z + b * 0.085], [x + a * 0.125, 0, z + b * 0.125], 0.02, col); m.torus(x, 0.1, z, 0.001, 0.001, col, 3, 3); }
  const sit = o => P({ hip: [0, 0.35, 0], lean: 0.12, feet: { r: [0.36, 0, 0.15], l: [0.30, 0, -0.17] }, knee: [0.6, 1, 0.3] }, o);

  /* ---------------------------------------------------------------- the cast. key: builder, extra: light position, length */
  const MODELS = {
    // 1 = tight shirt variants: bit1 shirt tail, bit2 delivery box, bit3 shopping bag, bit4 mask
    wave: { cap: 12, len: 1.9, f(m) {
      wave(m); person(m, P(RIDE, { top: 'B', sleeve: 'short', bottom: 'D', foot: '#c98a4a', head: { hat: 'helmet', hatCol: 'C', mask: '#8fc3dd', maskBit: 4 } }));
      m.with(() => shirtTail(m), 1);
      m.with(() => { m.box(-0.62, 1.06, 0, 0.44, 0.42, 0.44, '#1fa35a', 0.03); m.box(-0.62, 1.20, 0, 0.45, 0.06, 0.45, '#f3f4ee', 0.02); for (const s of [-1, 1]) m.box(-0.62, 1.03, s * 0.224, 0.2, 0.12, 0.01, '#f7e24a', 0); }, 2);
      m.with(() => { m.joint(J.OSC, 0.34, 1.0, -0.33, 0.09, 0, 5); m.loft([[0.33, 0.98, -0.33, 0.01], [0.33, 0.84, -0.34, 0.07, 0.10], [0.33, 0.70, -0.34, 0.06, 0.09]], '#e6413b', { n: 7 }); m.loft([[0.36, 0.9, -0.34, 0.03], [0.44, 1.08, -0.36, 0.06], [0.5, 1.14, -0.37, 0.04]], '#4e9a3c', { n: 5 }); m.off(); }, 3);
    } },
    // the "ninja": sun coat, mask, sunglasses, gloves, wrap skirt. bit1: small dog on the footboard, bit2: child passenger with school bag
    ninja: { cap: 8, len: 1.8, f(m) {
      const rnd = Pho.rng('ninja'); scooter(m);
      const F = ['#fffdf2', '#ff8fb0', '#ffd34d', '#e9466f'];
      person(m, P(RIDE, { hip: [-0.12, 0.84, 0], feet: { r: [0.14, 0.30, 0.10], l: [0.14, 0.30, -0.10] }, fem: 1, top: 'B', sleeve: 'long', bottom: 'B', glove: '#f1c7a8', foot: '#f2d9cf', head: { hat: 'hood', hoodCol: 'B', glasses: 1, mask: 'B*0.8', over: 1 } }));
      m.joint(J.CLOTH, 0, 0, 0, 1, 0, 1, p => clamp((0.78 - p[1]) * 0.22, 0, 0.12)); // wrap skirt over the knees
      m.loft([[-0.08, 0.90, 0, 0.18, 0.13], [0.12, 0.90, 0, 0.19, 0.12], [0.27, 0.80, 0, 0.19, 0.10], [0.24, 0.58, 0, 0.18, 0.08], [0.19, 0.38, 0, 0.19, 0.06]], 'D', { n: 10, k1: 0.85 }); m.off();
      flowerDots(m, rnd, 26, -0.2, 0.05, 0.95, 1.26, (x, y) => 0.165 - abs(y - 1.15) * 0.05, F, 0.024); flowerDots(m, rnd, 8, 0.08, 0.26, 1.02, 1.08, () => 0.27, F, 0.02);
      m.with(() => { // little dog with its face in the wind
        m.loft([[0.16, 0.42, 0, 0.07, 0.07], [0.22, 0.62, 0, 0.085, 0.085], [0.27, 0.78, 0, 0.06, 0.06]], '#e9b36a', { n: 7 }); m.limb([0.24, 0.45, 0.05], [0.26, 0.31, 0.05], 0.03, 0.028, '#fff3df'); m.limb([0.24, 0.45, -0.05], [0.26, 0.31, -0.05], 0.03, 0.028, '#fff3df');
        m.ball(0.31, 0.88, 0, 0.085, 0.08, 0.08, '#e9b36a', 8); m.loft([[0.36, 0.86, 0, 0.045], [0.44, 0.85, 0, 0.032]], '#fff3df', { n: 6 }); m.dot(0.475, 0.865, 0, 0.022, '#1d1716'); for (const s of [-1, 1]) { m.dot(0.385, 0.905, s * 0.035, 0.014, '#1d1716'); m.joint(J.OSC, 0.28, 0.93, s * 0.06, 0.5, 0, 11); m.loft([[0.28, 0.94, s * 0.06, 0.03, 0.02], [0.19, 0.93, s * 0.09, 0.025, 0.012]], '#a96a2e', { n: 5 }); m.off(); }
      }, 1);
      m.with(() => { m.push(-0.44, 0.30, 0, 0, 0, 0, 0.66); person(m, { hip: [0, 0.80, 0], lean: 0.05, feet: { r: [0.12, 0.25, 0.26], l: [0.12, 0.25, -0.26] }, knee: [1, 0.3, 0.8], hands: { r: [0.30, 1.0, 0.18], l: [0.30, 1.0, -0.18] }, top: '#f4f6f8', bottom: '#27448a', head: { hat: 'helmet', hatCol: '#ff5d8f', hs: 1.2 } }); m.loft([[-0.22, 0.86, 0, 0.15, 0.09], [-0.22, 1.16, 0, 0.14, 0.08]], '#e2413c', { n: 8, e: 3 }); m.box(-0.315, 0.96, 0, 0.03, 0.14, 0.2, '#ffd24a', 0.01); m.pop(); }, 2);
    } },
    family: { cap: 3, len: 2.0, f(m) {
      wave(m); person(m, P(RIDE, { hip: [-0.14, 0.83, 0], fat: 0.04, top: 'B', bottom: '#3a3f4d', foot: '#c98a4a', head: { hat: 'helmet', hatCol: 'C', smile: 1 } }));
      m.push(0.20, 0.36, 0, 0, 0, 0, 0.56); person(m, { hip: [0, 0.80, 0], lean: 0.12, feet: { r: [0, 0, 0.12], l: [0, 0, -0.12] }, hands: { r: [0.33, 1.20, 0.2], l: [0.33, 1.20, -0.2] }, top: '#ffd23f', shorts: 1, bottom: '#2c6fc4', foot: '#e2413c', head: { hat: 'helmet', hatCol: '#ff7ab0', visor: '#ffffff', hs: 1.3, smile: 1, look: 0.8 } }); m.pop();
      // the middle child, squeezed
      m.push(-0.33, 0.44, 0, 0, 0, 0, 0.58); person(m, { hip: [0, 0.76, 0], feet: { r: [0.1, 0.25, 0.30], l: [0.1, 0.25, -0.30] }, knee: [1, 0.2, 1], hands: { r: [0.2, 1.05, 0.22], l: [0.2, 1.05, -0.22] }, top: '#5cc3a4', bottom: '#53408a', head: { hair: 'pony', hs: 1.3, look: 0.9, lph: 2 } }); m.pop();
      person(m, P(PILL, { hip: [-0.60, 0.89, 0], fem: 1, top: 'D', sleeve: 'long', bottom: '#5b4a6b', foot: '#f2d9cf', hands: { r: [-0.14, 1.02, 0.17], l: [-0.14, 1.02, -0.17] }, feet: { r: [-0.40, 0.33, 0.20], l: [-0.40, 0.33, -0.20] }, head: { hat: 'helmet', hatCol: '#f3f0e6', hair: 'long', mask: '#f6a9bd' } }));
      m.joint(J.OSC, -0.5, 0.95, -0.24, 0.08, 1, 4); m.loft([[-0.52, 0.80, -0.27, 0.015], [-0.52, 0.66, -0.28, 0.06, 0.12], [-0.52, 0.48, -0.28, 0.06, 0.11]], '#f3f3f0', { n: 7 }); m.loft([[-0.5, 0.74, -0.28, 0.02], [-0.42, 0.92, -0.3, 0.06], [-0.38, 0.97, -0.3, 0.04]], '#4e9a3c', { n: 5 }); m.off();
    } },
    xeom: { cap: 4, len: 2.0, f(m) {
      wave(m); person(m, P(RIDE, { hip: [-0.06, 0.83, 0], top: '#17a354', sleeve: 'long', bottom: '#2b3040', foot: '#23232a', head: { hat: 'helmet', hatCol: '#17a354' } }));
      m.box(-0.12, 1.13, 0.0, 0.265, 0.05, 0.33, '#f1f5ee', 0.01);
      person(m, P(PILL, { hip: [-0.50, 0.89, 0], top: 'B', bottom: 'D', sleeve: 'short', fem: 1, hands: { r: [-0.18, 1.22, 0.14], l: [-0.16, 1.18, -0.08] }, head: { hat: 'helmet', hatCol: '#17a354', hair: 'long', nod: -0.25, look: 0.1 }, hold: { r: p => { m.box(p[0] + 0.02, p[1] + 0.05, p[2] - 0.02, 0.02, 0.15, 0.08, '#15161b', 0.006); m.glow = 0.7; m.box(p[0] + 0.006, p[1] + 0.05, p[2] - 0.02, 0.01, 0.13, 0.068, '#cfe6ff', 0); m.glow = 0; } } }));
      m.with(() => { m.loft([[-0.76, 1.0, 0, 0.15, 0.08], [-0.76, 1.28, 0, 0.13, 0.07]], '#33507f', { n: 8, e: 3 }); }, 1);
    } },
    water: { cap: 1, len: 2.2, f(m) {
      wave(m); person(m, P(RIDE, { hip: [0.0, 0.83, 0], lean: 0.16, top: 'B', sleeve: 'none', bottom: '#4a4a3c', foot: '#3d6fb5', skin: '#cf9266', head: { hat: 'helmet', hatCol: 'C', skin: '#cf9266' } }));
      const b = (x, y, z, tip) => { m.push(x, y, z, 0, 0, tip || 0); m.loft([[0, 0.0, 0, 0.125], [0, 0.03, 0, 0.135], [0, 0.12, 0, 0.128], [0, 0.14, 0, 0.135], [0, 0.26, 0, 0.133], [0, 0.32, 0, 0.09], [0, 0.35, 0, 0.034], [0, 0.39, 0, 0.034]], '#4f9fe0', { n: 9, cap: 'f', T: [0, 1, 0], k0: 0.8, k1: 1.25 }); m.cyl([0, 0.375, 0], [0, 0.405, 0], 0.042, 0.042, '#f4f7fa', 7); m.pop(); };
      m.box(-0.62, 0.86, 0, 0.66, 0.03, 0.66, '#6b6f78', 0.01);
      for (const x of [-0.42, -0.70]) { for (const z of [-0.36, 0.36]) { b(x, 0.42, z); } for (const z of [-0.27, 0, 0.27]) b(x, 0.88, z); for (const z of [-0.14, 0.14]) b(x, 1.27, z); } b(-0.56, 1.66, 0);
      for (const z of [-0.4, 0.4]) m.limb([-0.95, 0.42, z], [-0.15, 0.42, z], 0.014, 0.014, '#6b6f78', 4);
    } },
    balloons: { cap: 1, len: 2.0, f(m) {
      const rnd = Pho.rng('bong7'); wave(m); person(m, P(RIDE, { hip: [0.0, 0.83, 0], top: 'B', bottom: '#3d4a66', foot: '#c98a4a', head: { hat: 'helmet', hatCol: 'C' } }));
      const cs = ['#ff3b46', '#ffc928', '#35b7ff', '#ff6fb1', '#5fd25a', '#a06bff', '#ff8a2a', '#f7f7fb'], base = [-0.62, 0.9, 0], ps = [];
      for (let i = 0; i < (m.q ? 34 : 24); i++) { let best = null, bd = -1; for (let t = 0; t < 14; t++) { const u = rnd() * TAU, r = Math.sqrt(rnd()), p = [-0.78 + cos(u) * r * 0.62, 1.88 + (rnd() * 2 - 1) * 0.60, sin(u) * r * 0.55]; let d = 9; for (const q of ps) d = min(d, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); if (d > bd) { bd = d; best = p; } } ps.push(best); }
      ps.forEach((p, i) => {
        m.joint(J.SWAY, base[0], base[1], base[2], 0.10, rnd() * 0.6, 1); const c = cs[i % cs.length], r = 0.165 + rnd() * 0.035;
        if (i % 9 === 4) { // star shaped foil balloon
          for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; m.loft([[p[0], p[1], p[2], 0.05, 0.10], [p[0] + cos(a) * 0.23, p[1] + sin(a) * 0.23, p[2], 0.02]], '#ffd21f', { n: 6 }); }
        } else { m.loft([[p[0], p[1] - r * 1.25, p[2], 0.012], [p[0], p[1] - r * 0.85, p[2], r * 0.52], [p[0], p[1] - r * 0.25, p[2], r * 0.93], [p[0], p[1] + r * 0.3, p[2], r], [p[0], p[1] + r * 0.8, p[2], r * 0.72], [p[0], p[1] + r * 1.05, p[2], r * 0.25]], c, { n: 8, cap: 'nf', T: [0, 1, 0], ck: 0.3, k0: 0.75, k1: 1.15 }); m.dot(p[0] + r * 0.45, p[1] + r * 0.55, p[2] + r * 0.62, 0.026, '#ffffff'); }
        if (i % 2 === 0) m.rod(base, [p[0], p[1] - r * 1.2, p[2]], 0.004, '#e9e9ee', 3);
      }); m.off();
      m.box(-0.62, 0.88, 0, 0.3, 0.1, 0.26, '#7b5a39', 0.02);
    } },
    peach: { cap: 1, len: 2.2, f(m) {
      const rnd = Pho.rng('dao3'); wave(m); person(m, P(RIDE, { hip: [0.0, 0.83, 0], lean: 0.16, top: 'B', sleeve: 'long', bottom: '#3a4030', foot: '#23232a', head: { hat: 'coi' } }));
      const pink = ['#ff6f9f', '#ff8fb6', '#ffb3cb', '#f2517f', '#ff9fc0'], base = [-0.62, 0.95, 0];
      m.loft([[-0.62, 0.86, 0, 0.17], [-0.62, 1.02, 0, 0.23], [-0.62, 1.12, 0, 0.22]], '#8f8d5f', { n: 9, cap: 'f', T: [0, 1, 0] }); m.torus(-0.62, 0.98, 0.0, 0.001, 0.001, '#fff', 3, 3);
      m.joint(J.SWAY, base[0], base[1], base[2], 0.055, 0, 1);
      const br = (p, d, L, r, lv) => {
        const q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L]; m.limb(p, q, r, r * 0.62, '#4a3027', lv ? 4 : 6);
        if (lv >= 2) { const n = m.q ? 15 : 7; for (let i = 0; i < n; i++) { const t = 0.15 + rnd() * 0.95; const e = nrm([rnd() - 0.5, rnd() - 0.4, rnd() - 0.5]); m.bloom(lerp(p[0], q[0], t) + e[0] * 0.05, lerp(p[1], q[1], t) + e[1] * 0.05, lerp(p[2], q[2], t) + e[2] * 0.05, e, (m.q ? 0.046 : 0.066) + rnd() * 0.022, pink[Math.floor(rnd() * 5)]); } if (rnd() < 0.5) m.loft([[q[0], q[1], q[2], 0.018, 0.006], [q[0], q[1] + 0.08, q[2], 0.004]], '#7fb84a', { n: 4 }); return; }
        const k = lv ? 4 : 7; for (let i = 0; i < k; i++) { const t = lv ? 0.35 + i * 0.22 : 0.45 + i * 0.09, a = i * 2.4 + rnd(), w = lv ? 0.75 : 0.8; const e = nrm([d[0] + cos(a) * w, d[1] * 0.85 + 0.12, d[2] + sin(a) * w]); br([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)], e, L * (lv ? 0.62 : 0.55) * (0.8 + rnd() * 0.4), r * 0.55, lv + 1); }
      };
      br([-0.62, 1.05, 0], nrm([-0.16, 1, 0]), 0.80, 0.045, 0); m.off();
      m.tube([[-0.45, 0.88, 0.2], [-0.62, 1.16, 0.2], [-0.82, 0.88, 0.2]], 0.01, '#e23b32', 4);
    } },
    kumquat: { cap: 1, len: 2.2, f(m) {
      const rnd = Pho.rng('quat'); wave(m); person(m, P(RIDE, { hip: [0.0, 0.83, 0], lean: 0.16, top: 'B', sleeve: 'long', bottom: '#3d4258', foot: '#23232a', head: { hat: 'helmet', hatCol: 'C' } }));
      m.loft([[-0.62, 0.86, 0, 0.18], [-0.62, 1.0, 0, 0.26], [-0.62, 1.14, 0, 0.24]], '#2f63ad', { n: 11, cap: 'f', T: [0, 1, 0] }); m.push(-0.62, 1.12, 0, 0, 0, PI / 2); m.torus(0, 0, 0, 0.245, 0.02, '#e9eef6', 12, 4); m.pop(); for (const s of [-1, 1]) m.box(-0.62, 0.99, s * 0.245, 0.16, 0.11, 0.02, '#e23b32', 0);
      m.joint(J.SWAY, -0.62, 0.95, 0, 0.045, 0, 1);
      for (let i = 0; i < 5; i++) { const y = 1.30 + i * 0.235, r = 0.47 - i * 0.085; for (let k = 0; k < 5 - (i > 2 ? 2 : 0); k++) { const a = k * TAU / (i > 2 ? 3 : 5) + i; m.ball(-0.66 + cos(a) * r * 0.45, y, sin(a) * r * 0.45, r * 0.62, 0.17, r * 0.62, (k + i) % 2 ? '#2f7a37' : '#3b8c3d', 7, { rows: 4 }); } const n = m.q ? 17 - i * 2 : 9 - i; for (let k = 0; k < n; k++) { const a = rnd() * TAU, t = rnd() * 0.22 - 0.08; m.dot(-0.66 + cos(a) * r * 1.02, y + t - 0.02, sin(a) * r * 1.02, 0.042, rnd() < 0.25 ? '#ffc62a' : '#ff8f12'); } }
      m.loft([[-0.66, 2.32, 0, 0.012], [-0.66, 2.42, 0, 0.05], [-0.66, 2.5, 0, 0.006]], '#ffd21f', { n: 5 }); m.off();
    } },
    fridge: { cap: 1, len: 2.2, f(m) {
      wave(m); person(m, P(RIDE, { hip: [0.06, 0.83, 0], lean: 0.24, top: 'B', bottom: '#4a4a3c', foot: '#3d6fb5', skin: '#cf9266', head: { hat: 'helmet', hatCol: 'C', skin: '#cf9266', look: 0.15 } }));
      m.box(-0.58, 0.86, 0, 0.62, 0.05, 0.62, '#8a6a43', 0.01); m.push(-0.55, 0.89, 0, 0, 0.07);
      m.box(0, 0.76, 0, 0.60, 1.50, 0.62, '#eef2f4', 0.035); for (const s of [-1, 1]) { m.box(0, 1.03, s * 0.312, 0.585, 0.012, 0.01, '#8b949b', 0); m.box(0.22, 0.72, s * 0.335, 0.03, 0.42, 0.03, '#a8b1b8', 0.01); m.box(0.22, 1.24, s * 0.335, 0.03, 0.26, 0.03, '#a8b1b8', 0.01);
      m.box(-0.16, 1.30, s * 0.316, 0.10, 0.10, 0.01, '#ff5a4a', 0); m.box(-0.02, 1.18, s * 0.316, 0.08, 0.08, 0.01, '#ffc928', 0); m.box(-0.14, 0.80, s * 0.316, 0.13, 0.17, 0.01, '#7ed0ff', 0); }
      for (const y of [0.35, 1.0]) { for (const s of [-1, 1]) { m.box(0, y, s * 0.318, 0.63, 0.026, 0.012, '#2f7ad1', 0); m.box(s * 0.306, y, 0, 0.012, 0.026, 0.64, '#2f7ad1', 0); } }
      m.pop(); m.tube([[-0.25, 0.8, 0.2], [-0.25, 1.24, 0.33]], 0.012, '#2f7ad1', 4);
    } },
    // two heads, one poncho
    poncho: { cap: 9, len: 2.0, f(m) {
      wave(m);
      person(m, P(RIDE, { torso: 0, top: 'B', sleeve: 'long', bottom: '#33394a', foot: '#3d6fb5', head: { hat: 'helmet', hatCol: 'C', look: 0.1 } }));
      const K = (o0, bit) => m.with(() => { m.joint(J.CLOTH, 0, 0, 0, 1, 0, 1, p => clamp((1.08 - p[1]) * 0.22, 0, 0.13)); m.loft(o0, 'B', { n: 14, cap: 'n', T: [0, 1, 0], k0: 0.72, k1: 1.08 }); m.off(); }, bit);
      // one-person poncho (bit 1) and the two-headed one (bit 2)
      K([[0.02, 0.46, 0, 0.36, 0.44], [0.05, 0.70, 0, 0.335, 0.42], [0.10, 0.92, 0, 0.31, 0.36], [0.04, 1.08, 0, 0.265, 0.27], [-0.03, 1.22, 0, 0.215, 0.18], [-0.04, 1.31, 0, 0.13, 0.12], [-0.03, 1.36, 0, 0.09, 0.09]], 1);
      K([[-0.22, 0.44, 0, 0.36, 0.68], [-0.19, 0.70, 0, 0.335, 0.66], [-0.15, 0.94, 0, 0.31, 0.60], [-0.19, 1.10, 0, 0.27, 0.51], [-0.25, 1.23, 0, 0.21, 0.40], [-0.27, 1.31, 0, 0.12, 0.31], [-0.27, 1.34, 0, 0.05, 0.25]], 2);
      m.loft([[0.42, 0.98, 0, 0.27, 0.10], [0.20, 1.08, 0, 0.27, 0.08], [0.02, 1.16, 0, 0.2, 0.08]], 'B', { n: 9, e: 2.6, k1: 0.95 });
      m.loft([[-0.10, 1.30, 0, 0.115, 0.11], [-0.05, 1.42, 0, 0.128, 0.115]], 'B', { n: 9, cap: 'n', T: [0, 1, 0] });
      m.with(() => { for (const s of [-1, 1]) m.loft([[-0.36, 0.40, s * 0.2, 0.05, 0.036], [-0.2, 0.395, s * 0.2, 0.05, 0.028]], '#e2577f', { n: 6 }); head(m, -0.47, 1.545, 0, { hat: 'helmet', hatCol: 'D', look: 0.6, lph: 2 }); m.loft([[-0.50, 1.30, 0, 0.115, 0.11], [-0.49, 1.44, 0, 0.126, 0.115]], 'B', { n: 9, cap: 'n', T: [0, 1, 0] }); }, 2);
    } },
    xichlo: { cap: 1, len: 2.7, f(m) {
      for (const z of [-0.46, 0.46]) wheel(m, 0.62, 0.34, z, 0.026, 8, '#c9ced6'); wheel(m, -1.10, 0.34, 0, 0.026, 8, '#c9ced6');
      for (const s of [-1, 1]) m.torus(0.62, 0.34, s * 0.46, 0.385, 0.012, '#c8281e', 9, 4, 0.5, 2.8, 0.045);
      m.rod([-1.10, 0.34, 0.03], [-0.62, 0.95, 0], 0.02, '#355f9c', 5); m.rod([-1.10, 0.34, 0], [-0.40, 0.33, 0], 0.02, '#355f9c', 5); m.rod([-0.62, 0.95, 0], [-0.40, 0.33, 0], 0.022, '#355f9c', 5); m.rod([-0.40, 0.33, 0], [0.12, 0.5, 0], 0.024, '#355f9c', 5); m.cyl([-0.42, 0.33, -0.04], [-0.42, 0.33, 0.04], 0.09, 0.09, CHROME, 9);
      m.loft([[-0.78, 1.0, 0, 0.10, 0.035], [-0.52, 1.01, 0, 0.03, 0.03]], RUBBER, { n: 7 });
      m.tube([[-0.12, 1.02, -0.36], [-0.08, 1.02, 0], [-0.12, 1.02, 0.36]], 0.02, CHROME, 5);
      // passenger seat
      m.rod([0.62, 0.34, -0.46], [0.62, 0.34, 0.46], 0.02, '#355f9c'); m.box(0.42, 0.44, 0, 0.62, 0.05, 0.72, '#8a5a33', 0.015); m.loft([[0.14, 0.52, 0, 0.36, 0.07], [0.62, 0.52, 0, 0.36, 0.06]], '#c8281e', { n: 9, e: 4 }); m.loft([[0.12, 0.55, 0, 0.36, 0.055], [0.0, 1.0, 0, 0.35, 0.05]], '#c8281e', { n: 9, e: 4 });
      for (const s of [-1, 1]) { m.loft([[0.12, 0.72, s * 0.38, 0.03, 0.04], [0.66, 0.70, s * 0.38, 0.03, 0.03]], '#e8b93c', { n: 6 }); m.rod([0.62, 0.45, s * 0.38], [0.64, 0.70, s * 0.38], 0.016, CHROME); } m.box(0.90, 0.24, 0, 0.30, 0.03, 0.56, '#8a5a33', 0.01); m.rod([0.72, 0.42, 0.2], [0.82, 0.24, 0.2], 0.014, '#355f9c'); m.rod([0.72, 0.42, -0.2], [0.82, 0.24, -0.2], 0.014, '#355f9c');
      // canopy
      const cp = []; for (let i = 0; i <= 6; i++) { const a = 2.75 - i * 0.36; cp.push([0.12 + cos(a) * 0.52, 1.10 + sin(a) * 0.52, 0, 0.42 - (i === 0 ? 0.03 : 0), 0.022]); } m.loft(cp, '#c8281e', { n: 8, e: 7, cap: 'n' });
      for (const s of [-1, 1]) { const c = colour('#a51d17'), z = s * 0.41, o0 = m.v([-0.06, 1.0, z], [0, 0, s], c, 0.8); let pv = -1; for (let i = 0; i < 5; i++) { const k = m.v([cp[i][0], cp[i][1], z], [0, 0.3, s], c, i % 2 ? 0.78 : 1.15); if (pv >= 0) m.ix.push(o0, pv, k); pv = k; } }
      for (let i = 0; i <= 8; i++) { const z = -0.40 + i * 0.1; m.joint(J.CLOTH, 0, 0, 0, 0.03); m.dot(cp[6][0] + 0.012, cp[6][1] - 0.035, z, 0.038, i % 2 ? '#ffd23f' : '#fff3c4'); m.off(); } for (const s of [-1, 1]) m.rod([-0.36, 1.28, s * 0.40], [0.0, 0.72, s * 0.40], 0.012, CHROME);
      // tourists: huge sunburnt man with camera + lady under a new nón lá
      m.push(0.28, 0.24, 0.18); person(m, { hip: [0, 0.38, 0], lean: -0.1, fat: 0.05, feet: { r: [0.58, 0.04, 0.05], l: [0.56, 0.04, -0.08] }, knee: [0.7, 1, 0], top: '#35b0c4', shorts: 1, bottom: '#c7ab7a', skin: '#f2b092', foot: '#7c5a3a', arm: { r: [J.RAISE, 0.22, 0, 0.12] }, hands: { r: [0.36, 0.80, 0.02], l: [0.36, 0.80, -0.06] }, hold: { r: p => { m.box(p[0] + 0.04, p[1] + 0.03, p[2] - 0.04, 0.09, 0.09, 0.13, '#1c1c20', 0.01); m.cyl([p[0] + 0.08, p[1] + 0.03, p[2] - 0.04], [p[0] + 0.16, p[1] + 0.03, p[2] - 0.04], 0.035, 0.04, '#33333a', 7); } }, head: { hair: 'short', hairCol: '#d9b25a', skin: '#f2b092', smile: 1, look: 0.7 } }); m.pop();
      m.push(0.26, 0.24, -0.18); person(m, { hip: [0, 0.38, 0], lean: -0.1, fem: 1, feet: { r: [0.56, 0.04, 0.05], l: [0.56, 0.04, -0.05] }, knee: [0.7, 1, 0], top: '#f6f1e2', bottom: '#e46a5c', shorts: 1, skin: '#f2c0a2', hands: { r: [0.22, 0.55, 0.08], l: [0.22, 0.55, -0.08] }, head: { hat: 'non', hair: 'long', hairCol: '#a8632e', skin: '#f2c0a2', look: 0.8, lph: 3 } }); m.pop();
      // driver
      person(m, { hip: [-0.66, 1.06, 0], lean: 0.24, pedal: 1, shorts: 1, bottom: '#59603a', top: '#7b8a55', sleeve: 'short', foot: '#c98a4a', skin: '#c98a5d', hands: { r: [-0.14, 1.06, 0.33], l: [-0.14, 1.06, -0.33] }, head: { hat: 'coi', skin: '#c98a5d', smile: 1 } });
    } },
    // schoolgirl / Tết lady on a bicycle in áo dài. A = bicycle, B = áo dài
    aodai: { cap: 3, len: 1.8, f(m) {
      bicycle(m, 'A'); basketWire(m, 0.62, 0.80, 0);
      person(m, { hip: [-0.17, 0.90, 0], lean: 0.06, fem: 1, pedal: 1, legR: 0.07, bottom: '#f7f5ef', top: 'B', sleeve: 'long', foot: '#e9d2c5', hands: { r: [0.26, 1.06, 0.25], l: [0.26, 1.06, -0.25] }, head: { hat: 'non', hair: 'long', strap: 'D' } });
      m.joint(J.CLOTH, 0, 0, 0, 1, 0, 1, p => clamp((-0.28 - p[0]) * 0.55, 0, 0.3)); m.loft([[-0.20, 0.98, 0, 0.155, 0.10], [-0.32, 0.86, 0, 0.17, 0.035], [-0.52, 0.70, 0, 0.19, 0.02], [-0.76, 0.56, 0, 0.20, 0.014]], 'B', { n: 9, k1: 0.95 });
      m.joint(J.CLOTH, 0, 0, 0, 0.04); m.loft([[-0.08, 0.96, 0, 0.15, 0.07], [0.10, 0.86, 0, 0.155, 0.02], [0.20, 0.62, 0, 0.15, 0.014]], 'B', { n: 9 }); m.off();
      m.loft([[0.56, 0.90, 0.0, 0.10, 0.03], [0.70, 0.94, 0.0, 0.10, 0.03]], '#8b5a34', { n: 7, e: 3 });
    } },
    // flower seller pushing her bicycle
    flowers: { cap: 2, len: 2.0, f(m) {
      const rnd = Pho.rng('hoa'); bicycle(m, '#4c6a62');
      const SETS = [['#ff4f6d', '#ff7a90', '#c9223f'], ['#fff6e0', '#ffffff', '#ffe27a'], ['#ffc21f', '#ffd95a', '#ff9d1f'], ['#d873e0', '#b04fd0', '#f0a4ee'], ['#ff8fc0', '#ffc0da', '#ff6aa8']];
      m.box(-0.60, 0.80, 0, 0.62, 0.03, 0.42, '#8a6a43', 0.01);
      for (const s of [-1, 1]) { basket(m, -0.62, 0.44, s * 0.27, 0.24, 0.30); lump(m, -0.76, 0.93, s * 0.27, 0.19, 0.20, 0.17, SETS[s > 0 ? 0 : 3], rnd, 26, 0.040); lump(m, -0.46, 0.95, s * 0.28, 0.18, 0.22, 0.17, SETS[s > 0 ? 1 : 2], rnd, 26, 0.038); }
      lump(m, -0.62, 1.20, 0, 0.25, 0.24, 0.24, SETS[4], rnd, 34, 0.042); lump(m, -0.86, 1.12, 0, 0.15, 0.18, 0.2, SETS[2], rnd, 20, 0.04); lump(m, -0.36, 1.12, 0, 0.14, 0.17, 0.2, SETS[1], rnd, 18, 0.036);
      basket(m, 0.72, 0.74, 0, 0.18, 0.22); lump(m, 0.72, 1.06, 0, 0.21, 0.20, 0.20, SETS[0], rnd, 28, 0.038);
      m.push(-0.02, 0, 0.50); m.walk = 1;
      person(m, { hip: [0, 0.80, 0], lean: 0.10, fem: 1, walk: 1, top: 'B', sleeve: 'long', bottom: '#2a2730', foot: '#d8b08c', hands: { r: [0.30, 1.03, -0.10], l: [0.32, 1.05, -0.24] }, head: { hat: 'non', hair: 'bun', mask: 'D' } }); m.walk = 0; m.pop();
    } },
    // bánh mì at night: bicycle, glass box, lamp, B = shirt. lamp light is baked in
    banhmi: { cap: 1, len: 2.0, f(m) {
      const rnd = Pho.rng('mi'); m.lamp = [-0.42, 1.62, 0.10, 0.62]; bicycle(m, '#6a4a3a');
      m.box(-0.60, 0.80, 0, 0.62, 0.03, 0.5, '#8a6a43', 0.01); m.loft([[-0.62, 0.82, 0, 0.27, 0.32], [-0.62, 1.05, 0, 0.32, 0.38]], '#c49a5a', { n: 12, e: 3, cap: 'fn', T: [0, 1, 0], k0: 0.8 }); m.loft([[-0.62, 1.03, 0, 0.31, 0.37], [-0.62, 1.10, 0, 0.25, 0.30]], '#f4efe2', { n: 12, e: 3, cap: 'nr', T: [0, 1, 0], ck: 0.3 });
      for (let i = 0; i < 13; i++) { const x = -0.86 + (i % 5) * 0.12 + rnd() * 0.03, z = -0.16 + Math.floor(i / 5) * 0.16, a = rnd() * 0.5 - 0.25; m.loft([[x, 1.08, z, 0.03], [x + a * 0.1, 1.17, z, 0.05, 0.045], [x + a * 0.25, 1.30, z, 0.05, 0.045], [x + a * 0.35, 1.40, z, 0.02]], i % 3 ? '#e0963f' : '#cf7f2c', { n: 6 }); }
      for (const s of [0, 1]) { m.push(-0.62, 0.86, s ? -0.36 : 0.36, s * PI, 0, -0.16); m.box(0, 0.06, 0, 0.62, 0.24, 0.015, '#c8281e', 0.004); m.text('BÁNH MÌ', -0.285, 0.0, 0.012, 0.105, '#ffe45c', 0.02); m.pop(); }
      m.rod([-0.36, 0.8, 0.0], [-0.36, 1.72, 0.0], 0.014, '#4a3a2c', 5); m.rod([-0.36, 1.72, 0], [-0.42, 1.74, 0.12], 0.012, '#4a3a2c', 4); m.glow = 1; m.ball(-0.42, 1.62, 0.12, 0.07, 0.085, 0.07, '#ffcf7a', 8); m.glow = 0; m.loft([[-0.42, 1.66, 0.12, 0.13], [-0.42, 1.74, 0.12, 0.03]], '#3b6a52', { n: 9, cap: 'n', T: [0, 1, 0] });
      m.push(-0.02, 0, 0.50); m.walk = 1;
      person(m, { hip: [0, 0.80, 0], lean: 0.10, walk: 1, top: 'B', sleeve: 'long', bottom: '#3a3f4d', foot: '#d8b08c', hands: { r: [0.30, 1.03, -0.10], l: [0.32, 1.05, -0.24] }, head: { hat: 'cap', hatCol: '#7c4b38' } }); m.walk = 0; m.pop(); m.lamp = null;
    } },
    // quang gánh. bit1 fruit load, bit2 vegetables/flowers load
    ganh: { cap: 4, len: 2.4, f(m) {
      const rnd = Pho.rng('ganh'); m.walk = 1;
      person(m, { hip: [0, 0.80, 0], lean: 0.08, fem: 1, walk: 1, top: 'B', sleeve: 'long', bottom: '#241f28', foot: '#d8b08c', arm: { l: [J.SWING, 0.6, 0] }, hands: { r: [0.26, 1.24, 0.17], l: [-0.02, 0.76, -0.24] }, head: { hat: 'non', hair: 'bun', strap: '#7a4fc0', mask: 'D' } });
      m.joint(J.FLEX, 0, 1.26, 0.17, 0.055); const pole = []; for (let i = 0; i <= 6; i++) { const x = -0.92 + i * 0.307; pole.push([x, 1.285 - x * x * 0.07, 0.17, 0.018]); } m.loft(pole, '#a8793f', { n: 5 }); m.off();
      for (const s of [-1, 1]) {
        const x = s * 0.86; m.joint(J.BOB, x, 1.24, 0.17, 0.045, s > 0 ? 0 : 0.5, 0.10);
        for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; m.rod([x, 1.23, 0.17], [x + cos(a) * 0.27, 0.40, 0.17 + sin(a) * 0.27], 0.008, '#6e4d28', 3); }
        basket(m, x, 0.22, 0.17, 0.31, 0.20);
        m.with(() => { const cs = s > 0 ? ['#ff9d1f', '#ffb52e'] : ['#e23b46', '#ff6a5a']; m.ball(x, 0.42, 0.17, 0.26, 0.10, 0.26, cs[0], 9, { rows: 4 }); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i); m.ball(x + cos(a) * r, 0.51 - r * r * 1.5, 0.17 + sin(a) * r, 0.055, 0.055, 0.055, cs[i % 2], 6, { rows: 4 }); } if (s > 0) m.dot(x, 0.60, 0.17, 0.03, '#4e9a3c'); }, 1);
        m.with(() => { if (s > 0) lump(m, x, 0.52, 0.17, 0.27, 0.17, 0.27, ['#6cbf4a', '#8fd45c', '#4d9a3a', '#b7e07a'], rnd, 34, 0.055, '#3b7a33'); else { m.loft([[x, 0.42, 0.17, 0.2], [x, 0.58, 0.17, 0.21], [x, 0.63, 0.17, 0.12]], '#d9dde2', { n: 10, T: [0, 1, 0], cap: 'nr', ck: 0.2 }); m.ball(x, 0.67, 0.17, 0.04, 0.03, 0.04, '#33333a', 6); } }, 2);
        m.off();
      } m.walk = 0;
    } },
    // walkers. A = bag, B = top, C = hat/hair item, D = trousers. bit1 phone, bit2 cap, bit3 umbrella, bit4 shopping bag, bit5 bare head hair
    man: { cap: 6, len: 0.6, f(m) {
      m.walk = 1; person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.03, fat: 0.02, top: 'B', bottom: 'D', foot: '#33333a', head: { hair: 'short', brow: HAIR, look: 0.5 } });
      m.with(() => m.loft([[-0.17, 0.92, 0, 0.13, 0.08], [-0.17, 1.18, 0, 0.12, 0.07]], 'A', { n: 8, e: 3 }), 4); umb(m); m.walk = 0;
    } },
    woman: { cap: 7, len: 0.6, f(m) {
      m.walk = 1; person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.02, fem: 1, top: 'B', bottom: SKIN, foot: '#f2d9cf', legR: 0.066, head: { hair: 'long', look: 0.5, smile: 1 } });
      m.loft([[0, 0.83, 0, 0.175, 0.135], [0, 0.66, 0, 0.215, 0.175], [0, 0.48, 0, 0.245, 0.205]], 'D', { n: 11, cap: 'n', T: [0, 1, 0], k0: 1.05, k1: 0.85 });
      m.with(() => { m.joint(J.SWING, 0, 1.2, 0.2, 0.3, PI); m.tube([[0, 1.24, 0.16], [0.02, 0.95, 0.24]], 0.01, 'A', 4); m.loft([[0.02, 0.92, 0.25, 0.04, 0.11], [0.02, 0.74, 0.25, 0.05, 0.13]], 'A', { n: 7, e: 3 }); m.off(); }, 4); umb(m); m.walk = 0;
    } },
    // the 5 am exercise auntie: floral pyjamas (đồ bộ), big arm swings
    ba: { cap: 4, len: 0.6, f(m) {
      const rnd = Pho.rng('ba'); m.walk = 1; person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.0, fem: 1, fat: 0.05, w: 1.08, top: 'B', bottom: 'B', legR: 0.088, flare: 0.9, foot: '#f5f5f0', arm: { r: [J.SWING, 2.0, PI], l: [J.SWING, 2.0, 0] }, head: { hair: 'bun', hairCol: '#6d6a6c', smile: 1 } });
      flowerDots(m, rnd, 36, -0.10, 0.12, 0.84, 1.18, (x, y) => 0.155 - x * x * 3, ['#fff6e0', '#ffd34d', '#ff7a9c'], 0.024); umb(m); m.walk = 0;
    } },
    kid: { cap: 2, len: 0.6, f(m) { // instance is scaled to 0.66
      m.walk = 1; person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.06, top: 'B', shorts: 1, bottom: 'D', foot: '#e2413c', arm: { l: [J.SWING, 1.2, 0] }, hands: { r: [0.20, 1.42, 0.24], l: undefined }, elbow: [0.3, -1, 0.6], head: { hair: 'short', hs: 1.38, smile: 1, look: 0.5 } });
      m.joint(J.SWAY, 0.20, 1.42, 0.24, 0.16, 0, 1); m.rod([0.20, 1.42, 0.24], [0.04, 2.35, 0.24], 0.007, '#f2f2f5', 3); m.loft([[0.04, 2.34, 0.24, 0.02], [0.03, 2.42, 0.24, 0.13], [0.02, 2.58, 0.24, 0.24], [0.02, 2.74, 0.24, 0.25], [0.02, 2.88, 0.24, 0.16], [0.02, 2.93, 0.24, 0.05]], 'C', { n: 11, cap: 'nr', T: [0, 1, 0], ck: 0.3, k0: 0.75, k1: 1.15 }); m.dot(0.10, 2.80, 0.42, 0.05, '#ffffff'); m.off(); m.walk = 0;
    } },
    sweeper: { cap: 1, len: 2.6, f(m) {
      // tall steel bin cart
      m.push(1.25, 0, 0); m.loft([[0, 0.34, 0, 0.33, 0.40], [0, 0.75, 0, 0.37, 0.46], [0, 1.12, 0, 0.39, 0.50]], '#2e8a57', { n: 12, e: 5, cap: 'fn', T: [0, 1, 0], k0: 0.8 }); m.box(0, 1.10, 0, 0.98, 0.05, 0.80, '#246b45', 0.02); m.box(0, 0.80, 0.385, 0.62, 0.06, 0.02, '#f2f2ec', 0); m.box(0, 0.70, 0.38, 0.62, 0.06, 0.02, '#ff7a1f', 0);
      m.ball(-0.15, 1.16, 0.05, 0.24, 0.16, 0.24, '#2a2a30', 8); m.ball(0.18, 1.17, -0.08, 0.22, 0.15, 0.24, '#e9e9ee', 8); m.ball(0.12, 1.15, 0.2, 0.15, 0.13, 0.13, '#d14b45', 7);
      for (const z of [-0.40, 0.40]) wheel(m, 0.06, 0.24, z, 0.035, 5, '#8b9099'); m.tube([[-0.46, 0.95, 0.3], [-0.78, 1.02, 0.3], [-0.78, 1.02, -0.3], [-0.46, 0.95, -0.3]], 0.018, '#b7bcc4', 5); m.pop();
      m.walk = 1; m.push(-0.15, 0, 0.25);
      person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.20, fem: 1, top: '#ff7a1f', sleeve: 'long', bottom: '#23508a', foot: '#23232a', hands: { r: [0.34, 0.92, 0.10], l: [0.24, 1.14, 0.02] }, arm: { r: [J.OSC, 0.16, 0, 2.6], l: [J.OSC, 0.16, 0, 2.6] }, head: { hat: 'non', mask: '#cfe3ee', hair: 'bun' } });
      m.glow = 0.55; const T = (t, a, b) => { const x = sin(0.2) * t, y = 0.80 + cos(0.2) * t; m.loft([[x, y, 0, a, b], [x + 0.008, y + 0.035, 0, a, b]], '#e8ffd0', { n: 10, cap: 'n' }); }; T(0.12, 0.152, 0.128); T(0.27, 0.172, 0.138); m.glow = 0;
      m.joint(J.OSC, 0.27, 1.12, 0.05, 0.16, 0, 2.6); m.rod([0.20, 1.24, 0.0], [0.62, 0.30, 0.18], 0.014, '#c79a55', 5); m.loft([[0.60, 0.34, 0.17, 0.03], [0.68, 0.16, 0.2, 0.09, 0.05], [0.76, 0.02, 0.23, 0.19, 0.06]], '#9c7a3d', { n: 8, cap: 'rf', k1: 0.8 }); m.off();
      m.pop(); m.walk = 0;
    } },
    /* ---- vendors: whole little scenes, origin at pavement level */
    trada: { cap: 3, len: 3, lamp: [0.0, 1.75, 0.15], f(m) {
      m.lamp = [0.0, 1.70, 0.15, 0.55];
      // low table with the glass cabinet, jars, teapot basket
      m.box(0, 0.40, 0, 0.95, 0.04, 0.50, '#a06a3c', 0.012); for (const a of [-1, 1]) for (const b of [-1, 1]) m.rod([a * 0.42, 0.39, b * 0.2], [a * 0.44, 0, b * 0.22], 0.02, '#7a4d28');
      for (let i = 0; i < 4; i++) { const x = -0.38 + i * 0.145, c = ['#e8b04a', '#d8553c', '#f1e3b8', '#7fb84a'][i]; m.cyl([x, 0.42, -0.14], [x, 0.56, -0.14], 0.058, 0.058, c, 8); m.cyl([x, 0.56, -0.14], [x, 0.60, -0.14], 0.062, 0.062, i % 2 ? '#e2413c' : '#2f7ad1', 8); }
      m.loft([[0.30, 0.42, -0.06, 0.12], [0.30, 0.52, -0.06, 0.14], [0.30, 0.62, -0.06, 0.12]], '#c79a55', { n: 9, cap: 'f', T: [0, 1, 0] }); m.ball(0.30, 0.64, -0.06, 0.085, 0.06, 0.085, '#8c5a2f', 8); m.dot(0.30, 0.71, -0.06, 0.025, '#5f3a1c'); m.limb([0.40, 0.60, -0.06], [0.48, 0.66, -0.06], 0.02, 0.014, '#8c5a2f', 5);
      for (let i = 0; i < 5; i++) { const x = -0.30 + i * 0.12; m.cyl([x, 0.42, 0.14], [x, 0.51, 0.14], 0.026, 0.034, i % 2 ? '#c9882a' : '#dfeef2', 6); } m.cyl([-0.12, 0.42, 0.02], [-0.12, 0.44, 0.02], 0.11, 0.12, '#e2413c', 9); m.ball(-0.12, 0.445, 0.02, 0.09, 0.03, 0.09, '#2f2a28', 7);
      m.loft([[0.72, 0.0, -0.20, 0.19], [0.72, 0.40, -0.20, 0.2]], '#2f7ad1', { n: 10, cap: 'f', T: [0, 1, 0] }); m.loft([[0.72, 0.40, -0.20, 0.205], [0.72, 0.47, -0.20, 0.17]], '#f4f6f8', { n: 10, cap: 'f', T: [0, 1, 0] });
      // cardboard sign
      m.push(0.06, 0.0, 0.40, 0, 0, -0.2); m.box(0, 0.17, 0, 0.86, 0.32, 0.02, '#f3e9c9', 0.004); m.text('TRÀ ĐÁ', -0.34, 0.06, 0.014, 0.165, '#c8281e', 0.028); m.pop();
      // the seller, fanning herself
      stool(m, 0.02, -0.46, '#e2413c'); m.push(0.02, 0, -0.46, -PI / 2); person(m, sit({ fem: 1, fat: 0.04, top: '#8a5bb0', sleeve: 'short', bottom: '#3a2c4a', foot: '#c98a4a', feet: { r: [0.2, 0, 0.16], l: [0.2, 0, -0.16] }, arm: { r: [J.OSC, 0.18, 0, 7] }, hands: { r: [0.22, 0.70, 0.36], l: [0.22, 0.46, -0.12] }, hold: { r: p => { m.push(p[0], p[1], p[2], 0.6); m.loft([[0, 0.02, 0, 0.02, 0.01], [0, 0.10, 0, 0.12, 0.008], [0, 0.24, 0, 0.15, 0.008], [0, 0.32, 0, 0.08, 0.006]], '#d9b25a', { n: 8, ck: 0.3 }); m.pop(); } }, head: { hair: 'bun', hairCol: '#8a8788', smile: 1, look: 0.7 } })); m.pop();
      const cs = ['#2f7ad1', '#e2413c', '#2f7ad1', '#35a56a'];
      // customer: thuốc lào
      stool(m, -1.42, -0.12, cs[0]); m.push(-1.42, 0, -0.12, -0.12); person(m, sit({ lean: 0.30, top: '#e9e4d6', sleeve: 'none', bottom: '#59603a', shorts: 1, foot: '#f0c23c', skin: '#cf9266', arm: { r: [J.OSC, 0.03, 0, 1] }, hands: { r: [0.40, 0.56, 0.10], l: [0.34, 0.74, -0.04] }, head: { skin: '#cf9266', hair: 'short', nod: -0.35, look: 0.05 } })); m.limb([0.50, 0.03, 0.10], [0.285, 0.86, 0.0], 0.036, 0.036, '#b98a3c', 7); m.limb([0.46, 0.17, 0.10], [0.53, 0.25, 0.12], 0.014, 0.018, '#7a4d28', 5); m.pop();
      // customer: leg on knee, phone
      m.with(() => { stool(m, 1.16, 0.24, cs[1]); m.push(1.16, 0, 0.24, PI + 0.35); person(m, sit({ lean: 0.05, top: '#7fb2e0', bottom: '#2b3040', foot: '#23232a', arm: { l: [J.RAISE, 0.5, 0.3, 0.09] }, hands: { r: [0.28, 0.66, 0.02], l: [0.25, 0.50, -0.16] }, hold: { l: p => m.cyl([p[0], p[1], p[2] - 0.02], [p[0], p[1] + 0.10, p[2] - 0.02], 0.026, 0.034, '#c9882a', 6), r: p => { m.box(p[0] + 0.02, p[1] + 0.05, p[2], 0.015, 0.14, 0.075, '#15161b', 0.004); m.glow = 0.7; m.box(p[0] + 0.01, p[1] + 0.05, p[2], 0.01, 0.12, 0.06, '#cfe6ff', 0); m.glow = 0; } }, head: { hair: 'short', nod: -0.3, look: 0.15 } })); m.pop(); }, 1);
      // customer: telling the story, waving his hand
      m.with(() => { stool(m, -0.96, 0.60, cs[2]); m.push(-0.96, 0, 0.60, 0.45); person(m, sit({ lean: 0.0, top: '#e0784a', bottom: '#4a4f63', foot: '#c98a4a', arm: { r: [J.OSC, 0.35, 0, 3.1] }, hands: { r: [0.34, 0.86, 0.22], l: [0.20, 0.46, -0.16] }, head: { hair: 'short', smile: 1, look: 0.5 } })); m.pop(); }, 1);
      stool(m, 0.82, 0.70, cs[3]);
      // bulb on a bamboo stick
      m.rod([0.52, 0, -0.42], [0.50, 1.92, -0.36], 0.018, '#b98a3c', 5); m.tube([[0.50, 1.90, -0.36], [0.25, 1.96, -0.05], [0.0, 1.84, 0.15]], 0.008, '#33333a', 4); m.glow = 1; m.ball(0, 1.74, 0.15, 0.055, 0.07, 0.055, '#ffd88a', 8); m.glow = 0; m.loft([[0, 1.77, 0.15, 0.12], [0, 1.84, 0.15, 0.03]], '#2f6a8a', { n: 9, cap: 'n', T: [0, 1, 0] });
      // parasol for noon and rain
      m.with(() => { m.rod([0.55, 0, -0.45], [0.35, 2.28, -0.20], 0.022, '#d9dde2', 5); m.push(0.34, 2.02, -0.18, 0, 0.09, 0.04); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU, c = colour(i % 2 ? '#2f7ad1' : '#e23b46'), t = [0, 0.36, 0], n = nrm([cos((a + b) / 2) * 0.4, 1, sin((a + b) / 2) * 0.4]), R = 1.08, k = m.v(t, n, c), k1 = m.v([cos(a) * R, 0, sin(a) * R * 0.9], n, c, 0.85), k2 = m.v([cos(b) * R, 0, sin(b) * R * 0.9], n, c, 0.85), k3 = m.v([cos(a) * R, -0.12, sin(a) * R * 0.9], n, c, 0.8), k4 = m.v([cos(b) * R, -0.12, sin(b) * R * 0.9], n, c, 0.8); m.ix.push(k, k1, k2, k1, k3, k4, k1, k4, k2); } m.pop(); }, 2);
      m.lamp = null;
    } },
    cotuong: { cap: 2, len: 2.4, f(m) {
      m.box(0, 0.40, 0, 0.62, 0.05, 0.60, '#c98a4a', 0.012); for (const a of [-1, 1]) for (const b of [-1, 1]) m.rod([a * 0.26, 0.38, b * 0.25], [a * 0.27, 0, b * 0.26], 0.022, '#7a4d28'); m.box(0, 0.43, 0, 0.52, 0.015, 0.52, '#f0d9a0', 0);
      const rnd = Pho.rng('co'); for (let i = 0; i < 17; i++) { const x = -0.22 + Math.floor(rnd() * 9) * 0.055, z = -0.20 + Math.floor(rnd() * 8) * 0.057; m.cyl([x, 0.435, z], [x, 0.465, z], 0.025, 0.025, i % 2 ? '#d8332a' : '#23232a', 7); }
      // grandfather in a tank top and striped pyjama trousers
      stool(m, -0.60, 0, '#2f7ad1'); m.push(-0.60, 0, 0, 0); person(m, sit({ lean: 0.22, top: '#f7f7f2', sleeve: 'none', bottom: '#9fb6cf', foot: '#f0c23c', feet: { r: [0.22, 0, 0.20], l: [0.20, 0, -0.18] }, arm: { r: [J.RAISE, 0.55, 0, 0.11] }, hands: { r: [0.46, 0.56, 0.10], l: [0.20, 0.52, -0.16] }, head: { hair: 'bald', hairCol: '#f0efec', beard: '#f4f3f0', brow: '#f0efec', nod: -0.25, look: 0.12 } })); m.pop();
      stool(m, 0.62, 0, '#e2413c'); m.push(0.62, 0, 0, PI); person(m, sit({ lean: 0.18, fat: 0.05, top: '#5f8f6a', bottom: '#4a4f3c', foot: '#c98a4a', feet: { r: [0.22, 0, 0.20], l: [0.20, 0, -0.18] }, arm: { r: [J.OSC, 0.05, 0, 0.8] }, elbow: [0.2, -1, 0], hands: { r: [0.23, 0.78, 0.05], l: [0.22, 0.52, -0.16] }, head: { hair: 'short', hairCol: '#8a8788', glasses: 0, nod: -0.25, look: 0.1 } })); m.pop();
      // the ones who are not playing and know better
      m.push(-0.08, 0, -0.62, -PI / 2 + 0.1); person(m, { hip: [0, 0.80, 0], lean: 0.24, feet: { r: [0, 0, 0.12], l: [-0.04, 0, -0.12] }, top: '#c9574a', bottom: '#33405c', foot: '#c98a4a', arm: { r: [J.RAISE, 0.5, 0.45, 0.11] }, hands: { r: [0.42, 1.02, 0.12], l: [-0.16, 0.86, -0.10] }, head: { hair: 'short', nod: -0.4, look: 0.15 } }); m.pop();
      m.with(() => { m.push(0.50, 0, -0.60, -PI / 2 - 0.5); person(m, { hip: [0, 0.80, 0], lean: 0.10, fat: 0.07, feet: { r: [0.02, 0, 0.13], l: [0, 0, -0.13] }, top: '#e9e4d6', bottom: '#59603a', shorts: 1, foot: '#f0c23c', hands: { r: [-0.18, 0.86, 0.06], l: [-0.18, 0.86, -0.06] }, elbow: [-0.6, -0.2, 0.9], head: { hat: 'coi', nod: -0.3, look: 0.2 } }); m.pop(); }, 1);
      m.cyl([0.36, 0, 0.42], [0.36, 0.16, 0.42], 0.05, 0.05, '#d8332a', 8); m.cyl([0.36, 0.16, 0.42], [0.36, 0.20, 0.42], 0.03, 0.03, '#e9ebee', 7); m.cyl([-0.32, 0, 0.44], [-0.32, 0.09, 0.44], 0.028, 0.034, '#c9882a', 6);
    } },
    dacau: { cap: 1, len: 3.2, f(m) {
      const S = [[-1.25, 0.10, 0, '#ffffff', '#2c6fc4', 'short'], [-0.42, -0.55, -PI / 2 + 0.3, '#ffd23f', '#23232a', 'short'], [1.25, 0.05, PI, '#e2413c', '#3a3f4d', 'none'], [0.45, 0.62, PI / 2 + 0.3, '#58b98a', '#33405c', 'short']], O = [0, 1, 2, 3];
      O.forEach((k) => { const s = S[k]; m.push(s[0], 0, s[1], s[2]); person(m, { hip: [0, 0.80, 0], lean: 0.08, walk: 1, kick: k + 1, shorts: k !== 1, fem: k === 1, top: s[3], sleeve: s[5], bottom: s[4], foot: '#f5f5f0', arm: { r: [J.OSC, 0.12, k, 2.1], l: [J.OSC, 0.12, k + 2, 2.1] }, hands: { r: [0.12, 0.96, 0.42], l: [0.12, 0.96, -0.42] }, head: { hair: k === 1 ? 'pony' : k === 2 ? 'bald' : 'short', hairCol: k === 2 ? '#c9c7c4' : HAIR, look: 0.3 } }); m.pop(); });
      O.forEach((k) => { const a = S[k], b = S[(k + 1) % 4], f = [a[0] + cos(a[2]) * 0.42, 0.42, a[1] - sin(a[2]) * 0.42], t = [b[0] + cos(b[2]) * 0.42, 0.42, b[1] - sin(b[2]) * 0.42]; m.j = { t: J.SHUTTLE, p: f, amp: t[0] - f[0], ph: k, yaw: 0, yaw2: t[2] - f[2], freq: 1 }; m.cyl([f[0], f[1], f[2]], [f[0], f[1] + 0.025, f[2]], 0.05, 0.05, '#e23b46', 8); for (let i = 0; i < 4; i++) { const q = i * PI / 2; m.loft([[f[0], f[1] + 0.02, f[2], 0.012], [f[0] + cos(q) * 0.05, f[1] + 0.15, f[2] + sin(q) * 0.05, 0.03, 0.006]], i % 2 ? '#ffffff' : '#ffc928', { n: 4 }); } m.off(); });
      // legs in LEG joints need no walking phase; bags on the kerb
      m.loft([[-0.55, 0.10, -0.72, 0.09, 0.12], [-0.35, 0.10, -0.72, 0.09, 0.12]], '#33507f', { n: 7 });
    } },
    // the xe ôm man asleep on his bike, feet on the handlebar, cap over the face
    ngu: { cap: 2, len: 2, f(m) {
      m.parked = 1; wave(m); m.limb([0.0, 0.25, 0.10], [-0.06, 0.0, 0.26], 0.014, 0.014, CHROME, 4);
      const sk = SKIN;
      m.joint(J.OSC, -0.2, 0.86, 0, 0.018, 0, 1.3); // breathing
      m.loft([[-0.70, 0.985, 0, 0.13, 0.08], [-0.52, 0.965, 0, 0.17, 0.115], [-0.30, 0.955, 0, 0.155, 0.135], [-0.10, 0.93, 0, 0.15, 0.115]], '#6e93b8', { n: 10 }); m.off();
      m.loft([[-0.12, 0.92, 0, 0.145, 0.10], [0.02, 0.92, 0, 0.14, 0.10]], '#4a4f3c', { n: 9 });
      for (const s of [-1, 1]) { m.loft([[0.0, 0.93, s * 0.08, 0.085], [0.24, 1.14 - (s < 0 ? 0.05 : 0), s * 0.10, 0.07], [0.50, 1.07, s * 0.06, 0.055]], '#4a4f3c', { n: 7 }); m.joint(J.OSC, 0.5, 1.07, s * 0.06, s > 0 ? 0.22 : 0.03, 0, 2.2); m.loft([[0.54, 1.07, s * 0.06, 0.045, 0.036], [0.59, 1.20, s * 0.07, 0.05, 0.028]], s > 0 ? sk : '#c98a4a', { n: 6 }); m.off(); }
      m.loft([[-0.62, 1.0, 0.16, 0.05], [-0.44, 1.02, 0.22, 0.045], [-0.26, 1.08, 0.06, 0.036]], sk, { n: 6 }); m.loft([[-0.62, 1.0, -0.16, 0.05], [-0.42, 1.04, -0.20, 0.045], [-0.28, 1.09, -0.02, 0.036]], sk, { n: 6 }); m.ball(-0.27, 1.09, 0.02, 0.05, 0.035, 0.05, sk, 6);
      m.ball(-0.88, 1.0, 0, 0.155, 0.12, 0.122, sk, 9); m.ball(-0.915, 0.985, 0, 0.135, 0.115, 0.13, HAIR, 8);
      m.joint(J.OSC, -0.95, 1.1, 0, 0.07, 0, 1.3); m.push(-0.86, 1.09, 0, 0, 0.12); m.loft([[0, 0, 0, 0.13, 0.135], [0, 0.07, 0, 0.115, 0.12], [0, 0.10, 0, 0.06]], '#c8281e', { n: 10, cap: 'nr', T: [0, 1, 0], ck: 0.2 }); m.loft([[0.10, 0.01, 0, 0.09, 0.012], [0.23, -0.01, 0, 0.07, 0.01]], '#9f1f17', { n: 6, ck: 0.5 }); m.pop(); m.off();
      // his spare helmet and board: XE ÔM
      m.ball(-0.78, 0.70, 0.20, 0.13, 0.11, 0.12, '#17a354', 9, { a0: 0.4 }); m.push(0.60, 0.50, 0.20, 0.0, 0, -0.08); m.box(0, 0, 0, 0.40, 0.22, 0.012, '#f3e9c9', 0); m.text('XE ÔM', -0.185, -0.07, 0.01, 0.105, '#1d4e89', 0.02); m.pop();
    } },
    // animals. bit1 walking cat, bit2 sitting cat, bit3 sleeping dog. B fur, C paws/belly
    pets: { cap: 6, len: 0.6, f(m) {
      const cat = (x, y, z, look) => { m.joint(J.YAW, x - 0.06, y, z, look, 0); m.ball(x, y, z, 0.082, 0.074, 0.088, 'B', 9); m.ball(x + 0.055, y - 0.02, z, 0.034, 0.026, 0.036, 'C', 6, { rows: 4 }); m.dot(x + 0.088, y - 0.008, z, 0.011, '#e88a8a'); for (const s of [-1, 1]) { m.loft([[x - 0.005, y + 0.045, z + s * 0.045, 0.034, 0.024], [x - 0.01, y + 0.095, z + s * 0.052, 0.006]], 'B*0.85', { n: 4, cap: 'n' }); m.glow = 0.5; m.dot(x + 0.066, y + 0.016, z + s * 0.03, 0.013, '#b6e05a'); m.glow = 0; } m.off(); };
      m.with(() => {
        m.loft([[-0.17, 0.235, 0, 0.062, 0.066], [-0.04, 0.23, 0, 0.066, 0.07], [0.11, 0.24, 0, 0.055, 0.062], [0.17, 0.265, 0, 0.04, 0.045]], 'B', { n: 8 }); m.loft([[-0.1, 0.195, 0, 0.05, 0.035], [0.1, 0.205, 0, 0.045, 0.035]], 'C', { n: 6 });
        [[0.12, 0.04, 0], [-0.15, 0.04, PI], [0.12, -0.04, PI], [-0.15, -0.04, 0]].forEach(l => { m.joint(J.SWING, l[0], 0.22, l[1], 1.25, l[2]); m.loft([[l[0], 0.21, l[1], 0.03], [l[0], 0.08, l[1], 0.021]], 'B', { n: 5 }); m.loft([[l[0], 0.07, l[1], 0.021], [l[0] + 0.012, 0.018, l[1], 0.022, 0.02]], 'C', { n: 5 }); });
        m.joint(J.TAIL, -0.20, 0.26, 0, 0.35, 0, 1.7); m.tube([[-0.20, 0.26, 0, 0.026], [-0.265, 0.285, 0, 0.024], [-0.31, 0.34, 0, 0.022], [-0.33, 0.42, 0, 0.021], [-0.32, 0.49, 0, 0.02], [-0.285, 0.545, 0, 0.018]], 0.02, 'B', 5); m.off(); cat(0.225, 0.315, 0, 0.5);
      }, 1);
      m.with(() => {
        m.loft([[-0.06, 0.05, 0, 0.10, 0.12], [-0.04, 0.13, 0, 0.095, 0.105], [0.0, 0.24, 0, 0.062, 0.062], [0.02, 0.29, 0, 0.045, 0.045]], 'B', { n: 9, T: [0, 1, 0] }); m.loft([[0.045, 0.24, 0, 0.04, 0.03], [0.06, 0.12, 0, 0.045, 0.03]], 'C', { n: 6 }); for (const s of [-1, 1]) { m.limb([0.05, 0.18, s * 0.035], [0.075, 0.03, s * 0.035], 0.026, 0.024, 'B', 5); m.ball(-0.04, 0.05, s * 0.09, 0.075, 0.055, 0.035, 'B', 6); }
        m.joint(J.TAIL, -0.15, 0.03, 0, 0.5, 0, 1.3); m.tube([[-0.14, 0.03, 0, 0.026], [-0.23, 0.025, 0.02, 0.024], [-0.29, 0.027, 0.09, 0.022], [-0.27, 0.03, 0.19, 0.02]], 0.02, 'B', 5); m.off(); cat(0.035, 0.36, 0, 0.9);
      }, 2);
      m.with(() => { // dog flat on its side like a rug, breathing
        m.joint(J.OSC, 0.3, 0.02, 0, 0.022, 0, 1.6); m.loft([[-0.30, 0.10, 0, 0.13, 0.09], [-0.10, 0.12, 0, 0.13, 0.11], [0.14, 0.13, 0, 0.14, 0.115], [0.28, 0.12, 0, 0.09, 0.09]], 'B', { n: 9 }); m.off();
        m.ball(0.42, 0.10, 0.03, 0.105, 0.085, 0.09, 'B', 8); m.loft([[0.48, 0.075, 0.05, 0.05, 0.045], [0.59, 0.055, 0.06, 0.035, 0.032]], 'C', { n: 6 }); m.dot(0.625, 0.065, 0.062, 0.022, '#1d1716'); m.box(0.49, 0.115, 0.115, 0.045, 0.01, 0.01, '#1d1716', 0); m.joint(J.OSC, 0.36, 0.15, 0.07, 0.25, 0, 0.9); m.loft([[0.37, 0.16, 0.07, 0.03, 0.02], [0.31, 0.10, 0.13, 0.035, 0.014]], 'B*0.7', { n: 5 }); m.off();
        for (const [x, z] of [[0.20, 0.16], [0.13, 0.20], [-0.28, 0.14], [-0.20, 0.19]]) m.loft([[x, 0.07, z - 0.04, 0.036], [x + 0.03, 0.04, z + 0.13, 0.028], [x + 0.07, 0.03, z + 0.19, 0.028]], 'C', { n: 5 }); m.joint(J.TAIL, -0.38, 0.1, 0, 0.18, 0, 0.7); m.tube([[-0.36, 0.11, 0, 0.035], [-0.48, 0.06, 0.03, 0.03], [-0.56, 0.035, 0.10, 0.018]], 0.03, 'B', 5); m.off();
      }, 3);
    } },
    sparrow: { cap: 16, len: 0.2, f(m) { // drawn a bit larger than life
      m.loft([[-0.085, 0.055, 0, 0.022, 0.014], [-0.03, 0.065, 0, 0.044, 0.042], [0.035, 0.082, 0, 0.042, 0.044], [0.065, 0.11, 0, 0.028, 0.028]], '#8a5c3a', { n: 7 }); m.ball(0.02, 0.055, 0, 0.055, 0.04, 0.038, '#e4d5ba', 6, { rows: 4 }); m.ball(0.066, 0.128, 0, 0.037, 0.034, 0.034, '#6b3d24', 7, { rows: 4 }); m.ball(0.078, 0.118, 0, 0.028, 0.02, 0.034, '#f0e7d6', 6, { rows: 3 }); m.loft([[0.098, 0.124, 0, 0.01], [0.128, 0.12, 0, 0.002]], '#2a2320', { n: 4, cap: 'n' });
      m.loft([[-0.08, 0.06, 0, 0.02, 0.008], [-0.17, 0.045, 0, 0.028, 0.006]], '#5b3a26', { n: 5 });
      for (const s of [-1, 1]) { m.joint(J.WING, 0.0, 0.09, s * 0.03, s); m.loft([[0.0, 0.09, s * 0.03, 0.045, 0.01], [-0.02, 0.09, s * 0.12, 0.04, 0.008], [-0.06, 0.09, s * 0.20, 0.012, 0.004]], '#6d452b', { n: 6, side: [1, 0, 0] }); m.off(); }
    } },
  };
  function basketWire(m, x, y, z) { m.loft([[x, y, z, 0.12, 0.12], [x + 0.02, y + 0.20, z, 0.16, 0.16]], '#cfd4da', { n: 9, e: 4, cap: 'fn', T: [0, 1, 0], k0: 0.7 }); }
  function umb(m) { // bit 3: umbrella
    m.with(() => { m.rod([0.12, 0.95, 0.20], [0.06, 1.95, 0.10], 0.012, '#d9dde2', 4); m.push(0.06, 1.72, 0.08); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = (i + 1) / 8 * TAU, c = colour(i % 2 ? 'C' : 'C*0.86'), R = 0.60, n0 = nrm([cos(a), 0.7, sin(a)]), n1 = nrm([cos(b), 0.7, sin(b)]), t = m.v([0, 0.27, 0], [0, 1, 0], c), u = m.v([cos(a) * R * 0.55, 0.19, sin(a) * R * 0.55], n0, c), w = m.v([cos(b) * R * 0.55, 0.19, sin(b) * R * 0.55], n1, c), p = m.v([cos(a) * R, 0, sin(a) * R], n0, c, 0.85), q = m.v([cos(b) * R, 0, sin(b) * R], n1, c, 0.85); m.ix.push(t, u, w, u, p, q, u, q, w); } m.pop(); m.limb([0.02, 1.2, 0.17], [0.12, 1.02, 0.21], 0.05, 0.04, 'B', 5); }, 3);
  }

  /* ---------------------------------------------------------------- shaders */
  const VPARS = `
attribute vec4 aP,aQ,aR,iA,iB,iC; uniform float uT,uNight,uWind; varying vec3 vGl; varying float vFade;
vec3 lUnp(float f){ vec3 c=vec3(mod(floor(f/65536.),256.),mod(floor(f/256.),256.),mod(f,256.))/255.; return c*c*(c*.305+.695)+c*.0125; }
void lRot(inout vec3 p,inout vec3 n,vec3 o,vec3 k,float a){ float c=cos(a),s=sin(a); vec3 v=p-o; p=o+v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c); }
float lPulse(float u){ u=fract(u); return smoothstep(0.,.10,u)*(1.-smoothstep(.28,.40,u)); }
void lAnim(inout vec3 p,inout vec3 n){
  float t=uT+iA.z*7.31, ty=aP.x; vec3 o=aP.yzw, ax=vec3(sin(aR.z),0.,cos(aR.z)); float amp=aR.x, ph=aR.y, fr=aR.w, sp=iA.y;
  if(aQ.w>.5 && mod(floor(iA.w/exp2(aQ.w-1.)+.001),2.)<.5){ p=vec3(0.,-3.,0.); return; }
  float g=iB.x, W=iB.w;
  if(ty>.5){
    if(ty<1.5) lRot(p,n,o,vec3(0.,0.,1.),-iA.x*amp);
    else if(ty<2.5){ float s=sin(g+ph), k=smoothstep(o.y-.30,o.y-.44,p.y); lRot(p,n,vec3(o.x,o.y-.37,o.z),ax,-k*W*2.1*max(0.,cos(g+ph))); lRot(p,n,o,ax,W*s); }
    else if(ty<3.5) lRot(p,n,o,ax,amp*W*sin(g+ph));
    else if(ty<4.5) lRot(p,n,o,ax,amp*sin(t*fr+ph));
    else if(ty<5.5) lRot(p,n,o,vec3(0.,1.,0.),amp*1.3*sin(t*.41+ph+1.7*sin(t*.23+ph))); 
    else if(ty<6.5){ float w=amp*(sp*1.1+uWind); p+=vec3(-w*(.35+.35*sin(t*9.+p.y*7.)),w*(.5+.6*sin(t*12.+p.x*8.+p.z*3.)),w*.45*sin(t*10.+p.y*9.+p.x*5.)); }
    else if(ty<7.5){ lRot(p,n,o,vec3(0.,0.,1.),amp*(sin(t*1.7+ph)*(.5+uWind)+sp*.9+.35*W*sin(g*2.+ph))); lRot(p,n,o,vec3(1.,0.,0.),amp*.8*sin(t*2.3+ph*1.7)); }
    else if(ty<9.5){ float a=ph-iA.x*1.7; vec2 f=vec2(.24,-.60)+.11*vec2(cos(a),sin(a)); float d=min(length(f),.799); vec2 u=f/length(f); vec2 kn=u*d*.5+vec2(-u.y,u.x)*sqrt(max(0.,.16-d*d*.25));
      if(ty<8.5) lRot(p,n,o,vec3(0.,0.,1.),atan(kn.x,-kn.y)); else { vec2 e=f-kn; lRot(p,n,o,vec3(0.,0.,1.),atan(e.x,-e.y)); p.xy+=kn; } }
    else if(ty<10.5) lRot(p,n,o,ax,amp*lPulse(t*fr+ph));
    else if(ty<11.5) { float f=iB.y; vec3 q=p-o; q.z*=mix(.35,1.,f); q.x-=abs(p.z-o.z)*.55*(1.-f); p=o+q; lRot(p,n,o,vec3(1.,0.,0.),-amp*mix(-.75,.95*sin(t*42.),f)); }
    else if(ty<12.5){ float b=sin(g*2.+ph); p.y+=amp*b*step(.01,W); lRot(p,n,o,vec3(0.,0.,1.),fr*sin(g+ph*2.)*step(.01,W)+.02*sin(t*1.3+ph)); }
    else if(ty<13.5){ float T=.95, q=mod(uT-ph*T+2.*T,4.*T)-2.*T, a=exp(-q*q*38.), k=smoothstep(o.y-.30,o.y-.44,p.y); lRot(p,n,vec3(o.x,o.y-.37,o.z),ax,-k*.75*a); lRot(p,n,o,ax,1.05*a); }
    else if(ty<14.5){ float s=uT/.95, u=fract(s); if(abs(mod(floor(s),4.)-ph)>.5){ p=vec3(0.,-3.,0.); } else { lRot(p,n,o,vec3(0.,0.,1.),(u-.5)*1.6*sign(amp+.01)); p+=vec3(amp*u,5.4*u*(1.-u),aR.z*u); } }
    else if(ty<15.5){ float d=length(p-o); lRot(p,n,o,vec3(0.,1.,0.),amp*d*4.*sin(t*fr-d*5.)); }
    else { float x=p.x-o.x; p.y+=amp*(x*x*1.35-.12)*sin(g*2.+ph)*step(.01,W); }
  }
  if(aQ.x>9.5) p.y-=.80*(1.-cos(W*sin(g)));
}`;
  function patch(mat, U) {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VPARS)
        .replace('#include <color_vertex>', `#include <color_vertex>
          float lSl=mod(aQ.x,10.); if(lSl>.5) vColor.rgb*=lUnp(lSl<1.5?iC.x:lSl<2.5?iC.y:lSl<3.5?iC.z:iC.w);
          vGl=vec3(aQ.y,aQ.z,0.); vFade=iB.z;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal), lP=position; lAnim(lP,objectNormal);')
        .replace('#include <begin_vertex>', 'vec3 transformed=lP;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGl; varying float vFade; uniform float uNight,uRain; uniform vec3 uRim;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vFade<.995 && fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=vFade) discard;')
        // closed shapes: never flip normals, so a mirrored (negative determinant) pass looks right too
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
        .replace('#include <emissivemap_fragment>', `
          float lF=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.); lF*=lF;
          totalEmissiveRadiance+=diffuseColor.rgb*(vGl.x*(.18+2.1*uNight)+vGl.y*uNight*vec3(2.5,1.62,.80)+uNight*vec3(.13,.115,.14));
          totalEmissiveRadiance+=(diffuseColor.rgb*.8+.04)*uRim*lF;`);
    };
    mat.customProgramCacheKey = () => 'pho-life-1'; return mat;
  }
  const FXV = `attribute vec4 iP,iS,iK; varying vec4 vK; varying vec2 vU; varying float vM; uniform float uT;
#include <common>
#include <fog_pars_vertex>
`;
  const FXF = `varying vec4 vK; varying vec2 vU; varying float vM;
#include <common>
#include <fog_pars_fragment>
float lFog(){
#ifdef USE_FOG
 #ifdef FOG_EXP2
  return exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
 #else
  return 1.-smoothstep(fogNear,fogFar,vFogDepth);
 #endif
#else
 return 1.;
#endif
}
`;
  const FXO = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

  /* ---------------------------------------------------------------- create */
  const PAL = {
    bike: ['#c8281e', '#1f4fa3', '#22252c', '#a3172b', '#2b6d4f', '#d9dce2', '#6b1f33', '#1b3a6b'],
    scoot: ['#f2e6c9', '#8fd0c4', '#f3b7bd', '#c8281e', '#f4f4f0', '#6f9fc4', '#e8c04a'],
    shirt: ['#f4f1e6', '#7fb2e0', '#e0784a', '#58b98a', '#d8d2c0', '#c9574a', '#40618f', '#f0c23c', '#9a86c4'],
    coat: ['#f08fb0', '#8fb6e8', '#c79be0', '#f2b46a', '#7fcab4', '#ef8f86'], skirt: ['#7a4fa0', '#2f6d9c', '#c04a72', '#3a7a62', '#4b4f7a'],
    mask: ['#f7f1ea', '#f6a9bd', '#9fcbe8', '#4b4f63'], helmet: ['#f3f0e6', '#e2413c', '#2f7ad1', '#ffc928', '#23232a', '#ff7ab0', '#17a354'],
    pants: ['#33405c', '#2b2d38', '#6b5a45', '#4a4f3c', '#59627a'], poncho: ['#2f9e6b', '#3b78d8', '#f2c21f', '#e85d8c', '#7a5bc4', '#39b7c4', '#f07a2a'],
    dress: ['#e2577f', '#3a7a92', '#f2b83c', '#6d4a9c', '#d8553c', '#2f6d5a'], ba: ['#b0528a', '#5a4fa0', '#c9574a', '#2f7a72', '#8a5bb0'],
    aodai: ['#fbfaf5', '#fbfaf5', '#fdf6ea', '#e9eef8'], tet: ['#d9262e', '#f2b41f', '#e8527f', '#d9262e', '#2f9e86'], cat: ['#e08a35', '#2a262a', '#8d8a8c', '#f1e7d6', '#b9763a'], paw: ['#fff6e6', '#f4f1ea', '#ffffff', '#e9c9a0', '#fff6e6'], dog: ['#d79a53', '#3a3030', '#efe3cc', '#a8682f'],
    balloon: ['#e8232f', '#ffc21f', '#2f9be8', '#ff5fa2'],
  };
  const pk = {}; for (const k in PAL) pk[k] = PAL[k].map(h => parseInt(h.slice(1), 16));

  const HB = [0.10, 0.04, 0.03, 0.03, 0.05, 0.22, 0.55, 0.98, 1.0, 0.72, 0.60, 0.66, 0.62, 0.50, 0.52, 0.58, 0.72, 1.0, 1.0, 0.78, 0.66, 0.55, 0.38, 0.22, 0.10];
  const HP = [0.06, 0.0, 0.0, 0.0, 0.05, 0.55, 0.85, 1.0, 0.95, 0.75, 0.6, 0.6, 0.45, 0.35, 0.45, 0.6, 0.85, 1.0, 1.0, 0.95, 0.85, 0.6, 0.3, 0.14, 0.06];
  const curve = (T, h) => { h = ((h % 24) + 24) % 24; const i = Math.floor(h); return lerp(T[i], T[i + 1], h - i); };
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };

  const RANGE = 38, CELL = 13.2, NV = 6;

  function create(THREE, scene, opts) {
    opts = opts || {}; const group = new THREE.Group(); group.name = 'pho-life'; scene.add(group);
    const U = { uT: { value: 0 }, uNight: { value: 0 }, uWind: { value: 0.2 }, uRain: { value: 0 }, uRim: { value: new THREE.Color(0, 0, 0) } };
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), U);
    let S = {}, quality = null, high = true; const stats = { buildMs: 0, tris: 0, calls: 0 };

    function buildModels(q) {
      const t0 = now(); for (const k in S) { group.remove(S[k].mesh); S[k].mesh.geometry.dispose(); S[k].mesh.dispose(); } S = {};
      for (const k in MODELS) {
        const d = MODELS[k], m = new M(q); d.f(m); const g = m.build(THREE), cap = d.cap;
        const A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
        for (const a of [A, B, C]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iB', B); g.setAttribute('iC', C);
        const mesh = new THREE.InstancedMesh(g, mat, cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.name = 'life-' + k; group.add(mesh);
        S[k] = { mesh, m: mesh.instanceMatrix.array, A: A.array, B: B.array, C: C.array, at: [A, B, C], n: 0, cap, tris: g.index.count / 3 };
      }
      stats.buildMs = now() - t0;
    }
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

    /* ---- light and shadow cards: three small instanced draws */
    const fxGeo = (base, cap) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); if (base.attributes.uv) g.setAttribute('uv', base.attributes.uv); const o = { g, cap, n: 0 };
      for (const k of ['iP', 'iS', 'iK']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); o[k] = a.array; o['_' + k] = a; } return o;
    };
    const fxMat = (v, f, extra) => new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { uT: U.uT }), vertexShader: FXV + v, fragmentShader: FXF + f, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, extra));
    const quad = new THREE.PlaneGeometry(2, 2);
    // ground cards: contact shadows (alpha) and light pools (additive). iP = pos + yaw sign, iS = half length, half width, kind
    const ground = fxGeo(quad, 72), groundM = fxMat(`void main(){ vU=position.xy; vK=iK; vM=iS.z; vec3 w=vec3(iP.x+position.x*iS.x,iP.y,iP.z-position.y*iS.y); if(cameraPosition.y<iP.y) w=vec3(0.); vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, `void main(){ float a; if(vM<.5){ float r=length(vU); a=1.-smoothstep(.15,1.,r); a*=a*.6+.4; } else { float x=(vU.x*sign(vM-2.))*.5+.5; float w=mix(.16,1.,smoothstep(0.,.75,x)); a=smoothstep(0.,.10,x)*pow(max(0.,1.-x),1.35)*exp(-vU.y*vU.y/(w*w)*3.2)*2.2; } a*=lFog(); gl_FragColor=vec4(vK.rgb*a,vK.a*a);${FXO}}`, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const groundMesh = new THREE.Mesh(ground.g, groundM);
    // beams: open cone along +x, length 1
    const cg = new THREE.CylinderGeometry(1, 0.06, 1, 18, 5, true); cg.rotateZ(-PI / 2); cg.translate(0.5, 0, 0);
    const beam = fxGeo(cg, 24), beamM = fxMat(`void main(){ vU=vec2(position.x,0.); vK=iK; float r=length(position.yz); vec3 n=normalize(vec3(-.12*iP.w,position.y,position.z)); vec3 w=vec3(iP.x+position.x*iS.x*iP.w,iP.y+position.y*iS.y-position.x*iS.z,iP.z+position.z*iS.y); vec4 mvPosition=viewMatrix*vec4(w,1.); vec3 v=normalize(cameraPosition-w); vM=abs(dot(n,v)); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, `void main(){ float x=vU.x; float a=pow(max(0.,1.-x),2.)*smoothstep(0.,.03,x+.02)*vM*vM*lFog(); gl_FragColor=vec4(vK.rgb*a,0.);${FXO}}`);
    const beamMesh = new THREE.Mesh(beam.g, beamM);
    // sprites turned to the camera in the shader: lamp halos (additive) and smoke/steam (alpha)
    const halo = fxGeo(quad, 56), haloM = fxMat(`void main(){ vU=position.xy; vK=iK; vM=iS.z; vec4 mvPosition=viewMatrix*vec4(iP.xyz,1.); mvPosition.xy+=position.xy*iS.xy; mvPosition.z+=.12; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, `void main(){ float r=length(vU); float a=max(0.,1.-r); if(vM>.5){ gl_FragColor=vec4(vK.rgb,1.);${FXO} gl_FragColor*=a*a*vK.a*lFog(); return; } a=a*a*a+.9*smoothstep(.16,.05,r); a*=lFog(); gl_FragColor=vec4(vK.rgb*a,0.);${FXO}}`);
    const haloMesh = new THREE.Mesh(halo.g, haloM);
    [groundMesh, beamMesh, haloMesh].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 3 + i; m.name = 'life-fx' + i; group.add(m); });
    function fx(o, x, y, z, w, a, b, c, d, r, g, bl, al) { const i = o.n; if (i >= o.cap || abs(x - cullX) > cullW + 6) return; o.n++; let k = i * 4; o.iP[k] = x; o.iP[k + 1] = y; o.iP[k + 2] = z; o.iP[k + 3] = w; o.iS[k] = a; o.iS[k + 1] = b; o.iS[k + 2] = c; o.iS[k + 3] = d; o.iK[k] = r; o.iK[k + 1] = g; o.iK[k + 2] = bl; o.iK[k + 3] = al; }
    const shadow = (x, y, z, a, b, k) => fx(ground, x, y + 0.02, z, 0, a, b, 0, 0, 0, 0, 0, k);

    /* ---- one instance: position, heading (yaw), roll, scale */
    let cullX = 0, cullW = 27; // instances outside the picture are not submitted
    function put(key, x, y, z, yaw, roll, sc, a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3) {
      const s = S[key]; if (s.n >= s.cap || abs(x - cullX) > cullW) return; const i = s.n++, o = i * 16, q = i * 4, m = s.m, c = cos(yaw), d = sin(yaw), e = cos(roll), f = sin(roll);
      m[o] = c * sc; m[o + 1] = 0; m[o + 2] = -d * sc; m[o + 3] = 0; m[o + 4] = d * f * sc; m[o + 5] = e * sc; m[o + 6] = c * f * sc; m[o + 7] = 0; m[o + 8] = d * e * sc; m[o + 9] = -f * sc; m[o + 10] = c * e * sc; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      const A = s.A, B = s.B, C = s.C; A[q] = a0; A[q + 1] = a1; A[q + 2] = a2; A[q + 3] = a3; B[q] = b0; B[q + 1] = b1; B[q + 2] = b2; B[q + 3] = b3; C[q] = c0; C[q + 1] = c1; C[q + 2] = c2; C[q + 3] = c3;
    }

    /* ---- moving actors */
    const R = Pho.rng('life' + (opts.seed === undefined ? Math.floor(Date.now() / 1000) : opts.seed)), pick = a => a[Math.floor(R() * a.length)];
    // lanes: dir, z range, base height, walkers?
    const LANES = [{ d: -1, z0: 4.5, z1: 6.2, y: 0, n: 12, w: 0 }, { d: 1, z0: 7.9, z1: 9.5, y: 0, n: 5, w: 0 }, { d: 1, z0: 2.70, z1: 2.82, y: 0.16, n: 5, w: 1 }, { d: -1, z0: 3.30, z1: 3.48, y: 0, n: 4, w: 1 }];
    const act = [];
    LANES.forEach((L, li) => { for (let i = 0; i < L.n; i++) act.push({ li, L, i, on: false, wait: 0, key: 'wave', x: 0, z: L.z0, zt: L.z0, v: 0, vd: 5, len: 2, dist: 0, seed: 0, mask: 0, a: 0, b: 0, c: 0, d: 0, amp: 0, sc: 1, k: 1, roll: 0, prev: '' }); });
    const E = { h: 12, rain: 0, night: 0, tet: false, lo: -38, hi: 38, wet: false };
    let bikeSerial = Math.floor(R() * 20);
    function oddKey() { // the absurd loads, at most one of each at a time
      const list = E.tet ? 'peach kumquat peach kumquat balloons fridge' : 'water balloons fridge water family balloons'; const a = list.split(' ')[Math.floor(R() * 6)]; for (const o of act) if (o.on && o.key === a) return null; return a;
    }
    const ODD = { water: 1, balloons: 1, fridge: 1, peach: 1, kumquat: 1 };
    function dress(o) { // choose what this actor is
      const L = o.L, h = E.h, late = h >= 23 || h < 4.6; o.seed = R() * 100; o.mask = 0; o.sc = 1; o.amp = 0; let key;
      if (!L.w) {
        bikeSerial++; const near = o.li === 1, r = R();
        if (late) key = E.wet && r < 0.7 ? 'poncho' : r < 0.5 ? 'wave' : 'xeom';
        else if (E.wet) key = r < 0.80 ? 'poncho' : r < 0.9 ? 'xeom' : 'wave';
        else {
          if (!near && bikeSerial % (E.tet ? 3 : 4) === 0) key = oddKey(); // loads only in the far lane: they are tall
          if (!key && !near && r < 0.10 && h > 7 && h < 22) { key = 'xichlo'; for (const q of act) if (q.on && q.key === 'xichlo') key = null; }
          if (!key) key = r < 0.34 ? 'wave' : r < 0.62 ? 'ninja' : r < 0.74 ? 'family' : r < 0.88 ? 'xeom' : (h > 5.5 && h < 19 && !near) ? 'aodai' : 'wave';
          if (key === 'ninja' && (h > 19.5 || h < 5.5)) key = 'wave';
        }
        if (S[key].cap <= countKey(key)) key = 'wave';
        const rush = (h > 7 && h < 9) || (h > 17 && h < 19);
        o.vd = near ? 7.5 + R() * 2.5 : rush ? 4.0 + R() * 2.2 : 5.0 + R() * 2.6; if (ODD[key]) o.vd = 3.6 + R(); if (key === 'xichlo') o.vd = 1.9; if (key === 'aodai') o.vd = 2.9; if (E.wet) o.vd *= 0.85;
        o.a = pick(key === 'ninja' ? pk.scoot : pk.bike); o.b = pick(pk.shirt); o.c = pick(pk.helmet); o.d = pick(pk.pants);
        if (key === 'wave') o.mask = (R() < 0.45 ? 1 : 0) + (R() < 0.3 ? 4 : 0) + (R() < 0.5 ? 8 : 0), o.mask += (o.mask & 1) ? 0 : R() < 0.35 ? 2 : 0;
        if (key === 'ninja') { o.b = pick(pk.coat); o.d = pick(pk.skirt); o.mask = R() < 0.3 ? 1 : R() < 0.45 ? 2 : 0; }
        if (key === 'family') { o.d = pick(pk.coat); } if (key === 'xeom') o.mask = R() < 0.5 ? 1 : 0;
        if (key === 'poncho') { o.b = pick(pk.poncho); o.mask = R() < 0.6 ? 2 : 1; o.d = pick(pk.helmet); }
        if (key === 'aodai') { o.b = pick(E.tet ? pk.tet : pk.aodai); o.d = 0xb06fc0; }
        o.zt = L.z0 + R() * (L.z1 - L.z0); if (key === 'xichlo') o.zt = L.z0;
      } else {
        const r = R(), dawn = h >= 4.6 && h < 7.2;
        if (late) key = 'pets';
        else if (E.wet) key = r < 0.4 ? 'man' : r < 0.85 ? 'woman' : 'ba';
        else if (dawn) key = r < 0.62 ? 'ba' : r < 0.8 ? 'ganh' : r < 0.9 ? 'flowers' : 'man';
        else if (h < 20) key = r < 0.17 ? 'ganh' : r < 0.29 ? 'flowers' : r < 0.40 ? 'kid' : r < 0.52 ? 'pets' : r < 0.70 ? 'man' : r < 0.90 ? 'woman' : 'ba';
        else key = r < 0.14 ? 'pets' : r < 0.24 ? 'banhmi' : r < 0.58 ? 'man' : r < 0.94 ? 'woman' : 'ganh';
        if (h >= 22 && h < 23.9 && R() < 0.35) key = 'banhmi'; if ((h >= 22.5 || h < 4.6) && o.li === 3 && o.i === 0) key = 'sweeper'; if (h < 4.6 && o.li === 3 && o.i > 0) key = 'pets';
        if (key === 'pets' && !late && countKey('pets') > 0) key = 'woman'; if (key !== 'pets' && S[key].cap <= countKey(key)) key = R() < 0.5 ? 'woman' : 'man';
        o.b = pick(pk.shirt); o.d = pick(pk.pants); o.c = pick(pk.helmet); o.a = pick(pk.dress); o.vd = 0.95 + R() * 0.45; o.amp = 0.42;
        if (key === 'woman') { o.d = pick(pk.dress); o.b = pick(R() < 0.5 ? pk.shirt : pk.mask); } if (key === 'ba') { o.b = pick(pk.ba); o.vd = 1.35; }
        if (key === 'man' || key === 'woman') o.mask = R() < 0.6 ? 8 : 0; if (E.wet) o.mask |= 4;
        if (key === 'ganh') { o.mask = R() < 0.6 ? 1 : 2; o.b = pick(pk.ba); o.d = pick(pk.mask); o.vd = 1.15; o.amp = 0.33; }
        if (key === 'flowers') { o.b = pick(pk.ba); o.d = pick(pk.mask); o.vd = 0.85; o.amp = 0.36; } if (key === 'banhmi') { o.b = 0x59627a; o.vd = 0.7; o.amp = 0.32; }
        if (key === 'kid') { o.sc = 0.64; o.vd = 1.5; o.amp = 0.55; o.c = pick(pk.balloon); } if (key === 'sweeper') { o.vd = 0.28; o.amp = 0.22; }
        if (key === 'pets') { const i = Math.floor(R() * pk.cat.length); o.b = pk.cat[i]; o.c = pk.paw[i]; o.mask = 1; o.vd = 0.75; o.amp = 0.36; o.sc = 1.18; }
        o.zt = L.z0 + R() * (L.z1 - L.z0); if (key === 'pets' && o.li === 2) o.zt = 2.86;
      }
      o.key = key; o.len = MODELS[key].len; o.vd *= 0.92 + R() * 0.16; o.v = o.vd; o.z = o.zt; o.roll = 0; o.dist = R() * 5;
      // stride: distance per radian of walk phase, from leg length and amplitude (no skating)
      o.k = key === 'pets' ? TAU / 0.42 : TAU / (4 * 0.76 * sin(o.amp || 0.4)) / o.sc;
    }
    function countKey(k) { let n = 0; for (let i = 0; i < act.length; i++) if (act[i].on && act[i].key === k) n++; return n; }
    function clear(o, x) { for (let i = 0; i < act.length; i++) { const q = act[i]; if (q !== o && q.on && q.li === o.li && abs(q.x - x) < (q.len + o.len) * 0.5 + (o.L.w ? 1.2 : 1.6)) return false; } return true; }
    function want(o) { // how many of this lane should exist now
      const L = o.L, d = L.w ? curve(HP, E.h) * (1 - 0.6 * E.rain) : curve(HB, E.h) * (1 - 0.35 * E.rain); let n = d * L.n; if (o.li === 1) n = d * d * L.n;
      if (o.li === 0) n = max(n, 1); if (o.li === 2) n = max(n, 1); if (o.li === 3 && (E.h >= 22.5 || E.h < 4.6)) n = max(n, 1);
      return o.i < Math.round(n - 0.01);
    }
    function seedAll(cam) { for (let i = 0; i < act.length; i++) act[i].on = false; for (let i = 0; i < act.length; i++) { const o = act[i]; o.wait = R() * 2.5; if (!want(o)) continue; dress(o); for (let t = 0; t < 12; t++) { o.x = cam + (R() * 2 - 1) * RANGE; if (clear(o, o.x) && o.x > E.lo && o.x < E.hi) { o.on = true; break; } } } }

    /* ---- fixed vendors: the same cell always has the same people */
    const KINDS = ['trada', 'cotuong', 'ngu', 'trada', 'dacau', 'trada', 'dog', 'ngu', 'cotuong', 'dacau'];
    const ven = []; for (let i = 0; i < NV + 2; i++) ven.push({ cell: 1e9, kind: 'trada', x: 0, z: 0, yaw: 0, f: 0, seed: 0, cat: 0, cx: 0, cz: 0, cyaw: 0, ci: 0, cf: 0 });
    function openNow(k) {
      const h = E.h, r = E.wet;
      if (k === 'trada') return h > 6 && h < 23.3; if (k === 'cotuong') return !r && h > 6.5 && h < 21.5; if (k === 'dacau') return !r && ((h > 5.5 && h < 8.7) || (h > 15.7 && h < 21)); if (k === 'ngu') return !r && h > 9 && h < 23.8; return !r;
    }
    function setCell(v, c) {
      v.cell = c; const p = ((c % 10) + 10) % 10; v.kind = KINDS[(p * 3 + Math.floor(hash(Math.floor(c / 10), 5) * 10)) % 10]; if (c === 0) v.kind = 'trada'; v.seed = hash(c, 1) * 50; v.x = Math.round(c * 3 + (hash(c, 2) - 0.5) * 1.6) * 4.4 + 2.2 + (hash(c, 3) - 0.5) * 0.6; v.yaw = 0; v.z = 1.85; // house.js puts its furniture at z 0.7..1.2: stay in front of it, behind the walkers
     
      if (v.kind === 'dacau') { v.z = 1.80; } if (v.kind === 'cotuong') v.z = 1.95; if (v.kind === 'ngu') { v.z = 1.85; v.yaw = hash(c, 6) < 0.5 ? 0.12 : PI - 0.12; } if (v.kind === 'dog') { v.z = 1.75 + hash(c, 7) * 0.3; v.yaw = hash(c, 6) < 0.5 ? 0.2 : PI + 0.2; }
      v.cat = hash(c, 8) < 0.55 ? 1 : 0; v.cx = v.x + (hash(c, 9) < 0.5 ? -1 : 1) * 3.1; v.cz = 1.55 + hash(c, 10) * 0.6; v.cyaw = -PI / 2 + (hash(c, 11) - 0.5) * 2; v.ci = Math.floor(hash(c, 12) * pk.cat.length); v.f = -1; v.cf = -1;
    }

    /* ---- sparrows on the power line */
    const birds = []; for (let i = 0; i < 14; i++) birds.push({ g: i < 8 ? 0 : 1, x: 0, y: 0, z: 0, t: -1, T: 1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, up: 1, dir: 1, seed: i * 3.7, hop: 0, on: true, hx: 0 });
    const perch = { y: 0, z: 0 }; let flock = [1e9, 1e9], scare = [6, 11];
    // wire shape: opts.perch(x, out) / env.perch(x, out) fills out.y/out.z. Default: a sagging line above the kerb
    function perchAt(x, env) { const f = env.perch || opts.perch; if (f) f(x, perch); else { const s = 11, u = ((x / s) % 1 + 1) % 1; perch.y = 6.25 - 1.6 * u * (1 - u); perch.z = 2.6; } return perch; }

    let last = null, camV = 0, T = 0, first = true, tetAuto = false; { const d = new Date(), k = (d.getMonth() + 1) * 100 + d.getDate(); tetAuto = k >= 115 && k <= 220; }

    function update(dt, t, env) {
      dt = min(dt || 0, 0.1); T = t % 3600; U.uT.value = T; const cam = env.camX || 0, night = env.night || 0, rain = env.rain || 0;
      E.h = ((env.hour === undefined ? 12 : env.hour) % 24 + 24) % 24; E.rain = rain; E.night = night; E.wet = rain > 0.25; E.tet = env.tet === undefined ? tetAuto : !!env.tet; E.lo = env.minX === undefined ? -1e9 : env.minX; E.hi = env.maxX === undefined ? 1e9 : env.maxX;
      U.uNight.value = night; U.uRain.value = rain; U.uWind.value = 0.18 + rain * 0.35; U.uRim.value.setRGB(0.10 + 0.62 * night + rain * 0.12, 0.10 + 0.40 * night + rain * 0.16, 0.10 + 0.27 * night + rain * 0.20);
      if (last === null || abs(cam - last) > 20 || env.reseed) { last = cam; camV = 0; seedAll(cam); first = true; }
      if (dt > 0) camV = lerp(camV, (cam - last) / dt, 0.35); last = cam;
      for (const k in S) S[k].n = 0; ground.n = beam.n = halo.n = 0; cullX = cam; cullW = env.viewHalf ? env.viewHalf + 2.5 : 25;
      puff = 0.75 - 0.55 * night; const lit = smooth(0.25, 0.6, max(night, rain * 0.6)), shK = 0.52 * (1 - 0.45 * night) * (1 - 0.35 * rain), lo = cam - RANGE, hi = cam + RANGE;

      for (let i = 0; i < act.length; i++) {
        const o = act[i], L = o.L;
        if (!o.on) {
          o.wait -= dt; if (o.wait > 0 || !want(o) || stats.tris > (high ? 50000 : 27000)) continue; dress(o); // triangle budget: arrivals wait off stage
          const rel = L.d * o.vd - camV; o.x = rel > 0 ? lo + 0.5 : hi - 0.5; if (o.x < E.lo || o.x > E.hi || !clear(o, o.x)) { o.wait = 0.4 + R() * 0.8; continue; } o.on = true;
        }
        // follow the one in front, swing out to overtake
        let v = o.vd, side = 0;
        for (let k = 0; k < act.length; k++) { const q = act[k]; if (q === o || !q.on || q.li !== o.li) continue; const gap = (q.x - o.x) * L.d - (q.len + o.len) * 0.5; if (gap < -1 || gap > 7) continue; const dz = q.z - o.z; if (abs(dz) < (L.w ? 0.3 : 0.95)) { if (gap < 5) v = min(v, max(0, q.v + (gap - 0.7) * 0.9)); if (q.vd < o.vd) side = q.z > (L.z0 + L.z1) / 2 ? L.z0 : L.z1; } }
        if (!L.w && side) o.zt = side;
        o.v += clamp(v - o.v, -6 * dt, 2.2 * dt); if (o.v < 0) o.v = 0; const dx = o.v * dt * L.d; o.x += dx; o.dist += o.v * dt;
        let vz = 0; if (!L.w) { const w = o.zt + sin(T * 0.55 + o.seed) * 0.16; vz = clamp((w - o.z) * 1.2, -0.9, 0.9); o.z += vz * dt; }
        if (o.x < lo || o.x > hi) { // left the stage
          const own = (o.x > hi) === (L.d > 0) && abs(camV) < o.v; if (own || !want(o)) { o.on = false; o.wait = R() * (L.w ? 5 : 2.6); } else { o.x += o.x > hi ? -2 * RANGE : 2 * RANGE; const x = o.x; o.on = false; dress(o); o.x = x; o.on = clear(o, x); if (!o.on) o.wait = 0.3; }
          if (!o.on) continue;
        }
        const e = min(o.x - E.lo, E.hi - o.x); if (e < 0) { o.on = false; o.wait = 1 + R(); continue; } const fade = e < 4 ? e / 4 : 1;
        const sp = L.w ? 0.15 : clamp(o.v / 8, 0, 1), yaw = (L.d > 0 ? 0 : PI) - (L.w ? 0 : vz / max(o.v, 1.5) * L.d) * (L.d > 0 ? 1 : 1) * 0.8;
        o.roll = lerp(o.roll, clamp(vz * L.d * 0.22, -0.2, 0.2), min(1, dt * 5)); const big = o.key === 'xichlo' ? 0 : 1, wob = big * (L.w ? 0 : sin(T * 1.9 + o.seed) * 0.014);
        const y = L.y + (L.w ? 0 : abs(sin(o.dist * 2.1 + o.seed)) * 0.008);
        put(o.key, o.x, y, o.z, yaw, (o.roll + wob) * big, o.sc, o.dist, sp, o.seed, o.mask, o.dist * o.k, 0, fade, L.w ? o.amp : 0, o.a, o.b, o.c, o.d);
        const hl = o.key === 'pets' ? 0.32 : L.w && o.len < 1 ? 0.30 : o.len * 0.52; shadow(o.x, L.y, o.z, hl, o.key === 'xichlo' ? 0.62 : o.key === 'pets' ? 0.13 : L.w ? 0.30 : 0.36, shK * fade);
        if (lit > 0.01 && !L.w && o.key !== 'aodai' && o.key !== 'xichlo') {
          const d = L.d, hx = o.x + d * 0.70, hy = o.key === 'ninja' ? 0.99 : 0.925, K = lit * fade;
          const Q = K * (0.4 + 0.6 * night); fx(beam, hx, hy, o.z, d, 4.6, 0.95, 0.42, 0, 0.25 * Q, 0.20 * Q, 0.12 * Q, 0); fx(ground, o.x + d * 3.9, 0.025, o.z, 0, 3.2, 1.35, d > 0 ? 3 : 1, 0, 0.36 * Q, 0.27 * Q, 0.15 * Q, 0);
          fx(halo, hx + d * 0.03, hy, o.z, 0, 0.42, 0.42, 0, 0, 1.0 * K, 0.80 * K, 0.50 * K, 0); fx(halo, o.x - d * 0.85, 0.74, o.z, 0, 0.24, 0.24, 0, 0, 0.9 * K, 0.10 * K, 0.05 * K, 0);
        }
        if (o.key === 'banhmi') { const x = o.x - L.d * 0.42, f = (0.9 + 0.1 * sin(T * 9)) * night * fade; fx(halo, x, L.y + 1.62, o.z + 0.12 * L.d, 0, 0.75, 0.75, 0, 0, 1.0 * f, 0.62 * f, 0.24 * f, 0); shadowPool(x, L.y, o.z, 1.7, 0.62 * f); steam(x - L.d * 0.2, L.y + 1.35, o.z, 0, fade); }
      }

      /* vendors */
      const c0 = Math.round(cam / CELL) - (NV >> 1);
      for (let i = 0; i <= NV; i++) {
        const c = c0 + i, v = ven[((c % ven.length) + ven.length) % ven.length]; if (v.cell !== c) setCell(v, c);
        const inside = v.x > E.lo + 1.5 && v.x < E.hi - 1.5, open = inside && openNow(v.kind); if (v.f < 0) v.f = open ? 1 : 0; v.f = clamp(v.f + (open ? dt : -dt) * 1.4, 0, 1); if (first) v.f = open ? 1 : 0;
        const y = 0.16;
        if (v.f > 0) {
          const f = v.f; let mk = 0; const k = v.kind;
          if (k === 'trada') { mk = E.wet ? (hash(c, 20) < 0.4 ? 3 : 2) : (hash(c, 20) < 0.85 ? 1 : 0) + (E.h > 9.5 && E.h < 15.5 ? 2 : 0); if (E.h < 6.6 || E.h > 22.8) mk &= 2; }
          else if (k === 'cotuong') mk = hash(c, 21) < 0.7 ? 1 : 0;
          if (k === 'dog') { const di = Math.floor(hash(c, 13) * 4); put('pets', v.x, y, v.z, v.yaw, 0, 1.15, 0, 0, v.seed, 4, 0, 0, f, 0, 0, pk.dog[di], 0xf3e6d0, 0); shadow(v.x, y, v.z, 0.6, 0.32, shK * f); }
          else {
            put(k, v.x, y, v.z, v.yaw, k === 'ngu' ? 0.07 : 0, 1, 0, 0, v.seed, mk, 0, 0, f, 0, pk.bike[Math.floor(hash(c, 14) * 8)], 0xffffff, 0xffffff, 0xffffff);
            if (k === 'ngu') shadow(v.x, y, v.z, 1.0, 0.36, shK * f); else if (k === 'dacau') { shadow(v.x - 1.25, y, v.z + 0.1, 0.32, 0.3, shK * f); shadow(v.x + 1.25, y, v.z + 0.05, 0.32, 0.3, shK * f); shadow(v.x - 0.42, y, v.z - 0.55, 0.32, 0.3, shK * f); shadow(v.x + 0.45, y, v.z + 0.62, 0.32, 0.3, shK * f); } else shadow(v.x, y, v.z, k === 'trada' ? 1.55 : 1.15, k === 'trada' ? 0.85 : 0.75, shK * 1.1 * f);
            if (k === 'trada') { const g = night * f; if (g > 0.02) { fx(halo, v.x, y + 1.74, v.z + 0.16, 0, 0.85, 0.85, 0, 0, 1.0 * g, 0.66 * g, 0.28 * g, 0); shadowPool(v.x, y, v.z, 2.0, 0.66 * g); } steam(v.x + 0.44, y + 0.70, v.z - 0.06, v.seed, f * 0.7); if (hash(c, 22) < 0.9) smoke(v.x - 1.06, y + 0.98, v.z - 0.12, v.seed, f); }
          }
        }
        // a cat sitting somewhere in the cell
        const catOn = v.cat && !E.wet && v.cx > E.lo && v.cx < E.hi; if (v.cf < 0 || first) v.cf = catOn ? 1 : 0; v.cf = clamp(v.cf + (catOn ? dt : -dt), 0, 1);
        if (v.cf > 0) { put('pets', v.cx, y, v.cz, v.cyaw, 0, 1.2, 0, 0, v.seed + 3, 2, 0, 0, v.cf, 0, 0, pk.cat[v.ci], pk.paw[v.ci], 0); shadow(v.cx, y, v.cz, 0.2, 0.17, shK * v.cf); }
      }

      /* sparrows */
      const flying = E.h > 5.3 && E.h < 18.6;
      for (let g = 0; g < 2; g++) {
        const c = Math.floor(cam / 40 + (g ? 0 : 0.5)) * 40 + (g ? 20 : 0); // two flocks, 20 m apart, tied to the street
        const nx = c + (hash(c, 31) - 0.5) * 8; let go = false; scare[g] -= dt; if (scare[g] < 0) { scare[g] = 9 + R() * 16; go = flying && !E.wet; }
        const re = flock[g] !== c; flock[g] = c; const n = g ? 6 : 8, dir = R() < 0.5 ? -1 : 1, far = 3 + R() * 4, live = flying && !E.wet ? n : E.wet ? 3 : 4;
        for (let i = 0, k = 0; i < birds.length; i++) {
          const b = birds[i]; if (b.g !== g) continue; const slot = k++; if (slot >= live && b.t < 0) continue;
          if (re) { b.t = -1; b.hx = 0; b.x = nx + (slot + hash(slot + c, 33) * 0.7) * 0.26 + (hash(slot, 34) < 0.35 ? 0.7 : 0); }
          if (go && b.t < 0) { b.t = -R() * 0.35 - 0.001; b.t = 0; b.T = 2.6 + R() * 1.5; b.x0 = b.x; b.x1 = nx + (hash(slot, Math.floor(T)) - 0.5) * 4 + (R() - 0.5) * 0.4; if (hash(Math.floor(T), g) < 0.5) b.x1 += dir * far * 0.5; b.up = 0.7 + R() * 0.8; b.dir = dir; b.hx = far + R() * 2; b.del = R() * 0.5; }
          let y, z, fly = 0, yaw = (hash(slot, 35) < 0.5 ? 0 : PI) + (hash(slot, 36) - 0.5) * 1.6, tilt = 0;
          if (b.t >= 0) {
            b.t += dt; const u = clamp((b.t - b.del) / b.T, 0, 1), px = b.x, bell = sin(u * PI); perchAt(b.x1, env); const zz = perch.z, yy = perch.y; perchAt(b.x0, env); const s = u * u * (3 - 2 * u);
            b.x = lerp(b.x0, b.x1, s) + b.dir * b.hx * bell * bell; y = lerp(perch.y, yy, s) + bell * b.up + sin(b.t * 7 + b.seed) * 0.12 * bell; z = lerp(perch.z, zz, s) + sin(u * TAU) * 1.3 * b.up; fly = u > 0 && u < 1 ? min(1, bell * 6) : 0; if (abs(b.x - px) > 1e-4) yaw = b.x > px ? 0 : PI; tilt = 0; if (u >= 1) { b.t = -1; b.x = b.x1; }
          } else { const h = sin(T * 1.3 + b.seed) + sin(T * 0.47 + b.seed * 2); if (h > 1.7) yaw += 1.2; perchAt(b.x, env); y = perch.y + max(0, sin(T * 9 + b.seed)) * (h > 1.8 ? 0.03 : 0); z = perch.z; }
          put('sparrow', b.x, y, z, yaw, tilt, 1.2, 0, 0, b.seed, 0, 0, fly, 1, 0, 0, 0, 0, 0);
        }
      }
      first = false;

      /* upload */
      let tris = 0, calls = 0;
      for (const k in S) { const s = S[k], n = s.n; s.mesh.count = n; s.mesh.visible = n > 0; if (n) { calls++; tris += s.tris * n; s.mesh.instanceMatrix.needsUpdate = true; s.at[0].needsUpdate = s.at[1].needsUpdate = s.at[2].needsUpdate = true; } }
      flush(ground, groundMesh); flush(beam, beamMesh); flush(halo, haloMesh); stats.tris = tris; stats.calls = calls + (ground.n ? 1 : 0) + (beam.n ? 1 : 0) + (halo.n ? 1 : 0);
    }
    let puff = 0.8; // smoke brightness follows the light
    function flush(o, mesh) { o.g.instanceCount = o.n; mesh.visible = o.n > 0; if (o.n) { o._iP.needsUpdate = o._iS.needsUpdate = o._iK.needsUpdate = true; } }
    function shadowPool(x, y, z, r, k) { fx(ground, x, y + 0.03, z, 0, r, r * 0.62, 0, 0, 0.95 * k, 0.56 * k, 0.22 * k, 0); }
    function steam(x, y, z, s, k) { for (let i = 0; i < 2; i++) { const u = (T * 0.45 + s + i * 0.5) % 1, a = sin(u * PI) * 0.16 * k; fx(halo, x + sin(u * 5 + i + s) * 0.04, y + u * 0.42, z, 0, 0.06 + u * 0.12, 0.08 + u * 0.15, 1, 0, puff, puff, puff, a * 1.6); } }
    function smoke(x, y, z, s, k) { const p = (T * 0.11 + s) % 1; if (p > 0.5) return; for (let i = 0; i < 4; i++) { const u = p * 2 - i * 0.07; if (u < 0 || u > 1) continue; const a = (1 - u) * min(1, u * 8) * 0.5 * k; fx(halo, x + u * 0.5 + sin(u * 6 + i) * 0.07, y + u * 0.9, z + 0.05, 0, 0.09 + u * 0.32, 0.09 + u * 0.30, 1, 0, puff * 0.9, puff * 0.93, puff, a); } }

    function setQuality(q) { const h = q !== 'low'; if (quality !== null && h === high) return; high = h; quality = q || 'high'; buildModels(h ? 1 : 0); const cut = h ? [12, 5, 5, 4] : [7, 3, 3, 2]; act.forEach(o => { o.L.n = cut[o.li]; if (o.i >= cut[o.li]) o.on = false; }); }
    setQuality(opts.quality === 'low' ? 'low' : 'high');
    function dispose() { scene.remove(group); for (const k in S) { S[k].mesh.geometry.dispose(); S[k].mesh.dispose(); } mat.dispose(); [ground, beam, halo].forEach(o => o.g.dispose()); [groundM, beamM, haloM].forEach(m => m.dispose()); quad.dispose(); cg.dispose(); act.length = 0; S = {}; }
    return { update, dispose, setQuality, group, stats, _act: act, _put: put, _begin() { for (const k in S) S[k].n = 0; ground.n = beam.n = halo.n = 0; }, _end() { for (const k in S) { const s = S[k]; s.mesh.count = s.n; s.mesh.visible = s.n > 0; s.mesh.instanceMatrix.needsUpdate = s.at[0].needsUpdate = s.at[1].needsUpdate = s.at[2].needsUpdate = true; } groundMesh.visible = beamMesh.visible = haloMesh.visible = false; }, _U: U, _S: () => S };
  }
  Pho.Life = { create, MODELS: Object.keys(MODELS) };
})(typeof window !== 'undefined' ? window : globalThis);
