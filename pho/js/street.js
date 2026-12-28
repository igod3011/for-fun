/* Phố – the street: renderer, camera, sky, weather, ground, reflections, wires, navigation, overview, spotlight.  -> Pho.Street */
(function (root) {
  'use strict';
  const Pho = root.Pho = root.Pho || {};
  const T = root.THREE;
  const D = Pho.DIM, LOT = D.LOT, SPAN = LOT * 5;            // poles, lamps and trees repeat every five lots
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, easeO = t => 1 - Math.pow(1 - t, 3);
  const mod = (a, n) => ((a % n) + n) % n;
  const C = h => new T.Color(h);

  /* ------------------------------------------------------------------ time of day */
  const KEY_COL = ['zen', 'mid', 'hor', 'fog', 'sun', 'hs', 'hg'], KEY_NUM = ['si', 'hi', 'night', 'glow', 'mist', 'exp'];
  const HOURS = [
    { h: 0, zen: '#060a20', mid: '#12163a', hor: '#4a2f45', fog: '#1d1b38', sun: '#8ea6ff', hs: '#4a5f98', hg: '#463a3c', si: .8, hi: 1.25, night: 1, glow: 1, mist: .15, exp: 1.05 },
    { h: 4.6, zen: '#0a1030', mid: '#1c2048', hor: '#5a3c50', fog: '#25244a', sun: '#8ea6ff', hs: '#465aa0', hg: '#3a2c30', si: .8, hi: 1.25, night: 1, glow: .8, mist: .5, exp: 1.05 },
    { h: 5.5, zen: '#27386a', mid: '#75709c', hor: '#eaa184', fog: '#7d7793', sun: '#ffb596', hs: '#8d93c4', hg: '#5a4a4c', si: 1.0, hi: 1.3, night: .7, glow: .4, mist: 1, exp: 1.02 },
    { h: 6.4, zen: '#7d9fc6', mid: '#c4c8d2', hor: '#ffd7ac', fog: '#cfcdce', sun: '#ffd2a0', hs: '#c8d2e2', hg: '#8c7c6c', si: 2.5, hi: 1.9, night: .12, glow: 0, mist: 1, exp: 1.04 },
    { h: 8, zen: '#7fa6c6', mid: '#c2d2da', hor: '#f3e9d4', fog: '#d3dad8', sun: '#ffecc8', hs: '#d2e0ea', hg: '#9c8c78', si: 3.3, hi: 2.0, night: 0, glow: 0, mist: .55, exp: 1.08 },
    { h: 12, zen: '#7f9fb8', mid: '#b9c9d1', hor: '#e8e6dc', fog: '#d2d7d6', sun: '#fff6e4', hs: '#dbe4ea', hg: '#a39684', si: 3.0, hi: 2.3, night: 0, glow: 0, mist: .2, exp: 1.08 },
    { h: 15.4, zen: '#7fa0bd', mid: '#cbd0cc', hor: '#f4e2bf', fog: '#d8d5c8', sun: '#ffe6b4', hs: '#d2dce8', hg: '#a08c72', si: 3.6, hi: 2.0, night: 0, glow: 0, mist: .2, exp: 1.06 },
    { h: 17, zen: '#5f7ab2', mid: '#e0ae95', hor: '#ffc37a', fog: '#e0b294', sun: '#ffb768', hs: '#b9b4d6', hg: '#94705a', si: 3.9, hi: 1.5, night: .22, glow: .1, mist: .3, exp: 1.14 },
    { h: 17.9, zen: '#3b4a8c', mid: '#b98099', hor: '#ffab6b', fog: '#94809c', sun: '#ff9e6e', hs: '#8f92c8', hg: '#7a5d58', si: 2.3, hi: 1.7, night: .62, glow: .5, mist: .35, exp: 1.12 },
    { h: 18.7, zen: '#1a2560', mid: '#5a4c8c', hor: '#e08274', fog: '#54507c', sun: '#a498e8', hs: '#6a76b8', hg: '#5a464a', si: 1.05, hi: 1.45, night: .93, glow: .85, mist: .25, exp: 1.06 },
    { h: 20, zen: '#0a1236', mid: '#1f2358', hor: '#6e4058', fog: '#2a274e', sun: '#8ea6ff', hs: '#4f659f', hg: '#4c3f44', si: .85, hi: 1.3, night: 1, glow: 1, mist: .15, exp: 1.08 },
    { h: 24, zen: '#060a20', mid: '#12163a', hor: '#4a2f45', fog: '#1d1b38', sun: '#8ea6ff', hs: '#4a5f98', hg: '#463a3c', si: .8, hi: 1.25, night: 1, glow: 1, mist: .15, exp: 1.05 },
  ];
  HOURS.forEach(k => KEY_COL.forEach(c => { k[c] = C(k[c]); }));
  function skyAt(h, out) {
    h = mod(h, 24); let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1].h <= h) i++;
    const a = HOURS[i], b = HOURS[i + 1], k = ss(0, 1, (h - a.h) / (b.h - a.h));
    KEY_COL.forEach(c => (out[c] = out[c] || new T.Color()).copy(a[c]).lerp(b[c], k));
    KEY_NUM.forEach(n => { out[n] = lerp(a[n], b[n], k); });
    return out;
  }

  /* ------------------------------------------------------------------ geometry helpers */
  // merges coloured primitives; `ext` is a free float per vertex
  class Builder {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.e = []; this.i = []; }
    add(g, color, m, extra, uv) {
      const base = this.p.length / 3, pos = g.attributes.position, nor = g.attributes.normal, u = g.attributes.uv;
      const v = new T.Vector3(), nm = new T.Matrix3(); if (m) nm.getNormalMatrix(m);
      const col = color instanceof T.Color ? color : C(color);
      for (let k = 0; k < pos.count; k++) {
        v.fromBufferAttribute(pos, k); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nor, k); if (m) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
        this.c.push(col.r, col.g, col.b); this.e.push(extra || 0);
        if (uv) this.u.push(uv[0], uv[1]); else this.u.push(u ? u.getX(k) : 0, u ? u.getY(k) : 0);
      }
      if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
      g.dispose(); return this;
    }
    box(w, h, d, x, y, z, color, extra, ry, rz) {
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, ry || 0, rz || 0)); m.setPosition(x, y, z);
      return this.add(new T.BoxGeometry(w, h, d), color, m, extra);
    }
    cyl(r0, r1, h, x, y, z, color, seg, rx, rz, extra, open) {
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx || 0, 0, rz || 0)); m.setPosition(x, y, z);
      return this.add(new T.CylinderGeometry(r1, r0, h, seg || 8, 1, !!open), color, m, extra);
    }
    ball(r, x, y, z, color, sx, sy, det, extra) {
      const m = new T.Matrix4().makeScale(sx || 1, sy || 1, sx || 1); m.setPosition(x, y, z);
      return this.add(new T.IcosahedronGeometry(r, det || 0), color, m, extra);
    }
    geo(inst) {
      const g = inst ? new T.InstancedBufferGeometry() : new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
      g.setAttribute('ext', new T.Float32BufferAttribute(this.e, 1)); g.setIndex(this.i); return g;
    }
  }
  function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
  function tex(c, srgb, repeat) {
    const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
  }
  const quadGeo = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

  const NOISE = `
    float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
    float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

  /* ------------------------------------------------------------------ textures drawn once */
  function paveTexture() {
    const R = Pho.rng('gach-via-he');
    return tex(canvas(512, 512, (g, W) => {
      const n = 8, s = W / n; g.fillStyle = '#4b423d'; g.fillRect(0, 0, W, W);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const odd = (x + y) & 1, l = 46 + R() * 9, red = R() < .93;
        g.fillStyle = red ? `hsl(${odd ? 16 : 30},${odd ? 17 : 8}%,${odd ? l - 4 : l + 5}%)` : `hsl(40,6%,${l + 4}%)`;
        g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
        g.save(); g.translate(x * s + s / 2, y * s + s / 2); g.strokeStyle = 'rgba(40,25,20,.42)'; g.lineWidth = 2.4;
        if (odd) { for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(-s / 2, -s / 2, s * k * .24, 0, Math.PI / 2); g.stroke(); g.beginPath(); g.arc(s / 2, s / 2, s * k * .24, Math.PI, Math.PI * 1.5); g.stroke(); } }
        else { for (let k = 1; k < 4; k++) { const q = s * (k * .25 - .5); g.beginPath(); g.moveTo(q, -s / 2 + 2); g.lineTo(q, s / 2 - 2); g.moveTo(-s / 2 + 2, q); g.lineTo(s / 2 - 2, q); g.stroke(); } }
        g.restore();
        if (R() < .13) { g.strokeStyle = 'rgba(20,14,12,.6)'; g.lineWidth = 1.3; g.beginPath(); let px = x * s + R() * s, py = y * s; g.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - .5) * 20; py += s / 4; g.lineTo(px, py); } g.stroke(); }
      }
      for (let k = 0; k < 1500; k++) { g.fillStyle = R() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,240,220,.07)'; g.fillRect(R() * W, R() * W, 1 + R() * 3, 1 + R() * 3); }
      for (let k = 0; k < 9; k++) { const x = R() * W, y = R() * W, r = 12 + R() * 34, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(20,14,12,.2)'); q.addColorStop(1, 'rgba(20,14,12,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    }), true, true);
  }
  function roadTexture() {
    const R = Pho.rng('nhua-duong');
    return tex(canvas(512, 512, (g, W) => {
      g.fillStyle = '#5b5a5e'; g.fillRect(0, 0, W, W);
      for (let k = 0; k < 9000; k++) { const l = R(); g.fillStyle = l < .5 ? 'rgba(20,20,26,.28)' : 'rgba(190,188,180,.16)'; const s = 1 + R() * 2; g.fillRect(R() * W, R() * W, s, s); }
      const patch = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y); for (let k = 1; k <= 5; k++) g.lineTo(x + w * k / 5, y + (R() - .5) * 5); for (let k = 1; k <= 3; k++) g.lineTo(x + w + (R() - .5) * 5, y + h * k / 3); for (let k = 4; k >= 0; k--) g.lineTo(x + w * k / 5, y + h + (R() - .5) * 5); g.closePath(); g.fill(); g.strokeStyle = 'rgba(18,18,22,.55)'; g.lineWidth = 2; g.stroke(); };
      patch(60, 90, 150, 70, 'rgba(38,38,44,.55)'); patch(320, 300, 110, 120, 'rgba(120,116,112,.3)'); patch(0, 250, 512, 22, 'rgba(34,34,40,.5)');
      g.strokeStyle = 'rgba(16,16,20,.55)'; g.lineWidth = 1.4;
      for (let k = 0; k < 9; k++) { let x = R() * W, y = R() * W; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { x += (R() - .4) * 34; y += (R() - .5) * 26; g.lineTo(x, y); } g.stroke(); }
    }), true, true);
  }
  function leafTexture() {
    const R = Pho.rng('la-bang');
    return tex(canvas(256, 256, (g, W) => {
      g.clearRect(0, 0, W, W);
      for (let k = 0; k < 95; k++) {
        const a = R() * 6.283, r = Math.sqrt(R()) * 96, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = 58 + R() * 42 - r * .1;
        g.save(); g.translate(x, y); g.rotate(R() * 6.283); g.fillStyle = `hsl(0,0%,${l}%)`; g.beginPath(); g.moveTo(-15, 0); g.quadraticCurveTo(-3, -11, 15, 0); g.quadraticCurveTo(-3, 11, -15, 0); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-13, 0); g.lineTo(13, 0); g.stroke(); g.restore();
      }
      g.fillStyle = '#fff'; g.fillRect(0, 240, 16, 16);
    }), true, false);
  }
  const FONT = '"Be Vietnam Pro","Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif';

  /* ================================================================== the street */
  function create(cv, opts) {
    opts = opts || {};
    const reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const renderer = new T.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    renderer.autoClear = false; renderer.info.autoReset = false; renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NoToneMapping;
    renderer.setClearColor(0x05060f, 1);
    cv.style.touchAction = 'none'; cv.style.userSelect = cv.style.webkitUserSelect = 'none';
    const scene = new T.Scene(), city = new T.Scene();
    const cam = new T.PerspectiveCamera(36, 1, 1, 900); cam.rotation.order = 'YXZ'; cam.layers.enable(1);
    const mcam = new T.PerspectiveCamera(36, 1, 1, 900); mcam.layers.set(0);
    const ccam = new T.PerspectiveCamera(38, 1, 2, 2600); ccam.rotation.order = 'YXZ';
    const NOREF = o => { o.traverse(x => x.layers.set(1)); return o; };   // layer 1 = not mirrored in the road
    scene.fog = new T.Fog(0x888888, 60, 300);

    const listeners = {};
    const emit = (n, a, b, c) => (listeners[n] || []).slice().forEach(f => { try { f(a, b, c); } catch (e) { console.error(e); } });

    /* ---- state ---- */
    let lots = [], index = new Map(), moods = [];
    const S = {
      w: 1, h: 1, dpr: 1, q: 2, auto: true, paused: false, lost: false, t: 0, hour: null, insets: { top: 90, bottom: 130 },
      x: 0, vx: 0, focus: 0, px: 40, pxT: 40, lean: 0, lift: 0, shake: 0, fly: null, drag: null, snapTo: null, building: null,
      rain: 0, sunny: 0, rainForce: null, dark: 0, darkT: 0, spot: null, spotN: 0, mode: 'street', trans: null, veil: 0, idle: 0, frame: 0,
    };
    const sky = skyAt(12, {}), tmpC = new T.Color(), tmpC2 = new T.Color(), V = new T.Vector3(), V2 = new T.Vector3(), M = new T.Matrix4();
    const U = { // shared uniforms
      time: { value: 0 }, night: { value: 0 }, rain: { value: 0 }, wet: { value: 0 }, dark: { value: 0 }, focus: { value: 0 }, sunny: { value: 0 }, tet: { value: 0 },
      zen: { value: sky.zen }, mid: { value: sky.mid }, hor: { value: sky.hor }, fogC: { value: new T.Color() }, sunC: { value: new T.Color() }, sunD: { value: new T.Vector3(0, 1, 0) },
      hs: { value: new T.Color() }, hg: { value: new T.Color() }, fogN: { value: 60 }, fogF: { value: 300 }, glow: { value: 0 }, mist: { value: 0 }, camX: { value: 0 }, px: { value: new T.Vector2(1, 1) },
      lit: { value: 1 }, lamp: { value: 0 },
    };
    const uni = (...names) => { const o = {}; names.forEach(n => { if (typeof n === 'string') o[n] = U[n]; else Object.assign(o, n); }); return o; };

    /* ---- lights ---- */
    const hemi = new T.HemisphereLight(0xffffff, 0x888888, 1), sun = new T.DirectionalLight(0xffffff, 1);
    sun.position.set(-10, 20, 12); scene.add(hemi, sun, sun.target);
    const lampL = [0, 1].map(() => { const l = new T.PointLight(0xffb066, 0, 15, 1.6); scene.add(l); return l; });

    /* ---- sky ---- */
    const skyMat = new T.ShaderMaterial({
      depthWrite: false, depthTest: false, side: T.BackSide, fog: false,
      uniforms: uni('time', 'night', 'rain', 'dark', 'zen', 'mid', 'hor', 'sunC', 'sunD', 'glow', 'fogC', 'mist', { hz: { value: 0 } }),
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform float time,night,rain,dark,glow,mist,hz;uniform vec3 zen,mid,hor,sunC,sunD,fogC;${NOISE}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(hor,mid,smoothstep(.04,.3,y));c=mix(c,zen,smoothstep(.22,.6,y));
        vec2 p=v.xz/(y+.16)*vec2(1.,1.5);float wind=time*.006;
        float n=fbm(p*1.15+vec2(wind,0.)),n2=fbm(p*2.7-vec2(wind*1.6,3.));
        float cl=smoothstep(.42,.78,n*.72+n2*.33)*smoothstep(.02,.2,y);
        float s=max(dot(v,normalize(vec3(-.75,.1,-1.))),0.);                      // where the sun sets, for the picture
        vec3 lit=mix(hor*1.08,vec3(1.),.22*(1.-night))+sunC*.35*pow(s,6.)*(1.-night*.6);
        vec3 cc=mix(lit,mix(mid,zen,.4)*.8,smoothstep(.3,.8,n2+y*.4));
        c=mix(c,cc,cl*mix(.7,.5,night));
        c+=hor*pow(s,10.)*.45*(1.-rain);
        c+=vec3(.95,.42,.2)*glow*exp(-y*9.)*.2;                                    // warm city breath
        vec2 g=v.xy/max(-v.z,.2)*95.;vec2 id=floor(g);float st=h21(id);vec2 o=fract(g)-.5;
        c+=vec3(.9,.95,1.)*step(.982,st)*smoothstep(.28,.0,length(o))*(.5+.5*sin(time*1.4+st*900.))*night*(1.-cl)*smoothstep(.12,.4,y)*.55*(1.-rain);
        vec3 md=normalize(vec3(.2,.44,-1.));float m=dot(v,md);
        float disc=smoothstep(.99972,.9998,m),bite=smoothstep(.99955,.9998,dot(v,normalize(md+vec3(-.011,.006,0.))));
        c+=vec3(1.,.93,.76)*(disc*(1.-bite*.93)*1.5+pow(max(m,0.),900.)*.22+pow(max(m,0.),60.)*.05)*smoothstep(.6,1.,night)*(1.-rain*.95);
        vec3 storm=mix(vec3(.33,.37,.42),vec3(.05,.055,.1),night)*(.7+.5*n+.25*n2);c=mix(c,storm,rain*.82);
        c=mix(c,fogC,exp(-y*mix(16.,6.,mist))*mix(.35,.8,mist));c=mix(c,mix(fogC,hor,.4),hz*exp(-y*24.));
        gl_FragColor=vec4(c*(1.-dark*.72),1.);}`,
    });
    const skyGeo = new T.SphereGeometry(10, 24, 16);
    const skyMesh = new T.Mesh(skyGeo, skyMat), skyMesh2 = new T.Mesh(skyGeo, skyMat);
    [skyMesh, skyMesh2].forEach(m => { m.frustumCulled = false; m.renderOrder = -100; }); scene.add(skyMesh); city.add(skyMesh2);

    /* ---- skyline: three layers of merged boxes, windows drawn in the shader ---- */
    const skylineMat = new T.ShaderMaterial({
      uniforms: uni('time', 'night', 'dark', 'rain', 'fogC', 'sunC', 'sunD', 'hs', 'hg', 'hor', 'mid', 'mist', 'lit'), vertexColors: true,
      vertexShader: `attribute float ext;attribute vec2 off;varying vec3 vC,vN,vW;varying vec2 vU;varying float vE,vD;
        void main(){vC=color;vN=normal;vU=uv;vE=ext;vec3 p=position;p.x+=off.x;vW=p;vD=-p.z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 vC,vN,vW;varying vec2 vU;varying float vE,vD;uniform float time,night,dark,rain,mist,lit;uniform vec3 fogC,sunC,sunD,hs,hg,hor,mid;${NOISE}
        void main(){float E=floor(vE+.5);vec3 n=normalize(vN);if(E<0.){n=normalize(n+(vec3(vn(vW.xy*1.7),vn(vW.yx*1.7+9.),vn(vW.xy*1.7+31.))-.5)*1.5);}vec3 L=mix(hg,hs,n.y*.5+.5)+sunC*max(dot(n,sunD),0.)*.85;vec3 c=vC*L*.32;vec3 e=vec3(0.);
          float haze=clamp((vD-8.)/150.,0.,1.);
          if(E>.5){vec2 g=vU/vec2(1.55,3.1);vec2 id=floor(g),f=fract(g);float w=max(fwidth(g.x),fwidth(g.y));
            float k=smoothstep(.2-w,.2+w,f.x)*smoothstep(.8+w,.8-w,f.x)*smoothstep(.26-w,.26+w,f.y)*smoothstep(.78+w,.78-w,f.y)*smoothstep(.9,.35,w);
            float r=h21(id+E*13.7),r2=h21(id*1.7+E*3.1);
            c=mix(c,c*.45+hor*.05,k*.75);
            c*=.9+.1*smoothstep(.0,.05,f.y);
            float bar=1.-.75*smoothstep(.035+w,.02,abs(f.x-.5))-.6*smoothstep(.035+w,.02,abs(f.y-.6));float cur=.45+.55*smoothstep(.0,.25,abs(f.x-.5)+r2*.3-.12)*(.6+.4*f.y);k*=clamp(bar,.2,1.)*mix(1.,cur,.8);
            float on=step(r,mix(.3,.2,rain))*smoothstep(.25,.8,night)*.8;
            vec3 wc=mix(vec3(1.,.62,.26),mix(vec3(.75,.88,1.),vec3(1.,.8,.5),step(.35,r2)),step(.55,r2));
            e=wc*k*on*(.55+.9*r2)*(1.-haze*.45);}
          if(E<0.){c*=.55+.9*fbm(vW.xy*1.4+vW.z);}
          float up=smoothstep(0.,34.,vW.y);
          float f=clamp(haze*.85+mix(.0,.24,mist)*(1.-up)+rain*.18+.1,0.,.93);
          vec3 fc=mix(fogC,mix(mid,hor,.5),haze*.3*(1.-rain));
          c=mix(c,fc,f)+e*(1.-f*.55)*lit;
          gl_FragColor=vec4(c*(1.-dark*.75),1.);}`,
    });
    const skylineMeshes = [];
    (function buildSkyline() {
      const paints = ['#d8c08c', '#c99f6b', '#b8b09c', '#a9b7ae', '#d5b39b', '#93a7ad', '#e0d3b0', '#b58f7e', '#cfc7b4', '#8c9c8c'];
      const face = (b, w, h, d, x, y, z, col, seed) => { // box with metric uv on the sides
        const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
        for (let k = 0; k < uv.count; k++) { const side = Math.abs(n.getX(k)) > .5; uv.setXY(k, uv.getX(k) * (side ? d : w), uv.getY(k) * h); }
        b.add(g, col, new T.Matrix4().makeTranslation(x, y + h / 2, z), seed);
      };
      const tank = (b, x, y, z, r) => { b.cyl(r, r, r * 1.9, x, y + r * 1.3, z, '#cfd6da', 10, 0, 0, 0); b.box(r * 1.5, r * .5, r * 1.5, x, y + r * .2, z, '#6b6f73', 0); };
      const tree = (b, R, x, y, z, s) => { for (let k = 0; k < 15; k++) b.ball(s * (.22 + R() * .2), x + (R() - .5) * s * 1.7, y + s * (.2 + R() * .95), z + (R() - .5) * s, C('#3f5b3a').offsetHSL((R() - .5) * .05, 0, (R() - .5) * .07), 1.1, .8, 1, -1); b.cyl(s * .1, s * .07, s, x, y - s * .1, z, '#4b3a2c', 5); };
      const layer = (len, copies, fn, seed) => {
        const R = Pho.rng(seed), b = new Builder(); fn(b, R, len);
        const g = b.geo(true), off = new T.InstancedBufferAttribute(new Float32Array(copies * 2), 2); g.setAttribute('off', off); g.instanceCount = copies;
        const m = new T.Mesh(g, skylineMat); m.frustumCulled = false; m.userData = { len, copies, off }; m.renderOrder = -50 - skylineMeshes.length; scene.add(m); skylineMeshes.push(m);
      };
      layer(132, 3, (b, R, L) => { // back rows of tube houses, roofs, tanks, banyans
        for (let row = 0; row < 2; row++) { let x = -L / 2; while (x < L / 2 - 3) {
          const w = 3.6 + R() * 3.2, z = -15 - row * 12 - R() * 3, r = R();
          if (r < .16) { tree(b, R, x + w / 2, 4.5 + R() * 2.5, z, 3 + R() * 1.4); x += w + 1; continue; }
          const f = 2 + Math.floor(R() * (row ? 6 : 4)), h = f * 3.1 + .4, col = C(paints[Math.floor(R() * paints.length)]).offsetHSL(0, 0, -.06 * R());
          face(b, w - .12, h, 8, x + w / 2, 0, z, col, 1 + Math.floor(R() * 90));
          const k = R(), cx = x + w / 2;
          if (k < .35) { const g = new T.CylinderGeometry(.01, 1, 1, 4, 1); g.rotateY(Math.PI / 4); b.add(g, '#9c4a32', new T.Matrix4().makeScale(w * .74, 1.9, 6.2).setPosition(cx, h + .95, z), 0); }
          else if (k < .75) { face(b, w * .55, 2.4, 3, cx - w * .18, h, z, col, 0); b.box(w * .62, .12, 3.4, cx - w * .18, h + 2.45, z, '#7d8a8c', 0); tank(b, cx + w * .28, h, z + 1.6, .55); }
          else { b.box(w * .96, .1, 5, cx, h + 2.3, z, '#5f7f86', 0, 0, .04); for (const s of [-1, 1]) b.box(.09, 2.3, .09, cx + s * w * .43, h + 1.15, z + 2.3, '#55585a', 0); tank(b, cx, h, z, .5); }
          if (R() < .5) { b.box(.05, 2.6, .05, cx + w * .3, h + 3, z, '#45484c', 0); b.box(1.1, .04, .04, cx + w * .3, h + 4, z, '#45484c', 0); b.box(.8, .04, .04, cx + w * .3, h + 3.7, z, '#45484c', 0); }
          x += w; } }
      }, 'xom-sau');
      layer(260, 3, (b, R, L) => { // khu tập thể, offices, church towers
        let x = -L / 2; while (x < L / 2 - 8) {
          const w = 9 + R() * 16, z = -62 - R() * 26; if (R() < .22) { tree(b, R, x + 5, 9, z, 8 + R() * 3); x += 9; continue; }
          const h = 17 + R() * R() * 34, col = C(paints[Math.floor(R() * paints.length)]).offsetHSL(0, -.08, -.04);
          face(b, w, h, 11, x + w / 2, 0, z, col, 1 + Math.floor(R() * 90)); face(b, w * .3, 3.2, 4, x + w * .4, h, z, col, 0);
          if (R() < .5) for (let k = 0; k < 4; k++) tank(b, x + w * (.2 + k * .2), h, z + 3, .8);
          if (R() < .3) b.box(w * .5, 3, .3, x + w / 2, h + 2.4, z + 4, '#b8402c', 0);
          x += w + 1 + R() * 9; }
        for (const s of [0, 7]) { face(b, 4.5, 27, 5, 40 + s, 0, -58, C('#a79f8e'), 0); b.box(5, .6, 5.4, 40 + s, 27, -58, '#8a8273', 0); b.box(.3, 3, .3, 40 + s, 29, -58, '#6d675b', 0); b.box(1.4, .3, .3, 40 + s, 29.4, -58, '#6d675b', 0); }
        face(b, 9, 19, 5, 43.5, 0, -59, C('#a79f8e'), 0);
      }, 'khu-tap-the');
      layer(560, 2, (b, R, L) => { // far towers and an iron cantilever bridge
        for (let k = 0; k < 44; k++) { const x = (R() - .5) * L, w = 12 + R() * 14, h = 34 + R() * 34 + (R() < .16 ? 34 : 0); if (Math.abs(x + 70) < 125) continue; face(b, w, h, w, x, 0, -150 - R() * 50, C('#8d97a3'), 1 + Math.floor(R() * 90)); if (R() < .4) b.box(.6, 12, .6, x, h + 6, -160, '#77808c', 0); }
        const iron = '#5a4a48', z = -140, beam = (x0, y0, x1, y1, t) => { const l = Math.hypot(x1 - x0, y1 - y0); b.box(l, t, t, (x0 + x1) / 2, (y0 + y1) / 2, z, iron, 0, 0, Math.atan2(y1 - y0, x1 - x0)); };
        const top = u => 34 + 15 * Math.pow(Math.abs(Math.cos(u * Math.PI)), 1.7); // peaks above the piers
        for (let s = -4; s < 4; s++) { const x0 = -70 + s * 27, n = 6; b.box(4.5, 31, 5, x0, 15, z, '#6f655c', 0);
          for (let k = 0; k < n; k++) { const a = x0 + k * 27 / n, c = a + 27 / n, ya = top(k / n), yc = top((k + 1) / n); beam(a, 32, c, 32, .9); beam(a, ya, c, yc, .75); beam(a, 32, a, ya, .5); if (k % 2) beam(a, 32, c, yc, .45); else beam(a, ya, c, 32, .45); } }
        face(b, 230, 24, 4, -70, 0, -175, C('#5d6f66'), 0);
      }, 'cau');
    })();

    /* ---- ground ---- */
    const GN = 64, glowData = new Uint8Array(GN * 4), glowTex = new T.DataTexture(glowData, GN, 1, T.RGBAFormat); glowTex.magFilter = glowTex.minFilter = T.LinearFilter; glowTex.needsUpdate = true;
    const black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
    const groundU = { tPave: { value: paveTexture() }, tRoad: { value: roadTexture() }, tRefl: { value: black }, tGlow: { value: glowTex }, reflM: { value: new T.Matrix4() }, mirror: { value: 0 }, gBase: { value: 0 } };
    const groundMat = new T.ShaderMaterial({
      uniforms: uni('time', 'night', 'dark', 'rain', 'wet', 'mist', 'fogC', 'sunC', 'sunD', 'hs', 'hg', 'hor', 'mid', 'zen', 'fogN', 'fogF', 'lamp', 'lit', 'focus', 'tet', 'sunny', groundU), side: T.DoubleSide,
      vertexShader: `attribute float zone;varying vec3 vW,vN;varying float vZ,vF;varying vec4 vR;uniform mat4 reflM;
        void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;vZ=zone;vR=reflM*vec4(w.x,0.,w.z,1.);vec4 mv=viewMatrix*w;vF=-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 vW,vN;varying float vZ,vF;varying vec4 vR;
        uniform sampler2D tPave,tRoad,tRefl,tGlow;uniform float time,night,dark,rain,wet,mist,fogN,fogF,lamp,lit,mirror,gBase,focus,tet,sunny;uniform vec3 fogC,sunC,sunD,hs,hg,hor,mid,zen;${NOISE}
        const float LOT=${LOT.toFixed(2)},SPAN=${SPAN.toFixed(2)};
        float per(float x,float b){return mod(x-(b+.5)*LOT-.45+SPAN*.5,SPAN)-SPAN*.5;}
        vec2 rip(vec2 p,float s){vec2 r=vec2(0.);for(int i=0;i<2;i++){vec2 q=p*s+float(i)*7.3;vec2 id=floor(q);vec2 f=fract(q)-.5;float a=h21(id+float(i)*31.);float t=fract(time*(.9+a*.5)+a*7.);vec2 c=(vec2(h21(id+3.7),h21(id+9.1))-.5)*.5;vec2 d=f-c;float l=length(d);float w=sin((l-t*.42)*46.)*smoothstep(.1,.0,abs(l-t*.42))*(1.-t);r+=d/(l+.001)*w;}return r;}
        void main(){vec3 n=vN;float x=vW.x,z=vW.z;bool road=vZ>.5&&vZ<1.5;vec3 al;float gloss;
          float big=fbm(vec2(x*.23,z*.6));
          if(road){al=texture2D(tRoad,vec2(x,z)/7.5).rgb*(.72+.5*big);
            float dash=smoothstep(.07,.05,abs(z-7.1))*smoothstep(1.,1.05,mod(x,4.))*smoothstep(3.05,3.,mod(x,4.));
            al=mix(al,vec3(.72,.7,.62),dash*(.42+.3*vn(vec2(x,z)*6.)));
            al*=mix(1.,.62,smoothstep(3.75,3.05,z)*.8);                               // damp gutter
            float mh=length(vec2(per(x,1.),(z-4.7)));float rr=smoothstep(.43,.41,mh);
            vec2 mg=vec2(per(x,1.),z-4.7)*9.;float mp=step(.5,fract(mg.x))*step(.5,fract(mg.y));
            al=mix(al,vec3(.2,.19,.19)*(.7+.6*mp),rr);al*=1.-.6*smoothstep(.05,.0,abs(mh-.43));
            gloss=1.;
          }else if(vZ<.5||vZ>2.5){al=texture2D(tPave,vec2(x,z)/2.4).rgb*(.78+.4*big)*(vZ>2.5?.62:1.);gloss=.3;
            if(vZ>3.5){al=mix(vec3(.3,.26,.2),vec3(.25,.3,.18),vn(vW.xz*.8))*(.6+.6*big);gloss=.05;}
          }else{al=vec3(.62,.6,.56)*(.75+.35*vn(vec2(x*1.4,z*9.)));al*=1.-.65*smoothstep(.02,.0,abs(mod(x,1.1)-.55));if(n.y<.5)al*=.62;gloss=.25;}
          al*=1.-wet*.42*(road?1.:.7);
          float pd=smoothstep(.5,.62,big+wet*.14)*wet*(road?1.:.4);                    // puddles
          float ao=1.;if(z<3.2){ao=mix(.4,1.,smoothstep(-.2,1.3,z));}
          if(n.y<.5)ao*=.8;
          float dp=length(vec2(per(x,0.),(z-2.62)*1.3)),dt=length(vec2(per(x,3.),(z-2.35)*1.2));
          ao*=mix(.45,1.,smoothstep(.1,.55,dp))*mix(.45,1.,smoothstep(.1,.7,dt));
          float day=1.-night;
          vec2 sp=vec2(per(x,3.)+sunD.x*2.2,z-2.3+1.2);float leaf=smoothstep(3.6,1.2,length(sp*vec2(1.,1.1)))*smoothstep(.38,.6,fbm(vW.xz*1.9+vec2(time*.05,0.)));
          float sh=1.-leaf*.72*(1.-night*.75);
          vec3 Lg=mix(hg,hs,n.y*.5+.5)+sunC*max(dot(n,sunD),0.)*sh*(1.-rain*.8);
          float dl=length(vec2(per(x,2.)*.62,(z-3.4)));float pool=exp(-dl*dl*.075);
          vec4 gl=texture2D(tGlow,vec2((x/LOT-gBase+.5)/${GN}.,.5));
          float fall=exp(-max(z,0.)*.36);float sect=.45+.55*smoothstep(.5,.2,abs(fract(x/LOT+.5)-.5));
          vec3 spill=step(-1.,z)*gl.rgb*fall*sect*3.4*night;
          vec3 c=al*(Lg*ao*.34+vec3(1.,.6,.27)*pool*lamp*1.9+spill);
          // ---- reflections
          if(vZ<3.5&&n.y>.5){
            vec3 vd=normalize(cameraPosition-vW);float fr=.05+.95*pow(1.-max(vd.y,0.),4.);
            vec2 wob=(vec2(vn(vec2(x*2.2,z*7.)),vn(vec2(x*2.2+40.,z*7.)))-.5);
            vec2 rp=rain>.02?(rip(vW.xz,1.5)+rip(vW.xz+3.1,2.4)*.7)*rain:vec2(0.);
            float rough=mix(1.,.25,clamp(pd*1.4,0.,1.));
            vec3 r;
            if(mirror>.5){vec2 q=vR.xy/vR.w;q+=wob*vec2(.006,.02)*rough+rp*vec2(.012,.022);
              r=vec3(0.);float ws=0.;for(int i=-3;i<=3;i++){float f=float(i);float w=1.-abs(f)*.2;float j=(h21(gl_FragCoord.xy+f)-.5);r+=min(texture2D(tRefl,q+vec2((f*.0012+wob.y*.002)*rough,(f+j)*mix(.0045,.017,rough))).rgb,vec3(3.))*w;ws+=w;}r/=ws;
            }else{vec3 s=mix(hor,mid,.55)*(.55-.2*night)*(1.-dark*.7);float wx=(vn(vec2(x*1.3,z*2.2))-.5)*.16+rp.x*.06;  // cheap version: long soft streaks below every shop
              vec4 g2=texture2D(tGlow,vec2((x/LOT+wx-gBase+.5)/${GN}.,.5));
              float col=.3+.7*smoothstep(.5,.2,abs(fract(x/LOT+.5+wx)-.5));float str=.55+.9*vn(vec2(x*4.5,z*.22));
              r=s*.7+g2.rgb*col*str*2.7*night*exp(-(z-3.)*.13);
              r+=vec3(1.,.62,.3)*lamp*exp(-pow((per(x,2.)+wx*3.)*1.6,2.))*1.5*str;}
            float k=gloss*wet*mix(.55,1.,clamp(pd*2.,0.,1.))*(.28+fr*1.25);
            c=mix(c,c*.6,k*.6)+r*k*1.15*mix(vec3(1.),al*2.+.35,.35);
            c+=(vec3(.5,.55,.65)*day+vec3(.25,.25,.35)*night)*rain*max(rp.x+rp.y,0.)*.12*(1.-dark*.6);
          }
          // fallen petals
          if(vZ<3.5&&sunny+tet>.05){vec2 q=vW.xz*3.1;vec2 id=floor(q),f=fract(q)-.5;float a=h21(id);vec2 o=f-(vec2(h21(id+5.),h21(id+8.))-.5)*.6;float e=length(vec2(o.x*cos(a*6.)+o.y*sin(a*6.),(o.y*cos(a*6.)-o.x*sin(a*6.))*1.8));
            float pe=step(.8,a)*smoothstep(.15,.11,e)*clamp(sunny+tet,0.,1.)*(z<3.?1.:.35);c=mix(c,mix(vec3(.95,.9,.74),vec3(.95,.38,.5),tet)*(Lg*.3+pool*lamp*.8+spill*.5),pe*.85);}
          float fg=clamp((vF-fogN)/(fogF-fogN),0.,1.);c=mix(c,fogC*(1.-dark*.7),fg);
          c*=1.-dark*.35;
          gl_FragColor=vec4(c,1.);}`,
    });
    const ground = (function () {
      const p = [], n = [], z = [], ix = [], W = 170;
      const quad = (y0, z0, y1, z1, zone, ny, nz) => { const b = p.length / 3; p.push(-W, y0, z0, W, y0, z0, W, y1, z1, -W, y1, z1); for (let k = 0; k < 4; k++) { n.push(0, ny, nz); z.push(zone); } ix.push(b, b + 2, b + 1, b, b + 3, b + 2); };
      const Y = D.WALK_Y, RZ = D.ROAD_Z;
      quad(.02, -420, .02, -.6, 4, 1, 0); quad(Y, -.6, Y, 2.82, 0, 1, 0); quad(Y, 2.82, Y, 3, 2, 1, 0); quad(Y, 3, 0, 3, 2, 0, 1); quad(0, 3, 0, RZ + .4, 1, 1, 0); quad(Y, RZ + .4, Y, RZ + .6, 2, 1, 0); quad(Y, RZ + .6, Y, 60, 3, 1, 0);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('zone', new T.Float32BufferAttribute(z, 1)); g.setIndex(ix);
      const m = new T.Mesh(g, groundMat); m.frustumCulled = false; m.renderOrder = -10; NOREF(m); scene.add(m); return m;
    })();

    /* ---- street furniture: instanced along the span ---- */
    const furnMat = new T.MeshLambertMaterial({ vertexColors: true });
    const clear = { focus: U.focus, clearK: { value: 1 } };             // nothing on the pavement may cover the facade in focus
    const CLEAR = `{float t=cameraPosition.z/max(cameraPosition.z-vCw.z,.01);float xp=abs(cameraPosition.x+(vCw.x-cameraPosition.x)*t-focus);float k=mix(1.,smoothstep(1.62,2.12,xp),clearK*step(1.,vCw.z)*step(vCw.z,9.));if(k<.99&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>k)discard;}`;
    const keepClear = (sh, noWorld) => {
      Object.assign(sh.uniforms, clear); sh.vertexShader = 'varying vec3 vCw;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvCw=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvCw=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
      sh.fragmentShader = 'varying vec3 vCw;uniform float focus,clearK;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CLEAR);
    };
    furnMat.onBeforeCompile = sh => keepClear(sh);
    const NSP = 9, inst = [];
    const instanced = (geo, mat, count, place, noref) => { const m = new T.InstancedMesh(geo, mat, count); m.frustumCulled = false; m.userData.place = place; if (noref) NOREF(m); scene.add(m); inst.push(m); return m; };
    // seen from the resting camera (yaw .17) a thing at depth z covers the facade .172 z further left: shift it so that it lands on the seam between two lots
    const SEAM = .45, spanX = (s, b) => (s * 5 + b + .5) * LOT + SEAM;
    const PZ = 2.62;
    // concrete utility pole: cross arms, insulators, meter boxes, the ward loudspeakers
    instanced((function () {
      const b = new Builder(), con = '#a8a398', dk = '#4a4b4d';
      b.cyl(.15, .1, 10, 0, 5, 0, con, 10); b.cyl(.2, .18, .4, 0, .25, 0, '#8c877b', 10); for (let k = 0; k < 4; k++) b.box(.04, .5, .08, 0, 2.2 + k * 1.1, .12, '#6d685e');
      for (const y of [8.7, 8.1, 7.3]) { b.box(1.6, .08, .08, 0, y, .1, dk); for (const x of [-.72, -.36, .36, .72]) b.cyl(.05, .04, .16, x, y + .12, .1, '#7b3f2a', 6); }
      b.box(.34, .7, .26, 0, 5.6, .17, '#c9ccc6'); b.box(.26, .08, .02, 0, 5.78, .31, '#d9b13b'); b.box(.26, .34, .2, 0, 2.05, .16, '#9fa7a4');
      const horn = (x, y, z, ry, s) => {
        const g = new T.CylinderGeometry(.27 * s, .055 * s, .5 * s, 14, 1, true); g.rotateX(Math.PI / 2); const m = new T.Matrix4().makeRotationY(ry); m.setPosition(x, y, z); const h = g.clone(); b.add(g, '#d6d9d2', m);
        const ix = h.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } const nn = h.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i));
        b.add(h, '#70766f', m); b.ball(.09 * s, x + Math.sin(ry) * .02, y, z, '#8b2f22', 1, 1, 1);
      };
      horn(-.4, 9.55, .3, -.75, 1.15); horn(.4, 9.62, .3, .7, 1.15); horn(0, 9.95, .36, 0, .95); b.box(.9, .06, .06, 0, 9.5, .1, dk);
      return b.geo();
    })(), furnMat, NSP, s => [[spanX(s, 0), 0, PZ, 1, 0]]);
    // cast iron lamp post, two arms
    const lampHeads = [[-.36, 4.72], [.36, 4.72]];
    instanced((function () {
      const b = new Builder(), g = '#22332e';
      b.cyl(.2, .16, .5, 0, .4, 0, g, 10); b.cyl(.13, .1, .35, 0, .8, 0, g, 10); b.cyl(.065, .05, 4, 0, 2.9, 0, g, 8); for (const y of [1.1, 2.9, 4.4]) b.ball(.1, 0, y, 0, g, 1, .7, 1); b.ball(.08, 0, 5.12, 0, '#b08c3a', 1, 1.5, 1);
      for (const s of [-1, 1]) {
        let px = 0, py = 4.3; for (let k = 1; k <= 7; k++) { const a = k / 7 * Math.PI * .85, nx = s * (.18 - .18 * Math.cos(a)) * 1.04, ny = 4.3 + Math.sin(a) * .62, l = Math.hypot(nx - px, ny - py); b.box(l + .02, .045, .045, (nx + px) / 2, (ny + py) / 2, 0, g, 0, 0, Math.atan2(ny - py, nx - px)); px = nx; py = ny; }
        b.cyl(.17, .05, .14, s * .36, 4.56, 0, g, 8);
      }
      return b.geo();
    })(), furnMat, NSP, s => [[spanX(s, 2), .16, 2.55, 1, 0]]);
    const bulbMat = new T.ShaderMaterial({ uniforms: uni('lamp'), vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform float lamp;void main(){gl_FragColor=vec4(mix(vec3(.62,.6,.54),vec3(3.4,2.1,1.),lamp),1.);}' });
    instanced((function () { const b = new Builder(); lampHeads.forEach(h => b.ball(.145, h[0], h[1] - .33, 0, '#fff', 1, 1.05, 1)); return b.geo(); })(), bulbMat, NSP, s => [[spanX(s, 2), .16, 2.55, 1, 0]]);
    // blue enamel street sign on the lamp post, painted stencils on the end walls
    const signDraw = (g) => {
      g.clearRect(0, 0, 512, 256);
      g.fillStyle = '#f2f0e6'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#17479c'; g.fillRect(7, 7, 498, 114); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 25px ' + FONT; g.fillText('P H Ố', 256, 33); g.font = '800 48px ' + FONT; g.fillText((S.name || 'NGÀY THƯỜNG').toUpperCase(), 256, 81, 470);
      g.font = '900 42px ' + FONT; g.fillStyle = 'rgba(30,60,130,.85)'; g.fillText('KHOAN CẮT BÊ TÔNG', 256, 172, 480);
    }, signTex = tex(canvas(512, 256, signDraw), true);
    const planeUV = (w, h, u0, v0, u1, v1) => { const g = new T.PlaneGeometry(w, h), a = g.attributes.uv; a.setXY(0, u0, v1); a.setXY(1, u1, v1); a.setXY(2, u0, v0); a.setXY(3, u1, v0); return g; };
    instanced(planeUV(.98, .25, 0, .5, 1, 1), new T.MeshLambertMaterial({ map: signTex, side: T.DoubleSide }), NSP, s => [[spanX(s, 2), 5.42, 2.62, 1, 0]]);

    // trees: leaf cards with round normals; the crown pulls in a little when it stands before the focused house
    const treeMat = new T.MeshLambertMaterial({ map: leafTexture(), alphaTest: .42, side: T.DoubleSide, vertexColors: true });
    treeMat.onBeforeCompile = sh => {
      keepClear(sh); Object.assign(sh.uniforms, { time: U.time, lamp: U.lamp });
      sh.vertexShader = 'uniform float time,focus;attribute float ext;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;
        float wx=instanceMatrix[3][0];float near=(1.-smoothstep(1.6,5.,abs(wx-focus)))*step(-1.,instanceMatrix[3][2])*step(instanceMatrix[3][2],9.);float part=1.-.34*near;
        vec3 ctr=vec3(0.,5.6,0.);transformed=mix(ctr,transformed,mix(1.,part,step(.5,ext)));transformed.x+=clamp((wx-focus)/1.4,-1.,1.)*near*.95*smoothstep(2.6,5.,position.y);
        transformed.x+=sin(time*1.1+wx+position.y*.9+position.z)*.055*max(position.y-3.,0.)*.35;transformed.y+=sin(time*1.7+wx+position.x*2.)*.02*step(.5,ext);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);diffuseColor.rgb*=1.55;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.3)*lamp*(.05+.2*smoothstep(.7,-.6,vNormal.y));').replace('void main() {', 'uniform float lamp;\nvoid main() {');
    };
    const treeGeo = (kind) => {
      const R = Pho.rng(kind), b = new Builder(), solid = [.02, .02], bark = kind === 'bang' ? '#7d6a55' : '#5f5140';
      const limb = (x0, y0, z0, x1, y1, z1, r0, r1) => { const a = new T.Vector3(x0, y0, z0), c = new T.Vector3(x1, y1, z1), l = a.distanceTo(c), g = new T.CylinderGeometry(r1, r0, l, 7, 1, true), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), c.clone().sub(a).normalize()); b.add(g, bark, new T.Matrix4().compose(a.add(c).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)), 0, solid); };
      limb(0, 0, 0, .08, 2.4, .02, .2, .15); limb(.08, 2.4, .02, -.02, 4.8, 0, .15, .1); limb(0, 4.8, 0, .05, 7.2, 0, .1, .04);
      const cards = [];
      if (kind === 'bang') { for (const [y, r, n] of [[4.6, 1.95, 30], [5.8, 1.7, 26], [6.9, 1.25, 18], [7.7, .6, 6]]) for (let k = 0; k < n; k++) { const a = k / n * 6.283 + R() * .4, q = r * (.35 + .65 * R()); cards.push([Math.cos(a) * q, y + (R() - .5) * .6 - q * .1, Math.sin(a) * q * .8, 1.5, 0]); if (k % 5 === 0) limb(0, y - .5, 0, Math.cos(a) * r * .8, y, Math.sin(a) * r * .65, .06, .02); } }
      else for (let k = 0; k < 62; k++) { const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), r = .62 + .38 * R(); cards.push([Math.cos(a) * s * 1.85 * r, 6.1 + u * 1.75 * r, Math.sin(a) * s * 1.5 * r, 1.35, 1]); }
      for (const [x, y, z, s, round] of cards) {
        const g = new T.PlaneGeometry(s, s), e = new T.Euler(round ? (R() - .5) * 1.6 : -1.0 + R() * .7, (R() - .5) * 2.2, R() * 6.283), m = new T.Matrix4().makeRotationFromEuler(e); m.setPosition(x, y, z);
        const deep = clamp((y - 4.2) / 3.6, 0, 1), col = C(kind === 'bang' ? (R() < .3 ? '#b4502c' : R() < .4 ? '#a9882f' : '#6f8a35') : '#4f7a3a').offsetHSL((R() - .5) * .03, .02, -.09 + deep * .13 + (R() - .5) * .05);
        const at = b.p.length / 3; b.add(g, col, m, 1); const nv = new T.Vector3(x * .6, (y - 5.4) * .7 + .55, z * .6 + .45).normalize(); for (let k = at; k < b.p.length / 3; k++) { b.n[k * 3] = nv.x; b.n[k * 3 + 1] = nv.y; b.n[k * 3 + 2] = nv.z; }
      }
      const ring = b.u.length; for (const [w, d, x, z] of [[1, .12, 0, .5], [1, .12, 0, -.5], [.12, 1, .5, 0], [.12, 1, -.5, 0]]) b.box(w, .16, d, x, .1, z, '#9c6a52', 0); for (let k = ring; k < b.u.length; k++) b.u[k] = .02;
      return b.geo();
    };
    // extra trees and walls beyond both ends of the street
    const byToday = s => { const b = s * 5 + 3; return b === lots.length - 1 || b === lots.length - 2; };   // no crown beside today's house
    const isOut = i => i < 0 || i >= lots.length;
    const beyond = s => { const out = []; for (let k = 0; k < 5; k++) { const i = s * 5 + k; if (isOut(i) && mod(i * 7, 5) < 3) out.push([i * LOT + 1.3, 0, -4.2 - mod(i * 3, 4), 1.25 + mod(i, 3) * .14, i]); } return out; };
    instanced(treeGeo('bang'), treeMat, NSP, s => mod(s, 2) && !byToday(s) ? [[spanX(s, 3), .16, 2.35, .94, s]] : []);
    instanced(treeGeo('sau'), treeMat, NSP * 4, s => (mod(s, 2) || byToday(s) ? [] : [[spanX(s, 3), .16, 2.35, .96, s]]).concat(beyond(s)));
    const outside = s => { const out = []; for (let k = 0; k < 5; k++) { const i = s * 5 + k; if (isOut(i)) out.push([i * LOT, .1, -.35, 1, 0, i]); } return out; };
    instanced((function () {
      const b = new Builder(), w = '#d9a94a', c = '#e9dcb8';
      b.box(LOT, 1.25, .3, 0, .62, 0, w); b.box(LOT, .22, .36, 0, .12, .02, '#7f7561'); b.box(LOT, .1, .42, 0, 1.3, 0, c);
      for (const x of [-LOT / 2, 0]) { b.box(.42, 2.75, .44, x, 1.37, 0, w); b.box(.58, .14, .58, x, 2.8, 0, c); b.ball(.2, x, 3.03, 0, c, 1, 1, 1); b.box(.3, .5, .02, x, 2.1, .23, '#c18f38'); }
      for (let k = 0; k < 18; k++) { const x = -LOT / 2 + .32 + k * LOT / 18; if (Math.abs(x) < .25) continue; b.box(.035, 1.15, .035, x, 1.92, 0, '#274038'); b.add(new T.ConeGeometry(.05, .16, 4), '#274038', new T.Matrix4().makeTranslation(x, 2.57, 0)); }
      b.box(LOT, .05, .05, 0, 2.35, 0, '#274038'); b.box(LOT, .05, .05, 0, 1.5, 0, '#274038');
      return b.geo();
    })(), furnMat, NSP * 5, outside);
    instanced(planeUV(1.5, .36, .03, .22, .97, .43), new T.MeshLambertMaterial({ map: signTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), NSP * 2, s => outside(s).filter(a => mod(a[5], 3) === 0).map(a => [a[0] + 1.1, .88, -.19, 1, 0]), true);

    // planters on the near pavement: foreground depth under the controls
    instanced((function () {
      const R = Pho.rng('bon-hoa'), b = new Builder(), solid = [.02, .02], at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
      for (const x0 of [-7.2, .4, 7.6]) {
        b.add(new T.BoxGeometry(3.1, .34, .62), '#6d675b', at(x0, .17, 0), 0, solid); b.add(new T.BoxGeometry(3.24, .07, .74), '#837c6d', at(x0, .36, 0), 0, solid); const from = b.p.length / 3;
        for (let k = 0; k < 34; k++) { const x = x0 + (k / 33 - .5) * 2.8, y = .5 + R() * .38, z = (R() - .5) * .4, m = new T.Matrix4().makeRotationFromEuler(new T.Euler((R() - .5) * .8, (R() - .5) * .8, R() * 6.28)); m.setPosition(x, y, z); b.add(new T.PlaneGeometry(.62, .62), C(k % 4 === 3 ? ['#d8447c', '#e09a30', '#e4dccb'][Math.floor(x0 + 8) % 3] : '#4d7336').offsetHSL((R() - .5) * .03, 0, (R() - .5) * .07 + (y - .7) * .2), m, 0); }
        for (let k = from; k < b.p.length / 3; k++) { b.n[k * 3] = 0; b.n[k * 3 + 1] = .8; b.n[k * 3 + 2] = .6; }
      }
      return b.geo();
    })(), treeMat, NSP, s => [[spanX(s, 2), .16, 15.7, 1, 0]], true);

    // wires: ribbons with a minimum width in pixels, one instance per span
    const wireMat = new T.ShaderMaterial({
      uniforms: uni('px', 'fogC', 'dark', 'time', 'hs'), side: T.DoubleSide, transparent: true,
      vertexShader: `attribute vec3 tan3;attribute vec3 inf;attribute float off;uniform vec2 px;uniform float time;varying float vA;varying float vK;
        void main(){vec3 p=position;p.x+=off;float sw=sin(time*.8+off+inf.z*5.)*.05*inf.z;p.z+=sw;p.y+=sw*.4;vec4 a=projectionMatrix*viewMatrix*vec4(p,1.),b=projectionMatrix*viewMatrix*vec4(p+tan3*.1,1.);
        vec2 d=normalize((b.xy/b.w-a.xy/a.w)*px+1e-5);float ppm=projectionMatrix[1][1]*px.y/a.w;float w=inf.y*ppm;float ww=max(w,.9);vA=clamp(w/ww,.25,1.);vK=inf.x;a.xy+=vec2(-d.y,d.x)*inf.x*ww*.5/px*a.w;gl_Position=a;}`,
      fragmentShader: 'uniform vec3 fogC,hs;uniform float dark;varying float vA,vK;void main(){vec3 c=mix(vec3(.012,.012,.018),hs,.02+.05*smoothstep(.0,1.,vK));gl_FragColor=vec4(mix(c,fogC,.05)*(1.-dark*.6),vA*.94);}',
    });
    const PERCH = { y: 8.24, z: PZ + .22, s: .5 }, perch = (x, o) => { const u = mod((x - spanX(0, 0)) / SPAN, 1); o.y = PERCH.y - PERCH.s * 4 * u * (1 - u) + .012; o.z = PERCH.z; return o; };
    const wires = (function () {
      const R = Pho.rng('day-dien'), p = [], t = [], f = [], ix = [];
      const line = (fn, n, w, sway) => { const base = p.length / 3; for (let k = 0; k <= n; k++) { const a = fn(k / n), b = fn(Math.min(1, k / n + .01)), c = fn(Math.max(0, k / n - .01)); const d = new T.Vector3(b[0] - c[0], b[1] - c[1], b[2] - c[2]).normalize(); for (const s of [-1, 1]) { p.push(a[0], a[1], a[2]); t.push(d.x, d.y, d.z); f.push(s, w, sway * Math.sin(Math.PI * k / n)); } if (k < n) ix.push(base + k * 2, base + k * 2 + 1, base + k * 2 + 2, base + k * 2 + 1, base + k * 2 + 3, base + k * 2 + 2); } };
      const sag = (y0, y1, z, s, wob, ph) => u => [u * SPAN, lerp(y0, y1, u) - s * 4 * u * (1 - u) + Math.sin(u * 19 + ph) * wob, z + Math.sin(u * 7 + ph) * wob];
      for (const [y, z] of [[8.86, .1], [8.86, .2], [8.24, .06], [7.44, .02], [7.44, .16]]) line(sag(y, y, PZ + z, .35 + R() * .3, 0, 0), 18, .016 + R() * .008, 1);
      line(sag(PERCH.y, PERCH.y, PERCH.z, PERCH.s, 0, 0), 18, .022, 0); // the sparrows' wire hangs still
      for (let k = 0; k < 11; k++) { const y = 7.05 - R() * .75; line(sag(y, 7.05 - R() * .75, PZ + (R() - .5) * .25, .35 + R() * .75, .03 + R() * .05, R() * 9), 30, .018 + R() * .035, .8); } // the famous bundle
      line(sag(6.75, 6.7, PZ, .62, .02, 2), 26, .11, .6);
      for (let lot = 0; lot < 5; lot++) for (let k = 0; k < 2; k++) { const u = (lot + .3 + R() * .5) / 5, x1 = u * SPAN + (R() - .5) * 2.6, y0 = 6.55 - 2.6 * u * (1 - u), y1 = 3.75 + R() * 2.6; if (k && R() < .45) continue; line(q => [lerp(u * SPAN, x1, q), lerp(y0, y1, q) - q * (1 - q), lerp(PZ, .06, q)], 9, .013 + R() * .01, .4); }
      for (let k = 0; k < 9; k++) { const r = .13 + R() * .17, y = 6 + R() * 1.2, x = (R() - .5) * .2, z = PZ + .22 + R() * .15, sq = .65 + R() * .5; line(u => [x + Math.cos(u * 6.283) * r, y + Math.sin(u * 6.283) * r * sq, z + Math.sin(u * 6.283) * .05], 18, .016 + R() * .012, 0); } // coils
      for (let k = 0; k < 5; k++) { const x = (R() - .5) * .3, l = .5 + R() * 1.5; line(u => [x + Math.sin(u * 3 + k) * .1, 6.6 - u * l, PZ + .25], 6, .014, .3); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('tan3', new T.Float32BufferAttribute(t, 3)); g.setAttribute('inf', new T.Float32BufferAttribute(f, 3)); g.setIndex(ix);
      const off = new T.InstancedBufferAttribute(new Float32Array(NSP), 1); g.setAttribute('off', off); g.instanceCount = NSP;
      const m = new T.Mesh(g, wireMat); m.frustumCulled = false; m.renderOrder = 5; NOREF(m); scene.add(m); m.userData.off = off; return m;
    })();

    // lamp halos and the light cone below, additive billboards
    const haloMat = new T.ShaderMaterial({
      uniforms: uni('lamp', 'mist', 'rain'), transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec4 off;varying vec2 u;varying float k;void main(){u=position.xy;k=off.w;vec4 mv=viewMatrix*vec4(off.xyz,1.);mv.xy+=k>5.?position.xy*vec2(2.9,2.6)-vec2(0.,2.3):position.xy*k;mv.z+=.35;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float lamp,mist,rain;varying vec2 u;varying float k;void main(){float a;if(k>5.){float y=(1.-u.y)*.5;float w=.06+y*.72;a=smoothstep(w,0.,abs(u.x))*(1.-y)*.13*(1.+rain+mist);}else{float r=length(u);a=pow(max(1.-r,0.),2.6)*.42+pow(max(1.-r,0.),12.)*1.1;}gl_FragColor=vec4(vec3(1.,.6,.27)*a*lamp,1.);}',
    });
    const halos = (function () { const g = quadGeo(), a = new T.InstancedBufferAttribute(new Float32Array(NSP * 3 * 4), 4); g.setAttribute('off', a); g.instanceCount = NSP * 3; const m = new T.Mesh(g, haloMat); m.frustumCulled = false; m.renderOrder = 8; m.userData.a = a; scene.add(m); return m; })();

    let spanAt = 1e9;
    function layoutSpans() {
      const s0 = Math.round(S.x / SPAN) - (NSP >> 1); if (s0 === spanAt) return; spanAt = s0;
      const q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), p = new T.Vector3();
      inst.forEach(m => { let n = 0; const max = m.instanceMatrix.count; for (let s = s0; s < s0 + NSP; s++) for (const [x, y, z, k, ry] of m.userData.place(s)) { if (n >= max) break; e.set(0, ry * 1.7, 0); m.setMatrixAt(n++, M.compose(p.set(x, y, z), q.setFromEuler(e), sc.setScalar(k))); } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; });
      const h = halos.userData.a, w = wires.userData.off;
      for (let k = 0; k < NSP; k++) { const x = spanX(s0 + k, 2); w.setX(k, spanX(s0 + k, 0)); h.setXYZW(k * 3, x - .36, 4.42, 2.6, 1.3); h.setXYZW(k * 3 + 1, x + .36, 4.42, 2.6, 1.3); h.setXYZW(k * 3 + 2, x, 4.45, 2.6, 9); }
      h.needsUpdate = w.needsUpdate = true;
    }

    /* ---- weather particles, all moved on the GPU ---- */
    const particle = (n, mat, order) => { const g = quadGeo(), a = new Float32Array(n * 4), R = Pho.rng('p' + n); for (let k = 0; k < a.length; k++) a[k] = R(); g.setAttribute('rnd', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; NOREF(m); scene.add(m); return m; };
    const wrapX = 'float wx=mod(rnd.x*W-camX+drift,W)-W*.5+camX;', half = (SPAN / 2).toFixed(2);
    const rainMesh = particle(900, new T.ShaderMaterial({
      uniforms: uni('time', 'rain', 'camX', 'night', 'dark', 'hs', 'lamp'), transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 rnd;uniform float time,rain,camX,lamp;varying float a;varying float hl;const float W=46.;void main(){float sp=15.+rnd.w*7.;float H=26.;float y=mod(rnd.y*H-time*sp,H);float drift=-y*.13;${wrapX}
        vec3 p=vec3(wx,y,rnd.z*rnd.z*20.-1.);p.xy+=vec2(.13,1.)*position.y*(.28+rnd.w*.3);vec4 mv=viewMatrix*vec4(p,1.);mv.x+=position.x*.011;a=step(rnd.w*.97,rain)*(.5+.5*rnd.z);float l=mod(p.x-${(2.5 * LOT + .45).toFixed(2)}+${half},${SPAN.toFixed(2)})-${half};hl=lamp*exp(-l*l*.25)*smoothstep(5.,3.6,p.y);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'uniform vec3 hs;uniform float rain,night,dark;varying float a,hl;void main(){vec3 c=mix(vec3(.8,.86,.92),hs*1.6+.08,night)+vec3(1.,.6,.3)*hl*1.6;gl_FragColor=vec4(c*(1.-dark*.6),a*(.2+hl*.35)*min(rain*1.4,1.));}',
    }), 20);
    const petalMesh = particle(170, new T.ShaderMaterial({
      uniforms: uni('time', 'sunny', 'tet', 'camX', 'night', 'dark', 'sunC', 'hs'), transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec4 rnd;uniform float time,camX,sunny,tet;varying vec2 u;varying float a,sh;const float W=40.;void main(){u=position.xy;float H=17.;float y=mod(rnd.y*H-time*(.45+rnd.w*.5),H)+.1;float drift=time*(.35+rnd.w*.3)+sin(time*.7+rnd.x*40.)*.8;${wrapX}
        vec3 p=vec3(wx,y,rnd.z*11.+.4);float r=time*(1.+rnd.w*2.)+rnd.x*50.;vec2 q=position.xy*(.055+.05*rnd.w);q=mat2(cos(r),sin(r),-sin(r),cos(r))*q;q.y*=.35+.65*abs(sin(r*1.3));sh=.75+.4*sin(r*1.3);a=step(rnd.w,max(sunny,tet))*smoothstep(0.,1.2,y);vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=q;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'uniform vec3 sunC,hs;uniform float tet,night,dark;varying vec2 u;varying float a,sh;void main(){float r=length(u*vec2(1.,.75+.4*u.x));if(r>.85||a<.02)discard;vec3 c=mix(vec3(1.,.95,.78),vec3(1.,.42,.55),tet)*(sunC*.22+hs*.3+.08*night)*sh;gl_FragColor=vec4(c*(1.-dark*.6),a*.95);}',
    }), 19);

    /* ---- beams for the search spotlight ---- */
    const beamMat = new T.ShaderMaterial({
      uniforms: uni('dark', 'time'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: 'attribute vec4 off;varying vec2 u;varying float k;void main(){u=position.xy;k=off.w;float y=position.y*.5+.5;vec3 p=vec3(off.x+position.x*mix(3.1,1.2,y)+y*5.,y*70.,off.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `uniform float dark,time;varying vec2 u;varying float k;${NOISE}void main(){float y=u.y*.5+.5;float a=pow(max(1.-abs(u.x),0.),1.5)*exp(-y*2.3)*smoothstep(0.,.03,y+.012);a*=.8+.3*vn(vec2(u.x*2.+time*.1,y*14.-time*.25));gl_FragColor=vec4(vec3(1.,.78,.46)*a*dark*.34*k,1.);}`,
    });
    const makeBeams = (sc, n) => { const g = quadGeo(), a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('off', a); g.instanceCount = 0; const m = new T.Mesh(g, beamMat); m.frustumCulled = false; m.renderOrder = 9; m.userData = { a, n }; m.visible = false; sc.add(m); return m; };
    const beams = makeBeams(scene, 40), cityBeams = makeBeams(city, 400);

    /* ---- low detail houses: the far street, long flights and the overview city ---- */
    const lodFS = `varying vec3 vC,vN,vE;varying float vF;uniform vec3 hs,hg,sunC,sunD,fogC;uniform float fogN,fogF,dark;
      void main(){vec3 n=normalize(vN);vec3 L=mix(hg,hs,n.y*.5+.5)+sunC*max(dot(n,sunD),0.);vec3 c=vC*L*.32*(1.-dark*.72)+vE;float f=clamp((vF-fogN)/(fogF-fogN),0.,1.);c=mix(c,fogC*(1.-dark*.7),f);gl_FragColor=vec4(c,1.);}`;
    const lodMat = (roof, fogU) => new T.ShaderMaterial({
      uniforms: Object.assign(uni('hs', 'hg', 'sunC', 'sunD', 'fogC', 'fogN', 'fogF', 'night', 'dark'), fogU || {}), vertexColors: true,
      vertexShader: 'attribute vec4 iPos,iCol,iGlow;attribute vec3 iTrim;attribute float ext;varying vec3 vC,vN,vE;varying float vF;uniform float night;void main(){vec3 p=position;p.y*=iPos.w;p+=iPos.xyz;' + (roof ? 'if(abs(ext-iCol.w)>.5&&ext<8.)p=vec3(0.,-50.,0.);vC=color;vE=vec3(0.);' : `
          vC=ext<.5?iCol.rgb:ext<1.5?vec3(.1,.09,.1):ext<2.5?iTrim:ext<3.5?vec3(.86,.82,.74):iTrim;
          float seed=fract(iCol.w*7.31+position.x*.37);float on=step(.12,seed)*smoothstep(.15,.75,night);
          vE=ext>.5&&ext<1.5?mix(iGlow.rgb,vec3(1.,.78,.5),.35)*iGlow.w*on*(.62+seed*.6)*(.75+.5*position.y):ext>3.5?iTrim*iGlow.w*night*.5:iGlow.rgb*iGlow.w*on*.07*step(.5,normal.z)+iCol.rgb*vec3(1.,.6,.3)*night*iGlow.w*.09*exp(-max(p.y,0.)*.16)*step(.5,normal.z);`) + 'vN=normal;vec4 mv=viewMatrix*vec4(p,1.);vF=-mv.z;gl_Position=projectionMatrix*mv;}',
      fragmentShader: fogU ? lodFS.replace('dark*.72', 'dark*.58') : lodFS,
    });
    const gGround = () => { const b = new Builder(), w = LOT - .08; b.box(w, 1, 8.6, 0, .5, -4.3, '#fff', 0); b.box(3.3, .62, .1, 0, .36, .02, '#fff', 1); b.box(.1, .62, .14, -.55, .36, .03, '#fff', 2); b.box(3.9, .2, .22, 0, .82, .1, '#fff', 4); b.box(3.8, .03, 1.1, 0, .7, .55, '#fff', 2); return b; };
    const gUpper = () => { const b = new Builder(), w = LOT - .08; b.box(w, 1, 8.6, 0, .5, -4.3, '#fff', 0); for (const x of [-1, 1]) { b.box(.95, .62, .1, x, .42, .01, '#fff', 1); b.box(.3, .66, .08, x - .66, .42, .05, '#fff', 2); b.box(.3, .66, .08, x + .66, .42, .05, '#fff', 2); } b.box(w, .05, .8, 0, .02, .36, '#fff', 3); b.box(w - .3, .05, .05, 0, .3, .72, '#fff', 2); for (let k = 0; k < 7; k++) b.box(.05, .28, .05, -1.9 + k * .633, .16, .72, '#fff', 2); return b; };
    const gRoof = () => {
      const b = new Builder(), w = LOT - .08; b.box(w + .1, .22, 8.7, 0, .1, -4.3, '#d9d0bb', 9);
      const g = new T.CylinderGeometry(.02, 1, 1, 4, 1); g.rotateY(Math.PI / 4); b.add(g, '#a14a30', new T.Matrix4().makeScale(3.2, 1.9, 6.2).setPosition(0, 1.1, -4.3), 0);
      b.box(2.4, 2.3, 3, -.7, 1.3, -5, '#cdbf9e', 1); b.box(2.7, .12, 3.4, -.7, 2.5, -5, '#7b8789', 1); b.cyl(.55, .55, 1.1, 1.3, .9, -2.4, '#cfd6da', 10, 0, 0, 1); for (let k = 0; k < 4; k++) b.ball(.32, -1.6 + k * .55, .45, -.5, '#5c8242', 1, 1, 0, 1);
      b.box(w, .1, 5, 0, 2.3, -3, '#5b8a94', 2, 0, .03); for (const x of [-1.9, 1.9]) for (const z of [-.7, -5.2]) b.box(.09, 2.2, .09, x, 1.1, z, '#5a5c5e', 2); b.cyl(.5, .5, 1, -1, .8, -3.6, '#cfd6da', 10, 0, 0, 2);
      return b;
    };
    const pals = {}, palOf = t => pals[t] || (pals[t] = (function () { const p = Pho.TYPES[t] || Pho.TYPES.khac; return { wall: C(p.wall), trim: C(p.trim), glow: C(p.glow), sign: C(p.sign) }; })());
    function LodSet(sc, cap, fogU) {
      const parts = [gGround(), gUpper(), gRoof()].map((b, k) => {
        const g = b.geo(true), a = {}, n = k === 1 ? cap * 3 : cap; for (const [nm, s] of [['iPos', 4], ['iCol', 4], ['iTrim', 3], ['iGlow', 4]]) { a[nm] = new T.InstancedBufferAttribute(new Float32Array(n * s), s); g.setAttribute(nm, a[nm]); }
        const m = new T.Mesh(g, lodMat(k === 2, fogU)); m.frustumCulled = false; g.instanceCount = 0; m.visible = false; sc.add(m); return { g, a, n, m, c: 0 };
      });
      return {
        parts, begin() { parts.forEach(p => { p.c = 0; }); },
        house(x, y, z, lot, lit) {
          const n = lot.entries.length, R = Pho.rng(lot.id); let h = y;
          for (let k = 0; k < Math.min(n, 12); k++) {
            const p = parts[k ? 1 : 0]; if (p.c >= p.n) break; const c = palOf(lot.entries[k].type), fh = k ? D.FLOOR : D.GROUND, i = p.c++, s = R();
            p.a.iPos.setXYZW(i, x, h, z, fh); p.a.iCol.setXYZW(i, c.wall.r, c.wall.g, c.wall.b, s); const t = k ? c.trim : c.sign; p.a.iTrim.setXYZ(i, t.r, t.g, t.b); p.a.iGlow.setXYZW(i, c.glow.r, c.glow.g, c.glow.b, lit); h += fh;
          }
          const r = parts[2]; if (n && r.c < r.n) { const i = r.c++; r.a.iPos.setXYZW(i, x, h, z, 1); r.a.iCol.setXYZW(i, .8, .74, .6, Math.floor(R() * 3)); }
          return h;
        },
        end() { parts.forEach(p => { p.g.instanceCount = p.c; p.m.visible = p.c > 0; for (const k in p.a) p.a[k].needsUpdate = true; }); },
      };
    }
    const lod = LodSet(scene, 64); lod.parts.forEach(p => { p.m.renderOrder = -5; });

    /* ---- dust, sparks, bricks for the building moment ---- */
    const PN = 90, parts = []; for (let k = 0; k < PN; k++) parts.push({ life: 0 });
    const dust = (function () {
      const g = quadGeo(), a = new T.InstancedBufferAttribute(new Float32Array(PN * 4), 4), c = new T.InstancedBufferAttribute(new Float32Array(PN * 4), 4); g.setAttribute('off', a); g.setAttribute('col', c);
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: 'attribute vec4 off,col;varying vec2 u;varying vec4 c;varying float sd;void main(){u=position.xy;c=col;sd=off.x;vec4 mv=viewMatrix*vec4(off.xyz,1.);mv.xy+=position.xy*off.w;gl_Position=projectionMatrix*mv;}',
        fragmentShader: `varying vec2 u;varying vec4 c;varying float sd;${NOISE}void main(){float r=length(u);float a;if(c.a<0.){a=pow(max(1.-r,0.),3.);gl_FragColor=vec4(c.rgb*a*2.5,0.);return;}float n=fbm(u*1.7+sd*3.);a=smoothstep(1.,.25,r+n*.65-.22)*c.a;gl_FragColor=vec4(c.rgb*(.8+.35*(u.y*.5+n))*a,a);}` }));
      m.frustumCulled = false; m.renderOrder = 15; m.visible = false; NOREF(m); scene.add(m); m.userData = { a, c }; return m;
    })();
    const BN = 26, bricks = []; const brickMesh = new T.InstancedMesh(new T.BoxGeometry(.24, .11, .13), new T.MeshLambertMaterial({ color: '#b4553a' }), BN); brickMesh.frustumCulled = false; brickMesh.visible = false; scene.add(brickMesh);
    const rope = (function () { const b = new Builder(); b.cyl(.025, .025, 40, 0, 22.4, 0, '#2a2622', 5); b.box(.34, .3, .2, 0, 2.3, 0, '#d8a52e'); for (const [x, z] of [[-1.8, 1], [1.8, 1], [-1.8, -1], [1.8, -1]]) { const l = Math.hypot(1.8, 4.4); b.box(l, .035, .035, x / 2, .1, z * .5, '#2a2622', 0, 0, x < 0 ? Math.atan2(4.4, 1.8) : -Math.atan2(4.4, 1.8)); } const m = new T.Mesh(b.geo(), furnMat); m.visible = false; NOREF(m); scene.add(m); return m; })();
    function puff(x, y, z, vx, vy, vz, size, life, col, alpha) { let p = parts[0]; for (const q of parts) if (q.life <= 0) { p = q; break; } Object.assign(p, { x, y, z, vx, vy, vz, size, life, max: life, col, alpha }); }
    const dustCol = () => tmpC.copy(U.hs.value).multiplyScalar(.28).add(tmpC2.copy(U.sunC.value).multiplyScalar(.12)).add(tmpC2.setRGB(.17, .125, .08)).clone();
    function stepParticles(dt) {
      let any = false; const { a, c } = dust.userData;
      parts.forEach((p, k) => {
        if (p.life > 0) { any = true; p.life -= dt; const g = p.alpha < 0; p.vy += (g ? -3 : .15) * dt; const f = Math.exp(-(g ? .8 : 2.6) * dt); p.vx *= f; p.vz *= f; if (!g) p.vy *= f; p.x += p.vx * dt; p.y = Math.max(.1, p.y + p.vy * dt); p.z += p.vz * dt; }
        const u = p.life > 0 ? p.life / p.max : 0; a.setXYZW(k, p.x || 0, p.y || 0, p.z || 0, u > 0 ? p.size * (p.alpha < 0 ? 1 : 1.9 - .9 * u) : 0);
        if (u > 0) { if (p.alpha < 0) c.setXYZW(k, p.col.r * u, p.col.g * u, p.col.b * u, -1); else c.setXYZW(k, p.col.r, p.col.g, p.col.b, p.alpha * Math.min(1, u * 1.6)); }
      });
      dust.visible = any; if (any) a.needsUpdate = c.needsUpdate = true;
      if (bricks.length) {
        const e = new T.Euler(), q = new T.Quaternion(), s = new T.Vector3();
        for (let k = bricks.length - 1; k >= 0; k--) { const b = bricks[k]; b.life -= dt; if (b.life <= 0) { bricks.splice(k, 1); continue; } b.vy -= 13 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const fl = b.z < 3 ? .22 : .06; if (b.y < fl) { b.y = fl; b.vy = Math.abs(b.vy) > .8 ? -b.vy * .38 : 0; b.vx *= .6; b.vz *= .6; b.w *= .5; } b.r += b.w * dt; }
        bricks.forEach((b, k) => { s.setScalar(Math.min(1, b.life * 3)); brickMesh.setMatrixAt(k, M.compose(V.set(b.x, b.y, b.z), q.setFromEuler(e.set(b.r, b.r * .7, b.r * .3)), s)); }); brickMesh.count = bricks.length; brickMesh.instanceMatrix.needsUpdate = true;
      }
      brickMesh.visible = bricks.length > 0;
    }

    /* ---- real houses, virtualised ---- */
    const houses = new Map(); let lodDirty = true, lodKey = '';
    const sigOf = l => l.kind + '|' + l.label + '|' + (l.days || 0) + '|' + (l.today ? 1 : 0) + '|' + l.entries.map(e => e.id + e.type + e.sign + (e.props || []).join()).join('~');
    const heightOf = l => l && l.entries.length ? D.GROUND + (l.entries.length - 1) * D.FLOOR : 3;
    const lotHeight = i => { const l = lots[i]; if (!l) return 3; const h = houses.get(l.id); return h && h.house.height ? h.house.height : heightOf(l) + (l.entries.length ? 1.8 : 0); };
    function mountHouse(i, o) {
      const lot = lots[i]; let house = null; try { house = Pho.House.build(lot, o || {}); } catch (e) { if (!S.warned) { S.warned = 1; console.error('Pho.House.build', e); } }
      if (!house) return null;
      house.group.position.x = i * LOT; scene.add(house.group);
      const r = { id: lot.id, i, sig: sigOf(lot), house, lit: S.spot && !S.spot.has(lot.id) ? 0 : 1, night: -1, sentLit: -1 }; houses.set(lot.id, r); lodDirty = true; return r;
    }
    function dropHouse(id) { const r = houses.get(id); if (!r) return; scene.remove(r.house.group); try { r.house.dispose(); } catch (e) { } houses.delete(id); lodDirty = true; }
    function virtualise() {
      if (!Pho.House || !lots.length) return;
      const half = S.w / S.pxT / 2 / LOT + 1.4, c = (S.fly ? S.fly.x1 : S.x) / LOT;
      const a = Math.max(0, Math.floor(c - half)), b = Math.min(lots.length - 1, Math.ceil(c + half)); let best = -1, bd = 1e9;
      for (let i = a; i <= b; i++) if (!houses.has(lots[i].id) && lots[i].id !== S.hold) { const d = Math.abs(i - c - (S.vx > 2 ? .8 : S.vx < -2 ? -.8 : 0)); if (d < bd) { bd = d; best = i; } }
      if (best >= 0) mountHouse(best);
      if (houses.size > Math.max(14, (b - a) + 8)) { let far = null, fd = 0; houses.forEach(r => { const d = Math.abs(r.i - c); if (d > fd && !r.busy) { fd = d; far = r; } }); if (far && fd > half + 1) dropHouse(far.id); }
    }
    function fillLod() {
      const a = Math.max(0, Math.floor(S.x / LOT) - 26), b = Math.min(lots.length - 1, a + 54), key = a + ':' + b + ':' + S.spotN; if (!lodDirty && key === lodKey) return; lodKey = key; lodDirty = false;
      lod.begin(); let nb = 0; const ba = beams.userData.a;
      for (let i = a; i <= b; i++) { const l = lots[i], hit = S.spot && S.spot.has(l.id); if (!houses.has(l.id) && l.id !== S.hold && l.entries.length) lod.house(i * LOT, .12, 0, l, S.spot ? (hit ? 1.3 : 0) : 1); if (hit && nb < beams.userData.n) ba.setXYZW(nb++, i * LOT, 0, .9, 1); }
      lod.end(); if (S.spot) { beams.geometry.instanceCount = nb; ba.needsUpdate = true; }
    }
    function updateGlow() {
      const base = Math.round(S.x / LOT) - GN / 2; groundU.gBase.value = base;
      for (let k = 0; k < GN; k++) {
        const l = lots[base + k], o = k * 4; let r = 0, g = 0, b = 0;
        if (l && l.entries.length) { const h = houses.get(l.id), s = (h ? h.lit : S.spot ? +S.spot.has(l.id) : 1) * 105; for (let j = 0; j < Math.min(l.entries.length, 4); j++) { const c = palOf(l.entries[j].type).glow, w = (j ? .28 : 1) * s; r += c.r * w; g += c.g * w; b += c.b * w; } }
        glowData[o] = Math.min(255, r); glowData[o + 1] = Math.min(255, g); glowData[o + 2] = Math.min(255, b); glowData[o + 3] = 255;
      }
      glowTex.needsUpdate = true;
    }

    /* ---- life ---- */
    const LQ = () => S.q >= 2 ? 'high' : 'low';
    let life = null; const lifeRoot = new T.Group(); scene.add(lifeRoot);
    function startLife() { if (life || !Pho.Life) return; try { life = Pho.Life.create(T, lifeRoot, { quality: LQ(), perch }); } catch (e) { console.error('Pho.Life', e); life = { dead: true }; } }

    /* ---- post ---- */
    const RTT = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false };
    if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) RTT.type = T.UnsignedByteType;
    const rt = {}; const freeRT = () => { for (const k in rt) { rt[k].dispose(); delete rt[k]; } };
    const fs = new T.Mesh(new T.PlaneGeometry(2, 2), null), fsScene = new T.Scene(), fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); fs.frustumCulled = false; fsScene.add(fs);
    const pass = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + f, depthTest: false, depthWrite: false });
    const downM = pass({ t: { value: null }, d: { value: new T.Vector2() }, th: { value: .8 } }, 'uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(texture2D(t,u+o*d).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));c*=th>0.?smoothstep(th,th+.9,l):1.;gl_FragColor=vec4(c,1.);}');
    const blurM = pass({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.2;c+=(texture2D(t,u+d*1.4).rgb+texture2D(t,u-d*1.4).rgb)*.18;c+=(texture2D(t,u+d*3.3).rgb+texture2D(t,u-d*3.3).rgb)*.125;c+=(texture2D(t,u+d*5.4).rgb+texture2D(t,u-d*5.4).rgb)*.065;c+=(texture2D(t,u+d*8.).rgb+texture2D(t,u-d*8.).rgb)*.03;gl_FragColor=vec4(c,1.);}');
    const finU = { t: { value: null }, b1: { value: black }, b2: { value: black }, bloom: { value: 0 }, expo: { value: 1 }, night: U.night, dark: U.dark, veil: { value: 0 }, veilC: { value: new T.Color() }, time: U.time, asp: { value: 1 }, bot: { value: .15 } };
    const finM = pass(finU, `uniform sampler2D t,b1,b2;uniform float bloom,expo,night,dark,veil,time,asp,bot;uniform vec3 veilC;${NOISE}
      vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec3 c=texture2D(t,u).rgb;c+=(texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.75)*bloom;c*=expo;
        if(veil>.001){float n=fbm(vec2(u.x*2.4*asp+time*.15,u.y*2.4-time*.5));float k=smoothstep(1.-veil*1.35,1.35-veil*1.35,n*.75+.15);k=max(k,smoothstep(.6,1.,veil));c=mix(c,veilC*(.85+.35*n),k);}
        c=mix(film(c*.88),1.-exp(-c*1.45),.5);
        float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.04);
        c+=mix(vec3(-.002,.0,.006),vec3(-.006,-.004,.022),night)*(1.-l);c*=mix(vec3(1.),vec3(1.03,1.,.965),l);
        vec2 q=(u-.5)*vec2(min(asp,1.1),1.);float v=smoothstep(.92,.3,length(q));c*=mix(mix(.8,.62,night),1.,v);
        c*=mix(1.,smoothstep(-.12,bot*1.5+.02,u.y)*.5+.5,mix(.6,.85,night));
        c=pow(max(c,0.),vec3(1.));
        c+=(h21(gl_FragCoord.xy+fract(time)*61.)-.5)/200.;
        gl_FragColor=vec4(max(c,0.),1.);
        #include <colorspace_fragment>
      }`);
    const QUAL = [{ dpr: 1.15, mirror: 0, bloom: 0, ms: 2 }, { dpr: 1.5, mirror: .33, bloom: 1, ms: 2 }, { dpr: 2, mirror: .5, bloom: 1, ms: 4 }];
    function targets(w, h) { // in device pixels
      const Q = QUAL[S.q], W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h)), r = k => Math.max(1, Math.round(k)), key = W + 'x' + H + '@' + S.q; if (rt.main && S.rtKey === key) return; S.rtKey = key; freeRT();
      rt.main = new T.WebGLRenderTarget(W, H, Object.assign({}, RTT, { depthBuffer: true, samples: W * H > 1.6e6 ? 2 : Q.ms }));
      if (Q.mirror) rt.mirror = new T.WebGLRenderTarget(r(W * Q.mirror), r(H * Q.mirror), Object.assign({}, RTT, { depthBuffer: true }));
      if (Q.bloom) { const k = S.dpr > 1.3 ? 4 : 3; rt.a = new T.WebGLRenderTarget(r(W / k), r(H / k), RTT); rt.a2 = rt.a.clone(); rt.b = new T.WebGLRenderTarget(r(W / k / 3), r(H / k / 3), RTT); rt.b2 = rt.b.clone(); }
      groundU.tRefl.value = Q.mirror ? rt.mirror.texture : black; groundU.mirror.value = Q.mirror ? 1 : 0;
    }
    function fsPass(m, to) { fs.material = m; renderer.setRenderTarget(to); renderer.render(fsScene, fsCam); }

    /* ---- camera framing ---- */
    const portrait = () => S.w < S.h * .8, fovFor = () => portrait() ? 36 : 30;
    const roadPx = () => clamp(S.h * .085, 40, 84);
    function framing(x) { // pixels per metre so that the hero fits between the insets
      const avail = Math.max(120, S.h - S.insets.top - S.insets.bottom - roadPx()), top = Math.max(0, lots.length - 1);
      const f = clamp(x / LOT, 0, top), i0 = Math.floor(f), h = lerp(lotHeight(i0), lotHeight(Math.min(i0 + 1, top)), ss(.2, .8, f - i0));
      const wide = portrait() ? S.w / (2.7 * LOT) : S.w / (4.6 * LOT);
      return clamp(Math.min(avail / (h + 1.1), wide, avail / 10.4), 6, 90);
    }
    function placeCamera() {
      const H = S.h, tan = Math.tan(cam.fov * Math.PI / 360), k = 1 - Math.pow(1 - S.lift, 2);
      const dist = H / (S.px * 2 * tan) * (1 + k * .55), breath = reduce ? 0 : 1;
      const camY = 4.6 + clamp(26 / S.px, 0, 1.6) + k * 34, yaw = .17 + clamp(S.lean, -1, 1) * .1 + Math.sin(S.t * .23) * .006 * breath, pitch = -k * .37 + Math.sin(S.t * .31) * .0025 * breath;
      const sx = S.shake * Math.sin(S.t * 61) * .16, sy = S.shake * Math.sin(S.t * 73 + 1) * .2;
      cam.position.set(S.x + Math.sin(yaw) * dist + sx, camY + sy, Math.cos(yaw) * dist); cam.rotation.set(pitch, yaw, -S.lean * .012);
      cam.near = Math.max(1, dist * .25); cam.far = 700; cam.aspect = S.w / S.h;
      const base = H - S.insets.bottom - roadPx();                       // screen y of the facade foot
      const shift = lerp(base - (H / 2 + camY * S.px), 0, k);             // lens shift keeps the verticals upright
      cam.setViewOffset(S.w, H, 0, -shift, S.w, H); cam.updateMatrixWorld();
      U.fogN.value = scene.fog.near = dist + lerp(16, 2, Math.max(S.rain, sky.mist * .6)); U.fogF.value = scene.fog.far = dist + lerp(210, 110, S.rain); U.focus.value = S.x; clear.clearK.value = clamp(1 - S.lift * 8, 0, 1);
    }
    function renderMirror() {
      const e = cam.matrixWorld.elements; // reflect the camera in y = 0
      mcam.position.set(cam.position.x, -cam.position.y, cam.position.z);
      const f = V.set(-e[8], e[9], -e[10]); mcam.up.set(-e[4], e[5], -e[6]); mcam.lookAt(V2.copy(mcam.position).add(f)); mcam.updateMatrixWorld();
      mcam.projectionMatrix.copy(cam.projectionMatrix); const pe = mcam.projectionMatrix.elements; pe[9] *= -1; // upright mirrored view: the lens shift flips
      mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();
      groundU.reflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
      lifeRoot.visible = S.q >= 2; const far = skylineMeshes.map(m => m.visible); if (S.q < 2) skylineMeshes[2].visible = false;
      groundU.tRefl.value = black; renderer.setRenderTarget(rt.mirror); renderer.clear(); renderer.render(scene, mcam); groundU.tRefl.value = rt.mirror.texture;
      lifeRoot.visible = true; skylineMeshes.forEach((m, i) => { m.visible = far[i]; });
    }

    /* ================================================================ overview: the city of months */
    const CITY = { cols: 1, rowP: 17.5, lab: 21, cw: 11 * LOT + 17, spots: [], mid: 0, x: 0, z: 0, d: 160, dT: 0, fit: 160, vx: 0, vz: 0, minZ: 0, maxZ: 0, tilt: 0 };
    CITY.cd = CITY.rowP * 3 + CITY.lab;
    const cityFog = { fogN: { value: 200 }, fogF: { value: 700 }, fogC: { value: new T.Color() } };
    let cityLod = null, cityCap = 0, cityLabels = null, cityDirty = true;
    const cityGroundMat = new T.ShaderMaterial({
      uniforms: Object.assign(uni('time', 'night', 'dark', 'wet', 'fogC', 'sunC', 'sunD', 'hs', 'hg', 'hor', 'mid', 'lamp', 'rain'), cityFog, { cell: { value: new T.Vector4() }, lake: { value: new T.Vector4() }, org: { value: new T.Vector2() }, cnt: { value: new T.Vector2() } }),
      vertexShader: 'varying vec3 w;varying float f;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 mv=viewMatrix*p;f=-mv.z;gl_Position=projectionMatrix*mv;}',
      fragmentShader: `varying vec3 w;varying float f;uniform float time,night,dark,wet,fogN,fogF,lamp,rain;uniform vec3 fogC,sunC,sunD,hs,hg,hor,mid;uniform vec4 cell,lake;uniform vec2 org,cnt;${NOISE}
        void main(){vec2 q=w.xz-org;vec2 id=floor(q/cell.xy);vec2 c=q-id*cell.xy;                         // c.y grows towards the camera
          float inC=step(0.,id.x)*step(id.x,cnt.x-1.)*step(-cnt.y,id.y)*step(id.y,-1.);
          float n=fbm(w.xz*.09),n2=vn(w.xz*.9);
          vec3 grass=mix(vec3(.13,.19,.1),vec3(.2,.25,.12),n)*(.75+.5*n2);
          float mx=(cell.x-${(11 * LOT).toFixed(1)})*.5;float inx=smoothstep(mx-4.,mx-3.6,c.x)*smoothstep(cell.x-mx+4.,cell.x-mx+3.6,c.x);
          float edge=min(c.x,cell.x-c.x);
          float ry=c.y;float r=mod(ry,cell.z);float inRows=step(ry,cell.z*3.);
          float st=mix(1.,smoothstep(12.9,13.1,r),inRows);                                               // street in front of every row
          float road=st;vec3 al=mix(mix(vec3(.4,.34,.29),vec3(.46,.4,.33),n2)*(.8+.4*step(.5,fract(w.x*.6))*step(.5,fract(w.z*.6))),vec3(.2,.2,.22)*(.8+.4*n),road);
          float walk=mix(1.,smoothstep(8.6,8.9,r)*smoothstep(13.1,12.9,r),inRows);
          al=mix(mix(grass,al,max(road,walk)),vec3(.2,.2,.22)*(.8+.4*n),smoothstep(3.4,3.2,edge));
          float av=smoothstep(3.4,3.2,edge);
          float lane=mix(smoothstep(.16,.1,abs(r-15.4)),smoothstep(.16,.1,abs(ry-(cell.z*3.+cell.w*.72))),1.-inRows)*step(.45,fract(w.x/4.));al=mix(al,vec3(.6,.57,.45),lane*road*.5*(1.-av));
          vec2 og=abs(fract(w.xz/vec2(23.,31.)+n*.06)-.5);float ost=max(smoothstep(.36,.42,og.x),smoothstep(.38,.44,og.y));vec3 town=mix(vec3(.2,.19,.18)*(.7+.6*n2),vec3(.17,.17,.19),ost);
          al=mix(town,al,inC);
          float lx=mod(w.x-org.x,11.)-5.5;float lz=mix(ry-(cell.z*3.+2.),r-13.,inRows);
          float pool=exp(-(lx*lx+lz*lz)*.1)*inC*max(road,walk);float spill=inRows*exp(-max(r-8.8,0.)*.3)*step(8.6,r)*inx*inC;
          float av2=exp(-pow(edge-1.,2.)*.14-pow(mod(w.z,14.)-7.,2.)*.1)*inC;float op=ost*(1.-inC)*smoothstep(.45,.75,vn(w.xz*.13+5.));
          vec3 L=mix(hg,hs,.95)+sunC*max(sunD.y,0.);
          float wtr=smoothstep(.0,3.,abs(w.x-(org.x+cell.x*cnt.x+46.+sin(w.z*.011)*22.))-22.);             // the river on the right
          vec3 c3=al*(L*.33*(1.-dark*.7)+vec3(1.,.55,.22)*(pool+av2*.8+op*.5)*lamp*1.5*(1.-dark)+vec3(1.,.66,.34)*spill*night*.55*(1.-dark));
          c3+=vec3(1.,.55,.22)*pool*road*wet*lamp*.14*(1.-dark);
          float lk=length((w.xz-lake.xy)/lake.zw+(n-.5)*.06);float shore=smoothstep(1.06,1.03,lk);c3=mix(c3,vec3(.5,.45,.38)*(L*.3*(1.-dark*.7)+vec3(1.,.55,.22)*lamp*.5*(1.-dark)*(.4+.6*smoothstep(.6,1.,sin(atan(w.z-lake.y,w.x-lake.x)*40.)))),shore*step(1.,lk));
          float wv=vn(vec2(w.x*.35,w.z*1.7+time*.5))*.6+vn(vec2(w.x*.9+7.,w.z*4.-time*.7))*.4;
          vec3 riv=mix(hor,mid,.35+.5*wv)*(.62-.2*night)*(1.-dark*.7);float toShore=(1.-lk)*lake.w;
          riv+=vec3(1.,.58,.25)*lamp*(1.-dark)*exp(-max(toShore,0.)*.09)*smoothstep(.35,.9,wv)*(.3+.7*pow(.5+.5*sin(w.x*.571+wv*1.2),4.))*step(lk,1.)*1.1;
          riv*=mix(vec3(1.),vec3(.62,.8,1.15),night*.8);c3=mix(riv,c3,min(wtr,smoothstep(.985,1.,lk)));
          float fg=clamp((f-fogN)/(fogF-fogN),0.,1.);gl_FragColor=vec4(mix(c3,fogC*(1.-dark*.7),fg*fg*(3.-2.*fg)),1.);}`,
    });
    const cityGround = new T.Mesh(new T.PlaneGeometry(5200, 9000), cityGroundMat); cityGround.rotation.x = -Math.PI / 2; city.add(cityGround);
    const TREES = 3000, DOTS = 4200;
    const cityTrees = (function () {
      const b = new Builder(), R = Pho.rng('cay-nho'); for (let k = 0; k < 5; k++) b.ball(1 + R() * .5, (R() - .5) * 1.8, 2.6 + R() * 1.6, (R() - .5) * 1.8, C('#54783a').offsetHSL((R() - .5) * .04, 0, (R() - .5) * .08), 1.1, .85, 0); b.cyl(.2, .14, 2.4, 0, 1.2, 0, '#5b4836', 5);
      const m = new T.InstancedMesh(b.geo(), new T.ShaderMaterial({ uniforms: Object.assign(uni('hs', 'hg', 'sunC', 'sunD', 'fogC', 'dark', 'lamp'), cityFog), vertexColors: true,
        vertexShader: 'varying vec3 c,n;varying float f,y;void main(){c=color;n=normal;y=position.y;vec4 mv=viewMatrix*instanceMatrix*vec4(position,1.);f=-mv.z;gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'varying vec3 c,n;varying float f,y;uniform vec3 hs,hg,sunC,sunD,fogC;uniform float fogN,fogF,dark,lamp;void main(){vec3 k=normalize(n);vec3 o=c*(mix(hg,hs,k.y*.5+.5)+sunC*max(dot(k,sunD),0.))*.33*(.65+.12*y)*(1.-dark*.7)+c*vec3(1.,.5,.2)*lamp*.35*max(-k.y+.3,0.)*(1.-dark);float g=clamp((f-fogN)/(fogF-fogN),0.,1.);gl_FragColor=vec4(mix(o,fogC*(1.-dark*.7),g),1.);}' }), TREES);
      m.frustumCulled = false; m.count = 0; city.add(m); return m;
    })();
    // the rest of Hanoi around it: anonymous dark blocks with a few lights on
    const OUTN = 3000, outskirts = (function () {
      const g = new T.InstancedBufferGeometry(), bx = new T.BoxGeometry(1, 1, 1); bx.translate(0, .5, 0); g.index = bx.index; g.setAttribute('position', bx.attributes.position); g.setAttribute('normal', bx.attributes.normal);
      const a = new T.InstancedBufferAttribute(new Float32Array(OUTN * 4), 4), c = new T.InstancedBufferAttribute(new Float32Array(OUTN * 4), 4); g.setAttribute('iB', a); g.setAttribute('iC', c); g.instanceCount = 0;
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: Object.assign(uni('hs', 'hg', 'sunC', 'sunD', 'fogC', 'dark', 'night'), cityFog),
        vertexShader: 'attribute vec4 iB,iC;varying vec3 vC,vN,vP;varying float f,sd;void main(){vN=normal;vC=iC.rgb;sd=iC.w;vec3 p=position*vec3(iB.z,iB.w,iB.z*(.8+sd*.6));vP=p;p.xz+=iB.xy;vec4 mv=viewMatrix*vec4(p,1.);f=-mv.z;gl_Position=projectionMatrix*mv;}',
        fragmentShader: `varying vec3 vC,vN,vP;varying float f,sd;uniform vec3 hs,hg,sunC,sunD,fogC;uniform float fogN,fogF,dark,night;${NOISE}void main(){vec3 L=mix(hg,hs,vN.y*.5+.5)+sunC*max(dot(vN,sunD),0.);vec3 c=vC*L*.3*(1.-dark*.72)*(vN.y>.5?1.:.62+.03*vP.y);if(vN.y<.5){vec2 q=vec2(vN.z>.5?vP.x:vP.z,vP.y)/vec2(2.2,3.2);vec2 id=floor(q),g=fract(q);float w=max(fwidth(q.x),fwidth(q.y));float k=smoothstep(.22,.3,g.x)*smoothstep(.8,.7,g.x)*smoothstep(.25,.35,g.y)*smoothstep(.8,.7,g.y);float r=h21(id+floor(sd*97.));k=mix(k,.25,smoothstep(.35,1.,w));c+=mix(vec3(1.,.62,.28),vec3(.75,.85,1.),step(.8,fract(r*17.)))*k*step(r,.33)*night*(1.-dark)*.7;}float g=clamp((f-fogN)/(fogF-fogN),0.,1.);gl_FragColor=vec4(mix(c,fogC*(1.-dark*.7),g*g*(3.-2.*g)),1.);}` }));
      m.frustumCulled = false; m.userData = { a, c }; city.add(m); return m;
    })();
    // a small three-storey tower on an islet in the lake
    const tower = (function () {
      const b = new Builder(), w = '#b9ab8c', d = '#4a443c', t = '#6b5a4a'; b.cyl(7.4, 5.8, .8, 0, .2, 0, '#5d6b42', 12); b.box(6.4, .5, 4.6, 0, .8, 0, '#8f8672');
      let y = 1; for (const [x, z, h, n] of [[5.4, 3.6, 3, 3], [4.2, 2.9, 2.5, 3], [2.9, 2.2, 2.2, 1]]) { b.box(x, h, z, 0, y + h / 2, 0, w); for (let k = 0; k < n; k++) { const px = (k - (n - 1) / 2) * x / n; b.box(x / n * .5, h * .55, .1, px, y + h * .4, z / 2 + .02, d); } y += h; b.box(x + .7, .25, z + .7, 0, y, 0, t); } const g = new T.CylinderGeometry(.2, 1, 1, 4, 1); g.rotateY(Math.PI / 4); b.add(g, t, new T.Matrix4().makeScale(2.5, 1.5, 2).setPosition(0, y + .8, 0)); for (let k = 0; k < 9; k++) b.ball(.9 + (k % 3) * .25, Math.cos(k * .7) * 5.2, 1.4, Math.sin(k * .7) * 4.4, '#4d6b36', 1.1, .8, 0);
      const m = new T.InstancedMesh(b.geo(), cityTrees.material, 1); m.frustumCulled = false; city.add(m); return m;
    })();
    // lamps and tiny traffic of the city: additive points
    const cityDots = (function () {
      const g = quadGeo(), a = new T.InstancedBufferAttribute(new Float32Array(DOTS * 4), 4), v = new T.InstancedBufferAttribute(new Float32Array(DOTS * 3), 3); g.setAttribute('off', a); g.setAttribute('mv3', v); g.instanceCount = 0;
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: Object.assign(uni('time', 'lamp', 'dark'), cityFog), transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec4 off;attribute vec3 mv3;uniform float time,fogN,fogF;varying vec2 u;varying vec3 c;varying float k;void main(){u=position.xy;vec3 p=off.xyz;float s=off.w;if(mv3.x!=0.){float L=mv3.y;p.x+=mod(mv3.z+time*mv3.x,L)-L*.5;}c=mv3.x==0.?vec3(1.,.58,.25):mv3.x>0.?vec3(1.,.9,.7):vec3(1.,.13,.06);vec4 m=viewMatrix*vec4(p,1.);float f=-m.z;k=1.-clamp((f-fogN)/(fogF-fogN),0.,1.);m.xy+=position.xy*s*(1.+f*.0022);m.z+=.8;gl_Position=projectionMatrix*m;}',
        fragmentShader: 'uniform float lamp,dark;varying vec2 u;varying vec3 c;varying float k;void main(){float r=max(1.-length(u),0.);gl_FragColor=vec4(c*(pow(r,2.5)*.5+pow(r,9.)*1.8)*lamp*k*(1.-dark*.92),1.);}' }));
      m.frustumCulled = false; m.renderOrder = 6; m.userData = { a, v }; city.add(m); return m;
    })();
    function buildCity() {
      if (!cityDirty) return; cityDirty = false;
      const port = portrait(), months = []; let cur = null; lots.forEach((l, i) => { const k = l.day.slice(0, 7); if (!cur || cur.k !== k) months.push(cur = { k, a: [] }); cur.a.push(i); });
      const cols = port ? 1 : Math.min(3, Math.max(1, months.length)), rows = Math.max(1, Math.ceil(months.length / cols)); CITY.cols = cols; CITY.rows = rows;
      if (!cityLod || cityCap < lots.length) { if (cityLod) cityLod.parts.forEach(p => { city.remove(p.m); p.g.dispose(); p.m.material.dispose(); }); cityCap = Math.max(200, Math.ceil(lots.length * 1.25)); cityLod = LodSet(city, cityCap, cityFog); }
      const ox = -cols * CITY.cw / 2, gu = cityGroundMat.uniforms; gu.cell.value.set(CITY.cw, CITY.cd, CITY.rowP, CITY.lab); gu.org.value.set(ox, 0); gu.cnt.value.set(cols, rows);
      CITY.spots = new Array(lots.length); const trees = [], dots = [], R = Pho.rng('thanh-pho'), ba = cityBeams.userData.a; cityLod.begin(); let nb = 0;
      months.forEach((m, k) => {
        const kk = k + (rows * cols - months.length), col = kk % cols, row = rows - 1 - Math.floor(kk / cols), x0 = ox + col * CITY.cw + (CITY.cw - 11 * LOT) / 2, zTop = -(row + 1) * CITY.cd; // the newest month ends at z = 0
        const facade = r => zTop + CITY.rowP * r + 8.7, taken = new Set(); m.x = ox + (col + .5) * CITY.cw; m.z = zTop + CITY.rowP * 3 + CITY.lab * .26;
        m.a.forEach(i => {
          const l = lots[i], day = +l.day.slice(8, 10) - 1, r = Math.min(2, Math.floor(day / 10)), c = day - r * 10, x = x0 + (c + .5) * LOT, z = facade(r), hit = S.spot && S.spot.has(l.id); taken.add(r * 20 + c);
          const h = l.entries.length ? cityLod.house(x, 0, z, l, S.spot ? (hit ? 1.5 : 0) : 1) : 0; CITY.spots[i] = { x, z, h: Math.max(3, h), front: zTop + CITY.cd }; if (!l.entries.length) trees.push([x, z - 4, .8 + R() * .3]); if (hit && nb < cityBeams.userData.n) ba.setXYZW(nb++, x, 0, z + .4, 1.5);
        });
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 11; c++) if (!taken.has(r * 20 + c)) { const n = 1 + Math.floor(R() * 2.4); for (let j = 0; j < n; j++) trees.push([x0 + (c + .2 + R() * .6) * LOT, facade(r) - 1.5 - R() * 6, .6 + R() * .5]); }
          for (let c = 0; c <= 5; c++) dots.push([ox + col * CITY.cw + 5.5 + c * 11, 2.6, facade(r) + 4.3, 1.5, 0, 0, 0]);
          for (let c = 0; c < 4; c++) { const d = R() < .5 ? 1 : -1; dots.push([m.x, .6, facade(r) + (d > 0 ? 7.6 : 5.6), .62, d * (4 + R() * 5), CITY.cw - 8, R() * 100]); }
          for (const c of [0, 11]) if (R() < .8) trees.push([x0 + (c ? 11 * LOT + 2.2 : -2.2), facade(r) - 2 - R() * 5, .8 + R() * .4]);
        }
        for (let c = 0; c < 5; c++) { const d = R() < .5 ? 1 : -1; dots.push([m.x, .6, zTop + CITY.cd - (d > 0 ? 2.6 : 5.4), .7, d * (6 + R() * 7), CITY.cw - 6, R() * 100]); }
      });
      let x0m = 1e9, x1m = -1e9; CITY.spots.forEach(p => { x0m = Math.min(x0m, p.x); x1m = Math.max(x1m, p.x); }); const few = months.length <= 2 || months.length <= cols, mid = few && lots.length ? (x0m + x1m) / 2 : 0, need = few ? Math.max(20, x1m - x0m + LOT + (port ? 7 : 26)) : cols * CITY.cw - (port ? 7 : 14);
      CITY.mid = mid; CITY.fit = clamp(need / (2 * Math.tan(ccam.fov * Math.PI / 360) * (S.w / S.h)) * (port ? 1.12 : 1), port ? 58 : 74, 460);
      cityLod.end(); cityBeams.geometry.instanceCount = nb; ba.needsUpdate = true; cityBeams.visible = nb > 0;
      const hw = cols * CITY.cw / 2, back = rows * CITY.cd, lake = gu.lake.value.set(0, 61, hw + 34, 54), rivAt = z => hw + 46 + Math.sin(z * .011) * 22;
      for (let k = 0; k < 90; k++) { const an = Math.PI * (1 + (R() < .75 ? R() : 1 + R())), q = 1.05 + R() * .05; const x = lake.x + Math.cos(an) * lake.z * q, z = lake.y + Math.sin(an) * lake.w * q; if (z > 11 || Math.abs(x) > hw - 6) trees.push([x, z, .8 + R() * .7]); }
      for (let k = 0; k < 190; k++) trees.push([(R() < .5 ? -1 : 1) * (hw + 2 + R() * 9), 6 - R() * (back + 30), .8 + R() * .7]);
      tower.setMatrixAt(0, M.makeTranslation(port ? 9 : 26, 0, 23)); tower.instanceMatrix.needsUpdate = true; for (const [x, y] of [[-3, 3], [0, 3], [3, 3], [0, 6.2]]) dots.push([(port ? 9 : 26) + x, y, 25.6, 1.9, 0, 0, 0]);
      const oa = outskirts.userData.a, oc = outskirts.userData.c, cols5 = ['#8f8676', '#7c8488', '#9a8468', '#8c5a48', '#80887a', '#a09684'].map(h => C(h).offsetHSL(0, -.09, .02)); let no = 0;
      for (let tries = 0; tries < 14000 && no < OUTN; tries++) { const z = 130 - Math.pow(R(), 1.35) * (back + 900), x = (R() < .5 ? -1 : 1) * (z < -back - 8 ? R() * (hw + 330) : hw + 12 + (port ? 300 : 480) * Math.pow(R(), 1.35)), w = 6 + R() * 9; if (Math.abs(x) < hw + 13 + w / 2 && z > -back - 8 || Math.abs(x - rivAt(z)) < 24 + w || Math.hypot((x - lake.x) / (lake.z + 14), (z - lake.y) / (lake.w + 14)) < 1 || z > 40) continue;
        const far = -z > back + 60 || Math.abs(x) > hw + 130, h = 5 + R() * 9 + (R() < .12 ? 10 + R() * (far ? 46 : 14) : 0), c = cols5[Math.floor(R() * 6)]; oa.setXYZW(no, x, z, w, h); oc.setXYZW(no++, c.r, c.g, c.b, R()); }
      outskirts.geometry.instanceCount = no; oa.needsUpdate = oc.needsUpdate = true;
      const mt = cityTrees, q = new T.Quaternion(), e = new T.Euler(); mt.count = Math.min(TREES, trees.length); for (let k = 0; k < mt.count; k++) { const t = trees[k]; mt.setMatrixAt(k, M.compose(V.set(t[0], 0, t[1]), q.setFromEuler(e.set(0, k * 1.3, 0)), V2.setScalar(t[2]))); } mt.instanceMatrix.needsUpdate = true;
      const { a, v } = cityDots.userData, nd = Math.min(DOTS, dots.length); for (let k = 0; k < nd; k++) { const d = dots[k]; a.setXYZW(k, d[0], d[1], d[2], d[3]); v.setXYZ(k, d[4], d[5], d[6]); } a.needsUpdate = v.needsUpdate = true; cityDots.geometry.instanceCount = nd;
      // month names: one atlas, painted on the avenue
      if (cityLabels) { city.remove(cityLabels); cityLabels.geometry.dispose(); cityLabels.material.uniforms.map.value.dispose(); cityLabels.material.dispose(); }
      const n = months.length, ac = n > 24 ? 2 : 1, ar = Math.max(1, Math.ceil(n / ac)), ch = Math.min(96, Math.floor(2048 / ar)), cwid = ac === 2 ? 512 : 768;
      const cc = canvas(cwid * ac, ch * ar, g => { g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `800 ${Math.floor(ch * .72)}px ${FONT}`; months.forEach((m, k) => { const [y, mo] = m.k.split('-'); g.fillText('Tháng ' + (+mo) + ', ' + y, (k % ac) * cwid + 8, (Math.floor(k / ac) + .52) * ch, cwid - 16); }); });
      const g = new T.BufferGeometry(), p = [], uv = [], ix = [], hh = few ? clamp(CITY.fit * .036, 2, 5.4) : 6.4, ww = hh * cwid / ch;
      months.forEach((m, k) => { const u0 = (k % ac) / ac, u1 = u0 + 1 / ac, v1 = 1 - Math.floor(k / ac) / ar, v0 = v1 - 1 / ar, x0 = few ? Math.max(m.x - 11 * LOT / 2, mid - need / 2 + 1.5) : m.x - 11 * LOT / 2, z = m.z + hh * .75 - (few ? 6.5 : 0); p.push(x0, .1, z, x0 + ww, .1, z, x0 + ww, .1 + hh * .62, z - hh * .8, x0, .1 + hh * .62, z - hh * .8); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
      cityLabels = new T.Mesh(g, new T.ShaderMaterial({ uniforms: Object.assign({ map: { value: tex(cc) } }, cityFog), transparent: true, depthWrite: false, depthTest: false,   // never hidden by roofs or trees, melts away with distance
        vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec4 mv=viewMatrix*vec4(position,1.);f=-mv.z;gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform sampler2D map;uniform float fogN;varying vec2 u;varying float f;void main(){float a=texture2D(map,u).a*(1.-smoothstep(fogN*.75,fogN*1.35,f));gl_FragColor=vec4(1.,.76,.42,a);}' })); cityLabels.renderOrder = 12; cityLabels.frustumCulled = false; city.add(cityLabels);
      CITY.minZ = -rows * CITY.cd + 20; CITY.maxZ = -8; CITY.dT = clamp(CITY.dT || CITY.fit, CITY.fit * .4, CITY.fit * 1.25);
    }
    function placeCity() {
      const d = CITY.d, pitch = lerp(.56, .43, ss(60, 200, d)) + CITY.tilt; ccam.aspect = S.w / S.h; ccam.position.set(CITY.x + (reduce ? 0 : Math.sin(S.t * .17) * .8), Math.sin(pitch) * d, CITY.z + Math.cos(pitch) * d); ccam.rotation.set(-pitch, 0, 0);
      ccam.setViewOffset(S.w, S.h, 0, -S.h * .17 * (1 - CITY.tilt * 3), S.w, S.h); ccam.updateMatrixWorld(); cityFog.fogN.value = d * 1.2 + 60; cityFog.fogF.value = d * 2.2 + 620;
    }

    /* ================================================================ frame */
    const clockHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
    let weatherAt = 0, tetT = 0, rainT = 0, sunnyT = 0, hourNow = null; const nsky = {};
    function environment(dt, snap) {
      const hr = S.hour === null ? clockHour() : S.hour; let d = hr - (hourNow === null ? hr : hourNow); if (d > 12) d -= 24; if (d < -12) d += 24; hourNow = hourNow === null || snap ? hr : mod(hourNow + d * (1 - Math.exp(-2.6 * dt)), 24);
      skyAt(hourNow, sky);
      if ((weatherAt -= dt) <= 0 || snap) {
        weatherAt = .12; let s = 0, w = 0; const c = S.x / LOT; for (let i = Math.max(0, Math.floor(c - 4)); i <= Math.min(lots.length - 1, c + 4); i++) { const g = Math.exp(-(i - c) * (i - c) / 3.2) * (moods[i] === null ? .35 : 1); s += (moods[i] || 0) * g; w += g; }
        const m = w ? s / w : 0; rainT = ss(-.42, -.95, m); sunnyT = ss(.6, 1.15, m); const md = lots[S.focus] ? lots[S.focus].day.slice(5) : ''; tetT = S.tet !== undefined ? S.tet : md >= '01-20' && md <= '02-20' ? 1 : 0;
      }
      if (S.mode === 'city') rainT = sunnyT = 0;   // over the whole city the weather is nobody's mood
      if (S.rainForce !== null) { rainT = S.rainForce; if (rainT > .3) sunnyT = 0; }
      const k = snap ? 1 : 1 - Math.exp(-1.7 * dt); S.rain = lerp(S.rain, S.dark > .5 ? rainT * .35 : rainT, k); S.sunny = lerp(S.sunny, sunnyT, k); U.tet.value = lerp(U.tet.value, tetT, k); if (S.rain < .004) S.rain = 0;
      const r = S.rain; S.dark = snap ? S.darkT : clamp(S.dark + Math.sign(S.darkT - S.dark) * dt / .7, Math.min(S.dark, S.darkT), Math.max(S.dark, S.darkT));
      const dk = ss(0, 1, S.dark); S.night = clamp(Math.max(lerp(sky.night, 1, dk), r * .55), 0, 1);
      if (S.dark > 0) { skyAt(21.5, nsky); KEY_COL.forEach(c => sky[c].lerp(nsky[c], dk)); KEY_NUM.forEach(c => { sky[c] = lerp(sky[c], nsky[c], dk); }); }
      sky.fog.lerp(tmpC.setRGB(.36, .4, .45).lerp(tmpC2.setRGB(.06, .065, .12), sky.night), r * .8);
      sky.hor.lerp(tmpC, r * .55); sky.mid.lerp(tmpC, r * .4); const fair = S.sunny * (1 - sky.night); if (fair > .01) { sky.zen.lerp(tmpC.setRGB(.13, .34, .68), fair * .7); sky.mid.lerp(tmpC.setRGB(.42, .62, .8), fair * .5); sky.fog.lerp(tmpC.setRGB(.66, .72, .74), fair * .45); sky.exp *= 1 + fair * .1; }
      U.fogC.value.copy(sky.fog); scene.fog.color.copy(sky.fog).multiplyScalar(1 - dk * .7);
      const warm = S.sunny * (1 - sky.night), sI = sky.si * (1 - r * .8) * (1 + warm * .18), hI = sky.hi * (1 - r * .16); U.sunC.value.copy(sky.sun).lerp(tmpC.setRGB(1, .8, .52), warm * .3).multiplyScalar(sI); U.hs.value.copy(sky.hs).multiplyScalar(hI); U.hg.value.copy(sky.hg).multiplyScalar(hI);
      const a = (hourNow - 12) / 6.4, el = Math.cos(clamp(a, -1, 1) * 1.35); if (sky.night > .8) U.sunD.value.set(.45, .75, .6); else U.sunD.value.set(-a * 1.05 - .18, Math.max(.18, el), .72); U.sunD.value.normalize();
      const lights = 1 - dk * .74; hemi.color.copy(U.hs.value); hemi.groundColor.copy(U.hg.value); hemi.intensity = lights; sun.color.copy(U.sunC.value); sun.intensity = lights; V.copy(U.sunD.value).multiplyScalar(40); sun.position.set(S.x + V.x, V.y, V.z); sun.target.position.set(S.x, 0, 0); sun.target.updateMatrixWorld();
      U.night.value = S.night; U.rain.value = r; U.dark.value = dk; U.sunny.value = S.sunny * (1 - U.tet.value); U.glow.value = sky.glow; U.mist.value = sky.mist; U.camX.value = S.x; U.wet.value = clamp(Math.max(r, .1 + S.night * .52), 0, 1); U.lit.value = 1 - dk * .96; U.lamp.value = ss(.35, .75, S.night) * (1 - dk);
      const s = Math.round((S.x - spanX(0, 2)) / SPAN); lampL.forEach((l, i) => { const o = i ? (S.x > spanX(s, 2) ? 1 : -1) : 0; l.position.set(spanX(s + o, 2), 4.9, 3.9); l.intensity = U.lamp.value * 10; });
      if (dk > .01 && S.spot && lots[S.focus] && S.spot.has(lots[S.focus].id)) { lampL[0].position.set(S.focus * LOT, 5, 4.5); lampL[0].intensity = dk * 26; }
      finU.expo.value = sky.exp; finU.bloom.value = QUAL[S.q].bloom ? lerp(.2, .72, S.night) : 0; downM.uniforms.th.value = lerp(1.15, .82, S.night);
      finU.veilC.value.copy(sky.fog).lerp(sky.hor, .22).multiplyScalar(1 - dk * .55);
      rainMesh.visible = r > .01; petalMesh.visible = U.sunny.value > .02 || U.tet.value > .02 && r < .5; beams.visible = dk > .01 && beams.geometry.instanceCount > 0; halos.visible = U.lamp.value > .01;
    }

    function startFly(i, o) {
      const x1 = i * LOT, d = x1 - S.x, ad = Math.abs(d); S.snapTo = null; S.vx = 0;
      if (ad < .02 && S.lift < .02) { S.fly = null; S.x = x1; S.snapTo = i; return; }
      let ms = o.ms || (ad < LOT * 1.6 ? 520 : ad < 40 ? 900 : ad < 160 ? 1350 : 1900); if (reduce) ms = Math.min(ms, 320);
      S.fly = { t: 0, ms: ms / 1000, x0: S.x, x1, skip: ad > 300, L: 150, sgn: Math.sign(d), lift: reduce || ad < LOT * 3.2 ? 0 : clamp(ad / 90, .12, .82), lift0: S.lift, res: o.res };
    }
    function stepFly(dt) {
      const f = S.fly; f.t += dt; const u = clamp(f.t / f.ms, 0, 1), e = easeIO(u), was = S.x;
      if (!f.skip) S.x = lerp(f.x0, f.x1, e); else S.x = u < .5 ? f.x0 + f.sgn * f.L * e : f.x1 - f.sgn * f.L * (1 - e);   // the far middle is skipped inside a cloud
      S.vx = 0; S.lean = damp(S.lean, f.skip && Math.abs(S.x - was) > 60 ? S.lean : clamp((S.x - was) / Math.max(dt, .001) / 60, -1, 1), 6, dt);
      S.lift = Math.max(f.lift0 * (1 - easeO(u)), f.lift * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(u * 1.04, 0, 1))), 1.15));
      S.veil = f.skip ? Math.max(0, 1 - Math.abs(u - .5) * 6.5) * .97 : reduce && Math.abs(f.x1 - f.x0) > 30 ? Math.sin(Math.PI * u) : 0;
      if (u >= 1) { S.fly = null; S.lift = 0; S.veil = 0; S.x = f.x1; S.snapTo = Math.round(f.x1 / LOT); if (f.res) f.res(); }
    }
    let focusSent = -1;
    function setFocus(i) { i = clamp(i, 0, Math.max(0, lots.length - 1)); S.focus = i; if (i !== focusSent && lots[i]) { focusSent = i; try { opts.onFocus && opts.onFocus(lots[i], i); } catch (e) { console.error(e); } emit('focus', lots[i], i); } }

    function moveStreet(dt) {
      const last = Math.max(0, lots.length - 1);
      if (S.fly) stepFly(dt);
      else if (S.drag && S.drag.moved) S.lean = damp(S.lean, clamp(S.vx / 26, -1, 1), 8, dt); // the finger moves S.x
      else {
        if (S.snapTo === null) S.snapTo = clamp(Math.round((S.x + S.vx * .3) / LOT), 0, last);
        const to = S.snapTo * LOT, w = Math.abs(S.vx) > 20 ? 5.2 : 8.2, n = Math.max(1, Math.ceil(dt / .016)), h = dt / n; // critically damped spring
        for (let k = 0; k < n; k++) { S.vx += (w * w * (to - S.x) - 2 * w * S.vx) * h; S.x += S.vx * h; }
        if (Math.abs(to - S.x) < .003 && Math.abs(S.vx) < .01) { S.x = to; S.vx = 0; }
        S.lean = damp(S.lean, clamp(S.vx / 26, -1, 1), 7, dt);
      }
      if (reduce) S.lean = 0;
      if (!S.fly) setFocus(Math.round(clamp(S.x / LOT, 0, last)));
      S.pxT = framing(S.fly ? S.fly.x1 : S.x); S.px = S.pxInit ? damp(S.px, S.pxT, S.fly ? 3.6 : 5, dt) : S.pxT; S.pxInit = true;
      S.shake = Math.max(0, S.shake - dt * 2.6);
    }
    function updateHouses(dt) {
      const half = (S.w / S.px / 2 + 8) * (1 + S.lift), n = S.night;
      houses.forEach(r => {
        const vis = Math.abs(r.i * LOT - S.x) < half; r.house.group.visible = vis; if (!vis) return;
        if (Math.abs(r.night - n) > .004 || (n !== r.night && (n === 0 || n === 1))) { r.night = n; r.house.setNight(n); }
        const want = r.litForce !== undefined ? r.litForce : S.spot && !S.spot.has(r.id) ? 0 : 1; r.lit = r.litForce !== undefined ? want : clamp(r.lit + Math.sign(want - r.lit) * dt / .55, Math.min(r.lit, want), Math.max(r.lit, want));
        if (r.lit !== r.sentLit) { r.sentLit = r.lit; r.house.setLit(r.lit); }
        if (r.house.update && (S.q || S.frame % 2 === 0)) r.house.update(S.t);
      });
    }
    const env = {}, tick = {};
    let last = 0, raf = 0, accT = 0, acc = [], fpsE = 60;
    function render(w, h) {
      renderer.info.reset(); targets(w, h); U.px.value.set(w / 2, h / 2); finU.asp.value = S.w / S.h; finU.bot.value = S.insets.bottom / S.h;
      const over = S.mode === 'city', Q = QUAL[S.q];
      if (!over && Q.mirror && S.lift < .75) renderMirror();
      renderer.setRenderTarget(rt.main); renderer.clear(); renderer.render(over ? city : scene, over ? ccam : cam);
      if (Q.bloom) {
        const A = rt.a, B = rt.b, set = (m, t, x, y) => { m.uniforms.t.value = t.texture; m.uniforms.d.value.set(x, y); };
        set(downM, rt.main, .9 / rt.main.width, .9 / rt.main.height); const th = downM.uniforms.th.value; fsPass(downM, A); set(blurM, A, .8 / A.width, 0); fsPass(blurM, rt.a2); set(blurM, rt.a2, 0, .8 / A.height); fsPass(blurM, A);
        downM.uniforms.th.value = 0; set(downM, A, 1 / A.width, 1 / A.height); fsPass(downM, B); downM.uniforms.th.value = th; set(blurM, B, 1 / B.width, 0); fsPass(blurM, rt.b2); set(blurM, rt.b2, 0, 1 / B.height); fsPass(blurM, B);
        finU.b1.value = A.texture; finU.b2.value = B.texture;
      } else finU.b1.value = finU.b2.value = black;
      finU.t.value = rt.main.texture; finU.veil.value = S.veil; fsPass(finM, null);
      if (!S.warm && S.frame > 4) { S.warm = 1; warmUp(scene, cam); } else if (S.warm === 1 && S.frame > 50 && !S.fly && !S.building) { S.warm = 2; warmUp(city, ccam); }
    }
    function warmUp(sc, c) { try { const v = [dust, brickMesh, rope, rainMesh, petalMesh, beams, cityBeams].map(m => [m, m.visible]); v.forEach(a => { a[0].visible = true; }); renderer.setRenderTarget(rt.main); renderer.compile(sc, c); v.forEach(a => { a[0].visible = a[1]; }); renderer.setRenderTarget(null); } catch (e) { } } // no shader hitch at the first brick or the first overview
    function step(dt) {
      S.t += dt; U.time.value = S.t; S.frame++;
      stepBuild(dt); stepTrans(dt); environment(dt);
      if (S.mode === 'street') {
        moveStreet(dt); placeCamera(); layoutSpans(); if (!S.building || S.building.t > 1.9) virtualise(); fillLod(); updateGlow(); updateHouses(dt); stepParticles(dt);
        ground.position.x = Math.round(S.x / 30) * 30; skyMesh.position.copy(cam.position);
        skylineMeshes.forEach(m => { const { len, copies, off } = m.userData, c = Math.round(S.x / len), o = copies === 2 ? (S.x < c * len ? -1 : 0) : -1; for (let k = 0; k < copies; k++) off.setXY(k, (c + k + o) * len, k); off.needsUpdate = true; });
        if (life && !life.dead) { const h = S.w / S.px / 2 + 5; env.camX = S.x; env.night = S.night; env.rain = S.rain; env.hour = hourNow; env.viewHalf = h * (1 + S.lift); env.minX = -40; env.maxX = (lots.length - 1) * LOT + 40; env.tet = U.tet.value > .5; env.reseed = S.reseed; S.reseed = false; env.dark = U.dark.value; try { life.update(dt, S.t, env); } catch (e) { console.error('Pho.Life.update', e); life.dead = true; } }
        skyMat.uniforms.hz.value = 0;
      } else { skyMat.uniforms.hz.value = 1; cityFog.fogC.value.copy(sky.fog).lerp(sky.hor, .4); moveCity(dt); placeCity(); skyMesh2.position.copy(ccam.position); }
      tick.night = S.night; tick.rain = S.rain; tick.hour = hourNow; tick.speed = S.mode === 'street' ? clamp(Math.abs(S.x - S.xWas) / dt / 40, 0, 1) : 0; S.xWas = S.x; tick.dt = dt; emit('tick', tick);
    }
    function loop(now) {
      raf = 0; if (S.paused || S.lost || document.hidden) return; raf = requestAnimationFrame(loop);
      const raw = last ? now - last : 16; if (S.idle > 25000 && !S.fly && !S.building && !S.trans && raw < 26) return; // half rate when nobody touches the phone
      S.idle += raw; last = now; const dt = clamp(raw / 1000, .001, .05); fpsE = lerp(fpsE, 1000 / Math.max(raw, 1), .06); step(dt); render(cv.width, cv.height); measure(raw);
    }
    function measure(raw) {
      if (!S.auto || S.idle > 24000 || raw > 2000 || S.frame < 8) return; acc.push(raw); accT += raw; if (acc.length < 70 && !(accT > 2600 && acc.length > 7)) return; accT = 0;
      const a = acc.slice().sort((x, y) => x - y), md = a[a.length >> 1], sp = a[Math.floor(a.length * .8)] - a[Math.floor(a.length * .2)]; acc = [];
      const capped = md > 31 && md < 35.5 && sp < 3;            // iOS low power mode: a steady 30 is not our fault
      if (S.q > 0 && (md > 23 && !capped || md > 40)) setQuality(S.q - 1);
    }
    function setQuality(q) { S.q = q; if (life && life.setQuality) try { life.setQuality(LQ()); } catch (e) { } S.rtKey = ''; resize(true); emit('quality', ['low', 'medium', 'high'][q]); }
    function resize(force) {
      const w = Math.max(1, cv.clientWidth || root.innerWidth), h = Math.max(1, cv.clientHeight || root.innerHeight), dpr = Math.min(opts.dpr || root.devicePixelRatio || 1, QUAL[S.q].dpr);
      if (!force && w === S.w && h === S.h && dpr === S.dpr) return; const was = portrait();
      S.w = w; S.h = h; S.dpr = dpr; cam.fov = fovFor(); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); renderer.setViewport(0, 0, cv.width, cv.height); S.pxInit = false;
      if (was !== portrait()) { cityDirty = true; CITY.dT = 0; } if (S.mode === 'city') { cityDirty = true; buildCity(); CITY.d = CITY.dT = CITY.fit; }
    }

    /* ---- build ---- */
    function endBuild() {
      const b = S.building; if (!b) return; S.building = null; const h = b.r.house, d = h.drop; if (d) { d.position.copy(b.p0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); d.visible = true; } else h.group.scale.set(1, 1, 1);
      delete b.r.litForce; b.r.busy = false; b.r.lit = 1; rope.visible = false; b.res();
    }
    function stepBuild(dt) {
      const b = S.building; if (!b) return; b.t += dt; const t = b.t, h = b.r.house, d = h.drop, x = b.i * LOT, y0 = b.y0;
      const T0 = b.T0, T1 = T0 + .52, T2 = T1 + .26, H = 6.2; // swing in, fall, land
      if (!b.p1 && t > .02) { b.p1 = 1; emit('build', 'gach'); }
      let oy = 0, sy = 1, sw = 0;
      if (t < T0) oy = 30;
      else if (t < T1) { const u = (t - T0) / (T1 - T0); oy = lerp(15, H * .62, easeO(u)); sw = Math.sin(u * 7) * .055 * (1 - u * .55); }
      else if (t < T2) { const u = (t - T1) / (T2 - T1); oy = H * .62 * (1 - u * u); sw = .012 * (1 - u); }
      else {
        const q = t - T2, k = Math.exp(-q * 6.2); sy = 1 - .17 * k * Math.cos(q * 21); oy = q > .08 ? Math.max(0, .34 * Math.sin(q * 11) * Math.exp(-q * 7)) : 0;
        if (!b.p2) {
          b.p2 = 1; emit('build', 'roi'); if (!reduce) S.shake = 1; const R = Math.random, col = dustCol();
          for (let k = 0; k < 44; k++) { const s = k % 2 ? 1 : -1, z = -1 + R() * 2.4; puff(x + s * (1 + R() * 1.4), y0 + .1 + R() * .3, z, s * (1.4 + R() * 3.6), .3 + R() * 1.1, .4 + R() * 2, .5 + R() * .75, .9 + R() * .8, col, .72); }
          for (let k = 0; k < 14; k++) puff(x + (R() - .5) * 4, .35, .6 + R() * 1.6, (R() - .5) * 3, .4 + R() * .5, 1 + R() * 1.2, .6 + R() * .7, .9 + R() * .6, col, .5);
          bricks.length = 0; for (let k = 0; k < BN; k++) bricks.push({ x: x + (R() - .5) * 4, y: y0 + .3, z: .3 + R() * .5, vx: (R() - .5) * 6, vy: 1.5 + R() * 4, vz: .8 + R() * 3.4, r: R() * 6, w: (R() - .5) * 18, life: 1.5 + R() * 1.1 });
        }
      }
      if (d) { const sx = 1 + (1 - sy) * .42; d.scale.set(sx, sy, sx); d.rotation.z = sw; d.position.set(b.p0.x + Math.sin(sw) * y0, b.p0.y + oy + b.piv * (1 - sy), b.p0.z); d.visible = t >= T0; }
      else { const g = clamp((t - T1) / .3, 0, 1); h.group.scale.set(1, t < T1 ? .001 : Math.max(.001, easeO(g) * sy), 1); }
      rope.visible = !!d && t >= T0 && t < T2 + .5; if (rope.visible) { const up = t > T2 ? Math.pow((t - T2) / .5, 2) * 26 : 0; rope.position.set(x - Math.sin(sw) * 3, b.top + oy + up, -1.2); rope.rotation.z = sw; }
      const L0 = T2 + .42; b.r.litForce = b.first && t < T2 ? 0 : t < L0 ? .12 : t < L0 + .07 ? .9 : t < L0 + .15 ? .15 : t < L0 + .2 ? .8 : t < L0 + .3 ? .3 : 1;
      if (t > L0 + .3 && !b.p3) { b.p3 = 1; emit('build', 'xong'); const col = C('#ffc46b'); if (!reduce) for (let k = 0; k < 20; k++) { const a = Math.random() * 6.283, s = 1 + Math.random() * 2.4; puff(x + (Math.random() - .5) * 3.6, y0 + 1 + Math.random() * 2.2, .7, Math.cos(a) * s, 1.4 + Math.random() * 2, .5 + Math.random(), .1 + Math.random() * .12, .8 + Math.random() * .7, col, -1); } }
      if (t > L0 + .75) endBuild();
    }
    function build(lot, entryId) {
      endBuild(); const ready = S.mode === 'city' || S.trans ? overview(false) : null; return ready ? ready.then(() => buildNow(lot, entryId)) : buildNow(lot, entryId);
    }
    function buildNow(lot, entryId) {
      return new Promise(res => {
        S.hold = null; let i = index.has(lot.id) ? index.get(lot.id) : lots.findIndex(l => l.day === lot.day && l.kind !== 'gap'); if (i < 0) i = lots.length;
        const old = lots[i]; if (old) dropHouse(old.id); dropHouse(lot.id); lots[i] = lot; reindex(); cityDirty = lodDirty = true; spanAt = 1e9;
        const r = Pho.House ? mountHouse(i, { dropId: entryId }) : null; if (!r) { res(); return; } r.busy = true;
        const h = r.house, fl = (h.floors || []).find(f => f.entryId === entryId), y0 = fl ? fl.y : Math.max(0, heightOf(lot) - D.FLOOR), d = h.drop, far = Math.abs(S.x - i * LOT) > .3;
        const piv = d ? (d.position.y > .5 ? 0 : y0) : 0; if (d) d.visible = false;       // squash about the floor's own base, wherever its origin is
        S.drag = null; if (far) startFly(i, { ms: 480 }); else S.snapTo = i; setFocus(i); S.idle = 0;
        S.building = { t: 0, i, r, y0, piv, p0: d ? d.position.clone() : new T.Vector3(), top: (h.height || y0 + 3) - .4, first: lot.entries.length < 2, T0: far ? .42 : .3, res };
        if (opts.manual !== true && (S.paused || S.lost)) endBuild();
      });
    }

    /* ---- transitions between street and city ---- */
    function stepTrans(dt) {
      const a = S.trans; if (!a) return; a.t += dt; const u = a.t / a.ms, h = a.sw; if (S.fly) { const f = S.fly; S.fly = null; if (f.res) f.res(); }
      if (u < h) { const k = u / h, e = easeIO(k); S.veil = ss(.25, 1, k); if (reduce) { } else if (a.to === 'city') S.lift = e; else { CITY.d = lerp(a.d0, CITY.fit * .3, e); CITY.x = lerp(a.x0, a.sp.x, e); CITY.z = lerp(a.z0, a.sp.z - 2, e); } }
      else {
        if (!a.done) {
          a.done = 1; if (a.to === 'city') { S.mode = 'city'; buildCity(); a.sp = CITY.spots[S.focus] || { x: 0, z: CITY.maxZ }; a.z1 = clamp((a.sp.front || 0) - 8, CITY.minZ, CITY.maxZ); a.x1 = CITY.mid; CITY.dT = CITY.fit; CITY.vx = CITY.vz = 0; }
          else { S.mode = 'street'; S.x = S.focus * LOT; S.vx = 0; S.snapTo = S.focus; S.pxInit = false; spanAt = 1e9; lodDirty = true; S.lift = reduce ? 0 : 1; environment(0, true); } emit('mode', S.mode);
        }
        const k = clamp((u - h) / (1 - h), 0, 1), e = easeO(k); S.veil = 1 - ss(0, .6, k);
        if (a.to === 'city') { CITY.d = reduce ? CITY.fit : lerp(CITY.fit * .3, CITY.fit, easeIO(k)); CITY.x = lerp(a.sp.x, a.x1, e); CITY.z = lerp(a.sp.z, a.z1, e); CITY.tilt = reduce ? 0 : (1 - e) * .25; } else S.lift = reduce ? 0 : 1 - easeIO(Math.pow(k, .8));
      }
      if (u >= 1) { S.trans = null; S.veil = 0; CITY.tilt = 0; if (a.to === 'street') S.lift = 0; a.res.forEach(f => f()); }
    }
    function overview(on) {
      return new Promise(res => {
        const to = on ? 'city' : 'street'; if (S.trans) { if (S.trans.to === to) { S.trans.res.push(res); return; } S.trans.t = 1e3; stepTrans(0); } if (S.mode === to) return res(); if (on) endBuild(); S.drag = null; S.idle = 0; if (on) buildCity();
        S.trans = { to, t: 0, ms: reduce ? .5 : on ? 1.9 : 1.6, sw: on ? .4 : .42, d0: CITY.d, x0: CITY.x, z0: CITY.z, sp: CITY.spots[S.focus] || { x: 0, z: 0 }, res: [res] };
      });
    }
    function moveCity(dt) {
      if (S.trans) return; if (!S.drag) { CITY.x += CITY.vx * dt; CITY.z += CITY.vz * dt; const f = Math.exp(-3.4 * dt); CITY.vx *= f; CITY.vz *= f; }
      CITY.d = damp(CITY.d, CITY.dT, 8, dt); const mx = Math.max(0, CITY.cols * CITY.cw / 2 * (1 - CITY.d / CITY.fit * .92)); if (!S.drag) { CITY.x = damp(CITY.x, clamp(CITY.x, CITY.mid - mx, CITY.mid + mx), 9, dt); CITY.z = damp(CITY.z, clamp(CITY.z, CITY.minZ, CITY.maxZ), 9, dt); }
    }

    /* ---- picking ---- */
    const ray = new T.Raycaster(), nd = new T.Vector2();
    const aim = (px, py, c) => { nd.set(px / S.w * 2 - 1, 1 - py / S.h * 2); ray.setFromCamera(nd, c); return ray.ray; };
    function pickStreet(px, py) {
      const { origin: o, direction: d } = aim(px, py, cam); if (d.z >= 0) return null;
      const t = -o.z / d.z, x = o.x + d.x * t, y = o.y + d.y * t, i = Math.round(x / LOT); if (i < 0 || i >= lots.length) return null; const l = lots[i], r = houses.get(l.id); if (y > lotHeight(i) + 1.2) return null;
      let id = null; const fl = r && r.house.floors; if (fl && fl.length && y >= -.2) { for (const f of fl) if (y >= f.y - .1 && y < f.y + f.h + .1) id = f.entryId; if (!id) id = fl[y < fl[0].y ? 0 : fl.length - 1].entryId; } return { i, lot: l, id };
    }
    function pickCity(px, py) {
      const o = aim(px, py, ccam), box = new T.Box3(), gt = -o.origin.y / o.direction.y, gx = o.origin.x + o.direction.x * gt, gz = o.origin.z + o.direction.z * gt; let best = -1, bd = 1e9, near = -1, nr = 40;
      CITY.spots.forEach((s, i) => { box.min.set(s.x - LOT / 2, 0, s.z - 9); box.max.set(s.x + LOT / 2, s.h + 1.5, s.z + 1.5); if (o.intersectBox(box, V)) { const d = V.distanceToSquared(o.origin); if (d < bd) { bd = d; best = i; } } const q = (s.x - gx) ** 2 + (s.z - gz) ** 2; if (q < nr) { nr = q; near = i; } }); return best >= 0 ? best : near;
    }

    /* ---- pointer, wheel, keys ---- */
    const ptr = new Map(); let pinch = 0, wheelT = 0; const off = [];
    const on = (el, n, f, o) => { el.addEventListener(n, f, o); off.push(() => el.removeEventListener(n, f, o)); };
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * S.w / Math.max(1, r.width), (e.clientY - r.top) * S.h / Math.max(1, r.height)]; };
    const go = v => { overview(v); emit('overview', v); };            // the person asked for it with a gesture
    const dive = i => { setFocus(i); go(false); };
    on(cv, 'pointerdown', e => {
      S.idle = 0; if (e.button > 0) return; const p = pos(e); ptr.set(e.pointerId, p); try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); if (S.drag) S.drag.multi = true; return; }
      if (S.trans || S.building) return; if (S.fly && S.mode === 'street') { if (S.fly.skip || S.fly.lift > .2) return; const f = S.fly; S.fly = null; if (f.res) f.res(); }
      const now = performance.now(); S.drag = { id: e.pointerId, x: p[0], y: p[1], sx: p[0], sy: p[1], lt: now, moved: false, was: Math.abs(S.vx) > 1.2 || Math.hypot(CITY.vx, CITY.vz) > 6 }; if (S.mode === 'street') { S.snapTo = null; S.vx = 0; } else CITY.vx = CITY.vz = 0;
    });
    on(cv, 'pointermove', e => {
      if (!ptr.has(e.pointerId)) return; const p = pos(e); ptr.set(e.pointerId, p); S.idle = 0;
      if (ptr.size >= 2) {
        const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!pinch || S.trans) return; const k = d / pinch;
        if (S.mode === 'street') { if (k < .78 && !S.building) { pinch = 0; go(true); } }
        else { CITY.dT = clamp(CITY.dT / Math.pow(k, .9), CITY.fit * .34, CITY.fit * 1.25); pinch = d; if (k > 1 && CITY.dT <= CITY.fit * .345) { const i = pickCity(S.w / 2, S.h * .5); pinch = 0; if (i >= 0) dive(i); } }
        return;
      }
      const g = S.drag; if (!g || g.id !== e.pointerId || g.multi) return; const now = performance.now(), dx = p[0] - g.x, dy = p[1] - g.y;
      if (!g.moved && Math.hypot(p[0] - g.sx, p[1] - g.sy) < 7) return; const el = Math.max(4, now - g.lt) / 1000; g.x = p[0]; g.y = p[1]; g.lt = now;
      if (!g.moved) { g.moved = true; return; }
      if (S.mode === 'street') { let m = -dx / S.px; const mx = (lots.length - 1) * LOT; if (S.x < 0 && m < 0 || S.x > mx && m > 0) m *= .3; S.x += m; S.vx = lerp(S.vx, clamp(m / el, -90, 90), .45); }
      else { const s = CITY.d * 2 * Math.tan(ccam.fov * Math.PI / 360) / S.h, mx = -dx * s, mz = -dy * s / Math.sin(.55); CITY.x += mx; CITY.z += mz; CITY.vx = lerp(CITY.vx, mx / el, .4); CITY.vz = lerp(CITY.vz, mz / el, .4); }
    });
    const up = e => {
      const had = ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0; const g = S.drag; if (!had || !g || g.id !== e.pointerId) return; S.drag = null; if (g.multi) return; const p = pos(e);
      if (g.moved) {
        if (performance.now() - g.lt > 90) { S.vx = 0; CITY.vx = CITY.vz = 0; }
        if (S.mode === 'street') { let to = Math.round((S.x + S.vx * .32) / LOT); if (to === S.focus && Math.abs(S.vx) > 4 && Math.abs(p[0] - g.sx) > 26) to += Math.sign(S.vx); S.snapTo = clamp(to, 0, Math.max(0, lots.length - 1)); } return;
      }
      if (e.type === 'pointercancel' || g.was) return;
      if (S.mode === 'city') { const i = S.trans ? -1 : pickCity(p[0], p[1]); if (i >= 0) dive(i); return; }
      const h = pickStreet(p[0], p[1]); if (!h) return; if (h.i !== S.focus) { startFly(h.i, {}); setFocus(h.i); } try { opts.onTap && opts.onTap(h.lot, h.id); } catch (x) { console.error(x); } emit('tap', h.lot, h.id);
    };
    on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
    on(cv, 'wheel', e => {
      e.preventDefault(); S.idle = 0; if (S.trans || S.building || !lots.length) return; const u = e.deltaMode ? 24 : 1, hor = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (e.ctrlKey) { if (S.mode === 'street') { if (e.deltaY > 3) go(true); } else CITY.dT = clamp(CITY.dT * Math.exp(e.deltaY * .01), CITY.fit * .34, CITY.fit * 1.25); return; }
      if (S.mode === 'city') { const k = CITY.d * .0012 * u; if (hor) CITY.x += e.deltaX * k; else CITY.z += e.deltaY * k; return; }
      if (S.fly || S.drag && !S.drag.wheel) return; const s = (hor ? e.deltaX : e.deltaY) * u; S.x = clamp(S.x + s / S.px * .8, -2, (lots.length - 1) * LOT + 2); S.vx = 0; S.snapTo = null; S.lean = clamp(S.lean + s * .0012, -.6, .6); S.drag = { wheel: true, moved: true }; clearTimeout(wheelT); wheelT = setTimeout(() => { if (S.drag && S.drag.wheel) S.drag = null; }, 130);
    }, { passive: false });
    on(root, 'keydown', e => {
      const t = e.target; if (t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable) || e.metaKey || e.ctrlKey || e.altKey || S.trans || S.building || S.paused) return; const k = e.key;
      if (S.mode === 'city') { if (k === 'Escape' || k === 'Enter' && t === document.body) { go(false); e.preventDefault(); } else if (k === 'ArrowUp') CITY.vz = -90; else if (k === 'ArrowDown') CITY.vz = 90; S.idle = 0; return; }
      const cur = S.fly ? Math.round(S.fly.x1 / LOT) : S.snapTo !== null ? S.snapTo : S.focus, jump = { ArrowRight: 1, ArrowLeft: -1, PageUp: -7, PageDown: 7, Home: -1e6, End: 1e6 }[k]; if (!jump) return; e.preventDefault(); S.idle = 0; const to = clamp(cur + jump, 0, lots.length - 1);
      if (Math.abs(to - cur) > 1) { startFly(to, {}); setFocus(to); } else { if (S.fly) { const f = S.fly; S.fly = null; S.lift = 0; S.veil = 0; if (f.res) f.res(); } S.snapTo = to; }
    });
    on(cv, 'contextmenu', e => e.preventDefault());
    for (const n of ['gesturestart', 'gesturechange', 'touchmove']) on(cv, n, e => e.preventDefault(), { passive: false });
    on(document, 'visibilitychange', () => { last = 0; acc = []; if (!document.hidden) kick(); });
    on(cv, 'webglcontextlost', e => { e.preventDefault(); S.lost = true; }); on(cv, 'webglcontextrestored', () => { S.lost = false; S.rtKey = ''; freeRT(); last = 0; resize(true); kick(); });
    on(root, 'resize', () => resize()); let ro = null; if (root.ResizeObserver) { ro = new ResizeObserver(() => resize()); ro.observe(cv); }
    const kick = () => { if (!raf && !S.paused && !S.lost && !opts.manual) raf = requestAnimationFrame(loop); };

    /* ---- data ---- */
    function reindex() { index = new Map(); moods = lots.map((l, i) => { index.set(l.id, i); return l.entries.length ? l.entries.reduce((s, e) => s + (+e.mood || 0), 0) / l.entries.length : null; }); }
    function setLots(next, o) {
      o = o || {}; const first = !lots.length, was = lots[S.focus] && lots[S.focus].id, stay = S.x - S.focus * LOT; endBuild(); lots = (next || []).slice(); reindex(); const hl = o.building && lots.find(l => l.entries.some(e => e.id === o.building)), hold = S.hold = hl ? hl.id : null; // keep the old house standing until build() drops the new floor
      [...houses.values()].forEach(r => { const i = index.get(r.id); if (i === undefined || sigOf(lots[i]) !== r.sig && !(hold && hold === r.id)) dropHouse(r.id); else if (i !== r.i) { r.i = i; r.house.group.position.x = i * LOT; } });
      cityDirty = lodDirty = true; spanAt = 1e9; if (S.mode === 'city') buildCity();
      const keep = o.keepFocus && !first, i = Math.max(0, keep ? (index.has(was) ? index.get(was) : clamp(S.focus, 0, lots.length - 1)) : lots.length - 1); if (S.fly && S.fly.res) S.fly.res(); S.fly = null; if (!S.trans) S.lift = S.veil = 0;
      S.x = i * LOT + (keep ? clamp(stay, -LOT, LOT) : 0); S.vx = 0; S.snapTo = S.drag ? null : i; focusSent = -1; setFocus(i); if (first) { S.pxInit = false; environment(0, true); } S.idle = 0;
    }
    const find = k => typeof k === 'number' ? clamp(Math.round(k), 0, lots.length - 1) : index.has(k) ? index.get(k) : -1;

    const api = {
      setLots, build, overview,
      focus(k, o) {
        o = o || {}; const i = find(k); if (i < 0 || !lots.length) return Promise.resolve(false); S.idle = 0; if (S.building) endBuild(); S.drag = null;
        if (S.mode === 'city' || S.trans) { setFocus(i); return overview(false).then(() => true); }
        if (S.fly && S.fly.res) S.fly.res();
        if (o.animate === false) { S.fly = null; S.lift = 0; S.veil = 0; S.x = i * LOT; S.vx = 0; S.snapTo = i; S.pxInit = false; setFocus(i); environment(0, true); return Promise.resolve(true); }
        return new Promise(res => { startFly(i, { ms: o.ms, res: () => res(true) }); setFocus(i); if (!S.fly) res(true); });
      },
      focusIndex: () => S.focus, focusLot: () => lots[S.focus] || null,
      spotlight(ids) { S.spot = ids ? new Set(ids) : null; S.spotN++; S.darkT = ids ? 1 : 0; lodDirty = cityDirty = true; if (S.mode === 'city') buildCity(); S.idle = 0; },
      isOverview: () => S.trans ? S.trans.to === 'city' : S.mode === 'city',
      setHour(h) { S.hour = h === null || h === undefined ? null : +h; S.reseed = true; }, setRain(v) { S.rainForce = v === null || v === undefined ? null : clamp(+v, 0, 1); }, setTet(v) { S.tet = v === null ? undefined : +v; },
      setName(n) { S.name = n; signDraw(signTex.image.getContext('2d')); signTex.needsUpdate = true; }, setInsets(o) { Object.assign(S.insets, o); }, resize: () => resize(), env: () => ({ night: S.night, rain: S.rain, hour: hourNow, dark: S.dark, mode: S.mode }),
      setQuality(q) { S.auto = q === 'auto'; const n = { low: 0, medium: 1, high: 2, auto: 2 }[q]; if (n !== undefined) setQuality(n); },
      snapshot(w, h) {
        w = Math.round(w || 1080); h = Math.round(h || 1350); const keep = { w: S.w, h: S.h, px: S.px, ins: S.insets, cw: cv.width, ch: cv.height, d: CITY.d }, draw = () => { if (S.mode === 'street') placeCamera(); else placeCity(); render(cv.width, cv.height); };
        return new Promise((res, rej) => {
          try {
            const scale = w / Math.min(w, 430); S.w = w / scale; S.h = h / scale; S.insets = { top: S.h * .07, bottom: S.h * .05 }; cam.fov = fovFor(); S.px = framing(S.x); if (S.mode === 'city') CITY.d = keep.d * (keep.w / keep.h) / (S.w / S.h);
            cv.width = w; cv.height = h; renderer.setViewport(0, 0, w, h); draw(); canvas(w, h, g => g.drawImage(cv, 0, 0)).toBlob(b => b ? res(b) : rej(new Error('toBlob')), 'image/png');
          } catch (e) { rej(e); } finally { S.w = keep.w; S.h = keep.h; S.px = keep.px; S.insets = keep.ins; CITY.d = keep.d; cam.fov = fovFor(); cv.width = keep.cw; cv.height = keep.ch; renderer.setViewport(0, 0, cv.width, cv.height); try { draw(); } catch (e) { } }
        });
      },
      pause(b) { S.paused = !!b; last = 0; if (!b) kick(); },
      stats() { const i = renderer.info; return { fps: Math.round(fpsE), calls: i.render.calls, tris: i.render.triangles, textures: i.memory.textures, geometries: i.memory.geometries, houses: houses.size, quality: ['low', 'medium', 'high'][S.q], programs: i.programs.length }; },
      on(n, f) { (listeners[n] = listeners[n] || []).push(f); return () => { listeners[n] = listeners[n].filter(x => x !== f); }; },
      advance(ms, frames) { const n = frames || Math.max(1, Math.round(ms / 16.7)); for (let k = 0; k < n; k++) step(ms / n / 1000); render(cv.width, cv.height); }, // for tests, with {manual:true}
      dispose() { S.paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; clearTimeout(wheelT); off.forEach(f => f()); if (ro) ro.disconnect(); [...houses.keys()].forEach(dropHouse); if (life && life.dispose) try { life.dispose(); } catch (e) { } freeRT(); [scene, city].forEach(s => s.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); })); renderer.dispose(); },
      _: { scene, city, cam, ccam, renderer, S, CITY, houses, U },
    };
    const q0 = opts.quality || 'auto'; S.auto = q0 === 'auto'; S.q = { low: 0, medium: 1, high: 2, auto: 2 }[q0]; if (S.q === undefined) S.q = 2;
    if (S.auto && root.navigator && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) S.q = 1;
    resize(true); environment(0, true); startLife(); kick(); return api;
  }
  Pho.Street = { create };
})(window);
