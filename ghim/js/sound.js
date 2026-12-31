/* Bàn ghim – Ghim.Sound
 * Everything is synthesised with plain arithmetic on Float32Arrays (48 kHz), so the live preview, the exported film and the Node tests
 * all run the very same mixer. Nothing depends on Math.random or the clock: same film -> same samples.
 *
 *   Sound.mix({film, events, voice, music, duration, onProgress, signal}) -> Promise<AudioBuffer> stereo 48 kHz   (.stats = loudness numbers)
 *   Sound.mixer(same)            -> Promise<stream {sampleRate, length, duration, numberOfChannels, read(from, n) -> [L, R], stats}>
 *                                   the same mix made piece by piece: give this to Export.run for long films (no 350 MB buffer)
 *   Sound.play(film, {events, voice, music, at, duration, clock, onend, onerror})   live preview, call inside a tap
 *   Sound.stop()  Sound.time() -> film seconds now audible (use it as the picture's clock)  Sound.playing()  Sound.volume(0..1)
 *   Sound.once(name, {gain, len, pan})   one sound now (buttons of the editor)
 *   Sound.decode(File|Blob|ArrayBuffer) -> Promise<AudioBuffer>      Sound.speech(AudioBuffer) -> [{tu, den}] stretches of speech
 *   Sound.align(texts, AudioBuffer) -> (no promise) [{tu, den, noi:{tu,den}, tin}]  tu/den: scene cuts without holes; noi: the spoken part; tin: 0..1 confidence
 *   Sound.bank(ctx) -> Promise<{name: AudioBuffer}>  every one-shot, mostly for listening tests
 *
 * Events: {t, name, gain? (linear), len? (s), pan? (-1..1)}. t is the moment of the contact / the start of the gesture; for 'dang' (riser)
 * t is the climax, the sound begins earlier. Unknown names are ignored (Sound.NAMES lists them, Sound.ALIAS the synonyms).
 */
