/* Hk.Ride – the traveller, the cat in the suitcase and thirteen silly ways to get around.
 *
 *   ride = Hk.Ride.create(map, sfx, {scale, bubbles:true, bubbleRoot, onSay, calm, auto})
 *   ride.place(id [, {mood, quiet}])            stand there, idle, looking at the camera
 *   ride.go(vehicleId, fromId, toId, {speed, onSay, say, quick, follow})  -> Promise<{skipped}>   never rejects
 *        say: false (silent) | 'text' (middle) | {board, mid, arrive}; missing ones come from the bank
 *   ride.legs([{by, from, to, say}], {speed, onLeg(i, leg), onSay}) -> Promise<{skipped}>
 *   ride.skip([all])   ride.stop()   ride.busy
 *   ride.say(text, ms) ride.emote(mood [, {ms, say:true|'text'}])   moods: vui met doi wow lanh so no chup
 *   ride.update(dt, t) – called by itself on map 'tick'; calling it yourself switches that off
 *   ride.object  Object3D to hand to map.follow()   ride.setNight(0..1)   ride.setInsets({top,right,bottom,left})
 *
 * Every rig is ONE SkinnedMesh: parts are authored in the space of their bone, so a pose is just a scene graph.
 * Poses are pure functions of time (only the dangling things are simulated). Forward is +z, left is +x, 1 unit = the traveller.
 */
