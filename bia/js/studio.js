/* Bia.Studio – the photo studio: progressive accumulation with ordinary WebGL2 rasterising.
   Every pass draws one sharp picture with a slightly different camera (anti-aliasing), lens point (bokeh), lamp point (soft shadows),
   sky direction with its own shadow map (ambient occlusion, sky light) and haze depth (light beams); the average is the photograph.
   API: see CONTRACT.md. goc.yaw/pitch (radians) and zoom are relative to the composition of the idea; goc.x = +.2 (default) hero on the right, words left,
   -.2 mirrored; goc.y 0 = as composed. trong:1 = just the object, large, on a plain ground (icons). */
(function (root) {
  const B = root.Bia = root.Bia || {}, T = root.THREE, PI = Math.PI;
  const V = (x, y, z) => new T.Vector3(x, y, z), col = c => new T.Color(c), lin = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const tron = (a, b, k) => col(a).lerp(col(b), k);
  const halton = (i, b) => { let f = 1, r = 0; i++; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const disk = (u, v) => { const r = Math.sqrt(u), a = v * 2 * PI; return [r * Math.cos(a), r * Math.sin(a)]; };

  /* ================= shader surgery (three r160 chunks) ================= */
  (function () {
    const C = T.ShaderChunk; if (C.biaDone) return; C.biaDone = '1';
    // 1. shadows: few taps, turned per pixel and per pass. radius = whole texels + seed in the fraction
    const a = C.shadowmap_pars_fragment, i0 = a.indexOf('\tfloat getShadow('), i1 = a.indexOf('\tvec2 cubeToUV(');
    C.shadowmap_pars_fragment = a.slice(0, i0) + `
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias;
		if ( shadowCoord.w <= 0.0 || shadowCoord.x < 0.0 || shadowCoord.x > 1.0 || shadowCoord.y < 0.0 || shadowCoord.y > 1.0 || shadowCoord.z > 1.0 ) return 1.0;
		float r = floor( shadowRadius ), sd = fract( shadowRadius );
		float n = r > 5.5 ? 14.0 : 5.0;
		float an = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy + sd * 719.0, vec2( 0.06711056, 0.00583715 ) ) ) );
		float s = 0.0;
		for ( int i = 0; i < 14; i ++ ) { float k = float( i ); if ( k >= n ) break; float q = sqrt( ( k + 0.5 ) / n ) * r, t = an + k * 2.3999632; s += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * q / shadowMapSize, shadowCoord.z ); }
		return s / n;
	}
` + a.slice(i1 < 0 ? a.length : i1) + (i1 < 0 ? '#endif' : '');
    // 2. lamps: point samples of a big lamp must not leave pin-prick highlights; the softbox itself is in the environment map
    C.lights_physical_pars_fragment = 'float biaVis = 1.0;\n' + C.lights_physical_pars_fragment
      .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );',
        'PhysicalMaterial bm = material; bm.roughness = max( bm.roughness, 0.34 ); reflectedLight.directSpecular += min( vec3( 6.0 ), irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, bm ) ) * mix( 0.45, 1.0, smoothstep( 0.1, 0.5, material.roughness ) );')
      .replace('clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );',
        'PhysicalMaterial cm = material; cm.clearcoatRoughness = max( cm.clearcoatRoughness, 0.3 ); clearcoatSpecularDirect += min( vec3( 3.0 ), ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, cm ) ) * 0.4;');
    // 3. the directional light is a sample of the sky: diffuse only, and its shadow also dims the reflections (occlusion)
    const k = C.lights_fragment_begin, d0 = k.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), d1 = k.indexOf('#if ( NUM_RECT_AREA_LIGHTS');
    C.lights_fragment_begin = k.slice(0, d0) + k.slice(d0, d1).replace(/RE_Direct\([^;]*;/, 'reflectedLight.directDiffuse += saturate( dot( geometryNormal, directLight.direction ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );')
      .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow(', 'biaVis = ( directLight.visible && receiveShadow ) ? getShadow(').replace(': 1.0;', ': 1.0; directLight.color *= biaVis;') + k.slice(d1);
    C.lights_fragment_maps += '\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n iblIrradiance *= 0.1; radiance *= 0.22 + 0.78 * biaVis;\n #ifdef USE_CLEARCOAT\n clearcoatRadiance *= 0.3 + 0.7 * biaVis;\n #endif\n#endif\n';
  })();
  const NOISE = `
  float h31( vec3 p ){ p = fract( p * vec3( .1031, .11369, .13787 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.x + p.y ) * p.z ); }
  float vn( vec3 p ){ vec3 i = floor( p ), f = fract( p ); f = f*f*(3.-2.*f); return mix( mix( mix( h31(i), h31(i+vec3(1,0,0)), f.x ), mix( h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x ), f.y ), mix( mix( h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x ), mix( h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x ), f.y ), f.z ); }
  float fb( vec3 p ){ return vn(p)*.5 + vn(p*2.03+7.1)*.25 + vn(p*4.1+3.3)*.125 + vn(p*8.3+1.7)*.0625; }
  `;

  /* ================= geometry tools ================= */
  const ID = new T.Matrix4();
  // bake a model into one geometry per material: few draw calls, and every transform applied
  function gop(obj) {
    obj.updateMatrixWorld(true); const inv = obj.matrixWorld.clone().invert(), by = new Map(), out = [];
    obj.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; let v = true; for (let p = o; p; p = p.parent) if (!p.visible) v = false; if (!v) return;
      const base = inv.clone().multiply(o.matrixWorld), ms = [], n = o.isInstancedMesh ? o.count : 1;
      for (let i = 0; i < n; i++) { const m = base.clone(); if (o.isInstancedMesh) { const q = new T.Matrix4(); o.getMatrixAt(i, q); m.multiply(q); } ms.push(m); }
      const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material], cnt = g.index ? g.index.count : g.attributes.position.count;
      const gr = mats.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: cnt, materialIndex: 0 }];
      gr.forEach(r => { const mt = mats[r.materialIndex || 0]; if (!mt || mt.visible === false) return; const k = mt.uuid + (o.castShadow === false ? 'n' : ''); let e = by.get(k); if (!e) by.set(k, e = { mat: mt, cast: o.castShadow !== false, list: [] }); ms.forEach((m, i) => e.list.push({ g, m, s: r.start, c: Math.min(r.count, cnt - r.start), ic: o.isInstancedMesh && o.instanceColor ? [o.instanceColor, i] : null })); });
    });
    by.forEach(e => {
      let nv = 0, ni = 0; const vc = e.mat.vertexColors || e.list.some(l => l.ic);
      e.list.forEach(l => { nv += l.g.attributes.position.count; ni += l.c; }); if (!nv || !ni) return;
      const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C = vc ? new Float32Array(nv * 3).fill(1) : null, I = new Uint32Array(ni); let v0 = 0, i0 = 0; const p = V(), nm = new T.Matrix3();
      e.list.forEach(l => {
        if (!l.g.attributes.normal) l.g.computeVertexNormals(); const a = l.g.attributes, n = a.position.count, fl = l.m.determinant() < 0; nm.getNormalMatrix(l.m);
        for (let i = 0; i < n; i++) { p.fromBufferAttribute(a.position, i).applyMatrix4(l.m).toArray(P, (v0 + i) * 3); p.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(Nn, (v0 + i) * 3); if (a.uv) { U[(v0 + i) * 2] = a.uv.getX(i); U[(v0 + i) * 2 + 1] = a.uv.getY(i); } if (C) { let r = 1, g = 1, b = 1; if (a.color) { r = a.color.getX(i); g = a.color.getY(i); b = a.color.getZ(i); } if (l.ic) { r *= l.ic[0].getX(l.ic[1]); g *= l.ic[0].getY(l.ic[1]); b *= l.ic[0].getZ(l.ic[1]); } C.set([r, g, b], (v0 + i) * 3); } }
        for (let i = 0; i < l.c; i++) { const s = fl ? l.s + i - i % 3 + 2 - i % 3 : l.s + i; I[i0 + i] = v0 + (l.g.index ? l.g.index.getX(s) : s); }
        v0 += n; i0 += l.c;
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere();
      let mt = e.mat; if (C && !mt.vertexColors) { mt = boc(mt); mt.vertexColors = true; } out.push({ geo: g, mat: mt, cast: e.cast });
    });
    return out;
  }
  // clone a material that has shader patches, adding one more
  function boc(mat, key, fn) {
    const m = mat.clone(); m.onBeforeCompile = (sh, r) => { mat.onBeforeCompile(sh, r); fn && fn(sh); }; const ck = mat.customProgramCacheKey.bind(mat); m.customProgramCacheKey = () => ck() + (key || ''); m.userData.tam = 1; return m;
  }
  function bao(parts) { const b = new T.Box3(); parts.forEach(p => b.union(p.geo.boundingBox)); return b; }
  // coarse height map of a model along an axis: [lowest, highest] per cell
  function luoi(parts, ax, n) {
    const b = bao(parts), u = ax === 'x' ? 'z' : 'x', w = ax === 'y' ? 'z' : 'y', lo = new Float32Array(n * n).fill(1e9), hi = new Float32Array(n * n).fill(-1e9), r = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) / 2 * 1.02, cu = (b.max[u] + b.min[u]) / 2, cw = (b.max[w] + b.min[w]) / 2, A = V(), P = [V(), V(), V()];
    parts.forEach(p => { const a = p.geo.attributes.position, ix = p.geo.index; for (let i = 0; i < ix.count; i += 3) { for (let k = 0; k < 3; k++) P[k].fromBufferAttribute(a, ix.getX(i + k)); const g = P.map(q => [(q[u] - cu + r) / (2 * r) * n, (q[w] - cw + r) / (2 * r) * n, q[ax]]); const x0 = Math.max(0, Math.floor(Math.min(g[0][0], g[1][0], g[2][0]))), x1 = Math.min(n - 1, Math.floor(Math.max(g[0][0], g[1][0], g[2][0]))), y0 = Math.max(0, Math.floor(Math.min(g[0][1], g[1][1], g[2][1]))), y1 = Math.min(n - 1, Math.floor(Math.max(g[0][1], g[1][1], g[2][1])));
      const d = (g[1][0] - g[0][0]) * (g[2][1] - g[0][1]) - (g[2][0] - g[0][0]) * (g[1][1] - g[0][1]);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let h; if (Math.abs(d) < 1e-7) h = g[0][2]; else { let s = ((x + .5 - g[0][0]) * (g[2][1] - g[0][1]) - (g[2][0] - g[0][0]) * (y + .5 - g[0][1])) / d, t = ((g[1][0] - g[0][0]) * (y + .5 - g[0][1]) - (x + .5 - g[0][0]) * (g[1][1] - g[0][1])) / d; if (s < -.2 || t < -.2 || s + t > 1.2) continue; h = g[0][2] + s * (g[1][2] - g[0][2]) + t * (g[2][2] - g[0][2]); } const q = y * n + x; if (h < lo[q]) lo[q] = h; if (h > hi[q]) hi[q] = h; } } });
    let area = 0; for (let i = 0; i < lo.length; i++) if (hi[i] > -1e8) area++; return { lo, hi, n, area, r };
  }

  const MAT = (n, o) => B.Mat.get(n, o);
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg || 64);
  function tron_hop(w, h, d, r, s) { // rounded box
    const sh = new T.Shape(), x = w / 2 - r, y = h / 2 - r; sh.absarc(x, y, r, 0, PI / 2); sh.absarc(-x, y, r, PI / 2, PI); sh.absarc(-x, -y, r, PI, PI * 1.5); sh.absarc(x, -y, r, PI * 1.5, PI * 2); const b = Math.min(r * .8, d * .3);
    const g = new T.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: s || 3, curveSegments: 8 }); g.translate(0, 0, -(d - 2 * b) / 2); return g;
  }
  const ong = (pts, r, seg, rs, closed) => new T.TubeGeometry(new T.CatmullRomCurve3(pts, !!closed, 'catmullrom', .5), seg || 64, r, rs || 10, !!closed);
  const mesh = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.position.set(x || 0, y || 0, z || 0); return o; };

  /* stand-ins, only used while a model is missing */
  function tam(id) {
    const g = new T.Group(), k = Object.keys(B.DO).indexOf(id) % 5;
    if (id === 'nguoi') { const s = MAT('vaisoi'), h = MAT('manocanh'); g.add(mesh(lathe([[0, 1.18], [.17, 1.16], [.19, 1.3], [.16, 1.5], [.21, 1.66], [.14, 1.72], [0, 1.74]], 24), s)); g.children[0].scale.z = .6; [-1, 1].forEach(i => { g.add(mesh(new T.CylinderGeometry(.085, .06, 1.2, 14), s, i * .1, .6)); g.add(mesh(new T.CylinderGeometry(.05, .04, .72, 12), s, i * .24, 1.32)); g.add(mesh(tron_hop(.1, .07, .26, .03), MAT('da'), i * .1, .04, .05)); }); const b = mesh(new T.SphereGeometry(.115, 24, 18), h, 0, 1.88); b.scale.y = 1.25; g.add(b); return g; }
    if (k === 0) { const c = mesh(lathe([[0, -.1], [.9, -.1], [.96, -.06], [.96, .06], [.9, .1], [.8, .06], [0, .06]], 96), MAT('vang')); c.rotation.x = PI / 2; c.position.y = .96; g.add(c); const t = mesh(new T.TorusGeometry(.45, .07, 16, 60), MAT('vang'), 0, .96, .06); g.add(t); }
    else if (k === 1) { g.add(mesh(tron_hop(1.7, 2, 1.5, .08), MAT('thepxuoc'), 0, 1)); g.add(mesh(new T.TorusGeometry(.3, .05, 14, 50), MAT('dong'), 0, 1, .82)); g.add(mesh(tron_hop(1.4, 1.7, .1, .05), MAT('thepden'), 0, 1, .74)); }
    else if (k === 2) { const s = mesh(new T.SphereGeometry(.8, 64, 40), MAT('son'), 0, .95); s.scale.set(1.2, .9, .9); g.add(s); [-1, 1].forEach(a => [-1, 1].forEach(b => g.add(mesh(new T.CylinderGeometry(.16, .13, .5, 24), MAT('son'), a * .5, .25, b * .35)))); }
    else if (k === 3) { g.add(mesh(lathe([[0, 0], [.36, 0], [.4, .05], [.4, 1.1], [.33, 1.35], [.15, 1.55], [.13, 1.9], [.17, 1.93], [.17, 2], [.1, 2]], 64), MAT('kinhmau'))); g.add(mesh(new T.CylinderGeometry(.405, .405, .5, 48, 1, true), MAT('giaycu', { side: 'hai' }), 0, .6)); }
    else { const p = mesh(tron_hop(1, 2, .12, .09), MAT('nhom'), 0, 1); g.add(p); const q = mesh(new T.PlaneGeometry(.92, 1.9), MAT('manhinh', { map: B.Mat.tex('manhinh') }), 0, 1, .062); g.add(q); }
    return g;
  }
  const kho = new Map(); // baked models
  function lay(id, lod, seed, extra) {
    const k = id + lod + '|' + seed + (extra ? JSON.stringify(extra) : ''); let e = kho.get(k); if (e) { kho.delete(k); kho.set(k, e); return e; }
    let g, f = B.Models && B.Models[id]; try { g = f && f(Object.assign({ seed: seed || 1, lod: lod || 0 }, extra)); } catch (x) { console.warn('model ' + id + ': ' + x.message); } const co = !!g; if (!g) g = tam(id);
    const parts = gop(g), b = bao(parts); // stand exactly on the floor, centred
    const d = V(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); parts.forEach(p => { p.geo.translate(d.x, d.y, d.z); }); b.translate(d);
    const u = g.userData || {}; e = { id, parts, box: b, u, yaw: -(u.hero && u.hero.yaw != null ? u.hero.yaw : .5), pitch: u.hero && u.hero.pitch != null ? u.hero.pitch : .2, d, co, tri: parts.reduce((s, p) => s + p.geo.index.count / 3, 0) }; if (Math.abs(e.yaw) > 2 * PI) e.yaw *= PI / 180;
    kho.set(k, e); if (kho.size > 14) { const o = kho.keys().next().value, z = kho.get(o); kho.delete(o); z.parts.forEach(p => p.geo.dispose()); } return e;
  }
  const size = m => { const v = V(); m.box.getSize(v); return v; };
  const kS = new WeakMap(), kinhSang = m => { let k = kS.get(m); if (!k) { k = boc(m, 'ks', sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float kv = 1. - saturate( dot( normal, normalize( vViewPosition ) ) ); outgoingLight += totalSpecular * ( 1. + 2. * kv ); outgoingLight = mix( outgoingLight, outgoingLight * .6 + .05, kv * kv );\n#include <opaque_fragment>'); }); k.userData.tam = 0; kS.set(m, k); } return k; };
  function dung(m, fn) { const g = new T.Group(); m.parts.forEach(p => { const o = new T.Mesh(p.geo, p.mat.transmission > .5 && !p.mat.envMap ? kinhSang(p.mat) : fn ? fn(p.mat) : p.mat); o.castShadow = p.cast; o.receiveShadow = true; o.userData.kinh = p.mat.transmission > 0; g.add(o); }); return g; }
  const min = k => m => { if (!m.userData.bia || k === 1) return m; const s = m.userData.bia.bS.value * k; return boc(m, '', sh => { sh.uniforms.bS = { value: s }; }); }; // finer detail = bigger object

  /* ================= floor, wall, water ================= */
  function nenMat(nuoc) {
    const u = { uG: { value: null }, uGk: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uSeed: { value: 0 }, uGl: { value: col('#000') }, uGl2: { value: col('#000') }, uGp: { value: new T.Vector4(0, 1.6, 4, 0) }, uHo: { value: new T.Vector3(0, 0, 0) }, uUot: { value: 0 }, uSong: { value: new T.Vector4(0, 0, 0, 0) }, uNham: { value: .02 }, uMay: { value: 0 } };
    const m = boc(MAT('sanbetong', { color: nuoc ? '#05080b' : '#808080', rough: nuoc ? .12 : .7, bump: nuoc ? 0 : 1, wear: nuoc ? 0 : 1 }), nuoc ? 'nuoc' : 'nen', sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <fog_vertex>', 'vWp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vWn = mat3( modelMatrix ) * objectNormal;');
      let f = `varying vec3 vWp; varying vec3 vWn; uniform sampler2D uG; uniform float uGk, uSeed, uUot, uNham, uMay; uniform vec2 uRes; uniform vec3 uGl, uGl2, uHo; uniform vec4 uGp, uSong; vec2 bNuoc = vec2( 0. ); float bWet = 0.;\n` + NOISE + `
      float song( vec2 p ){ float r = length( p - uHo.xy ); float q = uSong.y; float rr = max( 0., r - q );
        float h = sin( rr * 17. / ( 1. + rr * .25 ) - 1.2 ) * exp( -rr * 1.7 ) * .3 * smoothstep( 0., .22, rr );
        h += ( vn( vec3( p * 2.1, uSong.z ) ) - .5 ) * .75 + ( vn( vec3( p * vec2( 4.5, 6. ) + 9., uSong.z + 3. ) ) - .5 ) * .3 + ( vn( vec3( p * vec2( 11., 15. ), uSong.z ) ) - .5 ) * .09 * exp( -length( p - uHo.xy ) * .35 ); return h; }\n` + sh.fragmentShader;
      f = f.replace('void main() {', 'void main() {\n if ( uHo.z > 0. && vWn.y > .5 && length( vWp.xz - uHo.xy ) < uHo.z ) discard;');
      if (nuoc) f = f.replace('#include <normal_fragment_maps>', `{ vec2 e = vec2( .012, 0. ); float h0 = song( vWp.xz ); bNuoc = vec2( h0 - song( vWp.xz + e.xy ), h0 - song( vWp.xz + e.yx ) ) / e.x * uSong.x; normal = normalize( mat3( viewMatrix ) * vec3( bNuoc.x, 1., bNuoc.y ) ); }`);
      else f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        bWet = uUot * smoothstep( .36, .56, fb( vec3( vWp.xz * .75, 2. ) ) ) * smoothstep( .9, 1., vWn.y ); roughnessFactor = mix( clamp( roughnessFactor + ( bT.b - .5 ) * .25, .05, 1. ), .06, bWet ); diffuseColor.rgb *= 1. - .6 * bWet;`).replace('normal = normalize( normal - normalize( normalMatrix * bD', 'bD *= 1. - bWet; normal = normalize( normal - normalize( normalMatrix * bD');
      f = f.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= 1. - .92 * bWet;').replace('#include <opaque_fragment>', `
        vec3 gq = ( vWp - vec3( uGp.x, uGp.y, 0. ) ) / uGp.z; gq.z = 0.; float gl = exp( -dot( gq, gq ) * 1.6 ); float wl = 1. - smoothstep( .2, .95, vWn.y );
        float may = mix( 1., smoothstep( .2, .75, fb( vWp * .55 + vec3( 3., 0., 0. ) ) ) * 1.9, uMay );
        outgoingLight += mix( uGl, uGl2, smoothstep( -.55, .55, gq.x ) * uGp.w ) * gl * wl * may;
        if ( uGk > 0. && vWn.y > .9 ) {
          vec2 sc = gl_FragCoord.xy / uRes; float cosv = saturate( dot( normal, normalize( vViewPosition ) ) ); float dist = length( vViewPosition );
          float jx = h31( vec3( gl_FragCoord.xy, uSeed ) ) * 6.283, jr = sqrt( h31( vec3( gl_FragCoord.yx, uSeed + 3.7 ) ) );
          vec2 off = vec2( cos( jx ), sin( jx ) * 2. ) * jr * uNham * mix( 1., .15, bWet ) * .05 + vec2( bNuoc.x, bNuoc.y * 1.6 ) * .5 / max( 1., dist * .25 );
          ${nuoc ? '' : 'off += ( bD.xz ) * .05 * ( 1. - bWet );'}
          vec3 rf = texture2D( uG, clamp( vec2( 1. - sc.x, sc.y ) + off, .002, .998 ) ).rgb;
          float fr = ${nuoc ? '.05 + .95 * pow( 1. - max( cosv, .02 ), 3.6 )' : 'mix( .07 + .93 * pow( 1. - cosv, 5. ), .2 + .8 * pow( 1. - cosv, 3. ), bWet )'};
          outgoingLight += min( rf, vec3( 2.5 ) ) * fr * uGk * mix( 1. - .5 * bT.b * ${nuoc ? '0.' : '1.'}, 1., bWet );
        }
        #include <opaque_fragment>`);
      sh.fragmentShader = f;
    });
    u.bK = MAT('sanbetong', { color: nuoc ? '#05080b' : '#808080', rough: nuoc ? .12 : .7, bump: nuoc ? 0 : 1, wear: nuoc ? 0 : 1 }).userData.bia.bK; m.userData.u = u; if (nuoc) { m.transparent = true; m.opacity = .94; } return m;
  }
  function cyc(z, R, H) { // seamless sweep: floor, curve, wall
    const P = [[14, 0], [6, 0], [2, 0], [0, 0], [-z + R, 0]]; const q = []; P.forEach((p, i) => { if (i && P[i - 1][0] > p[0]) q.push(p); else if (!i) q.push(p); }); for (let i = 1; i <= 16; i++) { const a = i / 16 * PI / 2; q.push([-z + R - Math.sin(a) * R, R - Math.cos(a) * R]); } q.push([-z, H]);
    const n = q.length, W = 34, pos = [], nor = [], uv = [], ix = []; q.forEach((p, i) => { let a = i <= P.length - 1 ? 0 : Math.min(1, (i - P.length + 1) / 16) * PI / 2; [-W, W].forEach(x => { pos.push(x, p[1], p[0]); nor.push(0, Math.cos(a), Math.sin(a)); uv.push(x, i); }); if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }

  /* ================= effects on the hero ================= */
  // cracked open: K copies, each shows only its own Voronoi cell, pushed apart; inside faces glow
  function nut(m, seed, mau) {
    const r = B.rng('nut' + seed), b = m.box, c = V(), s = V(); b.getCenter(c); b.getSize(s); const K = 7, site = [], g = new T.Group(), u = { kS: { value: site }, kMau: { value: col(mau) }, kTo: { value: 1 }, kTam: { value: c }, kBk: { value: Math.min(s.x, s.y) * .6 } };
    for (let i = 0; i < K; i++) { const a = (i + r() * .6) / (K - 1) * 2 * PI, q = i ? .3 : .02; site.push(V(c.x + Math.cos(a) * s.x * q * (1 + .2 * r()), c.y + Math.sin(a) * s.y * q * (1 + .2 * r()), c.z + (r() - .5) * s.z * .5)); }
    const ids = new Float32Array(K), mats = []; for (let i = 0; i < K; i++) { ids[i] = i; const d = site[i].clone().sub(c); d.z *= .5; const l = d.length() || 1; d.multiplyScalar(1 / l); const k = i ? .05 + .05 * r() : .015, q = new T.Quaternion().setFromEuler(new T.Euler((r() - .5) * .1, (r() - .5) * .12, -d.x * .05 + (r() - .5) * .05)); if (!i) q.identity(); const t = d.multiplyScalar(k); if (t.y < 0) { t.y = 0; } mats.push(new T.Matrix4().makeTranslation(site[i].x + t.x, site[i].y + t.y, site[i].z + t.z + (i ? .02 * r() : 0)).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(-site[i].x, -site[i].y, -site[i].z))); }
    const GV = 'attribute float aId; varying vec3 vKp; varying float vKi;\n', GV1 = '\nvKp = position; vKi = aId;\n';
    const GF = `varying vec3 vKp; varying float vKi; uniform vec3 kS[${K}]; uniform vec3 kMau, kTam; uniform float kTo, kBk; float kE = 1.;\n` + NOISE + `
    void kCat(){ vec3 w = vKp + ( vec3( vn( vKp * 3.1 ), vn( vKp * 3.1 + 11. ), vn( vKp * 3.1 + 23. ) ) - .5 ) * .34 + ( vec3( vn( vKp * 11. + 5. ), vn( vKp * 11. + 17. ), vn( vKp * 11. + 31. ) ) - .5 ) * .085 + ( vec3( vn( vKp * 31. ), vn( vKp * 31. + 7. ), 0. ) - .5 ) * .02;
      float a = 1e9, b = 1e9; int ia = 0, ib = 0; for ( int i = 0; i < ${K}; i ++ ) { vec3 q = w - kS[ i ]; float d = dot( q, q ); if ( d < a ) { b = a; ib = ia; a = d; ia = i; } else if ( d < b ) { b = d; ib = i; } }
      if ( ia != int( vKi + .5 ) ) discard; vec3 sa = kS[0], sb = kS[0]; for ( int i = 0; i < ${K}; i ++ ) { if ( i == ia ) sa = kS[ i ]; if ( i == ib ) sb = kS[ i ]; } kE = ( b - a ) / ( 2. * max( .05, length( sa - sb ) ) ); }\n`;
    m.parts.forEach(p => {
      const geos = []; { const a = p.geo.attributes.position, ix = p.geo.index, w = V(), cd = V(), bins = site.map(() => []), dd = new Float32Array(K); for (let t = 0; t < ix.count; t += 3) { cd.set(0, 0, 0); let rr = 0; const q = [0, 1, 2].map(k => V().fromBufferAttribute(a, ix.getX(t + k))); q.forEach(x => cd.addScaledVector(x, 1 / 3)); q.forEach(x => { rr = Math.max(rr, x.distanceTo(cd)); }); let m0 = 1e9; for (let i = 0; i < K; i++) { dd[i] = cd.distanceTo(site[i]); m0 = Math.min(m0, dd[i]); } for (let i = 0; i < K; i++) if (dd[i] < m0 + 2 * (rr + .21)) bins[i].push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); } bins.forEach((b, i) => { const gg = new T.BufferGeometry(); for (const k in p.geo.attributes) gg.setAttribute(k, p.geo.attributes[k]); gg.setIndex(b); gg.setAttribute('aId', new T.InstancedBufferAttribute(new Float32Array([i]), 1)); gg.boundingBox = p.geo.boundingBox.clone(); gg.boundingSphere = p.geo.boundingSphere.clone(); geos.push(gg); }); }
      const mt = boc(p.mat, 'nut', sh => {
        Object.assign(sh.uniforms, u); sh.vertexShader = GV + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + GV1);
        sh.fragmentShader = GF + sh.fragmentShader.replace('void main() {', 'void main() {\nkCat();').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float kr = abs( vn( vKp * 4.3 + 3. ) + .5 * vn( vKp * 9.7 ) + .2 * vn( vKp * 24. ) - .85 ); float khe = ( 1. - smoothstep( .004, .016, kr ) ) * ( 1. - smoothstep( .05, .3, kE ) );
          float vien = 1. - smoothstep( .0, .022, kE ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .06 ), max( vien, khe ) * .8 );
          if ( ! gl_FrontFacing ) { diffuseColor.rgb *= .12; metalnessFactor = 0.; roughnessFactor = 1.; float kd = length( vKp - kTam ) / kBk; totalEmissiveRadiance = ( kMau * ( .35 + 3.4 * exp( -kd * kd * 3.5 ) ) + vec3( 5., 4., 2.8 ) * exp( -kd * kd * 9. ) ) * kTo * ( .35 + 1.2 * vn( vKp * 7. ) ); }
          else totalEmissiveRadiance += kMau * kTo * ( khe * 4. + vien * 3. + .4 * exp( -kE * 20. ) );`);
      });
      mt.side = T.DoubleSide; if (mt.transmission) { mt.transmission = 0; mt.transparent = true; mt.opacity = .5; }
            const dm = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); dm.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = GV + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + GV1); sh.fragmentShader = GF + sh.fragmentShader.replace('void main() {', 'void main() {\nkCat();'); }; dm.customProgramCacheKey = () => 'nutd'; geos.forEach((gg, i) => { const o = new T.InstancedMesh(gg, mt, 1); o.setMatrixAt(0, mats[i]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = dm; g.add(o); });
    });
    // chips thrown out of the cracks
    const main = m.parts.slice().sort((a, b) => b.geo.index.count - a.geo.index.count)[0].mat, ch = new T.InstancedMesh(new T.TetrahedronGeometry(1, 0), main.transmission ? MAT('kinhmo') : main, 46), e = new T.Euler(), q = new T.Quaternion(); for (let i = 0; i < 46; i++) { const a = r() * 2 * PI, l = .32 + r() * .9, sz = .006 + .035 * Math.pow(r(), 3); const p = V(c.x + Math.cos(a) * s.x * l * .8, Math.max(.01, c.y + Math.sin(a) * s.y * l * .75), c.z + s.z * (.3 + r() * .6)); if (r() < .4) p.y = .008; ch.setMatrixAt(i, new T.Matrix4().compose(p, q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)).clone(), V(sz * (.6 + r()), sz * .6, sz * (.6 + r())))); } ch.castShadow = ch.receiveShadow = true; ch.userData.vun = 1; g.add(ch);
    return { g, u, c, s };
  }
  // burning: charcoal behind a ragged glowing front, flames from many thin shells (one random shell per pass)
  function chay(m, seed, mau) {
    const b = m.box, s = V(), g = new T.Group(); b.getSize(s); const r = B.rng('chay' + seed), nx = .55 + r() * .25;
    const u = { kB: { value: new T.Vector4(nx, .8, 0, 0) }, kO: { value: V((r() - .5) * 9, r() * 9, r() * 9) }, kMau: { value: col(mau) }, kT: { value: 0 }, kSz: { value: V(s.x, s.y, s.z) }, kSh: { value: 0 } };
    const FN = `uniform vec4 kB; uniform vec3 kO, kMau, kSz; uniform float kT, kSh;\n` + NOISE + `float kF( vec3 p ){ vec3 q = p / max( kSz.x, kSz.y ); return q.x * kB.x + ( q.y - .5 ) * kB.y + ( fb( p * 2.3 + kO ) - .47 ) * 1.1 + ( vn( p * 17. + kO ) - .5 ) * .07; }\n`;
    m.parts.forEach(p => {
      const mt = boc(p.mat, 'chay', sh => {
        Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vKp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp = position;');
        sh.fragmentShader = 'varying vec3 vKp;\n' + FN + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float kf = kF( vKp ); float than = smoothstep( -.03, .035, kf ), nau = smoothstep( -.3, 0., kf ); float ran = vn( vKp * 26. + kO ), ran2 = vn( vKp * 9. + kO.zxy );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( .32, .17, .09 ), nau * .9 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .018, .016, .015 ) + .09 * smoothstep( .62, .9, ran ) , than ); metalnessFactor *= 1. - than; roughnessFactor = mix( roughnessFactor, .95, than );
          normal = normalize( normal + than * .5 * ( vec3( ran, ran2, vn( vKp * 22. ) ) - .5 ) );
          float vien = exp( -abs( kf - .012 ) * 62. ); float than2 = than * smoothstep( .5, .28, abs( ran2 - .5 ) * 2. + ran * .35 ) * exp( -kf * 5.5 ) ;
          totalEmissiveRadiance = totalEmissiveRadiance * ( 1. - than ) + kMau * vien * vec3( 9., 7., 5. ) + kMau * vec3( 1., .55, .35 ) * than2 * 3.2;`);
      }); const o = new T.Mesh(p.geo, mt); o.castShadow = p.cast; o.receiveShadow = true; o.userData.kinh = p.mat.transmission > 0; g.add(o);
    });
    const fm = []; for (let k = 0; k < 4; k++) {
      const uu = Object.assign({}, u, { kSh: { value: k / 4 } }); fm.push(uu);
      const ma = new T.ShaderMaterial({ uniforms: uu, transparent: true, depthWrite: false, side: T.FrontSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
        vertexShader: FN + `varying vec3 vKp; varying vec3 vQ; varying float vNv; void main(){ vKp = position; float f = kF( position ); float l = smoothstep( -.06, .06, f ) * exp( -max( f, 0. ) * 1.1 ); vec3 p = position; float t = kSh; float cao = .16 + .62 * pow( vn( position * vec3( 3.4, 1.2, 3.4 ) + kO ), 2. );
          p += normal * ( .012 + .05 * t * ( 1. - t ) * 4. * .6 ); p.y += t * cao * ( .35 + .65 * max( 0., normal.y + .5 ) ); p.x += ( vn( vec3( p.xy * 2.6, kO.z ) ) - .5 ) * .34 * t; p.z += ( vn( vec3( p.zy * 2.6, kO.x ) ) - .5 ) * .25 * t; vQ = p; vNv = l; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1. ); }`,
        fragmentShader: FN + `varying vec3 vKp; varying vec3 vQ; varying float vNv; void main(){ float t = kSh; float n = fb( vec3( vQ.x * 5.5, vQ.y * 2.1, vQ.z * 5.5 ) + kO ) + .35 * ( vn( vQ * vec3( 17., 6., 17. ) ) - .5 ); float d = smoothstep( .36 + t * .34, .5 + t * .36, n ) * vNv; float nong = ( 1. - t ); vec3 c = mix( kMau * vec3( 1., .32, .12 ), kMau * vec3( 1.5, 1.35, 1.1 ), nong * nong * d ); gl_FragColor = vec4( c * d * ( .25 + 1.5 * nong ) * 1.25, 0. ); }` });
      m.parts.forEach(p => { const o = new T.Mesh(p.geo, ma); o.renderOrder = 5; o.userData.lua = 1; g.add(o); });
    }
    return { g, u, tick: v => fm.forEach((f, k) => f.kSh.value = (k + v) / 4) };
  }

  /* ================= props ================= */
  function bayChuot() {
    const g = new T.Group(), th = MAT('thep', { rough: .26 }), W = 3, D = 1.5; const b = mesh(tron_hop(W, .2, D, .045), MAT('go', { scale: .8, wear: .8 }), 0, .1); g.add(b);
    const coil = (z, l) => { const p = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * 2 * PI * 7; p.push(V(.02 + Math.cos(a) * .115, .33 + Math.sin(a) * .115, z + (i / 90 - .5) * l)); } return mesh(ong(p, .019, 420, 8), th); }; g.add(coil(-.42, .42), coil(.42, .42));
    g.add(mesh(new T.CylinderGeometry(.025, .025, D * .92, 12).rotateX(PI / 2), th, .02, .33)); // axle
    // hammer, pulled back and held
    const L = 1.28, zz = .6; const ham = mesh(ong([V(0, 0, -zz), V(-.3, .01, -zz), V(-L + .1, .02, -zz), V(-L, .02, -zz + .1), V(-L, .02, 0), V(-L, .02, zz - .1), V(-L + .1, .02, zz), V(-.3, .01, zz), V(0, 0, zz)], .03, 120, 12), th); ham.position.set(.02, .33, 0); ham.rotation.z = -.02; g.add(ham);
    g.add(mesh(ong([V(-1.36, .24, 0), V(-1.3, .41, .0), V(-.6, .44, .0), V(.1, .5, 0), V(.5, .34, 0)], .016, 80, 8), th)); // arming wire over the hammer
    [[-1.36, 0], [.02, -.66], [.02, .66], [.02, 0]].forEach(p => { const u = mesh(ong([V(p[0] - .04, .18, p[1]), V(p[0] - .03, .36, p[1]), V(p[0] + .03, .36, p[1]), V(p[0] + .04, .18, p[1])], .014, 30, 8), th); g.add(u); });
    const pl = mesh(tron_hop(.86, .035, .86, .012), MAT('dong', { wear: 1.2 }), .93, .24); pl.rotation.z = .03; g.add(pl); [-.3, .3].forEach(z => g.add(mesh(new T.CylinderGeometry(.028, .03, .03, 14), th, .56, .265, z)));
    return g;
  }
  function longKinh(h, R) {
    const g = new T.Group(), go = MAT('gotoi'), d = MAT('dong');
    g.add(mesh(lathe([[0, 0], [R * 1.22, 0], [R * 1.26, .03], [R * 1.26, .09], [R * 1.17, .13], [R * 1.17, .17], [R * 1.2, .2], [R * 1.14, .26], [0, .26]], 120), go)); g.add(mesh(new T.TorusGeometry(R * 1.03, .022, 14, 140).rotateX(PI / 2), d, 0, .275));
    const H = h + .26, p = [[R, .27]]; for (let i = 0; i <= 26; i++) { const a = i / 26 * PI / 2; p.push([R * Math.cos(a) + .0001, H - R * .62 + R * .62 * Math.sin(a)]); }
    const km = new T.MeshPhysicalMaterial({ color: 0, roughness: .035, metalness: 0, clearcoat: 0, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, envMapIntensity: 1 }); km.specularIntensity = 1; km.ior = 1.75;
    const k = mesh(lathe(p, 120), km); k.castShadow = false; k.renderOrder = 4; g.add(k); g.add(mesh(lathe([[0, .15], [.05, .145], [.075, .09], [.05, .045], [.03, .02], [.05, 0], [0, -.01]], 40), d, 0, H)); return { g, H: H + .15 };
  }
  function caiCan(nghieng) { // balance; returns pan positions. beam pivots at (0,2.5,0)
    const g = new T.Group(), d = MAT('dong', { wear: .9 }), go = MAT('gotoi'), A = 1.72, py = 2.62;
    g.add(mesh(lathe([[0, 0], [.72, 0], [.76, .04], [.76, .1], [.68, .15], [0, .15]], 90), go)); g.add(mesh(lathe([[0, .15], [.42, .15], [.44, .19], [.3, .24], [.12, .32], [.085, .42], [.12, .47], [.075, .54], [.055, 1.2], [.075, 1.26], [.05, 1.32], [.045, 2.3], [.1, 2.36], [.1, 2.4], [.04, 2.46], [.04, 2.6], [0, 2.6]], 60), d));
    const bm = new T.Group(); bm.position.set(0, py, 0); bm.rotation.z = -nghieng; g.add(bm);
    const sh = new T.Shape(); sh.moveTo(-A, .0); sh.quadraticCurveTo(-A * .5, .055, -.16, .13); sh.quadraticCurveTo(0, .19, .16, .13); sh.quadraticCurveTo(A * .5, .055, A, 0); sh.quadraticCurveTo(A * .5, -.03, .16, -.05); sh.quadraticCurveTo(0, -.1, -.16, -.05); sh.quadraticCurveTo(-A * .5, -.03, -A, 0);
    const bg = new T.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .014, bevelSegments: 3, curveSegments: 20 }); bg.translate(0, 0, -.025); bm.add(mesh(bg, d)); const hub = mesh(new T.CylinderGeometry(.09, .09, .16, 40).rotateX(PI / 2), d); bm.add(hub); bm.add(mesh(lathe([[0, .24], [.03, .2], [.045, .14], [.02, .08], [.05, 0], [0, 0]], 30), d, 0, .15));
    const ndl = mesh(new T.ConeGeometry(.02, .62, 12).rotateX(PI), d, 0, -.38, .09); bm.add(ndl);
    const pans = [-1, 1].map(s => {
      const x = Math.cos(nghieng) * A * s, y = py - Math.sin(nghieng) * A * s * 1, L = 1.28, R = .74, Y = y - L; g.add(mesh(new T.TorusGeometry(.05, .014, 10, 30), d, x, y - .045)); g.add(mesh(new T.SphereGeometry(.035, 20, 14), d, x, y - .1));
      for (let k = 0; k < 3; k++) { const a = k * 2 * PI / 3 + .52, p1 = V(x, y - .1, 0), p2 = V(x + Math.cos(a) * R * .97, Y + .055, Math.sin(a) * R * .97), dir = p2.clone().sub(p1), l = dir.length(), n = Math.round(l / .052), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), im = new T.InstancedMesh(new T.TorusGeometry(.021, .0065, 6, 14).scale(.72, 1.35, 1), d, n); for (let i = 0; i < n; i++) im.setMatrixAt(i, new T.Matrix4().compose(p1.clone().addScaledVector(dir, (i + .5) / n), q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), i % 2 * PI / 2)), V(1, 1, 1))); im.castShadow = im.receiveShadow = true; g.add(im); }
      g.add(mesh(lathe([[0, -.1], [R * .35, -.085], [R * .7, -.045], [R * .95, .02], [R, .05], [R * 1.02, .06], [R, .068], [R * .96, .05], [R * .7, -.02], [R * .35, -.055], [0, -.065]], 90), d, x, Y)); return V(x, Y - .035, 0);
    });
    return { g, pans, R: .74 };
  }

  function canThat(s, lod, seed) { // the model maker's balance, if it is there
    if (!B.Models || !B.Models.canh) return null; const m = lay('canh', lod, seed, { lech: -s * .17 }), q = m.u.marks; if (!q) return null; const k = 1.65, P = a => V((a[0] + m.d.x) * k, (a[1] + m.d.y) * k, (a[2] + m.d.z) * k); return { m, k, pans: [P(q.trai), P(q.phai)], R: q.r[0] * k };
  }
  // the maker's two halves of a broken model
  function nut2(m, mau) {
    const sp = m.u.split, dir = V(...m.u.splitDir).normalize(), g = new T.Group(), c = V(); m.box.getCenter(c); const sz = V(); m.box.getSize(sz); const u = { kD: { value: dir }, kC: { value: c }, kMau: { value: col(mau) }, kTo: { value: 1 }, kBk: { value: Math.min(sz.x, sz.y) * .6 } };
    sp.forEach((h, i) => { const w = new T.Group(), sg = i ? 1 : -1, pr = gop(h); pr.forEach(p => { p.geo.translate(m.d.x, m.d.y, m.d.z);
      const mt = boc(p.mat, 'nut2', sh => { Object.assign(sh.uniforms, u, { kS: { value: sg } }); sh.vertexShader = 'varying vec3 vKp; varying vec3 vKn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp = position; vKn = normal;');
        sh.fragmentShader = 'varying vec3 vKp; varying vec3 vKn; uniform vec3 kD, kC, kMau; uniform float kTo, kBk, kS;\n' + NOISE + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float kn = smoothstep( .15, .55, -kS * dot( normalize( vKn ), kD ) ), ke = abs( dot( vKp - kC, kD ) ); float kr = abs( vn( vKp * 4.3 + 3. ) + .5 * vn( vKp * 9.7 ) + .2 * vn( vKp * 24. ) - .85 ); float khe = ( 1. - smoothstep( .004, .016, kr ) ) * ( 1. - smoothstep( .08, .5, ke ) );
          float kd = length( vKp - kC ) / kBk; totalEmissiveRadiance += ( kMau * ( .5 + 2.6 * exp( -kd * kd * 2. ) ) + vec3( 3., 2.3, 1.6 ) * exp( -kd * kd * 6. ) ) * kn * exp( -ke * 7. ) * ( .35 + 1.1 * vn( vKp * 8. ) ) + kMau * khe * 4.;`); }); mt.side = T.DoubleSide;
      const o = new T.Mesh(p.geo, mt); o.castShadow = p.cast; o.receiveShadow = true; w.add(o); });
      const k = .085; w.position.copy(dir).multiplyScalar(sg * k); w.position.y = Math.max(0, w.position.y); w.rotation.z = -sg * dir.x * .05; if (w.rotation.z) w.position.y += Math.abs(Math.sin(w.rotation.z)) * sz.x * .03; g.add(w); });
    return { g, u, c, s: sz };
  }

  /* ================= light =================
     az: angle from the camera side towards +x (degrees), el: elevation, E: brightness at the hero, a: lamp size (radius), c: colour, go: cone half angle */
  const dam = c => { const h = {}, k = col(c); k.getHSL(h, T.SRGBColorSpace); if (h.s < .12) return '#' + k.getHexString(); k.setHSL(h.h, Math.max(h.s, .86), clamp(h.l, .34, .55), T.SRGBColorSpace); return '#' + k.getHexString(); }; // light through a deep gel
  function den(sp) {
    const s = sp.sang, m = dam(s.mau), n = dam(s.mau2), k = .45 + .95 * s.manh, W = '#fff3e2', R = {
      mot: { key: { az: -50, el: 42, E: 7.5, a: .62, c: tron(W, m, .12), go: 21 }, ven: { az: 142, el: 34, E: 5.5, a: .5, c: tron(W, m, .85) }, ven2: { az: -152, el: 18, E: 1.6, c: tron(W, m, .7) }, troi: [tron('#9fb0cc', m, .3), .055], nen: 1, suong: 1 },
      vien: { key: { az: -24, el: 50, E: 1.9, a: .9, c: tron(W, m, .1), go: 30 }, ven: { az: 138, el: 30, E: 15, a: .45, c: tron(W, m, .72) }, ven2: { az: -138, el: 26, E: 11, c: tron(W, m, .72) }, troi: [tron('#9fb0cc', m, .5), .028], nen: .42, suong: 1.3 },
      tren: { key: { az: -12, el: 80, E: 9.5, a: .34, c: tron(W, m, .2), go: 15 }, ven: { az: 155, el: 30, E: 2.4, a: .5, c: tron(W, m, .9) }, ven2: { az: -150, el: 14, E: 1, c: tron(W, m, .8) }, troi: [tron('#9fb0cc', m, .4), .035], nen: .5, suong: 2 },
      haimau: { key: { az: -72, el: 24, E: 7.5, a: .55, c: tron('#ffffff', m, .86), go: 30 }, ven: { az: 74, el: 24, E: 7.5, a: .55, c: tron('#ffffff', n, .86) }, ven2: { az: 176, el: 62, E: 3, c: col('#ffffff') }, troi: [tron(m, n, .5), .03], nen: .8, suong: 1.2, doi: 1 },
      lanh: { key: { az: -36, el: 50, E: 5, a: 1.9, c: tron('#cfe2ff', m, .08), go: 34 }, ven: { az: 130, el: 40, E: 3, a: 1.1, c: tron('#a9ccff', m, .15) }, ven2: { az: -140, el: 20, E: 1, c: col('#8fb9ff') }, troi: [tron('#a8c8ff', m, .06), .3], nen: .8, suong: 1, lanh: 1 },
      bao: { key: { az: 158, el: 36, E: 17, a: .35, c: tron('#eaf1ff', m, .45), go: 24 }, ven: { az: -48, el: 24, E: 3, a: 1, c: tron('#bcd2ff', n, .4) }, ven2: { az: 58, el: 12, E: .8, c: tron(W, m, .6) }, troi: [tron('#7f93b8', m, .35), .05], nen: 1.1, suong: 1.9, may: 1 }
    }[s.kieu] || null; const r = R || den(Object.assign({}, sp, { sang: Object.assign({}, s, { kieu: 'mot' }) })); if (R) [r.key, r.ven, r.ven2].forEach(l => l.E *= k); if (R) r.troi[1] *= .5 + .8 * s.manh; return r;
  }
  const huong = (az, el) => V(Math.sin(az * PI / 180) * Math.cos(el * PI / 180), Math.sin(el * PI / 180), Math.cos(az * PI / 180) * Math.cos(el * PI / 180));

  /* ================= the fourteen ideas =================
     returns {vat: group (objects), phong: group (room), khung: [x0,y0,x1,y1] where the hero goes, fit: objects to frame, fov, pitch, tam: focus point, den(rig): changes to the light, ...} */
  function dungCanh(sp, lod) {
    const s = sp.phia === 'trai' ? -1 : 1, seed = sp.seed, r = B.rng(sp.kieu + seed), vat = new T.Group(), phong = new T.Group(), A = lay(sp.do1, lod, seed, sp.tuy1), sA = size(A), yaw = A.yaw + sp.goc.yaw;
    const C = { vat, phong, s, khung: [.4, .1, .96, .9], fov: 24, pitch: 9, tam: V(0, 1, 0), tuong: 7, R: 3.2, hero: null, to: 1 };
    const dat = (g, x, y, z, k, ry) => { const o = new T.Group(); o.add(g); o.position.set(x || 0, y || 0, z || 0); o.scale.setScalar(k || 1); o.rotation.y = ry || 0; return o; };
    const nguoi = (pose, x, z, h, ry) => { const m = lay('nguoi', lod, seed, { pose }), g = dat(dung(m), x, 0, z, h / (m.co ? 1.98 : size(m).y), ry); vat.add(g); return g; };
    const hero = (k, y, fn) => { const g = dat(dung(A, fn), 0, y || 0, 0, k || 1, yaw); vat.add(g); C.hero = g; C.tam = V(0, (y || 0) + sA.y * (k || 1) * .5, 0); return g; };
    switch (sp.trong ? 'trong' : sp.kieu) {
      case 'trong': hero(1, 0); C.khung = [.1, .07, .9, .93]; C.pitch = 12; C.den = d => { d.key = { az: -40, el: 52, E: 2.6, a: 1.7, c: col('#fff6ea'), go: 60 }; d.ven = { az: 130, el: 40, E: 2.5, a: .8, c: col('#ffffff') }; d.troi = [col('#eaf1ff'), .42]; d.nen = .5; d.suong = 0; d.may = d.doi = 0; }; break;
      case 'khonglo': {
        const k = clamp(1.9 / sA.y, 1, 1.5); hero(k, 0, min(2.2)); const h = .26; C.nguoi = nguoi('nhin', -s * (Math.min(sA.x, sA.z * .6 + sA.x * .4) * k * .5 + .02), Math.max(sA.x, sA.z) * k * .5 + .45, h, PI + s * -.35); C.khung = [.36, .05, .97, .93]; C.fov = 36; C.pitch = 1.6; C.tuong = 11; C.sau = .25; C.fit = [C.hero, C.nguoi]; C.hien = 1; C.to = 1.3; C.caoMin = .13;
        C.den = d => { d.suong *= 1.7; d.key.a *= .6; d.troi[1] *= 1.2; }; break;
      }
      case 'rocket': {
        const g = hero(1.15, 1.02, min(2)); const q = new T.Group(); vat.remove(g); q.add(g); g.position.set(0, 0, 0); g.children[0].position.y = -sA.y / 2; q.position.set(s * .25, 1.15 + sA.y * .5, 0); q.rotation.set(.32, 0, s * .38); vat.add(q); C.hero = q; C.tam = q.position.clone(); C.nguoi = nguoi('che', -s * .12, .5, .3, s * .5); C.khung = [.33, .015, .95, .94]; C.fov = 34; C.pitch = 3; C.tuong = 9; C.fit = [q, C.nguoi]; C.hien = 1; C.sau = .3; C.caoMin = .16;
        const y0 = q.position.y; C.tick = u => { q.position.y = y0 + Math.pow(u, 3) * .04; }; C.roi = 1; C.den = d => { d.suong *= 1.4; if (Math.cos(d.key.az * PI / 180) > 0) { d.key.el = Math.max(d.key.el, 62); d.key.a *= .6; } else { d.key.el = 64; d.key.go = 30; } }; break;
      }
      case 'bongla': {
        const Z = lay(sp.do2, lod, seed, sp.tuy2), sZ = size(Z), k = .92, lx = luoi(Z.parts, 'z', 40), lz = luoi(Z.parts, 'x', 40), ly = luoi(Z.parts, 'y', 40), ar = l => l.area * l.r * l.r, nam = !/^(oto|tau|giay|ngoinha|domino|tien|vang|bay|maytinh|quacau|burger|tachcafe)$/.test(sp.do2) && ar(ly) > Math.max(ar(lx), ar(lz)) * 1.22, ngang = !nam && ar(lz) > ar(lx) * 1.18, cao = nam ? sZ.z : sZ.y; hero(k, 0); C.hero.traverse(o => { if (o.isMesh) o.userData.vai = 'that'; });
        const az = -s * 33, dir = huong(az, 0), kz = Math.min(1.75 / cao, 1.9 / (ngang ? sZ.z : sZ.x)), day = (Math.hypot(sA.x, sA.z) * .5 * k * .5 + .22), gh = dat(dung(Z), -dir.x * day, 0, -dir.z * day, kz, az * PI / 180 + (ngang ? PI / 2 : 0)); if (nam) { gh.children[0].rotation.x = PI / 2; gh.children[0].position.y = sZ.z / 2; }
        const ma = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }); gh.traverse(o => { if (o.isMesh) { o.material = ma; o.userData.vai = 'ma'; o.renderOrder = 9; } }); vat.add(gh); C.ma = gh; C.tuong = 2.6; C.sangTuong = 1;
        { const yl = .95, L0 = V(dir.x * 5.6, yl, dir.z * 5.6), M1 = (L0.z + C.tuong) / (L0.z + dir.z * day); gh.position.y = yl - (yl + .12) / M1; C.keyP = L0; gh.updateMatrixWorld(true); C.them = []; const v = V(); gh.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 260)); for (let i = 0; i < a.count; i += st) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const t = (L0.z + C.tuong) / (L0.z - v.z); C.them.push(V(L0.x + (v.x - L0.x) * t, Math.max(0, yl + (v.y - yl) * t), -C.tuong)); } }); }
        C.cong = .01; C.fov = 25; C.pitch = 7; C.R = 3.4;
        C.khung = [.33, .05, .97, .93]; C.den = d => { const c = d.key.c; d.key = { az, el: 13, p: C.keyP, nham: V(.5 * s, .8, -.8), E: 9 * (.5 + .9 * sp.sang.manh), a: .07, c: tron('#' + c.getHexString(), '#fff1dc', .5), go: 25 }; d.ven.E *= .45; d.ven.el = 58; d.ven2.E *= .3; d.nen = .0; d.troi[1] = Math.min(d.troi[1], .1); d.suong *= .35; }; C.bong = 1; break;
      }
      case 'doidau': {
        const Z = lay(sp.do2, lod, seed, sp.tuy2), sZ = size(Z), ka = Math.min(1.55 / sA.y, 1.7 / Math.max(sA.x, sA.z), 1.15), kz = Math.min(1.55 / sZ.y, 1.7 / Math.max(sZ.x, sZ.z), 1.15), g1 = dat(dung(A), -1.28, 0, 0, ka, .55 + sp.goc.yaw), g2 = dat(dung(Z), 1.28, 0, 0, kz, -.55 + sp.goc.yaw); vat.add(g1, g2); C.hero = g1; C.hai = g2; C.fit = [g1, g2]; C.khung = [.05, .1, .95, .9]; C.tam = V(0, .8, 0); C.fov = 24; C.pitch = 6; C.R = 3.4;
        C.den = d => { const E = Math.max(d.key.E, 5); d.key = { az: -64, el: 26, E: E * 1.25, a: .6, c: tron('#ffffff', sp.sang.mau, .8), go: 20, nham: V(-1.28, .8, 0) }; d.ven = { az: 64, el: 26, E: E * 1.25, a: .6, c: tron('#ffffff', sp.sang.mau2, .8), go: 20, nham: V(1.28, .8, 0) }; d.ven2 = { az: 180, el: 50, E: 4, c: col('#ffffff') }; d.doi = 1; d.nen = Math.max(d.nen, .9); }; C.doi = 1; break;
      }
      case 'nut': {
        const mau = tron(sp.sang.mau, '#ffb060', .12), hai = A.u.splitKind === 'nut' && A.u.splitDir && Math.abs(A.yaw) < .46 && A.u.split, q = hai ? nut2(A, '#' + mau.getHexString()) : nut(A, seed, '#' + mau.getHexString()), g = dat(q.g, 0, 0, 0, 1, yaw); vat.add(g); C.hero = g; C.tam = V(0, sA.y / 2, 0); C.khung = [.42, .12, .94, .88]; const c = q.c.clone().applyAxisAngle(V(0, 1, 0), yaw); C.phu = { p: c, E: 7, c: mau, tia: 1 }; C.den = d => { d.suong *= 3; d.key.E *= .75; d.nen *= .7; d.troi[1] *= .8; }; C.fitHero = A; break;
      }
      case 'chim': {
        const k = clamp(2 / Math.max(sA.y, 1.2), 1, 1.35), sub = sA.y * k * (sA.y > 1.2 ? .4 : .3), g = hero(k, -sub, m => boc(m, 'chim', sh => { sh.vertexShader = 'varying float vWy;\n' + sh.vertexShader.replace('#include <fog_vertex>', 'vWy = ( modelMatrix * vec4( transformed, 1.0 ) ).y;\n#include <fog_vertex>'); sh.fragmentShader = 'varying float vWy;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= exp( min( 0., vWy ) * 7. );\n#include <opaque_fragment>'); })); const q = new T.Group(); vat.remove(g); q.add(g); q.rotation.set(-.1, 0, -s * (sA.y > sA.x * 1.6 ? .3 : .19)); vat.add(q); C.hero = q; C.tam = V(0, (sA.y * k - sub) / 2, 0); C.nuoc = { r: Math.max(sA.x, sA.z) * k * .42 }; C.khung = [.4, .1, .95, .66]; C.pitch = 7.5; C.tuong = 12; C.catY = 1; C.den = d => { d.nen *= 1.25; d.suong *= 1.3; }; C.fov = 26; break;
      }
      case 'matna': {
        const L = lay(sp.do1, 1, seed, sp.tuy1), sL = size(L), b = Math.max(sL.x, sL.z) * 1.22, bx = Math.max(.85, Math.min(b, sL.x * 1.3 + .25)), bz = Math.max(.8, Math.min(b, sL.z * 1.35 + .3)), nx = 15, nz = 11, pos = []; const xam = MAT('manocanh', { color: '#56595f', color2: '#3b3e43', rough: .7 }); hero(1.03, 0);
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (i - 7) * bx + (j % 2 ? bx / 2 : 0), z = (j ? 1 - j : 1.4) * bz; if (j === 1 && i === 7) continue; if (j === 1) { pos.push([(i - 7) * bx, z]); continue; } pos.push([x - bx / 2, z]); }
        L.parts.forEach(p => { const im = new T.InstancedMesh(p.geo, xam, pos.length), rr = B.rng('g' + seed); pos.forEach((q, i) => im.setMatrixAt(i, new T.Matrix4().makeRotationY(yaw + (rr() - .5) * .07).setPosition(q[0], 0, q[1]))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.dan = 1; phong.add(im); });
        C.khung = [.55, .27, .87, .66]; C.pitch = clamp(20 + 8 * (sL.y / 2), 20, 30); C.fov = 27; C.tuong = 13; C.R = 5.5; C.soluong = pos.length; C.phu = { p: V(.25 * s, 3.6, .9), nham: V(0, sA.y * .45, 0), E: 15, c: tron('#fff0d8', sp.sang.mau, .35), go: 13, a: .18 }; C.glow = 1;
        C.den = d => { d.key.E *= .3; d.ven.E *= .42; d.ven2.E *= .5; d.key.go = 40; d.ven.go = 40; d.nen *= .6; }; break;
      }
      case 'bay': {
        const tr = dung({ parts: gop(bayChuot()) }); tr.rotation.y = 0; const k = Math.min(1.02 / Math.max(sA.x, sA.z), 1.35 / sA.y, .9), g = new T.Group(); g.add(tr); const h = dat(dung(A), .93, .262, 0, k, yaw); g.add(h); g.rotation.y = s > 0 ? -.5 : PI + .5 - PI * 0; if (s < 0) { g.rotation.y = .5; tr.scale.x = -1; h.position.x = -.93; } vat.add(g); C.hero = h; C.fit = [g]; C.khung = [.3, .14, .97, .9]; C.pitch = 17; C.tam = V(s * .8, .6, .3); C.fov = 24; C.chuot = 1; C.den = d => { if (d.key.go < 20) { d.key.go = 19; } }; break;
      }
      case 'day': {
        const k = .96, g = hero(k, 0), q = new T.Group(); vat.remove(g); q.add(g); q.position.y = .62; q.rotation.set(.05, 0, s * .13); vat.add(q); C.hero = q; C.tam = V(0, .62 + sA.y * k / 2, 0); q.updateMatrixWorld(true);
        const L = luoi(A.parts, 'y', 21), pts = [], top = y => y; const pick = (fx, fz) => { let best = -1e9, p = null; for (let j = 0; j < 21; j++) for (let i = 0; i < 21; i++) { const h = L.hi[j * 21 + i]; if (h < -1e8) continue; const x = ((i + .5) / 21 * 2 - 1) * L.r, z = ((j + .5) / 21 * 2 - 1) * L.r, v = x * fx + z * fz + h * .32; if (v > best) { best = v; p = V(x, h - .01, z); } } return p; };
        const cs = Math.cos(-yaw), sn = Math.sin(-yaw); [[-1, .25], [1, .25], [-.35, -1], [.35, 1], [0, 0]].forEach(f => { const x = f[0] * cs - f[1] * sn * -1, z = -f[0] * sn * -1 * -1 + f[1] * cs, p = pick(f[0] * cs + f[1] * -sn, f[0] * sn + f[1] * cs); if (p) pts.push(p.clone().applyMatrix4(g.children[0].matrixWorld)); });
        const Y = C.tam.y + sA.y * k / 2 + .78, bar = new T.Group(), go = MAT('go', { color: '#8a5a30' }); bar.position.set(s * .1, Y, 0); bar.rotation.set(.12, .35, -s * .16); bar.add(mesh(tron_hop(1.75, .075, .15, .03), go)); const b2 = mesh(tron_hop(1.15, .07, .14, .03), go, 0, .07); b2.rotation.y = PI / 2; bar.add(b2); bar.add(mesh(new T.SphereGeometry(.045, 20, 14), MAT('dong'), 0, .12)); vat.add(bar); bar.updateMatrixWorld(true);
        const at = [V(-.83, 0, 0), V(.83, 0, 0), V(0, .07, -.54), V(0, .07, .54), V(0, .02, 0)], dayM = MAT('daythung', { color: '#d9cdb4', scale: 3 }); pts.forEach((p, i) => { const a = at[i].applyMatrix4(bar.matrixWorld), m = a.clone().lerp(p, .5); vat.add(mesh(ong([a, m, p], .0065, 12, 6), dayM)); vat.add(mesh(new T.TorusGeometry(.016, .006, 8, 16), MAT('thep'), p.x, p.y + .012, p.z)); });
        C.khung = [.42, -.03, .92, .84]; C.fit = [q, bar]; C.pitch = 3; C.R = 3.6; break;
      }
      case 'thap': {
        const L = lay(sp.do1, lod, seed, sp.tuy1), hf = luoi(L.parts, 'y', 30), n0 = clamp(Math.round(3.1 / (sA.y * .5)), 5, 26); const k = sA.y > 1.7 * Math.max(sA.x, sA.z) ? .95 : .5, mm = [], e = new T.Euler(), qn = new T.Quaternion(), rr = B.rng('thap' + seed); let buoc = 0; { let m = -1e9; for (let i = 0; i < hf.lo.length; i++) if (hf.hi[i] > -1e8) m = Math.max(m, hf.hi[i] - hf.lo[i]); let gap = -1e9; for (let i = 0; i < hf.lo.length; i++) if (hf.hi[i] > -1e8) gap = Math.max(gap, hf.hi[i] - hf.lo[i]); buoc = Math.max(gap, sA.y * .55) * 1.004; }
        const n = clamp(Math.round(3.3 / (buoc * k)), k > .6 ? 3 : 5, 30), w = Math.max(.35, Math.min(sA.x, sA.z)) * k; let P = V(0, 0, 0), ng = 0; const qT = new T.Quaternion();
        for (let i = 0; i < n; i++) { const t = i / (n - 1); ng = Math.pow(t, 1.7) * .46; const ry = yaw + (rr() - .5) * .5, tx = s * ng, jx = (rr() - .5) * w * .13, jz = (rr() - .5) * w * .13; qT.setFromEuler(e.set((rr() - .5) * .02, 0, -tx)); const q = qT.clone().multiply(qn.setFromEuler(e.set(0, ry, 0))); const p = P.clone().add(V(jx, 0, jz).applyQuaternion(qT)); if (i > n - 2) { q.premultiply(new T.Quaternion().setFromEuler(new T.Euler(.1, 0, -s * .28))); p.x += s * .14; p.y += .05 * k; } mm.push(new T.Matrix4().compose(p, q, V(k, k, k))); P.add(V(0, buoc * k, 0).applyQuaternion(qT)); }
        const g = new T.Group(); L.parts.forEach(p => { const im = new T.InstancedMesh(p.geo, p.mat, n); mm.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = p.cast; im.receiveShadow = true; im.frustumCulled = false; im.userData.kinh = p.mat.transmission > 0; g.add(im); }); vat.add(g); C.hero = g; C.tam = V(s * .2, P.y * .5, 0); C.khung = [.44, .05, .93, .93]; C.pitch = 2.5; C.fov = 30; C.R = 4; C.den = d => { if (d.key.go < 20) d.key.go = 22; }; break;
      }
      case 'long': {
        const bk = V(sA.x, sA.y, sA.z), rr = Math.hypot(bk.x, bk.z) / 2, k = Math.min(.68 / rr, 1.5 / bk.y), R = clamp(rr * k * 1.22, .55, .86), lg = longKinh(bk.y * k + R * .55 + .12, R); hero(k, .262); vat.add(lg.g); C.fit = [lg.g]; C.khung = [.42, .07, .92, .92]; C.pitch = 6; C.tam = V(0, .26 + bk.y * k / 2, 0); C.den = d => { if (d.key.el < 60 && d.key.az > -90 && d.key.az < 90) { d.key.el = lin(d.key.el, 74, .7); d.key.go = Math.min(d.key.go, 17); } d.suong *= 1.3; }; break;
      }
      case 'chay': {
        const mau = '#ff7a22', q = chay(A, seed, mau), g = dat(q.g, 0, 0, 0, 1, yaw); vat.add(g); C.hero = g; C.tam = V(0, sA.y / 2, 0); C.tick = q.tick; C.lua = 1; C.khung = [.42, .22, .93, .88]; C.phu = { p: V(s * .5, sA.y + .75, 1.1), nham: V(0, sA.y * .2, 0), E: 4.5, c: col('#ff6a1c'), go: 60, a: .5 }; C.den = d => { d.key.E *= .6; d.ven.E *= .7; d.troi[1] *= .7; d.nen *= .7; d.suong *= 1.2; }; C.fitHero = A; break;
      }
      case 'can': {
        const Z = lay(sp.do2, lod, seed, sp.tuy2), sZ = size(Z), c = canThat(s, lod, seed) || caiCan(s * .2), nang = s > 0 ? 1 : 0, put = (M, sM, P, y) => { const k = Math.min(c.R * 1.6 / Math.hypot(sM.x, sM.z), (c.m ? 1.05 : 1.02) / sM.y); const g = dat(dung(M), P.x, P.y, P.z, k, M.yaw + y); vat.add(g); return g; }; if (c.m) { vat.add(dat(dung(c.m), 0, 0, 0, c.k)); } else vat.add(dung({ parts: gop(c.g) })); C.hero = put(A, sA, c.pans[nang], sp.goc.yaw); C.hai = put(Z, sZ, c.pans[1 - nang], sp.goc.yaw); C.fit = [vat]; C.khung = [.16, .06, .97, .93]; C.tam = V(0, 1.5, 0); C.pitch = 5; C.R = 4; C.den = d => { if (d.key.go < 22) d.key.go = 24; }; break;
      }
      case 'ho': {
        const Rh = clamp(Math.max(sA.x, sA.z) * .72, .95, 1.35), g = hero(.9, .55); const q = new T.Group(); vat.remove(g); q.add(g); q.rotation.set(.1, 0, s * .16); vat.add(q); C.hero = q; C.tam = V(0, .55 + sA.y * .45, 0); C.ho = Rh;
        const wall = new T.CylinderGeometry(Rh, Rh * .985, 9, 128, 12, true); wall.translate(0, -4.5, 0); const wm = boc(MAT('betong', { color: '#8f8a84', side: T.BackSide, bump: 1.2 }), 'ho', sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= .55 * exp( vBp.y * 2.7 );\n#include <opaque_fragment>'); }); const w = mesh(wall, wm); w.castShadow = false; phong.add(w); const lip = mesh(new T.TorusGeometry(Rh + .012, .022, 12, 160).rotateX(PI / 2), MAT('betong', { color: '#9a958e' }), 0, -.008); lip.castShadow = false; phong.add(lip); const da = mesh(new T.CircleGeometry(Rh * 1.1, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0 }), 0, -8.9); da.castShadow = false; da.receiveShadow = false; phong.add(da);
        C.khung = [.38, .08, .95, .92]; C.pitch = 21; C.fov = 27; C.tuong = 12; const ring = new T.Object3D(); ring.userData.diem = [V(-Rh, 0, 0), V(Rh, 0, 0), V(0, 0, Rh), V(0, 0, -Rh)]; C.them = ring.userData.diem; C.phu = { p: V(0, -4, 0), nham: V(0, 1, 0), E: 3.2, c: tron(sp.sang.mau, '#ffffff', .1), go: 24, a: .5 }; C.den = d => { d.suong *= 1.4; d.nen *= .8; }; break;
      }
      default: hero(1, 0);
    }
    if (!C.fit) C.fit = [C.hero];
    C.pitch += clamp((A.pitch - .2) * 40, -4, 14) * (sp.kieu === 'khonglo' || sp.kieu === 'rocket' || sp.kieu === 'chim' ? .2 : sp.kieu === 'bongla' || sp.kieu === 'ho' || sp.kieu === 'matna' ? .3 : 1);
    // room
    const nm = nenMat(false); C.nenM = nm; let fl; if (C.nuoc) { const w = nenMat(true); C.nuocM = w; const d = mesh(new T.CircleGeometry(30, 48).rotateX(-PI / 2), w); d.castShadow = false; d.renderOrder = 2; C.nuocMe = d; phong.add(d); const wg = cyc(C.tuong, 3, 20); wg.translate(0, -1.2, 0); fl = mesh(wg, nm); } else fl = mesh(cyc(C.tuong, C.cong || 2.6, 20), nm); fl.castShadow = false; fl.userData.san = 1; fl.frustumCulled = false; phong.add(fl);
    if (!sp.trong) hat(C, sp); C.root = new T.Group(); C.root.add(vat, phong); C.root.updateMatrixWorld(true);
    // points used to frame the shot and for box()
    const diem = (o, n) => { const out = [], v = V(), m4 = new T.Matrix4(); o.traverse(q => { if (!q.isMesh || q.userData.lua || q.userData.vun || q.userData.hat || q.userData.vai === 'ma') return; const a = q.geometry.attributes.position, c = q.isInstancedMesh ? q.count : 1, st = Math.max(1, Math.floor(a.count / Math.max(24, n / c))); for (let i = 0; i < c; i++) { m4.copy(q.matrixWorld); if (q.isInstancedMesh) { const z = new T.Matrix4(); q.getMatrixAt(i, z); m4.multiply(z); } const b = q.geometry.boundingBox || (q.geometry.computeBoundingBox(), q.geometry.boundingBox); for (let j = 0; j < a.count; j += st) out.push(v.fromBufferAttribute(a, j).applyMatrix4(m4).clone()); ['x', 'y', 'z'].forEach(ax => { let lo = 0, hi = 0; for (let j = 0; j < a.count; j++) { const w = a['get' + ax.toUpperCase()](j); if (w < a['get' + ax.toUpperCase()](lo)) lo = j; if (w > a['get' + ax.toUpperCase()](hi)) hi = j; } out.push(v.fromBufferAttribute(a, lo).applyMatrix4(m4).clone(), v.fromBufferAttribute(a, hi).applyMatrix4(m4).clone()); }); } }); return C.catY ? out.filter(p => p.y > -.02) : out; };
    C.pHero = diem(C.hero, 900); C.pFit = C.fit.length === 1 && C.fit[0] === C.hero ? C.pHero : [].concat(...C.fit.map(f => diem(f, 700))); if (C.them) C.pFit = C.pFit.concat(C.them);
    return C;
  }

  // dust in the beam, embers, falling debris: real little solids, blurred by lens and motion like everything else
  function hat(C, sp) {
    const r = B.rng('hat' + sp.seed), lua = C.lua || C.roi && 0, n = Math.round((C.lua ? 130 : 260) * sp.hat); if (!n) return; const im = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }), n), P = []; im.userData.hat = 1; im.castShadow = im.receiveShadow = false; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < n; i++) { if (C.lua) { const t = Math.pow(r(), 1.3), a = r() * 6.28, R = .25 + t * 1.5 * r() + .3 * r(); P.push({ p: V(Math.cos(a) * R * 1.25, .3 + t * 3.1, Math.sin(a) * R * .9 + .2), v: V((r() - .5) * .06, .03 + r() * .07, (r() - .5) * .05), s: .0035 + .009 * Math.pow(r(), 3), g: (10 + 26 * r()) * (1 - t * .55), c: col('#ff6a1a').lerp(col('#ffc46a'), r() * .6) }); } else P.push({ p: V((r() - .5) * 7, r() * 3.6, -2.6 + r() * 6.4), v: V((r() - .5) * .006, (r() - .5) * .006, 0), s: .0016 + .0042 * Math.pow(r(), 4), g: .5 + 1.3 * r() }); }
    im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); (C.lua ? C.vat : C.phong).add(im); C.hat = { im, P, lua: !!C.lua };
  }

  /* ================= default spec ================= */
  const MAC = { kieu: 'khonglo', do1: 'xu', do2: 'congtay', goc: { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 }, sang: { kieu: 'mot', mau: '#ff6a2b', mau2: '#2f7bff', manh: .6 }, nen: { kieu: 'toi', mau: '#7a1f12' }, hat: .35, mo: .35, seed: 1, phia: 'phai' };
  function chuan(a) { a = a || {}; const o = Object.assign({}, MAC, a); o.goc = Object.assign({}, MAC.goc, a.goc); o.sang = Object.assign({}, MAC.sang, a.sang); o.nen = Object.assign({}, MAC.nen, a.nen); if (!B.KIEU[o.kieu]) o.kieu = MAC.kieu; if (!B.DO[o.do1]) o.do1 = MAC.do1; if (!o.do2 || !B.DO[o.do2]) o.do2 = o.do1 === 'vang' ? 'dongho' : 'vang'; for (const k of ['yaw', 'pitch', 'zoom', 'x', 'y']) o.goc[k] = +o.goc[k] || (k === 'zoom' ? 1 : 0); o.goc.zoom = clamp(o.goc.zoom, .4, 4); if (!a.goc || a.goc.x == null) o.goc.x = o.phia === 'trai' ? -.2 : .2; o.phia = o.goc.x < 0 ? 'trai' : 'phai'; { let h = +o.seed; if (!isFinite(h)) { h = 0; for (const c of String(o.seed)) h = (h * 31 + c.charCodeAt(0)) % 9973; } o.so = h % 1000; } o.hat = clamp(+o.hat || 0, 0, 1); o.mo = clamp(+o.mo || 0, 0, 1); o.sang.manh = clamp(+o.sang.manh || 0, 0, 1); return o; }

  /* ================= full-screen shaders ================= */
  const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
  // haze (single scattering at random depths, with the lamps' shadow maps) and running sum
  const GOM = `
  varying vec2 u; uniform sampler2D tMau, tSau, tCu; uniform mat4 mInv; uniform vec3 cam; uniform float seed, dac, khoi, hepN, dau, vatK; uniform vec3 amb;
  uniform sampler2D sm[3]; uniform mat4 sM[3]; uniform vec3 lP[3], lD[3], lC[3]; uniform vec2 lG[3]; uniform vec2 lB;
  ` + NOISE + `
  float gd( vec4 v ){ return dot( v, vec4( 255./256./16777216., 255./256./65536., 255./256./256., 255./256. ) ); }
  float mo( vec3 p ){ if ( p.y < -.03 ) return 0.; float h = exp( -max( 0., p.y ) * .16 ); if ( khoi <= 0. ) return h; float n = fb( p * .62 + vec3( 0., 3., 1. ) ); return h * mix( 1., smoothstep( .28, .72, n ) * 2.6, khoi ); }
  vec3 lamp( int i, sampler2D m, vec3 p, vec3 rd ){ vec3 q = p - lP[i]; float d2 = dot( q, q ); vec3 l = q / sqrt( d2 ); float c = smoothstep( lG[i].x, lG[i].y, dot( l, lD[i] ) ); if ( c <= 0. ) return vec3( 0. ); vec4 s = sM[i] * vec4( p, 1. ); s.xyz /= s.w; float v = ( s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. ) ? 1. : step( s.z - .0006, gd( texture2D( m, s.xy ) ) ); float mu = dot( l, -rd ); float ph = .45 + 1.9 * pow( max( 0., mu * .5 + .5 ), 5. ); return lC[i] * c * v * ph / max( d2, 9. ); }
  void main(){
    vec4 c = texture2D( tMau, u ); float z = texture2D( tSau, u ).r; vec4 h = mInv * vec4( u * 2. - 1., z * 2. - 1., 1. ); vec3 w = h.xyz / h.w; vec3 rd = w - cam; float D = length( rd ); rd /= D; D = min( D, 26. );
    float T = 1.; vec3 S = vec3( 0. );
    if ( dac > 0. ) { float t0 = 1.; float L = max( 0., D - t0 ); float j = fract( h31( vec3( gl_FragCoord.xy, 1.7 ) ) + seed * .6180339887 ); float od = 0.;
      for ( int k = 0; k < 8; k ++ ) { if ( float( k ) >= hepN ) break; float t = t0 + L * ( float( k ) + j ) / hepN; vec3 p = cam + rd * t; float dn = mo( p ) * dac * mix( .1, 1., smoothstep( lB.x - .9, lB.x + 1.2, t ) ); float w1 = L / hepN; float tr = exp( -od - dn * w1 * .5 ); od += dn * w1; S += tr * dn * w1 * ( lamp( 0, sm[0], p, rd ) + lamp( 1, sm[1], p, rd ) + lamp( 2, sm[2], p, rd ) + amb ); }
      T = exp( -od ); }
    vec3 r = c.rgb * T + S * ( vatK > .5 ? c.a : 1. ); r = min( r, vec3( 24. ) ); if ( ! ( r.x >= 0. && r.y >= 0. && r.z >= 0. ) ) r = vec3( 0. );
    vec4 o = vec4( r, c.a ); if ( dau < .5 ) o += texture2D( tCu, u ); gl_FragColor = o;
  }`;
  const SANG = `varying vec2 u; uniform sampler2D t; uniform float k, ng; uniform vec2 px; void main(){ vec3 s = vec3( 0. ); for ( int i = -1; i <= 2; i ++ ) for ( int j = -1; j <= 2; j ++ ) { vec3 c = texture2D( t, u + ( vec2( float( i ), float( j ) ) - .5 ) * px ).rgb * k; float l = max( c.r, max( c.g, c.b ) ); c *= ng > 0. ? max( 0., l - ng ) / max( l, 1e-4 ) : 1.; s += min( c, vec3( 12. ) ); } gl_FragColor = vec4( s / 16., 1. ); }`;
  const MO = `varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec3 s = vec3( 0. ); float w = 0.; for ( int i = -6; i <= 6; i ++ ) { float f = float( i ), g = exp( -f * f / 14. ); s += texture2D( t, u + d * f ).rgb * g; w += g; } gl_FragColor = vec4( s / w, 1. ); }`;
  const PHIM = `
  varying vec2 u; uniform sampler2D t, b1, b2; uniform float k, pho, hatP, toiV, vatK, bl; uniform vec2 res;
  vec3 aces( vec3 c ){ const mat3 A = mat3( .59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777 ), O = mat3( 1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602 ); c = A * c; c = ( c * ( c + .0245786 ) - .000090537 ) / ( c * ( .983729 * c + .432951 ) + .238081 ); return clamp( O * c, 0., 1. ); }
  float h( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  void main(){ vec4 s = texture2D( t, u ) * k; float a = 1.; vec3 c = s.rgb; if ( vatK > .5 ) { a = clamp( max( s.a, min( 1., max( c.r, max( c.g, c.b ) ) * .9 ) ), 0., 1. ); c = a > .002 ? c / a : vec3( 0. ); }
    c += ( texture2D( b1, u ).rgb * .6 + texture2D( b2, u ).rgb * .75 ) * bl;
    vec2 q = ( u - .5 ) * vec2( 1., .82 ); c *= 1. - toiV * smoothstep( .16, .62, length( q ) ); c = aces( c * pho );
    c = pow( c, vec3( 1. / 2.2 ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, 1.12 ); c = mix( c, c * c * ( 3. - 2. * c ), .22 );
    float g = h( gl_FragCoord.xy ) + h( gl_FragCoord.xy + 91.7 ) - 1.; c += g * hatP * ( .35 + .65 * ( 1. - abs( 2. * l - 1. ) ) ); gl_FragColor = vec4( clamp( c, 0., 1. ), a );
  }`;

  /* ================= studio ================= */
  const Studio = B.Studio = {};
  Studio.MAC = MAC;
  Studio.create = function (canvas, opt) {
    opt = opt || {};
    const R = new T.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', depth: true, stencil: false });
    R.setPixelRatio(1); R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.NoToneMapping; R.info.autoReset = true;
    const gl = R.getContext(), f32 = !!gl.getExtension('EXT_color_buffer_float') && !opt.ep, f16 = opt.ep === 'byte' ? false : f32 || !!gl.getExtension('EXT_color_buffer_half_float') || opt.ep === 'half'; gl.getExtension('OES_texture_float_linear');
    const probe = ty => { try { const t = new T.WebGLRenderTarget(4, 4, { type: ty, depthBuffer: false }); R.setRenderTarget(t); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; R.setRenderTarget(null); t.dispose(); return ok; } catch (e) { return false; } };
    const muc = f32 && probe(T.FloatType) ? 'float' : f16 && probe(T.HalfFloatType) ? 'half' : 'byte', KIEU = muc === 'byte' ? T.UnsignedByteType : T.HalfFloatType; // byte: summed on the CPU
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 16 / 9, .05, 80), cam2 = new T.PerspectiveCamera(24, 16 / 9, .05, 80); [cam, cam2].forEach(c => { c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; }); scene.environment = null;
    const SMS = opt.bong || 1024;
    const spot = () => { const l = new T.SpotLight('#fff', 1, 0, .4, .6, 2); l.castShadow = true; l.shadow.mapSize.set(SMS, SMS); l.shadow.bias = -.0006; scene.add(l, l.target); return l; };
    const L = [spot(), spot(), spot()], L4 = new T.SpotLight('#fff', 1, 0, .6, .7, 2); scene.add(L4, L4.target); const sky = new T.DirectionalLight('#fff', 1); sky.castShadow = true; sky.shadow.mapSize.set(SMS, SMS); sky.shadow.bias = -.0012; scene.add(sky, sky.target); const day = new T.HemisphereLight('#000', '#000', 1); scene.add(day);
    let cur = null; // scene content now in place
    // who casts a shadow for which lamp (the phantom of 'bongla' only for the key, glass only now and then)
    const casters = (i) => { if (cur && cur.ds) cur.ds.forEach(o => { const v = o.userData.vai; o.castShadow = o.userData.c0 && (!o.userData.kinh || kinhBong) && (v === 'ma' ? i === 0 : v === 'that' ? i !== 0 : true); }); };
    let kinhBong = false; [...L, sky].forEach((l, i) => { const s = l.shadow, f = s.updateMatrices.bind(s); s.updateMatrices = x => { casters(i); f(x); }; });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const sm = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending }), un = v => ({ value: v });
    const mGom = sm(GOM, { tMau: un(null), tSau: un(null), tCu: un(null), mInv: un(new T.Matrix4()), cam: un(V()), seed: un(0), dac: un(0), khoi: un(0), hepN: un(3), dau: un(1), vatK: un(0), amb: un(col('#000')), sm: un([null, null, null]), sM: un([new T.Matrix4(), new T.Matrix4(), new T.Matrix4()]), lP: un([V(), V(), V()]), lD: un([V(), V(), V()]), lC: un([V(), V(), V()]), lG: un([new T.Vector2(), new T.Vector2(), new T.Vector2()]), lB: un(new T.Vector2()) });
    const mSang = sm(SANG, { t: un(null), k: un(1), ng: un(0), px: un(new T.Vector2()) }), mMo = sm(MO, { t: un(null), d: un(new T.Vector2()) }), mPhim = sm(PHIM, { t: un(null), b1: un(null), b2: un(null), k: un(1), pho: un(1), hatP: un(.045), toiV: un(.5), vatK: un(0), bl: un(1), res: un(new T.Vector2()) });
    const ve = (m, rt) => { quad.material = m; R.setRenderTarget(rt); R.render(qs, qc); };

    /* a place to develop a picture */
    function phim(w, h, min) {
      const o = { type: KIEU, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }, N = { type: muc === 'float' && !min ? T.FloatType : KIEU, minFilter: min ? T.LinearFilter : T.NearestFilter, magFilter: min ? T.LinearFilter : T.NearestFilter, depthBuffer: false };
      const p = { w, h, c: new T.WebGLRenderTarget(w, h, Object.assign({ depthBuffer: true }, o)), g: new T.WebGLRenderTarget(Math.ceil(w * .6), Math.ceil(h * .6), Object.assign({ depthBuffer: true }, o)), a: new T.WebGLRenderTarget(w, h, N), b: new T.WebGLRenderTarget(w, h, N), n: 0 };
      p.c.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); const e = d => new T.WebGLRenderTarget(Math.max(2, Math.ceil(w / d)), Math.max(2, Math.ceil(h / d)), Object.assign({ depthBuffer: false }, o)); p.s = [e(4), e(4), e(16), e(16)]; if (muc === 'byte') { p.cpu = new Float32Array(w * h * 4); p.buf = new Uint8Array(w * h * 4); p.tex = new T.DataTexture(p.cpu, w, h, T.RGBAFormat, T.FloatType); }
      p.huy = () => { [p.c, p.g, p.a, p.b, ...p.s].forEach(t => t.dispose()); p.c.depthTexture.dispose(); p.tex && p.tex.dispose(); }; return p;
    }

    /* environment per light set-up */
    const envs = new Map();
    function env(sp, d) {
      const k = JSON.stringify([sp.sang, sp.nen, sp.phia, sp.trong ? 't' : sp.kieu === 'doidau' || sp.kieu === 'bongla' ? sp.kieu : 0]); let e = envs.get(k); if (e) { envs.delete(k); envs.set(k, e); return e; }
      const hop = []; const add = (l, w, h, g) => { if (!l || !l.E) return; const p = huong(l.az, l.el).multiplyScalar(7); hop.push([p.x, p.y, p.z, w, h, '#' + l.c.getHexString(), g * l.E]); };
      const a = d.key.a; add(d.key, 2.2 + a * 3, 2.2 + a * 3, 1.15 / (1 + a * .5)); add(d.ven, 1.1, 6.5, .95); add(d.ven2, 1, 6, .8); const g = tron(sp.nen.mau, sp.sang.mau, .1); hop.push([0, 2, -8, 11, 4.5, '#' + g.getHexString(), .9 * d.nen + .1]); [-56, 56, 8].forEach((az, i) => { const q = huong(az, i === 2 ? 24 : 10).multiplyScalar(7.5); hop.push([q.x, q.y, q.z, i === 2 ? 4 : 6, i === 2 ? 2.4 : 5, '#' + tron('#' + d.key.c.getHexString(), '#ffffff', .4).getHexString(), (i === 2 ? .06 : .13) * clamp(d.key.E, 4, 9)]); }); hop.push([0, -4.6, 5.4, 7, 3.2, '#' + tron('#' + d.key.c.getHexString(), sp.nen.mau, .35).getHexString(), .15 * clamp(d.key.E, 3, 9)]); hop.push([0, 9, .5, 7, 1.6, '#ffffff', .55 + d.troi[1] * 4]); hop.push([d.key.az < 0 ? -2.6 : 2.6, 3.4, 7.2, 5.5, 4.2, '#' + d.key.c.getHexString(), .035 * Math.min(8, d.key.E) + .1 + d.troi[1]]); hop.push([d.key.az < 0 ? 4.5 : -4.5, 1.6, 5.5, .8, 5, '#' + tron('#ffffff', sp.sang.mau, .15).getHexString(), .42 + d.troi[1] * 2]);
      const ro = d.troi[0].clone().multiplyScalar(.12 + d.troi[1] * 1.1), sa = sanMau(sp).multiplyScalar(.14); e = B.Mat.env(R, { phong: '#' + ro.getHexString(), san: '#' + sa.getHexString(), hop }); envs.set(k, e); if (envs.size > 6) { const o = envs.keys().next().value; envs.get(o).userData.rt.dispose(); envs.delete(o); } return e;
    }
    const sanMau = sp => { const n = sp.nen; return sp.trong ? col(n.mau) : n.kieu === 'mau' ? col(n.mau) : n.kieu === 'giay' ? tron('#f4f0e8', n.mau, .6) : tron('#15171b', n.mau, n.kieu === 'san' ? .1 : .3); };

    /* put a scene and its light in place for one spec */
    const canhs = new Map(), kSp = (sp, lod) => JSON.stringify([sp.trong ? 'trong' : sp.kieu, sp.do1, B.KIEU[sp.kieu][2] ? [sp.do2, sp.tuy2] : 0, sp.tuy1, sp.goc.yaw, sp.phia, sp.seed, sp.hat, lod, sp.kieu === 'nut' || sp.kieu === 'matna' || sp.kieu === 'ho' || sp.kieu === 'bongla' || sp.kieu === 'doidau' ? sp.sang : 0, B.Models ? [!!B.Models[sp.do1], !!B.Models[sp.do2]] : 0]);
    function huyCanh(C) { C.root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (!o.isMesh) return; if (!dungChung.has(o.geometry)) o.geometry.dispose(); [o.material, o.customDepthMaterial].forEach(m => { if (m && (m.userData.tam || m.isShaderMaterial || m.isMeshDepthMaterial || m.isMeshBasicMaterial)) m.dispose(); }); }); }
    const dungChung = { has: g => { for (const e of kho.values()) for (const p of e.parts) if (p.geo === g) return true; return false; } };
    function layCanh(sp, lod) {
      const k = kSp(sp, lod); let C = canhs.get(k); if (!C) { C = dungCanh(sp, lod); C.ds = []; C.root.traverse(o => { if (o.isMesh) { o.userData.c0 = o.castShadow; o.userData.m0 = o.material; C.ds.push(o); } }); } canhs.delete(k); canhs.set(k, C);
      while (canhs.size > 3) { const o = [...canhs.keys()].find(x => canhs.get(x) !== cur && x !== k); if (!o) break; huyCanh(canhs.get(o)); canhs.delete(o); } return C;
    }
    const G = { V: new T.Matrix4(), t: V(), x: V(), y: V(), z: V(), p: V() };
    function khungHinh(C, sp, asp) { // solve distance and lens shift so that the subject fills its place in the frame
      const pitch = clamp(C.pitch + sp.goc.pitch * 180 / PI, .4, 80) * PI / 180, f = 1 / Math.tan(C.fov * PI / 360), dir = V(0, Math.sin(pitch), Math.cos(pitch)); let k = C.khung; if (C.s < 0 && sp.kieu !== 'doidau') k = [1 - k[2], k[1], 1 - k[0], k[3]];
      const z = dir, x = V(1, 0, 0), y = V().crossVectors(z, x), c = V(); const b = new T.Box3().setFromPoints(C.pFit); b.getCenter(c); const Q = C.pFit.map(p => { const q = p.clone().sub(c); return [q.dot(x), q.dot(y), q.dot(z)]; }); let d = 6, m; const tw = (k[2] - k[0]) * 2, th = (k[3] - k[1]) * 2;
      const pr = d => { let a = 1e9, b = -1e9, e = 1e9, g = -1e9; for (const q of Q) { const w = 1 / Math.max(.05, d - q[2]), X = q[0] * w * f / asp, Y = q[1] * w * f; if (X < a) a = X; if (X > b) b = X; if (Y < e) e = Y; if (Y > g) g = Y; } return [a, b, e, g]; };
      for (let i = 0; i < 14; i++) { m = pr(d); const q = Math.max((m[1] - m[0]) / tw, (m[3] - m[2]) / th); d = Math.max(1.5, d * (1 + (q - 1) * .85)); } const d1 = Math.max(.9, d / sp.goc.zoom); m = pr(d1);
      // stand in the lower part of its place rather than float in the middle
      const sx = (k[0] + k[2]) - 1 - (m[0] + m[1]) / 2 + (sp.trong ? 0 : sp.goc.x - C.s * .2) * 2, hc = (m[3] - m[2]), y0 = 1 - 2 * k[3], sy = lin(1 - (k[1] + k[3]) - (m[2] + m[3]) / 2, y0 - m[2], hc < th * .98 ? .45 : 0) - sp.goc.y * 2;
      const P = c.clone().addScaledVector(dir, d1); if (C.caoMin && P.y < C.caoMin) P.y = C.caoMin; return { P, x, y, z, f, asp, sx, sy, d: d1, c };
    }
    const lechZ = (K, p) => G.p.copy(p).sub(K.P).dot(K.z) * -1;
    function datMay(K, jx, jy, lx, ly, fo) { // camera matrices for one sample
      const P = K.P.clone().addScaledVector(K.x, lx).addScaledVector(K.y, ly); cam.matrixWorld.makeBasis(K.x, K.y, K.z).setPosition(P); cam.matrix.copy(cam.matrixWorld); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const n = .05, fa = 70, e = cam.projectionMatrix.elements, a = K.f / K.asp;
      for (let i = 0; i < 16; i++) e[i] = 0; e[0] = a; e[5] = K.f; e[10] = -(fa + n) / (fa - n); e[11] = -1; e[14] = -2 * fa * n / (fa - n); e[8] = -(K.sx + jx) - a * lx / fo; e[9] = -(K.sy + jy) - K.f * ly / fo; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.position.copy(P); return P;
    }
    const F = new T.Matrix4().makeScale(-1, 1, 1), ME = new T.Matrix4();
    function datGuong(nx, nz, y0) { // mirrored camera; the slight shear (nx,nz) blurs reflections with height, sharp at the contact
      const m = ME.set(1, nx, 0, 0, 0, -1, 0, 2 * (y0 || 0), 0, nz, 1, 0, 0, 0, 0, 1); cam2.matrixWorldInverse.copy(F).multiply(cam.matrixWorldInverse).multiply(m); cam2.matrixWorld.copy(cam2.matrixWorldInverse).invert(); cam2.projectionMatrix.copy(F).multiply(cam.projectionMatrix).multiply(F);
      const n4 = new T.Vector4(0, 1, 0, .004).applyMatrix4(new T.Matrix4().copy(cam2.matrixWorld).transpose()), e = cam2.projectionMatrix.elements, q = new T.Vector4((Math.sign(n4.x) + e[8]) / e[0], (Math.sign(n4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); n4.multiplyScalar(2 / n4.dot(q)); e[2] = n4.x; e[6] = n4.y; e[10] = n4.z + 1; e[14] = n4.w; cam2.projectionMatrixInverse.copy(cam2.projectionMatrix).invert();
    }
    const giu = new T.MeshBasicMaterial({ colorWrite: false }); giu.side = T.DoubleSide;

    /* one sample. J: {sp, C, K, d, p (film), vat, n (planned samples), nhanh (single still pass)} */
    function mau1(J, i) {
      const { sp, C, K, d, p } = J, n = J.n, H = (b, o) => (halton(i, b) + (o || 0)) % 1, nh = J.nhanh; if (cur !== C) { if (cur) scene.remove(cur.root); scene.add(C.root); cur = C; }
      scene.environment = J.env; const s = C.s, tam = C.tam, sd = (i * .61803398875) % 1, mem = nh || n < 6 ? 12 : n < 20 ? 7 : n < 80 ? 3 : 2; kinhBong = !nh && i % 3 === 0;
      if (C.tick) C.tick(nh ? .5 : H(7, .31));
      // camera
      const fo = J.fo, ap = nh ? 0 : J.ap, ld = disk(H(5), H(7)); datMay(K, nh ? 0 : (H(2) - .5) * 2 / p.w * 1.15, nh ? 0 : (H(3) - .5) * 2 / p.h * 1.15, ld[0] * ap, ld[1] * ap, fo);
      // lamps
      const lam = (l, o, b1, b2, k) => {
        if (!o || !o.E) { l.intensity = 0; l.position.set(0, 9, 0); l.target.position.set(0, 0, 0); l.angle = .1; l.updateMatrixWorld(); l.target.updateMatrixWorld(); return; }
        const c = o.nham || tam, xa = o.xa || 6.5, dir = o.p ? o.p.clone().sub(c) : huong(s * o.az, o.el).multiplyScalar(xa * (C.R > 4 ? 1.5 : 1)), D = dir.length(), P = c.clone().add(dir), a = nh ? 0 : o.a || 0, q = disk(H(b1, .17), H(b2, .43)), w = dir.clone().normalize(), ux = V().crossVectors(Math.abs(w.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), w).normalize(), uy = V().crossVectors(w, ux); P.addScaledVector(ux, q[0] * a).addScaledVector(uy, q[1] * a); if (!o.p) P.y = Math.max(.15, P.y);
        l.position.copy(P); l.target.position.copy(c); let E = o.E * D * D;
        if (o.tia) { l.position.copy(o.p); const u = H(b1) * 2 - 1, v = H(b2) * 2 * PI, r = Math.sqrt(1 - u * u), t = nh ? V(0, -.2, 1) : V(r * Math.cos(v), u, r * Math.sin(v)); l.target.position.copy(o.p).add(t); E = o.E * 4; l.angle = 1.05; l.penumbra = .25; if (l.shadow) { l.shadow.camera.near = .06; l.shadow.camera.far = 14; } } else { l.angle = (o.go || 26) * PI / 180; l.penumbra = .75; if (l.shadow) { l.shadow.camera.near = Math.max(.6, D * .3); l.shadow.camera.far = D + 14; } }
        l.color.copy(o.c); l.intensity = E; if (l.shadow && l.castShadow) { l.shadow.normalBias = o.tia ? .004 : .012; { const c = l.shadow.camera, z = o.tia ? .7 : D; l.shadow.bias = -(o.tia ? .012 : .007) * c.near * c.far / (c.far - c.near) / (z * z); } const pen = nh ? 1 + Math.min(1.5, (o.a || 0)) : 1; l.shadow.radius = Math.floor(C.bong && k === 0 ? Math.min(mem, 3) : mem * pen) + sd * .98; } l.updateMatrixWorld(); l.target.updateMatrixWorld();
      };
      lam(L[0], d.key, 3, 11, 0); lam(L[1], d.ven, 5, 13, 1); lam(L[2], C.phu, 2, 3, 2); lam(L4, d.ven2, 2, 5, 3);
      // one direction of the sky
      const hy = nh ? .8 : .06 + .94 * H(11), ha = (nh ? .62 : H(13)) * 2 * PI, hr = Math.sqrt(1 - hy * hy), hd = V(hr * Math.cos(ha), hy, hr * Math.sin(ha)), kd = huong(s * d.key.az, d.key.el); sky.position.copy(tam).addScaledVector(hd, 9); sky.target.position.copy(tam); sky.color.copy(d.troi[0]).lerp(d.key.c, .5 * Math.max(0, hd.dot(kd))); const giay = sp.nen.kieu === 'giay' ? .36 : sp.nen.kieu === 'mau' ? .13 : 0; sky.intensity = (d.troi[1] + giay) * 2 * PI * (.45 + .55 * hy + .7 * Math.max(0, hd.dot(kd))) * (nh ? .75 : 1); { const c = sky.shadow.camera, r = C.R + .6; c.left = c.bottom = -r; c.right = c.top = r; c.near = .5; c.far = 20; c.updateProjectionMatrix(); sky.shadow.normalBias = .03; sky.shadow.radius = Math.floor(mem * (nh ? 1.8 : 1)) + sd * .98; } sky.updateMatrixWorld(); sky.target.updateMatrixWorld();
      const sa = sanMau(sp); day.groundColor.copy(sa).multiply(col('#ffffff').lerp(d.key.c, .5)).multiplyScalar(clamp(d.key.E * Math.sin(d.key.el * PI / 180), 0, 6) * .28 + d.troi[1]); day.color.set(0); day.position.set(0, 1, 0); day.updateMatrixWorld();
      // room
      const ms = [C.nenM]; if (C.nuocM) ms.push(C.nuocM); const nk = sp.nen.kieu, guong = J.vat ? 0 : C.nuocM ? 1 : nk === 'san' ? 1 : nk === 'giay' ? .12 : nk === 'mau' ? .25 : .7;
      ms.forEach(m => { const u = m.userData.u, w = m === C.nuocM; u.uGk.value = w ? .95 : C.nuocM ? 0 : guong; u.uG.value = p.g.texture; u.uRes.value.set(p.w, p.h); u.uSeed.value = i % 97; u.uUot.value = w ? 0 : nk === 'san' ? 1 : 0; u.uNham.value = w ? .1 : nk === 'san' ? .25 : 1; const gg = tron(nk === 'giay' ? '#fff6e6' : sp.nen.mau, sp.sang.mau, 0).multiplyScalar(d.nen * (nk === 'giay' ? .35 : nk === 'mau' ? .95 : nk === 'khoi' ? 1.1 : nk === 'san' ? 1.3 : 1.9)); u.uGl.value.copy(gg); if (d.doi) { u.uGl.value.copy(col(sp.sang.mau)).multiplyScalar(.5 * d.nen); u.uGl2.value.copy(col(sp.sang.mau2)).multiplyScalar(.5 * d.nen); } u.uGp.value.set(C.doi ? 0 : s * (C.tuong > 8 ? .6 : .4) * 1, C.tuong > 8 ? 1.7 : 1.3, C.tuong * .52 + 1.2, d.doi ? 1 : 0); u.uMay.value = d.may ? .8 : nk === 'khoi' ? .6 : 0; u.uHo.value.set(0, 0, C.ho || 0); if (w) { m.color.copy(tron('#04070a', sp.nen.mau, .05)); m.envMapIntensity = .25; m.specularIntensity = .3; u.uSong.value.set(.055, C.nuoc.r, sp.so * 1.7, 0); u.uHo.value.set(0, 0, 0); } else { m.color.copy(C.nuocM ? col('#020304') : C.sangTuong && nk !== 'giay' && nk !== 'mau' ? tron('#6b625a', sp.nen.mau, .45) : sa); m.roughness = nk === 'san' ? .42 : nk === 'giay' ? .95 : nk === 'mau' ? .8 : .55; m.envMapIntensity = nk === 'giay' ? .1 : .16; const tr = nk === 'giay' || nk === 'mau'; u.bK.value.set(tr ? .1 : .55, tr ? .05 : .35, 0, tr ? 0 : .6); } });
      // motes
      if (C.hat) { const h = C.hat, P = V(), q = new T.Quaternion(), m4 = new T.Matrix4(), t = nh ? .5 : H(7, .31), kn = J.n ? 1.7 / Math.sqrt(nh ? 400 : J.n) : .1, kc = d.key, kl = huong(s * kc.az, kc.el), cg = Math.cos((kc.go || 26) * PI / 180); h.P.forEach((a, j) => { P.copy(a.p).addScaledVector(a.v, t); const z = Math.max(.3, lechZ(K, P)), coc = ap * Math.abs(z - fo) / fo, px = z * K.dpx, r0 = Math.max(a.s, px * .45), r1 = Math.max(r0, coc * kn); let g = a.g * (a.s * a.s) / (r1 * r1); let c = a.c; if (h.lua) g *= r1 / Math.max(r1, a.v.y / Math.max(6, n) * 1.5); if (!h.lua) { const l = L[0].position, v = P.clone().sub(l), D = v.length(), cc = v.normalize().dot(tam.clone().sub(l).normalize()); g *= .03 + 1.4 * clamp((cc - cg) / (1 - cg) * 2, 0, 1) * Math.pow(clamp(kc.E / 6, .1, 2), .5); c = kc.c; } q.setFromAxisAngle(V(.6, .64, .48), j + 1); h.im.setMatrixAt(j, m4.compose(P, q, V(r1, h.lua ? Math.max(r1, a.v.y / Math.max(6, n) * 1.5) : r1, r1))); h.im.instanceColor.setXYZ(j, c.r * g, c.g * g, c.b * g); }); h.im.instanceMatrix.needsUpdate = h.im.instanceColor.needsUpdate = true; }
      R.shadowMap.needsUpdate = true; R.setClearColor(0, J.vat ? 0 : 1);
      C.ds.forEach(o => { const bg = o.parent && (o.parent === C.phong); o.material = J.vat && bg ? giu : o.userData.m0; if (bg && o.userData.hat) o.visible = !J.vat; });
      // reflection, picture, haze + sum
      if (guong) { const a = disk(H(2, .3), H(3, .6)), f = nh ? 0 : C.nuocM ? .02 : nk === 'san' ? .05 : .13; datGuong(a[0] * f, a[1] * f); ms.forEach(m => m.userData.u.uG.value = p.s[3].texture); if (C.nuocMe) C.nuocMe.visible = false; R.setRenderTarget(p.g); R.clear(); R.render(scene, cam2); if (C.nuocMe) C.nuocMe.visible = true; ms.forEach(m => m.userData.u.uG.value = p.g.texture); }
      R.setRenderTarget(p.c); R.clear(); R.render(scene, cam);
      const u = mGom.uniforms; u.tMau.value = p.c.texture; u.tSau.value = p.c.depthTexture; u.tCu.value = muc === 'byte' ? p.b.texture : p.a.texture; u.dau.value = p.n ? 0 : 1; u.mInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.cam.value.copy(cam.position); u.seed.value = i; u.lB.value.set(C.xaHero || lechZ(K, tam), 0); u.dac.value = .0042 * d.suong * (nk === 'khoi' ? 2.6 : nk === 'giay' ? .25 : nk === 'mau' ? .5 : 1); u.khoi.value = nk === 'khoi' ? 1 : d.may ? .7 : .35; u.hepN.value = nh ? 8 : 3; u.vatK.value = J.vat ? 1 : 0; u.amb.value.copy(tron(sp.nen.mau, sp.sang.mau, .05)).multiplyScalar(.16 * d.nen + .01);
      const mauNen = col(dam(sp.nen.mau)); L.forEach((l, j) => { const on = l.intensity > 0 && l.shadow.map; u.sm.value[j] = l.shadow.map ? l.shadow.map.texture : null; u.sM.value[j].copy(l.shadow.matrix); u.lP.value[j].copy(l.position); u.lD.value[j].copy(l.target.position).sub(l.position).normalize(); u.lG.value[j].set(Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra))); if (on) { const q = j === 2 ? l.color : l.color.clone().lerp(mauNen, j ? .85 : .7); u.lC.value[j].set(q.r, q.g, q.b).multiplyScalar(l.intensity * (j === 2 ? 1 : (j ? .5 : 1) * Math.min(1, 5.5 / Math.max(.01, (j ? d.ven : d.key).E)))); } else u.lC.value[j].set(0, 0, 0); });
      if (muc === 'byte') { u.dau.value = 1; ve(mGom, p.a); R.readRenderTargetPixels(p.a, 0, 0, p.w, p.h, p.buf); const A = p.cpu, Z = p.buf; if (!p.n) A.fill(0); for (let j = 0; j < A.length; j++) A[j] += Z[j] / 255; p.tex.needsUpdate = true; } else { ve(mGom, p.b); const t = p.a; p.a = p.b; p.b = t; } p.n++;
    }
    function rua(J, rt) { // develop: bloom, film curve, vignette, grain
      const p = J.p, t = muc === 'byte' ? p.tex : p.a.texture, k = 1 / Math.max(1, p.n); const g = (m, r) => ve(m, r); mSang.uniforms.t.value = t; mSang.uniforms.k.value = k; mSang.uniforms.ng.value = 1; mSang.uniforms.px.value.set(1 / p.w, 1 / p.h); g(mSang, p.s[0]); const mo = (a, b, w) => { mMo.uniforms.t.value = a.texture; mMo.uniforms.d.value.set(1 / a.width, 0); g(mMo, b); mMo.uniforms.t.value = b.texture; mMo.uniforms.d.value.set(0, 1 / a.height); g(mMo, a); }; mo(p.s[0], p.s[1]); mSang.uniforms.t.value = p.s[0].texture; mSang.uniforms.k.value = 1; mSang.uniforms.ng.value = 0; mSang.uniforms.px.value.set(1 / p.s[0].width, 1 / p.s[0].height); g(mSang, p.s[2]); mo(p.s[2], p.s[3]);
      const u = mPhim.uniforms; u.t.value = t; u.b1.value = p.s[0].texture; u.b2.value = p.s[2].texture; u.k.value = k; u.vatK.value = J.vat ? 1 : 0; u.bl.value = .2; u.toiV.value = J.sp.nen.kieu === 'giay' ? .3 : .5; u.hatP.value = J.p.w < 500 ? .018 : .03; u.pho.value = J.sp.nen.kieu === 'giay' ? 1.25 : 1.6; g(mPhim, rt || null);
    }
    let hopThu = null; const hinh = (sp, lod, w, h) => { const C = layCanh(sp, lod); return { C, K: khungHinh(C, sp, w / h), kieu: sp.kieu }; };
    function viec(sp, lod, w, h, n, o) { const { C, K } = hinh(sp, lod, w, h), d = den(sp); if (C.den) C.den(d); let gan = 1e9; C.pHero.forEach(q => { gan = Math.min(gan, lechZ(K, q)); }); const giua = lechZ(K, C.tam), fo = Math.max(.3, lin(Math.max(gan, .3), giua, .35)); K.dpx = 2 * (1 / K.f) / h; return Object.assign({ sp, C, kieu: sp.kieu, K, d, n, fo, ap: sp.mo * fo * (C.hien ? .0035 : .0125) * (C.chuot ? 1.1 : 1), env: env(sp, d) }, o); }

    /* ---------- public ---------- */
    let spec = chuan(opt.spec), W = opt.w || 1280, H = opt.h || 720, film = null, film2 = null, doi = 0, chet = false, tl = 1, last = null; const nghe = {};
    R.setSize(W, H, false); const phat = (e, x) => (nghe[e] || []).forEach(f => f(x));
    const nghi = () => new Promise(r => { let x = 0; const f = () => { if (!x) { x = 1; r(); } }; if (typeof document !== 'undefined' && document.hidden) setTimeout(f, 0); else { requestAnimationFrame(f); setTimeout(f, 250); } });
    const Huy = () => { try { return new DOMException('Aborted', 'AbortError'); } catch (e) { const x = new Error('Aborted'); x.name = 'AbortError'; return x; } };
    const phimChinh = () => film || (film = phim(W, H)), phimNho = () => { const w = Math.round(W * tl / 2) * 2, h = Math.round(H * tl / 2) * 2; if (film2 && (film2.w !== w || film2.h !== h)) { film2.huy(); film2 = null; } return film2 || (film2 = phim(w, h, true)); };
    let lan = 1, dem = 0, truoc = null; const px1 = new Uint8Array(4); let hoi = Promise.resolve(); // render() and thumb() take turns
    const st = {
      renderer: R, muc, get: () => JSON.parse(JSON.stringify(spec)),
      set(s, im) { doi++; hopThu = null; spec = chuan(s ? Object.assign({}, spec, s, { goc: Object.assign({}, spec.goc, s.goc), sang: Object.assign({}, spec.sang, s.sang), nen: Object.assign({}, spec.nen, s.nen) }, s.do1 && !s.tuy1 ? { tuy1: undefined } : 0, s.do2 && !s.tuy2 ? { tuy2: undefined } : 0) : spec); last = null; if (!im) phat('change', st.get()); return st; },
      preview() { // at once; 1 to 4 passes and full or half size, by the measured speed of this device
        if (chet) return; doi++; hopThu = null; const p = tl < 1 ? phimNho() : phimChinh(), t = performance.now(); p.n = 0; const J = viec(spec, 0, p.w, p.h, lan > 1 ? lan : 1, { p, nhanh: lan < 2 }); for (let i = 0; i < lan; i++) mau1(J, i); rua(J); last = J;
        if (dem < 7) { dem++; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); if (J.C !== truoc) truoc = J.C; else { const dt = (performance.now() - t) / lan; st._ms = dt; if (dt > 45) tl = .5; else if (tl === 1) lan = dt < 5 ? 4 : dt < 9 ? 3 : 1; } }
      },
      async refine(o) {
        o = o || {}; if (chet) return false; const me = ++doi; hopThu = null; const N = o.samples || 96, sg = o.signal, p = phimChinh(); const stop = () => chet || me !== doi || sg && sg.aborted; if (stop()) throw Huy(); p.n = 0; const J = viec(JSON.parse(JSON.stringify(spec)), 0, p.w, p.h, N, { p }); last = J; let per = 1, t0 = performance.now(), tb = t0;
        for (let i = 0; i < N;) { for (let k = 0; k < per && i < N; k++) mau1(J, i++); const t = performance.now(); if (i >= N || i >= 8 && (i < 32 || t - tb > 120)) { rua(J); tb = t; } o.onProgress && o.onProgress(i / N, i); if (i >= N) break; const a = performance.now(); await nghi(); if (stop()) throw Huy(); const dt = performance.now() - t0; t0 = performance.now(); if (dt < 24 && per < 6) per++; else if (dt > 50 && per > 1) per--; }
        return true;
      },
      render(w, h, o) {
        o = o || {}; const sp = JSON.parse(JSON.stringify(spec)), run = async () => {
          const sg = o.signal, N = o.samples || 160, ok = () => { if (chet || sg && sg.aborted) throw Huy(); }; ok(); const p = phim(w, h), out = new T.WebGLRenderTarget(w, h, { depthBuffer: false, type: T.UnsignedByteType });
          try { const J = viec(sp, 0, w, h, N, { p, vat: o.alpha === 'vat' }); for (let i = 0; i < N;) { mau1(J, i++); if (i % 2 === 0 || i === N) { o.onProgress && o.onProgress(i / N, i); await nghi(); ok(); } } rua(J, out); return raCanvas(out, w, h); } finally { p.huy(); out.dispose(); R.setRenderTarget(null); }
        }; const q = hoi.then(run, run); hoi = q.catch(() => 0); return q;
      },
      thumb(s, w, h, o) {
        const sp = chuan(s), run = async () => { if (chet) throw Huy(); await nghi(); if (o && o.signal && o.signal.aborted) throw Huy(); const k = (w || 336) + 'x' + (h || 189); w = w || 336; h = h || 189; if (!tp || tp.k !== k) { tp && (tp.huy(), tp.out.dispose()); tp = phim(w, h); tp.k = k; tp.out = new T.WebGLRenderTarget(w, h, { depthBuffer: false }); } tp.n = 0; const N = o && o.samples || 14, J = viec(sp, o && o.lod != null ? o.lod : /^(nao|giay|robot|oto)$/.test(sp.do1) ? 0 : 1, w, h, N, { p: tp }); for (let i = 0; i < N; i++) { mau1(J, i); if (i % 5 === 4) await nghi(); } rua(J, tp.out); hopThu = J; const c = raCanvas(tp.out, w, h); R.setRenderTarget(null); return c; }; const q = hoi.then(run, run); hoi = q.catch(() => 0); return q;
      },
      drag(dx, dy) { const g = spec.goc; return st.set({ goc: { yaw: g.yaw + dx * 4.2, pitch: clamp(g.pitch + dy * 1.4, -.5, 1.1) } }); },
      pinch(k) { return st.set({ goc: { zoom: clamp(spec.goc.zoom * k, .5, 3) } }); },
      move(dx, dy) { const g = spec.goc; return st.set({ goc: { x: clamp(g.x + dx, -.7, .7), y: clamp(g.y + dy, -.6, .6) } }); },
      box(o) { const J = hopThu || (hopThu = hinh(spec, 0, W, H)), K = J.K; let a = 9, b = -9, c = 9, e = -9; const pts = o === 'tatca' ? J.C.pFit : J.C.pHero.concat(J.C.hai && J.kieu === 'doidau' ? J.C.pFit : []); pts.forEach(p => { const q = G.p.copy(p).sub(K.P), z = Math.max(.05, -q.dot(K.z)), x = q.dot(K.x) * K.f / K.asp / z + K.sx, y = q.dot(K.y) * K.f / z + K.sy; if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > e) e = y; }); const f = v => clamp(v, 0, 1), x0 = f(a * .5 + .5), x1 = f(b * .5 + .5), y0 = f(.5 - e * .5), y1 = f(.5 - c * .5); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; },
      on(e, f) { (nghe[e] = nghe[e] || []).push(f); return () => { nghe[e] = nghe[e].filter(x => x !== f); }; },
      resize(w, h) { hopThu = null; w = Math.round(w || W); h = Math.round(h || H); if (w === W && h === H) return; doi++; W = w; H = h; R.setSize(W, H, false); film && film.huy(); film2 && film2.huy(); film = film2 = null; },
      dispose() { if (chet) return; chet = true; doi++; [film, film2, tp].forEach(f => f && f.huy()); if (cur) scene.remove(cur.root); canhs.forEach(huyCanh); canhs.clear(); envs.forEach(e => e.userData.rt.dispose()); envs.clear(); [...L, sky].forEach(l => l.dispose()); R.dispose(); }
    };
    let tp = null;
    function raCanvas(rt, w, h) { const b = new Uint8Array(w * h * 4); R.readRenderTargetPixels(rt, 0, 0, w, h, b); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); return c; }
    st._viec = viec; st._kho = kho; return st;
  };
})(typeof window !== 'undefined' ? window : globalThis);
