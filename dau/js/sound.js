/* Để đâu rồi? – Dau.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), heard in a small shop full of wood.
 *   Dau.Sound.unlock()                     inside a tap / click / key handler, as often as you like. A room asked for earlier starts then
 *   Dau.Sound.setMuted(b) .isMuted()
 *   Dau.Sound.play(name [, {gain, pitch, pan, hinh}])   Dau.Sound.names = keo dong khoen tha giay thay khong xep tick pop
 *        keo: the drawer meets its stop 0.58 s after the call; dong: it meets the cabinet after 0.32 s.  tha + {hinh: 'khoa'} sounds like keys, 'giayto' like paper, 'ao' like cloth, 'bat' like china …
 *   Dau.Sound.room(bool)                   almost silence: a wall clock, a caged bird now and then, the street far away
 *   Dau.Sound.duck(ms = 1500; 0 = back now)  .prepare(name)  .session('ambient' | 'playback')  .stats()
 * Output cannot exceed -9.3 dBFS. Buffers stay under 6 MB. No exception leaves this file. Engine shared with ../nuoc/js/sound.js. */
(function (root) {
  'use strict';
  var Dau = root.Dau = root.Dau || {};
  var TAU = Math.PI * 2, PI = Math.PI, exp = Math.exp, sin = Math.sin, pow = Math.pow;

  /* ------------------------------------------------------------------ helpers */
  function rng(seed) {                                   // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function st(n) { return Math.pow(2, n / 12); }
  function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  // In-place biquad. loop=true runs once to warm up, so a periodic input gives a perfectly periodic output.
  function bqInit(type, f, q, sr) {
    f = Math.min(f, sr * 0.47);
    var w = TAU * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b0, b1, b2;
    if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; }
    else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; }
    else { b0 = al; b1 = 0; b2 = -al; }                  // bp, 0 dB peak
    return [b0 / a0, b1 / a0, b2 / a0, -2 * c / a0, (1 - al) / a0, 0, 0, 0, 0];
  }
  function bqRun(x, k, i, n, write) {
    var b0 = k[0], b1 = k[1], b2 = k[2], a1 = k[3], a2 = k[4], x1 = k[5], x2 = k[6], y1 = k[7], y2 = k[8], v, y;
    for (; i < n; i++) { v = x[i]; y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; if (write) x[i] = y; }
    k[5] = x1; k[6] = x2; k[7] = y1; k[8] = y2;
  }
  function bq(x, type, f, q, sr, loop) {
    var k = bqInit(type, f, q, sr), n = x.length;
    if (loop) bqRun(x, k, Math.max(0, n - (sr >> 1)), n, false);
    bqRun(x, k, 0, n, true); return x;
  }
  var CH = 40000;                                        // the same in slices, for the long loops
  function* bqs(x, type, f, q, sr) {
    var k = bqInit(type, f, q, sr), n = x.length;
    bqRun(x, k, Math.max(0, n - (sr >> 1)), n, false);
    for (var i = 0; i < n; i += CH) { bqRun(x, k, i, Math.min(n, i + CH), true); yield; }
    return x;
  }
  function noise(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
  function* noises(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) { x[i] = r() * 2 - 1; if (i % CH === CH - 1) yield; } return x; }
  function mix(d, s, g, at) {
    at = at | 0; var n = Math.min(s.length, d.length - at);
    for (var i = 0; i < n; i++) d[at + i] += s[i] * g;
    return d;
  }
  function mixLoop(d, s, g, at) {
    var N = d.length, j = ((at | 0) % N + N) % N;
    for (var i = 0; i < s.length; i++) { d[j] += s[i] * g; if (++j === N) j = 0; }
  }
  // decaying sine added into d. t60 in seconds, atk = soft attack seconds
  function mode(d, sr, at, f, amp, t60, ph, atk) {
    if (f > sr * 0.45) return;
    var i0 = Math.max(0, Math.round(at * sr)), n = Math.min(d.length - i0, Math.ceil(t60 * sr * 1.1));
    var w = TAU * f / sr, k = Math.pow(0.001, 1 / (t60 * sr)), s = Math.sin(ph || 0), c = Math.cos(ph || 0);
    var cw = Math.cos(w) * k, sw = Math.sin(w) * k, na = Math.max(1, (atk || 0.0006) * sr);
    for (var i = 0; i < n; i++) {
      d[i0 + i] += s * amp * (i < na ? i / na : 1);
      var s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2;
    }
  }
  // enveloped filtered noise burst
  function burst(r, sr, dur, atk, type, f, q, pw) {
    var n = Math.round(dur * sr), x = noise(n, r), na = Math.max(1, atk * sr);
    bq(x, type, f, q, sr);
    for (var i = 0; i < n; i++) x[i] *= Math.min(1, i / na) * Math.pow(1 - i / n, pw || 2);
    return x;
  }
  function peak(x) { var m = 0; for (var i = 0; i < x.length; i++) { var a = x[i] < 0 ? -x[i] : x[i]; if (a > m) m = a; } return m; }
  function rms(x) { var m = 0; for (var i = 0; i < x.length; i++) m += x[i] * x[i]; return Math.sqrt(m / x.length); }
  function scale(x, g) { for (var i = 0; i < x.length; i++) x[i] *= g; return x; }
  // finish a one-shot: remove DC, fade the ends, normalise the peak to 1
  function done(x, sr, fin, fout) {
    bq(x, 'hp', 35, 0.7, sr);
    var a = Math.max(2, Math.round((fin || 0.0008) * sr)), b = Math.round((fout || 0.03) * sr), n = x.length, i;
    for (i = 0; i < a; i++) x[i] *= i / a;
    for (i = 0; i < b; i++) x[n - 1 - i] *= i / b;
    return scale(x, 1 / (peak(x) || 1));
  }
  // finish a loop: remove DC, normalise RMS (both channels together) to 0.1
  function* doneLoop(chs, sr) {
    var s = 0, c;
    for (c = 0; c < chs.length; c++) { yield* bqs(chs[c], 'hp', 40, 0.7, sr); s += Math.pow(rms(chs[c]), 2); yield; }
    var g = 0.1 / Math.sqrt(s / chs.length || 1);
    for (c = 0; c < chs.length; c++) { scale(chs[c], g); yield; }
    return chs;
  }
  function drive(x, k) { var n = Math.tanh(k); for (var i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / n; return x; }
  /* ------------------------------------------------------------------ more helpers */
  function dec(t60, a) { return function (t) { return (a || 1) * exp(-6.9 * t / t60); }; }
  function hump(a, b, x) { return x <= a || x >= b ? 0 : sin(PI * (x - a) / (b - a)); }
  function buf0(sec, sr) { return new Float32Array(Math.round(sec * sr)); }
  function env(x, sr, f) { for (var i = 0; i < x.length; i++) x[i] *= f(i / sr); return x; }
  function tone(x, sr, at, len, fr, am, br) {             // free oscillator: fr(t) Hz, am(t), br = brightness
    var ph = 0, o = Math.round(at * sr), n = Math.min(x.length - o, Math.round(len * sr)), fn = typeof fr === 'function';
    for (var i = 0; i < n; i++) {
      var t = i / sr; ph += TAU * (fn ? fr(t) : fr) / sr; if (i + o < 0) continue;
      var e = am(t) * Math.min(1, i / 50, (n - i) / 90), v = sin(ph);
      if (br) v += br * (0.5 * sin(2 * ph) + 0.33 * sin(3 * ph) + 0.2 * sin(4 * ph) + 0.12 * sin(5 * ph));
      x[i + o] += v * e;
    }
    return x;
  }
  function sweep(x, sr, fr, q) {                          // band-pass whose centre moves
    var lo = 0, bd = 0, f = 0, k = 1 / q;
    for (var i = 0; i < x.length; i++) { if ((i & 15) === 0) f = 2 * sin(PI * Math.min(fr(i / sr), sr / 6.5) / sr); lo += f * bd; var hi = x[i] - lo - k * bd; bd += f * hi; x[i] = bd * k; }
    return x;
  }
  function modes(x, sr, at, f, list, g) { for (var i = 0; i < list.length; i++) mode(x, sr, at, f * list[i][0], list[i][1] * g, list[i][2], i * 1.3, list[i][3] || 0.001); return x; }
  function hiss(r, sr, sec, type, f, q, fn) { var x = noise(Math.round(sec * sr), r); if (typeof f === 'function') sweep(x, sr, f, q); else bq(x, type, f, q, sr); return env(x, sr, fn); }

  /* ------------------------------------------------------------------ recipes: name: [sampleRate, function*(sr, r)]; `yield` = a good moment to give the frame back */
  var S = 32000, LOW = 22050, R = {};
  function lfo(r, n, lo, hi, m) {                         // slow periodic wandering around 1, seamless over a loop
    var a = [], i; for (i = lo; i <= hi; i++) a.push([TAU * i, r() * TAU, r()]); var s = m / Math.sqrt(a.length / 6);
    return function (k) { var v = 0, u = k / n; for (var q = 0; q < a.length; q++) v += sin(a[q][0] * u + a[q][1]) * a[q][2]; return Math.max(0.1, 1 + s * v); };
  }
  function* rush(d, sr, r, type, f, q, g, env) { var x = yield* noises(d.length, r), e = 1; yield* bqs(x, type, f, q, sr); for (var i = 0; i < x.length; i++) { if (i % 64 === 0) e = env(i); d[i] += x[i] * e * g; } yield; }

  /* ---- wood */
  // knuckle-sized knock on a hollow wooden box; soft = contact time in seconds (a longer contact takes the brightness away)
  function tok(x, sr, r, at, f, g, soft, ring) {
    [[1, 1, 0.13], [1.63, 0.75, 0.1], [2.41, 0.6, 0.08], [3.37, 0.42, 0.06], [4.9, 0.25, 0.045], [7.1, 0.13, 0.03]].forEach(function (m, i) {
      var h = f * m[0] * (1 + 0.04 * (r() - 0.5)); mode(x, sr, at, h, g * m[1] / (1 + pow(h * soft, 2)), m[2] * (ring || 1), i * 1.7, 0.0008 + soft * 0.6);
    });
    mix(x, burst(r, sr, 0.008 + 4 * soft, 0.0007 + soft * 0.5, 'bp', clamp(0.9 / soft, 500, 3200), 0.7, 3), 0.5 * g, at * sr);
  }
  // wood dragged over wood. The roughness belongs to the runner, not to time: it is read by position, so it slows down when the drawer does
  function* drag(sr, r, L, vel, size) {
    var n = Math.round(L * sr), e = new Float32Array(n), tx = new Float32Array(4096), i, q = 0, pos = r() * 4000, next = pos + 20, hs = new Float32Array(n);
    for (i = 0; i < 4096; i++) { q += (r() - q) * 0.45; tx[i] = q; }
    for (i = 0; i < n; i++) {
      var w = Math.max(0, vel(i / sr)), p0, a; pos += w * 1500 / sr; p0 = Math.floor(pos); a = tx[p0 & 4095] + (tx[(p0 + 1) & 4095] - tx[p0 & 4095]) * (pos - p0);
      var z = r() * 2 - 1; a = 0.12 + 1.9 * Math.max(0, a - 0.35); e[i] = z * a * pow(w, 0.8); hs[i] = (r() * 2 - 1) * a * pow(w, 1.6);
      if (pos > next) { var h = (2 + 11 * r() * r()) * w; for (var j = 0; j < 9 && i + j < n; j++) e[i + j] += h * (1 - j / 9) * (r() < 0.5 ? -1 : 1); next = pos + 22 + 80 * r(); }      // a fibre, a worn notch
    }
    yield; var y = new Float32Array(n), B = [[150, 3, 0.9], [268, 5, 1], [415, 6, 1], [640, 6, 0.95], [980, 5, 0.75], [1500, 4, 0.3], [2350, 3, 0.12]];
    for (i = 0; i < B.length; i++) { var b = new Float32Array(e); bq(b, 'bp', B[i][0] * size * (1 + 0.08 * (r() - 0.5)), B[i][1], sr); mix(y, b, B[i][2] * Math.sqrt(B[i][1])); yield; }
    bq(hs, 'bp', 2900, 0.6, sr); mix(y, hs, 0.11); bq(y, 'lp', 3600, 0.6, sr); return y;
  }
  function out(size, creak, jerk) { return function* (sr, r) {   // 0 stuck, lets go, runs, slows, meets its stop at 0.58 s
    var x = buf0(0.92, sr), d = yield* drag(sr, r, 0.62, function (t) { return smooth(0.02, 0.15, t) * (1 - 0.88 * smooth(0.3, 0.585, t)) * (1 - smooth(0.585, 0.61, t)) * (1 + 0.22 * sin(TAU * jerk * t + 1) * (1 - smooth(0.1, 0.5, t))); }, size);
    mix(x, d, 0.74); tok(x, sr, r, 0.012, 245 * size, 0.7, 0.0007, 0.6); yield;
    if (creak) { var c = buf0(0.16, sr); tone(c, sr, 0, 0.16, function (t) { return creak * (1 + 0.16 * t / 0.16 + 0.03 * sin(TAU * 23 * t)); }, function (t) { return hump(0, 0.16, t) * (0.7 + 0.3 * sin(TAU * 41 * t)); }, 0.7); bq(c, 'bp', creak * 2.1, 1.2, sr); mix(x, c, 0.3, 0.17 * sr); }
    tok(x, sr, r, 0.58, 172 * size, 1.9, 0.0009, 1.1); tok(x, sr, r, 0.637, 205 * size, 0.45, 0.0009, 0.8); return done(x, sr, 0.001, 0.08);
  }; }
  R.ra1 = [S, out(1, 0, 9)]; R.ra2 = [S, out(1.1, 395, 7)]; R.ra3 = [S, out(0.91, 0, 12)]; R.ra4 = [S, out(1.04, 330, 10)];
  function shut(size, late) { return function* (sr, r) {         // runs home; the air it pushes out brakes it; a soft, deep meeting at 0.32 s
    var x = buf0(0.85, sr), d = yield* drag(sr, r, 0.34, function (t) { return smooth(0, 0.07, t) * (1 - 0.72 * smooth(0.15, 0.31, t)) * (1 - smooth(0.315, 0.336, t)); }, size); mix(x, d, 0.24);
    mix(x, hiss(r, sr, 0.3, 0, function (t) { return 620 - 1200 * t; }, 1.6, function (t) { return pow(hump(0, 0.3, t), 1.5); }), 0.85, 0.16 * sr); yield;
    tok(x, sr, r, 0.32, 118 * size, 1.7, 0.0021, 1.35); tok(x, sr, r, 0.326, 232 * size, 1.1, 0.0016, 0.9); if (late) tok(x, sr, r, 0.32 + late, 150 * size, 0.3, 0.002, 0.8);
    mix(x, hiss(r, sr, 0.2, 'bp', 420, 0.8, function (t) { return smooth(0, 0.012, t) * exp(-22 * t); }), 0.5, 0.322 * sr); return done(x, sr, 0.002, 0.12);
  }; }
  R.vo1 = [S, shut(1, 0.062)]; R.vo2 = [S, shut(1.09, 0)]; R.vo3 = [S, shut(0.92, 0.078)];
  function knock(f, soft, ring) { return function* (sr, r) { var x = buf0(0.3, sr); tok(x, sr, r, 0.001, f, 1, soft, ring); return done(x, sr, 0.0008, 0.06); }; }
  R.go1 = [S, knock(265, 0.0012, 0.9)]; R.go2 = [S, knock(318, 0.0011, 0.8)]; R.go3 = [S, knock(212, 0.0015, 1)];       // loose drawers in their holes
  R.ga = [S, function* (sr, r) { var x = buf0(0.1, sr); modes(x, sr, 0, 1180, [[1, 0.8, 0.045, 0.001], [1.9, 0.35, 0.03, 0.0008], [0.47, 0.5, 0.06, 0.0015], [3.3, 0.12, 0.018, 0.0006]], 1); mix(x, burst(r, sr, 0.005, 0.0006, 'bp', 2700, 0.8, 2), 0.25); return done(x, sr, 0.0008, 0.03); }];     // a fingernail on lacquer
  R.bop = [S, function* (sr, r) { var x = buf0(0.16, sr); tone(x, sr, 0, 0.1, function (t) { return 330 + 300 * smooth(0, 0.06, t); }, function (t) { return pow(hump(-0.004, 0.1, t), 1.4); }, 0.12); modes(x, sr, 0.002, 640, [[1, 0.35, 0.07, 0.0015], [2.3, 0.16, 0.04, 0.001]], 1); return done(x, sr, 0.002, 0.03); }];     // a small wooden stopper

  /* ---- brass: a cast ring rings in its bending modes (1, 2.83, 5.42 …), each split in two because no ring is perfectly round */
  function ring(f, L) { return function* (sr, r) {
    var x = buf0(L, sr); [[1, 0.72, 1], [2.828, 0.8, 0.85], [5.42, 0.34, 0.5], [1.52, 0.2, 0.3]].forEach(function (m, i) { var h = f * m[0]; mode(x, sr, 0, h, 0.84 * m[1], L * 0.8 * m[2], i, 0.0009); mode(x, sr, 0, h * (1.0022 + 0.002 * r()), 0.16 * m[1], L * 0.8 * m[2], i + 2, 0.0009); });
    yield; modes(x, sr, 0, 560, [[1, 0.3, 0.05, 0.001], [2.2, 0.2, 0.03, 0.001]], 1); mix(x, burst(r, sr, 0.005, 0.0006, 'bp', 3400, 0.8, 2), 0.16); return done(x, sr, 0.0007, 0.12);
  }; }
  R.kh1 = [S, ring(1870, 0.62)]; R.kh2 = [S, ring(2140, 0.55)]; R.kh3 = [S, ring(1655, 0.7)]; R.kh4 = [S, ring(2390, 0.5)];

  /* ---- paper, and things laid on a wooden drawer bottom */
  function paper(L, rub, n) { return function* (sr, r) {          // crackle (sheets snap in tiny clicks that ring in the sheet) over a soft rub
    var x = buf0(L + 0.05, sr), i; for (i = 0; i < n; i++) { var t = L * (0.03 + 0.9 * pow(r(), 1.3)), f = 1500 * pow(3.6, r()), g = 0.16 + 0.84 * pow(r(), 3); modes(x, sr, t, f, [[1, 1, 0.011, 0.0008], [1.7, 0.5, 0.007, 0.0006]], g * 0.5 * hump(-0.25 * L, 1.1 * L, t)); if (i % 20 === 19) yield; }
    var q = lfo(r, Math.round(L * sr), 3, 26, 0.5); mix(x, hiss(r, sr, L, 0, function (t) { return 1500 + 1500 * hump(0, L, t); }, 0.8, function (t) { return hump(0, L, t) * q(t * sr); }), rub); bq(x, 'lp', 6000, 0.6, sr); bq(x, 'lp', 7500, 0.6, sr); return done(x, sr, 0.004, 0.06);
  }; }
  R.gy1 = [S, paper(0.34, 0.6, 60)]; R.gy2 = [S, paper(0.28, 0.8, 42)]; R.gy3 = [S, paper(0.4, 0.5, 74)];
  function thud(list, soft, board) { return function* (sr, r) { var x = buf0(0.34, sr); tok(x, sr, r, 0.001, board, 0.8, soft, 0.75); if (list.length) modes(x, sr, 0.001, 1, list, 1); return done(x, sr, 0.001, 0.08); }; }
  R.da1 = [S, thud([[720, 0.4, 0.05], [1650, 0.2, 0.03]], 0.0011, 238)]; R.da2 = [S, thud([[930, 0.35, 0.045], [2100, 0.14, 0.025]], 0.001, 275)]; R.da3 = [S, thud([[560, 0.45, 0.06], [1320, 0.2, 0.035]], 0.0014, 205)];
  R.vai = [S, function* (sr, r) { var x = buf0(0.36, sr); mix(x, hiss(r, sr, 0.32, 0, function (t) { return 950 - 1700 * t; }, 0.7, function (t) { return smooth(0, 0.03, t) * exp(-13 * t); }), 1); bq(x, 'lp', 2600, 0.6, sr); bq(x, 'lp', 4200, 0.6, sr); tok(x, sr, r, 0.02, 165, 0.35, 0.005, 0.7); return done(x, sr, 0.004, 0.08); }];       // folded cloth
  R.sanh = [S, thud([[1420, 0.55, 0.19, 0.0012], [1431, 0.3, 0.17, 0.0012], [3380, 0.28, 0.1], [5650, 0.1, 0.05]], 0.0012, 240)];          // china, glass
  R.chia = [S, function* (sr, r) { var x = buf0(0.5, sr), i; for (i = 0; i < 11; i++) { var t = 0.002 + 0.19 * pow(i / 11, 1.2) + 0.012 * r(), f = 2300 * pow(2.1, r()), g = (i ? 0.25 + 0.55 * r() : 1) * (1 - t * 2.4); modes(x, sr, t, f, [[1, 0.5, 0.13, 0.0008], [1.47, 0.35, 0.09, 0.0008], [2.2, 0.14, 0.05, 0.0006]], g); } yield; tok(x, sr, r, 0.002, 250, 0.35, 0.001, 0.6); return done(x, sr, 0.0008, 0.15); }];       // a bunch of keys

  /* ---- bronze and woodblock */
  function bowl(f, L) { return function* (sr, r) {                // struck with a felted stick: every mode is a slowly beating pair
    var x = buf0(L, sr), a = [[1, 1, 1.1, 1.6], [2.76, 0.42, 0.62, 2.3], [5.18, 0.13, 0.32, 3.1], [8.1, 0.035, 0.15, 4]], i;
    for (i = 0; i < a.length; i++) { mode(x, sr, 0, f * a[i][0], 0.8 * a[i][1], L * a[i][2], i, 0.006); mode(x, sr, 0, f * a[i][0] + a[i][3], 0.2 * a[i][1], L * a[i][2] * 0.95, i + 1, 0.006); yield; }
    mix(x, burst(r, sr, 0.03, 0.004, 'bp', 700, 0.8, 2.5), 0.1); return done(x, sr, 0.003, 0.5);
  }; }
  R.ch1 = [LOW, bowl(440, 2.9)]; R.ch2 = [LOW, bowl(659.26, 2.5)];
  R.mo = [S, function* (sr, r) { var x = buf0(0.26, sr); modes(x, sr, 0, 880, [[1, 1, 0.11, 0.0016], [1.51, 0.3, 0.06, 0.0012], [2.63, 0.2, 0.035, 0.001], [0.5, 0.18, 0.09, 0.002]], 1); mix(x, burst(r, sr, 0.008, 0.001, 'bp', 1900, 0.8, 2), 0.2); return done(x, sr, 0.001, 0.05); }];

  /* ---- the room */
  function clockwork(f, k) { return function* (sr, r) {           // pallet, then the wheel dropping onto it, in a wooden case
    var x = buf0(0.24, sr); modes(x, sr, 0.001, f, [[1, 0.5, 0.03, 0.0008], [1.62, 0.35, 0.022, 0.0008], [0.27, 0.5, 0.09, 0.002], [0.41, 0.35, 0.07, 0.0015]], 0.6); modes(x, sr, 0.017, f * k, [[1, 0.6, 0.035, 0.0008], [1.55, 0.35, 0.025, 0.0008], [0.24, 0.7, 0.11, 0.002], [0.37, 0.4, 0.08, 0.0015]], 1); return done(x, sr, 0.001, 0.06);
  }; }
  R.ti = [S, clockwork(1750, 1.06)]; R.ta = [S, clockwork(1480, 0.97)];
  function song(seed, n) { return function* (sr, r) {              // a small caged bird: thin whistles, each a quick curve of pitch
    r = rng(seed); var x = buf0(0.3 + n * 0.2, sr), t = 0.03, i, last = 3300; for (i = 0; i < n; i++) {
      var L = 0.06 + 0.1 * r(), a = clamp(last * (0.8 + 0.42 * r()), 2500, 4700), b = a * (0.78 + 0.5 * r()), tr = r() < 0.3 ? 28 + 14 * r() : 0, g = (0.5 + 0.5 * r()) * hump(-0.35, 1.2, i / n); last = b;
      (function (L, a, b, tr, g) { tone(x, sr, t, L, function (u) { u /= L; return a + (b - a) * u + 420 * hump(0, 1, u); }, function (u) { return g * hump(0, L, u) * (tr ? 0.55 + 0.45 * sin(TAU * tr * u) : 1); }, 0.04); })(L, a, b, tr, g); t += L + 0.02 + 0.09 * r() * r(); yield;
    } return done(x, sr, 0.003, 0.05);
  }; }
  R.ch_a = [S, song(5, 7)]; R.ch_b = [S, song(23, 4)]; R.ch_c = [S, song(61, 9)];
  R.pho = [LOW, function* (sr, r) { var d = buf0(11.3, sr); yield* rush(d, sr, r, 'bp', 210, 0.6, 1, lfo(r, d.length, 1, 9, 0.3)); yield* rush(d, sr, r, 'bp', 620, 0.6, 0.3, lfo(r, d.length, 1, 14, 0.4)); return yield* doneLoop([d], sr); }];       // the town behind two walls
  R.xe = [LOW, function* (sr, r) {                                 // a motorbike passes at the end of the lane
    var x = buf0(6, sr), ph = 0, i, e = 0, w = 1; for (i = 0; i < x.length; i++) { var t = i / sr; if (i % 400 === 0) w += (r() - 0.5) * 0.03 - (w - 1) * 0.1; if (i % 64 === 0) e = pow(hump(0, 6, t), 2.4); ph += 74 * w * (1 - 0.09 * smooth(2.4, 3.7, t)) / sr; var p = ph % 1; x[i] = (exp(-9 * p) * (0.8 + 0.4 * r()) - 0.11) * e; if (i % CH === 0) yield; }
    bq(x, 'bp', 260, 0.7, sr); bq(x, 'lp', 800, 0.6, sr); return done(x, sr, 0.05, 0.3);
  }];

  /* ------------------------------------------------------------------ one-shots: s(recipe, at, gain, rate, pan, wet, {lp, dur, fade}). Every call is put together anew */
  function v(r, d) { return 1 + (r() * 2 - 1) * d; }
  var used = {};
  function pick(r, a) { var k = a[0], i = Math.floor(r() * a.length) % a.length; if (used[k] === i) i = (i + 1 + Math.floor(r() * (a.length - 1))) % a.length; used[k] = i; return a[i]; }      // never the same twice running
  var KH = ['kh1', 'kh2', 'kh3', 'kh4'], GO = ['go1', 'go2', 'go3'], DA = ['da1', 'da2', 'da3'], GY = ['gy1', 'gy2', 'gy3'];
  // a ring let go: it swings back against its plate, faster and softer each time
  function swing(s, r, at, g, n, pan, rate) { var k = pick(r, KH), dt = 0.13 + 0.05 * r(); rate = (rate || 1) * v(r, 0.025); for (var i = 0; i < n; i++) { s(k, at, g, rate * v(r, 0.004), pan, 0.12, { lp: 3600 + 6500 * g }); at += dt; dt *= 0.72 + 0.12 * r(); g *= 0.5 + 0.18 * r(); } }
  var HINH = { khoa: 'chia', keo: 'chia', bua: 'kim', tuavit: 'kim', dao: 'kim', kim: 'kim', nhan: 'chia', dongho: 'kim', giayto: 'giay', ho: 'giay', sach: 'giay', anh: 'giay', tien: 'giay', thuoc: 'giay', ao: 'vai', mu: 'vai', tui: 'vai', bong: 'vai', day: 'vai', giay: 'vai', o: 'vai', bat: 'sanh', ly: 'sanh', chai: 'sanh', kinh: 'sanh', binh: 'sanh' };
  var ONE = {
    keo: function (s, r) { var k = v(r, 0.045), at = 0.58 / k; s(pick(r, ['ra1', 'ra2', 'ra3', 'ra4']), 0, 0.8 * v(r, 0.08), k, 0, 0.16, { lp: 4200 + 2600 * r() }); swing(s, r, at + 0.012, 0.11 * v(r, 0.3), 3, 0.06); if (r() < 0.5) s(pick(r, DA), at + 0.04 + 0.03 * r(), 0.13 * r(), v(r, 0.1), -0.08, 0.1); },
    dong: function (s, r) { var k = v(r, 0.045), at = 0.32 / k; s(pick(r, ['vo1', 'vo2', 'vo3']), 0, 0.85 * v(r, 0.07), k, 0, 0.2, { lp: 2900 + 1500 * r() }); swing(s, r, at + 0.016, 0.1 * v(r, 0.3), 3, 0.06); },
    khoen: function (s, r) { swing(s, r, 0, 0.62 * v(r, 0.12), 4 + Math.floor(2 * r()), (r() - 0.5) * 0.24); },
    tha: function (s, r, q) {
      var h = typeof q.hinh === 'string' && Object.prototype.hasOwnProperty.call(HINH, q.hinh) ? HINH[q.hinh] : '', d = 0.055 + 0.035 * r(), p = (r() - 0.5) * 0.16;
      if (h === 'giay') { s(pick(r, GY), 0, 0.17, v(r, 0.07), p, 0.08); s('vai', 0.14, 0.26, v(r, 0.1), p, 0.12); s(pick(r, DA), 0.16, 0.16, 0.8 * v(r, 0.06), p, 0.12, { lp: 1500 }); return; }
      if (h === 'vai') { s('vai', 0, 0.45, 0.9 * v(r, 0.1), p, 0.14); s('vai', d + 0.06, 0.15, 1.15 * v(r, 0.1), p, 0.12); return; }
      if (h === 'chia') { s('chia', 0, 0.3, v(r, 0.07), p, 0.14, { lp: 6500 }); s(pick(r, DA), 0.004, 0.3, v(r, 0.07), p, 0.14); return; }
      if (h === 'sanh') { s('sanh', 0, 0.62, v(r, 0.07), p, 0.16); s('sanh', d, 0.2, 1.01 * v(r, 0.01), p, 0.16, { lp: 3500 }); return; }
      if (h === 'kim') { s(pick(r, DA), 0, 0.65, 0.95 * v(r, 0.07), p, 0.14); s(pick(r, KH), 0.002, 0.12, 0.8 * v(r, 0.1), p, 0.12, { lp: 5000, dur: 0.1, fade: [0.001, 0.12] }); s(pick(r, DA), d, 0.28, v(r, 0.07), p, 0.14); return; }
      var k = v(r, 0.08), a = pick(r, DA); s(a, 0, 0.75, k, p, 0.15, { lp: 4500 }); s(a, d, 0.3 * v(r, 0.3), k * 1.04, p, 0.15, { lp: 2800 }); if (r() < 0.6) s(pick(r, DA), d * 1.55, 0.11, k * 1.07, p, 0.12, { lp: 2400 }); s('vai', 0, 0.16, v(r, 0.1), p, 0.1);
    },
    giay: function (s, r) { var p = (r() - 0.5) * 0.2; s(pick(r, GY), 0, 0.62, v(r, 0.09), p, 0.08); s(pick(r, DA), 0.33 + 0.04 * r(), 0.24, 1.1 * v(r, 0.08), p, 0.12, { lp: 1700 }); s('vai', 0.31, 0.3, 1.3 * v(r, 0.08), p, 0.08); },      // laid on, smoothed down with a thumb
    thay: function (s, r) {                                 // two taps on the block, two bowls, one tap as an afterthought. Tones of A: A E (F#) B
      var z = pick(r, [0, 1, 2]), q = v(r, 0.03), h = function () { return v(r, 0.08); }; s('mo', 0, 0.34 * h(), st(0), -0.14, 0.2); s('mo', 0.15 * q, 0.42 * h(), st(z === 1 ? 2 : -5), 0.02, 0.2);
      s('ch1', 0.31 * q, 0.6 * h(), 1, -0.12, 0.25); s('ch2', 0.64 * q, 0.44 * h(), st([0, 2, 7][z]), 0.16, 0.28); s('mo', 0.97 * q, 0.14 * h(), st([-5, 7, 0][z]), 0.1, 0.3); if (z === 2) s('ch2', 0.97 * q, 0.14, st(-5), 0.1, 0.3);
    },
    khong: function (s, r) {                                // the whole cabinet shrugs: loose drawers in their holes, duller and duller
      var t = 0, n = 7 + Math.floor(3 * r()), i; for (i = 0; i < n; i++) { var u = i / n; s(pick(r, GO), t, (0.62 - 0.4 * u) * v(r, 0.25), 0.92 * v(r, 0.14), (r() - 0.5) * 0.7, 0.16, { lp: 2600 - 1100 * u }); t += 0.05 + 0.045 * r() + 0.02 * u; }
      s('go3', t + 0.07, 0.4, 0.82 * v(r, 0.05), 0, 0.2, { lp: 900 }); for (i = 0; i < 3; i++) s(pick(r, KH), 0.05 + 0.3 * r(), 0.035, 0.9 * v(r, 0.05), (r() - 0.5) * 0.8, 0.1, { lp: 3000 });
    },
    xep: function (s, r) { var n = 5 + Math.floor(3 * r()), d = r() < 0.5 ? -1 : 1, i; for (i = 0; i < n; i++) swing(s, r, i * (0.062 + 0.03 * r()), (0.34 - 0.02 * i) * v(r, 0.25), 3, d * (0.55 - 1.1 * i / (n - 1)), 0.94 + 0.12 * r()); for (i = 0; i < 3; i++) s(pick(r, GO), 0.07 * i + 0.04 * r(), 0.1, 1.2 * v(r, 0.1), d * (0.4 - 0.4 * i), 0.12, { lp: 1400 }); },
    tick: function (s, r) { s('ga', 0, 0.7 * v(r, 0.12), v(r, 0.07), (r() - 0.5) * 0.1, 0.06, { lp: 5000 + 3000 * r() }); },
    pop: function (s, r) { s('bop', 0, 0.7 * v(r, 0.1), v(r, 0.09), (r() - 0.5) * 0.1, 0.1); }
  };

  /* ------------------------------------------------------------------ gains (dB), written by dev/sound-render.js … trim write */
  var TRIM = /*TRIM*/{"o_keo":-0.4,"o_dong":-3.3,"o_khoen":-14.1,"o_tha":-4,"o_giay":-10.3,"o_thay":-10.9,"o_khong":-9.4,"o_xep":-10.4,"o_tick":-4.1,"o_pop":-16.4,"room":-19.3}/*END*/;
  var CAP = 5.4e6, KEEP = { ga: 1, bop: 1 };
  var WARM = ['ga', 'bop', 'ra1', 'kh1', 'kh2', 'kh3', 'kh4', 'vo1', 'da1', 'da2', 'da3', 'mo', 'ch1', 'ch2', 'vai'].concat(GO, ['ti', 'ta', 'pho']), tk;
  for (tk in R) if (WARM.indexOf(tk) < 0) WARM.push(tk);

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */

  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var cnt = { sfx: 0, phong: 0 }, loops = {};

    /* graph: sounds + the quiet shop (duck) + wooden room -> limiter -> soft clip (-9.3) -> master (mute) -> out */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function shaper(knee, top, to) { var s = ctx.createWaveShaper(), c = new Float32Array(4097), i; for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); c[i] = (u < 0 ? -1 : 1) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } s.curve = c; s.connect(to); return s; }
    function filt(type, f, q, to, db) { var n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (db) n.gain.value = db; n.connect(to); return n; }
    var master = gain(1, ctx.destination), clip = shaper(0.23, 0.34, master);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var felt = filt('highpass', 48, 0.6, lim);
    var sfx = gain(1, felt), under = gain(1, felt), bed = gain(1, under), wetS = gain(1), wetU = gain(1), revOn = false;

    function reverb() {                                  // a narrow shop lined with wood: close, dark, gone in a third of a second; one convolver for all
      if (revOn) return; revOn = true;
      var sr = ctx.sampleRate, n = Math.round(0.6 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), y, i, s = 0; bq(x, 'lp', 3800, 0.6, sr); bq(x, 'hp', 200, 0.7, sr); y = new Float32Array(x); bq(y, 'lp', 1100, 0.6, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] = (x[i] * exp(-t * 24) + y[i] * 0.9 * exp(-t * 14)) * smooth(0.003, 0.02, t) * (1 - smooth(0.4, 0.6, t)); }
        [[0.0061, 0.5], [0.0097, -0.42], [0.0148, 0.36], [0.0213, 0.28], [0.0307, -0.2]].forEach(function (q, k) { var p = Math.round((q[0] + c * 0.0011 * (k % 3 + 1)) * sr); for (var j = 0; j < 6; j++) x[p + j] += q[1] * [0.2, 0.6, 0.8, 0.6, 0.3, 0.1][j]; });
        for (i = 0; i < n; i++) s += x[i] * x[i]; s = 0.8 / Math.sqrt(s); for (i = 0; i < n; i++) d[i] = x[i] * s;
      }
      bytes += n * 8; peakBytes = Math.max(peakBytes, bytes); var v = ctx.createConvolver(); v.normalize = false; v.buffer = b; wetS.connect(v); wetU.connect(v); v.connect(felt);
    }

    function own(o, k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); }
    function has(n) { return own(bufs, n); }
    function start(name) { var q = R[name], seed = 0x7e7; for (var i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0; return { name: name, sr: q[0], it: q[1](q[0], rng(seed)) }; }
    function store(j, x) {
      var b = ctx.createBuffer(1, (x = Array.isArray(x) ? x[0] : x).length, j.sr), size = x.length * 4; b.getChannelData(0).set(x);
      while (bytes + size > CAP) { var o = null, k; for (k in bufs) if (!bufs[k].n && !KEEP[k] && !pends.some(function (p) { return p.names.indexOf(k) >= 0; }) && (!o || bufs[k].used < bufs[o].used)) o = k; if (!o) break; bytes -= bufs[o].size; delete bufs[o]; }
      bytes += size; peakBytes = Math.max(peakBytes, bytes); bufs[j.name] = { b: b, size: size, n: 0, used: ++useN };
    }
    function buf(name) {
      if (has(name)) return bufs[name];
      var j = job && job.name === name ? job : start(name), s; if (job === j) job = null;
      do { s = j.it.next(); } while (!s.done); store(j, s.value); return bufs[name];
    }
    function want(name) { if (has(name)) return true; if (!(job && job.name === name) && queue.indexOf(name) < 0) queue.push(name); return false; }
    function first(N) { N.slice().reverse().forEach(function (n) { if (has(n) || job && job.name === n) return; var i = queue.indexOf(n); if (i >= 0) queue.splice(i, 1); queue.unshift(n); }); }
    function slice(ms) {
      var t0 = Date.now(), s;
      do {
        if (!job) { while (queue.length && has(queue[0])) queue.shift(); if (!queue.length) break; job = start(queue.shift()); }
        s = job.it.next(); if (s.done) { var j = job; job = null; store(j, s.value); }
      } while (Date.now() - t0 < ms);
      if (pends.length) { var P = pends.filter(function (p) { return p.names.every(has); }); pends = pends.filter(function (p) { return P.indexOf(p) < 0; }); P.forEach(function (p) { p.go(); }); }
      return !!job || queue.length > 0;
    }

    /* ---- one voice */
    var LOOPED = { pho: 1 };
    var MAX = { sfx: 64, phong: 12 };
    function voice(name, t, o) {                          // o: k kind, g, rate, pan, wet, lp, to, wetTo, at (attack), dur, rel
      var k = o.k; if (cnt[k] >= MAX[k]) return null;
      var B0 = buf(name), s = ctx.createBufferSource(), g = gain(1), nodes = [s, g], out = g, G = num(o.g, 1); B0.n++; B0.used = ++useN;
      t = Math.max(t, ctx.currentTime); s.buffer = B0.b; s.playbackRate.value = o.rate || 1;
      if (o.lp) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; s.connect(f); f.connect(g); nodes.push(f); } else s.connect(g);
      if (o.pan && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = clamp(o.pan, -1, 1); g.connect(out); nodes.push(out); }
      out.connect(o.to); if (o.wet && o.wetTo) { reverb(); var w = gain(o.wet, o.wetTo); out.connect(w); nodes.push(w); }
      if (o.dur) { var a = o.at || 0.01, e = t + o.dur, rl = o.rel || 0.1, q = Math.max(t + a, e - rl); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(G, t + a); g.gain.setValueAtTime(G, q); g.gain.linearRampToValueAtTime(0, q + rl); s.stopAt = q + rl + 0.03; } else g.gain.value = G;
      cnt[k]++;
      s.onended = function () { s.onended = null; cnt[k]--; B0.n--; for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} } };
      if (LOOPED[name] && o.dur) { s.loop = true; s.start(t, r() * B0.b.duration); } else s.start(t); if (s.stopAt) s.stop(s.stopAt); return { s: s, g: g, t: t };
    }

    /* ---- one-shots: first a list, then the buffers, then the clock */
    function lay(fn, g, q) { var L = []; fn(function (name, at, gn, rate, pan, wet, o) { L.push([name, at, gn * g, rate || 1, pan || 0, wet || 0, o || {}]); }, r, q || {}); return L; }
    function spill(L, t, p, rate, kind, to, wetTo, stretch) { L.forEach(function (q) { var o = q[6], w = { k: kind, to: to, wetTo: wetTo, g: q[2], rate: q[3] * rate, pan: clamp(q[4] + p, -1, 1), wet: q[5], lp: o.lp }; if (o.dur) { w.dur = o.dur; w.at = o.fade[0]; w.rel = o.fade[1]; } voice(q[0], t + (stretch ? stretch(q[1]) : q[1]), w); }); }
    function names(L) { var o = {}; L.forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); }
    var lastAt = {}, pends = [];
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    self.play = function (name, o) {
      if (!own(ONE, name)) return false; o = o || {}; var asked = ctx.currentTime, t = num(o.at, asked); var ago = t - (lastAt[name] === undefined ? -9 : lastAt[name]), soft = name === 'tick' ? 1 : 0.55 + 0.45 * clamp(ago / 1.2, 0, 1); if (ago < 0.04) return true; lastAt[name] = t;      // the same sound again and again gets softer
      if (name === 'thay') self.duck(2200, 0.5);
      var L = lay(ONE[name], db('o_' + name) * clamp(num(o.gain, 1), 0, 1.6) * soft, o), N = names(L);
      function go() { if (ctx.currentTime - asked < 0.6) spill(L, t + Math.max(0, ctx.currentTime - asked), clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3), 'sfx', sfx, wetS); }
      if (opt.sync || N.every(has)) go(); else { pends.push({ names: N, go: go }); first(N); } return true;
    };
    self.pending = function () { return pends.length > 0; };

    /* ---- long loops: start when first heard, end when silent */
    function loop(key, src, level, cut, tc, rate, to, pan, type, q, wet) {
      var L = loops[key], now = ctx.currentTime; if (level < 0.0008) level = 0;
      if (!L) {
        if (!level || !(opt.sync || want(src))) return; var nn = [], e = opt.sync ? buf(src) : bufs[src], s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0), p = g; if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); nn.push(p); } p.connect(to); if (wet) { reverb(); var ws = gain(wet, wetU); p.connect(ws); nn.push(ws); } e.n++; e.used = ++useN;
        s.buffer = e.b; s.loop = true; s.playbackRate.value = rate || 1; f.type = type || 'lowpass'; f.Q.value = q || 0.4; f.frequency.value = cut; s.connect(f); f.connect(g); s.start(now, r() * e.b.duration); g.gain.setValueAtTime(0, now); L = loops[key] = { s: s, f: f, g: g, v: 0, c: cut, off: 0, e: e, nn: nn, rate: rate || 1 };
      }
      if (Math.abs(level - L.v) > 0.01 * Math.max(level, L.v) + 1e-5) { L.g.gain.setTargetAtTime(level, now, tc); L.v = level; }
      if (Math.abs(cut - L.c) > 0.02 * L.c) { L.f.frequency.setTargetAtTime(cut, now, tc); L.c = cut; }
      if (level) L.off = 0; else if (!L.off) L.off = now + 7 * tc;
      else if (now > L.off) { delete loops[key]; L.s.onended = function () { L.e.n--; try { L.s.disconnect(); L.f.disconnect(); L.g.disconnect(); L.nn.forEach(function (n) { n.disconnect(); }); } catch (e) {} }; L.s.stop(now + 0.02); }
    }


    /* ---- the room: one soft loop (twice, apart), and single events a little ahead of time */
    var room = false, rg = gain(0, bed), rw = gain(0, wetU), side = 0, evC = 0, evB = 0, evX = 0, offAt = 0, swayAt = 0;
    self.room = function (b) {
      b = b === true; if (b === room) return; room = b; var t = ctx.currentTime, g = b ? db('room') : 0;
      [rg, rw].forEach(function (n) { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(g, t, b ? 0.7 : 0.25); }); offAt = b ? 0 : t + 1.5; if (b) { evC = t + 0.5; evB = t + 5 + 6 * r(); evX = t + 14 + 20 * r(); }
    };
    function E(name, t, g, rate, pan, wet, lp) { if (opt.sync || want(name)) voice(name, t, { k: 'phong', to: rg, wetTo: rw, g: g, rate: rate, pan: pan, wet: wet, lp: lp }); }
    function quietly(t) {
      var on = room || t < offAt ? 1 : 0, A = 0.6; loop('pL', 'pho', 0.25 * on, 700, 0.5, 1, rg, -0.6); loop('pR', 'pho', 0.22 * on, 700, 0.5, 0.89, rg, 0.6); if (!room) return;
      if (t > swayAt) { swayAt = t + 2 + 3 * r(); for (var j in loops) loops[j].s.playbackRate.setTargetAtTime(loops[j].rate * v(r, 0.08), t, 1); }      // the loop never comes round at the same speed
      if (evC < t - 0.1) evC = t + 1 - (t - evC) % 1;       // after a pause the clock falls in with its own beat again
      while (evC < t + A) { side ^= 1; E(side ? 'ti' : 'ta', Math.max(t, evC + 0.004 * (r() - 0.5)), 0.4 * v(r, 0.13), v(r, 0.012), -0.34, 0.16, 4200); evC += side ? 1.012 : 0.988; }
      if (evB < t - 2) evB = t + 2; if (evB < t + A) { var n = 1 + Math.floor(2.3 * r()), k = evB, q = v(r, 0.06); while (n--) { E(pick(r, ['ch_a', 'ch_b', 'ch_c']), k, 0.17 * v(r, 0.25), q * v(r, 0.02), 0.5, 0.35, 5200); k += 1.9 + 1.5 * r(); } evB = k + 9 + 24 * r() * (0.5 + r()); }
      if (evX < t - 2) evX = t + 5; if (evX < t + A) { var w = (r() < 0.5 ? -1 : 1) * 0.5; E('xe', evX, 0.2 * v(r, 0.3), 0.85 + 0.4 * r(), w, 0.1, 650); evX += 24 + 45 * r(); }
    }

    /* ---- public */
    self.pump = function () { if (room || Object.keys(loops).length) quietly(ctx.currentTime); };
    self.duck = function (ms, to) { var t = ctx.currentTime; [under, wetU].forEach(function (g) { var p = g.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.35), t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); }); };
    function sw(g, b, now) { var p = g.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); }
    self.mute = function (b, now) { sw(master, b, now); };
    self.prepare = function (n) { if (own(ONE, n)) first(names(lay(ONE[n], 1))); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx, phong: cnt.phong, loops: Object.keys(loops).length, buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), room: room }; };
  }

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, watch = 0, waiting = [], W = { room: false, ses: 'ambient' }, seen = -1, stuck = 0;
  function safe(f) { try { return f(); } catch (e) { if (Dau.Sound && Dau.Sound.debug && root.console) console.warn('Dau.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }   // also from iOS 'interrupted'; refused: the next touch or the watchdog tries again
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function apply() { safe(function () { eng.room(W.room); }); }
  function onState() {
    if (!ctx) return;
    if (ctx.state === 'running') { started = true; if (hidden() || muted) return; apply(); startTimers(); var n = clock(), w = waiting; waiting = []; w.forEach(function (q) { if (n - q[2] < 600) now(q[0], q[1]); }); }
    else { stopTimers(); if (ctx.state === 'suspended' && started && wanted && !muted && !hidden()) resume(); }
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    if (ctx.currentTime === seen) { if (++stuck === 12) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; }   // iOS: 'running' with a frozen clock
    stuck = 0; seen = ctx.currentTime; safe(eng.pump);
  }
  function startTimers() { if (!timer) { timer = setInterval(tick, 180); tick(); } if (!warmTimer) warmTimer = setTimeout(warmStep, 30); }
  function stopTimers() { clearInterval(timer); timer = 0; clearTimeout(warmTimer); warmTimer = 0; }
  function warmStep() { var more = false, hot = false; safe(function () { hot = eng.pending(); more = eng.slice(hot ? 9 : 4); }); warmTimer = setTimeout(warmStep, hot && more ? 0 : more ? 24 : 300); }
  function poke() { if (ctx && ctx.state === 'running' && !muted && !hidden()) { safe(eng.pump); if (safe(eng.pending)) { clearTimeout(warmTimer); warmTimer = setTimeout(warmStep, 0); } } }
  function now(a, o) { safe(function () { eng.play(a, o); }); poke(); }
  function ask(a, o) { if (!eng || muted || hidden()) return; if (ctx.state !== 'running') { waiting.push([a, o, clock()]); if (waiting.length > 4) waiting.shift(); return; } now(a, o); }
  function onVis() { if (!ctx || !wanted) return; if (hidden()) { stopTimers(); suspend(); } else if (!muted) { resume(); onState(); } }
  function onTouch() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }
  function session() { safe(function () { if (root.navigator && navigator.audioSession) navigator.audioSession.type = W.ses; }); }
  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; }
      session();
      try { try { ctx = new AC({ latencyHint: 'balanced' }); } catch (e) { ctx = new AC(); } eng = new Engine(ctx, {}); eng.warm(); eng.mute(muted, true); }
      catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      watch = setInterval(function () { if (started) onTouch(); }, 4000);                       // after a phone call nobody touches the screen, but the clock runs on
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  Dau.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), debug: false,
    setMuted: function (b) {
      muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); });
      if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); }
    },
    play: function (n, o) { ask(n, o); },
    room: function (b) { W.room = !!b; if (eng && ctx.state === 'running' && !muted) { safe(function () { eng.room(W.room); }); poke(); } },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    prepare: function (n) { if (eng) safe(function () { eng.prepare(n); }); },
    session: function (t) { W.ses = t === 'playback' ? 'playback' : 'ambient'; if (ctx) session(); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _ONE: ONE, _TRIM: TRIM
  };
})(typeof window !== 'undefined' ? window : globalThis);

