/* Ly cuối – Ly.Sound. A small café in the rain: everything is synthesised here, the lo-fi tune is original.
 *   unlock()                       inside a tap / click / key handler, as often as you like. nen() asked before it starts then
 *   setMuted(b) .isMuted()
 *   play(name [, {gain, pitch, pan, ms}]) -> bool    names = rot giot meo ru leng tick pop den
 *        rot: pour of {ms} (default 2400, 1200..4800), the note of the glass climbs as it fills; a new pour or purr replaces the old one
 *   stop([name])                   fades one-shots out (all without a name)
 *   nen(bool [, {mua:bool, dem:0..1, nhac:bool}])    café: rain on a tin roof or a quiet street, far motorbikes, and the tune (nhac:false = without). Eased; call it as often as you like
 *   stats()
 * Session type 'ambient': silent with the ring switch off and mixes with the listener's own music. Wrapper borrowed from ../loto/js/sound.js. */
(function (root) {
  'use strict';
  var Ly = root.Ly = root.Ly || {}, TAU = Math.PI * 2, PI = Math.PI, exp = Math.exp, sin = Math.sin, pow = Math.pow, SR = 24000;

  /* ------------------------------------------------------------------ helpers */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function hz(m) { return 440 * pow(2, (m - 69) / 12); }
  function bq(x, type, f, q, sr) {
    f = Math.min(f, sr * 0.47); var w = TAU * f / sr, c = Math.cos(w), al = sin(w) / (2 * q), a0 = 1 + al, b0, b1, b2, a1 = -2 * c / a0, a2 = (1 - al) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, i, v, y;
    if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; } else { b0 = al; b1 = 0; b2 = -al; }
    b0 /= a0; b1 /= a0; b2 /= a0; for (i = 0; i < x.length; i++) { v = x[i]; y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
  }
  function buf0(sec, sr) { return new Float32Array(Math.max(1, Math.round(sec * sr))); }
  function noise(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
  function mix(d, s, g, at) { at = at | 0; var n = Math.min(s.length, d.length - at); for (var i = 0; i < n; i++) d[at + i] += s[i] * g; return d; }
  function mode(d, sr, at, f, amp, t60, ph, atk) {       // decaying sine
    if (f > sr * 0.45) return; var i0 = Math.round(at * sr), n = Math.min(d.length - i0, Math.ceil(t60 * sr * 1.1)), w = TAU * f / sr, k = pow(0.001, 1 / (t60 * sr)), s = sin(ph || 0), c = Math.cos(ph || 0), cw = Math.cos(w) * k, sw = sin(w) * k, na = Math.max(1, (atk || 0.001) * sr);
    for (var i = 0; i < n; i++) { d[i0 + i] += s * amp * (i < na ? i / na : 1); var s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2; }
  }
  function hiss(r, sr, sec, type, f, q, fn) { var x = noise(Math.round(sec * sr), r); bq(x, type, f, q, sr); for (var i = 0; i < x.length; i++) x[i] *= fn(i / sr); return x; }
  function peak(x) { var m = 0; for (var i = 0; i < x.length; i++) { var a = Math.abs(x[i]); if (a > m) m = a; } return m; }
  function done(x, sr, fin, fout, hp) {                  // no DC, soft ends, peak 1
    bq(x, 'hp', hp || 35, 0.7, sr); var a = Math.max(2, Math.round((fin || 0.0008) * sr)), b = Math.round((fout || 0.03) * sr), n = x.length, i; for (i = 0; i < a && i < n; i++) x[i] *= i / a; for (i = 0; i < b && i < n; i++) x[n - 1 - i] *= i / b;
    var g = 1 / (peak(x) || 1); for (i = 0; i < n; i++) x[i] *= g; return x;
  }
  function dec(k) { return function (t) { return exp(-t * k); }; }

  // a blown tone: one period stored at eight brightnesses; pitch, brightness and loudness are functions of time
  function blow(x, sr, f, spec, pitch, bright, amp, ph) {
    var T = [], N = 1024, b, k, i; for (b = 0; b < 8; b++) { var t = new Float32Array(N + 1); for (k = 1; k * f < Math.min(11000, sr * 0.42) && k < 48; k++) { var a = spec(k * f, k, b / 7); if (a < 0.0008) continue; var w = TAU * k / N, c = 2 * Math.cos(w), y1 = sin(k * k * 0.37 - w), y2 = sin(k * k * 0.37 - 2 * w); for (i = 0; i <= N; i++) { var y = c * y1 - y2; y2 = y1; y1 = y; t[i] += a * y; } } T.push(t); }
    ph = ph || 0; var ff = f, br = 0, am = 0, d1 = 0, d2 = 0; for (i = 0; i < x.length; i++) {
      if ((i & 31) === 0) { var s = i / sr, e = s + 32 / sr; ff = f * pitch(s); if (!i) { br = clamp(bright(0), 0, 0.999) * 7; am = amp(0); } d1 = (clamp(bright(e), 0, 0.999) * 7 - br) / 32; d2 = (amp(e) - am) / 32; }
      var p = ph * N, j = p | 0, q = br | 0, u = p - j, v = br - q, A = T[q], B = T[Math.min(7, q + 1)]; x[i] += am * ((A[j] + (A[j + 1] - A[j]) * u) * (1 - v) + (B[j] + (B[j + 1] - B[j]) * u) * v); ph += ff / sr; if (ph >= 1) ph -= 1; br += d1; am += d2; }
    return x;
  }
  function chirp(x, sr, at, len, f, a) {                 // sine with moving pitch f(s) and loudness a(s)
    var i0 = Math.round(at * sr), n = Math.min(x.length - i0, Math.round(len * sr)), p = 0; for (var i = 0; i < n; i++) { var t = i / sr; x[i0 + i] += a(t) * sin(TAU * p); p += f(t) / sr; } return x;
  }
  function sweep(x, sr, f, q) {                          // band-pass whose centre moves, unity at the centre
    var lo = 0, bp = 0, g = 0, k = 1 / q, a = 0; for (var i = 0; i < x.length; i++) { if ((i & 15) === 0) { g = Math.tan(PI * Math.min(f(i / sr), sr * 0.42) / sr); a = 1 / (1 + g * (g + k)); } var h = (x[i] - lo * (1) - bp * (g + k)) * a, b = g * h + bp, l = g * b + lo; bp = g * h + b; lo = g * b + l; x[i] = b * k; } return x;
  }
  function hump(t, L) { return t <= 0 || t >= L ? 0 : sin(PI * t / L); }
  function around(sec, sr, tail, make) {                 // seamless loop: the filters run in over the end of the same noise, tails wrap to the front
    var n = Math.round(sec * sr), x = make(n), i, y = new Float32Array(n); for (i = 0; i < n; i++) y[i] = x[i]; for (i = n; i < x.length; i++) y[(i - n) % n] += x[i]; return y;
  }
  function loopHiss(r, sr, n, chain) { var w = noise(n, r), p = Math.min(n, sr / 2 | 0), x = new Float32Array(n + p); x.set(w.subarray(n - p)); x.set(w, p); chain.forEach(function (c) { bq(x, c[0], c[1], c[2], sr); }); return x.slice(p); }
  function unit(x, v) { var s = 0, i; for (i = 0; i < x.length; i++) s += x[i] * x[i]; s = (v || 0.1) / Math.sqrt(s / x.length || 1); for (i = 0; i < x.length; i++) x[i] *= s; return x; }

  /* ------------------------------------------------------------------ instruments of the tune: I.name(sr, midi, r) -> mono, peak 1 */
  var STEP = { ep: 3, vib: 4, bas: 3, kic: 0, bru: 0, swi: 0, hat: 0 }, VAR = { bru: 2, swi: 2, hat: 2 };
  var I = {
    ep: function (sr, m) { var f = hz(m), T = 4.2 * pow(2, (55 - m) / 18), L = 2, x = buf0(L, sr); [-1, 1].forEach(function (d) { var g = f * pow(2, d * 1.6 / 1200), p = d * 0.3; mode(x, sr, 0, g, 0.5, T, p, 0.006); mode(x, sr, 0, 2 * g, 0.14, T * 0.42, p, 0.005); mode(x, sr, 0, 3 * g, 0.05, T * 0.25, p, 0.004); mode(x, sr, 0, 4 * g, 0.022, T * 0.16, p, 0.004); }); mode(x, sr, 0, 7.1 * f, 0.035, 0.14, 0, 0.003); return done(x, sr, 0.003, 0.45, 60); },
    vib: function (sr, m) { var f = hz(m), x = buf0(1.6, sr), i; mode(x, sr, 0, f, 1, 2.4, 0, 0.007); mode(x, sr, 0, f * 2, 0.1, 1, 1, 0.006); mode(x, sr, 0, f * 4, 0.09, 0.4, 0, 0.003); for (i = 0; i < x.length; i++) x[i] *= 1 - 0.13 * (1 - Math.cos(TAU * 4.3 * i / sr)); return done(x, sr, 0.003, 0.5, 100); },
    bas: function (sr, m, r) { var f = hz(m), x = buf0(1.6, sr); [[1, 1, 2.2], [2, 0.5, 1.2], [3, 0.24, 0.7], [4, 0.1, 0.4], [5, 0.05, 0.25]].forEach(function (q, i) { mode(x, sr, 0, f * q[0], q[1], q[2], i, 0.01); }); mix(x, hiss(r, sr, 0.03, 'bp', 700, 0.8, dec(120)), 0.12, 0); return done(x, sr, 0.005, 0.3, 32); },
    kic: function (sr, m, r) { var x = buf0(0.32, sr); chirp(x, sr, 0, 0.3, function (t) { return 58 + 75 * exp(-t * 45); }, function (t) { return exp(-t * 15); }); mix(x, hiss(r, sr, 0.02, 'bp', 900, 0.7, dec(200)), 0.14, 0); return done(x, sr, 0.003, 0.08, 35); },
    bru: function (sr, m, r) { var x = hiss(r, sr, 0.26, 'bp', 2500, 0.5, function (t) { return smooth(0, 0.006, t) * (0.75 * exp(-t * 34) + 0.25 * exp(-t * 13)); }); mode(x, sr, 0.001, 196, 0.14, 0.12, 0, 0.003); return done(x, sr, 0.003, 0.08, 120); },
    swi: function (sr, m, r) { return done(hiss(r, sr, 0.85, 'bp', 3300, 0.6, function (t) { return pow(hump(t, 0.85), 1.6) * (1 + 0.3 * sin(TAU * 5 * t)); }), sr, 0.02, 0.1, 400); },
    hat: function (sr, m, r) { return done(hiss(r, sr, 0.09, 'hp', 6500, 0.7, dec(70)), sr, 0.002, 0.03, 2000); }
  };

  /* ------------------------------------------------------------------ one-shots: F0.name = [make(sr, r, variant), gain, variants] and loops: N0.name = make(sr, r) at rms 0.1 */
  function pour(L) { return function (sr, r) {
    var n = L + 0.35, x = buf0(n, sr), F = function (t) { return 430 * pow(3.4, clamp((t - 0.1) / (L - 0.1), 0, 1)); }, A = function (t) { return smooth(0.02, 0.16, t) * (1 - smooth(L - 0.28, L, t)); }, wob = function (t) { return 1 + 0.16 * sin(TAU * 7.3 * t) + 0.12 * sin(TAU * 11.9 * t + 1); }, lay = function (f, q, g) { var y = sweep(noise(x.length, r), sr, f, q); for (var i = 0; i < y.length; i++) y[i] *= A(i / sr) * wob(i / sr); mix(x, y, g, 0); };
    lay(F, 7, 1); lay(function (t) { return 2.9 * F(t); }, 6, 0.24); lay(function () { return 3600; }, 0.7, 0.05);
    for (var t = 0.1; t < L - 0.06; t += -Math.log(1 - r() * 0.99) / 38) (function (f, l, g) { chirp(x, sr, t, l, function (s) { return f * (1 + 0.22 * s / l); }, function (s) { return g * hump(s, l) * exp(-s * 22); }); })(F(t) * (0.8 + 0.9 * r()), 0.016 + 0.03 * r(), (0.1 + 0.32 * r() * r()) * A(t));
    [[0.02, 1560, 0.3], [0.17, 1700, 0.2]].forEach(function (d) { chirp(x, sr, L + d[0], 0.07, function (s) { return d[1] * (1 + 5 * s); }, function (s) { return d[2] * smooth(0, 0.003, s) * exp(-s * 55); }); }); return done(x, sr, 0.01, 0.06, 180); }; }
  var POUR = [1.6, 2.4, 3.4];
  var F0 = {
    rot: [function (sr, r, v) { return pour(POUR[v])(sr, r); }, 1, 3],
    giot: [function (sr, r, v) { var x = buf0(0.3, sr), f = [640, 760, 880, 710][v]; chirp(x, sr, 0.002, 0.16, function (t) { return f * (1 + 0.55 * smooth(0, 0.07, t)); }, function (t) { return smooth(0, 0.004, t) * exp(-t * 36); }); mode(x, sr, 0, 2300 + 150 * v, 0.1, 0.03, 0, 0.0015); if (v % 2) chirp(x, sr, 0.085, 0.12, function (t) { return f * 1.5 * (1 + 4 * t); }, function (t) { return 0.3 * smooth(0, 0.004, t) * exp(-t * 50); }); return done(x, sr, 0.001, 0.05, 150); }, 1, 4],
    meo: [function (sr, r, v) {                          // one throat, one mouth: closed 'm' -> 'e' -> 'a' -> nearly closed
      var L = [0.5, 0.62, 0.34][v], c = [[560, 760, 560], [520, 690, 440], [520, 600, 800]][v], x = buf0(L + 0.05, sr), F1 = [300, 520, 920], F2 = [900, 2250, 1650];
      function at(T, b) { b *= 2; var i = b < 1 ? 0 : 1; return T[i] + (T[i + 1] - T[i]) * (b - i); } function res(f, c, w) { return 1 / (1 + pow((f - c) / w, 2)); }
      blow(x, sr, 560, function (f, k, b) { return pow(k, -0.9) * (0.05 + res(f, at(F1, b), 190) + 0.55 * b * res(f, at(F2, b), 260) + 0.1 * b * res(f, 3600, 500)) * (0.35 + 0.65 * smooth(0, 0.35, b)); }, function (t) { var u = t / L; return ((u < 0.4 ? c[0] + (c[1] - c[0]) * smooth(0, 0.4, u) : c[1] + (c[2] - c[1]) * smooth(0.4, 1, u)) + 7 * sin(TAU * 6 * t)) / 560; }, function (t) { var u = t / L; return v === 2 ? 0.15 + 0.4 * smooth(0.3, 0.8, u) : 0.92 * smooth(0.06, 0.5, u) * (1 - 0.8 * smooth(0.6, 1, u)); }, function (t) { var u = t / L; return pow(smooth(0, 0.22, u), 0.8) * (1 - smooth(0.55, 1, u)) * (v === 2 ? 1 - 0.6 * (1 - smooth(0.4, 0.6, u)) * (0.5 + 0.5 * sin(TAU * 27 * t)) : 1); });
      mix(x, hiss(r, sr, L, 'bp', 2600, 0.8, function (t) { return pow(hump(t, L), 2); }), 0.025, 0); return done(x, sr, 0.008, 0.06, 200); }, 1, 3],
    ru: [function (sr, r) {                              // breath in, breath out: 24..28 soft knocks a second in a small warm chest
      var x = buf0(4.5, sr); [[0.05, 0.95, 27.5, 0.75], [1.1, 1.05, 24.5, 1], [2.3, 0.95, 27, 0.7], [3.35, 1.05, 24, 0.95]].forEach(function (b) { for (var t = 0; t < b[1]; t += (1 + 0.1 * (r() - 0.5)) / b[2]) { var g = b[3] * pow(hump(t + 0.01, b[1] + 0.02), 0.6) * (0.85 + 0.3 * r()), a = b[0] + t; [[118, 0.7, 0.05], [205, 0.8, 0.045], [330, 0.55, 0.035], [520, 0.25, 0.022]].forEach(function (m, i) { mode(x, sr, a, m[0] * (0.96 + 0.08 * r()), m[1] * g, m[2], i, 0.004); }); mix(x, hiss(r, sr, 0.03, 'bp', 700, 0.6, function (s) { return hump(s, 0.03); }), 0.35 * g, a * sr); } }); return done(x, sr, 0.02, 0.15, 90); }, 1, 1],
    leng: [function (sr, r, v) { var x = buf0(0.55, sr), f = [2150, 2420, 1980][v]; [[0, 1], [0.075 + 0.02 * v, 0.55], [0.19 - 0.02 * v, 0.3]].forEach(function (h, j) { var k = 1 + 0.07 * (j % 2); [[1, 1, 0.2], [1.53, 0.55, 0.14], [2.37, 0.3, 0.09], [3.4, 0.12, 0.05], [0.47, 0.35, 0.05]].forEach(function (m, i) { mode(x, sr, h[0], f * k * m[0], m[1] * h[1], m[2], i * 1.3, 0.0015); }); }); return done(x, sr, 0.001, 0.08, 300); }, 1, 3],
    tick: [function (sr, r) { var x = buf0(0.1, sr); mode(x, sr, 0, 1350, 1, 0.065, 0, 0.0015); mode(x, sr, 0, 2700, 0.25, 0.035, 1, 0.001); return done(x, sr, 0.001, 0.02, 200); }, 1, 1],
    pop: [function (sr) { var x = buf0(0.16, sr); chirp(x, sr, 0, 0.13, function (t) { return 360 + 300 * smooth(0, 0.07, t); }, function (t) { return pow(hump(t, 0.13), 1.2) * exp(-t * 14); }); return done(x, sr, 0.002, 0.03, 120); }, 1, 1],
    den: [function (sr, r) { var x = buf0(0.2, sr); [[0, 0.6, 1.15], [0.055, 1, 1]].forEach(function (h) { [[640, 0.8, 0.09], [1480, 0.8, 0.06], [2900, 0.3, 0.03]].forEach(function (m, i) { mode(x, sr, h[0], m[0] * h[2], m[1] * h[1], m[2], i, 0.0012); }); mix(x, hiss(r, sr, 0.012, 'bp', 3500, 0.7, dec(300)), 0.3 * h[1], h[0] * sr); }); return done(x, sr, 0.001, 0.04, 200); }, 1, 1]
  };
  var N0 = {
    mua: function (sr, r) { return unit(around(5.1, sr, 0, function (n) { var x = unit(loopHiss(r, sr, n, [['hp', 250, 0.6], ['lp', 1100, 0.5]]), 1); mix(x, unit(loopHiss(r, sr, n, [['bp', 2600, 0.5]]), 1), 0.55, 0); return mix(x, unit(loopHiss(r, sr, n, [['hp', 5200, 0.6], ['lp', 8500, 0.6]]), 1), 0.14, 0); })); },
    ton: function (sr, r) { return unit(around(6.1, sr, 0, function (n) {      // drops on corrugated tin: many small, few big
      var x = new Float32Array(n + sr * 0.2 | 0), k; for (k = 0; k < 6.1 * 46; k++) { var a = r() * (n - 1) / sr, g = 0.1 + pow(r(), 5), f = 620 + 2100 * r() * r() + 200 * r(); mode(x, sr, a, f, g, 0.03 + 0.05 * r(), 0, 0.0015); mode(x, sr, a, f * 1.71, 0.35 * g, 0.025, 1, 0.0015); } return x; })); },
    pho: function (sr, r) { return unit(around(5.3, sr, 0, function (n) { var x = unit(loopHiss(r, sr, n, [['hp', 90, 0.6], ['lp', 420, 0.5], ['lp', 700, 0.5]]), 1), y = unit(loopHiss(r, sr, n, [['bp', 900, 0.5], ['lp', 1800, 0.6]]), 1), i; mix(x, y, 0.35, 0); for (i = 0; i < n; i++) x[i] *= 1 + 0.25 * sin(TAU * i / n) + 0.12 * sin(TAU * 3 * i / n + 1); return x; })); },
    de: function (sr, r) { return unit(around(4.7, sr, 0, function (n) { var x = new Float32Array(n + sr * 0.3 | 0), c, t, p; [[3900, 0.84, 1], [4350, 1.18, 0.6]].forEach(function (q) { for (c = 0; c < 4.7 / q[1] - 0.4; c++) for (p = 0; p < 4; p++) (function (g) { chirp(x, sr, 0.1 + c * q[1] + p * 0.043 + 0.01 * r(), 0.03, function () { return q[0]; }, function (s) { return g * pow(hump(s, 0.03), 1.3); }); })(q[2] * (0.7 + 0.1 * p)); }); return x; })); }
  };
  function bike(sr, r, v) {                              // a small motorbike goes by at the end of the lane
    var L = 5.7, z = 2.7, x = buf0(L, sr), A = function (t) { return 1 / (1 + pow((t - z) / 0.95, 2)); }, f = v ? 84 : 69; blow(x, sr, f, function (q, k, b) { return (k % 2 ? 1 : 0.7) * (0.25 + 1 / (1 + pow((q - 240) / 170, 2)) + 0.5 / (1 + pow((q - 620) / 250, 2))) * exp(-q / (260 + 700 * b)); }, function (t) { return (1 - 0.055 * Math.tanh((t - z) * 1.3)) * (1 + 0.012 * sin(TAU * 1.9 * t) + (v ? 0.1 * smooth(3.2, 5.2, t) : 0)); }, function (t) { return A(t); }, function (t) { return A(t) * (1 + 0.12 * sin(TAU * 5.3 * t)); });
    mix(x, hiss(r, sr, L, 'bp', 1300, 0.5, function (t) { return pow(A(t), 1.4); }), 0.35 * peak(x), 0); return unit(done(x, sr, 0.9, 1.2, 60), 0.1); }

  /* ------------------------------------------------------------------ the tune: 32 bars of 4/4 at 74 bpm, F major, 103.8 s. Events: [s, instrument, midi, length s, gain, chance (0 = always, < 1 = ornament, 2.. = melody of section n - 2)] */
  var BEAT = 60 / 74, CH = { Bb: [46, 57, 60, 62, 65], C13: [36, 58, 62, 64, 69], C9: [36, 58, 60, 62, 67], Am: [45, 55, 60, 64, 67], Dm: [38, 53, 57, 60, 64], Gm: [43, 53, 57, 58, 62], F: [41, 52, 55, 57, 60], F13: [41, 51, 55, 57, 62], Eb: [39, 55, 58, 62, 65], D7: [38, 54, 57, 60, 63], Bbm: [46, 55, 58, 61, 65] };
  var FORM = [
    ['Bb C13 Am Dm Gm C9 F F13', [[0, 1.5, 74, 1], [0, 2.5, 77, 0.5], [0, 3, 74, 1], [1, 0.5, 69, 2], [2, 1.5, 72, 1], [2, 2.5, 76, 0.5], [2, 3, 72, 1], [3, 0.5, 69, 2], [4, 1, 70, 0.5], [4, 1.5, 74, 1], [4, 3, 77, 0.5], [4, 3.5, 76, 0.5], [5, 0, 74, 1.5], [5, 2, 67, 2], [6, 0.5, 69, 0.5], [6, 1, 72, 3]]],
    ['Bb C13 Am D7 Gm C9 F F', [[0, 1.5, 74, 1], [0, 2.5, 77, 0.5], [0, 3, 79, 1], [1, 0.5, 76, 1], [1, 2, 69, 1.5], [2, 1.5, 72, 1], [2, 3, 76, 1], [3, 0.5, 69, 0.5], [3, 1, 72, 0.5], [3, 1.5, 75, 2], [4, 0, 74, 1.5], [4, 2, 70, 1], [4, 3.5, 69, 0.5], [5, 0, 67, 2], [5, 3, 72, 0.5], [5, 3.5, 74, 0.5], [6, 0, 76, 1.5], [6, 2, 72, 2]]],
    ['Eb Eb Dm Gm Bbm Am/D7 Gm C9', [[0, 0, 74, 1.5], [0, 1.5, 70, 0.5], [0, 2, 79, 2], [1, 2, 77, 0.5], [1, 2.5, 74, 1.5], [2, 0, 76, 2], [2, 2.5, 72, 1], [3, 1, 74, 3], [4, 0, 73, 2], [4, 2.5, 77, 1], [5, 0, 76, 1.5], [5, 2, 75, 1.5], [6, 0, 74, 2], [6, 2.5, 70, 1], [7, 0, 72, 3]]],
    ['Bb Bbm Am Dm Gm C13 F F13', [[2, 2, 79, 0.5], [2, 2.5, 76, 1.5], [6, 1, 81, 0.5], [6, 1.5, 79, 0.5], [6, 2, 76, 2]]]];
  function compose() {
    var r = rng(74), ev = [], lead = [], bar = 0; function sw(b) { var f = b - Math.floor(b); return Math.floor(b) + (Math.abs(f - 0.5) < 0.01 ? 0.58 : f); }
    FORM.forEach(function (S, s) { S[0].split(' ').forEach(function (cc, b) {
      var two = cc.split('/'), c1 = CH[two[0]], c2 = CH[two[1] || two[0]], o = bar * 4, calm = s === 3 && b < 4, last = b === 7;
      function hit(k, i, m, len, g, p, late) { ev.push([Math.max(0, (o + sw(k)) * BEAT + (late || 0) + (k || b ? 0.007 * (r() - 0.5) : 0)), i, m, len * BEAT, g * (0.9 + 0.2 * r()), p || 0]); }
      function chord(k, c, len, g, p) { [1, 2, 3, 4].forEach(function (j) { hit(k, 'ep', c[j], len, g * (j === 4 ? 1.1 : 0.9), p, 0.013 * j); }); }
      if (two[1]) { chord(0, c1, 1.7, 0.5); chord(2, c2, 1.9, 0.48); } else if (b % 2 === 0) { chord(0, c1, 2.35, 0.52); chord(2.5, c1, 1.35, 0.34); } else { chord(0, c1, 1.4, 0.48); chord(1.5, c1, 2.3, 0.38); }
      hit(0, 'bas', c1[0], calm ? 2.8 : 1.4, 0.85); if (two[1]) hit(2, 'bas', c2[0], 1.6, 0.78); else if (!calm) { hit(2.5, 'bas', c1[0], 1, 0.62); if (b % 2) hit(3.5, 'bas', c1[0] + (c1[0] > 40 ? -5 : 7), 0.45, 0.45, 0.6); }
      if (!calm) { hit(0, 'kic', 0, 0, 0.8); hit(2.5, 'kic', 0, 0, 0.5); if (b % 4 === 3) hit(1.5, 'kic', 0, 0, 0.3, 0.6); [1, 3].forEach(function (k) { hit(k, 'bru', 0, 0, 0.5, 0, 0.012); }); hit(3.5, 'bru', 0, 0, 0.15, 0.5); for (var k = 0; k < 8; k++) hit(k / 2, 'hat', 0, 0, k % 2 ? 0.11 : 0.2, k % 2 ? 0.8 : 0); }
      [0, 2].forEach(function (k) { hit(k + 0.12, 'swi', 0, 0, calm ? 0.16 : 0.24); }); if (last) { hit(3, 'bru', 0, 0, 0.2); hit(3.5, 'bru', 0, 0, 0.28); }
      S[1].forEach(function (n) { if (n[0] === b) { ev.push([(o + sw(n[1])) * BEAT + 0.018, 'vib', n[2], n[3] * BEAT, 0.55 + 0.08 * (r() - 0.5), 2 + s]); lead.push({ t: (o + sw(n[1])) * BEAT + 0.018, n: n[3] * BEAT, m: n[2] }); } });
      bar++; }); });
    ev.sort(function (a, b) { return a[0] - b[0]; }); return { ev: ev, len: bar * 4 * BEAT, bars: bar, lead: lead };
  }

  var NAME = ['rot', 'giot', 'meo', 'ru', 'leng', 'tick', 'pop', 'den'], GAP = { giot: 0.05, meo: 0.25, leng: 0.06 };
  var LEV = { ep: 0.30, vib: 0.26, bas: 0.5, kic: 0.55, bru: 0.26, swi: 0.16, hat: 0.16 }, PAN = { ep: -0.12, vib: 0.22, bas: 0, kic: 0, bru: 0.08, swi: -0.2, hat: 0.3 }, WET = { ep: 0.22, vib: 0.34, bas: 0.02, kic: 0.03, bru: 0.12, swi: 0.1, hat: 0.06 };
  var GAIN = { rot: 0.178, giot: 0.18, meo: 0.12, ru: 0.155, leng: 0.19, tick: 0.29, pop: 0.11, den: 0.3 }, MUSIC = 0.137, AMB = 0.1, song = null;
  var LAY = { mua: 0.52, ton: 0.34, pho: 0.62, de: 0.16, xe: 0.5 };

  /* ------------------------------------------------------------------ the engine on any BaseAudioContext (the page's, or an offline one for the tests) */
  function Engine(ctx, offline) {
    var bank = {}, bytes = 0, voices = 0, lastAt = {}, groups = [], solo = {}, queue = null, ready = false, ambReady = false, r = rng(offline ? 7 : (Date.now() ^ (Math.random() * 1e9)) >>> 0), self = this;
    function G(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function P(v, to) { if (!ctx.createStereoPanner) return to; var p = ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); p.connect(to); return p; }
    function off(a) { a.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }
    function ease(p, v, t, tc) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); }
    /* tune -> warm low-pass ┐
       rain, street ---------┴-> café fade ┐
       one-shots --------------------------┴-> limiter -> soft clip (never above 0.33 = -9.6 dBFS) -> mute -> out */
    var master = G(1, ctx.destination), clip = master; try { var s = ctx.createWaveShaper(), c = new Float32Array(2049), i; for (i = 0; i < 2049; i++) { var u = i / 1024 - 1, a = Math.abs(u); c[i] = (u < 0 ? -1 : 1) * (a < 0.22 ? a : 0.22 + 0.11 * Math.tanh((a - 0.22) / 0.11)); } s.curve = c; s.connect(master); clip = s; } catch (e) {}
    var bus = clip; try { var l = ctx.createDynamicsCompressor(); l.threshold.value = -14; l.knee.value = 4; l.ratio.value = 12; l.attack.value = 0.002; l.release.value = 0.16; l.connect(G(pow(10, 0.6 * (-14 + 2) * (1 - 1 / 12) / 20), clip)); bus = l; } catch (e) {}
    var show = G(1, bus), fade = G(0, bus), amb = G(AMB, fade), tuneG = G(0, fade), band = G(MUSIC, tuneG), wet = null, lanes = {};
    try { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3400; f.Q.value = 0.4; f.connect(band); band = f; } catch (e) {}
    try { var n = Math.round(0.7 * ctx.sampleRate), R = ctx.createBuffer(2, n, ctx.sampleRate), rr = rng(77); for (var h = 0; h < 2; h++) { var d = R.getChannelData(h), x = noise(n, rr), e2 = 0, j; bq(x, 'lp', 3200, 0.6, ctx.sampleRate); bq(x, 'hp', 250, 0.7, ctx.sampleRate); for (j = 0; j < n; j++) { var t = j / ctx.sampleRate; d[j] = x[j] * exp(-t * 6.5) * smooth(0.006, 0.03, t) * (1 - smooth(0.45, 0.7, t)); e2 += d[j] * d[j]; } e2 = 1 / Math.sqrt(e2); for (j = 0; j < n; j++) d[j] *= e2; } bytes += n * 8; var cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = R; cv.connect(band); wet = cv; } catch (e) { wet = null; }
    function lane(i) { if (!lanes[i]) { var g = G(LEV[i]); g.connect(P(PAN[i], band)); if (wet) g.connect(G(WET[i], wet)); lanes[i] = g; } return lanes[i]; }
    function store(id, make) { var b = bank[id]; if (!b) { var x = make(); b = ctx.createBuffer(1, x.length, SR); b.getChannelData(0).set(x); bytes += x.length * 4; bank[id] = b; } return b; }
    function seed(n, v) { return rng(97 * v + n.charCodeAt(0) * 31 + n.charCodeAt(1) * 7 + 5); }
    function root0(i, m) { var s = STEP[i]; return s ? Math.round(m / s) * s : m; }
    function rec(i, m, v) { return store(i + m + '_' + v, function () { return I[i](SR, m, rng(m * 31 + v * 977 + i.charCodeAt(0) * 131 + i.charCodeAt(1))); }); }
    function nmake(n, v) { return store(n + v, function () { return F0[n][0](SR, seed(n, v), v); }); }
    function lmake(n, v) { return store('~' + n + v, function () { return n === 'xe' ? bike(SR, seed(n, v), v) : N0[n](SR, seed(n, v)); }); }
    function start(b, to, t, g, rate, len, grp) {
      var s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = b; if (rate !== 1) s.playbackRate.value = rate; e.gain.value = g; if (len && len < b.duration / rate - 0.05) { e.gain.setValueAtTime(g, t); e.gain.setTargetAtTime(0, t + len, 0.06); s.start(t); s.stop(t + len + 0.45); } else s.start(t);
      s.connect(e); e.connect(to); voices++; s.onended = function () { voices--; off([s, e]); if (grp && --grp.n === 0) { off([grp.g].concat(grp.x)); groups.splice(groups.indexOf(grp), 1); } }; if (grp) grp.n++; return s;
    }
    function kill(q, f) { if (!q) return; var t = ctx.currentTime; try { ease(q.g.gain, 0, t, f / 3); } catch (e) {} q.s.forEach(function (s) { try { s.stop(t + f * 2); } catch (e) {} }); }
    this.play = function (n, o, t) {
      o = o || {}; if (t - (lastAt[n] === undefined ? -1 : lastAt[n]) < (GAP[n] || 0.03) || groups.length > 24) return false; lastAt[n] = t; if (n === 'ru' || n === 'rot' || n === 'meo') kill(solo[n], 0.08);
      var v = Math.floor(r() * F0[n][2]), k = clamp(num(o.pitch, 1), 0.3, 3) * (n === 'rot' || n === 'den' ? 1 : 0.97 + 0.06 * r()); if (n === 'rot') { var L = clamp(num(o.ms, 2400), 1200, 4800) / 1000; v = L < 1.96 ? 0 : L < 2.94 ? 1 : 2; k *= POUR[v] / L; }
      var q = { n: 0, g: G(clamp(num(o.gain, 1), 0, 2) * GAIN[n] * (0.92 + 0.16 * r())), x: [], n0: n, s: [] }, p = P(clamp(num(o.pan, 0), -1, 1), show); q.g.connect(p); if (p !== show) q.x.push(p); groups.push(q); solo[n] = q; q.s.push(start(nmake(n, v), q.g, t, 1, k, 0, q)); return true;
    };
    this.stop = function (n) { groups.slice().forEach(function (q) { if (!n || q.n0 === n) kill(q, n ? 0.12 : 0.02); }); };
    /* the café */
    var on = false, tune = true, mua = false, dem = 0, pos = 0, t0 = 0, at = 0, loops = 0, skipped = 0, dice = [1, 1, 1, 1], loop = null, offAt = 0, swell = 0, nextBike = 0, fresh = false, lv = {};
    function levels(tc) { var t = ctx.currentTime, g = { mua: mua ? LAY.mua : 0, ton: mua ? LAY.ton * (1 - 0.25 * dem) : 0, pho: LAY.pho * (mua ? 0.45 : 1) * (1 - 0.5 * dem), de: mua ? 0 : LAY.de * smooth(0.35, 0.9, dem) }; for (var k in g) { lv[k] = g[k]; if (loop) ease(loop[k].gain, g[k] * (0.86 + 0.28 * r()), t, tc); } }
    function loopsOn() {
      loop = { s: [] }; for (var k in N0) { var g = loop[k] = G(0, amb), b = lmake(k, 0); [[-0.75, 1, 0.1], [0.75, 0.957, 0.55]].forEach(function (q) { var s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = q[1]; s.connect(P(q[0], g)); s.start(ctx.currentTime, b.duration * q[2]); loop.s.push(s); }); } levels(0.35); var t = ctx.currentTime; swell = t + 6; nextBike = t + 5 + 9 * r();
    }
    function loopsOff() { loop.s.forEach(function (s) { try { s.stop(); } catch (e) {} off([s]); }); for (var k in N0) off([loop[k]]); loop = null; }
    function pass(t) { var b = lmake('xe', r() < 0.5 ? 0 : 1), g = G(LAY.xe * (0.45 + 0.55 * r()) * (mua ? 0.85 : 1), null), d = r() < 0.5 ? -1 : 1, p = P(0, amb); g.connect(p); if (p.pan) { p.pan.setValueAtTime(-0.75 * d, t); p.pan.linearRampToValueAtTime(0.75 * d, t + 5.5); } var s = start(b, g, t, 1, 0.9 + 0.22 * r(), 0), e = s.onended; s.onended = function () { e(); off([g].concat(p === amb ? [] : [p])); }; }
    this.nen = function (b, o) {
      var t = ctx.currentTime, ch = o.mua !== mua || Math.abs(o.dem - dem) > 0.02; if (ch) { mua = o.mua; dem = o.dem; levels(1.2); }
      if (o.nhac !== tune || b !== on) { var run = b && o.nhac, was = on && tune; if (run && !was) fresh = true; ease(tuneG.gain, o.nhac ? 1 : 0, t, run ? 0.5 : 0.35); }
      tune = o.nhac; if (b !== on) { on = b; ease(fade.gain, b ? 1 : 0, t, b ? 0.9 : 0.4); offAt = b ? 0 : t + 3.2; }
    };
    this.step = function (ahead) {
      var t = ctx.currentTime, e, guard = 0; if (!on) { if (loop && t > offAt) loopsOff(); return; } if (!ambReady) return; if (!loop) loopsOn();
      if (t > swell) { swell = t + 6 + 6 * r(); levels(2.5); } if (t + ahead > nextBike) { if (nextBike > t - 1) pass(Math.max(t, nextBike)); nextBike = Math.max(t, nextBike) + 9 + (16 + 30 * dem) * r(); }
      if (!ready || !tune) return; if (fresh) { fresh = false; t0 = t + 0.15; while (pos > 0 && at - song.ev[pos - 1][0] < 0.05) pos--; if (pos < song.ev.length) at = song.ev[pos][0]; }
      while (guard++ < 4000) {
        if (pos >= song.ev.length) { var dt = song.len - at; if (t0 + dt > t + ahead + 0.3) break; t0 += dt; at = 0; pos = 0; loops++; for (var k = 0; k < 4; k++) dice[k] = r() < (k ? 0.72 : 0.6) ? 1 : 0; }      // later rounds leave some of the melody out
        e = song.ev[pos]; var T = t0 + e[0] - at; if (T > t + ahead) break; t0 = T; at = e[0]; pos++; if (e[5] >= 2 ? !dice[e[5] - 2] : e[5] && r() > e[5]) continue; if (T < t - 0.03) { skipped++; continue; }
        var m = root0(e[1], e[2]), v = VAR[e[1]] ? Math.floor(r() * VAR[e[1]]) : 0; start(rec(e[1], m, v), lane(e[1]), Math.max(t, T), e[4] * (0.94 + 0.12 * r()), pow(2, (e[2] - m + 0.05 * (r() - 0.5)) / 12), e[3]);
      }
    };
    /* recordings, a few ms at a time: one-shots, then rain and street, then the band */
    function plan() { song = song || compose(); var q = [], had = {}; ['tick', 'pop', 'den', 'giot', 'rot', 'leng', 'meo', 'ru'].forEach(function (n) { for (var v = 0; v < F0[n][2]; v++) q.push([0, n, v]); }); for (var k in N0) q.push([1, k, 0]); q.push([1, 'xe', 0], [1, 'xe', 1]); song.ev.forEach(function (e) { var m = root0(e[1], e[2]); for (var v = 0; v < (VAR[e[1]] || 1); v++) { var id = e[1] + m + '_' + v; if (!had[id]) { had[id] = 1; q.push([2, e[1], m, v]); } } }); return q; }
    this.warm = function (ms) { if (ready) return true; queue = queue || plan(); var a = Date.now(); while (queue.length) { var q = queue.shift(); if (q[0] === 0) nmake(q[1], q[2]); else if (q[0] === 1) lmake(q[1], q[2]); else rec(q[1], q[2], q[3]); if (Date.now() - a >= ms) break; } ambReady = !queue.length || queue[0][0] === 2; if (!queue.length) { ready = true; fresh = true; } return ready; };
    this.mute = function (b) { ease(master.gain, b ? 0 : 1, ctx.currentTime, 0.03); };
    this.stats = function () { return { voices: voices, groups: groups.length, bytes: bytes, buffers: Object.keys(bank).length, ready: ready, on: on, looping: !!loop, mua: mua, dem: dem, nhac: tune, songTime: at, loops: loops, skipped: skipped }; };
  }

  /* ------------------------------------------------------------------ live: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false, sleep = 0, seen = -1, stuck = 0, waiting = [], want = { on: false, mua: false, dem: 0, nhac: true }, warming = false;
  function safe(f) { try { return f(); } catch (e) { if (Ly.Sound && Ly.Sound.debug && root.console) console.warn('Ly.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function live() { return !!ctx && ctx.state === 'running' && !muted && !hidden(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function hush() { if (eng) safe(function () { eng.stop(); }); }
  function pump() { if (!eng) return; safe(function () { if (live()) eng.step(0.75); }); }
  function warm() { if (warming || !eng) return; warming = true; (function go() { var ok = true; safe(function () { ok = eng.warm(6); }); if (!ok) setTimeout(go, 12); else pump(); })(); }
  function onState() {
    if (!ctx) return; if (ctx.state === 'running') { started = true; if (!live()) return; safe(function () { eng.nen(want.on, want); }); pump();
      var w = waiting, n = clock(); waiting = []; w.forEach(function (q) { var late = n - q[2]; if (late < 500) safe(function () { eng.play(q[0], q[1], ctx.currentTime); }); }); }
    else if (ctx.state === 'suspended' && started && wanted && !muted && !hidden()) resume();
  }
  function tick() { if (!ctx || ctx.state !== 'running') return; if (ctx.currentTime === seen) { if (++stuck === 5) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; } stuck = 0; seen = ctx.currentTime; }   // iOS: 'running' with a frozen clock
  function onVis() { if (!ctx || !wanted) return; if (hidden()) { hush(); setTimeout(function () { if (hidden()) suspend(); }, 60); } else if (!muted) { resume(); onState(); } }   // the café stands still with the clock and goes on from there
  function onTouch() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }
  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; } safe(function () { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'ambient'; });
      try { try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); } eng = new Engine(ctx, false); if (muted) eng.mute(true); } catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState; if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      setInterval(function () { if (started) { onTouch(); safe(tick); } }, 500); setInterval(pump, 120); safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); }); warm();
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  function play(n, o) { if (NAME.indexOf(n) < 0 || !ctx || muted || hidden()) return false; if (ctx.state !== 'running') { waiting.push([n, o, clock()]); if (waiting.length > 4) waiting.shift(); return true; } return !!safe(function () { return eng.play(n, o, ctx.currentTime); }); }

  Ly.Sound = {
    names: NAME, debug: false, unlock: unlock, isMuted: function () { return muted; }, play: play,
    stop: function (n) { waiting = waiting.filter(function (q) { return n && q[0] !== n; }); if (eng) safe(function () { eng.stop(n); }); },
    setMuted: function (b) { muted = !!b; if (!ctx) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { hush(); setTimeout(function () { if (muted) suspend(); }, 60); } }, 250); } else if (wanted) { resume(); onState(); } },
    nen: function (b, o) { want.on = !!b; if (o && typeof o === 'object') { if (o.mua !== undefined) want.mua = !!o.mua; want.dem = clamp(num(o.dem, want.dem), 0, 1); if (o.nhac !== undefined) want.nhac = !!o.nhac; } if (eng && ctx.state === 'running') safe(function () { eng.nen(want.on, want); pump(); }); },
    stats: function () { var s = { state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted, want: want.on }; if (eng) { var e = eng.stats(); for (var k in e) s[k] = e[k]; } return s; },
    _Engine: Engine, _compose: compose, _I: I, _F0: F0, _N0: N0
  };
})(typeof window !== 'undefined' ? window : globalThis);
