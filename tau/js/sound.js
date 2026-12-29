/* Tàu – Tau.Sound
 * Everything is synthesised. Textures are short mono buffers written sample by sample (lazily, a few ms at a time) and played as
 * overlapping grains with random start, length and speed, so nothing ever loops. Wheels are scheduled from the position on the track.
 *
 *   Tau.Sound.unlock()                  inside a tap / click / key handler (safe to call every time)
 *   Tau.Sound.update(env)               every frame: {km, S, speed, night, rain, hour, tunnel, bridge, iron, station, segment, wind}
 *   Tau.Sound.play(name, {gain, pan, pitch})   coi chuyenbanh phanh loa loa_noi bam dat tra giay cham sanga sanga_tat hanhtrinhxong
 *   Tau.Sound.setMix({tau, mua, ngoai}) 0..1.5 each       mix() -> current
 *   Tau.Sound.sleepFade(minutes)        fades everything to silence, then sleeps; sleepFade(0) cancels / wakes up
 *   Tau.Sound.setMuted(b) / isMuted()   duck(ms)
 *   Tau.Sound.event(name)               'tau_nguoc' (oncoming train) 'duongngang' (level crossing) 'sam' (thunder) 'chuong' (church)
 * If update() stops (hidden tab) the train keeps rolling at its last speed on the audio clock, through the right tunnels and bridges.
 */
