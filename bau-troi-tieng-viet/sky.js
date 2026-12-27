/* sky.js: the galaxy of Vietnamese syllables. window.Troi.mo(canvas, AM, opts) -> instance.
 *
 * WHERE A STAR SITS (nothing is decorative; every point of light is one syllable)
 *   arm       = tone. Arms 60 degrees apart, ordered sac, ngang, hoi | nang, huyen, nga: the high-register tones
 *               are three neighbours, the low-register ones the other three, and each arm faces its register partner.
 *   radius    = rime. One ring = one rime. Centre to rim: i, ie, e^, e, a, a(, a^, o', u', u'o', u, uo, o^, o
 *               (front of the mouth to the back). Rimes closed by p, t, ch, c come last, so only the two tones that
 *               can carry them (sac, nang) reach the rim: that is why two arms are longer.
 *   across    = onset, lips to throat: p b m ph v / t th d n l d gi r x s / ch tr nh / c kh g ng h (none).
 *   Same syllable in another tone = same ring, same place, turned by a multiple of 60 degrees.
 *   The glow behind the stars is the blurred light of the living syllables themselves.
 */
(function () {
'use strict';
var TAU = Math.PI * 2, PITCH = 1 / Math.tan(29 * Math.PI / 180), R0 = 0.085, HALF = 1.6; // HALF: half size of the glow plane
var ARM_OF_TONE = [1, 4, 2, 5, 0, 3];         // ngang huyen hoi nga sac nang -> arm slot
var TONE_NAMES = ['ngang', 'huyền', 'hỏi', 'ngã', 'sắc', 'nặng'];
var COL = [[1, .955, .87], [1, .76, .36], [.47, .90, .80], [.90, .59, .87], [.55, .74, 1], [1, .47, .28]];
var STELLAR = COL, DUST = [.50, .62, .86];
var ON_ORDER = [['p', 'b', 'm', 'ph', 'v'], ['t', 'th', 'đ', 'n', 'l', 'd', 'gi', 'r', 'x', 's'], ['ch', 'tr', 'nh'], ['c', 'kh', 'g', 'ng', 'h', '']];
var NUC = ['i', 'iê', 'ê', 'e', 'a', 'ă', 'â', 'ơ', 'ư', 'ươ', 'u', 'uô', 'ô', 'o'];
var CODA = ['', 'i', 'u', 'm', 'n', 'nh', 'ng', 'p', 't', 'ch', 'c'];

function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function mix(a, b, t) { return a + (b - a) * t; }
function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
function hash(n) { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
function gauss(n) { return (hash(n) + hash(n + 7919) + hash(n + 104729) - 1.5) * 1.15; }
function rgba(c, a) { return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + a.toFixed(3) + ')'; }
function rgbOf(h) { var v = parseInt(h.replace('#', ''), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }
function hexOf(c) { return '#' + c.map(function (v) { return ('0' + Math.round(v * 255).toString(16)).slice(-2); }).join('').toUpperCase(); }
function pale(c, t) { return [mix(c[0], 1, t), mix(c[1], 1, t), mix(c[2], 1, t)]; }

/* ---------- meaning -> position ---------- */
function splitRime(w) { // from spelling, so it does not depend on the phoneme key alphabet of the data file
  w = (w || '').normalize('NFC').toLowerCase().replace(/^-/, '');
  var c = '', m = /(ng|nh|ch|m|n|p|t|c)$/.exec(w), g = '';
  if (m) { c = m[1]; w = w.slice(0, -c.length); }
  if (/^qu/.test(w)) w = w.slice(1);
  if (/^(uy|uyê|uya|uê|uơ|uâ|oa|oă|oe|uă|ue|ui$^)/.test(w)) { g = 'w'; w = w.slice(1); }
  if (!c && w.length > 1) {
    var last = w[w.length - 1];
    if (w === 'ay' || w === 'au') { c = w === 'ay' ? 'i' : 'u'; w = 'ă'; }
    else if (last === 'i' || last === 'y') { c = 'i'; w = w.slice(0, -1); }
    else if (last === 'u' || last === 'o') { c = 'u'; w = w.slice(0, -1); }
  }
  w = w.replace('y', 'i');
  w = { ia: 'iê', ya: 'iê', ua: 'uô', 'ưa': 'ươ', oo: 'o', 'ôô': 'ô' }[w] || w;
  return { g: g, v: w, c: c };
}
function layout(AM) {
  var n = AM.s.length, nr = AM.rimes.length, i, k;
  var info = AM.rimes.map(function (r, id) {
    var p = splitRime(typeof r === 'string' ? r : r.w), nu = NUC.indexOf(p.v), co = CODA.indexOf(p.c);
    if (nu < 0) nu = 13.5; if (co < 0) co = 6;
    return { id: id, w: typeof r === 'string' ? r : r.w, nu: nu, co: co, g: p.g ? 1 : 0, stop: co >= 7 };
  });
  var ord = info.slice().sort(function (a, b) { return (a.stop - b.stop) || (a.nu - b.nu) || (a.g - b.g) || (a.co - b.co) || (a.id - b.id); });
  var pos = 0, slot = new Float32Array(nr), prev = null, groups = [];
  ord.forEach(function (r) {
    if (prev && prev.stop !== r.stop) pos += 3; else if (prev && prev.nu !== r.nu) pos += .9;
    if (!prev || prev.stop !== r.stop || prev.nu !== r.nu) groups.push({ w: NUC[r.nu] || r.w, a: pos, b: pos, stop: r.stop });
    groups[groups.length - 1].b = pos; slot[r.id] = pos; pos += 1; prev = r;
  });
  var total = pos, dr = (1 - R0) / total, rad = function (u) { return R0 + u * dr; };
  // onsets across the arm
  var seen = {}, oslot = new Float32Array(AM.on.length), op = 0;
  var on = AM.on.map(function (o) { return (typeof o === 'string' ? o : o.w).normalize('NFC').toLowerCase().replace(/^(∅|-|ʔ)$/, ''); });
  ON_ORDER.forEach(function (fam, f) {
    if (f) op += .8;
    fam.forEach(function (w) { on.forEach(function (x, j) { if (!seen[j] && (x === w || (w === 'c' && (x === 'k' || x === 'q')) || (w === 'g' && x === 'gh') || (w === 'ng' && x === 'ngh'))) { seen[j] = 1; oslot[j] = op; op += 1; } }); });
  });
  on.forEach(function (x, j) { if (!seen[j]) { oslot[j] = op; op += 1; } });
  var across = function (o) { return (oslot[o] / (op - 1) - .5); };
  var X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), M = new Float32Array(n), S = new Uint8Array(n), T = new Uint8Array(n), RR = new Float32Array(n);
  var maxRank = 1; for (i = 0; i < n; i++) if (AM.s[i][4] > maxRank) maxRank = AM.s[i][4];
  var lnMax = Math.log(maxRank + 1), index = new Map();
  for (i = 0; i < n; i++) {
    var s = AM.s[i], o = s[1], r = s[2], t = s[3], h = r * 64 + o; // seed ignores the tone: same place on every arm
    var rr = rad(slot[r] + gauss(h * 3 + 1) * .85), v = across(o) + gauss(h * 3 + 2) * .075;
    var p = polar(rr, ARM_OF_TONE[t], v);
    X[i] = p[0]; Y[i] = p[1]; RR[i] = rr; T[i] = t; S[i] = s[5];
    M[i] = s[5] === 2 ? (s[4] ? clamp(1 - Math.log(s[4]) / lnMax, 0, 1) : .02) : 0;
    Z[i] = gauss(h * 3 + 5 + t) * (s[5] === 2 ? .030 : .055) * (1 + 1.6 * Math.exp(-rr / .13));
    index.set(((o * 512 + r) * 8 + t), i);
  }
  return { n: n, X: X, Y: Y, Z: Z, M: M, S: S, T: T, R: RR, dr: dr, rad: rad, slot: slot, info: info, groups: groups, total: total, across: across, index: index,
    endFree: ord.filter(function (r) { return !r.stop; }).reduce(function (m, r) { return Math.max(m, rad(slot[r.id])); }, 0) };
}
function spiral(r) { return PITCH * Math.log(r / R0) + .10 * Math.sin(r * 8.5) + .05 * Math.sin(r * 21 + 1); }
function polar(r, arm, v) { // v in -.5 .. .5 across the arm; the arm narrows a little toward the rim
  var a = arm * TAU / 6 + spiral(r) + v * TAU / 6 * mix(.92, .70, smooth(.1, .75, r));
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/* ---------- shaders ---------- */
var PROJ = 'uniform vec4 uCam;uniform vec4 uRot;uniform vec2 uTilt;uniform vec4 uView;' +
  'vec2 proj(vec3 p){vec2 q=p.xy-uCam.xy;q=vec2(uRot.x*q.x-uRot.y*q.y,uRot.y*q.x+uRot.x*q.y);q.y=q.y*uTilt.x-p.z*uTilt.y;' +
  'q=vec2(uRot.z*q.x-uRot.w*q.y,uRot.w*q.x+uRot.z*q.y);q=q*uCam.z+uView.zw;return vec2(q.x/uView.x*2.-1.,1.-q.y/uView.y*2.);}';
var VS_STAR = 'precision highp float;attribute vec3 aP;attribute vec4 aC;attribute vec4 aQ;' + PROJ +
  'uniform vec4 uS;uniform vec4 uE;varying vec3 vC;varying vec4 vK;' + // aC: rgb,mag  aQ: living,visA,visB,seed ; uS: dpr,zoom,time,mix ; uE: dustGain,starGain,maxPoint
  'void main(){gl_Position=vec4(proj(aP),0.,1.);float m=aC.a,live=step(.75,aQ.x),rare=step(.25,aQ.x)-live;float vis=mix(aQ.y,aQ.z,uS.w)*2.;' +
  'float z=pow(uS.y,.46);float core=uS.x*(live>.5?(.50+2.10*pow(m,2.0))*z*(1.+.55*smoothstep(2.,7.,uS.y)):(.50+.14*rare+.24*uE.w)*pow(uS.y,.50));' +
  'float ext=live>.5?mix(2.6,9.5,smoothstep(.12,.75,m)):2.4;float tw=1.+.10*sin(uS.z*(.6+aQ.w*1.3)+aQ.w*97.)*live;' +
  'float g=live>.5?(.46+1.0*pow(m,.8))*(1.+.5*smoothstep(1.3,6.,uS.y))*uE.y*tw:mix(.36,.52,rare)*uE.x*mix(1.,1.7,smoothstep(1.3,6.,uS.y))*(1.+1.9*uE.w);' +
  'float mn=.62*uS.x;if(core<mn){g*=mix(1.,core*core/(mn*mn),.6);core=mn;}' +
  'float P=core*ext*2.;if(P>uE.z){ext*=uE.z/P;P=uE.z;}gl_PointSize=P;vC=aC.rgb;vK=vec4(ext,g*vis,m*live,live);' +
  'if(vis<.004)gl_Position=vec4(2.,2.,0.,1.);}';
var FS_STAR = 'precision mediump float;varying vec3 vC;varying vec4 vK;void main(){vec2 p=(gl_PointCoord*2.-1.)*vK.x;float d2=dot(p,p),d=sqrt(d2);' +
  'float edge=smoothstep(1.,.55,d/vK.x);float c=exp(-d2*1.15);float hot=smoothstep(.45,.95,vK.z);' +
  'float halo=(.16*exp(-d*.95)+.035*exp(-d*.42))*smoothstep(.1,.7,vK.z);' +
  'float sp=hot*.16*(exp(-abs(p.x)*5.)*exp(-abs(p.y)*.55)+exp(-abs(p.y)*5.)*exp(-abs(p.x)*.55));' +
  'vec3 col=mix(vC,vec3(1.),c*(.25+.55*vK.z))*c+vC*(halo+sp);gl_FragColor=vec4(col*vK.y*edge,1.);}';
var VS_QUAD = 'attribute vec2 aP;varying vec2 v;void main(){v=aP;gl_Position=vec4(aP,0.,1.);}';
var VS_NEB = 'precision highp float;attribute vec2 aP;' + PROJ + 'varying vec2 v;void main(){v=aP*.5+.5;gl_Position=vec4(proj(vec3(aP*' + HALF.toFixed(1) + ',0.)),0.,1.);}';
var FS_NEB = 'precision mediump float;varying vec2 v;uniform sampler2D uT;uniform float uG;uniform vec3 uN;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
  'void main(){vec3 c=texture2D(uT,v).rgb;c=max(c*c/.34-uN,0.)*uG;float m=max(c.r,max(c.g,c.b));c*=m>.7?(.7+.3*(1.-exp(-(m-.7)/.3)))/m:1.;c=mix(c,vec3(max(c.r,max(c.g,c.b))),smoothstep(.62,1.,m*.55)*.7);c+=uN;c+=(h(gl_FragCoord.xy*.37)-.5)/255.*1.6;gl_FragColor=vec4(max(c,0.),1.);}';
// Bakes the glow plane once. uL.rgb = blurred light of living stars in tone colours, uL.a = blurred unborn density.
var FS_BAKE = 'precision highp float;varying vec2 v;uniform sampler2D uL;uniform vec3 uN;' +
  'float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*1.7+p.y*3.1);}' +
  'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
  'float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.52;}return s;}' +
  'float rd(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*(1.-abs(n(p)*2.-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}' +
  'void main(){vec2 p=v*' + HALF.toFixed(1) + ';float r=length(p)+1e-4,sp=' + PITCH.toFixed(5) + '*log(max(r,.02)/' + R0.toFixed(4) + ')+.10*sin(r*8.5)+.05*sin(r*21.+1.);' +
  'float c=cos(sp),s=sin(sp);vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y);' + // unwound: arms are straight here, so noise shears along them
  'float c2=cos(sp*.55),s2=sin(sp*.55);vec2 k=vec2(c2*p.x+s2*p.y,-s2*p.x+c2*p.y);' + // half unwound: clouds shear, but do not smear into marble
  'vec2 w=vec2(fb(k*3.1+4.),fb(k*3.1+19.))-.5;float cl=fb(k*8.+w*3.2+2.),fine=fb(p*24.+w*5.);' +
  'vec2 uv=(p+w*.035)/' + HALF.toFixed(1) + '*.5+.5;vec4 L=texture2D(uL,uv);vec3 lit=L.rgb*L.rgb;float un=L.a*L.a;' +
  'float edge=smoothstep(1.55,.75,r);' +
  'vec3 col=lit*(.10+2.3*pow(cl,2.6)*(.35+1.5*fine))*.80;' +
  'col+=vec3(.055,.085,.150)*un*(.25+1.5*cl*fine*2.)*.62;' +                               // cold haze of the unborn
  'float bulge=exp(-r*r/.0035)*.34+exp(-r/.075)*.40;col+=vec3(1.,.80,.56)*bulge*(.80+.4*cl);' + // crowded centre
  'float ph=atan(q.y,q.x)*6./6.2831853;ph=fract(ph+.5)-.5;' +                      // -.5...5 across each 60 degree sector
  'float lane=exp(-pow((ph+.40+w.x*.35)/.13,2.))+exp(-pow((ph-.60+w.x*.35)/.13,2.))+.55*exp(-pow((ph-.02+w.y*.5)/.07,2.));' +
  'float dst=pow(clamp(rd(k*6.4+w*2.6)*1.04-.40,0.,1.),1.5)*3.2+smoothstep(.52,.74,fb(k*13.+w*5.))*.9;' +
  'float tau=lane*dst*smoothstep(.035,.14,r)*smoothstep(1.08,.55,r)*1.9;' +
  'col*=exp(-tau*vec3(.72,1.,1.28));' +
  'col+=vec3(.75,.20,.30)*pow(max(cl-.48,0.),2.)*1.7*length(lit)*smoothstep(.2,.5,r);' + // faint emission knots, only where there is light
  'col=col*edge+uN*mix(1.,exp(-min(tau,1.)*.5),edge);' +
  'gl_FragColor=vec4(sqrt(clamp(col*.34,0.,1.)),1.);}';

function program(gl, vs, fs) {
  var p = gl.createProgram();
  [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (a) {
    var s = gl.createShader(a[0]); gl.shaderSource(s, a[1]); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('sky shader: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('sky link: ' + gl.getProgramInfoLog(p));
  var u = {}, a = {}, i, x;
  for (i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0); i++) { x = gl.getActiveUniform(p, i).name; u[x] = gl.getUniformLocation(p, x); }
  for (i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES) || 0); i++) { x = gl.getActiveAttrib(p, i).name; a[x] = gl.getAttribLocation(p, x); }
  return { p: p, u: u, a: a };
}
/* The light of the living, splatted and blurred on the CPU (used by both renderers). */
function lightMap(L, N) {
  var f = [0, 1, 2, 3].map(function () { return new Float32Array(N * N); }), i, c, k;
  for (i = 0; i < L.n; i++) {
    var x = (L.X[i] / HALF * .5 + .5) * N - .5, y = (L.Y[i] / HALF * .5 + .5) * N - .5, x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    var live = L.S[i] === 2, w = live ? .10 + 1.1 * L.M[i] * L.M[i] : (L.S[i] ? .03 : 0), col = COL[L.T[i]];
    var add = function (g, a) { var j = y0 * N + x0; f[g][j] += a * (1 - fx) * (1 - fy); f[g][j + 1] += a * fx * (1 - fy); f[g][j + N] += a * (1 - fx) * fy; f[g][j + N + 1] += a * fx * fy; };
    if (w) for (c = 0; c < 3; c++) add(c, w * col[c]);
    if (!live) add(3, 1);
  }
  var blur = function (a, r) { // two box passes each way
    var t = new Float32Array(a.length), W = 2 * r + 1;
    for (var pass = 0; pass < 2; pass++) for (var dir = 0; dir < 2; dir++) {
      var st = dir ? N : 1, ln = dir ? 1 : N;
      for (var j = 0; j < N; j++) { var s = 0, o = j * ln; for (k = -r; k <= r; k++) if (k >= 0) s += a[o + Math.min(k, N - 1) * st];
        for (k = 0; k < N; k++) { t[o + k * st] = s / W; if (k + r + 1 < N) s += a[o + (k + r + 1) * st]; if (k - r >= 0) s -= a[o + (k - r) * st]; } }
      a.set(t);
    }
  };
  var out = new Uint8Array(N * N * 4), res = f.map(function (a) { var b = a.slice(); blur(a, Math.round(N * .008)); blur(b, Math.round(N * .035)); for (k = 0; k < a.length; k++) a[k] = a[k] * .55 + b[k] * .9; return a; });
  var mx = 0, mu = 0; for (k = 0; k < N * N; k++) { mx = Math.max(mx, res[0][k], res[2][k]); mu = Math.max(mu, res[3][k]); }
  for (k = 0; k < N * N; k++) { for (c = 0; c < 3; c++) out[k * 4 + c] = 255 * Math.sqrt(1 - Math.exp(-res[c][k] / mx * 2.6)); out[k * 4 + 3] = 255 * Math.sqrt(Math.min(1, res[3][k] / mu * 1.6)); }
  return out;
}

/* ---------- instance ---------- */
function mo(canvas, AM, opts) {
  opts = opts || {}; if (opts.mau) COL = opts.mau.map(rgbOf); else COL = STELLAR; var nen = opts.nen ? rgbOf(opts.nen) : [.0042, .0062, .0125];
  var L = layout(AM), n = L.n, nhan = opts.phongSao || 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif',
      serif = opts.phongTen || opts.font || '"Iowan Old Style","Palatino Linotype",Palatino,"Noto Serif","Source Serif 4",Georgia,serif';
  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var still = function () { return opts.itChuyenDong || opts.giamDong || mq.matches; };
  var ears = {}, emit = function (e, a, b) { (ears[e] || []).slice().forEach(function (f) { f(a, b); }); };
  var on = function (e, f) { (ears[e] = ears[e] || []).push(f); return function () { ears[e] = ears[e].filter(function (g) { return g !== f; }); }; };
  if (opts.onHover) on('hover', opts.onHover); if (opts.onPick) on('chon', opts.onPick); if (opts.onXem) on('xem', opts.onXem);

  // overlay for text and lines, exactly over the canvas
  var over = document.createElement('canvas'), octx = over.getContext('2d'), live = document.createElement('div');
  over.setAttribute('aria-hidden', 'true'); var fixed = getComputedStyle(canvas).position === 'fixed'; over.style.cssText = 'position:' + (fixed ? 'fixed' : 'absolute') + ';pointer-events:none;margin:0;border:0;padding:0;display:block';
  live.setAttribute('aria-live', 'polite'); live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  var parent = canvas.parentNode; if (!fixed && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  parent.insertBefore(over, canvas.nextSibling); parent.insertBefore(live, over.nextSibling);
  if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = fixed ? -1 : 0;
  if (!canvas.hasAttribute('role')) canvas.setAttribute('role', 'application');
  if (!canvas.hasAttribute('aria-label')) canvas.setAttribute('aria-label', 'Bầu trời các tiếng Việt. Phím mũi tên để đi sang tiếng bên cạnh, Enter để nghe, phím 1 đến 6 để đổi thanh, cộng trừ để phóng to thu nhỏ, 0 để về toàn cảnh.');

  var W = 1, H = 1, dpr = 1, quality = 1, inset = { top: 0, right: 0, bottom: 0, left: 0 }, che = [], ox = 0, oy = 0, oxT = 0, oyT = 0;
  var cam = { x: 0, y: 0, k: 400 }, kHome = 400, kMax = 60 / L.dr, roll = -.3, spin = .35, tiltHome = .60, swayT = 0;
  var R = { cs: 1, sn: 0, cr: 1, sr: 0, ct: 1, st: 0 }, atHome = true;
  var stats = { khung: 0, ms: 0, msMax: 0, ve: 0, nhan: 0, sao: n };

  /* camera */
  function setRot() {
    var z = cam.k / kHome, f = smooth(0, Math.log(5), Math.log(Math.max(z, 1e-3)));
    var sw = still() ? 0 : 1 - f, a = spin + .045 * sw * Math.sin(swayT * .055), c = mix(tiltHome + .025 * sw * Math.sin(swayT * .083 + 1), 1, f);
    R.cs = Math.cos(a); R.sn = Math.sin(a); R.cr = Math.cos(roll); R.sr = Math.sin(roll); R.ct = c; R.st = Math.sqrt(Math.max(0, 1 - c * c));
  }
  function toScreen(x, y, z) {
    x -= cam.x; y -= cam.y; var a = R.cs * x - R.sn * y, b = (R.sn * x + R.cs * y) * R.ct - z * R.st;
    return [ox + cam.k * (R.cr * a - R.sr * b), oy + cam.k * (R.sr * a + R.cr * b)];
  }
  function toWorld(px, py) {
    px = (px - ox) / cam.k; py = (py - oy) / cam.k; var a = R.cr * px + R.sr * py, b = (-R.sr * px + R.cr * py) / R.ct;
    return [cam.x + R.cs * a + R.sn * b, cam.y - R.sn * a + R.cs * b];
  }
  var tamO = null; // {x,y}: where on the screen the centre of the sky sits
  function free() { return tamO ? { w: Math.max(200, 2 * Math.min(tamO.x, 1 - tamO.x) * W), h: Math.max(200, 2 * Math.min(tamO.y, 1 - tamO.y) * H) } : { w: Math.max(120, W - inset.left - inset.right), h: Math.max(120, H - inset.top - inset.bottom) }; }
  function measure() {
    var f = tamO ? { w: W * (1 - .42 * Math.abs(tamO.x - .5)), h: H * (1 - .9 * Math.abs(tamO.y - .5)) } : free(), asp = W / H, t = smooth(-.55, .5, Math.log(asp));
    roll = opts.nghieng != null ? opts.nghieng : mix(-1.12, -.36, t); tiltHome = mix(.74, .60, t);
    var ex = Math.hypot(Math.cos(roll), tiltHome * Math.sin(roll)), ey = Math.hypot(Math.sin(roll), tiltHome * Math.cos(roll));
    kHome = Math.min(f.w / 2 / ex, f.h / 2 / ey) * (opts.khit || mix(1.20, .985, t));
    if (tamO) { oxT = tamO.x * W; oyT = tamO.y * H; } else { oxT = inset.left + f.w / 2; oyT = inset.top + f.h / 2; }
  }
  function limit() {
    cam.k = clamp(cam.k, kHome * .82, kMax);
    var z = cam.k / kHome, m = clamp(1.05 - .9 / z, .12, 1.02), d = Math.hypot(cam.x, cam.y);
    if (d > m) { var q = mix(1, m / d, .35); if (d * q > m * 1.4) q = m * 1.4 / d; cam.x *= q; cam.y *= q; return true; }
    return false;
  }
  /* flights: van Wijk and Nuij, smooth and efficient zooming and panning */
  var fly = null;
  function flyTo(x, y, k, o) {
    o = o || {}; stopFly(false); vel = null;
    k = clamp(k, kHome * .82, kMax);
    return new Promise(function (done) {
      if (still() || o.ms === 0) { cam.x = x; cam.y = y; cam.k = k; dirty(); fadeIn = still() ? 0 : 1; emitCam(); done(true); return; }
      var ref = Math.min(free().w, free().h), w0 = ref / cam.k, w1 = ref / k, u1 = Math.hypot(x - cam.x, y - cam.y), rho = 1.25, S, u, w, r2 = rho * rho;
      if (u1 < 1e-5) { S = Math.abs(Math.log(w1 / w0)) / rho; var sg = w1 < w0 ? -1 : 1; u = function () { return 0; }; w = function (s) { return w0 * Math.exp(sg * rho * s); }; }
      else {
        var b0 = (w1 * w1 - w0 * w0 + r2 * r2 * u1 * u1) / (2 * w0 * r2 * u1), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * u1 * u1) / (2 * w1 * r2 * u1);
        var l0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0), l1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1); S = (l1 - l0) / rho;
        u = function (s) { return w0 / r2 * (Math.cosh(l0) * Math.tanh(rho * s + l0) - Math.sinh(l0)); }; w = function (s) { return w0 * Math.cosh(l0) / Math.cosh(rho * s + l0); };
      }
      fly = { t0: 0, ms: o.ms || clamp(500 + S * 620, 500, 3600), S: S, u: u, w: w, x0: cam.x, y0: cam.y, x1: x, y1: y, k1: k, d: u1, ref: ref, done: done }; dirty();
    });
  }
  function stopFly(ok) { if (fly) { var d = fly.done; fly = null; d(ok); } }
  function stepFly(now) {
    if (!fly) return; if (!fly.t0) fly.t0 = now;
    var t = clamp((now - fly.t0) / fly.ms, 0, 1), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; e = mix(t * t * (3 - 2 * t), e, .5);
    if (t >= 1) { cam.x = fly.x1; cam.y = fly.y1; cam.k = fly.k1; stopFly(true); emit('dung', view()); return; }
    var s = e * fly.S, q = fly.d ? clamp(fly.u(s) / fly.d, 0, 1) : 0; cam.x = mix(fly.x0, fly.x1, q); cam.y = mix(fly.y0, fly.y1, q); cam.k = fly.ref / fly.w(s);
  }
  function view() { return { x: cam.x, y: cam.y, zoom: cam.k / kHome, nha: Math.abs(cam.k / kHome - 1) < .04 && Math.hypot(cam.x, cam.y) < .03 }; }
  var lastCam = ''; function emitCam() { var v = view(), s = v.x.toFixed(5) + v.y.toFixed(5) + v.zoom.toFixed(4); if (s !== lastCam) { lastCam = s; emit('xem', v); } }

  /* visibility (filters fade between two states) */
  var visA = new Float32Array(n).fill(1), visB = new Float32Array(n).fill(1), visMix = 1, visT = 0, filtering = false;
  function visOf(i) { return mix(visA[i], visB[i], visMix); }
  function loc(f) {
    var bright = false, i, t = new Float32Array(n), off = f && f.mo != null ? f.mo : .035, fn = typeof f === 'function' ? f : null;
    var has = function (l, v) { return l == null || (Array.isArray(l) ? l.indexOf(v) >= 0 : l === v); }, set = f && f.i ? new Set(f.i) : null;
    for (i = 0; i < n; i++) {
      var s = AM.s[i], q = 1;
      if (fn) { q = fn(i, s); q = q === true ? 1 : q === false || q == null ? .035 : +q; }
      else if (f) q = has(f.tt, s[5]) && has(f.thanh, s[3]) && has(f.dau, s[1]) && has(f.van, s[2]) && (!set || set.has(i)) ? 1 : off;
      t[i] = clamp(q, 0, 2); if (s[5] === 2 && t[i] > .5) bright = true;
    }
    onlyDark = !!f && !bright; // only the unborn left: let the eyes adapt to the dark
    for (i = 0; i < n; i++) visA[i] = visOf(i);
    visB = t; visMix = still() ? 1 : 0; visT = 0; filtering = !!f; if (rend) rend.vis(); labelsAt = 0; dirty();
  }

  /* renderers */
  var onlyDark = false, fog = 1, dark = 0; // filter state, eased
  var rend = null, canGL = opts.webgl !== false, light = null;
  function glRenderer() {
    var gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.giuKhung });
    if (!gl) return null;
    var hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); if (!hp || !hp.precision) return null;
    var star = program(gl, VS_STAR, FS_STAR), neb = program(gl, VS_NEB, FS_NEB), bake = program(gl, VS_QUAD, FS_BAKE);
    var maxP = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1], maxT = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var pos = new Float32Array(n * 3), col = new Uint8Array(n * 4), q = new Uint8Array(n * 4), i;
    for (i = 0; i < n; i++) {
      pos[i * 3] = L.X[i]; pos[i * 3 + 1] = L.Y[i]; pos[i * 3 + 2] = L.Z[i];
      var c = L.S[i] === 2 ? COL[L.T[i]] : L.S[i] === 1 ? [0, 1, 2].map(function (j) { return mix(DUST[j], COL[L.T[i]][j], .45); }) : DUST;
      col[i * 4] = c[0] * 255; col[i * 4 + 1] = c[1] * 255; col[i * 4 + 2] = c[2] * 255; col[i * 4 + 3] = L.M[i] * 255;
      q[i * 4] = L.S[i] * 127.5; q[i * 4 + 3] = hash(i) * 255;
    }
    var bp = gl.createBuffer(), bc = gl.createBuffer(), bq = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bc); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
    function vis() { for (var i = 0; i < n; i++) { q[i * 4 + 1] = visA[i] * 127.5; q[i * 4 + 2] = visB[i] * 127.5; } gl.bindBuffer(gl.ARRAY_BUFFER, bq); gl.bufferData(gl.ARRAY_BUFFER, q, gl.DYNAMIC_DRAW); }
    vis();
    // bake the glow
    var tex = function (w, h, data, f) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    var N = 256; light = light || lightMap(L, N); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    var lt = tex(N, N, light), size = opts.nenPx || (maxT >= 4096 && Math.min(screen.width, screen.height) > 600 ? 2048 : 1024), nt = tex(size, size, null, gl.LINEAR_MIPMAP_LINEAR), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, nt, 0); gl.viewport(0, 0, size, size);
    gl.useProgram(bake.p); gl.bindTexture(gl.TEXTURE_2D, lt); gl.uniform1i(bake.u.uL, 0); gl.uniform3fv(bake.u.uN, nen); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(bake.a.aP); gl.vertexAttribPointer(bake.a.aP, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(lt);
    gl.bindTexture(gl.TEXTURE_2D, nt); gl.generateMipmap(gl.TEXTURE_2D); gl.disableVertexAttribArray(bake.a.aP);
    function camU(p) { gl.uniform4f(p.u.uCam, cam.x, cam.y, cam.k, 0); gl.uniform4f(p.u.uRot, R.cs, R.sn, R.cr, R.sr); gl.uniform2f(p.u.uTilt, R.ct, R.st); gl.uniform4f(p.u.uView, W, H, ox, oy); }
    return { ten: 'webgl', vis: vis, ve: function (time, dim) {
      var z = cam.k / kHome; fog += ((onlyDark ? .16 : filtering ? .30 : 1) - fog) * (still() ? 1 : .06); dark += ((onlyDark ? 1 : 0) - dark) * (still() ? 1 : .06);
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(nen[0], nen[1], nen[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
      gl.useProgram(neb.p); camU(neb); gl.bindTexture(gl.TEXTURE_2D, nt); gl.uniform1i(neb.u.uT, 0); gl.uniform3fv(neb.u.uN, nen); gl.uniform1f(neb.u.uG, mix(1, .11, smooth(.3, 1.95, Math.log(z))) * mix(1, .42, dim) * fog);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(neb.a.aP); gl.vertexAttribPointer(neb.a.aP, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(neb.a.aP);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(star.p); camU(star);
      var small = clamp(Math.min(W, H) / 700, .62, 1.15);
      gl.uniform4f(star.u.uS, dpr * small, Math.max(z, .5), still() ? 0 : time, visMix); gl.uniform4f(star.u.uE, mix(1, .5, dim), mix(1, .5, dim), Math.min(maxP, 220), dark);
      gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.enableVertexAttribArray(star.a.aP); gl.vertexAttribPointer(star.a.aP, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bc); gl.enableVertexAttribArray(star.a.aC); gl.vertexAttribPointer(star.a.aC, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, bq); gl.enableVertexAttribArray(star.a.aQ); gl.vertexAttribPointer(star.a.aQ, 4, gl.UNSIGNED_BYTE, true, 0, 0);
      gl.drawArrays(gl.POINTS, 0, n); [star.a.aP, star.a.aC, star.a.aQ].forEach(function (a) { gl.disableVertexAttribArray(a); }); stats.ve = 2;
    } };
  }
  function flatRenderer() { // no WebGL: same sky, plain canvas
    var c = canvas.getContext('2d'); if (!c) return { ten: 'khong', vis: function () {}, ve: function () {} };
    var N = 256, im = document.createElement('canvas'), k; light = light || lightMap(L, N); im.width = im.height = N; var ic = im.getContext('2d'), d = ic.createImageData(N, N);
    for (k = 0; k < N * N; k++) { var u = light[k * 4 + 3] / 255; u = u * u * 22; for (var j = 0; j < 3; j++) { var l = light[k * 4 + j] / 255; d.data[k * 4 + j] = l * l * 120 + u * [.4, .6, 1][j] + 1.5; } d.data[k * 4 + 3] = 255; } ic.putImageData(d, 0, 0);
    var ord = Array.from({ length: n }, function (_, i) { return i; }), css = COL.map(function (x) { return rgba(pale(x, .2), 1); });
    return { ten: '2d', vis: function () {}, ve: function (time, dim) {
      var z = cam.k / kHome, g = .8 * Math.pow(z, .36), i, a, K = cam.k;
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = rgba(nen, 1); c.fillRect(0, 0, canvas.width, canvas.height);
      var o = toScreen(0, 0, 0), ex = toScreen(1, 0, 0), ey = toScreen(0, 1, 0); c.setTransform(dpr * (ex[0] - o[0]), dpr * (ex[1] - o[1]), dpr * (ey[0] - o[0]), dpr * (ey[1] - o[1]), dpr * o[0], dpr * o[1]);
      c.globalAlpha = mix(1, .4, smooth(.2, 2.6, Math.log(z))) * mix(1, .55, dim); c.drawImage(im, -HALF, -HALF, HALF * 2, HALF * 2); c.globalCompositeOperation = 'lighter'; var bg = c.createRadialGradient(0, 0, 0, 0, 0, .3); bg.addColorStop(0, 'rgba(255,226,186,.85)'); bg.addColorStop(.18, 'rgba(255,205,150,.42)'); bg.addColorStop(.5, 'rgba(255,190,140,.10)'); bg.addColorStop(1, 'rgba(255,190,140,0)'); c.fillStyle = bg; c.fillRect(-.3, -.3, .6, .6); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalCompositeOperation = 'lighter';
      for (var pass = 0; pass < 2; pass++) for (i = 0; i < n; i++) {
        if ((L.S[i] === 2) !== (pass === 1)) continue; var p = toScreen(L.X[i], L.Y[i], L.Z[i]); if (p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) continue;
        a = visOf(i); if (a < .02) continue; var m = L.M[i];
        if (!pass) { c.globalAlpha = clamp(.22 * a * (1 + L.S[i] * .7) * mix(1, .5, dim), 0, 1); c.fillStyle = '#8ea8dc'; c.fillRect(p[0] - .5, p[1] - .5, 1.1, 1.1); }
        else if (m < .3) { c.globalAlpha = clamp((.3 + m * 1.6) * a * mix(1, .45, dim), 0, 1); c.fillStyle = css[L.T[i]]; var s = .9 * g + .3; c.fillRect(p[0] - s / 2, p[1] - s / 2, s, s); }
        else { var r = (1 + 5 * m * m) * g * 2.2; c.globalAlpha = clamp((.45 + .6 * m) * a * mix(1, .45, dim), 0, 1); c.drawImage(glow(L.T[i]), p[0] - r, p[1] - r, r * 2, r * 2); }
      }
      c.globalAlpha = 1; stats.ve = n;
    } };
  }
  var glows = {}; function glow(t) { // soft sprite used for pulses, lines and the 2D fallback
    if (glows[t]) return glows[t]; var g = document.createElement('canvas'); g.width = g.height = 96; var c = g.getContext('2d'), G = c.createRadialGradient(48, 48, 0, 48, 48, 48), k = COL[t] || [1, 1, 1];
    G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.10, rgba(pale(k, .7), .95)); G.addColorStop(.22, rgba(k, .42)); G.addColorStop(.5, rgba(k, .10)); G.addColorStop(1, rgba(k, 0)); c.fillStyle = G; c.fillRect(0, 0, 96, 96); return glows[t] = g;
  }

  /* labels */
  var order = Array.from({ length: n }, function (_, i) { return i; }).sort(function (a, b) { return (L.S[b] - L.S[a]) || ((AM.s[a][4] || 1e9) - (AM.s[b][4] || 1e9)) || hash(a) - hash(b); });
  var kin = new Set(AM.kin || []); // never volunteered as a label from afar; shown when the visitor is close or points at it
  var shown = new Map(), labelsAt = 0, boxes = [], rimeShown = new Map(), widths = new Map();
  function textW(s, font) { var k = font + '|' + s, w = widths.get(k); if (w == null) { octx.font = font; w = octx.measureText(s).width; if (widths.size > 9000) widths.clear(); widths.set(k, w); } return w; }
  function hits(b) { for (var i = 0; i < boxes.length; i++) { var c = boxes[i]; if (b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]) return true; } return false; }
  function starPx(i) { var z = Math.pow(cam.k / kHome, .46); return L.S[i] === 2 ? (.5 + 2.1 * L.M[i] * L.M[i]) * z * 1.3 * (1 + .55 * smooth(2, 7, cam.k / kHome)) : 1.4 * z; }
  function fontOf(i) { var z = cam.k / kHome, b = L.S[i] === 2 ? L.M[i] : 0; return Math.round(clamp(10.5 + 1.2 * Math.log(z) + 5.5 * b, 11, 20)); }
  function planLabels() {
    var z = cam.k / kHome, cell = L.dr * cam.k, i, j, p, next = new Map(), looked = 0; boxes = [];
    var ps = new Set(path ? path.ids : []); if (hover >= 0) ps.add(hover); if (focus >= 0) ps.add(focus);
    ps.forEach(function (i) { p = toScreen(L.X[i], L.Y[i], L.Z[i]); boxes.push([p[0] - 34, p[1] - 30, p[0] + 60, p[1] + 26]); });
    [inset.top && [0, 0, W, inset.top], inset.bottom && [0, H - inset.bottom, W, H], inset.left && [0, 0, inset.left, H], inset.right && [W - inset.right, 0, W, H]].forEach(function (b) { if (b) boxes.push(b); });
    che.concat(names).forEach(function (b) { boxes.push(b); });
    var budget = z < 1.35 ? 0 : Math.round(clamp(W * H / 9000, 26, 170) * smooth(Math.log(1.2), Math.log(4.5), Math.log(z)) * (path ? .22 : 1));
    var maxM = z < 2 ? .42 : z < 3.2 ? .25 : z < 5 ? .08 : -1;
    var tryOne = function (i, keep) {
      if (visOf(i) < .4 && visB[i] < .4 || ps.has(i)) return; if (kin.has(i) && cell < 24) return;
      p = toScreen(L.X[i], L.Y[i], L.Z[i]); if (p[0] < 8 || p[1] < 10 || p[0] > W - 20 || p[1] > H - 10) return;
      var fs = fontOf(i), w = textW(AM.s[i][0], fs + 'px ' + nhan), o = starPx(i) + 4, pad = keep ? 1 : 4, b = [p[0] + o - pad, p[1] - fs * .62 - pad, p[0] + o + w + pad, p[1] + fs * .62 + pad];
      if (hits(b)) return; boxes.push(b); boxes.push([p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3]); next.set(i, 1);
    };
    if (budget) {
      shown.forEach(function (a, i) { if (a.to && next.size < budget && (L.S[i] === 2 ? L.M[i] >= maxM : cell > 11)) tryOne(i, true); });
      for (j = 0; j < n && next.size < budget; j++) { i = order[j]; if (next.has(i)) continue; if (L.S[i] === 2 ? L.M[i] < maxM : cell < 13) { if (L.S[i] === 2) continue; break; } tryOne(i, false); }
    }
    shown.forEach(function (a) { a.to = 0; }); next.forEach(function (_, i) { var a = shown.get(i); if (a) a.to = 1; else shown.set(i, { a: 0, to: 1 }); });
  }
  var names = [];
  function spaced(s, x, y, ang, font, gap) { // letter-spaced word, centred, laid along a direction
    octx.save(); octx.translate(x, y); octx.rotate(ang); octx.font = font; octx.textAlign = 'left'; var g = Array.from(s.normalize('NFC')), w = 0; g.forEach(function (c) { w += octx.measureText(c).width + gap; }); w -= gap; var q = -w / 2;
    g.forEach(function (c) { octx.fillText(c, q, 0); q += octx.measureText(c).width + gap; }); octx.restore(); return w;
  }
  function drawNames(z) { // tones at the arm ends, vowels along the arms, then single rimes
    var under = function (b) { return che.some(function (c) { return b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]; }); }; names = []; var a = clamp(1.25 - Math.max(0, Math.log(z)) * 1.05, 0, 1) * (path ? .45 : 1), t, i, p, small = Math.min(W, H) < 560;
    octx.textBaseline = 'middle';
    if (opts.tenThanh !== false && a > .02) for (t = 0; t < 6; t++) {
      var end = t >= 4 ? 1.0 : L.endFree, q = polar(end + (t >= 4 ? .045 : .06), ARM_OF_TONE[t], .06); p = toScreen(q[0], q[1], 0);
      var f = small ? 13 : 16, w = textW(TONE_NAMES[t], 'italic ' + f + 'px ' + serif) + 14; p[0] = clamp(p[0], w / 2 + 10, W - w / 2 - 10); p[1] = clamp(p[1], inset.top + 16, H - inset.bottom - 16);
      if (under([p[0] - w / 2, p[1] - f, p[0] + w / 2, p[1] + f])) continue;
      octx.globalAlpha = a * .92; octx.fillStyle = rgba(pale(COL[t], .25), 1); octx.shadowColor = 'rgba(0,2,8,.9)'; octx.shadowBlur = 8; spaced(TONE_NAMES[t], p[0], p[1], 0, 'italic ' + f + 'px ' + serif, small ? 1.2 : 2); octx.shadowBlur = 0;
      names.push([p[0] - w / 2, p[1] - f, p[0] + w / 2, p[1] + f]);
    }
    var gv = smooth(Math.log(1.35), Math.log(1.9), Math.log(z)) * (1 - smooth(Math.log(3.4), Math.log(5), Math.log(z))) * (path ? .15 : 1), rv = smooth(Math.log(4.2), Math.log(6), Math.log(z)) * (path ? .3 : 1);
    var put = function (word, r, t, alpha, fs) {
      var q = polar(r, ARM_OF_TONE[t], .60), p = toScreen(q[0], q[1], 0); if (p[0] < 14 || p[1] < inset.top + 12 || p[0] > W - 14 || p[1] > H - inset.bottom - 12) return;
      var font = 'italic ' + fs + 'px ' + serif, w = textW(word, font), b = [p[0] - w / 2 - 5, p[1] - fs * .7, p[0] + w / 2 + 5, p[1] + fs * .7];
      if (under(b)) return; for (var i = 0; i < names.length; i++) { var c = names[i]; if (b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]) return; }
      names.push(b); octx.globalAlpha = alpha; octx.fillStyle = rgba(pale(COL[t], .15), 1); octx.textAlign = 'center'; octx.font = font; octx.fillText(word, p[0], p[1]);
    };
    if (gv > .02) for (t = 0; t < 6; t++) L.groups.forEach(function (g) { if (!g.stop || t >= 4) put(g.stop ? g.w + '…' : g.w, L.rad((g.a + g.b) / 2), t, gv * .85, 17); });
    if (rv > .02) for (t = 0; t < 6; t++) L.info.forEach(function (r) { if (!r.stop || t >= 4) put(r.w, L.rad(L.slot[r.id]), t, rv * .72, 14); });
    octx.globalAlpha = 1;
  }

  /* constellation */
  var path = null, old = null, pulses = [], hover = -1, focus = -1, dim = 0, dimT = 0;
  function P(i) { return toScreen(L.X[i], L.Y[i], L.Z[i]); }
  function chom(ids, o) {
    o = o || {}; ids = ids.filter(function (i) { return i >= 0 && i < n; });
    if (path && ids.length >= path.ids.length && path.ids.every(function (v, j) { return v === ids[j]; })) { // the same figure, longer: carry on drawing
      var p0 = path; if (ids.length > p0.ids.length && !p0.ok) p0.xong = new Promise(function (r) { p0.ok = r; }); while (p0.seg.length < ids.length) p0.seg.push(0); p0.ids = ids; p0.auto = !o.tay; labelsAt = 0; if (o.khung !== false) khung(ids, { ms: o.msKhung });
      if (still() && p0.auto) { step(p0, ids.length - 1); p0.seg.fill(1); } dirty(); return { ids: ids, buoc: function (k) { if (path === p0) step(p0, k); }, xong: p0.xong };
    }
    if (path) { old = path; old.out = 0; stopPath(path); }
    if (!ids.length) { path = null; dimT = 0; dirty(); return { ids: ids, buoc: function () {}, xong: Promise.resolve(false) }; }
    var me = path = { ids: ids, at: -1, seg: ids.map(function () { return 0; }), auto: !o.tay, ms: o.ms || 620, t: 1e9, born: 0, alpha: 1, nhan: o.nhan !== false, run: 0, on: o.onToi };
    var ok; me.xong = new Promise(function (r) { ok = r; }); me.ok = ok; dimT = o.mo != null ? o.mo : 1; labelsAt = 0;
    if (o.khung !== false) khung(ids, { ms: o.msKhung }); if (still() && me.auto) { step(me, ids.length - 1); me.seg.fill(1); }
    dirty(); return { ids: ids, buoc: function (k) { if (path === me) step(me, k); }, xong: me.xong };
  }
  function stopPath(p) { if (p.ok) { p.ok(false); p.ok = null; } }
  function step(p, k) { k = clamp(k, 0, p.ids.length - 1); for (var j = Math.max(0, p.at + 1); j < k; j++) p.seg[j] = Math.max(p.seg[j], .001); if (k < p.at) { for (j = k; j < p.seg.length; j++) p.seg[j] = 0; } p.at = k; if (p.seg[k] <= 0) p.seg[k] = still() ? 1 : .001; if (k === 0) { p.seg[0] = 1; arrive(p, 0); } if (still() && k) arrive(p, k); dirty(); }
  function arrive(p, k) { nhipDap(p.ids[k]); if (p.on) p.on(k, p.ids[k]); if (k === p.ids.length - 1 && p.ok) { p.ok(true); p.ok = null; } }
  function xoa() { if (path) { stopPath(path); old = path; old.out = 0; path = null; } dimT = 0; labelsAt = 0; dirty(); }
  function nhipDap(i, o) { if (i < 0 || i >= n || pulses.some(function (u) { return u.i === i && u.t < .22; })) return; pulses.push({ i: i, t: 0, s: (o && o.manh) || 1 }); if (pulses.length > 24) pulses.shift(); dirty(); }
  function khung(ids, o) {
    o = o || {}; var save = { x: cam.x, y: cam.y, k: cam.k }, sox = ox, soy = oy, f = free(), pad = o.le != null ? o.le : Math.min(90, f.w * .16), lo = Math.log(kHome * .9), hi = Math.log(Math.min(kMax, 13 / L.dr)), best = null, it, c;
    ox = oxT; oy = oyT; // solve with the final offsets
    var fit = function (k) { cam.k = k; setRot(); cam.x = cam.y = 0; var bb; for (var r = 0; r < 3; r++) { bb = [1e9, 1e9, -1e9, -1e9]; ids.forEach(function (i) { var p = P(i); bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); }); var w = toWorld((bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2); cam.x = w[0]; cam.y = w[1]; } return bb[2] - bb[0] < f.w - pad * 2 && bb[3] - bb[1] < f.h - pad * 1.5 ? { x: cam.x, y: cam.y, k: k } : null; };
    for (it = 0; it < 12; it++) { var m = (lo + hi) / 2; c = fit(Math.exp(m)); if (c) { best = c; lo = m; } else hi = m; }
    if (!best) best = { x: 0, y: 0, k: kHome }; cam.x = save.x; cam.y = save.y; cam.k = save.k; ox = sox; oy = soy; setRot(); return flyTo(best.x, best.y, best.k, o);
  }
  function drawPath(p, a) {
    var ids = p.ids, j, pt = ids.map(P); octx.lineCap = 'round';
    for (j = 1; j < ids.length; j++) {
      var g = p.seg[j]; if (g <= 0) continue; var A = pt[j - 1], B = pt[j], dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy); if (d < 2) continue;
      var gap = Math.min(9, d * .2) / d, e = 1 - Math.pow(1 - g, 2.2), s0 = gap, s1 = mix(gap, 1 - gap, e), x0 = A[0] + dx * s0, y0 = A[1] + dy * s0, x1 = A[0] + dx * s1, y1 = A[1] + dy * s1;
      var gr = octx.createLinearGradient(A[0], A[1], B[0], B[1]); gr.addColorStop(0, rgba(pale(COL[L.T[ids[j - 1]]], .35), 1)); gr.addColorStop(1, rgba(pale(COL[L.T[ids[j]]], .35), 1)); octx.strokeStyle = gr;
      var beo = ids.length < 7 ? 1.9 : 1.3; octx.globalAlpha = a * .13; octx.lineWidth = 9; octx.beginPath(); octx.moveTo(x0, y0); octx.lineTo(x1, y1); octx.stroke(); octx.globalAlpha = a * .85; octx.lineWidth = beo; octx.stroke();
      if (g < 1) { octx.globalAlpha = a; var h = glow(L.T[ids[j]]); octx.drawImage(h, x1 - 17, y1 - 17, 34, 34); }
    }
    if (p.at >= ids.length - 1 && p.seg[ids.length - 1] >= 1 && ids.length > 1 && !still()) { // a light keeps walking the figure
      var len = [], tot = 0; for (j = 1; j < ids.length; j++) { var l = Math.hypot(pt[j][0] - pt[j - 1][0], pt[j][1] - pt[j - 1][1]); len.push(l); tot += l; }
      var q = (p.run * 150 % (tot + 420)); for (j = 0; j < len.length; j++) { if (q <= len[j]) { var f = q / (len[j] || 1), x = mix(pt[j][0], pt[j + 1][0], f), y = mix(pt[j][1], pt[j + 1][1], f); octx.globalAlpha = a * .85; octx.drawImage(glow(L.T[ids[j]]), x - 11, y - 11, 22, 22); break; } q -= len[j]; }
    }
    var done = new Set(), taken = [];
    for (j = 0; j < ids.length; j++) {
      var i = ids[j], on = p.seg[j] >= 1; if (done.has(i)) continue; if (on || p.auto === false) done.add(i); else continue;
      var c = pt[j], r = (on ? ids.length < 7 ? 24 : 16 : 7) + starPx(i) * 1.6; octx.globalAlpha = a * (on ? 1 : .35); octx.drawImage(glow(L.T[i]), c[0] - r, c[1] - r, r * 2, r * 2);
      if (p.nhan && on) tag(i, c, a, taken, ids.length > 8 ? 17 : ids.length > 4 ? 23 : 29);
    }
    octx.globalAlpha = 1;
  }
  function tag(i, c, a, taken, fs) { // name beside a lit star; tries four sides
    if (Math.min(W, H) < 560) fs = Math.round(fs * .86); var s = AM.s[i][0], font = '500 ' + fs + 'px ' + serif, w = textW(s, font), o = starPx(i) + 11, h = fs * .62, opt = [[c[0] + o, c[1]], [c[0] - o - w, c[1]], [c[0] - w / 2, c[1] - o - h], [c[0] - w / 2, c[1] + o + h]], k, b, pick = null;
    for (k = 0; k < 4 && !pick; k++) { b = [opt[k][0] - 3, opt[k][1] - h, opt[k][0] + w + 3, opt[k][1] + h]; if (b[0] < 6 || b[2] > W - 6 || b[1] < 4 || b[3] > H - 4) continue; if (!taken.some(function (t) { return b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]; })) pick = k + 1; }
    k = (pick || 1) - 1; b = [opt[k][0] - 3, opt[k][1] - h, opt[k][0] + w + 3, opt[k][1] + h]; taken.push(b);
    octx.textAlign = 'left'; octx.textBaseline = 'middle'; octx.font = font; octx.globalAlpha = a; octx.lineJoin = 'round'; octx.strokeStyle = 'rgba(2,4,10,.8)'; octx.lineWidth = 4; octx.strokeText(s, opt[k][0], opt[k][1]); octx.fillStyle = L.S[i] === 0 ? '#b9c8e6' : rgba(pale(COL[L.T[i]], .55), 1); octx.fillText(s, opt[k][0], opt[k][1]);
  }
  function overlay(dt, now) {
    octx.setTransform(dpr2, 0, 0, dpr2, 0, 0); octx.clearRect(0, 0, W, H); var z = cam.k / kHome; drawNames(z);
    if (now - labelsAt > 140) { planLabels(); labelsAt = now; }
    var cnt = 0, k = still() ? 1 : clamp(dt / 220, 0, 1); octx.textAlign = 'left'; octx.textBaseline = 'middle'; octx.lineJoin = 'round';
    shown.forEach(function (s, i) {
      s.a = clamp(s.a + (s.to ? k : -k * 1.6), 0, 1); if (!s.to && s.a <= 0) { shown.delete(i); return; }
      var p = P(i); if (p[0] < -60 || p[1] < -10 || p[0] > W + 10 || p[1] > H + 10) return; var fs = fontOf(i), al = s.a * (L.S[i] === 2 ? .66 + .34 * L.M[i] : L.S[i] ? .62 : .52) * (path ? .34 : 1) * Math.min(1, visOf(i)); cnt++;
      octx.font = fs + 'px ' + nhan; octx.globalAlpha = al * .75; octx.strokeStyle = '#02040a'; octx.lineWidth = 3; var x = p[0] + starPx(i) + 4; octx.strokeText(AM.s[i][0], x, p[1]);
      octx.globalAlpha = al; octx.fillStyle = L.S[i] === 2 ? rgba(pale(COL[L.T[i]], .55), 1) : '#9fb0d0'; octx.fillText(AM.s[i][0], x, p[1]);
    }); stats.nhan = cnt; octx.globalAlpha = 1;
    if (old) { old.out += dt; var oa = 1 - old.out / 900; if (oa <= 0) old = null; else drawPath(old, oa * oa); }
    if (path) {
      path.run += dt / 1000; path.t += dt;
      if (path.auto && path.at < path.ids.length - 1 && (path.at < 0 ? (path.born += dt) > 350 : path.seg[path.at] >= 1 && path.t > 0)) { step(path, path.at + 1); path.t = -path.ms * .25; }
      for (var j = 1; j <= path.at; j++) if (path.seg[j] > 0 && path.seg[j] < 1) { path.seg[j] = Math.min(1, path.seg[j] + dt / (path.ms * .72)); if (path.seg[j] >= 1) arrive(path, j); }
      drawPath(path, 1);
    }
    pulses = pulses.filter(function (u) { u.t += dt / (still() ? 500 : 1100); if (u.t >= 1) return false; var p = P(u.i), e = 1 - Math.pow(1 - u.t, 3), r = (still() ? 20 : 8 + 44 * e) * u.s, b = 34 * u.s * (1 - u.t * .6); octx.globalAlpha = Math.pow(1 - u.t, 1.6); octx.drawImage(glow(L.T[u.i]), p[0] - b, p[1] - b, b * 2, b * 2); octx.globalAlpha = .7 * Math.pow(1 - u.t, 1.5); octx.strokeStyle = rgba(pale(COL[L.T[u.i]], .3), 1); octx.lineWidth = 1.3; octx.beginPath(); octx.arc(p[0], p[1], r, 0, TAU); octx.stroke(); return true; });
    [focus, hover].forEach(function (i, w) { if (i < 0 || (w && i === focus)) return; var p = P(i), r = starPx(i) + 7; octx.globalAlpha = w ? .8 : 1; octx.strokeStyle = rgba(pale(COL[L.T[i]], .4), 1); octx.lineWidth = 1.2; octx.beginPath(); octx.arc(p[0], p[1], r, 0, TAU); octx.stroke(); if (!(path && path.nhan && path.ids.some(function (x, j) { return x === i && path.seg[j] >= 1; }))) tag(i, p, 1, [], 21); });
    octx.globalAlpha = 1;
  }

  /* loop */
  var raf = 0, last = 0, need = true, visible = true, onScreen = true, lost = false, dead = false, paused = false, fadeIn = 1, slow = 0, dpr2 = 1, avg = 0;
  function dirty() { need = true; kick(); }
  function kick() { if (!raf && visible && onScreen && !lost && !dead && !paused) { raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; if (!visible || !onScreen || lost || dead || paused) return; var dt = last ? Math.min(60, now - last) : 16, gapMs = last ? now - last : 16; last = now; var t0 = performance.now(); need = false;
    if (!still()) swayT += dt / 1000; stepFly(now);
    ox += (oxT - ox) * (still() ? 1 : 1 - Math.exp(-dt / 160)); oy += (oyT - oy) * (still() ? 1 : 1 - Math.exp(-dt / 160)); if (Math.abs(oxT - ox) + Math.abs(oyT - oy) < .1) { ox = oxT; oy = oyT; } else need = true;
    if (vel && !drag) { setRot(); var a = toWorld(0, 0), b = toWorld(vel[0] * dt, vel[1] * dt); cam.x += a[0] - b[0]; cam.y += a[1] - b[1]; var f = Math.exp(-dt / 260); vel[0] *= f; vel[1] *= f; if (Math.hypot(vel[0], vel[1]) < .012) vel = null; }
    if (zoomTo) { var e = still() ? 1 : 1 - Math.exp(-dt / 85), kk = cam.k * Math.pow(zoomTo.k / cam.k, e); zoomAt(zoomTo.x, zoomTo.y, kk); if (Math.abs(Math.log(zoomTo.k / cam.k)) < .002) zoomTo = null; }
    if (!fly && !drag && limit()) need = true; setRot();
    if (visMix < 1) { visT += dt; visMix = smooth(0, 650, visT); need = true; } dim += (dimT - dim) * (still() ? 1 : 1 - Math.exp(-dt / 240));
    rend.ve(swayT, dim); overlay(dt, now); emitCam();
    var ms = performance.now() - t0; stats.khung++; stats.ms = stats.ms ? stats.ms * .95 + ms * .05 : ms; stats.msMax = Math.max(stats.msMax * .995, ms);
    // drop resolution on slow machines rather than frames
    if (opts.tuGiam !== false && gapMs < 400) { avg = avg ? avg * .95 + gapMs * .05 : gapMs; if (avg > 27) slow++; else slow = Math.max(0, slow - 2); if (slow > 60 && quality > .5) { quality = quality > .75 ? .75 : .5; slow = -60; size(); } }
    if (!still() || need || fly || vel || zoomTo || path || old || pulses.length || visMix < 1 || Math.abs(dimT - dim) > .01) kick(); else if ([].concat(Array.from(shown.values())).some(function (s) { return s.a !== s.to; })) kick(); else last = 0;
  }
  function size() {
    var r = canvas.getBoundingClientRect(), w = canvas.clientWidth || r.width, h = canvas.clientHeight || r.height; if (w < 2 || h < 2) return; var z = cam.k / kHome, first = W === 1;
    W = w; H = h; dpr2 = Math.min(window.devicePixelRatio || 1, 2.5); dpr = Math.min(dpr2, W * H > 2.2e6 ? 1.5 : 2) * quality;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); over.width = Math.round(W * dpr2); over.height = Math.round(H * dpr2);
    over.style.width = W + 'px'; over.style.height = H + 'px'; over.style.left = canvas.offsetLeft + 'px'; over.style.top = canvas.offsetTop + 'px';
    measure(); cam.k = first ? kHome : z * kHome; if (first) { ox = oxT; oy = oyT; } labelsAt = 0; dirty();
    if (!first && raf) { cancelAnimationFrame(raf); raf = 0; frame(performance.now()); } // resizing clears the canvas: repaint in the same task
  }
  function zoomAt(px, py, k) { setRot(); var w = toWorld(px, py); cam.k = clamp(k, kHome * .82, kMax); setRot(); var v = toWorld(px, py); cam.x += w[0] - v[0]; cam.y += w[1] - v[1]; }

  /* finding stars */
  function near(px, py, rad) {
    var best = -1, bs = 1e9, i, k = cam.k, a = R.cs, b = R.sn; // inlined projection: this runs over every star
    for (i = 0; i < n; i++) {
      var x = L.X[i] - cam.x, y = L.Y[i] - cam.y, u = a * x - b * y, v = (b * x + a * y) * R.ct - L.Z[i] * R.st, dx = ox + k * (R.cr * u - R.sr * v) - px; if (dx > rad || dx < -rad) continue;
      var dy = oy + k * (R.sr * u + R.cr * v) - py; if (dy > rad || dy < -rad) continue; var d = Math.sqrt(dx * dx + dy * dy); if (d > rad || visOf(i) < .3) continue;
      var s = d - (L.S[i] === 2 ? 3 + 9 * L.M[i] : 0) * Math.min(1, rad / 22); if (s < bs) { bs = s; best = i; }
    }
    return best;
  }
  function neighbour(from, dx, dy) {
    var p = P(from), best = -1, bs = 1e9, i, reach = Math.max(260, L.dr * cam.k * 12);
    for (i = 0; i < n; i++) { if (i === from || visOf(i) < .3) continue; var q = P(i), x = q[0] - p[0], y = q[1] - p[1], al = x * dx + y * dy; if (al < 1.5 || al > reach) continue; var ac = Math.abs(x * dy - y * dx); if (ac > al * 1.1) continue; var s = al + ac * 2.2 - (L.S[i] === 2 ? 2 : 0); if (s < bs) { bs = s; best = i; } }
    return best;
  }
  function setHover(i, how) { if (i === hover) return; hover = i; labelsAt = 0; emit('hover', i, how); dirty(); }
  function goFocus(i) { if (i < 0) return; focus = i; hover = -1; var s = AM.s[i]; live.textContent = s[0] + ', thanh ' + TONE_NAMES[s[3]] + (s[5] === 0 ? ', chưa ra đời' : ''); emit('hover', i, 'phim'); labelsAt = 0;
    var p = P(i), m = 90; if (cam.k * L.dr < 9) flyTo(L.X[i], L.Y[i], 15 / L.dr); else if (p[0] < inset.left + m || p[0] > W - inset.right - m || p[1] < inset.top + m || p[1] > H - inset.bottom - m) flyTo(L.X[i], L.Y[i], cam.k, { ms: 420 }); dirty(); }

  /* input */
  var active = !!opts.ngay, pts = new Map(), drag = null, vel = null, zoomTo = null, tapT = 0, tapP = null;
  var manual = fixed || !!opts.tuTay; // a full-page backdrop never takes the wheel or the finger by itself: the page calls tuongTac(true)
  function setActive(v) { if (manual) { canvas.tabIndex = v ? 0 : -1; if (v) canvas.removeAttribute('aria-hidden'); else canvas.setAttribute('aria-hidden', 'true'); } canvas.style.touchAction = v || opts.ngay ? 'none' : 'pan-y'; if (v === active) return; active = v; emit('kichhoat', v); }
  canvas.style.touchAction = active ? 'none' : 'pan-y'; canvas.style.cursor = 'grab'; canvas.style.userSelect = canvas.style.webkitUserSelect = 'none'; canvas.style.webkitTapHighlightColor = 'transparent';
  function at(e) { var r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function interrupt() { stopFly(false); zoomTo = null; vel = null; }
  var L_ = []; function listen(t, e, f, o) { t.addEventListener(e, f, o); L_.push(function () { t.removeEventListener(e, f, o); }); }
  listen(canvas, 'pointerdown', function (e) {
    if (e.button > 0) return; var p = at(e); pts.set(e.pointerId, p); try { canvas.setPointerCapture(e.pointerId); } catch (_) {} interrupt(); setRot();
    if (pts.size === 1) drag = { p0: p, p: p, t: e.timeStamp, moved: 0, v: [0, 0], type: e.pointerType }; else if (pts.size === 2) { var a = Array.from(pts.values()); drag = { pinch: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), mid: [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], moved: 99 }; } dirty();
  });
  listen(canvas, 'pointermove', function (e) {
    var p = at(e);
    if (!pts.has(e.pointerId)) { if (e.pointerType !== 'touch') { setRot(); var i = near(p[0], p[1], 22); canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'; if (focus >= 0 && i >= 0) focus = -1; setHover(i, 'chuot'); } return; }
    pts.set(e.pointerId, p); if (!drag) return; setRot();
    if (manual && !active && e.pointerType === 'touch') { drag.moved = Math.max(drag.moved, drag.p0 ? Math.hypot(p[0] - drag.p0[0], p[1] - drag.p0[1]) : 99); return; }
    if (pts.size >= 2 && drag.pinch) { var a = Array.from(pts.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), m = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2], w = toWorld(drag.mid[0], drag.mid[1]); cam.k = clamp(cam.k * d / Math.max(20, drag.pinch), kHome * .7, kMax); setRot(); var v = toWorld(m[0], m[1]); cam.x += w[0] - v[0]; cam.y += w[1] - v[1]; drag.pinch = Math.max(20, d); drag.mid = m; if (!active && !manual) setActive(true); dirty(); return; }
    if (!drag.p) return; drag.moved = Math.max(drag.moved, Math.hypot(p[0] - drag.p0[0], p[1] - drag.p0[1])); if (drag.moved < (drag.type === 'touch' ? 9 : 4)) return;
    canvas.style.cursor = 'grabbing'; setHover(-1); var A = toWorld(drag.p[0], drag.p[1]), B = toWorld(p[0], p[1]); cam.x += A[0] - B[0]; cam.y += A[1] - B[1];
    var dt = Math.max(1, e.timeStamp - drag.t), g = clamp(dt / 60, 0, 1); drag.v[0] = mix(drag.v[0], (p[0] - drag.p[0]) / dt, g); drag.v[1] = mix(drag.v[1], (p[1] - drag.p[1]) / dt, g); drag.p = p; drag.t = e.timeStamp; dirty();
  });
  function up(e) {
    if (!pts.has(e.pointerId)) return; var p = pts.get(e.pointerId); pts.delete(e.pointerId); if (!drag) return; canvas.style.cursor = 'grab';
    if (pts.size) { var r = Array.from(pts.values())[0]; drag = { p0: r, p: r, t: e.timeStamp, moved: 99, v: [0, 0], type: e.pointerType }; return; }
    var d = drag; drag = null; if (e.type === 'pointercancel') { dirty(); return; }
    if (d.p && d.moved < (d.type === 'touch' ? 9 : 4)) {
      if (!active && !manual) setActive(true); var now = e.timeStamp, dbl = now - tapT < 320 && tapP && Math.hypot(p[0] - tapP[0], p[1] - tapP[1]) < 30; tapT = dbl ? 0 : now; tapP = p; setRot();
      if (dbl) { zoomTo = { x: p[0], y: p[1], k: clamp(cam.k * 2.4, kHome, kMax) }; dirty(); return; }
      var i = near(p[0], p[1], d.type === 'touch' ? 34 : 24); focus = -1; setHover(i, d.type === 'touch' ? 'cham' : 'chuot'); if (i >= 0) nhipDap(i); emit('chon', i, d.type);
    } else if (d.v && e.timeStamp - d.t < 110 && !still()) vel = d.v; dirty();
  }
  listen(canvas, 'pointerup', up); listen(canvas, 'pointercancel', up);
  listen(canvas, 'pointerleave', function (e) { if (!pts.size && e.pointerType !== 'touch') setHover(-1); });
  listen(canvas, 'wheel', function (e) {
    if (!active && !e.ctrlKey) return; var out = e.deltaY > 0, base = zoomTo ? zoomTo.k : cam.k; if (out && !e.ctrlKey && base <= kHome * 1.01) return; // already whole: let the page scroll on
    e.preventDefault(); var p = at(e), d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1); d = clamp(d, -160, 160); stopFly(false); vel = null; zoomTo = { x: p[0], y: p[1], k: clamp(base * Math.exp(-d * (e.ctrlKey ? .011 : .0021)), out && !e.ctrlKey ? kHome : kHome * .82, kMax) }; dirty();
  }, { passive: false });
  listen(document, 'pointerdown', function (e) { if (active && !manual && !opts.ngay && e.target !== canvas && !(opts.cungSky && e.target.closest && e.target.closest(opts.cungSky))) setActive(false); }, true);
  listen(canvas, 'keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; var k = e.key, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], c = [oxT, oyT]; setRot();
    if (d) { if (focus < 0) { goFocus(hover >= 0 ? hover : near(c[0], c[1], cam.k < kHome * 2 ? 200 : 120)); } else goFocus(neighbour(focus, d[0], d[1])); }
    else if (k === '+' || k === '=') { zoomTo = { x: c[0], y: c[1], k: clamp(cam.k * 1.6, kHome, kMax) }; dirty(); } else if (k === '-' || k === '_') { zoomTo = { x: c[0], y: c[1], k: clamp(cam.k / 1.6, kHome, kMax) }; dirty(); }
    else if (k === '0' || k === 'Home') veNha(); else if (k === 'Enter' || k === ' ') { var i = focus >= 0 ? focus : hover; if (i < 0) return; nhipDap(i); emit('chon', i, 'phim'); }
    else if (k >= '1' && k <= '6' && focus >= 0) { var o = doiThanh(focus, +k - 1); if (o >= 0) goFocus(o); else return; }
    else if (k === 'Escape') { if (focus >= 0 || hover >= 0) { focus = -1; setHover(-1); emit('hover', -1, 'phim'); dirty(); } else if (!manual) setActive(false); return; } else return;
    e.preventDefault();
  });
  listen(canvas, 'blur', function () { if (focus >= 0) { focus = -1; dirty(); } });
  listen(document, 'visibilitychange', function () { visible = !document.hidden; last = 0; kick(); });
  listen(canvas, 'webglcontextlost', function (e) { e.preventDefault(); lost = true; if (raf) { cancelAnimationFrame(raf); raf = 0; } });
  listen(canvas, 'webglcontextrestored', function () { lost = false; rend = glRenderer() || rend; last = 0; dirty(); });
  if (mq.addEventListener) listen(mq, 'change', dirty);
  var ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(canvas); listen(window, 'resize', size);
  var io = window.IntersectionObserver ? new IntersectionObserver(function (es) { var e = es[es.length - 1]; onScreen = e.isIntersecting; if (active && !opts.ngay && e.intersectionRatio < .3) setActive(false); last = 0; kick(); }, { threshold: [0, .3] }) : null; if (io) io.observe(canvas);

  /* public */
  function bay(i, o) { o = o || {}; if (i < 0 || i >= n) return Promise.resolve(false); return flyTo(L.X[i], L.Y[i], o.zoom ? o.zoom * kHome : 25 / L.dr, o).then(function (ok) { if (ok && o.chon) { focus = i; dirty(); } return ok; }); }
  function veNha(o) { return flyTo(0, 0, kHome, o); }
  function doiThanh(i, t) { var s = AM.s[i], j = L.index.get((s[1] * 512 + s[2]) * 8 + t); return j == null ? -1 : j; }
  // fly from star to star, lighting each, then step back to show the whole figure. onToi(k,i) may return a promise (e.g. the voice).
  async function dan(ids, o) {
    o = o || {}; ids = ids.filter(function (i) { return i >= 0; }); if (!ids.length) return false; var c = chom(ids, { tay: true, khung: false, mo: o.mo != null ? o.mo : .3, ms: (o.ms || 1250) / .72 }), me = path, k;
    for (k = 0; k < ids.length; k++) { if (k && !still()) step(me, k); var ok = await bay(ids[k], { ms: o.ms, zoom: o.zoom || 4.2 }); /* the line follows the camera */ if (path !== me) return false; if (!ok && o.dungKhiCham) return false; c.buoc(k); if (k) me.seg[k] = 1, arrive(me, k); if (o.onToi) await o.onToi(k, ids[k]); if (path !== me) return false; }
    if (o.khung !== false) await khung(ids, { ms: o.msKhung }); return true;
  }
  rend = null; if (canGL) try { rend = glRenderer(); } catch (e) { if (window.console) console.warn(e); } if (!rend) {
    if (canGL && canvas.getContext('2d') === null) { var c2 = canvas.cloneNode(false); /* context type is fixed once taken */ c2.style.pointerEvents = 'none'; c2.style.position = 'absolute'; c2.removeAttribute('id'); c2.removeAttribute('tabindex'); c2.setAttribute('aria-hidden', 'true'); parent.insertBefore(c2, over); var real = canvas; rend = (function () { var hold = canvas; canvas = c2; var r = flatRenderer(); canvas = hold; var ve = r.ve; r.ve = function (a, b) { c2.width = real.width; c2.height = real.height; c2.style.left = real.offsetLeft + 'px'; c2.style.top = real.offsetTop + 'px'; c2.style.width = W + 'px'; c2.style.height = H + 'px'; ve(a, b); }; return r; })(); } else rend = flatRenderer(); }
  size(); setRot();
  var api = {
    bay: bay, veNha: veNha, chom: chom, dan: dan, xoa: xoa, loc: loc, nhipDap: nhipDap, khung: khung, doiThanh: doiThanh,
    buoc: function (k) { if (path) step(path, k); },
    tim: function (a, b) { if (typeof a === 'function') { on('hover', a); if (b) on('chon', b); else on('chon', a); } else if (a) { if (a.onHover) on('hover', a.onHover); if (a.onPick) on('chon', a.onPick); } },
    khi: on, // 'xem' {x,y,zoom,nha} | 'dung' | 'hover' (i, how) | 'chon' (i, how) | 'kichhoat' (bool)
    viTri: function (i) { setRot(); var p = P(i); return { x: p[0], y: p[1], trong: p[0] >= inset.left && p[1] >= inset.top && p[0] <= W - inset.right && p[1] <= H - inset.bottom }; },
    gan: function (x, y, r) { setRot(); return near(x, y, r || 24); },
    chua: function (r) { inset = { top: r && r.top || 0, right: r && r.right || 0, bottom: r && r.bottom || 0, left: r && r.left || 0 }; che = (r && r.o || []).map(function (q) { var x = q.x != null ? q.x : q.left, y = q.y != null ? q.y : q.top; return [x - 8, y - 6, x + q.width + 8, y + q.height + 6]; }); // o: DOMRects of text lying over the sky; no label goes under them
      var z = cam.k / kHome; measure(); if (!fly && Math.abs(z - 1) < .02 && Math.hypot(cam.x, cam.y) < .02) flyTo(0, 0, kHome, { ms: 500 }); labelsAt = 0; dirty(); },
    tam: function (p) { var home = view().nha && !fly; tamO = p ? { x: p.x, y: p.y } : null; measure(); if (home) flyTo(0, 0, kHome, { ms: 700 }); else if (!fly) cam.k = Math.max(cam.k, kHome); labelsAt = 0; dirty(); },
    dung: function (v) { paused = v !== false; last = 0; if (!paused) { labelsAt = 0; dirty(); } },
    tuongTac: function (v) { manual = true; setActive(v !== false); },
    kichHoat: setActive, xemO: view, phong: function (f) { zoomTo = { x: oxT, y: oyT, k: clamp((zoomTo ? zoomTo.k : cam.k) * f, kHome, kMax) }; stopFly(false); dirty(); },
    mau: COL.map(hexOf), thongKe: function () { return Object.assign({ bo: rend.ten, dpr: dpr }, stats); }, ve: size,
    dong: function () { dead = true; if (raf) cancelAnimationFrame(raf); L_.forEach(function (f) { f(); }); if (ro) ro.disconnect(); if (io) io.disconnect(); over.remove(); live.remove(); }
  };
  api['veNhà'] = veNha; Object.keys(api).forEach(function (k) { if (k !== 'mo') window.Troi[k] = api[k]; }); // the page may call Troi.bay(...) directly
  return api;
}
window.Troi = { mo: mo, MAU: COL.map(hexOf), _bo: layout };
})();
