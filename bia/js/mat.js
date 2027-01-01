/* Bia.Mat – vật liệu của Lò ảnh bìa (materials). Classic script, global THREE r160.

   Bia.Mat.get(name, opts) -> cached THREE.MeshPhysicalMaterial. DO NOT mutate the result (it is shared): pass opts instead.
     opts: color '#hex' | 0xhex, color2 (dirt / grain / wear colour), rough 0..1, metal 0..1,
           emissive '#hex', glow number (emissive strength), map / emissiveMap / normalMap / roughnessMap / bumpMap (your own textures, use UVs),
           scale (size of the procedural detail: 2 = twice as many repeats, so finer), bump (strength x), wear (strength of dirt/colour variation x),
           side: 'hai' (double sided), flat: true (flat shading), vertexColors: true, opacity, clearcoat, sheen, and any other Material property.
   The procedural detail is triplanar in OBJECT SPACE: no UVs needed, no stretching, and it is sized for an object whose longest side is 2 units.
   Geometry with wild local scales (a unit box scaled by mesh.scale) is fine: the studio bakes transforms before the final render.
   Use bevels: the softboxes of the environment only show on rounded edges.

   Names (English alias in brackets):
     vang [gold] vangxuoc [wornGold] dong [brass] dongcu [agedBrass] dongdo [copper] bac [silver] thep [brushedSteel] thepxuoc [scratchedSteel] thepden [gunmetal]
     sat [castIron] crom [chrome] nhom [aluminium] ri [rust] son [paint: glossy car paint] sonxuoc [scratchedPaint: bare metal shows] sonmo [mattePaint]
     nhua [plastic] nhuabong [glossyPlastic] nhuamo [mattePlastic] caosu [rubber] kinh [glass] kinhmo [frostedGlass] kinhmau [tintedGlass] kinhden [blackGlass: phone screens, lenses]
     da [leather] go [wood] gotoi [darkWood] betong [concrete] sanbetong [polishedConcrete] datang [stone] phomai [cheese] manocanh [clay] sap [wax] su [ceramic] xuong [bone]
     vai [fabric] vaisoi [suit: dark wool] nhung [velvet] giay [paper] giaycu [oldPaper] bia [cardboard] tien [banknote] manhinh [screen] den [lamp: pure light]
     than [charcoal] bang [ice] nuoc [liquid] banhmi [bun] thit [patty] rau [lettuce] carbon [carbon] bongbay [balloon] daythung [rope] may [smoke] la [leaf]
   Bia.Mat.tex(name, opts) -> cached CanvasTexture: 'tien' (invented banknote, opts.so '100', opts.mau), 'manhinh' (opts.kieu 'bieudo'|'chat'|'ma', opts.mau), 'nhan' (blank worn label)
   Bia.Mat.env(renderer, opts?) -> PMREM texture of a photo studio with softboxes, for scene.environment. */
