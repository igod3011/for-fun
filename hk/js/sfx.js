/* Hk.Sfx – the cartoon sound box. Everything is synthesised sample by sample into small mono buffers (lazily, a few ms at a time).
 *   Hk.Sfx.unlock()            inside a tap / key handler, as often as you like
 *   Hk.Sfx.setMuted(b) .isMuted()
 *   Hk.Sfx.play(name [, {gain, pitch, pan}])     Hk.Sfx.names lists them
 *   Hk.Sfx.loop(vehicleId | null)                one vehicle bed at a time, crossfaded
 *   Hk.Sfx.music(bool)                           quiet lo-fi / city-pop, generative, never the same twice
 *   Hk.Sfx.duck(ms)                              music and beds step back for ms (0 = at once back)
 * Ceiling: the master is a soft clipper that cannot exceed -9.3 dBFS. No exception ever leaves this file. */
(function (root) {
  'use strict';
  var Hk = root.Hk = root.Hk || {}, TAU = Math.PI * 2, sin = Math.sin, exp = Math.exp, pow = Math.pow, min = Math.min, max = Math.max;
  function rng(a) { a >>>= 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function sm(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function bell(a, b, x) { return x <= a || x >= b ? 0 : sin(Math.PI * (x - a) / (b - a)); }
  var SR = 32000;

  /* ---------------------------------------------------------------- tiny synth: every voice is added into x */
  function buf(sec) { return new Float32Array(Math.ceil(sec * SR)); }
  function bq(x, type, f, q, loop) {                                                   // f: number or function(t)
    var n = x.length, x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2, fn = typeof f === 'function';
    function co(fr) { var w = TAU * min(fr, SR * 0.45) / SR, c = Math.cos(w), al = sin(w) / (2 * q), a0 = 1 + al; if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else { b0 = al; b1 = 0; b2 = -al; } b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * c / a0; a2 = (1 - al) / a0; }
    if (!fn) co(f); for (var pass = loop ? 0 : 1; pass < 2; pass++) for (var i = 0; i < n; i++) { if (fn && !(i & 31)) co(f(i / SR)); var v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; if (pass) x[i] = y; } return x;
  }
  function noise(sec, r) { var x = buf(sec); for (var i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x; }
  function add(d, s, at, g) { var o = Math.round((at || 0) * SR); for (var i = 0; i < s.length && i + o < d.length; i++) if (i + o >= 0) d[i + o] += s[i] * (g === undefined ? 1 : g); return d; }
  function env(x, f) { for (var i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; }
  // tone: freq(t) Hz, amp(t), shape 0 sine .. 1 brighter
  function tone(x, at, len, fr, am, br) { var ph = 0, o = Math.round(at * SR), n = Math.round(len * SR), fn = typeof fr === 'function'; for (var i = 0; i < n && i + o < x.length; i++) { var t = i / SR; ph += TAU * (fn ? fr(t) : fr) / SR; var e = am(t) * min(1, i / 60) * min(1, (n - i) / 90), v = sin(ph); if (br) v += br * (0.5 * sin(2 * ph) + 0.33 * sin(3 * ph) + 0.2 * sin(4 * ph) + 0.12 * sin(5 * ph)); x[i + o] += v * e; } return x; }
  function dec(t60, a) { return function (t) { return (a || 1) * exp(-6.9 * t / t60); }; }
  function hit(x, at, len, f, q, a, r, t60) { var s = noise(len, r); bq(s, 'bp', f, q); env(s, dec(t60 || len)); return add(x, s, at, a); }

  /* ---------------------------------------------------------------- one-shots: [loudness target dB (short RMS), function(r)] */
  var S = {
    hop: [-23, function () { var x = buf(0.24); return tone(x, 0, 0.22, function (t) { return 260 + 620 * sm(0, 0.16, t); }, function (t) { return exp(-9 * t); }, 0.18); }],
    boing: [-22, function () { var x = buf(0.62); return tone(x, 0, 0.6, function (t) { return 150 + 190 * exp(-3 * t) + 70 * exp(-3.2 * t) * sin(TAU * 15 * t); }, dec(0.6), 0.55); }],
    pop: [-22, function (r) { var x = buf(0.13); tone(x, 0, 0.09, function (t) { return 420 + 1500 * sm(0, 0.05, t); }, dec(0.09)); return hit(x, 0, 0.03, 2600, 1.2, 0.5, r); }],
    step: [-32, function (r) { var x = buf(0.1); hit(x, 0, 0.05, 900, 1.4, 1.2, r); hit(x, 0.035, 0.05, 1900, 1.6, 0.9, r); return x; }],
    whoosh: [-25, function (r) { var x = noise(0.62, r); bq(x, 'bp', function (t) { return 420 + 1900 * bell(0, 0.62, t); }, 0.9); return env(x, function (t) { return pow(bell(0, 0.62, t), 1.6); }); }],
    plane: [-24, function (r) { var x = buf(1.7), n = noise(1.7, r); bq(n, 'bp', function (t) { return 260 + 900 * sm(0, 1.1, t); }, 0.8); env(n, function (t) { return 0.8 * bell(0, 1.7, t); }); tone(x, 0, 1.7, function (t) { return 90 + 150 * sm(0, 1.2, t); }, function (t) { return 0.32 * bell(0, 1.7, t) * (0.7 + 0.3 * sin(TAU * (14 + 16 * t) * t)); }, 0.9); return add(x, n, 0, 1); }],
    sneeze: [-22, function (r) { var x = buf(0.75), n = noise(0.42, r); tone(x, 0, 0.26, function (t) { return 320 + 420 * t / 0.26; }, function (t) { return 0.55 * bell(0, 0.27, t); }, 0.5); bq(n, 'bp', function (t) { return 2900 - 2600 * t; }, 0.8); env(n, dec(0.34)); add(x, n, 0.3, 1.5); return tone(x, 0.3, 0.2, function (t) { return 420 - 900 * t; }, dec(0.2, 0.8), 0.6); }],
    horn: [-23, function () { var x = buf(1.5); [117, 146.8, 175].forEach(function (f, i) { tone(x, 0.02 * i, 1.4, function (t) { return f * (1 - 0.03 * exp(-14 * t)); }, function (t) { return 0.36 * sm(0, 0.09, t) * (1 - sm(1.0, 1.38, t)); }, 0.95); }); return bq(x, 'lp', 1500, 0.6); }],
    horn2: [-24, function () { var x = buf(0.95); [233, 294].forEach(function (f) { [0, 0.36].forEach(function (a, k) { tone(x, a, k ? 0.5 : 0.2, f, function (t) { return 0.4 * sm(0, 0.03, t) * (1 - sm(k ? 0.32 : 0.13, k ? 0.5 : 0.2, t)); }, 0.8); }); }); return bq(x, 'lp', 2100, 0.6); }],
    dingding: [-22, function () { var x = buf(1.35); [0, 0.21].forEach(function (a, k) { [[1, 1, 1], [2.01, 0.55, 0.8], [2.98, 0.4, 0.45], [4.6, 0.22, 0.25], [6.3, 0.1, 0.14]].forEach(function (p) { tone(x, a, 1.1, 1244 * p[0], dec(p[2] * (k ? 1.05 : 0.7), p[1] * (k ? 1 : 0.85))); }); }); return x; }],
    doors: [-25, function (r) { var x = buf(1.35); [[784, 0], [988, 0.13], [1175, 0.26], [988, 0.39]].forEach(function (n) { tone(x, n[1], 0.45, n[0], dec(0.4, 0.7), 0.12); }); var n = noise(0.5, r); bq(n, 'bp', function (t) { return 700 + 900 * t; }, 1); env(n, function (t) { return bell(0, 0.5, t); }); add(x, n, 0.62, 0.55); return hit(x, 1.1, 0.12, 260, 1.4, 2.2, r); }],
    beep: [-23, function () { var x = buf(0.42); [0, 0.19].forEach(function (a) { [415, 523].forEach(function (f) { tone(x, a, 0.13, f, function (t) { return 0.4 * sm(0, 0.01, t) * (1 - sm(0.1, 0.13, t)); }, 0.9); }); }); return bq(x, 'lp', 2600, 0.7); }],
    creak: [-26, function (r) { var x = buf(0.95), ph = 0; for (var i = 0; i < x.length; i++) { var t = i / SR, f = 26 + 46 * bell(0, 0.95, t) + 9 * sin(TAU * 3.1 * t); ph += f / SR; if (ph >= 1) { ph -= 1; x[i] = 0.7 + 0.6 * r(); } } var y = new Float32Array(x), z = new Float32Array(x); bq(x, 'bp', function (t) { return 620 + 260 * bell(0, 0.95, t); }, 9); bq(y, 'bp', function (t) { return 1480 + 500 * bell(0, 0.95, t); }, 11); bq(z, 'bp', 2700, 7); add(x, y, 0, 0.8); add(x, z, 0, 0.4); return env(x, function (t) { return pow(bell(0, 0.95, t), 0.6); }); }],
    slide: [-24, function () { var x = buf(0.62); return tone(x, 0, 0.6, function (t) { return 1150 * pow(0.24, t / 0.6) + 14 * sin(TAU * 9 * t); }, function (t) { return 0.8 * bell(-0.04, 0.62, t); }, 0.08); }],
    skid: [-26, function (r) { var x = buf(0.9), n = noise(0.9, r); tone(x, 0, 0.85, function (t) { return 910 - 190 * t + 26 * sin(TAU * 27 * t); }, function (t) { return 0.45 * bell(-0.05, 0.86, t); }, 0.5); bq(n, 'bp', 1500, 2.2); env(n, function (t) { return bell(0, 0.9, t); }); add(x, n, 0, 0.8); return bq(x, 'lp', 3000, 0.7); }],
    wind: [-28, function (r) { var x = noise(1.7, r); bq(x, 'bp', function (t) { return 520 + 420 * sin(TAU * 0.75 * t) + 240 * t; }, 2.6); return env(x, function (t) { return pow(bell(0, 1.7, t), 1.2); }); }],
    gull: [-25, function () { var x = buf(1.05); [[0, 0.27, 1], [0.32, 0.22, 0.95], [0.58, 0.2, 0.9], [0.81, 0.18, 0.7]].forEach(function (c) { tone(x, c[0], c[1], function (t) { var k = t / c[1]; return (980 + 620 * bell(-0.15, 0.75, k) - 330 * k) * c[2]; }, function (t) { return 0.6 * pow(bell(0, c[1], t), 0.7) * (0.75 + 0.25 * sin(TAU * 62 * t)); }, 0.75); }); return bq(x, 'bp', 1900, 0.7); }],
    splash: [-23, function (r) { var x = noise(0.95, r); bq(x, 'bp', function (t) { return 2300 * exp(-3 * t) + 500; }, 0.6); env(x, function (t) { return sm(0, 0.02, t) * exp(-5 * t); }); for (var i = 0; i < 9; i++) { var f = 500 + 900 * r(); (function (f) { tone(x, 0.12 + 0.6 * r(), 0.07, function (t) { return f * (1 + 8 * t); }, dec(0.07, 0.35)); })(f); } return x; }],
    bubble: [-26, function (r) { var x = buf(0.5); for (var i = 0; i < 6; i++) (function (f, a) { tone(x, a, 0.09, function (t) { return f * (1 + 7 * t); }, dec(0.09, 0.7)); })(320 + 500 * r(), i * 0.066); return x; }],
    click: [-25, function (r) { var x = buf(0.24); hit(x, 0, 0.035, 3100, 1.5, 1.5, r); hit(x, 0.012, 0.03, 1300, 2, 1.4, r); hit(x, 0.105, 0.05, 2300, 1.6, 1.4, r); return tone(x, 0.105, 0.05, 240, dec(0.05, 0.3)); }],
    cash: [-23, function (r) { var x = buf(1.05); hit(x, 0, 0.05, 1700, 1.4, 1.5, r); hit(x, 0.07, 0.07, 700, 1.3, 1.6, r); [2093, 2637, 3136].forEach(function (f, i) { tone(x, 0.15 + 0.012 * i, 0.85, f, dec(0.75, 0.5)); tone(x, 0.15, 0.3, f * 2.01, dec(0.2, 0.12)); }); return x; }],
    stamp: [-21, function (r) { var x = buf(0.42); tone(x, 0, 0.18, function (t) { return 95 + 150 * exp(-38 * t); }, dec(0.17), 0.2); hit(x, 0, 0.05, 1500, 0.8, 1.2, r); hit(x, 0.0, 0.12, 420, 1, 1.4, r); hit(x, 0.24, 0.1, 2400, 0.9, 0.25, r); return x; }],
    slurp: [-24, function (r) { var x = noise(0.72, r); bq(x, 'bp', function (t) { return 700 + 2300 * sm(0, 0.6, t) + 160 * sin(TAU * 19 * t); }, 3.6); env(x, function (t) { return sm(0, 0.08, t) * (1 - sm(0.55, 0.62, t)) * (0.55 + 0.45 * sin(TAU * 23 * t)); }); return tone(x, 0.62, 0.08, function (t) { return 500 + 9000 * t; }, dec(0.08, 0.55)); }],
    burp: [-23, function () { var x = buf(0.5); tone(x, 0, 0.46, function (t) { return 128 + 34 * bell(0, 0.46, t) + 11 * sin(TAU * 21 * t); }, function (t) { return bell(-0.03, 0.47, t) * (0.7 + 0.3 * sin(TAU * 31 * t)); }, 1); return bq(x, 'bp', function (t) { return 420 + 420 * bell(0, 0.46, t); }, 1.1); }],
    meow: [-24, function () { var x = buf(0.62); tone(x, 0, 0.58, function (t) { return 520 + 330 * bell(-0.05, 0.42, t) - 120 * sm(0.3, 0.58, t); }, function (t) { return bell(-0.02, 0.59, t); }, 1); return bq(x, 'bp', function (t) { return 900 + 1200 * bell(0, 0.5, t); }, 1.5); }],
    fireworks: [-24, function (r) { var x = buf(2.0); tone(x, 0, 0.42, function (t) { return 700 + 1500 * t / 0.42; }, function (t) { return 0.25 * bell(0, 0.43, t); }); [[0.42, 1], [0.86, 0.7]].forEach(function (b) { tone(x, b[0], 0.3, function (t) { return 60 + 130 * exp(-20 * t); }, dec(0.3, b[1] * 0.9)); var n = noise(0.45, r); bq(n, 'lp', 1300, 0.7); env(n, dec(0.4)); add(x, n, b[0], b[1] * 0.8); for (var i = 0; i < 26; i++) hit(x, b[0] + 0.12 + 0.8 * r(), 0.02, 2500 + 2500 * r(), 2, 0.75 * b[1] * r(), r); }); return x; }],
    tick: [-24, function (r) { var x = buf(0.42); hit(x, 0, 0.025, 2600, 1.5, 0.9, r); tone(x, 0.02, 0.15, 1047, dec(0.2, 0.6)); return tone(x, 0.1, 0.3, 1568, dec(0.32, 0.7), 0.06); }],
    page: [-29, function (r) { var x = noise(0.36, r); bq(x, 'bp', function (t) { return 1700 + 2600 * t / 0.36; }, 0.8); return env(x, function (t) { return pow(bell(0, 0.36, t), 1.5) * (0.6 + 0.4 * sin(TAU * 37 * t * (1 + t))); }); }]
  };
  var ALIAS = { nhay: 'hop', chup: 'click', camera: 'click', dau: 'stamp', tien: 'cash', trang: 'page', xong: 'tick', phao: 'fireworks', ho: 'burp', mtr: 'doors', taxi: 'beep', ferry: 'horn', bell: 'dingding', seagull: 'gull', cable: 'wind', tram: 'creak' };

  /* ---------------------------------------------------------------- vehicle beds: seamless loops [dB, seconds, f(x, r, N)] ; partials are whole cycles per loop */
  function per(x, sec, hz, a, am, br) { var n = Math.round(hz * sec), N = x.length; for (var i = 0; i < N; i++) { var p = TAU * n * i / N, v = sin(p); if (br) v += br * (0.5 * sin(2 * p) + 0.33 * sin(3 * p) + 0.2 * sin(4 * p)); x[i] += a * v * (am ? am(i / N) : 1); } }
  function bed(x, r, type, f, q, a, am) { var n = new Float32Array(x.length), i; for (i = 0; i < n.length; i++) n[i] = r() * 2 - 1; bq(n, type, f, q, true); for (i = 0; i < n.length; i++) x[i] += n[i] * a * (am ? am(i / n.length) : 1); }
  function knock(x, r, at, f, a, len) { var s = noise(len || 0.06, r), N = x.length, o = Math.floor(at * N); bq(s, 'bp', f, 1.6); env(s, dec(len || 0.06)); for (var i = 0; i < s.length; i++) x[(o + i) % N] += s[i] * a; }
  function lfo(k, d) { return function (u) { return 1 - d + d * sin(TAU * k * u); }; }
  var L = {
    maybay: [-33, 2, function (x, r) { per(x, 2, 98, 0.3, lfo(44, 0.35), 0.9); per(x, 2, 101, 0.25, null, 0.8); bed(x, r, 'bp', 480, 0.5, 0.5); }],
    mtr: [-33, 2.4, function (x, r) { bed(x, r, 'bp', 260, 0.7, 0.9); per(x, 2.4, 410, 0.05, lfo(2, 0.4)); [0, 0.07, 0.5, 0.57].forEach(function (a) { knock(x, r, a, 420, 1.5, 0.07); }); }],
    aex: [-33, 2, function (x, r) { bed(x, r, 'bp', 760, 0.6, 0.9, lfo(1, 0.2)); per(x, 2, 620, 0.05); per(x, 2, 932, 0.03); }],
    tauheo: [-32, 2.4, function (x, r) { [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].forEach(function (a, i) { knock(x, r, a, i % 2 ? 900 : 520, i % 4 ? 0.7 : 1.2, 0.09); }); var N = x.length; [523, 659, 784, 659, 587, 698, 880, 784].forEach(function (f, i) { var o = Math.floor((i / 8 + 0.01) * N), n = Math.floor(0.28 * SR); for (var k = 0; k < n; k++) x[(o + k) % N] += 0.13 * sin(TAU * f * k / SR) * exp(-k / SR * 11) * min(1, k / 50); }); }],
    bus: [-33, 2, function (x, r) { per(x, 2, 47, 0.5, lfo(23, 0.3), 1); per(x, 2, 94, 0.2, lfo(11, 0.3), 1); bed(x, r, 'lp', 340, 0.6, 0.6); }],
    dingding: [-33, 2.4, function (x, r) { bed(x, r, 'bp', 330, 0.9, 0.7); per(x, 2.4, 176, 0.09, lfo(3, 0.3), 0.8); [0, 0.09, 0.25, 0.34, 0.5, 0.59, 0.75, 0.84].forEach(function (a) { knock(x, r, a, 640, 1.2, 0.06); }); }],
    pha: [-33, 3, function (x, r) { per(x, 3, 52, 0.45, lfo(17, 0.45), 0.9); bed(x, r, 'bp', 620, 0.5, 0.7, lfo(2, 0.55)); }],
    phadao: [-32, 3, function (x, r) { per(x, 3, 78, 0.35, lfo(32, 0.3), 0.9); bed(x, r, 'bp', 900, 0.5, 0.9, lfo(3, 0.5)); }],
    leonui: [-32, 2.4, function (x, r) { for (var i = 0; i < 12; i++) knock(x, r, i / 12, i % 3 ? 1250 : 760, i % 3 ? 0.6 : 1.1, 0.05); per(x, 2.4, 66, 0.35, lfo(12, 0.4), 1); bed(x, r, 'lp', 300, 0.7, 0.4); }],
    captreo: [-35, 4, function (x, r) { bed(x, r, 'bp', 460, 2, 1.4, lfo(1, 0.55)); bed(x, r, 'bp', 900, 3, 0.7, lfo(2, 0.7)); per(x, 4, 130, 0.05, lfo(2, 0.4), 0.8); }],
    taxi: [-33, 2, function (x, r) { per(x, 2, 82, 0.4, lfo(41, 0.2), 1); per(x, 2, 123, 0.15, null, 1); bed(x, r, 'bp', 700, 0.6, 0.35); }],
    dibo: [-37, 4, function (x) { var N = x.length; [[0, 784], [1, 880], [2, 1047], [3, 880], [4, 784], [5, 659], [6, 784], [6.9, 0]].forEach(function (q) { if (!q[1]) return; var o = Math.floor(q[0] / 8 * N), n = Math.floor(0.3 * SR), p = 0; for (var k = 0; k < n; k++) { var t = k / SR; p += TAU * q[1] * (1 + 0.008 * sin(TAU * 6 * t) - 0.05 * exp(-30 * t)) / SR; x[(o + k) % N] += 0.5 * sin(p) * bell(-0.01, 0.31, t); } }); }],
    thangcuon: [-35, 2, function (x, r) { per(x, 2, 100, 0.3, null, 0.7); bed(x, r, 'bp', 500, 0.8, 0.5); for (var i = 0; i < 10; i++) knock(x, r, i / 10, 1500, 0.35, 0.03); }]
  };

  /* ---------------------------------------------------------------- instruments of the little band */
  var I = {
    pluck: [-20, function (r) { // Karplus-Strong at A4, warm finger on nylon
      var f = 440, N = Math.round(SR / f - 0.5), d = new Float32Array(N), x = buf(1.7), i, m = 0; for (i = 0; i < N; i++) { d[i] = r() * 2 - 1; } for (var p = 0; p < 2; p++) for (i = 0; i < N; i++) d[i] = 0.5 * (d[i] + d[(i + 1) % N]); for (i = 0; i < N; i++) m += d[i] / N; for (i = 0; i < N; i++) d[i] -= m;
      for (i = 0; i < x.length; i++) { var k = i % N, v = d[k]; x[i] = v; d[k] = 0.9955 * (0.5 * v + 0.5 * d[(k + 1) % N]); } env(x, function (t) { return min(1, t * 700) * (1 - sm(1.2, 1.7, t)); }); return bq(x, 'lp', 3600, 0.6); }],
    keys: [-20, function () { var x = buf(2.6), w = TAU * 261.63 / SR; for (var i = 0; i < x.length; i++) { var t = i / SR, e = exp(-1.5 * t), b = 1.1 * exp(-4 * t); x[i] = (sin(w * i + b * sin(w * i)) + 0.12 * exp(-9 * t) * sin(w * 7 * i) + 0.2 * e * sin(2 * w * i)) * e * min(1, t * 220) * (1 - sm(2.1, 2.6, t)); } return x; }],
    bass: [-20, function () { var x = buf(1.1), w = TAU * 65.41 / SR; for (var i = 0; i < x.length; i++) { var t = i / SR; x[i] = (sin(w * i) + 0.42 * sin(2 * w * i) * exp(-3 * t) + 0.16 * sin(3 * w * i) * exp(-6 * t)) * exp(-2.4 * t) * min(1, t * 160) * (1 - sm(0.8, 1.1, t)); } return x; }],
    kick: [-20, function () { var x = buf(0.26); return tone(x, 0, 0.25, function (t) { return 48 + 80 * exp(-30 * t); }, dec(0.26)); }],
    brush: [-20, function (r) { var x = noise(0.24, r); bq(x, 'bp', 2100, 0.6); return env(x, function (t) { return min(1, t * 90) * exp(-17 * t); }); }],
    shaker: [-20, function (r) { var x = noise(0.09, r); bq(x, 'hp', 5200, 0.7); return env(x, function (t) { return bell(0, 0.09, t); }); }],
    bellp: [-20, function () { var x = buf(1.6); tone(x, 0, 1.6, 1046.5, dec(1.4, 0.8)); return tone(x, 0, 0.6, 1046.5 * 3.01, dec(0.5, 0.18)); }]
  };

  function level(x, db) { // loudest 60 ms → db, but never a peak above .33
    var w = Math.round(0.06 * SR), m = 0, p = 0, s = 0, i; if (x.length < w) w = x.length; for (i = 0; i < x.length; i++) { s += x[i] * x[i]; if (i >= w) s -= x[i - w] * x[i - w]; if (s > m) m = s; p = max(p, Math.abs(x[i])); }
    var g = min(pow(10, db / 20) / Math.sqrt(m / w + 1e-12), 0.33 / (p + 1e-9)); for (i = 0; i < x.length; i++) x[i] *= g; return x;
  }

  /* ================================================================ engine (also runs in an OfflineAudioContext) */
  function Engine(ctx, opt) {
    var self = this, r = rng(opt && opt.seed || (Date.now() & 0xffff)), bufs = {}, bytes = 0, loopN = null, loopId = null, mus = null;
    function G(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
    var shaper = ctx.createWaveShaper(), n = 2049, cv = new Float32Array(n); for (var i = 0; i < n; i++) { var v = (i / (n - 1) * 2 - 1), a = Math.abs(v), k = 0.24, c = 0.342; cv[i] = (a < k ? a : k + (c - k) * Math.tanh((a - k) / (c - k))) * (v < 0 ? -1 : 1); } shaper.curve = cv; shaper.connect(ctx.destination);
    var master = G(1, shaper), fx = G(1, master), under = G(1, master), beds = G(1, under), band = G(0, under), tone0 = ctx.createBiquadFilter(); tone0.type = 'lowpass'; tone0.frequency.value = 5200; tone0.Q.value = 0.3; tone0.connect(band);
    var wet = null;
    function room() { if (wet) return; var cr = ctx.sampleRate, N = Math.round(1.3 * cr), b = ctx.createBuffer(2, N, cr), rr = rng(5); for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), y = 0; for (var i = 0; i < N; i++) { var t = i / cr; y += (0.55 - 0.35 * t) * ((rr() * 2 - 1) - y); d[i] = y * exp(-5 * t) * min(1, t * 300) * 0.5; } } var cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = b; wet = G(0.09, cv); cv.connect(tone0); }
    function get(kind, n) {
      var key = kind + n, b = bufs[key]; if (b) return b; var d = kind === 's' ? S[n] : kind === 'l' ? L[n] : I[n]; if (!d) return null; var rr = rng(n.length * 977 + n.charCodeAt(0) * 31 + n.charCodeAt(n.length - 1)), x;
      if (kind === 'l') { x = new Float32Array(Math.round(d[1] * SR)); d[2](x, rr); } else x = d[1](rr); level(x, d[0]); b = ctx.createBuffer(1, x.length, SR); b.getChannelData(0).set(x); bytes += x.length * 4; return bufs[key] = b;
    }
    function shot(b, t, to, g, rate, pan) {
      var s = ctx.createBufferSource(), v = ctx.createGain(), p = null; s.buffer = b; s.playbackRate.value = rate || 1; v.gain.value = g; s.connect(v); if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; v.connect(p); p.connect(to); } else v.connect(to);
      s.onended = function () { try { s.disconnect(); v.disconnect(); if (p) p.disconnect(); } catch (e) {} self.live--; }; self.live++; s.start(max(t, ctx.currentTime)); return v;
    }
    self.live = 0; var lastAt = {};
    self.play = function (n, o) {
      n = Object.prototype.hasOwnProperty.call(S, n) ? n : ALIAS[n]; if (!n || !S[n]) return; o = o || {}; var t = num(o.at, ctx.currentTime); if (t - (lastAt[n] === undefined ? -9 : lastAt[n]) < 0.045 || self.live > 26) return; lastAt[n] = t;
      shot(get('s', n), t, fx, clamp(num(o.gain, 1), 0, 1.5), clamp(num(o.pitch, 1), 0.3, 3) * (0.97 + 0.06 * r()), clamp(num(o.pan, 0), -1, 1));
    };
    self.loop = function (id) {
      var t = ctx.currentTime; if (id === loopId) return; loopId = id; if (loopN) { var o = loopN; loopN = null; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, 0.09); o.s.onended = function () { try { o.s.disconnect(); o.g.disconnect(); } catch (e) {} }; o.s.stop(t + 0.7); }
      if (!id || !L[id]) return; var s = ctx.createBufferSource(), g = G(0, beds); s.buffer = get('l', id); s.loop = true; s.connect(g); s.start(t); g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t, 0.16); loopN = { s: s, g: g };
    };
    self.duck = function (ms) { var p = under.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (ms > 0) { p.setTargetAtTime(0.3, t, 0.1); p.setTargetAtTime(1, t + ms / 1000, 0.45); } else p.setTargetAtTime(1, t, 0.25); };
    self.mute = function (b, now) { var p = master.gain, t = ctx.currentTime; p.cancelScheduledValues(t); if (now) p.setValueAtTime(b ? 0 : 1, t); else p.setTargetAtTime(b ? 0 : 1, t, 0.04); };

    /* ---- the band: 86 bpm, light swing, eight-bar forms; a two-bar pentatonic motif is stated, answered and varied */
    var BEAT = 60 / 86, FORMS = [ // chord: bass midi, keys midi
      [[41, [57, 60, 64, 67]], [40, [55, 59, 62, 66 - 2]], [38, [53, 57, 60, 64]], [36, [52, 55, 59, 62]], [41, [57, 60, 64, 67]], [43, [53, 57, 59, 64]], [36, [52, 55, 59, 62]], [45, [55, 59, 60, 64]]],
      [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [40, [55, 59, 62, 64]], [45, [55, 60, 64, 67]], [38, [53, 57, 60, 64]], [43, [53, 57, 60, 64]], [36, [52, 55, 59, 62]], [36, [52, 55, 57, 62]]],
      [[41, [57, 60, 64, 67]], [43, [57, 59, 62, 67]], [40, [55, 59, 62, 67]], [45, [57, 60, 64, 67]], [41, [55, 57, 60, 64]], [40, [55, 59, 62, 64]], [38, [53, 57, 60, 64]], [43, [53, 57, 60, 62]]]];
    var PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
    function motif() { var m = [], p = 3 + Math.floor(r() * 4), b = 0; while (b < 7.5) { if (r() < 0.74) m.push([b, p, 0.6 + 0.4 * r()]); p = clamp(p + [-2, -1, -1, 1, 1, 2, 0][Math.floor(r() * 7)], 0, 9); b += [0.5, 0.5, 1, 1, 1.5][Math.floor(r() * 5)]; } return m; }
    function vary(m) { return m.filter(function () { return r() > 0.14; }).map(function (n) { return [n[0], clamp(n[1] + (r() < 0.25 ? (r() < 0.5 ? 1 : -1) : 0), 0, 9), n[2]]; }); }
    function newForm() { mus.form = mus.n++ % 6 === 0 ? 0 : Math.floor(r() * 3); mus.A = motif(); mus.B = motif(); mus.lead = r() < 0.8 ? 1 : 0; mus.drums = mus.n < 2 ? 0 : r() < 0.85 ? 1 : 0; mus.bells = r() < 0.4; }
    function at(b) { var w = Math.floor(b), f = b - w; return mus.t0 + (w + (f >= 0.5 ? 0.5 + (f - 0.5) + 0.075 : f)) * BEAT; }      // swung eighths
    function bar() { // write one bar of music
      var k = mus.bar % 8, c = FORMS[mus.form][k], h = function () { return (r() - 0.5) * 0.014; }, t, i; if (k === 0) newForm(), c = FORMS[mus.form][0];
      var B0 = get('i', 'bass'), K = get('i', 'keys'), P = get('i', 'pluck');
      [[0, 1], [1.5, 0.55], [2.5, 0.75]].forEach(function (q) { if (q[1] < 1 && r() < 0.25) return; shot(B0, at(q[0]) + h(), tone0, 0.4 * q[1], pow(2, (c[0] + (q[0] === 1.5 && r() < 0.4 ? 7 : 0) - 36) / 12), 0); });
      var comp = r() < 0.5 ? [[0, 1], [2.5, 0.6]] : [[0, 1], [1.5, 0.55]]; comp.forEach(function (q) { t = at(q[0]); for (i = 0; i < c[1].length; i++) { var v = shot(K, t + i * 0.013 + h(), tone0, 0.19 * q[1] * (0.85 + 0.3 * r()), pow(2, (c[1][i] - 60) / 12), (i - 1.5) * 0.22); if (wet && q[0] === 0) v.connect(wet); } });
      if (mus.drums) { [[0, 'kick', 0.5], [2, 'kick', 0.42], [2.5, 'kick', r() < 0.3 ? 0.25 : 0], [1, 'brush', 0.2], [3, 'brush', 0.22]].forEach(function (d) { if (d[2]) shot(get('i', d[1]), at(d[0]) + h() * 0.6, tone0, d[2], 0.98 + 0.04 * r(), d[1] === 'kick' ? 0 : -0.15); }); for (i = 0; i < 8; i++) if (r() < 0.9) shot(get('i', 'shaker'), at(i / 2) + h() * 0.6, tone0, (i & 1 ? 0.075 : 0.045) * (0.8 + 0.4 * r()), 0.95 + 0.1 * r(), 0.3); }
      if (mus.lead && !(k === 7 && r() < 0.6)) { var two = (k >> 1), M = two === 2 ? mus.B : two === 1 ? (mus.A1 = vary(mus.A)) : mus.A, half = (k & 1) * 4; M.forEach(function (q) { if (q[0] < half || q[0] >= half + 4) return; var m = PENTA[q[1]], g = 0.52 * q[2]; t = at(q[0] - half) + h(); var v = shot(P, t, tone0, g, pow(2, (m - 69) / 12), 0.18 - 0.06 * (q[1] - 5)); if (wet) v.connect(wet); if (r() < 0.1) shot(P, t - 0.06, tone0, g * 0.45, pow(2, (PENTA[max(0, q[1] - 1)] - 69) / 12), 0.1); }); }
      if (mus.bells && (k === 3 || k === 7)) { v = shot(get('i', 'bellp'), at(3 + 0.5 * Math.floor(r() * 2)), tone0, 0.09, pow(2, [0, 4, 7, 9][Math.floor(r() * 4)] / 12 - (r() < 0.5 ? 1 : 0)), -0.35); if (wet) v.connect(wet); } var v;
      mus.t0 += 4 * BEAT; mus.bar++;
    }
    self.music = function (b) { var t = ctx.currentTime, p = band.gain; if (b && !(mus && mus.on)) { room(); if (!mus) mus = { bar: 0, n: 0, form: 0 }; mus.on = true; mus.t0 = max(mus.t0 || 0, t + 0.12); p.cancelScheduledValues(t); p.setTargetAtTime(num(opt && opt.musicGain, 0.6), t, 0.7); } else if (!b && mus && mus.on) { mus.on = false; p.cancelScheduledValues(t); p.setTargetAtTime(0, t, 0.35); } };
    self.pump = function () { if (!mus || !mus.on) return; if (mus.t0 < ctx.currentTime - 0.05) mus.t0 = ctx.currentTime + 0.1; while (mus.t0 < ctx.currentTime + 0.9) bar(); };
    var warm = null; self.warm = function () { if (!warm) warm = Object.keys(I).map(function (k) { return ['i', k]; }).concat(Object.keys(S).map(function (k) { return ['s', k]; })); var q = warm.shift(); if (q) get(q[0], q[1]); return warm.length; };
    self.get = get; self.stats = function () { return { bytes: bytes, live: self.live, buffers: Object.keys(bufs).length, loop: loopId, music: !!(mus && mus.on) }; };
  }

  /* ================================================================ live wrapper: one context, gestures, visibility, iOS interruptions */
  var AC = root.AudioContext || root.webkitAudioContext, ctx = null, eng = null, dead = false, muted = false, wanted = false, timer = 0, sleep = 0, wantMusic = false, wantLoop = null, seen = -1, stuck = 0, warmAt = 0, late = [], started = false, D = root.document;
  function now() { return root.performance && performance.now ? performance.now() : Date.now(); }
  function safe(f) { try { return f(); } catch (e) { if (Hk.Sfx && Hk.Sfx.debug && root.console) console.warn('Hk.Sfx', e); } }
  function quiet(p) { if (p && p.catch) p.catch(function () {}); }
  function hidden() { return !!D && D.visibilityState === 'hidden'; }
  function resume() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') safe(function () { quiet(ctx.resume()); }); }
  function suspend() { if (ctx) safe(function () { quiet(ctx.suspend()); }); }
  function onState() { if (!ctx) return; if (ctx.state === 'running') { started = true; if (muted || hidden()) return; sync(); clearInterval(timer); timer = setInterval(beat, 180); beat(); var w = late; late = []; w.forEach(function (q) { if (now() - q[2] < 450) safe(function () { eng.play(q[0], q[1]); }); }); } else { clearInterval(timer); timer = 0; if (started && wanted && !muted && !hidden()) resume(); } }
  function beat() { if (!ctx || ctx.state !== 'running') return; if (ctx.currentTime === seen) { if (++stuck === 12) { stuck = 0; safe(function () { ctx.suspend().then(resume, resume); }); } return; } stuck = 0; seen = ctx.currentTime; safe(eng.pump); if (warmAt < 99) { safe(function () { if (!eng.warm()) warmAt = 99; }); } }
  function sync() { safe(function () { eng.music(wantMusic); eng.loop(wantLoop); }); }
  function onVis() { if (!ctx || !wanted) return; if (hidden()) { clearInterval(timer); timer = 0; suspend(); } else if (!muted) resume(); }
  function onTouch() { if (wanted && !muted && ctx && ctx.state !== 'running' && !hidden()) resume(); }
  function unlock() {
    if (dead) return false; wanted = true;
    if (!ctx) {
      if (!AC) { dead = true; return false; }
      try { if (root.navigator && navigator.audioSession && navigator.audioSession.type === 'auto') safe(function () { navigator.audioSession.type = 'ambient'; }); try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); } eng = new Engine(ctx); eng.mute(muted, true); }
      catch (e) { dead = true; if (ctx && ctx.close) safe(function () { quiet(ctx.close()); }); ctx = eng = null; return false; }
      ctx.onstatechange = onState; if (D) { D.addEventListener('visibilitychange', onVis); root.addEventListener('pageshow', onVis); ['touchend', 'click', 'keydown'].forEach(function (n) { D.addEventListener(n, onTouch, { capture: true, passive: true }); }); }
      safe(function () { var s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); });
    }
    if (muted) suspend(); else { resume(); onState(); } return true;
  }
  Hk.Sfx = {
    unlock: unlock, isMuted: function () { return muted; }, names: Object.keys(S), loops: Object.keys(L), debug: false,
    setMuted: function (b) { muted = !!b; if (!eng) return; clearTimeout(sleep); safe(function () { eng.mute(muted); }); if (muted) { late = []; sleep = setTimeout(function () { if (muted) { clearInterval(timer); timer = 0; suspend(); } }, 350); } else if (wanted) { resume(); onState(); } },
    play: function (n, o) { if (!eng || muted || hidden()) return; if (ctx.state !== 'running') { late.push([n, o, now()]); if (late.length > 4) late.shift(); return; } safe(function () { eng.play(n, o); }); },
    loop: function (id) { wantLoop = id || null; if (eng && ctx.state === 'running' && !muted) safe(function () { eng.loop(wantLoop); }); },
    music: function (b) { wantMusic = !!b; if (eng && ctx.state === 'running' && !muted) { safe(function () { eng.music(wantMusic); }); safe(eng.pump); } },
    duck: function (ms) { if (eng) safe(function () { eng.duck(num(ms, 1500)); }); },
    stats: function () { return Object.assign({ state: ctx ? ctx.state : dead ? 'unavailable' : 'locked', muted: muted }, eng ? eng.stats() : {}); },
    _Engine: Engine, _S: S, _L: L, _I: I
  };
})(typeof window !== 'undefined' ? window : globalThis);
