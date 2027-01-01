/* Tổ trưởng phá án – An.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), played with a few nodes each.
 *   An.Sound.unlock()                       inside a tap / click / key handler, as often as you like
 *   An.Sound.setMuted(b) .isMuted()
 *   An.Sound.play(name [, {gain, pitch, pan, n}])      names: An.Sound.names. nhac: give every neighbour a pitch (0.7 uncle … 1.35 child). sao: n = length of the streak
 *   An.Sound.ambience(tension 0..1 | false)            the block at night; false = silence
 *   An.Sound.music(true | 'dieutra' | 'replay' | 'thang' | false)    a change crossfades in 0.3 s; true = 'dieutra'
 *   An.Sound.duck(ms = 1500; 0 = back now)  .prepare(name) renders ahead of time (after unlock)
 * The last node is a soft clipper that cannot exceed -9.3 dBFS. Buffers stay under 10 MB (least recently used ones go). No exception leaves this file.
 * Engine shared with ../cua/js/sound.js. */
(function (root) {
  'use strict';
  var An = root.An = root.An || {};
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
  // a throat: pulses through three vowel formants. f0(t) Hz, am(t), F(t) -> [f1, f2, f3], air = breath
  function throat(x, sr, r, at, len, f0, am, F, air) {
    var o = Math.round(at * sr), n = Math.min(x.length - o, Math.round(len * sr)), ph = 0, i, k, y = new Float32Array(n), lp = 0;
    for (i = 0; i < n; i++) { var t = i / sr; ph += f0(t) / sr; if (ph >= 1) ph -= 1; var g = ph < 0.6 ? sin(PI * ph / 0.6) * sin(PI * ph / 0.6) : 0; lp += (g - lp) * 0.5; y[i] = (g - lp) * 3 + (r() - 0.5) * air; }
    [1, 0.75, 0.35].forEach(function (a, q) { var z = new Float32Array(y); sweep(z, sr, function (t) { return F(t)[q]; }, [5, 8, 9][q]); for (k = 0; k < n; k++) x[o + k] += z[k] * a * am(k / sr) * Math.min(1, k / 60, (n - k) / 120); });
    return x;
  }

  /* ---- the band */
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
  var MUTE = { nf: 2600, odd: 0, base: 0.3, atk: 0.028, sus: 0.72, vr: 5.2, va: 0.1, vp: 0.006, scoop: 0.022, open: 0.45, air: 0.1 }, MEL = { nf: 2300, odd: 1, base: 1, atk: 0.04, sus: 0.9, vr: 4.7, va: 0.085, vp: 0.0012, scoop: 0.01, open: 0.72, air: 0.06 };
  var CUP = [[1250, 420, 1.5], [2500, 600, 1.1], [520, 200, 0.35]], ME = [[1050, 300, 0.5], [3600, 2200, -0.55]];
  R.ken1 = [B, reed(349.23, 1.9, 0.85, CUP, MUTE)]; R.ken2 = [B, reed(523.25, 1.9, 0.85, CUP, MUTE)];   // trumpet with a cup in its bell
  R.me1 = [B, reed(392, 1.8, 1.05, ME, MEL)]; R.me2 = [B, reed(622.25, 1.8, 1.05, ME, MEL)];             // melodica
  function bau(f) {                                       // đàn bầu: one string, touched at a node, amplified through an old radio
    return function* (sr, r) {
      var x = buf0(2.3, sr), a = [1, 0.5, 0.3, 0.1, 0.07, 0.03]; for (var n = 0; n < 6; n++) { mode(x, sr, 0, f * (n + 1), a[n], 2.9 / (1 + 0.5 * n), 0, 0.005); mode(x, sr, 0, f * (n + 1) * 1.0009, a[n] * 0.35, 2.4 / (1 + 0.5 * n), 0.9, 0.012); }
      yield; mix(x, burst(r, sr, 0.014, 0.001, 'bp', 2700, 1, 2), 0.2); mode(x, sr, 0, f / 2, 0.2, 0.09, 0, 0.003); bq(x, 'hp', 180, 0.7, sr); return done(drive(scale(x, 0.7 / peak(x)), 1.3), sr, 0.0015, 0.4);
    };
  }
  R.bau1 = [B, bau(392)]; R.bau2 = [B, bau(659.26)];
  R.moc = [S, function* (sr, r) {                         // warm bar, soft mallet (D5)
    var x = buf0(0.95, sr); modes(x, sr, 0, 587.33, [[1, 1, 0.9, 0.002], [2.003, 0.2, 0.5], [3.99, 0.2, 0.22], [6.1, 0.05, 0.1]], 1); mix(x, burst(r, sr, 0.006, 0.0008, 'bp', 1900, 0.9, 2), 0.16); return done(x, sr, 0.001, 0.2);
  }];
  R.thung = [LOW, function* (sr, r) { var x = buf0(0.3, sr); tone(x, sr, 0, 0.26, function (t) { return 82 + 55 * exp(-45 * t); }, dec(0.22)); modes(x, sr, 0, 210, [[1, 0.4, 0.1, 0.002], [1.83, 0.25, 0.07, 0.002]], 1); mix(x, burst(r, sr, 0.03, 0.002, 'lp', 900, 0.7, 3), 0.4); return done(x, sr, 0.002, 0.05); }];
  R.xoa = [S, function* (sr, r) {                         // brush drawn round the skin
    var x = hiss(r, sr, 0.62, 0, function (t) { return 2300 + 1500 * sin(PI * t / 0.62); }, 0.7, function (t) { return pow(hump(0, 0.62, t), 1.4) * (0.86 + 0.14 * sin(TAU * 23 * t)); }); return done(x, sr, 0.01, 0.05);
  }];
  R.quet = [S, function* (sr, r) { var x = hiss(r, sr, 0.22, 'bp', 3100, 0.55, function (t) { return smooth(0, 0.004, t) * exp(-24 * t) + 0.2 * smooth(0.01, 0.04, t) * exp(-13 * t); }); modes(x, sr, 0.002, 215, [[1, 0.1, 0.08, 0.002], [1.6, 0.07, 0.06, 0.002]], 1); return done(x, sr, 0.001, 0.04); }];   // brush tap
  R.hat = [S, function* (sr, r) { var x = hiss(r, sr, 0.085, 'hp', 5200, 0.8, function (t) { return smooth(0, 0.002, t) * exp(-62 * t); }); modes(x, sr, 0, 3900, [[1, 0.1, 0.04], [1.37, 0.08, 0.035]], 1); return done(x, sr, 0.001, 0.02); }];   // the foot closes the hi-hat
  R.bung = [S, function* (sr, r) {                        // finger snap in a stairwell
    var x = buf0(0.16, sr); mix(x, burst(r, sr, 0.05, 0.0006, 'bp', 1750, 2.4, 3), 1); mix(x, burst(r, sr, 0.03, 0.001, 'bp', 2900, 1.6, 3), 0.5); mix(x, burst(r, sr, 0.02, 0.004, 'bp', 900, 1, 2), 0.3); modes(x, sr, 0.001, 1480, [[1, 0.3, 0.05]], 1); return done(x, sr, 0.0008, 0.03);
  }];

  /* ---- hands, feet, things */
  R.tik = [S, function* (sr, r) { var x = buf0(0.07, sr); modes(x, sr, 0, 1320, [[1, 1, 0.035, 0.0008], [2.6, 0.3, 0.018]], 1); mix(x, burst(r, sr, 0.003, 0.0003, 'bp', 3000, 1, 2), 0.3); return done(x, sr, 0.0005, 0.01); }];
  R.trang = [S, function* (sr, r) { var x = hiss(r, sr, 0.32, 0, function (t) { return 1200 + 6000 * t; }, 0.9, function (t) { return hump(0, 0.32, t) * (0.75 + 0.25 * sin(TAU * 41 * t)); }); mix(x, burst(r, sr, 0.03, 0.002, 'bp', 2400, 0.8, 2), 0.5, 0.25 * sr); return done(x, sr, 0.004, 0.04); }];
  R.bop = [S, function* (sr, r) { var x = buf0(0.13, sr); tone(x, sr, 0, 0.09, function (t) { return 400 + 1300 * smooth(0, 0.07, t); }, function (t) { return hump(-0.01, 0.09, t); }, 0.12); return done(x, sr, 0.002, 0.02); }];
  R.o = [B, function* (sr, r) {                           // "ơ!" – lifted by the collar
    var x = buf0(0.3, sr); throat(x, sr, r, 0, 0.27, function (t) { return 300 + 210 * smooth(0, 0.09, t) + 60 * smooth(0.12, 0.25, t) + 6 * sin(TAU * 31 * t); }, function (t) { return smooth(0, 0.014, t) * (1 - smooth(0.13, 0.26, t)); }, function (t) { return [560 + 130 * smooth(0, 0.1, t), 1280 + 90 * t, 2650]; }, 0.1); return done(x, sr, 0.003, 0.03);
  }];
  R.hu = [B, function* (sr, r) {                          // the breath that leaves on landing
    var x = buf0(0.17, sr); throat(x, sr, r, 0, 0.15, function (t) { return 250 - 420 * t; }, function (t) { return smooth(0, 0.01, t) * exp(-16 * t); }, function (t) { return [430 - 400 * t, 1050, 2400]; }, 0.7); return done(x, sr, 0.003, 0.03);
  }];
  R.dep = [S, function* (sr, r) {                         // plastic sandal on tiled floor: tẹp
    var x = buf0(0.15, sr); mix(x, burst(r, sr, 0.05, 0.0012, 'bp', 980, 0.9, 3), 1); mix(x, burst(r, sr, 0.014, 0.0006, 'bp', 2600, 1, 2), 0.45); modes(x, sr, 0, 215, [[1, 0.5, 0.07, 0.002], [2.3, 0.3, 0.05, 0.001]], 1); mix(x, burst(r, sr, 0.03, 0.006, 'bp', 1700, 1, 2), 0.28, 0.07 * sr); return done(x, sr, 0.001, 0.03);
  }];
  R.bich = [S, function* (sr, r) {                        // body meets floor, softly
    var x = buf0(0.34, sr); tone(x, sr, 0, 0.28, function (t) { return 96 + 90 * exp(-40 * t); }, dec(0.2), 0.25); modes(x, sr, 0, 262, [[1, 0.5, 0.11, 0.002], [1.7, 0.35, 0.08, 0.002], [2.9, 0.16, 0.05]], 1); mix(x, burst(r, sr, 0.05, 0.002, 'bp', 600, 0.7, 3), 0.9); return done(x, sr, 0.002, 0.05);
  }];
  R.cong = [S, function* (sr, r) {                        // the switch of a tin flashlight: tạch, and the spring behind the battery
    var x = buf0(0.3, sr); mix(x, burst(r, sr, 0.005, 0.0003, 'bp', 3200, 0.9, 2), 0.7); modes(x, sr, 0, 1650, [[1, 0.5, 0.022], [1.9, 0.35, 0.016]], 1); mix(x, burst(r, sr, 0.007, 0.0003, 'bp', 2100, 0.8, 2), 1, 0.042 * sr); modes(x, sr, 0.042, 940, [[1, 0.8, 0.035], [2.3, 0.5, 0.025], [4.1, 0.25, 0.05]], 1); modes(x, sr, 0.045, 3350, [[1, 0.1, 0.22], [1.41, 0.06, 0.17]], 1); return done(x, sr, 0.0005, 0.05);
  }];
  R.chi = [S, function* (sr, r) {                         // pencil through a line of text: one quick stroke over paper teeth
    var n = Math.round(0.34 * sr), x = noise(n, r), g = 0, i; for (i = 0; i < n; i++) { if (i % 13 === 0) g = 0.35 + 0.65 * r(); var t = i / sr, v = pow(hump(-0.01, 0.34, t), 0.7); x[i] *= g * v * (0.8 + 0.2 * sin(TAU * 88 * t)); } var y = new Float32Array(x); sweep(x, sr, function (t) { return 2100 + 5200 * t; }, 1.1); bq(y, 'bp', 820, 1.3, sr); mix(x, y, 0.4); mix(x, burst(r, sr, 0.006, 0.0004, 'bp', 1500, 1, 2), 0.5); return done(x, sr, 0.002, 0.03);
  }];
  R.da_but = [S, function* (sr, r) {                      // felt marker, once round: the squeak follows the speed of the hand
    var x = hiss(r, sr, 0.62, 0, function (t) { return 2300 + 900 * sin(TAU * 1.7 * t); }, 0.9, function (t) { return 0.55 * pow(hump(0, 0.62, t), 0.6) * (0.72 + 0.28 * sin(TAU * 3.4 * t)); }), ph = 0, i;
    for (i = 0; i < x.length; i++) { var t = i / sr; ph += TAU * (1180 + 330 * sin(TAU * 1.7 * t - 0.6) + 50 * r()) / sr; x[i] += 0.2 * pow(hump(0.08, 0.56, t), 2) * (0.6 + 0.4 * sin(TAU * 57 * t)) * (sin(ph) + 0.3 * sin(2 * ph)); } return done(x, sr, 0.006, 0.05);
  }];
  R.go = [S, function* (sr, r) {                          // knuckle on a thick wooden door, a friendly "no"
    var x = buf0(0.3, sr); modes(x, sr, 0, 262, [[1, 0.75, 0.13, 0.002], [1.62, 0.75, 0.11, 0.002], [2.55, 0.6, 0.08, 0.0015], [4.1, 0.22, 0.04]], 1); mix(x, burst(r, sr, 0.014, 0.001, 'bp', 760, 0.9, 2), 0.35); bq(x, 'lp', 1900, 0.6, sr); return done(x, sr, 0.002, 0.05);
  }];
  R.suyt = [S, function* (sr, r) {                        // somebody whispers behind the paper; breath only, never a word
    var n = Math.round(0.62 * sr), x = noise(n, r), y = new Float32Array(x), z = new Float32Array(x), A = function (t) { return hump(0, 0.17, t) + 0.85 * hump(0.2, 0.36, t) + 0.9 * hump(0.37, 0.62, t); };
    sweep(x, sr, function (t) { return t < 0.18 ? 620 : t < 0.36 ? 480 : 700 - 300 * (t - 0.36); }, 3); sweep(y, sr, function (t) { return t < 0.18 ? 1750 : t < 0.36 ? 1250 : 1100 + 1500 * (t - 0.36); }, 5); bq(z, 'bp', 4700, 1.2, sr); for (var i = 0; i < n; i++) { var t = i / sr; x[i] = (x[i] * 0.8 + y[i] + 0.55 * z[i] * (hump(0, 0.07, t) + hump(0.19, 0.25, t) + 0.5 * hump(0.5, 0.62, t))) * A(t); } return done(x, sr, 0.005, 0.05);
  }];
  R.tac = [S, function* (sr, r) {                         // one step of the old wall clock
    var x = buf0(0.2, sr); mix(x, burst(r, sr, 0.004, 0.0003, 'bp', 2600, 1.2, 2), 0.7); modes(x, sr, 0, 1080, [[1, 0.9, 0.05], [1.71, 0.5, 0.035], [0.43, 0.5, 0.09, 0.002], [3.3, 0.2, 0.02]], 1); mix(x, burst(r, sr, 0.003, 0.0003, 'bp', 3300, 1, 2), 0.3, 0.018 * sr); return done(x, sr, 0.0005, 0.03);
  }];
  R.chuong = [B, function* (sr, r) {                      // its tired gong (A3, a little sour)
    var x = buf0(2.1, sr); modes(x, sr, 0, 220, [[1, 0.8, 2, 0.003], [1.008, 0.35, 1.7, 0.003], [2.76, 0.7, 1.3], [5.4, 0.35, 0.7], [8.9, 0.14, 0.35], [2, 0.25, 1.2]], 1); mix(x, burst(r, sr, 0.01, 0.0008, 'bp', 1400, 0.8, 2), 0.25); return done(x, sr, 0.001, 0.5);
  }];
  R.cau_dao = [S, function* (sr, r) {                     // the breaker drops, every lamp sighs out
    var x = buf0(0.95, sr), ph = 0, i; mix(x, burst(r, sr, 0.012, 0.0004, 'bp', 1500, 0.7, 2), 1.3); modes(x, sr, 0, 196, [[1, 1, 0.14, 0.001], [2.4, 0.7, 0.08], [4.7, 0.4, 0.06]], 1.1);
    for (i = 0; i < x.length; i++) { var t = i / sr, f = 30 + 170 * exp(-2.6 * t); ph += f / sr; var w = ph % 1; x[i] += 0.55 * exp(-4.2 * t) * smooth(0.01, 0.04, t) * (exp(-4 * w) * sin(TAU * 4 * w) + 0.4 * sin(TAU * ph)); } modes(x, sr, 0.3, 2900, [[1, 0.06, 0.25], [1.37, 0.04, 0.2]], 1); return done(x, sr, 0.0006, 0.15);
  }];
  R.o_ca_khu = [B, function* (sr, r) {                    // the whole block: "ồồồ..." as it does at every power cut
    var x = buf0(1.5, sr); for (var v = 0; v < 13; v++) { (function (f, at, len, k) { throat(x, sr, r, at, len, function (t) { return f * (1.06 - 0.2 * smooth(0.1, len, t)) * (1 + 0.008 * sin(TAU * (4 + k) * t)); }, function (t) { return 0.5 * smooth(0, 0.09, t) * (1 - smooth(len * 0.45, len, t)); }, function () { return [440 + 60 * k, 860 + 130 * k, 2500 + 200 * k]; }, 0.25); })(v % 3 ? 118 + 60 * r() : 215 + 80 * r(), 0.22 * r(), 0.75 + 0.45 * r(), r()); yield; } return done(x, sr, 0.01, 0.2);
  }];
  R.ket = [S, function* (sr, r) {                         // a floor tile, or a knee
    var x = buf0(0.34, sr), t = 0, k = 0; while (t < 0.28) { modes(x, sr, t, 720 + 380 * t, [[1, 0.6, 0.02, 0.0008], [2.1, 0.5, 0.016], [3.7, 0.25, 0.01]], hump(-0.03, 0.31, t) * (0.7 + 0.5 * r())); t += 0.0105 - 0.012 * t + 0.0015 * r(); k++; } return done(x, sr, 0.003, 0.03);
  }];
  R.dong = [B, function* (sr, r) {                        // brass: lips first, brightness after; A3
    var N = Math.round(1.5 * sr), x = new Float32Array(N), p = [0, 0, 0], det = [1, 1.0045, 0.9962], i, n, k, M = 24; for (i = 0; i < N; i++) {
      var t = i / sr, a = smooth(0, 0.022, t) * (0.62 + 0.38 * exp(-9 * t)) * (1 - 0.25 * smooth(0.4, 1.4, t)), cut = 700 + 4200 * smooth(0, 0.05, t) * (0.45 + 0.55 * exp(-4 * t)), v = 0; if (!(i & 31)) { var A = []; for (n = 1; n <= M; n++) A[n] = 1 / pow(n, 0.8) / (1 + pow(220 * n / cut, 4)) * (1 + 0.9 * exp(-pow((220 * n - 1300) / 500, 2))); }
      for (k = 0; k < 2; k++) { p[k] += TAU * 220 * det[k] * (1 - 0.03 * exp(-t * 38) + 0.004 * smooth(0.3, 0.7, t) * sin(TAU * 5.4 * t + k)) / sr; if (p[k] > TAU) p[k] -= TAU; for (n = 1; n <= M; n++) v += A[n] * sin(n * p[k] + n * k); } x[i] = a * v; if (i % 2500 === 2499) yield;
    } return done(x, sr, 0.002, 0.25);
  }];
  R.choe = [S, function* (sr, r) {                        // cymbal
    var n = Math.round(1.7 * sr), x = noise(n, r), y = new Float32Array(x), i; yield; bq(x, 'hp', 5000, 0.6, sr); bq(y, 'bp', 2600, 0.6, sr); yield; for (i = 0; i < n; i++) { var t = i / sr; x[i] = x[i] * (0.6 * exp(-3.4 * t) + 0.6 * exp(-30 * t)) + 0.7 * y[i] * smooth(0, 0.02, t) * exp(-5 * t); } yield;
    for (i = 0; i < 26; i++) mode(x, sr, 0, 420 * pow(1.13, i) * (1 + 0.05 * r()), 0.035, 0.5 + 0.9 * r(), i, 0.002); return done(x, sr, 0.001, 0.3);
  }];
  R.toe = [S, function* (sr, r) {                         // the warden's pea whistle
    var n = Math.round(0.42 * sr), x = noise(n, r), ph = 0, pp = 0, i; bq(x, 'bp', 2500, 1.6, sr); for (i = 0; i < n; i++) { var t = i / sr, e = smooth(0, 0.018, t) * (1 - smooth(0.33, 0.42, t)); pp += TAU * (29 + 9 * smooth(0, 0.15, t)) / sr; var q = 0.5 + 0.5 * sin(pp); ph += TAU * (2240 + 190 * smooth(0, 0.05, t) + 150 * q) / sr; x[i] = e * ((0.45 + 0.55 * q) * (sin(ph) + 0.12 * sin(2 * ph) + 0.3 * sin(0.843 * ph)) + 0.35 * x[i]); } return done(x, sr, 0.003, 0.03);
  }];
  R.tay = [B, function* (sr, r) {                         // seven pairs of hands on the balconies, each with its own tempo
    var N = Math.round(2.9 * sr), c = [new Float32Array(N), new Float32Array(N)], v, k, i;
    for (v = 0; v < 7; v++) { var t = 0.02 + 0.3 * r() * (v > 1 ? 1 : 0.3), T = 0.17 + 0.075 * r(), f = 800 + 950 * r(), pan = v / 6, end = 1.9 + 0.8 * r(), g = 0.6 + 0.4 * r(); for (k = 0; t < end; k++) { var y = burst(r, sr, 0.045, 0.0008, 'bp', f * (0.94 + 0.12 * r()), 1.5, 3); mix(y, burst(r, sr, 0.012, 0.0006, 'bp', 2700, 0.9, 2), 0.5); var a = g * (0.75 + 0.35 * r()) * (1 - 0.65 * smooth(end - 0.9, end, t)); mix(c[0], y, a * (1 - 0.75 * pan), t * sr); mix(c[1], y, a * (0.25 + 0.75 * pan), t * sr + 9 * (v - 3)); t += T * (0.94 + 0.12 * r()) * (1 + 0.35 * smooth(end - 0.8, end, t)); } yield; }
    var m = Math.max(peak(c[0]), peak(c[1])); for (i = 0; i < 2; i++) scale(c[i], 1 / m); return c;
  }];

  /* ---- the block at night */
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
  R.ngo = [LOW, function* (sr, r) {                       // the city behind the last row of roofs
    var N = Math.round(6.7 * sr), chs = [new Float32Array(N), new Float32Array(N)], c, k, a, nz = [['lp', 230, 0.6, 1.3], ['bp', 480, 0.7, 0.7], ['bp', 1150, 0.6, 0.18]];
    for (c = 0; c < 2; c++) for (k = 0; k < 3; k++) { a = yield* noises(N, r); yield* bqs(a, nz[k][0], nz[k][1], nz[k][2], sr); mix(chs[c], a, nz[k][3]); yield; } return yield* doneLoop(chs, sr);
  }];
  R.tivi = [LOW, function* (sr, r) {                      // two voices and a studio, three walls away
    var N = Math.round(8.3 * sr), c = [new Float32Array(N)]; yield* babble(c, sr, r, 2, {}); bq(c[0], 'bp', 780, 0.7, sr, true); return yield* doneLoop(c, sr);
  }];
  R.tuyp = [LOW, function* (sr, r) {                      // tube lamp: 100 Hz and its family, plus a dirty fizz at each crest
    var N = 2 * sr, x = new Float32Array(N), nz = yield* noises(N, r), i, n, a = [0.9, 0.7, 0.55, 0.5, 0.34, 0.3, 0.2, 0.16, 0.1, 0.08, 0.05]; yield* bqs(nz, 'bp', 2600, 0.8, sr);
    for (i = 0; i < N; i++) { var w = TAU * 100 * i / sr, v = 0; for (n = 0; n < 11; n++) v += a[n] * sin(w * (n + 1) + n * n); var cr = Math.abs(sin(w / 2)); x[i] = v * (1 + 0.1 * sin(TAU * i / N * 3)) + 0.9 * nz[i] * pow(cr, 6); if (i % 15000 === 14999) yield; } return yield* doneLoop([x], sr);
  }];
  R.giot = [LOW, function* (sr, r) {                      // a drop falls into the half-empty tank
    var x = buf0(0.95, sr); tone(x, sr, 0, 0.06, function (t) { return 950 + 12000 * t; }, function (t) { return hump(-0.004, 0.06, t) * exp(-22 * t); }, 0.05); tone(x, sr, 0.075, 0.09, function (t) { return 620 + 6500 * t; }, function (t) { return 0.5 * hump(0, 0.09, t); }); modes(x, sr, 0.004, 412, [[1, 0.16, 0.8, 0.004], [1.59, 0.13, 0.6, 0.003], [2.31, 0.08, 0.45, 0.003]], 1); return done(x, sr, 0.0008, 0.15);
  }];
  R.cho = [LOW, function* (sr, r) {                       // the dog of the next lane
    var x = buf0(0.26, sr); throat(x, sr, r, 0, 0.21, function (t) { return 255 + 230 * hump(-0.03, 0.17, t) + 22 * sin(TAU * 71 * t); }, function (t) { return smooth(0, 0.012, t) * (1 - smooth(0.07, 0.2, t)); }, function (t) { return [480 + 420 * hump(-0.02, 0.16, t), 1350, 2500]; }, 0.9); return done(drive(scale(x, 1 / peak(x)), 1.8), sr, 0.003, 0.04);
  }];
  R.tac_ke = [LOW, function* (sr, r) {                    // the gecko behind the electricity meter: tắc … kè
    var x = buf0(0.72, sr); mix(x, burst(r, sr, 0.05, 0.002, 'bp', 1250, 3, 2), 1.5); tone(x, sr, 0, 0.07, function (t) { return 820 + 900 * t; }, dec(0.07, 0.6), 0.3); throat(x, sr, r, 0.28, 0.36, function (t) { return 92 - 60 * t; }, function (t) { return 2.2 * hump(-0.01, 0.37, t); }, function (t) { return [690 - 250 * t, 1480 - 500 * t, 2700]; }, 0.35); return done(x, sr, 0.002, 0.06);
  }];

  /* ------------------------------------------------------------------ gestures: s(recipe, at, gain, rate, pan, wet, {lp, dur, fade, loop, bend}) */
  function v(r, d) { return 1 + (r() * 2 - 1) * (d || 0.05); }
  function bar(s, list, step, g, w) { list.forEach(function (n, i) { s('moc', i * step, g * (0.82 + 0.18 * i / list.length), st(n), -0.14 + 0.28 * i / list.length, w); }); }   // semitones above D5
  var ONE = {
    nhac: function (s, r) { s('o', 0, 0.9, v(r, 0.12), 0, 0.06); s('bop', 0, 0.16, 0.8, 0, 0); },
    tha: function (s, r) { s('bich', 0, 0.9, v(r, 0.05), 0, 0.05); s('dep', 0.004, 0.4, 0.9 * v(r), -0.05, 0.05); s('dep', 0.07, 0.3, 1.06 * v(r), 0.05, 0.05); s('hu', 0.03, 0.2, v(r, 0.12), 0, 0.04); },
    ve: function (s, r) { var t = 0; for (var i = 0; i < 7; i++) { s('dep', t, 0.72 - 0.075 * i, (i % 2 ? 1.14 : 0.98) * v(r, 0.03), -0.1 + 0.07 * i, 0.06 + 0.015 * i, { lp: 5200 - 480 * i }); t += 0.118 + 0.012 * r(); } },
    den: function (s, r) { s('cong', 0, 0.85, v(r, 0.03), 0, 0.05); },
    gach: function (s, r) { s('chi', 0, 0.8, v(r, 0.07), 0.05, 0.02); },
    but: function (s, r) { s('da_but', 0, 0.8, v(r, 0.05), 0, 0.03); },
    sai: function (s, r) { s('go', 0, 0.7, 1.04 * v(r, 0.02), -0.04, 0.07); s('go', 0.15, 0.6, 0.87 * v(r, 0.02), 0.04, 0.07); },
    dung: function (s) { bar(s, [0, 2, 7, 12], 0.078, 0.62, 0.16); s('moc', 0.235, 0.16, st(19), 0.15, 0.25); },
    goi: function (s, r) { s('trang', 0, 0.4, 0.86 * v(r), -0.15, 0.04); s('suyt', 0.16, 0.75, v(r, 0.04), 0.1, 0.1); s('moc', 0.66, 0.1, st(7), 0.1, 0.25); },
    dongho: function (s) { s('chuong', 0, 0.4, 1, 0, 0.14); for (var i = 0; i < 4; i++) s('tac', 0.02 + i * 0.5, 0.8 - 0.06 * i, i % 2 ? 0.84 : 1, i % 2 ? 0.1 : -0.1, 0.08); },
    cup: function (s, r) { s('cau_dao', 0, 0.9, 1, 0, 0.12); s('o_ca_khu', 0.34, 0.3, v(r, 0.03), 0, 0.14); },
    renren: function (s, r) { [0, 0.27, 0.54, 0.96, 1.23, 1.5].forEach(function (t, i) { s('dep', t, 0.24, 0.72 * v(r, 0.04), -0.3 + 0.12 * i, 0.08, { lp: 2400 }); s('tram', t, 0.5, st([12, 19, 22, 14, 19, 24][i]), -0.3 + 0.12 * i, 0.1, { dur: 0.19, fade: [0.004, 0.09] }); }); s('ket', 1.76, 0.22, v(r, 0.1), 0.35, 0.12); },
    battqua: function (s) { var o = { dur: 1.35, fade: [0.006, 0.5] }, q = { dur: 0.1, fade: [0.004, 0.04] }; s('dong', 0, 0.3, st(0), 0, 0.1, q); s('dong', 0, 0.26, st(7), -0.2, 0.1, q); [[-7, 0.42, 0], [-4, 0.3, -0.35], [2, 0.3, 0.35], [7, 0.34, -0.15], [12, 0.26, 0.2]].forEach(function (n) { s('dong', 0.17, n[1], st(n[0]), n[2], 0.16, o); }); s('choe', 0.17, 0.5, 1, 0.1, 0.1); s('bich', 0.17, 0.7, 0.8, 0, 0.08); },   // D F B E A
    coi: function (s, r) { s('toe', 0, 0.7, v(r, 0.015), 0, 0.12, { dur: 0.17, fade: [0.003, 0.03] }); s('toe', 0.23, 0.75, 1.01, 0, 0.14); },
    voitay: function (s, r) { s('tay', 0, 0.8, v(r, 0.03), 0, 0.14); },
    page: function (s, r) { s('trang', 0, 0.7, v(r, 0.06), 0.05, 0.03); }, pop: function (s, r) { s('bop', 0, 0.7, v(r, 0.08), 0, 0.02); }, tick: function (s, r) { s('tik', 0, 0.7, v(r, 0.03), 0, 0.02); },
    sao: function (s, r, k) { var L = [0, 4, 7, 9, 12, 16, 19]; bar(s, L.slice(0, 3 + Math.min(4, k)), 0.066, 0.5, 0.2); var e = 0.066 * (3 + Math.min(4, k)); s('moc', e, 0.3, st(24), 0.1, 0.35); s('moc', e + 0.012, 0.2, st(19), -0.1, 0.35); }
  };
  var ALIAS = {};
  // loudness trims in dB, printed by: node dev/sound-render.js <dir> '^o_' trim
  var TRIM = /*TRIM*/{"nhac":-17.1,"tha":-0.5,"ve":0.5,"den":-0.7,"gach":-14.4,"but":-18.8,"sai":2.6,"dung":-13.2,"goi":-14.2,"dongho":-4.3,"cup":-4.6,"renren":-0.4,"battqua":-2.8,"coi":-22,"voitay":-5.4,"page":-14,"pop":-18.6,"tick":0.6,"sao":-12.5}/*END*/;

  /* ------------------------------------------------------------------ the tunes – original, written for this app. Note names with octave, ':' beats, '~' rest; one string per bar.
   * One motif runs through all three: two knocks, a fourth down, a step up (A A E G). Minor and hushed while you think, in major with the whole block when the culprit is caught. */
  var TUNE = {
    A: ['~:.5 A4:.5 A4:.5 E4:.5 G4:1 ~:1', '~:1.5 D4:.5 E4:1 ~:1', '~:.5 A4:.5 A4:.5 E4:.5 G4:.5 A4:.5 C5:1', 'B4:1.5 G4:.5 ~:2', 'D5:1 ~:.5 C5:.5 A4:.5 G4:.5 ~:1', 'E4:1.5 G4:.5 A4:1 ~:1', '~:.5 F4:.5 E4:.5 C4:.5 E4:1 ~:1', '~:.5 D4:2 ~:1.5'],
    B: ['D5:2 C5:.5 A4:.5 G4:1', 'A4:2.5 ~:1.5', 'F4:.5 G4:.5 A4:1 C5:1 D5:1', 'E5:2 ~:2', 'G5:1.5 F5:.5 D5:1 C5:1', 'D5:1 A4:2 ~:1', 'G4:1 A4:.5 G4:.5 E4:1 C4:1', 'D4:3 ~:1'],
    C: ['~:.5 D5:.3 ~:.7 D5:.3 ~:.7 C5:.5 A4:1', '~:4', '~:.5 B4:.3 ~:.7 B4:.3 ~:.7 A4:.5 F4:1', '~:4', '~:.5 D5:.5 F5:.5 D5:.5 C5:1 A4:1', '~:.5 C5:.5 E5:.5 C5:.5 A4:1 G4:1', 'E4:1 G4:.5 A4:1.5 ~:1', '~:4'],
    E: ['~:4', '~:2 A4:.5 A4:.5 E4:1', '~:4', '~:1 G4:1 D4:2'],
    K: ['~:4', '~:2.5 Eb5:.5 D5:1', '~:.5 G4:.3 ~:.7 G4:.3 ~:.2 Bb4:1 G4:1', '~:2.5 D5:.5 A4:1', '~:.5 D5:.3 ~:.7 D5:.3 ~:.2 F5:1 D5:1', 'C#5:.5 ~:.5 E5:.5 ~:.5 G5:1.5 ~:.5', '~:4', '~:2.5 Eb5:.5 D5:1'],
    V: ['A4:.5 A4:.5 E4:.5 F#4:.5 A4:1 D5:1', 'B4:1.5 A4:.5 B4:1 D5:1', 'A4:.5 A4:.5 E4:.5 F#4:.5 A4:1 F#4:1', 'E4:2.5 ~:.5 E4:.5 F#4:.5', 'G4:1 B4:1 D5:1 E5:1', 'F#5:1.5 E5:.5 D5:1 B4:1', 'E5:.5 D5:.5 B4:.5 A4:.5 B4:1 E4:1', 'D5:2.5 ~:1.5'],
    W: ['D5:1.5 E5:.5 D5:1 B4:1', 'A4:2 F#4:1 A4:1', 'G4:.5 A4:.5 B4:1 E5:1 D5:1', 'B4:1 A4:2 ~:1', 'D5:.5 D5:.5 A4:.5 B4:.5 D5:1 G5:1', 'F#5:1.5 D5:.5 B4:1 ~:1', 'E5:1 D5:.5 B4:.5 A4:1 E4:1', 'D5:2 ~:2']
  };
  function pitch(n) { var m = /^([A-G])([#b]?)(\d)$/.exec(n); return { C: -2, D: 0, E: 2, F: 3, G: 5, A: 7, B: 9 }[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + 12 * (m[3] - 4); }   // semitones from D4
  for (var tk in TUNE) TUNE[tk] = TUNE[tk].map(function (b) { var at = 0; return b.split(' ').map(function (w) { var q = w.split(':'), o = [at, q[0] === '~' ? null : pitch(q[0]), +q[1]]; at += o[2]; return o; }).filter(function (o) { return o[1] !== null; }); });
  // chords: bass root (from D2), third (for the walk), two mallet notes (from D4)
  var CHORD = { Dm: [0, 3, 3, 10], G7: [5, 4, 3, 9], Gm: [5, 3, 3, 8], Bb: [-4, 4, 0, 7], C: [-2, 4, 2, 7], Am: [-5, 3, 5, 10], As: [-5, 5, 0, 5], A7: [-5, 4, 5, 11], Eb: [1, 4, 5, 8], D: [0, 4, 4, 9], G: [5, 4, 5, 9], Em: [2, 3, 5, 9], Bm: [-3, 3, 4, 7] };
  var HAR = { A: 'Dm Dm Dm G7 Bb C Am Dm', B: 'Gm Dm Bb Am Gm Dm C Dm', C: 'Dm Dm G7 G7 Bb C As Dm', E: 'Dm Dm Dm G7', I: 'Dm Dm G7 Dm', J: 'Bb C Dm Dm', K: 'Dm Dm Eb Dm Gm A7 Dm Eb', V: 'D G D A7 G Bm As D', W: 'G D Em A7 G Bm A7 D' };
  for (tk in HAR) HAR[tk] = HAR[tk].split(' ');
  // bass: beat, what (r root, 5 fifth, 3 third, 8 octave, 7 seventh, > step to the next root), gain, beats
  function riff(t) { return t.split(' ').map(function (w) { var q = w.split(':'); return [+q[0], q[1], +q[2], +q[3]]; }); }
  var BASS = { ren: ['0:r:1:.9 1.5:5:.6:.4 2:8:.75:.7 3.5:>:.55:.45', '0:r:1:.6 1:r:.35:.3 1.5:7:.7:.4 2.5:5:.75:.8 3.5:>:.5:.45'], thua: ['0:r:1:1.4 2.5:5:.7:.9', '0:r:1:.8 1.5:7:.55:.5 3.5:>:.5:.45'], di: ['0:r:1:.85 1:3:.75:.8 2:5:.85:.8 3:>:.75:.8', '0:r:1:.85 1:5:.75:.8 2:8:.85:.8 3:>:.75:.8'], rinh: ['0:r:1:.35 .5:r:.45:.3 1.5:5:.7:.35 2.5:7:.8:.4 3:5:.6:.35 3.5:>:.55:.35', '0:r:1:.35 1:8:.6:.3 1.5:r:.6:.35 2.5:5:.8:.4 3.5:>:.6:.35'] };
  for (tk in BASS) BASS[tk] = BASS[tk].map(riff);
  // drums in swung eighths: O low drum, ~ brush drawn, x brush tap, - ghost, h foot hat, s finger snap, H hat and tap together, B snap and hat
  var BEAT = { im: '........', bung: '..s...s.', soft: '~.h.~.h-', vua: '~.B.~-h.', day: 'O-Hx~OH-', rinh: 'O.h-.-hx', hoi: 'O-H-OOHx', fill: 'O-xxOxHx' };
  // tune, lead, second voice, bass, beat, bars, chance of mallet chords
  var SONG = {
    dieutra: { bpm: 94, sw: 0.62, g: 0.39, secs: [['I', 0, 0, 'thua', 'bung', 4, 0], ['A', 'ken', 0, 'ren', 'soft', 8, 0.25], ['E', 'bau', 0, 'thua', 'soft', 4, 0.2], ['B', 'bau', 0, 'thua', 'soft', 8, 0.3], ['I', 0, 0, 'ren', 'vua', 4, 0.5], ['C', 'me', 0, 'ren', 'vua', 8, 0], ['J', 0, 0, 'thua', 'bung', 4, 0.6], ['A', 'bau', 0, 'ren', 'vua', 8, 0.3], ['E', 'ken', 0, 'thua', 'soft', 4, 0], ['B', 'ken', 0, 'di', 'soft', 8, 0.35], ['J', 0, 0, 'ren', 'soft', 4, 0.4]] },
    replay: { bpm: 112, sw: 0.58, g: 0.375, secs: [['K', 'bau', 0, 'rinh', 'rinh', 8, 0], ['K', 'me', 'bau', 'rinh', 'day', 8, 0.3]] },
    thang: { bpm: 124, sw: 0.62, g: 0.27, secs: [['V', 'ken', 'me', 'di', 'hoi', 8, 0.3], ['W', 'bau', 0, 'di', 'day', 8, 0.5], ['V', 'me', 'ken', 'di', 'hoi', 8, 0.5], ['W', 'ken', 'bau', 'di', 'hoi', 8, 0.3]] }
  };
  var BAND = { dieutra: ['tram', 'bung', 'xoa', 'hat', 'quet', 'ken1', 'ken2', 'moc', 'bau1', 'bau2', 'me1', 'me2'], replay: ['tram', 'thung', 'hat', 'quet', 'tik', 'bau1', 'bau2', 'xoa', 'moc', 'me1', 'me2'], thang: ['tram', 'thung', 'hat', 'quet', 'xoa', 'ken1', 'ken2', 'me1', 'me2', 'moc', 'bau1', 'bau2'] };

  var CAP = 9.0e6, KEEP = { tik: 1, bop: 1, o: 1, bich: 1, dep: 1, hu: 1, moc: 1 };
  var WARM = ['tik', 'bop', 'o', 'bich', 'dep', 'hu', 'cong', 'trang', 'chi', 'go', 'moc', 'da_but', 'tram', 'bung', 'xoa', 'hat', 'quet', 'ken1', 'ken2', 'tuyp', 'de', 'bau1', 'bau2', 'me1', 'me2', 'suyt', 'tac', 'chuong', 'cau_dao', 'ket', 'thung', 'dong', 'choe', 'bich', 'toe', 'tay', 'o_ca_khu', 'tivi', 'ngo', 'giot', 'cho', 'tac_ke'];

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */
  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var tension = 0.2, tens = 0.2, tvOn = 1, cnt = { sfx: 0, amb: 0, mus: 0 }, loops = {}, lastPump = -1, rest = {}, breath = [1, 1], breathAt = 0, mus = null, old = [], darkTill = -1;

    /* graph: amb, band -> under(duck) -> master(mute) -> limiter -> soft clip -> out ; sfx -> master ; two reverbs, before and after the duck */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    var clip = ctx.createWaveShaper(), cv = new Float32Array(4097), i;
    for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); cv[i] = (u < 0 ? -1 : 1) * (a < 0.23 ? a : 0.23 + 0.11 * Math.tanh((a - 0.23) / 0.11)); }
    clip.curve = cv; clip.connect(ctx.destination);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var master = gain(1, lim), sfx = gain(1, master), under = gain(1, master), amb = gain(num(opt.airGain, 0.7), under), wetS = gain(1), wetU = gain(1), revOn = false;
    function reverb() {                                  // courtyard and stairwell
      if (revOn) return; revOn = true;
      var sr = ctx.sampleRate, n = Math.round(1.15 * sr), b = ctx.createBuffer(2, n, sr), rr = rng(77);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c), x = noise(n, rr), i, s = 0; bq(x, 'lp', 3000, 0.6, sr); bq(x, 'hp', 220, 0.7, sr);
        for (i = 0; i < n; i++) { var t = i / sr; x[i] *= exp(-t * 5.8) * smooth(0.004, 0.03, t) * (1 - smooth(0.8, 1.15, t)); }
        [[0.013, 0.5], [0.021, 0.4], [0.034, 0.34], [0.049, 0.25], [0.071, 0.2]].forEach(function (e, k) { var p = Math.round((e[0] + c * 0.0023 * (k + 1)) * sr); x[p] += e[1] * 0.7; x[p + 1] += e[1] * 0.35; });
        for (i = 0; i < n; i++) s += x[i] * x[i]; s = 0.75 / Math.sqrt(s); for (i = 0; i < n; i++) d[i] = x[i] * s;
      }
      bytes += n * 8; peakBytes = Math.max(peakBytes, bytes); [[wetS, sfx], [wetU, under]].forEach(function (w) { var v = ctx.createConvolver(); v.normalize = false; v.buffer = b; w[0].connect(v); v.connect(w[1]); });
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
      out.connect(o.to || (k === 'amb' ? amb : sfx));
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
    var lastAt = {}, pends = [];
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    function fire(name, o, k) {
      var asked = ctx.currentTime, t = num(o.at, asked); if (t - (lastAt[name] === undefined ? -9 : lastAt[name]) < 0.04) return; lastAt[name] = t;
      var L = lay(ONE[name], db(name) * clamp(num(o.gain, 1), 0, 1.6), k), N = names(L);
      function go() { if (ctx.currentTime - asked < 0.6) spill(L, t + Math.max(0, ctx.currentTime - asked), clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3)); }
      if (opt.sync || N.every(has)) go();
      else { pends.push({ names: N, go: go }); N.reverse().forEach(function (n) { if (has(n) || job && job.name === n) return; var i = queue.indexOf(n); if (i >= 0) queue.splice(i, 1); queue.unshift(n); }); }
    }
    self.play = function (name, o) {
      if (typeof name !== 'string') return false; o = o || {}; if (!own(ONE, name)) { if (!own(ALIAS, name)) return false; name = ALIAS[name]; }
      if (name === 'battqua') self.duck(2200, 0.2); else if (name === 'cup') { self.duck(1500, 0.3); darkTill = ctx.currentTime + 7; lastPump = Math.min(lastPump, ctx.currentTime - 0.01); if (self.airOn) air(ctx.currentTime); } fire(name, o, clamp(Math.round(num(o.n, 1)), 0, 99)); return true;
    };
    self.prepare = function (id) { if (own(ONE, id)) names(lay(ONE[id], 1, 9)).forEach(want); };
    self.pending = function () { return pends.length > 0; };

    /* ---- small lives outside */
    function A(name, t, g, rate, pan, wet, lp) { return voice(name, t, { k: 'amb', g: g, rate: rate, pan: pan, wet: wet, lp: lp }); }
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
      tens += clamp(tension - tens, -0.35 * dt, 0.35 * dt); var T = tens, at = now + 0.05, on = self.airOn ? 1 : 0, pow1 = now < darkTill ? 0 : 1, i, n, p, t;
      function hit(rate, key, gap) { if (!on || r() >= 1 - exp(-rate * dt) || key && now < (rest[key] || 0)) return false; if (key) rest[key] = now + gap; return true; }
      if (now > breathAt) { breath = [0.65 + 0.7 * r(), 0.65 + 0.7 * r()]; breathAt = now + 2 + 3.5 * r(); ['ngo', 'ngo2', 'tivi', 'tivi2', 'de', 'de2'].forEach(function (n, i) { if (loops[n]) loops[n].s.playbackRate.setTargetAtTime(loops[n].rate * (i > 3 ? 0.985 + 0.03 * r() : 0.95 + 0.1 * r()), now, 1.2); }); tvOn = r() < 0.72 ? 1 : 0.15; }   // never the same speed twice; the people on television also breathe
      var crick = 1 - 0.85 * smooth(0.45, 0.95, T);       // when it gets serious even the crickets hold their breath
      loop('ngo', on * (0.06 + 0.035 * T) * breath[0], 950, 1.6); loop('ngo2', on * (0.05 + 0.03 * T) * breath[1], 700 + 500 * T, 1.6, 'ngo', 0.8129);
      loop('de', on * 0.038 * crick * breath[1], 4300, 1.4); loop('de2', on * 0.022 * crick * breath[0], 3600, 1.4, 'de', 0.8731);
      loop('tivi', on * 0.12 * pow1 * tvOn * (1 - 0.8 * T), 1150, pow1 ? 0.5 : 0.05); loop('tivi2', on * 0.07 * pow1 * tvOn * (1 - 0.9 * T), 800, pow1 ? 0.9 : 0.05, 'tivi', 0.79);
      loop('tuyp', on * pow1 * (0.035 + 0.045 * T) * (T > 0.3 && r() < 0.05 * T ? 0.3 : 1), 2600, pow1 ? 0.12 : 0.03, 'tuyp', 0.98);                                // the tube flickers; slowed to 98 Hz = G2, so it hums in the key of the tune
      if (hit(0.1 + 0.3 * T, 'giot', 1.1) && want('giot')) { p = 0.5; n = r() < 0.25 ? 2 : 1; for (i = 0; i < n; i++) A('giot', at + 0.34 * i, (0.038 + 0.03 * r()) * (i ? 0.6 : 1) * (1 + 0.4 * T), 0.85 + 0.3 * r(), p, 0.55, 3800); }
      if (hit(0.035, 'cho', 14) && want('cho')) { p = r() < 0.5 ? -0.7 : 0.75; n = 2 + Math.floor(r() * 4); var q = 0.85 + 0.35 * r(); for (i = 0, t = at; i < n; i++) { A('cho', t, (0.028 + 0.02 * r()) * (0.8 + 0.4 * T), q * v(r, 0.05), p, 0.6, 1700); t += i % 2 ? 0.5 + 0.5 * r() : 0.26 + 0.06 * r(); } }
      if (hit(0.014 * (1 - 0.6 * T), 'tac_ke', 55) && want('tac_ke')) { n = 4 + Math.floor(r() * 3); p = -0.45; for (i = 0, t = at; i < n; i++) { A('tac_ke', t, 0.042 * (1 - 0.1 * i), 1 - 0.018 * i, p, 0.4, 2600); t += 0.95 + 0.07 * i; } }
      if (pow1 && T > 0.25 && hit(0.16 * T, 'tac', 2.5) && want('hat')) { n = 1 + Math.floor(3 * r()); for (i = 0; i < n; i++) A('hat', at + 0.07 * i * (1 + r()), 0.03 + 0.03 * r(), 0.7 + 0.1 * r(), -0.25, 0.3, 6000); }   // starter of the lamp
    }

    /* ---- the band: every version plays on its own bus, so a change is a clean crossfade */
    function M(name, t, g, rate, pan, wet, more) { var o = { k: 'mus', g: g, rate: rate, pan: pan, wet: wet, to: mus.dry, wetTo: mus.wet }; for (var q in more) o[q] = more[q]; return voice(name, t, o); }
    var lastN = {};
    function blown(a, b, fa, fb, split, lv, pan, wet, slide) {
      return function (s, t, len, g, key) {
        var f = 293.66 * st(s), hi = f > split, q = f / (hi ? fb : fa), o = M(hi ? b : a, t, g * lv, q, pan, wet, { dur: Math.min(len * 0.9 + 0.04, 1.7), at: 0.02, rel: 0.08 }); if (!o) return;
        var p = o.s.playbackRate, from = lastN[key]; if (from !== undefined && from !== s && Math.abs(from - s) < 6 && r() < slide) { p.setValueAtTime(q * st(from > s ? 0.9 : -0.9), o.t); p.linearRampToValueAtTime(q, o.t + 0.06); } lastN[key] = s;
        if (slide > 0.3 && len > 0.95 && r() < 0.4) { p.setValueAtTime(q, o.t + len * 0.72); p.linearRampToValueAtTime(q * st(-1.4), o.t + len * 0.94); }      // the trumpet lets its shoulders fall
      };
    }
    var PLAY = {                                          // s = semitones from D4
      ken: blown('ken1', 'ken2', 349.23, 523.25, 430, 0.34, -0.1, 0.26, 0.4), me: blown('me1', 'me2', 392, 622.25, 500, 0.27, 0.16, 0.2, 0.2),
      bau: function (s, t, len, g, key) {                 // the string is bent into the note, trembles, and leaves with a sigh
        var f = 293.66 * st(s), hi = f > 510, q = f / (hi ? 659.26 : 392), d = Math.min(Math.max(len * 1.15, 0.5), 2.1), o = M(hi ? 'bau2' : 'bau1', t, g * 0.42, q, 0.06, 0.34, { dur: d, at: 0.003, rel: 0.16 }); if (!o) return;
        var p = o.s.playbackRate, from = lastN[key], b = from === undefined || from === s ? (r() < 0.5 ? -2 : 0) : clamp(from - s, -3, 3), e = o.t, i; lastN[key] = s; if (b) { p.setValueAtTime(q * st(b), e); p.linearRampToValueAtTime(q * st(b), e + 0.03); p.linearRampToValueAtTime(q, e + 0.03 + 0.035 * Math.abs(b)); } else p.setValueAtTime(q, e);
        if (d > 0.8) { p.setValueAtTime(q, e + 0.24); for (i = 0; 0.24 + i * 0.09 < d - 0.2; i++) p.linearRampToValueAtTime(q * st((i % 2 ? -0.28 : 0.34) * Math.min(1, 0.35 + 0.2 * i)), e + 0.33 + i * 0.09); if (d > 1.5 && r() < 0.5) p.linearRampToValueAtTime(q * st(-2), e + d); }
      }
    };
    function section() {
      var so = mus.so, L = so.secs, q = L[mus.sec % L.length].slice(), round = Math.floor(mus.sec / L.length); mus.sec++;
      if (round) {                                        // later rounds: other hands on the same tunes, longer silences
        if (mus.name === 'dieutra' && q[1] && mus.talk > 1 && r() < 0.55) q = ['I', 0, 0, r() < 0.5 ? 'thua' : 'ren', r() < 0.5 ? 'bung' : 'soft', 4, 0.45]; 
        if (q[1]) { if (r() < 0.55) q[1] = ['ken', 'me', 'bau'][Math.floor(r() * 3)]; if (q[2] === q[1]) q[2] = 0; if (mus.name === 'dieutra') { q[0] = q[5] === 8 ? ['A', 'B', 'C'][Math.floor(r() * 3)] : 'E'; if (q[0] === mus.last) q[0] = { A: 'B', B: 'C', C: 'A', E: 'E' }[q[0]]; } }
        if (mus.name === 'dieutra') { if (r() < 0.5) q[3] = ['thua', 'ren', 'ren', 'di'][Math.floor(r() * 4)]; if (r() < 0.5) q[4] = ['soft', 'vua', 'bung', 'soft'][Math.floor(r() * 4)]; q[6] = 0.6 * r(); }
      }
      if (q[1]) { mus.talk = (mus.talk || 0) + 1; mus.last = q[0]; } else mus.talk = 0;
      mus.s = q; mus.k = 0; mus.n = q[5]; mus.vary = round > 0;
    }
    function bar1() {
      if (mus.k >= mus.n) section();
      var so = mus.so, q = mus.s, k = mus.k++, bars = mus.bars++, T = 60 / so.bpm, SW = so.sw, t0 = mus.t0, har = HAR[q[0]], c = CHORD[har[k % har.length]], nx = mus.k < mus.n ? CHORD[har[mus.k % har.length]] : CHORD[mus.name === 'thang' ? 'D' : 'Dm'], end = k === mus.n - 1, i, line = TUNE[q[0]] && TUNE[q[0]][k], rep = mus.name === 'replay';
      function h(a) { return (r() - 0.5) * (a || 0.012); }
      function at(b) { var e = Math.floor(b), f = b - e; return t0 + T * (e + (f < 0.5 ? f * 2 * SW : SW + (f - 0.5) * 2 * (1 - SW))); }                    // swing
      if (line) line.forEach(function (n) {
        if (mus.vary && n[0] % 1 && n[2] <= 0.5 && r() < 0.16) return; var len = at(n[0] + n[2]) - at(n[0]), acc = (n[0] % 1 ? 0.86 : 1) * v(r, 0.08), late = (rep ? 0.004 : 0.016) + h(0.016);
        PLAY[q[1]](n[1], Math.max(t0, at(n[0]) + late), len, 0.5 * acc, 'a'); if (q[2] && !(n[0] % 1 && r() < 0.4)) PLAY[q[2]](n[1] + (mus.name === 'thang' && n[1] > 9 ? -12 : 0), Math.max(t0, at(n[0]) + late + 0.02), len, 0.2 * acc, 'b');
      });
      // bass
      var bs = BASS[q[3]], ln = bs[(k + (r() < 0.25 ? 1 : 0)) % bs.length];
      ln.forEach(function (b, i) {
        if (i && mus.vary && b[2] < 0.6 && r() < 0.25) return; var s = c[0], w = b[1]; if (w === '5') s += s > 2 ? -5 : 7; else if (w === '3') s += c[1]; else if (w === '8') s += s > 2 ? 0 : 12; else if (w === '7') s += s > 2 ? -2 : 10; else if (w === '>') s = nx[0] + (nx[0] < c[0] ? 2 : mus.name === 'thang' && (nx[0] === 0 || nx[0] === 5) ? -1 : -2);
        M('tram', Math.max(t0, at(b[0]) + h(0.008)), 0.36 * b[2] * v(r, 0.07), st(s), 0, 0.05, { dur: Math.max(0.12, b[3] * T), at: 0.004, rel: 0.08 });
      });
      // brushes, hat, fingers. The replay arrives layer by layer, two bars at a time
      var bt = BEAT[q[4]]; if (end && (q[4] === 'hoi' || q[4] === 'day') && r() < 0.8) bt = BEAT.fill; if (rep && bars < 2) bt = 'O.......'; else if (rep && bars < 4) bt = 'O.h...h.';
      for (i = 0; i < 8; i++) {
        var z = bt[i], t = Math.max(t0, at(i / 2) + h(0.008)), g = v(r, 0.16); if (rep && !(i % 2)) M('tik', t0 + i / 2 * T, (bars < 2 ? 0.13 : 0.08), i % 4 ? 0.62 : 0.74, 0.25, 0.12);                                        // the clock is still running
        if (z === 'O') M('thung', t, 0.34 * g, 1, 0, 0.05); else if (z === '~') M('xoa', t, 0.13 * g, v(r, 0.05), i ? 0.3 : 0.14, 0.06); else if (z === '-') M('quet', t, 0.045 * g, 1.1, 0.22, 0.05);
        if (z === 'x' || z === 'H') M('quet', t, 0.16 * g, v(r, 0.02), 0.2, 0.08); if (z === 'h' || z === 'H' || z === 'B') M('hat', t, 0.085 * g, v(r, 0.03), -0.25, 0.05); if (z === 's' || z === 'B') M('bung', t, 0.15 * g, v(r, 0.03), -0.34, 0.3);
      }
      // mallets where nobody speaks
      if (r() < q[6] && !(line && line.length > 4)) { var u = r() < 0.5 ? 1.5 : 2.5; for (i = 2; i < 4; i++) { M('moc', at(u) + 0.01 * i, 0.11, st(c[i] - 12), -0.3, 0.3); if (r() < 0.4) M('moc', at(u + 1) + 0.01 * i, 0.07, st(c[i] - 12), -0.3, 0.3); } }
      mus.t0 += 4 * T;
    }
    function leave(m, tc) { var t = ctx.currentTime; [m.dry, m.wet].forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, tc); }); m.dead = t + 3.5; old.push(m); }
    self.music = function (name) {                        // null = silence
      name = name && own(SONG, name) ? name : name ? 'dieutra' : null; if (name === (mus && mus.name)) return; var t = ctx.currentTime, m = mus;
      if (m) leave(m, name ? 0.1 : 0.3); mus = null; if (!name) return;
      var so = SONG[name], g = num(opt.musicGain, 1) * so.g; mus = { name: name, so: so, dry: gain(g, under), wet: gain(g, wetU), sec: 0, k: 0, n: 0, bars: 0, t0: t + (m ? 0.3 : 0.12) }; lastN = {};
      if (!opt.sync) BAND[name].map(want);
    };
    function play() {
      var t = ctx.currentTime; if (old.length && old[0].dead < t) { var m = old.shift(); m.dry.disconnect(); m.wet.disconnect(); }
      if (!mus) return; if (!opt.sync && !BAND[mus.name].map(want).every(Boolean)) return; if (mus.t0 < t - 0.05) mus.t0 = t + 0.1; while (mus.t0 < t + 0.7) bar1();   // nobody starts before everybody is seated
    }

    /* ---- public */
    self.pump = function () { var t = ctx.currentTime; if (self.airOn || Object.keys(loops).length) air(t); play(); };
    self.set = function (x) { if (x === false || x === null) { self.airOn = false; return; } tension = clamp(num(x, x === true ? 0.3 : tension), 0, 1); self.airOn = true; };
    self.duck = function (ms, to) { var t = ctx.currentTime, p = under.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.35), t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); };
    self.mute = function (b, now) { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice; self.airOn = false;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx, amb: cnt.amb, mus: cnt.mus, loops: Object.keys(loops), buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), music: mus ? mus.name + ' ' + (mus.s ? mus.s[0] + ':' + mus.k : '') : '', tension: tens, air: !!self.airOn }; };
  }

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, lastEnv, waiting = [], wantMusic = null, seen = -1, stuck = 0, fast = 0;
  function safe(f) { try { return f(); } catch (e) { if (An.Sound && An.Sound.debug && root.console) console.warn('An.Sound', e); } }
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
  function now(kind, a, o) { safe(function () { eng.play(a, o); if (eng.pending()) { clearTimeout(warmTimer); warmTimer = setTimeout(warmStep, 0); } }); }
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
        eng = new Engine(ctx); eng.warm(); eng.mute(muted, true); if (lastEnv !== undefined) eng.set(lastEnv);
      } catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState;
      if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  An.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), debug: false,
    setMuted: function (b) { muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); } },
    play: function (n, o) { ask('p', n, o); },
    prepare: function (id) { if (eng) safe(function () { eng.prepare(id); }); },
    ambience: function (x) { if (x === undefined) return; lastEnv = x; if (eng) safe(function () { eng.set(x); }); },
    music: function (b) { wantMusic = !b ? null : typeof b === 'string' && Object.prototype.hasOwnProperty.call(SONG, b) ? b : 'dieutra'; if (eng && ctx.state === 'running' && !muted) safe(function () { eng.music(wantMusic); eng.pump(); }); },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _ONE: ONE, _TRIM: TRIM, _T: { TUNE: TUNE, CHORD: CHORD, HAR: HAR, SONG: SONG }
  };
})(typeof window !== 'undefined' ? window : globalThis);
