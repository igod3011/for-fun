/* Nuoc.Machine – a sunlit swimming-pool machine. Money is water: inlets pour into the big glass tank (a cutaway pool),
   taps and drains hang under it, goal vessels are fed by the cobalt pipe on the right.
   World: 1 unit = 100 css px on a 390 px phone. x right, y up, z to the viewer; the tiled wall is z = 0, the pool is y = 0.
   All motion is either closed form or a fixed-step simulation, so any dt (0.1 s, a 5 s pause) is safe.
   Draws: wall, pool, machine (one merged mesh), tank, things in the tank, duck, vessel water, glass, streams, tank glass, drops + shadow pass. */
(function (root) {
  const N = root.Nuoc = root.Nuoc || {}, T = root.THREE, PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const V = (x, y, z) => new T.Vector3(x, y, z), fin = (v, d) => { v = +v; return isFinite(v) ? v : d; };
  const PAL = { lemon: '#ffd53d', coral: '#ff6f52', cobalt: '#1d4fd8', white: '#fbfaf4', chrome: '#e9eef2', navy: '#1a2450', water: '#18c4c9', brass: '#f0b030', red: '#ee2f2a' };
  const MAU = ['#ff6f52', '#ffd53d', '#1d4fd8', '#12b39a', '#ff9ab0', '#8a5be0', '#ff9a2e', '#2aa5f2', '#e2374f', '#6cc24a'];
  const NI = 24, I_VAO = 0, I_RA = 4, I_MUC = 14, I_NO = 19, I_KINH = 22, I_PHAO = 23; // item slots: 4 inlets, 10 taps, 5 vessels, 3 drains, sunglasses, life ring
  const COL = {}, col = c => { if (Array.isArray(c)) return c; if (!COL[c]) { const k = new T.Color(c); COL[c] = [k.r, k.g, k.b]; } return COL[c]; };
  const cv = (w, h) => { const c = root.document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /* exact critically damped step: stable for every dt */
  const damp = (o, k, to, w, dt) => { const x = o[k] - to, v = o['v_' + k] || 0, e = Math.exp(-w * dt), a = v + w * x; o[k] = to + (x + a * dt) * e; o['v_' + k] = (v - w * a * dt) * e; };
  /* exact under-damped oscillator around 0 */
  const osc = (o, w, z, dt) => { const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt), x = o.x, v = o.v; o.x = e * (x * c + (v + z * w * x) / wd * s); o.v = e * (v * c - (w * w * x + z * w * v) / wd * s); };

  /* ================= geometry kit: one vertex format for everything enamelled ================= */
  /* aT = (u, v or flow length, material, item) ; aQ = (pivot, motion). Materials: 0 enamel 1 chrome 2 ceramic 3 plate (atlas) 4 brass 5 clog 6 gutter water 7 lamp 8 matte/duck 9 black gloss */
  let FINE = 1; const seg = n => Math.max(4, Math.round(n * FINE));
  class Kit {
    constructor() { this.P = []; this.N = []; this.C = []; this.T = []; this.Q = []; this.I = []; this.m = new T.Matrix4(); this.nm = new T.Matrix3(); this.o = { mat: 0, id: -1, pv: [0, 0, 0], mo: 0 }; }
    with(o, f) { const old = this.o; this.o = Object.assign({}, old, o); f(); this.o = old; return this; }
    at(x, y, z, rx, ry, rz, sx, sy, sz, f) { const m = this.m, n = this.nm; this.m = m.clone().multiply(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz))); this.nm = new T.Matrix3().getNormalMatrix(this.m); f(); this.m = m; this.nm = n; return this; }
    v(x, y, z, nx, ny, nz, c, u, w) { const a = this.m.elements, n = this.nm.elements, o = this.o, i = this.P.length / 3; this.P.push(a[0] * x + a[4] * y + a[8] * z + a[12], a[1] * x + a[5] * y + a[9] * z + a[13], a[2] * x + a[6] * y + a[10] * z + a[14]); let X = n[0] * nx + n[3] * ny + n[6] * nz, Y = n[1] * nx + n[4] * ny + n[7] * nz, Z = n[2] * nx + n[5] * ny + n[8] * nz; const l = Math.hypot(X, Y, Z) || 1; this.N.push(X / l, Y / l, Z / l); this.C.push(c[0], c[1], c[2]); this.T.push(u || 0, w || 0, o.mat, o.id); this.Q.push(o.pv[0], o.pv[1], o.pv[2], o.mo); return i; }
    grid(nu, nv, f, c) { c = col(c); const b = this.P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv, i, j); this.v(q[0], q[1], q[2], q[3], q[4], q[5], c, q[6], q[7]); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, d = a + nu + 1; this.I.push(a, a + 1, d + 1, a, d + 1, d); } return this; }
    /* rounded box around x,y,z */
    box(x, y, z, w, h, d, r, c, skip) {
      c = col(c); const H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0] * .999, H[1] * .999, H[2] * .999); const F = [[0, 1, 2, 1, 'f'], [0, 1, 2, -1, 'b'], [2, 1, 0, 1, 'r'], [2, 1, 0, -1, 'l'], [0, 2, 1, 1, 't'], [0, 2, 1, -1, 'd']];
      for (const [a, b, k, s, nm] of F) { if (skip && skip.includes(nm)) continue; const L = q => [-H[q], -H[q] + r * .42, -H[q] + r, H[q] - r, H[q] - r * .42, H[q]], A = L(a), B = L(b), i0 = this.P.length / 3, p = [0, 0, 0]; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { p[a] = A[i]; p[b] = B[j]; p[k] = s * H[k]; const q = p.map((t, e) => clamp(t, -H[e] + r, H[e] - r)), n = p.map((t, e) => t - q[e]), l = Math.hypot(...n) || 1; this.v(x + q[0] + n[0] / l * r, y + q[1] + n[1] / l * r, z + q[2] + n[2] / l * r, n[0] / l, n[1] / l, n[2] / l, c, 0, 0); }
        const fl = (nm === 'f' || nm === 'l' || nm === 'd') ? 1 : 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const q = i0 + j * 6 + i; if (fl) this.I.push(q, q + 1, q + 7, q, q + 7, q + 6); else this.I.push(q, q + 7, q + 1, q, q + 6, q + 7); } } return this;
    }
    /* surface of revolution about y; P = [[r,y],...] from bottom to top */
    lathe(P, n, c) { const M = P.length - 1; return this.grid(seg(n), M, (u, v, i, j) => { const a = -u * TAU, p = P[j], q = P[Math.min(M, j + 1)], o = P[Math.max(0, j - 1)], dr = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l; return [Math.sin(-a) * p[0], p[1], Math.cos(a) * p[0], Math.sin(-a) * nr, ny, Math.cos(a) * nr, u, p[1]]; }, c); }
    ball(x, y, z, a, b, c, co, n) { return this.at(x, y, z, 0, 0, 0, a, b, c, () => this.grid(seg(n || 18), seg((n || 18) * .6), (u, v) => { const t = u * TAU, p = (v - .5) * PI, r = Math.cos(p), X = Math.sin(t) * r, Y = Math.sin(p), Z = Math.cos(t) * r; return [X, Y, Z, X, Y, Z, u, v]; }, co)); }
    torus(R, r, a, b, co) { return this.grid(seg(a), seg(b), (u, v) => { const t = u * TAU, p = v * TAU, nx = Math.cos(t) * Math.cos(p), ny = Math.sin(t) * Math.cos(p), nz = Math.sin(p); return [Math.cos(t) * R + nx * r, Math.sin(t) * R + ny * r, nz * r, nx, ny, nz, u, v]; }, co); }
    /* pipe along points with filleted corners; L0 = flow length at the start, returns the length at the end */
    tube(pts, r, c, o) {
      o = o || {}; const q = [], F = o.fil || r * 2.1, v = pts.map(p => V(...p)); q.push(v[0]);
      for (let i = 1; i < v.length - 1; i++) { const a = v[i - 1].clone().sub(v[i]), b = v[i + 1].clone().sub(v[i]), f = Math.min(F, a.length() * .49, b.length() * .49), s = v[i].clone().addScaledVector(a.normalize(), f), e = v[i].clone().addScaledVector(b.normalize(), f), n = seg(6); for (let k = 0; k <= n; k++) { const t = k / n; q.push(s.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(v[i], 2 * t * (1 - t)).addScaledVector(e, t * t)); } }
      q.push(v[v.length - 1]); const L = [o.L0 || 0]; for (let i = 1; i < q.length; i++) L[i] = L[i - 1] + q[i].distanceTo(q[i - 1]);
      let up = Math.abs(q[1].clone().sub(q[0]).normalize().z) > .9 ? V(0, 1, 0) : V(0, 0, 1); const Ns = [], Bs = [], n = q.length - 1;
      for (let i = 0; i <= n; i++) { const t = q[Math.min(n, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize(), N1 = up.clone().addScaledVector(t, -up.dot(t)).normalize(); up = N1; Ns.push(N1); Bs.push(t.clone().cross(N1)); }
      this.grid(seg(o.n || 12), n, (u, w, i, j) => { const a = u * TAU, cs = Math.cos(a), sn = Math.sin(a), R = o.rad ? r * o.rad(j / n) : r, X = Ns[j].x * cs + Bs[j].x * sn, Y = Ns[j].y * cs + Bs[j].y * sn, Z = Ns[j].z * cs + Bs[j].z * sn; return [q[j].x + X * R, q[j].y + Y * R, q[j].z + Z * R, X, Y, Z, u, L[j]]; }, c); return L[n];
    }
    /* short cylinder from a to b with flat ends, rounded a little */
    rod(a, b, r, c, n) { const A = V(...a), d = V(...b).sub(A), h = d.length(), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), e = new T.Euler().setFromQuaternion(q, 'YXZ'), k = Math.min(r * .25, h * .3); return this.at(A.x, A.y, A.z, e.x, e.y, e.z, 1, 1, 1, () => this.lathe([[0, 0], [r - k, 0], [r - k * .3, k * .3], [r, k], [r, h - k], [r - k * .3, h - k * .3], [r - k, h], [0, h]], n || 14, c)); }
    quad(x, y, z, w, h, uv, c) { c = col(c || '#ffffff'); const a = [[-1, -1, uv[0], uv[1]], [1, -1, uv[2], uv[1]], [1, 1, uv[2], uv[3]], [-1, 1, uv[0], uv[3]]].map(q => this.v(x + q[0] * w / 2, y + q[1] * h / 2, z, 0, 0, 1, c, q[2], q[3])); this.I.push(a[0], a[1], a[2], a[0], a[2], a[3]); return this; }
    geo() { const g = new T.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), k)); f('position', this.P, 3); f('normal', this.N, 3); f('aC', this.C, 3); f('aT', this.T, 4); f('aQ', this.Q, 4); g.setIndex(this.P.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(this.I), 1) : new T.BufferAttribute(new Uint16Array(this.I), 1)); return g; }
  }

  /* ================= textures made once ================= */
  /* real caustics: light bent by a tileable wave field, splatted; three slightly different focal lengths give coloured edges */
  function causticTex(S, per) {
    const r = rng(7), W = []; for (let i = 0; i < 26; i++) { const a = r() * TAU, k = 1.6 + r() * 5.4, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k), q = Math.hypot(x, y); if (!q) continue; W.push([x, y, r() * TAU, .0098 / Math.pow(q, .78)]); }
    const n = S * per, A = new Float32Array(S * S * 3), gx = new Float32Array(n * n), gy = new Float32Array(n * n), tb = 4096, sn = new Float32Array(tb); for (let i = 0; i < tb; i++) sn[i] = Math.cos(i / tb * TAU);
    for (const [x, y, p, a] of W) { const po = p / TAU * tb; for (let j = 0; j < n; j++) { const b = (y * j / n) * tb + po + tb * 64; for (let i = 0; i < n; i++) { const c = sn[(b + x * i / n * tb) & (tb - 1)] * a, k = j * n + i; gx[k] += c * x; gy[k] += c * y; } } }
    [.92, 1, 1.09].forEach((f, ch) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = (i / n + gx[k] * f + 4) * S, y = (j / n + gy[k] * f + 4) * S, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, x0 = xi % S, x1 = (xi + 1) % S, y0 = yi % S * S, y1 = (yi + 1) % S * S; A[(y0 + x0) * 3 + ch] += (1 - fx) * (1 - fy); A[(y0 + x1) * 3 + ch] += fx * (1 - fy); A[(y1 + x0) * 3 + ch] += (1 - fx) * fy; A[(y1 + x1) * 3 + ch] += fx * fy; } });
    const d = new Uint8Array(S * S * 4), m = per * per; for (let i = 0; i < S * S; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = clamp(Math.sqrt(A[i * 3 + c] / m / 7) * 255, 0, 255); d[i * 4 + 3] = 255; }
    return tile(d, S);
  }
  function tile(d, S) { const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
  /* r: crack distance (voronoi edge), g: cell id, b: smooth noise, a: fine noise; tileable */
  function noiseTex(S) {
    const r = rng(21), n = 7, px = [], py = []; for (let i = 0; i < n * n; i++) { px.push((i % n + .12 + .76 * r()) / n); py.push((Math.floor(i / n) + .12 + .76 * r()) / n); }
    const vn = (c, s) => { const q = rng(s), g = Array.from({ length: c * c }, () => q()); return (x, y) => { const u = x * c, v = y * c, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = a * a * (3 - 2 * a), e = b * b * (3 - 2 * b), G = (p, o) => g[(o % c) * c + p % c]; return lerp(lerp(G(i, j), G(i + 1, j), f), lerp(G(i, j + 1), G(i + 1, j + 1), f), e); }; }, N1 = [vn(5, 1), vn(11, 2), vn(23, 3)], N2 = [vn(32, 4), vn(64, 5)], W = vn(9, 6), W2 = vn(9, 8), d = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let u = x / S, v = y / S; const nb = N1[0](u, v) * .5 + N1[1](u, v) * .32 + N1[2](u, v) * .18, nf = N2[0](u, v) * .55 + N2[1](u, v) * .45; u += (W(u, v) - .5) * .05; v += (W2(u, v) - .5) * .05; const cx = Math.floor(u * n), cy = Math.floor(v * n); let a = 9, b = 9, w = 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) { const k = ((cy + j + n * 2) % n) * n + (cx + i + n * 2) % n; let dx = Math.abs(px[k] - u), dy = Math.abs(py[k] - v); dx = Math.min(dx, Math.abs(1 - dx)); dy = Math.min(dy, Math.abs(1 - dy)); const q = Math.hypot(dx, dy); if (q < a) { b = a; a = q; w = k; } else if (q < b) b = q; } const o = (y * S + x) * 4; d[o] = clamp((b - a) * n * 420, 0, 255); d[o + 1] = (w * 97) % 255; d[o + 2] = nb * 255; d[o + 3] = nf * 255; }
    return tile(d, S);
  }
  /* four hand-painted tiles and the palm shadow, in one canvas 1024 x 512 (left half tiles 2x2, right half palm in alpha-like red channel) */
  function paintTex() {
    const c = cv(1024, 512), g = c.getContext('2d'); g.fillStyle = '#fdfcf7'; g.fillRect(0, 0, 512, 512); const B = '#1d4fd8', L = '#5b8cf0', Y = '#ffc928', O = '#ff6f52';
    const quad = (x, y, f) => { for (let i = 0; i < 4; i++) { g.save(); g.beginPath(); g.rect(x + 3, y + 3, 250, 250); g.clip(); g.translate(x + 128, y + 128); g.rotate(i * PI / 2); f(i); g.restore(); } }, pet = (len, w, co, r) => { g.save(); g.rotate(r || 0); g.fillStyle = co; g.beginPath(); g.moveTo(0, -6); g.bezierCurveTo(w, -len * .35, w * .9, -len * .8, 0, -len); g.bezierCurveTo(-w * .9, -len * .8, -w, -len * .35, 0, -6); g.fill(); g.restore(); }, arc = (x, y, r, w, co) => { g.strokeStyle = co; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }, dot = (x, y, r, co) => { g.fillStyle = co; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    quad(0, 0, () => { pet(104, 34, B, PI / 4); pet(72, 16, '#fdfcf7', PI / 4); pet(84, 20, L); arc(-128, -128, 62, 13, B); arc(-128, -128, 36, 8, Y); }); dot(128, 128, 20, Y); arc(128, 128, 20, 6, B);
    quad(256, 0, () => { arc(-128, -128, 126, 15, B); arc(-128, -128, 98, 7, L); pet(58, 20, O, PI / 4); dot(0, -104, 15, B); dot(-104, -104, 16, Y); }); dot(384, 128, 16, B);
    quad(0, 256, () => { g.fillStyle = B; g.beginPath(); g.moveTo(0, 0); g.lineTo(-52, -112); g.lineTo(0, -78); g.lineTo(52, -112); g.fill(); pet(60, 14, '#fdfcf7'); arc(-128, -128, 44, 14, L); dot(-64, -64, 12, Y); }); dot(128, 384, 18, '#fdfcf7'); dot(128, 384, 10, O);
    // little fish tile: one picture, not fourfold
    g.save(); g.beginPath(); g.rect(259, 259, 250, 250); g.clip(); g.translate(384, 384); g.strokeStyle = L; g.lineWidth = 9; g.lineCap = 'round'; for (const y of [-84, 88]) { g.beginPath(); for (let x = -130; x <= 130; x += 6) g.lineTo(x, y + Math.sin(x / 130 * TAU) * 9); g.stroke(); } g.fillStyle = B; g.beginPath(); g.ellipse(-8, 0, 68, 38, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(46, 0); g.lineTo(100, -36); g.lineTo(88, 0); g.lineTo(100, 36); g.fill(); dot(-44, -8, 9, '#fdfcf7'); g.strokeStyle = Y; g.lineWidth = 8; for (const x of [-16, 8, 30]) { g.beginPath(); g.arc(x - 26, 0, 32, -.75, .75); g.stroke(); } g.restore();
    g.fillStyle = '#000'; g.fillRect(512, 0, 512, 512); g.save(); g.beginPath(); g.rect(512, 0, 512, 512); g.clip(); g.fillStyle = '#f00'; g.strokeStyle = '#f00'; if ('filter' in g) g.filter = 'blur(2px)';
    const r = rng(5), frond = (x, y, a, len, bend) => { const n = 30; let px = x, py = y, t = a; g.lineWidth = 7; for (let i = 0; i < n; i++) { const nx = px + Math.cos(t) * len / n, ny = py + Math.sin(t) * len / n; g.lineWidth = 7 - i * .2; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); const l = len * .36 * Math.sin(PI * (.1 + .88 * i / n)) * (.85 + r() * .3); for (const s of [-1, 1]) { const b = t + s * (1.02 - i / n * .5) + (r() - .5) * .1, ex = nx + Math.cos(b) * l, ey = ny + Math.sin(b) * l + l * .16, w = len * .011; g.beginPath(); g.moveTo(nx - Math.cos(t) * w, ny - Math.sin(t) * w); g.lineTo(ex, ey); g.lineTo(nx + Math.cos(t) * w, ny + Math.sin(t) * w); g.fill(); } px = nx; py = ny; t += bend / n; } };
    const X = 1010, Y0 = 20; frond(X, Y0, 2.0, 400, .55); frond(X, Y0, 2.62, 430, .1); frond(X, Y0, 3.1, 380, -.55); frond(X, Y0, 1.55, 330, .4); g.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
  }

  /* ================= shaders ================= */
  const COMMON = `
precision highp sampler2DShadow;
uniform float uTime,uDry,uNight,uPx,uWarn,uCauK;uniform vec3 uSun,uSunC,uSky;uniform sampler2D tCau,tPaint,tNo,tTr;uniform sampler2DShadow tSh;uniform mat4 uShM;uniform vec4 uT0,uT1,uPalm,uAz;
float hash(vec2 p){p=fract(p*vec2(127.13,311.71));p+=dot(p,p+34.23);return fract(p.x*p.y*17.3);}
vec3 cau(vec2 p,float s){float t=uTime;p*=s;vec2 w=(texture2D(tNo,p*.55+vec2(.024,-.017)*t).ba-.5)*.17+(texture2D(tNo,p.yx*.4-vec2(.019,.023)*t).ab-.5)*.12;vec3 a=texture2D(tCau,p+w+vec2(.011,.007)*t).rgb,b=texture2D(tCau,vec2(p.y,-p.x)*.8-w.yx*1.2+vec2(-.010,.012)*t+.37).rgb;return a*a*2.1+b*b*1.2;}
float shade(vec3 p){vec4 q=uShM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;vec2 k=vec2(.55/SHS);s.z-=.0016;return (texture(tSh,vec3(s.xy+k*vec2(-1.,-.4),s.z))+texture(tSh,vec3(s.xy+k*vec2(.4,-1.),s.z))+texture(tSh,vec3(s.xy+k*vec2(1.,.4),s.z))+texture(tSh,vec3(s.xy+k*vec2(-.4,1.),s.z)))*.25;}
vec3 trans(vec3 p){vec4 q=uShM*vec4(p,1.);vec2 s=q.xy*.5+.5;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return vec3(1.);return texture2D(tTr,s).rgb*2.;}
/* what shiny things see: blue sky, white horizon haze, dark coping line, turquoise pool */
vec3 env(vec3 r){float y=r.y;vec3 sk=mix(vec3(.86,.95,1.),vec3(.16,.47,.95),smoothstep(.02,.75,y)),po=mix(vec3(.03,.16,.42),vec3(.08,.62,.68),smoothstep(-.02,-.5,y));vec3 c=mix(po,sk,smoothstep(-.03,.03,y));c=mix(c,vec3(1.25),smoothstep(.1,.16,y)*(1.-smoothstep(.34,.42,y))*smoothstep(-.75,-.6,-abs(r.x+.25)+.0)*.55);return mix(c,c*vec3(.1,.16,.34)+max(0.,-y)*vec3(.05,.5,.52),uNight);}
float grout(vec2 q,vec2 fw,float w){vec2 f=abs(fract(q)-.5);f=.5-f;vec2 k=1.-smoothstep(vec2(w)-fw*.6,vec2(w)+fw*.9,f);k*=min(vec2(1.),w*2.6/fw);return max(k.x,k.y);}
const float TS=.325;
/* the wall: white glazed tiles, cobalt grout, a few painted ones. rgb = albedo, a = gloss */
vec4 wallTile(vec2 p,float px){vec2 q=p/TS,id=floor(q),f=fract(q);float h=hash(id),g=grout(q,vec2(px/TS),.017);vec3 c=mix(vec3(.90,.925,.93),vec3(.985,.98,.955),h);c*=1.-.05*smoothstep(.1,0.,min(min(f.x,f.y),min(1.-f.x,1.-f.y)));
 float band=step(abs(id.y-uAz.x),.1)+step(abs(id.y-uAz.y),.1);float pick=max(band,step(.962,h)*step(.5,hash(id+7.))*(1.-step(uAz.x+.5,id.y)*step(id.y,uAz.y-.5)*uAz.z));
 if(pick>.5){float k=band>.5?mod(id.x,2.):floor(hash(id+3.)*4.);vec2 o=vec2(mod(k,2.),1.-floor(k*.5))*.5,u=(o+(f*.96+.02)*.5)*vec2(.5,1.);c=textureGrad(tPaint,u,vec2(px/TS*.25,0.),vec2(0.,px/TS*.5)).rgb;}
 return vec4(mix(c,vec3(.075,.17,.62),g*.86),1.-g);}
`;
  const OUT = `
#include <colorspace_fragment>`;
  /* item motion shared by the enamel, the vessels and the shadow pass */
  const VITEM = `
uniform vec4 uF[${NI + 3}],uG[${NI + 3}];uniform float uTime;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void itemMove(inout vec3 p,inout vec3 n,vec4 q,float id){if(id<-.5)return;int i=int(id+.5);vec4 f=uF[i],g=uG[i];vec3 d=p-q.xyz;if(q.w>.5&&q.w<1.5){mat2 m=rot(f.x*2.6);d.xy=m*d.xy;n.xy=m*n.xy;}else if(q.w>1.5&&q.w<2.5){mat2 m=rot(f.z);d.xy=m*d.xy;n.xy=m*n.xy;}else if(q.w>2.5&&q.w<3.5){d*=g.w;}else if(q.w>3.5&&q.w<4.5){mat2 m=rot(-f.w*2.);d.xy=m*d.xy;n.xy=m*n.xy;}p=q.xyz+d*f.y+g.xyz;}
`;
  const ENAMEL_V = `
attribute vec3 aC;attribute vec4 aT,aQ;varying vec3 vP,vN,vC;varying vec4 vT,vF;varying vec2 vE;
${VITEM}
void main(){vec3 p=position,n=normal;itemMove(p,n,aQ,aT.w);vF=aT.w<-.5?vec4(0.):uF[int(aT.w+.5)];vE=vec2(aT.w<-.5?0.:uG[int(aT.w+.5)].w,aQ.w);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=aC;vT=aT;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const ENAMEL_F = `
${COMMON}
uniform sampler2D tPl;varying vec3 vP,vN,vC;varying vec4 vT,vF;varying vec2 vE;
#ifdef INSIDE
uniform sampler2D tWave;uniform float uLv;
#endif
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP),r=reflect(-v,n);float m=vT.z;vec3 a=vC;float gl=.05,ro=70.,sp=1.2,em=0.;float fr=pow(1.-max(0.,dot(n,v)),4.);
 if(m>9.2){vec4 t=texture2D(tPl,vT.xy);if(t.a<.45)discard;gl_FragColor=vec4(t.rgb*(uSunC*.6+uSky*.8+uNight*.3),1.);
#include <colorspace_fragment>
return;}
 if(m>2.5&&m<3.5){vec4 t=texture2D(tPl,vT.xy);if(t.a<.45)discard;a=t.rgb;float on=clamp(vF.x*1.4,0.,1.);float w=smoothstep(.55,.9,min(a.r,min(a.g,a.b)));a=mix(a,mix(a,vec3(1.,.72,.06),w),on);gl=.03;sp=.5;em=on*w*.12;}
 else if(m>5.5&&m<6.5){float f=texture2D(tNo,vec2(vP.x*.7-uTime*.16,vP.z*2.)).b,f2=texture2D(tNo,vec2(vP.x*1.9-uTime*.31,vP.z*4.+.4)).a;a=mix(vec3(.05,.62,.62),vec3(.25,.95,.9),f);a=mix(a,vec3(1.),smoothstep(.62,.72,f2)*.7);a=mix(a,vec3(.5,.36,.2),uDry*.75);gl=.12;ro=200.;}
 float sh=shade(vP+n*.012),nl=max(0.,dot(n,uSun)),hv=max(0.,dot(r,uSun));vec3 sky=m<.5||m>7.5||(m>2.5&&m<3.5)?mix(uSky,vec3(dot(uSky,vec3(.3,.5,.2)))*vec3(1.5,1.42,1.38),.85*(1.-uNight*.6)):uSky;vec3 L=uSunC*nl*sh+sky*(.72+.28*n.y)+vec3(.05,.3,.3)*max(0.,-n.y)*(1.-uNight*.5);vec3 c=a*L;
 if(m<.5||m>8.5){float on0=clamp(vF.x*1.5,0.,1.);/* enamel: body colour runs with the flow */float on=clamp(vF.x*1.5,0.,1.);if(vT.w>-.5&&vE.y<.5&&m<.5){float w=fract(vT.y*1.6-vF.w*1.);w=smoothstep(.35,.75,w)*smoothstep(1.,.9,w);c=mix(c,c*.6+vec3(.62,1.,1.)*.62,w*on*.6);}c+=a*.17*(1.-uNight)*(1.-nl*sh);if(vE.y>.5)c+=a*on0*.35;c=mix(c,env(r),gl+fr*.45);c+=uSunC*sh*(pow(hv,ro*2.)*1.6+smoothstep(.965,.985,hv)*.55);}
 else if(m<1.5){vec3 e=env(r);e=mix(e,vec3(dot(e,vec3(.3,.5,.2))),.45);e=mix(e*1.1,smoothstep(.1,.95,e)*1.15,.6);c=mix(vec3(.72,.76,.8)*L,e,.72)*mix(vec3(1.),a,.6);c+=uSunC*sh*smoothstep(.93,.97,hv)*1.3;}
 else if(m<2.5){c=mix(c,env(r),.035+fr*.3);c+=uSunC*sh*smoothstep(.97,.99,hv)*.3;vec3 k=cau(vP.xy+vP.z*.6,.62);c+=a*k*uCauK*.1*(1.-uDry)*(.4+.6*max(0.,-n.y+.4));}
 else if(m<3.5){c=mix(c,a*(uSunC*.62+sky*.72),.72);c+=em;}
 else if(m<4.5){c=mix(c*.55,env(r)*vec3(1.1,.72,.2),.6)+uSunC*sh*smoothstep(.93,.98,hv)*vec3(1.,.85,.4);}
 else if(m<5.5){float k=texture2D(tNo,vP.xy*2.3+vP.z).a;c=a*(.45+.75*k)*L+uSunC*sh*pow(hv,40.)*.25;}
 else if(m<6.5){c=mix(c,env(r),.14)+uSunC*pow(hv,90.)*.8;}
 else if(m<7.5){c=a*L*.8+vec3(1.5,.05,.02)*uWarn*(.5+.9*max(0.,cos(atan(n.x,n.z)-uTime*6.)))+uSunC*sh*smoothstep(.96,.99,hv)*.7;}
 else{c+=a*a*vec3(1.,.55,.25)*.16*(1.-nl);c=mix(c,env(r),.03+fr*.22);c+=uSunC*sh*smoothstep(.975,.99,hv)*.5;}
