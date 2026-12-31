/* Tet.House – the family house on a doll's-house stage. Set, light, camera and every change of T.CANH.
   HOW TO WORK WITH IT (js/folk.js, js/app.js):
   · metres. x: -3.5 (left wall) .. 3.5 (right wall); z: -3.4 (back wall) .. 0 (cut front) .. 2.6 (gate wall) .. 4.4 (alley); y: yard 0, ground floor .18, upstairs 3.2, roof 6.0.
   · yaw: rotation.y; 0 looks at the audience (+z), PI/2 looks to +x (right), PI looks at the back wall.
   · house.spots[name] = {pos:Vector3 (floor under the feet), yaw, room, sit?: 'ghe'|'dat'|'giuong', seat?: height of the seat above pos.y}
   · house.walk(a, b): a, b = spot name or Vector3 -> [Vector3...] along floor, stairs and gate.
   · house.floorY(x, z, yNear) height of the floor (stairs too).
   · house.material(opts) -> a MeshLambertMaterial that knows the light of every room, dust, shadow and grading (vertexColors on by default). Any material of your own: house.lit(material).
     Plain three materials also work: there are a sun and a sky light in house.scene. Set castShadow on your meshes. New meshes: house.scene.add(...).
   · house.anchor(name) -> Object3D that moves with a prop ('mam','noi','baoli','choi','bongden','tivi','cay' ...). house.on('play', id, on) fires when a change starts. */
