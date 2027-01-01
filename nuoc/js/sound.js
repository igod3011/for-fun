/* Tiền như nước – Nuoc.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), heard in a tiled swimming bath.
 *   Nuoc.Sound.unlock()                    inside a tap / click / key handler, as often as you like. Whatever was asked before (flow, music) starts then
 *   Nuoc.Sound.setMuted(b) .isMuted()
 *   Nuoc.Sound.play(name [, {gain, pitch, pan}])   Nuoc.Sound.names = luong voi dong giot day can vit keo tick pop page bao
 *   Nuoc.Sound.flow({vao, ra, muc, can [, day]})   the living water, all 0..1, may be called every frame. vao = strength of the inlets, ra = of the taps, muc = of the filling vessels,
 *        can = dryness of the main tank, day = how full the vessel being filled is (its pitch; without it the pitch climbs by itself while muc flows). flow({}) = a calm pool, flow(null) = silence
 *   Nuoc.Sound.music(bool)                 poolside groove without end
 *   Nuoc.Sound.duck(ms = 1500; 0 = back now)  .prepare(name)  .session('ambient' | 'playback')  .stats()
 * Output cannot exceed -9.3 dBFS. Buffers stay under 10 MB. No exception leaves this file. Engine shared with ../rap/js/sound.js. */
