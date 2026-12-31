/* Hk.Map – Hong Kong as a chunky toy on a table. Classic script, global THREE (r160).
   World: x east, z south (north = -z), y up; water y = 0, city ground ≈ .8, table top y = -3. roads are ≈ 2 wide; background people are ≈ .9 high and background taxis ≈ 1.3 long,
   the hero (js/ride.js) should be chunkier: traveller ≈ 1.6–2 high, vehicles ≈ 2.5–3.5 long. A focus shot shows ≈ 26 units across a phone.
   Sections: 10 geography + travel network (pure maths, also runs in Node) · 20 toy kit · 30 ground paint · 40 landmarks · 50 city life · 60 engine */
(function (root) {
  'use strict';
  const Hk = root.Hk = root.Hk || {}, T = root.THREE;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const mod = (a, n) => ((a % n) + n) % n, TAU = Math.PI * 2;

  /* ================= 10 geography ================= */
  // Hand-placed spots: true neighbours, the urban core blown up, empty Lantau shrunk. A spot is where our traveller stands; the landmark sits just north of it.
  const SPOT = {
    hkg: [-48, -13.2], disney: [-26, -.6], phat: [-51.5, 11.6], taio: [-60.5, 9.4], tungchung: [-44, -3.2],
    bentst: [.2, -4.6], saotst: [11, -4], tst: [7.4, -10.2], jordan: [8.4, -17.2], temple: [-.6, -19.4], mongkok: [7.2, -26], ssp: [-6, -33.4], wts: [21.5, -31.2], chilin: [31.5, -30.8], choihung: [40.5, -25], lionrock: [13, -37.6],
    westk: [-7.6, -9], kaitak: [31, -11],
    bencentral: [-4.5, 8.3], central: [-3, 17], soho: [-11, 18.6], peak: [-9.5, 27.6], gatram: [3, 20.6], sheungwan: [-15.6, 15], causeway: [17, 16.8], monster: [34, 16.4], oceanpark: [11.5, 36], stanley: [29.5, 41], dragon: [45.6, 30], sheko: [53, 37],
    lamma: [-16, 39.6], cheungchau: [-34.6, 36.4], hanoi: [-84, -31], macau: [-84, 21]
  };
  const BOARD = { x0: -70, x1: 61, z0: -50, z1: 50, r: 9 }, TABLE_Y = -3;
  const CARDS = [{ id: 'hanoi', x: -84, z: -34, r: 9 }, { id: 'macau', x: -84, z: 18, r: 7.6 }];
  const COAST = { // closed smooth outlines
    kowloon: [[-64, -60], [-60, -46], [-52, -42.5], [-42, -43], [-32, -44], [-24, -40.5], [-17, -36], [-14, -30], [-13.5, -20], [-14.5, -12], [-12.5, -6], [-7, -4], [0, -2.9], [7, -2.6], [13, -2.8], [17, -5.5], [18, -10], [19.5, -15.5], [22.5, -18], [25, -14.5], [26, -8.5], [31, -5.8], [36, -8], [36, -14.5], [38, -18], [42, -17], [46, -12.5], [51, -9.5], [55, -13], [57, -20], [61, -25], [70, -30], [72, -60]],
    tsingyi: [[-22.5, -27], [-19.5, -28.4], [-17.4, -25.5], [-17.8, -21.5], [-20.5, -19.6], [-23.2, -22.4]],
    hkisland: [[-19.5, 14.5], [-17.5, 9.6], [-11, 7.6], [0, 7], [8, 7.5], [16, 7.4], [26, 7], [36, 6.6], [43, 8.4], [48.5, 13.5], [51, 20], [53, 26], [57.4, 32], [58.4, 38], [55, 42.5], [51, 42], [48.4, 37], [44.5, 34.4], [40.5, 32], [37, 34], [34.8, 39], [34.8, 45], [31, 47.4], [26.4, 45.8], [23.6, 41.4], [18, 40.8], [11.5, 41.4], [5.5, 39.4], [1, 34.6], [-6, 33], [-13, 30.8], [-18, 25.6], [-20.4, 19.6]],
    lantau: [[-19.4, -9.5], [-23, -13], [-29, -12.4], [-34, -9.4], [-40, -7.6], [-47, -7.6], [-54, -5.4], [-60.5, -1], [-65, 5], [-65, 11.5], [-60.5, 15.4], [-55, 19], [-48, 21.6], [-42, 18.6], [-37.4, 14], [-32, 9.6], [-25.6, 6.6], [-19.6, 2.6], [-17.8, -3.5]],
    airport: [[-62, -20.6], [-60.4, -21.9], [-40, -21.9], [-38.4, -20.6], [-38.4, -12.6], [-40, -11.3], [-52, -11.3], [-56, -13], [-60.4, -14.6], [-62, -15.8]],
    cheungchau: [[-40.4, 31.6], [-37, 32.2], [-35.4, 34.6], [-32.4, 32], [-29, 34], [-29.4, 38.6], [-33.4, 39.6], [-36, 39], [-37.6, 43], [-41, 42.6], [-41.2, 38], [-39, 35.6]],
    lamma: [[-20.6, 34], [-17, 32.8], [-13.4, 36], [-12, 41], [-14.4, 45.6], [-18.6, 46.6], [-20.2, 42.4], [-22, 38]],
    dao1: [[-2, 43], [.8, 42.4], [2, 44.4], [.2, 46.2], [-2.4, 45.4]], dao2: [[-52, 35.6], [-48.6, 34.6], [-46.8, 37], [-49, 39.4], [-52.4, 38.4]]
  };
  const HILLS = [ // x, z, height, rx, rz
    [-9.5, 25, 6, 5, 3.4], [2, 27.4, 4.6, 5, 3.2], [12, 26, 4.2, 4.4, 3.6], [23, 25.4, 5, 5.5, 4.2], [33, 24.6, 4.4, 5, 3.6], [41, 21, 3.4, 3.4, 4.4], [11.5, 33.4, 2.2, 4, 2.6], [30, 33, 1.8, 3, 3],
    [49.4, 26.4, 3, 1.9, 4.6], [52.4, 31, 1.6, 1.5, 3],
    [-52, 7.6, 5.4, 4.6, 4.4], [-43.4, 9.6, 6.8, 4.8, 4.4], [-36, 4.6, 4.6, 4, 3.4], [-57, 2.4, 2.4, 3.4, 3],
    [-4, -46, 3.4, 8, 3.4], [13, -46, 4.4, 9, 3.6], [30, -43.5, 4.6, 8, 4.4], [46, -38, 5, 7, 6], [55, -28, 3.6, 4.4, 6], [-26, -49, 4, 9, 4.6], [-46, -50, 3.6, 9, 4],
    [-20.4, -24, .9, 1.8, 2.2], [-16.6, 43.6, 1.9, 2, 1.7], [-18, 36.4, 1.5, 1.8, 1.8], [-39.4, 41, 1.3, 1.8, 1.8], [-31.6, 36.6, 1, 1.6, 1.8], [30.4, 45, 1, 1.7, 1.6], [0, 44.4, 1.2, 1.2, 1.1], [-49.6, 37, 1.6, 1.6, 1.4]
  ];
  const FLATS = [ // x, z, radius, height: terraces for things that need level ground
    [-51.8, 8.2, 4.3, 5.4], [-9.5, 26.2, 3.7, 6.4], [12, 33.4, 4, 2.4], [15, -43.6, 7.6, 3], [46.2, 29.6, 2.2, 1.9], [3, 20.4, 2.2, 1.2], [-47.4, -2.6, 2.2, .9], [50, 28, 0, 0]
  ];
  const STEP = .7;
  let geo = null;
  function smoothClosed(P, n) { // centripetal-ish Catmull-Rom
    const out = [], L = P.length; for (let i = 0; i < L; i++) { const a = P[(i + L - 1) % L], b = P[i], c = P[(i + 1) % L], d = P[(i + 2) % L]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } return out;
  }
  function polySdf(P, x, z) { // > 0 inside
    let d = 1e9, s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], az = P[j][1], ex = P[i][0] - ax, ez = P[i][1] - az, px = x - ax, pz = z - az, t = clamp((px * ex + pz * ez) / (ex * ex + ez * ez || 1), 0, 1), qx = px - ex * t, qz = pz - ez * t, q = qx * qx + qz * qz; if (q < d) d = q; if ((P[i][1] > z) !== (az > z) && x < (ax - P[i][0]) * (z - P[i][1]) / (az - P[i][1]) + P[i][0]) s = !s; } return (s ? 1 : -1) * Math.sqrt(d);
  }
  function boardSdf(x, z, inset) { const b = BOARD, i = inset || 0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, r = b.r - i, qx = Math.abs(x - cx) - (b.x1 - b.x0) / 2 + i + r, qz = Math.abs(z - cz) - (b.z1 - b.z0) / 2 + i + r; return -(Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r); }
  function hillAt(x, z) { let h = 0; for (const k of HILLS) { const a = (x - k[0]) / k[3], b = (z - k[1]) / k[4], q = a * a + b * b; if (q < 6) h += k[2] * Math.exp(-q * .9) * (1 - ss(3.6, 6, q)); } return h; }
  function shape(x, z, s) { // land height at signed distance s from the shore
    let h = .3 + .5 * ss(0, 1, s) + hillAt(x, z) * ss(.3, 3.4, s);
    for (const f of FLATS) if (f[2]) { const d = Math.hypot(x - f[0], z - f[1]); if (d < f[2] * 1.55) h = lerp(h, f[3], ss(f[2] * 1.55, f[2], d)); } return h;
  }
  function geography() {
    if (geo) return geo; const x0 = BOARD.x0, z0 = BOARD.z0, nx = Math.round((BOARD.x1 - x0) / STEP) + 1, nz = Math.round((BOARD.z1 - z0) / STEP) + 1, S = new Float32Array(nx * nz), H = new Float32Array(nx * nz);
    const polys = Object.values(COAST).map(p => { const P = smoothClosed(p, 5); let a = 1e9, b = -1e9, c = 1e9, d = -1e9; P.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); return { P, a, b, c, d }; });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * STEP, z = z0 + j * STEP; let s = -9; for (const p of polys) { const far = Math.max(p.a - x, x - p.b, p.c - z, z - p.d); if (far > 9 || -far > 1e8) continue; if (far > 0 && -far < s) continue; s = Math.max(s, polySdf(p.P, x, z)); } s = Math.min(s, boardSdf(x, z, 1.3)); S[j * nx + i] = s; H[j * nx + i] = s > 0 ? shape(x, z, s) : 0; }
    return geo = { nx, nz, x0, z0, S, H, polys };
  }
  function sample(A, x, z) { const g = geo, u = clamp((x - g.x0) / STEP, 0, g.nx - 1.001), v = clamp((z - g.z0) / STEP, 0, g.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.nx + i; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + g.nx] * (1 - a) + A[k + g.nx + 1] * a) * b; }
  const shoreAt = (x, z) => { geography(); for (const c of CARDS) { const d = c.r - Math.hypot(x - c.x, z - c.z); if (d > 0) return d; } return x < BOARD.x0 || x > BOARD.x1 || z < BOARD.z0 || z > BOARD.z1 ? -9 : sample(geo.S, x, z); };
  function groundY(x, z) { // land surface; water = 0; the table outside = TABLE_Y
    for (const c of CARDS) if (Math.hypot(x - c.x, z - c.z) < c.r) return .8;
    if (boardSdf(x, z) < 0) return TABLE_Y; geography(); const s = sample(geo.S, x, z); return s > 0 ? shape(x, z, s) : 0;
  }
  // lat/lng -> table. Fisheye around the harbour, then a smooth warp so that every GEO id lands exactly on its spot.
  const KM = (lat, lng) => [(lng - 114.168) * 103, -(lat - 22.289) * 110.7];
  function fish(lat, lng) { const [x, z] = KM(lat, lng), r = Math.hypot(x, z) + 1e-6, f = 13 * Math.pow(r * r + .05, .275) / r; return [2 + x * f, 2 + z * f]; }
  let warp = null;
  function project(lat, lng) {
    if (!warp) warp = Object.keys(SPOT).filter(id => Hk.GEO && Hk.GEO[id]).map(id => { const g = Hk.GEO[id], f = fish(g[0], g[1]); return { f, d: [SPOT[id][0] - f[0], SPOT[id][1] - f[1]] }; });
    const f = fish(lat, lng); let sx = 0, sz = 0, sw = 0; for (const w of warp) { const q = (f[0] - w.f[0]) ** 2 + (f[1] - w.f[1]) ** 2, k = 1 / (q * q * .02 + q + 1e-7); sx += w.d[0] * k; sz += w.d[1] * k; sw += k; } return { x: f[0] + sx / sw, z: f[1] + sz / sw };
  }

  /* ---- travel network: one graph, typed edges, every vehicle prefers its own kind ---- */
  // kinds: duong road · cau road/rail bridge · ham tunnel under water or hill · ray MTR · ong MTR in a glass tube across the harbour · nhanh airport line · heo resort line · dien tram · thuyen harbour ferry · dao island ferry · leo Peak tram · cap cable car · thang escalator · bay air · bo on foot
  const NODE = {
    // roads, Kowloon
    k1: [4.6, -6.6], k2: [4.6, -13.4], k3: [4.6, -19.6], k4: [4.4, -26.6], k5: [2.4, -32], k6: [-3, -35], k7: [-9.4, -33.4], s1: [-4.6, -6.6], s3: [11.4, -6.6], s4: [14.4, -9], s5: [15.4, -15], s6: [16, -20.4], s7: [20, -23.6], s8: [28, -21.4], s9: [36.4, -22], s10: [30, -14.6], mk2: [12.6, -28.4], w0: [-10.2, -8], w2: [-10.6, -17], w3: [-10.4, -26.4], x1: [-10.4, -19.8],
    tn: [14.6, -4.9], ts: [14.6, 9.2],
    // roads, Island (tram street = d*)
    d0: [-17, 12], d1: [-12, 10.2], d2: [-4.5, 10.2], d3: [1.6, 10.5], d4: [8, 10.6], d5: [14.6, 10.7], d6: [24, 10.3], d7: [34, 9.8], d8: [40.6, 11.4], r1: [44, 16], r2: [43.6, 21.4], r3: [39.4, 28.4], g1: [6.6, 19], p1: [8, 22.6], p2: [4.6, 25], p3: [0, 24.6], p4: [-4, 28], a1: [18.6, 19.6], a2: [17.6, 27], a3: [17, 34], a4: [21, 38], a5: [35.6, 31.6], h1: [50, 33],
    // roads, Lantau
    b1: [-44.4, -6.9], b2: [-44.4, -11.6], l1: [-36, -5], l2: [-30.4, -7.4], l3: [-23.4, -10.8], y1: [-21, -20.6], y2: [-19, -25.6], y3: [-13, -28.8], l4: [-46.6, 2], l5: [-47, 8.6], l6: [-56, 11.8],
    // rail
    mC: [-1, 18.6], mc1: [1.4, 13], mc2: [2, 7.6], mt0: [2.4, -3.3], mT: [2.4, -10.2], mJ: [2.4, -17.4], mM: [2.2, -26], mm1: [-.6, -31.2], mS: [-5.6, -32], mk1: [9.6, -30], mW: [21.5, -29], mD: [31.5, -28.6], mH: [38.2, -23.6], mW0: [-15, 16.4], mB: [17, 18.2], mQ: [34, 17.8], mo1: [10, 21], mo2: [9, 31], mO: [8.8, 36],
    eC: [-8.6, 9], e1: [-9, 8.2], e2: [-11, -6.8], eK: [-11.8, -10.4], e3: [-12.4, -21], e4: [-12.9, -27.4], e5: [-18.2, -24], e6: [-20, -20.8], e7: [-22, -11.8], eS: [-30.4, -9.8], e8: [-38, -6.4], eT: [-42.6, -5], e9: [-42.7, -6.9], eA: [-43.2, -12],
    zD: [-29.6, -.2], z1: [-32.6, -4.6],
    // tram, escalator, Peak tram, cable
    t0: [-16.4, 11.8], tE: [38.6, 10.8], c1: [-8.2, 13.2], c2: [-9.8, 17], c3: [-12.8, 21.2], q0: [1.4, 20], q1: [-5.8, 26], k0: [-47.4, -2.2], kp1: [-48.6, 1.6], kpE: [-49.6, 6.4],
    // water
    fT: [-1.4, .4], fC: [-4.2, 4.6], fI: [-8.4, 4.8], f1: [-18, 4.6], f2: [-24.6, 11], f3: [-26, 26], fL: [-23, 37.2], fc1: [-30, 29.4], fCh: [-35.2, 32.6], fM: [-52, 27], fMa: [-68, 23.4], fD: [-16.6, -.6], f4: [-20.6, 6.6], fA: [15, 45], fSt: [22.6, 44], f5: [-8, 47.6], f6: [-24, 47.6],
    // air
    rw0: [-59.6, -18.8], rw1: [-41, -18.8], hn0: [-90, -39.4], hn1: [-78.4, -37.4], mo0: [-90, 13.6], mo1a: [-78.4, 14.4]
  };
  const EDGES = [], E = (kind, chain, o) => { for (let i = 0; i + 1 < chain.length; i++) EDGES.push(Object.assign({ kind, a: chain[i], b: chain[i + 1] }, o)); };
  E('duong', ['s1', 'k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7']); E('duong', ['k1', 's3', 's4', 's5', 's6', 's7', 's8', 's9']); E('duong', ['s1', 'w0', 'w2', 'x1', 'w3', 'k7']); E('duong', ['x1', 'k3', 's6']); E('duong', ['k4', 'mk2', 'wts', 'chilin', 'choihung', 's9']); E('duong', ['mk2', 's7']); E('duong', ['s8', 's10', 'kaitak']); E('duong', ['wts', 'lionrock']); E('duong', ['s3', 'tn']); E('ham', ['tn', 'ts']); E('duong', ['ts', 'd5']);
  E('duong', ['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'd8', 'r1', 'r2', 'r3', 'a5', 'stanley', 'a4', 'oceanpark', 'a3', 'a2', 'a1', 'causeway']); E('duong', ['causeway', 'd5']); E('duong', ['d4', 'g1', 'gatram']); E('duong', ['g1', 'p1', 'p2', 'p3', 'p4', 'peak']); E('duong', ['r3', 'dragon', 'h1', 'sheko']); E('duong', ['a3', 'oceanpark']);
  E('duong', ['tungchung', 'b1']); E('cau', ['b1', 'b2'], { h: 1.5 }); E('duong', ['b2', 'hkg']); E('duong', ['tungchung', 'l1', 'l2', 'l3']); E('duong', ['l2', 'disney']); E('cau', ['l3', 'y1'], { h: 2.6, big: 1 }); E('duong', ['y1', 'y2']); E('cau', ['y2', 'y3'], { h: 1.9 }); E('duong', ['y3', 'w3']); E('duong', ['tungchung', 'l4', 'l5', 'phat', 'l6', 'taio']);
  E('ray', ['mC', 'mc1', 'mc2'], { line: '#e23b3b' }); E('ong', ['mc2', 'mt0'], { line: '#e23b3b' }); E('ray', ['mt0', 'mT', 'mJ', 'mM', 'mm1', 'mS'], { line: '#e23b3b' }); E('ray', ['mM', 'mk1', 'mW', 'mD', 'mH'], { line: '#23a55a' }); E('ray', ['mW0', 'mC', 'mB', 'mQ'], { line: '#1f7fd1' }); E('ray', ['mC', 'mo1'], { line: '#b5c41e' }); E('ham', ['mo1', 'mo2'], { rail: 1 }); E('ray', ['mo2', 'mO'], { line: '#b5c41e' });
  E('nhanh', ['eC', 'e1'], { line: '#12a3a8' }); E('ong', ['e1', 'e2'], { line: '#12a3a8', fast: 1 }); E('nhanh', ['e2', 'eK', 'e3', 'e4'], { line: '#12a3a8' }); E('cau', ['e4', 'e5'], { h: 1.9, rail: 1 }); E('nhanh', ['e5', 'e6'], { line: '#12a3a8' }); E('cau', ['e6', 'e7'], { h: 2.6, rail: 1 }); E('nhanh', ['e7', 'eS', 'e8', 'eT', 'e9'], { line: '#12a3a8' }); E('cau', ['e9', 'eA'], { h: 1.5, rail: 1 });
  E('ray', ['mT', 'eK'], { line: '#9a4fb0' }); E('heo', ['eS', 'z1', 'zD'], { line: '#f07ab0' }); E('dien', ['t0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7', 'tE']); E('thang', ['c1', 'c2', 'soho', 'c3']); E('leo', ['q0', 'q1']); E('cap', ['k0', 'kp1', 'kpE']);
  E('thuyen', ['fT', 'fC']); E('dao', ['fC', 'fI', 'f1', 'f2', 'f3', 'fc1', 'fCh']); E('dao', ['f3', 'fL']); E('dao', ['f3', 'fM', 'fMa', 'macau']); E('dao', ['f1', 'f4', 'fD']); E('dao', ['fL', 'f6', 'f5', 'fA', 'fSt']);
  E('bay', ['hanoi', 'hkg']); E('bay', ['macau', 'hkg']); E('bay', ['hanoi', 'macau']);
  E('bo', ['mC', 'central', 'c1', 'd2']); E('bo', ['bencentral', 'd2']); E('bo', ['bencentral', 'fC']); E('bo', ['eC', 'bencentral']); E('bo', ['eC', 'd1']); E('bo', ['central', 'gatram']); E('bo', ['central', 'd3']); E('bo', ['gatram', 'q0']); E('bo', ['q1', 'peak']); E('bo', ['soho', 'sheungwan', 'd0']); E('bo', ['c3', 'peak']); E('bo', ['sheungwan', 'mW0']); E('bo', ['sheungwan', 't0']); E('bo', ['central', 'soho']);
  E('bo', ['mB', 'causeway']); E('bo', ['mQ', 'monster', 'd7']); E('bo', ['mO', 'oceanpark']); E('bo', ['bentst', 'fT']); E('bo', ['bentst', 's1']); E('bo', ['bentst', 'saotst', 's3']); E('bo', ['bentst', 'k1']); E('bo', ['tst', 'k1']); E('bo', ['tst', 'k2']); E('bo', ['mT', 'tst']); E('bo', ['jordan', 'k2']); E('bo', ['jordan', 'k3']); E('bo', ['mJ', 'temple']); E('bo', ['mJ', 'jordan']); E('bo', ['temple', 'x1']); E('bo', ['temple', 'k3']); E('bo', ['mongkok', 'k4']); E('bo', ['mM', 'mongkok']); E('bo', ['ssp', 'k6']); E('bo', ['ssp', 'mS']); E('bo', ['ssp', 'k7']); E('bo', ['mW', 'wts']); E('bo', ['mD', 'chilin']); E('bo', ['mH', 'choihung']); E('bo', ['westk', 's1']); E('bo', ['westk', 'w0']); E('bo', ['westk', 'eK']);
  E('bo', ['eT', 'tungchung']); E('bo', ['tungchung', 'k0']); E('bo', ['kpE', 'phat']); E('bo', ['eA', 'hkg']); E('bo', ['zD', 'disney']); E('bo', ['fL', 'lamma']); E('bo', ['fCh', 'cheungchau']); E('bo', ['fD', 'disney']); E('bo', ['fSt', 'stanley']); E('bo', ['tst', 'saotst']);
  const PREFER = { // cost per unit by kind; everything else is OTHER
    mtr: { ray: 1, ong: 1, ham: 1, nhanh: 1.6, heo: 1.6, cau: 2, bo: 4 }, aex: { nhanh: 1, ong: 1, cau: 1, bo: 4, ray: 3 }, tauheo: { heo: 1, nhanh: 1.3, ong: 1.5, cau: 1.3, ray: 1.8, bo: 4 },
    bus: { duong: 1, cau: 1, ham: 1, bo: 4 }, taxi: { duong: 1, cau: 1, ham: 1, bo: 4 }, dingding: { dien: 1, bo: 4, duong: 9 }, pha: { thuyen: 1, dao: 1.2, bo: 4, duong: 9 }, phadao: { dao: 1, thuyen: 1.4, bo: 4, duong: 9 },
    leonui: { leo: 1, bo: 4, duong: 9 }, captreo: { cap: 1, bo: 4, duong: 9 }, maybay: { bay: .2, bo: 6, duong: 9 }, dibo: { bo: 1, duong: 1.15, thang: 1, cau: 2, ham: 3, dien: 1.5 }, thangcuon: { thang: .5, bo: 2, duong: 9 }
  };
  const OTHER = { bay: 60, cap: 30, leo: 30, dao: 14, thuyen: 14, default: 18 };
  const nodeAt = n => SPOT[n] || NODE[n]; let graph = null;
  function network() { if (graph) return graph; graph = {}; EDGES.forEach((e, i) => { const a = nodeAt(e.a), b = nodeAt(e.b); if (!a || !b) throw new Error('map edge ' + e.a + '-' + e.b); e.i = i; e.len = Math.hypot(a[0] - b[0], a[1] - b[1]); (graph[e.a] = graph[e.a] || []).push([e.b, e]); (graph[e.b] = graph[e.b] || []).push([e.a, e]); }); return graph; }
  function findWay(vehicle, from, to) { // Dijkstra
    const g = network(), pr = PREFER[vehicle] || PREFER.dibo, dist = { [from]: 0 }, prev = {}, open = new Set([from]), done = new Set();
    while (open.size) { let n = null; for (const k of open) if (n === null || dist[k] < dist[n]) n = k; if (n === to) break; open.delete(n); done.add(n); for (const [m, e] of g[n] || []) { if (done.has(m)) continue; let c = e.kind === 'ham' && e.rail && vehicle !== 'mtr' ? 25 : e.kind === 'cau' && !!e.rail !== /mtr|aex|tauheo/.test(vehicle) && !e.rail !== true ? 3 : pr[e.kind]; if (c === undefined) c = OTHER[e.kind] || OTHER.default; if (e.kind === 'cau' && !!e.rail !== /mtr|aex|tauheo/.test(vehicle)) c *= 6; const d = dist[n] + e.len * c + .01; if (dist[m] === undefined || d < dist[m]) { dist[m] = d; prev[m] = [n, e]; open.add(m); } } }
    const way = []; for (let n = to; n !== from && prev[n]; n = prev[n][0]) way.unshift({ e: prev[n][1], a: prev[n][0], b: n }); return way;
  }
  const VEC = () => T ? new T.Vector3() : { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
  class Way { // dense polyline with arc-length parametrisation; duck-types THREE.Curve.getPointAt / getTangentAt
    constructor(pts, kinds) { // pts [[x,y,z]...], kinds one per point (kind of the stretch that starts there)
      const q = [], kk = []; pts.forEach((p, i) => { const l = q[q.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) > .004) { q.push(p); kk.push(kinds[i]); } }); if (q.length < 2) { q.push([q[0][0] + .01, q[0][1], q[0][2]]); kk.push(kk[0]); }
      this.p = q; this.acc = [0]; for (let i = 1; i < q.length; i++) this.acc.push(this.acc[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1], q[i][2] - q[i - 1][2])); this.length = this.acc[q.length - 1];
      this.segments = []; let s = 0; for (let i = 1; i < q.length; i++) if (i === q.length - 1 || kk[i] !== kk[s]) { this.segments.push({ kind: kk[s], u0: this.acc[s] / this.length, u1: this.acc[i] / this.length }); s = i; }
      this.isWay = true; this._i = 0;
    }
    getLength() { return this.length; }
    _seek(u) { const d = clamp(u, 0, 1) * this.length, A = this.acc; let i = this._i; if (!(A[i] <= d)) i = 0; if (d - A[i] > 6) { let lo = i, hi = A.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (A[m] <= d) lo = m; else hi = m; } i = lo; } while (i < A.length - 2 && A[i + 1] < d) i++; this._i = i; return (d - A[i]) / (A[i + 1] - A[i] || 1); }
    getPointAt(u, out) { out = out || VEC(); const f = this._seek(u), a = this.p[this._i], b = this.p[this._i + 1]; return out.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)); }
    getTangentAt(u, out) { out = out || VEC(); const h = Math.min(.45 / this.length, .25), A = this._pa || (this._pa = VEC()), B = this._pb || (this._pb = VEC()); this.getPointAt(Math.max(0, u - h), A); this.getPointAt(Math.min(1, u + h), B); let x = B.x - A.x, y = B.y - A.y, z = B.z - A.z; const l = Math.hypot(x, y, z) || 1; return out.set(x / l, y / l, z / l); }
    kindAt(u) { for (const s of this.segments) if (u <= s.u1) return s.kind; return this.segments[this.segments.length - 1].kind; }
  }
  const padOf = id => ({ hkg: ['rw0', 'rw1'], hanoi: ['hn0', 'hn1'], macau: ['mo0', 'mo1a'] })[id];
  function flight(from, to) { // taxi, roll, climb, cruise over the table edge, land against the wind
    const out = [], A = padOf(from), B = padOf(to), p = (n, y) => { const q = nodeAt(n); return [q[0], y, q[1]]; }, y0 = 1.02, a = nodeAt(from), b = nodeAt(to);
    // leave eastwards from Hong Kong, circle back over the harbour; the other two leave eastwards straight
    const a0 = p(A[0], y0), a1 = p(A[1], y0), b0 = p(B[0], y0), b1 = p(B[1], y0), top = 17, P = [[a[0], y0, a[1]], [a0[0] + 1, y0, (a0[2] + a[1]) / 2], a0, [lerp(a0[0], a1[0], .5), y0, lerp(a0[2], a1[2], .5)], [a1[0], y0 + .5, a1[2]], [a1[0] + 9, 5.5, a1[2] + (from === 'hkg' ? -2 : 0)]];
    if (from === 'hkg') P.push([a1[0] + 17, 10, a1[2] - 8], [a1[0] + 10, 14, a1[2] - 17], [a1[0] - 10, top, a1[2] - 19]); else P.push([lerp(a1[0], b0[0], .3) - 2, 11, lerp(a1[2], b0[2], .3) + (from === 'hanoi' ? -5 : 6)]);
    if (to === 'hkg') P.push([b0[0] - 15, 11, b0[2] - (from === 'hanoi' ? 4 : -5)], [b0[0] - 7, 5, b0[2]]); else P.push([b0[0] + (from === 'hkg' ? 14 : -14), 13, b0[2] - 6 + (from === 'hkg' ? 0 : 3)], [b0[0] - 13, 10, b0[2] - 7], [b0[0] - 12, 5.4, b0[2] - 1]);
    P.push([b0[0], y0 + .1, b0[2]], [lerp(b0[0], b1[0], .55), y0, lerp(b0[2], b1[2], .55)], [b1[0] - .6, y0, b1[2]], [(b1[0] + b[0]) / 2 + 1.5, y0, (b1[2] + b[1]) / 2], [b[0], y0, b[1]]);
    const L = P.length; for (let i = 0; i + 1 < L; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(L - 1, i + 2)]; for (let k = 0; k < 10; k++) { const t = k / 10, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map(j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3))); } } out.push(P[L - 1]); out.forEach(q => { q[1] = Math.max(q[1], y0); }); return out;
  }
  const LANE = .42;
  function edgeY(e, x, z, f, d) { // height on an edge; f 0..1 along, d length
    if (e.kind === 'ham') return e.rail ? Math.min(groundY(x, z), lerp(1, 1.9, f)) : .82 - 2.3 * ss(0, .16, f) * ss(1, .84, f);
    if (e.kind === 'ong') return .82 - .55 * ss(0, .12, f) * ss(1, .88, f); if (e.kind === 'cau') return .84 + e.h * Math.pow(Math.sin(Math.PI * clamp(f, 0, 1)), .7);
    if (e.kind === 'thuyen' || e.kind === 'dao') return 0; if (e.kind === 'cap') return 0; if (e.kind === 'leo') return groundY(x, z) + .35 * ss(0, .1, f) * ss(1, .9, f); if (e.kind === 'thang') return groundY(x, z) + 1.05 * ss(0, .12, f) * ss(1, .9, f); if (e.kind === 'bo') { return Math.max(groundY(x, z), shoreAt(x, z) < .2 ? .8 * ss(-3.4, -2.8, shoreAt(x, z)) : 0); } return groundY(x, z);
  }
  function cableY(f) { return lerp(3.4, 8.2, f) - .9 * Math.sin(Math.PI * mod(f * 2, 1)); }
  function wayPath(vehicle, from, to) {
    if (!nodeAt(from) || !nodeAt(to)) throw new Error('Hk.Map.path: ' + from + ' -> ' + to); if (from === to) { const a = nodeAt(from), y = groundY(a[0], a[1]); return new Way([[a[0], y, a[1]], [a[0] + .02, y, a[1]]], ['bo', 'bo']); }
    const way = findWay(vehicle, from, to), pts = [], kinds = [], lanes = [];
    for (const w of way) {
      const a = nodeAt(w.a), b = nodeAt(w.b), e = w.e, rev = e.a !== w.a;
      if (e.kind === 'bay') { flight(w.a, w.b).forEach(q => { pts.push(q); kinds.push('bay'); lanes.push(0); }); continue; }
      const n = Math.max(2, Math.ceil(e.len / .55)); for (let i = 0; i < n; i++) { const f = i / n, x = lerp(a[0], b[0], f), z = lerp(a[1], b[1], f); let y = edgeY(e, x, z, rev ? 1 - f : f, e.len); if (e.kind === 'cap') { const g = (e.a === 'k0' ? 0 : .5) + (rev ? 1 - f : f) * .5; y = cableY(g); } pts.push([x, y, z]); kinds.push(e.kind); lanes.push(/duong|cau|ham/.test(e.kind) && /bus|taxi/.test(vehicle) ? 1 : e.kind === 'duong' && vehicle === 'dibo' ? 2.1 : 0); }
    }
    const last = nodeAt(to); pts.push([last[0], groundY(last[0], last[1]), last[1]]); kinds.push(kinds[kinds.length - 1]); lanes.push(0);
    const N = pts.length, keepY = pts.map(p => p[1]); // round the corners, then move to the left lane (Hong Kong drives on the left)
    for (let it = 0; it < 7; it++) { const c = pts.map(p => p.slice()); for (let i = 1; i < N - 1; i++) { if (kinds[i] === 'bay' || kinds[i - 1] === 'bay') continue; pts[i][0] = (c[i - 1][0] + 2 * c[i][0] + c[i + 1][0]) / 4; pts[i][2] = (c[i - 1][2] + 2 * c[i][2] + c[i + 1][2]) / 4; if (it < 2) pts[i][1] = (c[i - 1][1] + 2 * c[i][1] + c[i + 1][1]) / 4; } }
    let la = lanes.slice(); for (let it = 0; it < 4; it++) la = la.map((v, i) => i === 0 || i === N - 1 ? 0 : (la[i - 1] + 2 * v + la[i + 1]) / 4);
    const res = pts.map((p, i) => { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(N - 1, i + 1)], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, o = la[i] * LANE, x = p[0] + dz / l * o, z = p[2] - dx / l * o; let y = p[1]; if (/duong|ray|nhanh|heo|dien/.test(kinds[i])) y = Math.max(groundY(x, z), keepY[i] < .5 ? y : 0); return [x, y, z]; });
    return new Way(res, kinds);
  }
  const Geo = { SPOT, BOARD, TABLE_Y, CARDS, COAST, HILLS, NODE, EDGES, nodeAt, geography, shoreAt, boardSdf, groundY, project, wayPath, findWay, flight, cableY, edgeY, Way };
  /* ================= engine skeleton ================= */
  function create(cv, opts) {
    opts = opts || {}; geography(); const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 1, 900); renderer.setClearColor(0xf3d9b8);
    const hemi = new T.HemisphereLight(0xffffff, 0xc9b79c, 1.6), sun = new T.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-50, 90, 40); scene.add(hemi, sun);
    const g = new T.PlaneGeometry(131, 100, 262, 200).rotateX(-Math.PI / 2).translate(-4.5, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)) || -1); g.computeVertexNormals(); scene.add(new T.Mesh(g, new T.MeshLambertMaterial({ color: 0x86c96b })));
    scene.add(new T.Mesh(new T.PlaneGeometry(129, 98).rotateX(-Math.PI / 2).translate(-4.5, 0, 0), new T.MeshLambertMaterial({ color: 0x3bb8d6 })));
    CARDS.forEach(c => scene.add(new T.Mesh(new T.CylinderGeometry(c.r, c.r, 1.6, 40).translate(c.x, 0, c.z), new T.MeshLambertMaterial({ color: 0xffe08a }))));
    for (const e of EDGES) { const a = nodeAt(e.a), b = nodeAt(e.b); if (e.kind === 'bay') continue; scene.add(new T.Line(new T.BufferGeometry().setFromPoints([0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1].map(f => { const x = lerp(a[0], b[0], f), z = lerp(a[1], b[1], f); return new T.Vector3(x, edgeY(e, x, z, f) + .1, z); })), new T.LineBasicMaterial({ color: { duong: 0x444444, ray: 0xe23b3b, ong: 0xe23b3b, nhanh: 0x12a3a8, dien: 0x1f9d55, bo: 0xffffff }[e.kind] || 0xffaa00 }))); }
    for (const id in SPOT) { const m = new T.Mesh(new T.CylinderGeometry(.5, .5, .3), new T.MeshLambertMaterial({ color: 0xff3366 })); m.position.set(SPOT[id][0], groundY(...SPOT[id]), SPOT[id][1]); scene.add(m); }
    const L = {}, emit = (n, ...a) => (L[n] || []).forEach(f => f(...a)); let tgt = new T.Vector3(-5, 0, 0), dist = 300, fol = null, t = 0, last = 0, raf = 0, paused = false;
    const pos = id => { const s = SPOT[id]; return new T.Vector3(s[0], groundY(s[0], s[1]), s[1]); };
    const resize = () => { const w = cv.clientWidth || root.innerWidth, h = cv.clientHeight || root.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const step = dt => { t += dt; emit('tick', dt, t); if (fol) { fol.getWorldPosition(tgt); dist = 45; } camera.position.set(tgt.x, tgt.y + dist * .8, tgt.z + dist * .6); camera.lookAt(tgt); }, draw = () => renderer.render(scene, camera);
    const loop = n => { raf = 0; if (paused) return; raf = requestAnimationFrame(loop); step(clamp((n - last) / 1000, .001, .05)); last = n; draw(); };
    resize();
    return { THREE: T, scene, camera, pos, project, groundY, path: wayPath, setHour() { }, setRain() { }, focus(id) { fol = null; if (!id) { tgt.set(-5, 0, 0); dist = 300; } else { const a = id.ids || [id]; tgt.set(0, 0, 0); a.forEach(i => tgt.add(pos(i))); tgt.multiplyScalar(1 / a.length); dist = 60; } }, follow(o) { fol = o; }, setInsets() { }, pop() { return Promise.resolve(); }, mark() { }, route() { }, on(n, f) { (L[n] = L[n] || []).push(f); return () => { L[n] = L[n].filter(x => x !== f); }; }, start() { if (!raf) raf = requestAnimationFrame(loop); }, pause(b) { paused = !!b; if (!b && !raf) raf = requestAnimationFrame(loop); }, resize, stats() { return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; }, setQuality() { }, snapshot() { return Promise.resolve(null); }, dispose() { paused = true; renderer.dispose(); }, advance(ms, n) { n = n || Math.ceil(ms / 33); for (let i = 0; i < n; i++) step(ms / n / 1000); draw(); } };
  }
  Hk.Map = { create: typeof create === 'function' && T ? create : null, Geo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Hk.Map;
})(typeof window !== 'undefined' ? window : globalThis);
