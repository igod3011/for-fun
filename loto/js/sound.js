/* Lô tô đêm nay – Loto.Sound. A small fairground band and the noises of the stage, all synthesised here. Original music.
 *   unlock()                     inside a tap / click / key handler, as often as you like. nhac() asked before it starts then
 *   setMuted(b) .isMuted()
 *   play(name [, {gain, pitch, pan, ms}]) -> bool   names = trong ra bong kinh hut tick pop giay den
 *        trong: drum roll of {ms} (default 2200, 0..60000) which ends on a hit exactly then; a new roll replaces the old one. kinh and hut stop the roll and push the band back by themselves
 *   stop('trong')                breaks the roll off without the hit
 *   nhac(bool [, {muc:0..1}])    the band: 56 bars at 126 bpm, loops. muc = how many play along (and up to 5 % faster); heard within about a second; call it as often as you like
 *   duck(ms)                     the band plays under the reading voice for ms; calling it again prolongs it, duck(0) ends it
 *   stats()
 * Notes are small recordings made once (a few ms of work at a time after unlock), played by a look-ahead scheduler. Wrapper borrowed from ../kim/js/sound.js. */
(function (root) {
  'use strict';
  var Loto = root.Loto = root.Loto || {}, TAU = Math.PI * 2, PI = Math.PI, exp = Math.exp, sin = Math.sin, pow = Math.pow, SR = 32000;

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

  /* ------------------------------------------------------------------ instruments: I.name(sr, midi, r) -> mono, peak 1 */
  // a blown tone: one period stored at eight brightnesses; pitch, brightness and loudness are functions of time
  function blow(x, sr, f, spec, pitch, bright, amp, ph) {
    var T = [], N = 1024, b, k, i; for (b = 0; b < 8; b++) { var t = new Float32Array(N + 1); for (k = 1; k * f < Math.min(11000, sr * 0.42) && k < 48; k++) { var a = spec(k * f, k, b / 7); if (a < 0.0008) continue; var w = TAU * k / N, c = 2 * Math.cos(w), y1 = sin(k * k * 0.37 - w), y2 = sin(k * k * 0.37 - 2 * w); for (i = 0; i <= N; i++) { var y = c * y1 - y2; y2 = y1; y1 = y; t[i] += a * y; } } T.push(t); }
    ph = ph || 0; var ff = f, br = 0, am = 0, d1 = 0, d2 = 0; for (i = 0; i < x.length; i++) {
      if ((i & 31) === 0) { var s = i / sr, e = s + 32 / sr; ff = f * pitch(s); if (!i) { br = clamp(bright(0), 0, 0.999) * 7; am = amp(0); } d1 = (clamp(bright(e), 0, 0.999) * 7 - br) / 32; d2 = (amp(e) - am) / 32; }
      var p = ph * N, j = p | 0, q = br | 0, u = p - j, v = br - q, A = T[q], B = T[Math.min(7, q + 1)]; x[i] += am * ((A[j] + (A[j + 1] - A[j]) * u) * (1 - v) + (B[j] + (B[j + 1] - B[j]) * u) * v); ph += ff / sr; if (ph >= 1) ph -= 1; br += d1; am += d2; }
    return x;
  }
  function horn(fo, lo, hi) { return function (f, k, b) { return (0.25 + 1 / (1 + pow((f - fo) / (fo * 0.7), 2))) * exp(-f / (lo + (hi - lo) * b)); }; }
  function brass(sr, m, r, len, sp, o) {
    var x = buf0(len, sr), f = hz(m); for (var v = 0; v < 2; v++) { var d = pow(2, (v ? 4 : -4) / 1200), q = 5 + v * 0.5, y = buf0(len, sr);
      blow(y, sr, f * d, sp, function (t) { return 1 - 0.022 * exp(-t * 55) + 0.0045 * smooth(0.25, 0.5, t) * sin(TAU * q * t); }, function (t) { return o.b * (smooth(0, 0.03, t) * (1 - 0.45 * smooth(0.04, 0.22, t))); }, function (t) { return smooth(0, 0.022, t) * (1 - 0.28 * smooth(0.05, 0.25, t)); }, v * 0.37); mix(x, y, 1, v * 0.006 * sr); }
    mix(x, hiss(r, sr, 0.05, 'bp', o.air, 0.8, dec(70)), 0.25, 0); return done(x, sr, 0.004, 0.1, Math.min(f * 0.6, 120));
  }
  function string(sr, m, r, o) {       // plucked: exact tuning by an all-pass
    var f = hz(m), P = sr / f, s = o.soft, N = Math.floor(P - s - 0.3), d = P - s - N, C = (1 - d) / (1 + d), x = buf0(o.len, sr), L = new Float32Array(N), g = pow(0.001, 1 / (f * o.t60 * pow(2, (60 - m) / 30))), i, j = 0, e = 0, z = 0, ax = 0, ay = 0, pk = Math.max(1, Math.round(N * o.pick));
    var w = new Float32Array(N), a = 1 - exp(-TAU * o.bright / sr), mean = 0; for (i = 0; i < 3 * N; i++) { e += ((r() * 2 - 1) - e) * a; w[i % N] = e; }
    var q = peak(w) || 1; for (i = 0; i < N; i++) w[i] = w[i] / q * o.rough + (i < pk ? i / pk : 1 - (i - pk) / (N - pk)) - 0.5; for (i = 0; i < N; i++) { L[i] = w[i] - 0.55 * w[(i + N - pk) % N]; mean += L[i] / N; } for (i = 0; i < N; i++) L[i] -= mean;
    for (i = 0; i < x.length; i++) { var v = L[j], y = g * ((1 - s) * v + s * z); z = v; var u = C * (y - ay) + ax; ax = y; ay = u; L[j] = u; x[i] = v; if (++j === N) j = 0; }
    var dry = new Float32Array(x); o.body.forEach(function (b) { var c = new Float32Array(dry); bq(c, 'bp', b[0], b[1], sr); mix(x, c, b[2], 0); });
    mix(x, hiss(r, sr, 0.018, 'bp', o.nail, 0.8, dec(320)), o.click, 0); bq(x, 'lp', o.top, 0.6, sr); return done(x, sr, 0.0015, Math.min(0.25, o.len / 3), Math.min(f * 0.6, 150));
  }
  function skin(sr, r, len, f, drop, k, nf, ng, nk, hp) { var x = buf0(len, sr), ph = 0, i; for (i = 0; i < x.length; i++) { var t = i / sr; ph += TAU * f * (1 + drop * exp(-t * 32)) / sr; x[i] = sin(ph) * exp(-t * k) + 0.4 * sin(1.59 * ph) * exp(-t * k * 1.9) + 0.25 * sin(2.14 * ph) * exp(-t * k * 2.6); } mix(x, hiss(r, sr, Math.min(len, 0.2), 'bp', nf, 0.6, dec(nk)), ng, 0); return done(x, sr, 0.001, len * 0.25, hp); }
  function metal(sr, r, len, F, k, ng, nk) { var x = buf0(len, sr), a = noise(x.length, r), b = new Float32Array(a), i; bq(a, 'hp', 4200, 0.7, sr); bq(b, 'bp', 2600, 0.5, sr); for (i = 0; i < x.length; i++) { var t = i / sr; x[i] = ng * (a[i] * (exp(-t * nk) + 0.5 * exp(-t * nk * 0.3)) + b[i] * 0.5 * exp(-t * nk * 0.6)); } F.forEach(function (f, j) { mode(x, sr, 0, f * (1 + 0.012 * r()), 0.14 / (1 + j * 0.15), k / (1 + j * 0.12), j * 1.3, 0.002); }); return done(x, sr, 0.001, len * 0.4, 400); }
  function snare(sr, r, soft) { var x = buf0(soft ? 0.13 : 0.24, sr); mode(x, sr, 0, 212, 0.55, 0.11, 0, 0.001); mode(x, sr, 0, 338, 0.35, 0.08, 1, 0.001); mix(x, hiss(r, sr, 0.24, 'bp', 2900, 0.45, dec(soft ? 48 : 27)), soft ? 0.8 : 1.25, 0); mix(x, hiss(r, sr, 0.02, 'hp', 2000, 0.7, dec(300)), 0.5, 0); return done(x, sr, 0.001, 0.05, 130); }
  var CH = { G: [0, 4, 7, 7], C: [0, 4, 7, 5], Am: [0, 3, 7, 9], D7: [0, 4, 10, 2], Em: [0, 3, 7, 4], A7: [0, 4, 10, 9], B7: [0, 4, 10, 11] };   // tones, last = root (pitch class)
  function tones(c) { var q = CH[c]; return q.slice(0, 3).concat(c === 'D7' || c === 'A7' || c === 'B7' ? [7] : []).map(function (d) { return (d + q[3]) % 12; }); }
  function near(m, pcs) { for (var d = 0; d < 12; d++) { if (pcs.indexOf((m + d) % 12) >= 0) return m + d; if (pcs.indexOf((m - d + 120) % 12) >= 0) return m - d; } return m; }
  var NAMES = Object.keys(CH);
  var I = {
    acc: function (sr, m) { var x = buf0(1.05, sr), f = hz(m); [[0, 1], [8, 0.75], [-8, 0.75]].forEach(function (q, i) { blow(x, sr, f * pow(2, q[0] / 1200), function (h, k, b) { return (k % 2 ? 1 : 0.7) / pow(k, 0.85) * exp(-h / (1700 + 2600 * b)); }, function (t) { return 1 - 0.006 * exp(-t * 60); }, function (t) { return 0.35 + 0.5 * smooth(0, 0.06, t) * exp(-t * 1.2); }, function (t) { return q[1] * smooth(0, 0.018, t) * (1 + 0.12 * exp(-t * 14)); }, i * 0.31); }); return done(x, sr, 0.004, 0.08, 200); },
    tru: function (sr, m, r) { return brass(sr, m, r, 0.95, horn(1350, 700, 3600), { b: 0.95, air: 2600 }); },
    tbn: function (sr, m, r) { return brass(sr, m, r, 0.8, horn(620, 420, 2300), { b: 0.95, air: 1500 }); },
    tub: function (sr, m, r) { var x = buf0(0.5, sr), f = hz(m); blow(x, sr, f, horn(270, 190, 620), function (t) { return 1 - 0.03 * exp(-t * 45); }, function (t) { return 0.2 + 0.75 * exp(-t * 7); }, function (t) { return smooth(0, 0.018, t) * exp(-t * 2.4); }); mix(x, hiss(r, sr, 0.03, 'bp', 600, 0.8, dec(120)), 0.3, 0); return done(x, sr, 0.003, 0.15, 32); },
    gui: function (sr, m, r) { var c = NAMES[m >> 1], up = m & 1, x = buf0(0.42, sr), a = [55, 59, 64, 67].map(function (n) { return near(n, tones(c)); }); if (up) a = a.slice(1).reverse(); a.forEach(function (n, i) { mix(x, string(sr, n, r, { soft: 0.4, t60: 1, len: 0.38, pick: 0.17, bright: 3400, rough: 0.5, nail: 2600, click: 0.35, top: 6500, body: [[115, 3, 0.3], [220, 4, 0.5], [430, 4, 0.3]] }), 1, i * (up ? 0.006 : 0.009) * sr); }); for (var i = 0; i < x.length; i++) x[i] *= exp(-Math.max(0, i / sr - 0.07) * 9); return done(x, sr, 0.001, 0.1, 110); },
    tra: function (sr, m, r) { return string(sr, m, r, { soft: 0.2, t60: 1.9, len: 1.1, pick: 0.1, bright: 6500, rough: 0.35, nail: 3600, click: 0.3, top: 8200, body: [[330, 3, 0.35], [720, 3, 0.4], [1600, 2, 0.25]] }); },   // sixteen steel strings
    glo: function (sr, m) { var x = buf0(0.7, sr), f = hz(m); mode(x, sr, 0, f, 1, 0.9, 0, 0.001); mode(x, sr, 0, f * 1.002, 0.3, 1, 1, 0.001); mode(x, sr, 0, f * 2.76, 0.25, 0.25, 1, 0.001); mode(x, sr, 0, f * 5.4, 0.1, 0.08, 2, 0.001); return done(x, sr, 0.0008, 0.25, 300); },
    bum: function (sr, m, r) { return skin(sr, r, 0.42, 66, 0.7, 11, 420, 0.7, 70, 38); },
    tro: function (sr, m, r) { return skin(sr, r, 0.4, 138, 0.25, 12, 1100, 0.7, 90, 60); },      // trống hội
    sna: function (sr, m, r) { return snare(sr, r, 0); }, gho: function (sr, m, r) { return snare(sr, r, 1); },
    cra: function (sr, m, r) { return metal(sr, r, 1.7, [523, 811, 1187, 1733, 2411, 3307, 4129, 5230], 1.5, 1, 5); },
    sen: function (sr, m, r) { var x = buf0(0.16, sr); [0, 0.013, 0.03].forEach(function (a, i) { [4150, 5480, 7210, 9300].forEach(function (f, j) { mode(x, sr, a, f * (1 + 0.05 * r()), 0.3 / (1 + i), 0.07, j, 0.0008); }); mix(x, hiss(r, sr, 0.05, 'hp', 4200, 0.7, dec(110)), 0.6 / (1 + i), a * sr); }); mode(x, sr, 0, 1480, 0.3, 0.03, 0, 0.0008); return done(x, sr, 0.0008, 0.04, 900); }   // sênh tiền: wood clapper with coins
  };
  var STEP = { acc: 2, tru: 3, tbn: 3, tub: 2, tra: 3, glo: 4 }, VAR = { sna: 2, gho: 3, sen: 2 };   // recorded every n semitones, others by speed

  /* ------------------------------------------------------------------ noises: [maker(sr, r), level, versions, band pushed back {db, s}] */
  var F0 = {
    bong: [function (sr, r) { var x = buf0(0.34, sr), n = 3 + Math.floor(r() * 3), t = 0.002; for (var i = 0; i < n; i++) { var f = 1250 + 950 * r(), g = (0.55 + 0.45 * r()) * (i ? 0.75 : 1); mode(x, sr, t, f, 0.7 * g, 0.045, 0, 0.0008); mode(x, sr, t, f * 2.17, 0.35 * g, 0.025, 1, 0.0008); mode(x, sr, t, 430 + 120 * r(), 0.3 * g, 0.05, 0, 0.001); mix(x, hiss(r, sr, 0.012, 'bp', 3800, 0.8, dec(420)), 0.5 * g, t * sr); if (r() < 0.5) mode(x, sr, t + 0.004, 2900 + 900 * r(), 0.1 * g, 0.16, 0, 0.001); t += 0.03 + 0.06 * r(); } return done(x, sr, 0.001, 0.04, 200); }, 0.66, 6],
    hut: [function (sr, r) {
      var x = buf0(3.1, sr), y = buf0(1.5, sr); blow(y, sr, 300, function (f, k, b) { return exp(-f / (500 + 2200 * b)) / Math.sqrt(k); }, function (t) { return exp(-t * 1.75) * (1 + 0.05 * sin(TAU * 7 * t) * t); }, function (t) { return 0.9 * exp(-t * 1.6); }, function (t) { return smooth(0, 0.01, t) * pow(1 - smooth(0, 1.45, t), 0.8); }); mix(x, done(y, sr, 0.01, 0.1, 40), 0.5, 0);
      [0.02, 0.19, 0.31, 0.52].forEach(function (t, i) { mix(x, hiss(r, sr, 0.05, 'bp', 3600 - 500 * i, 0.7, dec(80)), 0.35, t * sr); });      // sparks
      [[0.62, 0.3, 62, 0], [0.98, 0.3, 57, 0], [1.34, 1.35, 58, 1]].forEach(function (q) { var z = buf0(q[1], sr), L = q[1], e = q[3]; blow(z, sr, hz(q[2]), horn(620, 300, 2600), function (t) { return (1 - 0.03 * exp(-t * 40)) * (e ? pow(2, (-7 * smooth(0.3, 1.2, t) + 0.45 * sin(TAU * 5.2 * t) * smooth(0.1, 0.4, t)) / 12) : 1); }, function (t) { return e ? 0.1 + 0.75 * pow(0.5 + 0.5 * sin(TAU * 2.6 * t - 1.2), 1.3) * (1 - t / L * 0.5) : 0.05 + 0.9 * sin(PI * clamp(t / L, 0, 1)); }, function (t) { return smooth(0, 0.03, t) * (1 - smooth(L * 0.7, L, t)); }); mix(x, done(z, sr, 0.005, 0.05, 70), 0.8, q[0] * sr); });
      mix(x, skin(sr, r, 0.3, 92, 1.1, 14, 500, 0.5, 90, 45), 0.8, 2.74 * sr); return done(x, sr, 0.004, 0.04, 45); }, 0.37, 1, { db: -40, s: 3.1 }],
    tick: [function (sr, r) { var x = buf0(0.08, sr); mode(x, sr, 0, 1180, 0.8, 0.04, 0, 0.001); mode(x, sr, 0, 2460, 0.35, 0.025, 1, 0.001); return done(x, sr, 0.001, 0.02, 300); }, 0.55, 1],
    pop: [function (sr) { var x = buf0(0.15, sr), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / sr; ph += TAU * (380 + 420 * smooth(0, 0.06, t)) / sr; x[i] = (sin(ph) + 0.25 * sin(2 * ph)) * (t < 0.1 ? pow(sin(PI * (t + 0.002) / 0.104), 1.4) : 0); } return done(x, sr, 0.002, 0.02, 100); }, 0.25, 1],
    giay: [function (sr, r) { var n = Math.round(0.36 * sr), x = noise(n, r), e = 0, g = 0, i; bq(x, 'bp', 3300, 0.45, sr); for (i = 0; i < n; i++) { var u = i / n; if (r() < (80 + 260 * sin(PI * u)) / sr) g = 0.4 + r(); g *= 1 - 190 / sr; e += (g - e) * 0.05; x[i] *= (e + 0.13) * pow(sin(PI * pow(u, 0.8)), 1.2); } mix(x, hiss(r, sr, 0.03, 'bp', 900, 0.7, dec(130)), 0.3, 0.05 * sr); return done(x, sr, 0.008, 0.05, 350); }, 0.34, 3],
    den: [function (sr, r) { var x = buf0(0.5, sr), f = hz([91, 93, 96, 98, 100][Math.floor(r() * 5)]); mode(x, sr, 0, f, 1, 0.45, 0, 0.001); mode(x, sr, 0, f * 1.505, 0.25, 0.2, 1, 0.001); mode(x, sr, 0, f * 2.71, 0.3, 0.12, 1, 0.001); mode(x, sr, 0, 205, 0.15, 0.05, 0, 0.002); mix(x, hiss(r, sr, 0.006, 'bp', 4200, 0.8, dec(600)), 0.4, 0); return done(x, sr, 0.0008, 0.15, 150); }, 0.27, 5],
    lan: [function (sr, r) {        // a second of roll, strokes wrapped around the end: no seam
      var n = Math.round(1.1 * sr), x = new Float32Array(n), S = [0, 1, 2, 3, 4].map(function () { return snare(sr, r, 1); }), B = [0, 1].map(function () { return skin(sr, r, 0.4, 138, 0.1, 12, 1000, 0.5, 90, 60); }), N = 30, i, j;
      function put(s, t, g) { var a = Math.round(t * n); for (j = 0; j < s.length; j++) x[(a + j + n) % n] += s[j] * g; }
      for (i = 0; i < N; i++) { var t = (i + 0.16 * (r() - 0.5)) / N; put(S[i % 5], t, 0.5 + 0.2 * r() + (i % 2 ? 0 : 0.08)); if (i % 2 === 0) put(B[(i >> 1) % 2], t, 0.15 + 0.06 * r()); } var g = 1 / peak(x); for (i = 0; i < n; i++) x[i] *= g; return x; }, 0.3, 1]
  };

  /* ------------------------------------------------------------------ the tune. note:length in eighths, ~ = a grace note from the next tone above (G A C D E) */
  var SEC = {
    A: ['G|C|Am|D7|G|Em|C D7|G', 'G5:1.5 A5:.5 G5:1 E5:1 D5:2 E5:1 G5:1|A5:1 C6:1 A5:1 G5:1 E5~:3 r:1|A5:1.5 C6:.5 A5:1 G5:1 E5:2 G5:1 A5:1|D6:1 C6:1 A5:1 C6:1 D5~:3 r:1|G5:1.5 A5:.5 G5:1 E5:1 D5:2 G5:1 A5:1|B5:1 D6:1 B5:1 A5:1 G5~:2 E5:2|C6:1 A5:1 G5:1 E5:1 D5:1 E5:1 F#5:1 A5:1|G5~:2 D5:1 E5:1 G5:2 r:2'],
    B: ['C|G|Am|D7|C|G|A7 D7|G', 'E6:3 D6:1 C6:2 A5:2|D6:3 C6:1 B5:2 G5:2|C6:2 A5:1 C6:1 E6:2 D6:1 C6:1|D6:2 A5:2 D6:3 r:1|E6:1 G6:1 E6:1 D6:1 C6:2 A5:2|D6:1 E6:1 D6:1 C6:1 B5:2 G5:2|A5:1 C#6:1 E6:2 D6:1 C6:1 A5:2|G5:1 A5:1 B5:1 D6:1 G6:2 r:2'],
    C: ['Em|Am|C|B7|Em|Am|C|D7', 'E5~:2 G5:1 A5:1 B5~:3 A5:1|C6:1 B5:1 A5:1 G5:1 A5~:3 r:1|G5:2 E5:1 G5:1 A5:2 G5:1 E5:1|F#5:1 A5:1 B5~:2 D#5:1 F#5:1 B4:2|E5:1 B5:1 G5:1 B5:1 E6~:3 D6:1|C6:1 D6:1 C6:1 A5:1 E5:2 A5~:2|E5:1 G5:1 C6:1 E6:1 D6:1 C6:1 A5:1 G5:1|A5:1 D5:1 E5:1 F#5:1 A5:2 D6:2'],
    I: ['G|C|G|D7', 'r:8|r:8|r:8|D5:1 E5:1 G5:1 A5:1 C6:1 A5:1 D6:2'],
    T: ['C|G|Am|D7', 'E6:1 D6:1 C6:1 A5:1 G5:1 A5:1 C6:2|D6:1 C6:1 A5:1 G5:1 E5:1 G5:1 D5:2|C5:1 D5:1 E5:1 G5:1 A5:1 C6:1 D6:1 E6:1|D6:4 r:4'] };
  var FORM = ['I', 'A1', 'A2', 'B1', 'C1', 'A3', 'B2', 'T'], PCN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, E = 30 / 126, UP = { 7: 9, 9: 12, 11: 14, 0: 2, 2: 4, 4: 7, 6: 7, 3: 4, 1: 2 };
  function midi(s) { return PCN[s[0]] + (s[1] === '#' ? 1 : 0) + 12 * (+s[s.length - 1] + 1); }
  function line(s) { var t = 0, a = []; s.split(' ').forEach(function (q) { var p = q.split(':'), L = +p[1]; if (p[0] !== 'r') a.push({ k: t, n: L, m: midi(p[0].replace('~', '')), gr: p[0].indexOf('~') > 0 }); t += L; }); return { n: a, L: t }; }
  // -> {ev: [time, instrument, midi, length (0 = rings), gain, layer 0|1|2], len, marks}. Layer 1 joins from muc 0.1, layer 2 from muc 0.5
  function compose() {
    var ev = [], bar = 0, marks = [], leadN = [], r = rng(126);
    FORM.forEach(function (fs) {
      var s = fs[0], v = +fs[1] || 0, cs = SEC[s][0].split('|'), ls = SEC[s][1].split('|'); marks.push({ s: fs, t: bar * 8 * E });
      cs.forEach(function (cc, b) {
        var o = bar * 8, two = cc.split(' '), c1 = two[0], c2 = two[1] || c1, L = line(ls[b]), last = b === cs.length - 1, lite = s === 'C', half = b === 3, M = L.n; if (Math.abs(L.L - 8) > 1e-6) throw new Error('bar ' + fs + b);
        function hit(k, n, m, len, g, lay) { ev.push([Math.max(0, (o + k) * E + (k ? 0.006 * (r() - 0.5) : 0)), n, m, len * E, g * (0.93 + 0.14 * r()), lay || 0]); }
        function at(k) { return k >= 4 ? c2 : c1; } function low(c, five) { var p = (CH[c][3] + (five ? 7 : 0)) % 12, m = 36 + p; return m > 43 ? m - 12 : m; }
        /* oom and pah */
        if (s === 'I' && b < 3) { [0, 1.5, 2].forEach(function (k, i) { tones(c1).slice(0, 3).forEach(function (p) { hit(k, 'tbn', near(57, [p]), i === 2 ? 1.3 : 0.7, 0.5); hit(k, 'tru', near(74, [p]), i === 2 ? 1.3 : 0.7, 0.34); }); hit(k, 'bum', 0, 0, 0.7); }); hit(0, 'cra', 0, 0, b ? 0.16 : 0.3); [4, 4.5, 5, 5.5, 6, 7].forEach(function (k, i) { hit(k, i % 2 ? 'gho' : 'sna', 0, 0, 0.25 + 0.05 * i); }); hit(0, 'tub', low(c1), 2, 0.9); hit(4, 'tub', low(c1, 1), 1.5, 0.7); [67, 69, 72, 74, 76, 79, 81, 84].forEach(function (m, i) { hit(4 + i * 0.375, 'tra', m + (b === 1 ? 2 * (m === 67 || m === 72 || m === 79) : 0), 3, 0.3 + 0.02 * i); }); }
        else if (s === 'T' && last) { [0].forEach(function (k) { tones(c1).slice(0, 3).forEach(function (p) { hit(k, 'tbn', near(57, [p]), 3, 0.5); hit(k, 'tru', near(74, [p]), 3, 0.34); }); hit(k, 'bum', 0, 0, 0.8); hit(k, 'tub', low(c1), 2.5, 0.9); hit(k, 'cra', 0, 0, 0.3); }); for (var q = 0; q < 16; q++) hit(4 + q / 4, q % 4 ? 'gho' : 'sna', 0, 0, 0.16 + 0.024 * q); [38, 40, 42].forEach(function (m, i) { hit(5 + i, 'tub', m, 0.8, 0.75); }); }
        else {
          hit(0, 'tub', low(c1), 1.5, 0.92); hit(4, 'tub', low(c2, c2 === c1), 1.5, 0.8); if (b % 2 && !two[1]) hit(6, 'tub', near(low(c1, 1) + (b % 4 === 1 ? 2 : -2), [7, 9, 11, 0, 2, 4, 6]), 1, 0.6, 1); if (last) { hit(6, 'tub', 38, 0.9, 0.7); hit(7, 'tub', 40, 0.9, 0.6, 1); }
          [[2, 0, 0.72], [3, 1, 0.34], [6, 0, 0.72], [7, 1, 0.38]].forEach(function (q) { hit(q[0], 'gui', NAMES.indexOf(at(q[0])) * 2 + q[1], 0, q[2] * (lite ? 0.85 : 1)); }); if (s !== 'C') [1, 5].forEach(function (k) { hit(k, 'gui', NAMES.indexOf(at(k)) * 2 + 1, 0, 0.24, 1); });
          if (!lite) { hit(0, 'bum', 0, 0, 0.72); hit(4, 'bum', 0, 0, 0.62); hit(2, 'sna', 0, 0, 0.3); hit(6, 'sna', 0, 0, 0.33); [3, 3.5, 7].forEach(function (k) { hit(k, 'gho', 0, 0, 0.15); }); [1, 1.5, 5, 5.5, 7.5].forEach(function (k) { hit(k, 'gho', 0, 0, 0.13, 1); }); }
          else { [[0, 0.7], [3, 0.4], [4, 0.5], [7, 0.3]].forEach(function (q) { hit(q[0], 'tro', 0, 0, q[1]); }); hit(2, 'gho', 0, 0, 0.14); hit(6, 'gho', 0, 0, 0.17); }
          [2, 3, 6, 7].forEach(function (k, i) { hit(k, 'sen', 0, 0, i % 2 ? 0.1 : 0.17, lite ? 0 : 1); }); [0.5, 2.5, 4.5, 6.5].forEach(function (k) { hit(k, 'sen', 0, 0, 0.07, 2); });
          if (b === 0) hit(0, 'cra', 0, 0, lite ? 0.12 : 0.26); if (b === 4) hit(0, 'cra', 0, 0, 0.14, 2); if (half || last) [6, 6.5, 7, 7.25, 7.5, 7.75].forEach(function (k, i) { hit(k, 'gho', 0, 0, 0.14 + 0.03 * i, last ? 0 : 1); }); if (last) hit(7, 'tro', 0, 0, 0.5); }
        /* the singers of the band */
        var who = s === 'B' ? 'tru' : 'acc';
        M.forEach(function (n) {
          var g = 1, t = n.k, len = n.n * 0.93, c = at(n.k), up = n.m + UP[n.m % 12] - n.m % 12; leadN.push({ t: (o + n.k) * E, n: n.n * E, m: n.m, i: who, gr: n.gr });
          function lead(i, m, g, lay) { if (n.gr) { hit(t, i, m + up - n.m, 0.24, g * 0.75, lay); ev.push([(o + t + 0.24) * E, i, m, (len - 0.24) * E, g, lay || 0]); } else ev.push([(o + t) * E, i, m, len * E, g, lay || 0]); }
          if (who === 'acc') lead('acc', n.m, lite ? 0.62 : 0.78); else { lead('tru', n.m, 0.62); lead('acc', n.m - 12 < 70 ? n.m : n.m - 12, 0.27); }
          if (lite) lead('tra', n.m, 0.5); if (v >= 2 || s === 'T') { var h = near(n.m - 4, tones(c)); if (h >= n.m) h = near(n.m - 8, tones(c)); if (n.n >= 1) hit(t, who, h, len, who === 'acc' ? 0.34 : 0.27); }
          if (s === 'A' && v === 3 || s === 'B' && v === 2 || s === 'T') lead('glo', n.m + 12 > 98 ? n.m : n.m + 12, 0.3, s === 'T' ? 0 : 1); else if (!lite && n.n >= 1) hit(t, 'glo', n.m + 12 > 98 ? n.m : n.m + 12, 2, 0.24, 2); });
        /* answers: brass where the tune breathes, strings of the tranh in B */
        if (s === 'A' && v > 1 && !last) { var on = half || b === 1 ? [6, 7] : [3, 7]; on.forEach(function (k, i) { tones(at(k)).slice(0, 3).forEach(function (p) { hit(k, 'tbn', near(60, [p]), i ? 0.8 : 0.5, 0.3, v === 3 ? 0 : 1); if (v === 3) hit(k, 'tru', near(72, [p]), i ? 0.8 : 0.5, 0.17, 1); }); }); }
        if (s === 'A' && (b === 3 || b === 1)) [0, 1, 2].forEach(function (i) { hit(6.5 + i * 0.5, 'tra', [79, 81, 84][i] + (b === 3 ? 2 * (i < 2) : 0), 2, 0.34); });
        if (s === 'B') { var T = tones(c1), a = near(55, [T[0]]), d = near(59, [T[1]]), e = near(62, [T[2]]); [[0, a, 3], [3, d, 1], [4, two[1] ? near(60, [6]) : e, 2], [6, two[1] ? near(57, [9]) : d, 1.8]].forEach(function (q) { hit(q[0], 'tbn', q[1], q[2] * 0.92, 0.42); }); if (b === 3 || b === 7) [74, 76, 79, 81, 84, 86].forEach(function (m, i) { hit(6 + i / 3, 'tra', m, 3, 0.36); }); }
        if (lite && b % 2) [4, 5, 6].forEach(function (k, i) { hit(k, 'tbn', near(64 - 2 * i, tones(c1)), 0.9, 0.22, 1); });
        bar++;
      });
    });
    ev.forEach(function (q) { if (q[3] && q[3] < 0.05) q[3] = 0.05; }); ev.sort(function (a, b) { return a[0] - b[0]; }); return { ev: ev, len: bar * 8 * E, bars: bar, marks: marks, lead: leadN };
  }

  /* fanfare of 5 s and the 'here it is' hit, played by the same band. [time, instrument, midi, length, gain] */
  var T3 = 0.1587, KINH = [], RA = [[0, 'cra', 0, 0, 0.5], [0, 'bum', 0, 0, 0.8], [0, 'sna', 0, 0, 0.45], [0, 'tbn', 55, 0.42, 0.55], [0, 'tbn', 62, 0.42, 0.45], [0, 'tru', 67, 0.42, 0.45], [0, 'tru', 74, 0.42, 0.5], [0, 'tru', 79, 0.45, 0.5], [0, 'tub', 43, 0.4, 0.6]];
  [79, 81, 84, 86, 88, 91].forEach(function (m, i) { RA.push([0.05 + i * 0.045, 'glo', m, 0, 0.3]); });
  (function () {
    function all(t, top, L, g) { var P = [[top, 'tru', 0.6]].concat(top === 79 || top === 91 ? [[top - 5, 'tru', 0.42], [top - 8, 'tru', 0.42]] : top === 86 ? [[83, 'tru', 0.42], [79, 'tru', 0.42]] : top === 84 ? [[79, 'tru', 0.42], [76, 'tru', 0.42]] : [[top - 5, 'tru', 0.4]]); P.forEach(function (q) { KINH.push([t, q[1], q[0], L, q[2] * g]); }); }
    [74, 74, 74].forEach(function (m, i) { all(i * T3, m, 0.13, 0.9); KINH.push([i * T3, 'sna', 0, 0, 0.3]); }); var q = 3 * T3;
    [[1, 79, 1.5], [2.5, 74, 0.4], [3, 79, 0.9]].forEach(function (a) { all(a[0] * q, a[1], a[2] * q * 0.92, 1); }); [0, 1, 2].forEach(function (i) { all(4 * q + i * T3, [79, 81, 84][i], 0.14, 0.95); KINH.push([4 * q + i * T3, 'sna', 0, 0, 0.35]); }); all(5 * q, 86, q * 0.92, 1); [84, 86].forEach(function (m, i) { all(6 * q - T3 * (i ? 0 : 0), m, 0, 0); });
    KINH = KINH.filter(function (e) { return e[4] > 0; }); var end = 6 * q, k, i; KINH.push([end, 'tru', 91, 0.93, 0.5]); [[83, 0.5], [86, 0.5], [79, 0.5]].forEach(function (p) { KINH.push([end, 'tru', p[0], 0.93, p[1]], [end + 0.9, 'tru', p[0], 0.75, p[1] * 0.85]); });
    [[1, 43, 55, 59], [3, 38, 55, 62], [4, 36, 60, 64], [5, 38, 57, 62], [6, 43, 55, 62]].forEach(function (c, j) { var L = j === 4 ? 1.7 : q * (j ? 0.9 : 1.8), t = c[0] * q; KINH.push([t, 'tub', c[1], L, 0.8], [t, 'tbn', c[2], Math.min(L, 0.78), 0.55], [t, 'tbn', c[3], Math.min(L, 0.78), 0.45], [t, 'bum', 0, 0, 0.85], [t, 'cra', 0, 0, j === 4 ? 0.6 : 0.2]); });
    for (k = 0; k < 20; k++) KINH.push([end + 0.1 + k * 0.07, 'gho', 0, 0, 0.16 + 0.018 * k]); for (k = 0; k < 2; k++) for (i = 0; i < 9; i++) KINH.push([end + 0.05 + k * 0.72 + i * 0.07, 'tra', [67, 69, 72, 74, 76, 79, 81, 84, 86][i] + (k ? 5 : 0) - (k && i % 5 === 1 ? 0 : 0), 0, 0.4]);
    for (i = 0; i < 12; i++) KINH.push([end + i * 0.125, 'glo', [91, 95, 98, 95][i % 4], 0, 0.3], [end + i * 0.125, 'acc', [79, 83, 86, 83][i % 4], 0.11, 0.4]);
    var z = end + 1.65; [55, 62].forEach(function (m) { KINH.push([z, 'tbn', m, 0.45, 0.6]); }); [79, 83, 86, 91].forEach(function (m) { KINH.push([z, 'tru', m, 0.4, 0.55]); }); KINH.push([z, 'tub', 31, 0.45, 0.9], [z, 'bum', 0, 0, 1], [z, 'sna', 0, 0, 0.5], [z, 'cra', 0, 0, 0.55]); KINH.sort(function (a, b) { return a[0] - b[0]; });
  })();
  var NAME = ['trong', 'ra', 'bong', 'kinh', 'hut', 'tick', 'pop', 'giay', 'den'], GAP = { bong: 0.045, den: 0.04 };
  var LEV = { acc: 0.5, tru: 0.5, tbn: 0.5, tub: 0.62, gui: 0.5, tra: 0.5, glo: 0.3, bum: 0.85, tro: 0.7, sna: 0.6, gho: 0.6, cra: 0.5, sen: 0.5 }, PAN = { acc: -0.22, tru: 0.28, tbn: 0.42, tub: 0, gui: -0.48, tra: 0.12, glo: 0.5, bum: 0, tro: -0.1, sna: 0.06, gho: 0.06, cra: -0.3, sen: 0.55 };
  var BAND = 0.21, SHOW = { ra: 0.52, kinh: 0.55, trong: 1 }, song = null;

  /* ------------------------------------------------------------------ the engine on any BaseAudioContext (the page's, or an offline one for the tests) */
  function Engine(ctx, offline) {
    var bank = {}, bytes = 0, voices = 0, lastAt = {}, groups = [], roll = null, solo = {}, queue = null, ready = false, r = rng(offline ? 7 : (Date.now() ^ (Math.random() * 1e9)) >>> 0), self = this;
    function G(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function P(v, to) { if (!ctx.createStereoPanner) return to; var p = ctx.createStereoPanner(); p.pan.value = clamp(v, -1, 1); p.connect(to); return p; }
    function off(a) { a.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }
    /* band -> level -> duck ┐
       show ─────────────────┴-> limiter -> soft clip (never above 0.47 = -6.5 dBFS) -> mute -> out */
    var master = G(1, ctx.destination), clip = master; try { var s = ctx.createWaveShaper(), c = new Float32Array(2049), i; for (i = 0; i < 2049; i++) { var u = i / 1024 - 1, a = Math.abs(u); c[i] = (u < 0 ? -1 : 1) * (a < 0.34 ? a : 0.34 + 0.13 * Math.tanh((a - 0.34) / 0.13)); } s.curve = c; s.connect(master); clip = s; } catch (e) {}
    var bus = clip; try { var l = ctx.createDynamicsCompressor(); l.threshold.value = -13; l.knee.value = 4; l.ratio.value = 12; l.attack.value = 0.002; l.release.value = 0.16; l.connect(G(pow(10, 0.6 * (-13 + 2) * (1 - 1 / 12) / 20), clip)); bus = l; } catch (e) {}
    var duckG = G(1, bus), fade = G(0, duckG), band = G(BAND, fade), show = G(1, bus), wet = null, lanes = {};
    try { var n = Math.round(0.8 * ctx.sampleRate), R = ctx.createBuffer(2, n, ctx.sampleRate), rr = rng(77); for (var h = 0; h < 2; h++) { var d = R.getChannelData(h), x = noise(n, rr), e2 = 0, j; bq(x, 'lp', 4200, 0.6, ctx.sampleRate); bq(x, 'hp', 300, 0.7, ctx.sampleRate); for (j = 0; j < n; j++) { var t = j / ctx.sampleRate; d[j] = x[j] * exp(-t * 7.5) * smooth(0.008, 0.03, t) * (1 - smooth(0.55, 0.8, t)); e2 += d[j] * d[j]; } e2 = 1 / Math.sqrt(e2); for (j = 0; j < n; j++) d[j] *= e2; } bytes += n * 8; var cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = R; wet = cv; } catch (e) { wet = null; }
    function lane(to, k, i) { var q = k + i; if (!lanes[q]) { var g = G(LEV[i]); g.connect(P(PAN[i], to)); if (wet) g.connect(G(i === 'tub' || i === 'bum' ? 0.05 : 0.2, wetOf(to, k))); lanes[q] = g; } return lanes[q]; }
    var wets = {}; function wetOf(to, k) { if (!wets[k]) { var c = ctx.createConvolver(); c.normalize = false; c.buffer = wet.buffer; c.connect(to); wets[k] = c; } return wets[k]; }
    function store(id, make) { var b = bank[id]; if (!b) { var x = make(); b = ctx.createBuffer(1, x.length, SR); b.getChannelData(0).set(x); bytes += x.length * 4; bank[id] = b; } return b; }
    function root0(i, m) { var s = STEP[i]; return s ? Math.round(m / s) * s : m; }
    function rec(i, m, v) { var id = i + m + '_' + v; return store(id, function () { return I[i](SR, m, rng(m * 31 + v * 977 + i.charCodeAt(0) * 131 + i.charCodeAt(1))); }); }
    function nmake(n, v) { return store(n + v, function () { return F0[n][0](SR, rng(97 * v + n.charCodeAt(1) * 7 + 5)); }); }
    function start(b, to, t, g, rate, len, grp, rel) {
      var s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = b; if (rate !== 1) s.playbackRate.value = rate; e.gain.value = g; if (len && len < b.duration / rate - 0.02) { e.gain.setValueAtTime(g, t + len); e.gain.setTargetAtTime(0, t + len, rel || 0.022); s.start(t); s.stop(t + len + (rel || 0.022) * 8); } else s.start(t);
      s.connect(e); e.connect(to); voices++; s.onended = function () { voices--; off([s, e]); if (grp && --grp.n === 0) { off([grp.g].concat(grp.x || [])); groups.splice(groups.indexOf(grp), 1); } }; if (grp) grp.n++; return s;
    }
    function note(to, k, i, m, t, len, g, grp) { var q = root0(i, m), v = VAR[i] ? Math.floor(r() * VAR[i]) : 0; return start(rec(i, q, v), lane(to, k, i), t, g, pow(2, (m - q) / 12), len, grp); }
    /* sounds of the show; a group can be silenced as a whole */
    function group(g, pan) { var q = { n: 0, g: G(g), x: [] }, p = P(pan, show); q.g.connect(p); if (p !== show) q.x.push(p); groups.push(q); return q; }
    function kill(q, f) { if (!q) return; var t = ctx.currentTime; try { q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, (f || 0.02) / 3); } catch (e) {} (q.s || []).forEach(function (s) { try { s.stop(t + (f || 0.02) * 2); } catch (e) {} }); }
    function band1(list, q, t) { var L = {}; q.s = []; list.forEach(function (e) { var i = e[1], m = root0(i, e[2]), v = VAR[i] ? Math.floor(r() * VAR[i]) : 0; if (!L[i]) { var p = P(PAN[i], q.g); L[i] = G(LEV[i], p); q.x.push(L[i]); if (p !== q.g) q.x.push(p); } q.s.push(start(rec(i, m, v), L[i], t + e[0], e[4], pow(2, (e[2] - m) / 12), e[3], q, 0.03)); }); }
    this.play = function (n, o, t, late) {
      o = o || {}; late = late || 0; var g = clamp(num(o.gain, 1), 0, 2), pan = clamp(num(o.pan, 0), -1, 1), q;
      if (t - (lastAt[n] === undefined ? -1 : lastAt[n]) < (GAP[n] || 0.03) && n !== 'trong') return false; if (!offline && voices > 90 && (n === 'bong' || n === 'den')) return false; lastAt[n] = t; if (n === 'ra' || n === 'kinh' || n === 'hut') { kill(solo[n], 0.05); solo[n] = null; }
      if (n === 'trong') {
        var L = Math.max(0, clamp(num(o.ms, 2200), 0, 60000) / 1000 - late), b = nmake('lan', 0); kill(roll); roll = q = group(g, pan); q.s = []; var z = t + L;
        if (L > 0.08) { var s = ctx.createBufferSource(), e = ctx.createGain(), f = ctx.createBiquadFilter(), v = F0.lan[1]; s.buffer = b; s.loop = true; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(11000, z); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * 0.5, t + Math.min(0.03, L / 3)); e.gain.linearRampToValueAtTime(v * 0.62, t + L * 0.6); e.gain.linearRampToValueAtTime(v * 1.15, z); e.gain.setTargetAtTime(0, z, 0.012); s.connect(f); f.connect(e); e.connect(q.g); s.start(t, r()); s.stop(z + 0.12); voices++; q.n++; q.x.push(f, e); q.s.push(s); s.onended = function () { voices--; off([s]); if (--q.n === 0) { off([q.g].concat(q.x)); groups.splice(groups.indexOf(q), 1); } }; }
        [['bum', 0.55], ['sna', 0.34], ['tro', 0.4]].forEach(function (e) { q.s.push(start(rec(e[0], 0, 0), q.g, z, e[1], 1, 0, q)); }); return true;
      }
      if (n === 'ra' || n === 'kinh') { q = solo[n] = group(SHOW[n] * g, pan); if (wet) { var w = G(0.24, wetOf(show, 's')); q.g.connect(w); q.x.push(w); } if (n === 'kinh') { kill(roll); roll = null; self.duck(5, -24); } band1(n === 'ra' ? RA : KINH, q, t); return true; }
      if (n === 'hut') { kill(roll); roll = null; self.duck(F0.hut[3].s, F0.hut[3].db); }
      q = group(g * F0[n][1] * (n === 'bong' ? 0.7 + 0.5 * r() : 1), pan); if (n === 'hut') solo[n] = q; q.s = [start(nmake(n, Math.floor(r() * F0[n][2])), q.g, t, 1, clamp(num(o.pitch, 1), 0.3, 3) * (n === 'bong' || n === 'giay' ? 0.94 + 0.12 * r() : 1), 0, q)]; return true;
    };
    this.stop = function (n) { if (n === 'trong') { kill(roll, 0.06); roll = null; } else groups.slice().forEach(function (q) { kill(q, 0.02); }); };
    /* the band */
    var on = false, pos = 0, t0 = 0, loops = 0, muc = 0, dk = { to: 0, db: 0 }, skipped = 0;
    function rate() { return 1 + 0.05 * smooth(0.3, 1, muc); }
    this.nhac = function (b, m) { muc = clamp(num(m, muc), 0, 1); if (b === on) return; on = b; var t = ctx.currentTime, p = fade.gain; p.cancelScheduledValues(t); if (!b) p.setTargetAtTime(0, t, 0.14); else { song = song || compose(); var k = 0; if (pos) { var s = song.ev[pos % song.ev.length][0]; song.marks.forEach(function (q) { if (q.t <= s) k = q.t; }); pos = 0; while (pos < song.ev.length && song.ev[pos][0] < k - 0.02) pos++; } t0 = Math.max(t + 0.1, t0 + 0.1); p.setTargetAtTime(1, Math.max(t, t0 - 0.08), 0.02); self.at = k; } };   // comes back at the start of the section it left
    this.at = 0;
    this.step = function (ahead) {       // self.at = song time which sounds at t0
      if (!on || !ready) return; var t = ctx.currentTime, v = rate(), w1 = smooth(0.05, 0.4, muc), w2 = smooth(0.45, 0.85, muc), ease = 0.94 + 0.05 * w1 + 0.05 * w2, e, guard = 0; if (self.fresh) { self.fresh = false; t0 = t + 0.1; }
      while (guard++ < 6000) { if (pos >= song.ev.length) { var dt = (song.len - self.at) / v; if (t0 + dt > t + ahead + 0.3) break; t0 += dt; self.at = 0; pos = 0; loops++; } e = song.ev[pos]; var T = t0 + (e[0] - self.at) / v; if (T > t + ahead) break; t0 = T; self.at = e[0]; pos++; var g = e[4] * (e[5] === 1 ? 1.3 * w1 : e[5] === 2 ? 1.3 * w2 : 1) * ease; if (T < t - 0.01) { skipped++; continue; } if (g > 0.012) note(band, 'b', e[1], e[2], Math.max(t, T), e[3] / v, g); }
    };
    this.duck = function (s, db) { var t = ctx.currentTime, p = duckG.gain; if (!(s > 0)) { dk.to = 0; p.cancelScheduledValues(t); p.setTargetAtTime(1, t, 0.12); return; } var live = dk.to > t; dk.db = live ? Math.min(dk.db, db) : db; dk.to = live ? Math.max(dk.to, t + s) : t + s; p.cancelScheduledValues(t); p.setTargetAtTime(pow(10, dk.db / 20), t, db < -20 ? 0.05 : 0.08); p.setTargetAtTime(1, dk.to, 0.3); };
    /* recordings, a few ms at a time: the show first, then the band */
    function plan() { song = song || compose(); var q = [], had = {}; function want(i, m) { m = root0(i, m); for (var v = 0; v < (VAR[i] || 1); v++) { var id = i + m + '_' + v; if (!had[id]) { had[id] = 1; q.push([i, m, v]); } } } ['tick', 'pop', 'lan', 'bong', 'giay', 'den', 'hut'].forEach(function (n) { for (var v = 0; v < F0[n][2]; v++) q.push([n, v]); }); want('tro', 0); RA.concat(KINH).forEach(function (e) { want(e[1], e[2]); }); song.ev.forEach(function (e) { want(e[1], e[2]); }); return q; }
    this.warm = function (ms) { if (ready) return true; queue = queue || plan(); var a = Date.now(); while (queue.length) { var q = queue.shift(); if (q.length === 2) nmake(q[0], q[1]); else rec(q[0], q[1], q[2]); if (Date.now() - a >= ms) break; } if (!queue.length) { ready = true; self.fresh = true; } return ready; };
    this.mute = function (b) { var t = ctx.currentTime, p = master.gain; p.cancelScheduledValues(t); p.setTargetAtTime(b ? 0 : 1, t, 0.03); };
    this.stats = function () { return { voices: voices, groups: groups.length, bytes: bytes, buffers: Object.keys(bank).length, ready: ready, on: on, muc: muc, songTime: self.at, loops: loops, skipped: skipped, ducked: dk.to > ctx.currentTime }; };
  }

  /* ------------------------------------------------------------------ live: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false, sleep = 0, seen = -1, stuck = 0, waiting = [], want = { on: false, muc: 0 }, duckTo = 0, warming = false;
  function safe(f) { try { return f(); } catch (e) { if (Loto.Sound && Loto.Sound.debug && root.console) console.warn('Loto.Sound', e); } }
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
    if (!ctx) return; if (ctx.state === 'running') { started = true; if (!live()) return; safe(function () { if (duckTo > clock()) eng.duck((duckTo - clock()) / 1000, -11); duckTo = 0; eng.nhac(want.on, want.muc); }); pump();
      var w = waiting, n = clock(); waiting = []; w.forEach(function (q) { var late = n - q[2]; if (late < 500 || q[0] === 'trong' && late < num(q[1] && q[1].ms, 2200)) safe(function () { eng.play(q[0], q[1], ctx.currentTime, late / 1000); }); }); }
    else if (ctx.state === 'suspended' && started && wanted && !muted && !hidden()) resume();
  }
  function tick() { if (!ctx || ctx.state !== 'running') return; if (ctx.currentTime === seen) { if (++stuck === 5) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; } stuck = 0; seen = ctx.currentTime; }   // iOS: 'running' with a frozen clock
  function onVis() { if (!ctx || !wanted) return; if (hidden()) { hush(); setTimeout(function () { if (hidden()) suspend(); }, 60); } else if (!muted) { resume(); onState(); } }   // the band stands still with the clock and goes on from there
  function onTouch() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }
  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; } safe(function () { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; });       // iPhone: sounds with the ring switch off too
      try { try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); } eng = new Engine(ctx, false); if (muted) eng.mute(true); } catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState; if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      setInterval(function () { if (started) { onTouch(); safe(tick); } }, 500); setInterval(pump, 120); safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); }); warm();
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  function play(n, o) { if (NAME.indexOf(n) < 0 || !ctx || muted || hidden()) return false; if (ctx.state !== 'running') { waiting.push([n, o, clock()]); if (waiting.length > 4) waiting.shift(); return true; } return !!safe(function () { return eng.play(n, o, ctx.currentTime); }); }

  Loto.Sound = {
    names: NAME, debug: false, unlock: unlock, isMuted: function () { return muted; }, play: play,
    stop: function (n) { waiting = waiting.filter(function (q) { return n && q[0] !== n; }); if (eng) safe(function () { eng.stop(n); }); },
    setMuted: function (b) { muted = !!b; if (!ctx) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { hush(); setTimeout(function () { if (muted) suspend(); }, 60); } }, 250); } else if (wanted) { resume(); onState(); } },
    nhac: function (b, o) { want.on = !!b; want.muc = clamp(num(o && o.muc, want.muc), 0, 1); if (eng && ctx.state === 'running') safe(function () { eng.nhac(want.on, want.muc); pump(); }); },
    duck: function (ms) { ms = clamp(num(ms, 2500), 0, 120000); if (eng && ctx.state === 'running') safe(function () { eng.duck(ms / 1000, -11); }); else duckTo = ms ? Math.max(duckTo, clock() + ms) : 0; },
    stats: function () { var s = { state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted, want: want.on }; if (eng) { var e = eng.stats(); for (var k in e) s[k] = e[k]; } return s; },
    _Engine: Engine, _compose: compose, _I: I, _F0: F0, _KINH: KINH
  };
})(typeof window !== 'undefined' ? window : globalThis);
