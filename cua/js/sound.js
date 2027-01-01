/* Cưa bill – Cua.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), played with a few nodes each.
 *   Cua.Sound.unlock()                      inside a tap / click / key handler, as often as you like
 *   Cua.Sound.setMuted(b) .isMuted()
 *   Cua.Sound.play(name [, {gain, pitch, pan, n}])     names: Cua.Sound.names. 'chon' climbs by itself with every person; n (0..11) sets the step;
 *                                           bo, page, tick, drop and 6 s of silence start it again from the bottom. The act names of friends.js work too (chupanh, nhantien …)
 *   Cua.Sound.drop(kind [, {gain, pitch, pan}])        a thing lands on the steel table; kind from C.MON, unknown = 'khac'. Forty at once are thinned out by themselves
 *   Cua.Sound.ambience({hour 0..24, level 0..1 [, rain 0..1]})   the pavement; merrier with level
 *   Cua.Sound.music(b)  .duck(ms = 1500; 0 = back now)  .prepare(name or kind) renders ahead of time (after unlock)
 * The last node is a soft clipper that cannot exceed -9.3 dBFS. Buffers stay under 10 MB (least recently used ones go). No exception leaves this file.
 * Engine shared with ../tet/js/sound.js. */
(function (root) {
  'use strict';
  var Cua = root.Cua = root.Cua || {};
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
  // a crowd of blurred voices: buzzing sources through two moving vowels. Never a word.
  var VOW = [[700, 1150], [480, 1650], [420, 820], [560, 950], [330, 2000], [620, 1350]];
  function* babble(chs, sr, r, n, o) {
    var N = chs[0].length, v, i, c;
    for (v = 0; v < n; v++) {
      var x = new Float32Array(N), f0 = v % 2 ? 190 + 70 * r() : 105 + 40 * r(), t = r() * 0.6 * sr, pan = n > 1 ? r() : 0.5, amp = 0.5 + 0.5 * r();
      while (t < N) {
        var phrase = 2 + Math.floor(r() * 7);
        for (var s = 0; s < phrase && t < N; s++) {
          var len = Math.round((o.hold ? 0.9 + r() : 0.1 + 0.17 * r()) * sr), vw = VOW[o.hold ? 2 + (v & 1) : Math.floor(r() * 6)], a = bqInit('bp', vw[0], 5, sr), b = bqInit('bp', vw[1], 7, sr);
          var y = new Float32Array(len), z, ph = r(), p0 = f0 * (0.9 + 0.3 * r()), p1 = f0 * (0.85 + 0.35 * r());
          for (i = 0; i < len; i++) { ph += (p0 + (p1 - p0) * i / len) * (1 + 0.012 * sin(i / sr * 32)) / sr; if (ph >= 1) ph -= 1; y[i] = (1 - 2 * ph) * pow(sin(PI * i / len), 0.7); }
          z = new Float32Array(y); bqRun(y, a, 0, len, true); bqRun(z, b, 0, len, true); mix(y, z, 0.5);
          if (o.once) mix(x, y, 0.7 + 0.5 * r(), t); else mixLoop(x, y, 0.7 + 0.5 * r(), t);
          t += len * (0.8 + 0.3 * r());
        }
        t += (o.hold ? 9 : 0.25 + 1.3 * r()) * sr;
      }
      for (c = 0; c < chs.length; c++) mix(chs[c], x, amp * (chs.length < 2 ? 1 : c ? pan : 1 - pan));
      yield;
    }
  }

  /* ------------------------------------------------------------------ recipes: name: [sampleRate, function*(sr, r)]; `yield` = a good moment to give the frame back */
  var S = 32000, B = 24000, LOW = 22050, R = {};
  /* ---- the band: nylon guitar, bass, beer crate, melodica, somebody whistling */
  function nylon(f, len) {
    return function* (sr, r) {
      var x = buf0(len, sr), n, m = Math.min(22, Math.floor(6500 / f));
      for (n = 1; n <= m; n++) {
        var fn = f * n * Math.sqrt(1 + 0.00006 * n * n), a = Math.abs(sin(n * PI * 0.23)) / pow(n, 1.35) * (1 + 0.5 * exp(-pow((fn - 210) / 90, 2)) + 0.35 * exp(-pow((fn - 420) / 130, 2))), d = len * 1.7 / (1 + 0.34 * n + 0.012 * n * n);
        mode(x, sr, 0, fn, a, d, 0, 0.0022); mode(x, sr, 0, fn * 1.0006, a * 0.3, d * 1.2, 0.8, 0.003); if (n % 5 === 0) yield;
      }
      mix(x, burst(r, sr, 0.02, 0.0015, 'bp', 1500, 0.7, 3), 0.1); mode(x, sr, 0, 108, 0.14, 0.14, 0, 0.003); mode(x, sr, 0, 222, 0.12, 0.1, 1, 0.003);     // fingertip, box
      return done(x, sr, 0.001, 0.3);
    };
  }
  R.gt1 = [B, nylon(130.81, 1.9)]; R.gt2 = [B, nylon(220, 1.8)]; R.gt3 = [B, nylon(392, 1.5)];
  R.tram = [LOW, function* (sr, r) {                      // fat round bass; its 2nd-5th partials carry it on a phone
    var x = buf0(1.5, sr), a = [1, 0.85, 0.5, 0.34, 0.2, 0.1, 0.06, 0.03]; for (var n = 0; n < 8; n++) mode(x, sr, 0, 82.41 * (n + 1) * (1 + 0.0001 * n * n), a[n], 2.3 / (1 + 0.42 * n), 0, 0.005);
    yield; mix(x, burst(r, sr, 0.03, 0.002, 'bp', 700, 0.7, 3), 0.16); return done(x, sr, 0.002, 0.4);
  }];
  R.thung = [LOW, function* (sr, r) {                     // palm on the bottom of a beer crate
    var x = buf0(0.36, sr); tone(x, sr, 0, 0.3, function (t) { return 88 + 60 * exp(-45 * t); }, dec(0.24)); modes(x, sr, 0, 205, [[1, 0.55, 0.13, 0.002], [1.83, 0.42, 0.08, 0.002], [3.1, 0.2, 0.045]], 1); mix(x, burst(r, sr, 0.03, 0.001, 'bp', 620, 0.8, 3), 0.6); return done(x, sr, 0.001, 0.08);
  }];
  R.quet = [S, function* (sr, r) {                        // a little broom on the ribs of the crate
    var x = hiss(r, sr, 0.24, 'bp', 2900, 0.6, function (t) { return smooth(0, 0.012, t) * exp(-17 * t) * (0.72 + 0.28 * sin(TAU * 62 * t)); }); modes(x, sr, 0.004, 340, [[1, 0.12, 0.06, 0.002], [2.1, 0.09, 0.04]], 1); return done(x, sr, 0.003, 0.06);
  }];
  R.lac_nap = [S, function* (sr, r) {                     // bottle caps threaded on a wire
    var x = buf0(0.11, sr); for (var i = 0; i < 9; i++) modes(x, sr, 0.004 + 0.035 * r(), 3400 + 2700 * r(), [[1, 0.4 + 0.5 * r(), 0.035], [1.52, 0.3, 0.02]], 1); mix(x, burst(r, sr, 0.05, 0.008, 'bp', 5200, 0.7, 2), 0.5); return done(x, sr, 0.003, 0.03);
  }];
  R.chai = [S, function* (sr, r) {                        // chopstick on a half-full bottle
    var x = buf0(0.8, sr); modes(x, sr, 0, 783.99, [[1, 1, 0.7, 0.0015], [2.74, 0.16, 0.2], [5.1, 0.07, 0.08]], 1); modes(x, sr, 0, 1900, [[1, 0.13, 0.02]], 1); return done(x, sr, 0.001, 0.2);
  }];
  function melodica(f) {
    return function* (sr, r) {
      var N = Math.round(2.3 * sr), x = new Float32Array(N), nz = noise(N, r), m = Math.min(14, Math.floor(6000 / f)), am = [], n, i, ph = 0, w = 0; bq(nz, 'bp', 2300, 0.6, sr); yield;
      for (n = 1; n <= m; n++) am[n] = (n % 2 ? 1 : 0.62) / pow(n, 0.95) / (1 + pow(f * n / 2500, 2.4)) * (1 + 0.5 * exp(-pow((f * n - 1050) / 300, 2)));
      for (i = 0; i < N; i++) {
        var t = i / sr, breath = 1 + 0.085 * smooth(0.3, 0.8, t) * sin(TAU * 4.7 * t), a = smooth(0, 0.045, t) * breath * (0.9 + 0.1 * exp(-5 * t)), v = 0, open = 0.72 + 0.28 * smooth(0, 0.12, t); if (!(i & 63)) w += (r() - 0.5 - w * 0.05) * 0.02;
        ph += TAU * f * (1 - 0.012 * exp(-t * 34) + 0.0012 * (breath - 1) * 10 + 0.0015 * w) / sr; if (ph > TAU) ph -= TAU;
        for (n = 1; n <= m; n++) v += am[n] * (n > 3 ? open * breath : 1) * sin(n * ph + n * n * 0.7); x[i] = a * v + nz[i] * 0.05 * a; if (i % 6000 === 5999) yield;
      }
      return done(x, sr, 0.004, 0.15);
    };
  }
  R.me1 = [B, melodica(392)]; R.me2 = [B, melodica(622.25)];
  R.huyt = [B, function* (sr, r) {                        // the whistler at the next table
    var N = Math.round(2.2 * sr), x = new Float32Array(N), nz = noise(N, r), ph = 0, w = 0; bq(nz, 'bp', 1100, 2.2, sr); yield;
    for (var i = 0; i < N; i++) { var t = i / sr, vb = smooth(0.25, 0.7, t) * sin(TAU * 5.3 * t), a = smooth(0, 0.05, t) * (1 + 0.1 * vb); if (!(i & 63)) w += (r() - 0.5 - w * 0.04) * 0.03; ph += TAU * 1046.5 * (1 + 0.008 * vb + 0.003 * w - 0.04 * exp(-t * 40)) / sr; x[i] = a * (sin(ph) + 0.07 * sin(2 * ph) + 0.02 * sin(3 * ph)) + 0.32 * a * nz[i]; if (i % 12000 === 11999) yield; }
    return done(x, sr, 0.004, 0.2);
  }];

  /* ---- what the table is made of */
  R.ban = [S, function* (sr, r) {                         // the thin folding steel table takes a hit
    var x = buf0(0.55, sr); modes(x, sr, 0, 172, [[1, 0.8, 0.16, 0.0015], [1.87, 0.75, 0.15, 0.001], [2.93, 0.6, 0.2, 0.001], [4.4, 0.35, 0.24], [6.7, 0.2, 0.3], [9.8, 0.1, 0.26], [14.1, 0.05, 0.2]], 1); mix(x, burst(r, sr, 0.022, 0.0007, 'bp', 1000, 0.7, 3), 0.55); return done(x, sr, 0.0008, 0.12);
  }];
  R.dia = [S, function* (sr, r) {                         // melamine-and-china plate: clack, then two little rocks
    var x = buf0(0.55, sr), p = [[1, 1, 0.12], [1.53, 0.7, 0.1], [2.62, 0.55, 0.13], [4.1, 0.25, 0.08]]; modes(x, sr, 0, 905, p, 1); mix(x, burst(r, sr, 0.006, 0.0004, 'bp', 2900, 0.8, 2), 0.6); modes(x, sr, 0.085, 930, p, 0.32); modes(x, sr, 0.142, 950, p, 0.17); modes(x, sr, 0.184, 965, p, 0.08); return done(x, sr, 0.0007, 0.08);
  }];
  R.to = [S, function* (sr, r) {                          // a big bowl
    var x = buf0(0.7, sr); modes(x, sr, 0, 610, [[1, 1, 0.3, 0.001], [1.02, 0.4, 0.26], [2.31, 0.5, 0.2], [3.9, 0.25, 0.12], [5.6, 0.1, 0.07]], 1); mix(x, burst(r, sr, 0.008, 0.0005, 'bp', 2100, 0.8, 2), 0.45); return done(x, sr, 0.0008, 0.15);
  }];
  R.ly = [S, function* (sr, r) { var x = buf0(0.7, sr); modes(x, sr, 0, 1960, [[1, 1, 0.6], [1.008, 0.5, 0.5], [2.32, 0.42, 0.25], [4.1, 0.15, 0.1], [0.4, 0.14, 0.05]], 1); return done(x, sr, 0.0007, 0.15); }];
  R.coc = [S, function* (sr, r) {                         // the thick green recycled bia hơi glass: short, bubbly, a bit dull
    var x = buf0(0.42, sr); modes(x, sr, 0, 1180, [[1, 1, 0.2], [1.013, 0.5, 0.17], [1.9, 0.6, 0.12], [3.05, 0.35, 0.09], [0.47, 0.35, 0.05]], 1); mix(x, burst(r, sr, 0.005, 0.0004, 'bp', 3200, 0.8, 2), 0.35); return done(x, sr, 0.0007, 0.08);
  }];
  R.bot = [S, function* (sr, r) {                         // foam: thousands of tiny bubbles giving up
    var x = hiss(r, sr, 1.35, 'bp', 4300, 0.6, function (t) { return 0.3 * smooth(0, 0.05, t) * exp(-3.1 * t); }); for (var i = 0; i < 300; i++) { var at = 1.3 * pow(r(), 1.6); mode(x, sr, at, 2300 + 4200 * r(), (0.06 + 0.4 * pow(r(), 3)) * exp(-1.9 * at), 0.008 + 0.01 * r(), 0, 0.0008); if (i % 100 === 99) yield; } return done(x, sr, 0.01, 0.2);
  }];
  R.rot = [S, function* (sr, r) {                         // beer runs into the glass; the note climbs as it fills
    var x = noise(Math.round(0.62 * sr), r); sweep(x, sr, function (t) { return 480 + 900 * t; }, 3.2); env(x, sr, function (t) { return hump(-0.02, 0.62, t) * (0.7 + 0.3 * sin(TAU * 17 * t + 3 * sin(TAU * 5 * t))); }); for (var i = 0; i < 9; i++) (function (f, at) { tone(x, sr, at, 0.05, function (t) { return f * (1 + 7 * t); }, function (t) { return 0.35 * hump(0, 0.05, t); }); })(520 + 60 * i + 120 * r(), 0.05 + 0.055 * i); return done(x, sr, 0.01, 0.06);
  }];
  R.lon = [S, function* (sr, r) { var x = buf0(0.3, sr); modes(x, sr, 0, 720, [[1, 0.9, 0.08], [1.7, 0.7, 0.07], [2.9, 0.5, 0.09], [4.6, 0.3, 0.07], [7.1, 0.14, 0.05]], 1); mix(x, burst(r, sr, 0.008, 0.0005, 'bp', 2400, 0.8, 2), 0.5); return done(x, sr, 0.0007, 0.06); }];
  R.psst = [S, function* (sr, r) { var x = buf0(0.6, sr); modes(x, sr, 0, 1700, [[1, 0.8, 0.03], [0.5, 0.7, 0.03]], 1); mix(x, hiss(r, sr, 0.56, 0, function (t) { return 3700 - 1700 * t; }, 0.6, function (t) { return smooth(0, 0.01, t) * exp(-8 * t); }), 1.1, 0.02 * sr); return done(x, sr, 0.0006, 0.1); }];
  R.da = [S, function* (sr, r) {                          // ice: glassy little knocks that slide into place
    var x = buf0(0.62, sr), at = 0; for (var i = 0; i < 7; i++) { modes(x, sr, at, 2050 + 1500 * r(), [[1, 0.9, 0.07], [1.62, 0.5, 0.05], [0.52, 0.4, 0.03]], (i ? 0.75 : 1) * pow(0.84, i) * (0.7 + 0.5 * r())); at += 0.035 + 0.075 * r(); } return done(x, sr, 0.0007, 0.08);
  }];
  R.uc = [S, function* (sr, r) { var x = buf0(0.52, sr); for (var i = 0; i < 4; i++) (function (f, at) { tone(x, sr, at, 0.085, function (t) { return f * (0.8 + 5.5 * t); }, function (t) { return hump(0, 0.085, t) * (1 - 0.12 * i); }, 0.25); })(390 + 38 * i, 0.012 + 0.115 * i); mix(x, hiss(r, sr, 0.5, 'bp', 900, 1, function (t) { return 0.15 * hump(0, 0.5, t); }), 1); return done(x, sr, 0.004, 0.05); }];   // a narrow bottle neck: ực ực
  R.noi = [S, function* (sr, r) {                         // the aluminium pot, full, heavy
    var x = buf0(0.8, sr); modes(x, sr, 0, 158, [[1, 1, 0.22, 0.002], [2.07, 0.8, 0.26, 0.0015], [3.3, 0.7, 0.36], [5.1, 0.45, 0.42], [7.9, 0.2, 0.3], [11.3, 0.08, 0.2]], 1); mix(x, burst(r, sr, 0.045, 0.001, 'bp', 480, 0.7, 3), 0.9); return done(x, sr, 0.001, 0.2);
  }];
  R.bep = [S, function* (sr, r) { var x = buf0(0.62, sr); mix(x, burst(r, sr, 0.006, 0.0004, 'bp', 2600, 1, 2), 1); modes(x, sr, 0, 1500, [[1, 0.6, 0.03], [2.3, 0.4, 0.02]], 1); mix(x, hiss(r, sr, 0.52, 0, function (t) { return 420 + 500 * exp(-9 * t); }, 0.7, function (t) { return smooth(0, 0.05, t) * exp(-5 * t); }), 1.3, 0.06 * sr); return done(x, sr, 0.0006, 0.12); }];   // gas knob: tạch, phụt
  R.xeo = [S, function* (sr, r) {                         // fat on hot iron
    var x = noise(Math.round(2.1 * sr), r), i; yield; var y = new Float32Array(x); bq(x, 'bp', 5200, 0.55, sr); bq(y, 'bp', 2100, 0.7, sr); mix(x, y, 0.5); yield; var g = 1, tg = 1; for (i = 0; i < x.length; i++) { var t = i / sr; if (!(i & 255)) tg = 0.55 + 0.75 * r(); g += (tg - g) * 0.004; x[i] *= g * smooth(0, 0.03, t) * (0.35 * exp(-7 * t) + 0.75 * exp(-1.25 * t)); } yield;
    for (i = 0; i < 80; i++) { var at = 1.8 * pow(r(), 1.3); mix(x, burst(r, sr, 0.002 + 0.005 * r(), 0.0003, 'bp', 1700 + 3800 * r(), 1.1, 2), (0.15 + 1.1 * pow(r(), 4)) * exp(-0.9 * at), at * sr); } return done(x, sr, 0.004, 0.5);
  }];
  R.gion = [S, function* (sr, r) {                        // teeth meet rice paper: one big crack, then crumbs
    var x = buf0(0.42, sr), i, at; for (i = 0; i < 46; i++) { at = i < 16 ? 0.05 * pow(r(), 1.2) : 0.13 + 0.24 * pow(r(), 1.3); mix(x, burst(r, sr, 0.003 + 0.008 * r(), 0.0003, 'bp', 1100 + 3300 * r(), 1.2, 2), (i < 16 ? 0.9 : 0.5) * (0.3 + 0.7 * r() * r()), at * sr); } mix(x, burst(r, sr, 0.05, 0.001, 'bp', 800, 0.9, 2), 0.7); return done(x, sr, 0.0006, 0.05);
  }];
  R.vun = [S, function* (sr, r) { var x = buf0(0.55, sr); for (var i = 0; i < 40; i++) { var at = 0.5 * pow(r(), 1.2); mix(x, burst(r, sr, 0.006 + 0.012 * r(), 0.001, 'bp', 1500 + 1900 * r(), 1.3, 2), (0.25 + 0.75 * r()) * (1 - at), at * sr); } return done(x, sr, 0.001, 0.06); }];   // chips tumble
  R.hat = [S, function* (sr, r) { var x = buf0(0.8, sr); for (var i = 0; i < 95; i++) { var at = 0.72 * pow(r(), 0.9); modes(x, sr, at, 1200 + 1900 * r(), [[1, 0.2 + 0.8 * r() * r(), 0.016 + 0.016 * r()], [2.3, 0.15, 0.01]], 1); if (i % 60 === 59) yield; } mix(x, hiss(r, sr, 0.75, 'bp', 2300, 0.9, function (t) { return hump(0, 0.75, t); }), 0.14); return done(x, sr, 0.003, 0.08); }];
  R.dao = [S, function* (sr, r) { var x = buf0(0.2, sr); modes(x, sr, 0, 265, [[1, 0.9, 0.08, 0.001], [2.2, 0.7, 0.055], [4.3, 0.35, 0.03]], 1); modes(x, sr, 0, 3150, [[1, 0.13, 0.12], [1.61, 0.07, 0.08]], 1); mix(x, burst(r, sr, 0.018, 0.0006, 'bp', 1500, 0.8, 3), 0.9); return done(x, sr, 0.0006, 0.04); }];   // cleaver on the stump
  R.xg = [S, function* (sr, r) { var x = buf0(0.14, sr); modes(x, sr, 0, 1010, [[1, 1, 0.05], [1.83, 0.55, 0.035], [3.2, 0.3, 0.02], [0.49, 0.3, 0.03]], 1); mix(x, burst(r, sr, 0.005, 0.0004, 'bp', 2700, 0.9, 2), 0.35); return done(x, sr, 0.0006, 0.03); }];   // one small bone
  R.vo_oc = [S, function* (sr, r) { var x = buf0(0.6, sr), at = 0; for (var i = 0; i < 12; i++) { modes(x, sr, at, 1350 + 1500 * r(), [[1, 0.9, 0.035], [1.47, 0.6, 0.03], [2.6, 0.3, 0.018]], (0.45 + 0.55 * r()) * (1 - i / 16)); at += 0.012 + 0.06 * r(); } return done(x, sr, 0.0006, 0.06); }];   // shells
  R.rau = [S, function* (sr, r) { var x = hiss(r, sr, 0.52, 0, function (t) { return 2500 + 1300 * sin(TAU * 3 * t); }, 0.8, function (t) { return hump(0, 0.52, t) * (0.5 + 0.5 * pow(sin(TAU * 6.5 * t), 2)); }); for (var i = 0; i < 22; i++) mix(x, burst(r, sr, 0.006, 0.0006, 'bp', 1700 + 2300 * r(), 1.2, 2), 0.5 * r(), 0.46 * r() * sr); return done(x, sr, 0.008, 0.05); }];
  R.xuc = [S, function* (sr, r) { var x = hiss(r, sr, 0.3, 0, function (t) { return 1900 + 3300 * t; }, 2.2, function (t) { return hump(0, 0.3, t); }); modes(x, sr, 0.27, 1750, [[1, 0.4, 0.06], [2.2, 0.2, 0.05]], 1); return done(x, sr, 0.005, 0.03); }];   // rice paddle along the wok
  R.sanh = [S, function* (sr, r) { var x = hiss(r, sr, 0.6, 0, function (t) { return 620 + 520 * sin(TAU * 2.4 * t + 0.5); }, 1.4, function (t) { return hump(0, 0.6, t) * exp(-2 * t); }); for (var i = 0; i < 7; i++) (function (f, at) { tone(x, sr, at, 0.07, function (t) { return f * (1 + 6 * t); }, function (t) { return 0.4 * hump(0, 0.07, t); }, 0.15); })(380 + 420 * r(), 0.05 + 0.45 * r()); return done(x, sr, 0.008, 0.08); }];   // broth
  R.hop = [S, function* (sr, r) { var x = buf0(0.5, sr); modes(x, sr, 0, 190, [[1, 0.8, 0.09, 0.002], [2.1, 0.7, 0.07, 0.0015], [3.7, 0.3, 0.04]], 1); mix(x, burst(r, sr, 0.05, 0.001, 'bp', 720, 0.7, 3), 1); mix(x, hiss(r, sr, 0.2, 0, function (t) { return 900 + 3500 * t; }, 0.8, function (t) { return hump(0, 0.2, t); }), 0.16, 0.17 * sr); mix(x, burst(r, sr, 0.04, 0.001, 'bp', 950, 0.8, 3), 0.7, 0.37 * sr); drive(scale(x, 1 / peak(x)), 2.2); return done(x, sr, 0.001, 0.05); }];   // cardboard box, lid flips back
  R.nhua = [S, function* (sr, r) { var x = buf0(0.2, sr); modes(x, sr, 0, 335, [[1, 0.9, 0.09, 0.0015], [1.9, 0.6, 0.06], [3.4, 0.3, 0.04]], 1); mix(x, burst(r, sr, 0.01, 0.0007, 'bp', 1600, 0.8, 3), 0.4); return done(x, sr, 0.0008, 0.04); }];   // plastic cup
  R.xay = [S, function* (sr, r) {                         // blender, one short burst
    var x = buf0(0.85, sr), ph = 0, i; for (i = 0; i < x.length; i++) { var t = i / sr, f = 90 + 330 * smooth(0, 0.22, t) * (1 - 0.45 * smooth(0.6, 0.85, t)); ph += f / sr; if (ph >= 1) ph -= 1; x[i] = ((1 - 2 * ph) * 0.5 + (r() - 0.5) * (0.5 + 0.8 * ph)) * smooth(0, 0.05, t) * (1 - smooth(0.58, 0.85, t)); } yield; var y = new Float32Array(x); bq(x, 'bp', 1250, 0.9, sr); bq(y, 'bp', 480, 1.2, sr); mix(x, y, 0.8); return done(x, sr, 0.005, 0.08);
  }];
  R.hut = [S, function* (sr, r) { var x = buf0(0.62, sr); mix(x, burst(r, sr, 0.02, 0.0005, 'bp', 1300, 1.6, 2), 1.3); for (var i = 0; i < 9; i++) (function (f, at) { tone(x, sr, at, 0.045, function (t) { return f * (1 + 9 * t); }, function (t) { return 0.6 * hump(0, 0.045, t); }, 0.2); })(330 + 260 * r(), 0.16 + 0.045 * i + 0.01 * r()); return done(x, sr, 0.0008, 0.05); }];   // straw through the film, pearls coming up
  R.go = [S, function* (sr, r) { var x = buf0(0.26, sr); tone(x, sr, 0, 0.24, function (t) { return 236 + 26 * exp(-60 * t); }, dec(0.17), 0.2); modes(x, sr, 0, 470, [[1, 0.3, 0.07], [2.4, 0.12, 0.03]], 1); mix(x, burst(r, sr, 0.01, 0.0008, 'bp', 900, 0.8, 3), 0.3); return done(x, sr, 0.001, 0.05); }];   // knuckle on a ripe watermelon
  R.muot = [S, function* (sr, r) { var x = hiss(r, sr, 0.24, 0, function (t) { return 1100 + 1900 * t; }, 1.6, function (t) { return hump(0, 0.24, t) * (0.6 + 0.4 * sin(TAU * 41 * t)); }); return done(x, sr, 0.006, 0.03); }];
  R.khan = [S, function* (sr, r) {                        // the wet-towel sachet: squeeze, BỤP
    var x = buf0(0.46, sr), i; for (i = 0; i < 26; i++) mix(x, burst(r, sr, 0.003 + 0.005 * r(), 0.0004, 'bp', 2700 + 3000 * r(), 1.3, 2), 0.1 + 0.3 * r(), 0.15 * r() * sr); tone(x, sr, 0.19, 0.12, function (t) { return 210 + 420 * exp(-60 * t); }, dec(0.1)); mix(x, burst(r, sr, 0.07, 0.0006, 'bp', 1150, 0.6, 3), 1.6, 0.19 * sr); drive(scale(x, 1 / peak(x)), 2); return done(x, sr, 0.001, 0.06);
  }];
  R.may_tien = [S, function* (sr, r) {                    // cash register: keys, drawer, bell
    var x = buf0(1.25, sr); [0, 0.075].forEach(function (t) { mix(x, burst(r, sr, 0.012, 0.0005, 'bp', 1900, 0.9, 2), 0.8, t * sr); modes(x, sr, t, 620, [[1, 0.5, 0.04], [2.3, 0.3, 0.03]], 1); }); mix(x, hiss(r, sr, 0.13, 0, function (t) { return 700 + 1500 * t; }, 1, function (t) { return hump(0, 0.13, t); }), 0.3, 0.15 * sr);
    modes(x, sr, 0.27, 2217, [[1, 0.7, 0.95], [1.004, 0.4, 0.8], [2.41, 0.28, 0.4], [3.9, 0.12, 0.2], [0.5, 0.3, 0.4]], 1.5); modes(x, sr, 0.275, 240, [[1, 0.7, 0.09, 0.001], [2.4, 0.5, 0.06]], 1); return done(x, sr, 0.0006, 0.25);
  }];
  R.coi = [S, function* (sr, r) { var x = buf0(0.34, sr); [[0, 0.09], [0.15, 0.15]].forEach(function (q) { [415, 523].forEach(function (f) { tone(x, sr, q[0], q[1], f, function (t) { return 0.5 * smooth(0, 0.008, t) * (1 - smooth(q[1] - 0.02, q[1], t)); }, 1.3); }); }); bq(x, 'bp', 1300, 0.7, sr); return done(x, sr, 0.003, 0.03); }];   // tin tin
  R.khoa = [S, function* (sr, r) { var x = buf0(0.6, sr); for (var i = 0; i < 13; i++) modes(x, sr, 0.42 * pow(r(), 1.2), 2700 + 2600 * r(), [[1, 0.3 + 0.7 * r(), 0.1], [1.43, 0.4, 0.07]], 1); return done(x, sr, 0.001, 0.1); }];
  R.vung = [S, function* (sr, r) {                        // a dome lid settles, faster and faster
    var x = buf0(1.0, sr), t = 0, g = 0.19, a = 1; for (var i = 0; i < 9 && t < 0.85; i++) { modes(x, sr, t, 640 * (1 + 0.012 * i), [[1, 0.8, 0.4], [1.51, 0.6, 0.36], [2.66, 0.45, 0.3], [4.2, 0.2, 0.16]], a); mix(x, burst(r, sr, 0.004, 0.0004, 'bp', 2300, 0.9, 2), 0.3 * a, t * sr); t += g; g *= 0.74; a *= 0.72; } return done(x, sr, 0.0007, 0.2);
  }];

  /* ---- buttons and small acts */
  R.dua = [S, function* (sr, r) {                         // two bamboo chopsticks close: tắc
    var x = buf0(0.16, sr); modes(x, sr, 0, 880, [[1, 1, 0.075, 0.0008], [2.72, 0.4, 0.035], [4.9, 0.15, 0.018]], 1); mix(x, burst(r, sr, 0.004, 0.0004, 'bp', 2800, 0.9, 2), 0.45); mix(x, burst(r, sr, 0.004, 0.0004, 'bp', 2100, 1, 2), 0.35, 0.017 * sr); drive(scale(x, 1 / peak(x)), 1.5); return done(x, sr, 0.0006, 0.03);
  }];
  R.tha = [S, function* (sr, r) { var x = buf0(0.2, sr); tone(x, sr, 0, 0.14, function (t) { return 560 - 1500 * t; }, dec(0.12), 0.2); modes(x, sr, 0.055, 520, [[1, 0.5, 0.05], [2.6, 0.2, 0.03]], 1); return done(x, sr, 0.001, 0.04); }];
  R.tik = [S, function* (sr, r) { var x = buf0(0.07, sr); modes(x, sr, 0, 1320, [[1, 1, 0.035, 0.0008], [2.6, 0.3, 0.018]], 1); mix(x, burst(r, sr, 0.003, 0.0003, 'bp', 3000, 1, 2), 0.3); return done(x, sr, 0.0005, 0.02); }];
  R.trang = [S, function* (sr, r) { var x = hiss(r, sr, 0.32, 0, function (t) { return 1200 + 6000 * t; }, 0.9, function (t) { return hump(0, 0.32, t) * (0.75 + 0.25 * sin(TAU * 37 * t)); }); mix(x, burst(r, sr, 0.018, 0.001, 'bp', 1500, 0.9, 2), 0.7, 0.27 * sr); return done(x, sr, 0.006, 0.03); }];
  R.bop = [S, function* (sr, r) { var x = buf0(0.13, sr); tone(x, sr, 0, 0.09, function (t) { return 400 + 1300 * smooth(0, 0.07, t); }, function (t) { return hump(-0.01, 0.09, t); }, 0.15); mix(x, burst(r, sr, 0.004, 0.0005, 'bp', 1800, 1, 2), 0.25); return done(x, sr, 0.001, 0.02); }];
  R.in_bill = [S, function* (sr, r) {                     // the little thermal printer, line by line, then the tear
    var x = buf0(1.75, sr), i, k, at; for (k = 0; k < 15; k++) { at = 0.03 + k * 0.085; for (i = 0; i < 6; i++) modes(x, sr, at + i * 0.0085, 1500 + 50 * (k % 3), [[1, 0.5, 0.008], [2.1, 0.3, 0.006]], 0.6 + 0.4 * r()); mix(x, burst(r, sr, 0.055, 0.004, 'bp', 2700, 0.8, 1), 0.34, at * sr); mode(x, sr, at + 0.055, 410, 0.35, 0.02, 0, 0.002); if (k % 5 === 4) yield; }
    mix(x, hiss(r, sr, 1.35, 'bp', 1900, 0.6, function (t) { return 0.09 * smooth(0, 0.1, t); }), 1); mix(x, hiss(r, sr, 0.24, 0, function (t) { return 2200 + 5500 * t; }, 1, function (t) { return smooth(0, 0.01, t) * (1 - smooth(0.15, 0.24, t)) * (0.6 + 0.4 * sin(TAU * 85 * t)); }), 0.6, 1.42 * sr); return done(x, sr, 0.003, 0.06);
  }];
  R.to_tien = [S, function* (sr, r) {                     // polymer notes counted by a quick thumb
    var x = buf0(0.95, sr), t = 0.01, k = 0; while (t < 0.78) { mix(x, hiss(r, sr, 0.055, 0, function (u) { return 2100 + 1400 * (k % 2) + 30000 * u; }, 1.1, function (u) { return hump(-0.004, 0.055, u); }), 0.55 + 0.3 * r(), t * sr); mix(x, burst(r, sr, 0.005, 0.0004, 'bp', 1300, 1, 2), 0.9, (t + 0.045) * sr); t += 0.072 + 0.03 * r() - 0.02 * hump(0, 0.8, t); k++; } mix(x, burst(r, sr, 0.05, 0.001, 'bp', 780, 0.8, 3), 1.1, 0.83 * sr); return done(x, sr, 0.003, 0.05);
  }];
  R.moc = [S, function* (sr, r) {                         // warm bar with a small bell inside, for the good news
    var x = buf0(1.0, sr); modes(x, sr, 0, 784, [[1, 1, 0.75, 0.0015], [2.002, 0.22, 0.5], [3.98, 0.22, 0.24], [6.1, 0.06, 0.1]], 1); mix(x, burst(r, sr, 0.005, 0.0005, 'bp', 2200, 0.9, 2), 0.14); return done(x, sr, 0.0009, 0.25);
  }];
  R.chup = [S, function* (sr, r) { var x = buf0(0.3, sr); mix(x, burst(r, sr, 0.012, 0.0005, 'bp', 2500, 0.8, 2), 1); modes(x, sr, 0, 1100, [[1, 0.5, 0.02], [2.7, 0.4, 0.02]], 1); mix(x, hiss(r, sr, 0.08, 'bp', 3300, 0.7, function (t) { return hump(0, 0.08, t); }), 0.3, 0.02 * sr); mix(x, burst(r, sr, 0.018, 0.0006, 'bp', 1700, 0.8, 2), 0.9, 0.105 * sr); modes(x, sr, 0.105, 760, [[1, 0.5, 0.03]], 1); return done(x, sr, 0.0005, 0.04); }];
  R.dzo = [B, function* (sr, r) {                         // fifteen throats, one vowel, no word
    var x = buf0(1.7, sr); for (var v = 0; v < 15; v++) {
      var y = buf0(1.6, sr), f0 = v % 3 === 0 ? 235 + 90 * r() : 135 + 70 * r(), len = 0.75 + 0.5 * r(), at = 0.09 * r() * r() + (v > 11 ? 0.12 : 0), ph = r(), i, n = Math.round(len * sr); for (i = 0; i < n; i++) { var t = i / sr, u = t / len; ph += f0 * (1 + 0.34 * sin(PI * pow(u, 0.6)) - 0.12 * u) * (1 + 0.014 * sin(t * 36 + v)) / sr; if (ph >= 1) ph -= 1; y[i] = ((1 - 2 * ph) + 0.35 * (r() - 0.5)) * smooth(0, 0.05, t) * pow(1 - u, 0.9); }
      var F = 0.9 + 0.22 * r(), z = new Float32Array(y), w = new Float32Array(y); bq(y, 'bp', 470 * F, 4, sr); bq(z, 'bp', 880 * F, 5, sr); bq(w, 'bp', 2500 * F, 5, sr); mix(y, z, 0.8); mix(y, w, 0.22); mix(x, y, 0.6 + 0.6 * r(), at * sr); if (v % 2) yield; }
    drive(x, 0.35 / (rms(x) || 1) * 0.4); return done(x, sr, 0.004, 0.25);
  }];
  R.cuoi = [B, function* (sr, r) {                        // somebody finds it very funny
    var x = buf0(1.35, sr), ph = 0, i, y; for (i = 0; i < x.length; i++) { var t = i / sr, k = Math.floor(t / 0.165), u = (t - k * 0.165) / 0.165, f = (230 + 45 * sin(k * 1.9)) * (1.25 - 0.32 * t) * (1 - 0.13 * u); ph += f / sr; if (ph >= 1) ph -= 1; var a = k > 7 ? 0 : pow(1 - k / 9, 0.8) * smooth(0, 0.22, u) * (1 - smooth(0.45, 0.8, u)); x[i] = (1 - 2 * ph) * a + (r() - 0.5) * (0.9 * a + 0.5 * (k > 7 ? 0 : 1 - k / 8) * hump(0.7, 1.15, u)); } yield;
    y = new Float32Array(x); var z = new Float32Array(x); bq(x, 'bp', 720, 4, sr); bq(y, 'bp', 1250, 5, sr); bq(z, 'bp', 2700, 5, sr); mix(x, y, 0.8); mix(x, z, 0.3); return done(x, sr, 0.004, 0.1);
  }];
  R.buom = [S, function* (sr, r) {                        // the moth that lived in the wallet
    var x = noise(Math.round(1.25 * sr), r), t, i, ph = 0; bq(x, 'bp', 1500, 0.8, sr); for (i = 0; i < x.length; i++) { t = i / sr; ph += (21 + 9 * sin(TAU * 1.6 * t) + 4 * sin(TAU * 3.7 * t)) / sr; var w = pow(Math.abs(sin(PI * ph)), 7); x[i] = x[i] * w * hump(-0.05, 1.25, t) * (0.65 + 0.35 * sin(TAU * 1.1 * t)) + 0.12 * w * sin(TAU * 310 * t) * hump(-0.05, 1.25, t); } return done(x, sr, 0.01, 0.1);
  }];
  R.vo_tui = [S, function* (sr, r) { var x = buf0(0.2, sr); mix(x, burst(r, sr, 0.1, 0.004, 'bp', 520, 0.8, 3), 1.2); mix(x, burst(r, sr, 0.05, 0.003, 'bp', 1500, 0.8, 2), 0.25); tone(x, sr, 0, 0.12, 150, dec(0.09, 0.5)); return done(x, sr, 0.003, 0.05); }];
  R.ngay = [LOW, function* (sr, r) {                      // the friend who sleeps on the table
    var x = buf0(1.7, sr), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / sr, a = 0.9 * hump(0, 0.75, t); ph += (52 + 12 * t) / sr; var w = ph % 1; x[i] = a * (exp(-5 * w) * sin(TAU * 6 * w) + 0.5 * (r() - 0.5)) + (r() - 0.5) * 0.7 * hump(0.9, 1.65, t); } bq(x, 'bp', 620, 0.7, sr); return done(x, sr, 0.02, 0.1);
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
  R.soi = [LOW, function* (sr, r) {                       // the big pot, blub blub (loop)
    var N = Math.round(2.9 * sr), x = new Float32Array(N); for (var i = 0; i < 62; i++) { var f = 170 + 420 * pow(r(), 1.5), y = buf0(0.13, sr); (function (f) { tone(y, sr, 0, 0.12, function (t) { return f * (1 + 5 * t); }, function (t) { return hump(0, 0.12, t) * exp(-10 * t); }, 0.25); })(f); mixLoop(x, y, 0.35 + 0.9 * r() * r(), r() * N); }
    yield; var n = yield* noises(N, r); yield* bqs(n, 'bp', 480, 0.8, sr); mix(x, n, 0.07); return yield* doneLoop([x], sr);
  }];
  R.lua = [S, function* (sr, r) {                         // wood fire: low breath, sparse snaps (loop)
    var N = Math.round(3.1 * sr), n = yield* noises(N, r), x = new Float32Array(N), i; yield* bqs(n, 'bp', 340, 0.6, sr); for (i = 0; i < N; i++) x[i] = n[i] * 0.16 * (1 + 0.4 * sin(TAU * 3 * i / N) * sin(TAU * 7 * i / N));
    for (i = 0; i < 70; i++) mixLoop(x, burst(r, sr, 0.002 + 0.007 * r(), 0.0003, 'bp', 900 + 3600 * r(), 1.1, 2), 0.12 + 0.75 * pow(r(), 4), r() * N); for (i = 0; i < 5; i++) { var y = buf0(0.06, sr); modes(y, sr, 0, 700 + 500 * r(), [[1, 0.5, 0.03], [2.3, 0.3, 0.02]], 1); mixLoop(x, y, 0.4, r() * N); } return yield* doneLoop([x], sr);
  }];
  R.dam = [LOW, function* (sr, r) { var N = Math.round(6.1 * sr), c = [new Float32Array(N), new Float32Array(N)]; yield* babble(c, sr, r, 13, {}); return yield* doneLoop(c, sr); }];   // people, no words
  R.ngo = [LOW, function* (sr, r) {                       // the city behind the last row of roofs
    var N = Math.round(6.7 * sr), chs = [new Float32Array(N), new Float32Array(N)], c, k, a, nz = [['lp', 230, 0.6, 1.3], ['bp', 480, 0.7, 0.7], ['bp', 1150, 0.6, 0.18]];
    for (c = 0; c < 2; c++) for (k = 0; k < 3; k++) { a = yield* noises(N, r); yield* bqs(a, nz[k][0], nz[k][1], nz[k][2], sr); mix(chs[c], a, nz[k][3]); yield; } return yield* doneLoop(chs, sr);
  }];
  R.mua = [LOW, function* (sr, r) {                       // light rain on a tin roof
    var N = Math.round(5.7 * sr), chs = [], c, k, a, ring = [[430, 2.4, 1], [760, 3, 1.5], [1270, 3, 1.3], [2100, 2, 0.8]];
    for (c = 0; c < 2; c++) { var ex = drops(N, sr, r, 420, 7), out = new Float32Array(N); for (k = 0; k < 4; k++) { a = yield* bqs(new Float32Array(ex), 'bp', ring[k][0] * (c ? 1.08 : 0.94), ring[k][1], sr); mix(out, a, ring[k][2]); } a = yield* noises(N, r); yield* bqs(a, 'bp', 1700, 0.5, sr); mix(out, a, 0.02); drive(out, 0.36 / rms(out)); yield; chs.push(out); } return yield* doneLoop(chs, sr);
  }];
  R.ca = [LOW, function* (sr, r) {                        // the neighbour's heart, one vowel of it, A3
    var x = buf0(2.6, sr), ph = 0, i; for (i = 0; i < x.length; i++) { var t = i / sr; ph += 220 * (1 + 0.021 * smooth(0.25, 0.7, t) * sin(TAU * 5.6 * t) - 0.05 * exp(-t * 16)) / sr; if (ph >= 1) ph -= 1; x[i] = (1 - 2 * ph) * smooth(0, 0.07, t) * (1 - 0.3 * t / 2.6); } yield;
    var o = new Float32Array(x.length); [[620, 5, 1], [1080, 7, 0.7], [2450, 9, 0.25]].forEach(function (f) { mix(o, bq(new Float32Array(x), 'bp', f[0], f[1], sr), f[2]); }); return done(o, sr, 0.004, 0.3);
  }];
  /* ---- the pavement */
  function lam(n) { return function* (sr, r) { for (var i = 0; i < n; i++) r(); var x = buf0(2.3, sr); yield* babble([x], sr, r, 1, { once: true }); return done(x, sr, 0.004, 0.12); }; }   // one neighbour mumbles a phrase
  R.lam1 = [LOW, lam(3)]; R.lam2 = [LOW, lam(8)]; R.lam3 = [LOW, lam(17)];
  R.rua = [S, function* (sr, r) {                         // plates in an aluminium tub, water, an elbow
    var x = hiss(r, sr, 1.5, 0, function (t) { return 800 + 500 * sin(TAU * 1.3 * t); }, 1, function (t) { return 0.3 * hump(0, 1.5, t); }), p = [[1, 1, 0.09], [1.53, 0.7, 0.08], [2.62, 0.4, 0.09]]; yield;
    for (var i = 0; i < 9; i++) modes(x, sr, 0.05 + 1.2 * r(), 800 + 700 * r(), p, 0.2 + 0.6 * r() * r()); for (i = 0; i < 8; i++) (function (f, at) { tone(x, sr, at, 0.06, function (t) { return f * (1 + 7 * t); }, function (t) { return 0.3 * hump(0, 0.06, t); }); })(350 + 500 * r(), 1.3 * r()); return done(x, sr, 0.02, 0.15);
  }];

  /* ------------------------------------------------------------------ gestures: s(recipe, at, gain, rate, pan, wet, {lp, dur, fade, loop}). Notes are semitones above G3, so everything agrees with the music */
  function nt(n, base) { return 196 * pow(2, n / 12) / base; }
  function v(r, d) { return 1 + (r() * 2 - 1) * (d || 0.05); }
  function plate(s, r, m) { s('ban', 0, 0.5 * m, (1.12 - 0.14 * m) * v(r, 0.04), 0, 0.05); s('dia', 0, 0.55, (1.08 - 0.1 * m) * v(r, 0.05), 0, 0.05); }
  // the first two sounds must tell the thing: when many land together only those are played
  var DROP = {
    lau: function (s, r) { s('noi', 0, 0.9, v(r, 0.03), 0, 0.06); s('soi', 0.12, 0.42, 1.12, 0, 0.05, { loop: true, dur: 2.5, fade: [0.25, 1.3] }); s('bep', 0.3, 0.3, 1, 0.1, 0.04); s('noi', 0.09, 0.2, 1.3, 0, 0.05); },
    bia: function (s, r) { var q = v(r, 0.06); s('coc', 0, 0.75, q, -0.08, 0.06); s('bot', 0.09, 0.5, v(r, 0.05), 0, 0.03); s('coc', 0.055, 0.5, q * 1.13, 0.12, 0.06); s('ban', 0, 0.3, 1.15, 0, 0.05); s('rot', 0.1, 0.11, v(r, 0.05), 0, 0.03); },
    ruou: function (s, r) { s('ly', 0, 0.42, 1.18 * v(r), -0.12, 0.08); s('uc', 0.1, 0.24, v(r, 0.06), 0, 0.04); s('ly', 0.07, 0.3, 1.42 * v(r), 0.15, 0.08); s('ban', 0, 0.3, 1.2, 0, 0.05); },
    nuocngot: function (s, r) { s('lon', 0, 0.7, v(r), 0, 0.05); s('psst', 0.16, 0.6, v(r), 0.05, 0.04); s('ban', 0, 0.3, 1.2, 0, 0.05); s('bot', 0.3, 0.26, 1.15, 0, 0.03); },
    tra: function (s, r) { s('coc', 0, 0.5, 1.08 * v(r), 0, 0.05); s('da', 0.05, 0.75, 0.96 * v(r), 0.05, 0.06); s('ban', 0, 0.3, 1.2, 0, 0.05); s('da', 0.42, 0.24, 1.15, -0.1, 0.06); },
    cafe: function (s, r) { s('to', 0, 0.45, 1.65 * v(r), 0, 0.05); [0.16, 0.27, 0.36].forEach(function (t, i) { s('ly', t, 0.3 - 0.05 * i, (i % 2 ? 1.3 : 1.22) * v(r, 0.015), i % 2 ? 0.12 : -0.08, 0.06); }); s('ban', 0, 0.35, 1.25, 0, 0.05); },
    trasua: function (s, r) { s('nhua', 0, 0.8, v(r), 0, 0.04); s('hut', 0.13, 0.3, v(r, 0.06), 0, 0.03); s('ban', 0, 0.3, 1.2, 0, 0.05); s('da', 0.03, 0.2, 0.8, 0, 0.04); },
    sinhto: function (s, r) { s('coc', 0, 0.7, 0.9 * v(r), 0, 0.05); s('xay', 0.12, 0.17, v(r, 0.04), 0.1, 0.08, { lp: 3200 }); s('ban', 0, 0.35, 1.15, 0, 0.05); s('da', 0.06, 0.25, 1, 0, 0.05); },
    nem: function (s, r) { plate(s, r, 0.9); s('gion', 0.17, 0.95, v(r, 0.07), 0, 0.03); s('gion', 0.42, 0.42, 1.2 * v(r), 0.1, 0.03); },
    khoai: function (s, r) { plate(s, r, 0.8); s('vun', 0.06, 0.8, 1.1 * v(r), 0, 0.03); s('gion', 0.4, 0.3, 1.35, 0.1, 0.03); },
    dauphu: function (s, r) { plate(s, r, 0.8); s('xeo', 0.04, 0.24, 1.3, 0, 0.03, { dur: 0.75, fade: [0.01, 0.4] }); s('bop', 0.16, 0.24, 0.7, 0, 0.02); s('bop', 0.27, 0.15, 0.82, 0.05, 0.02); },
    lac: function (s, r) { plate(s, r, 0.55); s('hat', 0.03, 0.85, v(r, 0.06), 0, 0.03); },
    ga: function (s, r) { plate(s, r, 1.1); s('gion', 0.2, 0.55, 0.85, 0, 0.03); [0.33, 0.4, 0.5].forEach(function (t, i) { s('xg', t, 0.5 - 0.1 * i, (1 + 0.18 * i) * v(r), -0.15 + 0.15 * i, 0.05); }); },
    bo: function (s, r) { s('noi', 0, 0.6, 1.35 * v(r, 0.03), 0, 0.05); s('xeo', 0.03, 0.6, 0.95, 0, 0.03); s('ban', 0, 0.5, 0.9, 0, 0.05); },
    heo: function (s, r) { plate(s, r, 1); [0.17, 0.29, 0.4].forEach(function (t, i) { s('dao', t, 0.75 - 0.07 * i, (0.96 + 0.05 * i) * v(r, 0.02), 0, 0.04); }); },
    nuong: function (s, r) { s('noi', 0, 0.6, 1.7 * v(r, 0.03), 0, 0.05); s('xeo', 0.06, 0.55, 0.8, -0.1, 0.04); s('ban', 0, 0.7, 0.78, 0, 0.05); s('lua', 0.05, 0.34, 1, 0.1, 0.03, { loop: true, dur: 2.6, fade: [0.1, 1.2] });},
    ca: function (s, r) { plate(s, r, 1.1); s('muot', 0.14, 0.42, 0.75, 0, 0.03); s('xeo', 0.1, 0.24, 1.1, 0, 0.03, { dur: 1, fade: [0.02, 0.6] }); s('vo_tui', 0.3, 0.5, 1.3, 0, 0.03); },
    haisan: function (s, r) { plate(s, r, 0.9); s('vo_oc', 0.05, 0.85, v(r, 0.06), -0.1, 0.05); s('vo_oc', 0.36, 0.36, 1.25, 0.15, 0.05); },
    rau: function (s, r) { plate(s, r, 0.75); s('rau', 0.05, 0.42, v(r), 0, 0.03); },
    com: function (s, r) { s('to', 0, 0.55, 1.15 * v(r), 0, 0.05); s('xuc', 0.13, 0.3, v(r), 0, 0.03); s('ban', 0, 0.45, 1, 0, 0.05); s('xuc', 0.44, 0.2, 1.12, 0.08, 0.03); },
    my: function (s, r) { s('to', 0, 0.75, 0.88 * v(r), 0, 0.06); s('sanh', 0.06, 0.6, v(r), 0, 0.03); s('ban', 0, 0.5, 0.92, 0, 0.05); s('dua', 0.36, 0.3, 0.9, 0.15, 0.04); s('dua', 0.41, 0.2, 1.02, 0.18, 0.04); },
    pizza: function (s, r) { s('hop', 0, 0.95, v(r, 0.04), 0, 0.04); s('ban', 0, 0.45, 0.85, 0, 0.05); },
    banh: function (s, r) { s('dia', 0, 0.5, 1.22 * v(r), 0, 0.05); s('moc', 0.12, 0.26, nt(16, 784), -0.05, 0.12); s('ban', 0, 0.3, 1.25, 0, 0.05); s('moc', 0.22, 0.24, nt(21, 784), 0.08, 0.12); },
    hoaqua: function (s, r) { plate(s, r, 0.9); [0.18, 0.31].forEach(function (t, i) { s('go', t, 0.7 - 0.1 * i, (1 + 0.09 * i) * v(r, 0.02), 0, 0.05); }); s('muot', 0.45, 0.09, 1.2, 0, 0.03); },
    khan: function (s, r) { s('khan', 0, 0.9, v(r, 0.05), 0, 0.05); s('vo_tui', 0.33, 0.45, 1.4, 0, 0.03); },
    xe: function (s, r) { s('may_tien', 0, 0.75, 1, 0, 0.06); s('coi', 0.62, 0.3, v(r, 0.03), 0.2, 0.12); },
    phong: function (s, r) { s('may_tien', 0, 0.75, 0.944, 0, 0.06); s('khoa', 0.62, 0.42, v(r), 0.15, 0.08); },
    khac: function (s, r) { s('vung', 0, 0.7, v(r, 0.03), 0, 0.08); s('ban', 0, 0.4, 1, 0, 0.05); s('moc', 0.42, 0.24, nt(14, 784), -0.05, 0.14); s('moc', 0.6, 0.24, nt(20, 784), 0.05, 0.14); }
  };
  var PEN = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
  function mel(s, base, list, g, step, w) { list.forEach(function (n, i) { s(base, i * step, g * (0.85 + 0.15 * i / list.length), nt(n, 784), -0.12 + 0.24 * i / list.length, w); }); }
  /* one-shots by name: function(s, r, step) */
  var ONE = {
    chon: function (s, r, k) { s('dua', 0, 0.85, 0.82 * pow(2, PEN[k] / 24), 0, 0.04); s('moc', 0.012, 0.17, nt(PEN[k] + 19, 784), 0, 0.1); },
    bo: function (s, r) { s('tha', 0, 0.8, v(r, 0.03), 0, 0.03); }, tick: function (s, r) { s('tik', 0, 0.7, v(r, 0.03), 0, 0.02); }, page: function (s, r) { s('trang', 0, 0.7, v(r, 0.06), 0.05, 0.03); }, pop: function (s, r) { s('bop', 0, 0.7, v(r, 0.08), 0, 0.02); },
    giay: function (s) { s('in_bill', 0, 0.8, 1, 0, 0.04); }, tien: function (s, r) { s('to_tien', 0, 0.8, v(r, 0.05), 0, 0.03); },
    ting: function (s) { mel(s, 'moc', [21, 28, 26, 31], 0.55, 0.105, 0.2); s('khoa', 0.33, 0.1, 1.1, 0.1, 0.15); },
    camera: function (s) { s('chup', 0, 0.8, 1, 0, 0.04); },
    do: function (s, r) { s('dzo', 0, 0.42, v(r, 0.03), 0, 0.1); for (var i = 0; i < 11; i++) s(i % 3 ? 'coc' : 'ly', 0.3 + 0.24 * pow(i / 10, 1.4) + 0.025 * r(), 0.55 - 0.028 * i, 0.82 + 0.5 * r(), -0.6 + 0.12 * i, 0.12); s('bot', 0.5, 0.3, 1, 0, 0.04); s('cuoi', 0.95, 0.2, 0.92 * v(r), -0.35, 0.12); s('cuoi', 1.12, 0.16, 1.26 * v(r), 0.4, 0.12); },
    quenvi: function (s, r) { [0, 0.17, 0.42, 0.57].forEach(function (t, i) { s('vo_tui', t, 0.8 - 0.05 * i, (i > 1 ? 0.88 : 1.05) * v(r, 0.03), i > 1 ? 0.25 : -0.25, 0.03); }); s('buom', 0.8, 0.7, v(r, 0.05), 0.05, 0.08); },
    buon: function (s) { [[16, 0, 0.3], [14, 0.3, 0.3], [12, 0.6, 0.3], [11, 0.92, 1.0]].forEach(function (n, i) { s('me1', n[1], 0.5, nt(n[0], 392), 0, 0.14, { dur: n[2], fade: [0.03, i > 2 ? 0.5 : 0.08], bend: i > 2 ? -1.1 : 0 }); }); },
    da: function (s, r) { s('da', 0, 0.8, v(r), 0, 0.05); s('da', 0.16, 0.5, 1.15, 0.1, 0.05); }, xuong: function (s, r) { for (var i = 0; i < 6; i++) s('xg', i * 0.075 + 0.03 * r(), 0.75 - 0.09 * i, 0.85 + 0.45 * r(), -0.25 + 0.1 * i, 0.06); s('dia', 0.02, 0.24, 1.1, 0, 0.05); },
    ly: function (s, r) { s('coc', 0, 0.7, v(r), -0.12, 0.08); s('coc', 0.022, 0.6, 1.17 * v(r), 0.12, 0.08); s('ly', 0.01, 0.2, 0.92, 0, 0.1); }, vui: function (s) { mel(s, 'moc', [19, 23, 28], 0.5, 0.07, 0.12); }, soc: function (s) { s('dua', 0, 0.6, 0.6, 0, 0.1); mel(s, 'moc', [27, 20], 0.5, 0.09, 0.2); },
    ngu: function (s, r) { s('ngay', 0, 0.7, v(r, 0.06), 0, 0.05); }, toilet: function (s) { for (var i = 0; i < 6; i++) s('nhua', i * 0.105, 0.6 - 0.075 * i, i % 2 ? 1.12 : 0.98, 0.1 + 0.13 * i, 0.06, { lp: 2600 - 320 * i }); }, omnhau: function (s, r) { [0, 0.16, 0.32].forEach(function (t) { s('vo_tui', t, 0.75, v(r, 0.06), 0, 0.04); }); s('cuoi', 0.25, 0.3, 0.95 * v(r), 0.1, 0.08); }
  };
  var ALIAS = { chupanh: 'camera', tra: 'da', nhantien: 'ting', canly: 'ly', toast: 'do', dzo: 'do', tap: 'pop', bill: 'giay', money: 'tien', clink: 'ly', bones: 'xuong', buoncuoi: 'omnhau' };
  // loudness trims in dB ('@' = drops), printed by: node dev/sound-render.js <dir> '^[od]_' trim
  var TRIM = /*TRIM*/{"chon":-3,"bo":-10.1,"tick":-2.7,"page":-13.7,"pop":-18.7,"giay":-15,"tien":-14.6,"ting":-11.3,"camera":-3.9,"do":-9,"quenvi":-6,"buon":-14.6,"da":-6,"xuong":-2.8,"ly":-2.2,"vui":-10.2,"soc":-12.8,"ngu":-14.8,"toilet":-0.2,"omnhau":-3.9,"@lau":-4,"@bia":-10.3,"@ruou":-9,"@nuocngot":-8.1,"@tra":-2.4,"@cafe":-4.3,"@trasua":-12.2,"@sinhto":-4.2,"@nem":-9.5,"@khoai":-10.2,"@dauphu":-9.5,"@lac":-13.1,"@ga":-6.5,"@bo":-13,"@heo":-4,"@nuong":-10.2,"@ca":-9.8,"@haisan":-7.6,"@rau":-11.2,"@com":-7.6,"@my":-11.9,"@pizza":-5.2,"@banh":-6.7,"@hoaqua":-8.3,"@khan":-3.6,"@xe":-11.6,"@phong":-11.8,"@khac":-8.9}/*END*/;

  /* ------------------------------------------------------------------ hour curves */
  var H = {
    city:  [[0, 0.35], [3, 0.12], [5, 0.3], [7, 0.9], [9, 0.8], [13, 0.55], [17, 1], [19, 0.95], [21, 0.75], [23, 0.5]],
    crowd: [[0, 0.62], [1.5, 0.32], [3, 0.03], [6, 0.12], [7.5, 0.4], [10, 0.25], [11.8, 0.65], [13.5, 0.3], [16, 0.35], [18.5, 0.85], [20, 1], [22, 0.9]],
    bikes: [[0, 0.03], [3, 0.008], [6, 0.07], [8, 0.13], [12, 0.09], [17.5, 0.12], [20, 0.08], [22.5, 0.05]],
    wash:  [[0, 0.09], [1.5, 0.03], [3, 0], [9, 0.02], [12.5, 0.07], [15, 0.03], [19, 0.06], [21.5, 0.1]],
    crick: [[0, 0.75], [4.3, 0.9], [5.4, 0], [19.5, 0], [21.5, 0.2], [23, 0.5]],
    sing:  [[0, 0], [14, 0], [15, 0.4], [16.5, 0], [18.8, 0], [19.8, 1], [22.2, 1], [23, 0]]
  };

  /* ------------------------------------------------------------------ the tune – original, written for this app. G major, scale degrees (0 = G4, 7 = G5), ':' beats, '~' rest; one string per bar */
  var TUNE = {
    A: ['~:1 4:.5 5:.5 4:1 2:1', '1:.5 2:1 4:1.5 ~:1', '~:.5 2:.5 3:.5 2:.5 1:1 -1:1', '1:2.5 ~:1.5', '~:1 4:.5 5:.5 7:1 5:1', '6:1.5 8:.5 6:1 ~:1', '~:.5 4:.5 5:1 4:.5 2:1.5', '1:2.5 ~:1.5'],
    B: ['9:1.5 8:.5 7:1 5:1', '8:1.5 6:.5 4:1.5 ~:.5', '~:.5 6:.5 8:.5 6:.5 5:.5 4:1.5', '2:1 4:.5 2:.5 5:1.5 ~:.5', '7:1.5 5:.5 3:1 2:1', '1:.5 3:.5 5:1 4:.5 3:.5 1:1', '2:1.5 1:.5 -1:2', '~:4'],
    C: ['2:2.5 1:.5 2:1', '4:3 ~:1', '~:.5 5:.5 4:.5 2:.5 1:1 2:1', '-2:3 ~:1', '0:1 2:1 3:1.5 5:.5', '7:2 8:.5 7:.5 3:1', '4:3 ~:1', '~:4'],
    D: ['~:2 2:.5 4:.5 5:1', '4:1.5 2:.5 1:2', '~:2 4:.5 5:.5 8:1', '7:1.5 5:.5 4:2', '~:.5 5:.5 7:.5 5:.5 4:.5 3:.5 2:1', '1:1.5 3:.5 4:1 3:1', '2:3 ~:1', '~:4']
  };
  for (var tk in TUNE) TUNE[tk] = TUNE[tk].map(function (b) { var at = 0; return b.split(' ').map(function (w) { var q = w.split(':'), o = [at, q[0] === '~' ? null : +q[0], +q[1]]; at += o[2]; return o; }).filter(function (o) { return o[1] !== null; }); });
  // chords: bass note and four guitar notes, semitones from G3
  var CH = { G: [-12, -5, 4, 9, 14], Em: [-15, -3, 0, 4, 7], C: [-19, -3, 4, 7, 12], D: [-17, -1, 2, 5, 9], Ds: [-17, -3, 0, 5, 9], Bm: [-20, -1, 2, 4, 7], B7: [-20, -4, 2, 4, 11], Am: [-10, -3, 0, 5, 9], Cm: [-19, -4, 2, 5, 12], F9: [-14, 2, 5, 8, 12], E7: [-15, 1, 4, 7, 11] };
  var HAR = { A: 'G Em C D G B7 C Ds', B: 'C D Bm E7 Am D G G', C: 'Em Bm C G Am Cm G Ds', D: 'G C G C Am F9 G Ds', I: 'G C Am Ds', J: 'Em C G Ds' };
  for (tk in HAR) HAR[tk] = HAR[tk].split(' ');
  // guitar in swung eighths: 0..3 one string, c = a soft pluck of the three upper strings, . = let it ring
  var PICK = ['0.2132.1', '0.21.231', 'c..c..c.', '0.c.1.c.', '0123.21.'];
  // crate in eighths: O palm, x broom, s caps, - quiet broom
  var BEAT = { none: '', caps: 's.s.s.s.', soft: 'O-x-.Ox-', full: 'OsxsOOxs', half: 'O...x...', fill: 'O-xOx-xx' };
  // tune, lead, second voice, guitar pattern, beat, bars
  var SONG = [['I', 0, 0, 0, 'none', 4], ['A', 'me', 0, 0, 'soft', 8], ['D', 'gt', 0, 3, 'soft', 8], ['B', 'me', 'gt', 1, 'full', 8], ['A', 'gt', 0, 2, 'full', 8], ['J', 0, 0, 4, 'caps', 4], ['C', 'huyt', 0, 0, 'half', 8], ['B', 'gt', 'me', 1, 'soft', 8], ['D', 'me', 0, 3, 'full', 8], ['A', 'me', 'huyt', 1, 'full', 8], ['I', 0, 0, 2, 'half', 4], ['C', 'me', 0, 4, 'none', 8]];
  var ORDER = [0, 2, 1, 6, 5, 3, 8, 10, 4, 7, 9, 11];     // every second round walks another way
  var BPM = 80, SW = 0.59;

  var CAP = 9.4e6, KEEP = { dua: 1, moc: 1, tha: 1, tik: 1, trang: 1, bop: 1 };
  var WARM = ['dua', 'moc', 'tha', 'tik', 'bop', 'trang', 'ban', 'dia', 'coc', 'bot', 'ly', 'to', 'gt2', 'gt1', 'gt3', 'tram', 'thung', 'quet', 'lac_nap', 'me1', 'me2', 'huyt', 'chai', 'noi', 'soi', 'da', 'xeo', 'gion', 'dao', 'dzo', 'cuoi', 'in_bill', 'to_tien', 'may_tien', 'rau', 'hat', 'vun', 'xg', 'vo_oc', 'rot', 'sanh', 'xuc', 'khan', 'vung', 'chup', 'vo_tui', 'buom', 'uc', 'lon', 'psst', 'nhua', 'hut', 'go', 'muot', 'hop', 'bep', 'xay', 'khoa', 'coi', 'lua'];

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */
  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var env = { hour: 20, level: 0.4, rain: 0 }, cnt = { sfx: 0, amb: 0, mus: 0 }, loops = {}, lastPump = -1, rest = {}, breath = [1, 1], breathAt = 0;
    var rainLv = 0, singOn = 0, singNext = 25, singAt = 0, singBase = 1, mus = null, wantMus = false, climbN = -1, climbAt = -99;

    /* graph: amb, band -> under(duck) -> master(mute) -> limiter -> soft clip -> out ; sfx -> master ; two reverbs, before and after the duck */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    var clip = ctx.createWaveShaper(), cv = new Float32Array(4097), i;
    for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); cv[i] = (u < 0 ? -1 : 1) * (a < 0.23 ? a : 0.23 + 0.11 * Math.tanh((a - 0.23) / 0.11)); }
    clip.curve = cv; clip.connect(ctx.destination);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var master = gain(1, lim), sfx = gain(1, master), under = gain(1, master), amb = gain(0.7, under), band = gain(0, under), wetS = gain(1), wetU = gain(1), revOn = false;
    function reverb() {                                  // a narrow street, shutters down
      if (revOn) return; revOn = true;
      var sr = ctx.sampleRate, n = Math.round(1.15 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), i, s = 0; bq(x, 'lp', 3000, 0.6, sr); bq(x, 'hp', 220, 0.7, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] *= exp(-t * 5.8) * smooth(0.004, 0.03, t) * (1 - smooth(0.8, 1.15, t)); }
        [[0.013, 0.5], [0.021, 0.4], [0.034, 0.34], [0.049, 0.25], [0.071, 0.2]].forEach(function (e, k) { var p = Math.round((e[0] + c * 0.0023 * (k + 1)) * sr); x[p] += e[1] * 0.7; x[p + 1] += e[1] * 0.35; });
        for (i = 0; i < n; i++) s += x[i] * x[i]; s = 0.75 / Math.sqrt(s); for (i = 0; i < n; i++) d[i] = x[i] * s;
      }
      bytes += n * 8; [[wetS, sfx], [wetU, under]].forEach(function (w) { var v = ctx.createConvolver(); v.normalize = false; v.buffer = b; w[0].connect(v); v.connect(w[1]); });
    }

    /* ---- buffers, rendered in slices, dropped when old */
    function has(n) { return Object.prototype.hasOwnProperty.call(bufs, n); }
    function start(name) { var q = R[name], seed = 0x7e7; for (var i = 0; i < name.length; i++) seed = (seed * 31 + name.charCodeAt(i)) >>> 0; return { name: name, sr: q[0], it: q[1](q[0], rng(seed)) }; }
    function store(j, v) {
      var chs = Array.isArray(v) ? v : [v], b = ctx.createBuffer(chs.length, chs[0].length, j.sr), size = chs.length * chs[0].length * 4, c;
      for (c = 0; c < chs.length; c++) b.getChannelData(c).set(chs[c]);
      while (bytes + size > CAP) { var old = null, k; for (k in bufs) if (!bufs[k].n && !KEEP[k] && !pends.some(function (p) { return p.names.indexOf(k) >= 0; }) && (!old || bufs[k].used < bufs[old].used)) old = k; if (!old) break; bytes -= bufs[old].size; delete bufs[old]; }
      bytes += size; peakBytes = Math.max(peakBytes, bytes); bufs[j.name] = { b: b, size: size, n: 0, used: ++useN };
    }
    function buf(name) {
      if (has(name)) return bufs[name];
      var j = job && job.name === name ? job : start(name), s; if (job === j) job = null;
      do { s = j.it.next(); } while (!s.done); store(j, s.value); return bufs[name];
    }
    function want(name) { if (has(name)) return true; if (!(job && job.name === name) && queue.indexOf(name) < 0) queue.push(name); return false; }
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
    var MAX = { sfx: 52, amb: 30, mus: 48 };
    function voice(name, t, o) {                          // o: k kind, g, rate, pan, wet, lp, loop, to, at (attack), dur, rel, stop
      var k = o.k || 'sfx'; if (cnt[k] >= MAX[k]) return null;
      var B0 = buf(name), s = ctx.createBufferSource(), g = gain(1), nodes = [s, g], head = s, out = g, G = num(o.g, 1); B0.n++; B0.used = ++useN;
      t = Math.max(t, ctx.currentTime); s.buffer = B0.b; s.playbackRate.value = o.rate || 1;
      if (o.lp) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; s.connect(f); head = f; nodes.push(f); }
      head.connect(g);
      if ((o.pan || o.panner) && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = clamp(o.pan || 0, -1, 1); g.connect(out); nodes.push(out); }
      out.connect(o.to || (k === 'amb' ? amb : k === 'mus' ? band : sfx));
      if (o.wet) { reverb(); var w = gain(o.wet, o.wetTo || (k === 'sfx' ? wetS : wetU)); out.connect(w); nodes.push(w); }
      if (o.loop) s.loop = true;
      if (o.dur) { var a = o.at || 0.01, e = t + o.dur, rl = o.rel || 0.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(G, t + a); g.gain.setValueAtTime(G, Math.max(t + a, e - rl)); g.gain.linearRampToValueAtTime(0, Math.max(t + a, e - rl) + rl); } else g.gain.value = G;
      if (o.stop) { g.gain.setValueAtTime(G, t + o.stop - 0.05); g.gain.linearRampToValueAtTime(0, t + o.stop); }
      cnt[k]++;
      s.onended = function () { s.onended = null; cnt[k]--; B0.n--; for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} } };
      s.start(t, o.offset || 0); if (o.dur) s.stop(t + o.dur + 0.06); else if (o.stop) s.stop(t + o.stop + 0.02);
      return { s: s, g: g, f: o.lp ? nodes[2] : null, p: out !== g ? out : null, t: t };
    }

    /* ---- one-shots: first a list, then the buffers, then the clock */
    function lay(fn, g, k) { var L = []; fn(function (name, at, gn, rate, pan, wet, o) { L.push([name, at, gn * g, rate || 1, pan || 0, wet || 0, o || {}]); }, r, k || 0); return L; }
    function spill(L, t, p, pitch) {
      L.forEach(function (q) {
        var o = q[6], w = { g: q[2], rate: q[3] * pitch, pan: clamp(q[4] + p, -1, 1), wet: q[5], lp: o.lp, loop: o.loop, k: 'sfx' }; if (o.dur) { w.dur = o.dur; w.at = o.fade[0]; w.rel = o.fade[1]; }
        var a = voice(q[0], t + q[1], w); if (a && o.bend) { a.s.playbackRate.setValueAtTime(w.rate, a.t + 0.25); a.s.playbackRate.linearRampToValueAtTime(w.rate * st(o.bend), a.t + o.dur); }
      });
    }
    function names(L) { var o = {}; L.forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); }
    function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
    var lastAt = {}, pends = [], dens = 0, densAt = 0;
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    function fire(key, fn, o, k, thin, g) {
      var asked = ctx.currentTime, t = num(o.at, asked); if (t - (lastAt[key] === undefined ? -9 : lastAt[key]) < 0.04) return; lastAt[key] = t;
      var L = lay(fn, db(key) * g * clamp(num(o.gain, 1), 0, 1.6), k), N; if (thin) L = L.filter(function (q) { return q[0] !== 'ban'; }).slice(0, dens > 6 && Math.floor(dens * 97) % 2 ? 1 : 2); N = names(L);
      function go() { if (ctx.currentTime - asked < 0.6) spill(L, t, clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3)); }
      if (opt.sync || N.every(has)) go();
      else { pends.push({ names: N, go: go }); N.reverse().forEach(function (n) { if (has(n) || job && job.name === n) return; var i = queue.indexOf(n); if (i >= 0) queue.splice(i, 1); queue.unshift(n); }); }
    }
    self.play = function (name, o) {
      o = o || {}; if (!own(ONE, name)) { if (!own(ALIAS, name)) return false; name = ALIAS[name]; }
      var t = ctx.currentTime, k = 0; if (name === 'chon') { k = climbN = typeof o.n === 'number' && isFinite(o.n) ? clamp(Math.round(o.n), 0, 11) : t - climbAt > 6 ? 0 : Math.min(11, climbN + 1); climbAt = t; } else if (name === 'bo' || name === 'page' || name === 'tick') climbAt = -99;
      if (name === 'do') self.duck(1500); fire(name === 'chon' ? 'chon' : name, ONE[name], o, k, false, 1); return true;
    };
    self.drop = function (kind, o) {
      o = o || {}; if (!own(DROP, kind)) kind = 'khac'; var t = num(o.at, ctx.currentTime); climbAt = -99; dens = dens * exp(-Math.max(0, t - densAt) / 0.5) + 1; densAt = t;
      fire('@' + kind, DROP[kind], o, 0, dens > 3.5, 1 / Math.sqrt(Math.max(1, dens * 0.6)));
    };
    self.prepare = function (id) { var f = own(ONE, id) ? ONE[id] : own(DROP, id) ? DROP[id] : own(ALIAS, id) ? ONE[ALIAS[id]] : null; if (f) names(lay(f, 1)).forEach(want); };
    self.pending = function () { return pends.length > 0; };

    /* ---- small lives outside */
    function A(name, t, g, rate, pan, wet, lp, more) { var o = { k: 'amb', g: g, rate: rate, pan: pan, wet: wet, lp: lp }; for (var q in more) o[q] = more[q]; return voice(name, t, o); }
    function bike(t) {
      if (!want('may1')) return; var v = 6 + r() * 5, d = 13 + r() * 16, dir = r() < 0.5 ? -1 : 1, half = 3.4 + r(), n = 18, rate = 0.86 + r() * 0.4, i;
      var o = voice('may1', t, { k: 'amb', g: 0, rate: rate, lp: 900, panner: true, loop: true, offset: r() * 2, stop: half * 2 + 0.1, wet: 0.2 }); if (!o) return; o.g.gain.cancelScheduledValues(0); o.g.gain.setValueAtTime(0, o.t);
      for (i = 0; i <= n; i++) { var u = i / n * 2 - 1, tt = u * half, x = v * tt, q = Math.sqrt(x * x + d * d), at = o.t + tt + half + 0.001, dop = 1 / (1 + (x * v / q) / 343 * 1.2), gg = 0.4 * pow(5 / q, 0.95) * pow(Math.cos(u * PI / 2), 0.8), cut = clamp(5200 * 7 / q, 420, 3000); if (i) { o.g.gain.linearRampToValueAtTime(i === n ? 0 : gg, at); o.f.frequency.linearRampToValueAtTime(cut, at); o.s.playbackRate.linearRampToValueAtTime(rate * dop, at); if (o.p) o.p.pan.linearRampToValueAtTime(dir * x / q * 0.8, at); } }
    }
    var KA = [0, 3, 5, 7, 10, 12], kp = 2, kEnd = 0;       // the neighbour: five notes of feeling, an echo box, always a little flat
    function sing(now) {
      if (!want('ca')) return;
      while (singAt < now + 0.5 && singAt < singOn) {
        var n = 4 + Math.floor(r() * 4), t = singAt, i, fade = smooth(0, 4, singAt - kEnd) * (1 - smooth(-5, 0, singAt - singOn));
        for (i = 0; i < n; i++) {
          kp = clamp(kp + [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)], 0, 5); if (i === n - 1) kp = [0, 3, 2][Math.floor(r() * 3)];
          var long = i === n - 1, d = long ? 1.7 + 0.7 * r() : [0.42, 0.42, 0.84, 0.63][Math.floor(r() * 4)], q = singBase * st(KA[kp] - 5 - 0.22 - (kp > 3 ? 0.3 : 0)), g = 0.027 * fade * (0.8 + 0.3 * r()), e;
          for (e = 0; e < 3; e++) { var v = A('ca', t + e * 0.33, g * [1, 0.42, 0.18][e], q, 0.45 - 0.2 * e, 0.8, [1150, 850, 650][e], { dur: d + 0.12, at: 0.05, rel: 0.12 }); if (v && !e) { v.s.playbackRate.setValueAtTime(q * st(-1.2), v.t); v.s.playbackRate.linearRampToValueAtTime(q, v.t + (long ? 0.3 : 0.09)); } }
          t += d;
        }
        for (i = singAt; i < t && want('thung'); i += 0.84) { A('thung', i, 0.026 * fade, 1.1, 0.45, 0.4, 420); A('tram', i + 0.42, 0.03 * fade, st(-5 + (r() < 0.3 ? 7 : 0)), 0.45, 0.3, 480); }
        singAt = t + 0.6 + 1.2 * r();
      }
    }

    /* ---- long loops: start when first heard, end when silent */
    function loop(name, level, cut, tc, src, rate) {
      var L = loops[name], now = ctx.currentTime; if (level < 0.0008) level = 0;
      if (!L) {
        src = src || name; if (!level || !want(src)) return; var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, amb), e = bufs[src]; e.n++; e.used = ++useN;
        s.buffer = e.b; s.loop = true; s.playbackRate.value = rate || 1; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = cut; s.connect(f); f.connect(g); s.start(now, r() * e.b.duration); g.gain.setValueAtTime(0, now); L = loops[name] = { s: s, f: f, g: g, v: 0, c: cut, off: 0, e: e, rate: rate || 1 };
      }
      if (Math.abs(level - L.v) > 0.01 * Math.max(level, L.v) + 1e-5) { L.g.gain.setTargetAtTime(level, now, tc || 0.8); L.v = level; }
      if (Math.abs(cut - L.c) > 0.02 * L.c) { L.f.frequency.setTargetAtTime(cut, now, tc || 0.8); L.c = cut; }
      if (level) L.off = 0; else if (!L.off) L.off = now + 8 * (tc || 0.8);
      else if (now > L.off) { delete loops[name]; L.s.onended = function () { L.e.n--; try { L.s.disconnect(); L.f.disconnect(); L.g.disconnect(); } catch (e) {} }; L.s.stop(now + 0.02); }
    }

    function air(now) {
      var dt = lastPump < 0 ? 0.2 : Math.min(0.6, now - lastPump); if (lastPump >= 0 && dt <= 0) return; lastPump = now;
      var h = env.hour, lv = env.level, at = now + 0.05, i, t;
      function hit(rate, key, gap) { if (dt <= 0 || r() >= 1 - exp(-rate * dt) || key && now < (rest[key] || 0)) return false; if (key) rest[key] = now + gap; return true; }
      if (now > breathAt) { breath = [0.6 + 0.75 * r(), 0.6 + 0.75 * r()]; breathAt = now + 2 + 3.5 * r(); ['dam', 'dam2', 'dam3', 'ngo', 'ngo2'].forEach(function (n) { if (loops[n]) loops[n].s.playbackRate.setTargetAtTime(loops[n].rate * (0.93 + 0.14 * r()), now, 1.2); }); }   // the loops never run at the same speed twice
      rainLv += clamp(env.rain - rainLv, -0.25 * dt, 0.25 * dt);
      var dry = 1 - 0.8 * smooth(0.1, 0.7, rainLv), cw = curve(H.crowd, h) * (0.45 + 0.55 * lv) * (0.7 + 0.3 * dry), city = 0.075 + 0.035 * curve(H.city, h), far = 520 + 800 * curve(H.city, h);
      loop('ngo', city * breath[0], far, 1.6); loop('ngo2', city * 0.8 * breath[1], far * 0.85, 1.6, 'ngo', 0.8129);
      loop('dam', 0.135 * cw * breath[1], 1500 + 1100 * lv, 1.6); loop('dam2', 0.13 * cw * breath[0], 800 + 900 * lv, 1.6, 'dam', 0.8373); loop('dam3', 0.09 * cw * smooth(0.45, 1, lv) * breath[1], 2100, 1.6, 'dam', 1.137);   // the louder the later
      loop('de', 0.017 * curve(H.crick, h) * dry, 4300, 2); loop('mua', 0.15 * pow(rainLv, 1.2), 1700 + 2300 * rainLv, 1.2);
      if (hit(curve(H.bikes, h))) bike(at);
      if (hit(curve(H.wash, h), 'rua', 5) && want('rua')) { var p = 0.55, n = 1 + Math.floor(3 * r()); for (i = 0; i < n; i++) A('rua', at + 1.25 * i, 0.055 + 0.03 * r(), 0.88 + 0.24 * r(), p, 0.5, 2300); }
      if (hit(cw * (0.05 + 0.26 * lv)) && want('coc')) { p = r() * 1.6 - 0.8; n = 1 + Math.floor(r() * 3); for (i = 0, t = at; i < n; i++) { A('coc', t, 0.035 + 0.03 * r(), 0.85 + 0.45 * r(), p, 0.45, 3200); t += 0.05 + 0.22 * r(); } }
      if (hit(cw * (0.02 + 0.2 * lv), 'cuoi', 2) && want('cuoi')) { p = r() * 1.6 - 0.8; n = r() < lv ? 2 : 1; for (i = 0; i < n; i++) A('cuoi', at + 0.3 * i * r(), 0.032 + 0.03 * lv, 0.72 + 0.65 * r(), clamp(p + 0.3 * i, -1, 1), 0.5, 1900); }
      if (hit(cw * 0.05 * smooth(0.25, 0.9, lv), 'dzo', 16) && want('dzo')) { A('dzo', at, 0.075, 0.9 + 0.2 * r(), r() * 1.2 - 0.6, 0.6, 1300); }        // another table
      if (hit(cw * (0.5 + 0.4 * lv))) { p = r() * 1.8 - 0.9; n = 1 + Math.floor(2.4 * r()); for (i = 0, t = at; i < n; i++) { var who = 'lam' + (1 + Math.floor(3 * r())); if (!want(who)) break; A(who, t, (0.03 + 0.04 * r()) * (0.8 + 0.4 * lv), 0.74 + 0.62 * r(), clamp(i % 2 ? p + 0.35 : p, -1, 1), 0.4, 1500 + 900 * r()); t += 1.1 + 0.9 * r(); } }   // nearer voices, never the same twice
      // karaoke: forty seconds of courage, a minute of mercy; it keeps quiet while our own band plays
      var kk = curve(H.sing, h) * (rainLv > 0.3 || wantMus ? 0 : 1);
      if (now > singOn) { if (kk > 0.2 && now > singNext) { kEnd = singAt = now + 0.2; singOn = now + 38 + 30 * r(); singNext = singOn + 45 + 50 * r(); singBase = st(-3 + 5 * r()); } } else if (kk > 0) sing(now);
    }

    /* ---- the band */
    function M(name, t, g, rate, pan, wet, more) { var o = { k: 'mus', g: g, rate: rate, pan: pan, wet: wet }; for (var q in more) o[q] = more[q]; return voice(name, t, o); }
    function semi(d) { return [0, 2, 4, 5, 7, 9, 11][((d % 7) + 7) % 7] + 12 * Math.floor(d / 7); }
    function gt(s, t, g, pan) { var f = 196 * st(s), n = f < 170 ? 0 : f < 295 ? 1 : 2, b = [130.81, 220, 392][n]; return M('gt' + (n + 1), t, g * [0.9, 0.95, 1][n], f / b, pan, 0.14); }
    var lastN = {};
    var PLAY = {                                          // s = semitones from G3
      me: function (s, t, len, g) {
        var f = 196 * st(s), hi = f > 500, q = f / (hi ? 622.25 : 392), o = M(hi ? 'me2' : 'me1', t, g * (s > 19 ? 0.29 : 0.36), q, 0.14, 0.24, { dur: Math.min(len * 0.93 + 0.05, 2.1), at: 0.03, rel: 0.09 }); if (!o) return;
        var p = o.s.playbackRate, from = lastN.me; if (from !== undefined && from !== s && Math.abs(from - s) < 5 && r() < 0.35) { p.setValueAtTime(q * st(from > s ? 1 : -1), o.t); p.linearRampToValueAtTime(q, o.t + 0.06); } lastN.me = s;
      },
      gt: function (s, t, len, g) { if (len > 0.7 && r() < 0.25) gt(s - 2, t - 0.07, g * 0.5, 0.1); gt(s, t, g * 0.95, 0.12); if (len > 1 && r() < 0.35) gt(s - 12, t + 0.012, g * 0.4, 0.05); },
      huyt: function (s, t, len, g) {
        var q = 196 * st(s + 12) / 1046.5, o = M('huyt', t, g * 0.15, q, -0.16, 0.4, { dur: Math.min(len * 0.97 + 0.06, 2.1), at: 0.045, rel: 0.12 }); if (!o) return;
        var p = o.s.playbackRate, from = lastN.huyt; if (from !== undefined && from !== s && Math.abs(from - s) < 8 && r() < 0.6) { p.setValueAtTime(q * st(clamp(from - s, -2.5, 2.5)), o.t); p.linearRampToValueAtTime(q, o.t + 0.09); } lastN.huyt = s;
      }
    };
    function section() {
      var i = mus.sec % SONG.length, q = SONG[Math.floor(mus.sec / SONG.length) % 2 ? ORDER[i] : i].slice(); mus.sec++;
      if (mus.sec > SONG.length) {                        // later rounds: other hands, other patterns
        if (q[1]) { if (r() < 0.55) q[1] = ['me', 'gt', 'huyt'][Math.floor(r() * 3)]; q[2] = r() < 0.3 ? ['gt', 'huyt', 'me'][Math.floor(r() * 3)] : 0; if (q[2] === q[1]) q[2] = 0; if (q[0] === 'B' && q[1] === 'huyt') q[1] = 'gt'; }
        q[3] = Math.floor(r() * PICK.length); if (q[4] !== 'none' && r() < 0.4) q[4] = ['soft', 'full', 'half', 'caps'][Math.floor(r() * 4)];
      }
      mus.s = q; mus.k = 0; mus.n = q[5]; mus.var = mus.sec > SONG.length ? 1 : 0;
    }
    function bar() {
      if (mus.k >= mus.n) section();
      var q = mus.s, k = mus.k++, T = 60 / BPM, t0 = mus.t0, har = HAR[q[0]], c = CH[har[k % har.length]], nx = mus.k < mus.n ? CH[har[mus.k % har.length]] : CH.G, end = k === mus.n - 1, i, line = TUNE[q[0]] && TUNE[q[0]][k];
      function h(a) { return (r() - 0.5) * (a || 0.014); }
      function at(b) { var e = Math.floor(b), f = b - e; return t0 + T * (e + (f < 0.5 ? f * 2 * SW : SW + (f - 0.5) * 2 * (1 - SW))); }                    // swing
      if (line && mus.var) line = line.reduce(function (a, n) { if (n[2] >= 1.5 && n[2] <= 2.5 && r() < 0.3) a.push([n[0], n[1], n[2] - 0.5], [n[0] + n[2] - 0.5, n[1], 0.5]); else a.push(n); return a; }, []);   // says it again in other words
      if (line) line.forEach(function (n) {
        if (mus.var && n[0] % 1 && n[2] <= 0.5 && r() < 0.18) return; var len = at(n[0] + n[2]) - at(n[0]), acc = (n[0] % 1 ? 0.88 : 1) * v(r, 0.08), s = semi(n[1]) + 12, late = 0.012 + h(0.02);
        PLAY[q[1]](s, at(n[0]) + late, len, 0.5 * acc); if (q[2] && !(n[0] % 1 && r() < 0.6)) PLAY[q[2]](q[2] === 'gt' ? s - 12 : s, at(n[0]) + late + 0.02, len, 0.24 * acc);
      });
      // guitar: a hand, not a machine – notes fall out, chords are rolled
      var pk = PICK[q[3]], busy = line && line.length > 4 && q[1] === 'gt' ? 0.6 : 0.93; if (q[0] === 'C' && !q[2] && k === 7) pk = PICK[4];
      for (i = 0; i < 8; i++) {
        var ch = pk[i], g = (i ? 0.2 : 0.25) * v(r, 0.14) * (line ? 1 : 1.35); if (ch === '.' || i && r() > busy) continue; var t = at(i / 2) + h();
        if (ch === 'c') for (var j = 2; j < 5; j++) gt(c[j], t + 0.013 * (j - 2) + h(0.004), g * (0.7 + 0.08 * j), -0.32); else gt(c[1 + +ch], t, g, -0.36 + 0.05 * +ch);
      }
      // bass: root, push, a step towards the next room
      M('tram', t0 + h(0.01), 0.42, 196 * st(c[0]) / 82.41, 0, 0.03, { dur: 1.35 * T, at: 0.004, rel: 0.12 }); if (q[4] !== 'none') {
        M('tram', at(1.5) + h(0.01), 0.27, 196 * st(c[0] + (c[0] < -16 ? 12 : r() < 0.6 ? 7 : -5)) / 82.41, 0, 0.03, { dur: 0.45 * T, at: 0.004, rel: 0.08 }); M('tram', at(2) + h(0.01), 0.35, 196 * st(c[0] + (r() < 0.5 && c[0] < -14 ? 7 : 0)) / 82.41, 0, 0.03, { dur: 1.3 * T, at: 0.004, rel: 0.12 });
        if (r() < 0.55 && nx[0] !== c[0]) M('tram', at(3.5) + h(0.01), 0.24, 196 * st(nx[0] + (nx[0] > c[0] ? -2 : 2)) / 82.41, 0, 0.03, { dur: 0.42 * T, at: 0.004, rel: 0.06 });
      }
      // crate, broom, caps
      var bt = end && BEAT[q[4]] && q[4] !== 'caps' && r() < 0.7 ? BEAT.fill : BEAT[q[4]]; for (i = 0; bt && i < 8; i++) {
        ch = bt[i]; t = at(i / 2) + h(0.01); g = v(r, 0.16); if (ch === 'O') M('thung', t, (i ? 0.24 : 0.34) * g, 1, 0.05, 0.05); else if (ch === 'x') M('quet', t, 0.17 * g, 1, 0.2, 0.08); else if (ch === '-') M('quet', t, 0.05 * g, 1.2, 0.2, 0.06); if (ch === 's' || env.level > 0.6 && i % 2 === 0 && ch !== '.') M('lac_nap', t, 0.05 * g, v(r, 0.03), 0.42, 0.06);
      }
      // rests are answered by a chopstick on beer bottles
      if ((!line || !line.length || end && line.length < 2) && r() < 0.75) { var ns = c.slice(2), u = r() < 0.5; for (i = 0; i < 3; i++) M('chai', at([1.5, 2, 3][i]) + h(), 0.13 * v(r, 0.15), 196 * st(ns[u ? i : 2 - i] + 12) / 783.99, 0.4 - 0.12 * i, 0.25); }
      mus.t0 += 4 * T;
    }
    self.music = function (b) {
      var t = ctx.currentTime, p = band.gain; if (!!b === wantMus) return; wantMus = !!b; p.cancelScheduledValues(t);
      if (b) { if (!mus) mus = { sec: 0, k: 0, n: 0 }; mus.t0 = Math.max(mus.t0 || 0, t + 0.15); p.setTargetAtTime(num(opt.musicGain, 0.158), t, 0.35); } else p.setTargetAtTime(0, t, 0.3);
    };
    var BAND = ['gt1', 'gt2', 'gt3', 'tram', 'thung', 'quet', 'lac_nap', 'me1', 'me2', 'huyt', 'chai'];
    function play() { if (!wantMus) return; if (!opt.sync && !BAND.map(want).every(Boolean)) return; var t = ctx.currentTime; if (mus.t0 < t - 0.05) mus.t0 = t + 0.1; while (mus.t0 < t + 0.7) bar(); }   // nobody starts before everybody is seated

    /* ---- public */
    self.pump = function () { var t = ctx.currentTime; if (self.airOn !== false) air(t); play(); };
    self.set = function (o) { if (!o) return; env.hour = ((num(o.hour, env.hour) % 24) + 24) % 24; env.level = clamp(num(o.level, env.level), 0, 1); if ('rain' in o) env.rain = clamp(num(o.rain, o.rain === true ? 0.5 : 0), 0, 1); self.airOn = true; };
    self.duck = function (ms, to) { var t = ctx.currentTime, p = under.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.35), t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); };
    self.mute = function (b, now) { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice; self.sing = function () { singNext = 0; }; self.airOn = false;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx, amb: cnt.amb, mus: cnt.mus, loops: Object.keys(loops), buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), music: wantMus ? 'on ' + (mus.s ? mus.s[0] + ':' + mus.k : '') : '', rain: rainLv, step: climbN }; };
  }

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, lastEnv = null, waiting = [], wantMusic = false, seen = -1, stuck = 0, fast = 0;
  function safe(f) { try { return f(); } catch (e) { if (Cua.Sound && Cua.Sound.debug && root.console) console.warn('Cua.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }   // also from iOS 'interrupted'; refused: the next touch tries again
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function onState() {
    if (!ctx) return;
    if (ctx.state === 'running') { started = true; if (hidden() || muted) return; safe(function () { eng.music(wantMusic); }); startTimers(); var n = clock(), w = waiting; waiting = []; w.forEach(function (q) { if (n - q[2] < 600) now(q[0], q[1], q[3]); }); }
    else { stopTimers(); if (ctx.state === 'suspended' && started && wanted && !muted && !hidden()) resume(); }
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    if (ctx.currentTime === seen) { if (++stuck === 12) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; }   // iOS: 'running' with a frozen clock
    stuck = 0; seen = ctx.currentTime; safe(eng.pump);
  }
  function startTimers() { if (!timer) { timer = setInterval(tick, 180); tick(); } if (!warmTimer) warmTimer = setTimeout(warmStep, 30); }
  function stopTimers() { clearInterval(timer); timer = 0; clearTimeout(warmTimer); warmTimer = 0; }
  function warmStep() { var more = false; safe(function () { more = eng.slice(eng.pending() ? 9 : 4); }); warmTimer = setTimeout(warmStep, eng.pending() ? 0 : more ? 24 : 300); }
  function now(kind, a, o) { safe(function () { if (kind === 's') eng.drop(a, o); else eng.play(a, o); if (eng.pending()) { clearTimeout(warmTimer); warmTimer = setTimeout(warmStep, 0); } }); }
  function ask(kind, a, o) { if (!eng || muted || hidden()) return; if (ctx.state !== 'running') { waiting.push([kind, a, clock(), o]); if (waiting.length > 4) waiting.shift(); return; } now(kind, a, o); }
  function onVis() { if (!ctx || !wanted) return; if (hidden()) { stopTimers(); suspend(); } else if (!muted) resume(); }
  function onTouch() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }
  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; }
      try {
        if (root.navigator && navigator.audioSession && navigator.audioSession.type === 'auto') safe(function () { navigator.audioSession.type = 'ambient'; });   // mixes with their own music, obeys the silent switch
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
        eng = new Engine(ctx); eng.warm(); eng.mute(muted, true); if (lastEnv) eng.set(lastEnv);
      } catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  Cua.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), drops: Object.keys(DROP), debug: false,
    setMuted: function (b) { muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); } },
    play: function (n, o) { ask('p', n, o); },
    drop: function (kind, o) { ask('s', kind, o); },
    prepare: function (id) { if (eng) safe(function () { eng.prepare(id); }); },
    ambience: function (o) { if (!o) return; if (eng) safe(function () { eng.set(o); }); else { lastEnv = lastEnv || {}; for (var k in o) lastEnv[k] = o[k]; } },
    music: function (b) { wantMusic = !!b; if (eng && ctx.state === 'running' && !muted) safe(function () { eng.music(wantMusic); eng.pump(); }); },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _DROP: DROP, _ONE: ONE, _TRIM: TRIM, _T: { TUNE: TUNE, CH: CH, HAR: HAR }
  };
})(typeof window !== 'undefined' ? window : globalThis);
