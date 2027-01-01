/* Bảy giờ ăn cơm – Com.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), played with a few nodes each.
 *   Com.Sound.unlock()                      inside a tap / click / key handler, as often as you like. Whatever was asked before (viec, stove, music, alarm) starts then
 *   Com.Sound.setMuted(b) .isMuted()        everything; .alarmOnly(b): everything except the alarms
 *   Com.Sound.play(name [, {gain, pitch, pan}])        names: Com.Sound.names = tick xong tiep pop page mam sai
 *   Com.Sound.viec(id [, {on}])             loop of one action of C.VIEC; a new id crossfades; viec(null) or {on: false} stops. After 40 s it steps back by 5 dB. Hands work on the beat of the music
 *   Com.Sound.stove(level 0..1, boil 0..1)  pots in the background: level = how much is on the fire, boil = simmer .. rolling boil; stove(0) = off
 *   Com.Sound.alarm('vot' | 'nhac' | 'com' | null)     repeats until alarm(null); everything else steps back meanwhile. A lesser one never replaces a greater (vot > com > nhac). Same kind again: no effect, so it may be called every frame
 *   Com.Sound.music(bool)  .duck(ms = 1500; 0 = back now)  .prepare(name or action)  .stats()
 *   Com.Sound.session('ambient' | 'playback')          iOS 17+: ambient (default) mixes with the user's own music but obeys the silent switch, ALARMS TOO; playback sounds anyway and stops other music
 * Output cannot exceed -9.3 dBFS, with an alarm -6. Buffers stay under 10 MB. No exception leaves this file. The engine is shared with ../an/js/sound.js. */
