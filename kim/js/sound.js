/* Kim chỉ đường – Kim.Sound. Original travel music composed for each film, and the small sounds of sewing. Everything is synthesised here.
 *   unlock()                    inside a tap / click / key handler, as often as you like
 *   setMuted(b) .isMuted()
 *   play(name [, {gain, pitch, pan}])   names = kim keo cat tick pop
 *   nhac(film [, {bai:0|1|2}])  composes the film's music in the background -> Promise<bool> (true = ready, false = no sound here). 0 sunny, 1 dreamy, 2 festive
 *   start(t) .seek(t) .stop() .time() .playing   film time in seconds. start() before the music is ready or before unlock() joins in later at the right place.
 *                               seek() during play does nothing when the sound is within 60 ms of t, so the picture may call it at every frame.
 *   render(film, {rate:48000, bai}) -> Promise<AudioBuffer>, stereo, round(film.tong*rate) frames, -16 LUFS, true peak <= -1.8 dBTP
 * What is heard live is the same recording as the file, 8 dB lower. Wrapper borrowed from ../dau/js/sound.js. */
(function (root) {
  'use strict';
  var Kim = root.Kim = root.Kim || {}, TAU = Math.PI * 2, PI = Math.PI, exp = Math.exp, sin = Math.sin, pow = Math.pow, BAI = 0;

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

  /* ------------------------------------------------------------------ instruments: name(sr, midi, r) -> mono, peak 1 */
  // a plucked string: noise-and-triangle pluck, pick position, loop filter, all-pass for exact tuning, wooden body
  function string(sr, m, r, o) {
    var f = hz(m), P = sr / f, s = o.soft, N = Math.floor(P - s - 0.3), d = P - s - N, C = (1 - d) / (1 + d), x = buf0(o.len, sr), L = new Float32Array(N), g = pow(0.001, 1 / (f * o.t60 * pow(2, (60 - m) / 30))), i, j = 0, e = 0, z = 0, ax = 0, ay = 0, pk = Math.max(1, Math.round(N * o.pick));
    var w = new Float32Array(N), a = 1 - exp(-TAU * o.bright / sr), mean = 0; for (i = 0; i < 3 * N; i++) { e += ((r() * 2 - 1) - e) * a; w[i % N] = e; }
    var q = peak(w) || 1; for (i = 0; i < N; i++) w[i] = w[i] / q * o.rough + (i < pk ? i / pk : 1 - (i - pk) / (N - pk)) - 0.5; for (i = 0; i < N; i++) { L[i] = w[i] - 0.55 * w[(i + N - pk) % N]; mean += L[i] / N; } for (i = 0; i < N; i++) L[i] -= mean;
    for (i = 0; i < x.length; i++) { var v = L[j], y = g * ((1 - s) * v + s * z); z = v; var u = C * (y - ay) + ax; ax = y; ay = u; L[j] = u; x[i] = v; if (++j === N) j = 0; }
    var dry = new Float32Array(x); o.body.forEach(function (b) { var c = new Float32Array(dry); bq(c, 'bp', b[0], b[1], sr); mix(x, c, b[2], 0); });
    mix(x, hiss(r, sr, 0.018, 'bp', o.nail, 0.8, function (t) { return exp(-t * 320); }), o.click, 0); bq(x, 'lp', o.top, 0.6, sr); return done(x, sr, 0.0015, 0.25, Math.min(f * 0.6, 150));
  }
  function osc(x, sr, f, part, t60, atk) { part.forEach(function (p, i) { mode(x, sr, 0, f * p[0], p[1], t60 * p[2], i * 0.9, atk); }); return x; }
  var I = {
    gui: function (sr, m, r) { return string(sr, m, r, { soft: 0.42, t60: 2.6, len: 2.3, pick: 0.19, bright: 2600, rough: 0.45, nail: 2300, click: 0.22, top: 6200, body: [[108, 3, 0.5], [205, 4, 0.55], [410, 4, 0.3]] }); },
    uke: function (sr, m, r) { return string(sr, m, r, { soft: 0.46, t60: 1.25, len: 1.2, pick: 0.27, bright: 3600, rough: 0.5, nail: 2900, click: 0.25, top: 7000, body: [[285, 3, 0.6], [560, 4, 0.4], [1150, 3, 0.2]] }); },
    tra: function (sr, m, r) { return string(sr, m, r, { soft: 0.2, t60: 2.1, len: 2.2, pick: 0.1, bright: 6500, rough: 0.35, nail: 3600, click: 0.3, top: 8200, body: [[330, 3, 0.35], [720, 3, 0.4], [1600, 2, 0.25]] }); },   // sixteen steel strings
    bas: function (sr, m, r) { var x = buf0(1.5, sr), f = hz(m); osc(x, sr, f, [[1, 1, 1.5], [2, 0.5, 0.9], [3, 0.26, 0.6], [4, 0.12, 0.4], [5, 0.06, 0.25]], 1, 0.006); mix(x, hiss(r, sr, 0.03, 'bp', 700, 0.8, function (t) { return exp(-t * 160); }), 0.2, 0); return done(x, sr, 0.002, 0.3, 30); },
    day: function (sr, m, h) { var x = buf0(3.2, sr), f = hz(m) * (h ? 1.0023 : 0.9977), i, k; for (k = 1; k < 9 && f * k < 5000; k++) { var g = 1 / k / (1 + pow(f * k / 1100, 2)), w = TAU * f * k / sr, c = 2 * Math.cos(w), ph = k * 1.7 + h * 2.1, y1 = sin(ph - w), y2 = sin(ph - 2 * w); for (i = 0; i < x.length; i++) { var y = c * y1 - y2; y2 = y1; y1 = y; x[i] += g * y; } } g = 1 / peak(x); for (i = 0; i < x.length; i++) { k = i / sr; x[i] *= g * smooth(0, 0.28, k) * (1 - smooth(2.9, 3.2, k)); } return x; },   // soft bowed strings
    chu: function (sr, m, r) { var x = buf0(1.9, sr), f = hz(m); osc(x, sr, f, [[1, 1, 1], [1.0016, 0.35, 1.1], [2.003, 0.12, 0.5], [3.98, 0.2, 0.28], [9.1, 0.05, 0.07]], 1.7, 0.0015); return done(x, sr, 0.001, 0.3, 200); },                         // small bell
    tum: function (sr, m, r) { var x = buf0(0.42, sr), ph = 0, i; for (i = 0; i < x.length; i++) { var t = i / sr; ph += TAU * (56 + 52 * exp(-t * 34)) / sr; x[i] = sin(ph) * exp(-t * 13) + 0.35 * sin(2.02 * ph) * exp(-t * 26); } mix(x, hiss(r, sr, 0.05, 'bp', 480, 0.7, function (t) { return exp(-t * 90); }), 0.5, 0); return done(x, sr, 0.0015, 0.08, 38); },
    tap: function (sr, m, r) { var x = buf0(0.22, sr); mode(x, sr, 0, 196, 0.6, 0.12, 0, 0.001); mode(x, sr, 0, 322, 0.35, 0.08, 1, 0.001); mix(x, hiss(r, sr, 0.16, 'bp', 1750, 0.55, function (t) { return exp(-t * 46); }), 1.1, 0); return done(x, sr, 0.001, 0.05, 120); },
    lac: function (sr, m, r) { return done(hiss(r, sr, 0.075, 'bp', 6400, 0.9, function (t) { return smooth(0, 0.014, t) * exp(-Math.max(0, t - 0.014) * 62); }), sr, 0.002, 0.02, 2500); },
    bup: function (sr, m, r) { var x = buf0(0.2, sr); [0, 0.009, 0.019].forEach(function (a, i) { mix(x, hiss(r, sr, 0.15, 'bp', 1900 + 300 * i, 1.1, function (t) { return exp(-t * (i < 2 ? 260 : 48)); }), 0.6, a * sr); }); return done(x, sr, 0.001, 0.05, 500); },                // two hands
    tro: function (sr, m, r) { var x = buf0(0.5, sr), f = hz(m), ph = 0, i; for (i = 0; i < x.length; i++) { var t = i / sr; ph += TAU * f * (1 + 0.16 * exp(-t * 40)) / sr; x[i] = sin(ph) * exp(-t * 14) + 0.3 * sin(1.59 * ph) * exp(-t * 30) + 0.16 * sin(2.3 * ph) * exp(-t * 42); } mix(x, hiss(r, sr, 0.04, 'bp', 1100, 0.7, function (t) { return exp(-t * 120); }), 0.5, 0); return done(x, sr, 0.001, 0.08, 60); },     // skin drum played with the fingers
    pha: function (sr, m, r) { var x = buf0(0.12, sr), f = hz(m); mode(x, sr, 0, f, 1, 0.07, 0, 0.0008); mode(x, sr, 0, f * 2.62, 0.4, 0.035, 1, 0.0006); mix(x, hiss(r, sr, 0.008, 'bp', 3000, 0.8, function (t) { return exp(-t * 500); }), 0.3, 0); return done(x, sr, 0.0008, 0.03, 300); },
    chp: function (sr, m, r) { var x = buf0(1.1, sr); [2310, 3178, 3921, 4873, 5616, 6871, 8130].forEach(function (f, i) { mode(x, sr, 0, f * (1 + 0.01 * r()), 0.5 / (1 + i * 0.3), 1 - i * 0.1, i, 0.002); mode(x, sr, 0, f * 1.006, 0.3 / (1 + i * 0.3), 0.7 - i * 0.07, i, 0.002); }); mix(x, hiss(r, sr, 0.3, 'hp', 5000, 0.7, function (t) { return exp(-t * 22); }), 0.5, 0); return done(x, sr, 0.001, 0.3, 1500); },
    gio: function (sr, m, r) { return done(hiss(r, sr, 0.62, 'bp', 5200, 0.5, function (t) { return pow(smooth(0, 0.56, t), 2.2) * (1 - smooth(0.56, 0.62, t)); }), sr, 0.01, 0.02, 1500); }                                          // a breath of air before leaving
  };

  /* ------------------------------------------------------------------ the three pieces. Two chords a bar; melodies: note:length in eighths. K ends on the chord at 'ket' */
  var P = [
    { ten: 'Nắng', bpm: 109, lead: 'huyt', on: 'C', root: 48, pick: 'C5:1 D5:1', end: 'C6', bell: [84, 88, 91],
      A: ['C|Em/B|Am7|G|F|C/E|Dm7|G', 'E5:1 G5:2 E5:1 B5:2 A5:1 G5:1|A5:1 C6:2 A5:1 B5:2 G5:1 D5:1|F5:1 A5:2 C6:1 G5:3 E5:1|F5:1 A5:1 F5:1 E5:1 D5:3 r:1'],
      B: ['F|G|Em7|Am|Dm7|F|Gs|G', 'A5:3 C6:1 B5:3 G5:1|G5:2 B5:2 C6:3 A5:1|D6:3 C6:1 A5:3 F5:1|G5:2 C6:2 B5:3 r:1'],
      C: ['Am|Em|F|C|Dm|Am|F|G', 'C5:1 E5:1 A5:2 G5:1 E5:1 B4:2|A4:1 C5:1 F5:2 E5:1 C5:1 G4:2|F5:1 D5:1 A5:2 E5:1 C5:1 A4:2|A4:1 C5:1 F5:2 D5:1 B4:1 G4:2'],
      K: ['C|Em/B|Am7|G|F|C/E|Dm7|G7', 'E5:1 G5:2 E5:1 B5:2 A5:1 G5:1|A5:1 C6:2 A5:1 B5:2 G5:1 D5:1|F5:1 A5:2 F5:1 G5:2 E5:1 C5:1|D5:1 F5:1 A5:2 B5:2 D6:1 B5:1'] },
    { ten: 'Mây', bpm: 105, lead: 'sao', on: 'D2', root: 50, pick: 'D5:1 E5:1', end: 'D5', bell: [86, 90, 93],
      A: ['D2|A/C#|Bm7|F#m7|G^|D/F#|Em7|As', 'F#5:3 A5:1 E5:3 C#5:1|D5:3 F#5:1 A5:4|B5:3 D6:1 A5:3 F#5:1|G5:2 F#5:2 E5:3 r:1'],
      B: ['G^|A|F#m7|Bm7|G^|A|Em7|A', 'D6:3 B5:1 C#6:3 A5:1|A5:2 C#6:2 B5:4|D6:3 E6:1 C#6:2 A5:2|B5:2 G5:2 E5:3 r:1'],
      C: ['Bm7|F#m7|G^|D/F#|Em7|Bm7|G|A', 'B4:1 D5:1 F#5:2 E5:1 C#5:1 A4:2|B4:1 D5:1 G5:2 F#5:1 D5:1 A4:2|G5:1 E5:1 B5:2 F#5:1 D5:1 B4:2|B4:1 D5:1 G5:2 E5:1 C#5:1 A4:2'],
      K: ['D2|A/C#|Bm7|F#m7|G^|D/F#|Em7|A7', 'F#5:3 A5:1 E5:3 C#5:1|D5:3 F#5:1 A5:4|B5:3 A5:1 F#5:2 D5:2|G5:3 F#5:1 E5:3 C#5:1'] },
    { ten: 'Hội', bpm: 111, lead: 'truc', on: 'G5', root: 43, pick: 'D5:1 E5:1', end: 'G5', bell: [79, 86, 91],   // the five notes G A C D E only
      A: ['G5|C|Am|D5|C|G5|Am|D5', 'G5:1 A5:.5 G5:.5 D5:1 G5:1 C6:2 A5:1 G5:1|A5:1 C6:1 A5:2 D6:2 C6:1 A5:1|E6:2 D6:1 C6:1 D6:2 G5:2|A5:1 G5:.5 A5:.5 C6:1 A5:1 D5:3 r:1'],
      B: ['Em7-|G5|C|G5|Am|Em7-|C|D5', 'E6:3 D6:1 D6:2 G5:2|E6:1 G6:2 E6:1 D6:3 C6:1|C6:2 A5:1 C6:1 G5:2 E5:2|G5:1 A5:1 C6:2 A5:1 C6:.5 A5:.5 D6:2'],
      C: ['G5|D5|C|G5|Am|Em7-|C|D5', 'G4:.5 A4:.5 D5:1 G5:1 D5:1 A5:1 D5:1 A4:2|C5:1 E5:1 G5:2 D5:1 G5:1 D5:2|A5:1 C6:1 A5:1 E5:1 G5:1 E5:1 D5:2|C5:1 E5:1 G5:1 A5:1 D6:2 A5:2'],
      K: ['G5|C|Am|D5|Em7-|C|Am|D5', 'G5:1 A5:.5 G5:.5 D5:1 G5:1 C6:2 A5:1 G5:1|A5:1 C6:1 A5:2 D6:2 C6:1 A5:1|E6:2 D6:1 E6:.5 D6:.5 C6:1 D6:.5 C6:.5 G5:2|A5:1 C6:.5 A5:.5 E5:1 G5:1 A5:2 D5:1 A5:1'] }];
  var PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, QU = { '': [0, 4, 7], m: [0, 3, 7], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], '^': [0, 4, 7, 11], s: [0, 5, 7], '2': [0, 2, 4, 7], '5': [0, 7], 'm7-': [0, 3, 10] };
  function pc(s) { return PC[s[0]] + (s[1] === '#' ? 1 : 0); }
  function midi(s) { return pc(s) + 12 * (+s[s.length - 1] + 1); }
  function chord(s) { var q = s.split('/'), n = q[0][1] === '#' ? 2 : 1, a = pc(q[0]); return { pcs: QU[q[0].slice(n)].map(function (d) { return (a + d) % 12; }), root: a, bass: q[1] ? pc(q[1]) : a }; }
  function up(m, pcs) { while (pcs.indexOf(((m % 12) + 12) % 12) < 0) m++; return m; }
  function ladder(c, lo, n) { var a = [], m = lo - 1; while (a.length < n) a.push(m = up(m + 1, c.pcs)); return a; }
  function line(s) { var t = 0, a = []; s.split(' ').forEach(function (q) { var p = q.split(':'), L = +p[1]; if (p[0] !== 'r') a.push({ k: t, n: L, m: midi(p[0]) }); t += L; }); return a; }

  /* ------------------------------------------------------------------ fitting: every cue gets an eighth of the bar, counted back from 'ket' = a downbeat; the tempo breathes a little in between */
  function fit(film, bpm0) {
    var tong = num(film && film.tong, 3), M = (film && film.moc || []).filter(function (m) { return m && m.t >= 0 && m.t < tong; }).sort(function (a, b) { return a.t - b.t; }), cu = [], best = null, i;
    M.forEach(function (m) { if (m.loai === 'cham' || m.loai === 'di' || m.loai === 'ket') { var q = cu[cu.length - 1]; if (q && m.t - q.t < 0.13) { if (m.loai === 'ket') q.loai = 'ket'; return; } cu.push({ t: m.t, loai: m.loai, i: m.i || 0, di: m.di }); } });
    if (!cu.length || cu[cu.length - 1].loai !== 'ket') cu.push({ t: Math.max(tong - 1.43, tong * 0.4), loai: 'ket' });
    var n = cu.length - 1;
    for (var bpm = bpm0 - 5; bpm <= Math.min(113, bpm0 + 5); bpm += 0.5) {
      var e = 30 / bpm, V = [[0], [1e9]], W = [];        // V[parity] = cost of the best path from cue i to ket
      V = [0, 1e9];
      for (i = n - 1; i >= 0; i--) { var d = cu[i + 1].t - cu[i].t, r = Math.round(d / e), nv = [1e9, 1e9], w = [0, 0]; for (var par = 0; par < 2; par++) for (var c = Math.max(1, r - 1); c <= r + 1; c++) { var x = Math.max(0, Math.abs(c * e - d) - 0.02) / d, v = V[(par + c) % 2] + pow(x / 0.05, 2) * Math.min(1.6, c / 5) + (par ? cu[i].loai === 'cham' ? 0.3 : 0.2 : 0) + (i && (c < 2) ? 1 : 0); if (v < nv[par]) { nv[par] = v; w[par] = c; } } V = nv; W[i] = w; }
      var s = V[0] <= V[1] ? 0 : 1, tot = V[s] / Math.max(1, n) + pow((bpm - bpm0) / 9, 2); if (!best || tot < best.v) { var N = []; for (i = 0; i < n; i++) { N.push(W[i][s]); s = (s + N[i]) % 2; } best = { v: tot, bpm: bpm, N: N }; }
    }
    // where exactly: a least-squares compromise between the picture and a steady hand (Gauss-Seidel)
    var E = 30 / best.bpm, K = [0], T = cu.map(function (q) { return q.t; }), S = cu.map(function (q) { return pow(1 / (q.loai === 'ket' ? 0.012 : q.loai === 'cham' ? 0.017 : 0.028), 2); });
    for (i = n - 1; i >= 0; i--) K.unshift(K[0] - best.N[i]);
    function wt(j) { return 1 / (best.N[j] * pow(E * 0.05, 2)); }
    for (var it = 0; it < 200; it++) for (i = 0; i <= n; i++) { var a = S[i] * cu[i].t, b = S[i]; if (i) { a += wt(i - 1) * (T[i - 1] + best.N[i - 1] * E); b += wt(i - 1); } if (i < n) { a += wt(i) * (T[i + 1] - best.N[i] * E); b += wt(i); } T[i] = a / b; }
    function at(k) { if (k <= K[0]) return T[0] + (k - K[0]) * E; if (k >= 0) return T[n] + k * E; var j = 0; while (K[j + 1] < k) j++; return T[j] + (T[j + 1] - T[j]) * (k - K[j]) / (K[j + 1] - K[j]); }
    cu.forEach(function (q, j) { q.k = K[j]; q.T = T[j]; }); return { cue: cu, at: at, bpm: best.bpm, tong: tong, e: E };
  }

  /* ------------------------------------------------------------------ the arrangement -> {ev: [[instrument, midi, time, gain, pan, wet, length, lowpass]], ld: lead notes, pad} */
  function compose(film, bai) {
    bai = [0, 1, 2].indexOf(+bai) < 0 ? 0 : +bai; var Q = P[bai], F = fit(film, Q.bpm), r = rng(1700 + bai), ev = [], ld = [], pads = [], at = F.at, k0 = Math.ceil(F.cue[0].k - (F.cue[0].t + 0.07) / F.e), cu = F.cue;
    function human(t) { return Math.max(0.004, t + 0.007 * (r() - 0.5)); }
    function hit(n, m, k, g, pan, wet, len, lp, exact) { var w = Math.floor(k), x = k - w; if (x > 0.4 && x < 0.6) x += 0.05; var t = at(w + x); if (t < -0.07) return; ev.push([n, m, exact ? Math.max(0.004, t) : human(t), g * (exact ? 1 : 0.9 + 0.2 * r()), pan, wet, len ? len * F.e : 0, lp || 0]); }
    var full = Math.floor(-k0 / 8), pk = -k0 - full * 8, bars = [], R = function (s, j) { return { s: s, c: [chord(Q[s][0].split('|')[2 * j]), chord(Q[s][0].split('|')[2 * j + 1])], l: line(Q[s][1].split('|')[j]) }; }, add = function (s, L) { (L || [0, 1, 2, 3]).forEach(function (j) { bars.push(R(s, j)); }); };
    // form: K alone for short films; then an opening (also a shortened one), a lifted middle, a quieter bridge, and K
    if (full < 4) { if (full) add('K', [[], [3], [0, 3], [0, 2, 3]][full]); }
    else { var x = full - 4, q = Math.floor(x / 4), rem = x % 4, seq = q ? (rem >= 2 ? ['', 'B', 'CB', 'ACB', 'BACB', 'ABACB'] : ['', 'A', 'AB', 'ACB', 'AACB', 'ABACB'])[Math.min(q, 5)] : ''; while (seq.length < q) seq = 'AB' + seq; seq = seq.slice(seq.length - q);
      if (rem === 1) bars.push({ s: 'I', c: [chord(Q.on), chord(Q.on)], l: [] }); if (rem === 2) add('A', [0, 3]); if (rem === 3) add('A', [0, 1, 3]); seq.split('').forEach(function (s) { add(s); }); add('K'); }
    var k1 = -8 * bars.length, home = chord(Q.on); function lv(k) { var n = 0; cu.forEach(function (c) { if (c.loai === 'di' && c.k <= k + 0.01) n++; }); return n; }
    function strum(c, k, g, down, len) { var open = [67, 60, 64, 69], a = open.map(function (m) { return up(m, c.pcs); }); if (!down) a.reverse(); var t = at(k); a.forEach(function (m, i) { ev.push(['uke', m, Math.max(0.004, t + i * (down ? 0.011 : 0.008) + 0.004 * r()), g * (down ? 1 : 0.75) * (0.85 + 0.3 * r()), -0.28, 0.12, len * F.e, down ? 6500 : 5200]); }); }
    function low(c) { var m = 36 + c.bass; return m > 45 ? m - 12 : m < 34 ? m + 12 : m; }
    function bas(c, k, g, len, fifth) { var m = low(c); if (fifth && c.bass === c.root) { m += 7; if (m > 48) m -= 12; } hit('bas', m, k, g, 0, 0.03, len, 1500); }

    /* before the first bar: the chord opens, two notes lead in */
    var a0 = ladder(home, Q.root, 7); if (pk || !bars.length) { var L0 = pk || 1, pn = line(Q.pick); bas(home, k0, 0.5, L0 + 0.5); for (var i = 0; i < L0; i++) { hit('gui', a0[Math.min(1 + i, 6)], k0 + i, 0.5, -0.1, 0.2, Math.min(5, L0 - i + 0.4), 3600); if (bai === 2 && i % 2 === 0) hit('tra', a0[Math.min(2 + i, 6)] + 12, k0 + i, 0.22, 0.3, 0.25, 4, 0); } if (pk >= 3) pn.forEach(function (n, j) { ld.push({ k: k1 - 2 + j, n: 1, m: n.m, g: 0.72 }); }); else if (pk) ld.push({ k: k1 - 1, n: 1, m: pn[1].m, g: 0.72 }); }

    bars.forEach(function (B, b) {
      var o = k1 + 8 * b, br = B.s === 'C', last = b === bars.length - 1;
      B.l.forEach(function (n) { if (br) { hit(bai === 2 ? 'tra' : 'gui', n.m, o + n.k, 0.66, 0.12, 0.22, n.n + 1.6, 6000); if (bai !== 1) hit('uke', n.m + (bai ? 0 : 12), o + n.k, 0.12, 0.3, 0.3, n.n + 1, 5000); return; } ld.push({ k: o + n.k, n: n.n, m: n.m, g: B.s === 'B' ? 1 : 0.92 });
        if (lv(o + n.k) >= 2 && n.n >= 1) { var c = B.c[n.k >= 4 ? 1 : 0], m = n.m - 15; m = up(m, c.pcs); if (n.m - m < 3) m -= 12; hit(bai === 2 ? 'tra' : 'gui', m, o + n.k, 0.24, 0.34, 0.25, n.n + 0.6, 4200); } });
      for (var h = 0; h < 2; h++) {
        var c = B.c[h], kk = o + 4 * h, v = Math.min(3, lv(kk)), A = ladder(c, Q.root + 3, 6), I0 = B.s === 'I';
        bas(c, kk, 0.66, h || bai === 1 ? 3.7 : 2.8); if (v && bai !== 1) bas(c, kk + 3, 0.4, 0.9, !h && bai === 0); if (bai === 2 && v && h) bas(c, kk + 2, 0.34, 0.9, true);
        if (bai === 0) { // island strum and a picked guitar underneath
          [[0, 0.3, 1], [2, 0.24, 1], [3, 0.17, 0]].forEach(function (q) { if (h ? true : q[0] !== 3 || v) strum(c, kk + q[0], q[1] * (br ? 0.6 : 1), !!q[2], q[0] === 0 ? 2 : 1.2); }); if (v) strum(c, kk + 1, 0.15, false, 1);
          [1, 3, 2, 4].forEach(function (x, i) { hit('gui', A[x], kk + i, i ? 0.2 : 0.27, 0.22, 0.14, 4 - i + 0.3, 3000); });
        } else if (bai === 1) { // rolling nylon arpeggio, air
          [0, 2, 3, 4].forEach(function (x, i) { hit('gui', A[x], kk + i, (i ? 0.36 : 0.44) * (br ? 0.6 : 1), -0.14, 0.24, 4.4 - i, 3300); if (v >= 2) hit('gui', A[[3, 5, 4, 5][i]], kk + i + 0.5, 0.13, 0.32, 0.35, 2, 3000); });
          pads.push({ k: kk, n: 4, m: ladder(c, 57, Math.min(3, c.pcs.length)), g: v ? 1 : 0.6 });
        } else { [[0, 0], [1, 2], [2, 1], [3, 3]].forEach(function (q) { hit('gui', A[q[1]], kk + q[0], q[0] ? 0.24 : 0.34, -0.2, 0.14, 2.2, 3200); }); if (!br) [[1.5, 3], [2, 4], [3, 5], [3.5, 4]].forEach(function (q, i) { if (v > 1 || i % 2) hit('tra', A[q[1]] + 12, kk + q[0], 0.15, 0.32, 0.22, 1.6, 5500); }); }
        if (v) { var lite = br ? 0.55 : 1, fi = last && h; // hands
          if (bai === 0) { hit('tum', 0, kk, 0.62 * lite, 0, 0.05); if (!h) hit('tum', 0, kk + 3, 0.34 * lite, 0, 0.05); hit('tap', 0, kk + 2, 0.3 * lite, 0.06, 0.12); if (v > 1 && !br) hit('bup', 0, kk + 2, 0.17, -0.2, 0.25); if (fi) [3, 3.5].forEach(function (x) { hit('tap', 0, kk + x, 0.2, 0.1, 0.12); }); }
          if (bai === 1) { hit('tum', 0, kk, (h ? 0.3 : 0.52) * lite, 0, 0.08); if (h) hit('tap', 0, kk, 0.16 * lite, 0.08, 0.3, 0, 3200); if (v > 1 && h) hit('tum', 0, kk + 3, 0.24, 0, 0.08); }
          if (bai === 2) { hit('tro', 45, kk, 0.6 * lite, -0.05, 0.1); if (!h) hit('tro', 45, kk + 3, 0.4 * lite, -0.05, 0.1); [[2, 0.34], [3, 0.16], [3.5, 0.2]].forEach(function (q, i) { if (i !== 1 || h) hit('tro', 57, kk + q[0], q[1] * lite, 0.14, 0.14); }); (h ? [2] : [0, 3]).forEach(function (x) { hit('pha', 86, kk + x, 0.15, 0.36, 0.2); }); if (v > 1 && h && !br) hit('chp', 0, kk + 2, 0.055, -0.36, 0.25); if (fi) [1, 1.5, 2.5].forEach(function (x, i) { hit('tro', 57 - i, kk + x, 0.24 + 0.05 * i, 0.14, 0.14); }); }
          for (var s = 0; s < 8; s++) { var tr = cu.some(function (q, j) { return q.loai === 'di' && (q.di === 'tau' || q.di === 'xemay') && kk >= q.k && cu[j + 1] && kk < cu[j + 1].k; }); if (bai === 1 && s % 2 && v < 2 && !tr) continue; hit('lac', 0, kk + s / 2, [0.19, 0.1, 0.3, 0.12][s % 4] * (bai === 1 ? 0.6 : 1) * (tr && s % 2 ? 1.6 : 1) * lite, 0.3, 0.08); } }
      }
    });

    /* the picture's own moments */
    function here(k) { var b = Math.floor((k - k1) / 8); return b < 0 || !bars[b] ? home : bars[b].c[(k - k1) - 8 * b >= 4 ? 1 : 0]; }
    cu.forEach(function (q) {
      var c = here(q.k), A;
      if (q.loai === 'cham') { A = ladder(c, 85, 3); var g = q.i ? 0.5 : 0.24; hit('chu', A[0], q.k, g, 0.16, 0.34, 0, 0, true); hit('chu', A[1], q.k + 0.5, g * 0.62, 0.26, 0.36, 0, 0, true); if (q.i) hit('chu', A[2], q.k + 1, g * 0.5, 0.06, 0.4, 0, 0, true); }
      if (q.loai === 'di') { A = ladder(c, bai === 2 ? 62 : 60, 5); A.forEach(function (m, i) { hit(bai === 2 ? 'tra' : bai ? 'gui' : 'uke', m, q.k + i * 0.25, 0.2 + 0.035 * i, -0.3 + 0.15 * i, 0.3, 2.4, 6500, true); }); var t = q.T - 0.56; if (t > 0) ev.push(['gio', 0, t, 0.11, -0.1, 0.25, 0, 0]); hit('tum', 0, q.k, 0.36, 0, 0.1, 0, 0, true); hit('chp', 0, q.k, bai === 2 ? 0.1 : 0.05, 0.3, 0.3, 0, 0, true); }
    });
    /* home */
    var T = at(0), e = F.tong - T, Z = ladder(home, Q.root, 7); hit('bas', low(home), 0, 0.8, 0, 0.05, 0, 1500, true); Z.slice(0, 6).forEach(function (m, i) { ev.push(['gui', m, T + 0.016 * i, 0.42, -0.2 + 0.08 * i, 0.3, 0, 4200]); }); if (bai === 0) strum(home, 0, 0.32, true, 9); if (bai === 2) Z.slice(2).forEach(function (m, i) { ev.push(['tra', m + 12, T + 0.03 + 0.045 * i, 0.2, 0.3 - 0.1 * i, 0.3, 0, 6500]); });
    hit(bai === 2 ? 'tro' : 'tum', bai === 2 ? 45 : 0, 0, 0.6, 0, 0.12, 0, 0, true); hit('chp', 0, 0, 0.07, 0.25, 0.35, 0, 0, true); Q.bell.forEach(function (m, i) { ev.push(['chu', m, T + 0.07 * i + (i ? F.e : 0), 0.26 - 0.05 * i, 0.1 * i, 0.4, 0, 0]); });
    ld.push({ k: 0, n: Math.min(4, Math.max(1, (e - 0.55) / F.e)), m: midi(Q.end), g: 0.95, end: true }); if (bai === 1) pads.push({ k: 0, n: 3, m: ladder(home, 57, 3), g: 1, end: true });
    ev = ev.filter(function (q) { return q[2] < F.tong - 0.05; });
    return { ev: ev, ld: ld, pads: pads, fit: F, bai: bai, bars: bars.map(function (b) { return b.s; }).join(''), pk: pk, Q: Q, tong: F.tong };
  }

  /* ------------------------------------------------------------------ a little work at a time */
  var pipe = null, wake = [];
  function rest() { return new Promise(function (ok) { if (typeof MessageChannel === 'undefined') return setTimeout(ok, 0); if (!pipe) { pipe = new MessageChannel(); pipe.port1.onmessage = function () { var f = wake.shift(); if (f) f(); }; } wake.push(ok); pipe.port2.postMessage(0); }); }
  async function run(it) { var t = Date.now(), s; while (!(s = it.next()).done) if (Date.now() - t > 7) { await rest(); t = Date.now(); } return s.value; }

  /* the lead is one breath-long line: glides, tongued notes, late vibrato, air */
  function* lead(S, sr) {
    var K = { huyt: { h: [1, 0.045, 0.02, 0], air: 0.05, vib: 0.0095, rate: 5.6, gl: 0.03, atk: 0.028, q: 9 }, sao: { h: [1, 0.3, 0.1, 0.035], air: 0.085, vib: 0.0085, rate: 4.9, gl: 0.026, atk: 0.045, q: 5 }, truc: { h: [1, 0.42, 0.2, 0.07], air: 0.11, vib: 0.0125, rate: 5.7, gl: 0.02, atk: 0.022, q: 4 } }[S.Q.lead];
    var at = S.fit.at, n = Math.round(S.tong * sr), x = new Float32Array(n), r = rng(5), i, j, N = [];
    S.ld.sort(function (a, b) { return a.k - b.k; }).forEach(function (q) { var a = at(q.k), b = at(q.k + q.n), L = b - a; if (a < 0) return; if (S.bai === 2 && q.n >= 2 && !q.end) { var g = { 7: 9, 9: 12, 0: 2, 2: 4, 4: 7 }[q.m % 12], gm = q.m + (((g - q.m % 12) % 12) + 12) % 12; N.push({ a: a, b: a + 0.055, m: gm, g: q.g * 0.8 }, { a: a + 0.055, b: b, m: q.m, g: q.g, tie: true }); } else N.push({ a: a, b: b, m: q.m, g: q.g, end: q.end, L: L }); });
    var ph = 0, f = 0, lo = 0, bd = 0, am = 0, lp = 0;
    for (j = 0; j < N.length; j++) {
      var q = N[j], nx = N[j + 1], i0 = Math.round(q.a * sr), i1 = Math.min(n, nx ? Math.round(nx.a * sr) : n), f1 = hz(q.m), pf = f || f1, gap = !N[j - 1] || q.a - N[j - 1].b > 0.05, e1 = q.end ? q.b - 0.25 : q.b - (nx && nx.tie ? 0 : 0.035), ca = 1 - exp(-1 / (K.atk * sr / 2.5)), cr = 1 - exp(-1 / ((q.end ? 0.17 : 0.03) * sr)), cg = 1 - exp(-1 / (K.gl * sr / 3)); if (gap) f = f1 * 0.975;
      var lev = q.g * (1 - clamp((q.m - 72) / 90, -0.1, 0.25));
      for (i = i0; i < i1; i++) {
        var t = (i - i0) / sr, v = smooth(0.16, 0.42, t) * K.vib * sin(TAU * K.rate * t); f += (f1 - f) * cg; var ff = f * (1 + v), on = q.a + t < e1, tg = on ? lev * (1 - 0.1 * smooth(0, 0.5, t) + v * 7) : 0; if (!q.tie && !gap && t < 0.014) tg *= 0.45; am += (tg - am) * (tg > am ? ca : cr);
        ph += TAU * ff / sr; if (ph > TAU) ph -= TAU; var y = sin(ph) + K.h[1] * sin(2 * ph + 0.4) + K.h[2] * sin(3 * ph + 1) + K.h[3] * sin(4 * ph);
        var w = r() * 2 - 1, k = 2 * sin(PI * Math.min(ff, sr / 7) / sr); lo += k * bd; var hi = w - lo - bd / K.q; bd += k * hi; lp += (w - lp) * 0.5; x[i] = am * (y * 0.42 + bd * K.air * 0.9 + (w - lp) * K.air * 0.06 * (1 + 5 * exp(-t * 60)));
        if ((i & 16383) === 0) yield;
      }
    }
    return x;
  }

  /* ------------------------------------------------------------------ loudness (BS.1770, gated) and a look-ahead limiter on the true peak */
  function* lufs(C, sr) {
    function K(x, b, a, y) { var x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (var i = 0; i < x.length; i++) { var v = x[i], o = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; } return y; }
    var h = Math.round(sr * 0.1), m = Math.max(1, Math.floor(C[0].length / h)), z = new Float64Array(m), c, i, j, g = TAU / 2;
    var k1 = Math.tan(g * 1681.974450955533 / sr), q1 = 0.7071752369554196, vh = pow(10, 3.999843853973347 / 20), vb = pow(vh, 0.4996667741545416), a0 = 1 + k1 / q1 + k1 * k1, k2 = Math.tan(g * 38.13547087602444 / sr), q2 = 0.5003270373238773, d0 = 1 + k2 / q2 + k2 * k2;
    for (c = 0; c < 2; c++) { var y = K(C[c], [(vh + vb * k1 / q1 + k1 * k1) / a0, 2 * (k1 * k1 - vh) / a0, (vh - vb * k1 / q1 + k1 * k1) / a0], [2 * (k1 * k1 - 1) / a0, (1 - k1 / q1 + k1 * k1) / a0], new Float32Array(C[c].length)); yield; K(y, [1, -2, 1], [2 * (k2 * k2 - 1) / d0, (1 - k2 / q2 + k2 * k2) / d0], y); yield; for (j = 0; j < m; j++) { var s = 0; for (i = j * h; i < (j + 1) * h; i++) s += y[i] * y[i]; z[j] += s / h; } yield; }
    var B = []; for (j = 0; j + 4 <= m; j++) B.push((z[j] + z[j + 1] + z[j + 2] + z[j + 3]) / 4); if (!B.length) B.push(z[0]); function db(p) { return -0.691 + 10 * Math.log10(p + 1e-15); } function avg(a) { return a.reduce(function (s, v) { return s + v; }, 0) / (a.length || 1); }
    var G = B.filter(function (p) { return db(p) > -70; }), th = db(avg(G)) - 10; return db(avg(G.filter(function (p) { return db(p) > th; })));
  }
  var FIR = [0.25, 0.5, 0.75].map(function (d) { var a = []; for (var k = -5; k <= 6; k++) { var u = k - d, w = 0.5 + 0.5 * Math.cos(PI * u / 6.6); a.push(sin(PI * u) / (PI * u) * w); } var s = a.reduce(function (p, v) { return p + v; }, 0); return a.map(function (v) { return v / s; }); });
  function* limit(C, g, top, sr) {
    var n = C[0].length, H = 32, m = Math.ceil(n / H), need = new Float32Array(m + 1).fill(1), c, i, j, b, k;
    for (c = 0; c < 2; c++) { var x = C[c]; for (b = 0; b < m; b++) { var p = 0, e = Math.min(n, (b + 1) * H); for (i = b * H; i < e; i++) { var a = Math.abs(x[i]); if (a * g > top * 0.55) for (j = 0; j < 3; j++) { var s = 0; for (k = 0; k < 12; k++) s += (x[i + k - 5] || 0) * FIR[j][k]; s = Math.abs(s); if (s > a) a = s; } if (a > p) p = a; } p *= g; if (p > top) need[b] = Math.min(need[b], top / p); if (b % 300 === 0) yield; } }
    var N = new Float32Array(m + 2).fill(1); for (b = 0; b <= m; b++) N[b] = Math.min(need[b], b ? need[b - 1] : 1); var up = 1 - exp(-H / (0.09 * sr)), at = H / (0.003 * sr);
    for (b = m; b >= 0; b--) N[b] = Math.min(N[b], N[b + 1] + at * (1 - N[b]) + 0.02); for (b = 1; b <= m; b++) N[b] = Math.min(N[b], N[b - 1] + (1 - N[b - 1]) * up);
    for (c = 0; c < 2; c++) { var y = C[c]; for (b = 0; b < m; b++) { var g0 = N[b], dg = (N[b + 1] - g0) / H; for (i = 0; i < H && b * H + i < n; i++) y[b * H + i] *= g * (g0 + dg * i); } yield; }
  }

  /* ------------------------------------------------------------------ recording */
  var OAC = root.OfflineAudioContext || root.webkitOfflineAudioContext, GM = { gui: 0.62, uke: 0.55, tra: 0.5, bas: 0.56, chu: 0.42, tum: 0.66, tap: 0.6, lac: 0.6, bup: 0.6, tro: 0.6, pha: 0.5, chp: 0.7, gio: 0.5 };
  function lay(W, x, sr, t, g, pan, wet, len, lp, bend, tail) {  // one note: soft-pedalled by a low-pass, damped at the end, placed left to right (equal power)
    var i0 = Math.round(t * sr), n = W[0].length - i0, rel = len ? len * sr : 1e12, a = (clamp(pan, -1, 1) + 1) * PI / 4, l = Math.cos(a) * g, r = sin(a) * g, kd = exp(-1 / ((tail || 0.045) * sr)), e = 1, b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, p = 0, N = x.length, A = W[0], B = W[1], C = W[2], D = W[3]; if (i0 < 0) return;
    if (lp) { var w = TAU * Math.min(lp, sr * 0.45) / sr, c = Math.cos(w), al = sin(w) / 1.2, a0 = 1 + al; b1 = (1 - c) / a0; b0 = b2 = b1 / 2; a1 = -2 * c / a0; a2 = (1 - al) / a0; }
    for (var i = 0; i < n; i++) { var v; if (bend) { var j = Math.floor(p), fr = p - j; if (j + 1 >= N) break; v = x[j] + (x[j + 1] - x[j]) * fr; var u = i / sr / 0.07; p += u < 1 ? 0.945 + 0.055 * u : 1; } else { if (i >= N) break; v = x[i]; } if (i > rel) { e *= kd; if (e < 0.0005) break; }
      var y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; y *= e; var yl = y * l, yr = y * r; A[i0 + i] += yl; B[i0 + i] += yr; C[i0 + i] += yl * wet; D[i0 + i] += yr * wet; }
  }
  function offline(n, sr) { return new OAC(2, n, sr); }
  async function record(film, bai, sr) {
    var S = compose(film, bai), n = Math.max(1, Math.round(S.tong * sr)), c = offline(n, sr), bank = {}, t0 = Date.now(), i;
    function G(v, to) { var g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    var air = c.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 3800; air.gain.value = 4; air.connect(c.destination); var out = G(0.5, air), dry = G(1, out), wet = G(1);
    function pan(v, to) { if (!c.createStereoPanner) return to; var p = c.createStereoPanner(); p.pan.value = clamp(v, -1, 1); p.connect(to); return p; }
    // a warm room, 1.4 s
    var R = c.createBuffer(2, Math.round(1.5 * sr), sr), rr = rng(77); for (i = 0; i < 2; i++) { var d = R.getChannelData(i), a = noise(d.length, rr), b = new Float32Array(a), s = 0, j; bq(a, 'lp', 5200, 0.6, sr); bq(a, 'hp', 260, 0.7, sr); bq(b, 'lp', 1700, 0.6, sr); bq(b, 'hp', 260, 0.7, sr); for (j = 0; j < d.length; j++) { var t = j / sr; d[j] = (a[j] * exp(-t * 9) + b[j] * exp(-t * 4.9)) * smooth(0.006, 0.03, t) * (1 - smooth(1.1, 1.5, t)); s += d[j] * d[j]; } s = 1 / Math.sqrt(s); for (j = 0; j < d.length; j++) d[j] *= s; await rest(); }
    var cv = c.createConvolver(); cv.normalize = false; cv.buffer = R; wet.connect(cv); cv.connect(G(0.9, out));
    function put(x) { var q = c.createBuffer(1, x.length, sr); q.getChannelData(0).set(x); return q; }
    // notes are laid on the tape here (hundreds of live nodes would be many times slower on a phone); room, strings and the final sum are the offline context's
    var V = 0, W = [0, 1, 2, 3].map(function () { return new Float32Array(n); }), led;
    await run((function* () { for (var q of S.ev) {
      var va = 'lac tap tro tum bup'.indexOf(q[0]) >= 0 ? V++ % 3 : 0, id = q[0] + q[1] + '_' + va; if (!bank[id]) { bank[id] = I[q[0]](sr, q[1], rng(q[1] * 31 + va * 7 + q[0].charCodeAt(0) * 131 + q[0].charCodeAt(1))); yield; }
      lay(W, bank[id], sr, q[2], q[3] * GM[q[0]], q[4], q[5] * 0.8, q[6], q[7], q[0] === 'tra' && q[6] > 3.4 * S.fit.e); yield;
    }
      for (q of S.pads) { var a = Math.max(0, S.fit.at(q.k)), L = Math.min(S.tong, S.fit.at(q.k + q.n)) - a - 0.05; if (L > 0.15) for (var m = 0; m < q.m.length; m++) for (var h = 0; h < 2; h++) { id = 'day' + q.m[m] + h; if (!bank[id]) { bank[id] = I.day(sr, q.m[m], h); yield; } lay(W, bank[id], sr, a, 0.036 * q.g, (h ? 0.55 : -0.55) + 0.1 * (m - 1), 0.45, L, 0, false, q.end ? 0.3 : 0.14); yield; } }
    })());
    [[W[0], W[1], dry], [W[2], W[3], wet]].forEach(function (q) { var b = c.createBuffer(2, n, sr), s = c.createBufferSource(); b.getChannelData(0).set(q[0]); b.getChannelData(1).set(q[1]); s.buffer = b; s.connect(q[2]); s.start(0); });
    var ls = c.createBufferSource(), lg = G({ huyt: 0.3, sao: 0.28, truc: 0.255 }[S.Q.lead]); ls.buffer = put(led = await run(lead(S, sr))); ls.connect(lg); lg.connect(dry); lg.connect(G(0.34, wet)); ls.start(0);
    var t1 = Date.now(), B = await new Promise(function (ok, no) { c.oncomplete = function (e) { ok(e.renderedBuffer); }; var p = c.startRendering(); if (p && p.then) p.then(ok, no); }), t2 = Date.now(), C = [B.getChannelData(0), B.getChannelData(1)], top = pow(10, -2 / 20), goal = -16;
    // the ring-out reaches silence with the last frame
    await run((function* () { for (var h = 0; h < 2; h++) { bq(C[h], 'hp', 32, 0.7, sr); yield; } var fo = Math.min(0.75, S.tong * 0.25) * sr; for (h = 0; h < 2; h++) for (var i = Math.max(0, Math.floor(n - fo)); i < n; i++) C[h][i] *= pow(Math.cos(PI / 2 * clamp((i - (n - 1 - fo)) / fo, 0, 1)), 1.6); for (h = 0; h < 2; h++) for (i = 0; i < 48 && i < n; i++) C[h][i] *= i / 48; })());
    for (i = 0; i < 3; i++) { var l = await run(lufs(C, sr)); if (i && Math.abs(goal - l) < 0.15) break; await run(limit(C, l < -60 ? 1 : pow(10, clamp(goal - l, -30, 30) / 20), top, sr)); }
    if (B.copyToChannel && B.getChannelData(0) !== C[0]) { B.copyToChannel(C[0], 0); B.copyToChannel(C[1], 1); }
    if (Kim.Sound.debug) S.stems = [await run(lufs([W[0], W[1]], sr)), await run(lufs([led, led], sr)) + 20 * Math.log10(lg.gain.value)];
    S.ms = { synth: t1 - t0, mix: t2 - t1, master: Date.now() - t2 }; last = S; return B;
  }
  var last = null, memo = null, chain = Promise.resolve();
  function key(film, bai, sr) { return [bai, sr, film.tong].concat((film.moc || []).map(function (m) { return m.loai + m.di + m.t; })).join(); }
  function render(film, o) {
    o = o || {}; var sr = clamp(Math.round(num(o.rate, 48000)), 8000, 96000), bai = [0, 1, 2].indexOf(+o.bai) < 0 || o.bai == null ? BAI : +o.bai;
    if (!OAC || !film || !(film.tong > 0)) return Promise.reject(new Error(OAC ? 'Kim.Sound.render: no film' : 'no OfflineAudioContext')); var k = key(film, bai, sr); if (memo && memo.k === k) return memo.p;
    var p = chain.then(function () { return record(film, bai, sr); }); chain = p.catch(function () {}); memo = { k: k, p: p }; p.catch(function () { if (memo && memo.p === p) memo = null; }); return p;
  }

  /* ------------------------------------------------------------------ sewing: [function(sr, r), level, how many versions] */
  var S0 = 32000, ONE = {
    kim: [function (sr, r) { var x = buf0(0.13, sr), f = 250 + 50 * r(); mode(x, sr, 0.006, f, 0.55, 0.06, 0, 0.002); mode(x, sr, 0.006, f * 1.72, 0.25, 0.04, 1, 0.002); mix(x, hiss(r, sr, 0.02, 'bp', 2300 + 500 * r(), 1, function (t) { return exp(-t * 230); }), 0.8, 0.005 * sr); mix(x, hiss(r, sr, 0.07, 'bp', 3800, 0.8, function (t) { return sin(PI * clamp(t / 0.07, 0, 1)); }), 0.12, 0.02 * sr); return done(x, sr, 0.001, 0.03, 90); }, 0.42, 4],       // taut linen gives way
    keo: [function (sr, r) { var L = 0.38 + 0.1 * r(), n = Math.round(L * sr), x = noise(n, r), lo = 0, bd = 0, ph = 0, k = 0, i; for (i = 0; i < n; i++) { var u = i / n; if (!(i & 15)) k = 2 * sin(PI * (1500 + 1900 * u) / sr); lo += k * bd; var hi = x[i] - lo - bd * 0.9; bd += k * hi; ph += (190 + 160 * u) / sr; var w = ph - Math.floor(ph); x[i] = bd * (0.45 + 0.9 * exp(-w * 7)) * pow(sin(PI * pow(u, 0.75)), 1.3); } return done(x, sr, 0.01, 0.05, 400); }, 0.18, 3],            // thread runs through the weave
    cat: [function (sr, r) { var x = buf0(0.24, sr); mix(x, hiss(r, sr, 0.075, 'bp', 4600, 1.2, function (t) { return pow(t / 0.075, 1.5) * (0.7 + 0.3 * sin(TAU * 150 * t)); }), 0.5, 0); [2950, 4210, 6130].forEach(function (f, i) { mode(x, sr, 0.075, f * (1 + 0.03 * r()), 0.3 / (1 + i), 0.09, i, 0.0008); }); mix(x, hiss(r, sr, 0.012, 'bp', 2600, 0.7, function (t) { return exp(-t * 380); }), 0.9, 0.075 * sr); return done(x, sr, 0.002, 0.05, 500); }, 0.5, 2],
    tick: [function (sr, r) { var x = buf0(0.07, sr); mode(x, sr, 0, 1250, 0.8, 0.035, 0, 0.001); mode(x, sr, 0, 2390, 0.3, 0.02, 1, 0.001); return done(x, sr, 0.001, 0.02, 300); }, 0.3, 1],
    pop: [function (sr, r) { var x = buf0(0.15, sr), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / sr; ph += TAU * (340 + 320 * smooth(0, 0.06, t)) / sr; x[i] = sin(ph) * (t < 0.1 ? pow(sin(PI * (t + 0.002) / 0.104), 1.4) : 0); } return done(x, sr, 0.002, 0.02, 100); }, 0.125, 1] };
  function own(o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); }

  /* ------------------------------------------------------------------ live: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, master = null, sfx = null, song = null, dead = false, muted = false, wanted = false, started = false, sleep = 0, seen = -1, stuck = 0, foley = {}, voices = 0, lastAt = {}, waiting = [];
  function safe(f) { try { return f(); } catch (e) { if (Kim.Sound && Kim.Sound.debug && root.console) console.warn('Kim.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function live() { return !!ctx && ctx.state === 'running' && !muted && !hidden(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function onState() { if (!ctx) return; if (ctx.state === 'running') { started = true; if (!live()) return; sync(true); var w = waiting, n = clock(); waiting = []; w.forEach(function (q) { if (n - q[2] < 500) one(q[0], q[1]); }); } else { hush(0); if (ctx.state === 'suspended' && started && wanted && !muted && !hidden()) resume(); } }
  function tick() { if (!ctx || ctx.state !== 'running') return; if (ctx.currentTime === seen) { if (++stuck === 5) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; } stuck = 0; seen = ctx.currentTime; }   // iOS: 'running' with a frozen clock
  function onVis() { if (!ctx || !wanted) return; if (hidden()) { hush(0); suspend(); } else if (!muted) { resume(); onState(); } }
  function onTouch() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }
  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; } safe(function () { if (root.navigator && navigator.audioSession) navigator.audioSession.type = 'playback'; });
      try { try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); } master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); sfx = ctx.createGain(); var to = master; try { var l = ctx.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 12; l.attack.value = 0.002; l.release.value = 0.15; var un = ctx.createGain(); un.gain.value = 0.53; l.connect(un); un.connect(master); to = l; } catch (e) {} sfx.connect(to); song = ctx.createGain(); song.gain.value = pow(10, -8 / 20); song.connect(master); }
      catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = null; return false; }
      ctx.onstatechange = onState; if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      setInterval(function () { if (started) { onTouch(); safe(tick); } }, 500); safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  function one(n, o) { safe(function () {
    o = o || {}; var q = ONE[n], t = ctx.currentTime; if (voices > 20 || t - (lastAt[n] || -1) < 0.035) return; lastAt[n] = t; var L = foley[n] = foley[n] || [], i = Math.floor(Math.random() * q[2]); if (!L[i]) { var x = q[0](S0, rng(97 * i + n.charCodeAt(1))), b = ctx.createBuffer(1, x.length, S0); b.getChannelData(0).set(x); L[i] = b; }
    var s = ctx.createBufferSource(), g = ctx.createGain(), all = [s, g], e = g; s.buffer = L[i]; s.playbackRate.value = clamp(num(o.pitch, 1), 0.3, 3) * (0.96 + 0.08 * Math.random()); g.gain.value = q[1] * clamp(num(o.gain, 1), 0, 2) * (0.88 + 0.24 * Math.random()); s.connect(g); if (o.pan && ctx.createStereoPanner) { e = ctx.createStereoPanner(); e.pan.value = clamp(num(o.pan, 0), -1, 1); g.connect(e); all.push(e); } e.connect(sfx); voices++; s.onended = function () { voices--; all.forEach(function (a) { safe(function () { a.disconnect(); }); }); }; s.start(t);
  }); }
  function play(n, o) { if (!own(ONE, n) || !ctx || muted || hidden()) return; if (ctx.state !== 'running') { waiting.push([n, o, clock()]); if (waiting.length > 3) waiting.shift(); return; } one(n, o); }

  /* the film's clock: base + time since. The recording follows it */
  var tape = null, cur = null, going = false, base = 0, since = 0, token = 0, cutAt = 0, later = 0;
  function pos() { return going ? base + (clock() - since) / 1000 : base; }
  function latency() { return clamp(num(ctx.outputLatency, 0) || num(ctx.baseLatency, 0), 0, 0.3); }
  function hush(f) { var c = cur; cur = null; if (!c) return; safe(function () { var t = ctx.currentTime; f = f || 0.012; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + f); c.s.stop(t + f + 0.01); }); }
  function sync(force) {
    clearTimeout(later); if (!going || !tape || !live()) return; var L = latency(), t = ctx.currentTime, p = pos(); if (!force && cur && Math.abs(cur.p + (t - cur.t) - L - p) < 0.06) return;
    if (!force && cutAt && clock() - cutAt < 110) { hush(0.012); later = setTimeout(function () { safe(function () { sync(true); }); }, 120); return; } cutAt = clock(); hush(0.012);
    safe(function () { var o = p + L + 0.02; if (o >= tape.duration - 0.01) return; var s = ctx.createBufferSource(), g = ctx.createGain(), at = t + 0.02 + Math.max(0, -o); o = Math.max(0, o); s.buffer = tape; s.connect(g); g.connect(song); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + (o > 0.05 ? 0.03 : 0.002)); s.onended = function () { safe(function () { s.disconnect(); g.disconnect(); }); if (cur && cur.s === s) cur = null; }; s.start(at, o); cur = { s: s, g: g, t: at, p: o }; });
  }
  function nhac(film, o) { var my = ++token; hush(0.05); tape = null; going = false; base = 0; if (!film) return Promise.resolve(false); return render(film, o).then(function (b) { if (my !== token) return false; tape = b; safe(function () { sync(true); }); return true; }, function (e) { if (Kim.Sound.debug && root.console) console.warn('Kim.Sound', e); return false; }); }

  Kim.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), pieces: P.map(function (p) { return p.ten; }), debug: false, play: play, nhac: nhac, render: render,
    setMuted: function (b) { muted = !!b; if (!ctx) return; clearTimeout(sleep); safe(function () { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(muted ? 0 : 1, t, 0.03); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { hush(0); suspend(); } }, 250); } else if (wanted) { resume(); onState(); } },
    start: function (t) { base = Math.max(0, num(t, pos())); since = clock(); going = true; safe(function () { sync(true); }); },
    seek: function (t) { base = Math.max(0, num(t, 0)); since = clock(); if (going) safe(function () { sync(false); }); },
    stop: function () { base = pos(); going = false; clearTimeout(later); hush(0.04); },
    time: pos, get playing() { return going; }, get ready() { return !!tape; },
    stats: function () { return { state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted, voices: voices, going: going, ready: !!tape, sounding: !!cur, drift: cur && ctx ? cur.p + (ctx.currentTime - cur.t) - latency() - pos() : null, t: pos() }; },
    _compose: compose, _last: function () { return last; }, _I: I, _ONE: ONE
  };
})(typeof window !== 'undefined' ? window : globalThis);
