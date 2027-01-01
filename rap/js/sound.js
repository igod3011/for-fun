/* Rạp thử – Rap.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), heard through a 1930s optical track (90 Hz..5 kHz, a little wow, a little crackle).
 *   Rap.Sound.unlock()                     inside a tap / click / key handler, as often as you like. Whatever was asked before (crowd, projector, music) starts then
 *   Rap.Sound.setMuted(b) .isMuted()
 *   Rap.Sound.play(name [, {gain, pitch, pan, size, open}])   Rap.Sound.names = cuoi cuoito oh ngap ho xi dung cua votay votayto dech iris page tick pop sua but chuong
 *        size 0..1 = how many people (cuoi oh ngap ho xi dung votay); open: false = the iris closes, true = it opens
 *   Rap.Sound.crowd({n, mood})             living bed; n 0..1 = share of people still there, mood 0..1. May be called every frame; crowd({n: 0}) or crowd(null) = empty hall
 *   Rap.Sound.projector(bool)
 *   Rap.Sound.music('mo' | 'phim' | 'ket' | true | false)     mo = fanfare 5 s, phim = quiet underscore without end, ket = ending 8 s; true = mo, then phim. 'phim' asked during 'mo' waits for its last note
 *   Rap.Sound.beat()                       null or {bpm, beat}: fractional beat of the music now, so that heads can bounce with it
 *   Rap.Sound.duck(ms = 1500; 0 = back now)  .prepare(name)  .session('ambient' | 'playback')  .stats()
 * Output cannot exceed -9.3 dBFS. Buffers stay under 10 MB. No exception leaves this file. Engine shared with ../com/js/sound.js. */