(function (root) {
  'use strict';
  const Tet = root.Tet = root.Tet || {}, T = root.THREE, PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const Y0 = .18, Y1 = 3.2, YR = 6.0;
  /* ------------------------------------------------------------------ plan */
  const ROOMS = ['toannha', 'phongkhach', 'bantho', 'bep', 'san', 'phongngu', 'ngo'];
  // name: [x, y, z, yaw, room, sit, seat height]
  const SPOTS = {
    ghe1: [-3.0, Y0, -2.42, PI / 2, 'phongkhach', 'ghe', .44], ghe2: [-3.0, Y0, -1.66, PI / 2, 'phongkhach', 'ghe', .44], ghe3: [-.42, Y0, -2.5, -PI / 2, 'phongkhach', 'ghe', .44], ghe4: [-.42, Y0, -1.62, -PI / 2, 'phongkhach', 'ghe', .44],
    tivi: [-1.7, Y0, -1.42, PI, 'phongkhach'], khach: [-.7, Y0, -.95, 0, 'phongkhach'], giuanha: [-1.7, Y0, -.75, 0, 'phongkhach'], cua: [.2, Y0, -.18, 0, 'phongkhach'], cuakhach: [-2.5, Y0, -.3, .4, 'phongkhach'],
    chieu1: [-2.42, Y0, -.74, PI / 2, 'phongkhach', 'dat', .05], chieu2: [-2.1, Y0, -1.2, .45, 'phongkhach', 'dat', .05], chieu3: [-1.24, Y0, -1.2, -.45, 'phongkhach', 'dat', .05], chieu4: [-.9, Y0, -.74, -PI / 2, 'phongkhach', 'dat', .05], chieu5: [-1.25, Y0, -.26, -2.5, 'phongkhach', 'dat', .05], chieu6: [-2.1, Y0, -.26, 2.5, 'phongkhach', 'dat', .05],
    chanthang: [.62, Y0, -.55, PI, 'phongkhach'], thang: [.62, 1.7, -1.9, PI, 'phongkhach'], dauthang: [.62, Y1, -3.14, PI, 'bantho'],
    bep: [2.45, Y0, -2.5, PI, 'bep'], ruabat: [3.05, Y0, -2.5, PI, 'bep'], tulanh: [1.55, Y0, -2.45, PI, 'bep'], banbep: [1.75, Y0, -1.35, PI / 2, 'bep'], banbep2: [3.15, Y0, -1.35, -PI / 2, 'bep'], cuabep: [1.45, Y0, -.3, 0, 'bep'],
    bantho: [-1.65, Y1, -2.05, PI, 'bantho'], bantho2: [-2.35, Y1, -1.85, PI, 'bantho'], bantho3: [-.95, Y1, -1.85, PI, 'bantho'], hientho: [-1.0, Y1, -.5, 0, 'bantho'],
    giuong: [2.3, Y1, -1.62, 0, 'phongngu', 'giuong', .46], giuong2: [2.85, Y1, -1.62, 0, 'phongngu', 'giuong', .46], giuongnam: [2.35, Y1 + .5, -2.4, PI / 2, 'phongngu', 'nam', 0], tuao: [1.65, Y1, -.75, -PI / 2, 'phongngu'], phongngu: [2.35, Y1, -.6, 0, 'phongngu'],
    san: [-.2, 0, .75, 0, 'san'], san2: [-1.35, 0, .7, 0, 'san'], bepcui: [-1.62, 0, 1.25, -PI / 2, 'san'], bepcui2: [-2.5, 0, 2.0, PI, 'san', 'ghe', .24], xemay: [2.5, 0, 1.5, PI, 'san'], cattoc: [3.0, 0, 1.78, -.5, 'san', 'ghe', .4], cung: [-.45, 0, 2.05, PI, 'san'], hoavang: [-1.35, 0, 1.45, 0, 'san'], cong: [1.2, 0, 2.6, PI, 'san'],
    ngo: [1.2, 0, 3.5, 0, 'ngo'], ngo2: [-1.6, 0, 3.4, 0, 'ngo'], ngotrai: [-6.4, 0, 3.5, PI / 2, 'ngo'], ngophai: [6.6, 0, 3.4, -PI / 2, 'ngo'], hangxom: [-4.9, 0, 1.3, .5, 'ngo'],
    santhuong: [.4, YR, -1.3, 0, 'toannha'], phoido: [-1.3, YR, -1.2, 0, 'toannha']
  };
  // way points of the walking graph: [x, y, z]
  const NODE = { a: [.62, Y0, -.5], b: [-.2, Y0, -.6], c: [-1.7, Y0, -1.38], d: [-.75, Y0, -1.15], e: [-2.55, Y0, -1.25], s0: [.62, Y0, -.88], s1: [.62, Y1, -2.9], u0: [.62, Y1, -3.14], u1: [-.1, Y1, -3.1], u2: [-.15, Y1, -2.0], u3: [-1.0, Y1, -.9], v1: [1.35, Y1, -3.05], v2: [1.42, Y1, -1.2], k: [1.45, Y0, -.45], k1: [1.62, Y0, -2.3], k2: [2.45, Y0, -2.35], k3: [2.45, Y0, -.55], k4: [3.2, Y0, -.75], d0: [.45, Y0, -.1], d1: [.45, 0, .42], y1: [-.6, 0, .75], y2: [-1.7, 0, .72], y3: [.75, 0, 1.5], y4: [2.0, 0, 1.72], y5: [-1.0, 0, 2.15], g: [1.2, 0, 2.6], n: [1.2, 0, 3.4], n1: [-3, 0, 3.5], n2: [4.4, 0, 3.4] };
  const EDGE = 'a-b b-d d-c c-e b-c a-s0 s0-s1 s1-u0 u0-u1 u1-u2 u2-u3 u0-v1 v1-v2 a-k k-k1 k1-k2 k-k3 k3-k4 a-d0 b-d0 k-d0 d0-d1 d1-y1 y1-y2 d1-y3 y3-y4 y1-y3 y1-y5 y3-y5 y3-g g-n n-n1 n-n2'.split(' ').map(e => e.split('-'));
  const GATE = { ghe1: 'e', ghe2: 'e', ghe3: 'd', ghe4: 'd', tivi: 'c', khach: 'd', giuanha: 'c', cua: 'd0', cuakhach: 'e', chieu1: 'e', chieu2: 'c', chieu3: 'c', chieu4: 'b', chieu5: 'b', chieu6: 'e', chanthang: 'a', thang: 's0', dauthang: 'u0', bep: 'k2', ruabat: 'k2', tulanh: 'k1', banbep: 'k1', banbep2: 'k4', cuabep: 'k', bantho: 'u2', bantho2: 'u2', bantho3: 'u2', hientho: 'u3', giuong: 'v2', giuong2: 'v2', giuongnam: 'v2', tuao: 'v2', phongngu: 'v2', san: 'y1', san2: 'y2', bepcui: 'y2', bepcui2: 'y5', xemay: 'y4', cattoc: 'y4', cung: 'y5', hoavang: 'y5', cong: 'g', ngo: 'n', ngo2: 'n1', ngotrai: 'n1', ngophai: 'n2', hangxom: 'n1' };
  const ADJ = {}; for (const [a, b] of EDGE) { const d = Math.hypot(...NODE[a].map((v, i) => v - NODE[b][i])); (ADJ[a] = ADJ[a] || []).push([b, d]); (ADJ[b] = ADJ[b] || []).push([a, d]); }
  function floorY(x, z, y) {
    if (y === undefined) y = z > 0 ? 0 : Y0; if (y > YR - .8) return YR;
    if (x > .2 && x < 1.05 && z < -.9 && z > -2.9 && y < Y1 + .2) return lerp(Y0, Y1, (-.9 - z) / 2); // stairs
    return y > 2.4 ? Y1 : z > .3 || Math.abs(x) > 3.6 ? 0 : z > 0 ? .09 : Y0;
  }
  function nearest(p) { let b = 'a', bd = 1e9; for (const k in NODE) { const n = NODE[k], d = Math.hypot(n[0] - p.x, (n[1] - p.y) * 3, n[2] - p.z); if (d < bd) { bd = d; b = k; } } return b; }
  function walk(a, b) {
    const P = q => typeof q === 'string' ? (SPOTS[q] ? new T.Vector3(SPOTS[q][0], SPOTS[q][1], SPOTS[q][2]) : null) : q && q.pos ? q.pos.clone() : q && q.clone ? q.clone() : null, A = P(a), B = P(b); if (!A || !B) return [];
    const from = typeof a === 'string' && GATE[a] || nearest(A), to = typeof b === 'string' && GATE[b] || nearest(B), D = { [from]: 0 }, prev = {}, open = new Set([from]);
    while (open.size) { let u = null; for (const k of open) if (u === null || D[k] < D[u]) u = k; open.delete(u); if (u === to) break; for (const [v, d] of ADJ[u]) if (D[v] === undefined || D[u] + d < D[v]) { D[v] = D[u] + d; prev[v] = u; open.add(v); } }
    const way = []; for (let k = to; k; k = prev[k]) way.unshift(new T.Vector3(...NODE[k])); let pts = [A, ...way, B];
    // no detours: a way point may be skipped when both neighbours are on one level and it points backwards
    for (let i = 1; i < pts.length - 1;) { const p = pts[i - 1], q = pts[i], r = pts[i + 1], same = Math.abs(p.y - q.y) < .01 && Math.abs(q.y - r.y) < .01, dt = (q.x - p.x) * (r.x - q.x) + (q.z - p.z) * (r.z - q.z); if (q.distanceTo(p) < .06 || same && dt < 0 && p.distanceTo(r) < 1.3) pts.splice(i, 1); else i++; }
    return pts;
  }
  /* SKELETON – plain boxes; the real set replaces this under the same API */
  function create(canvas, opts) {
    opts = opts || {}; const renderer = new T.WebGLRenderer({ canvas, antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .1, 200), on = {}, state = {}, group = {}; renderer.shadowMap.enabled = true; scene.background = new T.Color('#cfd3d2');
    const sun = new T.DirectionalLight('#fff', 2.2); sun.position.set(-4, 9, 9); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, far: 40 }); scene.add(sun, new T.HemisphereLight('#dfe8f0', '#a08060', 1.8));
    const box = (x, y, z, w, h, d, c, p) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: c })); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; (p || scene).add(m); return m; };
    box(0, -.3, .5, 30, .3, 8, '#8d8a80'); box(0, 0, -1.7, 7, Y0, 3.4, '#b06a4a'); box(0, 0, -3.5, 7.2, 6, .2, '#e8cf8a'); box(-3.6, 0, -1.7, .2, 6, 3.4, '#e2c67c'); box(3.6, 0, -1.7, .2, 6, 3.4, '#e2c67c'); box(-1.65, 3, -1.7, 3.7, .2, 3.4, '#cfc6b0'); box(2.28, 3, -1.7, 2.45, .2, 3.4, '#cfc6b0'); box(0, 5.8, -1.7, 7.2, .2, 3.4, '#cfc6b0'); box(1.05, 0, -2.2, .1, 5.8, 2.4, '#e2c67c');
    for (let i = 0; i < 13; i++) box(.62, Y0, -.98 - i * .154, .8, (i + 1) * .232, .154, '#a5552f'); box(-1.7, Y0, -3.1, 2, .95, .5, '#6b3a20'); box(-3.05, Y0, -2, .6, .44, 1.7, '#7a4526'); box(-.35, Y0, -2.45, .6, .44, .6, '#7a4526'); box(-.35, Y0, -1.6, .6, .44, .6, '#7a4526'); box(-1.7, Y0, -2, 1.1, .45, .6, '#7a4526'); box(2.6, Y0, -3.1, 1.75, .85, .55, '#c9c2b0'); box(-1.65, Y1, -3.05, 2.2, 1.15, .6, '#6b2a18'); box(2.5, Y1, -2.35, 1.9, .46, 1.3, '#9a6a4a'); box(.45, 0, 2.6, .26, 1.5, .26, '#d9b566'); box(1.95, 0, 2.6, .26, 1.5, .26, '#d9b566');
    const AT = { banhchung: 'bepcui', dao: 'cuakhach', bantho: 'bantho', nguqua: 'bantho', donbep: 'bep', gioche: 'bep', ongtao: 'banbep2', aomoi: 'tuao', ruaxe: 'xemay', cattoc: 'cattoc', veque: 'cong', giaothua: 'cung', hoavang: 'hoavang', tatnien: 'giuanha' };
    let i = 0; for (const id in Tet.CANH) { const s = SPOTS[AT[id] || 'cua'], g = group[id] = new T.Group(); g.visible = false; box(s[0] + ((i * 7) % 5 - 2) * .1, s[1], s[2], .2, .2, .2, new T.Color().setHSL((i++ * .13) % 1, .7, .5), g); scene.add(g); }
    const spots = {}; for (const k in SPOTS) { const s = SPOTS[k]; spots[k] = { pos: new T.Vector3(s[0], s[1], s[2]), yaw: s[3], room: s[4], sit: s[5], seat: s[6] }; }
    const inset = { top: 0, right: 0, bottom: 0, left: 0 }; let raf = 0, last = 0, t = 0, W = 1, H = 1; const emit = (e, ...a) => (on[e] || []).forEach(f => f(...a));
    const resize = () => { W = canvas.clientWidth || 390; H = canvas.clientHeight || 844; renderer.setSize(W, H, false); camera.aspect = W / H; const fw = W - inset.left - inset.right, fh = H - inset.top - inset.bottom, k = .325; camera.fov = 2 * Math.atan(k * H / fh) * 180 / PI; const d = Math.max(4.4 / k, 3.8 / (k * fw / fh)); camera.position.set(0, 4.4, d); camera.lookAt(0, 3.1, 0); camera.setViewOffset(W, H, (inset.right - inset.left) / 2, (inset.bottom - inset.top) / 2, W, H); };
    const step = dt => { t += dt; emit('tick', dt, t); renderer.render(scene, camera); }, loop = n => { raf = requestAnimationFrame(loop); const dt = Math.min(.05, (n - last) / 1000 || .016); last = n; step(dt); };
    const anchors = {}; resize();
    return { THREE: T, scene, camera, renderer, rooms: ROOMS, spots, walk, floorY, state, set(s) { for (const k in group) { state[k] = !!(s && s[k]); group[k].visible = state[k]; } }, play(id, o) { const v = !(o && o.on === false); state[id] = v; if (group[id]) group[id].visible = v; emit('play', id, v); return new Promise(r => setTimeout(r, 2500)); }, focus() { return Promise.resolve(); }, setHour() { }, setDay() { }, fireworks() { }, setInsets(o) { Object.assign(inset, o); resize(); }, on(e, f) { (on[e] = on[e] || []).push(f); return () => { on[e] = on[e].filter(x => x !== f); }; }, pop() { }, start() { if (!raf) raf = requestAnimationFrame(loop); }, pause() { cancelAnimationFrame(raf); raf = 0; }, resize, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }), setQuality() { }, snapshot: () => new Promise(r => { step(0); canvas.toBlob(r); }), dispose() { cancelAnimationFrame(raf); renderer.dispose(); }, advance(ms, n) { n = n || 1; for (let k = 0; k < n; k++) step(ms / n / 1000); }, material: o => new T.MeshLambertMaterial(Object.assign({ vertexColors: true }, o)), lit: m => m, anchor: n => anchors[n] || (anchors[n] = scene.add(new T.Object3D()) && new T.Object3D()) };
  }
  Tet.House = { create, ROOMS, SPOTS, walk, floorY };
})(typeof window !== 'undefined' ? window : globalThis);