(function (root) {
  const B = root.Bia = root.Bia || {}, T = root.THREE;
  const M = B.Mat = {};

  /* ---------- tileable noise ---------- */
  const N = 512;
  function grid(seed, n) { const r = B.rng(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
  // value noise with n cells across the tile (nx, ny may differ -> streaks)
  function noise(seed, nx, ny, out, amp) {
    const r = B.rng(seed), g = new Float32Array(nx * ny); for (let i = 0; i < g.length; i++) g[i] = r() * 2 - 1;
    const ix = new Int32Array(N), fx = new Float32Array(N);
    for (let x = 0; x < N; x++) { const u = x / N * nx, i = Math.floor(u), f = u - i; ix[x] = i; fx[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) {
      const v = y / N * ny, j = Math.floor(v), f = v - j, fy = f * f * (3 - 2 * f), a = j * nx, b = (j + 1) % ny * nx;
      for (let x = 0; x < N; x++) { const i = ix[x], k = (i + 1) % nx, t = fx[x], p = g[a + i] + (g[a + k] - g[a + i]) * t, q = g[b + i] + (g[b + k] - g[b + i]) * t; out[y * N + x] += (p + (q - p) * fy) * amp; }
    }
    return out;
  }
  const F = () => new Float32Array(N * N);
  function fbm(seed, n, oct, gain, sx) { const o = F(); let a = 1, s = 0; for (let i = 0; i < oct; i++) { const c = Math.min(N, n << i); noise(seed + '.' + i, Math.max(1, Math.round(c * (sx || 1))), c, o, a); s += a; a *= gain || .5; } for (let i = 0; i < o.length; i++) o[i] /= s; return o; }
  // distance to the nearest / second nearest point, tileable
  function worley(seed, n) {
    const r = B.rng(seed), px = [], py = []; for (let i = 0; i < n * n; i++) { px.push((i % n + .1 + .8 * r()) / n); py.push((Math.floor(i / n) + .1 + .8 * r()) / n); }
    const d1 = F(), d2 = F(), id = new Int32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, cx = Math.floor(u * n), cy = Math.floor(v * n); let a = 9, b = 9, w = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const gx = (cx + i + n) % n, gy = (cy + j + n) % n, k = gy * n + gx; let dx = Math.abs(px[k] - u), dy = Math.abs(py[k] - v); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; w = k; } else if (d < b) b = d; }
      const q = y * N + x; d1[q] = Math.sqrt(a) * n; d2[q] = Math.sqrt(b) * n; id[q] = w;
    }
    return { d1, d2, id };
  }
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // straight and slightly curved scratches; each is a soft dark line in `out`
  function scratches(seed, count, out, amp, len, wid) {
    const r = B.rng(seed);
    for (let c = 0; c < count; c++) {
      let x = r() * N, y = r() * N, a = r() * 6.283; const L = len * (.2 + r() * r() * 1.6) * N, bend = (r() - .5) * .012, w = wid * (.5 + r()), A = amp * (.25 + .75 * r());
      for (let s = 0; s < L; s++) {
        x += Math.cos(a); y += Math.sin(a); a += bend; const e = A * Math.sin(Math.PI * s / L);
        const ix = Math.floor(x), iy = Math.floor(y), R = Math.ceil(w);
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(ix + i - x, iy + j - y), k = Math.max(0, 1 - d / w); if (k > 0) { const q = ((iy + j) % N + N) % N * N + ((ix + i) % N + N) % N; if (out[q] < e * k) out[q] = e * k; } }
      }
    }
    return out;
  }

  /* each kind returns {h: height (units of texels), r: roughness offset -1..1, a: colour mask 0..1} */
  const CHI = {
    min() { const h = fbm('min', 8, 3), r = fbm('minr', 4, 4, .6), a = fbm('mina', 3, 4); return mapv((i) => [h[i] * 1.2, r[i], .5 + a[i] * .6]); },
    hat() { const h = fbm('hat', 96, 2, .7), r = fbm('hatr', 5, 4, .6), a = fbm('hata', 4, 5); return mapv(i => [h[i] * 1.5, r[i] * .9, .5 + a[i] * .8]); },
    mon() { const s = scratches('mon', 260, F(), 1, .22, 1.1), l = fbm('monl', 5, 3), r = fbm('monr', 6, 5, .6), a = fbm('mona', 4, 5, .6); return mapv(i => [l[i] * 5 - s[i] * 1.1, r[i] * .8 + s[i] * .5, sm(.02, .5, a[i])]); },
    xuoc() { const s = scratches('xu1', 900, F(), 1, .3, 1.05), d = scratches('xu2', 46, F(), 1, .5, 1.9), r = fbm('xur', 5, 5, .65), a = fbm('xua', 5, 5, .6); return mapv(i => [-s[i] * .9 - d[i] * 2.4, r[i] * .9 + s[i] * .45 - d[i] * .4, sm(.05, .55, a[i]) * .8 + d[i] * .3]); },
    son() { const d = scratches('so2', 70, F(), 1, .28, 1.8), s = scratches('so1', 300, F(), 1, .2, 1), c = fbm('soc', 9, 6, .62), e = fbm('soe', 2, 2), r = fbm('sor', 6, 4); return mapv(i => { const ch = sm(.3, .36, c[i] + e[i] * .25), m = Math.max(ch, d[i] > .32 ? 1 : 0); return [-m * 2.2 - s[i] * .5 + c[i] * .25, r[i] * .5 + s[i] * .3, m]; }); },
    chai() { const o = F(); noise('c1', 3, 512, o, 1); noise('c2', 7, 512, o, .7); noise('c3', 2, 200, o, .5); const r = fbm('c4', 4, 4), a = fbm('c5', 3, 4), s = scratches('c6', 50, F(), 1, .2, 1.1); return mapv(i => [o[i] * .55 - s[i], o[i] * .22 + r[i] * .5, .5 + a[i] * .6 + o[i] * .12]); },
    giay() { const s = scratches('g1', 1500, F(), 1, .05, 1.2), h = fbm('g2', 48, 3, .7), a = fbm('g3', 4, 6, .6), c = fbm('g4', 2, 3); return mapv(i => [h[i] * 1.5 + s[i] * .7, h[i] * .15, sm(-.35, .75, a[i] + c[i] * .4 + s[i] * .06)]); },
    da() { const w = worley('d1', 26), w2 = worley('d2', 60), h = fbm('d3', 6, 4), a = fbm('d4', 4, 5); return mapv(i => { const e = sm(0, .32, w.d2[i] - w.d1[i]), f = sm(0, .4, w2.d2[i] - w2.d1[i]); return [e * 3.4 + f * .8 + h[i], (1 - e) * .5 + h[i] * .4, .35 + a[i] * .7 + (1 - e) * .45]; }); },
    go() {
      const w = fbm('w1', 3, 4, .5), st = F(); noise('w2', 2, 340, st, 1); noise('w3', 5, 512, st, .8); const por = F(); noise('w4', 14, 512, por, 1); const big = fbm('w5', 2, 3);
      return mapv((i, x, y) => { const v = y / N * 9 + w[i] * 1.1, ring = Math.abs((v % 1 + 1) % 1 - .5) * 2, g = Math.pow(ring, 2.2), p = sm(.45, .8, por[i]); return [-g * 1.1 - p * 2 + st[i] * .6, p * .6 + st[i] * .15, Math.min(1, Math.max(0, g * .62 + st[i] * .16 + .14 + p * .5 + big[i] * .25))]; });
    },
    betong() { const h = fbm('b1', 6, 7, .6), w = worley('b2', 15), w2 = worley('b5', 34), a = fbm('b3', 3, 6, .6), k = fbm('b4', 40, 3); return mapv(i => { const pit = (1 - sm(.1, .2, w.d1[i])) * (w.id[i] % 4 ? 0 : 1) + (1 - sm(.1, .22, w2.d1[i])) * (w2.id[i] % 5 ? 0 : .6); return [h[i] * 4 + k[i] * 1 - pit * 5, h[i] * .4 + pit * .3, Math.min(1, sm(-.55, .6, a[i] + k[i] * .2) * .85 + pit * .5)]; }); },
    san() { const s = scratches('sn1', 420, F(), 1, .3, 1.05), h = fbm('sn2', 5, 6, .6), a = fbm('sn3', 3, 6, .62), k = fbm('sn4', 70, 2, .7), c = fbm('sn5', 7, 5, .7); return mapv(i => { const cr = 1 - sm(0, .02, Math.abs(c[i] + .02)); return [h[i] * 2.4 + k[i] * .7 - s[i] * .4 - cr * 1.1, h[i] * .6 + a[i] * .5 + s[i] * .2, Math.min(1, sm(-.5, .55, a[i] + k[i] * .1) + cr * .25)]; }); },
    vai() { const a = fbm('v1', 5, 4), n = fbm('v2', 128, 2); return mapv((i, x, y) => { const p = Math.PI * 2 / 8, u = Math.sin(x * p), v = Math.sin(y * p), k = ((x >> 3) + (y >> 3)) & 1; return [(k ? Math.abs(u) : Math.abs(v)) * 1.8 + n[i] * 1.1, n[i] * .2, .5 + a[i] * .5 + (k ? .1 : -.1) + n[i] * .25]; }); },
    sap() { const l = fbm('s1', 4, 3, .4), h = fbm('s2', 30, 3), a = fbm('s3', 3, 4); return mapv(i => [l[i] * 7 + h[i] * .5, l[i] * .5 + h[i] * .3, .5 + a[i] * .9]); },
    bot() { const w = worley('bo1', 30), h = fbm('bo2', 16, 5, .65), a = fbm('bo3', 5, 6, .65); return mapv(i => { const p = 1 - sm(.12, .42, w.d1[i]); return [h[i] * 5 - p * 3.4, h[i] * .4, sm(-.5, .6, a[i] + h[i] * .3) * .8 + p * .25]; }); },
    than() { const w = worley('t1', 15), w2 = worley('t2', 38), h = fbm('t3', 8, 6, .65); return mapv(i => { const e = sm(0, .16, w.d2[i] - w.d1[i]), f = sm(0, .24, w2.d2[i] - w2.d1[i]); return [e * 6 + f * 2 + h[i] * 3, h[i] * .7, (1 - e) * .5 + sm(0, .6, h[i]) * .6]; }); },
    ri() { const h = fbm('r1', 10, 6, .65), a = fbm('r2', 4, 6, .62), w = fbm('r3', 64, 3); return mapv(i => [h[i] * 5 + w[i] * 1.6, h[i] * .4, sm(-.25, .35, a[i] + w[i] * .25)]); },
    bang() { const w = worley('i1', 5), l = fbm('i2', 4, 4, .5), h = fbm('i3', 24, 4); return mapv(i => { const e = sm(0, .05, w.d2[i] - w.d1[i]); return [l[i] * 9 + h[i] * 1.4 - (1 - e) * 2, h[i] * .7 + l[i] * .4, (1 - e) * .5 + .5 + l[i] * .7]; }); },
    carbon() { return mapv((i, x, y) => { const c = (x >> 4), d = (y >> 4), k = (c + d) % 4 < 2, u = (k ? y : x) % 16 / 16; return [Math.sin(u * Math.PI) * 2.2, k ? .12 : -.12, k ? .8 : .2]; }); },
    day() { const n = fbm('y1', 64, 3); return mapv((i, x, y) => { const u = ((x + y * 1) % 32) / 32; return [Math.sin(u * Math.PI) * 5 + n[i] * 1.4, 0, 1 - Math.sin(u * Math.PI) * .9 + n[i] * .2]; }); }
  };
  function mapv(f) { const h = F(), r = F(), a = F(); for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const v = f(i, x, y); h[i] = v[0]; r[i] = v[1]; a[i] = v[2]; } return { h, r, a }; }
  const chiCache = {};
  M.chiTiet = function (kind) {
    if (chiCache[kind]) return chiCache[kind];
    const { h, r, a } = CHI[kind](), d = new Uint8Array(N * N * 4), c = v => v < 0 ? 0 : v > 255 ? 255 : v;
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const sx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], sy = h[(y + 1) % N * N + x] - h[(y + N - 1) % N * N + x];
      d[i * 4] = c(128 + sx * 42); d[i * 4 + 1] = c(128 + sy * 42); d[i * 4 + 2] = c(128 + r[i] * 127); d[i * 4 + 3] = c(a[i] * 255);
    }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return chiCache[kind] = t;
  };

  /* ---------- the table. c colour, c2 second colour, r rough, m metal, k detail kind, s repeats per unit, b bump, kr roughness variation, ka colour variation, x wrap light (wax, cheese) ---------- */
  const S = {
    vang: { c: '#f2b544', c2: '#b8741c', r: .2, m: 1, k: 'mon', s: .7, b: .35, kr: .22, ka: .5 }, vangxuoc: { c: '#e9a93c', c2: '#7d4a12', r: .3, m: 1, k: 'xuoc', s: .8, b: .8, kr: .35, ka: .6 },
    dong: { c: '#d9a552', c2: '#7c4d1a', r: .27, m: 1, k: 'mon', s: .8, b: .5, kr: .3, ka: .6 }, dongcu: { c: '#b98a45', c2: '#2f2414', r: .42, m: 1, k: 'xuoc', s: .7, b: 1, kr: .4, ka: .95 }, dongdo: { c: '#e2855a', c2: '#6b2c14', r: .28, m: 1, k: 'mon', s: .8, b: .5, kr: .3, ka: .6 },
    bac: { c: '#e9e7e2', c2: '#8f8a83', r: .2, m: 1, k: 'mon', s: .8, b: .4, kr: .25, ka: .5 }, thep: { c: '#c2c5c9', c2: '#85898f', r: .34, m: 1, k: 'chai', s: .9, b: .55, kr: .35, ka: .5 }, thepxuoc: { c: '#b4b7bb', c2: '#55585c', r: .36, m: 1, k: 'xuoc', s: .9, b: 1, kr: .45, ka: .7 }, thepden: { c: '#4c5057', c2: '#1b1d20', r: .36, m: 1, k: 'xuoc', s: .8, b: .7, kr: .4, ka: .6 },
    sat: { c: '#55565a', c2: '#26231f', r: .58, m: .9, k: 'betong', s: 1.6, b: .55, kr: .4, ka: .7 }, crom: { c: '#eef0f2', c2: '#c5c9cc', r: .06, m: 1, k: 'mon', s: .6, b: .07, kr: .1, ka: .3 }, nhom: { c: '#d4d6d8', c2: '#a7aaad', r: .4, m: 1, k: 'hat', s: 2, b: .18, kr: .2, ka: .25 }, ri: { c: '#9a4f22', c2: '#3a2216', r: .85, m: .25, k: 'ri', s: 1.1, b: 1, kr: .4, ka: 1 },
    son: { c: '#b3121d', c2: '#5c0810', r: .42, m: .15, k: 'hat', s: 1.4, b: .1, kr: .2, ka: .2, cc: 1, ccr: .05 }, sonxuoc: { c: '#b3261e', c2: '#9a9c9e', r: .42, m: 0, k: 'son', s: .75, b: .9, kr: .4, ka: 1, km: 1, cc: .35, ccr: .25 }, sonmo: { c: '#3a4047', c2: '#22262b', r: .62, m: 0, k: 'hat', s: 1.6, b: .3, kr: .3, ka: .4 },
    nhua: { c: '#d8dade', c2: '#a3a6ac', r: .38, m: 0, k: 'hat', s: 1.3, b: .16, kr: .3, ka: .25 }, nhuabong: { c: '#e5322d', c2: '#a01512', r: .16, m: 0, k: 'min', s: .8, b: .08, kr: .18, ka: .25, cc: .6, ccr: .06 }, nhuamo: { c: '#2a2c30', c2: '#1a1b1e', r: .6, m: 0, k: 'hat', s: 2, b: .4, kr: .25, ka: .35 }, caosu: { c: '#1c1c1e', c2: '#3a3835', r: .78, m: 0, k: 'hat', s: 1.5, b: .5, kr: .35, ka: .45 },
    kinh: { c: '#ffffff', r: .03, m: 0, tr: 1, ior: 1.5, th: .25, k: 'min', s: .5, b: .05, kr: .05, ka: 0 }, kinhmo: { c: '#eef6f8', r: .42, m: 0, tr: 1, ior: 1.45, th: .3, k: 'hat', s: 1.5, b: .25, kr: .2, ka: 0 }, kinhmau: { c: '#2f7d4b', r: .05, m: 0, tr: .95, ior: 1.5, th: .3, k: 'min', s: .5, b: .12, kr: .08, ka: 0 }, kinhden: { c: '#07080a', c2: '#101216', r: .07, m: 0, k: 'min', s: .6, b: .02, kr: .14, ka: .3, cc: 1, ccr: .03 },
    da: { c: '#5a2f1b', c2: '#2a130a', r: .5, m: 0, k: 'da', s: 1.5, b: .8, kr: .4, ka: .75 }, go: { c: '#a8784c', c2: '#553018', r: .5, m: 0, k: 'go', s: .6, b: .7, kr: .4, ka: 1 }, gotoi: { c: '#5d3520', c2: '#24110a', r: .36, m: 0, k: 'go', s: .6, b: .55, kr: .4, ka: 1, cc: .35, ccr: .18 },
    sanbetong: { c: '#8d8a85', c2: '#5d5a56', r: .6, m: 0, k: 'san', s: .42, b: .6, kr: .35, ka: .8 }, betong: { c: '#a3a09a', c2: '#6a6762', r: .88, m: 0, k: 'betong', s: .8, b: 1, kr: .2, ka: .8 }, datang: { c: '#7f7b75', c2: '#3f3c39', r: .8, m: 0, k: 'betong', s: .6, b: 1.5, kr: .3, ka: 1 }, phomai: { c: '#f6b52c', c2: '#e58d12', r: .42, m: 0, k: 'sap', s: 1, b: .55, kr: .3, ka: .6, x: [.45, '#ff8a1e'] }, manocanh: { c: '#c9c4bc', c2: '#a59f96', r: .62, m: 0, k: 'hat', s: 1.4, b: .25, kr: .3, ka: .4 },
    sap: { c: '#efe3cc', c2: '#dcc296', r: .34, m: 0, k: 'sap', s: .9, b: .5, kr: .25, ka: .5, x: [.5, '#ff9a5a'] }, su: { c: '#f1eee8', c2: '#d9d2c6', r: .14, m: 0, k: 'min', s: .7, b: .12, kr: .12, ka: .25, cc: .8, ccr: .05 }, xuong: { c: '#e2d3b4', c2: '#8f6f44', r: .5, m: 0, k: 'bot', s: .9, b: .45, kr: .35, ka: .75, x: [.25, '#d98a4a'] },
    vai: { c: '#8d8f94', c2: '#5d5f64', r: .92, m: 0, k: 'vai', s: 2.2, b: .8, kr: .15, ka: .6, sh: .35 }, vaisoi: { c: '#23262d', c2: '#121419', r: .88, m: 0, k: 'vai', s: 3, b: .6, kr: .15, ka: .6, sh: .4 }, nhung: { c: '#6d0f1c', c2: '#2e050b', r: .95, m: 0, k: 'hat', s: 2, b: .6, kr: .1, ka: .6, sh: 1 },
    giay: { c: '#f1ede4', c2: '#d9d0bf', r: .86, m: 0, k: 'giay', s: 1, b: .45, kr: .1, ka: .45, x: [.18, '#ffd9a8'] }, giaycu: { c: '#dcc9a0', c2: '#98713c', r: .9, m: 0, k: 'giay', s: .9, b: .7, kr: .1, ka: .95 }, bia: { c: '#b98a58', c2: '#8f6437', r: .9, m: 0, k: 'giay', s: 1.4, b: .6, kr: .1, ka: .7 }, tien: { c: '#c9d3b4', c2: '#94a582', r: .8, m: 0, k: 'giay', s: 1.3, b: .5, kr: .12, ka: .55 },
    manhinh: { c: '#020304', r: .1, m: 0, e: '#ffffff', g: 1.6, k: 'min', s: .5, b: .01, kr: .1, ka: 0 }, den: { c: '#000000', r: 1, m: 0, e: '#ffe2b0', g: 9 },
    than: { c: '#1a1715', c2: '#4a4541', r: .88, m: 0, k: 'than', s: .9, b: 1.3, kr: .4, ka: .7 }, bang: { c: '#e6f5fb', r: .16, m: 0, tr: .82, ior: 1.31, th: .9, at: ['#63b9dc', 1.6], k: 'bang', s: .55, b: .8, kr: .5, ka: 0 }, nuoc: { c: '#ffffff', r: .02, m: 0, tr: 1, ior: 1.33, th: .5, k: 'min', s: .4, b: .05, kr: 0, ka: 0 },
    banhmi: { c: '#d98b3a', c2: '#8a4312', r: .4, m: 0, k: 'sap', s: 1.2, b: .55, kr: .3, ka: .8, x: [.3, '#ff8a3a'], cc: .25, ccr: .3 }, thit: { c: '#5b2c17', c2: '#1f0d07', r: .48, m: 0, k: 'than', s: 1.5, b: 1.2, kr: .6, ka: .8 }, rau: { c: '#6fae2c', c2: '#2f6a12', r: .4, m: 0, k: 'sap', s: 1.6, b: .7, kr: .25, ka: .8, x: [.45, '#b8e04a'] }, la: { c: '#4f8a2c', c2: '#24510f', r: .5, m: 0, k: 'sap', s: 1.4, b: .5, kr: .25, ka: .7, x: [.35, '#a5d83e'] },
    carbon: { c: '#2a2c30', c2: '#0b0c0e', r: .4, m: .3, k: 'carbon', s: 1.6, b: .3, kr: .6, ka: 1, cc: 1, ccr: .05 }, bongbay: { c: '#e01f35', c2: '#b30d22', r: .16, m: 0, k: 'min', s: .5, b: .05, kr: .1, ka: .2, x: [.6, '#ff3a3a'], cc: .8, ccr: .05 }, daythung: { c: '#b8935c', c2: '#5d4422', r: .9, m: 0, k: 'day', s: 3, b: 1.1, kr: .1, ka: .8 }, may: { c: '#9a9a9c', c2: '#5e5f63', r: 1, m: 0, k: 'bot', s: .6, b: .6, kr: 0, ka: .6, x: [.6, '#c9c9cc'] }
  };
  const AL = { gold: 'vang', wornGold: 'vangxuoc', brass: 'dong', agedBrass: 'dongcu', copper: 'dongdo', silver: 'bac', brushedSteel: 'thep', steel: 'thep', scratchedSteel: 'thepxuoc', gunmetal: 'thepden', castIron: 'sat', iron: 'sat', chrome: 'crom', aluminium: 'nhom', aluminum: 'nhom', rust: 'ri', paint: 'son', scratchedPaint: 'sonxuoc', mattePaint: 'sonmo', plastic: 'nhua', glossyPlastic: 'nhuabong', mattePlastic: 'nhuamo', rubber: 'caosu', glass: 'kinh', clearGlass: 'kinh', frostedGlass: 'kinhmo', tintedGlass: 'kinhmau', blackGlass: 'kinhden', leather: 'da', wood: 'go', darkWood: 'gotoi', concrete: 'betong', polishedConcrete: 'sanbetong', stone: 'datang', cheese: 'phomai', clay: 'manocanh', mannequin: 'manocanh', wax: 'sap', ceramic: 'su', bone: 'xuong', fabric: 'vai', suit: 'vaisoi', velvet: 'nhung', paper: 'giay', oldPaper: 'giaycu', cardboard: 'bia', banknote: 'tien', screen: 'manhinh', lamp: 'den', emissive: 'den', charcoal: 'than', ice: 'bang', liquid: 'nuoc', water: 'nuoc', bun: 'banhmi', patty: 'thit', lettuce: 'rau', leaf: 'la', balloon: 'bongbay', rope: 'daythung', smoke: 'may' };
  M.names = Object.keys(S); M.alias = AL;

  const V0 = 'varying vec3 vBp;\nvarying vec3 vBn;\n', V1 = '\nvBp = position; vBn = normal;\n#ifdef USE_INSTANCING\nvBp += fract( instanceMatrix[3].xyz * 7.31 ) * 3.0;\n#endif\n';
  const F0 = 'varying vec3 vBp;\nvarying vec3 vBn;\nuniform sampler2D bChi; uniform vec4 bK; uniform vec3 bMau2; uniform float bS; uniform float bKm;\nuniform mat3 normalMatrix;\n';
  const F1 = `
  vec3 bW = pow( abs( normalize( vBn ) + 1e-4 ), vec3( 5.0 ) ); bW /= bW.x + bW.y + bW.z;
  vec3 bP = vBp * bS; vec4 bX = texture2D( bChi, bP.zy + 0.37 ), bY = texture2D( bChi, bP.xz ), bZ = texture2D( bChi, bP.xy + 0.71 );
  vec4 bT = bX * bW.x + bY * bW.y + bZ * bW.z;
  float bMask = clamp( bT.a * bK.w, 0.0, 1.0 );
  diffuseColor.rgb = mix( diffuseColor.rgb, bMau2, bMask );
  `;
  function patch(mat, d, o) {
    const u = { bChi: { value: M.chiTiet(d.k) }, bK: { value: new T.Vector4(d.b * (o.bump == null ? 1 : o.bump), d.kr, 0, d.ka * (o.wear == null ? 1 : o.wear)) }, bMau2: { value: new T.Color(o.color2 != null ? o.color2 : o.color != null ? null : d.c2 || d.c) }, bS: { value: d.s * (o.scale || 1) }, bKm: { value: d.km ? 1 : 0 } };
    if (o.color2 == null && o.color != null) { // keep the same relation between the two colours when only one is given
      if (d.km) u.bMau2.value.set(d.c2); else { const a = new T.Color(d.c), b = new T.Color(d.c2 || d.c), c = new T.Color(o.color), q = (x, y) => Math.min(1.15, (y + .02) / (x + .02)); u.bMau2.value.setRGB(c.r * q(a.r, b.r), c.g * q(a.g, b.g), c.b * q(a.b, b.b)); }
    }
    mat.userData.bia = u;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = V0 + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + V1);
      let f = F0 + sh.fragmentShader;
      f = f.replace('#include <color_fragment>', '#include <color_fragment>' + F1)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + ( bT.b - 0.5 ) * 2.0 * bK.y * ( 0.25 + roughnessFactor ), 0.02, 1.0 );')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix( metalnessFactor, 1.0, bKm * bMask );')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 bXn = bX.xy - 0.502, bYn = bY.xy - 0.502, bZn = bZ.xy - 0.502;
        vec3 bD = vec3( 0.0, bXn.y, bXn.x ) * bW.x + vec3( bYn.x, 0.0, bYn.y ) * bW.y + vec3( bZn.xy, 0.0 ) * bW.z;
        normal = normalize( normal - normalize( normalMatrix * bD + 1e-6 ) * length( bD ) * bK.x * 1.6 );`);
      if (d.x) f = 'uniform vec3 bXm; uniform float bXk;\n' + f.replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
        { float bd = dot( geometryNormal, directLight.direction ); float bw = max( 0.0, ( bd + bXk ) / ( 1.0 + bXk ) ) - max( 0.0, bd ); reflectedLight.directDiffuse += bw * 0.9 * directLight.color * bXm * BRDF_Lambert( material.diffuseColor ); }`));
      sh.fragmentShader = f;
    };
    if (d.x) { u.bXk = { value: d.x[0] }; u.bXm = { value: new T.Color(d.x[1]) }; }
    mat.customProgramCacheKey = () => 'bia' + (d.x ? 'x' : '');
  }

  const cache = new Map();
  const OWN = { color: 1, color2: 1, rough: 1, metal: 1, glow: 1, scale: 1, bump: 1, wear: 1, side: 1, flat: 1, emissive: 1 };
  M.get = function (name, o) {
    o = o || {}; let id = S[name] ? name : AL[name];
    if (!id) { console.warn('Bia.Mat: no material "' + name + '", using plastic'); id = 'nhua'; }
    const key = id + JSON.stringify(Object.keys(o).sort().map(k => { const v = o[k]; return [k, v && v.isTexture ? 't' + v.uuid : v && v.isColor ? v.getHex() : v]; }));
    let m = cache.get(key); if (m) return m;
    const d = S[id];
    m = new T.MeshPhysicalMaterial({ color: o.map && o.color == null ? '#ffffff' : o.color != null ? o.color : d.c, roughness: o.rough != null ? o.rough : d.r, metalness: o.metal != null ? o.metal : d.m });
    m.name = id;
    if (d.e || o.emissive != null) { m.emissive.set(o.emissive != null ? o.emissive : d.e); m.emissiveIntensity = o.glow != null ? o.glow : d.g || 2; if (id === 'manhinh' && o.map && !o.emissiveMap) { m.emissiveMap = o.map; } }
    else if (o.glow != null) { m.emissive.set(o.color != null ? o.color : d.c); m.emissiveIntensity = o.glow; }
    if (d.cc) { m.clearcoat = d.cc; m.clearcoatRoughness = d.ccr; }
    if (d.sh) { m.sheen = d.sh; m.sheenRoughness = .5; m.sheenColor.set(o.color != null ? o.color : d.c).lerp(new T.Color('#ffffff'), .25); }
    if (d.tr) { m.transmission = d.tr; m.ior = d.ior; m.thickness = d.th; m.specularIntensity = 1; if (d.at) { m.attenuationColor.set(d.at[0]); m.attenuationDistance = d.at[1]; } if (id === 'kinhmau') { m.attenuationColor.set(o.color || d.c); m.attenuationDistance = .6; } }
    if (o.side) m.side = o.side === 'hai' ? T.DoubleSide : o.side;
    if (o.flat) m.flatShading = true;
    for (const k in o) if (!OWN[k] && k in m) { if (m[k] && m[k].isColor) m[k].set(o[k]); else if (m[k] && m[k].isVector2) { Array.isArray(o[k]) ? m[k].fromArray(o[k]) : m[k].copy(o[k]); } else m[k] = o[k]; }
    if (m.opacity < 1) m.transparent = true;
    if (d.k) patch(m, o.map && o.wear == null ? Object.assign({}, d, { ka: d.ka * .35 }) : d, o);
    cache.set(key, m); return m;
  };
  M.list = () => [...cache.values()];
  M.dispose = function () { cache.forEach(m => m.dispose()); for (const k in chiCache) chiCache[k].dispose(); for (const k in texCache) texCache[k].dispose(); };

  /* ---------- drawn textures (all invented, no real currency or brand) ---------- */
  const texCache = {};
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
  const TEX = {
    tien(o) {
      const [c, g] = canvas(1024, 436), ink = o.mau || '#2f5c46', r = B.rng('tien' + (o.so || ''));
      g.fillStyle = '#d5dcc2'; g.fillRect(0, 0, 1024, 436); const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, 'rgba(190,160,90,.25)'); gr.addColorStop(.5, 'rgba(120,170,150,.28)'); gr.addColorStop(1, 'rgba(190,140,110,.25)'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 436);
      g.strokeStyle = ink; g.globalAlpha = .28; g.lineWidth = 1; // guilloche
      for (let k = 0; k < 26; k++) { g.beginPath(); for (let x = 40; x <= 984; x += 4) { const y = 218 + Math.sin(x * .021 + k * .24) * (150 - k * 4) * Math.cos(x * .0061 + k * .05); x === 40 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); }
      const ros = (cx, cy, R, n, al) => { g.globalAlpha = al; for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 720; i++) { const t = i / 720 * 6.2832 * 7, q = R * (.72 + .28 * Math.cos(t * n / 7 + k * 2.1)); const x = cx + Math.cos(t) * q, y = cy + Math.sin(t) * q; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } };
      ros(200, 218, 130, 29, .5); ros(820, 218, 120, 23, .5); ros(512, 218, 168, 41, .45);
      g.globalAlpha = 1; g.lineWidth = 9; g.strokeRect(22, 22, 980, 392); g.lineWidth = 2; g.strokeRect(36, 36, 952, 364);
      for (let x = 30; x < 1000; x += 12) { g.fillStyle = ink; g.globalAlpha = .7; g.beginPath(); g.arc(x, 29, 3.2, 0, 7); g.arc(x, 407, 3.2, 0, 7); g.fill(); } g.globalAlpha = 1;
      g.fillStyle = '#dfe3cf'; g.beginPath(); g.ellipse(512, 218, 124, 150, 0, 0, 7); g.fill(); g.lineWidth = 6; g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.ellipse(512, 218, 112, 138, 0, 0, 7); g.stroke();
      g.save(); g.beginPath(); g.ellipse(512, 218, 110, 136, 0, 0, 7); g.clip(); // an engraved lighthouse on a hill
      g.globalAlpha = .55; for (let y = 84; y < 360; y += 5) { g.beginPath(); g.moveTo(400, y); g.lineTo(624, y); g.lineWidth = .8 + 1.1 * Math.abs(Math.sin(y * .02)); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#dfe3cf'; g.beginPath(); g.moveTo(512, 140); g.lineTo(680, 90); g.lineTo(680, 175); g.fill(); g.beginPath(); g.moveTo(512, 140); g.lineTo(340, 90); g.lineTo(340, 175); g.fill();
      g.fillStyle = ink; g.beginPath(); g.ellipse(512, 372, 190, 70, 0, 0, 7); g.fill(); g.fillStyle = '#eef0e2'; g.beginPath(); g.moveTo(488, 160); g.lineTo(536, 160); g.lineTo(552, 318); g.lineTo(472, 318); g.fill(); g.fillStyle = ink; for (let k = 0; k < 3; k++) g.fillRect(478 + 0, 190 + k * 42, 70, 15); g.fillRect(486, 150, 52, 9); g.fillRect(494, 122, 36, 28); g.beginPath(); g.moveTo(488, 122); g.lineTo(512, 98); g.lineTo(536, 122); g.fill(); g.fillStyle = '#eef0e2'; g.fillRect(503, 128, 18, 17); g.restore();
      const so = String(o.so || '100'); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px Georgia,serif'; g.fillText(so, 200, 222); g.fillText(so, 824, 222);
      g.font = '900 50px Georgia,serif'; [[92, 74], [932, 74], [92, 364], [932, 364]].forEach(p => g.fillText(so, p[0], p[1])); g.font = '700 24px Georgia,serif'; g.fillText('M Ộ T   T R Ă M', 512, 58);
      g.fillStyle = '#9c2f2a'; g.font = '700 26px monospace'; let s = 'LB '; for (let i = 0; i < 8; i++) s += Math.floor(r() * 10); g.fillText(s, 250, 350); g.fillText(s, 790, 92);
      g.globalAlpha = .07; for (let i = 0; i < 1800; i++) { g.fillStyle = r() < .5 ? '#000' : '#fff'; g.fillRect(r() * 1024, r() * 436, 1 + r() * 9, 1); } g.globalAlpha = 1; return c;
    },
    manhinh(o) {
      const [c, g] = canvas(512, 1024), k = o.kieu || 'bieudo', m = o.mau || '#ff4338', r = B.rng('mh' + k); const gr = g.createLinearGradient(0, 0, 300, 1024); gr.addColorStop(0, '#101a2e'); gr.addColorStop(1, '#05070d'); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
      g.fillStyle = '#cfd8e6'; g.font = '700 26px sans-serif'; g.fillText('9:41', 44, 56); g.fillRect(420, 36, 48, 20);
      if (k === 'chat') { let y = 130; for (let i = 0; y < 930; i++) { const w = 160 + r() * 190, h = 54 + (r() < .4 ? 40 : 0), mine = r() < .42; g.fillStyle = mine ? m : '#26324a'; g.beginPath(); g.roundRect(mine ? 480 - w : 32, y, w, h, 26); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect((mine ? 480 - w : 32) + 22, y + 22, w - 60, 9); if (h > 60) g.fillRect((mine ? 480 - w : 32) + 22, y + 52, w * .5, 9); y += h + 20; } }
      else if (k === 'ma') { g.font = '20px monospace'; for (let y = 110; y < 1000; y += 28) { let x = 30 + Math.floor(r() * 4) * 26; while (x < 440) { const w = 20 + r() * 110; g.fillStyle = [m, '#6fb1ff', '#8f9bb3', '#e6c07b'][Math.floor(r() * 4)]; g.globalAlpha = .85; g.fillRect(x, y, w, 9); x += w + 12; if (r() < .25) break; } } g.globalAlpha = 1; }
      else { g.fillStyle = '#eef3fb'; g.font = '800 74px sans-serif'; g.fillText('−87,4%', 40, 190); g.fillStyle = m; g.font = '700 30px sans-serif'; g.fillText('▼ 24h', 44, 240); let v = 340; g.beginPath(); g.moveTo(0, v); const P = []; for (let x = 0; x <= 512; x += 16) { const t = x / 512; v = 330 + (t < .4 ? -t * 90 : (t - .4) * 640) + (r() - .5) * 46; P.push([x, v]); g.lineTo(x, v); } g.strokeStyle = m; g.lineWidth = 7; g.lineJoin = 'round'; g.stroke(); g.lineTo(512, 800); g.lineTo(0, 800); const q = g.createLinearGradient(0, 300, 0, 800); q.addColorStop(0, m); q.addColorStop(1, 'transparent'); g.globalAlpha = .35; g.fillStyle = q; g.fill(); g.globalAlpha = 1; for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#26324a' : m; g.beginPath(); g.roundRect(36 + i * 228, 860, 212, 82, 24); g.fill(); } }
      return c;
    },
    nhan(o) { const [c, g] = canvas(512, 256), r = B.rng('nhan'); g.fillStyle = o.mau || '#e9e0cb'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#3a2f24'; g.lineWidth = 8; g.strokeRect(16, 16, 480, 224); g.lineWidth = 2; g.strokeRect(28, 28, 456, 200); g.globalAlpha = .12; for (let i = 0; i < 700; i++) { g.fillStyle = r() < .6 ? '#4a3418' : '#fff'; g.beginPath(); g.arc(r() * 512, r() * 256, r() * r() * 9, 0, 7); g.fill(); } return c; }
  };
  M.tex = function (name, o) { o = o || {}; const k = name + JSON.stringify(o); if (texCache[k]) return texCache[k]; const t = new T.CanvasTexture((TEX[name] || TEX.nhan)(o)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return texCache[k] = t; };

  /* ---------- studio environment ---------- */
  // o: {phong: room colour, hop: [[x,y,z, width,height, colour, strength], ...]} every box faces the origin
  const HOP = [[-4.5, 4.2, 3.2, 3.6, 3.6, '#fff4e6', 9], [5.5, 2.2, -2.5, .9, 6, '#dfeaff', 10], [0, 7, -1, 6, 2, '#ffffff', 3.5], [6, 1.5, 4.5, 2.4, 3.6, '#ffffff', .8], [-6, 1.2, -4, .6, 5, '#ffffff', 5]];
  M.env = function (renderer, o) {
    o = o || {}; const sc = new T.Scene(), geo = new T.PlaneGeometry(1, 1), box = new T.SphereGeometry(20, 24, 16), mats = [];
    const phong = new T.Color(o.phong || '#15171b'), san = new T.Color(o.san || '#08090a');
    const rm = new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: phong }, b: { value: san } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying vec3 p; void main(){ float y = normalize(p).y; gl_FragColor = vec4( mix(b, a, smoothstep(-.12,.1,y)) * (1. + .6*max(0.,y)), 1.); }' });
    sc.add(new T.Mesh(box, rm));
    (o.hop || HOP).forEach(h => {
      const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { c: { value: new T.Color(h[5]).multiplyScalar(h[6]) } }, vertexShader: 'varying vec2 u; void main(){ u = uv*2.-1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying vec2 u; void main(){ vec2 q = smoothstep(vec2(1.), vec2(.8), abs(u)); gl_FragColor = vec4( c * q.x*q.y * (1.15 - .45*dot(u,u)), q.x*q.y ); }', transparent: true });
      const p = new T.Mesh(geo, m); p.position.set(h[0], h[1], h[2]); p.lookAt(0, .4, 0); p.scale.set(h[3], h[4], 1); sc.add(p); mats.push(m);
    });
    const pm = new T.PMREMGenerator(renderer), tm = renderer.toneMapping, rt = pm.fromScene(sc, 0, .1, 60); renderer.toneMapping = tm;
    pm.dispose(); geo.dispose(); box.dispose(); rm.dispose(); mats.forEach(m => m.dispose());
    rt.texture.userData = { rt }; return rt.texture;
  };
})(typeof window !== 'undefined' ? window : globalThis);