(function (root) {
  'use strict';
  var G = root.Ghim = root.Ghim || {};
  var SR = 48000, TAU = Math.PI * 2, HOP = 480;            // control curves run at 100 Hz
  var sin = Math.sin, exp = Math.exp, pow = Math.pow, min = Math.min, max = Math.max, abs = Math.abs, floor = Math.floor, round = Math.round, sqrt = Math.sqrt;

  /* ================================================================== small tools */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hstr(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sm(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function db(d) { return pow(10, d / 20); }
  function lg(p) { return p > 1e-12 ? 10 * Math.log10(p) : -120; }
  function hz(m) { return 440 * pow(2, (m - 69) / 12); }
  function buf(s) { return new Float32Array(max(1, round(s * SR))); }
  function noise(s, r) { var x = buf(s); for (var i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x; }
  function add(d, s, at, g) { var o = round((at || 0) * SR), n = min(s.length, d.length - o); if (g == null) g = 1; for (var i = max(0, -o); i < n; i++) d[o + i] += s[i] * g; return d; }
  function env(x, f) { var e0 = f(0), n = x.length; for (var i = 0; i < n; i += 32) { var m = min(32, n - i), e1 = f((i + m) / SR); for (var k = 0; k < m; k++) x[i + k] *= e0 + (e1 - e0) * k / m; e0 = e1; } return x; }
  function bell(t, L, a) { return t <= 0 || t >= L ? 0 : pow(sin(Math.PI * pow(t / L, a || 1)), 2); }
  // state variable filter, f may move. type lp bp hp
  function svf(x, type, f, q) {
    var ic1 = 0, ic2 = 0, fn = typeof f === 'function', g = 0, k = 1 / (q || 0.707), a1 = 0, a2 = 0, a3 = 0;
    for (var i = 0; i < x.length; i++) {
      if (i % 32 === 0 && (fn || i === 0)) { g = Math.tan(Math.PI * clamp(fn ? f(i / SR) : f, 10, SR * 0.46) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      var v0 = x[i], v3 = v0 - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      x[i] = type === 'lp' ? v2 : type === 'bp' ? k * v1 : v0 - k * v1 - v2;
    }
    return x;
  }
  // decaying sine. t60 seconds; bend: start pitch factor falling to 1 with time constant bt
  function mode(d, at, f, a, t60, ph, bend, bt) {
    if (f > SR * 0.45) return d;
    var o = round(at * SR), n = min(d.length - o, round(t60 * SR * 1.15)), k = pow(0.001, 1 / (t60 * SR)), e = a, p = ph || 0, w = TAU * f / SR;
    if (bend) { var b = bend - 1, bk = exp(-1 / ((bt || 0.02) * SR)); for (var j = 0; j < n; j++) { d[o + j] += sin(p) * e * min(1, j / 24); p += w * (1 + b); b *= bk; e *= k; } return d; }
    var s = sin(p), c = Math.cos(p), cw = Math.cos(w) * k, sw = sin(w) * k; s *= a; c *= a;
    for (var i = 0; i < n; i++) { d[o + i] += i < 24 ? s * i / 24 : s; var s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2; }
    return d;
  }
  // band-passed noise burst
  function hit(d, at, len, f, q, a, r, atk) { var x = noise(len, r), A = atk || 0.0008; svf(x, 'bp', f, q); env(x, function (t) { return min(1, (t + 0.0003) / A) * exp(-5.5 * t / len); }); return add(d, x, at, a); }
  // paper, tape, felt: a rain of tiny snaps with heavy-tailed sizes. dens(t) snaps per second
  function crackle(d, at, len, dens, f0, f1, a, r) {
    for (var t = 0; t < len;) {
      var D = max(1, dens(t)); t += -Math.log(1 - r() * 0.9999) / D; if (t >= len) break;
      var f = f0 * pow(f1 / f0, r()), g = a * pow(r(), 3.2), n = 0.0007 + 0.003 * r() * r();
      mode(d, at + t, f, r() < 0.5 ? g : -g, n, r() * 6);
    }
    return d;
  }
  function soft(x, k) { var m = Math.tanh(k); for (var i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / m; return x; }

  /* ------------------------------------------------------------------ reverb: 8 delay lines, used for the music live and baked into the one-shots */
  var LINES = [1187, 1399, 1621, 1873, 2143, 2411, 2707, 3049];
  function Verb(size, t60, damp) {
    var L = LINES.map(function (n) { return round(n * size) | 1; }), b = L.map(function (n) { return new Float32Array(n); }), p = new Int32Array(8), lp = new Float64Array(8), y = new Float64Array(8);
    var fb = L.map(function (n) { return pow(0.001, n / (t60 * SR)); }), pre = new Float32Array(round(0.012 * SR)), pp = 0;
    // inL/inR are added to outL/outR as pure reverb
    this.run = function (iL, iR, oL, oR, n) {
      for (var i = 0; i < n; i++) {
        var s = 0, k, v;
        for (k = 0; k < 8; k++) { v = b[k][p[k]]; lp[k] += (v - lp[k]) * damp; v = lp[k] * fb[k]; y[k] = v; s += v; }
        s *= 0.25;
        var a = iL[i], c = iR[i];
        for (k = 0; k < 8; k++) { b[k][p[k]] = y[k] - s + (k & 1 ? c : a) * 0.5; if (++p[k] === L[k]) p[k] = 0; }
        oL[i] += y[0] - y[2] + y[4] - y[6]; oR[i] += y[1] - y[3] + y[5] - y[7];
      }
    };
    this.clear = function () { b.forEach(function (q) { q.fill(0); }); lp.fill(0); };
  }
  // mono dry -> stereo with a small wooden room around it
  function roomed(x, wet, size, t60) {
    var tail = min(1.4, t60 * 1.1), n = x.length + round(tail * SR), l = new Float32Array(n), r = new Float32Array(n), d = new Float32Array(n); d.set(x);
    var s = new Float32Array(d); svf(s, 'hp', 180, 0.7); svf(s, 'lp', 5200, 0.7);
    if (wet > 0) { new Verb(size, t60, 0.55).run(s, s, l, r, n); }
    for (var i = 0; i < n; i++) { l[i] = l[i] * wet + d[i]; r[i] = r[i] * wet + d[i]; }
    return trim([l, r]);
  }
  function trim(p) { var l = p[0], r = p[1], pk = 0, i; for (i = 0; i < l.length; i++) pk = max(pk, abs(l[i]), abs(r[i])); var e = l.length; while (e > 100 && abs(l[e - 1]) < pk * 0.0004 && abs(r[e - 1]) < pk * 0.0004) e--; l = l.slice(0, e); r = r.slice(0, e); var f = min(e, 480); for (i = 0; i < f; i++) { l[e - 1 - i] *= i / f; r[e - 1 - i] *= i / f; } return [l, r]; }

  /* ================================================================== loudness (ITU-R BS.1770, 48 kHz) */
  function KW() { this.z = new Float64Array(8); }
  KW.prototype.pow = function (x, i0, n) {                 // filtered energy of n samples, state is kept
    var z = this.z, a = z[0], b = z[1], c = z[2], d = z[3], s = 0;
    for (var i = i0, e = i0 + n; i < e; i++) {
      var u = x[i] + 1.69065929318241 * a - 0.73248077421585 * b, v = 1.53512485958697 * u - 2.69169618940638 * a + 1.19839281085285 * b; b = a; a = u;
      var w = v + 1.99004745483398 * c - 0.99007225036621 * d, y = w - 2 * c + d; d = c; c = w; s += y * y;
    }
    z[0] = abs(a) < 1e-20 ? 0 : a; z[1] = abs(b) < 1e-20 ? 0 : b; z[2] = abs(c) < 1e-20 ? 0 : c; z[3] = abs(d) < 1e-20 ? 0 : d; return s;
  };
  function Meter() { this.l = new KW(); this.r = new KW(); this.b = []; this.s = 0; this.n = 0; }
  Meter.prototype.push = function (L, R, n) { for (var i = 0; i < n;) { var m = min(n - i, 4800 - this.n); this.s += this.l.pow(L, i, m) + (R === L ? 0 : this.r.pow(R, i, m)); if (R === L) this.mono = true; this.n += m; i += m; if (this.n === 4800) { this.b.push(this.s * (this.mono ? 2 : 1) / 4800); this.s = this.n = 0; } } };
  Meter.prototype.integrated = function (use) {
    var q = [], b = this.b, i; for (i = 3; i < b.length; i++) if (!use || use(i)) q.push((b[i] + b[i - 1] + b[i - 2] + b[i - 3]) / 4);
    function mean(g) { var s = 0, n = 0; q.forEach(function (p) { if (p > g) { s += p; n++; } }); return n ? s / n : 0; }
    var m = mean(pow(10, (-70 + 0.691) / 10)); if (!m) return -120; return -0.691 + lg(mean(max(m / 10, pow(10, (-70 + 0.691) / 10))));
  };
  // loudest 400 ms of a short sound
  function moment(l, r) { var m = new Meter(), n = max(l.length, 1) + 19200, a = new Float32Array(n), b = new Float32Array(n), k, best = 0; a.set(l); b.set(r); m.push(a, b, n); for (k = 0; k < m.b.length; k++) best = max(best, (m.b[k] + (m.b[k - 1] || 0) + (m.b[k - 2] || 0) + (m.b[k - 3] || 0)) / 4); return -0.691 + lg(best); }

  /* ================================================================== the one-shots
   * name: [loudest-400ms level in LUFS next to a voice at -14, variants, priority, room [wet, size, t60], default length, make(r, len), lead] */
  var ONE = {
    // a sheet falls on the board: a little air, flat slap, cork behind it, the sheet settling
    giayroi: [-27, 4, 4, [0.16, 0.42, 0.35], 0, function (r) {
      var x = buf(0.42), a = noise(0.09, r); svf(a, 'bp', function (t) { return 300 + 5000 * t; }, 0.8); env(a, function (t) { return pow(t / 0.09, 2); }); add(x, a, 0, 0.22);
      hit(x, 0.085, 0.055, 780 + 260 * r(), 0.6, 2.1, r); hit(x, 0.086, 0.03, 2700 + 900 * r(), 0.5, 1.5, r); hit(x, 0.094 + 0.012 * r(), 0.04, 1500, 0.6, 0.8, r); mode(x, 0.085, 138 + 24 * r(), 0.3, 0.11, 0, 1.5, 0.012); mode(x, 0.086, 246 + 30 * r(), 0.14, 0.07);
      crackle(x, 0.09, 0.3, function (t) { return 2600 * exp(-14 * t); }, 1100, 7200, 1.0, r); return x; }, 0.085],
    // dragged across paper
    giaytruot: [-32, 3, 3, [0.1, 0.4, 0.3], 0.34, function (r, L) {
      var x = noise(L, r), w = 5 + 4 * r(); svf(x, 'bp', function (t) { return 900 + 2300 * bell(t, L, 0.6); }, 0.8); svf(x, 'lp', 6000, 0.7);
      env(x, function (t) { return pow(sin(Math.PI * pow(clamp(t / L, 0, 1), 0.7)), 1.3) * (0.72 + 0.28 * sin(TAU * w * t * 3 + 2 * sin(TAU * w * t))); });
      crackle(x, 0, L, function (t) { return 1800 * bell(t, L, 0.7); }, 1300, 7000, 0.55, r); return hit(x, L * 0.86, 0.03, 700, 0.8, 0.16, r); }],
    // turn: a rising swish, the bend, a soft flop
    lattrang: [-27.5, 3, 4, [0.14, 0.42, 0.35], 0, function (r) {
      var x = noise(0.34, r), y = buf(0.62); svf(x, 'bp', function (t) { return 900 + 3600 * pow(t / 0.34, 1.5); }, 0.7); env(x, function (t) { return pow(sin(Math.PI * pow(clamp(t / 0.34, 0, 1), 1.5)), 1.6) * (0.65 + 0.35 * sin(TAU * (28 + 40 * t) * t)); }); add(y, x, 0, 0.75);
      crackle(y, 0.03, 0.33, function (t) { return 2600 * bell(t, 0.33, 1.4); }, 1100, 7500, 1.1, r); hit(y, 0.35, 0.06, 560 + 120 * r(), 0.7, 0.85, r); hit(y, 0.352, 0.02, 2600, 0.6, 0.35, r); mode(y, 0.35, 150, 0.2, 0.09);
      crackle(y, 0.36, 0.2, function (t) { return 1500 * exp(-15 * t); }, 1200, 6500, 0.8, r); return y; }],
    // fibres giving way, faster and brighter to the end
    xe: [-27, 3, 5, [0.16, 0.45, 0.4], 0.5, function (r, L) {
      var x = buf(L + 0.12), n = noise(L, r), j = 0, v = 0; svf(n, 'bp', function (t) { return 700 * pow(5.5, t / L); }, 0.9);
      env(n, function (t) { if (--j < 0) { j = floor(3 + (16 - 9 * t / L) * r()); v = pow(r(), 1.8); } return v * sm(0, 0.03, t) * (1 - sm(L * 0.9, L, t)) * (0.3 + 0.7 * pow(t / L, 1.2)); }); add(x, n, 0, 1.3);
      crackle(x, 0, L, function (t) { return 900 + 4200 * t / L; }, 700, 8500, 1.1, r); hit(x, L * 0.96, 0.035, 2100, 0.7, 0.9, r); return hit(x, L * 0.96, 0.05, 420, 0.8, 0.5, r); }],
    // drawing pin into cork: a tiny dry thock, the cork crunching, plastic head
    ghim: [-27, 5, 5, [0.2, 0.36, 0.3], 0, function (r) {
      var x = buf(0.2), f = 285 + 60 * r(); mode(x, 0, f, 0.95, 0.055, 0, 1.7, 0.006); mode(x, 0.0005, f * 2.32, 0.42, 0.035, 1); mode(x, 0, 108, 0.55, 0.07, 0, 1.3, 0.01); mode(x, 0.001, 1930 + 300 * r(), 0.17, 0.02, 2); mode(x, 0.001, 3350 + 300 * r(), 0.08, 0.014);
      hit(x, 0, 0.018, 1200, 0.7, 0.75, r); return crackle(x, 0.004, 0.06, function (t) { return 900 * exp(-40 * t); }, 700, 3200, 0.4, r); }],
    // felt tip: breathy friction, and a squeak that comes and goes
    butda: [-29.5, 3, 4, [0.07, 0.36, 0.25], 0.55, function (r, L) {
      var x = noise(L, r), n = x.length, y = buf(L), f0 = 1080 + 260 * r(), ph = 0, a = 0, tg = 0, w = 0; svf(x, 'bp', function (t) { return 1500 + 900 * t / L; }, 0.9); svf(x, 'lp', 5200, 0.7);
      for (var i = 0; i < n; i++) { if (i % 480 === 0) { if (r() < 0.2) tg = r() < 0.42 ? 0 : 0.4 + 0.6 * r(); w += (r() - 0.5) * 0.03; w *= 0.93; } a += (tg - a) * 0.0012; var u = i / n; ph += TAU * f0 * (1 + w + 0.22 * u) / SR; y[i] = a * (sin(ph) + 0.42 * sin(2 * ph + 1) + 0.2 * sin(3 * ph)) * (0.72 + 0.28 * x[i]); }
      function e(t) { return sm(0, 0.018, t) * (1 - sm(L - 0.05, L, t)) * (0.8 + 0.2 * sin(TAU * 7.3 * t)); }
      env(x, e); env(y, e); for (i = 0; i < n; i++) x[i] *= 0.8 + 0.2 * sin(TAU * 31 * i / SR + 3 * sin(TAU * 5 * i / SR)); add(x, y, 0, 0.17); hit(x, 0, 0.03, 900, 0.7, 0.55, r); return mode(x, 0, 190, 0.16, 0.05); }],
    // rubber stamp on a desk that has drawers
    dau: [-19.5, 3, 10, [0.26, 0.7, 0.7], 0, function (r) {
      var x = buf(0.8), k = 1 + 0.06 * (r() - 0.5); mode(x, 0, 71 * k, 0.72, 0.24, 0, 2.0, 0.016); mode(x, 0, 126 * k, 0.8, 0.19, 0.5, 1.5, 0.012); mode(x, 0, 203 * k, 0.72, 0.15, 1); mode(x, 0, 342 * k, 0.62, 0.1, 2); mode(x, 0, 611 * k, 0.4, 0.06); mode(x, 0, 1130 * k, 0.2, 0.035);
      hit(x, 0, 0.08, 520, 0.5, 4.4, r); hit(x, 0, 0.032, 2100, 0.45, 3.4, r); hit(x, 0.016, 0.09, 230, 0.7, 1.4, r); soft(x, 1.5);
      for (var i = 0; i < 4; i++) hit(x, 0.045 + 0.035 * i + 0.012 * r(), 0.03, 700 + 900 * r(), 2.5, 0.1 / (1 + i), r);     // drawer rattle
      crackle(x, 0.19, 0.07, function (t) { return 1500 * bell(t, 0.07); }, 1300, 4200, 0.16, r); return x; }],            // the rubber leaves the paper
    // red string pulled taut
    day: [-28, 3, 5, [0.24, 0.5, 0.5], 0, function (r) {
      var x = buf(0.95), n = noise(0.14, r), f = 98 * pow(2, floor(r() * 3) * 2 / 12); svf(n, 'bp', function (t) { return 700 + 7000 * t; }, 1.4); env(n, function (t) { return pow(t / 0.14, 1.5) * (0.6 + 0.4 * sin(TAU * 90 * t)); }); add(x, n, 0, 0.3);
      for (var i = 1; i < 15; i++) { var a = abs(sin(Math.PI * i * 0.21)) / pow(i, 0.95); mode(x, 0.14, f * i * sqrt(1 + 0.0009 * i * i), a * 0.62, 0.72 / (1 + 0.24 * i), 0.4 * i, 1.045, 0.05); mode(x, 0.141, f * 1.006 * i, a * 0.3, 0.5 / (1 + 0.24 * i), i, 1.045, 0.05); }
      hit(x, 0.14, 0.012, 2100, 0.7, 0.5, r); return mode(x, 0.14, 150, 0.25, 0.07); }, 0.14],
    // camera travelling: air only, no hiss on top
    vut: [-32, 3, 2, [0.12, 0.8, 0.6], 0.8, function (r, L) {
      var x = noise(L, r), y = noise(L, r); svf(x, 'bp', function (t) { return 170 + 520 * bell(t, L, 0.9); }, 0.75); svf(y, 'bp', function (t) { return 500 + 1300 * bell(t, L, 0.9); }, 0.6);
      env(x, function (t) { return pow(bell(t, L, 0.9), 0.9); }); env(y, function (t) { return 0.3 * pow(bell(t, L, 0.9), 2); }); add(x, y, 0, 1); return svf(x, 'lp', 2600, 0.6); }],
    // an odometer: quick wheels, slowing down, last one drops in
    dem: [-31, 2, 3, [0.13, 0.4, 0.3], 1.2, function (r, L) {
      var x = buf(L + 0.14), t = 0, k = 0; while (t < L - 0.03) { var u = t / L, v = 0.5 + 0.22 * r() + (k % 5 === 0 ? 0.25 : 0), f = 1500 + 240 * (k % 3) + 90 * r(); mode(x, t, f, 0.4 * v, 0.016, 1); mode(x, t, f * 2.4, 0.2 * v, 0.009, 2); hit(x, t, 0.008, 2900, 0.7, 0.6 * v, r); mode(x, t, 340, 0.24 * v, 0.024); t += (0.042 + 0.12 * pow(u, 4)) * (0.94 + 0.12 * r()); k++; }
      mode(x, L, 260, 0.75, 0.06); mode(x, L, 930, 0.4, 0.03); hit(x, L, 0.025, 1900, 0.6, 1.2, r); return x; }],
    // a thumb running down a stack of notes
    tien: [-28, 3, 5, [0.1, 0.38, 0.28], 0.7, function (r, L) {
      var x = buf(L + 0.16), t = 0; while (t < L) { var u = t / L, v = (0.45 + 0.55 * r()) * (0.55 + 0.45 * sin(Math.PI * min(1, u * 1.1))); hit(x, t, 0.014, 1900 + 1300 * r() + 700 * u, 0.7, 1.1 * v, r); hit(x, t, 0.007, 5400, 0.7, 0.5 * v, r); mode(x, t, 420 + 420 * r(), 0.07 * v, 0.02, r() * 6); t += (0.05 - 0.029 * sm(0, 0.5, u) + 0.014 * sm(0.75, 1, u)) * (0.85 + 0.3 * r()); }
      hit(x, L + 0.02, 0.05, 620, 0.7, 1.15, r); return mode(x, L + 0.02, 145, 0.32, 0.08); }],
    // one coin, wood under it
    xu: [-29, 3, 5, [0.16, 0.42, 0.4], 0, function (r) {
      var x = buf(1.0), k = 1 + 0.08 * (r() - 0.5), M = [[3480, 0.5, 0.42], [3535, 0.34, 0.36], [6120, 0.3, 0.26], [7890, 0.2, 0.19], [9730, 0.13, 0.12], [11900, 0.07, 0.08]], T = [0, 0.15, 0.255, 0.325, 0.372, 0.405, 0.43, 0.45];
      T.forEach(function (t, i) { var g = pow(0.6, i); M.forEach(function (m) { mode(x, t, m[0] * k * (1 + 0.004 * (r() - 0.5)), m[1] * g * (0.7 + 0.6 * r()), m[2] * (i > 1 ? 0.45 : 0.9), r() * 6); }); hit(x, t, 0.012, 1700, 0.8, 0.8 * g, r); mode(x, t, 410, 0.3 * g, 0.035); }); return x; }],
    // low impact. The 90-250 Hz part is there so that a laptop has something to play
    dap: [-19.5, 2, 9, [0.3, 1.1, 1.3], 0, function (r) {
      var x = buf(2.1); mode(x, 0, 43, 0.95, 1.6, 0, 2.4, 0.045); mode(x, 0, 87, 0.62, 1.0, 0.3, 1.7, 0.03); mode(x, 0, 131, 0.5, 0.75, 1, 1.4, 0.02); mode(x, 0.002, 196, 0.42, 0.55, 2); mode(x, 0.002, 311, 0.2, 0.4, 1);
      soft(x, 2.2); hit(x, 0, 0.7, 210, 0.5, 4.2, r, 0.004); hit(x, 0, 0.22, 520, 0.5, 3.4, r); hit(x, 0, 0.05, 1700, 0.5, 2.2, r); return svf(x, 'lp', 4200, 0.6); }],
    // t = climax
    dang: [-27, 2, 6, [0.2, 0.9, 0.8], 1.8, function (r, L) {
      var x = noise(L, r), n = x.length, y = buf(L), P = [0, 1, 7, 12.1], ph = [0, 0, 0, 0]; svf(x, 'bp', function (t) { return 260 * pow(11, pow(t / L, 1.6)); }, 1.1);
      for (var i = 0; i < n; i++) { var u = i / n, s = 0; for (var k = 0; k < 4; k++) { ph[k] += TAU * 73.4 * pow(2, (P[k] + 12 * u * u) / 12) / SR; s += sin(ph[k] + 0.9 * sin(ph[k])) * (k ? 0.5 : 0.8); } y[i] = s * 0.35 * (0.75 + 0.25 * sin(TAU * (3 + 9 * u * u) * u * L)); }
      add(x, y, 0, 1); return env(x, function (t) { var u = t / L; return pow(u, 2.4) * (1 - sm(L - 0.035, L, t)); }); }],
    // type bar on platen
    go: [-29, 6, 2, [0.13, 0.38, 0.3], 0, function (r) {
      var x = buf(0.2), k = 0.94 + 0.12 * r(), v = 0.8 + 0.3 * r(); mode(x, 0.012, 2150 * k, 0.34 * v, 0.034, 1); mode(x, 0.012, 3420 * k, 0.26 * v, 0.026, 2); mode(x, 0.012, 5210 * k, 0.15 * v, 0.02); mode(x, 0.012, 228 * k, 0.36 * v, 0.05); mode(x, 0.012, 497 * k, 0.3 * v, 0.035);
      hit(x, 0, 0.01, 1500, 0.8, 0.28, r); hit(x, 0.012, 0.02, 2700, 0.5, 2.6 * v, r); hit(x, 0.088 + 0.014 * r(), 0.014, 1300, 1, 0.3, r); return mode(x, 0.09, 760 * k, 0.07, 0.02); }, 0.012],
    // adhesive tape: stick-slip at a falling rate
    bangkeo: [-28, 3, 4, [0.12, 0.4, 0.3], 0.42, function (r, L) {
      var x = buf(L + 0.1), t = 0; while (t < L) { var u = t / L, a = (0.5 + 0.5 * r()) * sm(0, 0.03, t) * (0.65 + 0.35 * u); hit(x, t, 0.006, 1700 + 1900 * u + 500 * r(), 0.7, a, r); mode(x, t, 940 + 300 * u, 0.12 * a, 0.012, r() * 6); t += (1 / (330 - 170 * u)) * (0.6 + 0.8 * r()); }
      hit(x, L, 0.03, 1500, 0.6, 1.3, r); return mode(x, L, 290, 0.3, 0.04); }],
    // toggle switch of a desk lamp, and the filament
    den: [-30, 2, 6, [0.24, 0.5, 0.45], 0, function (r) {
      var x = buf(0.6); hit(x, 0, 0.01, 1900, 0.8, 0.6, r); mode(x, 0, 830, 0.24, 0.025); hit(x, 0.034, 0.014, 2700, 0.6, 1.5, r); mode(x, 0.034, 1480, 0.42, 0.028, 1); mode(x, 0.034, 415, 0.6, 0.05); mode(x, 0.034, 172, 0.42, 0.07);
      mode(x, 0.05, 4630, 0.045, 0.34); mode(x, 0.05, 6120, 0.026, 0.22); return x; }, 0.034]
  };
  var ALIAS = {
    paper: 'giayroi', drop: 'giayroi', tha: 'giayroi', roi: 'giayroi', giay: 'giayroi', paperdrop: 'giayroi', slide: 'giaytruot', truot: 'giaytruot', paperslide: 'giaytruot', page: 'lattrang', lat: 'lattrang', trang: 'lattrang', pageturn: 'lattrang', tear: 'xe', rip: 'xe', xegiay: 'xe',
    pin: 'ghim', dinh: 'ghim', marker: 'butda', viet: 'butda', boi: 'butda', but: 'butda', swipe: 'butda', khoanh: 'butda', ve: 'butda', stamp: 'dau', dongdau: 'dau', slam: 'dau', string: 'day', twang: 'day', chi: 'day', soi: 'day', whoosh: 'vut', whip: 'vut', vutmay: 'vut', luot: 'vut',
    tick: 'dem', counter: 'dem', ticking: 'dem', bodem: 'dem', cash: 'tien', riffle: 'tien', money: 'tien', coin: 'xu', dongxu: 'xu', boom: 'dap', impact: 'dap', dam: 'dap', riser: 'dang', rise: 'dang', key: 'go', type: 'go', typewriter: 'go', gochu: 'go', phim: 'go', tape: 'bangkeo', keo: 'bangkeo', bang: 'bangkeo', lamp: 'den', click: 'den', light: 'den', congtac: 'den'
  };
  var LENS = { min: 0.12, max: 6 }, shots = {};
  function resolve(n) { n = String(n || '').toLowerCase().replace(/[^a-z]/g, ''); return ONE[n] ? n : ALIAS[n] || null; }
  // -> {l, r, lead} at its proper level
  function shot(name, v, len) {
    var o = ONE[name], L = o[4] ? clamp(round((len || o[4]) * 10) / 10 || 0.1, LENS.min, LENS.max) : 0, key = name + '/' + (v % o[1]) + '/' + L; if (shots[key]) return shots[key];
    var r = rng(hstr(key) + 7), x = o[5](r, L); svf(x, 'hp', name === 'dap' || name === 'dau' ? 28 : 60, 0.7);
    var p = roomed(x, o[3][0] * 1.7, o[3][1], o[3][2]), g = db(o[0] - moment(p[0], p[1])), pk = 0, i; for (i = 0; i < p[0].length; i++) pk = max(pk, abs(p[0][i]), abs(p[1][i])); g = min(g, 0.8 / pk);
    for (i = 0; i < p[0].length; i++) { p[0][i] *= g; p[1][i] *= g; }
    return shots[key] = { l: p[0], r: p[1], lead: name === 'dang' ? L : o[6] || 0 };
  }

  /* ------------------------------------------------------------------ which of the film's events are heard */
  function chooseEvents(events, T) {
    var q = []; (events || []).forEach(function (e, i) { var n = e && resolve(e.name), t = e && +e.t; if (!n || !isFinite(t) || t < -0.5 || t > T) return; var g = e.gain == null ? 1 : +e.gain; if (!(g > 0)) return; q.push({ t: t, name: n, gain: min(g, 3), len: +e.len || 0, pan: e.pan == null ? null : clamp(+e.pan || 0, -1, 1), pri: ONE[n][2] + min(1, g) * 0.5 - i * 1e-7, i: i }); });
    q.sort(function (a, b) { return a.t - b.t || b.pri - a.pri; });
    var out = [], i, j;
    // the same sound again within 70 ms is one sound; at most three different ones inside 110 ms
    q.forEach(function (e) { for (j = out.length - 1; j >= 0 && e.t - out[j].t < 0.07; j--) if (out[j].name === e.name) { if (e.gain > out[j].gain) out[j].gain = e.gain; return; } out.push(e); });
    for (i = 0; i < out.length; i++) {
      var near = []; for (j = i - 1; j >= 0 && out[i].t - out[j].t < 0.11; j--) if (!out[j].off) near.push(out[j]);
      if (near.length >= 3) { near.push(out[i]); near.sort(function (a, b) { return a.pri - b.pri; }); near[0].off = true; }
    }
    out = out.filter(function (e) { return !e.off; });
    // crowded moments: everything but the leader steps back
    out.forEach(function (e, i) {
      var n = 0, lead = true; for (j = i - 1; j >= 0 && e.t - out[j].t < 0.4; j--) { n++; if (out[j].pri > e.pri) lead = false; } for (j = i + 1; j < out.length && out[j].t - e.t < 0.4; j++) { n++; if (out[j].pri > e.pri) lead = false; }
      var tired = 0; if (e.pri >= 9) for (j = i - 1; j >= 0 && e.t - out[j].t < 5; j--) if (out[j].name === e.name) tired = min(5, tired + 2.2);   // a blow repeated soon after says less
      e.g = e.gain * db((lead ? 0 : -min(6, 1.6 * n)) - tired);
    });
    // variants: never the same one twice in a row
    var last = {}; out.forEach(function (e) { var r = rng(hstr(e.name) ^ round(e.t * 1000)), V = ONE[e.name][1], v = floor(r() * V); if (V > 1 && v === last[e.name]) v = (v + 1) % V; last[e.name] = v; e.v = v; e.g *= db((r() - 0.5) * 2.4); if (e.pan == null) e.pan = (r() - 0.5) * 0.5; });
    return out;
  }

  /* ================================================================== instruments. Each returns a mono note, cached */
  var notes = {}, noteBytes = 0;
  function partials(d, at, list, t60, att) { list.forEach(function (p) { mode(d, at, p[0], p[1], t60 * (p[2] || 1), p[3] || 0); }); if (att) { var n = min(d.length, round(att * SR)); for (var i = 0; i < n; i++) d[i] *= sm(0, 1, i / n); } return d; }
  function fadeEnd(x, s) { var n = min(x.length, round(s * SR)); for (var i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; }
  function sustained(f, L, r, bright, atk, rel, trem) {      // a small section of strings: 3 players, slowly moving harmonics
    var x = buf(L), n = x.length, V = 3, N = min(14, floor(min(3800, 900 + 2600 * bright) / f)); N = max(3, N);
    for (var v = 0; v < V; v++) { var det = pow(2, ((v - 1) * 7 + 3 * (r() - 0.5)) / 1200), vr = 4.6 + 0.9 * r(), vp = r() * 6;
      for (var h = 1; h <= N; h++) {
        var a = pow(h, -0.85 - 0.8 * (1 - bright)) * min(1, pow(f * h / 190, 0.8)) / (1 + pow(f * h / (900 + 2600 * bright), 2.2)), w = TAU * f * h * det / SR, p = r() * 6.28, m1 = 0.11 + 0.23 * r(), m2 = r() * 6, am = 1, i, s, c, cw, sw, dv;
        for (i = 0; i < n; i += 256) { var t = i / SR; am = a * (0.75 + 0.25 * sin(TAU * m1 * t + m2)); dv = w * (1 + 0.0022 * sin(TAU * vr * t + vp)); s = sin(p); c = Math.cos(p); cw = Math.cos(dv); sw = sin(dv); var e = min(n, i + 256); p += dv * (e - i); for (var k = i; k < e; k++) { x[k] += s * am; var q = s * cw + c * sw; c = c * cw - s * sw; s = q; } }
      } }
    var tr = 1, tt = 1, cnt = 0; if (trem) for (var z = 0; z < n; z++) { if (--cnt <= 0) { cnt = round(SR / (24 + 5 * r())); tt = tt > 0.7 ? 0.3 + 0.2 * r() : 0.85 + 0.15 * r(); } tr += (tt - tr) * 0.0011; x[z] *= tr; }
    return env(x, function (t) { return sm(0, atk, t) * (1 - sm(L - rel, L, t)); });
  }
  var INS = {
    // felt piano. b = hardness 0..1
    piano: [0.34, 0.3, function (f, b, L, r) { var T = clamp(9 * pow(60 / f, 0.42), 1.4, 7), x = buf(T), B = 0.00012 * pow(f / 100, 1.1) + 0.00008, N = min(24, floor(5200 / f)), cut = 480 + 1300 * b + f * 2; for (var h = 1; h <= N; h++) { var fh = f * h * sqrt(1 + B * h * h), a = (0.25 + abs(sin(Math.PI * h * 0.127))) / pow(h, 0.55) / (1 + pow(fh / cut, 2)), d = 1 / (1 + 0.1 * h + pow(fh / 2600, 1.4)); mode(x, 0.004, fh * 0.9997, a * 0.62, T * d * 0.95, r() * 6); mode(x, 0.004, fh * 1.0004, a * 0.4, T * d * 0.62, r() * 6); } hit(x, 0, 0.04, 210 + f * 0.6, 0.8, 0.7 + 0.7 * b, r, 0.003); hit(x, 0.002, 0.018, 1100, 0.6, 0.12 + 0.22 * b, r, 0.002); return fadeEnd(x, 0.4); }],
    sub: [0.03, 0.46, function (f, b, L, r) { var x = buf(0.62); mode(x, 0, f, 1, 0.55, 0, 1.35, 0.018); mode(x, 0, f * 2, 0.3 + 0.2 * b, 0.33, 0, 1.2, 0.014); mode(x, 0, f * 3, 0.14 * b + 0.05, 0.2); var n = min(x.length, 200); for (var i = 0; i < n; i++) x[i] *= i / n; return soft(x, 1.2); }],
    dong: [0.26, 0.36, function (f, b, L, r) { return sustained(f, L, r, b, L * 0.32, L * 0.38); }],
    run: [0.3, 0.5, function (f, b, L, r) { return sustained(f, L, r, b, L * 0.4, L * 0.25, true); }],
    // short bow
    cung: [0.22, 0.32, function (f, b, L, r) { var x = buf(0.42), N = min(22, floor(5000 / f)), y; for (var v = 0; v < 2; v++) for (var h = 1; h <= N; h++) mode(x, 0, f * h * (v ? 1.004 : 0.997), pow(h, -0.95) / (1 + pow(f * h / (800 + 2200 * b), 2)), 0.42 / (1 + 0.05 * h), r() * 6); y = noise(0.09, r); svf(y, 'bp', 1500 + 900 * b, 0.6); env(y, function (t) { return exp(-34 * t); }); add(x, y, 0, 0.35); return env(x, function (t) { return sm(0, 0.014, t) * (1 - sm(0.1, 0.4, t) * 0.9); }); }],
    trong: [0.32, 0.36, function (f, b, L, r) { var x = buf(1.3); mode(x, 0, f, 1.1, 0.95, 0, 1.55, 0.028); mode(x, 0, f * 1.59, 0.5, 0.45, 1, 1.3, 0.02); mode(x, 0, f * 2.14, 0.32, 0.32, 2); mode(x, 0, f * 2.92, 0.18, 0.2, 3); hit(x, 0, 0.09, 320, 0.6, 1.5, r); hit(x, 0, 0.02, 1300, 0.6, 0.4 + 0.4 * b, r); return soft(x, 1.3); }],
    tich: [0.14, 0.2, function (f, b, L, r) { var x = buf(0.07); mode(x, 0, f, 0.5, 0.018, 1); mode(x, 0, f * 1.72, 0.3, 0.012, 2); mode(x, 0, f * 0.31, 0.25, 0.02); hit(x, 0, 0.007, 3200, 0.7, 0.8, r); return x; }],
    pizz: [0.22, 0.4, function (f, b, L, r) { var T = clamp(0.9 * pow(200 / f, 0.35), 0.35, 1.2), x = buf(T + 0.05), N = min(16, floor(6500 / f)); for (var h = 1; h <= N; h++) { var a = abs(sin(Math.PI * h * 0.17)) / pow(h, 1.05) / (1 + pow(f * h / (900 + 2200 * b), 2)); mode(x, 0, f * h * (1 + 0.0003 * h * h), a, T / (1 + 0.32 * (h - 1)), 0.7 * h, 1.012, 0.02); } mode(x, 0, 275, 0.16, 0.07); mode(x, 0, 460, 0.1, 0.05); hit(x, 0, 0.012, 1800, 0.7, 0.28, r); return x; }],
    bass: [0.05, 0.36, function (f, b, L, r) { var x = buf(1.0); for (var h = 1; h < 9; h++) mode(x, 0, f * h * (1 + 0.0002 * h * h), abs(sin(Math.PI * h * 0.23)) / pow(h, 1.1) / (1 + pow(f * h / 800, 2)), 0.95 / (1 + 0.3 * (h - 1)), h, 1.01, 0.02); hit(x, 0, 0.02, 600, 0.7, 0.2, r); return fadeEnd(x, 0.1); }],
    mari: [0.26, 0.4, function (f, b, L, r) { var x = buf(0.85); mode(x, 0, f, 1, 0.75 * pow(300 / f, 0.35), 0); mode(x, 0, f * 3.93, 0.24 + 0.2 * b, 0.14, 1); mode(x, 0, f * 9.4, 0.08 * b, 0.05, 2); hit(x, 0, 0.012, 1000, 0.7, 0.3, r); return fadeEnd(x, 0.15); }],
    chuong: [0.5, 0.18, function (f, b, L, r) { var x = buf(1.9); mode(x, 0, f, 0.8, 1.7, 0); mode(x, 0, f * 2.76, 0.22, 0.7, 1); mode(x, 0, f * 5.4, 0.08, 0.25, 2); hit(x, 0, 0.006, 4200, 0.7, 0.12, r); return fadeEnd(x, 0.4); }],
    lac: [0.1, 0.12, function (f, b, L, r) { var x = noise(0.085, r); svf(x, 'bp', f, 0.8); return env(x, function (t) { return sm(0, 0.016, t) * exp(-38 * t); }); }],
    hoi: [0.35, 0.3, function (f, b, L, r) { var x = noise(L, r); svf(x, 'bp', function (t) { return f * pow(9, pow(t / L, 1.7)); }, 1.2); return env(x, function (t) { return pow(t / L, 2.6) * (1 - sm(L - 0.05, L, t)); }); }]   // breath into a new section
  };
  function note(ins, m, b, L, v) {
    b = round(clamp(b, 0, 1) * 3) / 3; L = L ? round(L * 4) / 4 : 0; var k = ins + '/' + m + '/' + b + '/' + L + '/' + v, q = notes[k]; if (q) return q;
    if (noteBytes > 9e7) { notes = {}; noteBytes = 0; }
    q = INS[ins][2](m > 200 ? m : hz(m), b, L, rng(hstr(k))); var p = 0, i; for (i = 0; i < q.length; i++) p = max(p, abs(q[i])); p = p ? INS[ins][1] / p : 0; for (i = 0; i < q.length; i++) q[i] *= p; noteBytes += q.length * 4; return notes[k] = q;
  }

  /* ================================================================== music
   * compose(name, T, cuts, tail) -> sorted notes [{t, i, m, b, g, p, L, v}] with a beginning, sections that follow the scene cuts, and an ending `tail` seconds before T */
  function grid(T, bpm, cuts, tail, lo, hi) {
    var end = T - tail, bar = 240 / bpm, n = max(1, round(end / bar)); bar = end / n;
    var S = [0], c = 0, at; while (n - c > hi) { var best = c + round((lo + hi) / 2), d = 1e9; for (var k = c + lo; k <= min(c + hi, n - 2); k++) { at = k * bar; var e = abs(k - c - (lo + hi) / 2) * bar * 0.12; var q = 1e9; for (var i = 0; i < cuts.length; i++) q = min(q, abs(cuts[i] - at)); q = min(q, bar) + e; if (q < d) { d = q; best = k; } } S.push(best); c = best; } S.push(n);
    return { bar: bar, n: n, s: S, end: end };
  }
  var MUSIC = {
    /* D minor over a held D: heartbeat, a clock that is not quite regular, low felt piano, now and then three notes above it */
    tram: { bpm: 74, ref: -21, make: function (T, cuts, tail, r, put) {
      var g = grid(T, 74, cuts, tail, 6, 10), B = g.bar, q16 = B / 16, CH = { Dm: [38, 45, 50, 53, 57], Bb: [34, 46, 50, 53, 58], Gm: [31, 43, 50, 55, 58], A: [33, 45, 49, 52, 57], F: [29, 41, 48, 53, 57], Eb: [27, 39, 46, 51, 55], Gd: [38, 43, 50, 55, 58], Bd: [38, 46, 50, 53, 58] };
      var P = [['Dm', 'Dm', 'Bd', 'Bd', 'Gd', 'Gd', 'A', 'A'], ['Dm', 'Bb', 'Gm', 'A'], ['Dm', 'F', 'Gm', 'Dm'], ['Dm', 'Dm', 'Eb', 'A'], ['Bb', 'F', 'Gm', 'A']], RH = [[0, 6, 10], [0, 3, 8, 11], [0, 6, 8, 14], [0, 3, 6, 12], [0, 10]], CELL = [[69, 65, 64], [62, 64, 65, 69], [74, 72, 69], [65, 64, 62, 57], [69, 70, 69, 65]], last = -1, tick = 0;
      for (var s = 0; s + 1 < g.s.length; s++) {
        var a = g.s[s], z = g.s[s + 1], first = s === 0, final = s === g.s.length - 2, e = first ? 0.25 : [0.55, 0.85, 0.4, 0.7, 1][(s - 1) % 5], pk = first ? 0 : 1 + floor(r() * 4); if (pk === last) pk = 1 + pk % 4; last = pk; var prog = P[pk], rh = RH[floor(r() * 5)], cell = CELL[floor(r() * 5)], oct = r() < 0.3 ? 12 : 0;
        if (!first && r() < 0.7) put(a * B - 1.5, 'hoi', 330, 0, 0.2 + 0.25 * e, 0, 1.5);
        for (var b = a; b < z; b++) {
          var t = b * B, k = b - a, c = CH[prog[k % prog.length]], v = r();
          if (k % 2 === 0 || prog.length === 4) { var LL = (prog.length === 4 ? 1.55 : 2.6) * B; put(t - 0.3, 'dong', c[1], 0.2 + 0.3 * e, 0.2 + 0.12 * e, -0.6, LL); put(t - 0.2, 'dong', c[3 - (k >> 1) % 2], 0.15 + 0.35 * e, 0.19 + 0.12 * e, 0.6, LL); if (e > 0.6) put(t, 'dong', c[4] + 12, 0.3, 0.09 + 0.08 * e, 0.1, LL); }
          // heart
          if (!(first && k < 2)) for (var h = 0; h < 4; h++) { if (e < 0.5 && h % 2) continue; put(t + h * B / 4, 'sub', c[0] < 33 ? c[0] + 12 : c[0], 0.6, h === 0 ? 0.62 : 0.44, 0); if (h % 2 === 0) put(t + h * B / 4 + q16 * 1.15, 'sub', c[0] < 33 ? c[0] + 12 : c[0], 0.2, 0.22 + 0.1 * e, 0); }
          // left hand
          if (first ? k % 2 === 0 : true) (first ? (k % 4 ? [0, 10] : [0]) : rh).forEach(function (p, i) { if (i && r() > 0.45 + 0.5 * e) return; var mv = i && r() < 0.16 ? 12 : 0; put(t + p * q16 + 0.012 * r(), 'piano', c[0] < 33 && i ? c[0] + 12 : c[0] + mv, 0.3 + 0.55 * e, (i ? 0.5 : 0.84) * (0.85 + 0.3 * r()), -0.12); if (!i && k % 4 === 0 && e > 0.5) put(t + 0.01, 'piano', c[0] - 12 < 26 ? c[0] : c[0] - 12, 0.6, 0.5, -0.12); });
          // clock
          if (!first || k >= 2) for (h = 0; h < 8; h++) { tick++; if (r() > (e < 0.5 ? 0.62 : 0.93)) continue; put(t + h * B / 8 + 0.004 * r(), 'tich', h % 2 ? 2350 : 2900, 0.5, (h % 4 === 0 ? 0.62 : h % 2 ? 0.26 : 0.4) * (0.8 + 0.4 * r()) * (0.6 + 0.4 * e), h % 2 ? 0.5 : -0.42); if (e > 0.8 && r() < 0.25) put(t + (h + 0.5) * B / 8, 'tich', 2350, 0.3, 0.16, 0.3); }
          // the thought above: said, varied, left unfinished
          if (!first && k % 4 === (s % 2 ? 1 : 2) && r() < 0.86) { var sh = c[4] % 12 === 1 ? -1 : 0, tt = t + (r() < 0.5 ? 0 : 2 * q16), mm = r() < 0.75 ? cell.length : cell.length - 1; for (h = 0; h < mm; h++) { var m = cell[r() < 0.12 ? (h + 1) % cell.length : h] + oct; if (sh && m % 12 === 0) m += 1; put(tt, 'piano', m, 0.3 + 0.4 * e, (0.5 - 0.05 * h) * (0.85 + 0.3 * r()), 0.28); tt += q16 * [4, 6, 3, 8][floor(r() * 4)]; } }
        }
        if (final) put(g.end - 2.2, 'hoi', 260, 0, 0.35, 0, 2.2);
      }
      [26, 38, 45, 53, 57].forEach(function (m, i) { put(g.end + i * 0.022, 'piano', m, i < 2 ? 0.7 : 0.35, i < 2 ? 0.95 : 0.42, -0.2 + i * 0.1); }); put(g.end, 'sub', 38, 0.6, 0.8, 0); put(g.end - 0.2, 'dong', 38, 0.3, 0.5, -0.3, tail + 1); put(g.end - 0.2, 'dong', 57, 0.25, 0.3, 0.3, tail + 1);
      if (tail > 3.4) { put(g.end + 1.9, 'piano', 69, 0.2, 0.26, 0.25); put(g.end + 2.6, 'piano', 62, 0.2, 0.22, 0.25); }
    } },
    /* E, F, and the note between: short bows that never settle, waves that climb by semitones and are cut off */
    cang: { bpm: 96, ref: -21.5, make: function (T, cuts, tail, r, put) {
      var g = grid(T, 96, cuts, tail, 8, 14), B = g.bar, q16 = B / 16, NS = g.s.length - 1, FIG = [[0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 3, 1], [0, 0, 7, 0, 0, 0, 6, 0, 0, 0, 7, 0, 0, 8, 7, 6], [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 3, 3, 1, 1], [0, 12, 0, 0, 1, 0, 0, 12, 0, 0, 0, 1, 0, 0, 6, 0]], ACC = [[0, 6, 12], [0, 3, 6, 10], [0, 4, 7, 12], [0, 3, 8, 11]], lf = -1;
      for (var s = 0; s < NS; s++) {
        var a = g.s[s], z = g.s[s + 1], len = z - a, base = s === 0 ? 0 : [0.25, 0.4, 0.3, 0.5][(s - 1) % 4], top = s === 0 ? 0.5 : [0.8, 0.95, 0.75, 1][(s - 1) % 4], fi = floor(r() * 4); if (fi === lf) fi = (fi + 1) % 4; lf = fi; var fig = FIG[fi], ac = ACC[floor(r() * 4)], root = [40, 40, 43, 38, 41][s % 5];
        if (s) { put(a * B, 'trong', 30, 0.8, 0.95, 0); put(a * B - 2, 'hoi', 300, 0, 0.6, 0, 2); }
        for (var b = a; b < z; b++) {
          var t = b * B, k = b - a, u = k / max(1, len - 1), e = base + (top - base) * u, up = floor(u * 5.99);
          if (k % 2 === 0) { put(t - 0.3, 'dong', root, 0.3 + 0.4 * e, 0.3, -0.35, 2.5 * B); if (s || k > 1) { put(t - 0.25, 'run', root + 24 + up, 0.25 + 0.5 * e, 0.1 + 0.26 * e, 0.42, 2.4 * B); put(t - 0.2, 'run', root + 31 + (up >> 1), 0.2 + 0.5 * e, 0.07 + 0.2 * e, -0.45, 2.4 * B); if (e > 0.6) put(t - 0.2, 'run', root + 25 + up, 0.4, 0.14 * e, 0.1, 2.4 * B); } }
          if (s || k > 2) for (var h = 0; h < 16; h++) { var A = ac.indexOf(h) >= 0; if (!A && r() > 0.42 + 0.62 * e) continue; if (k % 4 === 3 && h > 12 && r() < 0.4) continue; var sm1 = root + fig[h] + (r() < 0.05 ? 1 : 0); put(t + h * q16 + 0.005 * r(), 'cung', sm1, 0.2 + 0.6 * e, (A ? 0.62 : 0.27) * (0.85 + 0.3 * r()) * (0.55 + 0.55 * e), A ? -0.12 : 0.16); if (A && e > 0.65) put(t + h * q16, 'cung', sm1 + 12, 0.4, 0.2 * e, 0.3); }
          put(t, 'sub', root < 40 ? root : root - 12 + (root - 12 < 30 ? 12 : 0), 0.6, 0.5 + 0.2 * e, 0); if (e > 0.35) put(t + 8 * q16, 'sub', root, 0.5, 0.36, 0);
          if (k % 4 === 0 && k) put(t, 'trong', 33, 0.4, 0.35 + 0.35 * e, -0.1); if (e > 0.55 && k % 2) { put(t + 14 * q16, 'trong', 38, 0.3, 0.26 * e, 0.25); put(t + 15 * q16, 'trong', 38, 0.4, 0.32 * e, 0.25); }
          if (s === 0 || e < 0.5) for (h = 0; h < 4; h++) put(t + h * B / 4, 'tich', h ? 2100 : 2600, 0.4, h ? 0.3 : 0.46, 0.4);
          if (k % 8 === 5 && r() < 0.8) put(t + 4 * q16, 'piano', root + 36 + (r() < 0.5 ? 1 : 0), 0.5, 0.34, 0.3);
        }
      }
      put(g.end - 2.6, 'hoi', 260, 0, 0.75, 0, 2.6); put(g.end, 'trong', 28, 1, 1.15, 0); put(g.end, 'sub', 40, 0.7, 0.9, 0); [28, 40, 47].forEach(function (m) { put(g.end, 'piano', m, 0.85, 0.75, -0.1); }); put(g.end - 0.05, 'dong', 40, 0.5, 0.55, -0.2, tail + 1); put(g.end + 0.1, 'run', 64, 0.3, 0.16, 0.35, tail + 0.6); if (tail > 3.2) put(g.end + 2, 'trong', 30, 0.2, 0.32, 0);
    } },
    /* C, light feet: plucked strings, marimba asking small questions, a bass that walks in when it wants */
    nhe: { bpm: 108, ref: -24.5, make: function (T, cuts, tail, r, put) {
      var g = grid(T, 108, cuts, tail, 8, 12), B = g.bar, q8 = B / 8, sw = q8 * 0.14, CH = { C: [36, 48, 52, 55, 59], Am: [33, 45, 52, 55, 60], F: [41, 45, 48, 52, 57], G: [43, 47, 50, 55, 57], Dm: [38, 45, 50, 53, 60], Em: [40, 47, 50, 55, 59], D: [38, 45, 50, 54, 57], Fm: [41, 44, 48, 53, 56], Bb: [34, 46, 50, 53, 57] };
      var P = [['C', 'Am', 'F', 'G'], ['F', 'G', 'Em', 'Am'], ['C', 'D', 'F', 'C'], ['Dm', 'G', 'C', 'Am'], ['Am', 'D', 'F', 'G'], ['C', 'Bb', 'F', 'Fm']], AR = [[0, 2, 1, 3, 2, 1, 3, 2], [0, -1, 2, 3, -1, 2, 1, -1], [0, 3, 2, -1, 1, 3, -1, 2], [-1, 1, 2, 3, -1, 3, 2, 1]], SC = [60, 62, 64, 67, 69, 72, 74, 76, 79], RY = [[0, 3, 4, 7], [0, 1, 2, 5], [1, 2, 4], [0, 2, 3, 6, 7], [2, 3, 5]], lp = -1, pos = 4;
      function sp(h) { return h * q8 + (h % 2 ? sw : 0); }
      for (var s = 0; s + 1 < g.s.length; s++) {
        var a = g.s[s], z = g.s[s + 1], first = s === 0, e = first ? 0.3 : [0.7, 0.95, 0.5, 0.85][(s - 1) % 4], pi = first ? 0 : floor(r() * 6); if (pi === lp) pi = (pi + 1) % 6; lp = pi; var prog = P[pi], ar = AR[floor(r() * 4)], ry = RY[floor(r() * 5)], sh = []; for (var q = 0; q < 5; q++) sh.push(floor(r() * 5) - 2); var tune = first || s % 2 ? 'mari' : 'pizz';
        if (!first) put(a * B, 'chuong', 84, 0.3, 0.3, 0.3);
        for (var b = a; b < z; b++) {
          var t = b * B, k = b - a, c = CH[prog[k % 4]], ph = k % 4, h;
          if (!b) put(0.12, 'pizz', 60, 0.5, 0.5, -0.3); for (h = 0; h < 8; h++) { var i = ar[h]; if (i < 0 || r() > 0.55 + 0.5 * e || (first && k < 2 && h % 2)) continue; put(t + sp(h) + 0.006 * r(), 'pizz', c[1 + i] + (e > 0.8 && h % 4 === 2 ? 12 : 0), 0.25 + 0.4 * e, (h % 4 === 0 ? 0.5 : 0.33) * (0.8 + 0.4 * r()), -0.38); }
          if (!first || k > 3) { put(t, 'bass', c[0], 0.5, 0.72, 0); if (r() < 0.8) put(t + sp(r() < 0.6 ? 4 : 3), 'bass', r() < 0.6 ? c[0] : c[0] + 7, 0.4, 0.5, 0); if (r() < 0.35 * e) put(t + sp(7), 'bass', c[0] + (r() < 0.5 ? 2 : -1), 0.3, 0.36, 0); }
          if (e > 0.45) for (h = 0; h < 8; h++) if (r() < 0.93) put(t + sp(h), 'lac', h % 2 ? 6400 : 5200, 0.3, (h % 4 === 2 ? 0.42 : 0.2) * (0.75 + 0.5 * r()), 0.45);
          if (e > 0.6) { put(t + sp(2), 'tich', 1250, 0.3, 0.3, -0.2); put(t + sp(6), 'tich', 1250, 0.3, 0.34, -0.2); }
          // question (bars 1-2), answer (bar 3), rest (bar 4)
          if ((ph < 3 || r() < 0.2) && !(first && k < 2)) { var rr = ph === 2 ? ry.slice(0, 2) : ry; rr.forEach(function (p, i) { if (r() < 0.1) return; pos = clamp(pos + (ph === 1 ? -sh[i] : sh[i]) || pos, 1, 8); var m = SC[pos]; if (i === 0 || i === rr.length - 1) { var bd = 99, bm = m; for (var y = 0; y < 5; y++) for (var o = -1; o < 4; o++) { var cm = c[y] + 12 * o; if (abs(cm - m) < bd && cm > 57 && cm < 82) { bd = abs(cm - m); bm = cm; } } m = bm; } if (prog[k % 4] === 'Fm' && m % 12 === 9) m--; if (prog[k % 4] === 'D' && m % 12 === 5) m++; put(t + sp(p) + 0.008 * r(), tune, m + (tune === 'pizz' ? 12 : 0), 0.35 + 0.4 * e, 0.6 * (0.8 + 0.35 * r()), 0.22); if (e > 0.8 && i === rr.length - 1 && r() < 0.5) put(t + sp(p) + 0.01, 'chuong', m + 12, 0.3, 0.2, 0.4); }); }
          if (e > 0.6 && k % 2 === 0) put(t - 0.2, 'dong', c[3], 0.25, 0.13 * e, 0, 2.3 * B);
        }
      }
      [36, 48, 55, 64].forEach(function (m, i) { put(g.end + i * 0.035, i ? 'pizz' : 'bass', m, 0.6, i ? 0.42 : 0.6, -0.2 + 0.15 * i); }); put(g.end + 0.14, 'mari', 72, 0.5, 0.7, 0.2); put(g.end - 0.1, 'dong', 48, 0.3, 0.3, -0.4, tail + 1.2); put(g.end - 0.1, 'dong', 64, 0.3, 0.2, 0.4, tail + 1.2); put(g.end + 0.3, 'chuong', 84, 0.3, 0.36, 0.3); if (tail > 2.8) { put(g.end + 1.1, 'mari', 67, 0.3, 0.3, 0.2); put(g.end + 1.3, 'mari', 72, 0.3, 0.26, 0.2); }
    } }
  };
  function compose(name, T, cuts, tail, seed) {
    var out = [], M = MUSIC[name]; if (!M || !(T > 0.5)) return out;
    M.make(T, cuts, tail, rng(hstr(name + seed)), function (t, i, m, b, g, p, L) { if (g > 0.01 && t < T) out.push({ t: max(0.05, t), i: i, m: m, b: b, g: g, p: p || 0, L: L || 0, v: (out.length * 7 + m) % (i === 'cung' || i === 'tich' || i === 'lac' ? 4 : i === 'pizz' ? 2 : 1) }); });
    out.sort(function (a, b) { return a.t - b.t; }); return out;
  }

  /* ================================================================== the voice */
  function yielder(ms) { // lets the page breathe without timers that sleep in a hidden tab
    var last = Date.now(), ch = typeof MessageChannel !== 'undefined' && root.document ? new MessageChannel() : null, wait = null; if (ch) ch.port1.onmessage = function () { var w = wait; wait = null; if (w) w(); };
    return { due: function () { return Date.now() - last > (ms || 14); }, now: function () { return new Promise(function (ok) { function go() { last = Date.now(); ok(); } if (ch) { wait = go; ch.port2.postMessage(0); } else setImmediate(go); }); }, end: function () { if (ch) ch.port1.close(); } };
  }
  function stopIf(signal) { if (signal && signal.aborted) { var e = typeof DOMException !== 'undefined' ? new DOMException('Đã dừng', 'AbortError') : new Error('Đã dừng'); throw e; } }
  // any AudioBuffer-like object read at 48 kHz (band-limited interpolation when the rate differs)
  function Reader(b) {
    var ratio = b.sampleRate / SR, ch = b.numberOfChannels > 1 ? 2 : 1, d = [b.getChannelData(0)]; if (ch > 1) d.push(b.getChannelData(1));
    this.ch = ch; this.length = floor(b.length / ratio); var same = abs(ratio - 1) < 1e-9, N = 12, tab = null, cut = min(1, 1 / ratio) * 0.96, R = 256;
    if (!same) { tab = new Float32Array((2 * N * R) + 2); for (var i = 0; i < tab.length; i++) { var x = i / R - N, w = 0.5 + 0.5 * Math.cos(Math.PI * clamp(x / N, -1, 1)); tab[i] = (abs(x) < 1e-6 ? cut : sin(Math.PI * x * cut) / (Math.PI * x)) * w; } }
    this.read = function (c, from, out, n) {
      var s = d[min(c, ch - 1)], i; if (same) { for (i = 0; i < n; i++) { var k = from + i; out[i] = k >= 0 && k < s.length ? s[k] : 0; } return; }
      for (i = 0; i < n; i++) { var p = (from + i) * ratio, q = floor(p), fr = p - q, a = 0; if (q > -N && q < s.length + N) for (var j = -N + 1; j <= N; j++) { var z = q + j; if (z >= 0 && z < s.length) a += s[z] * tab[((j - fr + N) * R + 0.5) | 0]; } out[i] = a; }
    };
  }
  function hp2(f) { var w = TAU * f / SR, c = Math.cos(w), al = sin(w) / 1.414, a0 = 1 + al, b0 = (1 + c) / 2 / a0, a1 = -2 * c / a0, a2 = (1 - al) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0; return function (x, n) { for (var i = 0; i < n; i++) { var v = x[i], y = b0 * (v - 2 * x1 + x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = abs(y) < 1e-18 ? 0 : y; x[i] = y; } }; }
  var looked = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  // one walk over the recording: 10 ms energies, loudness, where somebody speaks
  async function listen(voice, signal, onProgress) {
    var g = hear(voice), Y = yielder(), q; try { while (!(q = g.next()).done) if (Y.due()) { stopIf(signal); if (onProgress) onProgress(q.value); await Y.now(); } } finally { Y.end(); } return q.value;
  }
  function listenNow(voice) { var g = hear(voice), q; do q = g.next(); while (!q.done); return q.value; }
  function* hear(voice) {
    if (looked && looked.has(voice)) return looked.get(voice);
    var rd = new Reader(voice), N = Math.ceil(rd.length / HOP), e = new Float32Array(N), pk = new Float32Array(N), M = new Meter(), step = HOP * 100, x = [new Float32Array(step), new Float32Array(step)], f = [hp2(75), hp2(75), hp2(75), hp2(75)], n = 0, i, k, c;
    {
      for (var at = 0; at < rd.length; at += step) {
        for (c = 0; c < rd.ch; c++) { rd.read(c, at, x[c], step); f[c * 2](x[c], step); f[c * 2 + 1](x[c], step); }
        M.push(x[0], rd.ch > 1 ? x[1] : x[0], step);
        for (k = 0; k < 100 && n < N; k++, n++) { var s = 0, p = 0; for (c = 0; c < rd.ch; c++) for (i = k * HOP; i < (k + 1) * HOP; i++) { var v = x[c][i]; s += v * v; if (v < 0) v = -v; if (v > p) p = v; } e[n] = lg(s / HOP / rd.ch); pk[n] = p; }
        yield at / rd.length;
      }
    }
    var L = M.integrated(), A = { e: e, pk: pk, lufs: L, reader: rd, dur: rd.length / SR, seg: segments(e) }; if (looked) looked.set(voice, A); return A;
  }
  function percentile(a, p) { var b = Float32Array.from(a).sort(); return b.length ? b[clamp(floor(p * b.length), 0, b.length - 1)] : -120; }
  // stretches of speech in 10 ms frames [from, to). Gaps shorter than 90 ms are consonants, not pauses
  function segments(e) {
    var N = e.length, loud = percentile(e, 0.9), live = []; for (var i = 0; i < N; i++) if (e[i] > -85) live.push(e[i]); if (loud < -65 || !live.length) return [];
    var floorDb = max(percentile(live, 0.05), -85), hi = clamp(floorDb + 13, loud - 36, loud - 13), lo = hi - 5, S = [], on = false, a = 0, s;
    for (i = 0; i <= N; i++) { var v = i < N ? (e[max(0, i - 1)] + 2 * e[i] + e[min(N - 1, i + 1)]) / 4 : -120; if (!on && v > hi) { on = true; a = i; while (a > 0 && e[a - 1] > lo && i - a < 12) a--; } else if (on && v < lo) { on = false; S.push([a, i]); } }
    var O = []; S.forEach(function (q) { var l = O[O.length - 1]; if (l && q[0] - l[1] < 9) l[1] = q[1]; else O.push(q.slice()); });
    // clicks and breaths: too short or too soft to be a word
    return O.filter(function (q) { var m = -120; for (s = q[0]; s < q[1]; s++) m = max(m, e[s]); return q[1] - q[0] >= 6 && m > loud - 24 && !(q[1] - q[0] < 40 && m < loud - 17); });
  }

  /* ================================================================== the mixer */
  var CEIL = db(-1.35), LOOK = 288, WARM = 3.2;
  var FIR = (function () { var T = []; for (var p = 1; p < 4; p++) { var h = [], s = 0; for (var i = -5; i <= 6; i++) { var x = i - p / 4, w = 0.5 + 0.5 * Math.cos(Math.PI * x / 6.6), v = abs(x) < 1e-9 ? 1 : sin(Math.PI * x) / (Math.PI * x) * w; h.push(v); s += v; } T.push(h.map(function (v) { return v / s; })); } return T; })();

  function filmLength(o, V) { var c = o.film && o.film.canh || [], t = 0; c.forEach(function (k) { if (isFinite(+k.den)) t = max(t, +k.den); }); if (+o.duration > 0) return +o.duration; return max(t, V ? V.dur : 0, 0.1); }

  async function makeMixer(o, full) {
    var voice = o.voice || null, prog = o.onProgress || function () {}, V = voice ? await listen(voice, o.signal, function (p) { prog(p * 0.1); }) : null;
    if (V && (V.lufs < -65 || !V.seg.length)) V = null;     // an empty recording
    var T = min(filmLength(o, V), 7200), LEN = round(T * SR), NF = Math.ceil(T * 100) + 40, name = MUSIC[o.music] ? o.music : null, i, k;
    var ev = chooseEvents(o.events, T);

    /* -- control curves, known in advance, so nothing pumps */
    var vg = null, mg = new Float32Array(NF), sg = new Float32Array(NF).fill(1), speechEnd = 0, ref = name ? MUSIC[name].ref : -18, talk = new Uint8Array(NF);
    if (V) {
      vg = new Float32Array(NF); var base = -14 - V.lufs, e = V.e, sp = V.seg; speechEnd = sp[sp.length - 1][1] / 100;
      // ride: half-way towards even loudness, over about 3 s
      var num = 0, den = 0, W = 150, ride = new Float32Array(NF), act = new Uint8Array(NF); sp.forEach(function (q) { for (k = q[0]; k < min(q[1], NF); k++) act[k] = 1; });
      var pw = new Float64Array(NF + 1), pn = new Float64Array(NF + 1); for (i = 0; i < NF; i++) { var on = act[i] && i < e.length; pw[i + 1] = pw[i] + (on ? pow(10, e[i] / 10) : 0); pn[i + 1] = pn[i] + (on ? 1 : 0); }
      var all = lg(pw[NF] / max(1, pn[NF])), prev = 0;
      for (i = 0; i < NF; i++) { var a0 = max(0, i - W), b0 = min(NF, i + W); den = pn[b0] - pn[a0]; num = pw[b0] - pw[a0]; var tg = den > 40 ? clamp((all - lg(num / den)) * 0.5, -3, 3.5) : prev; prev += (tg - prev) * 0.03; ride[i] = prev; }
      // compressor: 2:1 above the talking level + 5 dB, 10 ms frames looked at 1 ahead
      var gr = 0, shut = 0; for (i = 0; i < NF; i++) { var lv = i < e.length ? max(e[i], e[min(e.length - 1, i + 1)]) + ride[i] : -120, want = -0.5 * max(0, lv - (all + 4)); gr += (want - gr) * (want < gr ? 0.6 : 0.09); var near = 0; for (k = max(0, i - 18); k <= min(NF - 1, i + 6); k += 3) if (act[k]) near = 1; shut += ((near ? 0 : -7) - shut) * (near ? 0.5 : 0.05); vg[i] = db(base + ride[i] + gr + shut); }
      /* music: -30 under words, up in pauses of 0.8 s and more; it is down again before the next word */
      var up = new Float32Array(NF).fill(1); sp.forEach(function (q, j) { var n = sp[j + 1], a = q[0], b = n && n[0] - q[1] < 80 ? n[0] : q[1]; for (k = max(0, a); k < min(b, NF); k++) up[k] = 0; });
      for (i = 0; i < NF; i++) talk[i] = up[i] ? 0 : 1;
      var y = new Float32Array(NF), v = up[0] ? 1 : 0; for (i = 0; i < NF; i++) { v = up[i] ? min(1, v + 1 / 90) : 0; y[i] = v; } v = 1; for (i = NF - 1; i >= 0; i--) { v = up[i] ? min(1, v + 1 / 45) : 0; y[i] = min(y[i], v); }
      for (i = 0; i < NF; i++) { var s = y[i] * y[i] * (3 - 2 * y[i]); mg[i] = db(-30 - ref + 8.5 * s); sg[i] = db(-1.5 + 1.5 * s); }
    } else mg.fill(db(-20 - ref));
    var cuts = (o.film && o.film.canh || []).map(function (c) { return +c.tu; }).filter(function (t) { return t > 0; }), tail = V && T - speechEnd > 1.6 ? clamp(T - speechEnd - 0.15, 2.4, 6.5) : 4; if (name === 'nhe') tail = min(tail, 3.4); if (tail > T * 0.4) tail = T * 0.4;
    var score = name ? compose(name, T, cuts, tail, o.film && o.film.id || '') : [], mk = 1;
    var fadeN = min(1.1, T * 0.2) * SR;

    /* -- state */
    var BL = 2400, verb = new Verb(1.35, name === 'nhe' ? 1.5 : 2.6, 0.42), hpv = [], pos = 0, trimG = 1, S = {}, vb = [new Float32Array(BL), new Float32Array(BL)], sL = new Float32Array(BL), sR = new Float32Array(BL), wL = new Float32Array(BL), wR = new Float32Array(BL), rn = [0, 0, 0, 0, 0, 0], hs = [0, 0, 0, 0], meters = null;
    var si = 0, ei = 0, live = [], sLive = [];
    function restart(p) {
      pos = p; hpv = [hp2(75), hp2(75), hp2(75), hp2(75)]; verb.clear(); rn.fill(0); hs.fill(0); live = []; sLive = []; var t = p / SR; si = ei = 0;
      while (si < score.length && score[si].t < t) { if (score[si].t > t - 9) live.push(score[si]); si++; }
      while (ei < ev.length && ev[ei].t - leadOf(ev[ei]) < t) { if (ev[ei].t > t - 8) sLive.push(ev[ei]); ei++; }
    }
    function leadOf(e) { return e.name === 'dang' ? clamp(round((e.len || 1.8) * 10) / 10, LENS.min, LENS.max) : ONE[e.name][6] || 0; }
    ev.sort(function (a, b) { return a.t - leadOf(a) - (b.t - leadOf(b)); });
    function mixInto(q, at, gl, gr, L, R, r, n, wet, wL, wR) { var o = pos - at, a = max(0, -o), b = min(n, q.length - o), i; if (b <= a) return; if (wet) for (i = a; i < b; i++) { var v = q[o + i], x = v * gl, y = v * gr; L[i] += x; R[i] += y; wL[i] += x * wet; wR[i] += y * wet; } else if (r) for (i = a; i < b; i++) { L[i] += q[o + i] * gl; R[i] += r[o + i] * gr; } }
    // next n (<= BL) samples before the limiter
    function core(L, R, n) {
      var i, c, t1 = (pos + n) / SR, f, g0, g1, a; L.fill(0, 0, n); R.fill(0, 0, n);
      if (score.length && pos + n > 0) {
        sL.fill(0); sR.fill(0); wL.fill(0); wR.fill(0);
        while (si < score.length && score[si].t < t1) live.push(score[si++]);
        for (i = live.length - 1; i >= 0; i--) { var u = live[i], q = note(u.i, u.m, u.b, u.L, u.v), at = round(u.t * SR); if (at + q.length <= pos) { live[i] = live[live.length - 1]; live.pop(); continue; } mixInto(q, at, u.g * sqrt(0.5 - 0.5 * u.p) * 1.41, u.g * sqrt(0.5 + 0.5 * u.p) * 1.41, sL, sR, null, n, INS[u.i][0], wL, wR); }
        verb.run(wL, wR, sL, sR, n);
        if (meters) meters.m.push(sL, sR, n);
        for (i = 0; i < n; i += 480) { f = clamp(floor((pos + i) / HOP), 0, NF - 2); a = clamp((LEN - pos - i) / fadeN, 0, 1); a = a * a * (3 - 2 * a); g0 = mg[f] * mk * a; a = clamp((LEN - pos - i - 480) / fadeN, 0, 1); a = a * a * (3 - 2 * a); g1 = mg[f + 1] * mk * a; for (c = i; c < min(n, i + 480); c++) { a = g0 + (g1 - g0) * (c - i) / 480;
          // room for the consonants: the music loses a little around 2-4 kHz
          var x = sL[c] * a, y = sR[c] * a; hs[0] += (x - hs[0]) * 0.36; hs[1] += (x - hs[1]) * 0.17; hs[2] += (y - hs[2]) * 0.36; hs[3] += (y - hs[3]) * 0.17; L[c] = x - 0.45 * (hs[0] - hs[1]); R[c] = y - 0.45 * (hs[2] - hs[3]); } }
      }
      while (ei < ev.length && ev[ei].t - leadOf(ev[ei]) < t1) sLive.push(ev[ei++]);
      for (i = sLive.length - 1; i >= 0; i--) { var w = sLive[i], z = shot(w.name, w.v, w.len), st = round((w.t - z.lead) * SR); if (st + z.l.length <= pos) { sLive.splice(i, 1); continue; } a = w.g * sg[clamp(floor(w.t * 100), 0, NF - 1)]; mixInto(z.l, st, a * min(1, 1 - w.pan), a * min(1, 1 + w.pan), L, R, z.r, n); }
      // the room itself, about -62 LUFS, from the sample number so that it is the same everywhere
      for (i = 0; i < n; i++) { var h = Math.imul((pos + i) ^ 0x5bd1e995, 0x9E3779B1); h = Math.imul(h ^ (h >>> 15), 0x85EBCA6B); h ^= h >>> 13; var n1 = (h & 0xffff) / 32768 - 1, n2 = (h >>> 16) / 32768 - 1; rn[0] += (n1 - rn[0]) * 0.028; rn[1] += (rn[0] - rn[1]) * 0.09; rn[2] += (rn[1] - rn[2]) * 0.004; rn[3] += (n2 - rn[3]) * 0.028; rn[4] += (rn[3] - rn[4]) * 0.09; rn[5] += (rn[4] - rn[5]) * 0.004; L[i] += (rn[1] - rn[2]) * 0.0075; R[i] += (rn[4] - rn[5]) * 0.0075; }
      if (V) {
        var ch = V.reader.ch; for (c = 0; c < ch; c++) { V.reader.read(c, pos, vb[c], n); hpv[2 * c](vb[c], n); hpv[2 * c + 1](vb[c], n); }
        var v1 = vb[0], v2 = ch > 1 ? vb[1] : vb[0]; for (i = 0; i < n; i++) { f = clamp((pos + i) / HOP, 0, NF - 2); c = floor(f); a = vg[c] + (vg[c + 1] - vg[c]) * (f - c); L[i] += v1[i] * a; R[i] += v2[i] * a; }
      }
      pos += n;
      // the very first and last 25 ms
      if (pos - n < 1200) for (i = 0; i < n; i++) { a = clamp((pos - n + i) / 1200, 0, 1); L[i] *= a; R[i] *= a; }
      if (pos > LEN - 1200) for (i = 0; i < n; i++) { a = clamp((LEN - pos + n - i) / 1200, 0, 1); L[i] *= a; R[i] *= a; }
    }
    /* -- true-peak limiter with 6 ms of foresight (delay is hidden: the core runs ahead) */
    var dl, dr, need, gw, wp, gs, sum, rel, hold;
    function limReset() { dl = new Float32Array(LOOK + BL + 16); dr = new Float32Array(LOOK + BL + 16); need = new Float32Array(LOOK).fill(1); gw = new Float32Array(LOOK).fill(1); wp = 0; sum = LOOK; rel = 1; hold = 0; S.gr = 1; }
    function limit(L, R, n) {                              // in: new samples; out: samples LOOK earlier
      var K = LOOK + 12, i, p;                             // [0, K) is history
      for (i = 0; i < n; i++) { dl[K + i] = L[i] * trimG; dr[K + i] = R[i] * trimG; }
      var lp = 1;
      for (i = 0; i < n; i++) {
        var c = K + i - 6, a = dl[c], b = dr[c], m = max(a < 0 ? -a : a, b < 0 ? -b : b);
        if (m > CEIL * 0.55) for (p = 0; p < 3; p++) { var h = FIR[p], s = 0, u = 0; for (var j = 0; j < 12; j++) { s += dl[c - 5 + j] * h[j]; u += dr[c - 5 + j] * h[j]; } if (s < 0) s = -s; if (u < 0) u = -u; if (s > m) m = s; if (u > m) m = u; }
        // minimum over the window (hold), slow release, then a box filter: the gain is down exactly when the peak comes out
        var g = m > CEIL ? CEIL / m : 1; if (g <= rel) { rel = g; hold = LOOK; } else if (hold > 0) hold--; else rel += (g - rel) * 0.00028;
        // a lower peak hidden under an older, deeper one is still covered because release is monotone and slower than the window
        need[wp] = g; sum += rel - gw[wp]; gw[wp] = rel; if (++wp === LOOK) wp = 0;
        var y = min(1, sum / LOOK); if (y < lp) lp = y; var q = K + i - 6 - LOOK + 1; L[i] = dl[q] * y; R[i] = dr[q] * y;
        if (L[i] > CEIL) L[i] = CEIL; else if (L[i] < -CEIL) L[i] = -CEIL; if (R[i] > CEIL) R[i] = CEIL; else if (R[i] < -CEIL) R[i] = -CEIL;
      }
      if (lp < S.gr) S.gr = lp;
      dl.copyWithin(0, n, n + K); dr.copyWithin(0, n, n + K);
    }
    var DELAY = LOOK + 5, outPos = 0, tmpL = new Float32Array(BL), tmpR = new Float32Array(BL);
    function seek(p) { limReset(); var from = p - round(WARM * SR); if (from < 0) from = 0; restart(from); outPos = p; var skip = p - from + DELAY; while (skip > 0) { var n = min(BL, skip); core(tmpL, tmpR, n); limit(tmpL, tmpR, n); skip -= n; } }
    function pull(L, R, off, n) { while (n > 0) { var m = min(BL, n); core(tmpL, tmpR, m); limit(tmpL, tmpR, m); L.set(m === BL ? tmpL : tmpL.subarray(0, m), off); R.set(m === BL ? tmpR : tmpR.subarray(0, m), off); off += m; n -= m; outPos += m; } }

    var out = {
      sampleRate: SR, numberOfChannels: 2, length: LEN, duration: T, stats: { voiceIn: V ? V.lufs : null, events: (o.events || []).length, heard: ev.length, notes: score.length }, events: ev, score: score, duck: mg,
      read: function (from, n) { from = round(from); if (from !== outPos) seek(from); var L = new Float32Array(n), R = new Float32Array(n), m = clamp(LEN - from, 0, n); pull(L, R, 0, m); return [L, R]; }
    };
    seek(0);
    /* -- rehearsal: play it once to hear how loud it is, then set the final gain and the music's level */
    if (full) {
      var Y = yielder(), target = V ? -14 : name ? -18 : null, chunk = SR, use = function (i) { var a = (i - 3) * 10; for (var k = 0; k < 40; k += 5) if (!talk[a + k]) return false; return true; };
      try {
        if (target != null) for (var pass = 0; pass < (T < 90 ? 2 : 1); pass++) {
          var M = new Meter(); meters = { m: new Meter() }; seek(0); meters.m = new Meter(); restart(0); limReset(); outPos = 0; var skipN = DELAY; while (skipN > 0) { var q0 = min(BL, skipN); core(tmpL, tmpR, q0); limit(tmpL, tmpR, q0); skipN -= q0; } S.gr = 1;
          for (var at = 0; at < LEN; at += chunk) { var P = [new Float32Array(chunk), new Float32Array(chunk)], c1 = min(chunk, LEN - at); pull(P[0], P[1], 0, c1); M.push(P[0], P[1], c1); if (Y.due()) { stopIf(o.signal); prog(0.1 + 0.4 * at / LEN); await Y.now(); } }
          var I = M.integrated(), Lm = name ? meters.m.integrated(V ? use : null) : -120; if (Lm < -90 && name) Lm = meters.m.integrated();
          var mk0 = mk, tr0 = trimG; if (name && Lm > -90) mk = db(clamp(ref - Lm, -8, 8));
          if (I > -90) trimG = tr0 * db(clamp(target - I, -12, 12)) * (V ? 1 : mk0 / mk); if (V) mk /= trimG;
          out.stats.lufsBefore = I; out.stats.musicRaw = Lm; out.stats.musicUnder = V && name ? -30 : null;
        }
      } finally { Y.end(); meters = null; }
      seek(0); S.gr = 1;
    }
    out.stats.trim = 20 * Math.log10(trimG); Object.defineProperty(out.stats, 'limiter', { enumerable: true, get: function () { return 20 * Math.log10(S.gr); } });
    out._mute = function (w) { if (w === 'giong') { V = null; } else if (w === 'nhac') score.length = 0; else if (w === 'tieng') ev.length = 0; seek(outPos); };
    out._gains = function (t, m) { if (t != null) { trimG = t; mk = m; seek(outPos); } return [trimG, mk]; };
    return out;
  }

  function newBuffer(ch, n) {
    if (typeof AudioBuffer !== 'undefined') try { return new AudioBuffer({ numberOfChannels: ch, length: n, sampleRate: SR }); } catch (e) { throw new Error('Không đủ bộ nhớ cho âm thanh dài ' + round(n / SR / 60) + ' phút. Hãy chia phim thành hai phần.'); }
    var d = []; for (var c = 0; c < ch; c++) d.push(new Float32Array(n)); return { numberOfChannels: ch, length: n, sampleRate: SR, duration: n / SR, getChannelData: function (c) { return d[c]; } };
  }
  async function mix(o) {
    o = o || {}; var m = await makeMixer(o, true), b = newBuffer(2, m.length), L = b.getChannelData(0), R = b.getChannelData(1), Y = yielder(), M = new Meter();
    try { for (var at = 0; at < m.length; at += SR) { var n = min(SR, m.length - at), p = m.read(at, n); L.set(p[0], at); R.set(p[1], at); M.push(p[0], p[1], n); if (Y.due()) { stopIf(o.signal); if (o.onProgress) o.onProgress(0.5 + 0.5 * at / m.length); await Y.now(); } } } finally { Y.end(); }
    m.stats.lufs = M.integrated(); b.stats = Object.assign({}, m.stats); if (o.onProgress) o.onProgress(1); return b;
  }

  /* ================================================================== files */
  async function decode(file) {
    var ab = file instanceof ArrayBuffer ? file : await file.arrayBuffer(); if (!ab.byteLength) throw new Error('Tệp âm thanh trống.');
    var OC = root.OfflineAudioContext || root.webkitOfflineAudioContext; if (!OC) throw new Error('Trình duyệt này không giải mã được âm thanh.');
    var b; try { var c = new OC(1, 1, SR); b = await new Promise(function (ok, no) { var p = c.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); }); } catch (e) { throw new Error('Không đọc được tệp âm thanh' + (file.name ? ' “' + file.name + '”' : '') + '. Hãy thử MP3, WAV hoặc M4A.'); }
    if (!b || !b.length) throw new Error('Tệp âm thanh trống.');
    // a voice-over saved as stereo is nearly always the same thing twice: keep one channel, half the memory
    if (b.numberOfChannels > 1) { var l = b.getChannelData(0), r = b.getChannelData(1), s = 0, d = 0, i, st = max(1, floor(b.length / 4e6)); for (i = 0; i < b.length; i += st) { var u = l[i] + r[i], v = l[i] - r[i]; s += u * u; d += v * v; } if (d < s * 0.002) { var m = newBuffer(1, b.length), x = m.getChannelData(0); if (b.sampleRate === SR) { for (i = 0; i < x.length; i++) x[i] = (l[i] + r[i]) / 2; b = m; } } }
    await listen(b); return b;
  }

  /* ================================================================== text on audio
   * Clauses of the script (split at punctuation) are laid on the pauses of the recording. Spoken time is measured without pauses and compared with
   * the number of syllables; a full stop wants a long pause, a comma a short one or none. Dynamic programming finds the cheapest order-preserving fit. */
  var DIG = [1, 1, 1, 1, 1, 1, 1, 2, 1, 1];                  // syllables of zero..nine, roughly ("zero" is rarely said)
  function syllables(s) {
    var n = 0, t = String(s).normalize('NFC'); if (!t.trim()) return 0;
    (t.match(/[$€£₫]?\d[\d.,]*\s?(?:%|[kmbt]n?\b)?/gi) || []).forEach(function (q) {
      var d = q.replace(/[^\d.]/g, '').replace(/\.$/, ''), p = d.split('.'), w = p[0], k = 0; if (/^(1[89]|20)\d\d$/.test(q)) k = 4; else { for (var i = 0; i < w.length; i++) { var z = +w[i], o = (w.length - 1 - i) % 3; if (!z) continue; k += DIG[z] + (o === 2 ? 2 : o === 1 ? 1 : 0); } k += floor((w.length - 1) / 3) * 2; if (!k) k = 2; if (p[1]) k += 1 + p[1].length * 1.1; } if (/[$€£]/.test(q)) k += 2; if (/%/.test(q)) k += 2; if (/[kmbt]n?$/i.test(q)) k += 2; n += k;
    });
    t = t.replace(/[$€£₫]?\d[\d.,]*\s?(?:%|[kmbt]n?\b)?/gi, ' ');
    (t.match(/[\p{L}\p{M}'’]+/gu) || []).forEach(function (w) {
      if (/^[A-Z]{2,5}$/.test(w)) { n += w.length + (/W/.test(w) ? 2 : 0); return; }   // FBI, IMF
      var b = w.toLowerCase().normalize('NFD').replace(/đ/g, 'd'), viet = /[\u0300-\u036f]/.test(b); b = b.replace(/[\u0300-\u036f]/g, ''); if (viet) { n += 1; return; }
      b = b.replace(/[^a-z]/g, ''); if (!b) { n += 1; return; } var k = (b.replace(/(?:[^laeiouy]es|[^dt]ed|[^l]e)$/, function (z) { return b.length > 3 ? z[0] : z; }).replace(/^y/, '').match(/[aeiouy]{1,2}/g) || []).length; n += max(1, k);
    });
    return n;
  }
  function clauses(texts) {
    var U = []; texts.forEach(function (tx, k) {
      var s = String(tx == null ? '' : tx).replace(/\s+/g, ' ').trim(), re = /[^.!?…;:,–—]*(?:\d[.,]\d[^.!?…;:,–—]*)*(?:[.!?…;:,–—]+["”’')\]]*|$)/g, m, part = []; while ((m = re.exec(s)) && m[0] !== '') { part.push(m[0]); if (re.lastIndex >= s.length) break; }
      var cur = null; part.forEach(function (p, i) { var y = syllables(p), kind = /[.!?…]["”’')\]]*$/.test(p) ? 2 : 1; if (/\b(?:Mr|Mrs|Dr|St|vs|No|Inc|U\.S|[A-Z])\.$/.test(p)) kind = 0; if (cur) { cur.y += y; cur.kind = kind; } else cur = { k: k, y: y, kind: kind }; if (cur.kind === 2 || (cur.y >= 3 && cur.kind) || i === part.length - 1) { U.push(cur); cur = null; } });
      if (!part.length) U.push({ k: k, y: 0, kind: 0 }); U[U.length - 1].end = true;
    });
    // a scrap at the end of a scene ("Why?") stays its own unit; a scrap inside is joined to the clause before
    return U;
  }
  function align(texts, voice) {                           // a plain array, at once: decode() has already listened to the recording
    texts = (texts || []).map(function (t) { return typeof t === 'string' ? t : t && (t.loi || t.text) || ''; }); if (!texts.length) return [];
    var V = listenNow(voice), dur = V.dur, U = clauses(texts), seg = V.seg, e = V.e, total = 0, i, j, k; U.forEach(function (u) { total += u.y; });
    if (!seg.length || !total) { var acc = 0, W = texts.map(function (t) { return max(1, syllables(t)); }), sum = W.reduce(function (a, b) { return a + b; }, 0); return W.map(function (w) { var a = acc / sum * dur; acc += w; return { tu: a, den: acc / sum * dur, noi: { tu: a, den: acc / sum * dur }, tin: 0 }; }); }
    // candidate cuts: [end of speech before, start of speech after, pause length, voiced seconds before it]
    var C = [], voiced = 0, loud = percentile(e, 0.9); C.push({ a: seg[0][0], b: seg[0][0], g: 9, v: 0 });
    seg.forEach(function (q, s) {
      // weak spots inside a long run of speech, for readers who do not breathe between sentences
      for (i = q[0] + 12; i < q[1] - 12; i++) { var lo = true; for (k = i - 9; k <= i + 9; k++) if (e[k] < e[i] || (e[k] === e[i] && k < i)) { lo = false; break; } if (lo && e[i] < loud - 11) C.push({ a: i, b: i, g: 0, v: voiced + (i - q[0]) / 100, dip: clamp((loud - 11 - e[i]) / 20, 0, 1) }); }
      voiced += (q[1] - q[0]) / 100; var n = seg[s + 1]; C.push({ a: q[1], b: n ? n[0] : q[1], g: n ? (n[0] - q[1]) / 100 : 9, v: voiced });
    });
    var N = C.length, K = U.length, rate = voiced / total, med = percentile(C.filter(function (c) { return c.g > 0 && c.g < 5; }).map(function (c) { return c.g; }), 0.5), cumY = [0]; U.forEach(function (u) { cumY.push(cumY[cumY.length - 1] + u.y); });
    function join(c, kind) {                               // price of ending a clause of this kind here
      if (kind === 2) return c.g ? 1.1 * pow(max(0, 1 - c.g / max(0.32, med * 1.1)), 2) * 3 - 0.35 * min(1, c.g / 0.9) : 4.6 - 1.2 * c.dip;
      if (kind === 1) return c.g ? 0.35 * max(0, c.g - 0.55) - 0.15 : 1.3 - 0.6 * c.dip; return c.g ? 0.8 + c.g : 0.7 - 0.3 * c.dip;
    }
    var INF = 1e15, path; for (var turn = 0; turn < 2; turn++) {
      var cost = new Float64Array(N).fill(INF), back = []; cost[0] = 0;
      for (k = 0; k < K; k++) {
        var nx = new Float64Array(N).fill(INF), bk = new Int32Array(N).fill(-1), want = U[k].y * (path ? rateAt(k) : rate), sd = 0.13 + 0.2 * want + 0.06 * sqrt(want), lastU = k === K - 1;
        for (j = 0; j < N; j++) { if (cost[j] >= INF) continue; var v0 = C[j].v; for (i = U[k].y ? j + 1 : j; i < N; i++) { var d = C[i].v - v0; if (d > want + 6 * sd + 1) break; if (lastU && i < N - 1) continue; var z = (d - want) / sd, zz = z * z; if (zz > 9) zz = 9 + 3 * (abs(z) - 3); var q = cost[j] + 0.5 * zz + (lastU || !U[k].y ? 0 : join(C[i], U[k].kind)); if (!lastU) { // big pauses jumped over inside a clause
            q += skipPrice(j, i); } if (q < nx[i]) { nx[i] = q; bk[i] = j; } } }
        cost = nx; back.push(bk); 
        var any = false; for (i = 0; i < N; i++) if (cost[i] < INF) { any = true; break; } if (!any) break;
      }
      if (!any || cost[N - 1] >= INF) { path = null; break; }
      var P = [N - 1]; for (k = K - 1; k >= 0; k--) P.unshift(back[k][P[0]]); path = P;
    }
    function rateAt(k) { var a = max(0, k - 6), b = min(K, k + 7), y = cumY[b] - cumY[a], v = C[path[b]].v - C[path[a]].v; return y > 12 ? 0.5 * rate + 0.5 * clamp(v / y, rate * 0.6, rate * 1.6) : rate; }
    var long; function skipPrice(a, b) { if (!long) { long = new Float64Array(N + 1); for (var x = 0; x < N; x++) long[x + 1] = long[x] + (C[x].g > 0.42 && C[x].g < 9 ? 1.1 * min(1.6, C[x].g / 0.42 - 0.7) : 0); } return b > a + 1 ? long[b] - long[a + 1] : 0; }
    if (!path) { // the script and the recording do not fit: spread by length, snapped to the nearest pause
      path = [0]; var last = 0; for (k = 1; k <= K; k++) { var goal = cumY[k] / total * voiced, bi = last; for (i = last; i < N; i++) if (abs(C[i].v - goal) - 0.3 * min(1, C[i].g) < abs(C[bi].v - goal) - 0.3 * min(1, C[bi].g)) bi = i; path.push(k === K ? N - 1 : bi); last = bi; }
    }
    var out = [], from = 0; for (k = 0; k < K; k++) if (U[k].end) { var c0 = C[path[from]], c1 = C[path[k + 1]], y = cumY[k + 1] - cumY[from], real = c1.v - c0.v, fit = y ? exp(-pow(Math.log(max(0.05, real) / (y * rate)) / 0.5, 2)) : 0.3; out.push({ noi: { tu: c0.b / 100, den: c1.a / 100 }, tin: round(100 * fit * (k === K - 1 ? 1 : clamp(0.4 + c1.g * 1.6, 0.4, 1))) / 100 }); from = k + 1; }
    // cuts fall just before the next words: the picture is there when they begin
    for (i = 0; i < out.length; i++) { out[i].tu = i ? out[i - 1].den : 0; var nn = out[i + 1]; out[i].den = nn ? max(out[i].noi.den + (nn.noi.tu - out[i].noi.den) * 0.35, nn.noi.tu - 0.15) : dur; if (out[i].den < out[i].tu) out[i].den = out[i].tu; }
    return out;
  }

  /* ================================================================== live */
  var ctx = null, master = null, run = null, vol = 1, gainsOf = null;
  function context() { if (!ctx) { var AC = root.AudioContext || root.webkitAudioContext; if (!AC) throw new Error('Trình duyệt này không phát được âm thanh.'); try { ctx = new AC({ sampleRate: SR, latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); } master = ctx.createGain(); master.gain.value = vol; master.connect(ctx.destination); } if (ctx.state !== 'running' && ctx.resume) { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } return ctx; }
  function latency() { return clamp((ctx.outputLatency || 0) || (ctx.baseLatency || 0), 0, 0.35); }
  function stop() { var r = run; run = null; if (!r) return; clearInterval(r.timer); try { r.out.gain.cancelScheduledValues(0); r.out.gain.setTargetAtTime(0, ctx.currentTime, 0.012); } catch (e) {} var q = r.nodes; setTimeout(function () { q.forEach(function (n) { try { n.stop(); n.disconnect(); } catch (e) {} }); try { r.out.disconnect(); } catch (e) {} }, 90); }
  // the audio clock moves in steps of 3-40 ms; the picture wants a smooth one, so the page's clock runs between them and is pulled along
  var skew = null; function smooth() { var p = performance.now() / 1000, d = ctx.currentTime - p; if (skew == null || abs(d - skew) > 0.12) skew = d; else skew += (d - skew) * 0.04; return p + skew; }
  function heard(r) { return r.t0 == null ? r.at : clamp(r.at + smooth() - r.t0 - latency(), r.at, r.m ? r.m.duration : 1e9); }
  function play(film, o) {
    if (typeof o === 'number') o = { at: o }; o = Object.assign({}, o, { film: film }); if (o.music === undefined) o.music = film && film.nhac; var c = context(); stop();
    var r = run = { at: max(0, +o.at || 0), t0: null, nodes: [], out: c.createGain(), o: o, m: null, pos: 0, next: 0 }; r.out.connect(master);
    return makeMixer(o, false).then(function (m) {
      if (run !== r) return false; r.m = m; var g = gainsOf && gainsOf.voice === (o.voice || null) && gainsOf.music === o.music ? gainsOf.g : null; if (g) m._gains(g[0], g[1]);
skew = null; if (o.clock) begin(r, +o.clock() || 0); else { r.pos = round(r.at * SR); var first = m.read(r.pos, 9600); r.t0 = c.currentTime + 0.05; r.next = r.t0; push(r, first, 0); }
      pump(r); r.timer = setInterval(function () { pump(r); }, 70); return true;
    }).catch(function (e) { if (run === r) stop(); if (o.onerror) o.onerror(e); else throw e; });
  }
  function push(r, p, late) { var n = min(p[0].length, r.m.length - r.pos); if (n <= 0) return; var b = ctx.createBuffer(2, n, SR), s = ctx.createBufferSource(); b.getChannelData(0).set(p[0].subarray(0, n)); b.getChannelData(1).set(p[1].subarray(0, n)); s.buffer = b; s.connect(r.out); s.start(r.next, late || 0); s.onended = function () { var i = r.nodes.indexOf(s); if (i >= 0) r.nodes.splice(i, 1); s.disconnect(); }; r.nodes.push(s); r.pos += n; r.next += n / SR - (late || 0); }
  function pump(r) {
    if (run !== r) return; try {
      if (ctx.state !== 'running') return; var hidden = root.document && root.document.hidden, ahead = hidden ? 3 : 1.1, t0 = Date.now();
      if (r.o.clock && r.t0 != null) { var want = +r.o.clock(), d = want - heard(r); if (abs(d) > 0.08 && want < r.m.duration) { r.off = (r.off || 0) + 1; if (r.off > 2 || abs(d) > 0.4) return jump(r, want); } else r.off = 0; }
      if (r.next < ctx.currentTime + 0.01 && r.pos < r.m.length) return jump(r, r.at + ctx.currentTime - r.t0 + 0.05);   // starved: go on where the clock is
      while (r.pos < r.m.length && r.next - ctx.currentTime < ahead && (hidden || Date.now() - t0 < 24)) push(r, r.m.read(r.pos, 9600));
      if (r.pos >= r.m.length && ctx.currentTime > r.next + latency()) { var f = r.o.onend; stop(); if (f) f(); }
    } catch (e) { stop(); if (r.o.onerror) r.o.onerror(e); else throw e; }
  }
  function jump(r, t) {
    var old = r.out, q = r.nodes, c0 = ctx.currentTime; old.gain.setTargetAtTime(0, c0, 0.012); setTimeout(function () { q.forEach(function (n) { try { n.stop(); } catch (e) {} }); old.disconnect(); }, 90);
    r.nodes = []; r.out = ctx.createGain(); r.out.connect(master); r.off = 0; r.jumps = (r.jumps || 0) + 1; begin(r, t);
  }
  // start so that film time t is heard now. Rendering takes a moment: aim a little ahead and leave out what is already past
  function begin(r, t) {
    var c0 = ctx.currentTime, at = clamp(t + 0.12, 0, r.m.duration); r.pos = round(at * SR); var p = r.m.read(r.pos, 14400), film = r.o.clock ? +r.o.clock() || 0 : t + ctx.currentTime - c0;
    var when = ctx.currentTime + at - film - latency(), late = clamp(ctx.currentTime + 0.004 - when, 0, 0.29); r.at = at; r.t0 = when; r.next = when + late; push(r, p, late);
  }
  function once(name, o) { o = o || {}; var n = resolve(name); if (!n) return; var c = context(), z = shot(n, floor(performance.now()) % 7, o.len), b = c.createBuffer(2, z.l.length, SR), s = c.createBufferSource(), g = c.createGain(); b.getChannelData(0).set(z.l); b.getChannelData(1).set(z.r); s.buffer = b; g.gain.value = (o.gain == null ? 1 : o.gain) * 1.6; s.connect(g); g.connect(master); s.start(); }

  async function bank(c) { var out = {}, Y = yielder(); for (var n in ONE) { var z = shot(n, 0), b = c && c.createBuffer ? c.createBuffer(2, z.l.length, SR) : newBuffer(2, z.l.length); b.getChannelData(0).set(z.l); b.getChannelData(1).set(z.r); out[n] = b; if (Y.due()) await Y.now(); } Y.end(); return out; }

  G.Sound = {
    NAMES: Object.keys(ONE), ALIAS: ALIAS, MUSIC: { tram: 'Trầm, điều tra', cang: 'Căng dần', nhe: 'Nhẹ, tò mò' }, SAMPLE_RATE: SR,
    bank: bank, mix: async function (o) { var b = await mix(o); return b; },
    mixer: async function (o) { o = o || {}; var m = await makeMixer(o, true); gainsOf = { voice: o.voice || null, music: o.music, g: m._gains() }; return m; },
    decode: decode, align: align, speech: async function (v) { return (await listen(v)).seg.map(function (s) { return { tu: s[0] / 100, den: s[1] / 100 }; }); },
    play: play, stop: stop, time: function () { return run ? heard(run) : 0; }, playing: function () { return !!run; }, volume: function (v) { vol = clamp(+v || 0, 0, 1); if (master) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.02); return vol; }, once: once,
    unlock: function () { context(); }, resolve: resolve, stats: function () { return { state: ctx ? ctx.state : 'locked', jumps: run && run.jumps || 0, ahead: run && run.t0 != null ? run.next - ctx.currentTime : 0 }; },
    _t: { shot: shot, ONE: ONE, compose: compose, INS: INS, Meter: Meter, chooseEvents: chooseEvents, syllables: syllables, clauses: clauses, listen: listen, note: note, newBuffer: newBuffer }
  };
  if (typeof module !== 'undefined') module.exports = G;
})(typeof window !== 'undefined' ? window : globalThis);
