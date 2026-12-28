/* Phố – Pho.Sound
 * Everything is synthesised: short sounds are written sample by sample into small buffers (lazily, a few ms at a time)
 * and played back with one or two nodes each. The street itself is a handful of loops plus a generative scheduler.
 *
 *   Pho.Sound.unlock()                 call inside a tap / click / key handler (safe to call every time)
 *   Pho.Sound.setMuted(b) / isMuted()
 *   Pho.Sound.ambience({night, rain, hour, speed [, month 1..12, hush 0..1]})   cheap, any rate
 *   Pho.Sound.play(name, {pan, gain, pitch [, fall seconds (roi: whoosh first, impact after that long; vu: whoosh length)] [, on bool (loa_nen)]})   'loa_nen_stop' = loa_nen {on:false}
 *   Pho.Sound.duck(ms)                 lower the street for ms (0 = release now)
 */
(function (root) {
  'use strict';
  var Pho = root.Pho = root.Pho || {};
  var TAU = Math.PI * 2;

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

  // hour curve from key points [[h,v],...] (wraps at 24)
  function curve(pts, h) {
    h = ((h % 24) + 24) % 24;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length], h1 = q[0] + (i === pts.length - 1 ? 24 : 0);
      var x = h < pts[0][0] ? h + 24 : h;
      if (x >= p[0] && x <= h1) return p[1] + (q[1] - p[1]) * ((x - p[0]) / (h1 - p[0] || 1));
    }
    return pts[0][1];
  }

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

  /* ------------------------------------------------------------------ recipes
   * name: [sampleRate, function*(sr, r) -> Float32Array | [L,R]]. `yield` = "a good moment to give the frame back". */
  var S = 32000, B = 24000, LOW = 22050;
  var R = {};

  // ---- bricks & trowel
  function scrape(len, up) {
    return function* (sr, r) {
      var n = Math.round(len * sr), x = noise(n, r), y, i, g = 0;
      bq(x, 'hp', 1100, 0.7, sr); bq(x, 'lp', 4200, 0.7, sr);
      y = noise(n, r); bq(y, 'bp', up ? 2300 : 1800, 3.5, sr);
      yield;
      for (i = 0; i < n; i++) {                          // sand grains: rough amplitude, bow-shaped stroke
        if (i % 40 === 0) g += ((0.35 + 0.65 * r()) - g) * 0.7;
        var u = i / n, e = Math.sin(Math.PI * Math.pow(u, up ? 1.3 : 0.7));
        x[i] = (x[i] * 0.9 + y[i] * 1.5) * g * e * e;
      }
      return done(x, sr, 0.004, 0.02);
    };
  }
  R.xet1 = [S, scrape(0.21, true)];
  R.xet2 = [S, scrape(0.15, false)];
  function brick(f) {
    return function* (sr, r) {
      var x = new Float32Array(Math.round(0.2 * sr));
      mode(x, sr, 0, f, 1, 0.09, 0, 0.0008); mode(x, sr, 0, f * 1.83, 0.6, 0.055, 1); mode(x, sr, 0, f * 2.71, 0.3, 0.035, 2);
      mode(x, sr, 0, 190, 0.7, 0.08, 0, 0.002);
      mix(x, burst(r, sr, 0.018, 0.0006, 'lp', 3200, 0.7, 3), 0.55);
      return done(x, sr);
    };
  }
  R.gach1 = [S, brick(620)];
  R.gach2 = [S, brick(765)];

  // ---- the floor falls
  R.vu = [S, function* (sr, r) {                         // whoosh, ends at the impact; 0.6 s at rate 1
    var n = Math.round(0.6 * sr), x = noise(n, r), lo = 0, bd = 0, i, f = 0, q = 0.75;
    for (i = 0; i < n; i++) {
      var u = i / n;
      if (i % 16 === 0) f = 2 * Math.sin(Math.PI * (260 + 1150 * u * u) / sr);
      lo += f * bd; var hi = x[i] - lo - q * bd; bd += f * hi;
      x[i] = bd * Math.pow(u, 1.8) * (u > 0.94 ? (1 - u) / 0.06 : 1);
    }
    bq(x, 'lp', 4200, 0.7, sr);
    return done(x, sr, 0.02, 0.01);
  }];
  R.thud = [S, function* (sr, r) {
    var n = Math.round(1.5 * sr), x = new Float32Array(n), i, ph = 0;
    for (i = 0; i < 0.9 * sr; i++) {                     // body: falling tone
      var t = i / sr; ph += TAU * (52 + 85 * Math.exp(-t * 26)) / sr;
      x[i] = Math.sin(ph) * Math.exp(-t * 8.5) * Math.min(1, i / 60) * (1 - t / 0.9) * 0.42;
    }
    mode(x, sr, 0, 138, 0.6, 0.5, 0, 0.003); mode(x, sr, 0.004, 223, 0.8, 0.42, 1, 0.003); mode(x, sr, 0.002, 338, 0.75, 0.32, 2, 0.002); mode(x, sr, 0.003, 496, 0.5, 0.22, 1, 0.002);
    mix(x, burst(r, sr, 0.16, 0.002, 'bp', 520, 0.6, 2.5), 2.6);
    mix(x, burst(r, sr, 0.05, 0.001, 'bp', 1500, 0.8, 3), 0.35);
    drive(x, 1.5);
    yield;
    // window panes: each pane chatters in its frame, bounces getting faster and weaker
    var panes = [[1240, 0.05], [1610, 0.062], [2080, 0.043], [2530, 0.056]];
    for (var p = 0; p < panes.length; p++) {
      var f0 = panes[p][0], tt = 0.035 + r() * 0.03, gap = panes[p][1], a = 0.12;
      while (gap > 0.012 && tt < 0.75) {
        mode(x, sr, tt, f0 * (1 + r() * 0.012), a, 0.075, r() * 6, 0.0012);
        mode(x, sr, tt, f0 * 1.57, a * 0.45, 0.045, r() * 6, 0.0012);
        mode(x, sr, tt, 480 + 60 * p, a * 0.7, 0.04, 0, 0.002);
        tt += gap * (0.9 + r() * 0.2); gap *= 0.93; a *= 0.86;
      }
      yield;
    }
    for (i = 0; i < 40; i++) {                           // grit settling
      var g = burst(r, sr, 0.012, 0.0008, 'bp', 1400 + r() * 1800, 1.5, 3);
      var gt = 0.1 + 0.75 * Math.pow(r(), 1.4); mix(x, g, 0.13 * (0.3 + 0.7 * r()) * Math.exp(-gt * 3.2), gt * sr);
    }
    return done(x, sr, 0.0015, 0.2);
  }];

  // ---- strings. Additive: exact tuning, no aliasing, natural faster decay of high partials
  function tranh(f, len) {
    return function* (sr, r) {
      var x = new Float32Array(Math.round(len * sr)), n, B2 = 0.00012, m = Math.min(26, Math.floor(9500 / f));
      for (n = 1; n <= m; n++) {
        var a = Math.abs(Math.sin(n * Math.PI * 0.13)) / Math.pow(n, 1.2), fn = f * n * Math.sqrt(1 + B2 * n * n);
        var d = len * 1.75 / (1 + 0.2 * n + 0.016 * n * n);
        mode(x, sr, 0, fn, a, d, 0, 0.0012); mode(x, sr, 0, fn * 1.0004 + 0.12, a * 0.35, d * 1.15, 0.9, 0.002);
        if (n % 5 === 0) yield;
      }
      mix(x, burst(r, sr, 0.014, 0.0008, 'bp', 2600, 0.8, 3), 0.16);           // the nail
      mode(x, sr, 0, 210, 0.12, 0.12, 0, 0.002); mode(x, sr, 0, 395, 0.08, 0.1, 1, 0.002);  // the box
      return done(x, sr, 0.0008, 0.25);
    };
  }
  R.tr1 = [S, tranh(293.66, 2.0)];
  R.tr2 = [S, tranh(440.00, 1.9)];
  R.tr3 = [S, tranh(659.26, 1.9)];
  R.bau = [S, function* (sr, r) {                        // đàn bầu: a harmonic, round, long
    var f = 440, x = new Float32Array(Math.round(2.4 * sr)), amp = [1, 0.34, 0.2, 0.09, 0.05, 0.025];
    for (var n = 0; n < amp.length; n++) mode(x, sr, 0, f * (n + 1), amp[n], 3.2 / (1 + 0.45 * n), 0, 0.006);
    mix(x, burst(r, sr, 0.012, 0.001, 'lp', 1800, 0.7, 3), 0.1);
    return done(x, sr, 0.002, 0.7);
  }];

  // ---- ward loudspeaker
  function horn(x, sr) {                                 // re-entrant horn: narrow, a little nasal, slightly driven
    bq(x, 'hp', 330, 0.8, sr); bq(x, 'lp', 3300, 0.8, sr);
    var a = bq(new Float32Array(x), 'bp', 780, 2.2, sr), b = bq(new Float32Array(x), 'bp', 1750, 3, sr);
    mix(x, a, 0.7); mix(x, b, 0.5); return x;
  }
  R.loa = [S, function* (sr, r) {
    var n = Math.round(2.7 * sr), x = new Float32Array(n), i, t;
    for (i = 0; i < 2.0 * sr; i++) {
      if (i % 16000 === 15999) yield;                     // mains hum swells in, dips under the chime
      t = i / sr;
      var e = Math.min(1, t / 0.25) * (t > 0.55 ? Math.exp(-(t - 0.55) * 2.2) : 1);
      x[i] = e * 0.14 * (Math.sin(TAU * 100 * t) + 0.8 * Math.sin(TAU * 300 * t + 1) + 0.55 * Math.sin(TAU * 400 * t) + 0.4 * Math.sin(TAU * 650 * t + 2));
    }
    yield;
    mix(x, burst(r, sr, 0.04, 0.0015, 'lp', 1400, 0.8, 3), 1.0, 0.02 * sr); mode(x, sr, 0.02, 240, 0.5, 0.12, 0, 0.002);
    for (i = 0; i < 34; i++) mix(x, burst(r, sr, 0.003 + r() * 0.006, 0.0004, 'bp', 1000 + r() * 1800, 1, 2), 0.2 + 0.9 * Math.pow(r(), 2.5), (0.06 + Math.pow(r(), 1.5) * 1.1) * sr);
    var hiss = noise(n, r); bq(hiss, 'bp', 1700, 0.6, sr);
    for (i = 0; i < n; i++) { t = i / sr; hiss[i] *= 0.05 * Math.min(1, t / 0.1) * Math.max(0, 1 - t / 2.7); }
    mix(x, hiss, 1);
    yield;
    var chime = [[0.62, 587.33, 0.8], [1.02, 783.99, 1]];  // two struck bars, a rising fourth
    chime.forEach(function (c) {
      mode(x, sr, c[0], c[1], 0.95 * c[2], 1.5, 0, 0.003); mode(x, sr, c[0], c[1] * 1.003, 0.35 * c[2], 1.3, 1, 0.003);
      mode(x, sr, c[0], c[1] * 2.76, 0.28 * c[2], 0.35, 0, 0.002); mode(x, sr, c[0], c[1] * 2, 0.22 * c[2], 0.8, 0, 0.003);
    });
    drive(x, 1.15); horn(x, sr);
    yield;
    var dry = new Float32Array(x); bq(dry, 'lp', 1900, 0.7, sr);   // answers from the next alley
    mix(x, dry, 0.24, 0.137 * sr); mix(x, dry, 0.13, 0.291 * sr);
    return done(x, sr, 0.002, 0.35);
  }];
  R.loa_nen = [LOW, function* (sr, r) {
    var N = Math.round(3 * sr), x = noise(N, r), i;
    bq(x, 'hp', 420, 0.7, sr, true); bq(x, 'lp', 2300, 0.7, sr, true);
    for (i = 0; i < N; i++) { var t = i / sr; x[i] = x[i] * 0.5 + 0.05 * Math.sin(TAU * 100 * t) + 0.05 * Math.sin(TAU * 300 * t + 1) + 0.03 * Math.sin(TAU * 400 * t); }
    yield;
    for (i = 0; i < 9; i++) mixLoop(x, burst(r, sr, 0.004, 0.0004, 'bp', 1500, 1, 2), 0.2 + 0.5 * r(), r() * N);
    return yield* doneLoop([x], sr);
  }];

  // ---- bells and horns
  R.chuong = [S, function* (sr, r) {
    var x = new Float32Array(Math.round(1.7 * sr)), k, h;
    var hits = [];                                       // a thumb lever: two strokes, each rattling the clapper
    for (h = 0; h < 6; h++) hits.push([h * 0.058, 0.5 + 0.5 * Math.sin((h + 1) / 7 * Math.PI)]);
    for (h = 0; h < 7; h++) hits.push([0.58 + h * 0.056, 0.55 + 0.45 * Math.sin((h + 1) / 8 * Math.PI)]);
    var ms = [[1568, 1, 0.62], [1577, 0.6, 0.75], [3180, 0.4, 0.3], [4650, 0.14, 0.15], [790, 0.14, 0.25]];
    for (h = 0; h < hits.length; h++) {
      for (k = 0; k < ms.length; k++) mode(x, sr, hits[h][0], ms[k][0], ms[k][1] * hits[h][1], ms[k][2], r() * 0.8 + k, 0.0012);
      if (h % 4 === 3) yield;
    }
    return done(x, sr, 0.001, 0.4);
  }];
  function beep(f, dur) {                                // little diaphragm horn
    return function* (sr, r) {
      var n = Math.round((dur + 0.05) * sr), x = new Float32Array(n), ph = 0, m = 14, i, k;
      for (i = 0; i < n; i++) {
        var t = i / sr, e = Math.min(1, t / 0.008) * (t > dur ? Math.exp(-(t - dur) * 110) : 1);
        ph += f * (1 - 0.06 * Math.exp(-t * 90) - (t > dur ? (t - dur) * 1.2 : 0)) / sr; var s = 0;
        for (k = 1; k <= m; k++) s += Math.sin(TAU * k * ph) / (k + 0.4);
        x[i] = s * e;
        if (i % 2000 === 1999) yield;
      }
      var a = bq(new Float32Array(x), 'bp', 1250, 2, sr); mix(x, a, 0.9); bq(x, 'lp', 2600, 0.7, sr);
      return done(x, sr, 0.002, 0.012);
    };
  }
  R.tin = [S, beep(415, 0.085)];
  R.tote = [LOW, function* (sr, r) {                     // rubber-bulb horn of the ice-cream cart: tò – te
    var n = Math.round(0.95 * sr), x = new Float32Array(n), ph = 0, i, k;
    for (i = 0; i < n; i++) {
      var t = i / sr, b = t < 0.4, u = b ? t : t - 0.42, L = b ? 0.3 : 0.46;
      if (u < 0) continue;
      var e = Math.min(1, u / 0.02) * (u > L ? Math.exp(-(u - L) * 40) : 1);
      ph += (b ? 392 : 523) * (1 - 0.1 * Math.exp(-u * 40) - (u > L ? (u - L) * 1.5 : 0)) / sr; var s = 0;
      for (k = 1; k <= 9; k++) s += Math.sin(TAU * k * ph) / Math.pow(k, k % 2 ? 1 : 1.6);
      x[i] = s * e;
      if (i % 4000 === 3999) yield;
    }
    mix(x, bq(new Float32Array(x), 'bp', 950, 2.5, sr), 1); bq(x, 'lp', 2400, 0.7, sr);
    return done(x, sr, 0.002, 0.03);
  }];

  // ---- small taps
  R.go = [S, function* (sr, r) {
    var x = new Float32Array(Math.round(0.11 * sr));
    mode(x, sr, 0, 840, 1, 0.055, 0, 0.0009); mode(x, sr, 0, 1530, 0.42, 0.032, 1); mode(x, sr, 0, 2690, 0.14, 0.018, 0);
    mix(x, burst(r, sr, 0.005, 0.0005, 'lp', 3500, 0.7, 2), 0.18);
    return done(x, sr, 0.0008, 0.02);
  }];
  R.chon = [S, function* (sr, r) {
    var x = new Float32Array(Math.round(0.16 * sr));
    mode(x, sr, 0, 392, 1, 0.1, 0, 0.0025); mode(x, sr, 0, 587, 0.5, 0.075, 0, 0.0025); mode(x, sr, 0, 1180, 0.16, 0.03, 1, 0.001);
    return done(x, sr, 0.001, 0.03);
  }];

  // ---- electricity
  function clunk(x, sr, r, at, g) {
    mode(x, sr, at, 165, 1 * g, 0.16, 0, 0.0015); mode(x, sr, at, 410, 0.6 * g, 0.07, 1); mode(x, sr, at, 1130, 0.3 * g, 0.04, 2); mode(x, sr, at, 1890, 0.14 * g, 0.03, 1);
    mix(x, burst(r, sr, 0.02, 0.0006, 'lp', 2400, 0.7, 3), 0.7 * g, at * sr);
  }
  R.den = [S, function* (sr, r) {
    var x = new Float32Array(Math.round(1.7 * sr)), ph = 0, i;
    clunk(x, sr, r, 0.0, 1); clunk(x, sr, r, 0.045, 0.45);
    yield;
    for (i = 0; i < x.length; i++) {
      if (i % 16000 === 15999) yield;                     // the transformer lets go
      var t = i / sr, f = 100 * (0.42 + 0.58 * Math.exp(-t * 1.5)), e = Math.min(1, t / 0.03) * Math.exp(-t * 2.6);
      ph += f / sr;
      x[i] += e * 0.42 * (0.6 * Math.sin(TAU * ph) + 0.8 * Math.sin(TAU * 2 * ph + 1) + 0.8 * Math.sin(TAU * 4 * ph) * Math.exp(-t * 0.6) + 0.55 * Math.sin(TAU * 6 * ph + 2) * Math.exp(-t * 1.6) + 0.25 * Math.sin(TAU * 9 * ph) * Math.exp(-t * 4));
    }
    return done(x, sr, 0.001, 0.4);
  }];
  R.den_len = [S, function* (sr, r) {
    var n = Math.round(1.6 * sr), x = new Float32Array(n), i, j;
    var fl = [[0.03, 0.05, 0.5], [0.15, 0.035, 0.45], [0.23, 0.07, 0.7], [0.39, 0.03, 0.5], [0.47, 0.85, 0.8]];  // starter flicks
    for (j = 0; j < fl.length; j++) {
      var a = fl[j], at = a[0], g = a[2];
      mode(x, sr, at, 2350 + 220 * j, 0.24 * g, 0.12, 0, 0.001); mode(x, sr, at, 3720 + 90 * j, 0.1 * g, 0.08, 1, 0.001);   // glass 'tink'
      mode(x, sr, at, 520, 0.4 * g, 0.03, 0, 0.001); mix(x, burst(r, sr, 0.006, 0.0005, 'bp', 1800, 1, 2), 0.4 * g, at * sr);
      var last = j === fl.length - 1, rel = last ? 0.22 : 0.02, n0 = Math.round(at * sr), m = Math.round((a[1] + rel) * sr);
      for (i = 0; i < m && n0 + i < n; i++) {            // ballast buzz
        var t = i / sr, e = Math.min(1, t / 0.004) * (t > a[1] ? 1 - (t - a[1]) / rel : 1) * (last ? Math.exp(-t * 4.2) : 1), s = 0;
        for (var k = 1; k <= 7; k++) s += Math.sin(TAU * 100 * k * t + k * k) / Math.sqrt(k);
        x[n0 + i] += s * e * 0.13 * g;
      }
      yield;
    }
    return done(x, sr, 0.001, 0.3);
  }];

  // ---- sparrows: short frequency-swept syllables
  function sparrow(sy) {
    return function* (sr, r) {
      var L = 0.05; sy.forEach(function (s) { L = Math.max(L, s[0] + s[1] + 0.02); });
      var x = new Float32Array(Math.round(L * sr));
      for (var j = 0; j < sy.length; j++) {
        var s = sy[j], n = Math.round(s[1] * sr), at = Math.round(s[0] * sr), ph = 0;
        for (var i = 0; i < n; i++) {
          var u = i / n, f = u < 0.4 ? s[2] + (s[3] - s[2]) * smooth(0, 0.4, u) : s[3] + (s[4] - s[3]) * smooth(0.4, 1, u);
          ph += TAU * f * (1 + 0.012 * Math.sin(TAU * 38 * i / sr)) / sr;
          x[at + i] += (Math.sin(ph) + 0.12 * Math.sin(2 * ph)) * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 1.4) * s[5];
        }
        yield;
      }
      return done(x, sr, 0.002, 0.004);
    };
  }
  R.se1 = [S, sparrow([[0, 0.075, 3300, 4300, 2900, 1]])];
  R.se2 = [S, sparrow([[0, 0.045, 3900, 4500, 3300, 0.7], [0.06, 0.08, 3000, 3900, 2700, 1]])];
  R.se3 = [S, sparrow([[0, 0.06, 2700, 3700, 3500, 1], [0.075, 0.035, 4400, 4000, 3300, 0.6]])];
  R.se4 = [S, sparrow([[0, 0.03, 3600, 4200, 3600, 0.7], [0.042, 0.03, 3600, 4200, 3600, 0.9], [0.084, 0.03, 3600, 4200, 3500, 1], [0.126, 0.034, 3600, 4100, 3300, 0.8]])];

  // ---- street furniture
  function glass(f) {
    return function* (sr, r) {                           // thick trà đá tumbler, half full: dull, short
      var x = new Float32Array(Math.round(0.3 * sr));
      mode(x, sr, 0, f, 1, 0.2, 0, 0.0008); mode(x, sr, 0, f * 1.012, 0.5, 0.17, 1, 0.0008); mode(x, sr, 0, f * 1.93, 0.38, 0.1, 0); mode(x, sr, 0, f * 2.9, 0.12, 0.05, 2);
      mode(x, sr, 0, 610, 0.25, 0.04, 0);
      return done(x, sr, 0.0006, 0.05);
    };
  }
  R.ly1 = [S, glass(1870)];
  R.ly2 = [S, glass(2210)];
  R.xucxac = [S, function* (sr, r) {                     // the night masseur's rattle: flattened bottle caps on a wire
    var x = new Float32Array(Math.round(0.17 * sr));
    for (var i = 0; i < 15; i++) {
      var t = 0.055 * Math.pow(r(), 0.8) + (i > 9 ? 0.03 : 0), f = 2100 + r() * 2300, a = 0.3 + 0.7 * r();
      mode(x, sr, t, f, a, 0.045, r() * 6, 0.0008); mode(x, sr, t, f * 1.41, a * 0.4, 0.03, r() * 6, 0.0008); mode(x, sr, t, f * 0.52, a * 0.35, 0.02, r() * 6, 0.0008);
    }
    return done(x, sr, 0.001, 0.03);
  }];
  R.thach = [S, function* (sr, r) {                      // house gecko: "chậc"
    var x = new Float32Array(Math.round(0.05 * sr));
    mix(x, burst(r, sr, 0.014, 0.001, 'bp', 2100, 2.5, 2), 1); mix(x, burst(r, sr, 0.02, 0.001, 'bp', 1500, 3, 2), 0.9, 0.012 * sr);
    return done(x, sr, 0.001, 0.008);
  }];

  // ---- engines: loops of 2.4 s, tails wrapped round so they never click
  function engine(fire, body, buzz, tyre) {
    return function* (sr, r) {
      var N = Math.round(2.4 * sr), K = Math.round(fire * 2.4), ex = new Float32Array(N), out = new Float32Array(N), i, k;
      for (k = 0; k < K; k++) {
        var at = (k + (r() - 0.5) * 0.05) * N / K, a = 0.8 + 0.3 * r() + (k % 2 ? 0.12 : 0), len = Math.round(0.0035 * sr);
        for (i = 0; i < len; i++) ex[((at | 0) + i + N) % N] += a * (0.75 + 0.5 * (r() - 0.5)) * Math.sin(Math.PI * i / len);
      }
      yield;
      for (k = 0; k < body.length; k++) { mix(out, bq(new Float32Array(ex), 'bp', body[k][0], body[k][1], sr, true), body[k][2]); }
      yield;
      var nz = noise(N, r); bq(nz, 'bp', 1500, 0.8, sr, true);
      var env = new Float32Array(ex); bq(env, 'lp', 160, 0.7, sr, true);
      var e0 = rms(env) || 1;
      for (i = 0; i < N; i++) out[i] += nz[i] * (buzz * Math.abs(env[i]) / e0 + tyre);
      bq(out, 'lp', 3600, 0.7, sr, true);
      return yield* doneLoop([out], sr);
    };
  }
  R.may1 = [LOW, engine(42, [[125, 3, 0.6], [265, 4, 1.0], [560, 3, 1.5], [1180, 2.5, 1.0]], 0.06, 0.04)];   // Wave / Dream
  R.may2 = [LOW, engine(58, [[150, 3, 0.55], [330, 3, 1.1], [700, 3, 1.1], [1300, 3, 0.4]], 0.03, 0.06)];                     // tay ga
  R.may3 = [LOW, engine(33, [[105, 3, 0.5], [215, 5, 1.1], [440, 5, 1.5], [905, 4, 1.2], [1600, 3, 0.5]], 0.08, 0.03)]; // xe cà tàng

  // ---- beds
  R.pho = [B, function* (sr, r) {                        // the city two streets away
    var N = Math.round(9.7 * sr), chs = [new Float32Array(N), new Float32Array(N)], c, i, k, a;
    var nz = [['lp', 210, 0.6, 1.5], ['bp', 430, 0.7, 0.55], ['bp', 1050, 0.6, 0.12]];
    for (c = 0; c < 2; c++) for (k = 0; k < 3; k++) { a = yield* noises(N, r); yield* bqs(a, nz[k][0], nz[k][1], nz[k][2], sr); mix(chs[c], a, nz[k][3]); yield; }
    for (k = 0; k < 20; k++) {                           // a score of blurred engines crossing far off
      var f = 46 + 50 * r(), len = Math.round((2.5 + 3 * r()) * sr), at = r() * N, p0 = r(), dir = r() < 0.5 ? -1 : 1, ph = 0, g = 0.03 + 0.045 * r();
      var h1 = 3 + Math.floor(r() * 3), j = at | 0, w = 0;
      for (i = 0; i < len; i++) {
        var u = i / len, e = Math.sin(Math.PI * u); e = e * e * g;
        if (i % 16000 === 15999) yield;
        if (i % 64 === 0) w += (r() - 0.5 - w * 0.05) * 0.05;
        ph += TAU * f * (1.02 - 0.05 * smooth(0.3, 0.7, u) + w * 0.03) / sr;
        var s = (Math.sin(ph * h1) + 0.7 * Math.sin(ph * (h1 + 1) + 1) + 0.5 * Math.sin(ph * (h1 + 3) + 2) + 0.3 * Math.sin(ph * (h1 + 6))) * e;
        var pan = clamp(p0 + dir * (u - 0.5) * 0.7, 0, 1);
        chs[0][j] += s * (1 - pan); chs[1][j] += s * pan; if (++j === N) j = 0;
      }
      yield;
    }
    return yield* doneLoop(chs, sr);
  }];
  R.ve = [B, function* (sr, r) {                         // cicadas in the sấu trees
    var N = Math.round(7.1 * sr), chs = [new Float32Array(N), new Float32Array(N)];
    var bug = [[3650, 118, 3, 0.2, 1], [4150, 131, 2, 0.75, 0.9], [3300, 104, 4, 0.5, 0.55], [4500, 143, 5, 0.9, 0.35]];
    for (var b = 0; b < bug.length; b++) {
      var q = bug[b], x = yield* noises(N, r); yield* bqs(x, 'bp', q[0], 7, sr); yield* bqs(x, 'bp', q[0], 4, sr);
      var cyc = Math.round(q[1] * 7.1), p = r() * 6;
      for (var i = 0; i < N; i++) {
        var u = i / N, sw = 0.5 + 0.5 * Math.sin(TAU * q[2] * u + p), pu = 0.5 + 0.5 * Math.sin(TAU * cyc * u);
        var s = x[i] * (0.25 + 0.75 * sw * sw) * (0.35 + 0.65 * pu) * q[4];
        chs[0][i] += s * (1 - q[3]); chs[1][i] += s * q[3];
      }
      yield;
    }
    return yield* doneLoop(chs, sr);
  }];
  R.de = [LOW, function* (sr, r) {                       // crickets
    var N = Math.round(5.3 * sr), chs = [new Float32Array(N), new Float32Array(N)];
    var bug = [[3350, 11, 3, 0.18, 1], [3020, 7, 4, 0.8, 0.7], [3720, 13, 2, 0.6, 0.35]];
    for (var b = 0; b < bug.length; b++) {
      var q = bug[b];
      for (var c = 0; c < q[1]; c++) {
        if (r() < 0.12) continue;
        var t0 = (c + (r() - 0.5) * 0.16) * N / q[1], amp = q[4] * (0.7 + 0.3 * r());
        for (var k = 0; k < q[2]; k++) {
          var n = Math.round(0.021 * sr), x = new Float32Array(n), f = q[0] * (1 + 0.004 * r());
          for (var i = 0; i < n; i++) { var w = Math.sin(Math.PI * i / n); x[i] = Math.sin(TAU * f * i / sr) * w * w * amp * (0.6 + 0.4 * (k + 1) / q[2]); }
          var at = t0 + k * 0.034 * sr; mixLoop(chs[0], x, 1 - q[3], at); mixLoop(chs[1], x, q[3], at);
        }
      }
      yield;
    }
    return yield* doneLoop(chs, sr);
  }];
  function drops(N, sr, r, rate, pw) {
    var x = new Float32Array(N), n = Math.round(rate * N / sr);
    for (var i = 0; i < n; i++) { var a = Math.pow(r(), pw), j = Math.floor(r() * N); x[j] += a * (r() < 0.5 ? -1 : 1); x[(j + 1) % N] += a * 0.5; }
    return x;
  }
  R.mua = [B, function* (sr, r) {                        // steady rain on corrugated iron
    var N = Math.round(8.3 * sr), chs = [], c, k, a;
    var ring = [[330, 2.2, 1.5], [610, 2.6, 1.7], [980, 2.4, 1.3], [1700, 2, 0.8], [2700, 1.6, 0.4]];
    for (c = 0; c < 2; c++) {
      var ex = drops(N, sr, r, 900, 9), out = new Float32Array(N); yield;
      for (k = 0; k < ring.length; k++) { a = yield* bqs(new Float32Array(ex), 'bp', ring[k][0] * (c ? 1.09 : 0.93), ring[k][1], sr); mix(out, a, ring[k][2]); yield; }
      a = yield* noises(N, r); yield* bqs(a, 'bp', 1900, 0.5, sr); mix(out, a, 0.022); yield* bqs(out, 'lp', 4600, 0.7, sr);
      drive(out, 0.42 / rms(out)); yield;                // no single drop may jump out
      chs.push(out);
    }
    return yield* doneLoop(chs, sr);
  }];
  R.giot = [LOW, function* (sr, r) {                       // single fat drops: awning, tin, puddle
    var N = Math.round(5.6 * sr), chs = [new Float32Array(N), new Float32Array(N)];
    for (var i = 0; i < 120; i++) {
      var n = Math.round(0.11 * sr), x = new Float32Array(n), a = 0.15 + 0.85 * Math.pow(r(), 2.5), p = r();
      if (r() < 0.7) { var f = [430, 610, 780, 1020][Math.floor(r() * 4)] * (0.96 + 0.08 * r()); mode(x, sr, 0, f, 1, 0.075, 0, 0.0008); mode(x, sr, 0, f * 2.3, 0.4, 0.035, 1, 0.0008); mode(x, sr, 0, f * 3.6, 0.16, 0.02, 1); }
      else { var ph = 0, f0 = 700 + 500 * r(); for (var j = 0; j < n * 0.4; j++) { ph += TAU * f0 * (1 + j / n * 1.6) / sr; x[j] += Math.sin(ph) * Math.sin(Math.PI * j / (n * 0.4)) * 0.6; } }
      var at = r() * N; mixLoop(chs[0], x, a * (1 - p * 0.8), at); mixLoop(chs[1], x, a * (0.2 + p * 0.8), at + 6);
      if (i % 24 === 0) yield;
    }
    for (var c = 0; c < 2; c++) drive(chs[c], 0.3 / rms(chs[c]));
    return yield* doneLoop(chs, sr);
  }];
  R.sam = [LOW, function* (sr, r) {                      // thunder; played at 0.5–0.75 speed
    var N = Math.round(4.6 * sr), x = new Float32Array(N), k, i;
    for (k = 0; k < 9; k++) {
      var len = Math.round((0.7 + 1.6 * r()) * sr), at = Math.round((k === 0 ? 0.05 : 0.1 + 2.3 * Math.pow(r(), 1.2)) * sr), b = noise(len, r), a = k === 0 ? 1 : 0.35 + 0.55 * r();
      bq(b, 'lp', 260 + 340 * r(), 0.6, sr); var na = (0.05 + 0.2 * r()) * sr;
      for (i = 0; i < len; i++) b[i] *= Math.min(1, i / na) * Math.pow(1 - i / len, 2.2);
      mix(x, b, a, at); yield;
    }
    bq(x, 'lp', 620, 0.6, sr);
    return done(x, sr, 0.05, 1.0);
  }];
  R.coitau = [LOW, function* (sr, r) {                   // train whistle beyond Long Biên: a soft three-note air horn
    var n = Math.round(2.3 * sr), x = new Float32Array(n), fs = [311, 370, 466], j, i;
    for (j = 0; j < 3; j++) for (var k = 1; k <= 5; k++) {
      yield; var ph = r() * 6, f = fs[j] * k * (1 + (r() - 0.5) * 0.002), a = 1 / Math.pow(k, 1.3);
      for (i = 0; i < n; i++) {
        var t = i / sr, e = smooth(0, 0.45, t) * (1 - smooth(1.3, 2.25, t));
        ph += TAU * f * (1 - 0.035 * (1 - smooth(0, 0.2, t)) - 0.03 * smooth(1.6, 2.3, t)) / sr; x[i] += Math.sin(ph) * e * a;
      }
      yield;
    }
    bq(x, 'lp', 1100, 0.7, sr); return done(x, sr, 0.01, 0.1);
  }];
  R.ray = [LOW, function* (sr, r) {                      // wheels over a rail joint: tục-tục … tục-tục
    var x = new Float32Array(Math.round(0.55 * sr));
    [0, 0.085, 0.25, 0.335].forEach(function (t, i) { mode(x, sr, t, 155, 0.8, 0.12, 0, 0.004); mode(x, sr, t, 290, i % 2 ? 0.7 : 1, 0.09, 1, 0.004); mode(x, sr, t, 520, 0.4, 0.05, 1, 0.003); mix(x, burst(r, sr, 0.03, 0.002, 'lp', 900, 0.7, 2), 0.5, t * sr); });
    return done(x, sr, 0.002, 0.05);
  }];

  // Only needed by some hours / weather; the rest is warmed after unlock, in this order.
  var WARM = ['chon', 'go', 'gach1', 'gach2', 'xet1', 'xet2', 'vu', 'thud', 'tr2', 'tr3', 'tr1', 'bau', 'pho', 'may1', 'may2', 'loa', 'loa_nen', 'den', 'den_len', 'chuong', 'tin', 'may3', 'ly1', 'ly2', 'se1', 'se2', 'se3', 'se4'];

  /* ------------------------------------------------------------------ hour curves */
  var H = {
    traffic: [[0, 0.3], [2, 0.16], [4, 0.16], [5.5, 0.45], [7, 1], [8.5, 1], [10.5, 0.75], [13, 0.52], [15, 0.68], [17, 1], [18.7, 1], [20.5, 0.72], [22, 0.5], [23, 0.38]],
    bikes:   [[0, 0.02], [3, 0.008], [5, 0.04], [7, 0.24], [8.5, 0.24], [11, 0.17], [13, 0.09], [15, 0.13], [17, 0.24], [18.7, 0.25], [21, 0.13], [23, 0.04]],   // per second
    horns:   [[0, 0.002], [5, 0.006], [7, 0.1], [8.5, 0.1], [11, 0.05], [13, 0.025], [17, 0.09], [18.5, 0.1], [20.5, 0.045], [22, 0.012]],
    birds:   [[0, 0], [4.6, 0], [5.5, 0.4], [7, 0.32], [9, 0.12], [12, 0.03], [16, 0.05], [17.8, 0.1], [18.6, 0]],
    glass:   [[0, 0.01], [2, 0], [5.5, 0], [7, 0.05], [9, 0.07], [13, 0.06], [16, 0.09], [20, 0.12], [22.5, 0.06]],
    ve:      [[0, 0], [7, 0], [10, 0.6], [12, 1], [14, 1], [16.5, 0.6], [18.5, 0.1], [19, 0]],
    de:      [[0, 1], [4, 0.9], [5.4, 0], [18.6, 0], [20, 0.35], [22, 0.8], [23, 1]],
    train:   [[0, 0.011], [4, 0.009], [5, 0], [21.6, 0], [22.2, 0.011]],
    clock:   [[0, 1], [4, 1], [5, 0], [21.8, 0], [22.8, 1]],
    vendor:  [[0, 0.006], [1.5, 0], [5.8, 0], [6.5, 0.016], [9, 0.012], [13, 0.006], [15, 0.016], [18, 0.01], [20.5, 0.014], [23, 0.014]],
    gecko:   [[0, 0.012], [4.5, 0.006], [5.5, 0], [19.5, 0], [21, 0.012]]
  };

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */
  function Engine(ctx, opt) {
    opt = opt || {};
    var r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0);
    var recipeRng = 0x5150, bufs = {}, bytes = 0, queue = [], job = null, self = this;
    var env = { night: 0, rain: 0, hour: 12, speed: 0, month: new Date().getMonth() + 1, hush: 0 };
    var sfxN = 0, ambN = 0, loops = {}, lastPump = -1, breath = 1, breath2 = 1, breathAt = 0, lastGo = -1, clockAt = 0, clockUntil = -1, clockNext = 0, bed = null, lastXong = -1, rest = {};

    /* graph: amb -> hush -> duck -\
              sfx ------------------+-> master(mute) -> limiter -> trim -> soft clip -> out ; wet -> reverb -> (duck | sfx) */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    var clip = ctx.createWaveShaper(), cv = new Float32Array(2049);
    for (var i = 0; i < 2049; i++) { var u = i / 1024 - 1, a = Math.abs(u); cv[i] = Math.sign(u) * (a < 0.5 ? a : 0.5 + 0.35 * Math.tanh((a - 0.5) / 0.35)); }
    clip.curve = cv; clip.connect(ctx.destination);
    var T = -9, ratio = 14, lim = ctx.createDynamicsCompressor();
    lim.threshold.value = T; lim.knee.value = 0; lim.ratio.value = ratio; lim.attack.value = 0.002; lim.release.value = 0.16;
    var trim = gain(Math.pow(10, 0.6 * T * (1 - 1 / ratio) / 20), clip);   // undo the makeup gain the spec builds in
    lim.connect(trim);
    var master = gain(1, lim), sfx = gain(1, master), duckG = gain(1, master), amb = gain(1, duckG);
    var wetA = gain(1), wetS = gain(1), revA = null, revS = null;

    function reverb() {                                  // narrow street with tiled walls
      if (revA) return;
      var sr = ctx.sampleRate, n = Math.round(0.85 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), i;
        bq(x, 'lp', 2600, 0.6, sr); bq(x, 'hp', 220, 0.7, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] *= Math.exp(-t * 7.5) * smooth(0.004, 0.03, t) * (1 - smooth(0.6, 0.85, t)); }
        [[0.011, 0.5], [0.019, 0.4], [0.031, 0.36], [0.046, 0.25], [0.067, 0.2]].forEach(function (e, k) { var p = Math.round((e[0] + c * 0.0023 * (k + 1)) * sr); x[p] += e[1] * 0.8; x[p + 1] += e[1] * 0.4; });
        var s = 0; for (i = 0; i < n; i++) s += x[i] * x[i];
        s = 0.7 / Math.sqrt(s); for (i = 0; i < n; i++) d[i] = x[i] * s;
      }
      bytes += n * 8;
      revA = ctx.createConvolver(); revA.normalize = false; revA.buffer = b; wetA.connect(revA); revA.connect(amb);
      revS = ctx.createConvolver(); revS.normalize = false; revS.buffer = b; wetS.connect(revS); revS.connect(sfx);
    }

    /* ---- buffers, rendered in slices */
    function start(name) { var q = R[name], seed = recipeRng; for (var i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0; return { name: name, sr: q[0], it: q[1](q[0], rng(seed)) }; }
    function store(j, v) {
      var chs = Array.isArray(v) ? v : [v], b = ctx.createBuffer(chs.length, chs[0].length, j.sr);
      for (var c = 0; c < chs.length; c++) b.getChannelData(c).set(chs[c]);
      bytes += chs.length * chs[0].length * 4; bufs[j.name] = b;
    }
    function buf(name) {                                 // now, whatever it takes (a few ms for the short ones)
      if (bufs[name]) return bufs[name];
      var j = job && job.name === name ? job : start(name), s; job = job === j ? null : job;
      do { s = j.it.next(); } while (!s.done);
      store(j, s.value); return bufs[name];
    }
    function want(name) {                                // when there is time
      if (bufs[name]) return true;
      if (!(job && job.name === name) && queue.indexOf(name) < 0) queue.push(name);
      return false;
    }
    function slice(ms) {
      var t0 = Date.now(), s;
      do {
        if (!job) { while (queue.length && bufs[queue[0]]) queue.shift(); if (!queue.length) return false; job = start(queue.shift()); }
        s = job.it.next(); if (s.done) { store(job, s.value); job = null; }
      } while (Date.now() - t0 < ms);
      return !!job || queue.length > 0;
    }

    /* ---- one voice */
    function voice(name, t, o) {
      var isAmb = !!o.amb;
      if (isAmb ? ambN >= 26 : sfxN >= 48) return null;
      var b = buf(name), s = ctx.createBufferSource(), g = gain(num(o.g, 1)), nodes = [s, g], head = s;
      s.buffer = b; s.playbackRate.value = o.rate || 1;
      if (o.lp) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; s.connect(f); head = f; nodes.push(f); }
      head.connect(g);
      var out = g;
      if ((o.pan || o.panner) && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = clamp(o.pan || 0, -1, 1); g.connect(out); nodes.push(out); }
      if (o.dry !== 0) out.connect(isAmb ? amb : sfx);
      if (o.wet) { reverb(); var w = gain(o.wet, isAmb ? wetA : wetS); out.connect(w); nodes.push(w); }
      if (o.loop) s.loop = true;
      if (isAmb) ambN++; else sfxN++;
      s.onended = function () {
        s.onended = null; if (isAmb) ambN--; else sfxN--;
        for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
      };
      t = Math.max(t, ctx.currentTime);
      s.start(t, o.offset || 0);
      if (o.stop) s.stop(t + o.stop);
      return { s: s, g: g, f: nodes[2] && o.lp ? nodes[2] : null, p: out !== g ? out : null, t: t };
    }

    /* ---- one-shots */
    var SCALE = [0, 2, 5, 7, 9];                          // hò xự xang xê cống
    function deg(d) { return SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5); }
    function pluck(semi, t, g, o) {                      // semi above D4
      var f = 293.66 * st(semi), n = f < 380 ? 'tr1' : f < 560 ? 'tr2' : 'tr3', base = { tr1: 293.66, tr2: 440, tr3: 659.26 }[n];
      var v = voice(n, t, { g: g, rate: f / base, pan: o.pan, wet: 0.22 * g });
      return v && (v.rate = f / base, v);
    }
    // four original shapes [degree, beats, kind]; r = quick run, b = bend up to pitch, v = vibrato, k = đàn bầu
    var SHAPES = [
      [[3, 0, 'r'], [4, 0.5, 'r'], [5, 1, 'r'], [7, 1.5, 'r'], [8, 2.2, 'v'], [5, 4.6, ''], [10, 5.8, 'v']],
      [[8, 0, ''], [7, 1.1, ''], [8, 1.7, 'r'], [9, 2.2, 'b'], [5, 4.4, ''], [10, 5.4, 'k']],
      [[5, 0, 'r'], [6, 0.45, 'r'], [7, 0.9, 'r'], [8, 1.35, 'r'], [9, 1.8, 'r'], [10, 2.25, 'v'], [8, 4.6, ''], [13, 5.6, '']],
      [[5, 0, ''], [8, 0, ''], [9, 1.4, 'b'], [8, 2.8, ''], [6, 3.5, 'r'], [7, 4.0, 'r'], [10, 4.5, 'k']],
      [[10, 0, 'r'], [9, 0.5, 'r'], [8, 1.0, 'r'], [7, 1.5, ''], [8, 2.9, 'b'], [10, 4.6, 'v'], [5, 4.6, '']]
    ];
    var play = {
      gach: function (t, o) {
        var s = 0.98 + r() * 0.08, q = 0.135 * s, i;
        voice('xet1', t, { g: 0.17 * o.g, rate: o.p * (0.94 + r() * 0.12), pan: o.pan - 0.12, wet: 0.03 });
        [[1.75, 'gach1', 1], [2.75, 'gach2', 0.7], [3.25, 'gach2', 0.9], [4.25, 'xet2', 0.62], [5.5, 'gach1', 0.95], [6.0, 'gach1', 0.5]].forEach(function (e, k) {
          if (k === 5 && r() < 0.4) return;
          voice(e[1], t + e[0] * q + r() * 0.008, { g: 0.24 * e[2] * o.g, rate: o.p * (0.95 + r() * 0.1), pan: o.pan + 0.1, wet: 0.05 });
        });
      },
      roi: function (t, o) {                              // the impact lands exactly `fall` seconds after the call
        // street.js calls at the moment of impact, so without `fall` there is only the thud
        var fall = clamp(num(o.fall, 0), 0, 2.5);
        if (fall >= 0.12) whoosh(t, fall, o);
        voice('thud', t + fall, { g: 0.31 * o.g, rate: o.p * (0.97 + r() * 0.06), pan: o.pan, wet: 0.035 });
      },
      xong: function (t, o) {
        var k; do { k = Math.floor(r() * SHAPES.length); } while (k === lastXong); lastXong = k;
        var root = [-7, -5, -5, -3, -2][Math.floor(r() * 5)], beat = 0.128 + r() * 0.02;
        SHAPES[k].forEach(function (n, i) {
          var at = t + n[1] * beat + r() * 0.012, semi = deg(n[0]) + root, vel = (n[2] === 'r' ? 0.125 : 0.215) * (0.88 + r() * 0.24) * o.g, rr = o.p, v, p;
          if (n[2] === 'k') {                             // slide in from below and sway
            rr *= 293.66 * st(semi - 12) / 440;
            v = voice('bau', at, { g: 0.15 * o.g, rate: rr * st(-2), pan: o.pan, wet: 0.06 }); if (!v) return;
            p = v.s.playbackRate; p.setValueAtTime(rr * st(-2), v.t); p.linearRampToValueAtTime(rr, v.t + 0.13); sway(p, rr, v.t + 0.3, 7, 0.35);
            return;
          }
          v = pluck(semi, at, vel, { pan: clamp(o.pan + (i % 2 ? 0.16 : -0.12), -1, 1) }); if (!v) return;
          p = v.s.playbackRate; rr = v.rate * o.p; p.value = rr;
          if (n[2] === 'b') { p.setValueAtTime(rr * st(-1.9), v.t); p.setValueAtTime(rr * st(-1.9), v.t + 0.05); p.linearRampToValueAtTime(rr, v.t + 0.17); sway(p, rr, v.t + 0.3, 5, 0.18); }
          if (n[2] === 'v') { p.setValueAtTime(rr, v.t); sway(p, rr, v.t + 0.16, 7, 0.26); }
        });
      },
      loa: function (t, o) { voice('loa', t, { g: 0.24 * o.g, rate: o.p, pan: o.pan, wet: 0.05 }); },
      vu: function (t, o) { whoosh(t, clamp(num(o.fall, 0.5), 0.12, 2.5), o); },   // the whoosh alone
      chuong: function (t, o) { voice('chuong', t, { g: 0.1 * o.g, rate: o.p * (0.99 + r() * 0.02), pan: o.pan, wet: 0.02 }); },
      coi: function (t, o) {
        var p = o.p * (0.97 + r() * 0.06);
        voice('tin', t, { g: 0.13 * o.g, rate: p, pan: o.pan, wet: 0.03 }); voice('tin', t + 0.165, { g: 0.15 * o.g, rate: p, pan: o.pan, wet: 0.03 });
      },
      go: function (t, o) {
        if (t - lastGo < 0.028) return; lastGo = t;
        voice('go', t, { g: 0.13 * (0.8 + r() * 0.2) * o.g, rate: o.p * (0.94 + r() * 0.12), pan: o.pan });
      },
      chon: function (t, o) { voice('chon', t, { g: 0.15 * o.g, rate: o.p, pan: o.pan }); },
      den: function (t, o) { voice('den', t, { g: 0.26 * o.g, rate: o.p, pan: o.pan, wet: 0.05 }); },
      den_len: function (t, o) { voice('den_len', t, { g: 0.17 * o.g, rate: o.p, pan: o.pan, wet: 0.03 }); },
      chim: function (t, o) { chirps(t, 0.085 * o.g, o.pan, o.p, false); },
      loa_nen: function (t, o) { if (o.on === false) bedOff(t); else bedOn(t, o); }
    };
    function whoosh(t, fall, o) {                        // ends exactly at t + fall; short falls use only the last part, never a hiss
      var len = Math.min(fall, 0.9), rate = Math.min(1.35, 0.6 / len), v = voice('vu', t + fall - len, { g: 0, rate: rate, pan: o.pan, offset: Math.max(0, 0.6 - len * rate) }); if (!v) return;
      v.g.gain.setValueAtTime(0, v.t); v.g.gain.linearRampToValueAtTime(0.2 * o.g, v.t + len * 0.45);
    }
    function sway(p, rate, t, n, depth) {
      for (var i = 0; i < n; i++) p.linearRampToValueAtTime(rate * st((i % 2 ? -0.4 : 1) * depth * (1 - i / n)), t + i * 0.085);
      p.linearRampToValueAtTime(rate, t + n * 0.085);
    }
    function bedOn(t, o) {
      if (bed) return;
      var v = voice('loa_nen', t, { g: 0, loop: true, pan: o.pan, stop: 90 }); if (!v) return;
      v.g.gain.setValueAtTime(0, v.t); v.g.gain.linearRampToValueAtTime(0.13 * o.g, v.t + 0.2); bed = v;
      var old = v.s.onended; v.s.onended = function () { if (bed === v) bed = null; old(); };
    }
    function bedOff(t) {
      if (!bed) return; var v = bed; bed = null; t = Math.max(t, v.t + 0.21);
      v.g.gain.setTargetAtTime(0, t, 0.09); v.s.stop(t + 0.7);
    }

    /* ---- things that happen in the street */
    function chirps(t, g, pan, p, isAmb) {
      var n = 2 + Math.floor(r() * 4), base = p * (0.92 + r() * 0.14), k = 1 + Math.floor(r() * 4);
      for (var i = 0; i < n; i++) {
        voice('se' + (r() < 0.65 ? k : 1 + Math.floor(r() * 4)), t, { g: g * (0.6 + 0.4 * r()), rate: base * (0.97 + r() * 0.06), pan: pan, wet: g * 0.6, amb: isAmb, lp: isAmb ? 5200 : 0 });
        t += 0.13 + r() * 0.24;
      }
    }
    function bike(t, near) {
      var v = 6 + r() * 6, d = near ? 6 + r() * 4 : 11 + r() * 18, dir = r() < 0.5 ? -1 : 1, half = 3.2 + r() * 1.6, n = 22, i;
      var name = ['may1', 'may1', 'may2', 'may2', 'may3'][Math.floor(r() * 5)]; if (!want(name)) return;
      var rate = 0.86 + r() * 0.4, G = (near ? 0.48 : 0.56) * (0.36 + 0.64 * late()) * (0.75 + r() * 0.4) * (name === 'may3' ? 0.85 : 1), shift = r() < 0.35 ? 0.12 : 0;
      var o = voice(name, t, { amb: true, g: 0, rate: rate, lp: 900, panner: true, loop: true, offset: r() * 2, stop: half * 2 + 0.05, wet: 0.16 }); if (!o) return;
      o.g.gain.setValueAtTime(0, o.t);
      for (i = 0; i <= n; i++) {
        var u = i / n * 2 - 1, tt = u * half, x = v * tt, q = Math.sqrt(x * x + d * d), at = o.t + (tt + half) + 0.001;
        var dop = 1 / (1 + (x * v / q) / 343 * 1.25), edge = Math.pow(Math.cos(u * Math.PI / 2), 0.8);
        var rev = 1 + shift * smooth(0.05, 0.25, u) * (1 - 0.6 * smooth(0.3, 0.8, u));
        var gg = G * Math.pow(5 / q, 0.95) * edge, cut = clamp(5200 * 7 / q, 420, 4200), pan = dir * x / q * 0.8;
        if (i) { o.g.gain.linearRampToValueAtTime(i === n ? 0 : gg, at); o.f.frequency.linearRampToValueAtTime(cut, at); o.s.playbackRate.linearRampToValueAtTime(rate * dop * rev, at); if (o.p) o.p.pan.linearRampToValueAtTime(pan, at); }
        else { o.f.frequency.setValueAtTime(cut, o.t); o.s.playbackRate.setValueAtTime(rate * dop, o.t); if (o.p) o.p.pan.setValueAtTime(pan, o.t); }
      }
      if (near && r() < 0.12) hornFar(t + half * 0.6, 1.25);
    }
    function late() { return 1 - 0.55 * Math.max(smooth(20.5, 23, env.hour), 1 - smooth(4, 6, env.hour)); }   // people are asleep
    function hornFar(t, k) {
      var n = r() < 0.6 ? 2 : r() < 0.7 ? 1 : 3, p = 0.82 + r() * 0.36, pan = r() * 1.6 - 0.8, g = (0.022 + 0.026 * r()) * (k || 1) * late(), lp = 900 + r() * 1100;
      for (var i = 0; i < n; i++) voice('tin', t + i * (0.16 + r() * 0.03), { amb: true, g: g, rate: p, pan: pan, wet: 1.0, lp: lp });
    }
    function glasses(t) {
      var n = 1 + Math.floor(r() * 4), pan = r() * 1.2 - 0.6, g = (0.034 + 0.034 * r()) * late();
      for (var i = 0; i < n; i++) { voice(r() < 0.5 ? 'ly1' : 'ly2', t, { amb: true, g: g * (0.5 + 0.5 * r()), rate: 0.94 + r() * 0.14, pan: pan, wet: 0.6 }); t += 0.07 + r() * r() * 0.5; }
    }
    function thunder(t) {
      if (!want('sam')) return;
      var near = r();
      voice('sam', t, { amb: true, g: (0.1 + 0.12 * near) * smooth(0.45, 1, env.rain), rate: 0.5 + 0.25 * r(), pan: r() * 1.2 - 0.6, lp: 350 + 900 * near });
    }
    function train(t) {
      if (!want('coitau') | !want('ray')) return;
      var pan = r() < 0.5 ? -0.5 : 0.5, g = 0.013 + 0.008 * r(), i, n = 13;
      voice('coitau', t, { amb: true, g: g, rate: 0.97, pan: pan, wet: 0.9, lp: 900 });
      voice('coitau', t + 3.1, { amb: true, g: g * 0.75, rate: 0.965, pan: pan, wet: 0.9, lp: 800 });
      for (i = 0; i < n; i++) voice('ray', t + 4.6 + i * 0.92, { amb: true, g: 0.03 * Math.sin(Math.PI * (i + 0.7) / (n + 0.4)), rate: 0.95, pan: pan * (1 - 1.6 * i / n), wet: 0.5, lp: 650 });
    }
    function vendor(t, h) {
      var pan = r() * 1.2 - 0.6, i, k, p;
      if (h >= 19.5 || h < 3) {                           // xúc xắc
        if (!want('xucxac')) return;
        for (k = 0; k < 2; k++) for (i = 0; i < 5; i++) voice('xucxac', t + k * 1.75 + i * 0.185 + (i > 2 ? 0.1 : 0) + r() * 0.01, { amb: true, g: 0.024 * (i === 0 || i === 3 ? 1 : 0.65) * (k ? 0.75 : 1), rate: 0.9 + r() * 0.08, pan: pan + k * 0.15, wet: 0.6, lp: 2700 });
      } else if (h >= 12.5) {                             // kem: tò te
        if (!want('tote')) return; p = 0.95 + r() * 0.1;
        for (k = 0; k < 2; k++) voice('tote', t + k * 1.5, { amb: true, g: 0.017 * (k ? 0.75 : 1), rate: p, pan: pan + k * 0.15, wet: 0.7, lp: 1500 });
      } else if (want('chuong')) voice('chuong', t, { amb: true, g: 0.032, rate: 0.97, pan: pan, wet: 0.7, lp: 2600 });
    }
    function gecko(t) {
      if (!want('thach')) return;
      var n = 5 + Math.floor(r() * 3), pan = r() * 1.4 - 0.7;
      for (var i = 0; i < n; i++) { voice('thach', t, { amb: true, g: 0.03 * (0.5 + 0.5 * Math.sin(Math.PI * (i + 1) / (n + 1))), rate: 0.95 + r() * 0.05, pan: pan, wet: 0.4, lp: 3500 }); t += 0.17 - i * 0.006; }
    }

    /* ---- persistent loops: [level at 1, lowpass] ; started when first audible, stopped when silent */
    function loop(name, level, cut, tc, src, rate) {      // src: another recipe's buffer at another speed
      var L = loops[name], now = ctx.currentTime;
      if (level < 0.0008) level = 0;
      if (!L) {
        src = src || name; if (!level || !want(src)) return;
        var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, amb);
        s.buffer = bufs[src]; s.loop = true; s.playbackRate.value = rate || 1; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = cut; s.connect(f); f.connect(g);
        s.start(now, r() * bufs[src].duration); g.gain.setValueAtTime(0, now); L = loops[name] = { s: s, f: f, g: g, v: 0, c: cut, off: 0 };
      }
      if (Math.abs(level - L.v) > 0.01 * Math.max(level, L.v) + 1e-5) { L.g.gain.setTargetAtTime(level, now, tc || 0.8); L.v = level; }
      if (Math.abs(cut - L.c) > 0.02 * L.c) { L.f.frequency.setTargetAtTime(cut, now, tc || 0.8); L.c = cut; }
      if (level) L.off = 0; else if (!L.off) L.off = now + 8 * (tc || 0.8);
      else if (now > L.off) { delete loops[name]; L.s.onended = function () { try { L.s.disconnect(); L.f.disconnect(); L.g.disconnect(); } catch (e) {} }; L.s.stop(now + 0.02); }
    }

    function pump() {
      var now = ctx.currentTime, dt = lastPump < 0 ? 0.2 : Math.min(0.6, now - lastPump); if (lastPump >= 0 && dt <= 0) return; lastPump = now;
      var h = env.hour, rain = env.rain, sp = env.speed, dry = 1 - 0.75 * smooth(0.1, 0.7, rain), tr = curve(H.traffic, h);
      if (now > breathAt) { breath = 0.7 + 0.6 * r(); breath2 = 0.7 + 0.6 * r(); breathAt = now + 3 + 5 * r(); }
      var city = (0.045 + 0.155 * tr) * 0.72 * (1 - 0.3 * rain), far = 480 + 1100 * tr + 500 * sp;
      loop('pho', city * breath, far, 1.6); loop('pho2', city * breath2, far * 0.85, 1.6, 'pho', 0.81);   // two speeds: no audible repeat
      var summer = env.month >= 5 && env.month <= 8 ? 1 : env.month === 9 || env.month === 4 ? 0.2 : 0;
      loop('ve', 0.042 * summer * curve(H.ve, h) * dry * dry, 5000, 2);
      loop('de', 0.028 * Math.max(curve(H.de, h), 0) * dry * (env.month >= 3 && env.month <= 11 ? 1 : 0.55), 4600, 2);
      loop('mua', 0.21 * Math.pow(rain, 1.3) * (0.82 + 0.18 * breath), 1300 + 2700 * rain, 1.1);
      var dr = 0.052 * smooth(0.02, 0.3, rain) * (1 - 0.45 * smooth(0.5, 1, rain));
      loop('giot', dr, 3200, 0.9); loop('giot2', dr, 2600, 0.9, 'giot', 0.77);
      loop('gio', 0.13 * sp * sp, 500 + 1300 * sp, 0.18);      // air past the ears while gliding
      if (dt > 0) {
        var at = now + 0.05, hit = function (rate, key, gap) {
          if (r() >= 1 - Math.exp(-rate * dt) || (key && now < (rest[key] || 0))) return false;
          if (key) rest[key] = now + gap; return true;
        };
        if (hit(curve(H.bikes, h) * (1 - 0.35 * rain))) bike(at + r() * dt, r() < 0.4);
        if (hit(curve(H.horns, h))) hornFar(at + r() * dt);
        if (hit(curve(H.birds, h) * dry * dry)) chirps(at + r() * dt, 0.012 + 0.02 * r(), r() * 1.7 - 0.85, 1, true);
        if (hit(curve(H.glass, h) * dry)) glasses(at + r() * dt);
        if (hit(curve(H.vendor, h) * dry, 'vendor', 35)) vendor(at, h);
        if (hit(curve(H.gecko, h), 'gecko', 40)) gecko(at);
        if (hit(curve(H.train, h) * (1 - 0.6 * rain), 'train', 200)) train(at);
        if (rain > 0.5 && hit(0.05 * smooth(0.5, 1, rain), 'sam', 11)) thunder(at);
      }
      // a wall clock somewhere inside: comes and goes, never constant
      var ck = curve(H.clock, h) * (1 - smooth(0, 0.3, rain));
      if (ck > 0.3) {
        if (now > clockNext) { clockUntil = now + 14 + 12 * r(); clockNext = clockUntil + 25 + 45 * r(); clockAt = now + 0.1; self._c0 = now; }
        while (clockAt < now + 0.45 && clockAt < clockUntil) {
          var k = Math.sin(Math.PI * clamp((clockAt - self._c0) / (clockUntil - self._c0), 0, 1)), odd = Math.round(clockAt - self._c0) % 2;
          voice('go', clockAt, { amb: true, g: 0.011 * ck * k, rate: odd ? 0.62 : 0.7, pan: 0.35, wet: 0.25, lp: 1500 }); clockAt += 1;
        }
      }
    }

    /* ---- public */
    self.set = function (o) {
      if (!o) return;
      env.night = clamp(num(o.night, env.night), 0, 1); env.rain = clamp(num(o.rain, env.rain), 0, 1); env.speed = clamp(num(o.speed, env.speed), 0, 1);
      env.hour = ((num(o.hour, env.hour) % 24) + 24) % 24; env.month = num(o.month, env.month);
      var hu = clamp(num(o.hush, env.hush), 0, 1);
      if (hu !== env.hush) { env.hush = hu; amb.gain.setTargetAtTime(1 - 0.75 * hu, ctx.currentTime, 0.3); }
    };
    self.play = function (name, o) {
      var fn = Object.prototype.hasOwnProperty.call(play, name) && play[name]; if (!fn) return;
      o = o || {};
      fn(num(o.at, ctx.currentTime), { pan: clamp(num(o.pan, 0), -1, 1), g: clamp(num(o.gain, 1), 0, 2), p: clamp(num(o.pitch, 1), 0.25, 4), fall: o.fall, on: o.on });
    };
    self.duck = function (ms) {
      var t = ctx.currentTime, p = duckG.gain; p.cancelScheduledValues(t);
      if (ms > 0) { p.setTargetAtTime(0.3, t, 0.12); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3);
    };
    self.mute = function (b, now) { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); };
    self.warm = function () { WARM.forEach(want); };
    self.pump = pump; self.slice = slice; self.buf = buf; self.reverb = reverb;
    self.event = function (n, t) { var E = { bike: function () { bike(t, true); }, horn: function () { hornFar(t); }, glass: function () { glasses(t); }, thunder: function () { env.rain = Math.max(env.rain, 0.8); thunder(t); }, train: function () { train(t); }, vendor: function () { vendor(t, env.hour); }, gecko: function () { gecko(t); }, birds: function () { chirps(t, 0.015, 0.3, 1, true); } }; if (E[n]) E[n](); };
    self.stats = function () { return { bytes: bytes, sfx: sfxN, amb: ambN, loops: Object.keys(loops), buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), reduction: lim.reduction }; };
    self.names = Object.keys(play);
  }
  R.gio = [LOW, function* (sr, r) {                      // air rushing past
    var N = Math.round(3.7 * sr), x = yield* noises(N, r); yield* bqs(x, 'bp', 480, 0.6, sr); yield* bqs(x, 'lp', 1500, 0.6, sr);
    for (var i = 0; i < N; i++) x[i] *= 0.92 + 0.08 * Math.sin(TAU * 2 * i / N);
    return yield* doneLoop([x], sr);
  }];

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility */
  var AC = root.AudioContext || root.webkitAudioContext, ctx = null, eng = null, dead = false, muted = false, wanted = false;
  var timer = 0, warmTimer = 0, last = null, waiting = [], sleepTimer = 0, started = false;
  function safe(fn) { try { return fn(); } catch (e) { if (root.console && Pho.Sound && Pho.Sound.debug) console.warn('Pho.Sound', e); } }
  function hidden() { return typeof document !== 'undefined' && document.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }

  function resume() {                                    // also from iOS 'interrupted' (call, Siri, dictation)
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {}   // refused: the next touch tries again
  }
  function onState() {
    if (!ctx) return;
    if (ctx.state === 'running') {
      started = true;
      if (hidden() || muted) return;
      startTimers();
      var now = clock(), w = waiting; waiting = [];
      w.forEach(function (q) { if (now - q[2] < 450) safe(function () { eng.play(q[0], q[1]); }); });
    } else {
      stopTimers();
      if (ctx.state === 'suspended' && started && wanted && !muted && !hidden()) resume();   // a call ended: try at once, else the next touch does it
    }
  }
  var seenT = -1, stuck = 0;
  function tick() {
    if (ctx.state !== 'running') return;
    if (ctx.currentTime === seenT) {                     // iOS can say 'running' with a frozen clock after coming back
      if (++stuck === 10) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); }
      return;
    }
    stuck = 0; seenT = ctx.currentTime; safe(eng.pump);
  }
  function startTimers() {
    if (!timer) { timer = setInterval(tick, 200); tick(); }
    if (!warmTimer) warmTimer = setTimeout(warmStep, 30);
  }
  function stopTimers() { clearInterval(timer); timer = 0; clearTimeout(warmTimer); warmTimer = 0; }
  function warmStep() { safe(function () { eng.slice(4); }); warmTimer = setTimeout(warmStep, eng.stats().pending ? 24 : 400); }
  function onVis() {
    if (!ctx || !wanted) return;
    if (hidden()) { stopTimers(); safe(function () { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); }); }
    else if (!muted) resume();
  }
  function onGesture() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }

  function unlock() {
    if (dead) return false;
    wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; }
      try {
        // 'ambient' mixes with the user's own music and obeys the silent switch
        if (root.navigator && navigator.audioSession && navigator.audioSession.type === 'auto') safe(function () { navigator.audioSession.type = 'ambient'; });
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
        eng = new Engine(ctx); eng.warm(); eng.mute(muted, true); if (last) eng.set(last);
      } catch (e) { dead = true; if (ctx && ctx.close) safe(function () { ctx.close(); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVis);
        root.addEventListener('pageshow', onVis);
        ['touchend', 'click', 'keydown'].forEach(function (n) { document.addEventListener(n, onGesture, { capture: true, passive: true }); });
      }
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });  // old iOS wants a real start()
    }
    if (muted) safe(function () { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); });
    else { resume(); onState(); }
    return true;
  }

  Pho.Sound = {
    unlock: unlock,
    setMuted: function (b) {
      muted = !!b; if (!eng) return;
      clearTimeout(sleepTimer);
      safe(function () { eng.mute(muted); });
      if (muted) { waiting = []; sleepTimer = setTimeout(function () { if (muted && ctx) { stopTimers(); safe(function () { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); }); } }, 400); }
      else if (wanted) { resume(); onState(); }
    },
    isMuted: function () { return muted; },
    ambience: function (o) {
      if (!o) return;
      if (eng) safe(function () { eng.set(o); }); else { last = last || {}; for (var k in o) last[k] = o[k]; }
    },
    play: function (name, o) {
      if (!eng) return;
      if (name === 'loa_nen_stop') { name = 'loa_nen'; o = { on: false }; }
      if (name === 'loa_nen' && o && o.on === false) { waiting = waiting.filter(function (q) { return q[0] !== name; }); safe(function () { eng.play(name, o); }); return; }
      if (muted || hidden()) return;
      if (ctx.state !== 'running') { waiting.push([name, o, clock()]); if (waiting.length > 4) waiting.shift(); return; }   // still waking up
      safe(function () { eng.play(name, o); });
    },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 0)); }); },
    stats: function () { return eng ? Object.assign({ state: ctx.state, muted: muted }, eng.stats()) : { state: dead ? 'unavailable' : 'locked', muted: muted }; },
    debug: false,
    _Engine: Engine, _event: function (n) { if (eng && ctx.state === 'running') safe(function () { eng.event(n, ctx.currentTime + 0.02); }); }, _recipes: R
  };
})(typeof window !== 'undefined' ? window : this);