#ifdef INSIDE
 vec2 uv=(vP.xz-uT0.xz)/(uT1.xz-uT0.xz);float lv=uLv+texture2D(tWave,uv).r,un=smoothstep(.006,-.006,vP.y-lv);vec3 k=cau(vP.xy+vP.z*.5,.8);vec3 w=c*vec3(.34,.82,.86)+vec3(0.,.1,.11)+a*k*uSunC*.16;c=mix(c,w,un*(1.-uDry));c=mix(c,vec3(.95,1.,1.),smoothstep(.014,.0,abs(vP.y-lv-.004))*.75*(1.-uDry));
#endif
 c+=vec3(.9,.05,.02)*uWarn*.05;if(m<.5||m>7.5||(m>2.5&&m<3.5))c+=a*vec3(.42,.36,.30)*uNight;
#ifdef INSIDE
c+=a*vec3(.25,.35,.32)*uNight;
#endif
gl_FragColor=vec4(c,1.);${OUT}}`;
  const WALL_V = `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const WALL_F = `
${COMMON}
uniform vec4 uLamp;varying vec3 vP;
void main(){vec3 v=normalize(cameraPosition-vP);vec4 t=wallTile(vP.xy,uPx);vec2 id=floor(vP.xy/TS),f=fract(vP.xy/TS)-.5;vec3 n=normalize(vec3((hash(id+1.)-.5)*.05+f.x*.05,(hash(id+2.)-.5)*.05+f.y*.05,1.));
 float s=shade(vP+vec3(0.,0.,.004));vec3 tr=trans(vP);vec2 pu=(vP.xy-uPalm.xy)/uPalm.zw;pu+=vec2(sin(uTime*.7+pu.y*2.),cos(uTime*.55+pu.x*2.))*.007*(1.-pu);float pa=0.;if(pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.)pa=texture2D(tPaint,vec2(.5+pu.x*.5,pu.y)).r*smoothstep(0.,.05,pu.x)*smoothstep(0.,.06,pu.y);
 vec3 L=uSunC*max(0.,dot(n,uSun))*s*mix(vec3(1.),tr,1.)*(1.-pa*.62)+uSky;
 vec2 tc=(uT0.xy+uT1.xy)*.5,td=abs(vP.xy-vec2(tc.x,uT1.y+.1))/vec2((uT1.x-uT0.x)*.75,1.5);float mk=smoothstep(1.,.1,length(td))*.8+smoothstep(1.3,0.,vP.y)*.6+.13;vec3 k=cau(vP.xy*vec2(1.,.8),.42);L+=k*mk*uCauK*(1.-uDry*.9)*.2*vec3(.75,1.,1.)*mix(1.,1.6,uNight);
 vec3 c=t.rgb*L;vec3 r=reflect(-v,n);c=mix(c,env(r),t.a*.055);c+=uSunC*s*t.a*pow(max(0.,dot(r,uSun)),300.)*.8;
 float an=atan(vP.y-uLamp.y,vP.x-uLamp.x),di=length(vP.xy-uLamp.xy);c=mix(c,c*vec3(1.25,.42,.36)+vec3(.12,0.,0.),uWarn*pow(.5+.5*cos(an-uTime*6.),3.)*smoothstep(3.2,0.,di)*.75);
 c*=mix(vec3(1.),vec3(1.05,.97,.86),uDry);gl_FragColor=vec4(c,1.);${OUT}}`;
  const POOL_F = `
${COMMON}
varying vec3 vP;
void main(){vec3 v=normalize(cameraPosition-vP);float t=uTime;vec2 p=vP.xz;vec2 a=texture2D(tNo,p*vec2(.35,.55)+vec2(.03,.05)*t).ba-.5,b=texture2D(tNo,p*vec2(.8,1.3)-vec2(.05,.03)*t).ba-.5;vec3 n=normalize(vec3((a.x+b.x*.6)*.22,1.,(a.y+b.y*.6)*.22));vec3 r=reflect(-v,n),d=refract(-v,n,.75);float D=1.1;vec2 q=p+d.xz/max(.15,-d.y)*D;float px=uPx/max(.15,v.y);float g=grout(q/.5,vec2(uPx/.5*1.4,px/.5),.03);vec3 c=mix(vec3(.45,.93,.92),vec3(.04,.28,.72),g*.75);float lane=smoothstep(.16,.13,abs(mod(q.x+.6,2.6)-1.3));c=mix(c,vec3(.05,.2,.7),lane*.8);
 c*=(uSky*1.1+uSunC*(.35+cau(q,.33)*.75));c=mix(c*vec3(.3,.92,.95),vec3(.0,.5,.56)*(uSky+uSunC*.6),.35);float f=.03+.6*pow(1.-max(0.,dot(n,v)),4.);vec3 e=r.y*1.>0.?mix(env(r),wallTile(vec2(vP.x+r.x/max(.05,-r.z)*vP.z,.3+r.y/max(.05,-r.z)*vP.z),uPx*3.).rgb*(uSunC*.5+uSky),.7):env(r);c=mix(c,e,f);c+=uSunC*smoothstep(.55,.62,b.x+a.y*.6+.3)*.25;c=mix(c,vec3(.9,1.,1.)*(uSky+uSunC*.6),smoothstep(.05,.0,vP.z-.02-a.x*.05)*.7);gl_FragColor=vec4(c,1.);${OUT}}`;

  /* the big tank: every pixel follows its ray through glass, air, the moving surface and water to the tiles */
  const TANK_F = `
${COMMON}
uniform sampler2D tWave;uniform float uLv,uDem,uLow;uniform vec4 uImp[4];varying vec3 vP;
vec4 wv(vec2 xz){return texture2D(tWave,(xz-uT0.xz)/(uT1.xz-uT0.xz));}
/* tiles of the pool at q on the face with normal n; un = under water */
vec3 tiles(vec3 q,vec3 n,vec3 d,float un,float dep){vec2 u;float py=uPx;if(abs(n.z)>.5)u=q.xy-uT0.xy;else if(abs(n.y)>.5){u=q.xz-uT0.xz;}else u=q.zy-uT0.zy;vec2 fw=vec2(py);if(abs(n.y)>.5)fw.y/=max(.08,abs(d.y));if(abs(n.x)>.5)fw.x/=max(.06,abs(d.x));
 const float S=.118;vec2 id=floor(u/S);float h=hash(id+3.);vec3 c=mix(vec3(.80,.945,.95),vec3(.95,.985,.975),h);float top=uT1.y-uT0.y;
 if(abs(n.y)<.5){float w=step(top-.25,u.y)*step(u.y,top-.02);if(w>.5){vec2 k=u/.236;vec2 f=fract(vec2(k.x,(u.y-(top-.25))/.236));c=textureGrad(tPaint,(vec2(0.,.5)+(f*.96+.02)*.5)*vec2(.5,1.),vec2(fw.x,0.),vec2(0.,fw.y*2.)).rgb;float g=grout(k,fw/.236,.03);c=mix(c,vec3(.06,.2,.66),g*.0);}else c=mix(c,vec3(.10,.27,.78),step(.90,hash(id+11.))*.0);}
 else{float l=smoothstep(.07,.05,abs(u.y-(uT1.z-uT0.z)*.5));c=mix(c,vec3(.09,.26,.78),l);}
 float g=grout(u/S,fw/S,.032);c=mix(c,vec3(.10,.34,.74),g*.8);
 /* drought: mud climbs the wall, cracks open */
 if(uDry>.001){vec2 cu=abs(n.y)>.5?vec2(u.x,u.y*1.1+.3):u*vec2(1.,1.5)+vec2(u.y*.08,0.);vec4 k=texture2D(tNo,cu*.60);vec2 du=vec2(.006,.009);float rl=texture2D(tNo,(cu+du)*.60).r-texture2D(tNo,(cu-du)*.60).r;float hh=abs(n.y)>.5?0.:u.y/max(.01,top),edge=.50+.34*(k.b-.5)*2.;float mud=abs(n.y)>.5?1.:smoothstep(edge+.012,edge-.012,hh+k.a*.05);mud*=uDry;vec3 mc=mix(vec3(.50,.27,.12),vec3(.78,.52,.29),k.g*.45+k.b*.55);mc*=.80+.36*texture2D(tNo,cu*2.3).a;float cw=mix(.16,.07,hh/.6);float cr=smoothstep(cw,cw*.35,k.r);/* plates curl up at their rims: light on one side, shade on the other */float rim=smoothstep(cw+.30,cw,k.r);mc*=1.+clamp(rl*2.2,-.45,.5)*rim;mc=mix(mc,vec3(.10,.042,.02),cr);float thin=smoothstep(edge-.22,edge,hh);c=mix(c,mix(mc,mix(c*vec3(.98,.84,.64),mc,.55),thin),mud);c=mix(c,c*vec3(1.,.90,.74),uDry*(1.-mud)*.7);float c2=texture2D(tNo,u*.31+.2).r;c=mix(c,vec3(.25,.2,.2),smoothstep(.035,.0,c2)*uDry*.55*(1.-mud));}
 return c;}
vec3 lightAt(vec3 q,vec3 n,float un,float dep){float s=shade(q+n*.01);float nl=abs(n.x)>.5?max(.25,dot(n,uSun)):max(0.,dot(n,uSun))*1.;vec3 L=uSky*(.92+.1*n.y)+uSunC*nl*s;if(un>.5){vec3 k=cau(vec2(q.x+q.z*.5,q.y*.72+q.z*.9),.62);float fo=mix(.55,1.25,smoothstep(0.,.45,dep))*mix(1.,.6,smoothstep(.6,1.9,dep));L=uSky*1.0+uSunC*nl*mix(.62,1.,s)*(.16+k*1.25*fo)+vec3(.35,1.1,1.05)*uNight*(.35+k*.3);}else{vec3 k=cau(q.xy*vec2(1.,.8)+q.z,.5);L+=k*.16*uCauK*(1.-uDry)*(1.+uNight);}return L;}
vec3 walk(vec3 p,vec3 d,float un,out vec3 q,out vec3 n){vec3 b=mix(uT0.xyz,uT1.xyz,step(vec3(0.),d)),t=(b-p)/d;t=mix(t,vec3(1e4),step(abs(d),vec3(1e-5)));float m=min(t.x,min(t.y,t.z));q=p+d*m;n=m==t.x?vec3(-sign(d.x),0.,0.):m==t.y?vec3(0.,-sign(d.y),0.):vec3(0.,0.,-sign(d.z));return vec3(m);}
vec3 under(vec3 p,vec3 d){vec3 q,n;float m=walk(p,d,1.,q,n).x;float lv=uLv,dep=max(0.,lv-q.y);vec3 c=tiles(q,n,d,1.,dep)*lightAt(q,n,1.,dep);
 vec3 T3=exp(-(m+dep*.35)*vec3(1.75,.24,.40));vec3 sc=mix(vec3(.01,.52,.44),vec3(.0,.32,.38),smoothstep(.2,2.,dep))*(uSky*.9+uSunC*.55)+vec3(0.,.35,.36)*uNight;c=c*T3+sc*(1.-T3.r)*.52;
 /* shafts of light */float xs=p.x+(lv-p.y)*uSun.x/uSun.y*-.0+(p.y)*.55;float sh=texture2D(tNo,vec2(xs*.55+uTime*.012,uTime*.02)).b*texture2D(tNo,vec2(xs*1.3-uTime*.02,.4-uTime*.015)).b;c+=vec3(.35,.95,.9)*uSunC*smoothstep(.26,.5,sh)*.2*exp(-max(0.,lv-p.y)*1.1);
 /* bubbles dragged down by the falling water */for(int i=0;i<4;i++){vec4 I=uImp[i];if(I.z<.01)continue;float y=max(0.,lv-p.y),w=.05+.06*I.z+y*.30,dx=(p.x+d.x/abs(d.z)*(uT1.z-I.y)-I.x)/w;float e=I.z*(1.-smoothstep(.0,.35+1.0*I.z,y))*exp(-dx*dx*1.6);float nz=texture2D(tNo,vec2(p.x*1.7,p.y*1.5+uTime*-.35)).a*.6+texture2D(tNo,vec2(p.x*3.1+.3,p.y*2.9+uTime*.5)).a*.6;c=mix(c,vec3(.86,1.,1.)*(uSky+uSunC*.5+uNight*vec3(.4,.6,.45)),clamp(smoothstep(.42,.85,e*(.55+nz))*.85,0.,1.));}
 return c;}
void main(){vec3 v=normalize(vP-cameraPosition),p=vP;vec3 c;bool front=p.z>uT1.z-.002;vec4 w=wv(p.xz);float e=uLv+w.r;float wet=step(.0005,uLv-uT0.y)*(1.-step(.999,uDry));
 if(front&&p.y<e&&wet>.5){vec3 d=refract(v,normalize(vec3(-w.g*.0,0.,1.)),.752);c=under(p,d);
  float y=e-p.y;float fo=w.a;c=mix(c,vec3(.92,1.,1.)*(uSky*1.1+uSunC*.6),smoothstep(.0,.35,fo)*smoothstep(.02+fo*.07,.0,y)*smoothstep(.25,.6,fo*.7+texture2D(tNo,vec2(p.x*3.,y*6.+uTime*.1)).a*.5));
  /* meniscus: bright lip, dark line under it */c=mix(c,vec3(.0,.33,.42)*(uSky+uSunC*.6),smoothstep(.03,.012,y)*.55);c=mix(c,vec3(.97,1.,1.)*(uSky+uSunC*.75+uNight*.5),smoothstep(.0135,.0085,y));}
 else{float t=(e-p.y)/min(-1e-3,v.y);bool hit=false;if(wet>.5&&v.y<-.001){t=max(0.,(uLv-p.y)/v.y);for(int i=0;i<4;i++){vec3 s=p+v*t;t=max(0.,(uLv+wv(s.xz).r-p.y)/v.y);}vec3 s=p+v*t;hit=s.z>uT0.z&&s.x>uT0.x&&s.x<uT1.x&&s.z<=uT1.z+.001;}
  if(hit){vec3 s=p+v*t;vec4 h=wv(s.xz);vec2 mi=(texture2D(tNo,s.xz*vec2(1.3,1.9)+uTime*vec2(.05,.03)).ba-.5)*.16+(texture2D(tNo,s.xz*vec2(3.1,2.7)-uTime*vec2(.06,.05)).ba-.5)*.09;vec3 n=normalize(vec3(-h.g+mi.x,1.,-h.b+mi.y));vec3 r=reflect(v,n),d=refract(v,n,.752);d.y=min(d.y,-.05);c=under(s-vec3(0.,.002,0.),d);float f=.04+.8*pow(1.-max(0.,dot(-v,n)),3.2);vec3 q,qn;vec3 rr=vec3(r.x,abs(r.y),r.z);walk(s,rr,0.,q,qn);vec3 re=qn.y<-.5?env(rr)*1.05:tiles(q,qn,rr,0.,0.)*lightAt(q,qn,0.,0.);c=mix(c,re,clamp(f,0.,.62));c+=uSunC*pow(max(0.,dot(rr,uSun)),60.)*1.1;c+=vec3(.25,.6,.6)*max(0.,h.r)*4.;
   float fm=h.a,nz=texture2D(tNo,s.xz*vec2(2.2,3.2)+vec2(0.,uTime*.04)).a*.6+texture2D(tNo,s.xz*6.).a*.4;c=mix(c,vec3(.96,1.,1.)*(uSky*1.1+uSunC*.6),smoothstep(.45,.62,fm*.75+nz*.45*min(1.,fm*5.)));
   float bk=smoothstep(.02,.0,s.z-uT0.z);c=mix(c,vec3(.95,1.,1.)*(uSky+uSunC*.6),bk*.5);}
  else{vec3 q,n;walk(p,v,0.,q,n);c=tiles(q,n,v,0.,0.)*lightAt(q,n,0.,0.);float a=clamp(abs(q.y-uT0.y)*6.,0.,1.);c*=.8+.2*a;/* wet wall just above the water */if(wet>.5)c=mix(c,c*vec3(.66,.92,.95),smoothstep(.10,.0,q.y-uLv)*.6);}
 }
 gl_FragColor=vec4(c,1.);${OUT}}`;
  /* paint and reflections on the front glass: cushion line, missing cushion, depth ticks, streaks */
  const PANE_F = `
${COMMON}
uniform sampler2D tWave;uniform float uLv,uDem,uLow,uDemOn;varying vec3 vP;
void over(inout vec4 a,vec3 c,float k){a.rgb=mix(a.rgb,c,k);a.a=a.a+(1.-a.a)*k;a.rgb=mix(a.rgb,c,a.a>0.?k*(1.-a.a):0.);}
void main(){vec2 u=vP.xy-uT0.xy,s=uT1.xy-uT0.xy;float px=uPx;vec4 o=vec4(1.,1.,1.,0.);vec3 W=uSky+uSunC*.75+uNight*vec3(.45,.5,.35);
 float dg=u.x-u.y*.55;float st=smoothstep(0.,px*1.5,dg-s.x*.60)*smoothstep(0.,px*1.5,s.x*.70-dg)+smoothstep(0.,px*1.5,dg-s.x*.725)*smoothstep(0.,px*1.5,s.x*.745-dg);over(o,W,st*.11);
 vec2 e=min(u,s-u);float ed=min(e.x,e.y);over(o,vec3(.25,.85,.85)*W,smoothstep(.05,.0,e.x)*.45);over(o,W,smoothstep(px*1.2,0.,abs(e.x-.022))*.85);over(o,W,smoothstep(.022,.016,s.y-u.y)*.75);over(o,vec3(.1,.55,.6)*W,smoothstep(px*1.2,0.,abs(s.y-u.y-.026))*.6);
 float d=uDem-vP.y,lv=uLv+texture2D(tWave,vec2(u.x/s.x,1.)).r;
 if(uDemOn>.5){/* the part of the cushion that is missing */float z=step(vP.y,uDem)*step(lv,vP.y);float h=abs(fract((u.x+u.y)*5.5)-.5)*2.;over(o,vec3(.95,.1,.07)*W,z*uLow*(.05+.28*smoothstep(.5-px*9.,.5+px*9.,h)));
  float pulse=.75+.25*sin(uTime*5.)*uLow;float q=abs(d);over(o,vec3(1.)*W,smoothstep(.028+px,.028,q)*.95);over(o,mix(vec3(.9,.045,.03),vec3(1.,.28,.12),1.-pulse)*W*1.05,smoothstep(.0165+px*.5,.0165-px*.5,q));}
 /* depth ticks */float k=u.y/(s.y*.86)*4.,f=abs(fract(k+.5)-.5)*s.y*.86/4.;float ln=mod(floor(k+.5),2.)<.5?.13:.075;if(u.y<s.y*.9&&u.y>.06)over(o,vec3(.06,.2,.72)*W,smoothstep(.006+px,.006,f)*step(.05,u.x)*step(u.x,.05+ln)*.9);
 gl_FragColor=o;${OUT}}`;

  /* vessels: water is the inner solid cut at the level; where the cut shows, we look at the surface */
  const VES_V = `
attribute vec4 aT,aQ;varying vec3 vP,vN;varying vec4 vS;varying vec3 vO;flat varying int vI;
${VITEM}
void main(){vec3 p=position,n=normal;int i=int(aT.w+.5);itemMove(p,n,vec4(aQ.xyz,0.),aT.w);vI=i-${I_MUC};vO=position-aQ.xyz;vP=p;vN=n;vS=vec4(uF[i].xyz,aT.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  const VWATER_F = `
${COMMON}
uniform vec4 uV[5],uVb[5];varying vec3 vP,vN;varying vec4 vS;varying vec3 vO;flat varying int vI;
void main(){vec4 a=uV[vI],b=uVb[vI];/* a: level y, tilt x, ripple, foam ; b: centre x, z, radius, bottom */vec3 v=normalize(vP-cameraPosition);float wob=a.y*(vP.x-b.x)+a.z*sin((vP.x-b.x)*26.+uTime*9.)*.012;float lv=a.x+wob;if(vP.y>lv)discard;vec3 W=uSky+uSunC*.62;vec3 c;
 if(gl_FrontFacing){vec3 n=normalize(vN);vec3 d=refract(v,n,.752);float th=max(0.,-dot(d,n))*b.z*1.9;vec2 q=vP.xy+d.xy*(th+.25)*vec2(1.5,1.)+vec2((vP.x-b.x)*-1.1,0.);vec4 t=wallTile(q,uPx*1.6);float sh=mix(.72,1.,shade(vec3(vP.xy,.03)+vec3(0.,0.,b.y+b.z)));c=t.rgb*(uSky+uSunC*(.34+cau(vec2(q.x,q.y*.8),.75)*.42)*sh);vec3 T3=exp(-th*vec3(4.6,.5,.75));c=c*T3+vec3(.0,.42,.36)*W*(1.-T3.r)*.60+vec3(0.,.3,.3)*uNight*(1.-T3.r);float nv=max(0.,dot(n,-v));c=mix(c,vec3(.0,.36,.48)*W,pow(1.-nv,2.5)*.7);c+=vec3(.5,1.,.95)*uSunC*smoothstep(.25,.9,dot(n.xz,normalize(vec2(-uSun.x,uSun.z*.35))))*.17;
  float y=lv-vP.y;c=mix(c,vec3(0.,.33,.42)*W,smoothstep(.026,.012,y)*.5);c=mix(c,vec3(.97,1.,1.)*W,smoothstep(.012,.007,y)*.95);c=mix(c,vec3(.95,1.,1.)*W,a.w*smoothstep(.05,.0,y)*step(.45,texture2D(tNo,vec2(vP.x*4.,y*5.-uTime*.2)).a+a.w*.25));}
 else{float t=(lv-cameraPosition.y)/v.y;vec3 s=cameraPosition+v*t;vec2 o=(s.xz-b.xy)/b.z;float r=length(o);vec2 mi=(texture2D(tNo,s.xz*3.+uTime*.07).ba-.5)*(.25+a.z);vec3 n=normalize(vec3(mi.x+sin(r*22.-uTime*13.)*o.x*a.z*.3,1.,mi.y));c=mix(vec3(.02,.62,.68)*W,env(reflect(v,n)),.34);c+=uSunC*smoothstep(.55,.75,mi.x*3.+.3)*.25;c=mix(c,vec3(.96,1.,1.)*W,clamp(a.w*smoothstep(.95,.1,r)*1.3*step(.38,texture2D(tNo,s.xz*5.).a+a.w*.3),0.,1.));c=mix(c,vec3(.93,1.,1.)*W,smoothstep(.9,.99,r)*.5);}
 gl_FragColor=vec4(c,1.);${OUT}}`;
  const GLASS_F = `
