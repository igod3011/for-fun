/* Nhà có Tết – Tet.Sound. Everything is synthesised: small buffers written sample by sample (lazily, a few ms at a time), played with a few nodes each.
 *   Tet.Sound.unlock()                      inside a tap / click / key handler, as often as you like
 *   Tet.Sound.setMuted(b) .isMuted()
 *   Tet.Sound.play(name [, {gain, pitch, pan}])        names: Tet.Sound.names (tick untick page coin envelope pop bell …)
 *   Tet.Sound.scene(canhId [, {on:false, gain}])       the sound of a chore; returns its length in seconds (also when muted), 0 if unknown
 *   Tet.Sound.prepare(canhId)               optional: render its buffers ahead of time
 *   Tet.Sound.ambience({hour 0..24, progress 0..1, chap days before mồng 1 [, rain 0..1 | null = by itself, phao 0..1 far fireworks | null]})
 *   Tet.Sound.music(b [, 'ngay' | 'toi' | 'giaothua'])  without a mode the hour and the day choose
 *   Tet.Sound.duck(ms)                      music and ambience step back for ms (0 = back now)
 * The last node is a soft clipper that cannot exceed -9.3 dBFS. Buffers stay under 11 MB (least recently used ones go). No exception leaves this file. */
(function (root) {
  'use strict';
  var Tet = root.Tet = root.Tet || {};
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
  /* ---- the little band */
  R.bau = [B, function* (sr, r) {                         // đàn bầu: one harmonic, round and long
    var x = new Float32Array(Math.round(2.4 * sr)), a = [1, 0.34, 0.2, 0.09, 0.05, 0.025];
    for (var n = 0; n < a.length; n++) mode(x, sr, 0, 440 * (n + 1), a[n], 3.2 / (1 + 0.45 * n), 0, 0.006);
    mix(x, burst(r, sr, 0.012, 0.001, 'lp', 1800, 0.7, 3), 0.1); return done(x, sr, 0.002, 0.7);
  }];
  function ttl(f, len) {                                  // tam thập lục: a bamboo hammer on paired steel strings
    return function* (sr, r) {
      var x = buf0(len, sr), m = Math.min(16, Math.floor(10500 / f));
      for (var n = 1; n <= m; n++) {
        var a = Math.abs(sin(n * PI * 0.09)) / pow(n, 0.75), d = len * 1.5 / (1 + 0.28 * n), fn = f * n * Math.sqrt(1 + 0.00025 * n * n);
        mode(x, sr, 0, fn, a, d, 0, 0.0009); mode(x, sr, 0, fn * 1.0011, a * 0.8, d * 0.9, 1.2, 0.0009); if (n % 4 === 0) yield;
      }
      mode(x, sr, 0, 1240, 0.12, 0.03, 0); mix(x, burst(r, sr, 0.006, 0.0005, 'bp', 3000, 0.8, 2), 0.14); return done(x, sr, 0.0008, 0.3);
    };
  }
  R.tt1 = [S, ttl(587.33, 1.4)]; R.tt2 = [S, ttl(987.77, 1.2)];
  function sao(f) {                                       // sáo trúc: breath first, then the note, then a slow sway
    return function* (sr, r) {
      var x = buf0(2.3, sr), ph = 0, w = 0, nz = noise(x.length, r), nb = new Float32Array(nz), i; bq(nz, 'bp', f * 2, 3, sr); bq(nb, 'bp', f * 3.4, 1.2, sr); yield;
      for (i = 0; i < x.length; i++) {
        var t = i / sr, vib = smooth(0.28, 0.75, t) * sin(TAU * 5.1 * t), a = smooth(0, 0.055, t) * (1 + 0.1 * vib) * (0.88 + 0.12 * exp(-7 * t));
        if (!(i & 63)) w += (r() - 0.5 - w * 0.04) * 0.03;
        ph += TAU * f * (1 + 0.0058 * vib + 0.004 * w - 0.03 * exp(-t * 48)) / sr;
        x[i] = a * (sin(ph) + (0.3 + 0.05 * vib) * sin(2 * ph + 0.4) + 0.12 * sin(3 * ph) + 0.035 * sin(4 * ph)) + nz[i] * 0.3 * a + nb[i] * (0.09 * a + 0.55 * smooth(0, 0.01, t) * exp(-t * 32));
        if (i % 12000 === 11999) yield;
      }
      return done(x, sr, 0.004, 0.2);
    };
  }
  R.sao1 = [B, sao(587.33)]; R.sao2 = [B, sao(880)];
  R.tram = [LOW, function* (sr, r) {                      // the thick string, nylon round
    var x = buf0(1.7, sr); for (var n = 1; n <= 12; n++) mode(x, sr, 0, 146.83 * n, Math.abs(sin(n * PI * 0.21)) / pow(n, 1.15), 2.2 / (1 + 0.3 * n), 0, 0.003);
    yield; mix(x, burst(r, sr, 0.012, 0.001, 'lp', 1500, 0.7, 3), 0.12); return done(x, sr, 0.001, 0.4);
  }];
  R.tung = [LOW, function* (sr, r) {                      // trống cái, buffalo skin; enough 200-600 Hz for a phone
    var x = buf0(0.75, sr); tone(x, sr, 0, 0.7, function (t) { return 92 + 46 * exp(-30 * t); }, dec(0.62)); modes(x, sr, 0, 98, [[1.59, 0.5, 0.34, 0.002], [2.14, 0.6, 0.27, 0.002], [2.92, 0.62, 0.22, 0.002], [4.1, 0.55, 0.16, 0.002], [5.4, 0.4, 0.12], [7.3, 0.22, 0.08]], 1);
    mix(x, burst(r, sr, 0.05, 0.001, 'bp', 760, 0.7, 3), 1.1); drive(x, 1.3); return done(x, sr, 0.001, 0.15);
  }];
  R.cac = [S, function* (sr, r) { var x = buf0(0.13, sr); modes(x, sr, 0, 760, [[1, 1, 0.055], [1.72, 0.6, 0.04], [2.9, 0.35, 0.025], [4.3, 0.15, 0.015]], 1); mix(x, burst(r, sr, 0.012, 0.0005, 'bp', 2600, 0.9, 3), 0.5); return done(x, sr, 0.0006, 0.03); }];
  R.mo = [S, function* (sr, r) { var x = buf0(0.2, sr); modes(x, sr, 0, 610, [[1, 1, 0.1], [1.48, 0.35, 0.05], [2.61, 0.2, 0.03]], 1); mix(x, burst(r, sr, 0.006, 0.0005, 'lp', 2600, 0.7, 2), 0.25); return done(x, sr, 0.0008, 0.04); }];
  R.sinh = [S, function* (sr, r) {                        // sinh tiền: coins on a clapper
    var x = buf0(0.2, sr); for (var i = 0; i < 9; i++) modes(x, sr, 0.03 * r() * (i > 5 ? 2 : 1), 3300 + 3000 * r(), [[1, 0.4 + 0.6 * r(), 0.09], [1.47, 0.35, 0.05]], 1);
    mode(x, sr, 0, 980, 0.8, 0.04); return done(x, sr, 0.0008, 0.05);
  }];
  R.chieng = [LOW, function* (sr, r) {                    // a warm bossed gong
    var x = buf0(3, sr); modes(x, sr, 0, 196, [[1, 1, 3.2, 0.006], [1.006, 0.55, 2.9, 0.006], [2.01, 0.55, 2, 0.004], [2.98, 0.38, 1.4, 0.004], [3.52, 0.22, 1], [4.7, 0.16, 0.7], [6.2, 0.1, 0.4]], 1); yield;
    mix(x, burst(r, sr, 0.07, 0.003, 'lp', 500, 0.7, 2), 0.4); return done(x, sr, 0.002, 0.9);
  }];

  /* ---- buttons */
  R.clack = [S, function* (sr, r) {                       // the satisfying wooden clack: two blocks of lim wood
    var x = buf0(0.2, sr); modes(x, sr, 0, 470, [[1, 0.9, 0.075], [2.24, 0.75, 0.05], [3.9, 0.35, 0.03], [6.1, 0.14, 0.016]], 1); modes(x, sr, 0.032, 640, [[1, 0.55, 0.06], [2.3, 0.3, 0.035]], 1);
    mix(x, burst(r, sr, 0.007, 0.0005, 'lp', 4200, 0.7, 2), 0.3); return done(x, sr, 0.0006, 0.04);
  }];
  R.gong = [S, function* (sr, r) {                        // tiny gong, its pitch leans up as it settles
    var x = buf0(1.15, sr), p = [[1, 1, 1.05], [1.007, 0.45, 0.95], [2.42, 0.36, 0.55], [3.61, 0.2, 0.34], [5.1, 0.1, 0.2]];
    for (var k = 0; k < p.length; k++) { (function (q, k) { tone(x, sr, 0, 1.12, function (t) { return 880 * q[0] * (1 - 0.022 * exp(-11 * t)); }, function (t) { return q[1] * exp(-6.9 * t / q[2]) * Math.min(1, t * 700); }); })(p[k], k); if (k === 2) yield; }
    return done(x, sr, 0.0008, 0.3);
  }];
  R.un = [S, function* (sr, r) { var x = buf0(0.24, sr); modes(x, sr, 0, 430, [[1, 1, 0.08], [2.1, 0.3, 0.04]], 1); modes(x, sr, 0.085, 322, [[1, 0.85, 0.11], [2.1, 0.25, 0.05]], 1); return done(x, sr, 0.001, 0.05); }];
  R.trang = [S, function* (sr, r) { var x = hiss(r, sr, 0.36, 0, function (t) { return 1300 + 6500 * t; }, 0.9, function (t) { return pow(hump(0, 0.36, t), 1.5) * (0.6 + 0.4 * sin(TAU * 37 * t * (1 + t))); }); mix(x, burst(r, sr, 0.05, 0.004, 'bp', 700, 0.8, 2), 0.5, 0.27 * sr); return done(x, sr, 0.004, 0.02); }];
  R.xu = [S, function* (sr, r) {                          // a coin spins down on the table
    var x = buf0(0.85, sr), t = 0, gap = 0.105, a = 1; for (var i = 0; i < 11; i++) { modes(x, sr, t, 2380 * (0.99 + 0.02 * r()), [[1, a, 0.3], [1.54, a * 0.6, 0.2], [2.37, a * 0.3, 0.1], [0.42, a * 0.25, 0.04]], 1); t += gap; gap *= 0.8; a *= 0.68; if (i % 5 === 4) yield; } return done(x, sr, 0.0008, 0.2);
  }];
  R.bao = [S, function* (sr, r) {                         // red envelope: flap, slide, a soft pat
    var x = buf0(0.5, sr); mix(x, hiss(r, sr, 0.2, 0, function (t) { return 2100 + 5200 * t; }, 1.1, function (t) { return hump(0, 0.2, t) * (0.6 + 0.4 * sin(TAU * 61 * t)); }), 1); mix(x, hiss(r, sr, 0.12, 0, function (t) { return 3400 - 9000 * t; }, 1.2, function (t) { return hump(0, 0.12, t); }), 0.6, 0.2 * sr);
    modes(x, sr, 0.33, 310, [[1, 0.5, 0.06, 0.002], [2.3, 0.25, 0.04, 0.002]], 1); mix(x, burst(r, sr, 0.03, 0.001, 'bp', 1500, 0.8, 3), 0.6, 0.33 * sr); return done(x, sr, 0.003, 0.05);
  }];
  R.bop = [S, function* (sr, r) { var x = buf0(0.13, sr); tone(x, sr, 0, 0.09, function (t) { return 420 + 1300 * smooth(0, 0.05, t); }, dec(0.09)); mix(x, burst(r, sr, 0.012, 0.0006, 'bp', 2400, 1, 2), 0.3); return done(x, sr, 0.001, 0.02); }];
  R.leng = [S, function* (sr, r) { var x = buf0(1.2, sr); modes(x, sr, 0, 1318.5, [[1, 1, 1.1], [1.002, 0.4, 1], [2.01, 0.42, 0.6], [2.99, 0.26, 0.35], [4.2, 0.12, 0.18]], 1); return done(x, sr, 0.0008, 0.35); }];

  /* ---- materials for the scenes */
  R.choi = [S, function* (sr, r) {                        // a rice-straw broom: hundreds of straws let go one after another
    var x = hiss(r, sr, 0.44, 0, function (t) { return 1500 + 3600 * hump(0, 0.5, t); }, 0.8, function (t) { return pow(hump(0, 0.46, t), 1.2); }), y = hiss(r, sr, 0.44, 'bp', 620, 1, function (t) { return pow(hump(0, 0.4, t), 2); }), g = 1;
    for (var i = 0; i < x.length; i++) { if (i % 70 === 0) g += ((r() < 0.3 ? 1.5 : 0.3 + 0.5 * r()) - g) * 0.8; x[i] = x[i] * g + y[i] * 0.55; } return done(x, sr, 0.006, 0.03);
  }];
  R.bui = [S, function* (sr, r) { var x = hiss(r, sr, 0.5, 0, function (t) { return 900 - 900 * t; }, 0.7, function (t) { return smooth(0, 0.03, t) * exp(-8 * t); }); tone(x, sr, 0, 0.12, function (t) { return 240 - 900 * t; }, dec(0.12, 0.5)); return done(x, sr, 0.004, 0.1); }];
  function squeak(a, b, sec) {                            // wet cloth on glass: stick-slip
    return function* (sr, r) {
      var x = buf0(sec, sr), ph = 0, j = 0, n = hiss(r, sr, sec, 'bp', 2600, 0.8, function (t) { return hump(0, sec, t); });
      for (var i = 0; i < x.length; i++) { var t = i / sr, u = t / sec; if (!(i & 31)) j += (r() - 0.5 - j * 0.1) * 0.09; ph += TAU * (a + (b - a) * u * u) * (1 + 0.05 * sin(TAU * 21 * t) + 0.12 * j) / sr; var h = pow(hump(-0.02, 1.02, u), 0.6) * (0.55 + 0.45 * sin(TAU * 34 * t + 5 * j)); x[i] = h * (sin(ph) + 0.45 * sin(2 * ph) + 0.22 * sin(3 * ph)) + n[i] * 0.5; }
      return done(x, sr, 0.008, 0.03);
    };
  }
  R.kin1 = [S, squeak(820, 1480, 0.34)]; R.kin2 = [S, squeak(1350, 760, 0.28)];
  R.xit = [S, function* (sr, r) { var x = hiss(r, sr, 0.24, 0, function (t) { return 4200 - 4000 * t; }, 0.7, function (t) { return smooth(0, 0.012, t) * pow(1 - t / 0.24, 1.5); }); modes(x, sr, 0, 900, [[1, 0.35, 0.03]], 1); return done(x, sr, 0.002, 0.02); }];
  R.vong = [S, function* (sr, r) {                        // curtain rings run along the rod
    var x = buf0(0.85, sr); for (var i = 0; i < 17; i++) { var t = 0.72 * pow(i / 17, 0.8) + 0.012 * r(), f = 1900 + 900 * r(), a = 0.5 + 0.5 * r(); modes(x, sr, t, f, [[1, a, 0.07], [1.62, a * 0.6, 0.05], [0.4, a * 0.4, 0.03]], 1); if (i % 6 === 5) yield; }
    mix(x, hiss(r, sr, 0.8, 'bp', 1500, 1.2, function (t) { return hump(0, 0.8, t); }), 0.5); return done(x, sr, 0.001, 0.05);
  }];
  R.vai = [S, function* (sr, r) { var x = hiss(r, sr, 0.55, 0, function (t) { return 500 + 1300 * hump(0, 0.55, t); }, 0.7, function (t) { return pow(hump(0, 0.55, t), 1.4) * (0.75 + 0.25 * sin(TAU * 13 * t)); }); return done(x, sr, 0.01, 0.05); }];
  R.phat = [S, function* (sr, r) { var x = hiss(r, sr, 0.16, 'bp', 1100, 0.6, function (t) { return smooth(0, 0.004, t) * exp(-38 * t); }); mix(x, burst(r, sr, 0.05, 0.001, 'bp', 420, 0.8, 2), 1); return done(x, sr, 0.001, 0.03); }];
  function pan(f, len) { return function* (sr, r) { var x = buf0(len, sr); modes(x, sr, 0, f, [[1, 0.7, len, 0.001], [1.013, 0.4, len * 0.9], [2.31, 0.8, len * 0.62], [3.74, 0.6, len * 0.4], [5.2, 0.4, len * 0.26], [7.1, 0.25, len * 0.15]], 1); yield; mix(x, burst(r, sr, 0.012, 0.0006, 'bp', 2600, 0.8, 3), 0.7); return done(x, sr, 0.0007, 0.12); }; }
  R.noi1 = [S, pan(415, 0.75)]; R.noi2 = [S, pan(690, 0.6)];
  R.vung = [S, function* (sr, r) {                        // a lid that will not lie still
    var x = buf0(1.35, sr), t = 0, gap = 0.17, a = 1; for (var i = 0; i < 22 && t < 1.15; i++) { modes(x, sr, t, i % 2 ? 1130 : 1010, [[1, a, 0.16], [1.7, a * 0.7, 0.12], [2.9, a * 0.4, 0.07], [0.45, a * 0.35, 0.06]], 1); t += gap; gap = Math.max(0.026, gap * 0.86); a *= t > 0.8 ? 0.8 : 0.95; if (i % 5 === 4) yield; } return done(x, sr, 0.0008, 0.12);
  }];
  R.re = [S, function* (sr, r) {                          // a tired bulb: buzz, gaps, buzz
    var x = buf0(1.3, sr), on = [[0, 0.09], [0.16, 0.05], [0.28, 0.2], [0.55, 0.06], [0.66, 0.6]];
    for (var i = 0; i < x.length; i++) { var t = i / sr, e = 0, k; for (k = 0; k < 5; k++) { var u = t - on[k][0]; if (u > 0 && u < on[k][1]) e = Math.min(1, u * 300, (on[k][1] - u) * 200) * (k === 4 ? 1 - 0.75 * smooth(0.05, 0.55, u) : 1); } var m = pow(Math.abs(sin(TAU * 50 * t)), 6), b = 0; for (k = 1; k < 9; k++) b += sin(TAU * 100 * k * t + k * k) / Math.sqrt(k); x[i] = e * (0.4 * b + (r() * 2 - 1) * m * 1.1); if (i % 12000 === 11999) yield; }
    bq(x, 'hp', 180, 0.7, sr); return done(x, sr, 0.002, 0.05);
  }];
  R.ron = [S, function* (sr, r) {                         // now it is steady and content
    var x = buf0(1.6, sr); for (var i = 0; i < x.length; i++) { var t = i / sr; x[i] = hump(-0.12, 1.62, t) * exp(-1.1 * t) * (sin(TAU * 200 * t) + 0.5 * sin(TAU * 400 * t + 1) + 0.25 * sin(TAU * 600 * t) + 0.1 * sin(TAU * 800 * t)); } return done(x, sr, 0.02, 0.4);
  }];
  R.xet = [S, function* (sr, r) { var x = buf0(0.3, sr); for (var i = 0; i < 26; i++) mix(x, burst(r, sr, 0.002 + 0.006 * r(), 0.0003, 'bp', 1800 + 3400 * r(), 1, 2), 0.3 + r(), 0.2 * pow(r(), 1.6) * sr); return done(x, sr, 0.0005, 0.03); }];
  R.van = [S, function* (sr, r) { var x = buf0(0.5, sr); for (var i = 0; i < 9; i++) modes(x, sr, i * 0.05 + 0.006 * r(), 1500 + 60 * i, [[1, 0.6, 0.035], [2.2, 0.3, 0.02], [0.4, 0.3, 0.02]], 0.7 + 0.3 * r()); return done(x, sr, 0.001, 0.04); }];
  R.cong = [S, function* (sr, r) { var x = buf0(0.16, sr); modes(x, sr, 0, 1250, [[1, 0.8, 0.03], [2.1, 0.5, 0.02]], 1); modes(x, sr, 0.022, 520, [[1, 0.8, 0.06], [2.6, 0.5, 0.03]], 1); return done(x, sr, 0.0006, 0.03); }];
  function junk(f, d) { return function* (sr, r) { var x = buf0(0.55, sr), a = 1, t = 0; for (var i = 0; i < 5; i++) { modes(x, sr, t, f * (0.94 + 0.12 * r()), [[1, a, d], [1.83, a * 0.7, d * 0.7], [2.71, a * 0.5, d * 0.5], [4.4, a * 0.25, d * 0.3]], 1); mix(x, burst(r, sr, 0.02, 0.0008, 'bp', f * 2.4, 0.7, 3), 0.7 * a, t * sr); t += 0.05 + 0.07 * r(); a *= 0.62; } return done(x, sr, 0.0008, 0.06); }; }
  R.go1 = [S, junk(330, 0.09)]; R.ton = [S, junk(780, 0.26)];
  R.loxo = [S, function* (sr, r) { var x = buf0(0.7, sr); tone(x, sr, 0, 0.66, function (t) { return 160 + 190 * exp(-3 * t) + 80 * exp(-3.2 * t) * sin(TAU * 15 * t); }, dec(0.62), 0.6); return done(x, sr, 0.002, 0.08); }];
  R.dat = [S, function* (sr, r) { var x = buf0(0.36, sr); modes(x, sr, 0, 128, [[1, 0.9, 0.2, 0.002], [1.9, 0.8, 0.14, 0.002], [3.1, 0.6, 0.1, 0.002], [5.2, 0.35, 0.06]], 1); mix(x, burst(r, sr, 0.09, 0.002, 'bp', 520, 0.7, 2.5), 1.1); drive(x, 1.3); return done(x, sr, 0.001, 0.06); }];
  R.bum = [S, function* (sr, r) {                         // carp tail: slap, sheet of water, drops
    var x = hiss(r, sr, 0.85, 0, function (t) { return 2500 * exp(-3.2 * t) + 480; }, 0.65, function (t) { return smooth(0, 0.012, t) * exp(-5.4 * t); }); mix(x, burst(r, sr, 0.04, 0.0008, 'bp', 800, 0.7, 2), 1); yield;
    for (var i = 0; i < 12; i++) (function (f, at, a) { tone(x, sr, at, 0.06, function (t) { return f * (1 + 9 * t); }, dec(0.06, a)); })(520 + 1100 * r(), 0.1 + 0.6 * r(), 0.12 + 0.2 * r()); return done(x, sr, 0.001, 0.1);
  }];
  R.sui = [S, function* (sr, r) { var x = buf0(0.55, sr); for (var i = 0; i < 7; i++) (function (f, at) { tone(x, sr, at, 0.08, function (t) { return f * (1 + 7 * t); }, dec(0.08, 0.7)); })(330 + 520 * r(), i * 0.066); return done(x, sr, 0.001, 0.05); }];
  R.la = [S, function* (sr, r) {                          // leaves and twigs
    var x = buf0(0.9, sr); for (var i = 0; i < 90; i++) { var u = i / 90, at = 0.8 * u + 0.05 * r(); mix(x, burst(r, sr, 0.008 + 0.03 * r(), 0.002, 'bp', 1700 + 3300 * r(), 1.2, 1.6), (0.2 + 0.8 * r() * r()) * pow(hump(-0.05, 1.05, u), 0.8), at * sr); if (i % 30 === 29) yield; }
    mix(x, hiss(r, sr, 0.85, 'bp', 2300, 0.7, function (t) { return pow(hump(0, 0.85, t), 1.3) * (0.7 + 0.3 * sin(TAU * 7 * t)); }), 0.35); return done(x, sr, 0.01, 0.08);
  }];
  R.canh = [S, function* (sr, r) { var x = buf0(1.1, sr); modes(x, sr, 0, 1174.7, [[1, 1, 1], [2.76, 0.25, 0.35], [5.4, 0.07, 0.15]], 1); mode(x, sr, 0, 1178, 0.4, 0.9, 1); return done(x, sr, 0.002, 0.35); }];   // a petal of glass
  R.keo = [S, function* (sr, r) { var x = buf0(0.2, sr); mix(x, hiss(r, sr, 0.1, 0, function (t) { return 2600 + 24000 * t; }, 1.6, function (t) { return hump(0, 0.1, t); }), 0.55); modes(x, sr, 0.085, 2900, [[1, 0.8, 0.07], [1.53, 0.5, 0.05], [0.36, 0.5, 0.025]], 1); return done(x, sr, 0.001, 0.04); }];
  R.cat = [S, function* (sr, r) { var x = hiss(r, sr, 0.6, 0, function (t) { return 1500 + 2400 * t; }, 0.9, function (t) { return hump(0, 0.6, t) * (0.45 + 0.55 * pow(Math.abs(sin(TAU * 9 * t)), 0.5)); }); modes(x, sr, 0.56, 2700, [[1, 0.5, 0.03]], 1); return done(x, sr, 0.006, 0.02); }];
  R.rot = [S, function* (sr, r) {                         // water rises in the vase, so does its note
    var x = buf0(1.25, sr), i; for (i = 0; i < 95; i++) (function (at) { var f = (430 + 900 * at) * (0.8 + 0.5 * r()); tone(x, sr, at, 0.045, function (t) { return f * (1 + 6 * t); }, dec(0.045, 0.2 + 0.4 * r())); })(1.18 * i / 95); yield;
    mix(x, hiss(r, sr, 1.2, 0, function (t) { return 900 + 1300 * t; }, 1.2, function (t) { return smooth(0, 0.08, t) * (1 - smooth(1, 1.2, t)); }), 0.55); return done(x, sr, 0.005, 0.05);
  }];
  R.giay = [S, function* (sr, r) {                        // a scroll of red paper runs open
    var x = buf0(0.7, sr); for (var i = 0; i < 60; i++) mix(x, burst(r, sr, 0.004 + 0.012 * r(), 0.0006, 'bp', 1500 + 2800 * r(), 1, 2), 0.25 + 0.75 * r(), 0.62 * pow(i / 60, 0.7) * sr); mix(x, hiss(r, sr, 0.65, 0, function (t) { return 1300 + 2600 * t; }, 0.8, function (t) { return hump(0, 0.65, t); }), 0.6); return done(x, sr, 0.004, 0.05);
  }];
  R.bang = [S, function* (sr, r) { var x = hiss(r, sr, 0.36, 0, function (t) { return 1700 + 3000 * t; }, 2, function (t) { return smooth(0, 0.01, t) * (1 - smooth(0.31, 0.35, t)); }); for (var i = 0; i < x.length; i++) x[i] *= 0.5 + 0.5 * Math.abs(sin(TAU * 74 * i / sr)); mix(x, burst(r, sr, 0.03, 0.0008, 'bp', 1900, 0.8, 3), 1.3, 0.32 * sr); return done(x, sr, 0.003, 0.02); }];
  R.bua = [S, function* (sr, r) { var x = buf0(0.2, sr); modes(x, sr, 0, 285, [[1, 0.9, 0.09], [2.4, 0.7, 0.05], [5.6, 0.5, 0.05], [9.3, 0.3, 0.04]], 1); mix(x, burst(r, sr, 0.015, 0.0006, 'bp', 1900, 0.8, 3), 0.7); return done(x, sr, 0.0007, 0.04); }];
  R.lat = [S, function* (sr, r) {                         // bamboo string pulled tight round the cake
    var x = buf0(0.42, sr), ph = 0; for (var i = 0; i < x.length; i++) { var u = i / x.length; ph += (55 + 130 * u) / sr; if (ph >= 1) { ph -= 1; x[i] = 0.7 + 0.6 * r(); } } var y = new Float32Array(x); sweep(x, sr, function (t) { return 800 + 1000 * t; }, 6); sweep(y, sr, function (t) { return 1900 + 1500 * t; }, 7); mix(x, y, 0.8); env(x, sr, function (t) { return hump(-0.02, 0.43, t); }); return done(x, sr, 0.01, 0.03);
  }];
  R.soi = [LOW, function* (sr, r) {                       // the big pot, blub blub (loop)
    var N = Math.round(2.9 * sr), x = new Float32Array(N); for (var i = 0; i < 62; i++) { var f = 170 + 420 * pow(r(), 1.5), y = buf0(0.13, sr); (function (f) { tone(y, sr, 0, 0.12, function (t) { return f * (1 + 5 * t); }, function (t) { return hump(0, 0.12, t) * exp(-10 * t); }, 0.25); })(f); mixLoop(x, y, 0.35 + 0.9 * r() * r(), r() * N); }
    yield; var n = yield* noises(N, r); yield* bqs(n, 'bp', 480, 0.8, sr); mix(x, n, 0.07); return yield* doneLoop([x], sr);
  }];
  R.lua = [S, function* (sr, r) {                         // wood fire: low breath, sparse snaps (loop)
    var N = Math.round(3.1 * sr), n = yield* noises(N, r), x = new Float32Array(N), i; yield* bqs(n, 'bp', 340, 0.6, sr); for (i = 0; i < N; i++) x[i] = n[i] * 0.16 * (1 + 0.4 * sin(TAU * 3 * i / N) * sin(TAU * 7 * i / N));
    for (i = 0; i < 70; i++) mixLoop(x, burst(r, sr, 0.002 + 0.007 * r(), 0.0003, 'bp', 900 + 3600 * r(), 1.1, 2), 0.12 + 0.75 * pow(r(), 4), r() * N); for (i = 0; i < 5; i++) { var y = buf0(0.06, sr); modes(y, sr, 0, 700 + 500 * r(), [[1, 0.5, 0.03], [2.3, 0.3, 0.02]], 1); mixLoop(x, y, 0.4, r() * N); } return yield* doneLoop([x], sr);
  }];
  R.chay = [S, function* (sr, r) {                        // pestle: wood, then wet meat, then the stone answers
    var x = buf0(0.34, sr); modes(x, sr, 0, 175, [[1, 1, 0.13, 0.002], [2.2, 0.7, 0.09, 0.002], [3.7, 0.4, 0.05]], 1); mix(x, burst(r, sr, 0.07, 0.002, 'bp', 720, 0.9, 2), 0.9); modes(x, sr, 0.004, 1420, [[1, 0.2, 0.14], [1.7, 0.1, 0.08]], 1); return done(x, sr, 0.001, 0.05);
  }];
  R.su = [S, function* (sr, r) { var x = hiss(r, sr, 0.42, 0, function (t) { return 1250 + 500 * sin(TAU * 1.7 * t); }, 4, function (t) { return hump(0, 0.42, t) * (0.6 + 0.4 * sin(TAU * 26 * t)); }); return done(x, sr, 0.01, 0.04); }];
  R.bat = [S, function* (sr, r) { var x = buf0(0.5, sr); modes(x, sr, 0, 1480, [[1, 1, 0.34], [1.02, 0.4, 0.3], [2.27, 0.5, 0.18], [3.8, 0.25, 0.09], [0.52, 0.3, 0.05]], 1); return done(x, sr, 0.0007, 0.1); }];
  R.hat = [S, function* (sr, r) { var x = buf0(0.95, sr); for (var i = 0; i < 130; i++) { var at = 0.85 * pow(r(), 0.8), a = 0.2 + 0.8 * r() * r(); modes(x, sr, at, 1500 + 2200 * r(), [[1, a, 0.016 + 0.014 * r()]], 1); if (i % 60 === 59) yield; } mix(x, hiss(r, sr, 0.9, 'bp', 2600, 0.9, function (t) { return hump(0, 0.9, t); }), 0.18); return done(x, sr, 0.004, 0.08); }];
  R.tach = [S, function* (sr, r) { var x = buf0(0.08, sr); mix(x, burst(r, sr, 0.004, 0.0004, 'bp', 2700, 1, 2), 1.4); modes(x, sr, 0, 1900, [[1, 0.6, 0.018]], 1); mix(x, burst(r, sr, 0.01, 0.0006, 'bp', 1700, 1.2, 2), 0.6, 0.013 * sr); return done(x, sr, 0.0005, 0.02); }];
  R.ly = [S, function* (sr, r) { var x = buf0(0.8, sr); modes(x, sr, 0, 1960, [[1, 1, 0.75], [1.008, 0.6, 0.6], [2.32, 0.4, 0.3], [4.1, 0.15, 0.12], [0.4, 0.12, 0.05]], 1); return done(x, sr, 0.0007, 0.2); }];
  R.psst = [S, function* (sr, r) { var x = buf0(0.7, sr); modes(x, sr, 0, 1700, [[1, 0.8, 0.03], [0.5, 0.6, 0.03]], 1); mix(x, hiss(r, sr, 0.66, 0, function (t) { return 3600 - 1500 * t; }, 0.6, function (t) { return smooth(0, 0.01, t) * exp(-6 * t); }), 1.1, 0.02 * sr); return done(x, sr, 0.0006, 0.1); }];
  R.tong = [S, function* (sr, r) {                        // hair clipper; it growls lower in thick hair
    var x = buf0(1.75, sr), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / sr, L = hump(0.35, 0.8, t) + hump(0.95, 1.5, t); ph += TAU * 100 * (1 - 0.07 * L - 0.5 * exp(-t * 30)) / sr; var w = ph / TAU % 1, s = 3.2 * exp(-7 * w) * sin(TAU * 7.3 * w) + 1.5 * sin(ph) + 1.1 * sin(2 * ph + 1) + (w < 0.5 ? 0.5 : -0.5); x[i] = s * (0.6 + 0.3 * L) + (r() - 0.5) * (0.5 + 2.4 * L) * pow(Math.abs(sin(ph)), 3); if (i % 12000 === 11999) yield; }
    bq(x, 'hp', 220, 0.7, sr); mix(x, bq(new Float32Array(x), 'bp', 1900, 1.4, sr), 0.8); bq(x, 'lp', 5200, 0.7, sr); env(x, sr, function (t) { return smooth(0, 0.02, t) * (1 - smooth(1.6, 1.74, t)); }); return done(x, sr, 0.002, 0.03);
  }];
  R.bong = [S, function* (sr, r) { var x = buf0(0.95, sr); for (var i = 0; i < 120; i++) { var at = 0.88 * r(); mix(x, burst(r, sr, 0.002 + 0.006 * r(), 0.0003, 'bp', 2600 + 3600 * r(), 1.4, 2), (0.15 + pow(r(), 3)) * hump(-0.1, 1, at), at * sr); } return done(x, sr, 0.002, 0.05); }];   // cellophane
  R.voi = [S, function* (sr, r) { var x = noise(Math.round(1.5 * sr), r); yield; sweep(x, sr, function (t) { return 1700 + 900 * sin(TAU * 0.9 * t); }, 0.6); env(x, sr, function (t) { return smooth(0, 0.12, t) * (1 - smooth(1.15, 1.48, t)) * (0.8 + 0.2 * sin(TAU * 11 * t)); }); return done(x, sr, 0.01, 0.1); }];
  R.de_xe = [S, function* (sr, r) {                       // starter whine, cough, then the good old Dream catches
    var x = buf0(1.7, sr), t = 0.42, y; tone(x, sr, 0, 0.4, function (t) { return 210 + 26 * sin(TAU * 11 * t); }, function (t) { return 0.35 * hump(-0.03, 0.42, t); }, 1);
    for (var i = 0; t < 1.62; i++) { y = buf0(0.055, sr); modes(y, sr, 0, 118 + 6 * r(), [[1, 0.8, 0.05, 0.002], [2.3, 1, 0.045, 0.002], [4.9, 0.6, 0.03], [9, 0.25, 0.02]], 1); mix(y, burst(r, sr, 0.022, 0.0015, 'bp', 1250, 0.7, 2), 0.7); mix(x, y, (i < 3 ? 0.9 : 0.75) * (1 - smooth(1, 1.65, t)) * (0.85 + 0.3 * r()), t * sr); t += i < 3 ? 0.09 : 0.034 + 0.02 * exp(-i / 6) + 0.012 * smooth(0.9, 1.6, t); if (i % 12 === 11) yield; }
    return done(x, sr, 0.004, 0.08);
  }];
  R.sat = [S, function* (sr, r) {                         // the iron gate that has asked for oil since 2009
    var x = buf0(1.05, sr), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / sr, f = 34 + 60 * hump(0, 1.05, t) + 12 * sin(TAU * 2.7 * t); ph += f / sr; if (ph >= 1) { ph -= 1; x[i] = 0.7 + 0.6 * r(); } } var y = new Float32Array(x); sweep(x, sr, function (t) { return 900 + 420 * hump(0, 1.05, t); }, 10); sweep(y, sr, function (t) { return 2050 + 700 * hump(0, 0.9, t); }, 12); mix(x, y, 0.7); env(x, sr, function (t) { return hump(-0.02, 1.05, t); }); return done(x, sr, 0.01, 0.05);
  }];
  R.va = [S, function* (sr, r) { var x = buf0(0.8, sr); modes(x, sr, 0, 240, [[1, 0.6, 0.5], [2.7, 0.8, 0.45], [4.1, 0.6, 0.4], [6.3, 0.4, 0.3], [9.2, 0.25, 0.2]], 1); modes(x, sr, 0.09, 252, [[2.7, 0.4, 0.3], [6.1, 0.2, 0.2]], 1); mix(x, burst(r, sr, 0.03, 0.0008, 'bp', 1200, 0.7, 3), 0.7); return done(x, sr, 0.0008, 0.15); }];
  R.vali = [S, function* (sr, r) {                        // little wheels over brick joints
    var x = hiss(r, sr, 1.5, 'bp', 700, 0.8, function (t) { return 0.45 * hump(0, 1.5, t); }); for (var i = 0; i < 15; i++) { var t = 0.06 + i * 0.092; modes(x, sr, t, 420 + 40 * r(), [[1, 0.8, 0.04], [2.2, 0.5, 0.03]], hump(-0.1, 1.5, t)); modes(x, sr, t + 0.026, 510, [[1, 0.5, 0.035], [2.4, 0.3, 0.02]], hump(-0.1, 1.5, t)); } return done(x, sr, 0.01, 0.1);
  }];
  R.gocua = [S, function* (sr, r) { var x = buf0(0.26, sr); modes(x, sr, 0, 188, [[1, 0.9, 0.13, 0.0015], [2.1, 0.9, 0.09], [3.3, 0.55, 0.06], [5.7, 0.3, 0.03]], 1); mix(x, burst(r, sr, 0.014, 0.0007, 'bp', 1300, 0.8, 3), 0.45); return done(x, sr, 0.0008, 0.05); }];
  R.ket = [S, function* (sr, r) {                         // wooden door, long and curious
    var x = buf0(0.95, sr), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / sr, f = 26 + 48 * hump(0, 0.95, t) + 9 * sin(TAU * 3.1 * t); ph += f / sr; if (ph >= 1) { ph -= 1; x[i] = 0.7 + 0.6 * r(); } } var y = new Float32Array(x); sweep(x, sr, function (t) { return 620 + 260 * hump(0, 0.95, t); }, 8); sweep(y, sr, function (t) { return 1480 + 400 * hump(0, 0.95, t); }, 9); mix(x, y, 0.6); env(x, sr, function (t) { return hump(-0.03, 0.95, t); }); return done(x, sr, 0.01, 0.05);
  }];
  R.vo = [S, function* (sr, r) { var x = buf0(1.6, sr); for (var i = 0; i < 95; i++) { var at = 0.04 + 1.45 * r(); mix(x, burst(r, sr, 0.022, 0.0007, 'bp', 900 + 1300 * r(), 1.1, 3), (0.35 + 0.65 * r()) * pow(hump(-0.12, 1.6, at), 0.8), at * sr); if (i % 40 === 39) yield; } return done(x, sr, 0.002, 0.1); }];   // family applause
  R.diem = [S, function* (sr, r) { var x = hiss(r, sr, 0.75, 0, function (t) { return 2600 - 2200 * smooth(0.1, 0.6, t); }, 0.8, function (t) { return smooth(0, 0.02, t) * (t < 0.14 ? 0.6 + 0.4 * sin(TAU * 48 * t) : 0.9 * exp(-7 * (t - 0.14))); }); return done(x, sr, 0.003, 0.15); }];
  R.chay_giay = [S, function* (sr, r) {                   // votive paper: a soft low flame and curling edges
    var x = noise(Math.round(3 * sr), r), i; bq(x, 'bp', 420, 0.6, sr); yield; env(x, sr, function (t) { return 0.42 * smooth(0, 0.5, t) * (1 - smooth(2.1, 3, t)) * (0.8 + 0.2 * sin(TAU * 5.3 * t) * sin(TAU * 1.7 * t)); });
    for (i = 0; i < 110; i++) { var at = 0.15 + 2.6 * r(); mix(x, burst(r, sr, 0.003 + 0.014 * r(), 0.0008, 'bp', 1100 + 2600 * r(), 1.1, 2), (0.06 + 0.6 * pow(r(), 3)) * hump(0, 3, at), at * sr); } return done(x, sr, 0.03, 0.3);
  }];

  /* ---- the great night */
  R.dongho = [LOW, function* (sr, r) {                    // the wall clock that is bigger than the television
    var x = buf0(1.9, sr); modes(x, sr, 0, 294, [[1, 0.8, 1.8, 0.002], [1.004, 0.4, 1.6], [2.76, 0.7, 1.1, 0.0015], [5.4, 0.35, 0.5], [8.9, 0.12, 0.2]], 1); yield; modes(x, sr, 0, 175, [[1, 0.35, 0.14, 0.002]], 1); mix(x, burst(r, sr, 0.02, 0.001, 'bp', 1600, 0.8, 3), 0.25); return done(x, sr, 0.001, 0.6);
  }];
  R.chua = [LOW, function* (sr, r) {                      // a bronze bell across the fields
    var x = buf0(4.6, sr), p = [[0.5, 0.5, 5], [1, 1, 4.6], [1.004, 0.7, 4.4], [1.19, 0.45, 3.2], [1.5, 0.35, 2.6], [2.01, 0.55, 2.4], [2.66, 0.3, 1.5], [3.4, 0.2, 0.9], [4.6, 0.1, 0.5]]; for (var i = 0; i < p.length; i++) { modes(x, sr, 0, 233, [[p[i][0], p[i][1], p[i][2], 0.012]], 1); if (i % 2) yield; } return done(x, sr, 0.006, 1.6);
  }];
  R.vut = [S, function* (sr, r) { var x = hiss(r, sr, 0.85, 0, function (t) { return 700 + 1700 * t; }, 2.2, function (t) { return pow(hump(0, 0.86, t), 1.2) * (0.8 + 0.2 * sin(TAU * 33 * t)); }); tone(x, sr, 0.05, 0.75, function (t) { return 760 + 1050 * t; }, function (t) { return 0.13 * hump(0, 0.75, t); }); return done(x, sr, 0.01, 0.05); }];
  R.no = [LOW, function* (sr, r) {                        // shell bursts: chest first, then the street rolls it around
    var x = buf0(2.1, sr), n = noise(x.length, r), m, i; yield; tone(x, sr, 0, 0.9, function (t) { return 48 + 78 * exp(-14 * t); }, function (t) { return 1.15 * exp(-7 * t); }); m = new Float32Array(n); bq(m, 'lp', 300, 0.7, sr); env(m, sr, function (t) { return smooth(0, 0.004, t) * exp(-6.5 * t); }); mix(x, m, 2.3); yield;
    bq(n, 'bp', 780, 0.6, sr); env(n, sr, function (t) { return smooth(0, 0.002, t) * exp(-10 * t); }); mix(x, n, 2.6); drive(x, 1.25); var e = new Float32Array(x); bq(e, 'lp', 900, 0.6, sr); mix(x, e, 0.2, 0.19 * sr); mix(x, e, 0.12, 0.41 * sr); mix(x, e, 0.07, 0.72 * sr); return done(x, sr, 0.0008, 0.5);
  }];
  R.lach = [S, function* (sr, r) {                        // gold rain crackle
    var x = buf0(1.7, sr); for (var i = 0; i < 210; i++) { var at = 1.6 * pow(r(), 1.15); mix(x, burst(r, sr, 0.0022 + 0.004 * r(), 0.0003, 'bp', 1700 + 3600 * r(), 0.9, 2), (0.25 + 0.75 * r()) * smooth(0, 0.18, at) * pow(1 - at / 1.7, 0.8), at * sr); if (i % 70 === 69) yield; } return done(x, sr, 0.002, 0.1);
  }];
  R.reo = [LOW, function* (sr, r) {                       // the whole alley: "ồ…" then laughter
    var x = buf0(3.4, sr); yield* babble([x], sr, r, 13, { hold: true, once: true }); env(x, sr, function (t) { return smooth(0, 0.35, t) * (1 - smooth(1.2, 3.3, t)); }); return done(x, sr, 0.03, 0.4);
  }];

  /* ---- the air around the house */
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
  R.ga = [S, function* (sr, r) {                          // ò ó o o
    var x = buf0(1.95, sr), sy = [[0, 0.17, 430, 560, 520, 0.7], [0.22, 0.16, 640, 830, 760, 0.85], [0.42, 0.24, 830, 1000, 930, 1], [0.68, 1.15, 960, 1010, 560, 1]];
    sy.forEach(function (s) { tone(x, sr, s[0], s[1], function (t) { var u = t / s[1]; return (u < 0.25 ? s[2] + (s[3] - s[2]) * u * 4 : s[3] + (s[4] - s[3]) * pow((u - 0.25) / 0.75, 2.2)) * (1 + 0.012 * sin(TAU * 31 * t)); }, function (t) { return s[5] * pow(hump(-0.02, 1.02, t / s[1]), 0.5) * (0.8 + 0.2 * sin(TAU * 74 * t)); }, 1.2); }); yield;
    var y = bq(new Float32Array(x), 'bp', 1500, 1.6, sr); mix(x, y, 1.4); bq(x, 'hp', 420, 0.7, sr); return done(x, sr, 0.004, 0.2);
  }];
  R.cuc = [S, function* (sr, r) { var x = buf0(0.12, sr); tone(x, sr, 0, 0.1, function (t) { return 520 + 260 * hump(0, 0.1, t); }, function (t) { return hump(0, 0.1, t) * (0.6 + 0.4 * sin(TAU * 90 * t)); }, 1.1); bq(x, 'bp', 1200, 0.9, sr); return done(x, sr, 0.002, 0.02); }];
  R.meo = [S, function* (sr, r) { var x = buf0(0.72, sr); tone(x, sr, 0, 0.68, function (t) { return 510 + 300 * hump(-0.05, 0.45, t) - 130 * smooth(0.3, 0.68, t); }, function (t) { return hump(-0.02, 0.69, t); }, 1); sweep(x, sr, function (t) { return 900 + 1100 * hump(0, 0.55, t); }, 1.5); return done(x, sr, 0.004, 0.08); }];
  R.giot = [S, function* (sr, r) { var x = buf0(0.2, sr); tone(x, sr, 0, 0.07, function (t) { return 900 * (1 + 7 * t); }, dec(0.08)); modes(x, sr, 0, 620, [[1, 0.3, 0.05]], 1); return done(x, sr, 0.001, 0.05); }];   // the tap nobody has fixed

  /* ------------------------------------------------------------------ scenes: s(recipe, at, gain, rate, pan, wet, {lp, dur, loop}) ; first number = length in seconds.
   * tr / tt / canh notes are given as semitones above D4 so that everything agrees with the music */
  function n1(f, base) { return 293.66 * pow(2, f / 12) / base; }
  var C = {                                               // shared gestures
    petals: function (s, r, at, list, g, step) { list.forEach(function (n, i) { s('canh', at + i * (step || 0.11) + r() * 0.02, g * (1 - 0.05 * i), n1(n, 1174.7), -0.5 + i / list.length, 0.25); }); },
    run: function (s, at, list, g, step) { list.forEach(function (n, i) { s(n < 5 ? 'tr1' : n < 10 ? 'tr2' : 'tr3', at + i * step, g * (0.8 + 0.2 * i / list.length), n1(n, n < 5 ? 293.66 : n < 10 ? 440 : 659.26), -0.3 + 0.6 * i / list.length, 0.12); }); }
  };
  var SC = {
    quetnha: [3.2, function (s, r) { [0, 0.42, 0.8, 1.16, 1.5, 1.82].forEach(function (t, i) { s('choi', t, 0.8 + 0.1 * (i % 2), (i % 2 ? 0.92 : 1.06) + 0.04 * r(), i % 2 ? 0.35 : -0.35, 0.05); }); s('bui', 2.08, 0.75, 1, 0.2, 0.1); s('tach', 2.3, 0.35, 0.8, -0.4); s('leng', 2.42, 0.32, 0.89, 0.1, 0.2); }],
    laucua: [3.0, function (s, r) { s('xit', 0, 0.6, 1, -0.2, 0.05); s('xit', 0.27, 0.6, 1.05, -0.1, 0.05); [[0.62, 1], [1.02, 2], [1.36, 1], [1.72, 2], [2.0, 1]].forEach(function (q, i) { s('kin' + q[1], q[0], 0.5, 0.94 + 0.05 * i, i % 2 ? 0.25 : -0.25, 0.06); }); s('leng', 2.36, 0.4, 1.335, 0.15, 0.25); s('leng', 2.44, 0.22, 2, 0.3, 0.25); }],
    giatrem: [2.7, function (s) { s('vai', 0, 0.8, 1, -0.2, 0.05); s('phat', 0.46, 0.8, 1, 0, 0.1); s('vai', 0.7, 0.7, 1.1, 0.2, 0.05); s('phat', 1.12, 0.65, 1.15, 0.1, 0.1); s('vong', 1.42, 0.6, 1, -0.4, 0.1); s('vai', 1.5, 0.5, 0.85, 0, 0.05); C.run(s, 2.2, [7, 12], 0.4, 0.12); }],
    bantho: [3.8, function (s) { s('vai', 0, 0.6, 1.25, -0.2, 0.05); s('vai', 0.5, 0.6, 1.35, 0.2, 0.05); s('bat', 1.02, 0.22, 0.72, 0.25, 0.2); s('diem', 1.35, 0.55, 1, -0.15, 0.1); s('chieng', 2.0, 0.6, 1.498, 0, 0.35); s('leng', 2.02, 0.14, 0.445, 0, 0.4); }],
    donbep: [3.3, function (s) { s('noi1', 0, 0.75, 1, -0.4, 0.08); s('noi2', 0.2, 0.7, 1, 0.3, 0.08); s('noi1', 0.42, 0.65, 1.26, 0.1, 0.08); s('noi2', 0.6, 0.6, 1.5, -0.2, 0.08); s('noi1', 0.86, 0.85, 0.84, 0.35, 0.08); s('bat', 1.02, 0.4, 0.9, -0.3, 0.08); s('vung', 1.34, 0.7, 1, 0.1, 0.08); s('noi2', 2.62, 0.5, 1.335, 0, 0.1); }],
    suadien: [3.6, function (s) { s('re', 0, 0.8, 1, 0, 0.04); s('xet', 1.22, 0.75, 1, 0.1, 0.12); s('van', 1.5, 0.55, 1, 0.1, 0.04); s('van', 1.86, 0.5, 1.12, 0.1, 0.04); s('cong', 2.28, 0.9, 1, -0.2, 0.08); s('ron', 2.32, 0.12, 1, 0, 0.05); C.petals(s, function () { return 0; }, 2.36, [12, 19, 24], 0.3, 0.07); }],
    vutdo: [3.4, function (s, r) { s('go1', 0, 0.8, 1, -0.4, 0.08); s('ton', 0.24, 0.65, 1, 0.3, 0.08); s('go1', 0.5, 0.75, 1.3, 0.1, 0.08); s('loxo', 0.72, 0.5, 1, -0.1, 0.08); s('ton', 0.98, 0.6, 0.7, -0.35, 0.08); s('noi2', 1.14, 0.35, 0.8, 0.4, 0.08); s('go1', 1.28, 0.8, 0.75, 0.2, 0.08); s('vali', 1.6, 0.5, 0.8, 0.1, 0.05); s('dat', 2.72, 0.95, 0.85, 0.3, 0.12); s('ton', 2.86, 0.25, 1.4, 0.45, 0.12); s('bop', 3.12, 0.3, 0.8, 0.2); }],
    ongtao: [3.9, function (s) { s('sui', 0, 0.5, 1, -0.3, 0.05); s('bum', 0.42, 0.85, 1, -0.25, 0.1); s('sui', 0.98, 0.45, 1.2, 0.25, 0.05); s('bum', 1.3, 0.7, 1.22, 0.3, 0.1); s('bum', 1.92, 0.9, 0.85, 0, 0.12); C.run(s, 2.36, [0, 2, 5, 7, 9, 12, 14, 17], 0.4, 0.085); s('sui', 2.5, 0.3, 1.5, 0.3, 0.1); s('leng', 3.08, 0.25, 1.335, 0.4, 0.4); }],
    dao: [3.5, function (s, r) { s('vali', 0, 0.3, 0.9, -0.4, 0.03, { stop: 0.8 }); s('la', 0.05, 0.8, 1, -0.3, 0.06); s('la', 0.62, 0.7, 1.15, 0.2, 0.06); s('dat', 1.18, 0.95, 1, 0, 0.08); s('la', 1.24, 0.5, 1.3, 0.1, 0.06); C.petals(s, r, 1.62, [12, 14, 19, 24, 21, 29], 0.42, 0.17); }],
    quat: [3.2, function (s, r) { s('la', 0, 0.8, 0.85, -0.25, 0.06); s('dat', 0.72, 0.95, 0.94, 0, 0.08); s('la', 0.8, 0.5, 1.1, 0.2, 0.06); [0, 7, 5, 12, 9, 14, 17].forEach(function (n, i) { s('tt1', 1.18 + i * 0.13 + 0.02 * r(), 0.34, n1(n + 12, 587.33), -0.4 + 0.13 * i, 0.12); }); s('go1', 2.4, 0.4, 2.3, 0.4, 0.05); s('go1', 2.62, 0.28, 2.6, 0.5, 0.05); }],
    mai: [3.4, function (s, r) { s('la', 0, 0.7, 1.2, 0.25, 0.06); s('dat', 0.66, 0.85, 1.12, 0, 0.08); s('la', 0.75, 0.4, 1.5, -0.1, 0.06); C.run(s, 1.1, [7, 9, 12, 14, 17, 19], 0.42, 0.13); C.petals(s, r, 1.95, [24, 19, 26, 31], 0.34, 0.19); }],
    hoa: [3.7, function (s, r) { s('keo', 0, 0.6, 1, -0.3, 0.05); s('la', 0.12, 0.35, 1.4, -0.2, 0.05); s('keo', 0.42, 0.6, 1.08, -0.2, 0.05); s('keo', 0.7, 0.55, 0.96, -0.1, 0.05); s('rot', 0.98, 0.65, 1, 0.2, 0.06); s('la', 2.12, 0.45, 1.25, 0.1, 0.05); C.petals(s, r, 2.42, [17, 21, 24], 0.4, 0.16); }],
    caudoi: [3.1, function (s) { s('giay', 0, 0.75, 1, -0.45, 0.05); s('bua', 0.78, 0.6, 1, -0.45, 0.1); s('bua', 0.98, 0.7, 1.03, -0.45, 0.1); s('giay', 1.22, 0.75, 1.08, 0.45, 0.05); s('bua', 1.98, 0.6, 1, 0.45, 0.1); s('bua', 2.16, 0.7, 1.04, 0.45, 0.1); s('cac', 2.42, 0.5, 1, 0, 0.12); s('tung', 2.56, 0.8, 1, 0, 0.14); }],
    denlong: [3.1, function (s) { s('giay', 0, 0.5, 1.3, -0.2, 0.05); s('van', 0.5, 0.35, 1.2, 0.1, 0.04); s('cong', 1.0, 0.85, 1.05, 0, 0.08); [0, 5, 7, 12, 14, 17, 19, 24, 26].forEach(function (n, i) { s('tt2', 1.12 + 0.11 * i, 0.3, n1(n + 12, 987.77), -0.6 + 0.15 * i, 0.16); }); s('ron', 1.05, 0.045, 1.2, 0, 0.05); }],
    phuc: [2.9, function (s) { s('bang', 0, 0.6, 1, -0.2, 0.05); s('bang', 0.5, 0.6, 1.1, 0.2, 0.05); s('giay', 0.95, 0.6, 1.25, 0, 0.05); s('phat', 1.52, 0.9, 1, 0, 0.08); s('gocua', 1.53, 0.45, 1.3, 0, 0.06); s('chieng', 1.82, 0.65, 2, 0, 0.25); C.run(s, 1.86, [12, 19], 0.3, 0.09); }],
    banhchung: [4.4, function (s) { s('la', 0, 0.75, 1, -0.3, 0.04); s('la', 0.42, 0.65, 0.85, 0.2, 0.04); s('lat', 0.92, 0.7, 1, -0.15, 0.04); s('lat', 1.3, 0.7, 1.15, 0.15, 0.04); s('phat', 1.68, 0.6, 1.2, 0, 0.05); s('dat', 1.86, 0.6, 1.3, 0, 0.05); s('soi', 1.95, 1.7, 1, 0.1, 0.03, { fade: [0.35, 0.8], dur: 2.45 }); s('lua', 1.8, 1.9, 1, -0.15, 0.03, { fade: [0.3, 0.8], dur: 2.6 }); s('vung', 2.35, 0.16, 0.86, 0.2, 0.05); }],
    gioche: [3.2, function (s) { var t = 0; [1, 0.75, 1, 0.75, 1, 0.8, 1, 0.8].forEach(function (g, i) { s('chay', t, 0.9 * g, i % 2 ? 1.12 : 0.96, i % 2 ? 0.22 : -0.22, 0.06); t += 0.27 - 0.008 * i; }); s('la', 2.0, 0.4, 1.3, 0, 0.04); s('lat', 2.24, 0.55, 1.2, 0.1, 0.04); s('phat', 2.66, 0.9, 0.95, 0, 0.08); s('phat', 2.84, 0.6, 1.1, 0.1, 0.08); }],
    duahanh: [3.0, function (s) { s('su', 0, 0.7, 1, -0.1, 0.06); s('bat', 0.4, 0.4, 0.6, 0.2, 0.08); [0.62, 0.8, 0.94, 1.14].forEach(function (t, i) { s('giot', t, 0.6, 0.55 + 0.09 * i, -0.2 + 0.13 * i, 0.06); s('bum', t, 0.16, 1.7, 0, 0.04); }); s('sui', 1.32, 0.5, 0.85, 0, 0.05); s('su', 1.86, 0.65, 0.9, 0.1, 0.06); s('bat', 2.26, 0.75, 0.52, 0, 0.1); s('dat', 2.27, 0.45, 1.6, 0, 0.06); s('bop', 2.56, 0.5, 0.7, 0, 0.06); }],
    mut: [2.9, function (s, r) { s('gocua', 0, 0.5, 1.7, 0, 0.05); s('hat', 0.16, 0.75, 1, -0.2, 0.05); s('hat', 0.72, 0.6, 1.2, 0.25, 0.05); [1.56, 1.84, 2.02, 2.3].forEach(function (t, i) { s('tach', t, 0.75, 0.92 + 0.16 * r(), i % 2 ? 0.35 : -0.35, 0.05); }); C.run(s, 2.36, [12, 17], 0.35, 0.1); }],
    nguqua: [3.4, function (s) { s('bat', 0, 0.45, 0.45, 0, 0.1); [[0.3, 0.9, 0], [0.66, 1.05, -0.2], [0.98, 1.2, 0.2], [1.26, 1.4, -0.1], [1.5, 1.6, 0.12]].forEach(function (q, i) { s('dat', q[0], 0.75 - 0.05 * i, q[1] * 1.35, q[2], 0.06); s('tt1', q[0] + 0.03, 0.26, n1([12, 14, 17, 19, 21][i], 587.33), q[2] * 2, 0.15); }); s('la', 1.62, 0.3, 1.4, 0, 0.05); s('chieng', 2.02, 0.36, 1.498, 0, 0.35); }],
    bia: [3.1, function (s, r) { for (var i = 0; i < 9; i++) s('ly', 0.02 + 0.105 * i + 0.03 * r(), 0.3 + 0.2 * r(), 0.72 + 0.35 * r(), -0.4 + 0.8 * r(), 0.05); s('dat', 1.06, 1, 1.05, 0, 0.08); s('ly', 1.08, 0.4, 0.8, 0.2, 0.05); s('ly', 1.13, 0.35, 0.95, -0.2, 0.05); s('psst', 1.62, 0.85, 1, 0, 0.05); s('sui', 1.92, 0.35, 1.5, 0.1, 0.05); s('ly', 2.4, 0.55, 1.0, -0.15, 0.12); s('ly', 2.43, 0.45, 1.19, 0.15, 0.12); }],
    aomoi: [3.4, function (s) { s('cat', 0, 0.8, 1, -0.3, 0.04); s('cat', 0.66, 0.8, 1.06, -0.1, 0.04); s('keo', 1.28, 0.7, 1, 0.1, 0.05); s('keo', 1.46, 0.7, 1.1, 0.1, 0.05); s('vai', 1.62, 0.55, 1.2, 0.2, 0.05); s('phat', 2.06, 0.7, 1.1, 0, 0.08); s('vong', 2.1, 0.4, 1.6, 0.3, 0.08, { stop: 0.3 }); C.petals(s, function () { return 0; }, 2.44, [19, 24, 29], 0.36, 0.1); }],
    cattoc: [3.7, function (s) { s('tong', 0, 0.36, 1, -0.25, 0.04); [1.86, 2.0, 2.14, 2.36, 2.5].forEach(function (t, i) { s('keo', t, 0.55, 1.1 + 0.05 * (i % 3), 0.3 - 0.1 * i, 0.05); }); s('xit', 2.82, 0.5, 0.9, 0.2, 0.05); s('phat', 3.06, 0.6, 1.2, 0, 0.06); s('leng', 3.2, 0.34, 1.19, 0.1, 0.25); }],
    lixi: [3.0, function (s, r) { for (var i = 0; i < 7; i++) s('bao', 0.13 * i, 0.5 + 0.05 * i, 1.05 + 0.05 * i, -0.45 + 0.15 * i, 0.04, { stop: 0.32 }); s('xu', 1.12, 0.45, 1, -0.2, 0.08); s('xu', 1.42, 0.45, 1.12, 0.2, 0.08); s('bao', 1.9, 0.75, 0.95, 0, 0.05); C.run(s, 2.24, [12, 14, 19], 0.4, 0.1); s('gong', 2.42, 0.3, 0.667, 0, 0.25); }],
    quabieu: [3.3, function (s) { s('bong', 0, 0.75, 1, -0.25, 0.04); s('bong', 0.66, 0.65, 1.12, 0.25, 0.04); s('cat', 1.42, 0.5, 1.4, 0, 0.04); s('lat', 1.86, 0.55, 1.4, -0.1, 0.04); s('lat', 2.12, 0.5, 1.6, 0.1, 0.04); s('bop', 2.44, 0.6, 0.9, 0, 0.06); C.run(s, 2.5, [7, 12, 16 + 1], 0.38, 0.09); }],
    ruaxe: [4.2, function (s) { s('voi', 0, 0.7, 1, -0.2, 0.04); s('kin1', 1.36, 0.34, 0.7, 0.2, 0.04); s('kin2', 1.68, 0.34, 0.72, -0.1, 0.04); s('kin1', 1.94, 0.32, 0.78, 0.1, 0.04); s('de_xe', 2.36, 0.8, 1, 0.1, 0.08); s('leng', 3.92, 0.22, 1.335, 0.3, 0.2); }],
    veque: [4.1, function (s) { s('sat', 0, 0.62, 1, -0.4, 0.1); s('va', 1.0, 0.75, 1, -0.35, 0.12); s('vali', 1.22, 0.75, 1, -0.2, 0.05); s('gocua', 2.68, 0.35, 1.2, 0.1, 0.06); s('dat', 2.78, 0.75, 1.3, 0.15, 0.08); C.run(s, 3.0, [0, 7, 9, 12, 16 + 1], 0.42, 0.11); s('reo', 2.95, 0.22, 1.3, 0.2, 0.15, { fade: [0.1, 0.5], dur: 1.1 }); }],
    tatnien: [4.2, function (s, r) { s('dam', 0, 0.8, 1.05, 0, 0.05, { fade: [0.3, 1], dur: 4.1 }); for (var i = 0; i < 13; i++) { s(i % 3 === 1 ? 'bat' : 'cac', 0.1 + 0.15 * i + 0.06 * r(), i % 3 === 1 ? 0.3 : 0.24, i % 3 === 1 ? 0.8 + 0.4 * r() : 1.5 + 0.5 * r(), -0.6 + 1.2 * r(), 0.05); } s('rot', 1.35, 0.35, 1.3, 0.3, 0.05, { stop: 0.8 }); [0, 0.03, 0.075, 0.13, 0.16].forEach(function (t, k) { s('ly', 2.62 + t, 0.5, [0.75, 1.12, 0.89, 1.33, 1][k], -0.4 + 0.2 * k, 0.12); }); s('reo', 2.5, 0.42, 1.35, 0, 0.1, { fade: [0.15, 0.6], dur: 1.4 }); s('vo', 2.9, 0.24, 1.1, 0, 0.05); }],
    giaothua: [15, function (s, r) {
      s('dam', 0, 0.2, 0.92, 0, 0.1, { fade: [0.8, 3], dur: 11, loop: true, lp: 1500 }); s('reo', 0.15, 0.32, 1, 0, 0.3); s('reo', 5.2, 0.22, 1.12, -0.2, 0.3); s('vo', 0.6, 0.25, 1, 0.2, 0.2); s('vo', 1.8, 0.2, 1.1, -0.2, 0.2);
      for (var i = 0; i < 12; i++) s('dongho', 0.1 + i * 0.78, 0.4, 1, -0.3, 0.12);
      [[0.4, 1.15, 0.9, -0.35], [1.75, 2.45, 0.75, 0.45], [2.7, 3.35, 1, 0], [3.9, 4.6, 0.7, -0.6], [4.5, 5.15, 0.85, 0.5], [5.6, 6.3, 1, -0.15], [6.6, 7.2, 0.7, 0.6], [7.2, 7.85, 0.8, -0.5], [7.9, 8.5, 1, 0.15], [8.6, 9.15, 0.6, 0.5], [9.0, 9.6, 0.75, -0.4], [10.1, 10.7, 0.95, 0.1]].forEach(function (q, k) {
        s('vut', q[0], 0.16, 0.9 + 0.3 * r(), q[3], 0.2); s('no', q[1], 0.62 * q[2], 0.82 + 0.4 * r(), q[3], 0.2); if (k % 3 !== 1) s('lach', q[1] + 0.25, 0.3 * q[2], 0.85 + 0.35 * r(), q[3] * 0.8, 0.25);
      });
      s('chua', 9.8, 0.7, 0.944, 0.1, 0.4); s('chua', 12.2, 0.4, 0.944, 0.1, 0.5, { fade: [0.01, 1.4], dur: 2.8 });
    }],
    xongdat: [3.9, function (s) { [0, 0.2, 0.46].forEach(function (t, i) { s('gocua', t, 0.75 + 0.1 * i, 1, -0.2, 0.14); }); s('cong', 0.98, 0.5, 0.8, -0.2, 0.08); s('ket', 1.1, 0.6, 1, -0.2, 0.08); s('gocua', 1.96, 0.35, 0.8, -0.05, 0.06); s('gocua', 2.3, 0.4, 0.84, 0.1, 0.06); s('cac', 2.6, 0.5, 1, 0.1, 0.1); s('tung', 2.72, 0.75, 1, 0, 0.12); C.run(s, 2.74, [0, 5, 7, 12, 14, 19], 0.44, 0.09); s('gong', 3.24, 0.28, 0.667, 0.1, 0.3); }],
    chuc: [3.8, function (s) { s('vai', 0, 0.4, 0.9, -0.2, 0.04); s('phat', 0.32, 0.4, 0.8, 0, 0.05); C.run(s, 0.55, [0, 2, 5, 7, 9, 12], 0.42, 0.085); s('sao1', 1.12, 0.34, n1(19, 587.33), 0.15, 0.25, { fade: [0.02, 0.25], dur: 0.62 }); s('sao1', 1.68, 0.34, n1(14, 587.33), 0.15, 0.25, { fade: [0.02, 0.4], dur: 1.0 }); s('bao', 1.75, 0.55, 1, -0.2, 0.05); s('bao', 2.1, 0.5, 1.15, 0.2, 0.05); s('vo', 2.0, 0.55, 1, 0, 0.08); s('reo', 1.95, 0.25, 1.4, 0, 0.1, { fade: [0.2, 0.7], dur: 1.5 }); }],
    hoavang: [4.2, function (s) { s('diem', 0, 0.42, 0.95, 0, 0.08); s('chay_giay', 0.35, 0.8, 1, 0, 0.06); s('giay', 0.9, 0.18, 0.8, 0.2, 0.05); s('chua', 1.7, 0.42, 1.26, 0, 0.45, { fade: [0.01, 1.2], dur: 2.5 }); }]
  };
  /* one-shots by name: function(s, r, engine) */
  var ONE = {
    tick: function (s, r, st) { var up = st.climb(); s('clack', 0, 0.8, 0.97 + 0.06 * r(), 0, 0.03); s('gong', 0.045, 0.42, n1([12, 14, 17, 19, 21, 24, 26, 29][up], 880), 0.06, 0.16); },
    untick: function (s) { s('un', 0, 0.7, 1, 0, 0.03); }, page: function (s, r) { s('trang', 0, 0.7, 0.94 + 0.12 * r(), 0.1, 0.03); },
    coin: function (s, r) { s('xu', 0, 0.6, 0.97 + 0.06 * r(), 0, 0.06); }, envelope: function (s, r) { s('bao', 0, 0.8, 0.96 + 0.08 * r(), 0, 0.04); s('tt2', 0.33, 0.16, n1(24, 987.77), 0.1, 0.2); },
    pop: function (s, r) { s('bop', 0, 0.7, 0.92 + 0.16 * r(), 0, 0.02); }, bell: function (s) { s('leng', 0, 0.6, 0.891, 0, 0.2); }, gong: function (s) { s('chieng', 0, 0.8, 1.498, 0, 0.3); }, trong: function (s) { s('cac', 0, 0.5, 1, 0, 0.08); s('tung', 0.13, 0.9, 1, 0, 0.1); },
    phao: function (s, r) { s('vut', 0, 0.18, 0.95 + 0.3 * r(), 0, 0.15); s('no', 0.62, 0.8, 0.85 + 0.3 * r(), 0, 0.15); s('lach', 0.85, 0.45, 0.9 + 0.3 * r(), 0, 0.2); }, no: function (s, r) { s('no', 0, 0.8, 0.85 + 0.3 * r(), 0, 0.15); s('lach', 0.22, 0.45, 0.9 + 0.3 * r(), 0, 0.2); },
    ga: function (s, r) { s('ga', 0, 0.6, 0.97 + 0.06 * r(), 0, 0.15); }, meo: function (s, r) { s('meo', 0, 0.6, 0.94 + 0.14 * r(), 0, 0.06); }, gocua: function (s) { [0, 0.2, 0.46].forEach(function (t) { s('gocua', t, 0.8, 1, 0, 0.12); }); },
    ly: function (s, r) { s('ly', 0, 0.5, 0.9, -0.1, 0.12); s('ly', 0.03, 0.45, 1.12, 0.1, 0.12); }, vo: function (s) { s('vo', 0, 0.7, 1, 0, 0.08); }, bum: function (s, r) { s('bum', 0, 0.7, 0.9 + 0.3 * r(), 0, 0.08); }, xoa: function (s) { s('bui', 0, 0.7, 1, 0, 0.05); }
  };
  var ALIAS = { on: 'tick', check: 'tick', off: 'untick', uncheck: 'untick', trang: 'page', tien: 'coin', xu: 'coin', lixi: 'envelope', baolixi: 'envelope', tap: 'pop', chon: 'pop', chuong: 'bell', cong: 'gong', phaohoa: 'phao', firework: 'phao', rooster: 'ga', cat: 'meo', knock: 'gocua', clink: 'ly', clap: 'vo', splash: 'bum' };
  // loudness trims in dB, printed by: node dev/sound-render.js <dir> '^[oc]_' trim
  var TRIM = /*TRIM*/{"tick":-3.7,"untick":-5.8,"page":-12.5,"coin":-10.2,"envelope":-13.9,"pop":-3.1,"bell":-9.7,"gong":-11.4,"trong":-9.3,"phao":-6.3,"no":-6.9,"ga":-16,"meo":-15.2,"gocua":-3.4,"ly":-8.2,"vo":-8,"bum":-11.2,"xoa":-8.2,"$quetnha":-10.9,"$laucua":-9.1,"$giatrem":-12.5,"$bantho":-11.5,"$donbep":-3.9,"$suadien":-13.2,"$vutdo":-6.2,"$ongtao":-14.4,"$dao":-11.9,"$quat":-12.9,"$mai":-11.1,"$hoa":-11,"$caudoi":-12.4,"$denlong":-8.1,"$phuc":-12.8,"$banhchung":-14.7,"$gioche":-8.8,"$duahanh":-11.4,"$mut":-11.5,"$nguqua":-7.7,"$bia":-13.7,"$aomoi":-13.2,"$cattoc":-5,"$lixi":-13.1,"$quabieu":-11,"$ruaxe":-14.5,"$veque":-10,"$tatnien":-12.9,"$giaothua":-4.6,"$xongdat":-13.9,"$chuc":-14.2,"$hoavang":-16.3}/*END*/;

  /* ------------------------------------------------------------------ hour curves */
  var H = {
    city:   [[0, 0.14], [3, 0.1], [5, 0.25], [7, 0.85], [9, 0.8], [13, 0.5], [16, 0.8], [18.5, 0.95], [21, 0.5], [23, 0.22]],
    market: [[0, 0], [4.8, 0], [6.5, 0.8], [8, 1], [11, 0.8], [13, 0.4], [15.5, 0.8], [18.5, 0.9], [20.5, 0.45], [22, 0.06]],
    bikes:  [[0, 0.006], [3, 0.003], [5.5, 0.03], [7, 0.11], [9, 0.09], [13, 0.045], [17, 0.12], [19, 0.1], [22, 0.025]],
    birds:  [[0, 0], [4.8, 0], [5.6, 0.45], [7.5, 0.34], [10, 0.14], [13, 0.05], [16.5, 0.09], [18, 0.04], [18.6, 0]],
    crow:   [[0, 0], [3.8, 0], [4.6, 0.045], [6.2, 0.05], [7.5, 0.012], [12, 0.002], [18, 0]],
    cluck:  [[0, 0], [5.5, 0], [7, 0.05], [16, 0.05], [17.8, 0]],
    crick:  [[0, 1], [4.3, 0.8], [5.4, 0], [18.6, 0], [20, 0.4], [22.5, 1]],
    clock:  [[0, 1], [4, 1], [5.4, 0], [20.8, 0], [22, 1]],
    sing:   [[0, 0], [13.5, 0], [14.2, 0.5], [16, 0.5], [16.6, 0], [18.4, 0], [19.2, 1], [21.6, 1], [22.4, 0]]
  };

  /* ------------------------------------------------------------------ the tune – original, written for this app. Degrees of D E G A B (0 = D4, 5 = D5 …), ':' beats (½ if absent), '~' rest */
  var TUNE = {
    A: ['5 4 3:1 5 6 5:1', '3 4 3 2 1:1 3:1', '2 3 5:1 4 3 2 1', '0:1.5 1 3:2', '5 4 3:1 6 7 6:1', '8 7 6 5 4:1 6:1', '5 6 4:1 3 2 3 4', '5:3 ~:1'],
    B: ['7:1.5 6 8:2', '6 7 6 5 4:2', '5:1.5 4 6:1 5:1', '3 4 2:1 3:2', '7:1.5 8 9:1 8:1', '10:1 9 8 7:1 6:1', '8 7 6:1 4 5 6:1', '5:3 ~:1'],
    C: ['3 5 6:1 ~:2', '6 5 3:1 ~:2', '2 3 5 6 8:1 6:1', '5 3 2 1 0:2', '5 6 8:1 ~:2', '8 6 5:1 ~:2', '4 5 6 4 3:1 1:1', '0:3 ~:1'],
    D: ['4:3 3:1', '1:2.5 2 3:1', '4:1.5 5 6:2', '4:4', '6:3 5:1', '4:1.5 3 2:1 1:1', '3:2 2:1 0:1', '1:3 ~:1'],
    E: ['3:1 5 3 2:1 3:1', '5 6 5 3 5:2', '6:1 8 6 5:1 6:1', '4 5 4 3 1:2', '3:1 5 3 2:1 0:1', '1 2 3 5 6:1 5:1', '8:1 6 5 3 5 4 3', '5:3 ~:1']
  };
  var BASS = { A: [0, 7, 5, 0, 0, 2, 5, 0], B: [5, 2, 0, 7, 5, 0, 7, 0], C: [0, 7, 5, 0, 0, 7, 2, 0], D: [2, 2, 5, 5, 2, 5, 7, 2], E: [0, 7, 7, 2, 0, 7, 5, 0], '-': [0, 7, 5, 0, 0, 7, 5, 0] };
  for (var tk in TUNE) TUNE[tk] = TUNE[tk].map(function (b) { var at = 0; return b.split(' ').map(function (w) { var q = w.split(':'), o = [at, q[0] === '~' ? null : +q[0], q[1] ? +q[1] : 0.5]; at += o[2]; return o; }).filter(function (o) { return o[1] !== null; }); });
  // drums per bar in eighths: T big, t small, c rim, m wooden fish, s coins
  var DRUM = { d0: '', d1: 'm...m.m.', d2: 'T.c.t.cs', d3: 'T.ctT.cc', d4: 'T..mt.m.', d5: 'T.t.Tctc', fill: 'T.tttcTT', big: 'TsctTsct', big2: 'TsttTTcs', roll: 'tttttttt' };
  // a section: tune, first voice, second voice (heterophony), drums, accompaniment density 0..2 [, bars]
  var SONG = {
    ngay: [['-', 0, 0, 'd1', 1, 4], ['A', 'tranh', 0, 'd2', 1], ['A', 'tt', 'sao', 'd2', 1], ['B', 'sao', 0, 'd4', 1], ['C', 'tranh', 'tt', 'd3', 0], ['E', 'tt', 0, 'd2', 1], ['D', 'bau', 0, 'd1', 2], ['B', 'tranh', 'sao', 'd4', 1], ['A', 'sao', 'tranh', 'd5', 1], ['-', 0, 0, 'd0', 2, 4]],
    toi: [['-', 0, 0, 'd0', 2, 4], ['D', 'bau', 0, 'd0', 2], ['A', 'tranh', 0, 'd0', 1], ['D', 'sao', 0, 'd0', 2], ['B', 'bau', 0, 'd0', 2], ['-', 0, 0, 'd0', 1, 4], ['E', 'sao', 'tranh', 'd0', 1], ['D', 'tranh', 'bau', 'd0', 2]],
    giaothua: [['-', 0, 0, 'roll', 0, 2], ['A', 'tt', 'sao', 'big', 1], ['E', 'tranh', 'tt', 'big', 1], ['B', 'sao', 'tt', 'big2', 1], ['C', 'tt', 'sao', 'big', 1], ['A', 'sao', 'tranh', 'big2', 1], ['D', 'bau', 'sao', 'd4', 2], ['-', 0, 0, 'roll', 1, 2], ['B', 'tt', 'sao', 'big', 1], ['A', 'sao', 'tt', 'big2', 1]]
  };
  var BPM = { ngay: 104, toi: 63, giaothua: 116 }, LOUD = { ngay: 1, toi: 1, giaothua: 1 };

  var CAP = 11e6, KEEP = { clack: 1, gong: 1, un: 1, trang: 1, xu: 1, bao: 1, bop: 1, leng: 1 };
  var WARM = ['clack', 'gong', 'un', 'bop', 'trang', 'xu', 'bao', 'leng', 'tr2', 'tr3', 'tr1', 'tt1', 'tt2', 'sao1', 'sao2', 'bau', 'tram', 'cac', 'mo', 'tung', 'sinh', 'chieng', 'ngo', 'se1', 'se2', 'se3', 'se4', 'choi', 'dat', 'la', 'canh', 'phat', 'vai', 'giay', 'reo'];

  /* ------------------------------------------------------------------ engine on any BaseAudioContext */
  function Engine(ctx, opt) {
    opt = opt || {};
    var self = this, r = rng(opt.seed != null ? opt.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0), bufs = {}, bytes = 0, peakBytes = 0, queue = [], job = null, useN = 0;
    var env = { hour: 9, progress: 0, chap: 10, rain: null, phao: null }, cnt = { sfx: 0, scn: 0, amb: 0, mus: 0 }, loops = {}, lastPump = -1, rest = {}, breath = [1, 1], breathAt = 0;
    var rainAt = -1, rainOn = 0, rainLv = 0, singOn = 0, singNext = 0, singAt = 0, singBase = 1, clockAt = 0, clockUntil = -1, clockNext = 0, clock0 = 0, mus = null, wantMus = false, force = null, sc = null, pend = null, climbN = -1, climbAt = -99;

    /* graph: amb, band -> under(duck) -> master(mute) -> limiter -> soft clip -> out ; sfx -> master ; two reverbs, before and after the duck */
    function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    var clip = ctx.createWaveShaper(), cv = new Float32Array(4097), i;
    for (i = 0; i < 4097; i++) { var u = i / 2048 - 1, a = Math.abs(u); cv[i] = (u < 0 ? -1 : 1) * (a < 0.23 ? a : 0.23 + 0.11 * Math.tanh((a - 0.23) / 0.11)); }
    clip.curve = cv; clip.connect(ctx.destination);
    var TH = -15, RA = 12, lim = ctx.createDynamicsCompressor(); lim.threshold.value = TH; lim.knee.value = 3; lim.ratio.value = RA; lim.attack.value = 0.002; lim.release.value = 0.18;
    var trim = gain(pow(10, 0.6 * (TH + 1.4) * (1 - 1 / RA) / 20), clip); lim.connect(trim);
    var master = gain(1, lim), sfx = gain(1, master), under = gain(1, master), amb = gain(0.7, under), band = gain(0, under), wetS = gain(1), wetU = gain(1), revOn = false;
    function reverb() {                                  // a narrow courtyard with tiled walls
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
      while (bytes + size > CAP) { var old = null, k; for (k in bufs) if (!bufs[k].n && !KEEP[k] && !(pend && pend.names.indexOf(k) >= 0) && (!old || bufs[k].used < bufs[old].used)) old = k; if (!old) break; bytes -= bufs[old].size; delete bufs[old]; }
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
      if (pend && pend.names.every(has)) { var p = pend; pend = null; p.go(); }
      return !!job || queue.length > 0;
    }

    /* ---- one voice */
    var MAX = { sfx: 30, scn: 76, amb: 30, mus: 48 };
    function voice(name, t, o) {                          // o: k kind, g, rate, pan, wet, lp, loop, to, at (attack), dur, rel, stop
      var k = o.k || 'sfx'; if (cnt[k] >= MAX[k]) return null;
      var B0 = buf(name), s = ctx.createBufferSource(), g = gain(1), nodes = [s, g], head = s, out = g, G = num(o.g, 1); B0.n++; B0.used = ++useN;
      t = Math.max(t, ctx.currentTime); s.buffer = B0.b; s.playbackRate.value = o.rate || 1;
      if (o.lp) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; s.connect(f); head = f; nodes.push(f); }
      head.connect(g);
      if ((o.pan || o.panner) && ctx.createStereoPanner) { out = ctx.createStereoPanner(); out.pan.value = clamp(o.pan || 0, -1, 1); g.connect(out); nodes.push(out); }
      out.connect(o.to || (k === 'amb' ? amb : k === 'mus' ? band : sfx));
      if (o.wet) { reverb(); var w = gain(o.wet, o.wetTo || (k === 'sfx' || k === 'scn' ? wetS : wetU)); out.connect(w); nodes.push(w); }
      if (o.loop) s.loop = true;
      if (o.dur) { var a = o.at || 0.01, e = t + o.dur, rl = o.rel || 0.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(G, t + a); g.gain.setValueAtTime(G, Math.max(t + a, e - rl)); g.gain.linearRampToValueAtTime(0, Math.max(t + a, e - rl) + rl); } else g.gain.value = G;
      if (o.stop) { g.gain.setValueAtTime(G, t + o.stop - 0.05); g.gain.linearRampToValueAtTime(0, t + o.stop); }
      cnt[k]++;
      s.onended = function () { s.onended = null; cnt[k]--; B0.n--; for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} } };
      s.start(t, o.offset || 0); if (o.dur) s.stop(t + o.dur + 0.06); else if (o.stop) s.stop(t + o.stop + 0.02);
      return { s: s, g: g, f: o.lp ? nodes[2] : null, p: out !== g ? out : null, t: t };
    }
    function sway(p, rate, t, n, depth, step) { for (var i = 0; i < n; i++) p.linearRampToValueAtTime(rate * st((i % 2 ? -0.45 : 1) * depth * (1 - i / n)), t + i * (step || 0.09)); p.linearRampToValueAtTime(rate, t + n * (step || 0.09)); }

    /* ---- one-shots and scenes: first a list, then the buffers, then the clock */
    function lay(fn, g) { var L = []; fn(function (name, at, gn, rate, pan, wet, o) { L.push([name, at, gn * g, rate || 1, pan || 0, wet || 0, o || {}]); }, r, self); return L; }
    function spill(L, t, p, pitch, to, wetTo) {
      return L.map(function (q) {
        var o = q[6], v = { g: q[2], rate: q[3] * pitch, pan: clamp(q[4] + p, -1, 1), wet: q[5], lp: o.lp, loop: o.loop || q[0] === 'soi' || q[0] === 'lua', to: to, wetTo: wetTo, stop: o.stop, k: to ? 'scn' : 'sfx' };
        if (o.dur) { v.dur = o.dur; v.at = o.fade[0]; v.rel = o.fade[1]; } return voice(q[0], t + q[1], v);
      });
    }
    function names(L) { var o = {}; L.forEach(function (q) { o[q[0]] = 1; }); return Object.keys(o); }
    self.climb = function () { var t = ctx.currentTime; climbN = t - climbAt > 10 ? 0 : (climbN + 1) % 8; climbAt = t; return climbN; };
    var lastAt = {};
    self.play = function (name, o) {
      o = o || {}; if (!Object.prototype.hasOwnProperty.call(ONE, name)) { if (!Object.prototype.hasOwnProperty.call(ALIAS, name)) return false; name = ALIAS[name]; }
      var t = num(o.at, ctx.currentTime); if (t - (lastAt[name] === undefined ? -9 : lastAt[name]) < 0.04) return true; lastAt[name] = t;
      spill(lay(ONE[name], db(name) * clamp(num(o.gain, 1), 0, 1.6)), t, clamp(num(o.pan, 0), -1, 1), clamp(num(o.pitch, 1), 0.3, 3)); return true;
    };
    function db(n) { return pow(10, (TRIM[n] || 0) / 20); }
    self.scene = function (id, o) {
      if (!Object.prototype.hasOwnProperty.call(SC, id)) return 0; o = o || {};
      if (o.on === false) { endScene(0.2); self.play('untick', { at: o.at }); return 0.4; }
      var len = SC[id][0], asked = ctx.currentTime; if (sc && sc.id === id && asked - sc.t < 0.25 || pend && pend.id === id) return len;
      var L = lay(SC[id][1], db('$' + id) * clamp(num(o.gain, 1), 0, 1.6)), N = names(L);
      function go() {
        endScene(0.22); var t = Math.max(num(o.at, 0), ctx.currentTime), g = gain(1, sfx), w = gain(1); reverb(); w.connect(wetS); sc = { id: id, t: t, end: t + len + 2.5, g: g, w: w, v: spill(L, t, 0, 1, g, w) }; ms0 = t + len; self.duck(len * 1000 - 400, id === 'giaothua' ? 0.5 : 0.4);
      }
      if (opt.sync || N.every(has)) go();
      else { pend = { id: id, names: N, go: go }; N.slice().reverse().forEach(function (n) { if (has(n) || job && job.name === n) return; var i = queue.indexOf(n); if (i >= 0) queue.splice(i, 1); queue.unshift(n); }); }
      return len;
    };
    function endScene(fade) { if (!sc) return; var o = sc, t = ctx.currentTime; sc = null; old.push(o); o.g.gain.setTargetAtTime(0, t, fade / 3); o.w.gain.setTargetAtTime(0, t, fade / 3); o.cut = t + Math.max(fade * 2, 0.3); o.v.forEach(function (v) { if (v && v.s.onended) try { v.s.stop(o.cut); } catch (e) {} }); if (ms0 > t) self.duck(0); }
    var old = [], ms0 = 0;
    function sweepOld() { var t = ctx.currentTime; if (sc && t > sc.end) { sc.cut = t; old.push(sc); sc = null; } old = old.filter(function (o) { if (t < o.cut) return true; o.g.disconnect(); o.w.disconnect(); return false; }); }
    self.prepare = function (id) { if (Object.prototype.hasOwnProperty.call(SC, id)) names(lay(SC[id][1], 1)).forEach(want); };
    self.pending = function () { return !!pend; };

    /* ---- small lives outside */
    function A(name, t, g, rate, pan, wet, lp, more) { var o = { k: 'amb', g: g, rate: rate, pan: pan, wet: wet, lp: lp }; for (var q in more) o[q] = more[q]; return voice(name, t, o); }
    function chirps(t, g, pan) { var n = 2 + Math.floor(r() * 4), b = 0.92 + r() * 0.14, k = 1 + Math.floor(r() * 4), i, nm; for (i = 0; i < n; i++) { nm = 'se' + (r() < 0.65 ? k : 1 + Math.floor(r() * 4)); if (!want(nm)) return; A(nm, t, g * (0.6 + 0.4 * r()), b * (0.97 + r() * 0.06), pan, 0.5, 5600); t += 0.13 + r() * 0.24; } }
    function bike(t) {
      if (!want('may1')) return; var v = 6 + r() * 5, d = 13 + r() * 16, dir = r() < 0.5 ? -1 : 1, half = 3.4 + r(), n = 18, rate = 0.86 + r() * 0.4, i;
      var o = voice('may1', t, { k: 'amb', g: 0, rate: rate, lp: 900, panner: true, loop: true, offset: r() * 2, stop: half * 2 + 0.1, wet: 0.2 }); if (!o) return; o.g.gain.cancelScheduledValues(0); o.g.gain.setValueAtTime(0, o.t);
      for (i = 0; i <= n; i++) { var u = i / n * 2 - 1, tt = u * half, x = v * tt, q = Math.sqrt(x * x + d * d), at = o.t + tt + half + 0.001, dop = 1 / (1 + (x * v / q) / 343 * 1.2), gg = 0.62 * pow(5 / q, 0.95) * pow(Math.cos(u * PI / 2), 0.8), cut = clamp(5200 * 7 / q, 420, 3000); if (i) { o.g.gain.linearRampToValueAtTime(i === n ? 0 : gg, at); o.f.frequency.linearRampToValueAtTime(cut, at); o.s.playbackRate.linearRampToValueAtTime(rate * dop, at); if (o.p) o.p.pan.linearRampToValueAtTime(dir * x / q * 0.8, at); } }
    }
    function phao(t, g) { if (!want('no') | !want('lach')) return; var p = r() * 1.6 - 0.8, m = 0.75 + 0.4 * r(); A('no', t, g * (0.5 + 0.5 * r()), m, p, 0.5, 900 + 900 * r()); if (r() < 0.5) A('lach', t + 0.3, g * 0.22, m, p, 0.5, 4200); }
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
        for (i = singAt; i < t && want('tung'); i += 0.84) { A('tung', i, 0.026 * fade, 1.1, 0.45, 0.4, 420); A('tram', i + 0.42, 0.03 * fade, st(-5 + (r() < 0.3 ? 7 : 0)), 0.45, 0.3, 480); }
        singAt = t + 0.6 + 1.2 * r();
      }
    }

    /* ---- long loops: start when first heard, end when silent */
    function loop(name, level, cut, tc, src, rate) {
      var L = loops[name], now = ctx.currentTime; if (level < 0.0008) level = 0;
      if (!L) {
        src = src || name; if (!level || !want(src)) return; var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, amb), e = bufs[src]; e.n++; e.used = ++useN;
        s.buffer = e.b; s.loop = true; s.playbackRate.value = rate || 1; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = cut; s.connect(f); f.connect(g); s.start(now, r() * e.b.duration); g.gain.setValueAtTime(0, now); L = loops[name] = { s: s, f: f, g: g, v: 0, c: cut, off: 0, e: e };
      }
      if (Math.abs(level - L.v) > 0.01 * Math.max(level, L.v) + 1e-5) { L.g.gain.setTargetAtTime(level, now, tc || 0.8); L.v = level; }
      if (Math.abs(cut - L.c) > 0.02 * L.c) { L.f.frequency.setTargetAtTime(cut, now, tc || 0.8); L.c = cut; }
      if (level) L.off = 0; else if (!L.off) L.off = now + 8 * (tc || 0.8);
      else if (now > L.off) { delete loops[name]; L.s.onended = function () { L.e.n--; try { L.s.disconnect(); L.f.disconnect(); L.g.disconnect(); } catch (e) {} }; L.s.stop(now + 0.02); }
    }

    function air(now) {
      var dt = lastPump < 0 ? 0.2 : Math.min(0.6, now - lastPump); if (lastPump >= 0 && dt <= 0) return; lastPump = now;
      var h = env.hour, d = env.chap, pr = env.progress, at = now + 0.05;
      function hit(rate, key, gap) { if (dt <= 0 || r() >= 1 - exp(-rate * dt) || key && now < (rest[key] || 0)) return false; if (key) rest[key] = now + gap; return true; }
      var tet1 = d <= 0 && d > -1, eve = d === 1 ? smooth(15.5, 19.5, h) : 0;               // mồng 1; the last afternoon, when everybody has gone home
      var busy = tet1 ? 0 : d < 0 ? 0.25 : (0.16 + 0.84 * (1 - smooth(2, 18, d))) * (1 - eve);
      var hush = tet1 ? 0.42 + 0.3 * smooth(8, 13, h) : 1 - 0.5 * eve;
      if (now > breathAt) { breath = [0.75 + 0.5 * r(), 0.75 + 0.5 * r()]; breathAt = now + 3 + 5 * r(); }
      // rain: by itself it drops in now and then, mostly in the evening
      if (env.rain !== null) rainLv = env.rain;
      else { if (rainAt < 0) rainAt = now + 40 + 120 * r(); if (now > rainAt) { rainOn = rainOn || tet1 ? 0 : 0.4 + 0.45 * r(); rainAt = now + (rainOn ? 60 + 60 * r() : 160 + 260 * r()); } rainLv += clamp(rainOn - rainLv, -0.05 * dt, 0.05 * dt); }
      var mk = curve(H.market, h) * busy, dry = 1 - 0.7 * smooth(0.1, 0.7, rainLv), city = (0.085 + 0.085 * curve(H.city, h)) * hush * (1 - 0.35 * mk), far = 520 + 900 * curve(H.city, h) * hush;
      loop('ngo', city * breath[0], far, 1.6); loop('ngo2', city * 0.8 * breath[1], far * 0.85, 1.6, 'ngo', 0.8129);
      loop('dam', 0.15 * mk * breath[1], 900 + 900 * mk, 2); loop('dam2', 0.11 * mk * breath[0], 700 + 700 * mk, 2, 'dam', 0.8373);
      loop('de', 0.02 * curve(H.crick, h) * dry, 4300, 2); loop('mua', 0.17 * pow(rainLv, 1.2), 1700 + 2300 * rainLv, 1.5);
      var fire = d > 0 && d <= 3 ? Math.max(smooth(18, 20, h), 1 - smooth(4, 6, h)) * smooth(0.25, 0.5, pr) * (1 - 0.6 * eve) : 0; loop('lua', 0.075 * fire, 3800, 2.5); loop('soi', 0.06 * fire, 1300, 2.5);
      if (hit(curve(H.bikes, h) * hush * (0.7 + 0.6 * busy))) bike(at);
      if (hit(curve(H.birds, h) * dry * (tet1 ? 1.4 : 1))) chirps(at + r() * dt, 0.014 + 0.018 * r(), r() * 1.7 - 0.85);
      if (hit(curve(H.crow, h) * (tet1 ? 1.2 : 1), 'crow', 13) && want('ga')) A('ga', at, 0.03 + 0.02 * r(), 0.93 + 0.14 * r(), r() < 0.5 ? -0.6 : 0.5, 0.9, 2600);
      if (d > 0 && hit(curve(H.cluck, h) * dry) && want('cuc')) { var n = 2 + Math.floor(4 * r()), p = r() * 1.2 - 0.6, t = at; while (n--) { A('cuc', t, 0.045 * (0.6 + 0.4 * r()), 0.9 + 0.2 * r(), p, 0.3, 3000); t += 0.16 + 0.22 * r(); } }
      if (hit(0.085 * (1 - smooth(0.25, 0.5, pr))) && want('giot')) { A('giot', at, 0.045, 0.96 + 0.08 * r(), -0.45, 0.4); if (r() < 0.6) A('giot', at + 1.1, 0.036, 1.03, -0.45, 0.4); }
      if (tet1 && h > 4 && h < 11 && hit(0.05, 'chua', 26) && want('chua')) A('chua', at, 0.085, 0.94, 0.35, 0.9, 1400);
      if (tet1 && h > 5 && h < 21 && hit(0.02, 'lao', 20) && want('canh')) [24, 19, 29].forEach(function (n, i) { if (r() < 0.75) A('canh', at + 0.3 * i + 0.2 * r(), 0.02, n1(n, 1174.7), -0.3, 0.5); });   // the blossom branch by the open door
      var ph = env.phao !== null ? env.phao : tet1 && h < 0.4 || d === 1 && h >= 23.995 ? 1 - smooth(0.25, 0.4, h < 12 ? h : 0) : 0;
      if (ph && hit(1.1 * ph)) phao(at + r() * dt, 0.22); if (ph && hit(0.09, 'reo', 7) && want('reo')) A('reo', at, 0.06, 0.95 + 0.2 * r(), r() - 0.5, 0.8, 1300);
      // karaoke: forty seconds of courage, a minute of mercy
      var kk = (d > 0 ? 1 - eve : tet1 ? 0.7 : 0.8) * curve(H.sing, h) * (rainLv > 0.3 ? 0 : 1);
      if (now > singOn) { if (kk > 0.2 && now > singNext) { kEnd = singAt = now + 0.2; singOn = now + 38 + 30 * r(); singNext = singOn + 45 + 50 * r(); singBase = st(-3 + 5 * r()); } } else if (kk > 0) sing(now);
      // the wall clock, at night, comes and goes
      var ck = curve(H.clock, h) * (1 - smooth(0, 0.3, rainLv)) * (ph ? 0 : 1);
      if (ck > 0.3) {
        if (now > clockNext) { clockUntil = now + 16 + 12 * r(); clockNext = clockUntil + 30 + 50 * r(); clockAt = clock0 = now + 0.1; }
        while (clockAt < now + 0.45 && clockAt < clockUntil && want('mo')) { A('mo', clockAt, 0.02 * ck * sin(PI * clamp((clockAt - clock0) / (clockUntil - clock0), 0, 1)), Math.round(clockAt - clock0) % 2 ? 1.5 : 1.7, 0.35, 0.3, 1800); clockAt += 1; }
      }
    }

    /* ---- the band */
    function M(name, t, g, rate, pan, wet, more) { var o = { k: 'mus', g: g, rate: rate, pan: pan, wet: wet }; for (var q in more) o[q] = more[q]; return voice(name, t, o); }
    function semi(d) { return [0, 2, 5, 7, 9][((d % 5) + 5) % 5] + 12 * Math.floor(d / 5); }
    function tr(s, t, g, pan) { var f = 293.66 * st(s), n = f < 380 ? 0 : f < 560 ? 1 : 2, b = [293.66, 440, 659.26][n], v = M('tr' + (n + 1), t, g * [0.72, 0.9, 1][n], f / b, pan, 0.22); if (v) v.rate = f / b; return v; }
    var last = {};
    var PLAY = {
      tranh: function (d, t, len, g, slow) {
        var s = semi(d), v; if (len > 0.8 && r() < 0.3) tr(semi(d + 1), t - 0.075, g * 0.4, -0.15); if (slow && r() < 0.4) tr(s - 12, t - 0.05, g * 0.5, -0.25);
        v = tr(s, t, g, -0.18 + 0.03 * (d - 4)); if (!v) return; var p = v.s.playbackRate, q = v.rate;
        if (len > 0.7) { p.setValueAtTime(q, v.t); if (r() < 0.3) { p.setValueAtTime(q * st(-1.8), v.t); p.setValueAtTime(q * st(-1.8), v.t + 0.05); p.linearRampToValueAtTime(q, v.t + 0.17); sway(p, q, v.t + 0.32, 6, 0.16); } else sway(p, q, v.t + 0.2, 7, 0.22); }
      },
      tt: function (d, t, len, g) {
        var s = semi(d) + (d < 4 ? 12 : 0), f = 293.66 * st(s), hi = f > 760, nm = hi ? 'tt2' : 'tt1', q = f / (hi ? 987.77 : 587.33), pn = 0.22 - 0.02 * d, i, n;
        M(nm, t, g * 0.62, q, pn, 0.2); if (len > 0.7) { n = Math.floor(Math.min(len, 1.6) / 0.1) - 1; for (i = 1; i <= n; i++) M(nm, t + 0.1 * i + 0.004 * r(), g * (i % 2 ? 0.13 : 0.18) * (1 + 0.5 * sin(PI * i / n)), q, pn, 0.2); }
      },
      sao: function (d, t, len, g, slow) {
        var s = semi(d) + (d < 4 ? 12 : 0), f = 293.66 * st(s), nm = f < 730 ? 'sao1' : 'sao2', q = f / (nm === 'sao1' ? 587.33 : 880), v = M(nm, t, g * 0.27, q, 0.12, 0.34, { dur: Math.min(len * 0.96 + 0.06, 2.2), at: slow ? 0.09 : 0.03, rel: slow ? 0.25 : 0.09 }); if (!v) return;
        var p = v.s.playbackRate, from = last.sao; if (from !== undefined && Math.abs(from - s) < 6 && from !== s && r() < 0.6) { p.setValueAtTime(q * st(clamp(from - s, -2, 2)), v.t); p.linearRampToValueAtTime(q, v.t + (slow ? 0.12 : 0.06)); } else if (len > 0.7 && r() < 0.4) { p.setValueAtTime(q * st(2), v.t); p.setValueAtTime(q, v.t + 0.07); } last.sao = s;
      },
      bau: function (d, t, len, g) {
        var s = semi(d), q = 293.66 * st(s) / 440, v = M('bau', t, g * (d < 3 ? 0.33 : 0.42), q, 0, 0.32); if (!v) return; var p = v.s.playbackRate, from = last.bau;
        if (from !== undefined && Math.abs(from - s) < 8 && from !== s) { p.setValueAtTime(q * st(clamp(from - s, -3, 3)), v.t); p.linearRampToValueAtTime(q, v.t + 0.16); } else p.setValueAtTime(q, v.t); if (len > 0.7) sway(p, q, v.t + 0.4, 9, 0.38, 0.1); last.bau = s;
      }
    };
    function modeNow() { if (force) return force; var h = env.hour, d = env.chap; return d <= 0 && d > -1 && h < 1 || d === 1 && h >= 23.95 ? 'giaothua' : h >= 20 || h < 5.5 ? 'toi' : 'ngay'; }
    function section() {
      var S0 = SONG[mus.mode], i = mus.sec % S0.length, q = S0[i].slice(); mus.sec++;
      if (mus.sec > S0.length && q[1]) { var vs = ['tranh', 'tt', 'sao', 'bau']; if (r() < 0.5) q[1] = vs[Math.floor(r() * (q[0] === 'D' || mus.mode === 'toi' ? 4 : 3))]; if (mus.mode === 'toi' && q[1] === 'tt') q[1] = 'tranh'; if (r() < 0.4 || q[2] === q[1]) q[2] = 0; if (mus.mode === 'giaothua' && !q[2]) q[2] = q[1] === 'sao' ? 'tt' : 'sao'; }   // later rounds: other hands take the tune
      mus.s = q; mus.k = 0; mus.n = q[5] || 8;
    }
    function bar() {
      var want2 = modeNow(); if (want2 !== mus.mode && (mus.k >= mus.n || want2 === 'giaothua' || mus.mode === 'giaothua' && mus.k % 4 === 0)) { mus.mode = want2; mus.sec = 0; mus.k = mus.n = 0; } if (mus.k >= mus.n) section();
      var q = mus.s, k = mus.k++, md = mus.mode, T = 60 / BPM[md], t0 = mus.t0, L = LOUD[md], slow = md === 'toi', fest = md === 'giaothua', b0 = BASS[q[0]][k % 8], i, end = k === mus.n - 1;
      if (!TUNE[q[0]]) L *= 1.7;
      function h() { return (r() - 0.5) * 0.013; }
      // the tune, and the same tune told by a second hand
      var line = TUNE[q[0]] && TUNE[q[0]][k];
      if (line) line.forEach(function (n) {
        if (slow && n[2] < 0.6 && n[0] % 1 && r() < 0.45) return; var len = n[2] * T, acc = (n[0] === 0 ? 1.08 : n[0] % 1 ? 0.82 : 0.95) * (0.93 + 0.12 * r()), d = n[1];
        PLAY[q[1]](d, t0 + n[0] * T + h(), len, 0.3 * L * acc, slow);
        if (q[2] && !(n[0] % 1 && r() < 0.5)) PLAY[q[2]](d + (q[2] === 'tt' && d < 6 ? 5 : q[2] === 'tranh' && d > 4 ? -5 : 0), t0 + n[0] * T + 0.018 + h(), len, 0.14 * L * acc, slow);
      });
      // long last notes are answered
      if (line && end && !slow && r() < 0.8) { var up = r() < 0.5, st0 = up ? 3 : 10; for (i = 0; i < 4; i++) PLAY[q[1] === 'tt' ? 'tranh' : 'tt'](st0 + (up ? i : -i), t0 + (2 + 0.5 * i) * T + h(), 0.2, 0.13 * L); }
      // thick string and open fifths
      M('tram', t0 + h(), (b0 === 2 ? 0.18 : 0.23) * L, st(b0 > 6 ? b0 - 12 : b0), -0.05, 0.08); if (!slow) M('tram', t0 + 2 * T + h(), 0.2 * L, st((b0 > 6 ? b0 - 12 : b0) + (r() < 0.6 ? 7 : 12)), -0.05, 0.08);
      if (q[4]) { var pat = slow ? [0, 7, 12, 19, 14, 12, 7, 12] : r() < 0.5 ? [0, 7, 12, 7, 14, 12, 7, 12] : [0, 12, 7, 12, 0, 12, 7, 14]; for (i = 1; i < 8; i++) { var kp0 = q[4] > 1 ? 0.92 : i % 2 ? 0.45 : 0.75; if (r() > kp0) continue; var ss = b0 + pat[i]; if (ss % 12 === 4 || ss % 12 === 1 || ss % 12 === 11 || ss % 12 === 6) ss += 1; tr(ss - (b0 > 6 ? 12 : 0), t0 + i * 0.5 * T + h(), (q[4] > 1 ? 0.105 : 0.07) * L * (0.8 + 0.4 * r()), -0.45 + 0.05 * i); } }
      if (!q[0] || q[0] === '-' && !(k % 2) && q[3] !== 'roll') tr(b0 + 24 - (b0 > 6 ? 12 : 0), t0 + (slow ? 1.5 : 2.5) * T, 0.12 * L, 0.3);
      // drums
      var dr = DRUM[q[3]]; if (end && dr && q[3] !== 'd1' && q[3] !== 'roll') dr = DRUM.fill;
      for (i = 0; dr && i < 8; i++) {
        var c = dr[i], t = t0 + i * 0.5 * T + h() * 0.5, g = (0.85 + 0.3 * r()) * L * (fest ? 1.12 : 1); if (q[3] === 'roll') g *= 0.35 + 0.65 * (k * 8 + i) / (mus.n * 8);
        if (c === 'T') M('tung', t, 0.3 * g, 1, 0, 0.1); else if (c === 't') M('tung', t, 0.17 * g, 1.62, 0.12, 0.08); else if (c === 'c') M('cac', t, 0.1 * g, 1, 0.2, 0.08); else if (c === 'm') M('mo', t, 0.12 * g, i % 4 ? 1.33 : 1, -0.3, 0.12); else if (c === 's') M('sinh', t, 0.08 * g, 1, 0.35, 0.08);
        if (q[3] === 'roll') M('tung', t + 0.25 * T, 0.12 * g, 1.62, 0.12, 0.08); if (fest && c === 'T' && i === 0) M('sinh', t, 0.07 * g, 0.9, 0.35, 0.1);
      }
      if (k === 0 && (slow || fest)) M('chieng', t0, (fest ? 0.17 : 0.12) * L, 0.749, 0, 0.3); if (slow && q[0] === '-' && k % 2) M('mo', t0 + 3 * T, 0.05 * L, 0.8, -0.3, 0.4);
      mus.t0 += 4 * T * (slow && end ? 1.04 : 1);
    }
    self.music = function (b, m) {
      var t = ctx.currentTime, p = band.gain; force = SONG[m] ? m : null; if (!!b === wantMus) return; wantMus = !!b; p.cancelScheduledValues(t);
      if (b) { if (!mus) mus = { mode: modeNow(), sec: 0, k: 0, n: 0 }; mus.t0 = Math.max(mus.t0 || 0, t + 0.15); p.setTargetAtTime(num(opt.musicGain, 0.27), t, 0.35); } else p.setTargetAtTime(0, t, 0.3);
    };
    function play() { if (!wantMus) return; var t = ctx.currentTime; if (mus.t0 < t - 0.05) mus.t0 = t + 0.1; while (mus.t0 < t + 0.7) bar(); }

    /* ---- public */
    self.pump = function () { var t = ctx.currentTime; sweepOld(); if (self.airOn !== false) air(t); play(); };
    self.set = function (o) { if (!o) return; env.hour = ((num(o.hour, env.hour) % 24) + 24) % 24; env.progress = clamp(num(o.progress, env.progress), 0, 1); env.chap = num(o.chap, env.chap); if ('rain' in o) env.rain = typeof o.rain === 'number' && isFinite(o.rain) ? clamp(o.rain, 0, 1) : null; if ('phao' in o) env.phao = typeof o.phao === 'number' && isFinite(o.phao) ? clamp(o.phao, 0, 1) : null; self.airOn = true; };
    self.duck = function (ms, to) { var t = ctx.currentTime, p = under.gain; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(num(to, 0.3), t, 0.12); p.setTargetAtTime(1, t + ms / 1000, 0.5); } else p.setTargetAtTime(1, t, 0.3); };
    self.mute = function (b, now) { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.05); };
    self.warm = function () { WARM.forEach(want); }; self.slice = slice; self.buf = buf; self.sing = function () { singNext = 0; }; self.airOn = false;
    self.stats = function () { return { bytes: bytes, peakBytes: peakBytes, sfx: cnt.sfx + cnt.scn, amb: cnt.amb, mus: cnt.mus, loops: Object.keys(loops), buffers: Object.keys(bufs).length, pending: queue.length + (job ? 1 : 0), music: wantMus ? mus.mode + ' ' + (mus.s ? mus.s[0] + ':' + mus.k : '') : '', scene: sc ? sc.id : '', rain: rainLv, busses: old.length }; };
  }

  /* ------------------------------------------------------------------ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, D = root.document, ctx = null, eng = null, dead = false, muted = false, wanted = false, started = false;
  var timer = 0, warmTimer = 0, sleep = 0, lastEnv = null, waiting = [], wantMusic = false, musicMode, seen = -1, stuck = 0, fast = 0;
  function safe(f) { try { return f(); } catch (e) { if (Tet.Sound && Tet.Sound.debug && root.console) console.warn('Tet.Sound', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function clock() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }   // also from iOS 'interrupted'; refused: the next touch tries again
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function onState() {
    if (!ctx) return;
    if (ctx.state === 'running') { started = true; if (hidden() || muted) return; safe(function () { eng.music(wantMusic, musicMode); }); startTimers(); var n = clock(), w = waiting; waiting = []; w.forEach(function (q) { if (n - q[2] < 600) now(q[0], q[1], q[3]); }); }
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
  function now(kind, a, o) { safe(function () { if (kind === 's') { eng.scene(a, o); if (eng.pending()) { clearTimeout(warmTimer); warmTimer = setTimeout(warmStep, 0); } } else eng.play(a, o); }); }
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
  Tet.Sound = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(ONE), scenes: Object.keys(SC), debug: false,
    setMuted: function (b) { muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { waiting = []; sleep = setTimeout(function () { if (muted) { stopTimers(); suspend(); } }, 400); } else if (wanted) { resume(); onState(); } },
    play: function (n, o) { ask('p', n, o); },
    scene: function (id, o) { if (!Object.prototype.hasOwnProperty.call(SC, id)) return 0; ask('s', id, o); return o && o.on === false ? 0.4 : SC[id][0]; },
    prepare: function (id) { if (eng) safe(function () { eng.prepare(id); }); },
    ambience: function (o) { if (!o) return; if (eng) safe(function () { eng.set(o); }); else { lastEnv = lastEnv || {}; for (var k in o) lastEnv[k] = o[k]; } },
    music: function (b, mode) { wantMusic = !!b; musicMode = mode; if (eng && ctx.state === 'running' && !muted) safe(function () { eng.music(wantMusic, mode); eng.pump(); }); },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _R: R, _SC: SC, _ONE: ONE, _TRIM: TRIM
  };
})(typeof window !== 'undefined' ? window : globalThis);