(function (root) {
  'use strict';
  var Nuoc = root.Nuoc = root.Nuoc || {};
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
  function jit(r, d) { return 1 + (r() * 2 - 1) * d; }
  // Water is bubbles: each one a sine that dies faster the smaller it is, its pitch rising on the way to the surface
  function bubble(x, sr, at, f, amp, rise, loop, slow) {
    if (f > sr * 0.42) return; var d = (0.043 * f + 0.0014 * pow(f, 1.5)) / (slow || 1), n = Math.ceil(6.2 / d * sr), N = x.length, j = Math.round(at * sr), ph = 0, w = TAU * f / sr, e = amp, k = exp(-d / sr), a = sr * 0.0012, up = rise * d / sr;
    for (var i = 0; i < n; i++, j++) { if (j >= N) { if (!loop) return; j -= N; } ph += w * (1 + up * i); x[j] += sin(ph) * e * (i < a ? i / a : 1); e *= k; }
  }
  function lfo(r, n, lo, hi, m) {                         // slow periodic wandering around 1, seamless over a loop
    var a = [], i; for (i = lo; i <= hi; i++) a.push([TAU * i, r() * TAU, r()]); var s = m / Math.sqrt(a.length / 6);
    return function (k) { var v = 0, u = k / n; for (var q = 0; q < a.length; q++) v += sin(a[q][0] * u + a[q][1]) * a[q][2]; return Math.max(0.1, 1 + s * v); };
  }
  function* swarm(d, sr, r, per, f0, f1, tilt, rise, g, env) { // per = bubbles a second, log-uniform sizes, a few loud ones among many soft ones
    var sec = d.length / sr, n = Math.round(per * sec); for (var i = 0; i < n; i++) { var at = r() * sec, f = f0 * pow(f1 / f0, r()), u = r(); bubble(d, sr, at, f, g * (0.12 + u * u * u) * pow(f / f0, tilt) * (env ? env(at * sr) : 1), rise * (0.4 + r()), true); if (i % 24 === 23) yield; }
  }
  function* rush(d, sr, r, type, f, q, g, env) { var x = yield* noises(d.length, r), e = 1; yield* bqs(x, type, f, q, sr); for (var i = 0; i < x.length; i++) { if (i % 64 === 0) e = env(i); d[i] += x[i] * e * g; } yield; }

  /* ---- loops */
  R.gush = [LOW, function* (sr, r) {                      // a fat jet falling into deep water
    var d = buf0(6.7, sr), e = lfo(r, d.length, 3, 40, 0.3); yield* rush(d, sr, r, 'bp', 420, 0.5, 0.55, e); yield* rush(d, sr, r, 'bp', 1900, 0.5, 0.2, lfo(r, d.length, 5, 60, 0.3));
    yield* rush(d, sr, r, 'bp', 170, 0.7, 0.5, lfo(r, d.length, 6, 50, 0.45)); yield* swarm(d, sr, r, 34, 130, 420, -0.1, 0.16, 0.55, e); yield* swarm(d, sr, r, 210, 300, 3200, -0.4, 0.09, 0.8, e); return yield* doneLoop([d], sr);
  }];
  R.chay = [S, function* (sr, r) {                        // a tap: thin, bright, chattering
    var d = buf0(5.3, sr), e = lfo(r, d.length, 4, 50, 0.28); yield* rush(d, sr, r, 'bp', 4300, 0.5, 0.42, e);
    yield* swarm(d, sr, r, 420, 800, 7500, -0.2, 0.07, 0.7, e); return yield* doneLoop([d], sr);
  }];
  R.rot = [LOW, function* (sr, r) {                       // pouring into glass: the vessel itself is a filter in the engine
    var d = buf0(6.1, sr), e = lfo(r, d.length, 3, 45, 0.35); yield* rush(d, sr, r, 'bp', 1100, 0.35, 0.4, e);
    yield* swarm(d, sr, r, 120, 300, 3200, -0.3, 0.12, 0.8, e); return yield* doneLoop([d], sr);
  }];
  R.nen = [LOW, function* (sr, r) {                       // a pool at noon: little waves against tiles
    var sec = 9.1, d = buf0(sec, sr), i; for (i = 0; i < 13; i++) { var L = 0.7 + 0.9 * r(), c = 260 + 330 * r(), g = 0.35 + 0.65 * r(); (function (L, c) { mixLoop(d, hiss(r, sr, L, 0, function (t) { return c * (1 + 0.5 * t / L); }, 1.1, function (t) { return pow(hump(0, L, t), 1.6); }), g * 0.5, r() * sec * sr); })(L, c); var q0 = (i + r()) / 13 * sec; for (var j = 0; j < 9; j++) bubble(d, sr, q0 + 0.55 * r(), 260 + 750 * r() * r(), 0.3 * r() * r() + 0.04, 0.22, true, 1.4); yield; }
    yield* rush(d, sr, r, 'bp', 500, 0.5, 0.05, lfo(r, d.length, 1, 12, 0.4)); return yield* doneLoop([d], sr);
  }];

  /* ---- drops, splashes, gurgles */
  function drop(f, rise, slow, two) { return function* (sr, r) { var x = buf0(0.3, sr); mix(x, burst(r, sr, 0.006, 0.0006, 'bp', 3800, 0.8, 3), 0.16); bubble(x, sr, 0.012, f, 1, rise, false, slow); if (two) bubble(x, sr, 0.06, f * 1.46, 0.35, rise, false, slow); return done(x, sr, 0.0006, 0.05); }; }
  R.gi1 = [S, drop(1080, 0.13, 2.3)]; R.gi2 = [S, drop(1420, 0.1, 2.6, true)]; R.gi3 = [S, drop(820, 0.16, 2.0, true)]; R.glu = [LOW, drop(430, 0.2, 1.5)];
  function lone(f) { return function* (sr, r) {            // one drop on the floor of an empty tank: the walls answer, late and long
    var x = buf0(2.7, sr), y = buf0(0.2, sr), i; mix(y, burst(r, sr, 0.008, 0.0006, 'bp', 2900, 0.8, 3), 0.3); bubble(y, sr, 0.008, f, 1, 0.1, false, 2.6); mix(x, y, 1);
    [[0.127, 0.34], [0.243, 0.25], [0.371, 0.17], [0.489, 0.12], [0.62, 0.08]].forEach(function (e) { bq(y, 'lp', 3600, 0.6, sr); mix(x, y, e[1], e[0] * sr); }); yield; bq(y, 'lp', 2600, 0.6, sr);
    for (i = 0; i < 330; i++) { var t = 0.05 + 2.3 * pow(r(), 1.5); mix(x, y, 0.1 * exp(-2.5 * t) * (r() < 0.5 ? -1 : 1) * (0.4 + r()), t * sr); if (i % 40 === 39) yield; } return done(x, sr, 0.0006, 0.3);
  }; }
  R.va1 = [LOW, lone(1240)]; R.va2 = [LOW, lone(930)];
  R.toe = [S, function* (sr, r) {                         // splash: slap, crown, rain of droplets
    var x = buf0(1.35, sr), i; mix(x, hiss(r, sr, 0.9, 0, function (t) { return 650 + 2300 * smooth(0, 0.22, t) - 900 * t; }, 0.7, function (t) { return smooth(0, 0.012, t) * (0.9 * exp(-7 * t) + 0.3 * hump(0.05, 0.6, t)); }), 1.5); tone(x, sr, 0, 0.2, function (t) { return 120 + 140 * exp(-30 * t); }, dec(0.17, 0.6)); yield;
    for (i = 0; i < 150; i++) { var t = 0.03 + 1.05 * pow(r(), 1.7); bubble(x, sr, t, 420 * pow(10, r()), 0.42 * r() * r() * (1.1 - t * 0.7), 0.13); if (i % 30 === 29) yield; } return done(x, sr, 0.002, 0.15);
  }];
  R.lac = [S, function* (sr, r) { var x = buf0(1.7, sr), i; for (i = 0; i < 85; i++) { var t = 0.01 + 1.45 * pow(r(), 1.2); bubble(x, sr, t, 1100 * pow(4.2, r()), (0.15 + 0.85 * r() * r()) * hump(-0.3, 1.7, t), 0.1, false, 1.7); if (i % 30 === 29) yield; } return done(x, sr, 0.002, 0.15); }];   // droplets falling back
  R.oc = [LOW, function* (sr, r) {                        // the last water finds the hole: glugs closer and closer, then a long slurp
    var x = buf0(2.9, sr), t = 0.03, i = 0; while (t < 1.75) { var f = (210 + 190 * r()) * (1 + 0.25 * t), L = 0.1 + 0.05 * r(), g = 0.6 + 0.4 * r(); (function (f, L) { tone(x, sr, t, L, function (u) { return f * (1 + 0.95 * u / L); }, function (u) { return g * pow(hump(-0.004, L, u), 0.8); }, 0.22); })(f, L); bubble(x, sr, t + 0.05, f * (2.5 + r()), 0.4, 0.2); mix(x, burst(r, sr, 0.07, 0.01, 'bp', 1000 + 500 * r(), 1.5, 2), 0.5, (t + 0.02) * sr); t += (0.24 - 0.085 * t) * jit(r, 0.28); if (i++ % 4 === 3) yield; }
    mix(x, hiss(r, sr, 1.2, 0, function (u) { return 520 + 1000 * u * u; }, 3.2, function (u) { return hump(-0.05, 1.2, u) * (0.5 + 0.5 * sin(TAU * (13 * u + 7 * u * u))); }), 1.5, 1.55 * sr); tone(x, sr, 1.6, 1.05, function (u) { return 260 + 330 * u * u + 40 * sin(TAU * 15 * u); }, function (u) { return 0.28 * hump(0, 1.05, u) * (0.5 + 0.5 * sin(TAU * (13 * u + 7 * u * u))); }, 0.5); for (i = 0; i < 6; i++) bubble(x, sr, 2.45 + 0.05 * i, 500 + 140 * i, 0.3, 0.2); return done(x, sr, 0.004, 0.2);
  }];

  /* ---- chrome, enamel, rubber, paper */
  R.cach = [S, function* (sr, r) { var x = buf0(0.5, sr); modes(x, sr, 0, 236, [[1, 0.8, 0.16, 0.002], [2.31, 0.7, 0.2, 0.0015], [4.17, 0.45, 0.24, 0.001], [6.9, 0.22, 0.16, 0.001], [10.3, 0.1, 0.1, 0.001]], 1); mix(x, burst(r, sr, 0.03, 0.001, 'bp', 1300, 0.7, 3), 0.9); return done(x, sr, 0.001, 0.1); }];
  function squeak(L, f0, f1) { return function* (sr, r) {  // stick and slip of a valve wheel
    var x = buf0(L + 0.03, sr), ph = 0, i, n = Math.round(L * sr), w = 0; for (i = 0; i < n; i++) { var t = i / sr; if (i % 90 === 0) w = r() - 0.5; ph += (f0 + (f1 - f0) * hump(-0.3 * L, 1.15 * L, t) + 60 * w) / sr; ph -= Math.floor(ph); x[i] = ((ph * 2 - 1) * 0.55 + (r() - 0.5) * 0.5) * pow(hump(-0.005, L, t), 0.8); }
    var y = new Float32Array(x); bq(x, 'bp', 1450, 3, sr); bq(y, 'bp', 2750, 4, sr); mix(x, y, 0.55); return done(x, sr, 0.003, 0.03);
  }; }
  R.rit1 = [S, squeak(0.2, 560, 900)]; R.rit2 = [S, squeak(0.16, 640, 1080)];
  function ratch(f) { return function* (sr, r) { var x = buf0(0.13, sr); mix(x, hiss(r, sr, 0.085, 'bp', 1500, 1.4, function (t) { return 0.5 * hump(-0.01, 0.085, t); }), 1); modes(x, sr, 0.018, f, [[1, 0.5, 0.05, 0.001], [1.83, 0.35, 0.045, 0.001], [3.1, 0.14, 0.03, 0.001]], 1); modes(x, sr, 0.052, f * 1.07, [[1, 0.25, 0.04, 0.001], [1.83, 0.2, 0.035, 0.001]], 1); return done(x, sr, 0.003, 0.03); }; }
  R.xo1 = [S, ratch(980)]; R.xo2 = [S, ratch(1130)]; R.xo3 = [S, ratch(890)];
  R.chuo = [S, function* (sr, r) { var x = buf0(2.1, sr); modes(x, sr, 0, 1046.5, [[0.5, 0.22, 1.9, 0.003], [1, 1, 1.9, 0.001], [1.004, 0.3, 1.7, 0.001], [1.19, 0.16, 1.0, 0.001], [2.01, 0.42, 1.1, 0.001], [2.74, 0.2, 0.6, 0.001], [3.9, 0.1, 0.3, 0.001]], 1); yield; mix(x, burst(r, sr, 0.01, 0.0008, 'bp', 4000, 0.8, 2), 0.25); return done(x, sr, 0.0008, 0.5); }];
  R.vit = [S, function* (sr, r) {                          // squeeze: quee – let go: ek
    var x = buf0(0.5, sr); tone(x, sr, 0, 0.19, function (t) { return 560 + 520 * smooth(0, 0.07, t) - 260 * smooth(0.1, 0.19, t) + 9 * sin(TAU * 38 * t); }, function (t) { return smooth(0, 0.018, t) * (1 - smooth(0.13, 0.19, t)); }, 1.3);
    tone(x, sr, 0.27, 0.12, function (t) { return 880 + 560 * t / 0.12; }, function (t) { return 0.5 * pow(hump(-0.01, 0.12, t), 0.8); }, 1.1); var y = new Float32Array(x); bq(x, 'bp', 1350, 1.3, sr); bq(y, 'bp', 2700, 2, sr); mix(x, y, 0.6);
    mix(x, hiss(r, sr, 0.2, 'bp', 2600, 0.8, function (t) { return 0.1 * hump(0, 0.2, t); }), 1); mix(x, hiss(r, sr, 0.2, 'bp', 1900, 0.9, function (t) { return 0.12 * hump(0, 0.2, t); }), 1, 0.25 * sr); return done(x, sr, 0.003, 0.05);
  }];
  R.ga = [S, function* (sr, r) { var x = buf0(0.12, sr); modes(x, sr, 0, 1560, [[1, 0.8, 0.05, 0.001], [2.4, 0.3, 0.03, 0.0008], [0.52, 0.35, 0.06, 0.0015]], 1); mix(x, burst(r, sr, 0.006, 0.0006, 'bp', 3000, 0.8, 2), 0.3); return done(x, sr, 0.0008, 0.03); }];     // a fingernail on a tile
  R.trang = [S, function* (sr, r) { var x = hiss(r, sr, 0.3, 0, function (t) { return 1000 + 3000 * t; }, 0.8, function (t) { return hump(0, 0.3, t) * (0.8 + 0.2 * sin(TAU * 37 * t)); }); return done(x, sr, 0.006, 0.05); }];
  R.bop = [S, function* (sr, r) { var x = buf0(0.15, sr); tone(x, sr, 0, 0.1, function (t) { return 380 + 700 * smooth(0, 0.08, t); }, function (t) { return hump(-0.01, 0.1, t); }, 0.1); bubble(x, sr, 0.05, 1500, 0.3, 0.15); return done(x, sr, 0.003, 0.02); }];
  R.ong = [LOW, function* (sr, r) { var x = hiss(r, sr, 0.8, 0, function (t) { return 260 + 1500 * t * t; }, 1.8, function (t) { return pow(smooth(0, 0.6, t), 1.5) * (1 - smooth(0.6, 0.8, t)); }); tone(x, sr, 0, 0.7, function (t) { return 95 + 120 * t; }, function (t) { return 0.035 * hump(0, 0.7, t); }, 0.6); return done(x, sr, 0.02, 0.1); }];   // pressure running up the pipe

  /* ---- the band at the pool bar */
  function hz(s) { return 261.6256 * st(s); }
  function vibes(s, L) { return function* (sr, r) { var f = hz(s), x = buf0(L, sr); modes(x, sr, 0, f, [[1, 1, L * 1.25, 0.004], [3.98, 0.16, L * 0.3, 0.002], [9.6, 0.035, 0.09, 0.001]], 1); yield; env(x, sr, function (t) { return 1 - 0.2 * smooth(0.05, 0.5, t) * (0.5 + 0.5 * sin(TAU * 4.9 * t)); }); mix(x, burst(r, sr, 0.014, 0.003, 'bp', 900, 0.8, 2), 0.1); return done(x, sr, 0.002, 0.3); }; }
  R.vb1 = [LOW, vibes(7, 2.1)]; R.vb2 = [LOW, vibes(16, 1.9)]; R.vb3 = [LOW, vibes(24, 1.5)];
  function pluck(s, L, bright, damp, body) { return function* (sr, r) {       // Karplus-Strong with fractional tuning and a wooden body
    var f = hz(s), n = Math.round(L * sr), x = new Float32Array(n), p = sr / f - 0.5, N = Math.floor(p - 0.3), fr = p - N, c = (1 - fr) / (1 + fr), i, e = noise(N, r), a1 = 0, y1 = 0, lp = 0, pk = Math.round(N * 0.22);
    for (i = 0; i < N; i++) { lp += (e[i] - lp) * bright; e[i] = lp; } var q = new Float32Array(N); for (i = 0; i < N; i++) q[i] = e[i] - 0.85 * e[(i + N - pk) % N]; var k = 0, last = 0, g = pow(0.001, 1 / (f * damp));
    for (i = 0; i < n; i++) { var v = q[k], av = 0.5 * (v + last) * g; last = v; var o = c * av + a1 - c * y1; a1 = av; y1 = o; q[k] = o; x[i] = v; if (++k === N) k = 0; if (i % CH === CH - 1) yield; }
    var b = new Float32Array(x); bq(b, 'bp', body, 1.2, sr); mix(x, b, 0.9); return done(x, sr, 0.0015, 0.2);
  }; }
  R.ny1 = [LOW, pluck(-5, 1.3, 0.42, 1.9, 210)]; R.ny2 = [LOW, pluck(3, 1.2, 0.45, 1.6, 230)]; R.ny3 = [LOW, pluck(13, 1.1, 0.5, 1.3, 400)];
  function bass(s) { return function* (sr, r) { var f = hz(s), x = buf0(1.15, sr), i; for (i = 1; i <= 9; i++) mode(x, sr, 0, f * i * (1 + 0.0004 * i * i), [0, 0.85, 0.62, 0.42, 0.26, 0.17, 0.11, 0.07, 0.05, 0.03][i], 1.5 / (1 + 0.42 * i), i * 1.1, 0.007); yield; mix(x, burst(r, sr, 0.03, 0.003, 'bp', 750, 0.8, 2.5), 0.12); return done(x, sr, 0.003, 0.15); }; }
  R.ba1 = [LOW, bass(-22)]; R.ba2 = [LOW, bass(-15)];
  function organ(s) { return function* (sr, r) { var f = hz(s), x = buf0(4.5, sr), a = [[1, 1], [2, 0.5], [3, 0.3], [4, 0.1], [6, 0.05]], i, q; for (q = 0; q < a.length; q++) { var w = TAU * f * a[q][0] / sr, h = a[q][1], p = r() * TAU, rot = TAU * 5.8 / sr; for (i = 0; i < x.length; i++) x[i] += h * sin(w * i + p + 0.06 * a[q][0] * sin(rot * i)) * (1 + 0.1 * sin(rot * i + q)); yield; } return done(x, sr, 0.03, 0.2); }; }
  R.or1 = [LOW, organ(0)]; R.or2 = [LOW, organ(10)];
  function shake(L, pk) { return function* (sr, r) { var n = Math.round(L * sr), x = new Float32Array(n), i; for (i = 0; i < n; i++) { var t = i / n; if (r() < 0.3) x[i] = (r() * 2 - 1) * (t < pk ? pow(t / pk, 2) : pow((1 - t) / (1 - pk), 2.2)); } bq(x, 'bp', 6200, 0.8, sr); return done(x, sr, 0.003, 0.02); }; }
  R.la1 = [S, shake(0.1, 0.55)]; R.la2 = [S, shake(0.075, 0.35)];
  R.gay = [S, function* (sr, r) { var x = buf0(0.11, sr); modes(x, sr, 0, 760, [[1, 0.8, 0.045, 0.001], [2.2, 0.5, 0.035, 0.001], [3.7, 0.2, 0.02, 0.001]], 1); mix(x, burst(r, sr, 0.01, 0.0008, 'bp', 2300, 0.8, 2), 0.35); return done(x, sr, 0.0008, 0.03); }];   // stick across the rim

  /* ------------------------------------------------------------------ one-shots: s(recipe, at, gain, rate, pan, wet, {lp, dur, fade}), k = semitones of the music's key so that bells agree with the band */
  function v(r, d) { return 1 + (r() * 2 - 1) * d; }
  function pick(r, a) { return a[Math.floor(r() * a.length) % a.length]; }
  function held(dur, a, b, lp) { return { dur: dur, fade: [a, b], lp: lp }; }
  var turn = 0, ONE = {
    luong: function (s, r) {
      s('rit1', 0, 0.2, v(r, 0.04), 0.15, 0.2); s('rit2', 0.23, 0.24, v(r, 0.04), 0.15, 0.2); s('cach', 0.42, 0.42, 0.9, 0.12, 0.25); s('ong', 0.3, 0.42, 1, 0.08, 0.1);
      s('gush', 0.92, 1.7, 1.06, -0.25, 0.25, held(2.9, 0.14, 1.7)); s('gush', 1.0, 1.5, 0.93, 0.3, 0.25, held(3.1, 0.22, 1.9)); s('chay', 0.95, 0.7, 0.95, 0.05, 0.2, held(2.3, 0.1, 1.5));
      s('toe', 0.98, 0.8, 0.82, -0.1, 0.35); s('toe', 1.34, 0.4, 1.05, 0.4, 0.35); s('toe', 1.8, 0.28, 1.2, -0.45, 0.35); [1.02, 1.2, 1.44, 1.75, 2.15].forEach(function (t, i) { s('glu', t, 0.7 - 0.09 * i, (0.5 + 0.09 * i) * v(r, 0.08), 0.3 * (i % 2 ? 1 : -1), 0.2); }); s('lac', 1.5, 0.3, 1, 0.25, 0.4); s('lac', 2.6, 0.2, 1.12, -0.3, 0.45); s('gi1', 4.1, 0.16, v(r, 0.1), 0.2, 0.5);
    },
    voi: function (s, r) { s('rit2', 0, 0.3, 1.12 * v(r, 0.05), 0.1, 0.15); s('cach', 0.15, 0.26, 1.5 * v(r, 0.04), 0.1, 0.15); s('toe', 0.25, 0.2, 1.5 * v(r, 0.05), 0, 0.25); s('chay', 0.19, 1.2, v(r, 0.06), 0, 0.2, held(1.25, 0.05, 0.75)); s('glu', 0.34, 0.18, v(r, 0.15), 0, 0.2); },
    dong: function (s, r) { s('chay', 0, 0.9, v(r, 0.06), 0, 0.2, held(0.4, 0.04, 0.2)); s('rit1', 0.1, 0.28, 1.2 * v(r, 0.05), 0.1, 0.15); s('cach', 0.34, 0.5, 1.05 * v(r, 0.04), 0.1, 0.2); s('gi1', 0.62, 0.34, v(r, 0.1), 0, 0.35); s('gi2', 1.02, 0.2, v(r, 0.1), 0, 0.4); },
    giot: function (s, r) { s(pick(r, ['gi1', 'gi2', 'gi3']), 0, 0.8, v(r, 0.16), (r() - 0.5) * 0.5, 0.4); },
    day: function (s, r, q, k) {
      for (var i = 0; i < 6; i++) s('glu', 0.065 * i, 0.16 + 0.04 * i, st(3 * i), -0.1, 0.15); s('chuo', 0.44, 0.5, st(k), 0.05, 0.35); s('chuo', 0.62, 0.34, st(k + 4), -0.15, 0.35); s('chuo', 0.8, 0.36, st(k + 7), 0.2, 0.35);
      s('chay', 0.45, 0.85, 1.12, -0.3, 0.3, held(2.5, 0.25, 1.5)); s('chay', 0.5, 0.75, 0.92, 0.35, 0.3, held(2.7, 0.35, 1.7)); s('lac', 0.75, 0.4, 1.1, -0.35, 0.4); s('lac', 1.5, 0.36, 0.95, 0.4, 0.4); s('toe', 0.46, 0.22, 1.35, 0, 0.3);
    },
    can: function (s, r) { s('oc', 0, 0.9, v(r, 0.04), 0, 0.3); s('va2', 3.0, 0.3, v(r, 0.06), 0.2, 0.1); },
    vit: function (s, r) { s('vit', 0, 0.7, v(r, 0.07), 0, 0.15); s('glu', 0.1, 0.1, 1.3, 0, 0.1); },
    keo: function (s, r) { s(['xo1', 'xo2', 'xo3', 'xo2'][turn++ % 4], 0, 0.7 * v(r, 0.15), v(r, 0.04), 0, 0.06); if (turn % 9 === 0) s('rit1', 0.01, 0.09, 1.3 * v(r, 0.1), 0, 0.1); },
    tick: function (s, r) { s('ga', 0, 0.7, v(r, 0.04), 0, 0.06); },
    pop: function (s, r) { s('bop', 0, 0.7, v(r, 0.08), 0, 0.08); },
    page: function (s, r) { s('trang', 0, 0.7, v(r, 0.06), 0.05, 0.06); s('ga', 0.24, 0.12, 0.6, 0.1, 0.05); },
    bao: function (s, r, q, k) { s('vb1', 0, 0.7, st(k + 9 - 7), 0, 0.25); s('vb1', 0.26, 0.66, st(k + 4 - 7), 0, 0.25); s('gi3', 0.52, 0.16, 0.8, 0, 0.35); }
  };
  /* ------------------------------------------------------------------ music: an own tune, straight eighths, for vibraphone, nylon guitar, upright bass, organ, shaker, rim. Semitones from C4: [beat, note, length] */
  var TUNE = {
    A: [[[0.5, 16, 0.5], [1, 19, 0.5], [1.5, 21, 1.5], [3, 14, 1]], [[0.5, 16, 0.5], [1, 12, 2], [3.5, 11, 0.5]], [[0, 9, 1], [1, 12, 0.5], [1.5, 16, 2], [3.5, 19, 0.5]], [[0, 20, 1.5], [1.5, 19, 0.5], [2, 14, 2]], [[0.5, 19, 0.5], [1, 23, 0.5], [1.5, 21, 1.5], [3, 19, 0.5], [3.5, 18, 0.5]], [[0, 16, 1.5], [1.5, 13, 0.5], [2, 10, 2]], [[0.5, 9, 0.5], [1, 14, 0.5], [1.5, 17, 0.5], [2, 16, 2]], [[0, 11, 1.5], [1.5, 16, 2.5]]],
    B: [[[0, 21, 1.5], [1.5, 19, 0.5], [2, 16, 1], [3.5, 12, 0.5]], [[0, 14, 1.5], [1.5, 17, 2]], [[0.5, 14, 0.5], [1, 19, 1], [2.5, 16, 0.5], [3, 11, 1]], [[0, 10, 1.5], [1.5, 14, 2]], [[0.5, 12, 0.5], [1, 9, 0.5], [1.5, 16, 1.5], [3, 14, 1]], [[0, 12, 1.5], [1.5, 9, 0.5], [2, 5, 2]], [[0.5, 7, 0.5], [1, 9, 0.5], [1.5, 14, 2.5]], []],
    C: [[], [[1.5, 21, 0.5], [2, 16, 2]], [], [[1.5, 17, 0.5], [2, 11, 2]], [[2.5, 7, 0.5], [3, 14, 1]], [[0, 12, 2]], [[1, 15, 0.5], [1.5, 19, 2]], [[1.5, 14, 0.5], [2, 12, 2]]]
  };
  // bass root, bass fifth, four strings of the guitar
  var CHORD = { C: [-24, -17, -8, -3, 2, 7], Am: [-15, -20, -5, 0, 4, 11], F: [-19, -24, -8, -3, 0, 7], Bb: [-14, -19, -4, 2, 7, 10], Em: [-20, -13, -5, 2, 4, 11], A: [-15, -20, -5, 1, 4, 10], Dm: [-22, -15, -7, 0, 4, 9], G: [-17, -22, -7, -1, 4, 9], Fm: [-19, -24, -4, 2, 5, 8], Eb: [-21, -14, -5, 2, 5, 10], Ab: [-16, -21, -5, 0, 3, 10], Gs: [-17, -22, -7, 0, 2, 9] };
  var HAR = { A: 'C Am F Bb Em A Dm G', B: 'F Fm Em Eb Dm Gs C C', C: 'Dm G Dm G C Am Ab Gs', D: 'C Bb C Bb Am F Dm Gs' }, hk; for (hk in HAR) HAR[hk] = HAR[hk].split(' ');
  // guitar: two bars of eighths; o = pinch, . = rest, 1-4 = one string
  var GTR = { bossa: ['o..o..o.', '..o..o..'], rai: ['o.2.3.4.', '3.2.4.3.'], thua: ['o..o....', '..o...3.'], im: ['o.......', '........'] };
  // form: chords, lead, guitar, organ, drums, bars. People are thinking: half of it has no melody
  var SECS = [['D', 0, 'bossa', 0, 1, 4], ['A', 'vb', 'bossa', 0, 2, 8], ['A', 0, 'rai', 1, 2, 8], ['B', 'ny', 'thua', 1, 2, 8], ['C', 'vb', 'bossa', 0, 2, 8], ['D', 0, 'rai', 0, 1, 8], ['A', 'og', 'bossa', 0, 2, 8], ['B', 'vb', 'bossa', 1, 2, 8], ['C', 0, 'thua', 1, 1, 8]];
  var BPM = 116, KEYS = [0, -2, 3, 1, -3, 2];
  var BAND = ['vb1', 'vb2', 'vb3', 'ny1', 'ny2', 'ny3', 'ba1', 'ba2', 'or1', 'or2', 'la1', 'la2', 'gay'];

  /* ------------------------------------------------------------------ gains (dB), written by dev/sound-render.js … trim write */
  var TRIM = /*TRIM*/{"o_luong":-16,"o_voi":-16.3,"o_dong":-13,"o_giot":-17.1,"o_day":-12.2,"o_can":-21.8,"o_vit":-18.5,"o_keo":-16.4,"o_tick":-14,"o_pop":-19.1,"o_page":-17.4,"o_bao":-23.5,"flow":-20.2,"music":-10.1}/*END*/;
  var CAP = 9.0e6, KEEP = { ga: 1, bop: 1, trang: 1, xo1: 1, xo2: 1, xo3: 1 };
  var WARM = ['ga', 'bop', 'xo1', 'xo2', 'xo3', 'trang', 'nen', 'gi1', 'gi2', 'gi3', 'gush', 'chay', 'rot', 'rit1', 'rit2', 'cach', 'ong', 'toe', 'lac', 'glu'].concat(BAND), tk;
  for (tk in R) if (WARM.indexOf(tk) < 0) WARM.push(tk);

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */

  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var cnt = { sfx: 0, wat: 0, mus: 0 }, loops = {}, mus = null, old = [];

    /* graph: sounds + water (duck) + band (duck) + tiled room -> limiter -> soft clip (-9.3) -> master (mute) -> out */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function shaper(knee, top, to) { var s = ctx.createWaveShaper(), c = new Float32Array(4097), i; for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); c[i] = (u < 0 ? -1 : 1) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } s.curve = c; s.connect(to); return s; }
    function filt(type, f, q, to, db) { var n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (db) n.gain.value = db; n.connect(to); return n; }
    var master = gain(1, ctx.destination), clip = shaper(0.23, 0.34, master);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var felt = filt('highpass', 48, 0.6, filt('peaking', 2400, 0.7, lim, 1.5));
    var sfx = gain(1, felt), under = gain(1, felt), bed = gain(1, under), wetS = gain(1), wetU = gain(1), revOn = false;

    function reverb() {                                  // tiled walls and a wet floor: bright, hard first echoes, a slight flutter; one convolver for all
      if (revOn) return; revOn = true;
      var sr = ctx.sampleRate, n = Math.round(1.3 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), y, i, s = 0; bq(x, 'lp', 5200, 0.6, sr); bq(x, 'hp', 260, 0.7, sr); y = new Float32Array(x); bq(y, 'lp', 1700, 0.6, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] = (x[i] * exp(-t * 8.5) + y[i] * 0.9 * exp(-t * 4.6)) * smooth(0.004, 0.045, t) * (1 - smooth(0.9, 1.3, t)); }
        [[0.0113, 0.6], [0.0174, -0.5], [0.0262, 0.45], [0.0371, 0.4], [0.0493, -0.33], [0.0742, 0.28], [0.0989, 0.2], [0.1237, 0.14], [0.1484, 0.1]].forEach(function (q, k) { var p = Math.round((q[0] + c * 0.0017 * (k % 3 + 1)) * sr); for (var j = 0; j < 4; j++) x[p + j] += q[1] * [0.4, 0.8, 0.6, 0.2][j]; });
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
    var LOOPED = { gush: 1, chay: 1, rot: 1, nen: 1 };
    var MAX = { sfx: 56, wat: 20, mus: 76 };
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
    function lay(fn, g, q) { var L = []; fn(function (name, at, gn, rate, pan, wet, o) { L.push([name, at, gn * g, rate || 1, pan || 0, wet || 0, o || {}]); }, r, q || {}, mus ? mus.key : 0); return L; }
    function spill(L, t, p, rate, kind, to, wetTo, stretch) { L.forEach(function (q) { var o = q[6], w = { k: kind, to: to, wetTo: wetTo, g: q[2], rate: q[3] * rate, pan: clamp(q[4] + p, -1, 1), wet: q[5], lp: o.lp }; if (o.dur) { w.dur = o.dur; w.at = o.fade[0]; w.rel = o.fade[1]; } voice(q[0], t + (stretch ? stretch(q[1]) : q[1]), w); }); }
    function names(L) { var o = {}; L.forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); }
    var lastAt = {}, pends = [];
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    self.play = function (name, o) {
      if (!own(ONE, name)) return false; o = o || {}; var asked = ctx.currentTime, t = num(o.at, asked); var ago = t - (lastAt[name] === undefined ? -9 : lastAt[name]), soft = name === 'keo' || name === 'tick' ? 1 : 0.4 + 0.6 * clamp(ago / 1.5, 0, 1); if (ago < 0.04) return true; lastAt[name] = t;      // months racing by: the same sound again and again gets softer
      if (name === 'luong') self.duck(3200, 0.5); else if (name === 'day') self.duck(2200, 0.6);
      var L = lay(ONE[name], db('o_' + name) * clamp(num(o.gain, 1), 0, 1.6) * soft, o), N = names(L);
      function go() { if (ctx.currentTime - asked < 0.6) spill(L, t + Math.max(0, ctx.currentTime - asked), clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3), 'sfx', sfx, wetS); }
      if (opt.sync || N.every(has)) go(); else { pends.push({ names: N, go: go }); first(N); } return true;
    };
    self.pending = function () { return pends.length > 0 || !!mus && !mus.on; };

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

    /* ---- the water: every stream is two copies of a loop, apart in place, pitch and time, so that nothing is heard twice; drops and glugs are single events */
    var wat = null, fill = 0, rest = 0, lastT = 0, evD = 0, evG = 0, evV = 0, sway = [1, 1, 1], swayAt = 0;
    self.flow = function (o) { wat = o && typeof o === 'object' ? { vao: clamp(num(o.vao, 0), 0, 1), ra: clamp(num(o.ra, 0), 0, 1), muc: clamp(num(o.muc, 0), 0, 1), can: clamp(num(o.can, 0), 0, 1), day: typeof o.day === 'number' && isFinite(o.day) ? clamp(o.day, 0, 1) : -1 } : null; };
    function W(name, t, g, rate, pan, wet, lp) { if (opt.sync || want(name)) voice(name, t, { k: 'wat', to: bed, wetTo: wetU, g: g, rate: rate, pan: pan, wet: wet * g, lp: lp }); }
    function water(t) {
      var w = wat || { vao: 0, ra: 0, muc: 0, can: 0, day: -1 }, on = wat ? 1 : 0, g = db('flow') * on, dt = clamp(t - lastT, 0, 1), dry = w.can * w.can * w.can; lastT = t;
      var i = pow(w.vao, 0.7), o = pow(w.ra, 0.7) * (1 - 0.8 * dry), m = pow(w.muc, 0.7);
      if (t > swayAt) { swayAt = t + 1.2 + 2.5 * r(); sway = [v(r, 0.14), v(r, 0.18), v(r, 0.14)]; for (var q in loops) loops[q].s.playbackRate.setTargetAtTime(loops[q].rate * v(r, 0.07), t, 0.8); }      // no loop ever comes round at the same speed
      if (w.muc > 0.02) { rest = 0; fill = Math.min(0.97, fill + dt * (0.03 + 0.07 * w.muc) * (1.05 - fill)); } else if ((rest += dt) > 1.5) fill = 0;      // a new vessel starts low
      var h = w.day >= 0 ? w.day : fill, f = 343 / 4 / (0.33 - 0.27 * h);                       // the air above the water: a pipe closed at one end
      loop('nenL', 'nen', g * 0.3 * (1 - dry) * (1 - 0.5 * i), 2600, 0.8, 1, bed, -0.5, 0, 0, 0.3); loop('nenR', 'nen', g * 0.3 * (1 - dry) * (1 - 0.5 * i), 2600, 0.8, 0.87, bed, 0.5, 0, 0, 0.3);
      loop('gL', 'gush', g * 1.0 * i * sway[0], 1300 + 4500 * i, 0.2, 1.03, bed, -0.4, 0, 0, 0.16); loop('gR', 'gush', g * 0.9 * i * sway[1], 1300 + 4500 * i, 0.25, 0.9, bed, 0.35, 0, 0, 0.16);
      loop('cL', 'chay', g * 0.5 * o * sway[1], 2600 + 6000 * o, 0.15, 1, bed, 0.55, 0, 0, 0.18); loop('cR', 'chay', g * 0.44 * o * sway[2], 2600 + 6000 * o, 0.2, 0.86, bed, -0.25, 0, 0, 0.18);
      loop('v1', 'rot', g * 1.9 * m * sway[0], f, 0.2, 1, bed, 0.2, 'bandpass', 5, 0.2); loop('v3', 'rot', g * 1.2 * m * sway[2], 3 * f, 0.2, 0.93, bed, 0.1, 'bandpass', 6, 0.2); loop('v0', 'rot', g * 0.26 * m, 3500, 0.2, 1.1, bed, 0.25, 0, 0, 0.1);
      if (!wat) { evD = evG = evV = 0; return; }
      var any = Math.max(i, o, m); if (!evD) evD = t + 0.3; if (!evG) evG = t + 0.2; if (!evV) evV = t + 0.5; if (evD < t - 1) evD = t; if (evG < t - 1) evG = t; if (evV < t - 1) evV = t;
      while (evD < t + 0.35) { var far = r(); if (r() > dry) W(pick(r, ['gi1', 'gi2', 'gi3']), evD, g * (0.16 + 0.55 * any * r()) * (1 - 0.6 * far), v(r, 0.32), (r() * 2 - 1) * 0.8, 0.5 + 0.9 * far, 6500 - 3500 * far); evD += -Math.log(1 - 0.98 * r()) / (0.45 + 5 * any) + 0.06; }
      while (evG < t + 0.35) { if (m > 0.05) W('glu', evG, g * 0.75 * m * (0.3 + 0.7 * r()), clamp(f / 430 * v(r, 0.18), 0.5, 3.6), 0.2 + 0.2 * (r() - 0.5), 0.3); else if (i > 0.1) W('glu', evG, g * 0.6 * i * (0.3 + 0.7 * r()), 0.6 + 0.9 * r(), (r() * 2 - 1) * 0.6, 0.3); evG += 0.08 + 0.5 * r() * r(); }
      while (evV < t + 0.35) { if (w.can > 0.35) W(r() < 0.6 ? 'va1' : 'va2', evV, g * 1.1 * smooth(0.35, 0.95, w.can) * (1 - 0.6 * any) * (0.4 + 0.6 * r()), v(r, 0.15), (r() * 2 - 1) * 0.45, 0.12); evV += 1.5 + 2.6 * r() * (r() < 0.25 ? 1.6 : 1); }
    }

    /* ---- the band */
    function M(name, t, g, rate, pan, wet, more) { var o = { k: 'mus', g: g, rate: rate, pan: pan, wet: wet, to: mus.dry, wetTo: mus.wet }; for (var q in more) o[q] = more[q]; voice(name, t, o); }
    function held1(len, a, b) { return { dur: Math.max(0.09, len), at: a, rel: b }; }
    function near(s, L, t, g, pan, wet, h) { var b = L[0], i; for (i = 1; i < L.length; i++) if (Math.abs(L[i][1] - s) < Math.abs(b[1] - s)) b = L[i]; M(b[0], t, g, st(s - b[1]), pan, wet, h); }
    var VB = [['vb1', 7], ['vb2', 16], ['vb3', 24]], NY = [['ny1', -5], ['ny2', 3], ['ny3', 13]], BA = [['ba1', -22], ['ba2', -15]], OR = [['or1', 0], ['or2', 10]];
    function nylon(s, t, len, g, pan) { near(s, NY, t, g, pan === undefined ? -0.3 : pan, 0.12, held1(Math.min(len, 0.95), 0.0015, 0.09)); }
    function upright(s, t, len, g) { near(s, BA, t, g, 0.04, 0.03, held1(Math.min(len, 0.95), 0.003, 0.08)); }
    function pipe(s, t, len, g) { near(s, OR, t, g, 0.36, 0.2, held1(Math.min(len, 3.6), 0.06, 0.16)); }
    var PLAY = {
      vb: function (s, t, len, g) { near(s, VB, t, g * 0.75, 0.16, 0.28, held1(Math.min(len + 0.35, 1.4), 0.002, 0.3)); },
      ny: function (s, t, len, g) { nylon(s > 16 ? s - 12 : s, t, len * 1.1, g * 1.15, 0.05); },
      og: function (s, t, len, g) { near(s - 12, OR, t, g * 0.5, 0.25, 0.25, held1(Math.min(len * 0.92, 2.5), 0.025, 0.07)); }
    };
    function section() {
      var n = SECS.length, q = SECS[mus.sec % n].slice(), round = Math.floor(mus.sec / n); if (mus.sec % n === 0) mus.key = KEYS[round % KEYS.length]; mus.sec++;
      if (round) { if (q[1]) q[1] = r() < 0.25 ? 0 : pick(r, ['vb', 'vb', 'ny', 'og']); q[2] = q[1] === 'ny' ? 'thua' : pick(r, ['bossa', 'bossa', 'rai', 'thua']); q[3] = q[1] !== 'og' && r() < 0.45 ? 1 : 0; q[4] = pick(r, [1, 2, 2, 3]); }   // later rounds: other hands on the same tune
      mus.s = q; mus.k = 0; mus.n = q[5]; mus.vary = round > 0;
    }
    function bar1() {
      if (!mus.s || mus.k >= mus.n) section();
      var q = mus.s, k = mus.k++, t0 = mus.t0, har = HAR[q[0]], c = CHORD[har[k % har.length]], nx = CHORD[har[(k + 1) % har.length]], tune = q[1] && TUNE[q[0]], line = tune ? tune[k] : null, K = mus.key, BT = 60 / BPM, last = k === mus.n - 1, i; mus.bars++;
      function when(b, late) { return Math.max(t0, t0 + b * BT + (b % 1 ? 0.007 : 0) + (late || 0) + (r() - 0.5) * 0.01); }
      if (line) line.forEach(function (n) { if (mus.vary && n[0] % 1 && r() < 0.1) return; PLAY[q[1]](n[1] + K, when(n[0], 0.01), n[2] * BT, 0.27 * (n[0] % 1 ? 0.86 : 1) * v(r, 0.1)); });
      upright(c[0] + K, when(0), BT * 1.35, 0.38 * v(r, 0.06)); upright(c[1] + K, when(1.5), BT * 0.4, 0.2 * v(r, 0.1)); upright(c[1] + K, when(2), BT * 1.3, 0.32 * v(r, 0.06));
      if (r() < 0.7) { var ap = nx[0] + (nx[0] > c[1] ? -2 : nx[0] < c[1] ? 2 : 0); upright((r() < 0.5 ? ap : c[0]) + K, when(3.5), BT * 0.4, 0.22 * v(r, 0.1)); }
      var pat = GTR[q[2]][k % 2]; for (i = 0; i < 8; i++) { var z = pat[i], tt = when(i / 2); if (z === 'o') { var gg = 0.17 * v(r, 0.12) * (line ? 0.85 : 1); [2, 3, 4, 5].forEach(function (x, j) { nylon(c[x] + K, tt + 0.007 * j, BT * (q[2] === 'im' ? 2 : 1.15), gg); }); } else if (z !== '.') nylon(c[+z + 1] + K, tt, BT * 1.4, 0.21 * v(r, 0.12)); }
      if (q[3] && k % 2 === 0) [3, 4, 5].forEach(function (x) { pipe(c[x] + K, when(0, 0.02), 3.7 * BT, 0.05); }); else if (q[3]) [3, 4, 5].forEach(function (x) { pipe(c[x] + K, when(0, 0.02), 1.2 * BT, 0.05); pipe(c[x] + K, when(2.5, 0.01), 0.4 * BT, 0.055); });
      for (i = 0; i < 8; i++) M(i % 2 ? 'la2' : 'la1', when(i / 2, -0.03), (i % 4 === 2 ? 0.085 : i % 2 ? 0.04 : 0.058) * v(r, 0.15), v(r, 0.04), -0.42, 0.04);
      if (q[4] >= 2) (k % 2 ? [1, 2.5] : q[4] === 3 ? [0, 1.5, 3] : [1.5, 3]).forEach(function (b) { M('gay', when(b), 0.07 * v(r, 0.15), v(r, 0.02), 0.3, 0.2); });
      if (!(line && line.length) && k % 4 === 3 && r() < 0.6) [[1, c[5] + 12], [1.5, c[4] + 12], [2.5, c[3] + 12]].forEach(function (n) { PLAY.vb(n[1] + K, when(n[0]), BT, 0.13); });      // an idle answer from the vibraphone
      if (last && r() < 0.5) [0, 1, 2, 3].forEach(function (j) { PLAY.vb(c[2 + j] + 12 + K, when(3) + 0.055 * j, 0.4, 0.1); });
      mus.t0 += 4 * BT;
    }
    function off(tc) { var t = ctx.currentTime; [mus.dry, mus.wet].forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tc); }); mus.dead = t + 9 * tc + 1.2; old.push(mus); mus = null; }
    self.music = function (b) {
      b = b === true; if (b === !!mus) return; if (!b) { off(0.35); return; }
      mus = { dry: gain(1, under), wet: gain(1, wetU), sec: opt.sec || 0, k: 0, n: 0, bars: 0, key: 0, t0: 0, on: false }; if (!opt.sync) first(BAND);
    };
    function play(t) {
      if (!mus || !mus.on && !opt.sync && !BAND.map(want).every(Boolean)) return;       // nobody starts before everybody is there
      if (!mus.on) { mus.on = true; mus.t0 = t + (old.length ? 0.4 : 0.1); var g = db('music'); mus.dry.gain.value = g; mus.wet.gain.value = g; }
      if (mus.t0 < t - 0.05) mus.t0 = t + 0.1; while (mus.t0 < t + 0.6) bar1();
    }

    /* ---- public */
    self.pump = function () {
      var t = ctx.currentTime; if (wat || Object.keys(loops).length) water(t); play(t);
      old = old.filter(function (o) { if (o.dead > t) return true; o.dry.disconnect(); o.wet.disconnect(); return false; });
    };
    self.duck = function (ms, to) { var t = ctx.currentTime; [under, wetU].forEach(function (g) { var p = g.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.35), t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); }); };
    function sw(g, b, now) { var p = g.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); }
    self.mute = function (b, now) { sw(master, b, now); };
    self.prepare = function (n) { if (own(ONE, n)) first(names(lay(ONE[n], 1))); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx, wat: cnt.wat, mus: cnt.mus, loops: Object.keys(loops).length, buses: old.length, buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), flow: wat, fill: +fill.toFixed(3), music: mus ? (mus.s ? mus.s[0] + ':' + mus.k : 'wait') : '' }; };
  }


  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, watch = 0, waiting = [], W = { flow: null, music: false, ses: 'ambient' }, seen = -1, stuck = 0;
  function safe(f) { try { return f(); } catch (e) { if (Nuoc.Sound && Nuoc.Sound.debug && root.console) console.warn('Nuoc.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }   // also from iOS 'interrupted'; refused: the next touch or the watchdog tries again
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function apply() { safe(function () { eng.flow(W.flow); eng.music(W.music); }); }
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
      watch = setInterval(function () { if (started) onTouch(); }, 4000);                       // after a phone call nobody touches the screen, but the water runs on
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  function set(k, x, f) { W[k] = x; if (eng && ctx.state === 'running' && !muted) safe(f); }
  Nuoc.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), debug: false,
    setMuted: function (b) {
      muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); });
      if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); }
    },
    play: function (n, o) { ask(n, o); },
    flow: function (o) { set('flow', o && typeof o === 'object' ? { vao: o.vao, ra: o.ra, muc: o.muc, can: o.can, day: o.day } : null, function () { eng.flow(W.flow); }); },
    music: function (b) { b = !!b; var n = b !== W.music; set('music', b, function () { eng.music(b); }); if (n) poke(); },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    prepare: function (n) { if (eng) safe(function () { eng.prepare(n); }); },
    session: function (t) { W.ses = t === 'playback' ? 'playback' : 'ambient'; if (ctx) session(); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _ONE: ONE, _TRIM: TRIM
  };
})(typeof window !== 'undefined' ? window : globalThis);