(function (root) {
  'use strict';
  var Rap = root.Rap = root.Rap || {};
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
  var S = 32000, B = 24000, LOW = 22050, R = {};
  // a throat: pulses through three vowel formants. f0(t) Hz, am(t), F(t) -> [f1, f2, f3], air = breath
  function throat(x, sr, r, at, len, f0, am, F, air) {
    var o = Math.round(at * sr), n = Math.min(x.length - o, Math.round(len * sr)), ph = 0, i, k, y = new Float32Array(n), lp = 0;
    for (i = 0; i < n; i++) { var t = i / sr; ph += f0(t) / sr; if (ph >= 1) ph -= 1; var g = ph < 0.6 ? sin(PI * ph / 0.6) * sin(PI * ph / 0.6) : 0; lp += (g - lp) * 0.5; y[i] = (g - lp) * 3 + (r() - 0.5) * 0.4 * air; }
    [1, 0.75, 0.35].forEach(function (a, q) { var z = new Float32Array(y); sweep(z, sr, function (t) { return F(t)[q]; }, [5, 8, 9][q]); for (k = 0; k < n; k++) x[o + k] += z[k] * a * am(k / sr) * Math.min(1, k / 60, (n - k) / 120); });
    return x;
  }
  function wood(f, k) { return function* (sr, r) { var x = buf0(0.2, sr); modes(x, sr, 0, f, [[1, 1, 0.09, 0.002], [1.58, 0.7, 0.065, 0.002], [2.72, 0.4, 0.04, 0.0015], [4.4, 0.16, 0.025, 0.001]], 1); mix(x, burst(r, sr, 0.02, 0.0015, 'bp', f * 5, 0.8, 3), k); return done(x, sr, 0.0015, 0.04); }; }
  function jit(r, d) { return 1 + (r() * 2 - 1) * d; }

  /* ---- people. A laugh: one breath cut into syllables, highest on the second, running out of air */
  function laugh(f, per, n, F, air, hh, gasp) {
    return function* (sr, r) {
      var at = [], am = [], p0 = [], t = 0.03, i, len; for (i = 0; i < n; i++) { at.push(t); t += per * (1 + 0.035 * i) * jit(r, 0.1); am.push((i ? 1 : 0.6) * pow(1 - i / (n + 1.2), 0.8) * jit(r, 0.15)); p0.push(f * (i ? 1.22 - 0.42 * (i - 1) / n : 1.02) * jit(r, 0.035)); } at.push(t); len = t + 0.05;
      var x = buf0(len + (gasp ? 0.42 : 0), sr), k = 0, on = 0.55 * per, W = at.map(function () { return 0.94 + 0.12 * r(); });
      function syl(t) { while (k < n - 1 && t >= at[k + 1]) k++; if (t < at[k]) k = 0; return t - at[k]; }
      throat(x, sr, r, 0, len, function (t) { var u = syl(t); return p0[k] * (1 + 0.07 * hump(-0.02, on, u) - 0.9 * Math.max(0, u - 0.03) * 0.8); }, function (t) { var u = syl(t); return am[k] * smooth(0, 0.022, u) * (1 - smooth(on * 0.6, on * 1.25, u)); }, function () { return [F[0] * W[k], F[1] * (2 - W[k]), F[2]]; }, air); yield;
      for (i = 0; i < n; i++) { var h = burst(r, sr, 0.075, 0.03, 'bp', F[1] * 1.05, 1.1, 1.2); mix(x, h, 0.4 * hh * am[i], Math.max(0, at[i] - 0.042) * sr); }
      if (gasp) mix(x, hiss(r, sr, 0.36, 0, function (t) { return 900 + 1900 * t; }, 2, function (t) { return pow(hump(0, 0.36, t), 1.4); }), 0.3 * gasp, (len + 0.02) * sr);
      return done(x, sr, 0.004, 0.05);
    };
  }
  R.ha1 = [LOW, laugh(148, 0.205, 7, [690, 1120, 2450], 0.5, 0.7, 0.35)];     // belly: ha ha ha
  R.ha2 = [LOW, laugh(282, 0.178, 7, [840, 1420, 2850], 0.45, 0.55, 0.3)];    // a lady in row two
  R.ha3 = [LOW, laugh(385, 0.135, 8, [430, 2150, 3050], 0.35, 0.3, 0)];       // the boy: hi hi hi
  R.ha4 = [LOW, laugh(118, 0.23, 5, [500, 880, 2350], 0.4, 0.5, 0)];          // ho ho, through a moustache
  R.ha5 = [LOW, laugh(205, 0.19, 4, [560, 1750, 2550], 0.6, 0.6, 0)];         // a short he he
  R.ha6 = [LOW, laugh(330, 0.16, 4, [640, 1250, 2800], 0.9, 0.7, 0)];         // mostly breath
  function gasp1(f, F) { return function* (sr, r) {                            // hhh – ô!
    var x = buf0(0.95, sr); mix(x, hiss(r, sr, 0.3, 0, function (t) { return 800 + 3000 * t; }, 1.6, function (t) { return pow(t / 0.3, 1.5) * (1 - smooth(0.25, 0.3, t)); }), 0.24);
    throat(x, sr, r, 0.27, 0.64, function (t) { return f * (1 + 0.34 * hump(-0.06, 0.34, t) - 0.3 * t); }, function (t) { return smooth(0, 0.04, t) * (1 - smooth(0.12, 0.6, t)); }, function (t) { return [F[0] - 120 * t, F[1] - 250 * t, 2600]; }, 0.45); return done(x, sr, 0.01, 0.08);
  }; }
  R.oh1 = [LOW, gasp1(152, [520, 900])]; R.oh2 = [LOW, gasp1(268, [600, 1050])];
  function yawn(f, L) { return function* (sr, r) {                             // air in, the jaw drops, aaa – oaa – uu, and a smack of the lips
    var x = buf0(0.75 + L + 0.42, sr); mix(x, hiss(r, sr, 0.72, 0, function (t) { return 600 + 1300 * t; }, 1.5, function (t) { return 0.11 * pow(hump(0, 0.74, t), 1.3); }), 1); yield;
    throat(x, sr, r, 0.66, L, function (t) { var u = t / L; return f * (0.86 + 0.5 * hump(-0.12, 0.75, u) - 0.34 * smooth(0.45, 1, u)) * (1 + 0.012 * sin(TAU * 4.6 * t)); }, function (t) { var u = t / L; return pow(smooth(0, 0.25, u), 0.8) * (1 - 0.9 * smooth(0.45, 1, u)); }, function (t) { var u = t / L, o = hump(-0.1, 0.95, u); return [380 + 430 * o, 820 + 560 * o, 2500]; }, 0.5); yield;
    [0, 0.13].forEach(function (d) { var b = buf0(0.07, sr); tone(b, sr, 0, 0.06, function (t) { return 380 + 7000 * t; }, dec(0.05, 1)); mix(b, burst(r, sr, 0.02, 0.002, 'bp', 1500, 1.2, 2), 0.5); mix(x, b, 0.16, (0.66 + L + 0.1 + d) * sr); }); return done(x, sr, 0.01, 0.05);
  }; }
  R.ng1 = [LOW, yawn(158, 1.25)]; R.ng2 = [LOW, yawn(262, 1.0)];
  function cough(f, F) { return function* (sr, r) {
    var x = buf0(0.72, sr); [[0, 1], [0.3, 0.72]].forEach(function (q) { throat(x, sr, r, q[0] + 0.012, 0.2, function (t) { return f * (1.25 - 1.6 * t) * jit(r, 0.05); }, function (t) { return 0.8 * q[1] * smooth(0, 0.012, t) * exp(-15 * t); }, function () { return F; }, 5); mix(x, burst(r, sr, 0.16, 0.003, 'bp', F[1] * 1.1, 0.8, 3), 0.55 * q[1], q[0] * sr); });
    return done(x, sr, 0.002, 0.05);
  }; }
  R.ho1 = [LOW, cough(128, [560, 1180, 2400])]; R.ho2 = [LOW, cough(215, [680, 1500, 2800])];
  R.dai = [LOW, function* (sr, r) { var x = hiss(r, sr, 1.0, 0, function (t) { return 1250 - 620 * t; }, 1.1, function (t) { return smooth(0, 0.12, t) * exp(-3.4 * t); }); throat(x, sr, r, 0.05, 0.6, function (t) { return 150 - 50 * t; }, function (t) { return 0.22 * smooth(0, 0.1, t) * (1 - smooth(0.2, 0.6, t)); }, function () { return [480, 950, 2400]; }, 0.3); return done(x, sr, 0.01, 0.15); }];   // a long sigh
  // whispering and mumbling, several rows away: no word can be made out
  R.ram = [LOW, function* (sr, r) {
    var d = buf0(6.3, sr), i, f = [112, 131, 176, 208, 236, 124]; for (i = 0; i < 6; i++) { var at = r() * 2; while (at < 6) {
      var n = 3 + Math.floor(r() * 5), sy = [], t = 0, k = 0, j; for (j = 0; j < n; j++) { sy.push([t, 0.5 + 0.5 * r(), [330 + 380 * r(), 850 + 900 * r(), 2450], jit(r, 0.1)]); t += 0.12 + 0.13 * r(); } var x = buf0(t + 0.05, sr), nx = function (u) { while (k < n - 1 && u >= sy[k + 1][0]) k++; if (u < sy[k][0]) k = 0; return sy[k]; };
      throat(x, sr, r, 0, t, function (u) { return f[i] * nx(u)[3] * (1.08 - 0.16 * u / t); }, function (u) { var q = nx(u); return q[1] * smooth(0, 0.035, u - q[0]) * (1 - 0.7 * smooth(0.07, 0.16, u - q[0])); }, function (u) { return nx(u)[2]; }, 0.9); mixLoop(d, x, 0.5 + 0.5 * r(), at * sr); at += t + 0.15 + 1.1 * r() * r(); yield; } }
    yield* bqs(d, 'lp', 1500, 0.6, sr); return yield* doneLoop([d], sr);
  }];
  R.tho = [LOW, function* (sr, r) {                       // a hundred noses: five groups, each breathing at its own pace
    var N = Math.round(8.1 * sr), d = new Float32Array(N), q = [[2, 520, 0], [3, 760, 0.4], [3, 1050, 0.75], [2, 1350, 0.55], [4, 640, 0.2]], i, j; for (j = 0; j < 5; j++) { var x = yield* noises(N, r); yield* bqs(x, 'bp', q[j][1], 0.9, sr); for (i = 0; i < N; i++) { var u = i / N * q[j][0] + q[j][2]; u -= Math.floor(u); x[i] *= 0.25 + (u < 0.4 ? 0.75 * hump(0, 0.4, u) : u > 0.48 ? hump(0.48, 1, u) : 0); } mix(d, x, 1); yield; }
    var b = yield* noises(N, r); yield* bqs(b, 'lp', 260, 0.6, sr); mix(d, b, 0.5); return yield* doneLoop([d], sr);
  }];

  /* ---- hands clapping */
  function clap1(r, sr) { var f = 850 + 1150 * r() * r(), x = burst(r, sr, 0.05, 0.0012, 'bp', f, 1.1, 5), y = burst(r, sr, 0.014, 0.0008, 'bp', 2300 + 900 * r(), 0.9, 3); mix(x, y, 0.45); return x; }
  function claps(sec, n, p0, p1) { return function* (sr, r) { var d = buf0(sec, sr), C = [], i; for (i = 0; i < 26; i++) C.push(clap1(r, sr)); yield; for (i = 0; i < n; i++) { var m = Math.round(sec / (p0 + (p1 - p0) * r())), p = sec / m, o = r() * p, g = 0.35 + 0.65 * r() * r(), c = Math.floor(r() * 26); for (var j = 0; j < m; j++) mixLoop(d, C[r() < 0.7 ? c : Math.floor(r() * 26)], g * jit(r, 0.25), (o + j * p + (r() - 0.5) * 0.03) * sr); if (i % 6 === 5) yield; } return yield* doneLoop([d], sr); }; }
  R.vt1 = [B, claps(3.1, 9, 0.24, 0.34)]; R.vt2 = [B, claps(3.7, 46, 0.19, 0.3)];
  R.huyt = [LOW, function* (sr, r) { var x = buf0(0.9, sr); tone(x, sr, 0, 0.3, function (t) { return 1500 + 1000 * smooth(0, 0.26, t); }, function (t) { return 0.8 * smooth(0, 0.04, t) * (1 - smooth(0.24, 0.3, t)); }); tone(x, sr, 0.36, 0.46, function (t) { return 1600 + 1100 * hump(-0.05, 0.3, t) - 1300 * t * t; }, function (t) { return smooth(0, 0.05, t) * (1 - smooth(0.2, 0.46, t)); }); var h = noise(x.length, r); bq(h, 'bp', 2100, 2, sr); for (var i = 0; i < x.length; i++) x[i] *= 1 + 0.5 * h[i]; return done(x, sr, 0.01, 0.06); }];   // two fingers
  R.hoan = [LOW, function* (sr, r) { var x = buf0(1.5, sr), f = [205, 262, 330, 180]; for (var i = 0; i < 4; i++) { (function (f, o) { throat(x, sr, r, o, 1.1, function (t) { return f * (1 + 0.3 * hump(-0.1, 0.8, t)) * (1 + 0.01 * sin(TAU * 5.5 * t + f)); }, function (t) { return smooth(0, 0.1, t) * (1 - smooth(0.5, 1.1, t)); }, function (t) { return [620 + 120 * t, 1000 + 250 * t, 2600]; }, 0.5); })(f[i], 0.09 * i); yield; } return done(x, sr, 0.01, 0.1); }];   // hoan hô, all vowels

  /* ---- things in the hall */
  R.sot = [LOW, function* (sr, r) { var n = Math.round(0.6 * sr), x = noise(n, r), g = 0, e = 0, i; for (i = 0; i < n; i++) { if (i % 330 === 0) g = pow(r(), 1.5); e += (g - e) * 0.012; x[i] *= e * pow(hump(0, 0.6, i / sr), 0.8); } bq(x, 'bp', 1500, 0.6, sr); return done(x, sr, 0.02, 0.08); }];   // a coat against plush
  R.nhai = [LOW, function* (sr, r) { var x = buf0(0.85, sr), i, j; for (j = 0; j < 3; j++) for (i = 0; i < 15; i++) { var t = 0.02 + j * 0.27 + 0.1 * pow(r(), 1.4); mix(x, burst(r, sr, 0.008, 0.0008, 'bp', 1000 + 1700 * r(), 1.3, 2), (0.3 + 0.7 * r()) * (1 - 0.25 * j), t * sr); } return done(x, sr, 0.004, 0.05); }];   // popcorn
  R.giay = [LOW, function* (sr, r) { var x = buf0(0.8, sr), i; for (i = 0; i < 60; i++) { var t = 0.74 * r(); mix(x, burst(r, sr, 0.006, 0.0006, 'bp', 1900 + 1900 * r(), 1.5, 2), r() * r() * (0.5 + 0.5 * sin(t * 11)), t * sr); } return done(x, sr, 0.004, 0.06); }];   // a paper bag
  R.ket = [LOW, function* (sr, r) { var x = buf0(0.34, sr), ph = 0, n = x.length; for (var i = 0; i < n; i++) { var t = i / sr; ph += (58 + 70 * hump(0, 0.36, t) + 8 * r()) / sr; if (ph >= 1) { ph -= 1; x[i] = hump(-0.02, 0.33, t) * (0.6 + 0.4 * r()); } } var y = new Float32Array(x), z = new Float32Array(x); bq(x, 'bp', 620, 7, sr); bq(y, 'bp', 1150, 8, sr); bq(z, 'bp', 1900, 8, sr); mix(x, y, 0.8); mix(x, z, 0.5); return done(x, sr, 0.01, 0.05); }];   // an old hinge
  R.lat = [LOW, function* (sr, r) { var x = buf0(0.42, sr); [[0, 1], [0.1, 0.42], [0.165, 0.2], [0.205, 0.1]].forEach(function (q) { modes(x, sr, q[0], 172, [[1, 1, 0.1, 0.003], [1.63, 0.8, 0.08, 0.002], [2.9, 0.5, 0.05, 0.002], [5.1, 0.25, 0.03, 0.001]], q[1]); mix(x, burst(r, sr, 0.03, 0.0015, 'bp', 1000, 0.7, 3), 0.7 * q[1], q[0] * sr); }); return done(x, sr, 0.002, 0.06); }];   // the seat flips up
  R.buoc = [LOW, function* (sr, r) { var x = buf0(0.2, sr); tone(x, sr, 0, 0.11, function (t) { return 105 + 70 * exp(-50 * t); }, dec(0.1, 0.8)); mix(x, burst(r, sr, 0.05, 0.005, 'bp', 620, 0.7, 2.5), 0.9); mix(x, burst(r, sr, 0.03, 0.004, 'bp', 1500, 0.8, 2), 0.3, 0.06 * sr); return done(x, sr, 0.003, 0.04); }];   // a shoe on carpet
  R.sam = [LOW, function* (sr, r) { var x = buf0(0.75, sr); tone(x, sr, 0, 0.3, function (t) { return 74 + 60 * exp(-35 * t); }, dec(0.28, 1)); modes(x, sr, 0, 138, [[1, 0.9, 0.24, 0.002], [1.52, 0.7, 0.2, 0.002], [2.35, 0.6, 0.15, 0.002], [3.8, 0.4, 0.09, 0.001]], 1); mix(x, burst(r, sr, 0.09, 0.0015, 'bp', 760, 0.6, 3), 1.3); for (var i = 0; i < 7; i++) mix(x, burst(r, sr, 0.014, 0.001, 'bp', 1900 + 300 * r(), 2, 2), 0.3 * pow(0.72, i), (0.07 + 0.042 * i) * sr); return done(x, sr, 0.0015, 0.12); }];   // door, then the handle rattles
  R.vut = [LOW, function* (sr, r) { var x = hiss(r, sr, 0.34, 0, function (t) { return 380 + 1900 * t; }, 1, function (t) { return pow(t / 0.34, 2) * (1 - smooth(0.29, 0.34, t)); }); return done(x, sr, 0.01, 0.02); }];
  R.de = [S, function* (sr, r) { var x = buf0(0.34, sr); [0, 0.052, 0.104, 0.156, 0.208].forEach(function (o, i) { tone(x, sr, o, 0.036, 3350 + 30 * i, function (t) { return (0.55 + 0.11 * i) * pow(hump(0, 0.036, t), 0.7); }); tone(x, sr, o, 0.036, 3470, function (t) { return 0.35 * hump(0, 0.036, t); }); }); return done(x, sr, 0.003, 0.03); }];
  R.gio = [LOW, function* (sr, r) { var x = hiss(r, sr, 2.9, 0, function (t) { return 430 + 260 * sin(TAU * 0.5 * t) + 180 * hump(0.6, 2.4, t); }, 3.2, function (t) { return pow(hump(0, 2.9, t), 1.2); }); return done(x, sr, 0.1, 0.3); }];   // nobody here but the wind
  R.lan = [LOW, function* (sr, r) { var x = buf0(1.9, sr), i, j; for (j = 0; j < 6; j++) for (i = 0; i < 12; i++) { var t = 0.02 + j * 0.3 + 0.17 * r(); mix(x, burst(r, sr, 0.012, 0.002, 'bp', 1300 + 1500 * r(), 1, 2), r() * hump(-0.3, 2, t), t * sr); } return done(x, sr, 0.01, 0.2); }];   // and a ball of straw
  R.chuo = [LOW, function* (sr, r) { var x = buf0(2.1, sr), i; for (i = 0; i < 17; i++) { modes(x, sr, 0.068 * i + 0.006 * r(), 1108, [[1, 0.7, 0.5, 0.002], [1.007, 0.35, 0.45, 0.002], [2.11, 0.42, 0.28, 0.0015], [2.83, 0.25, 0.18, 0.001]], jit(r, 0.12) * smooth(-2, 3, i)); mix(x, burst(r, sr, 0.008, 0.001, 'bp', 2400, 1, 2), 0.25, 0.068 * i * sr); yield; } return done(x, sr, 0.002, 0.3); }];   // the bell in the foyer
  R.trang = [S, function* (sr, r) { var x = hiss(r, sr, 0.3, 0, function (t) { return 1000 + 3000 * t; }, 0.8, function (t) { return hump(0, 0.3, t) * (0.8 + 0.2 * sin(TAU * 37 * t)); }); return done(x, sr, 0.006, 0.05); }];
  R.bop = [S, function* (sr, r) { var x = buf0(0.13, sr); tone(x, sr, 0, 0.09, function (t) { return 340 + 620 * smooth(0, 0.07, t); }, function (t) { return hump(-0.01, 0.09, t); }, 0.15); return done(x, sr, 0.003, 0.02); }];
  R.dua = [S, wood(880, 0.25)];
  function scrape(sec, f, q, rough, w) { return function* (sr, r) { var n = Math.round(sec * sr), x = noise(n, r), g = 0, e = 0, i; for (i = 0; i < n; i++) { if (i % rough === 0) g = 0.35 + 0.65 * r(); e += (g - e) * 0.06; x[i] *= e * pow(hump(-0.01, sec, i / sr), 0.7); } sweep(x, sr, function (t) { return f * (1 + w * sin(PI * t / sec)); }, q); var b = new Float32Array(x); bq(b, 'bp', 700, 1, sr); mix(x, b, 0.6); return done(x, sr, 0.004, 0.03); }; }
  R.chi = [S, scrape(0.15, 2100, 1.3, 90, 0.35)]; R.tay = [S, scrape(0.16, 850, 1.1, 260, 0.3)];       // pencil on paper, rubber on paper
  R.phu = [LOW, function* (sr, r) { var x = hiss(r, sr, 0.34, 0, function (t) { return 1700 - 1500 * t; }, 0.8, function (t) { return smooth(0, 0.04, t) * exp(-10 * t); }); return done(x, sr, 0.008, 0.06); }];   // blow the crumbs away

  /* ---- the machine: 24 frames a second, claw and shutter, and the scratches of the sound track */
  R.may = [LOW, function* (sr, r) {
    var sec = 4, N = sec * sr, d = new Float32Array(N), C = [], i, j; for (i = 0; i < 6; i++) { var c = buf0(0.03, sr); modes(c, sr, 0, 690 * jit(r, 0.05), [[1, 0.8, 0.02, 0.001], [1.73, 0.6, 0.016, 0.001], [3.1, 0.3, 0.01, 0.0008]], 1); mix(c, burst(r, sr, 0.014, 0.001, 'bp', 1700, 0.8, 2), 0.9); C.push(c); }
    for (i = 0; i < 96; i++) { var g = 0.8 + 0.2 * sin(TAU * i / 32) + 0.2 * (r() - 0.5); mixLoop(d, C[i % 6], g, i / 24 * sr); mixLoop(d, C[(i + 3) % 6], 0.42 * g, (i / 24 + 0.0178) * sr); if (i % 24 === 23) yield; }
    var x = yield* noises(N, r); yield* bqs(x, 'bp', 900, 0.5, sr); for (i = 0; i < N; i++) { var p = i / sr * 24; p -= Math.floor(p); d[i] += x[i] * 0.16 * (0.4 + 0.6 * p * p) + 0.02 * sin(TAU * 96 * i / sr) + 0.016 * sin(TAU * 192 * i / sr); } yield; yield* bqs(d, 'lp', 3000, 0.6, sr); return yield* doneLoop([d], sr);
  }];
  R.xuoc = [LOW, function* (sr, r) { var N = Math.round(6.7 * sr), d = yield* noises(N, r), i; scale(d, 0.05); for (i = 0; i < 60; i++) mixLoop(d, burst(r, sr, 0.002 + 0.005 * r(), 0.0005, 'bp', 700 + 2200 * r(), 0.8, 2), 0.1 + 0.16 * r(), r() * N); yield; return yield* doneLoop([d], sr); }];

  /* ---- the band */
  function reed(f, len, tilt, form, o) {                  // blown tones, harmonic by harmonic. ev = how much of the even partials, wah = the mute opens
    return function* (sr, r) {
      var N = Math.round(len * sr), x = new Float32Array(N), nz = noise(N, r), m = Math.min(18, Math.floor(6000 / f)), am = [], n, i, ph = 0, w = 0; bq(nz, 'bp', o.nf, 0.7, sr); yield;
      for (n = 1; n <= m; n++) { am[n] = (n % 2 ? 1 : o.ev) / pow(n, tilt); var b = o.base; form.forEach(function (q) { b += q[2] * exp(-pow((f * n - q[0]) / q[1], 2)); }); am[n] *= b; }
      for (i = 0; i < N; i++) {
        var t = i / sr, vb = smooth(0.25, 0.7, t) * sin(TAU * o.vr * t), br = 1 + o.va * vb, a = smooth(0, o.atk, t) * br * (o.sus + (1 - o.sus) * exp(-7 * t)), v = 0, open = o.open + (1 - o.open) * smooth(0, o.wah || 0.09, t); if (!(i & 63)) w += (r() - 0.5 - w * 0.05) * 0.02;
        ph += TAU * f * (1 - o.scoop * exp(-t * 32) + o.vp * vb + 0.0016 * w) / sr; if (ph > TAU) ph -= TAU;
        for (n = 1; n <= m; n++) v += am[n] * (n > 2 ? open * br : 1) * sin(n * ph + n * n * 0.7); x[i] = a * (v + nz[i] * o.air); if (i % 4000 === 3999) yield;
      }
      return done(x, sr, 0.004, 0.15);
    };
  }
  var CL = { nf: 1800, ev: 0.16, base: 1, atk: 0.035, sus: 0.86, vr: 5.2, va: 0.06, vp: 0.004, scoop: 0.018, open: 0.55, air: 0.05 }, TP = { nf: 2400, ev: 1, base: 0.22, atk: 0.022, sus: 0.8, vr: 5.6, va: 0.08, vp: 0.006, scoop: 0.02, open: 0.25, wah: 0.14, air: 0.04 };
  R.cl1 = [B, reed(277.18, 1.5, 0.95, [[900, 500, 0.3]], CL)]; R.cl2 = [B, reed(493.88, 1.5, 1.25, [[1500, 600, 0.3]], CL)];     // C#4, B4
  R.tr1 = [B, reed(392, 1.4, 0.5, [[1450, 520, 1], [2500, 500, 0.45]], TP)]; R.tr2 = [B, reed(622.25, 1.4, 0.6, [[1550, 560, 1], [2600, 500, 0.4]], TP)];   // G4, D#5 with a cup mute
  R.tu = [LOW, reed(77.78, 1.1, 0.55, [[250, 170, 1.3], [520, 200, 0.5]], { nf: 400, ev: 1, base: 0.3, atk: 0.03, sus: 0.6, vr: 5, va: 0, vp: 0, scoop: 0.03, open: 0.5, air: 0.1 })];      // D#2
  function piano(f, t) { return function* (sr, r) {       // upright, two strings a hair apart
    var x = buf0(t + 0.05, sr), n, m = Math.min(13, Math.floor(6000 / f)); for (n = 1; n <= m; n++) { var F = f * n * Math.sqrt(1 + 0.0005 * n * n), a = (1 / pow(n, 0.95)) * (0.25 + Math.abs(sin(PI * n / 7.6))), d = t * 1.5 / (1 + 0.32 * n); mode(x, sr, 0, F * 1.0009, a, d, n, 0.002); mode(x, sr, 0, F * 0.9989, a * 0.7, d * 0.8, n + 1, 0.002); if (n % 4 === 0) yield; }
    mix(x, burst(r, sr, 0.022, 0.001, 'bp', 1100, 0.8, 3), 0.5); mode(x, sr, 0, 185, 0.3, 0.07, 0, 0.002); return done(x, sr, 0.0015, 0.2);
  }; }
  R.pi1 = [LOW, piano(116.54, 1.3)]; R.pi2 = [B, piano(329.63, 1.15)]; R.pi3 = [B, piano(783.99, 0.9)];   // Bb2, E4, G5
  R.xoa = [S, function* (sr, r) { var x = hiss(r, sr, 0.5, 0, function (t) { return 1900 + 1100 * sin(PI * t / 0.5); }, 0.7, function (t) { return pow(hump(0, 0.5, t), 1.4) * (0.86 + 0.14 * sin(TAU * 21 * t)); }); return done(x, sr, 0.01, 0.05); }];   // brush drawn
  R.quet = [S, function* (sr, r) { var x = hiss(r, sr, 0.24, 'bp', 2400, 0.55, function (t) { return smooth(0, 0.005, t) * exp(-26 * t) + 0.16 * smooth(0.01, 0.04, t) * exp(-12 * t); }); modes(x, sr, 0.002, 215, [[1, 0.2, 0.1, 0.003], [1.6, 0.12, 0.08, 0.003]], 1); return done(x, sr, 0.0015, 0.04); }];   // brush tap
  R.cham = [S, function* (sr, r) { var x = hiss(r, sr, 0.75, 'bp', 3300, 0.5, function (t) { return smooth(0, 0.003, t) * exp(-7 * t); }), i; for (i = 0; i < 14; i++) mode(x, sr, 0, 620 + 3300 * r(), 0.1, 0.7, i, 0.002); return done(x, sr, 0.0015, 0.15); }];   // cymbal
  R.ren = [LOW, function* (sr, r) { var x = buf0(1.0, sr); for (var i = 0; i < 26; i++) mix(x, burst(r, sr, 0.06, 0.002, 'bp', 1500 + 300 * r(), 0.6, 2.5), (0.25 + 0.75 * pow(i / 25, 1.6)) * jit(r, 0.15), 0.036 * i * sr); return done(x, sr, 0.005, 0.03); }];   // snare roll
  function slide(f0, f1, sec, vib) { return function* (sr, r) { var x = buf0(sec + 0.04, sr), nz = noise(x.length, r), fr = function (t) { var u = smooth(0, 0.92, t / sec); return f0 * pow(f1 / f0, u) * (1 + vib * smooth(0.55, 0.9, t / sec) * sin(TAU * 7 * t)); }; tone(x, sr, 0, sec, fr, function (t) { return smooth(0, 0.05, t) * (1 - smooth(sec * 0.8, sec, t)); }, 0.13); sweep(nz, sr, fr, 4); for (var i = 0; i < x.length; i++) x[i] += nz[i] * 0.16 * hump(0, sec, i / sr); return done(x, sr, 0.008, 0.03); }; }
  R.len = [LOW, slide(420, 1500, 0.62, 0.02)]; R.xuong = [LOW, slide(1350, 330, 0.72, 0.025)];            // slide whistle

  /* ------------------------------------------------------------------ one-shots: s(recipe, at, gain, rate, pan, wet, {lp, dur, fade}), q = options */
  function v(r, d) { return 1 + (r() * 2 - 1) * (d || 0.05); }
  function some(q, d) { return clamp(num(q.size, d), 0, 1); }
  function pick(r, L) { return L[Math.floor(r() * L.length)]; }
  function laughs(s, r, n, spread) { for (var i = 0; i < n; i++) { var u = i / n, w = ['ha2', 'ha1', 'ha5', 'ha3', 'ha4', 'ha6'][(i + (i > 5 ? Math.floor(r() * 6) : 0)) % 6]; s(w, 0.02 + spread * pow(u, 1.4) + 0.05 * r(), (0.5 + 0.5 * r()) * (w === 'ha3' ? 0.6 : 1) * (1 - 0.45 * u), v(r, 0.13), (r() * 2 - 1) * 0.75, 0.1 + 0.25 * u, { lp: 2600 + 2000 * r() }); } }
  var LONG = { dur: 1, fade: [0.1, 0.3] };
  function held(d, a, b, lp) { return { dur: d, fade: [a, b], lp: lp }; }
  var ONE = {
    cuoi: function (s, r, q) { var k = some(q, 0.3); laughs(s, r, Math.round(3 + 12 * k), 0.25 + 0.5 * k); },
    cuoito: function (s, r) { laughs(s, r, 17, 0.55); laughs(function (w, t, g, a, p, e, o) { s(w, t + 0.85, g * 0.6, a, p, e, o); }, r, 9, 0.9); s('vt1', 0.9, 0.5, 1.05, 0.1, 0.25, held(1.5, 0.3, 0.8, 2600)); },
    oh: function (s, r, q) { var n = Math.round(3 + 7 * some(q, 0.45)); for (var i = 0; i < n; i++) s(i % 2 ? 'oh1' : 'oh2', 0.02 + 0.13 * r(), 0.55 + 0.35 * r(), v(r, 0.15), (r() * 2 - 1) * 0.7, 0.2, { lp: 2800 }); },
    ngap: function (s, r, q) { var n = Math.round(1 + 4 * some(q, 0.5)), t = 0; for (var i = 0; i < n; i++) { s(i % 2 ? 'ng2' : 'ng1', t, [0.95, 0.72, 0.6, 0.48, 0.4][i], [1, 0.97, 0.84, 1.2, 1.1][i] * v(r, 0.05), [-0.3, 0.45, 0.1, -0.6, 0.7][i], 0.14 + 0.06 * i); t += 0.75 + 0.35 * r(); } },
    ho: function (s, r, q) { var b = r() < 0.5; s(b ? 'ho1' : 'ho2', 0, 0.9, v(r, 0.1), -0.25, 0.25); if (some(q, 0.4) > 0.3) s(b ? 'ho2' : 'ho1', 0.95 + 0.25 * r(), 0.45, v(r, 0.1), 0.5, 0.35); },
    xi: function (s, r, q) { var k = some(q, 0.5); s('ram', 0, 0.5 + 0.5 * k, 1.03, -0.3, 0.15, held(2.1, 0.45, 0.9)); s('ram', 0.15, 0.4 + 0.5 * k, 0.9, 0.35, 0.15, held(2.1, 0.5, 0.9)); s('dai', 0.25, 0.5, v(r, 0.1), 0.25, 0.15); s('dai', 0.95, 0.4, 1.25 * v(r, 0.06), -0.35, 0.15); s('ket', 0.7, 0.16, v(r, 0.15), 0.1, 0.1); },
    dung: function (s, r, q) { var n = Math.round(1 + 6 * some(q, 0)); for (var i = 0; i < n; i++) { var t = i * (0.12 + 0.1 * r()), p = n > 1 ? r() * 1.4 - 0.7 : -0.1, g = 1 - 0.07 * i; s('ket', t, 0.24 * g, v(r, 0.15), p, 0.1); s('sot', t + 0.08, 0.45 * g, v(r, 0.1), p, 0.06); s('lat', t + 0.36, 0.85 * g, v(r, 0.1), p, 0.18); for (var j = 0; j < (n > 3 ? 2 : 4); j++) s('buoc', t + 0.66 + 0.21 * j, (0.34 - 0.05 * j) * g, v(r, 0.1) * (j % 2 ? 1.08 : 1), p + 0.12 * (j + 1), 0.15); } },
    cua: function (s, r) { s('ket', 0, 0.2, 0.8, 0.4, 0.2); s('vut', 0.16, 0.26, 1, 0.4, 0.1); s('sam', 0.49, 0.95, v(r, 0.03), 0.35, 0.4); },
    votay: function (s, r, q) { var k = some(q, 0.35); s('vt1', 0, 0.9, v(r, 0.03), -0.15, 0.15, held(1.7 + k, 0.12, 0.7)); if (k > 0.25) s('vt1', 0.2, 0.5 + k, 0.91 * v(r, 0.02), 0.3, 0.2, held(1.3 + k, 0.2, 0.8)); if (k > 0.6) s('vt2', 0.15, k * 0.8, v(r, 0.03), 0, 0.2, held(1.6 + k, 0.25, 0.9)); },
    votayto: function (s, r) { s('vt1', 0, 0.5, 1, 0, 0.2, held(1.2, 0.05, 0.6)); s('vt2', 0.1, 0.9, 1, -0.3, 0.2, held(2.9, 0.45, 0.35)); s('vt2', 0.15, 0.8, 0.93, 0.35, 0.25, held(3.4, 0.5, 1.5)); s('vt2', 2.6, 0.8, 0.97, -0.25, 0.2, held(2.3, 0.4, 1.6)); [[0.35, 1, -0.4], [0.95, 1.12, 0.45], [1.75, 0.94, 0.05]].forEach(function (c) { s('hoan', c[0], 0.4, c[1] * v(r, 0.03), c[2], 0.3); }); s('huyt', 1.15, 0.13, 1, 0.5, 0.3); s('huyt', 2.35, 0.09, 1.14, -0.5, 0.35); laughs(function (w, t, g, a, p, e, o) { s(w, t + 1.3, g * 0.3, a, p, e, o); }, r, 5, 1); },
    dech: function (s, r) { s('gio', 0, 0.32, 1, -0.1, 0.2); s('lan', 0.45, 0.3, 1, -0.3, 0.15, { lp: 3000 }); s('de', 0.5, 0.42, 1, 0.3, 0.2); s('de', 1.2, 0.46, 1, 0.3, 0.2); s('de', 2.35, 0.36, 0.99, 0.3, 0.2); },
    iris: function (s, r, q) { if (q.open) { s('len', 0, 0.42, 1, 0, 0.15); s('vut', 0.16, 0.25, 1, 0, 0.1); s('bop', 0.62, 0.5, 1.2, 0, 0.12); } else { s('xuong', 0, 0.42, 1, 0, 0.15); s('bop', 0.76, 0.6, 0.72, 0, 0.12); s('dua', 0.77, 0.3, 0.7, 0, 0.12); } },
    page: function (s, r) { s('trang', 0, 0.7, v(r, 0.06), 0.05, 0.05); s('buoc', 0.22, 0.25, 1.6, 0.1, 0.02); },
    tick: function (s, r) { s('dua', 0, 0.7, 1.1 * v(r, 0.03), 0, 0.02, { lp: 3000 }); },
    pop: function (s, r) { s('bop', 0, 0.7, v(r, 0.07), 0, 0.03); },
    sua: function (s, r) { [0, 0.15, 0.27, 0.42].forEach(function (t, i) { s('tay', t, 0.7 + 0.15 * (i % 2), (i % 2 ? 1.12 : 0.96) * v(r, 0.04), 0, 0.02); }); s('phu', 0.64, 0.4, 1, 0.1, 0.03); [0.98, 1.1, 1.19, 1.36, 1.44].forEach(function (t, i) { s('chi', t, 0.4 + 0.1 * r(), [1, 1.15, 0.92, 1.1, 0.85][i] * v(r, 0.05), 0.05, 0.02); }); s('dua', 1.62, 0.2, 1.5, 0.05, 0.03, { lp: 3500 }); },
    but: function (s, r) { s('chi', 0, 0.7, v(r, 0.1), 0, 0.02); s('chi', 0.1, 0.5, 1.2 * v(r, 0.06), 0, 0.02); },
    chuong: function (s, r) { s('chuo', 0, 0.8, 1, 0.1, 0.25, { lp: 4200 }); }
  };

  /* ------------------------------------------------------------------ music: an own tune, in F, for piano, clarinet, muted trumpet, tuba, brushes. Semitones from C4: [beat, note, length] */
  var TUNE = {
    A: [[[0, 9, 0.5], [0.5, 8, 0.5], [1, 9, 1], [2.5, 14, 0.5], [3, 12, 1]], [[0.5, 11, 0.5], [1, 14, 0.5], [1.5, 11, 0.5], [2, 8, 1.5]], [[0, 10, 0.5], [0.5, 9, 0.5], [1, 10, 1], [2.5, 16, 0.5], [3, 14, 1]], [[0.5, 12, 0.5], [1, 10, 0.5], [1.5, 7, 0.5], [2, 4, 1.5]], [[0, 7, 1], [1.5, 4, 0.5], [2, 9, 1.5]], [[0.5, 6, 0.5], [1, 9, 0.5], [1.5, 12, 0.5], [2, 14, 1], [3, 15, 0.5]], [[0, 14, 0.5], [0.5, 10, 0.5], [1, 7, 1], [2.5, 4, 0.5], [3, 7, 0.5]], [[0, 5, 1.5]]],
    B: [[[0, 14, 1.5], [2, 17, 0.5], [2.5, 14, 0.5]], [[0, 13, 1.5], [2, 10, 1]], [[0.5, 12, 0.5], [1, 9, 0.5], [1.5, 12, 0.5], [2, 14, 1.5]], [[0, 13, 2]], [[0.5, 9, 0.5], [1, 12, 0.5], [1.5, 14, 0.5], [2, 17, 1]], [[0, 11, 1.5], [2, 14, 0.5], [2.5, 11, 0.5]], [[0, 10, 1], [1.5, 9, 0.5], [2, 7, 1.5]], [[0.5, 4, 0.5], [1, 7, 0.5], [1.5, 8, 0.5], [2, 12, 1]]],
    C: [[[0, 2, 0.4], [1, 5, 0.4], [2, 4, 0.4], [2.5, 3, 0.4], [3, 2, 0.4]], [[0, 1, 0.4], [1, 4, 0.4], [2, 7, 1]], [[0, 9, 0.4], [1, 5, 0.4], [2, 8, 0.4], [2.5, 7, 0.4], [3, 5, 0.4]], [[0, 7, 0.4], [1, 10, 0.4], [2, 4, 1]], [[0, 2, 0.4], [1, 5, 0.4], [2, 9, 0.4], [2.5, 8, 0.4], [3, 7, 0.4]], [[0, 8, 0.4], [1, 4, 0.4], [2, 11, 1]], [[0, 9, 0.4], [0.5, 7, 0.4], [1, 4, 0.4], [2, 1, 1]], [[0, 0, 0.4], [1, 4, 0.4], [2, 10, 0.4], [3, 12, 0.4]]]
  };
  // root, fifth, three notes of the right hand
  var CHORD = { F: [-19, -24, 2, 5, 9], Ao: [-16, -22, 2, 5, 8], Gm: [-17, -22, 2, 5, 10], C: [-24, -17, 4, 7, 10], Am: [-15, -20, 0, 4, 7], D: [-22, -15, 0, 6, 9], Bb: [-14, -19, 2, 5, 7], Bm: [-14, -19, 1, 5, 7], A: [-15, -20, 1, 4, 7], Dm: [-22, -15, -3, 2, 5], G: [-17, -22, 2, 5, 11], G6: [-17, -22, 2, 4, 10], E: [-20, -13, 2, 4, 8], Cp: [-24, -16, 4, 8, 10] };
  var HAR = { A: 'F Ao Gm C Am D Gm,C F', B: 'Bb Bm F A Dm G Gm Cp', C: 'Dm A Dm G6 Dm E A C', I: 'F Ao Gm C', J: 'Am D Gm C', K: 'Dm G Gm Cp' }, hk; for (hk in HAR) HAR[hk] = HAR[hk].split(' ').map(function (b) { return b.split(','); });
  // percussion per swung eighth: ~ brush drawn, x brush tap, - ghost, d wood block
  var BEAT = { im: '........', soft: '~.-.~.-.', vua: '~.x.~.x-', len: 'd...d.d.', day: '~-x.~-x-' };
  // form: tune, lead, comping, bass, beat, bars. Half of it has no melody at all: people are reading
  var SECS = [['I', 0, 'vua', 'hai', 'im', 4], ['A', 'cl', 'vua', 'hai', 'soft', 8], ['J', 0, 'thua', 'hai', 'soft', 8], ['C', 'cl', 'nhe', 'nhon', 'len', 8], ['I', 0, 'vua', 'hai', 'soft', 4], ['B', 'tr', 'vua', 'hai', 'vua', 8], ['K', 0, 'thua', 'hai', 'soft', 8], ['A', 'pi', 'nhe', 'hai', 'soft', 8], ['J', 0, 'vua', 'hai', 'im', 4]];
  var BPM = 104, SW = 0.62, KEYS = [0, -2, 3, 0, 1, -2];
  var BAND = ['pi1', 'pi2', 'pi3', 'tu', 'cl1', 'cl2', 'tr1', 'tr2', 'xoa', 'quet', 'dua', 'cham', 'ren', 'len', 'xuong'];

  /* ------------------------------------------------------------------ gains (dB), written by dev/sound-render.js … trim write */
  var TRIM = /*TRIM*/{"o_cuoi":-20.6,"o_cuoito":-17.9,"o_oh":-23.4,"o_ngap":-21,"o_ho":-15.4,"o_xi":-17.4,"o_dung":-11.4,"o_cua":-1.7,"o_votay":-14,"o_votayto":-12.1,"o_dech":-20.3,"o_iris":-23.8,"o_page":-16.6,"o_tick":-16.2,"o_pop":-20.3,"o_sua":-23,"o_but":-21.8,"o_chuong":-16.8,"m_mo":-18.5,"m_ket":-18.7,"m_phim":-13,"crowd":-20.3,"may":-28.1,"xuoc":-34}/*END*/;
  var CAP = 9.0e6, KEEP = { dua: 1, bop: 1, chi: 1, trang: 1, xuoc: 1 };
  var WARM = ['dua', 'bop', 'trang', 'chuo', 'xuoc', 'may', 'tho'].concat(BAND, ['sot', 'nhai', 'giay', 'ket', 'ha1', 'ha2', 'ha3', 'ha4', 'ha5', 'ha6', 'dai', 'lat', 'buoc', 'vut', 'sam']), tk;
  for (tk in R) if (WARM.indexOf(tk) < 0) WARM.push(tk);

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */

  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var cnt = { sfx: 0, crd: 0, mus: 0 }, loops = {}, mus = null, old = [];

    /* graph: sounds + bed (duck) + band (duck) + hall -> optical track (high-pass, presence, low-pass, wow) -> limiter -> soft clip (-9.3) -> master (mute) -> out */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function shaper(knee, top, to) { var s = ctx.createWaveShaper(), c = new Float32Array(4097), i; for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); c[i] = (u < 0 ? -1 : 1) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } s.curve = c; s.connect(to); return s; }
    function filt(type, f, q, to, db) { var n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (db) n.gain.value = db; n.connect(to); return n; }
    var master = gain(1, ctx.destination), clip = shaper(0.23, 0.34, master);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var wow = ctx.createDelay(0.05); wow.delayTime.value = 0.006; wow.connect(lim);
    [[0.47, 0.0009], [1.3, 0.00018], [6.1, 0.00002]].forEach(function (q) { var o = ctx.createOscillator(); o.frequency.value = q[0]; o.connect(gain(q[1], wow.delayTime)); o.start(); });       // +-0.3 % slow, a trace of flutter: an old but well kept machine
    var felt = filt('highpass', 95, 0.6, filt('peaking', 1700, 0.6, filt('lowpass', 5000, 0.75, wow), 3));
    var sfx = gain(1, felt), under = gain(1, felt), bed = gain(1, under), wetS = gain(1), wetU = gain(1), revOn = false;

    function reverb() {                                  // a small hall, plush seats; one convolver for all
      if (revOn) return; revOn = true;
      var sr = ctx.sampleRate, n = Math.round(0.9 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), i, s = 0; bq(x, 'lp', 2600, 0.6, sr); bq(x, 'hp', 220, 0.7, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] *= exp(-t * 7.5) * smooth(0.003, 0.02, t) * (1 - smooth(0.6, 0.9, t)); }
        [[0.013, 0.5], [0.021, 0.4], [0.033, 0.34], [0.047, 0.25]].forEach(function (e, k) { var p = Math.round((e[0] + c * 0.0019 * (k + 1)) * sr); x[p] += e[1] * 0.5; x[p + 1] += e[1] * 0.4; });
        for (i = 0; i < n; i++) s += x[i] * x[i]; s = 0.75 / Math.sqrt(s); for (i = 0; i < n; i++) d[i] = x[i] * s;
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
    var MAX = { sfx: 56, crd: 16, mus: 76 };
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
      s.start(t); if (s.stopAt) s.stop(s.stopAt); return { s: s, g: g, t: t };
    }

    /* ---- one-shots: first a list, then the buffers, then the clock */
    function lay(fn, g, q) { var L = []; fn(function (name, at, gn, rate, pan, wet, o) { L.push([name, at, gn * g, rate || 1, pan || 0, wet || 0, o || {}]); }, r, q || {}); return L; }
    function spill(L, t, p, rate, kind, to, wetTo, stretch) { L.forEach(function (q) { var o = q[6], w = { k: kind, to: to, wetTo: wetTo, g: q[2], rate: q[3] * rate, pan: clamp(q[4] + p, -1, 1), wet: q[5], lp: o.lp }; if (o.dur) { w.dur = o.dur; w.at = o.fade[0]; w.rel = o.fade[1]; } voice(q[0], t + (stretch ? stretch(q[1]) : q[1]), w); }); }
    function names(L) { var o = {}; L.forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); }
    var lastAt = {}, pends = [];
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    self.play = function (name, o) {
      if (!own(ONE, name)) return false; o = o || {}; var asked = ctx.currentTime, t = num(o.at, asked); if (t - (lastAt[name] === undefined ? -9 : lastAt[name]) < 0.04) return true; lastAt[name] = t;
      if (name === 'votayto') self.duck(3500, 0.45); else if (name === 'cuoito') self.duck(1500, 0.6);
      var L = lay(ONE[name], db('o_' + name) * clamp(num(o.gain, 1), 0, 1.6), o), N = names(L);
      function go() { if (ctx.currentTime - asked < 0.6) spill(L, t + Math.max(0, ctx.currentTime - asked), clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3), 'sfx', sfx, wetS); }
      if (opt.sync || N.every(has)) go(); else { pends.push({ names: N, go: go }); first(N); } return true;
    };
    self.pending = function () { return pends.length > 0 || !!mus && !mus.on; };

    /* ---- long loops: start when first heard, end when silent */
    function loop(key, src, level, cut, tc, rate, to) {
      var L = loops[key], now = ctx.currentTime; if (level < 0.0008) level = 0;
      if (!L) {
        if (!level || !(opt.sync || want(src))) return; var e = opt.sync ? buf(src) : bufs[src], s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, to); e.n++; e.used = ++useN;
        s.buffer = e.b; s.loop = true; s.playbackRate.value = rate || 1; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = cut; s.connect(f); f.connect(g); s.start(now, r() * e.b.duration); g.gain.setValueAtTime(0, now); L = loops[key] = { s: s, f: f, g: g, v: 0, c: cut, off: 0, e: e, rate: rate || 1 };
      }
      if (Math.abs(level - L.v) > 0.01 * Math.max(level, L.v) + 1e-5) { L.g.gain.setTargetAtTime(level, now, tc); L.v = level; }
      if (Math.abs(cut - L.c) > 0.02 * L.c) { L.f.frequency.setTargetAtTime(cut, now, tc); L.c = cut; }
      if (level) L.off = 0; else if (!L.off) L.off = now + 7 * tc;
      else if (now > L.off) { delete loops[key]; L.s.onended = function () { L.e.n--; try { L.s.disconnect(); L.f.disconnect(); L.g.disconnect(); } catch (e) {} }; L.s.stop(now + 0.02); }
    }

    /* ---- the hall: loops for the many, small events for the few. The fewer are left, the more you hear each one */
    var hall = [0, 0.5], proj = false, evAt = 0, sway = [1, 1], swayAt = 0;
    self.crowd = function (n, m) { hall = [clamp(num(n, 0), 0, 1), clamp(num(m, 0.5), 0, 1)]; };
    self.projector = function (b) { proj = !!b; };
    function room(t) {
      var n = hall[0], m = hall[1], g = db('crowd'), k = pow(n, 0.6), dull = 1 - smooth(0.25, 0.7, m);
      if (t > swayAt) { sway = [0.75 + 0.5 * r(), 0.6 + 0.8 * r()]; swayAt = t + 2.5 + 4 * r(); for (var q in loops) if (q !== 'may' && q !== 'xuoc') loops[q].s.playbackRate.setTargetAtTime(loops[q].rate * v(r, 0.05), t, 1.5); }
      loop('tho', 'tho', g * 0.62 * k * sway[0], 1700, 0.9, 1, bed); loop('ram', 'ram', g * k * smooth(0.03, 0.3, n) * (0.1 + 0.6 * dull) * sway[1], 1000 + 500 * dull, 1.2, 0.96, bed);
      loop('may', 'may', proj ? db('may') : 0, 3200, 0.25, 1, bed); loop('xuoc', 'xuoc', proj || mus || n > 0 ? db('xuoc') : 0, 5000, 0.3, 1, under);
      if (!n) { evAt = 0; return; } if (!evAt) evAt = t + 0.3 * r();
      while (evAt < t + 0.35) {
        var W = [['sot', 3, 0.34], ['nhai', 2.2, 0.26], ['giay', 0.9, 0.2], ['ket', 0.5 + 1.6 * dull, 0.15], ['ha', 4.5 * smooth(0.5, 0.95, m), 0.3], [r() < 0.5 ? 'ho1' : 'ho2', 0.15 + 0.5 * dull, 0.26], ['dai', 0.2 + 1.6 * dull, 0.34], ['buoc', 0.3 + 0.5 * dull, 0.26]], s = 0, i; W.forEach(function (w) { s += w[1]; }); s *= r(); for (i = 0; i < W.length - 1 && (s -= W[i][1]) > 0; i++);
        var w = W[i], nm = w[0] === 'ha' ? pick(r, ['ha5', 'ha6', 'ha5', 'ha4', 'ha2']) : w[0], far = r();
        if (opt.sync || want(nm)) voice(nm, evAt, { k: 'crd', to: bed, wetTo: wetU, g: g * 2.6 * w[2] * (1 - 0.6 * far) * v(r, 0.2), rate: v(r, 0.15), pan: (r() * 2 - 1) * 0.75, wet: 0.5 * g * far, lp: 3800 - 2000 * far });
        evAt += -Math.log(1 - 0.98 * r()) / (0.25 + 2.6 * n) + 0.05;
      }
    }

    /* ---- the band */
    function M(name, t, g, rate, pan, wet, more) { var o = { k: 'mus', g: g, rate: rate, pan: pan, wet: wet, to: mus.dry, wetTo: mus.wet }; for (var q in more) o[q] = more[q]; if (mus.q) mus.q.push([name, t, o]); else voice(name, t, o); }
    function held1(len, a, b) { return { dur: Math.max(0.09, len), at: a, rel: b }; }
    function pno(s, t, len, g, pan) { var n = s < -6 ? 'pi1' : s < 12 ? 'pi2' : 'pi3'; M(n, t, g, st(s - (n === 'pi1' ? -14 : n === 'pi2' ? 4 : 19)), pan === undefined ? -0.18 : pan, 0.12, held1(Math.min(len, 1.1), 0.002, 0.07)); }
    function tuba(s, t, len, g) { M('tu', t, g, st(s + 21), 0.06, 0.06, held1(Math.min(len, 1), 0.012, 0.06)); }
    var PLAY = {
      cl: function (s, t, len, g) { var hi = s > 5; M(hi ? 'cl2' : 'cl1', t, g * 0.5, st(s - (hi ? 11 : 1)), 0.16, 0.22, held1(Math.min(len, 1.35), 0.012, 0.06)); },
      tr: function (s, t, len, g) { var hi = s > 11; M(hi ? 'tr2' : 'tr1', t, g * 0.42, st(s - (hi ? 15 : 7)), -0.1, 0.24, held1(Math.min(len, 1.25), 0.008, 0.06)); },
      pi: function (s, t, len, g) { pno(s + 12, t, len * 1.4, g * 0.5, -0.1); }
    };
    function perc(z, t, g) { if (z === '~') M('xoa', t, 0.13 * g, v(r, 0.05), 0.2, 0.05); else if (z === 'x') M('quet', t, 0.2 * g, v(r, 0.03), 0.16, 0.08); else if (z === '-') M('quet', t, 0.07 * g, 1.1, 0.2, 0.05); else if (z === 'd') M('dua', t, 0.11 * g, 0.9 * v(r, 0.03), 0.28, 0.2); else if (z === 'c') M('cham', t, 0.3 * g, 1, 0.14, 0.15, held1(0.28, 0.002, 0.12)); else if (z === 'C') M('cham', t, 0.3 * g, 0.94, 0.14, 0.2); }
    function swing(b) { var e = Math.floor(b * 1.00001), f = b - e; return 60 / BPM * (e + (f < 0.5 ? f * 2 * SW : SW + (f - 0.5) * 2 * (1 - SW))); }
    function section() {
      var n = SECS.length, q = SECS[mus.sec % n].slice(), round = Math.floor(mus.sec / n); if (mus.sec % n === 0) mus.key = KEYS[round % KEYS.length]; mus.sec++;
      if (round) { if (q[1]) { if (r() < 0.25) q[1] = 0; else if (q[0] !== 'C') q[1] = pick(r, ['cl', 'tr', 'pi', 'cl']); } q[2] = q[0] === 'C' ? 'nhe' : pick(r, ['vua', 'vua', 'thua', 'nhe']); if (q[0] !== 'C') q[4] = pick(r, ['im', 'soft', 'soft', 'vua', 'day']); }   // later rounds: other hands on the same tune
      mus.s = q; mus.k = 0; mus.n = q[5]; mus.vary = round > 0;
    }
    function bar1() {
      if (!mus.s || mus.k >= mus.n) section();
      var q = mus.s, k = mus.k++, t0 = mus.t0, har = HAR[q[0]], cs = har[k % har.length], line = q[1] && TUNE[q[0]][k], K = mus.key, BT = 60 / BPM, last = k === mus.n - 1; mus.bars++;
      function when(b, late) { return Math.max(t0, t0 + swing(b) + (late || 0) + (r() - 0.5) * 0.012); }
      function ch(b) { return CHORD[cs[b >= 2 && cs[1] ? 1 : 0]]; }
      if (line) line.forEach(function (n) { if (mus.vary && n[0] % 1 && r() < 0.12) return; var len = swing(n[0] + n[2]) - swing(n[0]); PLAY[q[1]](n[1] + K, when(n[0], 0.012), len * (n[2] < 0.45 ? 1 : 0.95), 0.28 * (n[0] % 1 ? 0.84 : 1) * v(r, 0.1)); });
      [0, 2].forEach(function (b) { var c = ch(b), s = b && !cs[1] ? c[1] : c[0]; if (q[3] === 'nhon') { tuba(s + K, when(b), 0.2, 0.34 * v(r, 0.08)); return; } tuba(s + K, when(b), BT * 0.62, (b ? 0.34 : 0.4) * v(r, 0.08)); pno(s + 12 + K, when(b), BT * 0.7, 0.16 * v(r, 0.1)); });
      if (last && r() < 0.6) [[3, 0], [3.5, 0]].forEach(function (b, i) { var nx = CHORD.F[0]; tuba(nx + K + (i ? -1 : -3) + 0, when(b[0]), BT * 0.4, 0.26); });     // walks home
      (q[2] === 'thua' ? [[1, 1], [2.5, 0.8]] : q[2] === 'nhe' ? [[1, 0.7], [3, 0.6]] : [[1, 1], [3, 0.9]]).forEach(function (b) { if (mus.vary && r() < 0.08) return; var c = ch(b[0]), t = when(b[0]); [2, 3, 4].forEach(function (i, j) { pno(c[i] + K, t + 0.006 * j, BT * 0.34, 0.2 * b[1] * (line ? 0.85 : 1) * v(r, 0.1)); }); });
      var bt = BEAT[q[4]]; for (var i = 0; i < 8; i++) if (bt[i] !== '.') perc(bt[i], when(i / 2), v(r, 0.16));
      if (!line && k % 4 === 3 && r() < 0.5) { var c = ch(2); [[1.5, c[4]], [2, c[3] + 12], [2.5, c[4] + 12]].forEach(function (n) { pno(n[1] + K, when(n[0]), 0.3, 0.09, 0.15); }); }      // three notes from the top of the piano
      mus.t0 += 4 * BT;
    }
    /* the two set pieces: written out, [beat, note, length] on a tempo map */
    function part(L, who, T, g) { L.forEach(function (n) { PLAY[who](n[1], T(n[0]) + 0.012 + 0.006 * r(), T(n[0] + n[2]) - T(n[0]), g * (n[3] || 1)); }); }
    function stab(c, t, len, g) { c = CHORD[c]; tuba(c[0], t, len, g); pno(c[0] + 12, t, len, g * 0.5); [2, 3, 4].forEach(function (i, j) { pno(c[i], t + 0.005 * j, len, g * 0.5); }); }
    function oom(c, b, T, g) { var q = CHORD[c]; tuba(q[0], T(b), 0.3, g); pno(q[0] + 12, T(b), 0.3, g * 0.45); [2, 3, 4].forEach(function (i, j) { pno(q[i], T(b + 1) + 0.005 * j, 0.2, g * 0.45); }); perc('x', T(b + 1), 1.2); }
    function fanfare(t) {
      var q = 0.476; function T(b) { return t + b * q; } var L = [[0, 5, 0.3], [0.333, 9, 0.3], [0.667, 12, 0.3], [1, 14, 0.7], [1.75, 12, 0.22], [2, 8, 0.9], [3, 14, 0.3], [3.333, 12, 0.3], [3.667, 8, 0.3], [4, 10, 0.7], [4.75, 9, 0.22], [5, 7, 0.95]];
      M('ren', t, 0.3, 1, 0.14, 0.1); perc('C', T(1), 0.8); part(L, 'tr', T, 0.62); part(L.map(function (n) { return [n[0], { 5: 2, 9: 5, 12: n[0] > 3 ? 5 : 9, 14: n[0] > 2.5 ? 8 : 9, 8: 5, 10: 7, 7: 2 }[n[1]], n[2]]; }), 'cl', T, 0.5);
      [['F', 0], ['Ao', 2], ['Gm', 4]].forEach(function (c) { oom(c[0], c[1], T, 0.5); }); stab('C', T(6), 0.3, 0.45); M('len', T(6.35), 0.3, 1, 0.1, 0.2);
      part([[6, 0], [6.25, 2], [6.5, 4], [6.75, 7], [7, 10], [7.25, 12], [7.5, 14], [7.75, 16]].map(function (n) { return [n[0], n[1], 0.24]; }), 'cl', T, 0.55);
      stab('F', T(8), 0.4, 0.6); part([[8, 17, 0.8], [9, 5, 0.3]], 'tr', T, 0.66); part([[8, 9, 0.8]], 'cl', T, 0.5); perc('c', T(8), 1.2); stab('F', T(9), 0.16, 0.6); perc('x', T(9), 1.4); M('dua', T(9), 0.14, 0.7, 0, 0.2);
      return 5.0;
    }
    function finish(t) {
      var q = 0.465; function T(b) { return t + (b < 8 ? b * q : b < 12 ? 8 * q + (b - 8) * q * (1 + 0.075 * (b - 8)) : 12.4 * q + 1.0 * q * 0 + (b - 12) * q * 1.3 + 0.8 * q); }
      var L = [[0, 9, 0.5], [0.6, 8, 0.4], [1, 9, 1], [2.6, 14, 0.4], [3, 12, 0.95], [4.6, 11, 0.4], [5, 14, 0.5], [5.6, 11, 0.4], [6, 8, 1.6], [8, 10, 0.5], [8.6, 9, 0.4], [9, 10, 0.9], [10, 16, 0.5], [10.6, 14, 0.4], [11, 12, 0.5], [11.6, 7, 0.4]];
      perc('c', t, 0.9); part(L, 'tr', T, 0.58); part(L.map(function (n) { var c = CHORD[n[0] < 4 ? 'F' : n[0] < 8 ? 'Ao' : n[0] < 10 ? 'Gm' : 'C'], b = n[1] - 3, i, z, x = -99; for (i = 2; i < 5; i++) for (z = -12; z < 13; z += 12) if (c[i] + z <= b && c[i] + z > x) x = c[i] + z; return [n[0], x, n[2]]; }), 'cl', T, 0.48);
      [['F', 0], ['F', 2], ['Ao', 4], ['Ao', 6], ['Gm', 8], ['C', 10]].forEach(function (c) { oom(c[0], c[1], T, 0.48); }); M('ren', T(11) - 0.28, 0.26, 1.05, 0.14, 0.1);
      var e = T(12); stab('F', e, 1.1, 0.62); perc('C', e, 1.1); PLAY.tr(17, e, 1.15, 0.6); PLAY.cl(12, e, 1.15, 0.46); [21, 17, 14, 9].forEach(function (s, i) { pno(s, e + 0.24 + 0.12 * i, 0.3, 0.2, 0.1); }); M('xuong', e + 0.42, 0.24, 1, 0.1, 0.2);
      [-19, -19].forEach(function (s, i) { tuba(s + (i ? 0 : 5), e + 1.2 + 0.19 * i, 0.15, 0.55); }); stab('F', e + 1.39, 0.15, 0.6); perc('x', e + 1.39, 1.5); M('dua', e + 1.39, 0.14, 0.7, 0, 0.2);
      return 8.0;
    }
    function off(tc) { var t = ctx.currentTime; [mus.dry, mus.wet].forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tc); }); mus.dead = t + 9 * tc + 1.2; old.push(mus); mus = null; }
    self.music = function (b) {
      b = b === true ? 'true' : b === 'mo' || b === 'phim' || b === 'ket' ? b : null; if (b === (mus && mus.want)) return;
      if (mus && (b === 'phim' || b === 'true') && mus.kind === 'mo') { mus.want = b; return; }            // the fanfare is played to its end
      if (mus && mus.want === 'true' && (b === 'phim' && mus.kind === 'phim')) { mus.want = b; return; }
      if (mus) off(b ? 0.12 : 0.35); if (!b) return;
      mus = { want: b, kind: b === 'true' ? 'mo' : b, dry: gain(1, under), wet: gain(1, wetU), sec: opt.sec || 0, k: 0, n: 0, bars: 0, key: 0, t0: 0, on: false, end: 0 }; if (!opt.sync) first(BAND);
    };
    function play(t) {
      if (!mus || !opt.sync && !BAND.map(want).every(Boolean)) return; var g;       // nobody starts before everybody is seated
      if (!mus.on) { mus.on = true; mus.t0 = t + (old.length ? 0.3 : 0.1); g = db('m_' + mus.kind); mus.dry.gain.value = g; mus.wet.gain.value = g; if (mus.kind !== 'phim') { mus.q = []; mus.beat0 = mus.t0; mus.end = mus.t0 + (mus.kind === 'mo' ? fanfare : finish)(mus.t0); } }
      if (mus.q) mus.q = mus.q.filter(function (e) { if (e[1] > t + 0.6) return true; if (e[1] > t - 0.1) voice(e[0], e[1], e[2]); return false; });     // no more than half a second ahead
      if (mus.kind === 'mo' && mus.want !== 'mo' && t > mus.end - 0.5) { var w = mus.want, e = mus.end; mus.dead = t + 3; old.push(mus); g = db('m_phim'); mus = { want: w, kind: 'phim', dry: gain(g, under), wet: gain(g, wetU), sec: opt.sec || 0, k: 0, n: 0, bars: 0, key: 0, t0: Math.max(t + 0.05, e + 0.1), on: true, end: 0 }; }
      if (mus.kind === 'phim') { if (mus.t0 < t - 0.05) mus.t0 = t + 0.1; while (mus.t0 < t + 0.6) { mus.beat0 = mus.t0; bar1(); } }
      else if (t > mus.end + 0.3) { var k = mus.kind; mus.dead = t + 1.5; old.push(mus); mus = null; if (opt.ended) opt.ended(k); }
    }
    self.beat = function () { if (!mus || !mus.on) return null; var p = mus.kind === 'phim' ? 60 / BPM : mus.kind === 'mo' ? 0.476 : 0.465; return { bpm: Math.round(60 / p), beat: (ctx.currentTime - mus.beat0) / p + 4 * mus.bars }; };

    /* ---- public */
    self.pump = function () {
      var t = ctx.currentTime; if (hall[0] || proj || mus || Object.keys(loops).length) room(t); play(t);
      old = old.filter(function (o) { if (o.dead > t) return true; o.dry.disconnect(); o.wet.disconnect(); return false; });
    };
    self.duck = function (ms, to) { var t = ctx.currentTime; [under, wetU].forEach(function (g) { var p = g.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.35), t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); }); };
    function sw(g, b, now) { var p = g.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); }
    self.mute = function (b, now) { sw(master, b, now); };
    self.prepare = function (n) { if (own(ONE, n)) first(names(lay(ONE[n], 1))); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx, crd: cnt.crd, mus: cnt.mus, loops: Object.keys(loops).length, buses: old.length, buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), crowd: hall, projector: proj, music: mus ? mus.kind + (mus.s ? ' ' + mus.s[0] + ':' + mus.k : mus.on ? '' : ' wait') : '' }; };
  }


  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, watch = 0, waiting = [], W = { crowd: [0, 0.5], proj: false, music: null, ses: 'ambient' }, seen = -1, stuck = 0;
  function safe(f) { try { return f(); } catch (e) { if (Rap.Sound && Rap.Sound.debug && root.console) console.warn('Rap.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }   // also from iOS 'interrupted'; refused: the next touch or the watchdog tries again
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function apply() { safe(function () { eng.crowd(W.crowd[0], W.crowd[1]); eng.projector(W.proj); eng.music(W.music); }); }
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
      try { try { ctx = new AC({ latencyHint: 'balanced' }); } catch (e) { ctx = new AC(); } eng = new Engine(ctx, { ended: function (k) { if (W.music === k) W.music = null; } }); eng.warm(); eng.mute(muted, true); }
      catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      watch = setInterval(function () { if (started) onTouch(); }, 4000);                       // after a phone call nobody touches the screen, but the show goes on
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  function set(k, x, f) { W[k] = x; if (eng && ctx.state === 'running' && !muted) safe(f); }
  Rap.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), debug: false,
    setMuted: function (b) {
      muted = !!b; if (muted && (W.music === 'mo' || W.music === 'ket')) W.music = null; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); });     // a fanfare is not kept for later
      if (muted) { waiting = []; if (W.music === true) W.music = 'phim'; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); }
    },
    play: function (n, o) { ask(n, o); },
    crowd: function (o) { o = o || {}; set('crowd', [clamp(num(o.n, 0), 0, 1), clamp(num(o.mood, 0.5), 0, 1)], function () { eng.crowd(W.crowd[0], W.crowd[1]); }); },
    projector: function (b) { set('proj', !!b, function () { eng.projector(W.proj); }); },
    music: function (b) { b = b === true || b === 'phim' || b === 'mo' || b === 'ket' ? b : null; if (muted && b) b = b === true || b === 'phim' ? 'phim' : null; var n = b !== W.music; set('music', b, function () { eng.music(W.music); }); if (n) poke(); },
    beat: function () { return eng && ctx.state === 'running' ? safe(eng.beat) || null : null; },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    prepare: function (n) { if (eng) safe(function () { eng.prepare(n); }); },
    session: function (t) { W.ses = t === 'playback' ? 'playback' : 'ambient'; if (ctx) session(); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _ONE: ONE, _TRIM: TRIM
  };
})(typeof window !== 'undefined' ? window : globalThis);