(function (root) {
  'use strict';
  var Tau = root.Tau = root.Tau || {};
  var PI2 = Math.PI * 2;

  /* ------------------------------------------------------------------ helpers */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(k, s) { var t = Math.imul((k | 0) ^ (s | 0) * 0x9E3779B1, 0x85EBCA6B); t = Math.imul(t ^ (t >>> 13), 0xC2B2AE35); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function st(n) { return Math.pow(2, n / 12); }
  function smooth(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function curve(pts, h) {                               // hour curve from [[h,v],...], wraps at 24
    h = ((h % 24) + 24) % 24;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length], h1 = q[0] + (i === pts.length - 1 ? 24 : 0), x = h < pts[0][0] ? h + 24 : h;
      if (x >= p[0] && x <= h1) return p[1] + (q[1] - p[1]) * ((x - p[0]) / (h1 - p[0] || 1));
    }
    return pts[0][1];
  }
  // in-place biquad; loop = run once first, so a periodic input gives a periodic output
  function bqInit(type, f, q, sr) {
    f = Math.min(f, sr * 0.47);
    var w = PI2 * f / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b0, b1, b2;
    if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; } else { b0 = al; b1 = 0; b2 = -al; }
    return [b0 / a0, b1 / a0, b2 / a0, -2 * c / a0, (1 - al) / a0, 0, 0, 0, 0];
  }
  function bqRun(x, k, i, n, write) {
    var b0 = k[0], b1 = k[1], b2 = k[2], a1 = k[3], a2 = k[4], x1 = k[5], x2 = k[6], y1 = k[7], y2 = k[8], v, y;
    for (; i < n; i++) { v = x[i]; y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; if (write) x[i] = y; }
    k[5] = x1; k[6] = x2; k[7] = y1; k[8] = y2;
  }
  function bq(x, type, f, q, sr) { bqRun(x, bqInit(type, f, q, sr), 0, x.length, true); return x; }
  var CH = 40000;
  function* bqs(x, type, f, q, sr) {
    var k = bqInit(type, f, q, sr), n = x.length; bqRun(x, k, Math.max(0, n - (sr >> 1)), n, false);
    for (var i = 0; i < n; i += CH) { bqRun(x, k, i, Math.min(n, i + CH), true); yield; }
    return x;
  }
  function noise(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; }
  function* noises(n, r) { var x = new Float32Array(n); for (var i = 0; i < n; i++) { x[i] = r() * 2 - 1; if (i % CH === CH - 1) yield; } return x; }
  function mix(d, s, g, at) { at = at | 0; var n = Math.min(s.length, d.length - at); for (var i = 0; i < n; i++) d[at + i] += s[i] * g; return d; }
  function mixLoop(d, s, g, at) { var N = d.length, j = ((at | 0) % N + N) % N; for (var i = 0; i < s.length; i++) { d[j] += s[i] * g; if (++j === N) j = 0; } }
  // decaying sine added into d. t60 and atk in seconds
  function mode(d, sr, at, f, amp, t60, ph, atk) {
    if (f > sr * 0.45) return;
    var i0 = Math.max(0, Math.round(at * sr)), n = Math.min(d.length - i0, Math.ceil(t60 * sr * 1.1)), w = PI2 * f / sr, k = Math.pow(0.001, 1 / (t60 * sr));
    var s = Math.sin(ph || 0), c = Math.cos(ph || 0), cw = Math.cos(w) * k, sw = Math.sin(w) * k, na = Math.max(1, (atk || 0.0006) * sr);
    for (var i = 0; i < n; i++) { d[i0 + i] += s * amp * (i < na ? i / na : 1); var s2 = s * cw + c * sw; c = c * cw - s * sw; s = s2; }
  }
  function burst(r, sr, dur, atk, type, f, q, pw) {
    var n = Math.round(dur * sr), x = noise(n, r), na = Math.max(1, atk * sr); bq(x, type, f, q, sr);
    for (var i = 0; i < n; i++) x[i] *= Math.min(1, i / na) * Math.pow(1 - i / n, pw || 2);
    return x;
  }
  function peak(x) { var m = 0; for (var i = 0; i < x.length; i++) { var a = x[i] < 0 ? -x[i] : x[i]; if (a > m) m = a; } return m; }
  function rms(x) { var m = 0; for (var i = 0; i < x.length; i++) m += x[i] * x[i]; return Math.sqrt(m / x.length); }
  function scale(x, g) { for (var i = 0; i < x.length; i++) x[i] *= g; return x; }
  function done(x, sr, fin, fout) {                      // one-shot: no DC, soft ends, peak 1
    bq(x, 'hp', 30, 0.7, sr);
    var a = Math.max(2, Math.round((fin || 0.0008) * sr)), b = Math.round((fout || 0.03) * sr), n = x.length, i;
    for (i = 0; i < a; i++) x[i] *= i / a;
    for (i = 0; i < b; i++) x[n - 1 - i] *= i / b;
    return scale(x, 1 / (peak(x) || 1));
  }
  function* tex(x, sr, hp) { yield* bqs(x, 'hp', hp || 30, 0.7, sr); scale(x, 0.1 / (rms(x) || 1)); yield; return x; }   // texture: RMS 0.1
  function drive(x, k) { var n = Math.tanh(k); for (var i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / n; return x; }

  /* ------------------------------------------------------------------ recipes: name -> [rate, function*(sr, r) -> Float32Array] */
  var A = 32000, B = 24000, C = 22050, R = {};

  R.nhieu = [B, function* (sr, r) {                      // pink noise, the mother of every rumble, hiss and wind
    var N = 23 * sr, x = new Float32Array(N), b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0;
    for (var i = -4000; i < N; i++) {
      var w = r() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; b3 = 0.9985 * b3 + w * 0.02; b4 = 0.88 * b4 + w * 0.1;
      if (i >= 0) x[i] = b0 + b1 + b2 + b3 + b4 + w * 0.1848; if (i % CH === CH - 1) yield;
    }
    return yield* tex(x, sr, 22);
  }];

  // ---- wheels. The blow of an axle over a joint, heard through springs, floor and seat
  function tach(v) {
    return function* (sr, r) {
      var x = new Float32Array(Math.round(0.42 * sr)), k = 0.94 + 0.12 * r();
      mode(x, sr, 0, 64 * k, 0.85, 0.26, 0, 0.006); mode(x, sr, 0, 109 * k, 0.75, 0.17, 0.6, 0.004); mode(x, sr, 0.001, 187 * k, 0.6, 0.12, 1, 0.003);
      mode(x, sr, 0.001, (322 + 24 * v) * k, 0.52, 0.085, r() * 6, 0.002); mode(x, sr, 0.002, (468 + 31 * (v % 3)) * k, 0.42, 0.065, r() * 6, 0.002);
      mode(x, sr, 0.001, (742 - 27 * v) * k, 0.30, 0.045, r() * 6, 0.0015); mode(x, sr, 0.001, (1130 + 60 * v) * k, 0.15, 0.03, r() * 6, 0.0012);
      mix(x, burst(r, sr, 0.07, 0.0025, 'bp', 560, 0.6, 2.5), 1.3); mix(x, burst(r, sr, 0.022, 0.0012, 'bp', 1700, 0.7, 2.5), 0.42);
      for (var i = 0; i < 5; i++) mix(x, burst(r, sr, 0.02, 0.002, 'bp', 500 + 900 * r(), 1.2, 2), 0.25 * r(), (0.03 + 0.12 * r()) * sr);   // the bogie shakes itself
      return done(x, sr, 0.0015, 0.09);
    };
  }
  for (var v0 = 0; v0 < 6; v0++) R['tach' + v0] = [B, tach(v0)];
  function iron(v) {                                     // girder answering: inharmonic, hollow, not pretty
    return function* (sr, r) {
      var x = new Float32Array(Math.round(1.0 * sr)), F = [[131, 0.8, 0.5], [203, 1, 0.75], [291, 0.8, 0.6], [418, 0.62, 0.7], [557, 0.45, 0.5], [797, 0.24, 0.4], [1093, 0.12, 0.28], [1571, 0.05, 0.2]];
      F.forEach(function (f, i) { var k = 1 + (r() - 0.5) * 0.09; mode(x, sr, 0, f[0] * k, f[1], f[2], r() * 6, 0.004); mode(x, sr, 0.004, f[0] * k * 1.017, f[1] * 0.5, f[2] * 0.8, r() * 6, 0.004); });
      mix(x, burst(r, sr, 0.09, 0.003, 'bp', 480, 0.7, 2), 0.9);
      return done(x, sr, 0.002, 0.2);
    };
  }
  for (v0 = 0; v0 < 3; v0++) R['sat' + v0] = [C, iron(v0)];
  function creak(v) {                                    // seat frames and panels: stick–slip through a wooden box
    return function* (sr, r) {
      var L = 0.28 + 0.13 * v, n = Math.round((L + 0.12) * sr), ex = new Float32Array(n), t = 0.01, f0 = 34 + 9 * v, x = new Float32Array(n);
      while (t < L) { var u = t / L, i = Math.round(t * sr), a = Math.sin(Math.PI * Math.pow(u, 0.7)) * (0.6 + 0.4 * r()); ex[i] += a; ex[i + 1] -= a * 0.6; t += (1 + 0.35 * (r() - 0.5)) / (f0 * (1 + 0.7 * Math.sin(Math.PI * u * (v % 2 ? 1 : 0.6)))); }
      [[275 + 37 * v, 5, 1], [520 + 60 * v, 7, 0.9], [930 - 40 * v, 6, 0.5], [1520, 5, 0.18]].forEach(function (m) { mix(x, bq(new Float32Array(ex), 'bp', m[0], m[1], sr), m[2]); });
      return done(x, sr, 0.004, 0.06);
    };
  }
  for (v0 = 0; v0 < 5; v0++) R['ket' + v0] = [C, creak(v0)];
  R.lach = [B, function* (sr, r) {                       // a loose latch on the luggage rack
    var x = new Float32Array(Math.round(0.3 * sr)), t = 0, a = 1, g = 0.034;
    for (var i = 0; i < 6; i++) { mode(x, sr, t, 1480 * (1 + 0.02 * r()), a * 0.5, 0.05, r() * 6, 0.001); mode(x, sr, t, 870, a, 0.045, r() * 6, 0.001); mode(x, sr, t, 2310, a * 0.18, 0.03, 0, 0.001); t += g * (0.8 + 0.5 * r()); a *= 0.72; }
    return done(x, sr, 0.001, 0.04);
  }];

  // ---- couplings, brakes
  R.moc = [B, function* (sr, r) {                        // one coupling taking up slack
    var x = new Float32Array(Math.round(0.6 * sr));
    [[71, 1, 0.3], [128, 0.8, 0.25], [236, 0.7, 0.2], [377, 0.55, 0.2], [611, 0.4, 0.16], [904, 0.24, 0.12], [1420, 0.1, 0.08]].forEach(function (m) { mode(x, sr, 0, m[0], m[1], m[2], r() * 6, 0.003); mode(x, sr, 0.041, m[0] * 1.02, m[1] * 0.45, m[2] * 0.8, r() * 6, 0.003); });
    mix(x, burst(r, sr, 0.06, 0.002, 'lp', 1500, 0.7, 2.5), 0.9);
    return done(x, sr, 0.0015, 0.1);
  }];

  // ---- horn: two bells a warm third apart, as it leaves the locomotive; distance is added when played
  R.coi = [C, function* (sr, r) {
    var n = Math.round(2.9 * sr), x = new Float32Array(n), F = [277.18, 349.23], j, k, i;
    for (j = 0; j < 2; j++) for (k = 1; k <= 9; k++) {
      var ph = r() * 6, a = Math.pow(k, -1.05) * (k === 2 || k === 3 ? 1.25 : 1) * (j ? 0.85 : 1), f = F[j] * k * (1 + (r() - 0.5) * 0.0015), wob = 0, w1 = 0;
      for (i = 0; i < n; i++) {
        var t = i / sr; if (i % 256 === 0) w1 = (r() - 0.5) * 0.02; wob += (w1 - wob) * 0.002;
        ph += PI2 * f * (1 - 0.05 * Math.exp(-t * 14) + wob * 0.2) / sr; if (ph > 1e4) ph -= PI2 * 1500;
        x[i] += Math.sin(ph) * a * smooth(0, 0.09 + 0.02 * k, t - 0.03 * j) * (1 + wob * 3);
      }
      yield;
    }
    drive(x, 0.35); return done(x, sr, 0.01, 0.12);
  }];

  // ---- speech that says nothing: glottal pulses through wandering vowels, Vietnamese tone contours
  var VOW = [[760, 1300], [520, 1900], [340, 2250], [480, 900], [350, 800], [610, 1500], [420, 1400]], TONE = [[1, 1], [1, 0.78], [0.98, 1.26], [0.95, 0.72], [0.92, 1.18], [0.86, 0.74]];
  function* talk(sr, r, dur, f0, rate, rest) {
    var n = Math.round(dur * sr), x = new Float32Array(n), t = 0.02, i, ph = 0, l1 = 0, d1 = 0, l2 = 0, d2 = 0, c1 = 0, c2 = 0, lp = 0;
    while (t < dur - 0.1) {
      var L = (0.75 + 0.5 * r()) / rate, m = Math.min(Math.round(L * sr), n - Math.round(t * sr) - 1), at = Math.round(t * sr), va = VOW[Math.floor(r() * 7)], vb = VOW[Math.floor(r() * 7)], to = TONE[Math.floor(r() * 6)], a = 0.65 + 0.35 * r(), cons = 0.05 + 0.03 * r(), hi = r() < 0.5 ? 0.35 : 0.08;
      for (i = 0; i < m; i++) {
        var u = i / m, f = f0 * (to[0] + (to[1] - to[0]) * smooth(0.25, 0.95, u)); ph += f / sr; var im = 0; if (ph >= 1) { ph -= 1; im = 1; }
        if (i % 32 === 0) { var q = 0.5 * smooth(0.2, 0.9, u); c1 = 2 * Math.sin(Math.PI * (va[0] + (vb[0] - va[0]) * q) / sr); c2 = 2 * Math.sin(Math.PI * (va[1] + (vb[1] - va[1]) * q) / sr); }
        lp += (im * 14 - lp) * 0.22; var e = smooth(cons, cons + 0.12, u) * (1 - smooth(0.78, 1, u)), s = lp * e + (r() - 0.5) * hi * (u < cons ? 1 : 0.06 * e);
        l1 += c1 * d1; d1 += c1 * (s - l1 - 0.16 * d1); l2 += c2 * d2; d2 += c2 * (s - l2 - 0.13 * d2);
        x[at + i] += (d1 + 0.55 * d2) * a;
      }
      t += L * (r() < 0.12 ? 1.4 : 0.98) + (r() < rest ? 0.25 + 0.8 * r() : 0); yield;
    }
    return x;
  }
  R.noi = [C, function* (sr, r) {                        // platform loudspeaker, one soft voice, words long lost
    var x = yield* talk(sr, r, 3.0, 212, 4.6, 0.09); bq(x, 'hp', 260, 0.7, sr); bq(x, 'lp', 1300, 0.7, sr);
    mix(x, bq(new Float32Array(x), 'bp', 620, 1.6, sr), 0.9); yield;
    var d = new Float32Array(x); bq(d, 'lp', 900, 0.6, sr);
    [[0.071, 0.34], [0.137, 0.26], [0.223, 0.18], [0.35, 0.1]].forEach(function (e) { mix(x, d, e[1], e[0] * sr); });
    var hz = noise(x.length, r); bq(hz, 'bp', 900, 0.6, sr); mix(x, hz, 0.02 * peak(x)); drive(scale(x, 1 / peak(x)), 0.8);
    return done(x, sr, 0.25, 0.6);
  }];
  R.dam = [C, function* (sr, r) {                        // people on a platform
    var N = Math.round(9.2 * sr), x = new Float32Array(N);
    for (var k = 0; k < 11; k++) { var y = yield* talk(sr, r, 8.9, k % 2 ? 105 + 40 * r() : 185 + 60 * r(), 3.6 + 1.6 * r(), 0.3); bq(y, 'lp', 700 + 900 * r(), 0.6, sr); mixLoop(x, y, 0.4 + 0.6 * r(), r() * N); yield; }
    yield* bqs(x, 'hp', 170, 0.7, sr); return yield* tex(x, sr);
  }];
  R.may = [C, function* (sr, r) {                        // diesel idling at the head of the train
    var N = Math.round(6.2 * sr), K = 6.2 * 38 | 0, ex = new Float32Array(N), x = new Float32Array(N), i, k;
    for (k = 0; k < K; k++) { var at = (k + (r() - 0.5) * 0.12) * N / K, a = 0.7 + 0.3 * r() + (k % 4 ? 0 : 0.35), len = Math.round(0.006 * sr); for (i = 0; i < len; i++) ex[((at | 0) + i + N) % N] += a * Math.sin(Math.PI * i / len); }
    yield; for (k = 0; k < 4; k++) { mix(x, yield* bqs(new Float32Array(ex), 'bp', [58, 112, 205, 390][k], [2, 2.2, 2.5, 2][k], sr), [0.8, 1, 0.8, 0.5][k]); }
    var nz = yield* noises(N, r); yield* bqs(nz, 'lp', 260, 0.6, sr); mix(x, nz, 0.35);
    return yield* tex(x, sr);
  }];

  // ---- small things on the table
  R.chuongga = [A, function* (sr, r) {                   // one bar of the station chime, 440 Hz
    var x = new Float32Array(Math.round(2.4 * sr));
    mode(x, sr, 0, 440, 1, 2.3, 0, 0.005); mode(x, sr, 0, 441.1, 0.4, 2.0, 1, 0.005); mode(x, sr, 0, 880, 0.22, 1.2, 0, 0.004); mode(x, sr, 0, 440 * 2.76, 0.17, 0.4, 0, 0.003); mode(x, sr, 0, 440 * 4.1, 0.05, 0.16, 0, 0.002);
    return done(x, sr, 0.002, 0.4);
  }];
  R.bam = [A, function* (sr, r) {                        // punch: jaws, paper, spring back
    var x = new Float32Array(Math.round(0.34 * sr));
    [[0, 0.55], [0.052, 1], [0.165, 0.42]].forEach(function (h, i) {
      mode(x, sr, h[0], 640 + 90 * i, 0.6 * h[1], 0.05, 0, 0.001); mode(x, sr, h[0], 1720 - 130 * i, 0.55 * h[1], 0.045, 1, 0.0008); mode(x, sr, h[0], 2950 + 210 * i, 0.28 * h[1], 0.035, 2, 0.0008); mode(x, sr, h[0], 210, 0.5 * h[1], 0.06, 0, 0.002);
      mix(x, burst(r, sr, i === 1 ? 0.03 : 0.012, 0.0008, 'bp', i === 1 ? 1500 : 2400, 0.7, 2.5), h[1], h[0] * sr);
    });
    return done(x, sr, 0.0008, 0.06);
  }];
  R.dat = [A, function* (sr, r) {
    var x = new Float32Array(Math.round(0.36 * sr));
    [[0, 1], [0.047, 0.3]].forEach(function (h) { mode(x, sr, h[0], 142, h[1], 0.15, 0, 0.003); mode(x, sr, h[0], 263, 0.75 * h[1], 0.1, 1, 0.002); mode(x, sr, h[0], 431, 0.5 * h[1], 0.07, 1, 0.002); mode(x, sr, h[0], 890, 0.18 * h[1], 0.035, 0, 0.0015); mix(x, burst(r, sr, 0.03, 0.0015, 'lp', 1300, 0.7, 3), 0.55 * h[1], h[0] * sr); });
    return done(x, sr, 0.001, 0.06);
  }];
  R.ly = [A, function* (sr, r) {                         // thick tumbler, half full
    var x = new Float32Array(Math.round(0.5 * sr)), f = 1760;
    mode(x, sr, 0, f, 1, 0.36, 0, 0.001); mode(x, sr, 0, f * 1.011, 0.5, 0.3, 1, 0.001); mode(x, sr, 0, f * 1.93, 0.3, 0.14, 0); mode(x, sr, 0, f * 2.87, 0.09, 0.06, 2); mode(x, sr, 0, 590, 0.28, 0.06, 0, 0.0015);
    return done(x, sr, 0.0008, 0.08);
  }];
  R.giay = [A, function* (sr, r) {                       // a ticket unfolded
    var L = 0.85, n = Math.round(L * sr), x = new Float32Array(n), sl = noise(n, r), i, e = 0, tg = 0;
    bq(sl, 'bp', 2300, 0.6, sr);
    for (i = 0; i < n; i++) { if (i % 420 === 0) tg = Math.pow(r(), 2); e += (tg - e) * 0.006; var u = i / n; x[i] = sl[i] * e * 0.55 * (Math.pow(Math.sin(Math.PI * Math.min(1, u / 0.52)), 2) * (u < 0.52 ? 1 : 0) + 0.7 * Math.pow(Math.sin(Math.PI * clamp((u - 0.5) / 0.5, 0, 1)), 2)); }
    yield; for (i = 0; i < 46; i++) { var t = r(), w = 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * 2 * t), 2); mix(x, burst(r, sr, 0.003 + 0.009 * r(), 0.0005, 'bp', 900 + 2600 * r(), 1.3, 2.5), 0.4 * w * Math.pow(r(), 1.6), t * 0.94 * n); }
    return done(x, sr, 0.01, 0.12);
  }];
  R.cham = [A, function* (sr, r) {
    var x = new Float32Array(Math.round(0.12 * sr)); mode(x, sr, 0, 415, 1, 0.075, 0, 0.0025); mode(x, sr, 0, 830, 0.3, 0.04, 0, 0.002); mode(x, sr, 0, 196, 0.4, 0.07, 0, 0.003); mix(x, burst(r, sr, 0.008, 0.001, 'lp', 1800, 0.7, 2), 0.2); return done(x, sr, 0.001, 0.03);
  }];

  // ---- strings
  function tranh(f, len) {
    return function* (sr, r) {
      var x = new Float32Array(Math.round(len * sr)), m = Math.min(24, Math.floor(8500 / f));
      for (var n = 1; n <= m; n++) {
        var a = Math.abs(Math.sin(n * Math.PI * 0.13)) / Math.pow(n, 1.2), fn = f * n * Math.sqrt(1 + 0.00012 * n * n), d = len * 1.75 / (1 + 0.2 * n + 0.016 * n * n);
        mode(x, sr, 0, fn, a, d, 0, 0.0012); mode(x, sr, 0, fn * 1.0004 + 0.12, a * 0.35, d * 1.15, 0.9, 0.002); if (n % 5 === 0) yield;
      }
      mix(x, burst(r, sr, 0.014, 0.0008, 'bp', 2600, 0.8, 3), 0.14); mode(x, sr, 0, 210, 0.12, 0.12, 0, 0.002); mode(x, sr, 0, 395, 0.08, 0.1, 1, 0.002);
      return done(x, sr, 0.0008, 0.3);
    };
  }
  R.tr1 = [B, tranh(220, 2.8)]; R.tr2 = [B, tranh(392, 2.4)];
  R.bau = [C, function* (sr, r) {
    var x = new Float32Array(Math.round(3.4 * sr)), amp = [1, 0.34, 0.2, 0.09, 0.05, 0.025];
    for (var n = 0; n < 6; n++) mode(x, sr, 0, 440 * (n + 1), amp[n], 4.6 / (1 + 0.4 * n), 0, 0.007);
    mix(x, burst(r, sr, 0.012, 0.001, 'lp', 1800, 0.7, 3), 0.08); return done(x, sr, 0.002, 0.9);
  }];

  // ---- bells
  R.keng = [B, function* (sr, r) {                       // crossing bell
    var x = new Float32Array(Math.round(0.95 * sr));
    [[1046, 1, 0.8], [1052, 0.5, 0.7], [523, 0.35, 0.5], [2093, 0.3, 0.35], [2810, 0.16, 0.22], [1580, 0.12, 0.3]].forEach(function (m, i) { mode(x, sr, 0, m[0], m[1], m[2], i, 0.003); });
    return done(x, sr, 0.002, 0.15);
  }];
  R.chuongnt = [C, function* (sr, r) {                   // church bell: hum, prime, minor tierce, quint, nominal
    var x = new Float32Array(Math.round(4.2 * sr));
    [[147, 0.55, 5], [294, 0.7, 3.4], [350, 0.75, 2.8], [441, 0.35, 1.9], [588, 1, 2.4], [882, 0.42, 1.3], [1176, 0.25, 0.8], [1590, 0.1, 0.4]].forEach(function (m, i) { mode(x, sr, 0, m[0], m[1], m[2], i, 0.008); mode(x, sr, 0, m[0] * 1.0028, m[1] * 0.45, m[2] * 0.9, i * 2, 0.008); });
    return done(x, sr, 0.004, 1.2);
  }];

  // ---- weather
  R.mua = [B, function* (sr, r) {                        // steady rain on the carriage roof (padded steel)
    var N = Math.round(8.6 * sr), ex = new Float32Array(N), n = 950 * 8.6 | 0, x = new Float32Array(N), i, a;
    for (i = 0; i < n; i++) { a = Math.pow(r(), 8); var j = Math.floor(r() * N); ex[j] += a * (r() < 0.5 ? -1 : 1); ex[(j + 1) % N] += a * 0.5; } yield;
    var M = [[170, 1.6, 1.7], [290, 2, 1.5], [540, 2, 1.25], [930, 1.8, 0.9], [1650, 1.5, 0.55], [2700, 1.4, 0.3]];
    for (i = 0; i < 6; i++) { mix(x, yield* bqs(new Float32Array(ex), 'bp', M[i][0], M[i][1], sr), M[i][2]); yield; }
    a = yield* noises(N, r); yield* bqs(a, 'bp', 1200, 0.45, sr); mix(x, a, 0.02); drive(x, 0.42 / rms(x)); yield;
    return yield* tex(x, sr, 60);
  }];
  R.kinh = [B, function* (sr, r) {                       // drops on the glass beside you
    var N = Math.round(7.6 * sr), x = new Float32Array(N);
    for (var i = 0; i < 175; i++) {
      var n = Math.round(0.07 * sr), y = new Float32Array(n), a = 0.12 + 0.88 * Math.pow(r(), 2.6), f = 620 + 1500 * Math.pow(r(), 1.5);
      mode(y, sr, 0, f, 1, 0.032 + 0.02 * r(), 0, 0.0012); mode(y, sr, 0, f * 1.71, 0.3, 0.02, 1, 0.001); mode(y, sr, 0, 260 + 80 * r(), 0.5, 0.045, 0, 0.0016); mix(y, burst(r, sr, 0.008, 0.0008, 'bp', 2300, 0.8, 2), 0.25);
      mixLoop(x, y, a, r() * N); if (i % 30 === 0) yield;
    }
    drive(x, 0.32 / rms(x)); return yield* tex(x, sr, 120);
  }];
  R.sam = [C, function* (sr, r) {                        // far thunder; played slower still
    var N = Math.round(4.6 * sr), x = new Float32Array(N);
    for (var k = 0; k < 9; k++) {
      var len = Math.round((0.7 + 1.6 * r()) * sr), at = Math.round((k === 0 ? 0.05 : 0.1 + 2.3 * Math.pow(r(), 1.2)) * sr), b = noise(len, r), a = k === 0 ? 0.7 : 0.35 + 0.55 * r(), na = (0.12 + 0.25 * r()) * sr; bq(b, 'lp', 240 + 300 * r(), 0.6, sr);
      for (var i = 0; i < len; i++) b[i] *= Math.min(1, i / na) * Math.pow(1 - i / len, 2.2);
      mix(x, b, a, at); yield;
    }
    bq(x, 'lp', 560, 0.6, sr); return done(x, sr, 0.08, 1.0);
  }];

  // ---- the country outside
  R.ech = [C, function* (sr, r) {                        // frogs over the paddies: ếch, nhái, chàng hiu
    var N = Math.round(10.6 * sr), x = new Float32Array(N), k, c, i;
    var sp = [[2, 0.62, 31, 480, 1150, 0.30, 0.8], [3, 0.31, 58, 900, 1900, 0.13, 0.6], [3, 0.9, 24, 370, 820, 0.42, 0.75], [4, 0.23, 74, 1400, 2500, 0.07, 0.34]];   // animals, gap, pulse Hz, formants, length, level
    for (k = 0; k < sp.length; k++) for (c = 0; c < sp[k][0]; c++) {
      var q = sp[k], t = r() * 2, det = 0.93 + 0.14 * r(), lev = q[6] * (0.35 + 0.65 * r()), call = 0;
      while (t < 10.6) {
        if (call <= 0) { call = 3 + Math.floor(r() * 9); t += 0.6 + 2.4 * r(); }
        var L = q[5] * (0.85 + 0.3 * r()), n = Math.round((L + 0.06) * sr), y = new Float32Array(n), p = 0.004;
        while (p < L) { i = Math.round(p * sr); var e = Math.sin(Math.PI * Math.pow(p / L, 0.8)); y[i] += e; y[i + 1] -= 0.5 * e; p += (1 + 0.08 * (r() - 0.5)) / (q[2] * det * (1 + 0.18 * p / L)); }
        var z = bq(new Float32Array(y), 'bp', q[4] * det, 6, sr); bq(y, 'bp', q[3] * det, 6, sr); mix(y, z, 0.6);
        mixLoop(x, y, lev * 4, t * sr); t += q[1] * (0.9 + 0.25 * r()) + L; call--; yield;
      }
    }
    drive(x, 0.3 / rms(x)); return yield* tex(x, sr, 120);
  }];
  R.de = [C, function* (sr, r) {                         // crickets
    var N = Math.round(8.3 * sr), x = new Float32Array(N), bug = [[3150, 17, 3, 1], [2820, 11, 4, 0.7], [3480, 20, 2, 0.35]];
    for (var b = 0; b < 3; b++) for (var c = 0; c < bug[b][1]; c++) {
      var q = bug[b]; if (r() < 0.14) continue; var t0 = (c + (r() - 0.5) * 0.2) * N / q[1], amp = q[3] * (0.7 + 0.3 * r());
      for (var k = 0; k < q[2]; k++) { var n = Math.round(0.023 * sr), y = new Float32Array(n), f = q[0] * (1 + 0.004 * r()); for (var i = 0; i < n; i++) { var w = Math.sin(Math.PI * i / n); y[i] = Math.sin(PI2 * f * i / sr) * w * w * amp * (0.6 + 0.4 * (k + 1) / q[2]); } mixLoop(x, y, 1, t0 + k * 0.036 * sr); }
      if (c % 6 === 0) yield;
    }
    return yield* tex(x, sr, 200);
  }];
  R.ve = [C, function* (sr, r) {                         // cicadas at noon
    var N = Math.round(9.4 * sr), x = new Float32Array(N), bug = [[3500, 112, 3, 1], [4000, 129, 2, 0.8], [3150, 101, 4, 0.6]];
    for (var b = 0; b < 3; b++) {
      var q = bug[b], y = yield* noises(N, r), cyc = Math.round(q[1] * 9.4), p = r() * 6; yield* bqs(y, 'bp', q[0], 6, sr); yield* bqs(y, 'bp', q[0], 3, sr);
      for (var i = 0; i < N; i++) { var u = i / N, sw = 0.5 + 0.5 * Math.sin(PI2 * q[2] * u + p); x[i] += y[i] * (0.25 + 0.75 * sw * sw) * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(PI2 * cyc * u))) * q[3]; } yield;
    }
    return yield* tex(x, sr, 200);
  }];
  R.pho = [C, function* (sr, r) {                        // a city two streets away
    var N = Math.round(12.1 * sr), x = new Float32Array(N), nz = [['lp', 210, 0.6, 1.5], ['bp', 430, 0.7, 0.6], ['bp', 1050, 0.6, 0.14]], k, i;
    for (k = 0; k < 3; k++) { var a = yield* noises(N, r); yield* bqs(a, nz[k][0], nz[k][1], nz[k][2], sr); mix(x, a, nz[k][3]); yield; }
    for (k = 0; k < 16; k++) {                           // blurred motorbikes
      var f = 48 + 48 * r(), len = Math.round((2.5 + 3 * r()) * sr), j = r() * N | 0, ph = 0, g = 0.03 + 0.045 * r(), h1 = 3 + Math.floor(r() * 3), w = 0;
      for (i = 0; i < len; i++) { var u = i / len, e = Math.sin(Math.PI * u); if (i % 64 === 0) w += (r() - 0.5 - w * 0.05) * 0.05; ph += PI2 * f * (1.02 - 0.05 * smooth(0.3, 0.7, u) + w * 0.03) / sr; x[j] += (Math.sin(ph * h1) + 0.7 * Math.sin(ph * (h1 + 1) + 1) + 0.5 * Math.sin(ph * (h1 + 3) + 2)) * e * e * g; if (++j === N) j = 0; if (i % 20000 === 19999) yield; }
      yield;
    }
    return yield* tex(x, sr);
  }];
  R.im = [8000, function* () { return new Float32Array(800); }];   // 0.1 s of nothing: the clock

  var WARM = ['nhieu', 'tach0', 'tach1', 'tach2', 'tach3', 'tach4', 'tach5', 'cham', 'dat', 'moc', 'bam', 'coi', 'chuongga', 'ket0', 'ket1', 'ket2', 'ket3', 'ket4', 'lach', 'giay', 'ly', 'keng', 'may', 'noi', 'sat0', 'sat1', 'sat2', 'dam'];

  /* ------------------------------------------------------------------ what lives where. [frogs, crickets, cicadas, sea, city, wind] */
  var LAND = {
    phoduongtau: [0, 0.15, 0.4, 0, 1, 0.2], ngoaithanh: [0.7, 0.7, 0.5, 0, 0.35, 0.4], dongbang: [1, 0.8, 0.35, 0, 0, 0.5], nhatho: [1, 0.8, 0.4, 0, 0, 0.5], nuidavoi: [0.8, 1, 0.8, 0, 0, 0.5],
    thanhnghe: [1, 0.8, 0.4, 0, 0, 0.6], doihatinh: [0.4, 1, 1, 0, 0, 0.5], nuiquangbinh: [0.25, 1, 1, 0, 0, 0.5], cattrang: [0.15, 0.5, 0.2, 0.15, 0, 1], quangtrihue: [0.9, 0.9, 0.7, 0, 0, 0.5],
    dampha: [0.4, 0.5, 0.2, 0.6, 0, 0.8], haivan: [0, 0.7, 0.7, 1, 0, 0.8], danang: [0, 0.3, 0.3, 0.1, 0.8, 0.4], quangnam: [1, 0.8, 0.5, 0, 0, 0.5], xudua: [0.8, 0.8, 0.6, 0, 0, 0.5], phuyen: [0.8, 0.8, 0.5, 0.1, 0, 0.6],
    deoca: [0, 0.6, 0.6, 1, 0, 0.8], nhatrang: [0, 0.3, 0.3, 0.25, 0.7, 0.4], camranh: [0.3, 0.5, 0.2, 0.3, 0, 0.7], ninhthuan: [0, 0.6, 0.3, 0, 0, 1], thanhlong: [0.4, 0.9, 0.4, 0, 0, 0.6], caosu: [0.2, 1, 1, 0, 0, 0.4],
    bienhoa: [0.15, 0.4, 0.3, 0, 0.7, 0.3], saigon: [0, 0.15, 0.3, 0, 1, 0.2]
  };
  var CITY = { phoduongtau: 1, danang: 1, nhatrang: 1, bienhoa: 1, saigon: 1 }, WILD = { haivan: 1, deoca: 1, dampha: 1, cattrang: 1 };
  var HR = {
    frog: [[0, 0.8], [4, 0.6], [5.6, 0], [18, 0], [19.3, 1], [22, 1]], de: [[0, 1], [4.4, 0.9], [5.8, 0.05], [17.6, 0.05], [19.2, 0.8], [22, 1]],
    ve: [[0, 0], [7.5, 0], [10.5, 0.7], [12, 1], [14, 1], [16.5, 0.5], [18.2, 0]], city: [[0, 0.35], [3, 0.2], [5.5, 0.6], [7.5, 1], [19, 1], [22, 0.6]]
  };

  var RAIL = 12.5;
  // axles heard from the seat: [metres behind the reference axle, bus, gain]. Bogie wheelbase 2.2 m, bogie centres 14 m, 6.6 m across the gangway.
  var AXLES = [[0, 0, 1], [2.2, 0, 0.9], [6.6, 1, 0.55], [8.8, 1, 0.48], [-14, 2, 0.24], [-11.8, 2, 0.22]];
  // a set of points, metres from its first blade: [at, strength]
  var POINTS = [[0, 0.6], [2.7, 0.42], [9.4, 0.5], [15.8, 0.95], [16.9, 0.75], [23.6, 0.4]];
  var THROATS = [-396, -318, -236, 212, 287, 371];       // where a station's points lie, metres from its km post

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */
  function Engine(ctx, opt) {
    opt = opt || {};
    var r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), self = this;
    var used = {}, evictAt = 0, bufs = {}, bytes = 0, queue = [], job = null, hitN = 0, sfxN = 0, grainN = 0, layers = {};
    var env = { km: 0, speed: 0, night: 0, rain: 0, hour: 20, tunnel: 0, bridge: 0, iron: false, station: 0, segment: null, wind: 0.3 };
    var cur = env;                                       // what is being heard: env, or our own dead reckoning when nobody calls update()

    /* graph: train -\            tunnel reverb -\
              rain  --> ear (pressure) -> duck ----> sum -> fade (sleep) -> master (mute) -> limiter -> trim -> soft clip -> out
              land  -/                    cues ----/                                                                        */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    function filt(type, f, q, to) { var b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; try { b.frequency.automationRate = b.Q.automationRate = b.detune.automationRate = b.gain.automationRate = 'k-rate'; } catch (e) {} if (to) b.connect(to); return b; }
    function panner(p, to) { if (!ctx.createStereoPanner) return to; var n = ctx.createStereoPanner(); n.pan.value = p; n.connect(to); return n; }
    var clip = ctx.createWaveShaper(), cv = new Float32Array(2049);
    for (var i = 0; i < 2049; i++) { var u = i / 1024 - 1, a = Math.abs(u); cv[i] = Math.sign(u) * (a < 0.5 ? a : 0.5 + 0.35 * Math.tanh((a - 0.5) / 0.35)); }
    clip.curve = cv; clip.connect(ctx.destination);
    var T = -10, ratio = 14, lim = ctx.createDynamicsCompressor();
    lim.threshold.value = T; lim.knee.value = 0; lim.ratio.value = ratio; lim.attack.value = 0.002; lim.release.value = 0.16;
    var trim = gain(Math.pow(10, 0.6 * T * (1 - 1 / ratio) / 20), clip); lim.connect(trim);   // undo the makeup gain of the spec
    var master = gain(1, lim), fade = gain(1, master), sum = gain(1, fade), duckG = gain(1, sum), ear = filt('lowpass', 12000, 0.5, duckG), cues = gain(1, sum);
    var MIX = { tau: 1, mua: 1, ngoai: 1 }, bus = { tau: gain(1, ear), mua: gain(1, ear), ngoai: gain(1, ear), cue: cues };
    var land = filt('lowpass', 3600, 0.5, bus.ngoai);    // everything outside comes through the glass
    var roll = gain(0.88, bus.tau), knock = gain(1, roll), axB = [filt('lowpass', 1900, 0.5), filt('lowpass', 850, 0.5), filt('lowpass', 420, 0.5)];
    axB[0].connect(panner(0.06, knock)); axB[1].connect(panner(-0.42, knock)); axB[2].connect(panner(0.3, knock));

    /* ---- rooms */
    var ROOM = {
      ham:   { len: 1.25, dec: 6.2, lo: 170, hi: 2600, g: 0.8, er: [[0.007, 0.8], [0.013, 0.7], [0.021, 0.6], [0.032, 0.5], [0.047, 0.4], [0.069, 0.3]] },   // wall a metre from the window
      nui:   { len: 2.3, dec: 2.9, lo: 180, hi: 1100, g: 0.7, er: [[0.31, 0.25], [0.52, 0.2]], slow: 0.12 },                                                  // hills
      toa:   { len: 0.3, dec: 22, lo: 160, hi: 2600, g: 0.6, er: [[0.004, 0.6], [0.009, 0.5], [0.014, 0.4], [0.023, 0.3]] }                                    // the carriage
    }, rooms = {}, tun = { on: false, off: 0 };
    function room(name) {
      if (rooms[name]) return rooms[name];
      var q = ROOM[name], sr = ctx.sampleRate, n = Math.round(q.len * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77 + name.length * 31 + name.charCodeAt(0));
      for (var c = 0; c < 2; c++) {
        var x = noise(n, rr), i, s = 0; bq(x, 'lp', q.hi, 0.6, sr); bq(x, 'hp', q.lo, 0.7, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] *= Math.exp(-t * q.dec) * smooth(0.002, 0.02 + (q.slow || 0), t) * (1 - smooth(q.len * 0.7, q.len * 0.98, t)); }
        q.er.forEach(function (e, k) { var p = Math.round((e[0] + c * 0.0019 * (k + 1)) * sr), m = Math.max(2, sr / 5000 | 0); for (var j = 0; j < m; j++) x[p + j] += e[1] * 0.35 * (k % 2 ? -1 : 1) * Math.sin(Math.PI * (j + 0.5) / m); });
        for (i = 0; i < n; i++) s += x[i] * x[i];
        b.getChannelData(c).set(scale(x, q.g / Math.sqrt(s)));
      }
      bytes += n * 8;
      var cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = b;
      if (name === 'ham') cv.connect(duckG);
      return rooms[name] = { conv: cv, land: null, cue: null };
    }
    // hills / carriage are shared by the outside and the cues: one convolver each, returned to the bus that uses it
    function wet(name, isCue) {
      var k = name + (isCue ? '_c' : ''), q = rooms[k]; if (q) return q.inp;
      var m = room(name), cv = m.conv; if (m.used) { cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = m.conv.buffer; } m.used = true;
      cv.connect(isCue ? cues : bus.ngoai); rooms[k] = rooms[k] || {}; rooms[k].inp = cv; return cv;
    }

    /* ---- buffers, rendered in slices */
    function start(name) { var q = R[name], s = 0x7A55; for (var i = 0; i < name.length; i++) s = (s * 31 + name.charCodeAt(i)) >>> 0; return { name: name, sr: q[0], it: q[1](q[0], rng(s)) }; }
    function store(j, v) { var b = ctx.createBuffer(1, v.length, j.sr); b.getChannelData(0).set(v); bytes += v.length * 4; bufs[j.name] = b; }
    function buf(name) {
      used[name] = ctx.currentTime; if (bufs[name]) return bufs[name];
      var j = job && job.name === name ? job : start(name), s; if (job === j) job = null;
      do { s = j.it.next(); } while (!s.done);
      store(j, s.value); return bufs[name];
    }
    function want(name) { used[name] = ctx.currentTime; if (bufs[name]) return true; if (!(job && job.name === name) && queue.indexOf(name) < 0) queue.push(name); return false; }
    function evict(now) {                                // long textures nobody has asked for in a while
      if (now < evictAt) return; evictAt = now + 15;
      for (var n in bufs) if (bufs[n].length > 50000 && n !== 'nhieu' && n !== 'coi' && now - (used[n] || 0) > 75) { bytes -= bufs[n].length * 4; delete bufs[n]; }
    }
    function slice(ms) {
      var t0 = Date.now(), s;
      do {
        if (!job) { while (queue.length && bufs[queue[0]]) queue.shift(); if (!queue.length) { if (!rooms.ham) room('ham'); else if (!rooms.nui) room('nui'); else if (!rooms.toa) room('toa'); return false; } job = start(queue.shift()); }
        s = job.it.next(); if (s.done) { store(job, s.value); job = null; }
      } while (Date.now() - t0 < ms);
      return !!job || queue.length > 0;
    }

    /* ---- textures: grains with random start / speed / length, equal-power crossfades. Two independent streams = wide stereo, one = centre */
    var UP = new Float32Array(65), DN = new Float32Array(65); for (i = 0; i < 65; i++) { UP[i] = Math.sin(i / 64 * Math.PI / 2); DN[i] = Math.cos(i / 64 * Math.PI / 2); } UP[0] = 0; DN[64] = 0;
    function Layer(name, d) {
      this.name = name; this.d = d; this.v = 0; this.on = false; this.off = 0; this.f = [];
      this.w = 1; this.wt = 0; this.fw = 1; this.fc = [];
    }
    var LY = {
      nen:  { src: 'nhieu', pan: [-0.78, 0.78], to: null, f: [], len: [7, 15], fade: 3, w: 0, wt: [9, 9] },                                                  // one wide pair of noise streams, coloured by all the rolling layers below
      ram: { nen: true, pan: [], mono: true, to: 'roll', f: [['lowpass', 92, 0.6]], w: 0.16, wt: [3, 8] },                              // rumble you feel, dead centre
      ram2: { nen: true, pan: [], to: 'roll', f: [['lowpass', 190, 0.5]], w: 0.2, wt: [4, 9], fw: 0.12 },
      san: { nen: true, inv: true, pan: [], to: 'roll', f: [['bandpass', 430, 0.45], ['lowpass', 1300, 0.5]], w: 0.16, wt: [2, 6], fw: 0.16 },   // the floor and walls
      xi: { nen: true, pan: [], to: 'roll', f: [['highpass', 900, 0.5], ['lowpass', 3300, 0.5]], w: 0.22, wt: [2, 6], fw: 0.14 },       // wheels hissing on the rail
      quat: { nen: true, pan: [], mono: true, to: 'tau', f: [['bandpass', 510, 1.1]], w: 0.3, wt: [2.4, 4.5], fw: 0.12 },                 // the ceiling fan turning its head
      gio: { nen: true, pan: [], to: 'land', f: [['bandpass', 560, 1.5]], w: 0.5, wt: [1.5, 5], fw: 0.35 },
      cau: { nen: true, pan: [], to: 'roll', f: [['bandpass', 205, 2.4]], par: [['bandpass', 418, 3, 0.8], ['bandpass', 118, 2, 0.8], ['bandpass', 800, 2.2, 0.55]], w: 0.2, wt: [0.8, 2.2], fw: 0.06 },   // iron bridge
      thoang: { nen: true, pan: [], to: 'roll', f: [['bandpass', 1050, 0.5]], w: 0.2, wt: [1, 3] },                           // no ground beneath
      ham: { nen: true, inv: true, pan: [], to: 'roll', f: [['bandpass', 640, 0.5]], w: 0.22, wt: [0.8, 2.5], fw: 0.15 },          // tunnel wall rushing by
      mua:  { src: 'mua', pan: [-0.75, 0.75], to: 'mua', f: [['lowpass', 1500, 0.4]], len: [5, 9], fade: 2.2, w: 0.2, wt: [2, 6], rate: [0.92, 1.06] },
      kinh: { src: 'kinh', pan: [-0.3, 0.75], to: 'mua', f: [['lowpass', 3000, 0.5]], len: [4, 8], fade: 1.5, w: 0.25, wt: [2, 5], rate: [0.88, 1.14] },
      ech:  { src: 'ech', pan: [-0.75, 0.8], to: 'land', f: [['lowpass', 2100, 0.5]], len: [5, 10], fade: 2.5, w: 0.6, wt: [2.5, 7], rate: [0.9, 1.1] },
      de:   { src: 'de', pan: [-0.8, 0.65], to: 'land', f: [['lowpass', 4000, 0.5]], len: [4, 7.5], fade: 2, w: 0.45, wt: [3, 8], rate: [0.95, 1.04] },
      ve:   { src: 've', pan: [-0.7, 0.75], to: 'land', f: [['lowpass', 3800, 0.5]], len: [4, 8], fade: 2.5, w: 0.5, wt: [2, 6], rate: [0.92, 1.05] },
      bien: { src: 'nhieu', pan: [-0.6, 0.55], to: 'land', f: [['bandpass', 520, 0.45], ['lowpass', 1700, 0.5]], len: [6, 12], fade: 2.8, wave: true, w: 0.15, wt: [4, 9], rate: [0.8, 1.1] },
      pho:  { src: 'pho', pan: [-0.8, 0.8], to: 'land', f: [['lowpass', 1100, 0.5]], len: [6, 11], fade: 2.5, w: 0.25, wt: [3, 8], rate: [0.85, 1.05] },
      dam:  { src: 'dam', pan: [-0.7, 0.7], to: 'land', f: [['lowpass', 1500, 0.5]], len: [5, 10], fade: 2.5, w: 0.25, wt: [2, 6], rate: [0.93, 1.05] },
      may:  { src: 'may', pan: [0.55], to: 'land', f: [['lowpass', 330, 0.5]], len: [4, 6], fade: 2, w: 0.1, wt: [3, 7], rate: [0.98, 1.02] }
    };
    var DEST = { roll: roll, tau: bus.tau, land: land, mua: bus.mua };
    Layer.prototype.open = function (now) {
      var d = this.d, self = this, out = d.to ? gain(0, DEST[d.to]) : gain(0), last = out, i;
      out.gain.setValueAtTime(0, now); this.out = out; this.f = []; this.inp = gain(d.inv ? -1 : 1);                                    // inv: neighbours of the same noise must add up, not cancel, where they cross
      if (d.par) { d.par.concat([d.f[0].concat(1)]).forEach(function (p) { var f = filt(p[0], p[1], p[2]), g = gain(p[3], out); self.inp.connect(f); f.connect(g); self.f.push(f); self.f.push(g); }); this.fc = null; }
      else { for (i = d.f.length - 1; i >= 0; i--) last = filt(d.f[i][0], d.f[i][1], d.f[i][2], last), this.f.unshift(last); this.inp.connect(last); }
      if (d.mono) { this.inp.channelCount = 1; this.inp.channelCountMode = 'explicit'; }
      if (d.nen) layers.nen.out.connect(this.inp);
      this.st = d.pan.map(function (p) { return { pan: p, at: now, first: true }; }); this.on = true; this.src = [];
    };
    Layer.prototype.close = function () {
      this.on = false; this.v = 0; if (this.d.nen && layers.nen.on) try { layers.nen.out.disconnect(this.inp); } catch (e) {} var q = this.src, n = [this.out, this.inp].concat(this.f); q.forEach(function (s) { try { s.stop(); } catch (e) {} });
      n.forEach(function (x) { try { x.disconnect(); } catch (e) {} }); this.f = []; this.out = this.inp = null; this.src = [];
    };
    Layer.prototype.set = function (level, tc, now, fmul) {
      var d = this.d; if (level < 0.0006) level = 0;
      if (!this.on) { if (!level || (d.nen ? !layers.nen.on : !want(d.src))) return; this.open(now); }
      if (now > this.wt) { this.w = 1 + (r() * 2 - 1) * d.w; this.fw = 1 + (r() * 2 - 1) * (d.fw || 0); this.wt = now + d.wt[0] + r() * (d.wt[1] - d.wt[0]); this.tw = (this.wt - now) * 0.45; }
      var v = level * this.w; tc = level > 0 && Math.abs(level - this.lv) < 0.03 * level ? this.tw : tc || 1; this.lv += (level - (this.lv || 0)); if (!(this.lv >= 0)) this.lv = level;
      if (Math.abs(v - this.v) > 0.015 * Math.max(v, this.v) + 1e-5) { this.out.gain.setTargetAtTime(v, now, tc); this.v = v; }
      if (d.fw && !d.par || fmul) { var f0 = d.f[0][1] * this.fw * (fmul || 1); if (Math.abs(f0 - (this.f0 || d.f[0][1])) > 0.02 * f0) { this.f[0].frequency.setTargetAtTime(f0, now, tc); this.f0 = f0; } }
      if (level) this.off = 0; else if (!this.off) this.off = now + 7 * tc + 1; else if (now > this.off) { this.close(); return; }
      if (level && d.src && want(d.src)) for (var i = 0; i < this.st.length; i++) while (this.st[i].at < now + 4.5) this.grain(this.st[i], now);
    };
    Layer.prototype.grain = function (s, now) {
      var d = this.d, me = this, b = bufs[d.src], fd = d.fade, len = d.len[0] + r() * (d.len[1] - d.len[0]), rt = d.rate || [0.92, 1.08], k = rt[0] + r() * (rt[1] - rt[0]), t = Math.max(s.at, now + 0.005), up = s.first ? 0.05 : s.fd; len = Math.min(len, b.duration / k - 0.05);
      if (d.wave) { fd = len * 0.62; up = s.first ? 1 : len * 0.36; }          // the wave comes in quicker than it goes
      else s.fd = fd = Math.min(fd, len - up - 0.02);                           // the next one rises exactly while this one falls
      var q = ctx.createBufferSource(), g = gain(0), pn = panner(clamp(s.pan + (r() - 0.5) * 0.2, -1, 1), this.inp), max = b.duration - len * k;
      q.buffer = b; q.playbackRate.value = k; q.connect(g); g.connect(pn);
      g.gain.setValueCurveAtTime(UP, t, up); g.gain.setValueCurveAtTime(DN, t + len - fd, fd - 0.002);
      q.start(t, r() * max); q.stop(t + len + 0.01); grainN++; this.src.push(q);
      q.onended = function () { q.onended = null; grainN--; var j = me.src.indexOf(q); if (j >= 0) me.src.splice(j, 1); g.disconnect(); q.disconnect(); if (pn !== me.inp) pn.disconnect(); };
      s.first = false; s.at = t + len - (d.wave ? len * 0.36 : fd);
    };
    for (var n0 in LY) layers[n0] = new Layer(n0, LY[n0]);

    /* ---- one voice */
    function hit(name, t, g, rate, to) {                 // the cheapest one: source + gain
      if (hitN >= 90 || !want(name)) return;
      var s = ctx.createBufferSource(), v = gain(g, to); s.buffer = bufs[name]; s.playbackRate.value = rate; s.connect(v); hitN++;
      s.onended = function () { s.onended = null; hitN--; s.disconnect(); v.disconnect(); }; s.start(t);
    }
    // o: g, rate, pan, lp, to (node), nui / toa / (sends), dur + rel (cut short), now (render at once if missing)
    function voice(name, t, o) {
      if (sfxN >= 48) return null; if (!o.now && !want(name)) return null;
      var s = ctx.createBufferSource(), g = gain(num(o.g, 1)), to = o.to || cues, isCue = to === cues, nodes = [s, g], head = s;
      s.buffer = buf(name); s.playbackRate.value = o.rate || 1; t = Math.max(t, ctx.currentTime);
      if (o.lp) { var f = filt('lowpass', o.lp, 0.5); s.connect(f); head = f; nodes.push(f); }
      head.connect(g); var out = g; if (o.pan && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = clamp(o.pan, -1, 1); g.connect(out); nodes.push(out); }
      if (o.dry !== 0) out.connect(to);
      ['nui', 'toa'].forEach(function (k) { if (o[k]) { var w = gain(o[k], wet(k, isCue)); out.connect(w); nodes.push(w); } });
      if (o.dur) { g.gain.setValueAtTime(o.g, t + o.dur); g.gain.linearRampToValueAtTime(0, t + o.dur + (o.rel || 0.15)); }
      sfxN++; s.onended = function () { s.onended = null; sfxN--; nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); };
      s.start(t); if (o.dur) s.stop(t + o.dur + (o.rel || 0.15) + 0.01); return { s: s, g: g, t: t };
    }
    // shaped noise: F and G are [[time, value]...]
    function air(t, dur, o) {
      if (sfxN >= 48) return;
      if (!o.now && !want('nhieu')) return;
      var s = ctx.createBufferSource(), f = filt(o.type || 'bandpass', o.F[0][1], o.q || 0.7), g = gain(0), p = null, b = buf('nhieu'), k = o.rate || 1; t = Math.max(t, ctx.currentTime);
      s.buffer = b; s.playbackRate.value = k; s.loop = true; s.connect(f); f.connect(g); if (o.P && ctx.createStereoPanner) { p = ctx.createStereoPanner(); g.connect(p); p.connect(o.to || cues); } else g.connect(o.to || cues);
      var w = o.wet ? gain(o.wet, wet(o.room || 'toa', !o.to)) : null; if (w) (p || g).connect(w);
      function ramp(pr, L) { L.forEach(function (e, i) { if (i) pr.linearRampToValueAtTime(e[1], t + e[0]); else pr.setValueAtTime(e[1], t); }); }
      ramp(f.frequency, o.F); ramp(g.gain, o.G); if (p) ramp(p.pan, o.P);
      sfxN++; s.onended = function () { s.onended = null; sfxN--;[s, f, g, p, w].forEach(function (n) { if (n) n.disconnect(); }); };
      s.start(t, r() * (b.duration - 1)); s.stop(t + dur + 0.02);
    }

    /* ---- position on the track, on the audio clock */
    var pos = 0, posT = -1, vel = 0, acc = 0, upT = -1, upV = 0, off = 0, cursor = null, known = false, rode = 0;
    function travel(h) { if (acc < 0 && vel + acc * h < 0) return vel * vel / (-2 * acc); return vel * h + acc * h * h / 2; }
    function when(d) { if (d <= 0) return 0; if (vel < 1e-4 && acc <= 0) return Infinity; var q = vel * vel + 2 * acc * d; return q < 0 ? Infinity : 2 * d / (vel + Math.sqrt(q)); }
    function advance(now) {
      if (posT < 0) { posT = now; return; } var h = now - posT; if (h <= 0) return;
      var free = now - upT > 0.7; if (free) acc = 0;
      var d = travel(h); pos += d; rode += d; if (!free) vel = Math.max(0, vel + acc * h); posT = now;
      if (free) vel = pos >= 1000 * (Tau.TOTAL || 1726) ? 0 : upV;
    }
    self.update = function (o) {
      if (!o) return; var now = ctx.currentTime;
      env.night = clamp(num(o.night, env.night), 0, 1); env.rain = clamp(num(o.rain, env.rain), 0, 1); env.hour = ((num(o.hour, env.hour) % 24) + 24) % 24; env.wind = clamp(num(o.wind, env.wind), 0, 1);
      env.tunnel = clamp(num(o.tunnel, 0), 0, 1); env.bridge = clamp(num(o.bridge, 0), 0, 1); env.station = clamp(num(o.station, 0), 0, 1); env.speed = clamp(num(o.speed, env.speed), 0, 1.4);
      var S = num(o.S, num(o.km, NaN) * 1000), v = env.speed * 14; if (!isFinite(S)) S = known ? pos + 0 : 0; env.km = num(o.km, S / 1000);
      env.segment = o.segment && (o.segment.id || o.segment) || null;
      env.iron = o.iron != null ? !!o.iron : env.bridge > 0 && ironAt(env.km);
      advance(now);
      var dt = now - upT; if (upT >= 0 && dt > 0 && dt < 1.5) { var a = clamp((v - upV) / dt, -2, 2); acc += (a - acc) * (1 - Math.exp(-dt / 0.12)); if (Math.abs(v - upV) < 1e-6 && Math.abs(acc) < 0.01) acc = 0; } else if (dt > 0 || upT < 0) acc = 0;
      if (dt > 0 || upT < 0) { upT = now; upV = v; }
      vel = v;
      var err = S - pos;
      if (!known || Math.abs(err) > 6) {                 // a new place: keep the rhythm, move the ground
        pos += err; off = ((off + (known ? err : 0)) % RAIL + RAIL) % RAIL; if (cursor) for (var i = 0; i < cursor.length; i++) cursor[i] += err; known = true;
      } else if (dt > 0) pos += err * (1 - Math.exp(-dt / 0.8));
      cur = env;
    };
    function ironAt(km) { var F = Tau.FEATURES || []; for (var i = 0; i < F.length; i++) if (F[i].kind === 'cau' && Math.abs(km - F[i].km) < 1.5) return !!F[i].iron; return false; }
    var FR = { free: true };
    function reckon(now) {                               // nobody tells us where we are any more: the timetable does
      var k, F = Tau.FEATURES || [], km = pos / 1000; for (k in env) FR[k] = env[k];
      FR.speed = vel / 14; FR.km = km; FR.hour = (env.hour + (now - upT) / 3600) % 24;
      if (vel < 0.3) return FR;
      FR.tunnel = FR.bridge = 0; FR.iron = false; FR.station = 0; FR.segment = null;
      for (var i = 0; i < F.length; i++) { var d = pos - F[i].km * 1000; if (d >= 0 && d <= F[i].len) { if (F[i].kind === 'ham') FR.tunnel = 1; else { FR.bridge = 1; FR.iron = !!F[i].iron; } } }
      return FR;
    }

    /* ---- wheels */
    function throats(x0, x1, fn) {                       // points between two places
      var T = Tau.STOPS || Tau.STATIONS || []; for (var i = 0; i < T.length; i++) { var s = T[i].km * 1000; if (x1 < s - 420 || x0 > s + 420) continue; for (var k = T === Tau.STATIONS || s === 0 || hash(i, 8) < 0.3 ? 0 : 2; k < (hash(i, 9) < 0.4 ? 6 : 5); k++) for (var j = 0; j < POINTS.length; j++) { var x = s + THROATS[k] + POINTS[j][0]; if (x > x0 && x <= x1) fn(x, POINTS[j][1] * (0.7 + 0.3 * hash(i * 7 + k, 3))); } }
    }
    var jv = 0, onIron = 0;
    function strike(ax, x, t, kind, str) {
      var q = AXLES[ax], sp = vel / 14, k = Math.round(x * 2), sf = Math.pow(clamp(sp, 0, 1.4), 0.75), g, c;
      if (kind === 0) { c = hash(Math.floor((x - off) / RAIL + 0.5), 11); str = c < 0.07 ? 0.3 : 0.66 + 0.4 * c; }             // some joints are tight, some are not
      jv = (jv + 1 + Math.floor(r() * 5)) % 6;
      if (opt.log) opt.log(ax, x + q[0], t, kind);
      g = str * q[2] * (0.87 + 0.26 * r()) * (0.1 + 0.9 * sf) * (1 - 0.3 * cur.night);
      hit('tach' + jv, t, 0.15 * g, (kind ? 1.12 : 1) * (0.965 + 0.05 * hash(k, 5) + 0.03 * r()) * (0.92 + 0.08 * Math.min(1, sp)), axB[q[1]]);
      if (onIron > 0.3 && q[1] < 2) hit('sat' + (jv % 3), t + 0.003, 0.07 * g * onIron, 0.94 + 0.12 * r(), roll);
    }
    function wheels(now, H) {
      if (!cursor) cursor = AXLES.map(function (q) { return pos - q[0]; });
      if (!bufs.tach0) { want('tach0'); }
      var reach = travel(H), late = 0.03;
      for (var i = 0; i < AXLES.length; i++) {
        var base = pos - AXLES[i][0], x0 = cursor[i], x1 = base + reach; if (x1 <= x0) continue; if (x0 < base - 3) x0 = base - 3;
        var go = function (x, kind, str) { var h = when(x - base); if (h > H + 0.01) return; if (x < base - late * vel) return; strike(i, x, now + h + 0.0005, kind, str); };
        for (var k = Math.floor((x0 - off) / RAIL) + 1; k * RAIL + off <= x1; k++) go(k * RAIL + off, 0, 1);
        if (i < 4) throats(x0, x1, function (x, s) { go(x, 1, s); });
        if (onIron > 0.3 && i < 2) for (k = Math.floor(x0 / 4.7) + 1; k * 4.7 <= x1; k++) { var hh = when(k * 4.7 - base); if (hh <= H) hit('sat' + (k % 3 + 3) % 3, now + hh, (0.016 + 0.012 * r()) * onIron * Math.min(1, vel / 14), 0.78 + 0.1 * r(), roll); }   // cross girders
        cursor[i] = x1;
      }
    }

    /* ---- things that pass */
    var rest = {}, bellAt = 0, passAt = -1, creakAt = 4, noiAt = 0, tollAt = 0, tolls = 0, hornKm = -1, extra = null, flashAt = 0;
    function crossing(cell, seg) {                       // a level crossing in this 1 km cell? -> its position
      if (WILD[seg]) return CITY[seg] ? 0 : hash(cell, 21) < 0.05 ? cell * 1000 + 500 : 0;
      return hash(cell, 21) < (CITY[seg] ? 0.6 : 0.16) ? cell * 1000 + 200 + 600 * hash(cell, 22) : 0;
    }
    function bells(now, H, seg) {
      if (vel < 1.5 || cur.tunnel > 0.3) return;
      if (bellAt < now) bellAt = now + 0.02;
      while (bellAt < now + H) {
        var p = pos + travel(bellAt - now), c = Math.floor(p / 1000), best = null, d;
        if (extra != null) { d = extra - p; if (d < -120) extra = null; else best = d; }
        for (var j = -1; j <= 1 && best == null; j++) { var x = crossing(c + j, seg); if (x && Math.abs(x - p) < 118) best = x - p; }
        if (best != null) {
          var q = Math.sqrt(best * best + 64), dop = 1 / (1 - vel * best / q / 340), e = Math.pow(8 / q, 0.62) * smooth(118, 80, Math.abs(best)), odd = Math.round(bellAt / 0.46) % 2;
          voice('keng', bellAt, { g: 0.08 * e * (1 - 0.35 * cur.night) * (odd ? 1 : 0.85), rate: dop * (odd ? 0.8 : 0.84), pan: clamp(best / q, -1, 1) * 0.75, lp: 1100 + 1500 * e, to: land });
        }
        bellAt += 0.46;
      }
    }
    function oncoming(t) {                               // on the far side of the carriage, behind the listener
      var v = Math.max(18, vel + 12), L = 240, dur = L / v, n = Math.round(L / 20), G = [[0, 0], [0.9, 0.35]], F = [[0, 260]], k = 1 - 0.3 * cur.night, i;
      for (i = 0; i < n; i++) { var a = 0.9 + i * 20 / v; G.push([a + (i ? 0.1 : 0.5), 1 + 0.15 * r()], [a + 20 / v * 0.82, 0.88 + 0.12 * r()], [a + 20 / v * 0.96, 0.45]); }
      var end = 0.9 + dur; G.push([end + 0.5, 0.22], [end + 2.2, 0]); F.push([0.9, 620], [1.3, 900], [end, 800], [end + 2.2, 240]);
      function s(g) { return G.map(function (e) { return [e[0], e[1] * g * k]; }); }
      air(t, end + 2.3, { type: 'lowpass', q: 0.6, F: F, G: s(0.45), P: [[0, 0.75], [0.9, 0.5], [end, -0.5], [end + 2, -0.8]], to: bus.ngoai });
      air(t, end + 2.3, { type: 'bandpass', q: 0.8, F: [[0, 700], [1.2, 1350], [end, 1200], [end + 2.2, 500]], G: s(0.21), P: [[0, 0.9], [end, -0.2], [end + 2, -0.9]], to: bus.ngoai });
      for (i = 0; i < n * 2; i++) hit('tach' + (i % 6), t + 0.95 + (i >> 1) * 20 / v + (i % 2) * 2.2 / v, 0.06 * k * (0.7 + 0.3 * r()), 1.12, axB[1]);
    }
    function horn(t, g, lp, to, p) {                     // two blasts and the hills
      var B = [[0, 1.05], [1.5, 2.2]];
      B.forEach(function (b, i) {
        voice('coi', t + b[0], { g: g, rate: p, dur: b[1], rel: 0.22, lp: lp, pan: 0.22, nui: 0.75, to: to, now: !to });
        voice('coi', t + b[0] + 0.94, { g: g * 0.22, rate: p * 0.998, dur: b[1], rel: 0.4, lp: lp * 0.6, pan: -0.65, nui: 0.4, to: to, now: !to });
        voice('coi', t + b[0] + 1.83, { g: g * 0.1, rate: p * 0.997, dur: b[1], rel: 0.5, lp: lp * 0.42, pan: 0.7, to: to, now: !to });
      });
    }
    function thunder(t) { if (!want('sam')) return; var near = r(); voice('sam', t, { g: (0.075 + 0.07 * near), rate: 0.42 + 0.2 * r(), pan: r() * 1.2 - 0.6, lp: 260 + 420 * near, nui: 0.5, to: bus.mua }); }
    function toll(t, i) { voice('chuongnt', t, { g: 0.055 * (0.85 + 0.15 * r()), rate: i % 2 ? 1 : 0.9, pan: 0.45, lp: 1050, nui: 0.6, to: land }); }

    /* ---- the 10 Hz brain */
    var lastPump = -1, seg = 'dongbang', L6 = [0, 0, 0, 0, 0, 0], tunWas = 0, plat = null, lastSched = -1;
    function schedule(now) { lastSched = now; wheels(now, now - upT > 0.7 ? 2.6 : 0.55); }
    function pump() {
      var now = ctx.currentTime; if (lastPump >= 0 && now - lastPump < 0.045) return;
      var dt = lastPump < 0 ? 0.1 : Math.min(3, now - lastPump); lastPump = now;
      advance(now); var free = now - upT > 0.7 && upT >= 0; cur = free ? reckon(now) : env; var e = cur, sp = e.speed;
      seg = LAND[e.segment] ? e.segment : Tau.segmentAt ? Tau.segmentAt(e.km).id : 'dongbang';
      var a = LAND[seg] || LAND.dongbang, b = a, k = 0; if (Tau.blendAt) { var m = Tau.blendAt(e.km); if (m.a === seg) { b = LAND[m.b] || a; k = m.k; } }
      for (var i = 0; i < 6; i++) L6[i] = a[i] + (b[i] - a[i]) * k;
      var tn = e.tunnel, op = 1 - tn, br = e.bridge, ir = e.iron ? br : 0, night = e.night, h = e.hour, y = layers;
      var go = smooth(0, 0.14, sp), lo = go * Math.pow(Math.max(sp, 0.001), 0.52), mid = go * Math.pow(Math.max(sp, 0.001), 0.85), hi = go * Math.pow(Math.max(sp, 0.001), 1.5), dim = 1 - 0.16 * night, rush = 0.85;
      if (sp > 1) { lo = 1 + (lo - 1) * 0.6; mid = 1 + (mid - 1) * 0.6; hi = 1 + (hi - 1) * 0.5; }
      onIron = ir; y.nen.set(1, 0.05, now);
      y.ram.set(0.2 * lo * dim * (1 + 0.25 * tn), 0.8, now); y.ram2.set(0.145 * lo * dim * (1 + 0.35 * br + 0.3 * tn), 0.7, now, 0.8 + 0.25 * sp);
      y.san.set(0.215 * mid * dim * (1 + 0.15 * tn), rush, now, 0.72 + 0.3 * sp); y.xi.set(0.066 * hi * (1 - 0.3 * night) * (1 + 0.5 * tn + 0.3 * br), rush, now, 0.85 + 0.2 * sp);
      y.quat.set(0.035, 1.5, now);
      y.gio.set(op * (0.012 + 0.05 * sp * sp + 0.06 * e.wind * (0.3 + 0.7 * L6[5])) * (0.6 + 0.4 * L6[5]) * (1 - 0.25 * night), 1.5, now, 0.8 + 0.3 * e.wind + 0.15 * sp);
      y.cau.set(0.31 * ir * mid * dim, 0.28, now); y.thoang.set((0.1 * br - 0.01 * ir) * mid, 0.3, now); y.ham.set(0.1 * tn * mid * dim, 0.22, now);
      var rn = Math.pow(e.rain, 1.15) * op;
      y.mua.set(0.19 * rn, tn > 0.2 ? 0.3 : 1.2, now, 0.62 + 0.6 * e.rain); y.kinh.set(0.068 * smooth(0.02, 0.45, e.rain) * op * (0.75 + 0.35 * Math.min(1, sp)), tn > 0.2 ? 0.3 : 1.2, now);
      var still = 1 + 0.4 * (1 - smooth(0, 0.5, sp)), dry = 1 - 0.8 * smooth(0.25, 0.8, e.rain), out = op * still * (1 - 0.4 * ir);   // stopped, you hear the fields
      y.ech.set(0.034 * L6[0] * Math.max(curve(HR.frog, h), 0.25 * smooth(0.05, 0.3, e.rain)) * (1 + 0.3 * smooth(0.02, 0.2, e.rain)) * (0.4 + 0.6 * dry) * out, 2.5, now);
      y.de.set(0.015 * L6[1] * curve(HR.de, h) * dry * out, 2.5, now); y.ve.set(0.022 * L6[2] * curve(HR.ve, h) * dry * out, 2.5, now);
      y.bien.set(0.105 * L6[3] * out, 2.5, now); y.pho.set(0.1 * L6[4] * curve(HR.city, h) * out, 2.5, now);
      var pf = plat === true ? 1 : plat === false ? 0 : smooth(0.15, 0.9, e.station) * (1 - smooth(0.05, 0.3, sp)); if (plat === false && e.station < 0.05) plat = null;
      var late = 1 - 0.55 * Math.max(smooth(21, 23.5, h), 1 - smooth(4, 5.5, h));
      y.dam.set(0.085 * pf * late, 1.3, now); y.may.set(0.12 * Math.max(pf, 0.55 * smooth(0.15, 0.9, e.station) * (1 - smooth(0.1, 0.5, sp))), 1.5, now);

      // tone of the wheels: night and carpet, open bridge, bright tunnel
      tone(axB[0].frequency, (1750 - 650 * night) * (1 + 0.45 * tn + 0.35 * ir), now, 0); tone(axB[1].frequency, (820 - 240 * night) * (1 + 0.6 * tn + 0.4 * ir), now, 1); tone(land.frequency, 3600 * (0.75 + 0.25 * op), now, 2);

      // tunnel: the reverb exists only while needed; the ears close as the wall arrives and pop open a moment later
      if (tn > 0.02) { if (!tun.on) { tun.send = gain(0); tun.bed = gain(0.2, tun.send); roll.connect(tun.bed); knock.connect(tun.send); tun.send.connect(room('ham').conv); tun.on = true; tun.v = 0; } tun.off = 0; }
      else if (tun.on) { if (!tun.off) tun.off = now + 3; else if (now > tun.off) { roll.disconnect(tun.bed); knock.disconnect(tun.send); tun.bed.disconnect(); tun.send.disconnect(); tun.on = false; } }
      if (tun.on && Math.abs(tn - tun.v) > 0.01) { tun.send.gain.setTargetAtTime(0.75 * tn, now, 0.25); tun.v = tn; }
      if (tn > 0.35 && tunWas <= 0.35 && lastPump > 0) {
        var p = ear.frequency; p.cancelScheduledValues(now); p.setTargetAtTime(950, now, 0.09); p.setTargetAtTime(2600, now + 0.55, 0.5); p.setTargetAtTime(7000, now + 2.1, 0.7);
        if (sp > 0.2) air(now, 1.6, { type: 'lowpass', q: 0.6, F: [[0, 90], [0.2, 130], [1.5, 60]], G: [[0, 0], [0.2, 0.5 * sp], [0.5, 0.3 * sp], [1.55, 0]], to: duckG });
      } else if (tn < 0.35 && tunWas >= 0.35) {
        p = ear.frequency; p.cancelScheduledValues(now); p.setTargetAtTime(1700, now, 0.06); p.setTargetAtTime(12000, now + 0.3, 0.35);
        if (sp > 0.2) air(now, 1.1, { type: 'lowpass', q: 0.6, F: [[0, 120], [1, 70]], G: [[0, 0], [0.14, 0.34 * sp], [1.05, 0]], to: duckG });
      }
      tunWas = tn;

      // small life of the carriage
      if (now > creakAt) {
        if (creakAt > 0 && sp > 0.08) {
          var kk = r(), pn = r() * 1.5 - 0.75, gg = (0.35 + 0.65 * r()) * (0.6 + 0.4 * sp) * (1 - 0.3 * night);
          if (kk < 0.78) { var c = Math.floor(r() * 5); voice('ket' + c, now + 0.05, { g: 0.03 * gg, rate: 0.72 + 0.4 * r(), pan: pn, lp: 1300, toa: 0.35, to: roll }); if (r() < 0.4) voice('ket' + c, now + 0.4 + 0.5 * r(), { g: 0.02 * gg, rate: 0.7 + 0.3 * r(), pan: pn, lp: 1100, to: roll }); }
          else voice('lach', now + 0.05, { g: 0.012 * gg, rate: 0.85 + 0.2 * r(), pan: pn, lp: 2200, to: roll });
        }
        creakAt = now + (3 + 13 * r() * r() + 6 * r()) / (0.6 + 0.4 * sp);
      }
      if (e.station > 0.6 && sp < 0.02 && plat !== false) { if (!noiAt) noiAt = now + 9 + 14 * r(); else if (now > noiAt) { voice('noi', now + 0.05, { g: 0.03 * late, rate: 0.95 + 0.06 * r(), pan: -0.5, lp: 900, nui: 0.35, to: land }); noiAt = now + 45 + 50 * r(); } } else noiAt = 0;
      if (e.rain > 0.5 && op > 0.5 && now > (rest.sam || 0)) { if (rest.sam) thunder(now + 0.1); rest.sam = now + 40 + 80 * r(); }
      bells(now, free ? 2.6 : 0.6, seg);
      // our own horn, far ahead: before a station or some crossings, never more than every few km
      if (sp > 0.3 && op > 0.9 && want('coi')) {
        var ns = Tau.STOPS && Tau.stopBefore ? Tau.stopBefore(e.km + 0.75) : Tau.stationAfter ? Tau.stationAfter(e.km) : null, dS = ns ? ns.km - e.km : 99, cell = Math.floor(e.km), cx = crossing(cell, seg), nx = cx ? cx / 1000 - e.km : 9;
        if (Math.abs(e.km - hornKm) > 3.2 && ((dS < 0.75 && dS > 0.45) || (nx > 0.2 && nx < 0.34 && hash(cell, 31) < 0.45 - 0.2 * night))) { hornKm = e.km; horn(now + 0.1, 0.015 * (0.4 + 0.6 * Math.min(1, sp)) * (1 - 0.4 * night), 620, bus.ngoai, 0.94 + 0.02 * r()); }
      }
      // another train: every 40 minutes or so
      if (passAt < 0) passAt = rode + (14 + 24 * r()) * 1000;
      if (rode > passAt && sp > 0.55 && tn + br + e.station < 0.05) { passAt = rode + (24 + 26 * r()) * 1000; oncoming(now + 0.1); }
      // the churches of Nam Định, 5 and 18 h
      var hh = h % 24, on = seg === 'nhatho' && op > 0.5 && ((hh >= 5 && hh < 5.22) || (hh >= 18 && hh < 18.22));
      if (on) { if (now > tollAt) { if (tolls <= 0) { if (tollAt) { tollAt = now + 1; } else tollAt = now + 2; tolls = 14; } if (want('chuongnt') && now > tollAt - 0.2) { toll(now + 0.2, tolls); tolls--; tollAt = now + (tolls ? 2.35 + 0.1 * r() : 110 + 60 * r()); } } } else { tollAt = 0; tolls = 0; }
      schedule(now); evict(now);
    }
    var tv = [0, 0, 0]; function tone(p, f, now, i) { if (Math.abs(f - tv[i]) > 0.02 * f) { p.setTargetAtTime(f, now, 0.4); tv[i] = f; } }

    /* ---- cues */
    var NOTE = { A: 440, D: 587.33, B: 493.88, E: 659.26 };
    function pluck(f, t, g, o) { o = o || {}; var n = f < 300 ? 'tr1' : 'tr2', q = f / (n === 'tr1' ? 220 : 392), v = voice(n, t, { g: g, rate: q, pan: o.pan, nui: 0.12, toa: 0.25, now: true }); if (v && o.sway) sway(v.s.playbackRate, q, v.t + 0.2, 7, 0.22); return v; }
    function sway(p, rate, t, n, d) { p.setValueAtTime(rate, t); for (var i = 0; i < n; i++) p.linearRampToValueAtTime(rate * st((i % 2 ? -0.4 : 1) * d * (1 - i / n)), t + (i + 1) * 0.088); p.linearRampToValueAtTime(rate, t + (n + 1) * 0.088); }
    var play = {
      coi: function (t, o) { horn(t, 0.034 * o.g, 900, null, 0.97 * o.p); },
      chuyenbanh: function (t, o) {
        var i, g = o.g, gaps = [0, 0.3, 0.56, 0.79, 0.99, 1.17];
        for (i = 0; i < 6; i++) voice('moc', t + 0.1 + gaps[i], { g: (0.018 + 0.03 * i * i / 25) * 2.4 * g, rate: 1.05 - 0.02 * i + 0.03 * r(), lp: 420 + 170 * i, pan: 0.6 - 0.12 * i, toa: 0.3, now: true });   // the slack runs down the train towards you
        voice('moc', t + 1.44, { g: 0.2 * g, rate: 0.82, lp: 1100, toa: 0.35, now: true }); air(t + 1.42, 0.9, { now: true, type: 'lowpass', F: [[0, 120], [0.8, 60]], G: [[0, 0], [0.05, 0.75 * g], [0.85, 0]] });
        voice('ket3', t + 1.75, { g: 0.05 * g, rate: 0.62, lp: 1100, pan: -0.4, toa: 0.4, now: true }); voice('ket4', t + 2.7, { g: 0.04 * g, rate: 0.7, lp: 1000, pan: 0.35, toa: 0.4, now: true }); voice('ket1', t + 4.3, { g: 0.03 * g, rate: 0.66, lp: 900, pan: -0.2, toa: 0.4, now: true });
        air(t + 1.6, 4.6, { now: true, type: 'lowpass', F: [[0, 90], [2.5, 170], [4.4, 230]], G: [[0, 0], [1.2, 0.2 * g], [2.9, 0.34 * g], [4.5, 0]] });
        [[2.55, 0.5], [3.2, 0.42], [4.35, 0.72], [4.78, 0.62], [5.5, 0.5], [5.8, 0.42]].forEach(function (h, k) { voice('tach' + k, t + h[0], { g: 0.115 * h[1] * g, rate: 0.9 + 0.03 * r(), lp: 1200, toa: 0.15, now: true }); });
      },
      phanh: function (t, o) {
        var g = o.g;
        air(t, 6.4, { now: true, type: 'bandpass', q: 0.6, F: [[0, 700], [4, 520], [6.2, 260]], G: [[0, 0], [1.4, 0.11 * g], [4.6, 0.13 * g], [6.0, 0.05 * g], [6.3, 0]] });                                   // shoes on the tread
        air(t + 1.6, 4.7, { now: true, type: 'bandpass', q: 22, F: [[0, 1780], [1.2, 1840], [3.2, 1690], [4.4, 1480]], G: [[0, 0], [1.0, 0.45 * g], [1.9, 0.2 * g], [3.1, 0.7 * g], [3.9, 0.45 * g], [4.5, 0]], P: [[0, 0.45], [4.5, 0.3]], wet: 0.3 });   // squeal, two loose voices
        air(t + 2.5, 3.8, { now: true, type: 'bandpass', q: 26, F: [[0, 2330], [2, 2260], [3.6, 1960]], G: [[0, 0], [1.1, 0.25 * g], [2.4, 0.4 * g], [3.6, 0]], P: [[0, -0.5], [3.6, -0.3]], wet: 0.3 });
        voice('moc', t + 6.15, { g: 0.17 * g, rate: 0.78, lp: 850, toa: 0.35, now: true }); voice('moc', t + 6.42, { g: 0.05 * g, rate: 0.95, lp: 600, pan: -0.45, toa: 0.4, now: true }); voice('ket2', t + 6.3, { g: 0.045 * g, rate: 0.6, lp: 1000, pan: 0.3, toa: 0.4, now: true });
        air(t + 6.12, 0.8, { now: true, type: 'lowpass', F: [[0, 110], [0.7, 55]], G: [[0, 0], [0.05, 0.6 * g], [0.75, 0]] });
        air(t + 6.65, 1.5, { now: true, type: 'bandpass', q: 0.5, F: [[0, 2500], [0.5, 2100], [1.4, 1300]], G: [[0, 0], [0.05, 0.17 * g], [0.4, 0.10 * g], [1.4, 0]], P: [[0, -0.3], [1.4, -0.3]], wet: 0.2 });   // the air lets go
      },
      loa: function (t, o) {                             // A D B E: up a fourth, back a third, up a fourth again
        [['A', 0], ['D', 0.42], ['B', 0.84], ['E', 1.26]].forEach(function (n, i) { var f = NOTE[n[0]] / 440 * o.p; voice('chuongga', t + n[1], { g: (0.12 - 0.008 * i) * o.g, rate: f, pan: -0.12, lp: 2600, nui: 0.3, toa: 0.2, now: true }); });
        air(t, 3.2, { now: true, type: 'bandpass', q: 0.7, F: [[0, 1100], [3, 1100]], G: [[0, 0], [0.08, 0.012 * o.g], [2.4, 0.01 * o.g], [3.1, 0]] });   // the horn's own hiss
      },
      loa_noi: function (t, o) { voice('noi', t, { g: 0.085 * o.g, rate: o.p, pan: o.pan - 0.15, lp: 1500, nui: 0.3, now: true }); },
      bam: function (t, o) { voice('bam', t, { g: 0.22 * o.g, rate: o.p * (0.98 + 0.04 * r()), pan: o.pan, lp: 5200, toa: 0.25, now: true }); },
      dat: function (t, o) { voice('dat', t, { g: 0.2 * o.g, rate: o.p * (0.93 + 0.14 * r()), pan: o.pan, toa: 0.25, now: true }); },
      tra: function (t, o) { voice('ly', t, { g: 0.12 * o.g, rate: o.p, pan: o.pan + 0.1, lp: 5000, toa: 0.35, now: true }); voice('ly', t + 0.105 + 0.03 * r(), { g: 0.055 * o.g, rate: 1.13 * o.p, pan: o.pan + 0.14, lp: 4200, toa: 0.35, now: true }); voice('dat', t + 0.02, { g: 0.05 * o.g, rate: 1.2, pan: o.pan + 0.1, now: true }); },
      giay: function (t, o) { voice('giay', t, { g: 0.12 * o.g, rate: o.p * (0.93 + 0.14 * r()), pan: o.pan, lp: 4200, toa: 0.2, now: true }); },
      cham: function (t, o) { voice('cham', t, { g: 0.12 * o.g, rate: o.p * (0.97 + 0.06 * r()), pan: o.pan, toa: 0.15, now: true }); },
      sanga: function (t, o) { plat = o.on !== false; }, sanga_tat: function () { plat = false; },
      hanhtrinhxong: function (t, o) {                   // a run up the strings, the station's four notes, and a đàn bầu that comes home
        var g = o.g, D = 146.83, run = [0, 2, 5, 7, 9, 12, 14, 17], i;
        [0, 7].forEach(function (s, k) { pluck(D * st(s), t + 0.03 * k, 0.1 * g, { pan: -0.2 + 0.3 * k }); });
        for (i = 0; i < 8; i++) pluck(D * st(run[i]), t + 0.32 + i * 0.105 - i * i * 0.002, (0.055 + 0.006 * i) * g, { pan: -0.4 + i * 0.1 });
        [[440, 1.5, 0.12], [587.33, 2.0, 0.12], [493.88, 2.5, 0.11], [659.26, 3.0, 0.125]].forEach(function (n, k) { pluck(n[0], t + n[1], n[2] * g, { pan: k % 2 ? 0.2 : -0.15, sway: k === 3 }); });
        pluck(D * st(5), t + 3.02, 0.07 * g, { pan: -0.3 }); pluck(D * st(9), t + 3.62, 0.055 * g, { pan: 0.25 });
        var v = voice('bau', t + 4.1, { g: 0.105 * g, rate: st(7), pan: 0.05, nui: 0.35, toa: 0.2, now: true }), q = st(5), p;   // E slides down to D
        if (v) { p = v.s.playbackRate; p.setValueAtTime(st(7), v.t); p.setValueAtTime(st(7), v.t + 0.34); p.linearRampToValueAtTime(q, v.t + 0.62); sway(p, q, v.t + 0.95, 10, 0.32); }
        [[0, 4.72, 0.095], [7, 4.8, 0.075], [12, 4.88, 0.07], [17, 4.97, 0.05]].forEach(function (n, k) { pluck(D * st(n[0]), t + n[1], n[2] * g, { pan: -0.3 + 0.2 * k }); });
        for (i = 0; i < 4; i++) voice('chuongga', t + 5.9 + i * 0.3, { g: 0.018 * g, rate: [440, 587.33, 493.88, 587.33][i] / 440, lp: 1200, nui: 0.8, pan: 0.5, now: true });       // a station somewhere answers
      }
    };

    /* ---- public */
    self.pump = pump; self.slice = slice; self.buf = buf; self.room = room;
    self.frame = function () { var now = ctx.currentTime; if (now - lastPump >= 0.1 || lastPump < 0) pump(); };
    self.play = function (name, o) {
      var fn = Object.prototype.hasOwnProperty.call(play, name) && play[name]; if (!fn) return; o = o || {};
      fn(num(o.at, ctx.currentTime + 0.01), { pan: clamp(num(o.pan, 0), -1, 1), g: clamp(num(o.gain, 1), 0, 1.5), p: clamp(num(o.pitch, 1), 0.25, 4), on: o.on });
    };
    self.event = function (n) { var t = ctx.currentTime + 0.05; if (n === 'tau_nguoc') oncoming(t); else if (n === 'sam') thunder(t); else if (n === 'chuong') { if (want('chuongnt')) for (var i = 0; i < 6; i++) toll(t + i * 2.4, i); } else if (n === 'duongngang') extra = pos + 118; };
    self.setMix = function (m) { for (var k in MIX) { var v = clamp(num(m && m[k], MIX[k]), 0, 1.5); if (v !== MIX[k]) { MIX[k] = v; bus[k].gain.setTargetAtTime(v, ctx.currentTime, 0.12); } } };
    self.mix = function () { return { tau: MIX.tau, mua: MIX.mua, ngoai: MIX.ngoai }; };
    self.duck = function (ms) { var t = ctx.currentTime, p = duckG.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(0.4, t, 0.15); p.setTargetAtTime(1, t + ms / 1000, 0.6); } else p.setTargetAtTime(1, t, 0.3); };
    self.mute = function (b, now) { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.06); };
    var F0 = null;                                       // sleep fade {from, len, g}
    function fadeAt(t) { if (!F0) return 1; var x = clamp((t - F0.t) / F0.len, 0, 1); return F0.g * (1 - x) * (1 - x); }
    self.sleepFade = function (min) {
      var t = ctx.currentTime, g = F0 ? fadeAt(t) : 1, p = fade.gain; p.cancelScheduledValues(t); p.setValueAtTime(g, t);
      if (!(min > 0)) { F0 = null; p.linearRampToValueAtTime(1, t + 2.5); return; }
      F0 = { t: t, len: min * 60, g: g }; for (var i = 1; i <= 60; i++) p.linearRampToValueAtTime(fadeAt(t + F0.len * i / 60), t + F0.len * i / 60);
    };
    self.asleep = function () { return !!F0 && ctx.currentTime > F0.t + F0.len + 0.2; };
    self.warm = function () { WARM.forEach(want); };
    self.lastPump = function () { return lastPump; };
    self.stats = function () { var on = []; for (var k in layers) if (layers[k].on) on.push(k); return { bytes: bytes, hits: hitN, sfx: sfxN, grains: grainN, layers: on, buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), pos: pos, speed: vel / 14, off: off, free: cur === FR, segment: seg, reduction: lim.reduction }; };
    self.names = Object.keys(play); self._layers = layers;
  }

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, own clock */
  var AC = root.AudioContext || root.webkitAudioContext, ctx = null, eng = null, dead = false, muted = false, wanted = false, asleep = false;
  var timer = 0, warmTimer = 0, last = null, mixing = null, waiting = [], sleepTimer = 0, started = false, sleepMin = 0, beatAt = -9;
  function safe(fn) { try { return fn(); } catch (e) { if (root.console && Tau.Sound && Tau.Sound.debug) console.warn('Tau.Sound', e); } }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function quiet() { safe(function () { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); }); }
  function resume() { if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return; try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }   // refused: the next touch tries again
  // A silent 0.1 s buffer whose end starts the next: a clock that the browser does not throttle in a hidden tab.
  function beat() {
    if (!ctx || ctx.state !== 'running') { beatAt = -9; return; }
    safe(function () { var s = ctx.createBufferSource(); s.buffer = eng.buf('im'); s.connect(ctx.destination); s.onended = function () { s.onended = null; s.disconnect(); safe(eng.pump); beat(); }; s.start(); beatAt = ctx.currentTime; });
  }
  var seenT = -1, stuck = 0;
  function tick() {
    if (ctx.state !== 'running') return;
    if (ctx.currentTime === seenT) { if (++stuck === 8) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; }   // iOS can say 'running' with a frozen clock
    stuck = 0; seenT = ctx.currentTime; if (ctx.currentTime - beatAt > 1.2) beat(); safe(eng.pump);
    if (sleepMin && eng.asleep()) { asleep = true; stopTimers(); quiet(); }
  }
  function startTimers() { if (!timer) { timer = setInterval(tick, 250); tick(); } if (!warmTimer) warmTimer = setTimeout(warmStep, 20); }
  function stopTimers() { clearInterval(timer); timer = 0; clearTimeout(warmTimer); warmTimer = 0; }
  function warmStep() { var more = safe(function () { return eng.slice(4); }); warmTimer = setTimeout(warmStep, more ? 14 : 400); }
  function onState() {
    if (!ctx) return;
    if (ctx.state === 'running') {
      started = true; if (muted || asleep) { quiet(); return; } startTimers();
      var now = clock(), w = waiting; waiting = []; w.forEach(function (q) { if (now - q[2] < 450) safe(function () { eng.play(q[0], q[1]); }); });
    } else { stopTimers(); if (ctx.state === 'suspended' && started && wanted && !muted && !asleep) resume(); }
  }
  function onGesture() { if (wanted && !muted && !asleep && ctx && ctx.state !== 'running') resume(); }
  function onShow() { if (document.visibilityState !== 'hidden') onGesture(); }

  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; }
      try {
        if (root.navigator && navigator.audioSession && navigator.audioSession.type === 'auto') safe(function () { navigator.audioSession.type = Tau.Sound.session; });
        try { ctx = new AC({ latencyHint: 'balanced' }); } catch (e) { ctx = new AC(); }
        eng = new Engine(ctx); eng.warm(); eng.mute(muted, true); if (mixing) eng.setMix(mixing); if (last) eng.update(last); if (sleepMin) eng.sleepFade(sleepMin);
      } catch (e) { dead = true; if (ctx && ctx.close) safe(function () { ctx.close(); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', onShow); root.addEventListener('pageshow', onShow); ['touchend', 'click', 'keydown'].forEach(function (n) { document.addEventListener(n, onGesture, { capture: true, passive: true }); }); }
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });   // old iOS wants a real start()
    }
    if (muted || asleep) quiet(); else { resume(); onState(); }
    return true;
  }

  Tau.Sound = {
    unlock: unlock,
    setMuted: function (b) {
      muted = !!b; if (!eng) return; clearTimeout(sleepTimer); safe(function () { eng.mute(muted); });
      if (muted) { waiting = []; sleepTimer = setTimeout(function () { if (muted && ctx) { stopTimers(); quiet(); } }, 450); } else if (wanted && !asleep) { resume(); onState(); }
    },
    isMuted: function () { return muted; },
    update: function (env) { if (!env) return; last = env; if (eng && !muted && !asleep) safe(function () { eng.update(env); eng.frame(); }); },
    play: function (name, o) {
      if (!eng) return;
      if (name === 'sanga' || name === 'sanga_tat') { safe(function () { eng.play(name, o); }); return; }
      if (muted || asleep) return;
      if (ctx.state !== 'running') { waiting.push([name, o, clock()]); if (waiting.length > 4) waiting.shift(); return; }
      safe(function () { eng.play(name, o); });
    },
    setMix: function (m) { if (!m) return; mixing = mixing || { tau: 1, mua: 1, ngoai: 1 }; for (var k in mixing) mixing[k] = clamp(num(m[k], mixing[k]), 0, 1.5); if (eng) safe(function () { eng.setMix(mixing); }); },
    mix: function () { return Object.assign({ tau: 1, mua: 1, ngoai: 1 }, mixing); },
    sleepFade: function (min) {
      sleepMin = Math.max(0, num(min, 0)); if (eng) safe(function () { eng.sleepFade(sleepMin); });
      if (!sleepMin && asleep) { asleep = false; if (wanted && !muted) { resume(); onState(); } }
    },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 0)); }); },
    event: function (n) { if (eng && ctx.state === 'running' && !muted && !asleep) safe(function () { eng.event(n); }); },
    stats: function () { return eng ? Object.assign({ state: ctx.state, muted: muted, asleep: asleep }, eng.stats()) : { state: dead ? 'unavailable' : 'locked', muted: muted, asleep: asleep }; },
    session: 'ambient',                                  // set to 'playback' before unlock() to ignore the iPhone's silent switch (and stop the user's music)
    debug: false, _Engine: Engine, _recipes: R, _const: { RAIL: RAIL, AXLES: AXLES }
  };
})(typeof window !== 'undefined' ? window : this);