(function (root) {
  'use strict';
  var Com = root.Com = root.Com || {};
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
    for (i = 0; i < n; i++) { var t = i / sr; ph += f0(t) / sr; if (ph >= 1) ph -= 1; var g = ph < 0.6 ? sin(PI * ph / 0.6) * sin(PI * ph / 0.6) : 0; lp += (g - lp) * 0.5; y[i] = (g - lp) * 3 + (r() - 0.5) * air; }
    [1, 0.75, 0.35].forEach(function (a, q) { var z = new Float32Array(y); sweep(z, sr, function (t) { return F(t)[q]; }, [5, 8, 9][q]); for (k = 0; k < n; k++) x[o + k] += z[k] * a * am(k / sr) * Math.min(1, k / 60, (n - k) / 120); });
    return x;
  }
  function bubble(sr, f, sec, rise) {                     // a bubble sings higher as it meets the surface
    var n = Math.round(sec * sr), x = new Float32Array(n), ph = 0; for (var i = 0; i < n; i++) { var u = i / n; ph += TAU * f * (1 + rise * u * u) / sr; x[i] = sin(ph) * Math.min(1, u * 9) * exp(-4.2 * u) * (1 - u); } return x;
  }
  function* bubbles(d, sr, r, rate, f0, f1, s0, s1, rise) {
    var n = Math.round(rate * d.length / sr); for (var i = 0; i < n; i++) { var q = pow(r(), 1.3), f = f0 * pow(f1 / f0, q); mixLoop(d, bubble(sr, f, s1 + (s0 - s1) * q, rise * (0.6 + 0.8 * r())), (0.25 + 0.75 * r() * r()) * pow(f0 / f, 0.35), r() * d.length); if (i % 60 === 59) yield; }
  }
  function* bed(sr, r, sec, list) { var d = new Float32Array(Math.round(sec * sr)); for (var i = 0; i < list.length; i++) { var q = list[i], x = yield* noises(d.length, r); yield* bqs(x, q[0], q[1], q[2], sr); mix(d, x, q[3]); yield; } return d; }

  /* ---- beds */
  R.nuoc = [LOW, function* (sr, r) { var d = yield* bed(sr, r, 5.3, [['bp', 620, 0.6, 0.5], ['bp', 1900, 0.5, 0.42]]); scale(d, 0.9); yield* bubbles(d, sr, r, 75, 380, 2100, 0.022, 0.07, 0.35); return yield* doneLoop([d], sr); }];
  R.xeo = [LOW, function* (sr, r) {                       // oil: a soft hiss made of thousands of tiny pops
    var N = Math.round(6.1 * sr), d = new Float32Array(N), c = new Float32Array(N), nz = yield* noises(N, r), i, g = 1, e = 1; for (i = 0; i < N; i++) { if (i % 90 === 0) g = 0.35 + 1.1 * r() * r(); e += (g - e) * 0.02; d[i] = nz[i] * e; if (r() < 0.011) c[i] = (r() * 2 - 1) * (r() < 0.04 ? 9 : 3); } yield;
    yield* bqs(d, 'bp', 3300, 0.55, sr); yield* bqs(c, 'bp', 2300, 1.2, sr); mix(d, c, 1); yield* bqs(d, 'lp', 5600, 0.6, sr); var l = yield* bed(sr, r, 6.1, [['bp', 700, 0.7, 0.2]]); mix(d, l, 1); return yield* doneLoop([d], sr);
  }];
  R.soi = [LOW, function* (sr, r) { var d = yield* bed(sr, r, 5.7, [['lp', 300, 0.7, 0.55], ['bp', 950, 0.6, 0.2]]); yield* bubbles(d, sr, r, 52, 300, 1400, 0.035, 0.1, 0.5); return yield* doneLoop([d], sr); }];
  R.liu = [LOW, function* (sr, r) { var d = yield* bed(sr, r, 7.3, [['lp', 300, 0.6, 0.12], ['bp', 1400, 0.5, 0.03]]); yield* bubbles(d, sr, r, 8, 260, 980, 0.055, 0.14, 0.75); return yield* doneLoop([d], sr); }];
  R.hoi = [LOW, function* (sr, r) { var d = yield* bed(sr, r, 4.9, [['bp', 2900, 0.5, 0.6], ['bp', 1100, 0.6, 0.3]]); for (var i = 0; i < d.length; i++) { var w = TAU * i / d.length; d[i] *= 0.7 + 0.2 * sin(3 * w) + 0.12 * sin(7 * w + 1); } return yield* doneLoop([d], sr); }];

  /* ---- hands and things; wool under everything, so no edge is sharp */
  function wood(f, k) { return function* (sr, r) { var x = buf0(0.2, sr); modes(x, sr, 0, f, [[1, 1, 0.09, 0.002], [1.58, 0.7, 0.065, 0.002], [2.72, 0.4, 0.04, 0.0015], [4.4, 0.16, 0.025, 0.001]], 1); mix(x, burst(r, sr, 0.02, 0.0015, 'bp', f * 5, 0.8, 3), k); return done(x, sr, 0.0015, 0.04); }; }
  function bowl(f, t, soft) { return function* (sr, r) { var x = buf0(t + 0.05, sr); modes(x, sr, 0, f, [[1, 1, t, 0.002], [1.013, 0.3, t * 0.8, 0.003], [2.37, 0.42, t * 0.5, 0.002], [3.9, 0.16, t * 0.25, 0.001]], 1); modes(x, sr, 0, 290, [[1, 0.35, 0.05, 0.002]], 1); mix(x, burst(r, sr, 0.008, 0.001, 'bp', 2100, 0.8, 2), soft); return done(x, sr, 0.0012, 0.05); }; }
  R.cat = [S, function* (sr, r) {                         // knife: a crisp stalk, then the board
    var x = buf0(0.2, sr); mix(x, burst(r, sr, 0.03, 0.006, 'bp', 2600, 0.9, 2), 0.5); modes(x, sr, 0.014, 235, [[1, 0.8, 0.09, 0.002], [1.66, 0.7, 0.07, 0.002], [2.9, 0.4, 0.04, 0.0015]], 1); mix(x, burst(r, sr, 0.025, 0.001, 'bp', 1100, 0.8, 3), 0.7, 0.014 * sr); return done(x, sr, 0.002, 0.04);
  }];
  R.thot = [S, wood(205, 0.55)]; R.dua = [S, wood(760, 0.25)];                                   // board; a pair of chopsticks
  R.bat = [S, bowl(1180, 0.3, 0.25)]; R.to = [S, bowl(690, 0.36, 0.3)];                          // small bowl, big bowl
  R.danh = [S, function* (sr, r) { var x = hiss(r, sr, 0.13, 0, function (t) { return 1500 + 1300 * sin(PI * t / 0.13); }, 0.9, function (t) { return pow(hump(0, 0.13, t), 1.5); }); scale(x, 0.5); tone(x, sr, 0.03, 0.07, function (t) { return 420 + 1700 * t; }, function (t) { return 0.3 * hump(0, 0.07, t); }); modes(x, sr, 0.055, 1020, [[1, 0.16, 0.05, 0.002], [2.3, 0.08, 0.03, 0.002]], 1); return done(x, sr, 0.004, 0.02); }];   // one turn of the whisk through egg
  R.nao = [S, function* (sr, r) {                         // peeler: a long curl
    var n = Math.round(0.36 * sr), x = noise(n, r), g = 0, i; for (i = 0; i < n; i++) { if (i % 210 === 0) g = 0.55 + 0.45 * r(); var t = i / sr; x[i] *= (0.7 + 0.3 * sin(TAU * 74 * t)) * g * pow(hump(-0.01, 0.35, t), 0.8); } sweep(x, sr, function (t) { return 1250 + 3600 * t; }, 1.3); bq(x, 'lp', 4300, 0.6, sr); return done(x, sr, 0.006, 0.03);
  }];
  R.be = [S, function* (sr, r) { var x = buf0(0.13, sr); [0, 0.011, 0.019].forEach(function (t, i) { mix(x, burst(r, sr, 0.022, 0.001, 'bp', 1250 + 420 * i, 1.6, 3), [0.6, 1, 0.5][i], t * sr); }); modes(x, sr, 0.011, 540, [[1, 0.35, 0.04, 0.002]], 1); return done(x, sr, 0.001, 0.03); }];   // a stalk breaks
  R.la = [S, function* (sr, r) { var n = Math.round(0.34 * sr), x = noise(n, r), g = 0, e = 0, i; for (i = 0; i < n; i++) { if (i % 260 === 0) g = r() < 0.5 ? 0.15 : r(); e += (g - e) * 0.03; x[i] *= e * hump(0, 0.34, i / sr); } bq(x, 'bp', 2500, 0.7, sr); return done(x, sr, 0.005, 0.04); }];   // leaves
  R.rac = [S, function* (sr, r) { var x = buf0(0.42, sr); for (var i = 0; i < 46; i++) { var t = 0.02 + 0.3 * pow(r(), 0.8); mix(x, burst(r, sr, 0.007, 0.0008, 'bp', 1900 + 1900 * r(), 1.6, 2), (0.3 + 0.7 * r()) * (1 - 1.8 * t * t), t * sr); } return done(x, sr, 0.003, 0.05); }];   // salt and pepper
  R.gao = [S, function* (sr, r) {                         // rice turning in water
    var n = Math.round(0.56 * sr), x = noise(n, r), y = buf0(0.56, sr), i; for (i = 0; i < 260; i++) { var t = 0.03 + 0.48 * r(); mix(y, burst(r, sr, 0.005, 0.0006, 'bp', 1700 + 1700 * r(), 2, 2), pow(hump(0, 0.56, t), 1.5) * (0.4 + 0.6 * r()), t * sr); } sweep(x, sr, function (t) { return 700 + 800 * sin(PI * t / 0.56); }, 0.8); for (i = 0; i < n; i++) x[i] = x[i] * 0.45 * pow(hump(0, 0.56, i / sr), 1.3) + y[i] * 0.8; return done(x, sr, 0.01, 0.05);
  }];
  R.oap = [S, function* (sr, r) { var x = hiss(r, sr, 0.4, 0, function (t) { return 1300 - 1700 * t; }, 0.7, function (t) { return 0.6 * smooth(0, 0.03, t) * exp(-9 * t); }); for (var i = 0; i < 11; i++) mix(x, bubble(sr, 380 + 800 * r(), 0.04 + 0.05 * r(), 0.6), 0.35 * (1 - i / 14), (0.01 + 0.24 * r()) * sr); return done(x, sr, 0.004, 0.06); }];   // hands in water
  R.giot = [LOW, function* (sr, r) { var x = buf0(0.16, sr); mix(x, bubble(sr, 760, 0.1, 0.9), 1); mix(x, bubble(sr, 1150, 0.05, 0.7), 0.4, 0.035 * sr); return done(x, sr, 0.003, 0.03); }];
  R.bong = [LOW, function* (sr, r) { var x = buf0(0.24, sr); mix(x, bubble(sr, 330, 0.17, 1.1), 1); mix(x, burst(r, sr, 0.03, 0.006, 'bp', 900, 0.8, 2), 0.25, 0.09 * sr); return done(x, sr, 0.004, 0.04); }];    // one lazy bubble in caramel
  R.nap = [S, function* (sr, r) { var x = buf0(0.26, sr); modes(x, sr, 0, 610, [[1, 0.8, 0.14, 0.002], [1.47, 0.6, 0.12, 0.002], [2.36, 0.5, 0.09, 0.002], [3.7, 0.25, 0.06, 0.001]], 1); mix(x, burst(r, sr, 0.012, 0.0015, 'bp', 1500, 0.8, 2), 0.35); bq(x, 'lp', 3300, 0.6, sr); return done(x, sr, 0.002, 0.05); }];   // tin lid
  R.cach = [S, function* (sr, r) { var x = buf0(0.2, sr); mix(x, burst(r, sr, 0.008, 0.0008, 'bp', 1900, 0.9, 2), 0.5); modes(x, sr, 0.03, 430, [[1, 0.9, 0.06, 0.0015], [2.2, 0.5, 0.035, 0.001], [3.9, 0.3, 0.02, 0.001]], 1); mix(x, burst(r, sr, 0.01, 0.0008, 'bp', 1500, 0.9, 2), 0.6, 0.03 * sr); return done(x, sr, 0.001, 0.03); }];   // the switch of the rice cooker
  R.xeng = [S, function* (sr, r) { var x = hiss(r, sr, 0.27, 0, function (t) { return 1500 + 2400 * t; }, 1.2, function (t) { return 0.6 * pow(hump(0, 0.26, t), 1.2) * (0.8 + 0.2 * sin(TAU * 61 * t)); }); modes(x, sr, 0.012, 820, [[1, 0.12, 0.15, 0.004], [1.62, 0.1, 0.13, 0.004], [2.7, 0.05, 0.09, 0.003]], 1); return done(x, sr, 0.006, 0.04); }];   // wooden spatula round the pan
  R.hat = [S, function* (sr, r) { var x = hiss(r, sr, 0.3, 0, function (t) { return 500 + 1500 * hump(0, 0.3, t); }, 0.9, function (t) { return pow(hump(0, 0.3, t), 1.6); }); return done(x, sr, 0.01, 0.05); }];      // the toss
  R.xi = [S, function* (sr, r) { var n = Math.round(1.1 * sr), x = noise(n, r), i; for (i = 0; i < n; i++) { var t = i / sr; x[i] *= smooth(0, 0.02, t) * (exp(-4.5 * t) + 0.1 * exp(-1.5 * t)) * (r() < 0.3 ? 1.5 : 0.8); } yield; bq(x, 'bp', 3000, 0.55, sr); bq(x, 'lp', 5200, 0.6, sr); return done(x, sr, 0.006, 0.25); }];   // wet side meets oil
  R.no = [S, function* (sr, r) { var x = buf0(0.07, sr); mix(x, burst(r, sr, 0.02, 0.0008, 'bp', 1700, 1.4, 3), 1); tone(x, sr, 0, 0.03, function (t) { return 620 + 9000 * t; }, dec(0.03, 0.5)); return done(x, sr, 0.001, 0.015); }];        // a pop of oil
  R.rot = [LOW, function* (sr, r) { var x = hiss(r, sr, 0.62, 0, function (t) { return 650 + 700 * t; }, 0.8, function (t) { return 0.3 * hump(0, 0.62, t); }); for (var i = 0; i < 16; i++) { var t = 0.03 + 0.033 * i; mix(x, bubble(sr, 300 + 560 * t + 90 * r(), 0.075, 0.5), 0.7 * hump(-0.05, 0.64, t) * (0.6 + 0.4 * r()), t * sr); } return done(x, sr, 0.008, 0.06); }];   // ladle: the bowl fills, the note climbs
  R.chay = [S, function* (sr, r) { var x = buf0(0.24, sr); tone(x, sr, 0, 0.12, function (t) { return 128 + 90 * exp(-50 * t); }, dec(0.13, 0.9)); modes(x, sr, 0, 388, [[1, 0.7, 0.1, 0.002], [1.71, 0.55, 0.08, 0.002], [2.66, 0.35, 0.06, 0.0015]], 1); mix(x, burst(r, sr, 0.05, 0.002, 'bp', 1300, 0.8, 3), 0.55); return done(x, sr, 0.002, 0.04); }];   // pestle, garlic, stone
  R.xop = [S, function* (sr, r) {                         // sponge: foam and a small squeak
    var x = hiss(r, sr, 0.3, 0, function (t) { return 1500 + 900 * sin(TAU * 3.2 * t); }, 0.8, function (t) { return 0.7 * pow(hump(0, 0.3, t), 0.8) * (0.8 + 0.2 * sin(TAU * 48 * t)); }); tone(x, sr, 0.08, 0.16, function (t) { return 760 + 330 * sin(PI * t / 0.16); }, function (t) { return 0.13 * pow(hump(0, 0.16, t), 2); }, 0.3); return done(x, sr, 0.008, 0.04);
  }];
  R.vat = [S, function* (sr, r) { var x = hiss(r, sr, 0.3, 0, function (t) { return 1100 + 1400 * t; }, 2, function (t) { return 0.5 * pow(hump(0, 0.3, t), 1.5) * (0.6 + 0.4 * sin(TAU * 27 * t)); }); mix(x, bubble(sr, 620, 0.07, 0.8), 0.45, 0.2 * sr); return done(x, sr, 0.008, 0.04); }];   // lime
  R.hup = [B, function* (sr, r) { var x = hiss(r, sr, 0.42, 0, function (t) { return 900 + 2300 * t; }, 2.2, function (t) { return pow(hump(0, 0.38, t), 1.2) * (0.55 + 0.45 * sin(TAU * (30 + 30 * t) * t)); }); return done(x, sr, 0.01, 0.04); }];   // a careful sip
  R.um = [B, function* (sr, r) { var x = buf0(0.62, sr); throat(x, sr, r, 0, 0.58, function (t) { return 176 + 46 * hump(0.02, 0.4, t) - 34 * t; }, function (t) { return smooth(0, 0.07, t) * (1 - smooth(0.3, 0.57, t)); }, function () { return [310, 980, 2150]; }, 0.05); bq(x, 'lp', 1500, 0.6, sr); return done(x, sr, 0.01, 0.06); }];   // "ừm": it is good
  R.phi = [S, function* (sr, r) { var x = hiss(r, sr, 0.5, 0, function (t) { return 2500 - 1500 * t; }, 0.7, function (t) { return smooth(0, 0.05, t) * exp(-7 * t); }); return done(x, sr, 0.01, 0.08); }];   // a puff of steam
  R.vo = [S, function* (sr, r) { var x = buf0(0.16, sr); [0, 0.008, 0.013, 0.024, 0.03].forEach(function (t, i) { mix(x, burst(r, sr, 0.014, 0.0008, 'bp', 1500 + 450 * (i % 3), 1.5, 2), 1 - 0.14 * i, t * sr); }); mix(x, bubble(sr, 330, 0.08, 0.5), 0.6, 0.06 * sr); return done(x, sr, 0.001, 0.03); }];   // egg shell
  R.len = [S, function* (sr, r) { var x = buf0(0.2, sr); tone(x, sr, 0, 0.13, function (t) { return 150 + 80 * exp(-50 * t); }, dec(0.12)); mix(x, burst(r, sr, 0.05, 0.004, 'bp', 700, 0.7, 2), 0.7); return done(x, sr, 0.003, 0.04); }];   // felt on felt: a pat
  R.trang = [S, function* (sr, r) { var x = hiss(r, sr, 0.3, 0, function (t) { return 1000 + 3600 * t; }, 0.8, function (t) { return hump(0, 0.3, t) * (0.8 + 0.2 * sin(TAU * 37 * t)); }); return done(x, sr, 0.006, 0.05); }];
  R.bop = [S, function* (sr, r) { var x = buf0(0.13, sr); tone(x, sr, 0, 0.09, function (t) { return 340 + 620 * smooth(0, 0.07, t); }, function (t) { return hump(-0.01, 0.09, t); }, 0.15); return done(x, sr, 0.003, 0.02); }];

  /* ---- bells and the band */
  R.tram = [LOW, function* (sr, r) {                      // upright bass, one finger, D2; partials 3-6 open a little late ("mwah") and carry it on a phone
    var x = buf0(1.35, sr), a = [0.8, 1, 0.72, 0.55, 0.36, 0.25, 0.16, 0.1, 0.07, 0.05]; for (var n = 0; n < 10; n++) { mode(x, sr, 0, 73.42 * (n + 1) * (1 + 0.00015 * n * n), a[n], 1.9 / (1 + 0.34 * n), 0, n > 1 && n < 7 ? 0.03 : 0.006); mode(x, sr, 0, 73.42 * (n + 1) * 1.0011, a[n] * 0.22, 1.5 / (1 + 0.3 * n), 1.1, 0.012); }
    yield; mix(x, burst(r, sr, 0.028, 0.002, 'bp', 820, 0.8, 3), 0.5); mix(x, burst(r, sr, 0.012, 0.001, 'bp', 2100, 0.9, 2), 0.16); mode(x, sr, 0, 196, 0.16, 0.1, 0, 0.004); return done(x, sr, 0.002, 0.35);
  }];
  function reed(f, len, tilt, form, o) {                  // blown tones, harmonic by harmonic
    return function* (sr, r) {
      var N = Math.round(len * sr), x = new Float32Array(N), nz = noise(N, r), m = Math.min(18, Math.floor(7500 / f)), am = [], n, i, ph = 0, w = 0; bq(nz, 'bp', o.nf, 0.7, sr); yield;
      for (n = 1; n <= m; n++) { am[n] = (o.odd && !(n % 2) ? 0.6 : 1) / pow(n, tilt); var b = o.base; form.forEach(function (q) { b += q[2] * exp(-pow((f * n - q[0]) / q[1], 2)); }); am[n] *= b; }
      for (i = 0; i < N; i++) {
        var t = i / sr, vb = smooth(0.28, 0.75, t) * sin(TAU * o.vr * t), br = 1 + o.va * vb, a = smooth(0, o.atk, t) * br * (o.sus + (1 - o.sus) * exp(-7 * t)), v = 0, open = o.open + (1 - o.open) * smooth(0, 0.09, t); if (!(i & 63)) w += (r() - 0.5 - w * 0.05) * 0.02;
        ph += TAU * f * (1 - o.scoop * exp(-t * 32) + o.vp * vb + 0.0016 * w) / sr; if (ph > TAU) ph -= TAU;
        for (n = 1; n <= m; n++) v += am[n] * (n > 3 ? open * br : 1) * sin(n * ph + n * n * 0.7); x[i] = a * (v + nz[i] * o.air); if (i % 5000 === 4999) yield;
      }
      return done(x, sr, 0.004, 0.15);
    };
  }
  R.chen = [S, function* (sr, r) { var x = buf0(1.0, sr); modes(x, sr, 0, 1046.5, [[1, 1, 0.95, 0.003], [2.004, 0.34, 0.55, 0.002], [2.74, 0.3, 0.4, 0.002], [4.05, 0.1, 0.2, 0.001]], 1); mix(x, burst(r, sr, 0.008, 0.001, 'bp', 2300, 0.9, 2), 0.25); return done(x, sr, 0.0015, 0.2); }];   // a good porcelain bowl, C6
  R.oca = [B, reed(880, 1.1, 1.25, [[1760, 500, 0.5]], { nf: 2000, odd: 0, base: 0.9, atk: 0.05, sus: 0.85, vr: 5, va: 0.1, vp: 0.004, scoop: 0.02, open: 0.7, air: 0.05 })];     // clay ocarina, A5
  R.moc = [S, function* (sr, r) { var x = buf0(0.95, sr); modes(x, sr, 0, 587.33, [[1, 1, 0.85, 0.003], [2.003, 0.24, 0.5, 0.002], [3.99, 0.16, 0.2, 0.002]], 1); mix(x, burst(r, sr, 0.008, 0.001, 'bp', 1500, 0.9, 2), 0.16); return done(x, sr, 0.0015, 0.2); }];   // thumb piano under a cloth, D5
  function uke(f) {                                       // nylon string (Karplus-Strong, tuned with an all-pass) on a small wooden box
    return function* (sr, r) {
      var x = buf0(1.5, sr), P = sr / f - 0.5, N = Math.floor(P - 0.3), fr = P - N, ap = (1 - fr) / (1 + fr), line = noise(N, r), i, j = 0, z = 0, a1 = 0, y1 = 0, rho = pow(0.001, 1 / (f * 1.5)), m = 0;
      bq(line, 'lp', 2400, 0.6, sr, true); bq(line, 'lp', 3400, 0.6, sr, true); for (i = 0; i < N; i++) m += line[i] / N; var e = new Float32Array(N), pk = Math.round(N * 0.21); for (i = 0; i < N; i++) e[i] = line[i] - line[(i + pk) % N]; line = e;
      for (i = 0; i < x.length; i++) { var v = line[j], lp = rho * 0.5 * (v + z); z = v; var o = ap * (lp - y1) + a1; a1 = lp; y1 = o; line[j] = o; x[i] = v; if (++j === N) j = 0; } yield;
      scale(x, 1 / peak(x)); var b1 = new Float32Array(x), b2 = new Float32Array(x); bq(b1, 'bp', 285, 2, sr); bq(b2, 'bp', 560, 2, sr); mix(x, b1, 0.5); mix(x, b2, 0.35); mix(x, burst(r, sr, 0.012, 0.001, 'bp', 1300, 0.9, 2), 0.14); return done(x, sr, 0.003, 0.4);
    };
  }
  R.uk1 = [B, uke(261.63)]; R.uk2 = [B, uke(392)]; R.uk3 = [B, uke(587.33)];
  function whistle(f) {                                   // lips, somebody who is happy and not performing
    return function* (sr, r) {
      var N = Math.round(1.8 * sr), x = new Float32Array(N), nz = noise(N, r), ph = 0, w = 0; bq(nz, 'bp', f, 5, sr); var n2 = noise(N, r); bq(n2, 'bp', 2600, 0.6, sr); yield;
      for (var i = 0; i < N; i++) { var t = i / sr, vb = smooth(0.3, 0.8, t); if (!(i & 63)) w += (r() - 0.5 - w * 0.06) * 0.03; ph += TAU * f * (1 - 0.035 * exp(-t * 34) + 0.0065 * vb * sin(TAU * 5.1 * t) + 0.003 * w) / sr; var a = smooth(0, 0.05, t) * (0.86 + 0.14 * exp(-5 * t)) * (1 + 0.1 * vb * sin(TAU * 5.1 * t + 1)); x[i] = a * (sin(ph) + 0.05 * sin(2 * ph) + 0.018 * sin(3 * ph) + 0.28 * nz[i] + 0.035 * n2[i]); if (i % 9000 === 8999) yield; }
      return done(x, sr, 0.006, 0.2);
    };
  }
  R.hs1 = [B, whistle(783.99)]; R.hs2 = [B, whistle(1174.66)];
  R.xoa = [S, function* (sr, r) { var x = hiss(r, sr, 0.56, 0, function (t) { return 1900 + 1100 * sin(PI * t / 0.56); }, 0.7, function (t) { return pow(hump(0, 0.56, t), 1.4) * (0.86 + 0.14 * sin(TAU * 21 * t)); }); return done(x, sr, 0.01, 0.05); }];   // brush round the pan
  R.quet = [S, function* (sr, r) { var x = hiss(r, sr, 0.24, 'bp', 2400, 0.55, function (t) { return smooth(0, 0.005, t) * exp(-26 * t) + 0.16 * smooth(0.01, 0.04, t) * exp(-12 * t); }); modes(x, sr, 0.002, 523, [[1, 0.13, 0.16, 0.003], [1.5, 0.09, 0.13, 0.003], [2.7, 0.04, 0.09, 0.002]], 1); return done(x, sr, 0.0015, 0.04); }];   // brush tap, the pan answers
  R.thung = [LOW, function* (sr, r) { var x = buf0(0.3, sr); tone(x, sr, 0, 0.24, function (t) { return 78 + 50 * exp(-45 * t); }, dec(0.2)); modes(x, sr, 0, 198, [[1, 0.45, 0.1, 0.003], [1.83, 0.3, 0.07, 0.003]], 1); mix(x, burst(r, sr, 0.03, 0.003, 'lp', 700, 0.7, 3), 0.35); return done(x, sr, 0.003, 0.05); }];   // heel of the hand on the big pot

  /* ------------------------------------------------------------------ one-shots: s(recipe, at, gain, rate, pan, wet, {lp, dur, fade}) */
  function v(r, d) { return 1 + (r() * 2 - 1) * (d || 0.05); }
  // the four notes of the house: bảy giờ ăn cơm = A F C C
  var ONE = {
    tick: function (s, r) { s('dua', 0, 0.7, 1.15 * v(r, 0.03), 0, 0.02, { lp: 3000 }); },
    pop: function (s, r) { s('bop', 0, 0.7, v(r, 0.07), 0, 0.02); s('len', 0.01, 0.3, 1.5, 0, 0); },
    page: function (s, r) { s('trang', 0, 0.7, v(r, 0.06), 0.05, 0.03); s('len', 0.22, 0.3, 1.2, 0.1, 0.02); },
    tiep: function (s, r) { s('len', 0, 0.3, 1.1, 0, 0.02); s('moc', 0.02, 0.5, st(3), -0.08, 0.15); s('moc', 0.15, 0.55, st(10), 0.08, 0.2); },
    xong: function (s, r) { s('to', 0, 0.35, 0.9, 0, 0.1); s('len', 0, 0.6, 0.9, 0, 0.05); [3, 7, 10, 15].forEach(function (n, i) { s('moc', 0.1 + 0.085 * i, 0.46, st(n), -0.15 + 0.1 * i, 0.22); s('uk2', 0.1 + 0.085 * i, 0.3, st(n - 5), 0.15 - 0.1 * i, 0.15); }); s('chen', 0.45, 0.14, st(5), 0.1, 0.3); },
    sai: function (s, r) { s('thot', 0, 0.6, 2 * v(r, 0.02), -0.04, 0.06, { lp: 2400 }); s('thot', 0.16, 0.55, 1.55 * v(r, 0.02), 0.04, 0.06, { lp: 2200 }); },
    mam: function (s, r) {                                // chopsticks on two bowls, then the four notes, then everybody
      [0, 0.16, 0.32, 0.4, 0.48].forEach(function (t, i) { s(i % 2 ? 'bat' : 'to', t, 0.34 + 0.04 * i, [1, 1.12, 1.19, 1.12, 1.33][i], i % 2 ? 0.3 : -0.3, 0.12); s('dua', t, 0.18, 1, i % 2 ? 0.3 : -0.3, 0.08); });
      [[-3, 0], [-7, 0.17], [0, 0.34], [0, 0.68]].forEach(function (q, i) { s('chen', 0.72 + q[1], 0.5, st(q[0]), 0, 0.28); s('uk3', 0.725 + q[1], 0.35, st(q[0] - 2), -0.15, 0.15); });
      [[5, 0], [-3, 0.01], [-7, 0.02], [0, 0.03]].forEach(function (q) { s('chen', 1.75 + q[1], q[0] === 5 ? 0.4 : 0.24, st(q[0]), 0.1, 0.3); }); s('uk1', 1.75, 0.4, st(5), -0.1, 0.15); [1.75, 1.9, 1.98, 2.06, 2.22].forEach(function (t, i) { s(i % 2 ? 'bat' : 'to', t, 0.24, i % 2 ? 1.12 : 1, i % 2 ? 0.35 : -0.35, 0.12); });
    }
  };
  /* alarms: list of notes, period (s) now and after a minute. Rhythm alone tells them apart: a hurried run up, two long calls, a little tune */
  var ALARM = {
    vot: { rank: 3, p: 2.5, p2: 3.6, f: function (s, r, k) { var up = k % 4 === 3 ? 5 : 0; [[-5, 0], [0, 0.11], [4, 0.22], [-5, 0.44], [0, 0.55], [4, 0.66], [7, 0.88], [7, 1.06]].forEach(function (q) { s('chen', q[1], q[1] > 0.8 ? 1 : 0.8, st(q[0] + up), 0, 0.12); s('bat', q[1], 0.3, st(q[0] + up), 0, 0); }); } },
    nhac: { rank: 1, p: 4.5, p2: 12, f: function (s, r, k) { [[3, 0, 0.5, 0.8], [-2, 0.5, 0.9, 1]].forEach(function (q) { s('oca', q[1], q[3], st(q[0]), 0, 0.2, { dur: q[2], fade: [0.03, 0.15] }); }); } },
    com: { rank: 2, p: 8.5, p2: 15, f: function (s, r, k) { s('phi', 0, 0.35, 1, 0, 0.1); var T = 0.15; [[-7, 0], [-3, 2], [0, 3], [2, 5], [0, 6], [-5, 8], [-2, 9], [-3, 11], [5, 12]].forEach(function (q, i) { var t = 0.25 + q[1] * T; s('moc', t, 0.9, st(q[0] + 10), 0, 0.15); s('uk3', t, 0.55, st(q[0] + 10), 0, 0.1); }); s('moc', 0.25 + 12 * T, 0.5, st(10), 0, 0.2); s('moc', 0.25 + 12 * T, 0.5, st(7), 0, 0.2); } }
  };

  /* ------------------------------------------------------------------ actions. bed: [loop, level, low-pass, rate]; bar(h, r, k): one 4/4 bar, h(recipe, beat, gain, rate, pan, wet, {lp, dur, fade}); bm(k) moves the beds: gain over the bars */
  function each(s, f) { s.split(' ').forEach(function (w, i) { var q = w.split(':'); f(+q[0], q[1] === undefined ? 1 : +q[1], i); }); }
  function some(r, n, f) { for (var i = 0, t = 0; i < n; i++) { t = 4 * (i + 0.15 + 0.7 * r()) / n; f(t, i); } }
  function stir(h, r, g, n, a) { for (var i = 0; i < n; i++) h('xeng', i * 4 / n + 0.04 * r(), g * v(r, 0.15), (i % 2 ? 1.12 : 0.95) * v(r, 0.05), i % 2 ? 0.16 : -0.12, 0.04); if (a) h('dua', a, g * 0.4, 0.8 * v(r), 0.1, 0.05, { lp: 2200 }); }
  var VIEC = {
    rua: { bed: [['nuoc', 0.7, 3600]], bar: function (h, r) { each('0 1 2:.8 3', function (b, g, i) { h('oap', b + 0.08 * r(), 0.3 * g * v(r, 0.2), (i % 2 ? 1.15 : 0.95) * v(r), i % 2 ? 0.15 : -0.15, 0.05); }); if (r() < 0.5) h('la', 1.5 + 2 * r(), 0.1, 0.9, 0.1, 0); } },
    nhat: { bed: [], bar: function (h, r, k) { each(k % 2 ? '0 1:.8 2 2.5:.6' : '0 1:.8 2:.9 3:.7', function (b, g, i) { h('la', b - 0.28 + 0.3, 0.3 * g, v(r, 0.15), -0.15, 0.03); h('be', b + 0.3, 0.55 * g, (0.9 + 0.35 * r()), -0.05, 0.05); h('la', b + 0.62, 0.22 * g, 0.8 * v(r, 0.1), 0.25, 0.04); }); if (k % 4 === 3) h('len', 3.5, 0.3, 1, 0.25, 0.04); } },
    vogao: { bed: [['nuoc', 0.16, 1500]], bar: function (h, r, k) { for (var i = 0; i < 4; i++) { h('gao', i, 0.5 * v(r, 0.12), (i % 2 ? 1.08 : 0.94) * v(r, 0.04), i % 2 ? 0.2 : -0.2, 0.05); h('gao', i + 0.5, 0.3 * v(r, 0.15), 1.15, i % 2 ? -0.1 : 0.1, 0.04); } if (k % 4 === 3) h('rot', 2.6, 0.4, 0.9, 0.2, 0.05); } },
    camcom: { bed: [], bar: function (h, r, k) { if (k % 2) { each('0:.5 1:.4 2:.3', function (b, g) { h('moc', b, 0.16 * g, st(-2), 0, 0.2); h('phi', b + 0.1, 0.12 * g, 0.8, 0, 0.05); }); return; } h('len', 0, 0.5, 0.9, -0.1, 0.04); h('nap', 1, 0.5, 0.72, 0, 0.06, { lp: 2400 }); h('nap', 1.12, 0.2, 0.8, 0.05, 0.05, { lp: 2400 }); h('cach', 2, 0.65, v(r, 0.03), 0.1, 0.05); h('moc', 2.5, 0.22, st(3), 0, 0.2); h('moc', 3, 0.18, st(10), 0, 0.25); } },
    got: { bed: [], bar: function (h, r, k) { each(k % 4 === 3 ? '0 1 2:.8' : '0 1 2 3:.9', function (b, g, i) { h('nao', b + 0.03 * r(), 0.6 * g * v(r, 0.1), (0.92 + 0.08 * i) * v(r, 0.05), -0.08, 0.04); if (r() < 0.6) h('la', b + 0.68, 0.16, 0.7 * v(r), 0.15, 0.03); }); if (k % 4 === 3) { h('len', 3, 0.4, 1.1, 0.1, 0.04); h('thot', 3.5, 0.2, 1.3, 0, 0.04, { lp: 2000 }); } } },
    thai: { bed: [], bar: function (h, r, k) { var P = ['0 .5:.55 1:.9 1.5:.55 2:.95 2.5:.55 3:.85 3.5:.6', '0 .5:.5 1:.85 1.5:.6 2 2.5:.65', '0 .5:.55 1:.9 1.5:.5 2:.95 2.5:.6 3:.9 3.5:.5', '0 1:.8 1.5:.7 2:.9']; each(P[k % 4], function (b, g, i) { h('cat', b, 0.62 * g * v(r, 0.1), (i % 2 ? 1.05 : 0.98) * v(r, 0.03), -0.12 + 0.03 * i, 0.05); }); if (k % 4 === 3) { h('xeng', 2.8, 0.15, 0.8, 0.1, 0.03, { lp: 2600 }); h('la', 3.1, 0.25, 0.85, 0.25, 0.04); } } },
    bam: { bed: [], bar: function (h, r, k) { var P = ['0 .5:.6 .75:.5 1:.85 1.5:.6 1.75:.5 2:.95 2.5:.6 2.75:.5 3:.85 3.25:.4 3.5:.7', '0 .25:.5 .5:.7 .75:.5 1:.9 1.25:.5 1.5:.7 1.75:.5 2 2.5:.7 3:.8', '0 .5:.6 .75:.5 1:.9 1.5:.6 1.75:.5 2:.95 2.25:.5 2.5:.7 3:.9 3.5:.6', '0 .25:.5 .5:.7 .75:.5 1:.9 1.5:.6 2:.8']; each(P[k % 4], function (b, g, i) { h(i % 2 ? 'thot' : 'cat', b, (i % 2 ? 0.5 : 0.55) * g * v(r, 0.12), (i % 2 ? 1.16 : 0.92) * v(r, 0.03), i % 2 ? 0.14 : -0.14, 0.05, { lp: 4200 }); }); if (k % 4 === 3) h('xeng', 2.8, 0.15, 0.85, 0.1, 0.03, { lp: 2600 }); } },
    uop: { bed: [], bar: function (h, r, k) { if (k % 2 === 0) { h('rac', 0, 0.5, v(r), -0.1, 0.04); h('rac', 1, 0.42, 1.12 * v(r), 0.1, 0.04); h('rac', 2, 0.3, 0.9, 0, 0.04); each('2.5:.7 3 3.5:.7', function (b, g) { h('danh', b, 0.34 * g, 0.72 * v(r), 0.05, 0.05, { lp: 2400 }); }); } else each('0 .5:.6 1:.9 1.5:.6 2 2.5:.6 3:.8', function (b, g, i) { h('danh', b, 0.4 * g, (i % 2 ? 0.8 : 0.7) * v(r), i % 2 ? 0.1 : -0.1, 0.05, { lp: 2400 }); if (i % 3 === 0) h('dua', b + 0.2, 0.16, 0.9 * v(r), 0, 0.05, { lp: 2200 }); if (i % 4 === 1) h('to', b + 0.2, 0.07, 0.9, 0, 0.06); }); } },
    dapTrung: { bed: [], bar: function (h, r, k) { if (k % 4 === 0) { h('to', 0, 0.3, 1.1, 0, 0.06, { lp: 2600 }); h('to', 0.5, 0.34, 1.1, 0, 0.06, { lp: 2600 }); h('vo', 1, 0.55, 1, 0, 0.05); h('bong', 1.5, 0.4, 1.4, 0, 0.04); h('len', 2, 0.25, 1.3, 0.2, 0.03); h('danh', 3, 0.3, 0.9, 0, 0.04); h('danh', 3.5, 0.34, 1, 0, 0.04); return; } for (var i = 0; i < (k % 4 === 3 ? 13 : 16); i++) { var q = i % 4; h('danh', i / 4, [0.5, 0.3, 0.42, 0.3][q] * v(r, 0.1), (q % 2 ? 1.1 : 0.96) * v(r, 0.04), q % 2 ? 0.12 : -0.12, 0.04); if (q === 0 || q === 2 && r() < 0.3) h('bat', i / 4 + 0.1, 0.09, 0.85 * v(r, 0.03), 0, 0.06, { lp: 3000 }); } } },
    ngam: { bed: [['liu', 0.25, 700, 0.8]], bar: function (h, r, k) { some(r, 2 + Math.floor(3 * r()), function (t) { h('giot', t, 0.3 * (0.5 + 0.6 * r()), 0.6 + 0.6 * r(), 0.5 * r() - 0.25, 0.14); }); if (k % 3 === 1) h('bong', 4 * r() * 0.8, 0.25, 1.5 * v(r, 0.2), 0, 0.08); } },
    phi: { bed: [['xeo', 0.75, 4600]], bar: function (h, r, k) { stir(h, r, 0.3, 4, k % 2 ? 3.5 : 0); some(r, 2, function (t) { h('no', t, 0.16 * r() + 0.05, v(r, 0.25), 0.4 * r() - 0.2, 0.04); }); } },
    xao: { bed: [['xeo', 0.95, 5200, 1.06]], bar: function (h, r, k) { if (k % 2) { stir(h, r, 0.34, 2); h('hat', 2, 0.5, 1, 0, 0.04); h('xi', 2.9, 0.42, 1.05 * v(r), 0, 0.04); h('len', 2.9, 0.35, 1.2, 0, 0.03); } else { stir(h, r, 0.36, 6, 3.5); } some(r, 2, function (t) { h('no', t, 0.12, v(r, 0.25), 0.3 * r(), 0.03); }); } },
    ran: { bed: [['xeo', 0.9, 4300, 0.94]], bar: function (h, r, k) { some(r, 3, function (t) { h('no', t, 0.2 * (0.4 + r()), v(r, 0.3), 0.6 * r() - 0.3, 0.04); }); if (k % 4 === 2) { h('xeng', 0, 0.34, 0.9, -0.1, 0.04); h('hat', 0.5, 0.3, 1.2, 0, 0.03); h('xi', 1.1, 0.7, 0.92, 0, 0.05); h('len', 1.1, 0.5, 1, 0, 0.04); } } },
    ranCho: { bed: [['xeo', 0.8, 3300, 0.86], ['liu', 0.2, 1400, 1.5]], bar: function (h, r, k) { some(r, 2, function (t) { h('no', t, 0.16 * (0.3 + r()), 0.85 * v(r, 0.3), 0.6 * r() - 0.3, 0.05); }); if (k % 10 === 7) { h('xeng', 1, 0.24, 0.9, -0.1, 0.04); h('xi', 2, 0.45, 0.9, 0, 0.05); } } },
    chao: { bed: [['xeo', 0.95, 4800, 1.12]], bar: function (h, r, k) { stir(h, r, 0.36, 8, k % 2 ? 3.75 : 1.75); if (k % 2) h('xi', 0, 0.35, 1.2, 0, 0.03); } },
    dunnuoc: { bed: [['liu', 0.55, 1700, 1.25], ['soi', 0.95, 2600]], bm: function (k) { var u = smooth(0.1, 0.75, k % 9 / 8) * (k % 9 === 8 ? 0.55 : 1); return [1 - 0.6 * u, 0.1 + 0.9 * u]; }, bar: function (h, r, k) { if (k % 9 === 7) { h('nap', 1, 0.14, 0.8, 0.1, 0.06, { lp: 2200 }); h('phi', 1.2, 0.3, 0.8, 0.1, 0.06); } } },
    luoc: { bed: [['soi', 0.9, 2400, 0.95]], bar: function (h, r) { some(r, 2, function (t) { h('oap', t, 0.2 * (0.5 + r()), 0.72 * v(r, 0.12), 0.4 * r() - 0.2, 0.06); }); } },
    kho: { bed: [['liu', 0.55, 1300, 0.78], ['xeo', 0.1, 2200, 0.7]], bar: function (h, r) { some(r, 4, function (t) { h('bong', t, 0.4 * (0.4 + 0.7 * r()), 0.8 + 0.65 * r(), 0.5 * r() - 0.25, 0.06); }); } },
    ham: { bed: [['soi', 0.6, 900, 0.8], ['hoi', 0.1, 2600, 0.9]], bar: function (h, r, k) { var n = 3 + Math.floor(3 * r()), b = r() * 0.6; for (var i = 0; i < n; i++) h('nap', b + i * (0.17 + 0.03 * r()), 0.3 * (1 - i / (n + 1)) * v(r, 0.2), (i % 2 ? 0.93 : 0.86) * v(r, 0.03), 0.06, 0.07, { lp: 2000 }); h('phi', b + 0.1, 0.34 * v(r, 0.2), 0.75, 0.1, 0.06); if (k % 2) { h('nap', 2.6, 0.16, 0.9, 0.05, 0.07, { lp: 2000 }); h('nap', 2.82, 0.1, 0.86, 0.05, 0.07, { lp: 2000 }); } } },
    nau: { bed: [['soi', 0.6, 1700, 1.07], ['liu', 0.45, 1500, 1.1]], bar: function (h, r) { some(r, 1, function (t) { h('bong', t, 0.24, 1.3 * v(r, 0.2), 0.2, 0.05); }); } },
    nem: { bed: [['liu', 0.35, 1300]], bar: function (h, r, k) { if (k % 3 === 0) { h('oap', 0, 0.26, 0.8, -0.1, 0.05); h('to', 1, 0.16, 1.4, 0, 0.08, { lp: 2800 }); h('hup', 2, 0.42, v(r, 0.05), 0, 0.03); } else if (k % 3 === 1) { h('um', 0, 0.5, v(r, 0.03), 0, 0.05); if (r() < 0.6) h('um', 1, 0.3, 1.12, 0, 0.05); } else { h('rac', 1, 0.3, 1.1, 0, 0.04); } } },
    hap: { bed: [['hoi', 0.75, 3000], ['soi', 0.4, 600, 0.85]], bar: function (h, r, k) { some(r, 1, function (t) { h('giot', t, 0.16, 0.8 * v(r, 0.2), 0.2, 0.1); }); if (k % 2) { h('dua', 1, 0.16, 0.55, 0.05, 0.06, { lp: 1200 }); h('dua', 1.3, 0.1, 0.58, 0.05, 0.06, { lp: 1200 }); } } },
    nghi: { bed: [['xeo', 0.05, 1800, 0.7]], bar: function (h, r, k) { if (k % 4 === 0) { h('la', 0, 0.3, 0.6, 0, 0.05); h('len', 0.5, 0.5, 0.85, 0, 0.05); } each('0:.6 1:.45 2:.55 3:.45', function (b, g, i) { h('dua', b, 0.14 * g, i % 2 ? 0.62 : 0.74, 0.25, 0.1, { lp: 1500 }); }); if (k % 2) h('phi', 2.2, 0.16, 0.6, 0, 0.08); } },
    phamam: { bed: [], bar: function (h, r, k) { var q = k % 4; if (q < 2) each(q ? '0 1:.85 2:.95 2.5:.5 3:.8' : '0 1:.85 2:.95 3:.85', function (b, g, i) { h('chay', b, 0.6 * g * v(r, 0.1), (i % 2 ? 1.07 : 0.97) * v(r, 0.03), 0, 0.06); if (r() < 0.6) h('xeng', b + 0.45, 0.13, 0.62, 0, 0.03, { lp: 1800 }); }); else if (q === 2) { h('vat', 0, 0.45, 1, -0.1, 0.04); h('vat', 1, 0.4, 1.1, -0.1, 0.04); h('giot', 1.7, 0.25, 1.1, 0, 0.08); h('rot', 2.2, 0.4, 1.3, 0.1, 0.05); } else for (var i = 0; i < 7; i++) { h('bat', i / 2, 0.14 * v(r, 0.2), (i % 2 ? 1.1 : 1) * v(r, 0.02), i % 2 ? 0.1 : -0.1, 0.1, { lp: 3600 }); h('danh', i / 2, 0.2, 0.9 * v(r), 0, 0.04); } } },
    tron: { bed: [], bar: function (h, r, k) { each(k % 4 === 3 ? '0 1:.9 2:.7' : '0 .5:.5 1:.9 1.5:.5 2 2.5:.5 3:.9 3.5:.5', function (b, g, i) { h('la', b, 0.5 * g * v(r, 0.15), (i % 2 ? 0.95 : 0.8) * v(r), i % 2 ? 0.2 : -0.2, 0.05); if (i % 2 === 0) h('dua', b + 0.3, 0.22 * g, v(r, 0.08), 0.1, 0.06, { lp: 2400 }); if (i % 4 === 2) h('to', b + 0.3, 0.1, 0.8, 0, 0.08, { lp: 2400 }); }); if (k % 4 === 3) h('rac', 2.8, 0.34, 1, 0, 0.04); } },
    vot: { bed: [['soi', 0.3, 1300]], bar: function (h, r, k) { if (k % 2 === 0) { h('oap', 0, 0.55, 0.78 * v(r), -0.1, 0.06); h('hat', 0.4, 0.22, 0.8, 0, 0.04); for (var i = 0, t = 1; t < 4; i++) { h('giot', t, 0.42 * exp(-0.3 * i) + 0.05, 0.9 + 0.35 * r(), 0.1, 0.1); t += 0.2 + 0.09 * i + 0.1 * r(); } } else { h('len', 0, 0.5, 0.9, 0.15, 0.05); h('dua', 0.5, 0.2, 0.7, 0.15, 0.05, { lp: 1800 }); h('dua', 1, 0.18, 0.72, 0.15, 0.05, { lp: 1800 }); some(r, 2, function (t) { h('giot', t, 0.16, 1.1 * v(r, 0.2), 0.1, 0.1); }); } } },
    muc: { bed: [], bar: function (h, r, k) { if (k % 2 === 0) { h('oap', 0, 0.26, 0.85, -0.15, 0.05); h('rot', 1, 0.6, v(r), 0.1, 0.05); h('to', 2.5, 0.14, 1.2, 0.1, 0.08, { lp: 2600 }); h('oap', 3, 0.2, 0.9, -0.15, 0.05); } else { h('rot', 0, 0.55, 1.12 * v(r), 0.1, 0.05); h('rac', 2, 0.34, 1.15, 0.1, 0.04); h('len', 3, 0.35, 0.9, 0.1, 0.04); } } },
    don: { bed: [], bar: function (h, r, k) { var p = [-0.35, 0.3, -0.1, 0.4][k % 4]; h('len', 0, 0.45, 0.9, p, 0.05); h('bat', 0, 0.24, 0.9 * v(r, 0.06), p, 0.1, { lp: 3000 }); h('len', 1, 0.4, 1, p + 0.1, 0.05); h('bat', 1, 0.2, 1.05 * v(r, 0.06), p + 0.1, 0.1, { lp: 3000 }); h('dua', 2, 0.42, v(r), p, 0.08, { lp: 2600 }); h('dua', 2.14, 0.34, 1.13 * v(r), p, 0.08, { lp: 2600 }); if (k % 2) { h('to', 3, 0.3, 0.8, 0, 0.1, { lp: 2400 }); h('len', 3, 0.5, 0.75, 0, 0.05); } else { h('dua', 3, 0.3, 0.9, -p, 0.08, { lp: 2600 }); h('dua', 3.14, 0.26, 1.05, -p, 0.08, { lp: 2600 }); } } },
    ruaBat: { bed: [['nuoc', 0.35, 2100, 0.9]], bar: function (h, r, k) { each(k % 4 === 3 ? '0 .5:.7 1' : '0 .5:.7 1 1.5:.7 2 2.5:.7 3', function (b, g, i) { h('xop', b, 0.5 * g * v(r, 0.12), (i % 2 ? 1.12 : 0.95) * v(r, 0.05), i % 2 ? 0.14 : -0.14, 0.04); }); if (k % 4 === 3) { h('oap', 2, 0.4, 1, 0, 0.05); h('bat', 3, 0.22, 0.85, 0.2, 0.1, { lp: 2800 }); } else if (r() < 0.5) h('to', 3.5, 0.12, 1.05, 0.15, 0.08, { lp: 2400 }); } }
  };
  // loudness trims in dB, printed by: node dev/sound-render.js <dir> '^(o|v|al)_' trim
  var TRIM = /*TRIM*/{"o_tick":0.4,"o_pop":-17.8,"o_page":-14,"o_tiep":-10.7,"o_xong":-13.5,"o_sai":1,"o_mam":-7.1,"al_vot":-7.9,"al_nhac":-15.2,"al_com":-9,"bep":-9.9,"nhac":-10.5,"v_rua":-12.3,"v_nhat":-5.1,"v_vogao":-12.7,"v_camcom":-2.9,"v_got":-9.7,"v_thai":-0.4,"v_bam":1.1,"v_uop":-4.6,"v_dapTrung":-8.9,"v_ngam":-9.2,"v_phi":-14.9,"v_xao":-17.2,"v_ran":-16.2,"v_ranCho":-14.5,"v_chao":-17.3,"v_dunnuoc":-9.9,"v_luoc":-12.4,"v_kho":-8.9,"v_ham":-9.5,"v_nau":-10.6,"v_nem":-14.1,"v_hap":-15.7,"v_nghi":-14.3,"v_phamam":-5,"v_tron":-8.5,"v_vot":-7.4,"v_muc":-9,"v_don":-0.6,"v_ruaBat":-10.9}/*END*/;

  /* ------------------------------------------------------------------ the tune – original, written for this app. Note names with octave, ':' beats, '~' rest; one string per bar. F major */
  var TUNE = {
    A: ['A4:.5 F4:.5 C5:.5 C5:1 ~:1.5', '~:1 C5:.5 D5:.5 E5:.5 C5:1 ~:.5', 'D5:1.5 C5:.5 Bb4:.5 D5:1 ~:.5', 'Db5:1 Bb4:.5 Db5:.5 F5:1 ~:1', 'A4:.5 F4:.5 C5:.5 C5:1 A4:.5 F4:1', 'F#4:1 A4:.5 C5:.5 D5:1.5 ~:.5', 'Bb4:.5 A4:.5 G4:.5 Bb4:1 D5:.5 F5:1', 'E5:.5 D5:.5 C5:2 ~:1'],
    B: ['F5:2 D5:1 F5:1', 'E5:1.5 D5:.5 C5:2', '~:.5 C5:.5 E5:.5 C5:.5 A4:1 G4:1', 'A4:.5 F4:2 ~:1.5', '~:.5 G4:.5 A4:.5 Bb4:.5 D5:1 Bb4:1', 'C5:1.5 Bb4:.5 G4:1 E4:1', 'A4:.5 F4:.5 C5:.5 C5:2 ~:.5', '~:4'],
    C: ['~:1 D5:.5 D5:.5 A4:.5 F4:1 ~:.5', 'E4:.5 G4:.5 C#5:1 A4:1 ~:1', '~:1 D5:.5 D5:.5 F5:.5 D5:1 ~:.5', 'C5:1 A4:.5 F#4:1.5 ~:1', 'G4:.5 Bb4:.5 D5:1 D5:.5 C5:.5 Bb4:1', 'Db5:1.5 Bb4:.5 F4:1 ~:1', 'A4:.5 F4:.5 C5:.5 C5:1 ~:1.5', '~:1 E4:.5 G4:.5 Bb4:.5 G4:1 ~:.5'],
    D: ['C5:1 ~:.5 A4:.5 C5:1 F5:1', 'E5:.5 F5:.5 E5:.5 C5:1.5 ~:1', 'D5:1 ~:.5 Bb4:.5 D5:1 G5:1', 'F5:.5 E5:.5 D5:.5 C5:1.5 ~:1', '~:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:1', 'D5:.5 C5:.5 A4:.5 F4:1.5 ~:1', 'G4:1 Bb4:.5 A4:.5 G4:1 E4:1', 'F4:2.5 ~:1.5'],
    E: ['~:4', '~:1 F4:.5 D4:.5 F4:.5 Bb4:1 ~:.5', '~:4', '~:.5 G4:.5 Bb4:.5 C5:1 ~:1.5']
  };
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, tk;
  function pitch(n) { var m = /^([A-G])([#b]?)(\d)$/.exec(n); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (m[3] - 4); }      // semitones from C4
  for (tk in TUNE) TUNE[tk] = TUNE[tk].map(function (b) { var at = 0, L = b.split(' ').map(function (w) { var q = w.split(':'), o = [at, q[0] === '~' ? null : pitch(q[0]), +q[1]]; at += o[2]; return o; }); L.sum = at; var K = L.filter(function (o) { return o[1] !== null; }); K.sum = at; return K; });
  // bass root and fifth (semitones from C2), four strings of the ukulele g c e a (from C4)
  var CHORD = { F: [5, 0, 9, 0, 5, 9], C7: [0, 7, 7, 0, 4, 10], Dm: [2, 9, 9, 2, 5, 9], Bb: [10, 5, 10, 2, 5, 10], Bbm: [10, 5, 10, 1, 5, 10], Gm: [7, 2, 7, 2, 7, 10], Am: [9, 4, 7, 0, 4, 9], A7: [9, 4, 7, 1, 4, 9], D7: [2, 9, 9, 2, 6, 12], F7: [5, 0, 9, 3, 5, 9] };
  var HAR = { A: 'F Am Bb Bbm F D7 Gm C7', B: 'Bb C7 Am Dm Gm C7 F F7', C: 'Dm A7 Dm D7 Gm Bbm F C7', D: 'F Am Gm C7 Am D7 Gm F', E: 'F Bb F C7', I: 'F Bb F C7', J: 'Gm C7 F D7', K: 'Dm Bb Gm C7' };
  for (tk in HAR) HAR[tk] = HAR[tk].split(' ');
  function riff(t) { return t.split(' ').map(function (w) { var q = w.split(':'); return [+q[0], q[1], +q[2], +q[3]]; }); }   // beat : strings (0 1 2 3) or bass degree : gain : beats
  var UKE = { tia: ['0:1:.8:2 .5:2:.5:1.5 1:3:.65:1.5 1.5:0:.5:1.5 2:2:.7:1.5 2.5:3:.5:1 3:0:.6:1 3.5:2:.45:.8', '0:1:.8:2 .5:3:.5:1.5 1.5:2:.6:1.5 2:0:.65:1.5 2.5:3:.5:1 3.5:2:.5:.8'], chat: ['0:1:.6:1 1:0123:.5:.35 1.5:23:.3:.2 2:1:.5:1 3:0123:.5:.35 3.5:32:.3:.25', '0:1:.6:1 1:0123:.5:.35 2.5:23:.35:.3 3:0123:.5:.35'], thua: ['0:0123:.6:3 2.5:3:.4:1 3:2:.35:1', '0:0123:.55:2.5 3:23:.3:1'], lan: ['0:12:.6:1.5 1.5:03:.5:1.5 3:2:.5:1', '0:12:.6:1.5 1.5:3:.5:1 2:0:.45:1 2.5:23:.45:1.2'] };
  var BASS = { ren: ['0:r:1:1.4 1.5:5:.5:.4 2:5:.75:1 3.5:>:.5:.4', '0:r:1:1 1.5:r:.45:.4 2:5:.8:1.4'], thua: ['0:r:1:2.6', '0:r:1:1.7 2:5:.7:1.6'], di: ['0:r:1:.9 1:5:.7:.8 2:8:.75:.8 3:>:.65:.8', '0:r:1:.9 1:r:.6:.8 2:5:.8:.8 3:>:.65:.8'] };
  for (tk in UKE) UKE[tk] = UKE[tk].map(riff); for (tk in BASS) BASS[tk] = BASS[tk].map(riff);
  // percussion per swung eighth: ~ brush drawn, x brush tap on the pan, - ghost, O pot, d chopsticks
  var BEAT = { im: '........', soft: '~.x.~.x-', vua: '~-x.~-x-', day: 'O-x-O~x-', go: 'O.d.Ox.d' };
  // tune, lead (h whistle, d ukulele, m thumb piano), second voice, ukulele, bass, beat, bars
  var SECS = [['I', 0, 0, 'tia', 'thua', 'im', 4], ['A', 'h', 0, 'tia', 'ren', 'soft', 8], ['E', 'm', 0, 'chat', 'ren', 'soft', 4], ['B', 'h', 'm', 'chat', 'di', 'vua', 8], ['J', 0, 0, 'lan', 'ren', 'soft', 4], ['C', 'd', 0, 'thua', 'ren', 'go', 8], ['I', 0, 0, 'chat', 'di', 'day', 4], ['D', 'm', 0, 'tia', 'ren', 'vua', 8], ['A', 'h', 'm', 'chat', 'di', 'day', 8], ['K', 0, 0, 'tia', 'thua', 'im', 4]];
  var BPM = 92, SW = 0.6, KEYS = [0, 2, -3, -1, 3, 0, -2];
  var BAND = ['tram', 'uk1', 'uk2', 'uk3', 'xoa', 'quet', 'hs1', 'hs2', 'moc', 'thung', 'dua'];

  var CAP = 9.0e6, KEEP = { dua: 1, bop: 1, chen: 1, bat: 1, oca: 1, moc: 1, uk3: 1, len: 1, phi: 1 };
  var WARM = ['dua', 'bop', 'len', 'moc', 'chen', 'bat', 'oca', 'uk3', 'phi', 'trang', 'to', 'thot', 'uk2', 'uk1'].concat(BAND, ['cat', 'nuoc', 'xeo', 'liu', 'soi']);
  for (tk in R) if (WARM.indexOf(tk) < 0) WARM.push(tk);

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */
  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var cnt = { sfx: 0, act: 0, mus: 0, al: 0 }, loops = {}, mus = null, act = null, old = [], al = null, fire1 = [0, 0], breath = [1, 1], breathAt = 0;

    /* graph: pots, action, band -> under (duck) -> hush (alarm) -> felt (low-pass) -> rest -> limiter -> soft clip (-9.3) -> roof (-6) -> master (mute) -> out ; sfx -> felt ; alarm -> roof */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function shaper(knee, top, to) { var s = ctx.createWaveShaper(), c = new Float32Array(4097), i; for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); c[i] = (u < 0 ? -1 : 1) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } s.curve = c; s.connect(to); return s; }
    var master = gain(1, ctx.destination), roof = shaper(0.36, 0.498, master), clip = shaper(0.23, 0.34, roof);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var rest = gain(1, lim), felt = ctx.createBiquadFilter(); felt.type = 'lowpass'; felt.frequency.value = 6500; felt.Q.value = 0.5; felt.connect(rest);
    var bell = gain(1, roof), sfx = gain(1, felt), hush = gain(1, felt), under = gain(1, hush), pots = gain(1, under), wetS = gain(1), hushW = gain(1), wetU = gain(1, hushW), revOn = false;
    function reverb() {                                  // a small kitchen with curtains; one convolver for all
      if (revOn) return; revOn = true;
      var sr = ctx.sampleRate, n = Math.round(0.6 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), i, s = 0; bq(x, 'lp', 2600, 0.6, sr); bq(x, 'hp', 220, 0.7, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] *= exp(-t * 11) * smooth(0.003, 0.02, t) * (1 - smooth(0.4, 0.6, t)); }
        [[0.009, 0.5], [0.014, 0.4], [0.023, 0.34], [0.034, 0.25]].forEach(function (e, k) { var p = Math.round((e[0] + c * 0.0019 * (k + 1)) * sr); x[p] += e[1] * 0.5; x[p + 1] += e[1] * 0.4; });
        for (i = 0; i < n; i++) s += x[i] * x[i]; s = 0.75 / Math.sqrt(s); for (i = 0; i < n; i++) d[i] = x[i] * s;
      }
      bytes += n * 8; peakBytes = Math.max(peakBytes, bytes); var v = ctx.createConvolver(); v.normalize = false; v.buffer = b; wetS.connect(v); hushW.connect(v); v.connect(felt);
    }

    /* ---- buffers, rendered in slices, dropped when old */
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
    var MAX = { sfx: 48, act: 64, mus: 76, al: 40 };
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
    function lay(fn, g, k) { var L = []; fn(function (name, at, gn, rate, pan, wet, o) { L.push([name, at, gn * g, rate || 1, pan || 0, wet || 0, o || {}]); }, r, k || 0); return L; }
    function spill(L, t, p, rate, kind, to, wetTo, stretch) { L.forEach(function (q) { var o = q[6], w = { k: kind, to: to, wetTo: wetTo, g: q[2], rate: q[3] * rate, pan: clamp(q[4] + p, -1, 1), wet: q[5], lp: o.lp }; if (o.dur) { w.dur = o.dur; w.at = o.fade[0]; w.rel = o.fade[1]; } voice(q[0], t + (stretch ? stretch(q[1]) : q[1]), w); }); }
    function names(L) { var o = {}; L.forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); }
    var lastAt = {}, pends = [];
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    self.play = function (name, o) {
      if (!own(ONE, name)) return false; o = o || {}; var asked = ctx.currentTime, t = num(o.at, asked); if (t - (lastAt[name] === undefined ? -9 : lastAt[name]) < 0.04) return true; lastAt[name] = t;
      if (name === 'mam') self.duck(3200, 0.3); else if (name === 'xong') self.duck(900, 0.5);
      var L = lay(ONE[name], db('o_' + name) * clamp(num(o.gain, 1), 0, 1.6)), N = names(L);
      function go() { if (ctx.currentTime - asked < 0.6) spill(L, t + Math.max(0, ctx.currentTime - asked), clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3), 'sfx', sfx, wetS); }
      if (opt.sync || N.every(has)) go(); else { pends.push({ names: N, go: go }); first(N); } return true;
    };
    self.pending = function () { return pends.length > 0 || !!(al && !al.k) || !!(act && !act.k); };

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
    function fireplace(now) {                             // the burners behind everything
      if (now > breathAt) { breath = [0.7 + 0.6 * r(), 0.7 + 0.6 * r()]; breathAt = now + 2 + 4 * r(); for (var k in loops) loops[k].s.playbackRate.setTargetAtTime(loops[k].rate * (0.95 + 0.1 * r()), now, 1.3); }   // never the same speed twice
      var L = fire1[0], b = fire1[1], g = 0.3 * L * db('bep');
      loop('p1', 'liu', g * (1 - 0.65 * b) * breath[0], 1000 + 900 * b, 1.1, 0.9, pots); loop('p2', 'soi', g * smooth(0.25, 1, b) * 1.15 * breath[1], 700 + 1500 * b, 1.1, 0.9, pots); loop('p3', 'hoi', g * 0.12 * b * breath[0], 2600, 1.1, 0.85, pots);
    }

    /* ---- hands: one action on its own bus, one bar at a time, on the beat of the band if it plays */
    var BT = 60 / BPM;
    function swing(b, sw) { var e = Math.floor(b * 1.00001), f = b - e; return BT * (e + (f < 0.5 ? f * 2 * sw : sw + (f - 0.5) * 2 * (1 - sw))); }
    function needs(d) { var o = {}, L = [], q = rng(5), i; for (i = 0; i < 12; i++) d.bar(function (n) { o[n] = 1; }, q, i); d.bed.forEach(function (b) { L.push(b[0]); }); return Object.keys(o).concat(L); }
    self.viec = function (id) {
      id = own(VIEC, id) ? id : null; if (id === (act && act.id)) return; var t = ctx.currentTime;
      if (act) { act.g.gain.cancelScheduledValues(t); act.g.gain.setTargetAtTime(0, t, 0.12); act.w.gain.setTargetAtTime(0, t, 0.12); act.dead = t + 1.6; act.d.bed.forEach(function (b, i) { var key = act.key + i; if (loops[key]) loops[key].off = t + 1; }); old.push(act); act = null; }
      if (!id) return; var d = VIEC[id], g = db('v_' + id); act = { id: id, d: d, N: needs(d), g: gain(0, under), w: gain(g, wetU), G: g, k: 0, t0: 0, key: 'v' + (++useN) + '_', since: 0 }; if (!opt.sync) first(act.N);
    };
    function hands(t) {
      if (act && (act.k || opt.sync || act.N.map(want).every(Boolean))) {
        var d = act.d, i;
        if (!act.k) { act.t0 = t + 0.08; act.since = t; act.g.gain.setTargetAtTime(act.G, t, 0.07); }
        if (t - act.since > 40 && !act.tired) { act.tired = true; [act.g, act.w].forEach(function (g) { g.gain.setTargetAtTime(act.G * 0.56, t, 8); }); }
        if (act.t0 < t - 0.05) act.t0 = t + 0.08;
        while (act.t0 < t + 0.6) {
          if (mus && mus.bars) { var e = (act.t0 - mus.t0) / BT, n = Math.round(e); if (!act.k) n = Math.ceil(e); if (Math.abs(n - e) > 0.01) act.t0 = mus.t0 + n * BT; if (act.t0 < t) act.t0 += BT; }
          var k = act.k++, T = act.t0; d.bar(function (nm, b, g, rate, pan, wet, o) { voice(nm, Math.max(t, T + swing(b, 0.56) + (r() - 0.5) * 0.012), { k: 'act', to: act.g, wetTo: act.w, g: g, rate: rate, pan: pan, wet: wet, lp: o && o.lp }); }, r, k); act.t0 += 4 * BT;
        }
        var m = d.bm ? d.bm(act.k - 1) : null; d.bed.forEach(function (b, i) { loop(act.key + i, b[0], b[1] * (m ? m[i] : 1) * (0.88 + 0.12 * breath[i % 2]), b[2], m ? 0.9 : act.k < 2 ? 0.12 : 0.7, b[3], act.g); });
      }
      old = old.filter(function (o) { if (o.dead > t) return true; [o.g, o.w, o.dry, o.wet].forEach(function (g) { if (g) g.disconnect(); }); if (o.d) o.d.bed.forEach(function (b, i) { var L = loops[o.key + i]; if (L) { delete loops[o.key + i]; L.s.onended = function () { L.e.n--; try { L.s.disconnect(); L.f.disconnect(); L.g.disconnect(); } catch (e) {} }; L.s.stop(); } }); return false; });
    }

    /* ---- alarms */
    self.alarm = function (kind) {
      kind = own(ALARM, kind) ? kind : null; if (kind === (al && al.kind)) return; var t = ctx.currentTime, tc = kind ? 0.12 : 0.6, lv = kind ? 0.25 : 1;
      if (al) { var b = al.g; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, 0.05); al.w.gain.setTargetAtTime(0, t, 0.05); old.push({ dead: t + 3, g: b, w: al.w }); al = null; }
      [hush, hushW].forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(lv, t, tc); }); if (!kind) return;
      var d = ALARM[kind]; al = { kind: kind, d: d, N: names(lay(d.f, 1, 3)), g: gain(1, bell), w: gain(1, wetS), k: 0, t0: 0, since: t }; if (!opt.sync) first(al.N);
    };
    function ring(t) {
      if (!al || !(al.k || opt.sync || al.N.map(want).every(Boolean))) return; if (!al.k || al.t0 < t - 0.3) al.t0 = t + 0.06;
      while (al.t0 < t + 0.5) { var g = db('al_' + al.kind) * [0.8, 0.9, 1][Math.min(2, al.k)], d = al.d; spill(lay(d.f, g, al.k++), al.t0, 0, 1, 'al', al.g, al.w); al.t0 += t - al.since > 60 ? d.p2 : d.p; }     // the first two are softer: nobody should jump with a knife in the hand
    }

    /* ---- the band */
    function M(name, t, g, rate, pan, wet, more) { var o = { k: 'mus', g: g, rate: rate, pan: pan, wet: wet, to: mus.dry, wetTo: mus.wet }; for (var q in more) o[q] = more[q]; return voice(name, t, o); }
    function pluck(s, t, g, len, pan) { var n = s < 4 ? 'uk1' : s < 11 ? 'uk2' : 'uk3'; return M(n, t, g, st(s - (n === 'uk1' ? 0 : n === 'uk2' ? 7 : 14)), pan, 0.14, { dur: clamp(len, 0.09, 1.45), at: 0.002, rel: 0.09 }); }
    var PLAY = {                                          // s = semitones from C4
      h: function (s, t, len, g) { s += 12; var hi = s > 22, q = st(s - (hi ? 26 : 19)), o = M(hi ? 'hs2' : 'hs1', t, g * 0.2, q, -0.08, 0.34, { dur: Math.min(len * 0.94 + 0.05, 1.7), at: 0.03, rel: 0.09 }), p = o && o.s.playbackRate, a = mus.from; if (!o) return; if (a !== undefined && a !== s && Math.abs(a - s) < 6 && r() < 0.45) { p.setValueAtTime(q * st(a > s ? 1.1 : -1.1), o.t); p.linearRampToValueAtTime(q, o.t + 0.07); } mus.from = s; if (len > 0.9 && r() < 0.35) { p.setValueAtTime(q, o.t + len * 0.75); p.linearRampToValueAtTime(q * st(-1), o.t + len * 0.98); } },
      d: function (s, t, len, g) { pluck(s, t, g * 0.95, len * 1.4, 0.1); if (len > 0.8) for (var i = 1; i < 4; i++) pluck(s, t + 0.33 * i, g * 0.3, 0.3, 0.1); },
      m: function (s, t, len, g) { M('moc', t, g * 0.52, st(s + (s < 6 ? 12 : 0) - 14), 0.2, 0.26); }
    };
    function section() {
      var n = SECS.length, q = SECS[mus.sec % n].slice(), round = Math.floor(mus.sec / n); if (mus.sec % n === 0) mus.key = round < KEYS.length ? KEYS[round] : KEYS[Math.floor(r() * KEYS.length)]; mus.sec++;
      if (round) {                                        // later rounds: other hands on the same tunes, longer silences
        if (q[1] && r() < 0.28) q = [['I', 'J', 'K'][Math.floor(r() * 3)], 0, 0, q[3], q[4], q[5], r() < 0.5 ? 4 : 8];
        if (q[1]) { q[1] = ['h', 'd', 'm', 'h'][Math.floor(r() * 4)]; q[2] = r() < 0.35 ? (q[1] === 'm' ? 'd' : 'm') : 0; if (q[6] === 8) { q[0] = ['A', 'B', 'C', 'D'][Math.floor(r() * 4)]; if (q[0] === mus.last) q[0] = { A: 'B', B: 'D', C: 'A', D: 'C' }[q[0]]; mus.last = q[0]; } }
        q[3] = ['tia', 'tia', 'chat', 'lan', 'thua'][Math.floor(r() * 5)]; q[4] = ['ren', 'ren', 'thua', 'di'][Math.floor(r() * 4)]; q[5] = ['soft', 'vua', 'im', 'soft', 'go', 'day'][Math.floor(r() * 6)];
      }
      mus.s = q; mus.k = 0; mus.n = q[6]; mus.vary = round > 0; mus.pat = r() < 0.5 ? 1 : 0;
    }
    function bar1() {
      if (mus.k >= mus.n) section();
      var q = mus.s, k = mus.k++, t0 = mus.t0, har = HAR[q[0]], c = CHORD[har[k % har.length]], nx = CHORD[mus.k < mus.n ? har[mus.k % har.length] : 'F'], i, line = TUNE[q[0]] && TUNE[q[0]][k], K = mus.key; mus.bars++;
      function at(b) { return t0 + swing(b, SW); } function when(b, late) { return Math.max(t0, at(b) + (late || 0) + (r() - 0.5) * 0.012); }
      if (line) line.forEach(function (n, j) {
        if (mus.vary && n[0] % 1 && n[2] <= 0.5 && r() < 0.15) return; var s = n[1], len = at(n[0] + n[2]) - at(n[0]), g = 0.5 * (n[0] % 1 ? 0.85 : 1) * v(r, 0.08), t = when(n[0], 0.012); PLAY[q[1]](s + K, t, len, g);
        if (mus.vary && n[2] >= 1 && r() < 0.14 && q[1] !== 'h') PLAY[q[1]](s + K + 12, t + BT * 0.5, len * 0.4, g * 0.4);
        if (q[2] && (n[0] % 1 === 0 || n[2] >= 1)) { var b = null; for (i = 2; i < 6; i++) [0, -12, 12].forEach(function (o) { var z = c[i] + o; if (z < s - 2 && (b === null || z > b)) b = z; }); if (b !== null) PLAY[q[2]](b + K, t + 0.015, len, g * 0.55); }
      });
      BASS[q[4]][(k + mus.pat) % 2].forEach(function (b, j) { if (j && mus.vary && b[2] < 0.6 && r() < 0.25) return; var s = b[1] === '5' ? c[1] : b[1] === '8' ? c[0] + (c[0] < 5 ? 12 : 0) : b[1] === '>' ? nx[0] + (nx[0] > c[0] ? -2 : nx[0] === c[0] ? -5 : 2) : c[0]; M('tram', when(b[0]), 0.5 * b[2] * v(r, 0.07), st(s + K - 2), 0, 0.04, { dur: Math.max(0.14, b[3] * BT), at: 0.004, rel: 0.1 }); });
      UKE[q[3]][(k + (r() < 0.2 ? 1 : 0)) % 2].forEach(function (b) { if (mus.vary && b[2] <= 0.5 && r() < 0.14) return; var t = when(b[0]), S1 = b[1].split(''), quiet = line && line.length > 3 ? 0.8 : 1; if (S1.length > 2 && r() < 0.3) S1.reverse(); S1.forEach(function (z, j) { pluck(c[2 + +z] + K, t + j * 0.014, 0.36 * quiet * b[2] * v(r, 0.12) * (S1.length > 2 ? 0.72 : 1), b[3] * BT, 0.06 * +z - 0.26); }); });
      var bt = BEAT[q[5]]; for (i = 0; i < 8; i++) { var z = bt[i], t = when(i / 2), g = v(r, 0.16); if (z === '~') M('xoa', t, 0.1 * g, v(r, 0.05), i ? 0.28 : 0.12, 0.05); else if (z === 'x') M('quet', t, 0.15 * g, v(r, 0.02), 0.2, 0.08); else if (z === '-') M('quet', t, 0.045 * g, 1.1, 0.24, 0.05); else if (z === 'O') M('thung', t, 0.26 * g, 1, 0, 0.04); else if (z === 'd') M('dua', t, 0.07 * g, v(r, 0.03), 0.34, 0.14, { lp: 2400 }); }
      if (!line && r() < 0.4) { i = r() < 0.5 ? 1.5 : 2.5; M('moc', at(i), 0.13, st(c[4] + K - 2), 0.3, 0.3); M('moc', at(i + 0.5), 0.1, st(c[5] + K - 2), 0.3, 0.3); }
      mus.t0 += 4 * BT;
    }
    self.music = function (b) {
      if (!!b === !!mus) return; var t = ctx.currentTime; if (mus) { [mus.dry, mus.wet].forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.35); }); mus.dead = t + 4; old.push(mus); mus = null; return; }
      var g = db('nhac'); mus = { dry: gain(g, under), wet: gain(g, wetU), sec: opt.sec || 0, k: 0, n: 0, bars: 0, key: 0, t0: t + 0.12 }; if (!opt.sync) BAND.map(want);
    };
    function play(t) { if (!mus || !opt.sync && !BAND.map(want).every(Boolean)) return; if (mus.t0 < t - 0.05) { mus.t0 = t + 0.1; } while (mus.t0 < t + 0.6) bar1(); }      // nobody starts before everybody is seated

    /* ---- public */
    self.pump = function () { var t = ctx.currentTime; ring(t); if (fire1[0] > 0 || Object.keys(loops).length) fireplace(t); play(t); hands(t); };
    self.stove = function (l, b) { fire1 = [clamp(num(l, 0), 0, 1), clamp(num(b, 0), 0, 1)]; };
    self.duck = function (ms, to) { var t = ctx.currentTime; [under, wetU].forEach(function (g) { var p = g.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.35), t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); }); };
    function sw(g, b, now) { var p = g.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); }
    self.mute = function (b, now) { sw(master, b, now); }; self.only = function (b) { sw(rest, b); };
    self.prepare = function (n) { if (own(ONE, n)) first(names(lay(ONE[n], 1))); if (own(VIEC, n)) first(needs(VIEC[n])); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx, act: cnt.act, mus: cnt.mus, al: cnt.al, loops: Object.keys(loops).length, buses: old.length, buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), viec: act ? act.id : '', alarm: al ? al.kind : '', rings: al ? al.k : 0, music: mus ? (mus.s ? mus.s[0] + ':' + mus.k : 'wait') : '', stove: fire1 }; };
    self.grid = function () { return { act: act && act.t0, mus: mus && mus.t0, beat: BT }; };
  }

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, watch = 0, waiting = [], W = { viec: null, stove: [0, 0], music: false, alarm: null, only: false, ses: 'ambient' }, seen = -1, stuck = 0;
  function safe(f) { try { return f(); } catch (e) { if (Com.Sound && Com.Sound.debug && root.console) console.warn('Com.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }   // also from iOS 'interrupted'; refused: the next touch or the watchdog tries again
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function apply() { safe(function () { eng.alarm(W.alarm); eng.viec(W.viec); eng.stove(W.stove[0], W.stove[1]); eng.music(W.music); eng.only(W.only); }); }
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
      try { try { ctx = new AC({ latencyHint: 'balanced' }); } catch (e) { ctx = new AC(); } eng = new Engine(ctx); eng.warm(); eng.mute(muted, true); }
      catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      watch = setInterval(function () { if (started) onTouch(); }, 4000);                       // after a phone call nobody touches the screen, but the pot still has to ring
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  function set(k, x, f) { W[k] = x; if (eng && ctx.state === 'running' && !muted) { safe(f); poke(); } }
  Com.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), alarms: Object.keys(ALARM), debug: false,
    setMuted: function (b) { muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); } },
    alarmOnly: function (b) { set('only', !!b, function () { eng.only(W.only); }); },
    play: function (n, o) { ask(n, o); },
    viec: function (id, o) { var off = o && o.on === false; if (off && id && id !== W.viec) return; set('viec', off || typeof id !== 'string' ? null : id, function () { eng.viec(W.viec); }); },
    stove: function (l, b) { set('stove', [num(l, 0), num(b, 0)], function () { eng.stove(W.stove[0], W.stove[1]); }); },
    alarm: function (k) { k = Object.prototype.hasOwnProperty.call(ALARM, k) ? k : null; if (k === W.alarm || k && W.alarm && ALARM[k].rank < ALARM[W.alarm].rank) return; set('alarm', k, function () { eng.alarm(W.alarm); }); },
    music: function (b) { set('music', !!b, function () { eng.music(W.music); }); },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    prepare: function (id) { if (eng) safe(function () { eng.prepare(id); }); },
    session: function (t) { W.ses = t === 'playback' ? 'playback' : 'ambient'; if (ctx) session(); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _ONE: ONE, _VIEC: VIEC, _TRIM: TRIM, _T: { TUNE: TUNE, CHORD: CHORD, HAR: HAR, SECS: SECS }
  };
})(typeof window !== 'undefined' ? window : globalThis);