(function (root) {
  'use strict';
  const Hk = root.Hk = root.Hk || {};
  let T = null;
  const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const bump = (a, b, v) => v <= a || v >= b ? 0 : sin(PI * (v - a) / (b - a));           // 0 → 1 → 0
  const plat = (a, b, c, d, v) => sm(a, b, v) * (1 - sm(c, d, v));                        // 0 → 1 … 1 → 0
  const back = k => { k = clamp(k, 0, 1) - 1; return 1 + 2.9 * k * k * k + 1.9 * k * k; }; // overshoot
  const ring = (x, f, d) => x <= 0 ? 0 : Math.exp(-x * d) * sin(x * f);                    // damped wobble after x = 0
  const wrap = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };

  /* ================================================================ geometry kit */
  const G = {};
  const memo = (k, f) => G[k] || (G[k] = f());
  const sph = (w, h) => (w = max(5, Math.round(w * 0.8)), h = max(4, Math.round(h * 0.8)), 0) || memo('s' + w + h, () => new T.SphereGeometry(1, w, h));
  const dome = (w, h, a) => memo('d' + w + h + a, () => new T.SphereGeometry(1, w, h, 0, TAU, 0, a));
  const cyl = (a, b, n, open) => memo('c' + a + ',' + b + ',' + n + !!open, () => new T.CylinderGeometry(a, b, 1, n, 1, !!open));
  const tor = (r, n, m, arc) => memo('t' + r + ',' + n + ',' + m + ',' + arc, () => new T.TorusGeometry(1, r, n, m, arc || TAU));
  const disc = (n, a) => memo('o' + n + ',' + a, () => new T.CircleGeometry(1, n, PI, a || TAU));
  const star = () => memo('star', () => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i & 1 ? 0.5 : 1, a = PI / 2 + i * PI / 5; s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } return new T.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }); });
  function rbox(w, h, d, r, q) {                                                         // rounded box, q = 1 chamfer-smooth, 2 rounder
    return memo('b' + [w, h, d, r, q], () => {
      const n = q === 2 ? 5 : 3, g = new T.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, m = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = min(r, H[0], H[1], H[2]);
      const st = n === 3 ? [-1, 1, 1, 1] : null, a = [0, 0, 0], o = [0, 0, 0];
      for (let i = 0; i < p.count; i++) {
        for (let k = 0; k < 3; k++) {
          const e = Math.round((p.getComponent(i, k) + 0.5) * n), s = e * 2 < n ? -1 : 1, f = s < 0 ? e : n - e;   // f = steps from the edge
          a[k] = s * (H[k] - (f === 0 ? 0 : n === 5 && f === 1 ? r * 0.42 : r)); o[k] = clamp(a[k], -(H[k] - r), H[k] - r);
        }
        let x = a[0] - o[0], y = a[1] - o[1], z = a[2] - o[2], l = Math.hypot(x, y, z);
        if (l > 1e-6) { x /= l; y /= l; z /= l; p.setXYZ(i, o[0] + x * r, o[1] + y * r, o[2] + z * r); m.setXYZ(i, x, y, z); } else p.setXYZ(i, a[0], a[1], a[2]);
      }
      return g;
    });
  }

  let U = 1;                                                                              // world size of the traveller
  const uni = { uNight: { value: 0 }, uFloor: { value: 0 } };
  let MAT, GLASS, GHOST;
  function patch(m, ghost) {
    m.onBeforeCompile = s => {
      s.uniforms.uNight = uni.uNight;
      if (ghost) { // seen through houses and hills: same toy, pulled towards the camera in depth only, fine screen-door, never below the ground
        s.uniforms.uFloor = uni.uFloor; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy;').replace('#include <project_vertex>', '#include <project_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y; vec4 gp = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + 16.0, mvPosition.z * 0.35), 1.0); gl_Position.z = gp.z / gp.w * gl_Position.w;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWy; uniform float uFloor;').replace('#include <clipping_planes_fragment>', 'if (vWy < uFloor || mod(floor(gl_FragCoord.x) + 3.0 * floor(gl_FragCoord.y), 7.0) < 0.5) discard;');
      }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uNight;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float rim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
          totalEmissiveRadiance += diffuseColor.rgb * (vGlow * mix(0.12, 0.95, uNight) + 0.05 + 0.27 * uNight) + vec3(0.9, 0.95, 1.0) * rim * mix(0.10, 0.16, uNight);`);
    };
    return m;
  }
  function mats() {
    if (MAT) return;
    MAT = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 }));
    GHOST = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 }), 1); GHOST.customProgramCacheKey = () => 'hk-ghost'; MAT.customProgramCacheKey = () => 'hk-toy';
    GLASS = patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.11, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }));
  }

  function puffMat() { const m = new T.MeshLambertMaterial(); m.onBeforeCompile = s => { s.uniforms.uNight = uni.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 0.3 * uNight);'); }; return m; }

  class Rig {
    constructor() { this.bones = []; this.parts = [[], []]; this.b = {}; this.root = this.bone(null, 0, 0, 0); }
    bone(parent, x, y, z, name) {
      const b = new T.Bone(); b.i = this.bones.length; b.rx = x; b.ry = y; b.rz = z; b.position.set(x, y, z); b.rotation.order = 'YXZ'; this.bones.push(b);
      if (parent) parent.add(b); if (name) this.b[name] = b; return b;
    }
    // o: r [rx,ry,rz], s scale (number | [x,y,z]), g glow, glass
    add(b, geo, col, x, y, z, s, r, g, glass) { this.parts[glass ? 1 : 0].push({ b, geo, col, x, y, z, s: typeof s === 'number' ? [s, s, s] : s || [1, 1, 1], r, g: g || 0 }); return this; }
    mesh(parts, mat) {
      let nv = 0, ni = 0; for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), B = new Uint16Array(nv * 4), W = new Float32Array(nv * 4), L = new Float32Array(nv), I = new Uint32Array(ni);
      const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), t = new T.Vector3(), c = new T.Color(), nm = new T.Matrix3(); let a = 0, j = 0;
      for (const p of parts) {
        const gp = p.geo.attributes.position, gn = p.geo.attributes.normal, r = p.r || [0, 0, 0];
        m.compose(t.set(p.x, p.y, p.z), q.setFromEuler(e.set(r[0], r[1], r[2], 'YXZ')), v.set(p.s[0], p.s[1], p.s[2])); nm.getNormalMatrix(m); c.set(p.col);
        for (let i = 0; i < gp.count; i++) {
          v.fromBufferAttribute(gp, i).applyMatrix4(m).toArray(P, (a + i) * 3); v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize().toArray(N, (a + i) * 3);
          const k = p.g ? 1 : 0.86 + 0.14 * v.y; C[(a + i) * 3] = c.r * k; C[(a + i) * 3 + 1] = c.g * k; C[(a + i) * 3 + 2] = c.b * k; B[(a + i) * 4] = p.b.i; W[(a + i) * 4] = 1; L[a + i] = p.g;
        }
        const flip = p.s[0] * p.s[1] * p.s[2] < 0, ix = p.geo.index, n = ix ? ix.count : gp.count;
        for (let i = 0; i < n; i++) { const o = flip ? i - i % 3 + 2 - i % 3 : i; I[j++] = a + (ix ? ix.getX(o) : o); }
        a += gp.count;
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
      g.setAttribute('skinIndex', new T.BufferAttribute(B, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); g.setAttribute('glow', new T.BufferAttribute(L, 1)); g.setIndex(new T.BufferAttribute(I, 1));
      const s = new T.SkinnedMesh(g, mat); s.frustumCulled = false; s.bind(this.skel, new T.Matrix4()); return s;
    }
    build() {
      this.skel = new T.Skeleton(this.bones, this.bones.map(() => new T.Matrix4())); this.group = new T.Group(); this.group.rotation.order = 'YXZ'; this.group.add(this.root);
      this.wheels = Object.keys(this.b).filter(k => k[0] === 'w' && k.charCodeAt(1) < 65).map(k => this.b[k]); this.meshes = []; const A = this.mesh(this.parts[0], MAT); this.meshes.push(A); this.group.add(A); const Z = new T.SkinnedMesh(A.geometry, GHOST); Z.frustumCulled = false; Z.bind(this.skel, new T.Matrix4()); this.ghost = Z; this.group.add(Z);
      if (this.parts[1].length) { const B = this.mesh(this.parts[1], GLASS); B.renderOrder = 3; this.meshes.push(B); this.group.add(B); }
      this.meshes.push(this.ghost); this.tris = this.meshes.reduce((n, m) => n + m.geometry.index.count / 3, 0); this.parts = null; return this;
    }
    rest() { const B = this.bones; for (let i = 0; i < B.length; i++) { const b = B[i]; b.position.set(b.rx, b.ry, b.rz); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); } }
    dispose() { this.meshes.forEach(m => m.geometry.dispose()); this.skel.dispose(); if (this.group.parent) this.group.parent.remove(this.group); }
  }
  const show = (b, k) => b.scale.setScalar(k > 0.001 ? k : 0.0001);

  /* ================================================================ the traveller and the cat */
  const C = { skin: '#ffcfa3', skin2: '#f4b185', hair: '#221c22', shirt: '#e8322c', short: '#2f5fb8', hat: '#ffc933', hat2: '#f29a1f', pack: '#1fa38a', pack2: '#14786a', pocket: '#ff8a3c', ink: '#2a1a1e', white: '#fffaf0', pink: '#ff8c9b', cat: '#f7963b', cat2: '#fff3df', bag: '#8a5be0', bag2: '#6a3fc0', sky: '#8fd4f5' };
  const MOUTHS = ['smile', 'flat', 'o', 'teeth', 'tiny', 'wave'];
  function buildTraveller() {
    const R = new Rig(), b = R.b, hip = R.bone(R.root, 0, 0.2, 0, 'hip');
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const l = R.bone(hip, 0.078 * s, 0.02, 0, 'leg' + n);
      R.add(l, cyl(0.075, 0.088, 10), C.short, 0, -0.035, 0, [1, 0.11, 1]).add(l, cyl(0.043, 0.04, 8), C.skin, 0, -0.12, 0, [1, 0.13, 1]);
      const f = R.bone(l, 0, -0.18, 0, 'foot' + n);
      R.add(f, sph(9, 7), C.skin, 0, -0.005, 0.025, [0.045, 0.028, 0.068]);
      const sh = R.bone(f, 0, -0.026, 0.028, 'flip' + n);
      R.add(sh, rbox(0.105, 0.026, 0.185, 0.013), '#23b5d3', 0, 0, 0).add(sh, tor(0.2, 5, 8, PI), '#ffe14d', 0, 0.006, 0.02, [0.046, 0.042, 0.04]);
    }
    const body = R.bone(hip, 0, 0, 0, 'body');
    R.add(body, sph(14, 8), C.short, 0, 0.02, 0, [0.142, 0.075, 0.12]).add(body, sph(16, 12), C.shirt, 0, 0.14, 0, [0.152, 0.155, 0.13]);
    const belly = R.bone(body, 0, 0.115, 0.03, 'belly'); R.add(belly, sph(14, 10), C.shirt, 0, 0, 0, [0.135, 0.11, 0.112]);
    R.add(body, tor(0.42, 8, 16, PI * 1.6), C.sky, 0, 0.285, 0.0, [0.105, 0.105, 0.09], [PI / 2, 0, 0]);                       // neck pillow (opening re-aimed below)
    const cam = R.bone(body, 0, 0.12, 0.155, 'cam');
    R.add(cam, rbox(0.12, 0.078, 0.05, 0.014), '#2c2f3a', 0, 0, 0).add(cam, cyl(1, 1, 12), '#4a4f60', 0.004, -0.002, 0.035, [0.031, 0.034, 0.031], [PI / 2, 0, 0]).add(cam, sph(8, 6), '#9fe3ff', 0.004, -0.002, 0.05, [0.02, 0.02, 0.008]).add(cam, rbox(0.03, 0.018, 0.03, 0.005), '#ff5a4d', -0.036, 0.045, 0);
    // backpack
    const pk = R.bone(body, 0, 0.15, -0.115, 'pack');
    R.add(pk, rbox(0.42, 0.44, 0.22, 0.09, 2), C.pack, 0, 0.03, -0.085).add(pk, rbox(0.3, 0.18, 0.1, 0.045), C.pocket, 0, -0.05, -0.2).add(pk, rbox(0.4, 0.05, 0.228, 0.025), C.pack2, 0, 0.14, -0.088).add(pk, rbox(0.05, 0.07, 0.03, 0.01), C.hat, 0, 0.11, -0.205);
    for (const s of [1, -1]) R.add(body, tor(0.17, 5, 9, PI), C.pack2, 0.092 * s, 0.17, -0.012, [0.12, 0.105, 0.14], [0, PI / 2, -PI / 2 + PI / 2]);
    const pil = R.bone(pk, 0, 0.33, -0.085, 'pillow'); R.add(pil, cyl(0.088, 0.088, 14), '#fff4e2', 0, 0, 0, [1, 0.6, 1], [0, 0, PI / 2]);
    for (const s of [1, -1]) R.add(pil, sph(12, 6), '#ff9fb8', 0.3 * s, 0, 0, [0.03, 0.088, 0.088]).add(pil, sph(8, 5), '#fff4e2', 0.322 * s, 0, 0, [0.014, 0.04, 0.04]); for (const x of [-0.21, 0.21]) R.add(pil, cyl(0.093, 0.093, 14), '#ff9fb8', x, 0, 0, [1, 0.05, 1], [0, 0, PI / 2]); for (const x of [-0.1, 0.1]) R.add(pil, cyl(0.094, 0.094, 14), C.pack2, x, 0, 0, [1, 0.03, 1], [0, 0, PI / 2]);
    for (const [s, n, col] of [[1, 'cupL', '#ff5d3a'], [-1, 'cupR', '#3fae4a']]) {
      const c = R.bone(pk, 0.235 * s, 0.05, -0.08, n); R.add(c, cyl(0.005, 0.005, 4), '#fff', 0, -0.03, 0, [1, 0.07, 1]).add(c, cyl(0.058, 0.043, 11), '#fffdf5', 0, -0.115, 0, [1, 0.105, 1]).add(c, cyl(0.0565, 0.05, 11, true), col, 0, -0.115, 0, [1, 0.05, 1]).add(c, cyl(0.06, 0.06, 11), '#ffd873', 0, -0.06, 0, [1, 0.012, 1]);
    }
    // arms
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const a = R.bone(body, 0.135 * s, 0.225, 0.0, 'arm' + n); R.add(a, sph(9, 7), C.shirt, 0.008 * s, -0.022, 0, [0.056, 0.066, 0.058]).add(a, cyl(0.034, 0.032, 8), C.skin, 0.012 * s, -0.115, 0, [1, 0.13, 1]).add(a, sph(8, 6), C.skin, 0.012 * s, -0.19, 0, [0.043, 0.045, 0.043]);
      const h = R.bone(a, 0.012 * s, -0.2, 0, 'hand' + n);
      if (s < 0) { const st = R.bone(h, 0, 0, 0, 'stick'); R.add(st, cyl(0.011, 0.011, 6), '#e9edf5', 0, -0.13, 0, [1, 0.3, 1]).add(st, cyl(0.018, 0.018, 7), '#ff5a8a', 0, 0.0, 0, [1, 0.09, 1]).add(st, rbox(0.16, 0.09, 0.016, 0.007), '#23252f', 0, -0.31, 0).add(st, rbox(0.14, 0.074, 0.004, 0.002), '#a8ecff', 0, -0.31, 0.009, 1, null, 0.7).add(st, rbox(0.14, 0.074, 0.004, 0.002), '#ff9ab5', 0, -0.31, -0.009); }
      else { const nd = R.bone(h, 0, -0.03, 0.06, 'noodle'); R.add(nd, cyl(0.1, 0.074, 12), '#fffdf5', 0, 0, 0, [1, 0.17, 1]).add(nd, cyl(0.0985, 0.087, 12, true), '#ff5d3a', 0, 0, 0, [1, 0.08, 1]).add(nd, sph(9, 5), '#ffd873', 0, 0.085, 0, [0.09, 0.035, 0.09]).add(nd, cyl(1, 1, 5), '#a8693a', 0.02, 0.17, 0, [0.01, 0.22, 0.01], [0.3, 0, 0.3]).add(nd, cyl(1, 1, 5), '#a8693a', 0.05, 0.17, 0.02, [0.01, 0.22, 0.01], [0.3, 0, 0.42]); const ph = R.bone(h, 0, -0.03, 0.02, 'phone'); R.add(ph, rbox(0.075, 0.13, 0.014, 0.006), '#23252f', 0, 0, 0).add(ph, rbox(0.063, 0.112, 0.004, 0.002), '#a8ecff', 0, 0, -0.008, 1, null, 0.8); const v = R.bone(h, 0, 0, 0, 'vee'); for (const k of [-1, 1]) R.add(v, cyl(0.011, 0.012, 5), C.skin, 0.02 * k, -0.045, 0, [1, 0.075, 1], [0, 0, 0.3 * k]); }
    }
    // head
    const hd = R.bone(body, 0, 0.29, 0.0, 'head');
    R.add(hd, sph(20, 15), C.skin, 0, 0.185, 0, [0.225, 0.2, 0.205]).add(hd, sph(18, 12), C.hair, 0, 0.215, -0.028, [0.236, 0.2, 0.202]);
    for (const s of [1, -1]) R.add(hd, sph(7, 6), C.skin2, 0.222 * s, 0.165, 0.015, [0.028, 0.046, 0.034]).add(hd, sph(8, 6), C.hair, 0.185 * s, 0.24, 0.085, [0.05, 0.07, 0.06]);
    for (const [x, r] of [[-0.09, 0.35], [-0.03, 0.1], [0.035, -0.15], [0.1, -0.4]]) R.add(hd, sph(7, 6), C.hair, x, 0.285, 0.152, [0.045, 0.05, 0.03], [-0.5, 0, r]);
    R.add(hd, sph(7, 6), C.skin2, 0, 0.145, 0.207, [0.022, 0.017, 0.016]);
    const ck = R.bone(hd, 0, 0.115, 0.17, 'cheeks'); for (const s of [1, -1]) R.add(ck, sph(9, 6), C.pink, 0.128 * s, 0, -0.018, [0.036, 0.024, 0.02], [0, 0.6 * s, 0]);
    const cold = R.bone(hd, 0, 0.115, 0.17, 'blue'); for (const s of [1, -1]) R.add(cold, sph(9, 6), '#79c4ff', 0.128 * s, 0, -0.018, [0.04, 0.028, 0.022], [0, 0.6 * s, 0]);
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
      const X = 0.083 * s, e = R.bone(hd, X, 0.182, 0.186, 'eye' + n); R.add(e, sph(11, 8), C.ink, 0, 0, 0, [0.03, 0.044, 0.016], [0, 0.3 * s, 0]).add(e, sph(7, 5), '#fff', 0.01, 0.017, 0.013, [0.011, 0.013, 0.006]).add(e, sph(5, 4), '#fff', -0.01, -0.016, 0.013, [0.006, 0.007, 0.004]);
      const w = R.bone(hd, X, 0.19, 0.178, 'big' + n); R.add(w, sph(12, 9), '#fff', 0, 0, 0, [0.064, 0.074, 0.03], [0, 0.3 * s, 0]); const p = R.bone(w, 0, 0, 0.026, 'pup' + n); R.add(p, sph(9, 7), C.ink, 0, 0, 0, [0.022, 0.026, 0.011]).add(p, sph(5, 4), '#fff', 0.007, 0.009, 0.009, [0.007, 0.008, 0.004]);
      const st = R.bone(hd, X, 0.19, 0.196, 'star' + n); R.add(st, sph(12, 8), C.ink, 0, 0, -0.012, [0.064, 0.066, 0.02], [0, 0.3 * s, 0]).add(st, star(), '#ffe04a', 0.004 * s, 0, 0.004, [0.078, 0.078, 0.03], [0, 0.3 * s, 0], 0.6);
      const c = R.bone(hd, X, 0.175, 0.194, 'arc' + n); R.add(c, tor(0.24, 5, 9, PI), C.ink, 0, 0, 0, [0.033, 0.03, 0.03], [0, 0.3 * s, 0]);
      const l = R.bone(hd, X, 0.2, 0.186, 'lid' + n); R.add(l, sph(10, 7), C.skin2, 0, 0, 0, [0.043, 0.032, 0.021], [0, 0.3 * s, 0]);
      const br = R.bone(hd, X, 0.247, 0.183, 'brow' + n); R.add(br, rbox(0.066, 0.017, 0.018, 0.008), C.hair, 0, 0, 0, 1, [0, 0.3 * s, 0]);
    }
    const mz = 0.2, my = 0.092, M = n => R.bone(hd, 0, my, mz, n), dk = '#7a1f28', tg = '#ff7d85';
    let m = M('smile'); R.add(m, disc(14, PI), dk, 0, 0.014, 0, [0.058, 0.056, 1]).add(m, disc(10, TAU), tg, 0, -0.02, 0.003, [0.028, 0.018, 1]).add(m, rbox(0.1, 0.014, 0.008, 0.003), '#fff', 0, 0.008, 0.002);
    m = M('flat'); R.add(m, sph(12, 6), dk, 0, 0.0, -0.002, [0.05, 0.022, 0.008]).add(m, sph(9, 7), tg, 0.012, -0.024, 0.004, [0.025, 0.036, 0.012]);
    m = M('o'); R.add(m, sph(12, 8), dk, 0, -0.004, -0.004, [0.036, 0.046, 0.01]).add(m, sph(8, 6), tg, 0, -0.028, 0.002, [0.021, 0.015, 0.006]);
    m = M('teeth'); R.add(m, rbox(0.115, 0.05, 0.014, 0.012), dk, 0, 0, 0); for (let i = 0; i < 4; i++) for (const y of [-0.0105, 0.0105]) R.add(m, rbox(0.021, 0.017, 0.012, 0.004), '#fff', -0.036 + i * 0.024, y, 0.004);
    m = M('tiny'); R.add(m, tor(0.3, 5, 8, PI), dk, 0, 0.008, 0, [0.02, 0.018, 0.02], [0, 0, PI]);
    m = M('wave'); for (let i = 0; i < 4; i++) R.add(m, tor(0.3, 5, 6, PI), dk, -0.039 + i * 0.026, 0, 0, [0.0155, 0.017, 0.02], [0, 0, i & 1 ? PI : 0]);
    const dr = R.bone(hd, 0.03, 0.082, 0.205, 'drool'); R.add(dr, sph(8, 6), '#9be1ff', 0, -0.03, 0, [0.013, 0.036, 0.011]).add(dr, sph(8, 6), '#c9f1ff', 0, -0.062, 0, [0.02, 0.022, 0.016]);
    const sw = R.bone(hd, -0.19, 0.3, 0.13, 'sweat'); R.add(sw, sph(8, 6), '#7fd6ff', 0, 0, 0, [0.026, 0.032, 0.02]).add(sw, cyl(0.001, 0.02, 7), '#7fd6ff', 0, 0.036, 0, [1, 0.04, 0.8]);
    const ht = R.bone(hd, 0, 0.305, -0.012, 'hat'); ht.rrx = -0.1;
    R.add(ht, cyl(0.2, 0.272, 20, true), C.hat, 0, 0.012, 0, [1, 0.065, 1]).add(ht, cyl(0.266, 0.2, 20, true), C.hat2, 0, 0.007, 0, [1, -0.065, 1]).add(ht, cyl(0.165, 0.203, 20), C.hat, 0, 0.1, 0, [1, 0.13, 1]).add(ht, cyl(0.2055, 0.209, 20, true), '#ff6f4e', 0, 0.056, 0, [1, 0.034, 1]);
    // suitcase + cat
    const cs = R.bone(R.root, 0.36, 0, -0.12, 'case');
    R.add(cs, rbox(0.3, 0.32, 0.2, 0.05, 2), C.bag, 0, 0.21, 0); for (const y of [0.13, 0.21, 0.29]) R.add(cs, rbox(0.306, 0.022, 0.206, 0.01), C.bag2, 0, y, 0);
    for (const x of [-0.1, 0.1]) for (const z of [-0.06, 0.06]) R.add(cs, cyl(1, 1, 8), '#2c2f3a', x, 0.03, z, [0.03, 0.025, 0.03], [0, 0, PI / 2]);
    R.add(cs, star(), '#ffe14d', -0.07, 0.25, 0.1, [0.035, 0.035, 0.02]).add(cs, disc(12, TAU), '#ff8cb0', 0.07, 0.17, 0.106, 0.035);
    const lid = R.bone(cs, 0, 0.37, -0.09, 'lid'); R.add(lid, rbox(0.3, 0.05, 0.2, 0.022), C.bag, 0, 0.012, 0.09).add(lid, tor(0.2, 5, 8, PI), '#e9edf5', 0, 0.03, 0.09, [0.05, 0.05, 0.05]);
    const ct = R.bone(cs, 0, 0.33, 0.01, 'cat'); R.add(ct, sph(14, 10), C.cat, 0, 0.09, 0, [0.125, 0.105, 0.105]).add(ct, sph(10, 7), C.cat, 0, -0.03, 0, [0.09, 0.1, 0.08]).add(ct, sph(10, 7), C.cat2, 0, 0.062, 0.07, [0.055, 0.04, 0.045]).add(ct, sph(6, 5), C.pink, 0, 0.082, 0.114, [0.013, 0.009, 0.008]);
    for (const s of [1, -1]) { R.add(ct, cyl(0.002, 0.045, 4), C.cat, 0.078 * s, 0.195, -0.005, [1, 0.085, 0.6], [0, 0, -0.25 * s]).add(ct, cyl(0.002, 0.026, 4), C.pink, 0.077 * s, 0.186, 0.012, [1, 0.055, 0.5], [0, 0, -0.25 * s]).add(ct, sph(8, 6), C.cat2, 0.075 * s, 0.045, 0.1, [0.03, 0.022, 0.03]); R.add(ct, rbox(0.012, 0.035, 0.05, 0.005), '#d9721f', 0.035 * s, 0.187, 0.02); }
    const ce = R.bone(ct, 0, 0.108, 0.094, 'catEye'); for (const s of [1, -1]) R.add(ce, sph(8, 6), C.ink, 0.048 * s, 0, -0.004, [0.017, 0.022, 0.009]).add(ce, sph(5, 4), '#fff', 0.048 * s + 0.005, 0.008, 0.004, [0.006, 0.007, 0.004]);
    // fish the pillow opening to the front: turn that torus part so its gap looks at +z
    const np = R.parts[0].find(p => p.col === C.sky && p.b === body); np.r = [PI / 2, 0, 0]; np.geo = memo('neck', () => { const g = np.geo.clone(); g.rotateZ(PI / 2 + PI * 0.2); return g; });
    return R.build();
  }

  /* moods: eyes, mouth, brow lift + tilt (inner up +), pupils */
  const MOODS = {
    vui: { e: 'eye', m: 'smile', by: 0.008, bt: -0.1, ck: 1 }, met: { e: 'eye', m: 'flat', by: -0.004, bt: 0.45, lid: 1, sweat: 1, ck: 0.6 }, doi: { e: 'eye', m: 'o', by: 0.014, bt: 0.4, drool: 1, es: 1.28, ck: 1 },
    wow: { e: 'star', m: 'o', by: 0.04, bt: 0, ck: 1.2, ms: 1.35 }, lanh: { e: 'arc', m: 'teeth', by: 0.0, bt: 0.45, blue: 1, flipArc: 1 }, so: { e: 'big', m: 'teeth', by: 0.05, bt: 0.5, ck: 0.01, sweat: 1, ms: 1.12 },
    no: { e: 'arc', m: 'tiny', by: 0.0, bt: 0.15, ck: 1.7, ms: 1.3 }, chup: { e: 'wink', m: 'smile', by: 0.01, bt: -0.1, ck: 1.2, ms: 1.1 }, thuong: { e: 'eye', m: 'tiny', by: 0, bt: 0, ck: 1, ms: 1.2 }, uot: { e: 'big', m: 'wave', by: 0.03, bt: 0.45, ck: 0.8 }
  };

  /* the pose sheet every script writes into; reset each frame */
  const S = {};
  function neutral() {
    S.x = S.y = S.z = S.pitch = S.yaw = S.roll = 0; S.q = 1; S.walk = 0; S.stride = 0; S.legs = 1; S.sit = 0;
    S.aLx = S.aRx = 0; S.aLz = S.aRz = 0.28; S.hx = S.hy = S.hz = 0; S.lean = 0; S.belly = 1; S.hat = 0; S.hatR = 0; S.hatX = 0; S.shiver = 0; S.phone = 0; S.noodle = 0; S.stick = 0; S.vee = 0; S.cam = 0; S.flipL = 1; S.flipR = 1; S.cup = 1;
    S.mood = null; S.cam3 = 0; S.look = 0.6; S.cs = 1; S.cx = 0.36; S.cy = 0; S.cz = -0.12; S.cr = 0; S.cp = 0; S.cw = 0; S.cat = 0.25; S.lid = 0; S.tongue = 0; S.sc = 1; S.pk = 1; S.lx = S.ly = 0;
  }

  /* ================================================================ vehicles
   * def: seat [x,y,z,scale], dur (s on the way), prof(u) progress, build(R), anim(o). o: {u,t,dt,s,k curvature,slope,b bones,L length in units, hit(u)} ; fx = particles */
  const INK = '#2a2430';
  function face(R, p, y, z, s, o) {                                                        // two friendly eyes, lids by scaling
    o = o || {}; const dx = (o.dx || 0.13), e = R.bone(p, 0, y, z, 'eyes');
    for (const k of [1, -1]) { if (o.white) R.add(e, sph(10, 8), '#fff', dx * k, 0, 0, [0.09 * s, 0.1 * s, 0.03]); R.add(e, sph(10, 8), INK, dx * k, 0, 0.022, [0.048 * s, 0.066 * s, 0.02]).add(e, sph(6, 5), '#fff', dx * k + 0.016 * s, 0.024 * s, 0.038, [0.017 * s, 0.02 * s, 0.008]); }
    if (o.cheek !== 0) for (const k of [1, -1]) R.add(p, sph(8, 6), C.pink, (dx + 0.12 * s) * k, y - 0.085 * s, z - 0.004, [0.045 * s, 0.028 * s, 0.016]);
    const m = R.bone(p, 0, y - 0.1 * s, z + 0.012, 'mouth'); R.add(m, disc(12, PI), '#7a1f28', 0, 0.02 * s, 0.012, [0.055 * s, 0.05 * s, 1]).add(m, disc(8, TAU), '#ff7d85', 0, -0.006 * s, 0.014, [0.026 * s, 0.015 * s, 1]);
    return e;
  }
  const blinkY = t => { const k = (t * 0.37 + 0.2) % 1; return k > 0.955 ? 0.12 : 1; };
  function wheel(R, p, x, y, z, r, w, col, name) { const b = R.bone(p, x, y, z, name); R.add(b, cyl(1, 1, 14), '#2b2a33', 0, 0, 0, [r, w, r], [0, 0, PI / 2]).add(b, cyl(1, 1, 10), col || '#d9dde6', 0, 0, 0, [r * 0.55, w * 1.12, r * 0.55], [0, 0, PI / 2]); R.add(b, rbox(w * 1.2, r * 0.22, r * 0.8, 0.004), '#8f96a6', 0, 0, 0); return b; }
  const TOPS = ['#ff8a3c', '#3fa7e0', '#ffd23f', '#a56be0', '#ff7aa8', '#4cc27a'], HAIRS = ['#2b2026', '#5b3a2a', '#c9c6cf', '#33304a'];
  // a peg passenger; hang = origin at the hands (arms up), otherwise origin at the seat
  function peg(R, p, x, y, z, i, hang, sc) {
    const s = sc || 1, b = R.bone(p, x, y, z), o = hang ? -0.62 * s : 0, top = TOPS[i % 6], A = (g, c, X, Y, Z, k, r) => R.add(b, g, c, X * s, o + Y * s, Z * s, [k[0] * s, k[1] * s, k[2] * s], r);
    A(cyl(0.75, 1, 9), top, 0, 0.14, 0, [0.1, 0.26, 0.1]); A(sph(11, 8), C.skin, 0, 0.36, 0, [0.12, 0.115, 0.115]); A(sph(10, 6), HAIRS[i % 4], 0, 0.385, -0.022, [0.127, 0.112, 0.112]);
    for (const k of [1, -1]) { A(sph(6, 5), INK, 0.045 * k, 0.365, 0.105, [0.016, 0.022, 0.012]); if (hang) A(cyl(1, 1, 6), C.skin, 0.075 * k, 0.45, 0, [0.024, 0.34, 0.024], [0, 0, -0.16 * k + 0.0]); else A(sph(6, 5), top, 0.095 * k, 0.2, 0.02, [0.035, 0.07, 0.04]); if (hang) A(cyl(1, 1, 6), '#3a4a7a', 0.045 * k, -0.04, 0, [0.035, 0.16, 0.035]); }
    A(sph(7, 5), '#7a1f28', 0, 0.318, 0.106, hang ? [0.026, 0.032, 0.01] : [0.024, 0.01, 0.01]);
    return b;
  }
  const CN = ['c0', 'c1', 'c2'], PN = ['p0', 'p1', 'p2'], LN = ['l0', 'l1', 'l2', 'l3', 'l4'], SN = ['s0', 's1', 's2', 's3', 's4', 's5', 's6'], WK = ['wkL', 'wkR'];            // no string building per frame
  const V = {
    /* ---------------------------------------------------------------- jet with propellers on its cheeks */
    maybay: {
      seat: [0, 0.68, 0.02, 0.8], dur: 3.7, size: 1, shadow: 0.75, air: 1, loop: 'maybay', span: 17, midAt: 0.5, prof: u => sm(-0.12, 1.04, u) * 1.02 - 0.012,
      build(R) {
        const B = R.bone(R.root, 0, 0.5, 0, 'body'), W = '#fdfcf7', bl = '#36a9e8', or = '#ff9a2e';
        R.add(B, sph(22, 16), W, 0, 0, 0, [0.4, 0.4, 0.95]).add(B, sph(20, 12), bl, 0, -0.045, -0.02, [0.392, 0.372, 0.95]).add(B, tor(0.09, 6, 20), or, 0, 0.0, -0.3, [0.39, 0.39, 0.5]);
        R.add(B, tor(0.16, 6, 18), '#ff6f4e', 0, 0.36, 0.0, [0.21, 0.24, 0.24], [PI / 2, 0, 0]).add(B, cyl(1, 1, 16), '#5b3a34', 0, 0.35, 0.0, [0.2, 0.05, 0.23]);
        for (let i = 0; i < 4; i++) for (const s of [1, -1]) R.add(B, sph(8, 6), '#ffe9a3', 0.372 * s * (1 - 0.02 * i * i), 0.09, 0.02 - i * 0.17 + 0.16, [0.03, 0.05, 0.05], null, 1);
        const wing = memo('wing', () => { const g = rbox(1, 0.08, 0.5, 0.04).clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getX(i) + 0.5; p.setZ(i, p.getZ(i) * (1 - 0.45 * k) - 0.26 * k); p.setY(i, p.getY(i) + 0.1 * k); } g.computeVertexNormals(); return g; });
        for (const [s, n] of [[1, 'wL'], [-1, 'wR']]) {
          const w = R.bone(B, 0.32 * s, -0.08, 0.05, n); R.add(w, wing, or, 0.45 * s, 0, 0, [s, 1, 1]).add(w, sph(8, 6), s > 0 ? '#ff4d4d' : '#4dff88', 0.95 * s, 0.1, -0.26, 0.045, null, 1);
          const c = R.bone(B, 0.34 * s, -0.09, 0.56, s > 0 ? 'ckL' : 'ckR'); R.add(c, sph(14, 10), '#ff9fb0', 0, 0, 0, [0.17, 0.165, 0.18]).add(c, sph(8, 6), or, 0, 0, 0.19, [0.045, 0.045, 0.06]);
          const p = R.bone(c, 0, 0, 0.2, s > 0 ? 'prL' : 'prR'); for (let i = 0; i < 3; i++) R.add(p, sph(8, 6), '#4a5570', sin(i * TAU / 3) * 0.13, cos(i * TAU / 3) * 0.13, 0, [0.036, 0.13, 0.014], [0, 0, -i * TAU / 3]);
          const t = R.bone(B, 0.12 * s, 0.05, -0.82, n + 't'); R.add(t, wing, or, 0.2 * s, 0, 0, [0.42 * s, 0.7, 0.5]);
        }
        R.add(B, rbox(0.07, 0.46, 0.34, 0.035), or, 0, 0.32, -0.84, 1, [-0.45, 0, 0]).add(B, sph(9, 7), '#fff', 0, 0.42, -0.9, [0.045, 0.075, 0.075]);
        face(R, B, 0.12, 0.83, 1.35, { dx: 0.14, white: 1, cheek: 0 });
        for (const x of [-0.17, 0.17]) wheel(R, B, x, -0.42, -0.02, 0.1, 0.07); wheel(R, B, 0, -0.4, 0.5, 0.085, 0.06);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, in1 = bump(0, 0.13, u), sn = bump(0.44, 0.545, u), blow = plat(0.545, 0.56, 0.6, 0.68, u), roll = sm(0.17, 0.4, u) * TAU;
        const cheek = 1 + 0.5 * in1 + 0.62 * sm(0.44, 0.54, u) * (1 - sm(0.545, 0.56, u)); show(b.ckL, cheek); show(b.ckR, cheek);
        b.prL.rotation.z = t * 26; b.prR.rotation.z = -t * 26; b.body.rotation.z = roll + 0.05 * sin(t * 5); b.body.scale.set(1 - 0.1 * blow + 0.09 * sn, 1 - 0.1 * blow + 0.09 * sn, 1 + 0.22 * blow - 0.12 * sn); b.body.rotation.x = -0.28 * sn + 0.2 * blow;
        b.wL.rotation.z = 0.12 * sin(t * 9) + 0.2 * in1; b.wR.rotation.z = -b.wL.rotation.z; b.eyes.scale.y = sn > 0.35 || blow > 0.5 ? 0.12 : blinkY(t); b.mouth.scale.setScalar(1 + blow * 1.3 - sn * 0.6);
        S.aLz = S.aRz = 1.25 + 0.5 * sin(t * 13); S.aLx = S.aRx = 0.4; S.mood = roll > 0.6 && roll < 6.1 ? 'so' : u > 0.5 && u < 0.72 ? 'wow' : 'vui'; S.hat = 0.1 * (1 + sin(t * 17)) + 1.1 * plat(0.2, 0.25, 0.36, 0.44, u); S.hatR = roll * 2; S.cs = 0;
        if (o.hit(0.55)) { o.sfx('sneeze'); for (let i = 0; i < 9; i++) o.puff(0, 0.42, 1.1, '#ffffff', 0.17, 0.75, (o.r() - 0.5) * 1.4, (o.r() - 0.5) * 1.1, 2.6); } if (o.hit(0.18)) o.sfx('whoosh');
        if (o.every(0.09)) { o.puff(0.95, 0.52, -0.3, '#ffffff', 0.06, 0.6, 0, 0, -0.4); o.puff(-0.95, 0.52, -0.3, '#ffffff', 0.06, 0.6, 0, 0, -0.4); }
      },
      land(k, b, t) { const h = abs(sin(k * PI * 2.5)) * (1 - k) * 0.5; b.body.position.y += h; b.body.scale.y = 1 - 0.25 * bump(0, 0.16, k); b.body.scale.x = 1 + 0.14 * bump(0, 0.16, k); b.prL.rotation.z = t * 26 * (1 - k); }
    },
    /* ---------------------------------------------------------------- metro mole */
    mtr: {
      seat: [0, 0.6, -0.02, 0.74], dur: 3.6, shadow: 0.55, loop: 'mtr', span: 12, cars: 3, gap: 1.02, prof: u => sm(-0.05, 1.05, u) * 1.02 - 0.01,
      build(R) {
        for (let i = 0; i < 3; i++) {
          const c = R.bone(R.root, 0, 0, -1.02 * i, 'c' + i), Y = 0.36; R.add(c, rbox(0.6, 0.56, 0.96, 0.13, 2), '#e9eef4', 0, Y, 0).add(c, rbox(0.612, 0.1, 0.962, 0.04), '#e5433a', 0, Y - 0.12, 0).add(c, rbox(0.5, 0.05, 0.8, 0.02), '#b9c3d0', 0, Y + 0.28, 0).add(c, rbox(0.5, 0.12, 0.84, 0.03), '#39404f', 0, 0.07, 0);
          for (const s of [1, -1]) for (const z of [-0.25, 0.02, 0.29]) R.add(c, rbox(0.02, 0.2, z === 0.02 ? 0.24 : 0.2, 0.01), z === 0.02 ? '#ffd9d2' : '#ffe9a3', 0.3 * s, Y + 0.07, z, 1, null, 0.9);
          if (i) { const p = peg(R, c, 0, 0.5, 0, i + 1, 0, 0.9); R.b[PN[i]] = p; }
        }
        const c = R.b.c0; R.add(c, rbox(0.5, 0.3, 0.06, 0.05), '#39404f', 0, 0.43, 0.46); face(R, c, 0.45, 0.485, 1.15, { dx: 0.12, white: 1, cheek: 0 }); R.add(c, sph(8, 6), '#fff6c4', 0.2, 0.2, 0.47, [0.05, 0.05, 0.03], null, 1).add(c, sph(8, 6), '#fff6c4', -0.2, 0.2, 0.47, [0.05, 0.05, 0.03], null, 1);
        const soil = '#9a6238', soil2 = '#7d4b2a', h = R.bone(R.root, 0, 0, 0, 'mound');                                     // the mole hill with a snorkel-periscope
        R.add(h, dome(16, 6, PI / 2), soil, 0, 0, 0, [0.62, 0.36, 0.72]); for (let i = 0; i < 11; i++) { const a = i * 2.4; R.add(h, rbox(0.14, 0.12, 0.13, 0.04), i & 1 ? soil2 : '#b57a49', cos(a) * 0.5, 0.05 + 0.02 * (i % 3), sin(a) * 0.58, 0.7 + 0.2 * (i % 3), [i, i * 2, 0]); }
        R.add(h, sph(6, 5), '#5cc25a', 0.3, 0.27, -0.2, [0.1, 0.05, 0.05], [0, 0, 0.7]).add(h, sph(6, 5), '#5cc25a', 0.24, 0.3, -0.16, [0.05, 0.1, 0.05]);
        const pe = R.bone(h, 0, 0.24, 0.05, 'peri'); R.add(pe, cyl(1, 1, 10), '#ffc933', 0, 0.2, 0, [0.065, 0.5, 0.065]).add(pe, rbox(0.2, 0.18, 0.26, 0.05), '#ffc933', 0, 0.5, 0.04).add(pe, sph(10, 8), '#fff', 0, 0.5, 0.16, [0.075, 0.075, 0.04]); const pp = R.bone(pe, 0, 0.5, 0.195, 'pp'); R.add(pp, sph(8, 6), INK, 0, 0, 0, [0.034, 0.042, 0.014]);
        const wb = R.bone(R.root, 0, 0, 0, 'swell'); R.add(wb, dome(16, 6, PI / 2), '#58c8ea', 0, 0, 0, [0.62, 0.34, 0.8]); for (let i = 0; i < 10; i++) R.add(wb, sph(7, 5), '#ffffff', cos(i * 0.628) * 0.58, 0.03, sin(i * 0.628) * 0.75, [0.13, 0.07, 0.13]); R.b.peri.parent.remove(R.b.peri); R.root.add(R.b.peri);
        for (const n of ['h0', 'h1']) { const q = R.bone(R.root, 0, 0, 0, n); R.add(q, disc(20, TAU), '#241712', 0, 0.035, 0, [0.5, 0.62, 1], [-PI / 2, 0, 0]); for (let i = 0; i < 12; i++) R.add(q, rbox(0.2, 0.13, 0.17, 0.045), i & 1 ? soil : soil2, cos(i * TAU / 12) * 0.52, 0.03, sin(i * TAU / 12) * 0.64, 1, [0, i, 0.2]); }
        const d = R.bone(c, 0, 0.6, 0.2, 'dirt'); R.add(d, dome(10, 4, PI / 2), soil, 0, 0, 0, [0.24, 0.15, 0.22]).add(d, cyl(1, 1, 5), '#3f9e45', 0, 0.22, 0, [0.014, 0.22, 0.014]).add(d, sph(7, 6), '#ffd23f', 0, 0.36, 0, 0.045); for (let i = 0; i < 6; i++) R.add(d, sph(6, 5), '#ff7aa8', cos(i * TAU / 6) * 0.075, 0.36 + sin(i * TAU / 6) * 0.075, 0, [0.043, 0.043, 0.02]);
      },
      dive: s => plat(0.13, 0.27, 0.73, 0.86, s),
      anim(o) {
        const b = o.b, u = o.u, t = o.t, d = this.dive, s = o.s, und = d(s);
        o.train(3, 1.02, d, -1.75); S.sc = 1 - 0.3 * und; const m = plat(0.17, 0.25, 0.72, 0.8, s); show(b.mound, m); b.mound.position.y = -0.1 + 0.05 * abs(sin(t * 16)); b.mound.rotation.z = 0.07 * sin(t * 21); b.mound.rotation.y = 0; b.mound.scale.y *= 1 + 0.12 * sin(t * 16); show(b.swell, o.wet ? m : 0); b.swell.position.y = b.mound.position.y; b.swell.scale.y *= 1 + 0.15 * sin(t * 16); if (o.wet) show(b.mound, 0);
        const pk = plat(0.33, 0.4, 0.6, 0.68, u); b.peri.position.y += -0.75 * (1 - back(pk) * (pk > 0 ? 1 : 0)); b.peri.rotation.y = 1.5 * sin((u - 0.4) * 22) * pk; b.pp.position.x = 0.03 * sin(t * 9); if (o.hit(0.34)) o.sfx('pop');
        o.pin(b.h0, 0.2); o.pin(b.h1, 0.795); show(b.h0, plat(0.05, 0.12, 0.62, 0.72, u)); show(b.h1, sm(0.62, 0.72, u) * 1);
        show(b.dirt, s > 0.6 ? 1 : 0); b.dirt.rotation.z = 0.2 * sin(t * 14); b.eyes.scale.y = und > 0.5 ? 0.12 : s > 0.7 && s < 0.9 ? 1.25 : blinkY(t);
        S.mood = u < 0.12 ? 'vui' : u < 0.7 ? 'so' : 'wow'; S.aLz = S.aRz = u < 0.12 ? 1.2 : 2.6; S.cs = 0; S.hat = 0.5 * bump(0.15, 0.3, u) + 0.4 * bump(0.74, 0.9, u);
        if (o.hit(0.2) || o.hit(0.76)) { o.sfx(u > 0.5 ? 'boing' : 'whoosh'); for (let i = 0; i < 9; i++) o.puff((o.r() - 0.5) * 0.7, 0.15, 0.3, i & 1 ? '#9a6238' : '#c79a6a', 0.11, 0.7, (o.r() - 0.5) * 2, 1.6 + o.r() * 1.5, (o.r() - 0.5) * 2, 6); }
        if (m > 0.6 && o.every(0.05)) o.puff((o.r() - 0.5) * 0.9, 0.1, -0.5, o.wet ? '#ffffff' : '#b88a5c', 0.09, 0.45, (o.r() - 0.5), 1.4, -0.6, 5);
      }
    },
    /* ---------------------------------------------------------------- theme-park train, star windows */
    tauheo: {
      seat: [0, 0.62, -0.05, 0.74], dur: 3.6, shadow: 0.55, loop: 'tauheo', span: 13, prof: u => sm(-0.08, 1.08, u) * 1.04 - 0.02,
      build(R) {
        const cols = ['#ff7eb6', '#7fd3f7', '#ffd257'];
        for (let i = 0; i < 3; i++) {
          const c = R.bone(R.root, 0, 0, -1.04 * i, 'c' + i), Y = 0.36; R.add(c, rbox(0.62, 0.5, 0.94, 0.17, 2), cols[i], 0, Y, 0).add(c, rbox(0.64, 0.07, 0.96, 0.03), '#fffdf5', 0, Y - 0.17, 0).add(c, tor(0.16, 6, 16), '#fffdf5', 0, 0.62, -0.05, [0.2, 0.24, 0.2], [PI / 2, 0, 0]).add(c, cyl(1, 1, 14), '#6b4a8c', 0, 0.602, -0.05, [0.2, 0.03, 0.24]);
          for (const s of [1, -1]) for (const z of [-0.24, 0.22]) R.add(c, star(), '#fff3b0', s > 0 ? 0.3 : -0.3, Y + 0.02, z, [0.15, 0.15, 0.06], [0, s * PI / 2, 0], 1);
          for (const s of [1, -1]) for (const z of [-0.28, 0.28]) wheel(R, c, 0.24 * s, 0.1, z, 0.1, 0.08, '#ffd23f', 'w' + i + s + z);
          if (i) R.b[PN[i]] = peg(R, c, 0, 0.5, -0.05, i + 2, 0, 1);
        }
        const c = R.b.c0; face(R, c, 0.4, 0.465, 1.3, { dx: 0.14 }); R.add(c, sph(10, 8), '#fff3b0', 0, 0.64, 0.33, [0.075, 0.075, 0.05], null, 1);
        const ch = R.bone(c, 0, 0.62, 0.27, 'chim'); R.add(ch, cyl(0.12, 0.07, 12), '#8a5be0', 0, 0.1, -0.05, [1, 0.2, 1]);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t; o.train(3, 1.04, null, 0);
        for (let i = 0; i < 3; i++) { const c = b[CN[i]], j = bump(0.36 + i * 0.05, 0.56 + i * 0.05, u), q = bump(0.56 + i * 0.05, 0.62 + i * 0.05, u); c.position.y += j * 0.95 + 0.05 * abs(sin(t * 8 - i)); c.rotation.x -= 0.65 * (bump(0.36 + i * 0.05, 0.46 + i * 0.05, u) - bump(0.46 + i * 0.05, 0.56 + i * 0.05, u)); c.scale.set(1 + 0.18 * q, 1 - 0.28 * q, 1 + 0.08 * q); c.rotation.z = 0.09 * sin(t * 8 - i * 1.1);
          if (i) { b[PN[i]].position.y += j * 0.45; b[PN[i]].rotation.z = 0.3 * sin(t * 9 + i); } }
        spin(o, t * 9); b.chim.scale.setScalar(1 + 0.18 * max(0, sin(t * 12))); b.eyes.scale.y = u > 0.36 && u < 0.56 ? 0.15 : blinkY(t);
        S.mood = u > 0.36 && u < 0.62 ? 'wow' : 'vui'; S.aLz = 2.4 + 0.5 * sin(t * 12); S.aRz = 2.4 - 0.5 * sin(t * 12); S.y = 0.35 * bump(0.38, 0.6, u); S.cs = 0; S.hz = 0.16 * sin(t * 8);
        if (o.hit(0.36)) { o.sfx('boing'); } if (o.hit(0.42)) { o.sfx('fireworks'); for (let i = 0; i < 16; i++) o.puff(0, 1.5, -0.3, TOPS[i % 6], 0.075, 1, cos(i * 0.39) * 2.6, sin(i * 0.39) * 2.4 + 1, (o.r() - 0.5) * 1.6, 3.2); }
        if (o.every(0.11)) o.puff(0, 0.98, 0.25, TOPS[(t * 9 | 0) % 6], 0.075, 0.9, (o.r() - 0.5) * 0.6, 1.1, -0.8, -0.6);
      }
    },
    /* ---------------------------------------------------------------- bullet */
    aex: {
      seat: [0, 0.66, 0.0, 0.74], dur: 3.0, shadow: 0.6, loop: 'aex', span: 14, midAt: 0.4, prof: u => { const k = clamp((u - 0.12) / 0.83, 0, 1); return -0.03 * bump(0, 0.13, u) + (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2); },
      build(R) {
        // one smooth bullet: patches of the same surface (z0..z1, angle a0..a1 from the top, both sides) make body, belly and windscreen
        const W = 0.335, H = 0.31, prof = z => z > 0 ? Math.pow(max(0, 1 - Math.pow(z / 0.95, 2.1)), 0.62) : 1, bul = (z0, z1, a0, a1, off, n, m) => memo('bul' + [z0, z1, a0, a1, off], () => {
          const P = [], I = [], full = a0 === 0 && a1 >= PI; for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) { const z = z0 + (z1 - z0) * sin(PI / 2 * i / n), a = full ? k / m * TAU : lerp(-a1, a1, k / m), f = prof(z), c = cos(a), s = sin(a), e = 0.62, x = Math.sign(s) * Math.pow(abs(s), e), y = Math.sign(c) * Math.pow(abs(c), e); P.push(x * (W * f + off), 0.37 + y * (H * f * (y > 0 ? 1 : 0.96) + off) - 0.1 * (z > 0 ? z * z : 0), z); }
          for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k, b = a + 1, c = a + m + 1, d = c + 1; I.push(a, c, b, b, c, d); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; });
        const c = R.bone(R.root, 0, 0, 0, 'c0'), S1 = '#e6edf3', te = '#12a5a0';
        R.add(c, bul(-0.48, 0.95, 0, 4, 0, 18, 28), S1, 0, 0, 0).add(c, bul(0.36, 0.7, 0, 0.95, 0.008, 6, 12), '#27344a', 0, 0, 0).add(c, rbox(0.6, 0.56, 0.06, 0.03), S1, 0, 0.37, -0.47); for (const s of [1, -1]) R.add(c, rbox(0.02, 0.11, 0.86, 0.01), te, 0.333 * s, 0.24, -0.06); R.add(c, sph(14, 8), te, 0, 0.2, 0.3, [0.3, 0.17, 0.66]);
        const d = R.bone(R.root, 0, 0, -0.98, 'c1'); R.add(d, rbox(0.66, 0.6, 0.92, 0.2, 2), S1, 0, 0.38, 0).add(d, rbox(0.668, 0.12, 0.92, 0.05), te, 0, 0.24, 0).add(d, rbox(0.42, 0.42, 0.1, 0.04), '#3a4254', 0, 0.36, 0.5);
        for (const [b, zs] of [[c, [-0.3, -0.05]], [d, [-0.28, 0, 0.28]]]) for (const s of [1, -1]) for (const z of zs) R.add(b, rbox(0.02, 0.16, 0.19, 0.01), '#ffe9a3', 0.33 * s, 0.46, z, 1, null, 0.9);
        const e = R.bone(c, 0, 0.35, 0.8, 'eyes'); for (const s of [1, -1]) R.add(e, sph(10, 8), '#fff', 0.155 * s, 0, 0, [0.11, 0.1, 0.06], [0, 0.5 * s, 0.25 * s]).add(e, sph(8, 6), INK, 0.165 * s, 0, 0.052, [0.052, 0.068, 0.02]).add(e, sph(6, 5), '#fff', 0.165 * s + 0.018, 0.025, 0.068, [0.017, 0.02, 0.008]); R.bone(c, 0, 0, 0, 'mouth');
        for (let i = 0; i < 5; i++) { const l = R.bone(R.root, 0, 0, 0, 'l' + i); R.add(l, rbox(0.03, 0.03, 1.5, 0.012), '#ffffff', 0, 0, 0, 1, null, 0.6); }
        R.b.p1 = peg(R, d, 0, 0.6, 0, 3, 0, 0.8);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, k = clamp((u - 0.12) / 0.83, 0, 1), v = bump(0.05, 0.95, k), stop = bump(0.88, 1, u); o.train(2, 0.98, null, 0);
        const st = 1 + 0.32 * v - 0.26 * bump(0.0, 0.16, u) - 0.3 * stop; b.c0.scale.set(1 / Math.sqrt(st), 1 / Math.sqrt(st), st); b.c1.scale.copy(b.c0.scale); b.c1.position.multiplyScalar(st);
        b.eyes.scale.y = v > 0.6 ? 0.45 : 1; for (let i = 0; i < 5; i++) { const l = b[LN[i]]; l.position.set(cos(i * 1.6 + 0.4) * 0.75, 0.5 + 0.4 * sin(i * 2.1), -((t * 9 + i * 1.3) % 3.4) + 0.6); l.scale.setScalar(v > 0.35 ? v : 0.0001); }
        const lag = plat(0.34, 0.47, 0.6, 0.655, u); S.z = -1.5 * lag; S.y = 0.45 * bump(0.34, 0.66, u); S.mood = lag > 0.12 ? 'so' : v > 0.3 ? 'uot' : 'vui'; S.pitch = v > 0.3 ? -0.15 : 0; S.aLz = S.aRz = lag > 0.1 ? 1.5 + 0.7 * sin(t * 30) : 1.5; S.aLx = S.aRx = lag > 0.1 ? 0 : 0.9 * v; S.legs = lag > 0.12 ? 1 : 0.0; S.stride = lag; S.walk = t * 26; S.hat = 0.16 * v; S.cs = 0; S.q = 1 - 0.3 * bump(0.655, 0.73, u) + 0.2 * bump(0.6, 0.655, u);
        S.ly = lag > 0.8 ? -1 : 0; if (o.hit(0.12)) o.sfx('whoosh'); if (o.hit(0.36)) o.sfx('pop'); if (o.hit(0.66)) { o.sfx('boing'); for (let i = 0; i < 6; i++) o.puff(0, 0.8, 0, '#fff', 0.1, 0.5, (o.r() - 0.5) * 3, 1.5, (o.r() - 0.5) * 2, 3); } if (o.hit(0.9)) o.sfx('skid');
        if (v > 0.3 && o.every(0.05)) o.puff((o.r() - 0.5) * 0.6, 0.06, -1.4, '#eef4ff', 0.09, 0.4, 0, 0.5, -1);
      }
    },
    /* ---------------------------------------------------------------- red double-decker */
    bus: {
      seat: [0, 0.9, 0.26, 0.76], dur: 3.8, shadow: 0.62, loop: 'bus', midAt: 0.44, prof: u => sm(-0.06, 1.06, u) * 1.03 - 0.015,
      build(R) {
        const L = R.bone(R.root, 0, 0.12, 0, 'chas'), B = R.bone(L, 0, 0.02, 0, 'body'), r = '#e3262b', W = '#ffe9a3';
        R.add(B, rbox(0.62, 0.56, 1.36, 0.09, 2), r, 0, 0.28, 0).add(B, rbox(0.632, 0.05, 1.37, 0.02), '#fff4e2', 0, 0.5, 0);
        const T2 = R.bone(B, 0, 0.53, 0, 'top'); R.add(T2, rbox(0.62, 0.34, 1.36, 0.07, 2), r, 0, 0.15, 0).add(T2, rbox(0.52, 0.03, 1.2, 0.01), '#8c1a20', 0, 0.315, 0);
        for (const [x, z, w, d] of [[0.29, 0, 0.05, 1.32], [-0.29, 0, 0.05, 1.32], [0, 0.65, 0.6, 0.05], [0, -0.65, 0.6, 0.05]]) R.add(T2, rbox(w, 0.13, d, 0.02), '#fff4e2', x, 0.37, z);
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) { R.add(B, rbox(0.02, 0.19, 0.25, 0.01), W, 0.31 * s, 0.33, -0.47 + i * 0.3, 1, null, 0.9); R.add(T2, rbox(0.02, 0.16, 0.25, 0.01), W, 0.31 * s, 0.17, -0.47 + i * 0.3, 1, null, 0.9); }
        R.add(B, rbox(0.52, 0.2, 0.03, 0.02), '#3a4a63', 0, 0.36, 0.68).add(T2, rbox(0.52, 0.17, 0.03, 0.02), '#3a4a63', 0, 0.16, 0.68).add(B, rbox(0.3, 0.05, 0.03, 0.01), '#fff6c4', 0, 0.515, 0.69, 1, null, 1);
        face(R, B, 0.36, 0.695, 1.15, { dx: 0.13, white: 1 }); for (const s of [1, -1]) R.add(B, sph(8, 6), '#fff6c4', 0.23 * s, 0.1, 0.68, [0.045, 0.045, 0.03], null, 1);
        for (const [s, n] of [[1, 'mL'], [-1, 'mR']]) { const m = R.bone(B, 0.32 * s, 0.42, 0.66, n); R.add(m, rbox(0.12, 0.03, 0.03, 0.01), INK, 0.05 * s, 0, 0).add(m, rbox(0.05, 0.13, 0.06, 0.02), INK, 0.11 * s, -0.04, 0); }
        for (const s of [1, -1]) for (const z of [0.42, -0.42]) wheel(R, L, 0.27 * s, 0.0, z, 0.13, 0.1, '#ffd23f', 'w' + s + z);
        R.b.p1 = peg(R, T2, 0.13, 0.27, -0.2, 0, 0, 0.95); R.b.p2 = peg(R, T2, -0.13, 0.27, -0.42, 3, 0, 0.95);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, big = plat(0.4, 0.5, 0.62, 0.68, u) * o.side, lean = clamp(o.k * 0.5, -0.42, 0.42) * (1 - abs(big)) + 0.12 * sin(t * 5.2) + 0.86 * big + 0.5 * o.side * -ring((u - 0.68) * 3.8, 14, 4);
        b.chas.position.x += -0.27 * Math.sign(lean) * 0 + (lean > 0 ? -1 : 1) * 0.29 * (1 - cos(lean)) - 0; b.chas.position.y += abs(sin(lean)) * 0.3; b.chas.rotation.z = lean; b.top.rotation.z = lean * 0.35; b.top.position.x -= lean * 0.06; b.body.scale.y = 1 + 0.03 * sin(t * 17); spin(o, t * 12);
        b.p1.rotation.z = b.p2.rotation.z = lean * 0.9 + 0.1 * sin(t * 9); b.eyes.scale.y = abs(big) > 0.4 ? 1.35 : blinkY(t); b.mouth.scale.y = 1 + abs(big); b.mL.rotation.z = -lean * 0.6; b.mR.rotation.z = -lean * 0.6;
        S.roll = lean * 0.55; S.legs = 0; S.aLz = 1.3 + lean * 1.6 + 0.3 * sin(t * 8); S.aRz = 1.3 - lean * 1.6 - 0.3 * sin(t * 8); S.mood = abs(big) > 0.3 ? 'so' : 'vui'; S.cs = 0; S.hatR = -lean * 0.8; S.hat = 0.3 * abs(big);
        if (o.hit(0.42)) o.sfx('creak'); if (o.hit(0.66)) { o.sfx('boing'); for (let i = 0; i < 8; i++) o.puff((i & 1 ? 0.4 : -0.4), 0.05, (o.r() - 0.5), '#e8dcc8', 0.12, 0.5, (o.r() - 0.5) * 2.4, 0.9, 0, 2); }
        if (o.every(0.16)) o.puff(-0.2, 0.2, -0.75, '#ffffff', 0.08, 0.6, 0, 0.5, -0.8);
      }
    },
    /* ---------------------------------------------------------------- ding ding */
    dingding: {
      seat: [0, 0.86, 0.18, 0.72], dur: 3.8, shadow: 0.45, loop: 'dingding', prof: u => { const k = min(u * 3, 2.9999), i = Math.floor(k); return (i + sm(0.16, 0.92, k - i)) / 3; },
      build(R) {
        const L = R.bone(R.root, 0, 0.12, 0, 'chas'), B = R.bone(L, 0, 0, 0, 'body'), g = '#0f9b5e', g2 = '#0b7547', W = '#ffe9a3';
        R.add(B, rbox(0.46, 0.5, 1.06, 0.07, 2), g, 0, 0.27, 0).add(B, rbox(0.47, 0.06, 1.07, 0.02), '#fff4e2', 0, 0.5, 0).add(B, rbox(0.46, 0.34, 1.02, 0.07, 2), g, 0, 0.67, 0).add(B, rbox(0.38, 0.03, 0.9, 0.01), g2, 0, 0.84, 0);
        for (const [x, z, w, d] of [[0.21, 0, 0.045, 1], [-0.21, 0, 0.045, 1], [0, 0.49, 0.45, 0.045], [0, -0.49, 0.45, 0.045]]) R.add(B, rbox(w, 0.12, d, 0.02), '#fff4e2', x, 0.88, z);
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) { R.add(B, rbox(0.02, 0.18, 0.17, 0.01), W, 0.226 * s, 0.35, -0.36 + i * 0.24, 1, null, 0.9); R.add(B, rbox(0.02, 0.16, 0.17, 0.01), W, 0.226 * s, 0.68, -0.36 + i * 0.24, 1, null, 0.9); }
        R.add(B, rbox(0.36, 0.17, 0.03, 0.02), '#39505a', 0, 0.68, 0.52); face(R, B, 0.36, 0.535, 1.05, { dx: 0.105, white: 1 }); R.add(B, sph(9, 7), '#fff6c4', 0, 0.12, 0.54, [0.055, 0.055, 0.03], null, 1).add(B, rbox(0.4, 0.05, 0.08, 0.02), '#fff4e2', 0, 0.03, 0.55);
        const bl = R.bone(B, 0, 0.545, 0.62, 'bell'); R.add(bl, dome(12, 6, PI * 0.55), '#ffc21f', 0, -0.05, 0, [0.09, 0.1, 0.09], null, 0.3).add(bl, sph(7, 5), '#b57a10', 0, -0.055, 0, 0.03);
        const po = R.bone(B, 0, 0.86, -0.42, 'pole'); R.add(po, cyl(1, 1, 6), '#4a5570', 0, 0.27, 0, [0.014, 0.55, 0.014]).add(po, cyl(1, 1, 8), '#ffc21f', 0, 0.55, 0, [0.035, 0.03, 0.035], [0, 0, PI / 2]);
        for (const s of [1, -1]) for (const z of [0.2, -0.2]) wheel(R, L, 0.17 * s, -0.01, z, 0.11, 0.07, '#d9dde6', 'w' + s + z); R.b.p1 = peg(R, B, 0, 0.8, -0.22, 4, 0, 0.9);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, k = min(u * 3, 2.9999), i = Math.floor(k), f = k - i, h = bump(0, 0.17, f) * (i || u > 0.02 ? 1 : 0), q = bump(0.17, 0.27, f), sq = plat(0.42, 0.47, 0.54, 0.6, u);
        b.chas.position.y += 0.5 * h; b.body.scale.set((1 + 0.2 * q - 0.12 * h) * (1 - 0.5 * sq), (1 - 0.24 * q + 0.14 * h) * (1 + 0.3 * sq), (1 + 0.06 * q) * (1 + 0.08 * sq)); b.chas.rotation.z = 0.1 * sin(t * 7) * (1 - sq); b.chas.rotation.x = -0.18 * bump(0, 0.1, f) + 0.12 * bump(0.1, 0.2, f);
        b.bell.rotation.z = 1.1 * ring(f * 3.2, 26, 2.4); b.pole.rotation.x = -0.7 + 0.12 * sin(t * 11) + 0.3 * h; spin(o, t * 9); b.eyes.scale.y = sq > 0.4 ? 0.15 : h > 0.2 ? 1.25 : blinkY(t); b.mouth.scale.setScalar(sq > 0.4 ? 0.45 : 1 + 0.4 * h); b.p1.position.y += 0.3 * bump(0.03, 0.22, f);
        S.y = 0.34 * bump(0.03, 0.24, f); S.legs = 0; S.aLz = 0.5 + 2 * bump(0, 0.24, f); S.aRz = S.aLz; S.mood = sq > 0.3 ? 'uot' : h > 0.2 ? 'wow' : 'vui'; S.cs = 0; S.hat = 0.5 * bump(0.08, 0.26, f); S.hz = 0.14 * sin(t * 7); S.sc = 1 - 0.15 * sq;
        if (o.hit(0.004) || o.hit(1 / 3) || o.hit(2 / 3)) o.sfx('dingding'); if (o.hit(0.06) || o.hit(0.39) || o.hit(0.725)) { for (let j = 0; j < 6; j++) o.puff(j & 1 ? 0.3 : -0.3, 0.05, (o.r() - 0.5) * 0.8, '#e8dcc8', 0.09, 0.45, (j & 1 ? 1.4 : -1.4), 0.7, 0, 2); } if (o.hit(0.42)) o.sfx('creak'); if (o.hit(0.58)) o.sfx('pop');
      }
    },
    /* ---------------------------------------------------------------- star ferry (double ended) */
    pha: {
      seat: [0, 0.78, 0.18, 0.76], dur: 4.0, shadow: 0, loop: 'pha', midAt: 0.5, water: 1, size: 0.86, prof: u => sm(-0.1, 1.08, u) * 1.035 - 0.02,
      build(R) {
        const L = R.bone(R.root, 0, 0, 0, 'boat'), g = '#0f8a5b', w = '#fffaf0';
        const hull = memo('hull', () => { const g = new T.SphereGeometry(1, 22, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, Math.sign(x) * Math.pow(abs(x), 0.6), y > 0 ? 0 : Math.max(y, -0.7), Math.sign(z) * Math.pow(abs(z), 0.85)); } g.computeVertexNormals(); return g; });
        R.add(L, hull, g, 0, 0.33, 0, [0.46, 0.5, 1.12]).add(L, cyl(1, 1, 22), '#d9b98a', 0, 0.325, 0, [0.44, 0.03, 1.08]).add(L, tor(0.05, 5, 26), w, 0, 0.33, 0, [0.46, 1.12, 0.7], [PI / 2, 0, 0]);
        R.add(L, rbox(0.68, 0.24, 1.46, 0.07, 2), w, 0, 0.45, 0).add(L, rbox(0.74, 0.045, 1.6, 0.02), g, 0, 0.59, 0).add(L, rbox(0.62, 0.22, 1.28, 0.07, 2), w, 0, 0.71, 0).add(L, rbox(0.72, 0.05, 1.46, 0.02), g, 0, 0.84, 0);
        for (const s of [1, -1]) for (let i = 0; i < 6; i++) R.add(L, rbox(0.02, 0.11, 0.14, 0.01), '#ffe9a3', 0.34 * s, 0.46, -0.52 + i * 0.208, 1, null, 0.9).add(L, rbox(0.02, 0.1, 0.14, 0.01), '#ffe9a3', 0.31 * s, 0.72, -0.47 + i * 0.188, 1, null, 0.9);
        const f = R.bone(L, 0, 0.86, -0.36, 'fun'); R.add(f, cyl(0.13, 0.15, 14), g, 0, 0.16, 0, [1, 0.34, 1]).add(f, cyl(0.14, 0.142, 14), '#22252e', 0, 0.33, 0, [1, 0.06, 1]).add(f, cyl(0.139, 0.145, 14), w, 0, 0.2, 0, [1, 0.06, 1]);
        for (const s of [1, -1]) { R.add(L, tor(0.32, 6, 14), '#ff6f4e', 0.38 * s, 0.4, 0.62, [0.08, 0.08, 0.08], [0, PI / 2, 0]).add(L, tor(0.32, 6, 14), '#ff6f4e', 0.38 * s, 0.4, -0.62, [0.08, 0.08, 0.08], [0, PI / 2, 0]); }
        face(R, L, 0.72, 0.655, 1.05, { dx: 0.13, white: 1 }); for (const n of ['wkL', 'wkR']) { const s = n === 'wkL' ? 1 : -1, k = R.bone(R.root, 0.3 * s, 0.02, -0.25, n); for (let i = 0; i < 6; i++) R.add(k, sph(14, 6), '#ffffff', (0.12 + i * 0.13) * s, 0, 0.6 - i * 0.36, [0.1 + 0.02 * i, 0.055 - 0.005 * i, 0.22], [0, -0.35 * s, 0]); }
        R.b.p1 = peg(R, L, 0.0, 0.8, -0.02, 1, 0, 0.9);
        gull(R);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, rk = 0.17 * sin(t * 3.4); b.boat.rotation.z = rk; b.boat.rotation.x = 0.08 * sin(t * 2.6 + 1); b.boat.position.y += -0.06 + 0.06 * sin(t * 3); b.fun.scale.y = 1 + 0.12 * sin(t * 9); b.eyes.scale.y = blinkY(t); b.p1.rotation.z = -rk * 1.4;
        for (let i = 0; i < 2; i++) b[WK[i]].scale.set(1, 1 + 0.3 * sin(t * 7), 0.75 + 0.25 * sm(0, 0.2, u));
        const have = u < 0.47; gullFly(b, o, 1.0 + 0.0, u); S.cup = have ? 0 : 0; S.legs = 0; S.aLx = have ? -1.35 : -2.6; S.aLz = 0.05; S.aRz = have ? 0.4 + 0.2 * sin(t * 6) : 2.5 + 0.4 * sin(t * 20); S.mood = u < 0.24 ? 'vui' : have ? 'doi' : u < 0.75 ? 'so' : 'met'; S.roll = -rk * 0.6; S.cs = 0; S.hz = -rk;
        if (o.hit(0.05)) o.sfx('horn'); if (o.hit(0.32) || o.hit(0.62)) o.sfx('gull'); if (o.hit(0.47)) o.sfx('slurp');
        if (o.every(0.2)) o.puff(0, 1.25, -0.36, '#e9edf2', 0.09, 0.9, 0.1, 0.7, -0.5, -0.4); if (o.every(0.09)) o.puff((o.r() - 0.5) * 0.7, 0.05, 1.0, '#ffffff', 0.07, 0.5, (o.r() - 0.5) * 2.2, 1.1, 0.3, 5);
      }
    },
    /* ---------------------------------------------------------------- island ferry: fast, jumps waves, pink dolphin */
    phadao: {
      seat: [0, 0.62, -0.15, 0.76], dur: 4.0, shadow: 0, loop: 'phadao', midAt: 0.46, water: 1, prof: u => sm(-0.08, 1.08, u) * 1.035 - 0.02,
      build(R) {
        const L = R.bone(R.root, 0, 0, 0, 'boat'), w = '#fdfcf7', bl = '#2f7fe0', or = '#ff9a2e', h = memo('cata', () => { const g = rbox(0.2, 0.3, 1.9, 0.09, 2).clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = sm(0.2, 0.95, z); p.setX(i, p.getX(i) * (1 - 0.7 * k)); p.setY(i, p.getY(i) + 0.14 * k); } g.computeVertexNormals(); return g; });
        for (const s of [1, -1]) R.add(L, h, bl, 0.3 * s, 0.2, 0.05); R.add(L, rbox(0.86, 0.12, 1.5, 0.05), w, 0, 0.38, -0.08).add(L, rbox(0.8, 0.07, 1.46, 0.03), or, 0, 0.44, -0.1).add(L, rbox(0.7, 0.3, 1.0, 0.11, 2), w, 0, 0.58, -0.18).add(L, rbox(0.6, 0.14, 0.05, 0.02), '#2b3b55', 0, 0.64, 0.31, 1, [-0.2, 0, 0]);
        R.add(L, tor(0.14, 6, 18), or, 0, 0.74, -0.15, [0.22, 0.26, 0.24], [PI / 2, 0, 0]).add(L, cyl(1, 1, 14), '#35425c', 0, 0.725, -0.15, [0.21, 0.02, 0.25]);
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) R.add(L, rbox(0.02, 0.13, 0.17, 0.01), '#ffe9a3', 0.35 * s, 0.6, -0.54 + i * 0.22, 1, null, 0.9); R.add(L, rbox(0.05, 0.36, 0.09, 0.02), w, 0, 0.88, -0.55).add(L, rbox(0.36, 0.05, 0.07, 0.02), or, 0, 1.05, -0.55);
        face(R, L, 0.55, 0.36, 1.0, { dx: 0.17, white: 1 });
        const d = R.bone(R.root, 0, 0, 0, 'dol'), pk = '#ff9cb8'; R.add(d, sph(14, 10), pk, 0, 0, 0, [0.15, 0.17, 0.42]).add(d, sph(9, 7), pk, 0, -0.03, 0.42, [0.05, 0.045, 0.13]).add(d, sph(10, 7), '#ffe3ea', 0, -0.05, 0.04, [0.13, 0.13, 0.36]).add(d, cyl(0.01, 0.1, 5), pk, 0, 0.2, -0.05, [0.5, 0.2, 1], [-0.5, 0, 0]); for (const s of [1, -1]) R.add(d, sph(6, 5), INK, 0.115 * s, 0.045, 0.28, 0.024).add(d, sph(8, 6), pk, 0.17 * s, -0.08, 0.08, [0.12, 0.025, 0.06], [0, 0.5 * s, -0.4 * s]).add(d, sph(8, 6), pk, 0.1 * s, 0.05, -0.52, [0.13, 0.025, 0.07], [0, 0.6 * s, 0]); R.add(d, cyl(0.09, 0.02, 8), pk, 0, 0.02, -0.42, [1, 0.22, 1], [PI / 2 - 0.2, 0, 0]);
        for (const n of ['wkL', 'wkR']) { const s = n === 'wkL' ? 1 : -1, k = R.bone(R.root, 0.32 * s, 0.02, -0.35, n); for (let i = 0; i < 6; i++) R.add(k, sph(14, 6), '#ffffff', (0.05 + i * 0.12) * s, 0, 0.4 - i * 0.36, [0.1 + 0.03 * i, 0.09 - 0.009 * i, 0.24], [0, -0.3 * s, 0]); }
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, j = bump(0.38, 0.56, u), sp = bump(0.56, 0.63, u), rise = plat(0.03, 0.15, 0.85, 0.97, u); b.boat.position.y += 0.75 * j - 0.1 * sp + 0.05 * sin(t * 8) * rise; b.boat.rotation.x = -0.2 * rise - 0.35 * bump(0.36, 0.46, u) + 0.42 * bump(0.48, 0.6, u) + 0.05 * sin(t * 9); b.boat.rotation.z = 0.08 * sin(t * 4.3); b.boat.scale.y = 1 - 0.15 * sp; b.eyes.scale.y = j > 0.2 ? 1.3 : blinkY(t);
        const g = 1 - j; b.wkL.scale.set(1, g * (1 + 0.4 * sin(t * 9)) + 0.01, g * rise + 0.01); b.wkR.scale.copy(b.wkL.scale);
        const a = clamp((u - 0.42) / 0.3, 0, 1), sd = o.side; b.dol.position.set(sd * lerp(1.25, -1.25, a), 1.95 * sin(PI * a) - 0.35, lerp(-0.1, 0.5, a)); b.dol.rotation.set(-cos(PI * a) * 0.95, -sd * 1.15, 0); show(b.dol, a > 0 && a < 1 ? 1.15 : 0);
        S.legs = 0; S.mood = u < 0.36 ? 'vui' : u < 0.74 ? (a > 0.1 ? 'wow' : 'so') : 'met'; S.ly = a > 0 && a < 1 ? 1 : 0; S.y = 0.5 * bump(0.46, 0.63, u); S.aLz = S.aRz = u > 0.36 && u < 0.7 ? 2.4 + 0.3 * sin(t * 18) : 0.9 + 0.2 * sin(t * 8); S.cs = 0; S.hat = 0.5 * bump(0.47, 0.64, u);
        if (o.hit(0.03)) o.sfx('horn2'); if (o.hit(0.38)) o.sfx('whoosh'); if (o.hit(0.57)) { o.sfx('splash'); for (let i = 0; i < 16; i++) o.puff((o.r() - 0.5) * 0.8, 0.1, (o.r() - 0.5), i & 1 ? '#ffffff' : '#bfeaff', 0.11, 0.8, cos(i) * 2.4, 2 + o.r() * 1.6, sin(i) * 2, 7); }
        if (o.hit(0.43) || o.hit(0.71)) for (let i = 0; i < 6; i++) o.puff(b.dol.position.x, 0.05, 0, '#ffffff', 0.08, 0.5, (o.r() - 0.5) * 2, 2, (o.r() - 0.5) * 2, 7); if (j < 0.1 && o.every(0.05)) o.puff((o.r() - 0.5) * 0.8, 0.08, -0.95, '#ffffff', 0.1, 0.45, (o.r() - 0.5) * 1.6, 1.4, -1.6, 5);
      }
    },
    /* ---------------------------------------------------------------- peak tram */
    leonui: {
      seat: [0.0, 1.0, 0.42, 0.8], dur: 4.4, shadow: 0.55, loop: 'leonui', span: 11, midAt: 0.3, prof: u => { const a = sm(-0.1, 0.52, u) * 0.56 - 0.01, sl = 0.075 * sm(0.5, 0.56, u), c = 0.45 * sm(0.62, 1.03, u) + 0.075 * sm(0.62, 0.7, u); return clamp(a - sl + c, 0, 1); },
      build(R) {
        const L = R.bone(R.root, 0, 0.1, 0, 'body'), g = '#b3202a', cr = '#fff1d6', dk = '#7d1219';
        R.add(L, rbox(0.7, 0.3, 1.5, 0.08, 2), g, 0, 0.17, 0).add(L, rbox(0.715, 0.05, 1.51, 0.02), cr, 0, 0.3, 0).add(L, rbox(0.62, 0.02, 1.4, 0.005), '#c99a62', 0, 0.325, 0);
        for (const s of [1, -1]) for (const z of [-0.7, -0.24, 0.24, 0.7]) R.add(L, rbox(0.05, 0.72, 0.05, 0.015), cr, 0.31 * s, 0.68, z);
        for (const s of [1, -1]) R.add(L, rbox(0.07, 0.07, 1.56, 0.03), g, 0.31 * s, 1.05, 0); for (const z of [0.74, -0.74]) R.add(L, rbox(0.7, 0.1, 0.1, 0.04), g, 0, 1.06, z); R.add(L, rbox(0.74, 0.03, 0.34, 0.012), dk, 0, 1.08, 0.62).add(L, rbox(0.66, 0.36, 0.05, 0.03), g, 0, 0.42, 0.73);
        for (const s of [1, -1]) for (const y of [0.5]) R.add(L, rbox(0.03, 0.03, 1.4, 0.01), '#ffc21f', 0.31 * s, y, 0); R.add(L, cyl(1, 1, 7), '#ffc21f', 0, 0.98, 0, [0.02, 1.4, 0.02], [PI / 2, 0, 0]);
        face(R, L, 0.44, 0.76, 1.2, { dx: 0.14, white: 1 }); for (const s of [1, -1]) R.add(L, sph(8, 6), '#fff6c4', 0.25 * s, 0.17, 0.75, [0.05, 0.05, 0.03], null, 1);
        for (let i = 0; i < 2; i++) R.b[PN[i]] = peg(R, L, 0, 0.97, [0.1, -0.3][i], [1, 4][i], 1, 0.95);
        const c = R.bone(L, -0.1, 0.35, 0.4, 'bag'); R.add(c, rbox(0.22, 0.24, 0.16, 0.04), C.bag, 0, 0.12, 0).add(c, sph(12, 9), C.cat, 0, 0.31, 0, [0.1, 0.085, 0.085]); for (const s of [1, -1]) R.add(c, cyl(0.002, 0.04, 4), C.cat, 0.06 * s, 0.395, 0, [1, 0.07, 0.6], [0, 0, -0.25 * s]).add(c, sph(6, 5), INK, 0.036 * s, 0.325, 0.077, [0.013, 0.018, 0.008]);
        for (const s of [1, -1]) for (const z of [0.48, -0.48]) wheel(R, R.root, 0.27 * s, 0.09, z, 0.1, 0.07, '#ffc21f', 'w' + s + z);
        const sw = R.bone(L, 0.3, 0.72, 0.82, 'sw'); R.add(sw, sph(8, 6), '#7fd6ff', 0, 0, 0, [0.05, 0.065, 0.04]).add(sw, cyl(0.001, 0.04, 7), '#7fd6ff', 0, 0.07, 0, [1, 0.08, 0.8]);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, steep = plat(0.05, 0.22, 0.9, 1, u), A = 1.45 * steep, slip = bump(0.5, 0.62, u), hv = plat(0.62, 0.64, 0.86, 0.95, u);
        S.x = 0.13 * o.side; for (let i = 0; i < 2; i++) { b[PN[i]].position.x = (i ? 0.16 : -0.17) * o.side; b[PN[i]].rotation.y = PI * steep; b[PN[i]].rotation.x = -(A + 0.16 * sin(t * 9 + i * 1.3) * steep + 0.2 * slip) * (steep > 0.5 ? 1 : steep * 2 - 0); b[PN[i]].rotation.z = 0.12 * sin(t * 7 + i * 2); }
        b.bag.position.z = 0.4 - 1.5 * sm(0.2, 0.34, u) + 0.12 * ring((u - 0.34) * 4, 20, 5); b.bag.rotation.y = 2.2 * sm(0.2, 0.34, u); b.body.scale.set(1 + 0.05 * hv * sin(t * 24), 1 - 0.09 * hv * sin(t * 24), 1 + 0.12 * hv * sin(t * 24)); b.body.rotation.z = 0.03 * sin(t * 15) * steep;
        b.eyes.scale.y = hv > 0.4 ? 0.25 : slip > 0.2 ? 1.35 : blinkY(t); b.mouth.scale.setScalar(1 + 0.5 * slip); show(b.sw, plat(0.3, 0.36, 0.85, 0.92, u)); b.sw.position.y -= 0.12 * ((t * 1.4) % 1); spin(o, t * (slip > 0.1 ? -1 : 1) * 7);
        const a = A + 0.13 * sin(t * 8) * steep + 0.2 * slip, h = 0.84; S.yaw = PI * sm(0, 0.3, steep); S.pitch = -a; S.y = -cos(a) * h * this.seat[3]; S.z = -sin(a) * h * this.seat[3]; S.aLz = S.aRz = lerp(2.4, 2.95, steep); S.stride = 0.7 * steep; S.walk = t * 14; S.mood = steep > 0.4 ? 'so' : 'vui'; S.look = 0.5; S.cs = 0; S.hat = 0.2 * steep; S.hx = -0.35 * steep; S.legs = 1;
        if (o.hit(0.12) || o.hit(0.52)) o.sfx('creak'); if (o.hit(0.22)) o.sfx('slide'); if (o.hit(0.34)) o.sfx('meow'); if (o.hit(0.62)) o.sfx('boing'); if (hv > 0.4 && o.every(0.1)) o.puff(0, 1.0, 0.8, '#ffffff', 0.1, 0.5, (o.r() - 0.5) * 2, 1.2, 0.4);
      }
    },
    /* ---------------------------------------------------------------- glass-floor gondola: origin = the cable */
    captreo: {
      seat: [0, -1.36, -0.08, 0.92], dur: 4.2, shadow: 0.5, air: 1, hang: 1.5, size: 0.86, loop: 'captreo', span: 11, midAt: 0.27, prof: u => sm(-0.06, 1.06, u) * 1.03 - 0.015,
      build(R) {
        R.add(R.root, rbox(0.1, 0.12, 0.44, 0.03), '#4a5570', 0, 0.02, 0); for (const z of [0.15, -0.15]) R.add(R.root, cyl(1, 1, 12), '#ffc21f', 0, 0.09, z, [0.08, 0.06, 0.08], [0, 0, PI / 2]);
        const S0 = R.bone(R.root, 0, 0, 0, 'sw'), w = '#fdfcf7', bl = '#27b3c9'; R.add(S0, rbox(0.06, 0.42, 0.09, 0.02), '#4a5570', 0, -0.18, 0).add(S0, rbox(0.4, 0.06, 0.2, 0.03), '#4a5570', 0, -0.38, 0).add(S0, rbox(0.8, 0.012, 0.86, 0.004), '#cdf3ff', 0, -0.44, 0, 1, null, 0.2, true); for (const s of [1, -1]) R.add(S0, rbox(0.1, 0.1, 1.02, 0.045), bl, 0.42 * s, -0.45, 0).add(S0, rbox(0.92, 0.1, 0.1, 0.045), bl, 0, -0.45, 0.46 * s); R.add(S0, rbox(0.1, 0.06, 0.94, 0.03), bl, 0, -0.42, 0).add(S0, rbox(0.95, 0.12, 1.03, 0.06, 2), bl, 0, -1.42, 0);
        // floor frame with a hole of glass
        for (const x of [0.42, -0.42]) for (const z of [0.44, -0.44]) R.add(S0, rbox(0.07, 0.95, 0.07, 0.025), w, x, -0.93, z); for (const s of [1, -1]) R.add(S0, rbox(0.05, 0.05, 0.9, 0.02), w, 0.44 * s, -1.2, 0).add(S0, rbox(0.86, 0.05, 0.05, 0.02), w, 0, -1.2, 0.46 * s);
        for (const s of [1, -1]) R.add(S0, rbox(0.012, 0.72, 0.84, 0.005), '#bfefff', 0.44 * s, -0.84, 0, 1, null, 0.2, true).add(S0, rbox(0.82, 0.72, 0.012, 0.005), '#bfefff', 0, -0.84, 0.46 * s, 1, null, 0.2, true); R.add(S0, rbox(0.7, 0.03, 0.78, 0.01), '#8fe6ff', 0, -1.35, 0, 1, null, 0.4);
        const zen = R.bone(S0, 0, -1.42, 0.53, 'zen'); for (const s of [1, -1]) R.add(zen, tor(0.22, 5, 8, PI), INK, 0.14 * s, -0.0, 0, [0.045, 0.036, 0.04], [0, 0, PI]); R.add(zen, tor(0.3, 5, 8, PI), INK, 0, -0.02, 0, [0.025, 0.02, 0.03], [0, 0, PI]);
        const c = R.bone(S0, 0.24, -1.33, 0.2, 'kit'); R.add(c, sph(12, 9), C.cat, 0, 0.09, -0.03, [0.085, 0.095, 0.12]).add(c, sph(12, 9), C.cat, 0, 0.21, 0.06, [0.098, 0.085, 0.085]).add(c, sph(8, 6), C.cat2, 0, 0.185, 0.125, [0.04, 0.03, 0.03]); for (const s of [1, -1]) R.add(c, cyl(0.002, 0.038, 4), C.cat, 0.058 * s, 0.3, 0.055, [1, 0.075, 0.6], [0, 0, -0.25 * s]).add(c, sph(6, 5), INK, 0.036 * s, 0.225, 0.137, [0.012, 0.017, 0.008]).add(c, sph(6, 5), C.cat2, 0.045 * s, 0.02, 0.06, [0.03, 0.022, 0.04]);
        const tl = R.bone(c, 0, 0.08, -0.14, 'tail'); R.add(tl, cyl(0.6, 1, 7), C.cat, 0, 0.1, 0, [0.026, 0.22, 0.026]).add(tl, sph(7, 5), C.cat2, 0, 0.21, 0, 0.028);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, sw = 0.13 * sin(t * 2.7) + 0.4 * ring((u - 0.4) * 4.2, 6.5, 0.9) * (1 - sm(0.8, 0.95, u)); b.sw.rotation.z = sw; b.sw.rotation.x = 0.1 * sin(t * 2.1) - 0.2 * bump(0, 0.15, u) + 0.2 * bump(0.85, 1, u); b.tail.rotation.z = 0.5 * sin(t * 4); b.kit.rotation.y = 0.5 * sin(t * 1.1); b.kit.position.x = -0.24 * o.side; S.x = 0.17 * o.side; b.zen.scale.y = 1;
        // plasters itself to the ceiling once it looks down
        const up = sm(0.24, 0.3, u) * (1 - sm(0.93, 0.98, u)), k = this.seat[3]; S.y = up * 0.2 + 0.05 * sin(t * 30) * up * 0.4; S.stride = 0; S.aLz = S.aRz = lerp(0.5, 1.75, up) + 0.06 * sin(t * 40) * up; S.sit = 0; S.legSp = up; S.hx = u < 0.24 && u > 0.12 ? 0.55 : 0; S.mood = u < 0.12 ? 'vui' : u < 0.24 ? 'uot' : 'so'; S.shiver = up; S.cs = 0; S.sc = 0.86; S.pk = 0.75; S.look = 0.75; S.ly = up ? -1 : 0; S.hat = 0.02; S.cup = 0; S.roll = -sw * 0.3; S.hx = up ? -0.25 : S.hx;
        if (o.hit(0.02)) o.sfx('wind'); if (o.hit(0.25)) o.sfx('boing'); if (o.hit(0.4)) o.sfx('creak'); if (o.hit(0.6)) o.sfx('meow'); if (o.every(0.18) && up) o.puff((o.r() - 0.5) * 0.4, -1.45, 0, '#7fd6ff', 0.045, 0.7, 0, -0.4, 0, 4);
      }
    },
    /* ---------------------------------------------------------------- red taxi */
    taxi: {
      seat: [0, 0.56, -0.1, 0.78], dur: 3.4, shadow: 0.6, loop: 'taxi', midAt: 0.44, prof: u => sm(-0.02, 1.02, u),
      build(R) {
        const L = R.bone(R.root, 0, 0.13, 0, 'chas'), B = R.bone(L, 0, 0.02, 0, 'body'), r = '#e8242c', si = '#dfe4ea';
        R.add(B, rbox(0.72, 0.27, 1.4, 0.11, 2), r, 0, 0.16, 0); const cab = memo('cab', () => { const g = rbox(0.62, 0.27, 0.78, 0.09, 2).clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / 0.27 + 0.5; p.setX(i, p.getX(i) * (1 - 0.14 * k)); p.setZ(i, p.getZ(i) * (1 - 0.24 * k)); } g.computeVertexNormals(); return g; });
        R.add(B, cab, si, 0, 0.4, -0.08).add(B, rbox(0.5, 0.15, 0.02, 0.008), '#33465f', 0, 0.39, 0.29, 1, [-0.33, 0, 0]).add(B, rbox(0.5, 0.15, 0.02, 0.008), '#33465f', 0, 0.39, -0.45, 1, [0.33, 0, 0]); for (const s of [1, -1]) for (const z of [0.08, -0.22]) R.add(B, rbox(0.02, 0.14, 0.24, 0.008), '#33465f', 0.295 * s, 0.39, z, 1, [0, 0, 0.16 * s]);
        R.add(B, tor(0.13, 6, 16), r, 0, 0.525, -0.1, [0.2, 0.22, 0.2], [PI / 2, 0, 0]).add(B, cyl(1, 1, 14), '#33304a', 0, 0.52, -0.1, [0.19, 0.03, 0.21]);
        const sg = R.bone(B, 0, 0.55, 0.16, 'sign'); R.add(sg, rbox(0.34, 0.11, 0.09, 0.025), '#fff6c4', 0, 0.02, 0, 1, null, 0.9); const bar = (x, y, w, h, z) => R.add(sg, rbox(w, h, 0.012, 0.002), '#d01822', x, 0.02 + y, 0.045, 1, [0, 0, z || 0]);
        bar(-0.11, 0.024, 0.055, 0.013); bar(-0.11, -0.005, 0.013, 0.06); bar(-0.048, 0, 0.012, 0.07, -0.32); bar(-0.024, 0, 0.012, 0.07, 0.32); bar(-0.036, -0.01, 0.03, 0.01); bar(0.038, 0, 0.012, 0.075, 0.6); bar(0.038, 0, 0.012, 0.075, -0.6); bar(0.1, 0, 0.013, 0.065);
        face(R, B, 0.21, 0.71, 1.0, { dx: 0.2, white: 1 }); R.add(B, rbox(0.7, 0.06, 0.08, 0.03), si, 0, 0.05, 0.69).add(B, rbox(0.7, 0.06, 0.08, 0.03), si, 0, 0.05, -0.69); for (const s of [1, -1]) R.add(B, rbox(0.12, 0.07, 0.03, 0.015), '#ff6a5a', 0.26 * s, 0.2, -0.7, 1, null, 1);
        for (const s of [1, -1]) for (const z of [0.42, -0.42]) wheel(R, L, 0.32 * s, 0, z, 0.14, 0.11, '#e9edf2', 'w' + s + z);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, sp = sm(0.4, 0.68, u) * TAU * 2 * o.side, dr = clamp(o.k * 0.75, -0.85, 0.85), v = bump(-0.1, 1.1, u); b.chas.rotation.y = sp + dr + 0.13 * sin(t * 6); b.body.rotation.z = clamp(-o.k * 0.3, -0.25, 0.25) - 0.2 * o.side * bump(0.4, 0.68, u); b.body.rotation.x = -0.13 * bump(0, 0.14, u) + 0.16 * bump(0.86, 1, u); b.body.position.y += 0.025 * abs(sin(t * 19)); spin(o, t * 16);
        b.eyes.scale.y = u > 0.4 && u < 0.68 ? 0.4 : blinkY(t); b.sign.rotation.z = 0.2 * sin(t * 15) * v; S.legs = 0; const pn = plat(0.4, 0.46, 0.6, 0.7, u); S.mood = pn > 0.1 ? 'so' : u < 0.4 ? 'vui' : 'met'; S.aLz = S.aRz = 0.9 + 1.4 * pn + 0.2 * sin(t * 14); S.yaw = -b.chas.rotation.y * 0; S.roll = -0.35 * o.side * pn; S.hat = 0.6 * pn + 0.05; S.hatR = t * 9 * (pn > 0 ? 1 : 0); S.cs = 0;
        if (o.hit(0.03)) o.sfx('beep'); if (o.hit(0.4)) o.sfx('skid'); if (o.every(0.045) && (pn > 0.05 || abs(dr) > 0.25)) { const a = b.chas.rotation.y; o.puff(-sin(a) * 0.55 + 0.25 * cos(a), 0.08, -cos(a) * 0.55 - 0.25 * sin(a), '#f4f1ee', 0.15, 0.7, (o.r() - 0.5), 0.6, 0, -0.3); }
      }
    },
    /* ---------------------------------------------------------------- on foot: the snail wins */
    dibo: {
      foot: 1, seat: [0, 0, 0, 1], dur: 4.4, shadow: 0, loop: 'dibo', span: 9, midAt: 0.47, prof: u => 0.4 * sm(-0.03, 0.36, u) - 0.0 + 0.6 * (u < 0.62 ? 0 : clamp((u - 0.62) / 0.36, 0, 1) * (2 - 0) / 2),
      build(R) {
        const n = R.bone(R.root, 0, 0, 0, 'snail'), y = '#ffcf6b'; R.add(n, sph(12, 7), y, 0, 0.055, 0.02, [0.1, 0.06, 0.36]).add(n, sph(9, 7), y, 0, 0.15, 0.27, [0.07, 0.13, 0.07], [0.35, 0, 0]).add(n, sph(10, 8), y, 0, 0.27, 0.33, [0.1, 0.09, 0.095]);
        const sh = R.bone(n, 0, 0.19, -0.07, 'shell'); R.add(sh, sph(14, 10), '#ff6fa3', 0, 0, 0, [0.12, 0.18, 0.18]); for (const s of [1, -1]) R.add(sh, tor(0.16, 5, 14), '#ffe3ec', 0.092 * s, 0, 0, [0.105, 0.105, 0.12], [0, PI / 2, 0]).add(sh, sph(7, 5), '#ffe3ec', 0.115 * s, 0, 0, [0.02, 0.045, 0.045]);
        R.add(n, cyl(0.1, 0.103, 14, true), '#e8322c', 0, 0.3, 0.325, [1, 0.04, 0.95]).add(n, rbox(0.03, 0.02, 0.15, 0.008), '#e8322c', 0.03, 0.31, 0.18, 1, [0.3, 0.3, 0]); for (const s of [1, -1]) R.add(n, cyl(1, 1, 5), y, 0.045 * s, 0.38, 0.33, [0.014, 0.12, 0.014], [0, 0, -0.2 * s]).add(n, sph(9, 7), '#fff', 0.062 * s, 0.46, 0.335, 0.05).add(n, sph(7, 5), INK, 0.062 * s, 0.462, 0.376, [0.021, 0.028, 0.012]); R.add(n, tor(0.3, 5, 7, PI), INK, 0, 0.25, 0.42, [0.028, 0.02, 0.02], [0, 0, PI]);
        const f = R.bone(R.root, 0, 0, 0, 'lost'); R.add(f, rbox(0.105, 0.026, 0.185, 0.013), '#23b5d3', 0, 0.013, 0).add(f, tor(0.2, 5, 8, PI), '#ffe14d', 0, 0.018, 0.02, [0.046, 0.042, 0.04]);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, go = u < 0.36 || u > 0.62, drop = u > 0.27 && u < 0.56, hopb = plat(0.36, 0.39, 0.54, 0.58, u), sd = o.side;
        S.walk = o.s * o.L * 6.2; S.stride = go ? min(1, sm(0, 0.05, u)) * (1 - sm(0.96, 1, u)) : 0; const bz = -0.55;                 // the flip-flop stays behind, we go back on one foot
        S.z = bz * plat(0.4, 0.46, 0.52, 0.56, u) * 0.82; S.y = go ? 0 : 0.13 * abs(sin(u * 88)) * plat(0.36, 0.38, 0.56, 0.6, u); S.yaw = PI * plat(0.38, 0.41, 0.5, 0.54, u); S.flipR = drop ? 0 : 1; S.legUp = drop ? hopb : 0;
        o.pin(b.lost, 0.27 + 0.0, true); show(b.lost, drop ? 1 : 0); if (u > 0.27) { b.lost.position.y += 0.5 * bump(0.27, 0.33, u); b.lost.rotation.x = -TAU * sm(0.27, 0.33, u); }
        const sn = clamp((u - 0.42) / 0.42, 0, 1); show(b.snail, sn > 0 && sn < 1 ? min(1, min(sn, 1 - sn) * 9) * 1.3 : 0); b.snail.position.set(0.55 * sd, 0.03 * abs(sin(t * 20)), lerp(-1.5, 2.5, sn)); b.snail.scale.z *= 1 + 0.16 * sin(t * 20); b.shell.rotation.x = 0.1 * sin(t * 20);
        S.mood = u < 0.2 ? 'vui' : u < 0.27 ? 'thuong' : u < 0.36 ? 'uot' : u < 0.5 ? 'thuong' : u < 0.84 ? 'so' : 'met'; if (sn > 0.25 && sn < 0.9) { S.lx = 0; S.hy = sd * lerp(1.0, 0.2, sn); S.look = 0; } if (u > 0.84) S.tongue = 1;
        S.aLx = 0.9 * sin(S.walk) * S.stride; S.aRx = -S.aLx; S.lean = 0.14 * S.stride; S.q = 1 + 0.06 * sin(S.walk * 2) * S.stride; S.cs = 1; S.cz = -0.44; S.cx = 0.2 * -sd; S.cr = -0.35; S.cw = 1; S.cat = u > 0.4 && u < 0.9 ? 1 : 0.35;
        if (go && o.hitw(S.walk)) o.sfx('step'); if (o.hit(0.27)) o.sfx('pop'); if (o.hit(0.5)) o.sfx('hop'); if (o.hit(0.56)) o.sfx('whoosh'); if (u > 0.1 && u < 0.98 && o.every(0.24)) o.puff((o.r() - 0.5) * 0.3, 0.85, 0.05, '#7fd6ff', 0.035, 0.5, (o.r() - 0.5) * 2, 1, 0, 5); if (sn > 0.1 && sn < 0.8 && o.every(0.07)) o.puff(b.snail.position.x, 0.06, b.snail.position.z - 0.25, '#e8dcc8', 0.055, 0.4, 0, 0.4, -0.5);
      }
    },
    /* ---------------------------------------------------------------- escalator */
    thangcuon: {
      seat: [0, 0.42, 0, 0.82], dur: 3.8, shadow: 0.55, loop: 'thangcuon', span: 10, prof: u => sm(-0.02, 1.02, u) * 0.5 + 0.5 * clamp(u, 0, 1),
      build(R) {
        const L = R.bone(R.root, 0, 0, 0, 'fr'), g = '#aab6c6', dk = '#39404f';
        for (const s of [1, -1]) { R.add(L, rbox(0.08, 0.36, 2.0, 0.035), '#ff8a3c', 0.34 * s, 0.22, 0).add(L, rbox(0.03, 0.26, 1.7, 0.012), '#bfefff', 0.34 * s, 0.5, 0, 1, null, 0.1, true).add(L, rbox(0.075, 0.06, 2.0, 0.03), dk, 0.34 * s, 0.66, 0).add(L, sph(9, 7), dk, 0.34 * s, 0.6, 0.98, [0.04, 0.09, 0.07]).add(L, sph(9, 7), dk, 0.34 * s, 0.6, -0.98, [0.04, 0.09, 0.07]); for (let i = 0; i < 5; i++) R.add(L, sph(6, 5), '#fff3b0', 0.385 * s, 0.22, -0.72 + i * 0.36, [0.012, 0.035, 0.035], null, 1); }
        R.add(L, rbox(0.62, 0.14, 2.0, 0.03), dk, 0, 0.1, 0); for (let i = 0; i < 7; i++) { const b = R.bone(L, 0, 0, 0, 's' + i); R.add(b, rbox(0.58, 0.16, 0.27, 0.015), g, 0, 0.26, 0).add(b, rbox(0.585, 0.02, 0.035, 0.006), '#ffd23f', 0, 0.335, 0.115); for (const x of [-0.18, 0, 0.18]) R.add(b, rbox(0.03, 0.012, 0.24, 0.003), '#8290a4', x, 0.342, -0.01); }
        for (const [n, i] of [['p1', 3]]) R.b[n] = peg(R, L, 0.0, 0.34, 0, i, 0, 1);
      },
      anim(o) {
        const b = o.b, u = o.u, t = o.t, tilt = max(0, 0.42 - o.pitch) * plat(0.0, 0.16, 0.84, 0.99, u), sc = (t * 0.85) % 0.28; b.fr.rotation.x = -tilt + min(0, 0); b.fr.position.y += 0.25 * sin(tilt); for (let i = 0; i < 7; i++) { const s = b[SN[i]], z = -0.98 + i * 0.28 + sc, e = 1 - sm(0.72, 0.98, abs(z)); s.position.z = clamp(z, -0.84, 0.84); s.position.y = -0.14 * (1 - e); s.rotation.x = tilt; }
        // one more passenger in a hurry squeezes past; the traveller only sees the phone
        const p = clamp((u - 0.2) / 0.36, 0, 1); show(b.p1, p > 0 && p < 1 ? min(1, min(p, 1 - p) * 8) : 0); b.p1.position.set(0.17 * o.side, 0.34 + 0.09 * abs(sin(t * 15)), lerp(-0.85, 0.9, p)); b.p1.rotation.x = tilt + 0.25;
        const tr = plat(0.8, 0.84, 0.92, 1, u); S.x = -0.1 * o.side; S.z = lerp(-0.45, 0.45, u); S.pitch = tilt + 0.75 * tr; S.phone = u < 0.8 ? 1 : 0; S.aLx = u < 0.8 ? -1.75 : -2.2; S.aLz = u < 0.8 ? 0.35 : 0.05; S.aRz = tr > 0.2 ? 1.6 : 0.2; S.aRx = tr ? -1.2 : 0; S.hx = u < 0.8 ? 0.16 : 0; S.hy = u < 0.8 ? 0.25 : 0; S.look = 0.8; S.mood = u < 0.32 ? 'thuong' : u < 0.8 ? (u > 0.5 ? 'vui' : 'thuong') : 'so'; S.y = 0.12 * bump(0.8, 0.9, u); S.cs = 0.85; S.cx = -0.05; S.cz = -0.42; S.cat = u > 0.24 && u < 0.6 ? 1 : 0.3; S.stride = tr; S.walk = t * 24;
        if (o.hit(0.24)) o.sfx('whoosh'); if (o.hit(0.55)) o.sfx('click'); if (o.hit(0.8)) o.sfx('boing');
      }
    }
  };
  const FALL = 'dibo';
  function spin(o, v) { const w = o.wheels; for (let i = 0; i < w.length; i++) w[i].rotation.x = v; }
  function gull(R) {
    const g = R.bone(R.root, 0, 0, 0, 'gull'), w = '#ffffff'; R.add(g, sph(12, 9), w, 0, 0, 0, [0.12, 0.11, 0.2]).add(g, sph(10, 8), w, 0, 0.12, 0.17, [0.085, 0.085, 0.085]).add(g, cyl(0.004, 0.032, 6), '#ff9a2e', 0, 0.105, 0.285, [1, 0.12, 0.8], [PI / 2, 0, 0]).add(g, sph(8, 5), '#b9c3d0', 0, 0.03, -0.22, [0.07, 0.02, 0.12]);
    for (const [s, n] of [[1, 'gL'], [-1, 'gR']]) { R.add(g, sph(6, 5), INK, 0.055 * s, 0.14, 0.228, 0.018).add(g, cyl(1, 1, 4), '#ff9a2e', 0.04 * s, -0.12, -0.04, [0.01, 0.08, 0.01]); const b = R.bone(g, 0.08 * s, 0.04, 0, n); R.add(b, sph(9, 6), '#dfe6ee', 0.22 * s, 0, 0, [0.24, 0.022, 0.095]).add(b, sph(7, 5), '#3a4254', 0.42 * s, 0, -0.01, [0.09, 0.02, 0.06]); }
    const c = R.bone(R.root, 0, 0, 0, 'food'); R.add(c, cyl(0.085, 0.062, 11), '#fffdf5', 0, 0, 0, [1, 0.15, 1]).add(c, cyl(0.0835, 0.074, 11, true), '#ff5d3a', 0, 0, 0, [1, 0.07, 1]).add(c, sph(8, 5), '#ffd873', 0, 0.075, 0, [0.075, 0.03, 0.075]).add(c, cyl(1, 1, 5), '#a8693a', 0.02, 0.15, 0, [0.008, 0.2, 0.008], [0.3, 0, 0.3]).add(c, cyl(1, 1, 5), '#a8693a', 0.045, 0.15, 0.02, [0.008, 0.2, 0.008], [0.3, 0, 0.42]);
  }
  const _h = { v: null };
  function gullFly(b, o, y0, u) {
    const t = o.t, g = b.gull, sd = o.side, a = sm(0.2, 0.47, u), c = sm(0.47, 0.86, u); _h.v = _h.v || new T.Vector3();
    const H = o.hand(), hx = H.x, hy = H.y, hz = H.z;                                      // where the cup is held
    if (u < 0.47) g.position.set(lerp(2.3 * sd, hx, a), lerp(1.5, hy + 0.2, a) + 0.25 * sin(t * 4) * (1 - a), lerp(-1.2, hz + 0.1, a)); else g.position.set(hx + sd * 1.7 * sin(c * 2.6), hy + 0.2 - 0.35 * sin(c * 5) + 0.9 * c, hz + 0.1 + 1.7 * sin(c * 5.2));
    g.rotation.set(u < 0.47 ? 0.35 * a : -0.4, u < 0.47 ? -0.9 * sd * (1 - a * 0.5) : sd * (1.1 - c * 4), 0.2 * sin(t * 5)); const f = sin(t * 17) * 0.75; b.gL.rotation.z = f; b.gR.rotation.z = -f; show(g, sm(0.06, 0.16, u) * (1 - sm(0.88, 0.97, u)) * 1.5);
    b.food.position.set(g.position.x, g.position.y - 0.27, g.position.z + 0.12); b.food.rotation.z = u < 0.47 ? 0 : 0.5 * sin(t * 12); show(b.food, u < 0.47 ? 0 : (1 - sm(0.88, 0.97, u)) * 1.05); S.noodle = u < 0.47 ? 1 : 0;
  }

  /* ================================================================ lines */
  const BANK = {
    maybay: { board: ['Cho mình xin ghế cạnh cửa sổ nhé!', 'Hành lý 7 cân, tâm hồn 20 cân', 'Bật chế độ máy bay, tắt chế độ sếp'], mid: ['Ơ, máy bay cũng biết hắt hơi à?', 'Mây kìa! Trông như bông gòn ấy', 'Ai cho nhào lộn thế này?!'], arrive: ['Hạ cánh ba lần cho chắc ăn', 'Chân chạm đất, ví bắt đầu run'] },
    mtr: { board: ['Đứng gọn vào, bụng cũng gọn luôn', 'Quẹt thẻ cái tít, sang hẳn'], mid: ['Chuột chũi phiên bản có điều hoà', 'Dưới này mát hơn nhà mình', 'Ai tắt đèn đấy?'], arrive: ['Lên đến nơi, đầu mọc hoa luôn', 'Ra nhầm cửa là đi bộ thêm cây số'] },
    tauheo: { board: ['Tàu có cửa sổ hình sao kìa!', 'Cháu 5 tuổi, cho cháu vé trẻ em'], mid: ['Nhảy này! Yaaaa!', 'Chưa đến nơi đã vui quá rồi', 'Tàu này chạy bằng tiếng cười'], arrive: ['Đến rồi! Chạy! Cấm đi bộ!', 'Hôm nay không ai là người lớn hết'] },
    aex: { board: ['Bám chắc nhé, nó không đợi đâu', 'Nhanh thế này thì tóc tai tính sao?'], mid: ['Ơ kìa, đợi mình với!!!', 'Hồn mình rớt lại ga trước rồi', 'Má mình bay ra sau gáy rồi'], arrive: ['Ơ đến rồi à? Chưa kịp ngồi', 'Phanh gấp thế, mì trong ba lô nát rồi'] },
    bus: { board: ['Tầng hai, ghế đầu, của mình!', 'Leo lên tầng hai mới là đi chơi'], mid: ['Nghiêng! Nghiêng! NGHIÊNG!', 'Ôm cua mà như tập yoga', 'Ai ngồi bên kia nhích sang với!'], arrive: ['Xe thẳng lại rồi, mình thì chưa', 'Ngắm phố mà mỏi hết cả cổ'] },
    dingding: { board: ['Ding ding! Có mình đây!', 'Vừa rẻ vừa vui, đúng gu mình'], mid: ['Hóp bụng vào, lách qua khe này!', 'Mỗi bến nhảy một cái, vui thật', 'Cứ từ từ, có ai đuổi đâu'], arrive: ['Xuống cửa trước, nhớ trả tiền nhé', 'Ding ding! Trả khách về mặt đất'] },
    pha: { board: ['Ra khơi! Mang theo mì cốc', 'Gió ơi, đừng thổi mất mũ nhé'], mid: ['Ê hải âu! Trả mì đây!', 'Mì của mìnhhhh!', 'Nó lấy cả đôi đũa kìa trời'], arrive: ['Cảnh thì đẹp, mì thì mất', 'Hải âu no, mình đói. Công bằng ghê'] },
    phadao: { board: ['Ra đảo trốn deadline đây', 'Ai uống thuốc say sóng chưa?'], mid: ['Cá heo hồng! Cá heo HỒNG!', 'Sóng này có tính thêm tiền không?', 'Khuyến mại thêm màn nhảy sóng!'], arrive: ['Bụng mình vẫn còn đang lắc lư', 'Đến đảo rồi, sếp gọi không nghe máy'] },
    leonui: { board: ['Dốc có tí thôi mà, lên luôn!', 'Có dây an toàn không ạ?'], mid: ['Dốc quáaaa! Bám vào!', 'Mình đang nằm hay đang đứng?', 'Ơ sao nó lại tụt xuống thế?!'], arrive: ['Lên đỉnh rồi! Tay dài thêm 5 phân', 'Đi có mấy phút mà già đi mấy tuổi'] },
    captreo: { board: ['Sàn kính á? Đùa đúng không?', 'Mèo vào trước đi, mình theo sau'], mid: ['Đừng nhìn xuống. Đừng nhìn... ỐI!', 'Sao con mèo tỉnh bơ thế kia?', 'Ai làm ơn dán giấy lên sàn đi!'], arrive: ['Chân mình đâu? À, đây rồi', 'Đẹp lắm, mà lần sau mình nhắm mắt'] },
    taxi: { board: ['Bác tài ơi, đi từ từ thôi nhé', 'Địa chỉ đây ạ, khỏi lo lạc'], mid: ['Từ từ! Mình bảo TỪ TỪ cơ mà!', 'Phố quay hay mình quay đấy?', 'Đồng hồ nhảy còn nhanh hơn tim'], arrive: ['Đến nơi rồi, hồn đến sau nhé', 'Tặng hai vòng xoay, cảm ơn bác'] },
    dibo: { board: ['Gần xịt ấy mà, đi bộ cho khoẻ', 'Bản đồ bảo 5 phút. Tin được không?'], mid: ['Ơ, ốc sên vừa vượt mình à?', 'Dép ơi, đi đâu đấy?', 'Còn bao xa? Hỏi lần thứ chín rồi'], arrive: ['10.000 bước. Cho xin 10.000 cái ghế', 'Đến! Nhờ dép, không nhờ chân'] },
    thangcuon: { board: ['Đứng im mà vẫn đến, thích thật', 'Thang dài thế này thì lướt tí'], mid: ['Khoan, trả lời nốt tin này đã', 'Dạ em đang leo núi ạ', 'Có ai vừa đi qua à?'], arrive: ['Ối! Hết thang mà không ai báo', 'Tập thể dục xong rồi, đi ăn thôi'] },
    vui: ['Trời đẹp quá, đi tiếp đi!', 'Hồng Kông ơi, mình đến đây!', 'Vui quá, quên cả ba lô nặng', 'Hôm nay không có họp!'], met: ['Cho mình ngồi 5 phút. Hoặc 50.', 'Chân ơi, cố lên, sắp được nằm rồi', 'Ba lô này ai xếp mà nặng thế?', 'Pin mình còn 3 phần trăm'], doi: ['Mùi gì thơm thế nhỉ?', 'Bụng mình vừa lên tiếng đấy', 'Ăn trước, tính sau!', 'Một lồng nữa thôi, hứa đấy'], wow: ['Ôi đẹp thế này cơ á?!', 'Khoan, cho mình ngắm thêm tí', 'Há mồm từ nãy đến giờ', 'Ảnh trên mạng còn thua'],
    lanh: ['Điều hoà ở đây không biết đùa', 'Áo khoác đâu? À, ở nhà', 'Ngoài đường hè, trong nhà Bắc Cực', 'Răng mình đang gõ nhịp đây này'], so: ['Mẹ ơi, con muốn về!', 'Cao quá! Sao cao thế?!', 'Mình ổn. Mình KHÔNG ổn.', 'Ai cho mình nắm tay với!'], no: ['Hết chỗ rồi. À, còn chỗ cho chè', 'Quần này hôm qua vừa cơ mà?', 'Lăn về khách sạn cho nhanh', 'No quá, thở cũng phải xin phép'], chup: ['Một, hai, ba... mở mắt ra!', 'Tấm nữa! Tấm này nhắm mắt rồi', 'Góc này ăn ảnh đấy', 'Chụp 87 tấm, đăng một tấm'],
    meo: ['Meo. (Dịch: đói)', 'Meo? (Dịch: đến chưa?)', 'Meo! (Dịch: chụp tớ đi)']
  };

  /* ================================================================ ride */
  function create(map, sfx, opt) {
    opt = opt || {}; T = (map && map.THREE) || root.THREE; mats();
    const scene = map.scene, camera = map.camera, group = new T.Group(); group.name = 'ride'; scene.add(group);
    U = opt.scale || map.unit || 2.4;
    const calm = opt.calm !== undefined ? opt.calm : !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const TR = buildTraveller(), B = TR.b; group.add(TR.group); TR.group.visible = false;
    const anchor = new T.Object3D(); group.add(anchor); anchor.name = 'ride-anchor';
    const rigs = {}, cv0 = opt.canvas || map.canvas || (map.renderer && map.renderer.domElement) || (root.document && document.querySelector('canvas'));
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const snd = n => { try { if (sfx && sfx.play) sfx.play(n); } catch (e) {} }, sloop = n => { try { if (sfx && sfx.loop) sfx.loop(n); } catch (e) {} };

    /* ---- particles (one InstancedMesh) and blob shadows (one more) */
    const NP = 72, pts = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), puffMat(), NP); pts.frustumCulled = false; pts.instanceMatrix.setUsage(T.DynamicDrawUsage); pts.instanceColor = new T.InstancedBufferAttribute(new Float32Array(NP * 3).fill(1), 3); group.add(pts);
    const P = { x: new Float32Array(NP), y: new Float32Array(NP), z: new Float32Array(NP), vx: new Float32Array(NP), vy: new Float32Array(NP), vz: new Float32Array(NP), r: new Float32Array(NP), life: new Float32Array(NP), age: new Float32Array(NP).fill(9), g: new Float32Array(NP) }; let pi = 0, live = 0;
    const cols = {}, colOf = c => cols[c] || (cols[c] = new T.Color(c)); pts.instanceMatrix.array.fill(0); for (let i = 0; i < NP; i++) pts.instanceMatrix.array[i * 16 + 15] = 1;
    function emit(x, y, z, col, r, life, vx, vy, vz, g) { const i = pi = (pi + 1) % NP; P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx * U; P.vy[i] = vy * U; P.vz[i] = vz * U; P.r[i] = r * U; P.life[i] = life; P.age[i] = 0; P.g[i] = (g || 0) * U; const c = colOf(col), a = pts.instanceColor.array; a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; pts.instanceColor.needsUpdate = true; live = 1; }
    function particles(dt) {
      pts.visible = !!live; if (!live) return; const m = pts.instanceMatrix.array; let any = 0;
      for (let i = 0; i < NP; i++) { const o = i * 16; if (P.age[i] >= P.life[i]) { m[o] = m[o + 5] = m[o + 10] = 0; continue; } any = 1; P.age[i] += dt; const k = P.age[i] / P.life[i], s = P.r[i] * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85 * (k - 0.15) / 0.85) * (0.75 + 0.6 * k); P.vy[i] -= P.g[i] * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt; m[o] = m[o + 5] = m[o + 10] = max(0, s); m[o + 12] = P.x[i]; m[o + 13] = P.y[i]; m[o + 14] = P.z[i]; }
      live = any; pts.instanceMatrix.needsUpdate = true;
    }
    const shTex = (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 32, i = (y * n + x) * 4; d[i] = 18; d[i + 1] = 16; d[i + 2] = 40; d[i + 3] = 150 * (1 - sm(0.25, 1, r)); } const t = new T.DataTexture(d, n, n); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
    const sh = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 5); sh.frustumCulled = false; sh.renderOrder = 1; group.add(sh); sh.instanceMatrix.array.fill(0); for (let i = 0; i < 5; i++) sh.instanceMatrix.array[i * 16 + 15] = 1;
    const gy = (x, z, d) => { let y = d; try { const v = map.groundY ? map.groundY(x, z) : 0; if (isFinite(v)) y = v; } catch (e) {} return y; };
    function blob(i, x, y, z, rx, rz, yaw) { const o = i * 16, m = sh.instanceMatrix.array, c = cos(yaw), s = sin(yaw); m[o] = c * rx; m[o + 2] = -s * rx; m[o + 5] = 1; m[o + 8] = s * rz; m[o + 10] = c * rz; m[o + 12] = x; m[o + 13] = y + 0.02 * U; m[o + 14] = z; }

    /* ---- state */
    const W = { x: 0, y: 0, z: 0, yaw: 0, sc: 1 };                                         // traveller on the ground
    let place0 = null, mood = 'vui', shown = 'vui', blinkAt = 2, sw = 0, emo = null, emoT = 0, emoD = 0, idleT = 0, idleAct = 0, idleNext = 3, clock = 0, cur = null, queue = null, manual = false, inAuto = false, dead = false, stamp = 0, night = 0;
    const phys = { a: 0, va: 0, h: 0, vh: 0, px: 0, py: 0, pz: 0, ax: 0, ay: 0, ok: 0 };      // dangling cups and hat: two springs
    const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), e1 = new T.Euler(0, 0, 0, 'YXZ'), tp = new T.Vector3(), hnd = new T.Vector3();
    neutral(); S.legUp = 0; S.legSp = 0;

    function applyTraveller(dt, t, camYaw) {                                               // S -> bones; group transform is already set, camYaw = camera direction relative to the body
      TR.rest(); const M = MOODS[S.mood || mood] || MOODS.vui, name = S.mood || mood;
      if (name !== shown) { shown = name; sw = 0.09; } sw = max(0, sw - dt);
      if ((blinkAt -= dt) < 0) blinkAt = 1.6 + 3 * rnd(); const bl = blinkAt < 0.11 || sw > 0 ? 0.1 : 1;
      const w = S.walk, st = S.stride, q = S.q, sq = 1 / Math.sqrt(max(0.3, q));
      B.hip.position.y += (abs(cos(w)) * 0.045 - 0.01) * st; B.hip.scale.set(sq, q, sq); B.hip.rotation.x = S.lean; B.hip.rotation.z = 0.09 * sin(w) * st + (S.shiver ? 0.03 * sin(t * 47) * S.shiver : 0);
      for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, l = i ? B.legR : B.legL, f = i ? B.footR : B.footL, p = w + (i ? PI : 0); l.rotation.x = -sin(p) * 0.85 * st - S.sit * 1.4; l.position.y += max(0, cos(p)) * 0.03 * st; l.rotation.z = s * 0.95 * (S.legSp || 0); f.rotation.x = max(0, cos(p)) * 0.4 * st; if (S.legs < 0.5) show(l, 0); }
      if (S.legUp) { B.legR.rotation.x = 1.1 * S.legUp; B.footR.rotation.x = 0.5 * S.legUp; }
      show(B.flipL, S.flipL); show(B.flipR, S.flipR); B.body.rotation.y = 0.12 * sin(w) * st;
      B.armL.rotation.set(S.aLx, 0, S.aLz); B.armR.rotation.set(S.aRx, 0, -S.aRz); show(B.phone, S.phone); show(B.noodle, S.noodle); if (S.noodle) B.noodle.rotation.x = -S.aLx; show(B.stick, S.stick); show(B.vee, S.vee); if (S.phone) { B.phone.rotation.x = -S.aLx - 0.35; B.phone.scale.setScalar(1.35); } if (S.stick) B.stick.rotation.x = 0;
      const br = 1 + 0.012 * sin(t * 2.6); B.belly.scale.set(S.belly * br, 1 + (S.belly - 1) * 0.6, S.belly * br * (S.belly > 1 ? 1.12 : 1)); B.belly.position.z += (S.belly - 1) * 0.03;
      if (S.cam) { B.cam.position.y += 0.33 * S.cam; B.cam.position.z += 0.1 * S.cam; } else B.cam.position.z += (S.belly - 1) * 0.12;
      show(B.pack, S.pk);
      const ly = clamp(camYaw, -1.25, 1.25) * S.look; B.head.rotation.set(S.hx - camPit * 0.62 * (S.look > 0 ? min(1, S.look * 1.5) : 0) * max(0, cos(camYaw)) - S.lean * 0.8, S.hy + ly, S.hz); if (S.shiver) B.head.rotation.y += 0.05 * sin(t * 53) * S.shiver;
      B.hat.rotation.set(-0.3 + phys.h * 0.5, S.hatR, phys.a * 0.12); B.hat.position.z -= 0.03; B.hat.position.y += 0.012 + 0.32 * S.hat + max(0, -phys.h) * 0.1;
      if (S.cup) { B.cupL.rotation.set(phys.h, 0, 0.16 + phys.a); B.cupR.rotation.set(phys.h * 0.9, 0, -0.16 + phys.a * 1.1); } else { show(B.cupL, S.cup === 0 && S.legs < 0.5 ? 1 : 0.8); B.cupR.rotation.z = phys.a; }
      B.pillow.rotation.x = phys.h * 0.3;
      // face
      const es = M.es || 1; for (let i = 0; i < 2; i++) {
        const k = i ? -1 : 1, E = M.e === 'wink' ? (i ? 'arc' : 'eye') : M.e, e = i ? B.eyeR : B.eyeL, bg = i ? B.bigR : B.bigL, sr = i ? B.starR : B.starL, a = i ? B.arcR : B.arcL, ld = i ? B.lidR : B.lidL, bw = i ? B.browR : B.browL, pp = i ? B.pupR : B.pupL;
        show(e, E === 'eye' ? es : 0); if (E === 'eye') e.scale.y *= bl; show(bg, E === 'big' ? 1 : 0); if (E === 'big') { bg.scale.y *= sw > 0 ? 0.2 : 1; pp.position.x = 0.012 * -k + 0.01 * sin(t * 31) + S.lx * 0.02; pp.position.y = 0.028 * (S.ly || 0) + 0.008 * cos(t * 27); }
        show(sr, E === 'star' ? 1.05 + 0.12 * sin(t * 11) : 0); sr.rotation.z = 0.2 * sin(t * 5) * k; show(a, E === 'arc' ? 1.1 : 0); show(ld, M.lid ? 1 : 0); bw.position.y += M.by; bw.rotation.z = -k * M.bt;
      }
      for (let i = 0; i < MOUTHS.length; i++) { const n = MOUTHS[i]; show(B[n], n === M.m ? (M.ms || 1) * (n === 'o' || n === 'teeth' ? 1 + 0.07 * sin(t * 19) : 1) : 0); } if (sw > 0) B[M.m].scale.y *= 0.4;
      show(B.cheeks, M.blue ? 0 : M.ck || 1); show(B.blue, M.blue ? 1 : 0); show(B.drool, M.drool ? 1 : 0); B.drool.scale.y *= 1 + 0.35 * sin(t * 3); show(B.sweat, M.sweat ? 1 : 0); B.sweat.position.y -= 0.12 * ((t * 0.9) % 1);
      // suitcase and cat
      show(B.case, S.cs); if (S.cs) { B.case.position.set(S.cx, S.cy + (S.cw ? 0.016 * abs(sin(w * 2.7)) * st : 0), S.cz); B.case.rotation.set(S.cp + S.cr, S.yaw && S.cw ? -S.yaw : 0, S.cw ? 0.06 * sin(w * 1.3) * st : 0); const pc = S.cat; B.lid.rotation.x = -1.9 * sm(0, 0.5, pc) - 0.06 * sin(t * 3); B.cat.position.y += -0.16 + 0.19 * pc; B.cat.rotation.z = 0.12 * sin(t * 1.7) * pc; B.cat.rotation.y = 0.5 * sin(t * 0.8) * pc; show(B.cat, pc > 0.02 ? 1 : 0); B.catEye.scale.y = (t * 0.31) % 1 > 0.94 ? 0.1 : 1; }
    }
    function physics(dt, x, y, z, yaw) {                                                   // springs driven by how the body moves
      if (!phys.ok || dt <= 0) { phys.px = x; phys.py = y; phys.pz = z; phys.ok = 1; return; }
      const vx = (x - phys.px) / dt / U, vz = (z - phys.pz) / dt / U, vy = (y - phys.py) / dt / U; phys.px = x; phys.py = y; phys.pz = z; const f = clamp(vx * sin(yaw) + vz * cos(yaw), -6, 6), s = clamp(vx * cos(yaw) - vz * sin(yaw), -6, 6);
      const n = min(4, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { phys.va += (-90 * (phys.a + s * 0.1) - 7 * phys.va) * h; phys.a += phys.va * h; phys.vh += (-90 * (phys.h - f * 0.1 - clamp(vy, -5, 5) * 0.07) - 7 * phys.vh) * h; phys.h += phys.vh * h; } phys.a = clamp(phys.a, -1.1, 1.1); phys.h = clamp(phys.h, -1.1, 1.1);
    }
    const camYawTo = (x, z) => Math.atan2(camera.position.x - x, camera.position.z - z);

    /* ---- idle and emotes */
    function emotePose(k, m, t) {                                                          // k seconds into it
      const j = bump(0, 0.36, k), q = bump(0.36, 0.5, k) + bump(-0.1, 0.08, k);
      if (m === 'vui') { const c = k % 0.62, a = bump(0, 0.42, c); S.y = 0.3 * a; S.q = 1 + 0.1 * a - 0.16 * bump(0.42, 0.6, c); S.aLz = S.aRz = 0.5 + 2.1 * a; S.cat = 1; }
      else if (m === 'met') { S.lean = 0.3; S.hz = 0.3 + 0.05 * sin(t * 2.4); S.hx = 0.12; S.q = 0.88 + 0.035 * sin(t * 5); S.aLx = S.aRx = -0.3; S.aLz = S.aRz = 0.02; S.roll = 0.05; S.look = 0.9; S.tongue = 1; S.cat = 0.3; }
      else if (m === 'doi') { S.aLx = S.aRx = -0.75; S.aLz = S.aRz = -0.28; S.belly = 0.86 + 0.04 * sin(t * 20); S.hz = 0.14 * sin(t * 2.2); S.hx = -0.05; S.cat = 1; }
      else if (m === 'wow') { S.y = 0.36 * j; S.q = 1 + 0.14 * j - 0.2 * bump(0.36, 0.5, k); S.aLz = S.aRz = 2.5 + 0.15 * sin(t * 16); S.hx = -0.12; S.hat = 0.55 * bump(0.04, 0.55, k); S.cat = 1; }
      else if (m === 'lanh') { S.shiver = 1; S.aLx = S.aRx = -1.15; S.aLz = S.aRz = -0.62; S.q = 0.93; S.sc = 1; S.x = 0.012 * sin(t * 50); S.cat = 0.04; }
      else if (m === 'so') { S.y = 0.45 * j; S.shiver = 1; S.aLz = S.aRz = 2.3 + 0.2 * sin(t * 31); S.hat = 1.0 * bump(0.02, 0.6, k) + 0.12; S.legSp = 0.35 * j; S.cat = 0.04; S.q = 1 + 0.16 * j - 0.1 * bump(0.36, 0.5, k); }
      else if (m === 'no') { S.belly = 1 + 0.62 * back(min(1, k * 2.4)) + 0.03 * sin(t * 4); S.lean = -0.17; S.aLz = S.aRz = 0.95; S.aLx = S.aRx = -0.35; S.roll = 0.09 * sin(t * 2.4); S.q = 0.96; S.cat = 0.7; }
      else if (m === 'chup') { S.stick = 1; S.aRx = -0.55; S.aRz = 2.15; S.vee = 1; S.aLz = 2.55; S.aLx = -0.35; S.hz = 0.24; S.roll = -0.1; S.y = 0.1 * j; S.cat = 1; S.q = 1 + 0.05 * sin(t * 6); }
    }
    function idlePose(dt, t) {
      idleT += dt; S.q = 1 + 0.018 * sin(t * 2.6); S.hz = 0.06 * sin(t * 0.9); S.aLz = S.aRz = 0.3 + 0.03 * sin(t * 2.6); S.cat = 0.35 + 0.35 * sm(0.3, 0.9, sin(t * 0.7)); if (calm) return;
      if (idleT > idleNext) { idleAct = 1 + Math.floor(rnd() * 4); idleT = 0; idleNext = 2.6 + rnd() * 3.5; }
      const k = idleT; if (idleAct === 1) { S.hy = 0.8 * plat(0, 0.25, 0.8, 1.05, k) - 0.8 * plat(1.0, 1.25, 1.8, 2.05, k); S.look = 0.6; } else if (idleAct === 2) { const a = plat(0, 0.25, 1.1, 1.4, k); S.cam = a; S.aLx = S.aRx = -2.1 * a; S.aLz = S.aRz = lerp(0.3, -0.45, a); if (k > 0.7 && k - dt <= 0.7) { snd('click'); flash(); } }
      else if (idleAct === 3) { const h = bump(0, 0.3, k) + bump(0.34, 0.6, k); S.y = 0.09 * h; S.q += 0.06 * h; } else if (idleAct === 4) { const a = plat(0, 0.2, 1.3, 1.6, k); S.aLz = 0.3 + (2.2 + 0.4 * sin(t * 13)) * a; S.vee = 0; }
    }
    function flash() { const y = camYawTo(W.x, W.z); emit(W.x + sin(y) * 0.4 * U, W.y + 0.62 * U, W.z + cos(y) * 0.4 * U, '#ffffff', 0.34, 0.16, 0, 0, 0, 0); }

    /* ---- a ride */
    const curve = { c: null, L: 1, rev: false };
    function fallbackPath(a, b, arc) { const p = v1.copy(a).lerp(b, 0.5); p.y += arc; const c = new T.QuadraticBezierCurve3(a.clone(), p.clone(), b.clone()); return { getPointAt: (u, o) => c.getPointAt(u, o), getTangentAt: (u, o) => c.getTangentAt(u, o), length: c.getLength() }; }
    const AMB = { maybay: 'plane', mtr: 'mtr', bus: 'bus', dingding: 'dingding', pha: 'pha', phadao: 'phadao', captreo: 'captreo', taxi: 'taxi' }; function twin(id, on) { if (map.setAmbient && AMB[id]) try { map.setAmbient({ [AMB[id]]: on }); } catch (e) {} }   // the background copy steps aside for the hero
    function trim(c, id) {                                                                // the walk to and from the station is one big hop
      const g = c && c.segments; if (!g || !g.length || g[0].u0 === undefined || V[id].foot) return c; const road = id === 'bus' || id === 'taxi', walk = k => k === 'bo' || (!road && k === 'duong'); let i = 0, j = g.length - 1;
      while (i < g.length && walk(g[i].kind)) i++; while (j > i && walk(g[j].kind)) j--; if (i > j) return c; const u0 = g[i].u0, u1 = g[j].u1, w = u1 - u0; if (!(w > 0.02) || w > 0.999) return c;
      return { getPointAt: (u, o) => c.getPointAt(u0 + u * w, o), getTangentAt: (u, o) => c.getTangentAt(u0 + u * w, o), length: (typeof c.length === 'number' ? c.length : c.getLength()) * w };
    }
    function posOf(id, out) { try { const p = typeof id === 'string' ? map.pos(id) : id; if (p) return out.copy(p); } catch (e) {} return out.set(W.x, W.y, W.z); }
    function P0(s, out) { // point with linear extension beyond both ends
      if (s < 0) { cur.c.getPointAt(0, out); cur.c.getTangentAt(0, tp); return out.addScaledVector(tp, s * cur.L); } if (s > 1) { cur.c.getPointAt(1, out); cur.c.getTangentAt(1, tp); return out.addScaledVector(tp, (s - 1) * cur.L); } return cur.c.getPointAt(s, out);
    }
    const yawAt = s => { cur.c.getTangentAt(clamp(s, 0.0005, 0.9995), tp); if (tp.x * tp.x + tp.z * tp.z < 1e-5) return cur.yaw || 0; return Math.atan2(tp.x, tp.z); };
    function rigOf(id) { if (!rigs[id]) { const R = new Rig(); V[id].build(R); R.build(); R.group.visible = false; group.add(R.group); rigs[id] = R; } return rigs[id]; }
    // context handed to the vehicle scripts (one object, reused)
    const o = {
      u: 0, pu: 0, t: 0, dt: 0, s: 0, k: 0, L: 1, side: 1, b: null, r: rnd, sfx: snd, acc: 0, pw: 0,
      hit(a) { return o.pu < a && o.u >= a; }, every(d) { return Math.floor(o.t / d) !== Math.floor((o.t - o.dt) / d); }, hitw(w) { const h = Math.floor(w / PI) !== Math.floor(o.pw / PI); o.pw = w; return h; },
      puff(x, y, z, col, r, life, vx, vy, vz, g) { const c = cos(cur.yaw), n = sin(cur.yaw), G0 = cur.R.group.position; emit(G0.x + (x * c + z * n) * U, G0.y + y * U, G0.z + (-x * n + z * c) * U, col, r, life, (vx || 0) * c + (vz || 0) * n, vy || 0, -(vx || 0) * n + (vz || 0) * c, g); },
      train(n, gap, dive, depth) { // cars follow the line one behind another; dive(s) sinks them
        const g0 = cur.R.group, c = cos(cur.yaw), q = sin(cur.yaw), ps = cur.pitch; for (let i = 0; i < n; i++) { const si = o.s - i * gap * U / cur.L, cr = o.b[CN[i]]; P0(si, v2); let y = 0, p = 0; if (dive) { y = dive(si) * depth; const e = 0.25 * U / cur.L; p = -Math.atan2((dive(si + e) - dive(si - e)) * depth, 0.5); } const dx = (v2.x - g0.position.x) / U, dz = (v2.z - g0.position.z) / U; cr.position.set(dx * c - dz * q, (v2.y - g0.position.y) / U + y, dx * q + dz * c); cur.c.getTangentAt(clamp(si, 0.0005, 0.9995), tp); cr.rotation.set(p - Math.atan2(tp.y, Math.hypot(tp.x, tp.z)), i ? wrap(yawAt(si) - cur.yaw) : 0, 0); }
      },
      hand() { B.handL.updateWorldMatrix(true, false); v3.set(0, -0.03, 0.06); B.handL.localToWorld(v3); const g0 = cur.R.group.position, c = cos(cur.yaw), q = sin(cur.yaw), dx = (v3.x - g0.x) / U, dz = (v3.z - g0.z) / U; return hnd.set(dx * c - dz * q, (v3.y - g0.y) / U, dx * q + dz * c); },
      pin(b, s, flat) { P0(s, v2); const g0 = cur.R.group.position, c = cos(cur.yaw), q = sin(cur.yaw), dx = (v2.x - g0.x) / U, dz = (v2.z - g0.z) / U; b.position.set(dx * c - dz * q, (v2.y - g0.y) / U, dx * q + dz * c); b.rotation.set(0, wrap(yawAt(s) - cur.yaw), 0); }
    };
    function place(id, opts) {
      if (cur) endRide(true); posOf(id, v1); W.x = v1.x; W.y = v1.y; W.z = v1.z; W.yaw = camYawTo(W.x, W.z); place0 = id; phys.ok = 0; TR.group.visible = true; idleT = 0; idleAct = 0; mood = opts && opts.mood || 'vui';
      popT = opts && opts.quiet ? 9 : 0; if (popT === 0) snd('pop'); return api;
    }
    let popT = 9, camPit = 0;
    function go(by, from, to, op) {
      op = op || {}; if (cur) endRide(true); if (!op._leg && queue) { queue.dead = true; queue = null; }
      return new Promise(res => {
        let R, c; const def = V[by] ? V[by] : V[FALL], id = V[by] ? by : FALL;
        try {
          posOf(from, v3); const a = v3.clone(), bb = posOf(to, v2).clone(); try { c = trim(map.path(id, from, to), id); } catch (e) {} if (!c || !c.getPointAt) c = fallbackPath(a, bb, def.air ? a.distanceTo(bb) * 0.25 : 0);
          let L = c.length; if (typeof L === 'function') L = c.getLength ? c.getLength() : 0; if (!(L > 1e-4)) L = max(0.01, a.distanceTo(bb)); R = rigOf(id);
          for (const k in rigs) if (rigs[k] !== R) rigs[k].group.visible = false;
          const sp = clamp(+op.speed || 1, 0.25, 8), q = !!op.quick; cur = { id, def, R, c, L, a, bb, res, op, t: 0, sp, B0: q ? 0.5 : 0.75, G0: def.dur * clamp(0.8 + 0.012 * L / U, 0.85, 1.15) * (q ? 0.86 : 1), A0: q ? 0.42 : 0.85, stage: '', yaw: 0, pitch: 0, k: 0, side: 1, from, to, quick: q, said: 0 };
          cur.yaw = yawAt(0.002); let sum = 0; for (let i = 1; i < 8; i++) sum += wrap(yawAt((i + 0.6) / 9) - yawAt((i - 0.4) / 9)); const camSide = Math.sign(sin(camYawTo(v3.x, v3.z) - cur.yaw)) || 1; cur.side = def.foot || id === 'thangcuon' || id === 'phadao' || id === 'pha' || id === 'leonui' || id === 'captreo' ? camSide : abs(sum) > 0.3 ? Math.sign(sum) : 1;
          W.x = a.x; W.y = a.y; W.z = a.z; if (!TR.group.visible || !phys.ok) W.yaw = cur.yaw; TR.group.visible = true; R.group.visible = true; popT = 9; emo = null; mood = 'vui'; o.pu = -1; o.u = 0; o.pw = 0; cur.y0 = W.yaw;
          P0(def.prof(0), v1); cur.h0 = Math.hypot(v1.x - a.x, v1.z - a.z); if (op.follow !== false && map.follow) try { map.follow(anchor, { span: (opt.span || 1) * (def.span || 12) }); } catch (e) {} twin(id, false);
          stamp = now(); watch();
        } catch (e) { cur = null; if (root.console) console.warn('Hk.Ride', e); try { place(to, { quiet: true }); } catch (x) {} res({ skipped: true }); }
      });
    }
    const now = () => root.performance ? performance.now() : Date.now(); let wt = 0;
    function watch() { clearTimeout(wt); if (!cur || dead) return; wt = setTimeout(() => { if (!cur) return; if (now() - stamp > 6000 && !(root.document && document.hidden)) endRide(true); else watch(); }, 3000); }  // nobody ticks us: arrive anyway
    function talk(which) { const c = cur, s = c.op.say; if (s === false) return; let x = s && (typeof s === 'string' ? (which === 'mid' ? s : null) : s[which]); if (x === false || x === '') return; if (!x) { if (c.quick && which !== 'mid') return; const b = BANK[c.id][which]; x = pick(c.id + which, b); } say(x, which === 'mid' ? 1900 : which === 'board' ? 1500 : 2200, c.op.onSay); }
    const last = {}; function pick(key, b) { let i = Math.floor(Math.random() * b.length); if (b.length > 1 && i === last[key]) i = (i + 1) % b.length; last[key] = i; return b[i]; }

    function vehiclePose(u, dt, t, frozen) {
      const c = cur, d = c.def, R = c.R; R.rest(); const s = clamp(d.prof(clamp(u, 0, 1)), 0, 1); o.pu = o.u; if (c.first === undefined) { c.first = 1; o.pu = -1; } o.u = u; o.t = t; o.dt = dt; o.s = s; o.b = R.b; o.wheels = R.wheels; o.L = c.L / U; o.side = c.side;
      P0(s, v1); c.yaw = yawAt(s); cur.c.getTangentAt(clamp(s, 0.0005, 0.9995), tp); const pt = Math.atan2(tp.y, Math.hypot(tp.x, tp.z)); c.pitch = pt; const e = clamp(0.35 * U / c.L, 0.004, 0.08), k = wrap(yawAt(s + e) - yawAt(s - e)) / 0.7; c.k += (clamp(k, -2, 2) - c.k) * min(1, dt * 9); o.k = c.k; o.pitch = d.water ? 0 : clamp(pt, -0.1, 1); o.wet = gy(v1.x, v1.z, 1) < 0.06;
      const g = R.group; g.position.copy(v1); const cars = d.build && R.b.c0; g.rotation.set(cars || d.hang || d.foot || d.water ? 0 : -(c.id === 'thangcuon' ? clamp(pt, -0.1, 0.5) : pt) * (d.air ? 0.8 : 1), c.yaw, 0); if (d.hang) { const lo = gy(v1.x, v1.z, -9) + (d.hang * (d.size || 1) + 0.12) * U; if (lo > g.position.y) g.position.y = lo; } g.scale.setScalar(U * (d.size || 1)); d.anim(o);
    }
    function seatWorld(out) { const d = cur.def, R = cur.R, sb = d.hang ? R.b.sw : d.cars || R.b.c0 ? R.b.c0 : R.b.top || R.b.body || R.b.boat || R.b.fr || R.root; return sb; }
    const seatOff = new T.Vector3(); let seatB = null;
    function seatM() { // world position + rotation of the seat -> v1,q1
      const d = cur.def, R = cur.R; seatB = seatWorld(); seatB.updateWorldMatrix(true, false); seatOff.set(d.seat[0], d.seat[1], d.seat[2]);
      let p = seatB, y = 0; while (p && p !== R.root) { seatOff.x -= p.rx; seatOff.y -= p.ry; seatOff.z -= R.b.c0 === p ? 0 : p.rz; p = p.parent; }
      v1.copy(seatOff); seatB.localToWorld(v1); R.group.getWorldQuaternion(q1); p = seatB; q2.identity(); while (p && p !== R.root) { e1.copy(p.rotation); q2.premultiply(tq.setFromEuler(e1)); p = p.parent; } q1.multiply(q2);
    }
    const tq = new T.Quaternion();
    function seatTraveller(dt, t) {
      const d = cur.def, sc = d.seat[3] * S.sc * U; seatM(); v2.set(S.x, S.y, S.z).applyQuaternion(q1).multiplyScalar(U); TR.group.position.copy(v1).add(v2); e1.set(S.pitch, S.yaw, S.roll, 'YXZ'); q1.multiply(tq.setFromEuler(e1)); TR.group.quaternion.copy(q1); TR.group.scale.setScalar(sc);
      const p = TR.group.position, hy = cur.yaw + S.yaw + (cur.id === 'taxi' ? cur.R.b.chas.rotation.y : 0); physics(dt, p.x, p.y, p.z, hy);
      // turn the whole body a little to the camera so that the face is seen
      let cy = wrap(camYawTo(p.x, p.z) - hy); if (!d.foot && d !== V.leonui && d !== V.thangcuon) { const tw = clamp(cy, -1.25, 1.25) * 0.72 * (S.look > 0 ? 1 : 0); TR.group.rotateY(tw); cy = wrap(cy - tw); } applyTraveller(dt, t, cy);
    }
    function hopTo(x0, y0, z0, x1, y1, z1, k, h, yaw0, yaw1, s0, s1, dt, t) { // arc with squash and stretch
      const g = TR.group; S.q = 1 + 0.2 * bump(0.02, 0.5, k) - 0.05; const y = lerp(y0, y1, k) + 4 * h * k * (1 - k); g.position.set(lerp(x0, x1, k), y, lerp(z0, z1, k)); const yw = yaw0 + wrap(yaw1 - yaw0) * sm(0, 0.8, k); g.rotation.set(0, yw, 0); g.scale.setScalar(lerp(s0, s1, k) * U); S.legSp = 0.4 * bump(0, 1, k); S.aLz = S.aRz = 0.4 + 2.3 * bump(0, 0.9, k); S.hat = 0.45 * bump(0.45, 1, k); physics(dt, g.position.x, y, g.position.z, yw); applyTraveller(dt, t, wrap(camYawTo(g.position.x, g.position.z) - yw));
    }
    let landed = false;
    function rideStep(dt, t) {
      const c = cur, d = c.def; c.t += dt * c.sp; const tb = c.B0, tg = c.G0, ta = c.A0, x = c.t; let k; neutral(); S.legUp = 0; S.legSp = 0; const foot = d.foot;
      if (c.stage === '') { c.stage = 'b'; talk('board'); if (!foot) { snd('pop'); if (c.id === 'mtr' || c.id === 'aex' || c.id === 'tauheo') snd('doors'); } }
      if (x < tb) { // vehicle pops out of nothing, the traveller winds up and jumps in
        const g = c.R.group; if (foot) { const kk = min(1, x / (tb * 0.55)); vehiclePose(0, dt, t); const ty = c.y0 + wrap(c.yaw - c.y0) * sm(0, 1, kk); neutral(); S.legUp = 0; S.legSp = 0; S.cam3 = 0; P0(d.prof(0), v1); S.q = 1 - 0.18 * bump(0.5, 1, x / tb); S.mood = 'vui'; S.aLz = 0.3 + 2 * plat(0, 0.3, 0.6, 0.9, x / tb); S.cz = lerp(-0.12, -0.44, kk); S.cr = -0.35 * kk; S.cx = lerp(0.36, -0.2 * c.side, kk); TR.group.position.set(lerp(c.a.x, v1.x, x / tb), lerp(c.a.y, v1.y, x / tb) + 0.12 * U * bump(0, 0.4, x / tb), lerp(c.a.z, v1.z, x / tb)); TR.group.rotation.set(0, ty, 0); TR.group.scale.setScalar(U); physics(dt, TR.group.position.x, TR.group.position.y, TR.group.position.z, ty); applyTraveller(dt, t, wrap(camYawTo(v1.x, v1.z) - ty)); }
        else {
          vehiclePose(0, 0, t); const sc = back(min(1, x / (tb * 0.42))), z0 = tb * 0.42, wob = ring((x - tb * 0.97) * 1.2, 20, 5); g.scale.multiplyScalar(sc); g.scale.y *= 1 + 0.12 * bump(0, tb * 0.42, x); g.updateMatrixWorld(true); neutral(); S.legUp = 0; S.legSp = 0;
          const j0 = tb * 0.36; if (x < j0) { const kk = x / j0; S.q = 1 - 0.26 * bump(0.25, 1.05, kk); S.mood = 'wow'; S.cs = 1 - sm(0.6, 1, kk); S.cat = 1; S.aLz = S.aRz = 0.3 + 0.8 * kk; const yw = c.y0; TR.group.position.set(c.a.x, c.a.y, c.a.z); TR.group.rotation.set(0, yw, 0); TR.group.scale.setScalar(U); physics(dt, c.a.x, c.a.y, c.a.z, yw); applyTraveller(dt, t, wrap(camYawTo(c.a.x, c.a.z) - yw)); c.hop = 0; }
          else { if (!c.hop) { c.hop = 1; snd('hop'); for (let i = 0; i < 5; i++) emit(c.a.x, c.a.y + 0.05 * U, c.a.z, '#e8dcc8', 0.09, 0.4, (rnd() - 0.5) * 2, 0.6, (rnd() - 0.5) * 2, 1); } k = (x - j0) / (tb - j0); seatM(); S.cs = 0; S.mood = 'vui'; const hh = max(0.7 * U, (v1.y - c.a.y) * 0.45 + 0.4 * U + c.h0 * 0.12); hopTo(c.a.x, c.a.y, c.a.z, v1.x, v1.y - (d.hang ? 0 : 0), v1.z, k, hh, c.y0, c.yaw + clamp(wrap(camYawTo(v1.x, v1.z) - c.yaw), -1.25, 1.25) * 0.72, 1, d.seat[3], dt, t); }
        }
      } else if (x < tb + tg) {
        if (c.stage === 'b') { c.stage = 'g'; sloop(d.loop); if (!foot) { snd('boing'); } if (c.id === 'maybay') snd('plane'); }
        const u = (x - tb) / tg; if (!c.said && u > (c.quick ? 0.2 : d.midAt || 0.4)) { c.said = 1; talk('mid'); }
        vehiclePose(u, dt, t); const sb = bump(-0.02, 0.05, u); if (!foot && sb) c.R.group.scale.y *= 1 - 0.13 * sb; seatTraveller(dt, t);
      } else {
        if (c.stage !== 'a') { if (c.stage === 'b') { c.stage = 'g'; } c.stage = 'a'; sloop(null); vehiclePose(1, 0, t); neutral(); S.legUp = 0; S.legSp = 0; seatM(); c.sx = v1.x; c.sy = v1.y; c.sz = v1.z; c.syaw = c.yaw + (foot ? 0 : clamp(wrap(camYawTo(v1.x, v1.z) - c.yaw), -1.25, 1.25) * 0.72); if (!foot) snd('hop'); W.x = c.bb.x; W.y = c.bb.y; W.z = c.bb.z; W.yaw = camYawTo(W.x, W.z); landed = false; }
        const y = x - tb - tg, hop = c.quick ? 0.32 : 0.44; vehiclePose(1, 0, t); if (d.land && !c.quick) d.land(min(1, y / 0.7), c.R.b, t); neutral(); S.legUp = 0; S.legSp = 0; const out = back(1 - clamp((y - hop * 0.75) / 0.26, 0, 1)); c.R.group.scale.multiplyScalar(max(0.0001, y > hop * 0.75 + 0.26 ? 0 : out)); if (foot) c.R.group.scale.setScalar(0.0001);
        k = min(1, y / hop); S.mood = 'vui'; S.cs = foot ? 1 : sm(0.7, 1, k);
        if (k < 1) hopTo(c.sx, c.sy, c.sz, W.x, W.y, W.z, k, foot ? 0.12 * U : max(0.55 * U, abs(c.sy - W.y) * 0.4 + 0.35 * U), c.syaw, W.yaw, d.seat[3], 1, dt, t);
        else {
          if (!landed) { landed = true; snd('boing'); talk('arrive'); for (let i = 0; i < 8; i++) emit(W.x, W.y + 0.05 * U, W.z, '#fff3df', 0.1, 0.45, cos(i * 0.785) * 1.9, 0.6, sin(i * 0.785) * 1.9, 1); if (!foot && Math.hypot(c.R.group.position.x - W.x, c.R.group.position.z - W.z) > 1.1 * U) for (let i = 0; i < 6; i++) emit(c.R.group.position.x, c.R.group.position.y + 0.4 * U, c.R.group.position.z, '#ffffff', 0.17, 0.5, (rnd() - 0.5) * 2.4, 1, (rnd() - 0.5) * 2.4, 0); }
          const z = y - hop, a = z / max(0.01, ta - hop); S.q = 1 - 0.34 * bump(-0.02, 0.17, z) + 0.13 * bump(0.17, 0.34, z); S.aLz = S.aRz = 0.4 + 2.1 * sm(0.12, 0.3, z); S.mood = 'vui'; S.cat = sm(0.1, 0.3, z); S.y = 0.1 * bump(0.17, 0.34, z); grounded(dt, t);
          if (y >= ta) endRide(false);
        }
      }
    }
    function grounded(dt, t) { const g = TR.group; g.position.set(W.x + S.x * U, W.y + S.y * U, W.z); g.rotation.set(S.pitch, W.yaw + S.yaw, S.roll); g.scale.setScalar(U * S.sc); physics(dt, g.position.x, g.position.y, g.position.z, W.yaw); applyTraveller(dt, t, wrap(camYawTo(W.x, W.z) - W.yaw - S.yaw)); }
    function endRide(skipped) {
      const c = cur; if (!c) return; cur = null; clearTimeout(wt); twin(c.id, true); sloop(null); c.R.group.visible = false; W.x = c.bb.x; W.y = c.bb.y; W.z = c.bb.z; W.yaw = camYawTo(W.x, W.z); place0 = c.to; idleT = 0; idleAct = 0; idleNext = 1.4; mood = 'vui'; phys.ok = 0; TR.group.position.set(W.x, W.y, W.z);
      if (skipped) { snd('pop'); popT = 0; for (let i = 0; i < 7; i++) emit(W.x, W.y + 0.4 * U, W.z, '#ffffff', 0.15, 0.4, (rnd() - 0.5) * 3, 0.8, (rnd() - 0.5) * 3, 0); }
      if (!queue && map.follow && c.op.follow !== false) try { map.follow(null); } catch (e) {}
      c.res({ skipped: !!skipped });
    }
    async function legs(list, op) {
      op = op || {}; if (cur) endRide(true); if (queue) queue.dead = true; const q = queue = { dead: false }; let sk = false;
      try { for (let i = 0; i < list.length && !q.dead && !dead; i++) { const l = list[i]; if (op.onLeg) try { op.onLeg(i, l); } catch (e) {} const r = await go(l.by, l.from, l.to, { speed: op.speed, onSay: op.onSay, follow: op.follow, say: l.say, quick: list.length > 1, _leg: 1 }); sk = sk || r.skipped; if (q.all) { place(list[list.length - 1].to, { quiet: true }); break; } } } finally { if (queue === q) { queue = null; if (map.follow && op.follow !== false) try { map.follow(null); } catch (e) {} } }
      return { skipped: sk || q.dead };
    }

    /* ---- the bubble: DOM, so that the text is as crisp as the page */
    let bub = null, bt = 0, bT = 0, bw = 0, bh = 0, blx = -1, bly = -1, bls = -1, CW = 0, CH = 0, OX = 0, OY = 0; const ins = { top: 0, right: 0, bottom: 0, left: 0 }, dom = opt.bubbles !== false && root.document && (opt.bubbleRoot || (cv0 && cv0.parentElement)), cv = cv0;
    function mkBubble() {
      if (bub || !dom) return; if (getComputedStyle(dom).position === 'static') dom.style.position = 'relative'; bub = document.createElement('div'); bub.setAttribute('aria-hidden', 'true'); bub.className = 'hk-bubble';
      bub.style.cssText = "position:absolute;left:0;top:0;z-index:2;pointer-events:none;box-sizing:border-box;max-width:216px;width:max-content;padding:7px 14px 8px;border-radius:20px;background:#fff;color:#2a1a1e;border:2.5px solid #2a1a1e;box-shadow:0 4px 0 rgba(42,26,30,.22);font:700 16px/1.22 'Baloo 2','Be Vietnam Pro',system-ui,sans-serif;text-align:center;text-wrap:balance;opacity:0;transform-origin:50% 100%;will-change:transform";
      bub.tx = document.createElement('span'); bub.tl = document.createElement('i'); bub.tl.style.cssText = 'position:absolute;left:50%;bottom:-9px;width:13px;height:13px;margin-left:-7px;background:#fff;border:solid #2a1a1e;border-width:0 2.5px 2.5px 0;border-radius:0 0 4px 0;transform:rotate(45deg)'; bub.append(bub.tx, bub.tl); dom.appendChild(bub);
    }
    function measure() { if (!cv) return; CW = cv.clientWidth; CH = cv.clientHeight; OX = cv.offsetLeft; OY = cv.offsetTop; if (bub) { bw = bub.offsetWidth; bh = bub.offsetHeight; } }
    function say(text, ms, cb) { text = String(text || ''); if (!text) return; let own = true; const f = cb || opt.onSay; if (f) try { if (f(text, ms) === true) own = false; } catch (e) {} if (!own || !dom) return; mkBubble(); bub.tx.textContent = text; bt = (ms || clamp(900 + text.length * 48, 1500, 3200)) / 1000; bT = 0; bls = -1; measure(); }
    function bubble(dt) {
      if (!bub || bt <= 0) return; bT += dt; if (bT >= bt) { bt = 0; bub.style.opacity = '0'; return; } if (bw === 0 || floorEvery(bT, dt)) measure();
      const k = min(back(min(1, bT / 0.2)), bT > bt - 0.14 ? (bt - bT) / 0.14 : 9); B.head.updateWorldMatrix(true, false); if (cur && cur.id === 'mtr' && cur.stage === 'g' && V.mtr.dive(o.s) > 0.4) v1.copy(cur.R.group.position).setY(cur.R.group.position.y + 0.72 * U); else { v1.set(0, 0.2, 0); B.head.localToWorld(v1); } v2.setFromMatrixColumn(camera.matrixWorld, 1); v1.addScaledVector(v2, 0.42 * TR.group.scale.y); v1.project(camera); let x = (v1.x * 0.5 + 0.5) * CW, y = (0.5 - v1.y * 0.5) * CH - 12; const x0 = x; x = clamp(x, ins.left + 8 + bw / 2, max(ins.left + 8 + bw / 2, CW - ins.right - 8 - bw / 2)); y = clamp(y, ins.top + 8 + bh, max(ins.top + 8 + bh, CH - ins.bottom - 12));
      x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2; if (x === blx && y === bly && k === bls) return; blx = x; bly = y; bls = k; bub.style.opacity = '1'; bub.style.transform = 'translate(' + (OX + x - bw / 2) + 'px,' + (OY + y - bh) + 'px) scale(' + k.toFixed(3) + ')'; const tx = clamp(x0 - x, -bw / 2 + 24, bw / 2 - 24); bub.tl.style.transform = 'translateX(' + tx.toFixed(1) + 'px) rotate(45deg)';
    }
    const floorEvery = (t, dt) => Math.floor(t * 4) !== Math.floor((t - dt) * 4);

    /* ---- frame */
    function step(dt, t) {
      if (dead) return; dt = clamp(+dt || 0, 0, 0.1); clock += dt; stamp = now(); t = clock; { const p = TR.group.position; camPit = clamp(Math.atan2(camera.position.y - p.y - U, Math.hypot(camera.position.x - p.x, camera.position.z - p.z)), 0, 1.1); } if (typeof map.hour === 'function') { const h = map.hour(); setNight(sm(17.8, 19.6, h) + 1 - sm(4.8, 6.6, h)); } else if (typeof map.night === 'number') setNight(map.night);
      if (TR.group.visible) {
        if (cur) rideStep(dt, t); else { neutral(); S.legUp = 0; S.legSp = 0; if (emo) { emoT += dt; S.mood = emo; emotePose(emoT, emo, t); emoFx(dt, t); if (emoT > emoD) { emo = null; idleT = 0; idleAct = 0; } } else idlePose(dt, t); if (popT < 0.5) { popT += dt; S.sc = back(min(1, popT / 0.3)); S.q *= 1 + 0.25 * bump(0, 0.18, popT) - 0.2 * bump(0.18, 0.32, popT); } const want = camYawTo(W.x, W.z); W.yaw += wrap(want - W.yaw) * min(1, dt * 3); grounded(dt, t); }
        shadows(); anchor.position.copy(cur && cur.stage === 'g' ? cur.R.group.position : TR.group.position); if (cur && cur.def.hang && cur.stage === 'g') anchor.position.y -= 0.9 * U; anchor.updateMatrixWorld();
      }
      particles(dt); bubble(dt);
    }
    function emoFx(dt, t) { const every = d => Math.floor(t / d) !== Math.floor((t - dt) / d), h = W.y + 0.8 * U; if (emo === 'chup' && emoT >= 0.7 && emoT - dt < 0.7) { snd('click'); flash(); } if (emo === 'met' && every(0.3)) emit(W.x, h, W.z, '#7fd6ff', 0.04, 0.6, (rnd() - 0.5) * 1.6, 1, (rnd() - 0.5) * 1.6, 5); if (emo === 'wow' && every(0.12) && emoT < 1.2) emit(W.x + (rnd() - 0.5) * 0.9 * U, h + (rnd() - 0.3) * 0.5 * U, W.z + (rnd() - 0.5) * 0.9 * U, '#ffe14d', 0.05, 0.6, 0, 0.6, 0, 0); if (emo === 'lanh' && every(0.14)) emit(W.x + (rnd() - 0.5) * U, W.y + 1.2 * U, W.z + (rnd() - 0.5) * U, '#e6f6ff', 0.035, 0.9, 0, -0.9, 0, 0); if (emo === 'no' && emoT >= 1 && emoT - dt < 1) { snd('burp'); const y = W.yaw; for (let i = 0; i < 4; i++) emit(W.x + sin(y) * 0.25 * U, W.y + 0.58 * U, W.z + cos(y) * 0.25 * U, '#d8f0b8', 0.07, 0.7, sin(y) * (0.6 + 0.4 * i), 0.4, cos(y) * (0.6 + 0.4 * i), -0.4); } }
    const ESFX = { vui: 'hop', met: 'step', doi: 'slurp', wow: 'pop', lanh: 'wind', so: 'boing', no: 'pop', chup: 'hop' };
    function emote(m, op) { if (!MOODS[m]) return api; op = typeof op === 'number' ? { ms: op } : op || {}; if (op.say) say(op.say === true ? pick(m, BANK[m] || BANK.vui) : op.say, op.ms); if (cur) return api; emo = m; emoT = 0; emoD = (op.ms || 2600) / 1000; snd(ESFX[m]); return api; }
    function shadows() {
      const p = TR.group.position, g = gy(p.x, p.z, W.y), h = clamp((p.y - g) / U, 0, 4), foot = !cur || cur.def.foot, on0 = uni.uFloor.value = (cur && cur.stage === 'g' ? gy(cur.R.group.position.x, cur.R.group.position.z, 0) : g) + 0.12, on = !cur || cur.stage !== 'g' || foot || S.legs > 0.5 && cur.id === 'aex', k = on ? 0.3 / (1 + h * 0.5) * U * S.sc : 0; blob(0, p.x, g, p.z, k, k, 0); const cs = S.cs > 0.3 && foot ? 0.22 * U : 0, yw = TR.group.rotation.y, cy = cos(yw), sy = sin(yw); blob(1, p.x + (S.cx * cy + S.cz * sy) * U, g, p.z + (-S.cx * sy + S.cz * cy) * U, cs, cs, yw);
      for (let i = 2; i < 5; i++) blob(i, 0, 0, 0, 0, 0, 0);
      if (cur && cur.def.shadow) { const d = cur.def, q = cur.R.group, sc = q.scale.x, n = d.cars || q && cur.R.b.c2 ? 3 : cur.R.b.c1 ? 2 : 1; for (let i = 0; i < n; i++) { const cr = n > 1 ? cur.R.b[CN[i]] : null; let X = q.position.x, Z = q.position.z, Y = q.position.y; if (cr) { v1.set(cr.position.x, cr.position.y, cr.position.z); v1.applyAxisAngle(UP, cur.yaw).multiplyScalar(U); X += v1.x; Y += v1.y; Z += v1.z; } const gg = gy(X, Z, Y), hh = clamp((Y - gg) / U, -2, 6), f = hh < -0.3 ? 0 : 1 / (1 + max(0, hh) * 0.3); blob(2 + i, X, gg, Z, d.shadow * sc * f, (n > 1 ? 0.62 : cur.def.hang ? 0.6 : 0.95) * sc * f, cur.yaw + (cr ? cr.rotation.y : cur.R.b.chas ? cur.R.b.chas.rotation.y : 0)); } }
      sh.instanceMatrix.needsUpdate = true;
    }
    const UP = new T.Vector3(0, 1, 0);
    function setNight(k) { night = clamp(+k || 0, 0, 1); uni.uNight.value = night; }

    if (map.setInsets) try { const f = map.setInsets; map.setInsets = function (i) { Object.assign(ins, i || {}); return f.apply(map, arguments); }; } catch (e) {}   // the bubble must know what the sheet covers
    const api = {
      go, legs, place, say, emote, object: anchor, traveller: TR.group, bank: BANK, setNight,
      get busy() { return !!cur || !!queue; }, get at() { return place0; }, get vehicle() { return cur ? cur.id : null; },
      skip(all) { if (all && queue) queue.all = true; if (cur) endRide(true); },
      stop() { if (queue) { queue.dead = true; queue = null; } if (cur) endRide(true); emo = null; bt = 0; if (bub) bub.style.opacity = '0'; if (map.follow) try { map.follow(null); } catch (e) {} },
      update(dt, t) { if (!inAuto) manual = true; step(dt, t); },
      setInsets(i) { Object.assign(ins, i || {}); }, setScale(s) { if (s > 0) U = s; },
      warm(ids) { (ids || Object.keys(V)).forEach(i => V[i] && rigOf(i)); return api; },
      visible(b) { group.visible = !!b; },
      stats() { const r = {}; for (const k in rigs) r[k] = { tris: rigs[k].tris, bones: rigs[k].bones.length, calls: rigs[k].meshes.length }; return { unit: U, traveller: { tris: TR.tris, bones: TR.bones.length, calls: 2 }, shared: 2, vehicles: r }; },
      dispose() { api.stop(); dead = true; clearTimeout(wt); try { if (typeof off === 'function') off(); else if (map.off) map.off('tick', auto); } catch (e) {} TR.dispose(); for (const k in rigs) rigs[k].dispose(); [pts, sh].forEach(m => { m.geometry.dispose(); m.material.dispose(); m.dispose(); }); shTex.dispose(); scene.remove(group); if (bub) bub.remove(); bub = null; },
      _peek() { return cur ? { stage: cur.stage, t: cur.t, B: cur.B0, G: cur.G0, A: cur.A0, L: cur.L / U, u: o.u } : null; }, _rig: rigOf
    };
    const auto = (dt, t) => { if (manual || dead) return; inAuto = true; step(dt, t); inAuto = false; };
    let off = null; if (opt.auto !== false && map.on) try { off = map.on('tick', auto); } catch (e) {}
    return api;
  }
  Hk.Ride = { create, VEHICLES: V, BANK, MOODS: ['vui', 'met', 'doi', 'wow', 'lanh', 'so', 'no', 'chup'] };
})(typeof window !== 'undefined' ? window : globalThis);