${COMMON}
varying vec3 vP,vN;varying vec4 vS;varying vec3 vO;flat varying int vI;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);if(!gl_FrontFacing)n=-n;float nv=max(0.,dot(n,v)),f=pow(1.-nv,2.6);vec3 r=reflect(-v,n),W=uSky+uSunC*.75+uNight*vec3(.45,.5,.35);vec3 c=mix(env(r),vec3(.08,.46,.55)*W,smoothstep(.5,.98,f)*.75);float a=.05+f*.72;if(!gl_FrontFacing)a*=.4;float hv=dot(r,uSun);float s=smoothstep(.93,.95,hv);
 /* tall window streak on the left shoulder */float w=smoothstep(.02,.05,n.x+.72)*smoothstep(.02,.05,-.50-n.x)*step(.0,n.z);if(gl_FrontFacing){c=mix(c,W,max(s,w*.8));a=max(a,max(s*.95,w*.5));}
 gl_FragColor=vec4(c,a);${OUT}}`;
  /* falling water: a tube around the flight path, s = seconds of flight */
  const STREAM_V = `
attribute vec4 iA,iV,iS;varying vec3 vN,vP;varying vec4 vS;uniform float uTime;
void main(){float s=mix(iS.x,iS.y,position.y);vec3 c=iA.xyz+iV.xyz*s;c.y-=.5*iV.w*s*s;vec3 d=iV.xyz;d.y-=iV.w*s;float sp=length(d),s0=length(iV.xyz);d/=max(sp,1e-4);vec3 x=normalize(cross(d,vec3(0.,0.,1.))),z=cross(x,d);float a=position.x*6.28318;float R=iA.w*sqrt(s0/max(sp,.01)),cl=s*9.;
 float k=s*26.-uTime*46.+iS.w*7.;R*=1.+.10*sin(k)*min(1.,s*4.)+.07*sin(a*3.+k*.7)+.05*sin(a*2.-k*1.3);R*=1.+iS.z*s*.5;float end=min(1.,(iS.y-s)*16.+.25),beg=iS.x>0.?min(1.,(s-iS.x)*16.+.25):1.;R*=sqrt(clamp(end*beg,0.,1.));if(iS.y<=iS.x)R=0.;
 vec3 o=x*cos(a)+z*sin(a);vec3 p=c+o*R;p.x+=sin(k*.5)*.004*s*8.*iS.z;vN=o;vP=p;vS=vec4(position.x,s*sp*.5-uTime*3.,iS.z,s);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  const STREAM_F = `
${COMMON}
varying vec3 vN,vP;varying vec4 vS;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float nv=max(0.,dot(n,v));float a=texture2D(tNo,vec2(vS.x*.9,vS.y*.42)).a*.6+texture2D(tNo,vec2(vS.x*1.7+.3,vS.y*.18)).b*.5;n.xy+=(a-.5)*.9;n=normalize(n);vec3 W=uSky+uSunC*.7+uNight*vec3(.35,.55,.45);vec3 c=mix(vec3(.05,.66,.70),vec3(.0,.24,.46),smoothstep(.72,.15,nv))*W;c=mix(c,vec3(.80,.99,1.)*W,smoothstep(.60,.78,a+nv*.12));c=mix(c,env(reflect(-v,n)),.10);c+=uSunC*smoothstep(.86,.97,dot(reflect(-v,n),uSun))*.9;c=mix(c,vec3(.95,1.,1.)*W,vS.z*smoothstep(.1,.6,vS.w)*.4*smoothstep(.3,.62,a));gl_FragColor=vec4(c,.94);${OUT}}`;
  /* drops, foam flecks, bubbles and confetti: closed-form flight in the vertex shader */
  const DROP_V = `
attribute vec4 aA,aV,aK;varying vec4 vC;varying vec2 vR;uniform float uSim,uScl;
void main(){float t=uSim-aA.w,l=aV.w;vec3 p=aA.xyz;if(t<0.||t>l){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}float k=t/l;if(aK.x>1.5&&aK.x<2.5)p+=vec3(sin(t*9.+aK.w*6.)*.02,t*aV.y,0.)+vec3(aV.x,0.,aV.z)*(1.-exp(-t*3.))*.33;else p+=aV.xyz*t-vec3(0.,.5*aK.z*t*t,0.);p.z=max(p.z,.02);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;float s=aK.y*.72*(aK.x>.5&&aK.x<1.5?1.+k*1.5:1.-k*k*.35);gl_PointSize=max(1.5,s*uScl*projectionMatrix[1][1]/gl_Position.w);vC=vec4(aK.x,k,aK.w,0.);vec2 vv=vec2(aV.x,aV.y-aK.z*t);vR=aK.x<.5?normalize(vv+vec2(1e-3))*min(1.,length(vv)*.28):vec2(0.);}`;
  const DROP_F = `
${COMMON}
varying vec4 vC;varying vec2 vR;
void main(){vec2 u=gl_PointCoord*2.-1.;u.y=-u.y;vec3 W=uSky+uSunC*.75+uNight*vec3(.45,.5,.35);float l=length(vR);if(l>.01){vec2 d=vR/l;u=vec2(dot(u,vec2(-d.y,d.x))*(1.+l*1.1),dot(u,d));}float r=length(u);if(r>1.)discard;vec3 c;float a=1.;
 if(vC.x<.5){c=mix(vec3(.30,.93,.95),vec3(.0,.40,.58),smoothstep(.35,.95,r))*W;c=mix(c,vec3(1.)*W*1.1,smoothstep(.42,.25,length(u-vec2(-.25,.35))));a=1.-vC.y*vC.y*.3;}
 else if(vC.x<1.5){c=vec3(.95,1.,1.)*W;a=smoothstep(1.,.5,r)*(1.-vC.y)*.8;}
 else if(vC.x<2.5){c=mix(vec3(.75,1.,1.),vec3(.95,1.,1.),smoothstep(.6,.9,r))*W;a=mix(.25,.9,smoothstep(.55,.85,r))*(1.-vC.y*vC.y);a=max(a,smoothstep(.35,.2,length(u-vec2(-.3,.3))));}
 else{float h=vC.z;vec3 k=h<.25?vec3(1.,.62,.03):h<.5?vec3(1.,.15,.07):h<.75?vec3(.02,.09,.72):vec3(.02,.60,.64);c=mix(k,k*.5,smoothstep(.5,1.,r))*W*1.1;c=mix(c,vec3(1.)*W*1.1,smoothstep(.42,.25,length(u-vec2(-.25,.35)))*.95);a=1.-smoothstep(.75,1.,vC.y);}
 gl_FragColor=vec4(c,a);${OUT}}`;

  /* ================= vessel shapes: [radius 0..1, height 0..1], outer glass ================= */
  const DANG = [
    [[0, 0], [.72, 0], [.86, .015], [.93, .05], [.95, .12], [.95, .9], [.93, .94], [.99, .97], [1, 1]],
    [[0, 0], [.6, 0], [.76, .02], [.9, .1], [1, .25], [1, .42], [.93, .58], [.78, .72], [.68, .82], [.66, .9], [.74, .97], [.8, 1]],
    [[0, 0], [.86, 0], [.97, .02], [1, .07], [.95, .2], [.84, .42], [.7, .66], [.62, .82], [.62, .92], [.72, .985], [.76, 1]],
    [[0, 0], [.52, 0], [.6, .03], [.68, .12], [.8, .34], [.9, .6], [.96, .82], [.98, .95], [1, 1]],
    [[0, 0], [.62, 0], [.74, .02], [.84, .07], [.88, .16], [.84, .34], [.82, .5], [.86, .66], [.92, .8], [.94, .9], [.9, .96], [.98, 1]]
  ];
  const smoothProf = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = i < 1 ? 1 : 3; for (let k = 0; k < n; k++) { const t = k / n, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); o.push([Math.max(0, f(0)), f(1)]); } } o.push(P[P.length - 1]); return o; };

  /* ================= layout: where everything stands, for any numbers and any shape of screen ================= */
  function layout(S, asp) {
    const nV = S.vao.length, nG = S.muc.length, items = S.ra.map((x, i) => ({ slot: I_RA + i, k: 'ra', d: x })).concat(S.no.map((x, i) => ({ slot: I_NO + i, k: 'no', d: x }))), M = items.length;
    let W = 3.9, H = W / asp; if (H < 3.3) { H = 3.3; W = Math.min(6.4, H * asp); } if (H > 5.2) H = 5.2; const L = { W, H, it: {}, mani: [], row: [] };
    const X0 = .1, X1 = W - .1, FW = X1 - X0, per = M <= Math.floor(FW / .6) ? Math.max(1, M) : Math.max(1, Math.floor(FW / .52)), rows = M ? Math.max(Math.ceil(M / per), M > Math.floor(FW / .6) ? 2 : 1) : 0, big = H > 4.3 ? 1.12 : 1; let y = .1; const ps = [];
    if (rows) { const n1 = Math.ceil(M / rows); let k = M; const cnt = []; for (let r = rows - 1; r >= 0; r--) { const c = r === 0 ? k : Math.min(k - r, Math.floor(M / rows)); cnt[r] = c; k -= c; }
      const cwm = FW / n1, s = clamp(cwm / .62, .88, rows > 1 ? .92 : 1.5) * big, pitch = { pl: rows > 1 ? .285 : .285 + (s - .88) * .08, drop: .37 * s };
      for (let r = rows - 1; r >= 0; r--) { const yb = y, yt = yb + pitch.pl + .03, ym = yt + pitch.drop; ps[r] = { yb, yt, ym, s, pl: pitch.pl, n: cnt[r], cw: Math.min(FW / cnt[r], 1.5) }; y = ym + .115 * s + .02; }
      let q = 0; for (let r = 0; r < rows; r++) { const R = ps[r], w = R.cw * R.n, x0 = (X0 + X1) / 2 - w / 2; R.x0 = X0; R.x1 = X1; for (let i = 0; i < R.n; i++, q++) { const t = items[q]; L.it[t.slot] = { slot: t.slot, k: t.k, id: t.d.id, ten: t.d.ten, mau: t.d.mau || MAU[(t.slot - I_RA) % 10], x: x0 + (i + .5) * R.cw, cw: R.cw, ym: R.ym, yt: R.yt, yb: R.yb, pl: R.pl, s: t.k === 'no' ? Math.min(s, 1.25) : s }; } }
      L.row = ps; }
    const yT = y + .12, top = H - .06, inH = (nV > 2 ? .6 : .62), yB = top - inH;
    let gw = nG ? [0, 1.12, 1.2, 1.4, 1.42, 1.5][nG] * W / 3.9 : 0; const tx0 = X0 + .02, tx1 = X1 - gw - (nG ? .17 : .02);
    L.t = { x0: tx0, x1: tx1, y0: yT + .05, y1: yB, z0: .05, z1: .8 }; L.nV = nV;
    const tw = tx1 - tx0; S.vao.forEach((d, i) => { const cw = tw / nV, s = clamp(cw / .8, .72, 1.25), cx = tx0 + (i + .5) * cw, dir = nV === 1 ? -1 : i < (nV - 1) / 2 ? 1 : i > (nV - 1) / 2 ? -1 : (i % 2 ? 1 : -1); L.it[I_VAO + i] = { slot: I_VAO + i, k: 'vao', id: d.id, ten: d.ten, x: cx, cw, s, dir, y: yB + .1, yp: top - .15, top }; });
    if (nG) { const gx0 = X1 - gw, gy0 = yT - .06, GH = top - gy0; let best = null; for (let c = 1; c <= nG; c++) { const r = Math.ceil(nG / c), sc = Math.min(gw / c * 1.25, (GH / r - .62) * 2) - (c * r - nG) * .015 - (gw / c < .46 ? 1 : 0); if (!best || sc > best.sc) best = { c, r, sc }; }
      let q = 0; const ch = GH / best.r; L.gr = []; for (let r = 0; r < best.r; r++) { const left = nG - q, n = Math.min(best.c, Math.ceil(left / (best.r - r))), cw = gw / n, yb = gy0 + (best.r - 1 - r) * ch, pl = .25, yS = yb + pl + .03, yP = yb + ch - .11, R = Math.min(cw * .5 - .045, .4, (ch - .7) * .9 + .1), h = Math.min(yP - .2 - yS, R * 4.2); L.gr.push({ y: yP, x1: gx0 + (n - .5) * cw, yS, yb, pl }); for (let i = 0; i < n; i++, q++) { const d = S.muc[q]; L.it[I_MUC + q] = { slot: I_MUC + q, k: 'muc', id: d.id, ten: d.ten, x: gx0 + (i + .5) * cw, cw, yb, pl, yS, yP, R, h, z: Math.max(.3, R + .07), dang: nG === 1 ? 1 : [0, 1, 2, 4, 3][q], row: r }; } }
      L.gx0 = gx0; L.gx1 = X1; L.gy0 = gy0; }
    return L;
  }

  /* ================= name plates ================= */
  class Plates {
    constructor() { this.c = cv(1024, 1024); this.g = this.c.getContext('2d', { willReadFrequently: false }); this.t = new T.CanvasTexture(this.c); this.t.colorSpace = T.SRGBColorSpace; this.t.anisotropy = 8; this.t.minFilter = T.LinearMipmapLinearFilter; this.reset(); }
    reset() { this.x = 4; this.y = 4; this.h = 0; this.L = []; this.g.clearRect(0, 0, 1024, 1024); }
    /* returns [u0,v0,u1,v1]; w,h in world units */
    add(txt, w, h, st) { const K = Math.min(340, 1000 / w), pw = Math.round(w * K), ph = Math.round(h * K); if (this.x + pw + 6 > 1024) { this.x = 4; this.y += this.h + 6; this.h = 0; } const q = { txt: String(txt || ''), x: this.x, y: this.y, w: pw, h: ph, K, st: st || {} }; this.x += pw + 6; this.h = Math.max(this.h, ph); this.L.push(q); this.draw(q); return [q.x / 1024, 1 - (q.y + ph) / 1024, (q.x + pw) / 1024, 1 - q.y / 1024]; }
    repaint() { this.g.clearRect(0, 0, 1024, 1024); this.L.forEach(q => this.draw(q)); this.t.needsUpdate = true; }
    draw(q) {
      const g = this.g, { x, y, w, h, K, st } = q, r = Math.min(h * .24, K * .06), rr = (a, b, c, d, e) => { g.beginPath(); g.moveTo(a + e, b); g.arcTo(a + c, b, a + c, b + d, e); g.arcTo(a + c, b + d, a, b + d, e); g.arcTo(a, b + d, a, b, e); g.arcTo(a, b, a + c, b, e); g.closePath(); }, ink = st.ink || '#12308f';
      g.save(); rr(x, y, w, h, r); g.fillStyle = st.rim || ink; g.fill(); const b = K * .0125; rr(x + b, y + b, w - 2 * b, h - 2 * b, r - b); g.fillStyle = st.bg || '#fffdf6'; g.fill();
      if (st.mau) { g.save(); rr(x + b, y + b, w - 2 * b, h - 2 * b, r - b); g.clip(); g.fillStyle = st.mau; g.fillRect(x, y + h - K * .035, w, K * .035); g.restore(); }
      const F = s => `700 ${s}px "Be Vietnam Pro",system-ui,sans-serif`, mw = w - K * .042, uh = h - K * (st.mau ? .055 : .03), ws = q.txt.trim().normalize('NFC').split(/\s+/); let L = null, sz = 0; const mx = Math.min(K * (st.max || .135), uh * .74);
      for (let s = mx; s >= K * .078; s -= K * .003) { g.font = F(s); const one = g.measureText(ws.join(' ')).width; if (one <= mw) { L = [ws.join(' ')]; sz = s; break; } if (s * 2.06 > uh) continue; let bestL = null, bw = 1e9; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), c = ws.slice(i).join(' '), m = Math.max(g.measureText(a).width, g.measureText(c).width); if (m < bw) { bw = m; bestL = [a, c]; } } if (bw <= mw) { L = bestL; sz = s; break; } }
      if (!L) { sz = Math.min(K * .088, uh / 2.06); g.font = F(sz); L = []; let c = ''; const fit = t => { while (t.length > 1 && g.measureText(t + '…').width > mw) t = t.slice(0, -1); return t.trim() + '…'; }; for (let i = 0; i < ws.length; i++) { const t = c ? c + ' ' + ws[i] : ws[i]; if (g.measureText(t).width <= mw) c = t; else if (L.length === 0 && c) { L.push(c); c = ws[i]; } else { c = fit(ws.slice(L.length ? L[0].split(' ').length : 0).join(' ')); break; } } L.push(g.measureText(c).width > mw ? fit(c) : c); }
      g.font = F(sz); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const cy = y + (h - (st.mau ? K * .025 : 0)) / 2, lh = sz * 1.03; L.forEach((t, i) => g.fillText(t, x + w / 2, cy + sz * .345 + (i - (L.length - 1) / 2) * lh)); g.restore();
    }
  }

  /* ================= the machine ================= */
  N.Machine = { PAL, MAU, create(canvas, opts) {
    opts = opts || {}; const auto = !opts.quality || opts.quality === 'auto'; let Q = auto ? ((root.navigator.hardwareConcurrency || 4) <= 2 ? 1 : 2) : { low: 0, medium: 1, high: 2 }[opts.quality]; if (Q === undefined) Q = 2;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); renderer.setClearColor('#dff3f6'); renderer.autoClear = true; renderer.info.autoReset = false;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(20, 1, 1, 60), ev = {}, emit = (k, ...a) => (ev[k] || []).slice().forEach(f => f(...a)); let W = 1, H = 1, dead = false, raf = 0, last = 0, L = null, S = { vao: [], ra: [], muc: [], no: [] }, tm = 0, sim = 0, spd = 1, slow = 16, slowT = 0;
    const inset = { top: 0, right: 0, bottom: 0, left: 0 }, v4 = n => Array.from({ length: n }, () => new T.Vector4()), plates = new Plates(), SHS = [512, 1024, 1536][Q];
    const srt = new T.WebGLRenderTarget(SHS, SHS, { type: T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true }); srt.depthTexture = new T.DepthTexture(SHS, SHS, T.UnsignedIntType); srt.depthTexture.compareFunction = T.LessEqualCompare; srt.depthTexture.minFilter = srt.depthTexture.magFilter = T.LinearFilter;
    /* waves */
    const NX = 72, NZ = 18, wh = new Float32Array(NX * NZ), wvv = new Float32Array(NX * NZ), wf = new Float32Array(NX * NZ), wd = new Uint16Array(NX * NZ * 4), tW = new T.DataTexture(wd, NX, NZ, T.RGBAFormat, T.HalfFloatType); tW.minFilter = tW.magFilter = T.LinearFilter; tW.needsUpdate = true;
    const U = { uTime: { value: 0 }, uDry: { value: 0 }, uNight: { value: 0 }, uPx: { value: .01 }, uWarn: { value: 0 }, uCauK: { value: 1 }, uSun: { value: V(-.45, .7, .55).normalize() }, uSunC: { value: V(1, 1, 1) }, uSky: { value: V(.4, .5, .6) }, tCau: { value: causticTex(256, Q ? 3 : 2) }, tPaint: { value: paintTex() }, tNo: { value: noiseTex(256) }, tTr: { value: srt.texture }, tSh: { value: srt.depthTexture }, uShM: { value: new T.Matrix4() }, uT0: { value: new T.Vector4() }, uT1: { value: new T.Vector4(1, 1, 1, 1) }, uPalm: { value: new T.Vector4(0, 0, 1, 1) }, uAz: { value: new T.Vector4(-99, -99, 0, 0) }, tPl: { value: plates.t }, tWave: { value: tW }, uLv: { value: 0 }, uDem: { value: 0 }, uDemOn: { value: 0 }, uLow: { value: 0 }, uImp: { value: v4(4) }, uF: { value: v4(NI + 3) }, uG: { value: v4(NI + 3) }, uV: { value: v4(5) }, uVb: { value: v4(5) }, uLamp: { value: new T.Vector4() }, uSim: { value: 0 }, uScl: { value: 1 } };
    for (const g of U.uG.value) g.w = 1; for (const f of U.uF.value) f.y = 1;
    const mats = [], mat = (v, f, o, d) => { const m = new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: v, fragmentShader: f, defines: Object.assign({ SHS: SHS + '.' }, d || {}) }, o || {})); mats.push(m); return m; };
    const mk = (geo, m, ro, par) => { const q = new T.Mesh(geo || new T.BufferGeometry(), m); q.frustumCulled = false; q.renderOrder = ro; (par || scene).add(q); return q; };
    const mWall = mk(new T.PlaneGeometry(40, 30), mat(WALL_V, WALL_F), 0); mWall.position.set(2, 15, 0);
    const mPool = mk(new T.PlaneGeometry(40, 24).rotateX(-PI / 2), mat(WALL_V, POOL_F), 1); mPool.position.set(2, 0, 12);
    const mTank = mk(new T.BoxGeometry(1, 1, 1), mat(WALL_V, TANK_F, { depthWrite: false }), 3.5), mMach = mk(null, mat(ENAMEL_V, ENAMEL_F), 3), mIn = mk(null, mat(ENAMEL_V, ENAMEL_F, null, { INSIDE: 1 }), 4), mDuck = mk(null, mIn.material, 5);
    const mVW = mk(null, mat(VES_V, VWATER_F, { side: T.DoubleSide }), 6), mGl = mk(null, mat(VES_V, GLASS_F, { side: T.DoubleSide, transparent: true, depthWrite: false }), 12), mPane = mk(new T.PlaneGeometry(1, 1), mat(WALL_V, PANE_F, { transparent: true, depthWrite: false }), 13);
    /* streams: two per item so that a tap can reopen while its last water still falls, plus the overflow into the pool */
    const NS = 2 * 22 + 2, sg = new T.InstancedBufferGeometry(); { const a = Q ? 10 : 7, b = Q ? 26 : 16, P = [], I = []; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) P.push(i / a, j / b, 0); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = j * (a + 1) + i; I.push(q, q + a + 1, q + 1, q + 1, q + a + 1, q + a + 2); } sg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); sg.setIndex(I); for (const k of ['iA', 'iV', 'iS']) { const t = new T.InstancedBufferAttribute(new Float32Array(NS * 4), 4); t.setUsage(T.DynamicDrawUsage); sg.setAttribute(k, t); } sg.instanceCount = 0; }
    const mStr = mk(sg, mat(STREAM_V, STREAM_F, { side: T.DoubleSide }), 7);
    const ND = [260, 480, 700][Q], dg = new T.BufferGeometry(); for (const k of ['aA', 'aV', 'aK']) { const t = new T.BufferAttribute(new Float32Array(ND * 4), 4); t.setUsage(T.DynamicDrawUsage); dg.setAttribute(k, t); } dg.setAttribute('position', new T.BufferAttribute(new Float32Array(ND * 3), 3)); for (let i = 0; i < ND; i++) dg.attributes.aA.array[i * 4 + 3] = -99;
    const mDr = new T.Points(dg, mat(DROP_V, DROP_F, { transparent: true, depthWrite: false })); mDr.frustumCulled = false; mDr.renderOrder = 14; scene.add(mDr); let dN = 0, dDirty = false; const R = rng(99);
    const drop = (kind, x, y, z, vx, vy, vz, life, size, g, c, delay) => { const i = dN++ % ND * 4, a = dg.attributes; a.aA.array.set([x, y, z, sim + (delay || 0)], i); a.aV.array.set([vx, vy, vz, life], i); a.aK.array.set([kind, size, g, c || 0], i); dDirty = true; };
    const splash = (x, y, z, k, n) => { for (let i = 0; i < n; i++) { const a = R() * TAU, s = (.12 + .5 * R()) * (.5 + k), u = (.5 + 1.1 * R()) * (.45 + .8 * k); drop(R() < .25 ? 1 : 0, x + Math.cos(a) * .02, y, z + Math.sin(a) * .02, Math.cos(a) * s, u, Math.sin(a) * s * .7, 2 * u / 6, .016 + .03 * R() * (.5 + k), 6, 0); } };
    /* shadow pass: opaque things write depth, water writes the colour it lets through */
    const shScene = new T.Scene(), shCam = new T.OrthographicCamera(-4, 4, 4, -4, .1, 30), shOp = new T.ShaderMaterial({ uniforms: U, vertexShader: `attribute vec4 aT,aQ;varying vec2 vU;${VITEM}void main(){vec3 p=position,n=normal;itemMove(p,n,aQ,aT.w);vU=vec2(aT.z,0.);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`, fragmentShader: `void main(){gl_FragColor=vec4(.5,.5,.5,1.);}`, side: T.DoubleSide });
    const shVW = new T.ShaderMaterial({ uniforms: U, vertexShader: VES_V.replace('varying vec3 vO;', 'varying vec3 vO;varying vec3 vW;').replace('vP=p;', 'vP=p;vW=mat3(viewMatrix)*n;'), fragmentShader: `uniform vec4 uV[5];varying vec3 vP,vN,vW;varying vec4 vS;varying vec3 vO;flat varying int vI;void main(){float z=abs(normalize(vW).z);float w=step(vP.y,uV[vI].x);vec3 c=mix(vec3(.47,.5,.5)*mix(.55,1.,smoothstep(.0,.35,z)),mix(vec3(.08,.30,.36),vec3(.30,.56,.56),smoothstep(.1,.75,z))+vec3(.3,.36,.3)*smoothstep(.86,.99,z),w);gl_FragColor=vec4(c,1.);}`, depthWrite: false });
    const shTank = new T.ShaderMaterial({ uniforms: U, vertexShader: WALL_V, fragmentShader: `uniform float uLv,uTime;uniform sampler2D tCau;varying vec3 vP;void main(){float w=step(vP.y,uLv);vec3 k=min(texture2D(tCau,vP.xy*.5+vP.z*.4+uTime*.02).rgb,texture2D(tCau,vP.yx*.43-vP.z*.3-uTime*.017).rgb);vec3 c=mix(vec3(.46,.49,.49),vec3(.17,.34,.36)+k*k*.9,w);gl_FragColor=vec4(c,1.);}`, depthWrite: false });
    const shM = mk(null, shOp, 0, shScene), shI = mk(null, shOp, 1, shScene), shD = mk(null, shOp, 2, shScene), shT = mk(mTank.geometry, shTank, 3, shScene), shV = mk(null, shVW, 4, shScene); let shDirty = true, shAge = 0;

    /* ---- state */
    const nl = () => ({ x: 0, v: 0 }), lv = { vi: .5, dem: .2, demOn: 0, am: 0 }, tgt = { vi: .5, dem: .2, demOn: 0, am: false }, ms = { w: 5 }, It = [], dripR = {}, byId = {}; let warnT = 0, duckX = .35, cushion = null;
    for (let i = 0; i < 22; i++) It[i] = { slot: i, on: false, open: 0, str: 0, hold: 0, ph: 0, seg: [{ a: 0, b: 0, on: false, str: 0 }, { a: 0, b: 0, on: false, str: 0 }], cur: 0, pop: nl(), sw: nl(), off: V(0, 0, 0), lvl: 0, lt: 0, full: 0, drip: R(), tilt: nl(), rip: 0, foam: 0, ap: 1, apD: 0, clog: 1, clogT: 1, spl: 0 };
    const sunS = { h: 11.4, day: null, ph: .5, want: .5 };

    /* ---- build */
    const clean = (a, n) => (Array.isArray(a) ? a : []).filter(x => x && x.id !== undefined && x.id !== null).slice(0, n).map(x => ({ id: x.id, ten: x.ten || '', mau: x.mau }));
    let lAsp = 0; const availA = () => clamp(Math.max(60, W - inset.left - inset.right) / Math.max(60, H - inset.top - inset.bottom), .62, 2);
    function build(s) {
      const was = {}; for (const id in byId) { const i = byId[id]; was[id] = { st: It[i.slot], x: i.x, y: i.ym || i.yS || i.y }; }
      if (s) S = { vao: clean(s.vao, 4), ra: clean(s.ra, 10), muc: clean(s.muc, 5), no: clean(s.no, 3) }; lAsp = availA(); L = layout(S, lAsp); for (const k in byId) delete byId[k];
      const old = It.slice(), used = new Set(); let na = 0; for (let i = 0; i < 22; i++) { const d = L.it[i], w = d && was[d.id]; if (d) byId[d.id] = d; if (w && s !== undefined) { const t = w.st; used.add(t); It[i] = t; t.slot = i; t.off.set(w.x - d.x, w.y - (d.ym || d.yS || d.y), 0); } else It[i] = null; }
      const free = old.filter(t => !used.has(t)); for (let i = 0; i < 22; i++) if (!It[i]) { const t = free.pop(), d = L.it[i]; It[i] = t; t.slot = i; t.on = false; t.open = t.hold = t.ph = 0; t.seg.forEach(q => { q.on = false; q.a = q.b = 0; }); t.off.set(0, 0, 0); t.lvl = t.lt = t.full = 0; t.clog = t.clogT = 1; t.pop.x = t.pop.v = 0; t.ap = d ? 0 : 1; t.apD = d ? .04 * na++ : 0; if (d && first) t.ap = 1; }
      geometry(); first = false; fit(); cam.snap = cam.snap || !cam.ok; shDirty = true;
    }
    let first = true;
    const own = [mMach, mIn, mDuck, mVW, mGl];
    function geometry() {
      FINE = [.5, .85, 1][Q]; plates.reset(); const K = new Kit(), t = L.t, C = PAL;
      /* gutters with the plates on their fronts, and the coral manifolds */
      L.row.forEach((r, ri) => {
        const x0 = .06, x1 = L.W - .06, cx = (x0 + x1) / 2, w = x1 - x0, zf = .58, hh = r.pl + .02; K.with({ mat: 2 }, () => { K.box(cx, r.yb + hh / 2, zf - .03, w, hh, .06, .022, C.white); K.box(cx, r.yb + .03, .28, w, .06, .5, .02, C.white); K.box(cx, r.yt - .03, .035, w, .1, .07, .02, C.white); for (const x of [x0 + .025, x1 - .025]) K.box(x, r.yb + hh / 2, .3, .05, hh, .58, .02, C.white); });
        K.with({ mat: 6 }, () => K.grid(1, 1, (u, v) => [x0 + .05 + u * (w - .1), r.yt - .055, .55 - v * .5, 0, 1, 0, 0, 0], '#ffffff'));
        K.with({ mat: 0 }, () => K.box(cx, r.yb - .008, zf - .03, w - .05, .022, .05, .01, C.cobalt));
        const q = Object.values(L.it).filter(i => i.ym === r.ym), a = .13, b = L.W - .13, rr = .05 * Math.min(1.15, r.s); K.with({ mat: 0, id: 25 }, () => { K.tube([[a, r.ym, .2], [b, r.ym, .2]], rr, C.coral, { n: 12 }); }); K.with({ mat: 1 }, () => { for (const x of [a, b]) K.ball(x, r.ym, .2, rr * 1.35, rr * 1.35, rr * 1.35, C.chrome, 14); });
        K.with({ mat: 0, id: 25 }, () => { if (ri === 0) { const n = Math.max(1, Math.round((t.x1 - t.x0) / 1.4)); for (let i = 0; i < n; i++) { const x = t.x0 + (i + .5) * (t.x1 - t.x0) / n; K.tube([[x, r.ym, .2], [x, t.y0 - .02, .2]], rr * .95, C.coral, { n: 12 }); K.with({ mat: 1, id: -1 }, () => K.rod([x - .075, r.ym, .2], [x + .075, r.ym, .2], rr * 1.28, C.chrome, 16)); } } else for (const x of [a, b]) K.tube([[x, L.row[ri - 1].ym, .2], [x, r.ym, .2]], rr * .8, C.coral, { n: 10 }); });
        q.forEach((i, j) => (i.k === 'ra' ? tap : drain)(K, i, r));
      });
      /* tank: white coping, chrome posts, base */
      K.with({ mat: 2 }, () => { K.box((t.x0 + t.x1) / 2, t.y0 - .045, .42, t.x1 - t.x0 + .1, .075, .84, .03, C.white); K.box((t.x0 + t.x1) / 2, t.y1 + .02, .02, t.x1 - t.x0 + .1, .07, .085, .025, C.white); });
      K.with({ mat: 0 }, () => K.box((t.x0 + t.x1) / 2, t.y0 - .082, .42, t.x1 - t.x0 + .04, .03, .8, .012, C.cobalt));
      K.with({ mat: 1 }, () => { for (const x of [t.x0 - .012, t.x1 + .012]) { K.rod([x, t.y0 - .02, t.z1 + .012], [x, t.y1 + .03, t.z1 + .012], .021, C.chrome, 10); K.ball(x, t.y1 + .04, t.z1 + .012, .032, .032, .032, C.chrome, 12); K.rod([x, t.y1 + .012, t.z1], [x, t.y1 + .012, .02], .014, C.chrome, 8); } });
      /* lamp */ U.uLamp.value.set(t.x0 + .1, t.y1 + .1, .12, 0); K.with({ mat: 1 }, () => K.rod([t.x0 + .1, t.y1 + .05, .1], [t.x0 + .1, t.y1 + .085, .1], .062, C.chrome, 16)); K.with({ mat: 7 }, () => K.at(t.x0 + .1, t.y1 + .08, .1, 0, 0, 0, 1, 1, 1, () => K.lathe([[.05, 0], [.05, .045], [.043, .075], [.025, .093], [0, .098]], 16, C.red)));
      for (let i = 0; i < L.nV; i++) inlet(K, L.it[I_VAO + i]);
      { const P = [t.x0, t.x1 - .1]; for (let i = 0; i < L.nV; i++) { const q = L.it[I_VAO + i]; P.push(q.sp.x + q.sv.x * .4); } P.sort((a, b) => a - b); let b = null; for (let i = 1; i < P.length; i++) { const g = P[i] - P[i - 1]; if (!b || g > b.g + .05) b = { g, c: (P[i] + P[i - 1]) / 2 }; } L.dx = clamp(b.c, t.x0 + .34, t.x1 - .34); L.dw = clamp(b.g / 2 - .34, .02, .4); L.tx = L.dx < (t.x0 + t.x1) / 2 ? t.x1 - .31 : t.x0 + .3; }
      { const uv = plates.add('Quỹ đệm', .5, .15, { bg: '#ee2f2a', ink: '#ffffff', rim: '#ffffff', max: .1 }); K.with({ mat: 9.5, id: 26, pv: [L.tx, t.y0, t.z1 + .03] }, () => K.quad(L.tx, t.y0 + .1, t.z1 + .03, .5, .15, uv)); }
      if (L.gr) goals(K, t); replace(mMach, K.geo()); shM.geometry = mMach.geometry;
      /* pool ladder and floor drain inside the tank */
      const I = new Kit(), lx = t.x1 - .36, z = .15; I.with({ mat: 1 }, () => { for (const x of [lx - .11, lx + .11]) I.tube([[x, t.y1 + .02, .06], [x, t.y1 + .16, .07], [x, t.y1 + .16, .19], [x, t.y0 + (t.y1 - t.y0) * .3, .19]], .017, C.chrome, { n: 9, fil: .07 }); const n = Math.round((t.y1 - t.y0) * .62 / .17); for (let i = 0; i < n; i++) { const y = t.y0 + (t.y1 - t.y0) * .34 + i * .17; I.box(lx, y, .19, .2, .024, .05, .01, C.chrome); } I.at(t.x0 + .5, t.y0 + .006, .4, 0, 0, 0, 1, 1, 1, () => I.lathe([[.085, 0], [.085, .01], [.07, .014], [0, .014]], 18, '#9fb4bd')); }); replace(mIn, I.geo()); shI.geometry = mIn.geometry;
      const D = new Kit(); duck(D); replace(mDuck, D.geo()); shD.geometry = mDuck.geometry;
      /* vessels */ const G = new Kit(), A = new Kit(); for (let i = 0; i < 5; i++) { const d = L.it[I_MUC + i]; if (!d) { U.uVb.value[i].set(0, 0, 1, 0); continue; } const P = smoothProf(DANG[d.dang]), th = Math.min(.03, d.R * .1), pv = [d.x, d.yS, d.z]; d.P = P; G.with({ id: d.slot, pv }, () => G.at(d.x, d.yS, d.z, 0, 0, 0, 1, 1, 1, () => { const o = P.map(p => [p[0] * d.R, p[1] * d.h]), q = P.filter(p => p[0] > 0 && p[1] > .01).map(p => [Math.max(.01, p[0] * d.R - th), p[1] * d.h]).reverse(); G.lathe(o.concat([[q[0][0], d.h + .004]], q.slice(1)), 30, '#ffffff'); })); A.with({ id: d.slot, pv }, () => A.at(d.x, d.yS + .025, d.z, 0, 0, 0, 1, 1, 1, () => A.lathe([[0, 0]].concat(P.filter(p => p[0] > 0).map(p => [Math.max(.01, p[0] * d.R - th * .8), p[1] * (d.h - .03)])), 30, '#ffffff'))); d.y0 = d.yS + .025; d.hw = (d.h - .03) * .9; U.uVb.value[i].set(d.x, d.z, d.R, d.yS); }
      replace(mGl, G.geo()); replace(mVW, A.geo()); shV.geometry = mVW.geometry; plates.t.needsUpdate = true;
      const fitBox = (m, z0) => { m.scale.set(t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0); m.position.set((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, (t.z0 + t.z1) / 2); m.updateMatrixWorld(); }; fitBox(mTank); fitBox(shT); mPane.scale.set(t.x1 - t.x0, t.y1 - t.y0, 1); mPane.position.set((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2, t.z1 + .002); U.uT0.value.set(t.x0, t.y0, t.z0, 0); U.uT1.value.set(t.x1, t.y1, t.z1, 0);
      U.uPalm.value.set(L.W - 2.3, L.H - 1.75, 2.9, 2.9); const TS = .325; U.uAz.value.set(Math.floor(-.1 / TS), Math.floor((L.H + .36) / TS), 1, 0);
    }
    const replace = (m, g) => { m.geometry.dispose(); m.geometry = g; };
    function plate(K, i, x, y, z, w, h, st) { const uv = plates.add(i.ten, w, h, st); K.with({ mat: 3, id: i.slot, pv: [x, y, z] }, () => K.quad(x, y, z, w, h, uv)); }
    function tap(K, i, r) {
      const s = i.s, x = i.x, y = i.ym, pv = [x, y, .3], c = i.mau; i.sp = V(x + .075 * s, y - .185 * s, .2 + .2 * s); i.land = r.yt - .055; i.py = r.yt;
      K.with({ mat: 1, id: i.slot, pv }, () => { K.rod([x - .055 * s, y, .2], [x + .055 * s, y, .2], .068 * Math.min(1.15, s), PAL.chrome, 16); K.tube([[x, y, .22], [x, y, .2 + .16 * s], [x + .045 * s, y - .02 * s, .2 + .2 * s], [x + .075 * s, y - .17 * s, .2 + .2 * s]], .034 * s, PAL.chrome, { n: 12, fil: .05 * s }); K.at(x + .075 * s, y - .185 * s, .2 + .2 * s, 0, 0, 0, s, s, s, () => K.lathe([[.026, 0], [.043, 0], [.046, .012], [.043, .03], [.034, .036]], 14, PAL.chrome)); });
      const z = .2 + .29 * s, W = [x, y + .015 * s, z]; K.with({ mat: 1, id: i.slot, pv: W }, () => K.rod([W[0], W[1], .2 + .1 * s], [W[0], W[1], z], .017 * s, PAL.chrome, 10));
      K.with({ mat: 0, id: i.slot, pv: W, mo: 1 }, () => K.at(...W, 0, 0, 0, s, s, s, () => { K.torus(.088, .025, 28, 10, c); for (let a = 0; a < 4; a++) K.at(0, 0, 0, 0, 0, a * PI / 2 + PI / 4, 1, 1, 1, () => K.box(.045, 0, 0, .082, .026, .022, .009, c)); K.ball(0, 0, .01, .033, .033, .024, c, 12); }));
      plate(K, i, x, r.yb + r.pl / 2 + .012, .583, Math.min(i.cw - .03, .95), r.pl - .02, { mau: c, max: .135 * Math.min(1.25, s) });
    }
    function drain(K, i, r) {
      const s = i.s, x = i.x, y = i.ym, pv = [x, y, .3], cy = y - .125 * s, z = .36, R0 = .088 * s; i.sp = V(x, y - .245 * s, z); i.land = r.yt - .055; i.py = r.yt; i.globe = [x, cy, z, R0];
      K.with({ mat: 1, id: i.slot, pv }, () => K.rod([x - .055 * s, y, .2], [x + .055 * s, y, .2], .068 * Math.min(1.15, s), PAL.chrome, 16)); K.with({ mat: 0, id: i.slot, pv, mo: .1 }, () => { K.tube([[x, y, .2], [x, y, z], [x, cy + R0 * .8, z]], .042 * s, PAL.navy, { n: 12, fil: .06 }); K.at(x, cy, z, PI / 2, 0, 0, 1, 1, 1, () => K.torus(R0, .02 * s, 26, 8, PAL.navy)); K.at(x, cy, z, 0, 0, 0, 1, 1, 1, () => K.torus(R0, .017 * s, 28, 8, PAL.navy)); K.tube([[x, cy - R0 * .8, z], [x, y - .245 * s, z]], .036 * s, PAL.navy, { n: 12 }); });
      K.with({ mat: 1, id: i.slot, pv }, () => K.ball(x, cy, z, R0 * .6, R0 * .6, R0 * .6, '#dff6f6', 14));
      K.with({ mat: 5, id: i.slot, pv: [x, cy - R0 * .1, z], mo: 3 }, () => { const r0 = rng(i.slot * 7), B = [[0, 0, 0, .92]]; for (let k = 0; k < 9; k++) { const a = r0() * TAU, b = (r0() - .5) * 2; B.push([Math.cos(a) * .55, b * .55, Math.sin(a) * .5, .36 + r0() * .22]); } for (const b of B) K.ball(x + b[0] * R0, cy + b[1] * R0, z + b[2] * R0, R0 * b[3], R0 * b[3], R0 * b[3], b[0] * 9 % 2 > .4 ? '#4b2f38' : '#33223a', 10); });
      plate(K, i, x, r.yb + r.pl / 2 + .012, .583, Math.min(i.cw - .03, .95), r.pl - .02, { bg: '#1d2756', ink: '#ffffff', rim: '#8fb0ff', max: .125 * Math.min(1.2, s) });
    }
    function inlet(K, i) {
      const s = i.s, r = .064 * s, x = i.x, d = i.dir, y = i.y, z = .42, tx = x + d * .15 * s; i.sp = V(tx + d * .045 * s, y - .012, z); i.sv = V(d * (L.nV === 1 ? .62 : .3), -.5, 0);
      K.with({ mat: 0, id: i.slot, pv: [x, i.top, .2] }, () => K.tube([[x, i.top + 5, z], [x, y + .2 * s, z], [tx, y + .05, z]], r, PAL.lemon, { n: 14, fil: .14 * s }));
      K.with({ mat: 1, id: i.slot, pv: [x, i.top, .2] }, () => { const a = Math.atan2(-(tx - x), .2 * s - .05 > 0 ? (.2 * s - .05) : .1); K.at(tx, y + .05, z, 0, 0, a + PI, 1, 1, 1, () => K.at(0, 0, 0, PI, 0, 0, 1, 1, 1, () => K.lathe([[r * .9, .05], [r * 1.28, .045], [r * 1.3, .01], [r * 1.5, -.045], [r * 1.5, -.06], [r * 1.25, -.06], [r * 1.05, 0], [0, .01]].reverse(), 20, PAL.chrome))); K.rod([x, i.top + .22, z], [x, i.top + .28, z], r * 1.35, PAL.chrome, 16); });
      plate(K, i, x, i.yp, z + r + .02, Math.min(i.cw - .06, 1.25), .25, { ink: '#12308f', max: .135 * Math.min(1.2, s + .1) });
    }
    function goals(K, t) {
      const C = PAL, rx = t.x1 + .105, z = .14, y0 = t.y0 - .035, rr = .046; K.with({ mat: 0, id: 24 }, () => { K.tube([[t.x1 - .12, y0 + .02, .5], [t.x1 + .02, y0 + .02, .5], [rx, y0 + .02, .5], [rx, y0 + .02, z], [rx, L.gr[0].y, z], [Math.max(...L.gr.filter((g, i) => i === 0).map(g => g.x1)), L.gr[0].y, z]], rr, C.cobalt, { n: 12, fil: .1 }); L.gr.slice(1).forEach(g => K.tube([[rx, g.y, z], [g.x1, g.y, z]], rr * .95, C.cobalt, { n: 12 })); });
      K.with({ mat: 1 }, () => { for (const g of L.gr) K.rod([rx, g.y - .05, z], [rx, g.y + .05, z], rr * 1.4, C.chrome, 14); });
      const py = y0 + .44, P = [rx, py, .24]; K.with({ mat: 0 }, () => K.rod([rx, py, z - .06], [rx, py, .24], .1, C.coral, 24)); K.with({ mat: 1 }, () => K.at(...P, 0, 0, 0, 1, 1, 1, () => K.torus(.096, .014, 28, 8, C.chrome))); K.with({ mat: 0, id: 24, pv: [rx, py, .25], mo: 4 }, () => { for (let a = 0; a < 3; a++) K.at(rx, py, .252, 0, 0, a * TAU / 3, 1, 1, 1, () => K.box(.04, 0, 0, .075, .034, .018, .008, C.lemon)); K.ball(rx, py, .255, .024, .024, .02, C.white, 10); });
      L.gr.forEach((g, ri) => { const x0 = L.gx0 - .02, x1 = L.W - .06, it = Object.values(L.it).filter(i => i.k === 'muc' && i.row === ri), dp = Math.max(...it.map(i => i.z + i.R)) + .05, h = g.pl + .02; K.with({ mat: 2 }, () => { K.box((x0 + x1) / 2, g.yS - .02, dp / 2 + .005, x1 - x0, .045, dp, .018, C.white); K.box((x0 + x1) / 2, g.yb + h / 2 - .002, dp - .035, x1 - x0, h, .05, .02, C.white); }); K.with({ mat: 0 }, () => K.box((x0 + x1) / 2, g.yb - .008, dp - .035, x1 - x0 - .05, .022, .045, .01, C.cobalt));
        for (const i of it) { const s = clamp(i.cw / .6, .8, 1.25); i.sp = V(i.x, i.yP - .135, i.z); i.fz = dp; K.with({ mat: 0, id: i.slot, pv: [i.x, i.yP, z] }, () => K.tube([[i.x, i.yP, z], [i.x, i.yP, i.z], [i.x, i.yP - .1, i.z]], .036 * s, C.cobalt, { n: 12, fil: .07 })); K.with({ mat: 1, id: i.slot, pv: [i.x, i.yP, z] }, () => K.at(i.x, i.yP - .135, i.z, 0, 0, 0, s, s, s, () => K.lathe([[.028, 0], [.046, 0], [.05, .012], [.046, .04], [.037, .046]], 14, C.chrome)));
          const bx = i.x + Math.min(i.cw * .3, .24), by = i.yP - .02, bz = z + .07; K.with({ mat: 1 }, () => K.rod([bx, i.yP, z], [bx, i.yP, bz + .01], .01, C.chrome, 8)); K.with({ mat: 4, id: i.slot, pv: [bx, by + .02, bz], mo: 2 }, () => { K.at(bx, by - .075 * s, bz, 0, 0, 0, s, s, s, () => K.lathe([[.0, .012], [.04, .0], [.047, .002], [.038, .018], [.03, .045], [.022, .066], [0, .074]], 16, C.brass)); K.ball(bx, by - .08 * s, bz, .012 * s, .012 * s, .012 * s, C.brass, 8); });
          plate(K, i, i.x, g.yb + g.pl / 2 + .01, dp - .007, Math.min(i.cw - .05, 1.05), g.pl - .02, { mau: C.cobalt, max: .125 * Math.min(1.25, s) }); } });
    }
    /* a rubber duck looking to +x, 1 unit = body length */
    function duck(K) {
      const Y = '#ffcf1f', O = '#ff7a2e', m = (mat, f, id, pv) => K.with({ mat, id: id === undefined ? -1 : id, pv: pv || [0, 0, 0] }, f);
      m(8, () => { K.grid(seg(26), seg(18), (u, v) => { const t = u * TAU, p = (v - .5) * PI, c = Math.cos(p), X = Math.sin(t) * c, Yy = Math.sin(p), Z = Math.cos(t) * c, tail = ss(-.35, -1, X), ch = ss(.1, .9, X); const x = X * .5 * (1 - .04 * Yy), y = Yy * (.27 + .04 * ch) * (Yy < 0 ? .8 : 1) + tail * tail * .2 + (Yy < 0 ? .0 : 0), z = Z * .35 * (1 - tail * .55); const n = V(X / .5, Yy / .27 - tail * .6, Z / .35).normalize(); return [x, y, z, n.x + tail * .1, n.y, n.z, u, v]; }, Y); K.ball(.23, .42, 0, .245, .235, .235, Y, 24); K.ball(.12, .2, 0, .24, .2, .22, Y, 18); for (const s of [-1, 1]) K.at(-.06, .05, s * .3, s * -.18, s * .1, .25, 1, 1, 1, () => K.ball(0, 0, 0, .25, .14, .075, '#ffc107', 16)); });
      m(8, () => { K.ball(.49, .385, 0, .13, .034, .115, O, 16); K.ball(.47, .35, 0, .1, .03, .09, '#f0602a', 14); });
      m(9, () => { for (const s of [-1, 1]) K.ball(.385, .485, s * .135, .034, .046, .034, '#0c1230', 12); }); m(8, () => { for (const s of [-1, 1]) K.ball(.41, .505, s * .142, .011, .013, .011, '#ffffff', 8); });
      m(9, () => { for (const s of [-1, 1]) { K.at(.43, .485, s * .115, 0, s * -.42 + PI / 2, 0, 1, 1, 1, () => K.box(0, 0, 0, .2, .125, .035, .016, '#10163a')); K.at(.27, .505, s * .235, 0, 0, 0, 1, 1, 1, () => K.box(0, 0, 0, .3, .026, .02, .008, '#ff6f52')); } K.box(.455, .505, 0, .03, .03, .1, .01, '#ff6f52'); }, I_KINH, [.43, .6, 0]);
      const c0 = K.C.length / 3; K.with({ mat: 8, id: I_PHAO, pv: [0, -.02, 0] }, () => K.at(0, -.02, 0, PI / 2, 0, 0, 1.28, .98, 1, () => K.torus(.43, .105, 40, 12, '#ffffff'))); for (let i = c0; i < K.C.length / 3; i++) { const u = K.T[i * 4]; if (Math.floor(u * 8 + .5) % 2) { const k = col('#f0392b'); K.C[i * 3] = k[0]; K.C[i * 3 + 1] = k[1]; K.C[i * 3 + 2] = k[2]; } }
    }

    /* ---- camera */
    const EL = .175, YA = .07, cam = { x: 2, y: 1.8, d: 14, cx: 0, cy: 0, ok: false, snap: true, w: 4.5 }, EU = new T.Euler(0, 0, 0, 'YXZ'), vv = V(0, 0, 0), FOV = 16 * PI / 180; let foc = null, want = { x: 2, y: 1.8, d: 14, cx: 0, cy: 0 };
    function place(c) { EU.set(-EL, YA, 0); camera.quaternion.setFromEuler(EU); camera.position.set(0, 0, c.d).applyQuaternion(camera.quaternion).add(vv.set(c.x, c.y, .4)); const f = Math.max(H, 500) / 2 / Math.tan(FOV / 2); camera.fov = 2 * Math.atan(H / 2 / f) * 180 / PI; camera.aspect = W / H; camera.near = Math.max(.5, c.d - 7); camera.far = c.d + 22; camera.setViewOffset(W, H, -c.cx, -c.cy, W, H); camera.updateMatrixWorld(); return f; }
    const scr = (x, y, z) => { vv.set(x, y, z).project(camera); return [(vv.x + 1) / 2 * W, (1 - vv.y) / 2 * H]; };
    function boxOf(id) { if (!L) return null; if (id === 'be') return [L.t.x0, L.t.y0 - .08, L.t.x1, L.t.y1 + .25, .8]; const i = byId[id]; if (!i) return null; if (i.k === 'vao') return [i.x - i.cw / 2, i.y - .05, i.x + i.cw / 2, i.top, .45]; if (i.k === 'muc') return [i.x - i.cw / 2, i.yb, i.x + i.cw / 2, i.yP + .06, i.fz || .5]; return [i.x - i.cw / 2, i.yb, i.x + i.cw / 2, i.ym + .1, .5]; }
    function solve(id) {
      const aw = Math.max(60, W - inset.left - inset.right), ah = Math.max(60, H - inset.top - inset.bottom), cx = inset.left + aw / 2 - W / 2, cy = inset.top + ah / 2 - H / 2; let b = id !== null && boxOf(id), P; if (b) { const g = Math.max(.35, .28 * Math.max(b[2] - b[0], b[3] - b[1])); P = [[b[0] - g, b[1] - g, 0], [b[2] + g, b[1] - g, b[4]], [b[0] - g, b[1] - g, b[4]], [b[2] + g, b[3] + g, 0], [b[0] - g, b[3] + g, b[4]]]; } else P = [[.02, .06, .58], [L.W - .02, .06, .58], [0, L.H, .45], [L.W, L.H, .45], [L.W, L.H - 1, 0], [0, L.H - 1, .8]];
      const s = { x: L.W / 2, y: L.H / 2, d: 14, cx, cy }; for (let k = 0; k < 7; k++) { const f = place(s), q = P.map(p => scr(...p)); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } const u = s.d / f; s.x += ((x0 + x1) / 2 - W / 2 - cx) * u; s.y -= ((y0 + y1) / 2 - H / 2 - cy) * u; s.d *= Math.max((x1 - x0) / (aw - 4), (y1 - y0) / (ah - 4)); } return s;
    }
    function fit() { if (!L) return; want = solve(foc); if (cam.snap || !cam.ok) { Object.assign(cam, want); for (const k of ['x', 'y', 'd', 'cx', 'cy']) cam['v_' + k] = 0; cam.ok = true; cam.snap = false; } place(cam); }

    /* ---- sun */
    function sun() {
      let k, n = 0, h = sunS.h; if (sunS.day !== null) { const p = sunS.ph - Math.floor(sunS.ph); k = Math.sin((p - .5) * PI) * .8; n = 0; } else { k = clamp((h - 12) / 6.6, -1, 1); n = Math.max(ss(6.6, 5, h), ss(18, 19.8, h)); }
      const w = k * k, a = V(-.5 + k * .55 * (k > 0 ? 1.5 : .9), .74 - .34 * w, .56).normalize(); if (n > .5) a.set(-.35, .8, .5).normalize(); U.uSun.value.copy(a); U.uNight.value = n; const g = 1 - n; U.uSunC.value.set(lerp(.10, 1.16, g), lerp(.15, 1.0 - w * .36, g), lerp(.30, .66 - w * .46, g)).multiplyScalar(1.12 * (1 - .22 * w)); U.uSky.value.set(lerp(.10, .245 + w * .07, g), lerp(.17, .42, g), lerp(.42, .76, g));
      if (!L) return; const c = V(L.W / 2 + .2, L.H / 2, .3), r = Math.hypot(L.W, L.H) / 2 + .35; shCam.left = -r; shCam.right = r; shCam.top = r; shCam.bottom = -r; shCam.near = .5; shCam.far = 14; shCam.position.copy(c).addScaledVector(a, 7); shCam.lookAt(c); shCam.updateProjectionMatrix(); shCam.updateMatrixWorld(); U.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse);
    }
    const CW = new T.Color('#ffffff'), CC = new T.Color(); const CHALF = new T.Color().setRGB(.5, .5, .5, T.LinearSRGBColorSpace);
    function shadow() { sun(); renderer.getClearColor(CC); renderer.setClearColor(CHALF, 1); renderer.setRenderTarget(srt); renderer.render(shScene, shCam); renderer.setRenderTarget(null); renderer.setClearColor(CC, 1); shDirty = false; shAge = 0; }

    /* ---- water */
    const ix = (x, z) => { const t = L.t; return [clamp((x - t.x0) / (t.x1 - t.x0) * NX - .5, 0, NX - 1), clamp((z - t.z0) / (t.z1 - t.z0) * NZ - .5, 0, NZ - 1)]; };
    function poke(x, z, dv, rad, fo) { const [a, b] = ix(x, z), cx = (L.t.x1 - L.t.x0) / NX, cz = (L.t.z1 - L.t.z0) / NZ, ra = Math.ceil(rad * 2 / cx), rb = Math.ceil(rad * 2 / cz); for (let j = Math.max(0, Math.floor(b - rb)); j <= Math.min(NZ - 1, b + rb); j++) for (let i = Math.max(0, Math.floor(a - ra)); i <= Math.min(NX - 1, a + ra); i++) { const d = Math.hypot((i - a) * cx, (j - b) * cz) / rad, e = Math.exp(-d * d); wvv[j * NX + i] += dv * e; if (fo) wf[j * NX + i] = Math.min(1.1, wf[j * NX + i] + fo * e); } }
    const hAt = (x, z) => { const [a, b] = ix(x, z), i = Math.min(NX - 2, Math.floor(a)), j = Math.min(NZ - 2, Math.floor(b)), f = a - i, g = b - j, k = j * NX + i; return lerp(lerp(wh[k], wh[k + 1], f), lerp(wh[k + NX], wh[k + NX + 1], f), g); };
    let wAcc = 0; const WD = 1 / 90; function waves(dt) {
      const t = L.t, cx = (t.x1 - t.x0) / NX, cz = (t.z1 - t.z0) / NZ, dep = Math.max(.02, U.uLv.value - t.y0), c2 = Math.min(2.6, 3.4 * Math.tanh(dep * 1.6)), kx = c2 / (cx * cx) * WD, kz = c2 / (cz * cz) * WD; const lim = .45 / (WD * (1 / (cx * cx) + 1 / (cz * cz)) * WD), sc = Math.min(1, lim / c2); const KX = kx * sc, KZ = kz * sc, dm = Math.exp(-1.15 * WD), vs = .012, cap = Math.min(.12, dep * .8 + .002);
      wAcc = Math.min(wAcc + dt, .1); while (wAcc >= WD) { wAcc -= WD; let m = 0; for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { const h = wh[k], l = i ? k - 1 : k, r = i < NX - 1 ? k + 1 : k, d = j ? k - NX : k, u = j < NZ - 1 ? k + NX : k; wvv[k] = (wvv[k] + KX * (wh[l] + wh[r] - 2 * h) + KZ * (wh[d] + wh[u] - 2 * h)) * dm; } for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { const l = i ? k - 1 : k, r = i < NX - 1 ? k + 1 : k; wvv[k] += vs * (wvv[l] + wvv[r] - 2 * wvv[k]); } for (let k = 0; k < wh.length; k++) { let h = wh[k] + wvv[k] * WD; if (!(Math.abs(h) < cap)) { h = h > 0 ? cap : h < 0 ? -cap : 0; wvv[k] *= .3; } wh[k] = h; m += h; } m /= wh.length; for (let k = 0; k < wh.length; k++) wh[k] -= m; }
      const fd = Math.exp(-dt * .85), mixf = clamp(dt * 5, 0, .4); for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { const l = i ? k - 1 : k, r = i < NX - 1 ? k + 1 : k, d = j ? k - NX : k, u = j < NZ - 1 ? k + NX : k; wf[k] = (wf[k] * (1 - mixf) + mixf * .25 * (wf[l] + wf[r] + wf[d] + wf[u])) * fd; const q = k * 4, F = T.DataUtils.toHalfFloat; wd[q] = F(wh[k]); wd[q + 1] = F((wh[r] - wh[l]) / (2 * cx)); wd[q + 2] = F((wh[u] - wh[d]) / (2 * cz)); wd[q + 3] = F(wf[k]); } tW.needsUpdate = true;
    }
    /* flight time from p with speed vy (down negative) to height y */
    const GR = 6, flight = (p, vy, y) => { const h = p.y - y; return h <= 0 ? .001 : (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GR * h))) / GR; };
    function target(i) { if (i.k === 'vao') return lv.am > .5 || U.uLv.value < L.t.y0 + .004 ? L.t.y0 + .004 : U.uLv.value; if (i.k === 'muc') return i.y0 + It[i.slot].lvl * i.hw; return i.land; }
    const vel = i => i.k === 'vao' ? i.sv : i.k === 'ra' ? VT : i.k === 'no' ? VN : VG, VT = V(.2, -.35, .05), VN = V(0, -.25, 0), VG = V(0, -.3, 0), radius = (i, s) => i.k === 'vao' ? (.026 + .085 * s) * i.s : i.k === 'muc' ? .012 + .022 * s : i.k === 'no' ? (.013 + .02 * s) * i.s : (.017 + .027 * s) * i.s;
    function hit(i, k, dt, x, y, z, str) { /* water arrives */
      const st = It[i.slot]; if (i.k === 'vao') { const t = L.t; x = clamp(x, t.x0 + .06, t.x1 - .06); if (U.uLv.value > t.y0 + .01) { poke(x + (R() - .5) * .08, z + (R() - .5) * .1, (R() - .56) * 2.6 * (.3 + str) * dt * 14, .05 + .04 * str, str * dt * 7); U.uImp.value[i.slot].set(x, z, str, 0); } st.spl += dt * (10 + 46 * str); } else if (i.k === 'muc') { st.rip = Math.min(1, st.rip + dt * 6); st.foam = Math.min(1, st.foam + dt * 5 * (.4 + str)); st.tilt.v += (R() - .5) * dt * 9 * (.3 + str); st.spl += dt * (3 + 8 * str); } else st.spl += dt * (8 + 20 * str);
      let n = Math.floor(st.spl); st.spl -= n; n = Math.min(n, 8); if (n) { if (i.k === 'muc') splash(x, y, z, .12 + .2 * str, n); else splash(x, y + .01, z, i.k === 'vao' ? .25 + .75 * str : .16 + .3 * str, n); if (i.k === 'vao' && U.uLv.value > L.t.y0 + .25) for (let j = 0; j < n; j += 2) drop(2, x + (R() - .5) * .16, y - .04 - R() * .2 * (1 + str), L.t.z1 - .03, (R() - .5) * .5, .28 + R() * .2, 0, .5 + R() * .7, .014 + R() * .024, 0, R()); }
    }
    const stepT = s => 1 + 3.2 * ss(2, 30, s);
    function flows(dt) {
      const k = stepT(spd), ds = dt * k; let n = 0, tr = 0, tg = 0; const A = sg.attributes.iA.array, B = sg.attributes.iV.array, C = sg.attributes.iS.array; for (const q of U.uImp.value) q.z *= Math.exp(-dt * 3.5);
      for (let s = 0; s < 22; s++) { const i = L.it[s], st = It[s]; if (!i) continue; if (st.hold > 0) { st.hold -= dt; if (st.hold <= 0) st.on = false; }
        const go = st.on ? 1 : 0; st.open += clamp(go - st.open, -dt * k / .22, dt * k / .16); const fl = st.open > .25; st.ph += dt * (1.1 + st.str) * k * .8 * st.open;
        if (fl && !st.seg[st.cur].on) { const o = 1 - st.cur, c = st.seg[st.cur].b > st.seg[st.cur].a ? o : st.cur; st.cur = c; const g = st.seg[c]; g.on = true; g.a = g.b = 0; g.str = st.str; }
        for (const g of st.seg) { if (g.on && !fl) g.on = false; if (!g.on && g.b <= g.a) continue; if (g.on) g.str += (st.str - g.str) * (1 - Math.exp(-dt * 6)); const v = vel(i), str = g.str * (.35 + .65 * (g.on ? st.open : 1)), Tm = flight(i.sp, v.y, target(i)); g.b = Math.min(Tm, g.b + ds); if (!g.on) g.a = Math.min(g.b, g.a + ds); if (g.b >= Tm - 1e-4 && g.a < Tm) hit(i, k, dt, i.sp.x + v.x * Tm, target(i), i.sp.z + v.z * Tm, g.str); else if (!g.on && g.a > g.b - .002) { g.a = g.b = 0; continue; }
          if (g.b > g.a && n < NS) { const q = n++ * 4; A[q] = i.sp.x; A[q + 1] = i.sp.y; A[q + 2] = i.sp.z; A[q + 3] = radius(i, str); B[q] = v.x; B[q + 1] = v.y; B[q + 2] = v.z; B[q + 3] = GR; C[q] = g.a; C[q + 1] = g.b; C[q + 2] = i.k === 'vao' ? .35 + str * .6 : .25; C[q + 3] = s; } }
        /* drips */ const dr = dripR[i.id]; if (dr > 0 && st.open < .05 && spd > 0) { st.drip += dt * k * lerp(.7, 4.2, dr); if (st.drip > 1) { st.drip %= 1; oneDrop(i); } } if (i.k === 'muc') tg = Math.max(tg, st.open); if (i.k === 'ra' || i.k === 'no') tr = Math.max(tr, st.open); }
      sg.instanceCount = n; for (const a of ['iA', 'iV', 'iS']) sg.attributes[a].needsUpdate = true; const f = U.uF.value; f[24].set(tg, 1, 0, f[24].w + dt * k * 1.6 * tg); f[25].set(tr, 1, 0, f[25].w + dt * k * 1.4 * tr);
    }
    const later = []; function oneDrop(i) { const y = target(i), t = flight(i.sp, 0, y); drop(0, i.sp.x, i.sp.y, i.sp.z, 0, 0, 0, t, .045 * (i.s || 1), GR, 0); later.push([sim + t, () => { splash(i.sp.x, y + .005, i.sp.z, .05, 4); if (i.k === 'vao' && U.uLv.value > L.t.y0 + .01) poke(i.sp.x, i.sp.z, -.9, .05, .25); if (i.k === 'muc') { It[i.slot].rip = Math.min(1, It[i.slot].rip + .5); } }]); if (later.length > 80) later.shift(); }

    /* ---- one step */
    const dk = { x: 0, y: 0, z: .42, r: 0, p: 0, yaw: -.5, t: 0, gl: nl(), ri: nl(), g: 0, l: 0 }; let sunLast = -1, dryDrop = 0;
    function step(dt) {
      if (!(dt > 0)) dt = 0; dt = Math.min(dt, .1); if (!L) return; tm += dt; sim += dt * stepT(spd); U.uTime.value = tm; U.uSim.value = sim; const t = L.t, TH = (t.y1 - t.y0) * .86;
      const ov = lv.vi; damp(lv, 'vi', tgt.vi, ms.w, dt); damp(lv, 'dem', tgt.dem, 6, dt); damp(lv, 'am', tgt.am ? 1 : 0, 2.6, dt); lv.demOn += (tgt.demOn - lv.demOn) * (1 - Math.exp(-dt * 6)); const dv = lv.vi - ov, vi = Math.max(0, lv.vi); U.uLv.value = t.y0 + vi * TH; U.uDem.value = t.y0 + clamp(lv.dem, 0, 1.15) * TH; U.uDemOn.value = lv.demOn; U.uDry.value = clamp(lv.am * 1.02, 0, 1); { const g = U.uG.value[26], f = U.uF.value[26]; g.y = U.uDem.value - t.y0; f.y = Math.max(.001, lv.demOn); } const low = lv.demOn * (1 - lv.am) * ss(.0, .03, lv.dem - vi); U.uLow.value += (low - U.uLow.value) * (1 - Math.exp(-dt * 4)); U.uWarn.value += (warnT - U.uWarn.value) * (1 - Math.exp(-dt * 5));
      if (Math.abs(dv) > 1e-5) { shDirty = true; /* the level moves: the whole body of water sways */ const a = clamp(dv * 2.2, -.05, .05); for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) wvv[k] += a * Math.cos(PI * (i + .5) / NX) * (1 + .3 * Math.cos(TAU * (i + .5) / NX)); }
      if (vi > .01) { const q = tm * .9; poke(t.x0 + (t.x1 - t.x0) * (.5 + .46 * Math.sin(q * .37)), t.z0 + (t.z1 - t.z0) * (.5 + .4 * Math.sin(q * .71)), Math.sin(q * 5.3) * dt * 1.1, .12, 0); }
      for (let i = later.length - 1; i >= 0; i--) if (later[i][0] <= sim) later.splice(i, 1)[0][1]();
      for (let s = 0; s < 22; s++) { const i = L.it[s], st = It[s], f = U.uF.value[s], g = U.uG.value[s]; if (!i) { f.set(0, 1, 0, 0); continue; } const e = Math.exp(-dt * 7); st.off.multiplyScalar(e); if (st.off.lengthSq() > 1e-7) shDirty = true; if (st.apD > 0) st.apD -= dt; else if (st.ap < 1) { st.ap = Math.min(1, st.ap + dt / .32); shDirty = true; if (st.ap === 1) st.pop.v += 1.6; } osc(st.pop, 17, .3, dt); osc(st.sw, 13, .09, dt); osc(st.tilt, 9, .1, dt); st.rip *= Math.exp(-dt * 1.4); st.foam *= Math.exp(-dt * 1.3); damp(st, 'lvl', st.lt, ms.w, dt); damp(st, 'clog', st.clogT, 3, dt);
        st.full += ((i.k === 'muc' && st.lvl > .985 ? 1 : 0) - st.full) * (1 - Math.exp(-dt * 5)); const ap = ss(0, 1, st.ap) * (1 + clamp(st.pop.x, -.4, .4)); f.set(Math.max(st.open, st.full), Math.max(.001, ap), i.k === 'muc' ? st.sw.x : 0, st.ph); g.set(st.off.x, st.off.y, 0, i.k === 'no' ? .25 + .75 * clamp(st.clog, 0, 1) : 1); if (i.k === 'no' && st.clog < .01) g.w = Math.max(.001, st.clog * 25); if (i.k === 'muc') { const q = U.uV.value[s - I_MUC]; if (Math.abs(st.lvl - st.lt) > 1e-4) shDirty = true; q.set((i.y0 + clamp(st.lvl, 0, 1.06) * i.hw - (st.lvl < .002 ? .05 : 0)) * 1 + st.off.y, clamp(st.tilt.x, -.25, .25), st.rip, st.foam); U.uVb.value[s - I_MUC].x = i.x + st.off.x; } }
      flows(dt); waves(dt); duckStep(dt, vi, t);
      if (lv.am > .6) { dryDrop += dt; const i = L.it[I_VAO] || null; if (dryDrop > 2.6) { dryDrop = 0; if (i) oneDrop(i); } }
      if (sunS.day !== null) { const d = sunS.want - sunS.ph, m = .9 * dt; sunS.ph += Math.abs(d) < m ? d : d > 4 * m ? (d > .9 ? (sunS.ph = sunS.want - .9, m) : m) : d * Math.min(1, dt * 6); shDirty = true; }
      const c = cam; let mv = 0; for (const k of ['x', 'y', 'd', 'cx', 'cy']) { damp(c, k, want[k], c.w, dt); mv += Math.abs(c[k] - want[k]); } shAge++; emit('tick', dt, tm); slowT++;
    }
    function duckStep(dt, vi, t) {
      const am = lv.am > .5, s = clamp((t.x1 - t.x0) * .17, .32, .46), zc = .44; dk.t += dt; const x = L.dx + L.dw * (.75 * Math.sin(dk.t * .23) + .25 * Math.sin(dk.t * .61)); dk.x = dk.x ? dk.x + (x - dk.x) * (1 - Math.exp(-dt * 2)) : x; const wet = vi * (t.y1 - t.y0) * .86, hL = hAt(dk.x - .09, zc), hR = hAt(dk.x + .09, zc), h = (hL + hR) / 2, fl = t.y0 + .2 * s; const yw = Math.max(fl, U.uLv.value + h + .07 * s); damp(dk, 'y', yw, 16, dt); if (Math.abs(dk.y - yw) > .4 * s) { dk.y = yw + Math.sign(dk.y - yw) * .4 * s; dk.v_y *= .5; } const str = wet < .1 * s ? 1 : 0; damp(dk, 'r', str ? .62 : clamp((hR - hL) / .18, -.45, .45), str ? 6 : 11, dt); damp(dk, 'p', str ? .25 : 0, 6, dt); const yw2 = am ? -.75 : -.55 + .3 * Math.sin(dk.t * .31); damp(dk, 'yaw', yw2, 2, dt);
      damp(dk, 'g', vi >= .8 && !am ? 1 : 0, 9, dt); damp(dk, 'l', !am && lv.demOn > .5 && vi < lv.dem ? 1 : 0, 9, dt); const f = U.uF.value; f[I_KINH].set(0, Math.max(.0001, dk.g), 0, 0); f[I_PHAO].set(0, Math.max(.0001, dk.l), 0, 0); mDuck.position.set(dk.x, dk.y + (str ? .06 * s : 0), zc); mDuck.rotation.set(dk.p, dk.yaw, dk.r, 'YXZ'); mDuck.scale.setScalar(s); mDuck.updateMatrixWorld(); shD.position.copy(mDuck.position); shD.rotation.copy(mDuck.rotation); shD.scale.copy(mDuck.scale); shD.updateMatrixWorld();
    }
    function render() { if (dead || !L) return; renderer.info.reset(); const f = place(cam), pr = renderer.getPixelRatio(); U.uPx.value = cam.d / f / pr; U.uScl.value = H * pr / 2 * 2; if (shDirty || shAge >= [6, 2, 1][Q]) shadow(); if (dDirty) { for (const a of ['aA', 'aV', 'aK']) dg.attributes[a].needsUpdate = true; dDirty = false; } renderer.render(scene, camera); }
    const PR = [1.3, 1.6, 2.25]; function setQ(q) { const o = Q; Q = q; renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, PR[q])); U.uCauK.value = q ? 1 : .8; if (L && o !== q) geometry(); resize(); emit('quality', ['low', 'medium', 'high'][Q]); }
    function resize() { if (dead) return; const r = canvas.getBoundingClientRect(), w = Math.round(r.width) || canvas.clientWidth || root.innerWidth, h = Math.round(r.height) || canvas.clientHeight || root.innerHeight; W = Math.max(1, w); H = Math.max(1, h); renderer.setSize(W, H, false); cam.snap = true; relay(); }
    function relay() { if (!L) return; if (Math.abs(Math.log(availA() / lAsp)) > .06) { lAsp = availA(); const keep = It.map(t => t.off.clone()); L = layout(S, lAsp); for (const k in byId) delete byId[k]; for (const s in L.it) byId[L.it[s].id] = L.it[s]; geometry(); It.forEach((t, i) => t.off.copy(keep[i])); } fit(); shDirty = true; }
    let fast = 0; function loop(now) { if (dead) return; raf = root.requestAnimationFrame(loop); const d = now - last; last = now; step(d / 1000); render(); if (d < 250) slow += (d - slow) * .04; if (auto && slowT > 90) { if (slow > 27 && Q > 0) { slowT = 0; slow = 16; setQ(Q - 1); } } }

    /* ---- touch: tap an item, stroke the water */
    const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / (r.width || 1), (e.clientY - r.top) * H / (r.height || 1)]; }; let dn = null;
    function rect(id) { if (id === 'vit') { if (!L) return null; place(cam); const s = mDuck.scale.x, c = scr(dk.x + .05 * s, dk.y + .18 * s, dk.z), e = scr(dk.x + .05 * s + .55 * s, dk.y + .18 * s, dk.z), h = Math.max(22, e[0] - c[0]); return { x: c[0] - h, y: c[1] - h, w: 2 * h, h: 2 * h }; } const b = boxOf(id); if (!b) return null; place(cam); const q = [[b[0], b[1], b[4]], [b[2], b[1], b[4]], [b[0], b[3], .2], [b[2], b[3], .2]].map(p => scr(...p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }
    function pick(x, y) { if (!L) return null; let b = null, bd = 1e9; for (const id of Object.keys(byId)) { const r = rect(id); const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h), d = Math.hypot(dx, dy); if (d < 8 && d < bd) { bd = d; b = byId[id].id; } } if (b !== null && bd === 0) return b; const k = rect('vit'); if (x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) return 'vit'; const r = rect('be'); if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return 'be'; return b; }
    const ray = new T.Ray(); function stroke(x, y, px, k) { if (!L || lv.vi < .02) return; place(cam); const v = V(x / W * 2 - 1, 1 - y / H * 2, .5).unproject(camera), d = v.sub(camera.position).normalize(), t = L.t, s = (t.z1 - camera.position.z) / d.z, qx = camera.position.x + d.x * s, qy = camera.position.y + d.y * s; if (qx < t.x0 || qx > t.x1 || qy < t.y0 || qy > t.y1) return; const near = Math.exp(-Math.abs(qy - U.uLv.value) * 2.2); poke(qx, t.z1 - .15, -k * near * .9, .11, .22 * near * Math.min(1, k)); if (k > .7 && near > .6) splash(qx, U.uLv.value, t.z1 - .12, .22, 3); }
    const H1 = e => { const p = pos(e); dn = { x: p[0], y: p[1], lx: p[0], ly: p[1], t: root.performance.now(), mv: 0 }; stroke(p[0], p[1], 0, 1.4); }, H2 = e => { if (!dn) return; const p = pos(e), d = Math.hypot(p[0] - dn.lx, p[1] - dn.ly); dn.mv += d; if (d > 2) { stroke(p[0], p[1], 0, clamp(d / 14, .1, 1.3)); dn.lx = p[0]; dn.ly = p[1]; } }, H3 = e => { if (!dn) return; const o = dn; dn = null; if (o.mv < 9 && root.performance.now() - o.t < 600) { const id = pick(o.x, o.y); if (id !== null) emit('tap', id); } }, H4 = () => { dn = null; };
    canvas.addEventListener('pointerdown', H1); canvas.addEventListener('pointermove', H2); canvas.addEventListener('pointerup', H3); canvas.addEventListener('pointercancel', H4); const lost = e => e.preventDefault(), back = () => { shDirty = true; }; canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back);
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, PR[Q]));
    if (root.document.fonts && root.document.fonts.load) root.document.fonts.load('700 30px "Be Vietnam Pro"', 'AaỆệưƠ').then(() => { if (!dead) plates.repaint(); }, () => 0);

    const each = (o, f) => { if (o) for (const k of Object.keys(o)) { const i = byId[k]; if (i) f(i, It[i.slot], o[k]); } };
    const api = {
      THREE: T, scene, camera, renderer, uniforms: U,
      build(s) { s = s || {}; const fresh = !L; if (fresh) { W = Math.round(canvas.getBoundingClientRect().width) || W; H = Math.round(canvas.getBoundingClientRect().height) || H; renderer.setSize(W, H, false); } build(s); if (foc !== null && foc !== 'be' && !byId[foc]) foc = null; fit(); return api; },
      level(o, p) { o = o || {}; const m = p && p.ms !== undefined ? Math.max(0, +p.ms) : 900; ms.w = m <= 0 ? 1e3 : clamp(4700 / m, .8, 90); if (o.vi !== undefined) tgt.vi = clamp(fin(o.vi, 0), 0, 1.2); if (o.dem !== undefined) { tgt.demOn = o.dem === null ? 0 : 1; if (o.dem !== null) tgt.dem = clamp(fin(o.dem, 0), 0, 1); } if (o.am !== undefined) tgt.am = !!o.am; if (tgt.am) tgt.vi = 0; each(o.muc, (i, s, v) => { const q = clamp(fin(v, 0), 0, 1); if (Math.abs(q - s.lt) > .01) s.tilt.v += clamp((q - s.lt) * 5, -1.2, 1.2); s.lt = q; }); each(o.no, (i, s, v) => { s.clogT = clamp(fin(v, 0), 0, 1); }); if (m <= 0) { lv.vi = tgt.vi; lv.dem = tgt.dem; lv.demOn = tgt.demOn; lv.am = tgt.am ? 1 : 0; lv.v_vi = lv.v_dem = lv.v_am = 0; for (const s of It) { s.lvl = s.lt; s.clog = s.clogT; s.v_lvl = s.v_clog = 0; s.full = s.lvl > .985 ? 1 : 0; } } shDirty = true; return api; },
      pulse(list, p) { p = p || {}; if (p.speed !== undefined) spd = Math.max(0, fin(p.speed, 1)); const h = p.ms !== undefined ? p.ms / 1000 : Math.max(.13, 1.35 / (1 + spd / 5)); if (!list) { for (const s of It) { s.on = false; s.hold = 0; } return api; } for (const q of list) { const i = byId[q.id]; if (!i) continue; const s = It[i.slot]; s.on = true; s.str = clamp(fin(q.luc, .5), 0, 1); s.hold = h * (i.k === 'vao' ? 1.15 : 1); if (i.k === 'muc' && spd < 12) s.sw.v += .8; } return api; },
      drip(o) { for (const k in dripR) delete dripR[k]; if (o) for (const k of Object.keys(o)) dripR[k] = clamp(fin(o[k], 0), 0, 1); return api; },
      focus(id, p) { foc = id === undefined || id === null || !(id === 'be' || byId[id]) ? null : id; const m = p && p.ms !== undefined ? +p.ms : 650; cam.w = clamp(4700 / Math.max(1, m), 1, 1e3); if (m <= 0) cam.snap = true; fit(); return api; },
      pop(id) { const i = byId[id]; if (i) { It[i.slot].pop.v += 3.6; It[i.slot].sw.v += 4; } else if (id === 'vit' && L) { dk.v_y = (dk.v_y || 0) + 2.2; dk.v_r = (dk.v_r || 0) + 3; if (lv.vi > .02) { poke(dk.x, dk.z, -2.4, .12, .5); splash(dk.x, U.uLv.value, dk.z + .1, .3, 8); } } else if (id === 'be' && L) { poke((L.t.x0 + L.t.x1) / 2, .6, -3, .2, .5); } return api; },
      celebrate(id) { const i = byId[id]; if (!i) return api; const s = It[i.slot], r = boxOf(id), top = i.k === 'muc' ? i.yS + i.h : r[3], z = i.z || .5, x = i.x; s.pop.v += 4.5; s.sw.v += 26; s.rip = s.foam = 1; s.tilt.v += 2.5; const n = [70, 130, 190][Q], w = clamp(i.cw * .9, .5, 1); for (let k = 0; k < n; k++) { const a = R() * TAU, d = R() * 1.5, conf = R() < .48, sp = (conf ? .1 + .6 * R() : .05 + .3 * R()) * w, vy = conf ? 1.5 + R() * 2.1 : 2.3 + R() * 1.3; drop(conf ? 3 : 0, x + (R() - .5) * .08, top - .05, z + .12, Math.cos(a) * sp, vy, .25 + Math.abs(Math.sin(a)) * sp * .8, conf ? 1.25 + R() * .7 : 2 * vy / 5, conf ? .038 + R() * .034 : .03 + R() * .045, 4.4, R(), d); } emit('bell', id); return api; },
      warn(b) { warnT = b ? 1 : 0; return api; },
      day(x) { if (x === null || x === undefined) { sunS.day = null; shDirty = true; return api; } x = clamp(fin(x, .5), 0, 1); if (sunS.day === null) { sunS.ph = .5; sunS.want = .5; } const f = sunS.want - Math.floor(sunS.want); let d = x - f; if (d < -.5) d += 1; else if (d > .5) d -= 1; sunS.want += d; if (d < 0) sunS.ph = Math.min(sunS.ph, sunS.want + .2); sunS.day = x; return api; },
      speed(x) { spd = clamp(fin(x, 1), 0, 60); return api; },
      setHour(h) { sunS.h = ((fin(h, 12) % 24) + 24) % 24; sunS.day = null; shDirty = true; return api; },
      setInsets(o) { for (const k of ['top', 'right', 'bottom', 'left']) if (o && o[k] !== undefined) inset[k] = Math.max(0, fin(o[k], 0)); if (L) relay(); return api; },
      on(k, f) { (ev[k] = ev[k] || []).push(f); return () => { ev[k] = ev[k].filter(g => g !== f); }; },
      rect, pick, start() { if (!raf && !dead) { last = root.performance.now(); raf = root.requestAnimationFrame(loop); } return api; }, pause() { root.cancelAnimationFrame(raf); raf = 0; return api; }, resize,
      setQuality(q) { const i = { low: 0, medium: 1, high: 2 }[q]; if (i !== undefined) setQ(i); return api; },
      advance(m, k) { k = k || Math.max(1, Math.round(m / 16.7)); for (let i = 0; i < k; i++) step(m / k / 1000); render(); return api; },
      /* motion without drawing (tests) */ tick(m, k) { k = k || 1; for (let i = 0; i < k; i++) step(m / k / 1000); return api; },
      stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, quality: ['low', 'medium', 'high'][Q], ms: +slow.toFixed(1), pr: renderer.getPixelRatio(), geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, wave: Math.max(...wh.map(Math.abs)), level: lv.vi, duck: [dk.x, dk.y, dk.r], W: L && L.W, H: L && L.H }),
      snapshot(w, h) { return new Promise((res, rej) => { const o = [W, H, renderer.getPixelRatio(), Object.assign({}, inset), Object.assign({}, cam), lAsp]; try { Object.assign(inset, { top: 0, right: 0, bottom: 0, left: 0 }); if (w && h) { W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); } cam.snap = true; relay(); render(); const c = cv(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); c.toBlob(b => b ? res(b) : rej(new Error('snapshot')), 'image/png'); } catch (e) { rej(e); } finally { W = o[0]; H = o[1]; Object.assign(inset, o[3]); renderer.setPixelRatio(o[2]); renderer.setSize(W, H, false); relay(); Object.assign(cam, o[4]); render(); } }); },
      dispose() { dead = true; root.cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', H1); canvas.removeEventListener('pointermove', H2); canvas.removeEventListener('pointerup', H3); canvas.removeEventListener('pointercancel', H4); canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); for (const s of [scene, shScene]) s.traverse(o => { if (o.geometry) o.geometry.dispose(); }); mats.concat([shOp, shVW, shTank]).forEach(m => m.dispose()); for (const k of ['tCau', 'tPaint', 'tNo', 'tPl', 'tWave']) U[k].value.dispose(); srt.depthTexture.dispose(); srt.dispose(); renderer.dispose(); for (const k in ev) delete ev[k]; }
    };
    return api;
  } };
})(typeof window !== 'undefined' ? window : globalThis);
