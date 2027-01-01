/* Ly.Quan: a tiny pixel café in the old quarter. Everything is painted by hand into an indexed frame buffer
   (6 bits colour + 2 bits light bank); the hour, the rain and the lamp only change the 256-entry palette. */
(function (root) {
  const L = root.Ly = root.Ly || {}, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), R = Math.round, F = Math.floor;
  /* ---------- colours: hue-shifted ramps, shadows lean to plum, lights to straw ---------- */
  const HEX = ['000000', '1d1423', '3b1f2b', '5e2f2e', '8a4a34', 'b56f3f', 'd99a55', 'f0c47c',
    '8f5a2b', 'c98a33', 'e8b04a', 'f6cd6b', 'fde9a4', '15383a', '1f5a4c', '34805a', '5aa86a', '9ccf7b',
    '2a2c44', '454c6b', '6b7793', '97a6b8', 'c6d2d6', 'f2f6ee', '2d3350', '3f4a6a', '566784', '7b90a6',
    '6fa3c9', '93c0d8', 'bcdcdf', 'e4efe0', '6d1530', 'b02a3a', 'e0493f', 'f58560', '1f3f8a', '2f6fc4', '5fa8e6',
    '23100f', '47221a', '6f3a20', 'a4643a', 'd2a070', 'f5e3c4', 'fff8e6', '8e4a12', 'c97a1c', 'eeb03a',
    '9c4420', 'd9752a', 'f4a347', 'fcd391', 'fff3df', 'f0848c', 'ff4a5e', 'ffc2b0', 'fff2b8', 'ffcf6a', 'e8913c', 'fff7d8', '58e0c8', '7a4fa0', '33466a'];
  const C = HEX.map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)]), rgb = h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)];
  const lum = c => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255, mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  /* each time of day: a gradient map (dark to light), how much of it, a tint, sky ramp, and how much the lights burn */
  const TIME = {
    sang: { g: ['2a2038', '6a5a78', 'd8a89a', 'fff0d4'], k: .34, m: [1.02, .97, .95], sky: ['8fb0cc', 'b8c8d0', 'f0d0b8', 'fce6c4'], den: .3 },
    trua: { g: ['231c3a', '5a6a8c', 'b8c8c0', 'fffbe8'], k: .1, m: [1, 1, .98], sky: ['5f9fd0', '8cc4e0', 'b8e0e4', 'e4f4e4'], den: .12 },
    chieu: { g: ['241436', '6e3a68', 'd8705c', 'ffd088'], k: .46, m: [1, .86, .84], sky: ['5a4488', 'a8548a', 'f0805c', 'ffc070'], den: .85 },
    dem: { g: ['0d0d26', '1e2450', '3c5688', '90b0cc'], k: .64, m: [.66, .68, .92], sky: ['0e1130', '171c44', '232c5c', '344478'], den: 1 }
  };
  for (const k in TIME) { const T = TIME[k]; T.g = T.g.map(rgb); T.sky = T.sky.map(rgb); }
  const KEY = [[0, 'dem'], [4.8, 'dem'], [6, 'sang'], [8.3, 'sang'], [10, 'trua'], [15.5, 'trua'], [17.3, 'chieu'], [18.3, 'chieu'], [19.4, 'dem'], [24, 'dem']];
  const WARM = ['2a1020', '74382c', 'd88a48', 'ffeaa8'].map(rgb), GREY = ['8494a8', '9caab8', 'b4c0c8', 'ccd4d4'].map(rgb);
  const gmap = (g, l) => { l = clamp(l, 0, .999) * 3; const i = F(l); return mix(g[i], g[i + 1], l - i); };
  function palOf(name, mua, lamp) {
    const T = TIME[name], night = name === 'dem' ? 1 : name === 'chieu' ? .55 : 0, out = [];
    for (let b = 0; b < 4; b++) for (let i = 0; i < 64; i++) {
      const c = C[i]; let o = mix(c, gmap(T.g, lum(c)), T.k); o = [o[0] * T.m[0], o[1] * T.m[1], o[2] * T.m[2]];
      if (i >= 28 && i <= 31) { o = T.sky[i - 28]; if (mua) o = mix(o, night > .9 ? T.sky[1] : mix(GREY[i - 28], T.sky[i - 28], .3), .7); }
      else if (i >= 55 && i <= 61) o = mix(mix(o, c, .35), c, T.den);
      else if (i === 63) o = mix(o, rgb('e8a24c'), T.den > .8 ? .9 : 0);
      else if (mua && b !== 1) o = mix(o, [lum(o) * 235, lum(o) * 250, lum(o) * 275], .2);
      if (b === 1 || b === 2) { /* indoors */
        let lit = mix(c, gmap(WARM, lum(c)), .14 + .2 * night); lit = [lit[0], lit[1] * (1 - .07 * night), lit[2] * (1 - .2 * night)];
        if (!night) lit = mix(c, o, .3);
        const di = mix(o, c, .2), dark = [di[0] * .84, di[1] * .8, di[2] * .96];
        if (i < 55 || i > 61) o = b === 1 ? mix(mix(o, dark, night), lit, night ? lamp : 1) : mix(dark, mix(lit, dark, .55), night ? lamp : .5);
        else if (!lamp) o = mix(o, dark, .6);
      }
      if (b === 3) { const e = i >= 55 && i <= 61; o = mix(o, mix([45, 54, 84], T.sky[0], night ? .5 : .3), e ? .22 : .45); }
      out.push(o);
    }
    return out;
  }
  /* ---------- a small indexed canvas ---------- */
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16), bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)];
  function Buf(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h); this.b = 0; this.ox = 0; this.oy = 0; this.f = 1; }
  Buf.prototype = {
    at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; },
    p(x, y, c) { x = R(this.ox + x * this.f); y = R(this.oy + y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c ? c | this.b : 0; },
    r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c); },
    o(x, y, w, h, c) { this.r(x, y, w, 1, c); this.r(x, y + h - 1, w, 1, c); this.r(x, y, 1, h, c); this.r(x + w - 1, y, 1, h, c); },
    d2(x, y, w, h, c, k) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const K = typeof k === 'function' ? k(i, j) : k; if (bay(R(this.ox + (x + i) * this.f), R(this.oy + y + j)) < K) this.p(x + i, y + j, c); } },
    l(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.p(R(lerp(x0, x1, i / n)), R(lerp(y0, y1, i / n)), c); },
    e(cx, cy, rx, ry, c) { for (let y = -F(ry); y <= ry; y++) { const w = rx * Math.sqrt(Math.max(0, 1 - y * y / ((ry + .35) * (ry + .35)))); for (let x = -F(w + .25); x <= w + .25; x++) this.p(cx + x, cy + y, c); } },
    s(x, y, rows, map) { for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const c = map[rows[j][i]]; if (c) this.p(x + i, y + j, c); } },
    sh(x, y) { x = R(x); y = R(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.d[i] = this.d[i] & 63 | 128; }
  };
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296);
  const FONT = { C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'], A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'], H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    n: ['....', '##..', '#.#.', '#.#.', '#.#.'], g: ['....', '.##.', '#.#.', '.##.', '..#.', '##..'], u: ['....', '#.#.', '#.#.', '#.#.', '.##.'], m: ['......', '####..', '#.#.#.', '#.#.#.', '#.#.#.'], e: ['....', '.##.', '###.', '#...', '.##.'], o: ['....', '.#..', '#.#.', '#.#.', '.#..'], r: ['...', '##.', '#..', '#..', '#..'], ừ: ['#....', '.#...', '.....', '#.##.', '#.#..', '#.#..', '.##..'], ư: ['.....', '#.##.', '#.#..', '#.#..', '.##..'], '!': ['#.', '#.', '#.', '..', '#.'], '.': ['..', '..', '..', '..', '#.'], z: ['....', '###.', '.#..', '#...', '###.'] };
  function text(b, s, x, y, c) { for (const ch of s) { const g = FONT[ch]; if (!g) { x += 3; continue; } b.s(x, ch === 'ừ' ? y - 2 : y, g, { '#': c }); x += g[0].length + (ch < 'a' && ch > '@' ? 1 : 0); } return x; }

  L.Quan = { create(canvas, opt) {
    opt = opt || {};
    const ctx = canvas.getContext('2d', { alpha: false }), ev = {}, ins = { top: 0, right: 0, bottom: 0, left: 0 };
    const st = { muc: .3, nguong: .15, loai: 'sua', loai0: 'sua', lk: 1, gio: 15, mua: false, ngu: false };
    const an = { muc: null, nguong: null }; /* running eases */
    let W = 0, H = 0, S = 2, dpr = 1, fb, bg, fg, wet, img, u32, P = {}, raf = 0, on = false, last = 0, t = 0, disposed = false, frames = 0, cost = 0, fps = 0, fpsT = 0;
    let wetK = 0, rainK = 0, night = 0, lamp = 1, sweep = 0, swing = 0, swingV = 0, rotT = -1, rotD = 2.6, slosh = 0, drip = 0, dripY = -1, dripV = 0;
    let drops = [], bits = [], actors = [], rip = [], nextA = .5, palKey = '', pal = new Uint32Array(256), pal2 = new Uint32Array(256);
    const cat = { mood: 'thuc', t: 9, keu: -1, ear: 0, run: -1, nextRun: 2, blink: 2, x: 0 };
    const emit = (n, v) => (ev[n] || []).forEach(f => { try { f(v); } catch (e) { setTimeout(() => { throw e; }); } });

    /* ---------- palettes ---------- */
    const pack = c => (255 << 24 | clamp(R(c[2]), 0, 255) << 16 | clamp(R(c[1]), 0, 255) << 8 | clamp(R(c[0]), 0, 255)) >>> 0;
    function blendPal(gio, mua, lampOn, dst) {
      let i = 0; while (i < KEY.length - 2 && gio >= KEY[i + 1][0]) i++;
      const a = KEY[i], b = KEY[i + 1], k = clamp((gio - a[0]) / (b[0] - a[0]), 0, 1), q = (n) => { const d = palOf(n, 0, lampOn); if (mua <= 0) return d; const w = palOf(n, 1, lampOn); return d.map((c, j) => mix(c, w[j], mua)); };
      const A = q(a[1]), B = a[1] === b[1] || k === 0 ? A : q(b[1]); for (let j = 0; j < 256; j++) dst[j] = pack(mix(A[j], B[j], k));
    }
    function nightness(g) { return g < 4.8 || g >= 19.4 ? 1 : g < 6 ? (6 - g) / 1.2 : g > 17 ? (g - 17) / 2.4 : 0; }
    function palette() { const key = st.gio.toFixed(1) + '|' + R(rainK * 8) + '|' + R(lamp * 6); if (key === palKey) return; palKey = key; blendPal(st.gio % 24, R(rainK * 8) / 8, R(lamp * 6) / 6, pal); blendPal(23, R(rainK * 8) / 8, 0, pal2); for (let b = 0; b < 4; b++) { const o = b * 64; for (const i of [55, 56, 61]) pal2[o + i] = pal2[o + 32]; pal2[o + 57] = pal2[o + 21]; pal2[o + 58] = pal2[o + 4]; pal2[o + 59] = pal2[o + 3]; pal2[o + 63] = pal2[o + 18]; } }

    /* ---------- static painting ---------- */
    const YEL = [8, 9, 10, 11, 12], TEAL = [13, 19, 27, 21, 22], PINK = [4, 5, 6, 43, 7], GRAY = [19, 20, 21, 22, 23];
    function shutter(b, x, y, w, h, c0) { b.r(x, y, w, h, c0 + 1); b.r(x, y, w, 1, c0 + 2); b.r(x, y, 1, h, c0 + 2); b.r(x + w - 1, y, 1, h, c0); for (let j = 2; j < h - 1; j += 2) { b.r(x + 1, y + j, w - 2, 1, c0); } if (h > 14) b.r(x + 1, y + (h >> 1), w - 2, 1, c0 + 2); }
    function win(b, x, y, w, h, open, c0, wall) {
      b.r(x - 1, y - 1, w + 2, h + 2, wall[0]); b.r(x - 2, y - 3, w + 4, 2, wall[3]); b.r(x - 2, y - 1, w + 4, 1, wall[0]); b.r(x - 2, y + h, w + 4, 2, wall[4]); b.r(x - 1, y + h + 2, w + 3, 1, wall[0]);
      if (!open) { const k = w >> 1; shutter(b, x, y, k, h, c0); shutter(b, x + k, y, w - k, h, c0); return; }
      const k = F(w * .28); b.r(x, y, w, h, 63); b.r(x + k, y, w - 2 * k, 2, 1); b.r(x + (w >> 1), y, 1, h, 2); b.r(x + k, y + F(h * .4), w - 2 * k, 1, 2); if (open === 2) { b.r(x + k, y + F(h * .6), 3, h - F(h * .6), 3); b.p(x + k + 1, y + F(h * .6) - 1, 3); }
      if (open === 3) { b.d2(x + k, y + 2, 3, h - 2, 52, .7); }
      shutter(b, x - 2, y, k + 1, h, c0); shutter(b, x + w - k + 1, y, k + 1, h, c0);
    }
    function peel(b, x, y, n, rnd, wall) { const a = [], h = n + 3; let l = 0, w = 3; for (let i = 0; i < h; i++) { const k = Math.sin((i + .7) / h * Math.PI); l = R(-k * n * .5 + rnd() * 2); w = R(2 + k * n * 1.1 + rnd() * 2); a.push([l, w]); }
      a.forEach(([l, w], i) => { b.r(x + l, y + i, w, 1, i === 0 ? wall[0] : wall[1]); b.p(x + l, y + i, wall[0]); b.p(x + l + w, y + i, wall[3]); if (i > 1 && i < h - 1 && w > 5) { const q = i & 1; for (let u = l + 2 + q * 2; u < l + w - 2; u += 4) b.r(x + u, y + i, Math.min(3, l + w - 1 - u), 1, i % 3 ? 5 : 4); } if (i === h - 1) b.r(x + l, y + i + 1, w, 1, wall[4]); }); }
    function pot(b, x, y, c) { b.r(x, y, 5, 3, c); b.r(x, y, 5, 1, c + 1); b.r(x - 1, y - 3, 7, 2, 15); b.r(x, y - 5, 3, 2, 16); b.p(x + 4, y - 4, 17); b.p(x - 1, y - 4, 15); b.p(x + 1, y - 6, 17); }
    function house(b, x, w, top, base, wall, c0, rnd, o) {
      o = o || {}; b.r(x, top, w, base - top, wall[2]); b.r(x, top, 1, base - top, wall[3]); b.r(x + w - 2, top, 2, base - top, wall[1]); b.d2(x + w - 6, top, 4, base - top, wall[1], .5);
      const fh = 36, n = Math.max(1, F((base - 32 - top) / fh) + 1); let y = base - 32;
      b.d2(x + 1, top + 3, w - 3, 5, wall[1], .45);
      for (let f = 0; f < n; f++) {
        y -= fh; b.r(x, y + fh - 2, w, 2, wall[3]); b.r(x, y + fh, w, 1, wall[0]); b.d2(x, y + fh + 1, w, 2, wall[1], .5);
        const cols = Math.max(1, F((w - 4) / 23)), g = w / cols; if (y + 8 < top - 30) break;
        for (let i = 0; i < cols; i++) { const wx = R(x + g * (i + .5) - 7), wy = y + 9; if (wy < top + 3) continue; const op = rnd(); win(b, wx, wy, 14, 20, op < .45 ? 1 + F(rnd() * 3) : 0, c0, wall);
          const e = rnd(); if (e < .35) { b.r(wx - 3, wy + 21, 21, 1, 2); for (let q = 0; q < 21; q += 2) b.r(wx - 3 + q, wy + 14, 1, 8, 18); b.r(wx - 3, wy + 14, 21, 1, 18); pot(b, wx, wy + 18, 4); pot(b, wx + 9, wy + 18, 33); }
          else if (e < .5) { b.r(wx + 15, wy + 2, 8, 6, 22); b.r(wx + 15, wy + 7, 8, 1, 20); b.r(wx + 17, wy + 3, 4, 3, 20); b.p(wx + 18, wy + 4, 18); } }
      }
      { const cols = Math.max(1, F((w - 4) / 23)), g = w / cols; for (let i = 0; i < w / 20; i++) peel(b, R(x + g * (1 + F(rnd() * cols)) - (rnd() < .5 ? 3 : 0)) - 1, base - 34 - 36 * (1 + F(rnd() * n)) + 4 + F(rnd() * 20), 3 + F(rnd() * 4), rnd, wall); }
      for (let i = 0; i < w / 9; i++) { const sx = x + 2 + F(rnd() * (w - 4)), h = 5 + F(rnd() * 14); b.d2(sx, top + 2, 1, h, wall[0], .7); }
      if (o.tile) { for (let j = 0; j < 7; j++) for (let i = -3 + j / 2 | 0; i < w + 3 - j / 2; i++) b.p(x + i, top - j, j === 6 ? 2 : (i + (j & 1) * 2) % 4 === 0 ? 3 : j % 2 ? 4 : 5); b.r(x - 3, top + 1, w + 6, 1, 2); }
      else { b.r(x - 1, top - 3, w + 2, 3, wall[3]); b.r(x - 1, top - 3, w + 2, 1, wall[4]); b.r(x - 1, top, w + 2, 1, wall[0]); }
    }
    function shop(b, x, w, base, kind, rnd) {
      const y = base - 30; b.r(x + 2, y + 4, w - 4, 26, kind === 1 ? 2 : 18);
      if (kind === 1) { b.r(x + 3, y + 9, w - 6, 14, 59); b.r(x + 3, y + 9, w - 6, 5, 58); for (let i = x + 5; i < x + w - 6; i += 4) { const h = 2 + F(rnd() * 3); b.r(i, y + 15 - h, 2, h, [34, 15, 37, 45, 4][F(rnd() * 5)]); } b.r(x + 3, y + 15, w - 6, 1, 3); b.r(x + 3, y + 23, w - 6, 7, 4); b.r(x + 3, y + 23, w - 6, 1, 6); for (let i = x + 8; i < x + w - 6; i += 9) b.r(i, y + 24, 1, 6, 3); }
      else for (let j = 6; j < 30; j += 2) b.r(x + 2, y + j, w - 4, 1, kind === 2 ? 19 : 14);
      for (let i = 0; i < w; i++) { const red = (i >> 2) % 2; for (let j = 0; j < 8; j++) b.p(x + i, y + j, j === 0 ? (red ? 35 : 45) : j === 7 ? ((i & 3) === 0 || (i & 3) === 3 ? 0 : red ? 32 : 43) : j > 5 ? (red ? 33 : 44) : red ? (kind === 1 ? 34 : 15) : 44); for (let j = 7; j < 8; j++) if ((i & 3) === 0 || (i & 3) === 3) b.p(x + i, y + j, kind === 1 ? 2 : 18); }
      b.d2(x + 2, y + 8, w - 4, 2, 1, .6);
    }
    function stool(b, x, y, c) { b.r(x, y - 8, 10, 2, c + 1); b.r(x + 1, y - 9, 8, 1, c + 2); b.r(x, y - 6, 10, 1, c); for (const i of [0, 3, 6, 9]) b.r(x + i, y - 5, 1, 5, i % 2 ? c : c + 1); b.r(x + 1, y - 3, 8, 1, c); }
    function person(b, x, y, shirt, hat) { b.r(x + 1, y - 13, 5, 7, shirt); b.r(x + 1, y - 13, 2, 7, shirt + 1); b.r(x + 2, y - 17, 4, 4, 52); b.r(x + 1, y - 18, 5, 2, 1); b.p(x + 1, y - 16, 1); b.r(x + 2, y - 6, 6, 2, 18); b.r(x + 8, y - 5, 2, 12, 18); b.r(x + 8, y + 6, 3, 1, 1); b.r(x + 4, y - 10, 4, 1, 52); b.p(x + 8, y - 11, 45); b.p(x + 8, y - 10, 41); if (hat) { b.r(x - 1, y - 17, 9, 1, 7); b.r(x + 1, y - 18, 5, 1, 7); b.r(x + 2, y - 19, 3, 1, 12); } }
    const LEAF = ['..##', '####', '##..'];
    function leaves(b, cx, cy, rx, ry, n, rnd) { const A = []; for (let i = 0; i < n; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()); A.push([cx + Math.cos(a) * r * rx, cy + Math.sin(a) * r * ry, rnd()]); } A.sort((p, q) => q[1] - p[1]); for (const [x, y, q] of A) { const h = (y - cy) / ry + (x - cx) / rx * -.3, c = h > .35 ? 13 : h > -.1 ? 14 : h > -.55 ? 15 : q < .6 ? 16 : 17; b.s(R(x), R(y), q < .5 ? LEAF : ['##..', '####', '..##'], { '#': c }); } }
    function sign(b, x, y) { b.r(x - 8, y + 3, 9, 1, 18); b.r(x - 8, y + 24, 9, 1, 18); b.r(x, y, 27, 32, 1); b.o(x, y, 27, 32, 32); b.o(x + 1, y + 1, 25, 30, 55); b.r(x + 2, y + 2, 23, 28, 2);
      text(b, 'CA', x + 8, y + 7, 57); b.p(x + 15, y + 4, 57); b.p(x + 16, y + 5, 57); text(b, 'PHE', x + 5, y + 21, 55); b.p(x + 18, y + 19, 55); b.p(x + 19, y + 18, 55); b.p(x + 20, y + 19, 55); }
    function paint() {
      const rnd = rng(77), { cx, cat: cy, kerb, base } = P; bg = new Buf(W, H); fg = new Buf(W, H); let b = bg;
      /* sky */
      for (let y = 0; y < base; y++) for (let x = 0; x < W; x++) { const k = clamp(y / Math.max(60, base - 50), 0, .999) * 3, i = F(k), f = k - i; b.d[y * W + x] = 28 + i + (clamp((f - .5) * 2.4 + .5, 0, 1) > bay(x, y) ? 1 : 0); }
      /* far roofs */
      for (let x = -4; x < W;) { const w = 9 + F(rnd() * 14), h = 50 + F(rnd() * 26); b.r(x, base - h, w, h, 27); b.r(x, base - h, w, 1, 21); b.r(x + w - 1, base - h, 1, h, 26); if (rnd() < .5) { b.r(x + 3, base - h - 5, 5, 5, 26); b.r(x + 3, base - h - 5, 5, 1, 27); } else b.r(x + 4, base - h - 9, 1, 9, 26); for (let j = base - h + 4; j < base - 20; j += 6) for (let i = 2; i < w - 2; i += 4) if (rnd() < .6) b.r(x + i, j, 2, 3, rnd() < .6 ? 63 : 26); x += w; }
      const Y = cx + 12;
      /* houses on the right, farther down the lane */
      house(b, Y + 30, 30, base - 88, base - 4, TEAL, 32, rnd, { tile: 1 }); shop(b, Y + 30, 30, base - 4, 2, rnd);
      for (let x = Y + 60, i = 0; x < W + 20; i++) { const w = [44, 32, 50, 36][i % 4]; house(b, x, w, base - [112, 150, 96, 170][i % 4], base, [PINK, GRAY, YEL, TEAL][i % 4], [13, 13, 13, 32][i % 4], rnd, { tile: i % 2 === 0 }); shop(b, x, w, base, i % 3 === 1 ? 1 : 3, rnd); x += w; }
      /* the yellow corner house */
      for (let x = Y - 138 - 44, i = 0; x > -60; i++) { house(b, x, 44, base - [150, 190, 120][i % 3], base, [GRAY, PINK, TEAL][i % 3], 13, rnd, { tile: i % 2 }); shop(b, x, 44, base, 3, rnd); x -= 44; }
      house(b, Y - 138, 138, base - 176, base, YEL, 13, rnd, { tile: 1 }); shop(b, Y - 138, 46, base, 3, rnd); shop(b, Y - 92, 92, base, 1, rnd);
      /* pavement */
      b.r(0, base, W, kerb - base, 21); b.r(0, base, W, 1, 19); b.d2(0, base + 1, W, 2, 20, .6); for (let y = base + 3, j = 0; y < kerb - 2; y += 3, j++) { b.r(0, y, W, 1, 20); for (let x = (j & 1) * 4; x < W; x += 8) b.r(x, y - 2, 1, 2, 20); } b.r(0, kerb - 2, W, 1, 22); b.r(0, kerb - 1, W, 1, 18);
      /* road */
      b.r(0, kerb, W, H - kerb, 25); b.d2(0, kerb, W, 6, 24, (i, j) => .8 - j * .13); for (let i = 0; i < W / 3; i++) b.r(F(rnd() * W), kerb + 4 + F(rnd() * (cy - kerb)), 2 + F(rnd() * 5), 1, rnd() < .5 ? 24 : 26);
      for (let x = F(cx) % 30 - 30; x < W; x += 30) { b.r(x, kerb + 19, 14, 2, 21); b.d2(x, kerb + 19, 14, 2, 26, .3); }
      /* where water stays on the road: threshold per pixel, clumped */
      wet = new Uint8Array(W * (cy - kerb + 12)); { const blobs = []; for (let i = 0; i < W / 9; i++) blobs.push([rnd() * W, rnd() * (cy - kerb), 12 + rnd() * 26, 2 + rnd() * 5]); for (let y = 0; y < cy - kerb + 12; y++) for (let x = 0; x < W; x++) { let v = 0; for (const q of blobs) { const dx = (x - q[0]) / q[2], dy = (y - q[1]) / q[3]; v = Math.max(v, 1.15 - dx * dx - dy * dy); } wet[y * W + x] = clamp(v, 0, 1) * 255; } }
      /* kerbside life */
      const s0 = Y + 2; stool(b, s0, kerb - 1, 32); stool(b, s0 + 28, kerb - 1, 36); b.r(s0 + 14, kerb - 11, 11, 2, 6); b.r(s0 + 14, kerb - 9, 11, 1, 4); b.r(s0 + 16, kerb - 8, 1, 7, 3); b.r(s0 + 22, kerb - 8, 1, 7, 3); b.r(s0 + 17, kerb - 14, 2, 3, 41); b.r(s0 + 21, kerb - 14, 2, 3, 47); person(b, s0 + 1, kerb - 8, 15, 0);
      b.f = -1; b.ox = s0 + 37; person(b, 0, kerb - 8, 36, 1); b.f = 1; b.ox = 0;
      stool(b, cx - 92, kerb - 1, 36); stool(b, cx - 78, kerb - 1, 32);
      /* pole and the famous wires */
      const px = cx + 84, py = P.top + 30; b.r(px, py, 5, base + 4 - py, 20); b.r(px, py, 1, base + 4 - py, 22); b.r(px + 1, py, 1, base + 4 - py, 21); b.r(px + 4, py, 1, base + 4 - py, 19); for (let y = py + 6; y < base; y += 9) b.r(px + 1, y, 2, 1, 19); b.r(px - 7, py + 8, 19, 2, 18); b.r(px - 5, py + 20, 15, 2, 18); b.r(px - 4, py + 30, 7, 10, 19); b.r(px - 4, py + 30, 7, 1, 21); b.r(px - 3, py + 33, 3, 2, 34);
      const sag = (x0, y0, x1, y1, d, c) => { const n = Math.abs(x1 - x0); let ly = null; for (let i = 0; i <= n; i++) { const k = i / n, y = R(lerp(y0, y1, k) + Math.sin(k * Math.PI) * d), x = R(lerp(x0, x1, k)); b.p(x, y, c); if (ly !== null && Math.abs(y - ly) > 1) b.l(x, ly, x, y, c); ly = y; } };
      for (let i = 0; i < 8; i++) sag(px + 2, py + 8 + (i * 7 % 15), -30, py - 12 + i * 6, 9 + i * 5 % 13, i % 3 ? 18 : 1); for (let i = 0; i < 6; i++) sag(px + 2, py + 8 + i * 3, Math.max(W + 20, px + 70), py - 4 + i * 5, 6 + i * 3, 18);
      for (let i = 0; i < 4; i++) { const r = 4 + i * 1.5; for (let a = 0; a < 20; a++) b.l(px + 2 + Math.cos(a / 20 * TAU) * r, py + 18 + i * 2 + Math.sin(a / 20 * TAU) * (r + 2), px + 2 + Math.cos((a + 1) / 20 * TAU) * r, py + 18 + i * 2 + Math.sin((a + 1) / 20 * TAU) * (r + 2), i % 2 ? 1 : 18); }
      /* banyan */
      const bx = cx + 112, by = P.top + 2; b.l(bx, by + 24, bx - 26, by + 12, 3); b.l(bx, by + 25, bx - 26, by + 13, 4); b.l(bx, by + 26, bx - 20, by + 16, 2); b.l(bx - 26, by + 12, bx - 48, by + 14, 3); b.l(bx - 26, by + 13, bx - 44, by + 15, 2);
      if (W > bx) { b.r(bx - 2, by + 20, 15, base - by - 18, 3); b.r(bx - 2, by + 20, 3, base - by - 18, 4); b.r(bx + 9, by + 20, 4, base - by - 18, 2); for (let i = 0; i < 9; i++) b.l(bx - 2 + i * 2, by + 24, bx - 5 + i * 3, base + 3, i % 2 ? 2 : 4); leaves(b, bx + 10, by + 10, 46, 20, 190, rnd); }
      leaves(b, bx - 20, by + 8, 20, 9, 70, rnd); leaves(b, bx - 42, by + 11, 13, 6, 34, rnd); leaves(b, bx - 2, by + 16, 16, 11, 70, rnd);

      sign(b, P.sx, P.sy);
      /* ---- our side of the window ---- */
      b = fg; b.b = 64; const sy = cy - 5;
      b.r(0, sy, W, 11, 5); b.r(0, sy, W, 1, 7); b.r(0, sy + 1, W, 1, 6); for (let i = 0; i < W / 7; i++) b.r(F(rnd() * W), sy + 3 + F(rnd() * 7), 4 + F(rnd() * 12), 1, rnd() < .6 ? 4 : 6); b.r(0, sy + 11, W, 2, 4); b.r(0, sy + 13, W, 1, 2);
      const ty = sy + 14, te = P.g + 15; b.r(0, ty, W, te - ty, 5); b.r(0, ty, W, 2, 3); b.r(0, ty + 2, W, 1, 4);
      for (let i = 0; i < (te - ty) * W / 130; i++) { const y = ty + 3 + F(rnd() * (te - ty - 3)), w = 5 + F(rnd() * 20), x = F(rnd() * W); b.r(x, y, w, 1, rnd() < .55 ? 4 : 6); }
      for (const q of [.34, .7]) { const y = R(lerp(ty + 2, te, q)); b.r(0, y, W, 1, 3); b.r(0, y + 1, W, 1, 6); }
      for (const [kx, ky] of [[cx + 74, te - 5], [cx - 62, ty + 9]]) { b.e(kx, ky, 4, 1.4, 4); b.r(kx - 1, ky, 3, 1, 3); }
      b.r(0, te, W, 1, 7); b.r(0, te + 1, W, 5, 4); b.d2(0, te + 3, W, 3, 3, .5); b.r(0, te + 6, W, 2, 2);
      /* under the table: old cement tiles, low stools */
      const fy = te + 8; if (fy < H) { b.r(0, fy, W, H - fy, 3); b.r(0, fy, W, 7, 2); b.d2(0, fy + 7, W, 5, 2, (i, j) => .8 - j * .16);
        const gy0 = fy + 22; if (gy0 < H) { const q = 20; for (let y = gy0; y < H; y++) for (let x = 0; x < W; x++) { const u = ((x - F(cx)) % q + q) % q, v = (y - gy0) % q, a = Math.abs(u - 9.5), c = Math.abs(v - 9.5), s = a + c; let k = 42; if (u === 0 || v === 0) k = 3; else if (s < 3) k = 33; else if (s < 6) k = 6; else if (Math.abs(a - c) < 2 && s < 15) k = 13; else if (s > 15) k = 4; b.p(x, y, k); } b.r(0, gy0 - 1, W, 1, 2); b.d2(0, gy0, W, 10, 2, (i, j) => .75 - j * .07);
          const big = (x, y, c) => { b.d2(x - 3, y - 3, 40, 6, 2, .6); b.r(x, y - 30, 34, 5, c + 1); b.r(x + 1, y - 32, 32, 2, c + 2); b.r(x + 12, y - 31, 10, 1, c); b.r(x, y - 25, 34, 2, c); for (const i of [1, 11, 20, 30]) { b.r(x + i, y - 23, 3, 23, c); b.r(x + i, y - 23, 1, 23, c + 1); } b.r(x + 3, y - 12, 28, 2, c); b.r(x + 3, y - 12, 28, 1, c + 1); }; big(R(cx - 78), gy0 + 52, 32); big(R(cx + 34), gy0 + 62, 36); }
        b.r(R(cx - 92), fy, 7, H - fy, 3); b.r(R(cx - 92), fy, 2, H - fy, 4); b.r(R(cx + 86), fy, 7, H - fy, 3); b.r(R(cx + 86), fy, 2, H - fy, 4); }
      /* things on the table */
      { const x = R(cx - 94), y = P.g - 6; b.r(x, y - 17, 15, 17, 45); b.r(x + 11, y - 17, 4, 17, 44); b.r(x + 14, y - 17, 1, 17, 43); b.r(x, y - 19, 15, 2, 21); b.r(x, y - 19, 15, 1, 23); b.r(x + 3, y - 18, 7, 1, 44); b.r(x, y - 12, 15, 8, 37); b.r(x + 11, y - 12, 4, 8, 36); b.r(x, y - 1, 15, 1, 20); b.s(x + 3, y - 10, ['.##..#.', '######.', '.####..', '.#..#..'], { '#': 45 }); for (let i = 0; i < 18; i++) b.sh(x + 15 + i % 6, y - 1 + F(i / 6)); }
      { const x = R(cx + 50), y = P.g + 2; for (let i = -18; i < 19; i++) b.sh(x + i, y + 4); b.e(x, y, 17, 4, 22); b.e(x, y - 1, 17, 3.4, 23); b.e(x, y - 1, 12, 2, 22); b.r(x - 15, y + 2, 30, 1, 37); for (let j = 0; j < 6; j++) for (let i = -2 - j; i <= 2 + j; i++) if (rnd() < .9) b.p(x + i * 1.5 + (j & 1), y - 6 + j, (i + j * 3 + 40) % 4 === 0 ? 22 : (i + j) % 3 ? 1 : 19); }
      /* bulb light falls off in dither */
      for (let y = ty; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - cx + 20) / 1.25, (y - P.g) * (y > te ? 1.3 : 1)); if ((d - 74) / 46 > bay(x, y)) fg.sh(x, y); }
      /* awning and posts */
      const ay = P.top; for (let y = 0; y < ay + 5; y++) for (let x = 0; x < W; x++) { const u = ((x - F(cx)) % 24 + 24) % 24, a = u < 12, e = y - ay; if (e >= 0) { const q = u % 12, lip = q < 2 || q > 9 ? 2 : q < 3 || q > 8 ? 4 : 5; if (e >= lip) continue; fg.d[y * W + x] = (e === lip - 1 ? (a ? 13 : 43) : a ? 14 : 44) | 128; } else if (e < -15) fg.d[y * W + x] = (e === -16 ? 1 : e === -17 ? 4 : e === -18 || (ay - y) % 13 === 5 ? 1 : (ay - y) % 13 === 4 ? 3 : ((x * 7 + y * 131) % 97 < 9 && y % 3 === 0) ? 3 : 2) | 128; else fg.d[y * W + x] = (e === -1 ? (a ? 13 : 42) : e > -4 && bay(x, y) < .5 ? (a ? 13 : 43) : a ? 14 : 44) | 128; }
      for (const s of [0, 1]) { const w = P.post; for (let y = 0; y < sy; y++) for (let i = 0; i < w; i++) { const x = s ? W - 1 - i : i, c = i === w - 1 ? 13 : i === w - 2 ? 16 : (w > 8 && i > 2 && i < w - 4) ? (y % 4 === 0 ? 13 : y % 4 === 1 ? 16 : 15) : 14; fg.d[y * W + x] = c | (s ? 128 : 64); } }
    }

    /* ---------- layout ---------- */
    function resize() {
      const ps = canvas.style; ps.width = ps.height = ''; ps.marginRight = ps.marginBottom = ''; let cw = canvas.clientWidth, ch = canvas.clientHeight; const par = canvas.parentElement;
      if (canvas._q || !cw) { if (par && par.clientWidth) { cw = par === document.body ? root.innerWidth : par.clientWidth; ch = (par === document.body ? root.innerHeight : par.clientHeight) || root.innerHeight; } else { cw = root.innerWidth; ch = root.innerHeight; } }
      cw = Math.max(40, cw); ch = Math.max(40, ch); dpr = Math.max(1, root.devicePixelRatio || 1);
      const fw = Math.max(40, cw - ins.left - ins.right), fh = Math.max(40, ch - ins.top - ins.bottom);
      S = Math.max(1, F(Math.min(fw * dpr / 176, fh * dpr / 166))); while (S / dpr < 2 && fw * dpr / (S + 1) >= 168 && fh * dpr / (S + 1) >= 141) S++; const u = S / dpr;
      const w = Math.ceil(cw / u - .01), h = Math.ceil(ch / u - .01); P = { u, x0: ins.left / u, y0: ins.top / u, x1: w - ins.right / u, y1: h - ins.bottom / u };
      if (w !== W || h !== H || !fb) { W = w; H = h; canvas.width = W; canvas.height = H; fb = new Buf(W, H); img = ctx.createImageData(W, H); u32 = new Uint32Array(img.data.buffer); }
      ps.width = W * u + 'px'; ps.height = H * u + 'px'; ps.maxWidth = ps.maxHeight = 'none'; ps.marginRight = cw - W * u + 'px'; ps.marginBottom = ch - H * u + 'px'; ps.imageRendering = 'pixelated'; canvas._q = 1;
      P.cx = R((P.x0 + P.x1) / 2); P.g = R(P.y1 - 11); P.gx = P.cx - 34; P.hg = 84; P.gt = P.g - P.hg; P.cat = P.g - 21; P.catx = P.cx + 46; P.kerb = P.cat - 42; P.base = P.kerb - 9;
      P.top = R(P.y0 + 3); P.post = P.x0 + 200 < P.x1 ? 16 : 5; P.sx = P.cx + 19; P.sy = Math.max(P.top + 24, P.cat - 103); P.bx = P.cx - 78; P.by = Math.max(P.top + 30, P.gt - 42);
      paint(); palKey = ''; drops = []; if (!on) draw(); return api;
    }

    /* ---------- moving street ---------- */
    const COAT = [[32, 33, 34], [36, 37, 38], [62, 62, 54], [46, 47, 48], [14, 15, 16]];
    function spawn() {
      const r = Math.random(), dir = Math.random() < .5 ? 1 : -1, kind = r < .68 ? 'xe' : r < .84 ? 'o' : 'ganh'; if (actors.length > 4) return;
      const near = dir > 0; actors.push({ kind, dir, x: dir > 0 ? -45 : W + 45, y: kind === 'xe' ? P.kerb + (near ? 31 : 15) : P.kerb - 3, v: kind === 'xe' ? 34 + Math.random() * 26 : 9 + Math.random() * 4, c: F(Math.random() * 5), duo: Math.random() < .35, a: Math.random() * 9 });
      actors.sort((a, b) => a.y - b.y);
    }
    function wheel(b, x, y, a) { b.e(x, y, 4, 4, 1); b.e(x, y, 2, 2, 20); b.p(x + Math.cos(a) * 2, y + Math.sin(a) * 2, 22); b.p(x - Math.cos(a) * 2, y - Math.sin(a) * 2, 22); b.p(x, y, 18); }
    function actor(b, A) {
      b.ox = R(A.x); b.oy = A.y; b.f = A.dir; const c = COAT[A.c], rain = rainK > .4, dark = night > .4;
      if (A.kind === 'xe') {
        const j = Math.sin(A.a * 5) > .6 ? -1 : 0, a = A.a * 6; wheel(b, -11, -4, a); wheel(b, 11, -4, a); b.oy += j;
        b.r(-13, -11, 15, 4, c[1]); b.r(-13, -11, 15, 1, c[2]); b.r(-14, -8, 6, 2, c[0]); b.r(-3, -7, 9, 2, c[0]); b.l(5, -6, 9, -15, c[1]); b.l(6, -6, 10, -15, c[2]); b.l(7, -6, 11, -14, c[0]); b.r(8, -17, 4, 2, 18); b.r(11, -15, 2, 3, dark ? 60 : 22); b.r(-15, -10, 1, 2, dark ? 55 : 33); b.r(-12, -12, 12, 1, 1); b.r(-15, -4, 7, 1, 21);
        const rider = (x, k, h) => {
          if (rain) { const q = COAT[k]; for (let y = 0; y < 15; y++) { const w = y < 3 ? 2 + y : 5 + y * .28, back = Math.sin(A.a * 9 + y * .7) > .3 && y > 8 ? 1 : 0; for (let i = -F(w) - back; i <= w; i++) b.p(x + i, -23 + y, i < -w * .35 ? q[0] : i > w * .5 ? q[2] : q[1]); } b.r(x - 2, -27, 6, 5, q[1]); b.r(x - 2, -27, 2, 5, q[0]); b.r(x - 1, -28, 5, 1, q[2]); b.r(x + 2, -26, 2, 3, 52); b.p(x + 3, -25, 1); }
          else { b.r(x - 3, -21, 6, 9, h); b.r(x + 1, -21, 2, 8, h + 1); b.r(x - 2, -12, 8, 3, 19); b.r(x + 4, -10, 2, 5, 19); b.r(x + 1, -19, 5, 2, 52); b.r(x + 5, -18, 3, 1, 52); b.r(x - 2, -27, 6, 4, k === 1 ? 45 : 34); b.r(x - 2, -28, 5, 1, k === 1 ? 23 : 35); b.r(x - 1, -24, 5, 3, 52); b.p(x + 3, -24, 1); }
        };
        if (A.duo) rider(-9, (A.c + 2) % 5, 62 - 8); rider(-1, (A.c + 1) % 5, [33, 37, 15, 47, 21][A.c]);
        if (dark) for (let i = 0; i < 34; i++) for (let y = -1 - (i >> 4) + (i >> 3); y < 3 + (i >> 1) - (i >> 3); y++) { const X = b.ox + (13 + i) * A.dir, Y = b.oy - 13 + y; if (X >= 0 && X < W && Y < P.cat - 5 && bay(X, Y) < (i < 4 ? .8 : .46 - i * .012)) fb.d[Y * W + X] = i < 4 ? 60 : i < 13 ? 58 : 59; }
        if (wetK > .5) for (let i = 0; i < 4; i++) { const q = (A.a * 3 + i * .27) % 1; b.p(-15 - q * 9, -j - R(Math.sin(q * 3) * 5) - (i & 1), 22); }
      } else {
        const s = F(A.a * 3) % 2; b.r(s ? -2 : -1, -5, 1, 5, 18); b.r(s ? 2 : 1, -5, 1, 5, 18); b.r(-2, -13, 5, 8, c[1]); b.r(-2, -13, 2, 8, c[0]); b.r(-1, -17, 4, 4, 52); b.p(2, -16, 1);
        if (A.kind === 'o' && rain) { b.r(2, -22, 1, 11, 18); for (let y = 0; y < 6; y++) { const w = [2, 5, 7, 8, 9, 9][y]; for (let i = -w; i <= w; i++) b.p(1 + i, -27 + y, y === 5 ? (i % 4 === 0 ? 0 || c[0] : (i & 3) === 2 ? c[1] : c[0]) : i < -w / 3 ? c[1] : i < w / 2 ? c[2] : c[1]); } b.p(1, -28, 1); }
        else { b.r(-5, -18, 11, 1, 6); b.r(-3, -19, 7, 1, 7); b.r(-2, -20, 5, 1, 7); b.r(-1, -21, 3, 1, 12); if (A.kind === 'ganh') { const q = s; b.r(-15, -13 + q, 31, 1, 5); for (const X of [-14, 14]) { b.r(X - 3, -12 + q, 1, 7, 7); b.r(X + 3, -12 + q, 1, 7, 7); b.r(X - 4, -6 + q, 9, 3, 5); b.r(X - 4, -6 + q, 9, 1, 7); b.r(X - 3, -8 + q, 7, 2, X < 0 ? 17 : 34); b.r(X - 2, -9 + q, 3, 1, X < 0 ? 16 : 35); b.p(X + 1, -9 + q, 48); } } else b.r(-3, -17, 1, 6, 1); }
      }
      b.ox = b.oy = 0; b.f = 1;
    }
    function reflect() { /* the road mirrors what stands above it, squeezed, in ragged horizontal slivers */
      const d = fb.d, k0 = P.kerb, n = P.cat - 5 - k0, th = 255 * (1 - wetK); if (wetK < .03) return;
      for (let j = 0; j < n; j++) { const q = R(Math.sin(t * 2.1 + j * .9) * (1 + j * .05) + Math.sin(t * 1.3 - j * .37)), y = k0 + j, sy = k0 - 2 - R(j * 2.35), row = y * W; if (sy < 0) break; const skip = (j * 7 + F(t * 1.5)) % 11 === 0; for (let x = 0; x < W; x++) { const w = wet[j * W + x]; if (w < th || w < 30 || (w < th + 40 && bay(x, y) > .5)) continue; if (skip && w < 200) { d[row + x] = 26; continue; } const X = x + q; d[row + x] = bg.d[sy * W + (X < 0 ? 0 : X >= W ? W - 1 : X)] & 63 | 192; } }
    }
    /* ---------- cat ---------- */
    const MAP = { k: 2, o: 50, O: 51, d: 49, w: 53, W: 52, p: 54 };
    const mir = a => a.map(r => r.slice(0, 14) + r[14] + r.slice(0, 14).split('').reverse().join(''));
    const HEAD = mir(['.......kkkkkkkk', '.....kkOOOdOOdO', '...kkOOOOOdOOdO', '..koooooooodooo', '..ooooooooooooo', '.kooooooooooooo', '.kooooooooooooo', 'kddoooooooooooo', 'kooooooooooooow', 'kdddooooooooWww', 'kooooooooooWwww', '.kooooooooWwwww', '.kWoooooowwwwpp', '..kWooooWwwwwwp', '..kkWWoWwwwwwwk', '...kkWWWwwwkkkw', '.....kkWWwwwwww', '.......kkkkkkkk']);
    const EAR = ['...k......', '..kOk.....', '..kOok....', '.kOpook...', '.kOppook..', '.kOpppook.', 'kOopppoook', 'kOoppooooo', 'kOoooooooo'], EAR2 = ['..........', '..........', 'kk........', 'kOkk......', '.kOokk....', '.kOpookk..', '.kOoppook.', 'kOoopoooo.', 'kOoooooooo'];
    function head(b, x, y, eye, ear, bob) {
      const X = x - 14, Y = y - 18 + (bob || 0), rev = a => a.map(r => r.split('').reverse().join('')); b.s(X + 1, Y - 6, ear & 1 ? EAR2 : EAR, MAP); b.s(X + 18, Y - 6, rev(ear & 2 ? EAR2 : EAR), MAP); b.s(X, Y, HEAD, MAP);
      for (const s of [0, 1]) { const ex = s ? X + 18 : X + 5;
        if (eye === 0) { b.r(ex + 1, Y + 10, 4, 1, 1); b.p(ex, Y + 9, 1); b.p(ex + 5, Y + 9, 1); }
        else if (eye === 3) { b.r(ex + 1, Y + 8, 4, 1, 1); b.p(ex, Y + 9, 1); b.p(ex + 5, Y + 9, 1); }
        else if (eye === 1) { b.r(ex, Y + 8, 6, 1, 1); b.r(ex + 1, Y + 9, 4, 2, 17); b.r(ex + 2, Y + 9, 2, 2, 1); b.r(ex + 1, Y + 11, 4, 1, 1); }
        else if (eye === 2) { b.r(ex + 1, Y + 5, 4, 1, 1); b.r(ex, Y + 6, 6, 5, 17); b.r(ex + 1, Y + 11, 4, 1, 1); b.p(ex, Y + 6, 1); b.p(ex + 5, Y + 6, 1); b.r(ex, Y + 10, 6, 1, 16); b.r(ex + 2 + (cat.look || 0), Y + 6, 2, 5, 1); b.p(ex + 2 + (cat.look || 0), Y + 7, 23); }
        else { b.r(ex, Y + 3, 6, 1, 2); b.r(ex, Y + 4, 6, 8, 17); b.r(ex - 1, Y + 5, 8, 6, 17); b.r(ex, Y + 11, 6, 1, 16); b.r(ex + 1, Y + 4, 4, 7, 1); b.r(ex, Y + 5, 6, 5, 1); b.r(ex + 1, Y + 5, 2, 3, 23); b.p(ex + 4, Y + 9, 21); } }
      for (const [dx, dy] of [[-4, 11], [-5, 14]]) { b.l(X + 1 + dx, Y + dy, X + 3, Y + 13, 52); b.l(X + 27 - dx, Y + dy, X + 25, Y + 13, 52); }
      if (cat.keu >= 0 && cat.keu < .7 && eye) { b.r(X + 12, Y + 15, 5, 2, 1); b.r(X + 13, Y + 16, 3, 1, 54); }
    }
    function blob(b, cx, cy, rx, ry) { b.e(cx, cy, rx, ry, 2); b.e(cx, cy, rx - 1, ry - 1, 49); b.e(cx - 1, cy - 1, rx - 2, ry - 2, 50); for (let y = 0; y < ry * .5; y++) for (let x = -rx; x < rx; x++) { const q = (x + 2) / (rx * .72), v = (y - ry * .72) / (ry * .5) + 1; if (q * q + (1 - v) * (1 - v) * .2 < .6 && bay(x & 3, y & 3) < .9 - v * .25) b.p(R(cx + x), R(cy - ry + 2 + y), 51); } }
    function hull(b, L) { for (const k of [0, 1, 2]) for (const [x, y, rx, ry] of L) { if (k < 2) b.e(x, y, rx - k, ry - k, k ? 49 : 2); else b.e(x - 1, y - 1, rx - 2, ry - 2, 50); } for (const [x, y, rx, ry] of L) for (let i = -3; i < 3; i++) for (let j = 0; j < 3; j++) if (j < 2 || bay(x + i, y + j) < .5) b.p(x + i, y - ry + 2 + j, 51); }
    function tail(b, pts, r, brush) { const n = pts.length; for (const q of [0, 1]) for (let i = 0; i < n; i++) { const [x, y] = pts[i]; if (!q) { b.e(R(x), R(y), r + 1, r + 1, 2); if (brush && i % 2 && i > 1) for (const s of [-1, 1]) { b.r(R(x) + s * (r + 1) - 1, R(y) - 1, 3, 2, 2); b.p(R(x) + s * (r + 3), R(y) - 2, 2); } } else { b.e(R(x), R(y), r, r, i > n * .8 ? 53 : F(i / 3) % 2 && i < n - 3 ? 49 : 50); if (brush && i % 2 && i > 1) for (const s of [-1, 1]) b.p(R(x) + s * (r + 1), R(y) - 1, i > n * .8 ? 53 : 50); if (r > 1) b.p(R(x) - 1, R(y) - 1, i > n * .8 ? 23 : 51); } } }
    function paws(b, x, y) { b.r(x - 1, y - 4, 8, 4, 2); b.r(x, y - 5, 6, 4, 53); b.r(x, y - 2, 6, 1, 52); b.p(x + 2, y - 2, 2); b.p(x + 4, y - 2, 2); }
    function drawCat(b) {
      const q = P.cat + 2, x0 = R(cat.x); b.b = 64; b.oy = 0; b.f = 1; b.ox = 0;
      const ear = (rotT >= 0 && rotT < 1.6) || cat.ear > 0 ? (F(t * 5) % 2 ? 1 : 3) : Math.sin(t * .7) > .985 ? 2 : 0, stretch = cat.keu >= .5 && cat.keu < 1.7 || cat.t < .55;
      for (let i = -24; i < 25; i++) if (Math.abs(i) < 22 || i & 1) b.sh(x0 + i, q), Math.abs(i) < 18 && b.sh(x0 + i, q + 1);
      if (cat.run >= 0) { /* zoomies */
        const d = cat.dir, f = F(cat.run * 14) % 4, up = [0, 2, 3, 1][f]; b.ox = x0; b.f = d; b.oy = q - up; const e = [9, 5, 2, 6][f];
        tail(b, Array.from({ length: 12 }, (_, i) => [-17 - i * 1.3, -14 - i * .9 - Math.sin(i * .5 + t * 20) * 1.5]), 3, 1);
        for (const [lx, s] of [[-12, -1], [-7, -.6], [8, .8], [12, 1]]) { const dx = s * e; b.l(lx, -9, lx + dx, up - 1, 2); b.l(lx + 1, -9, lx + 1 + dx, up - 1, 50); b.l(lx + 2, -9, lx + 2 + dx, up - 1, 49); b.l(lx + 3, -9, lx + 3 + dx, up - 1, 2); b.r(R(lx + dx), up - 2, 4, 2, 53); }
        blob(b, 0, -13, 19, 7); for (let i = -10; i < 10; i += 5) b.r(i, -19, 2, 6, 49); b.f = 1; b.ox = 0; b.oy = 0; head(b, x0 + d * 19, q - 8 - up, 4, 3); b.b = 0; return;
      }
      if (stretch && cat.mood !== 'ngu' || stretch && cat.keu >= 0) { /* long stretch: chin down, hips up */
        const k = cat.keu >= .5 ? Math.sin(clamp((cat.keu - .5) / 1.2, 0, 1) * Math.PI) : .7; tail(b, Array.from({ length: 15 }, (_, i) => [x0 + 17 + Math.sin(i * .25 + t * 2) * 3, q - 18 - i * 1.5 * (.6 + k * .4)]), 2); b.r(x0 + 11, q - 13, 8, 13, 2); b.r(x0 + 12, q - 13, 6, 12, 50); b.r(x0 + 16, q - 13, 2, 12, 49); paws(b, x0 + 11, q);
        hull(b, Array.from({ length: 9 }, (_, i) => { const u = i / 8; return [R(x0 - 8 + u * 21), R(q - 8 - u * (3 + 6 * k)), 9, 7 + F(u * 2)]; })); for (let i = 0; i < 4; i++) { const u = (i * 4 + 9) / 21; b.r(x0 + 2 + i * 4, R(q - 14 - u * (4 + 6 * k)), 2, 5 - (i & 1), 49); } paws(b, x0 - 25, q); paws(b, x0 - 16, q + 1); head(b, x0 - 13, q - 4 - R((1 - k) * 5), cat.mood === 'ngu' ? 0 : 3, 0); b.b = 0; return;
      }
      if (cat.mood === 'ngu') {
        const br = Math.sin(t * 1.5), k = br > .2 ? 1 : 0; blob(b, x0 + 6, q - 9 - k, 20, 10 + k); for (let i = 0; i < 5; i++) b.r(x0 + 1 + i * 5, q - 17 - k + Math.abs(i - 1), 2, 6 - (i & 1), 49);
        tail(b, Array.from({ length: 24 }, (_, i) => { const a = .15 + i / 24 * 1.9; return [x0 + 4 + Math.cos(a) * 21, q - 6 + Math.sin(a) * 5]; }), 2); b.r(x0 - 9, q - 4, 9, 3, 2); head(b, x0 - 10, q + 1, 0, rotT >= 0 && rotT < 1.6 ? F(t * 5) % 2 ? 1 : 3 : Math.sin(t * .9) > .97 ? 1 : 0);
        paws(b, x0 + 2, q + 1);
      } else if (cat.mood === 'thuc') {
        const w = Math.sin(t * 1.7), br = Math.sin(t * 2.2) > .4 ? 1 : 0, fl = Math.sin(t * .8) > .6 ? Math.sin(t * 9) * 2 : 0;
        tail(b, Array.from({ length: 20 }, (_, i) => { const u = i / 19; return [x0 + 11 + Math.sin(u * 2.6) * 13, q - 3 - u * u * 16 + (i > 13 ? fl * (i - 13) / 6 : 0) + w * u]; }), 2);
        blob(b, x0, q - 12, 14, 13); b.e(x0, q - 24, 9, 8, 50); for (const s of [-1, 1]) { b.r(x0 + s * 11 - 1, q - 15, 3, 2, 49); b.r(x0 + s * 11 - 1, q - 10, 3, 2, 49); } b.e(x0, q - 14 - br, 6, 8, 53); b.r(x0 - 5, q - 8, 11, 6, 53); b.r(x0, q - 8, 1, 7, 52); b.r(x0 - 7, q - 9, 1, 8, 49); b.r(x0 + 7, q - 9, 1, 8, 49); paws(b, x0 - 7, q); paws(b, x0 + 1, q);
        const e = cat.blink < .12 ? 0 : cat.blink < .2 ? 1 : 2; head(b, x0, q - 19 - br, cat.keu >= 0 && cat.keu < .6 ? 2 : e, ear);
      } else {
        const j = F(t * 16) % 2; tail(b, Array.from({ length: 20 }, (_, i) => [x0 + 15 + Math.sin(i * .2 + t * 7) * (1 + i * .1) + (i > 13 ? 1 : 0), q - 18 - i * 1.15]), 4, 1);
        for (const [x, s] of [[-14, 0], [-7, 1], [8, 1], [14, 0]]) { b.r(x0 + x - 1, q - 13, 6, 13 - s, 2); b.r(x0 + x, q - 13, 4, 11 - s, s ? 49 : 50); b.r(x0 + x, q - 4 - s, 4, 3, 53); }
        blob(b, x0 + 2, q - 18 - j, 18, 9); for (let i = -2; i < 4; i++) { b.r(x0 + 2 + i * 5, q - 26 - j + Math.abs(i), 2, 6, 49); b.l(x0 + i * 5, q - 28 - j + Math.abs(i), x0 + 1 + i * 5, q - 26 - j + Math.abs(i), 2); } for (let i = -3; i < 5; i++) b.p(x0 + i * 4, q - 28 + F(i * i / 3) - j, 2); head(b, x0 - 9 + j, q - 12, 4, ear);
      }
      b.b = 0;
    }
    function bubble(b, s, x, y) { let w = -1; for (const c of s) w += (FONT[c] ? FONT[c][0].length : 3); x = clamp(x, F(P.x0) + P.post + 1, F(P.x1) - P.post - w - 8); b.b = 64; b.r(x + 1, y, w + 5, 11, 1); b.r(x, y + 1, w + 7, 9, 1); b.r(x + 1, y + 1, w + 5, 9, 45); b.r(x + 6, y + 10, 3, 1, 45); b.r(x + 5, y + 10, 1, 2, 1); b.r(x + 6, y + 11, 2, 1, 45); b.r(x + 6, y + 12, 1, 1, 1); b.p(x + 8, y + 11, 1); b.r(x + 2, y + 9, w + 4, 1, 44); text(b, s, x + 4, y + 3, 2); b.b = 0; }

    /* ---------- glass and phin ---------- */
    const hw = h => 18 + h * 7 / 84, fill = m => Math.pow(clamp(m, 0, 1.5) / 1.5, .66) * 72, LIQ = {
      den: (u, v, n) => v < 2 ? 42 : u > .86 ? 42 : u > .74 ? 41 : u < -.9 ? 41 : v < 7 && n > v / 7 ? 41 : Math.abs(u + .1) < .34 ? 39 : 40,
      sua: (u, v, n, h) => { const q = h / Math.min(1, (h + v) / 44 + .12); return q < 9 ? (u > .8 ? 44 : 45) : q < 14 && n > (q - 9) / 5 ? 45 : q < 19 && n > (q - 13) / 6 ? 44 : v < 2 ? 43 : u > .82 ? 43 : v + n * 9 < 12 + Math.sin(u * 5) * 3 ? (u < -.8 ? 42 : 41) : v + n * 9 < 24 + Math.sin(u * 4 + 1) * 4 ? 42 : u < -.82 ? 42 : 43; },
      tra: (u, v, n) => v < 2 ? 12 : u > .84 ? 12 : u < -.86 ? 46 : Math.abs(u) < .3 + n * .18 ? 48 : u > .6 && n > .5 ? 48 : 47
    };
    function glass(b) {
      const { gx, g, hg, gt } = P; b.b = 64; const lv = fill(st.muc), surf = h => g - 6 - h, sY = surf(lv), sl = slosh > .02 ? slosh : 0;
      /* shadow, and the drink's colour thrown on the wood */
      for (let y = 0; y < 9; y++) for (let x = -14; x < 42 - y * 2; x++) if (bay(gx + x + y, g - 2 + y) < 1.1 - x / 44) b.sh(gx + x + y, g - 2 + y);
      if (lv > 4) for (let y = 0; y < 3; y++) b.r(gx + 8 + y * 2, g + 2 + y, 11 - y * 3, 1, st.loai === 'den' ? 42 : st.loai === 'tra' ? 48 : 7);
      b.e(gx, g + 1, 22, 3, 4); b.e(gx, g, 22, 3, 6); b.e(gx, g, 19, 2, 5);
      const wave = x => Math.sin(x * .28 + t * 9) * 2.4 * sl + Math.sin(x * .5 - t * 6) * 1.2 * sl;
      const A = LIQ[st.loai] || LIQ.den, B = LIQ[st.loai0] || A;
      for (let y = gt; y <= g; y++) { const h = g - y, w = hw(h), wi = F(w);
        if (h < 6) { /* thick foot */ for (let x = -wi; x <= wi; x++) { const u = x / w; b.p(gx + x, y, h === 0 ? 20 : h === 5 ? (lv > 1 ? 21 : 22) : u < -.85 ? 23 : u < -.6 ? 21 : u < -.35 ? 23 : u < .1 ? 22 : u < .55 ? 21 : u < .8 ? 23 : 20); } continue; }
        for (let x = -wi; x <= wi; x++) { const u = x / w, v = y - sY - wave(x) + (1 - u * u) * -1.4; if (Math.abs(x) >= wi) { b.p(gx + x, y, x < 0 ? 22 : 21); continue; }
          if (v >= 0 && lv > .4) { const n = bay(gx + x, y + F(t * .8) * 0), k = bay(gx + x + 1, y) < st.lk ? A : B; b.p(gx + x, y, k(u, v, n, h - 6)); }
          else if (Math.abs(x) === wi - 1) b.p(gx + x, y, x < 0 ? 23 : 20); else if (y > gt + 1) { const i = y * W + gx + x; if (fb.d[i] < 64) fb.d[i] |= 192; } }
      }
      /* far rim of the liquid */
      if (lv > 2) { const w = F(hw(lv + 6)) - 2, y = R(sY) - 1, c = st.loai === 'den' ? 5 : st.loai === 'tra' ? 12 : 44; for (let x = -w; x <= w; x++) if (Math.abs(x) > w * .55) b.p(gx + x, y + R(wave(x)), c); if (st.loai !== 'tra') for (let i = 0; i < 6; i++) { const x = R(Math.sin(i * 2.4 + t * .11) * (w - 3)); b.r(gx + x, y + 1 + (i & 1), 2, 1, st.loai === 'den' ? 43 : 45); } }
      /* ice */
      if (st.loai === 'sua') for (let i = 0; i < 4; i++) { const sz = 11, bob = Math.sin(t * 1.1 + i * 2) * .8 + sl * 3 * Math.sin(t * 11 + i), tx = [-16, -3, 7, -9][i], y = Math.min(R(sY - 3 + bob + [0, 1, -1, 10][i]), g - 6 - sz - (i === 3 ? 10 : 0)), x = gx + tx + (i === 2 && hw(g - y) < 21 ? -3 : 0) + (i === 0 && hw(g - y) < 21 ? 2 : 0); if (i === 3 && lv < 26) continue; const under = y + 4 > sY;
        b.r(x + 1, y, sz - 2, sz, 22); b.r(x, y + 1, sz, sz - 2, 22); b.d2(x + 1, y + 4, sz - 2, sz - 5, lv > 8 ? 43 : 21, .55); b.r(x + 1, y, sz - 2, 1, 23); b.r(x, y + 1, 1, sz - 3, 23); b.r(x + 2, y + 2, 4, 2, 23); b.r(x + 2, y + 4, 1, 2, 23); b.r(x + sz - 1, y + 2, 1, sz - 3, under ? 42 : 20); b.r(x + 2, y + sz - 1, sz - 3, 1, under ? 42 : 20); }
      if (st.loai === 'tra' && lv > 14) { const y = R(sY + 3 + Math.sin(t) * .8); b.e(gx + 7, y + 4, 7, 6, 17); b.e(gx + 7, y + 4, 6, 5, 12); b.e(gx + 7, y + 4, 4, 3, 17); b.l(gx + 7, y, gx + 7, y + 8, 12); b.l(gx + 2, y + 4, gx + 12, y + 4, 12); }
      /* glints and cold sweat */
      for (let y = gt + 9; y < g - 14; y++) { const w = F(hw(g - y)), q = y - gt; if (q < 34) b.r(gx - w + 4, y, 2, 1, q > 30 || q < 11 ? 22 : 23); else if (q > 37 && q < 43) b.r(gx - w + 4, y, 2, 1, 22); if (q > 14 && q < 26) b.p(gx + w - 4, y, 22); }
      for (let i = 0; i < 13; i++) { const q = (i * 37 % 60) + (i % 4 === 0 ? (t * 1.6 + i * 9) % 14 : 0), x = (i * 23 % 37) - 18; if (Math.abs(x) < 9 && i % 3) continue; const y = R(g - 8 - q * .98); if (y < sY || st.loai !== 'sua') continue; b.p(gx + x, y, 23); b.p(gx + x, y + 1, 21); }
      /* drip, stream */
      const sx = gx, top = gt + 3;
      const pour = rotT >= 0 ? clamp(Math.min((rotT - .55) / .2, (rotD - rotT) / .25), 0, 1) : 0, lc = st.loai === 'tra' ? [46, 47, 48] : [40, 41, 42];
      if (pour > 0) { const k = F(t * 18), yb = R(Math.min(sY, lerp(top, sY, clamp((rotT - .55) / .22, 0, 1)))); for (let y = top; y < yb; y++) { const q = (y + k) % 9; b.p(sx - 1, y, lc[0]); b.p(sx, y, q < 3 ? 23 : lc[2]); b.p(sx + 1, y, lc[1]); if (q > 5) b.p(sx + 2, y, lc[0]); } for (let i = 0; i < 7; i++) { const q = (t * 3.4 + i * .31) % 1, dx = (i - 3) * 3 * q; b.p(sx + dx, sY - Math.sin(q * 3.1) * (5 + i % 3 * 3), i & 1 ? lc[2] : 43); } b.r(sx - 5, R(sY), 11, 1, lc[2]); }
      else { if (drip > .5) { b.r(sx, top, 1, drip > .8 ? 3 : 2, lc[1]); if (drip > .8) b.p(sx + 1, top + 1, lc[1]); } if (dripY >= 0) { const y = R(top + dripY); b.r(sx, y - 3, 1, 3, lc[1]); b.r(sx - 1, y, 3, 3, lc[0]); b.p(sx - 1, y, 43); b.p(sx + 1, y + 1, lc[2]); } }
      for (const q of rip) { const k = q.t / .6, w = R(2 + k * 11); b.r(sx - w, R(sY) + 1, 3, 1, lc[2]); b.r(sx + w - 2, R(sY) + 1, 3, 1, lc[2]); if (k < .5) { b.p(sx - 2 - k * 6, sY - Math.sin(k * 6.2) * 5, lc[2]); b.p(sx + 2 + k * 6, sY - Math.sin(k * 6.2) * 4, lc[2]); } }
      /* the line of sleep */
      const ly = R(surf(fill(st.nguong))), lw = F(hw(g - ly)); b.b = 64; for (let x = -lw - 3; x <= lw + 2; x++) { b.p(gx + x, ly, 34); if (Math.abs(x) < lw && ((x + 60) % 6) < 4) b.p(gx + x, ly + 1, 33); }
      const tx = gx - lw - 22; b.r(tx, ly - 7, 18, 14, 1); b.r(tx + 1, ly - 6, 16, 12, 33); b.r(tx + 1, ly - 6, 16, 1, 34); b.r(tx + 1, ly + 5, 16, 1, 32); b.r(tx + 18, ly - 2, 1, 5, 1); b.r(tx + 17, ly - 2, 1, 5, 33); text(b, 'ngu', tx + 3, ly - 1, 45); b.s(tx + 12, ly - 4, ['##', '.#', '#.'], { '#': 45 });
      phin(b);
      b.b = 0;
    }
    const ALU = [19, 20, 21, 22, 23, 23, 22, 21, 21, 20, 20, 19, 19, 20, 21, 22, 21, 20];
    function metal(b, cx, y, w, off) { for (let x = -w; x <= w; x++) { const c = ALU[clamp(F((x + w) / (2 * w + 1) * 18), 0, 17)]; b.p(cx + x, y, clamp(c + off, 18, 23)); } }
    function phin(b) {
      const { gx, gt } = P, y0 = gt; b.r(gx - 27, y0 + 1, 55, 1, 18);
      metal(b, gx, y0, 31, -1); metal(b, gx, y0 - 1, 33, 0); b.r(gx - 32, y0 - 2, 65, 1, 22); b.r(gx - 30, y0 - 3, 61, 1, 20); b.r(gx - 20, y0 - 3, 41, 1, 18); b.r(gx - 29, y0 - 2, 18, 1, 23);
      for (let i = 0; i < 27; i++) { const w = 19 + (i > 23 ? 1 : 0), y = y0 - 4 - i; metal(b, gx, y, w, i === 0 ? -2 : i === 1 ? -1 : i === 8 || i === 20 ? -1 : i === 7 || i === 19 ? 1 : 0); }
      b.p(gx - 20, y0 - 27, 1); for (const s of [-1, 1]) { b.r(gx + s * 20 - (s < 0 ? 4 : 0), y0 - 23, 5, 2, 1); b.r(gx + s * 24 - 1, y0 - 23, 3, 9, 1); b.r(gx + s * 24 - 1, y0 - 22, 1, 7, 19); b.r(gx + s * 20 - (s < 0 ? 4 : 0), y0 - 15, 5, 2, 1); }
      const op = rotT >= 0 ? ease(clamp(Math.min(rotT / .4, (rotD + .5 - rotT) / .4), 0, 1)) : 0, jig = rotT < 0 && night >= 0 && Math.sin(t * 2.3) > .93 ? F(t * 20) % 2 : 0, lx = gx + R(op * 30), ly = y0 - 31 - jig + R(op * 6 - Math.sin(op * Math.PI) * 16);
      if (op > 0) { b.r(gx - 18, y0 - 31, 37, 2, 1); b.r(gx - 17, y0 - 30, 35, 1, 40); b.r(gx - 19, y0 - 30, 1, 1, 23); b.r(gx - 13, y0 - 30, 14, 1, 41); }
      const til = R(op * 5); const LP = (w, j, off) => { for (let x = -w; x <= w; x++) { const c = ALU[clamp(F((x + w) / (2 * w + 1) * 18), 0, 17)]; b.p(lx + x, ly - j + R(x / 22 * til), clamp(c + off, 18, 23)); } };
      LP(21, 0, -1); LP(22, 1, 1); LP(20, 2, 0); LP(17, 3, 0); LP(12, 4, 1); b.r(lx - 2, ly - 6, 5, 3, 21); b.r(lx - 4, ly - 11, 9, 5, 1); b.r(lx - 3, ly - 12, 7, 1, 1); b.r(lx - 3, ly - 11, 7, 4, 32); b.r(lx - 3, ly - 11, 5, 2, 33); b.r(lx - 2, ly - 11, 2, 1, 35);
      if (op > .05) { /* an enamel kettle leans in */ const kx = R(gx - 30 - (1 - op) * 50), ky = R(y0 - 47 - (1 - op) * 14); b.e(kx - 6, ky, 13, 9, 1); b.e(kx - 6, ky, 12, 8, 33); b.e(kx - 7, ky - 1, 10, 6, 34); b.r(kx - 15, ky - 5, 6, 2, 35); b.r(kx - 13, ky - 3, 2, 3, 35); b.r(kx - 12, ky - 10, 12, 2, 32); b.r(kx - 8, ky - 12, 4, 2, 1); for (let a = 0; a < 20; a++) { const q = Math.PI * (1 + a / 19); b.r(R(kx - 6 + Math.cos(q) * 11), R(ky - 8 + Math.sin(q) * 11), 2, 2, 1); } for (let i = 0; i < 15; i++) { const y = ky + 2 - R(i * .55); b.r(kx + 5 + i, y - 1, 1, 5 - (i >> 2), 1); b.r(kx + 5 + i, y, 1, 3 - (i >> 3), i % 5 ? 33 : 34); }
        if (rotT > .4 && rotT < rotD - .3) { const x0 = kx + 20, yA = ky - 5; for (let i = 0; i < y0 - 31 - yA; i++) { const x = x0 + R(Math.sqrt(i) * 1.5); b.p(x, yA + i, (i + F(t * 20)) % 5 < 2 ? 23 : 38); b.p(x + 1, yA + i, 22); } } }
    }
    function steam(b) { const { gx, gt } = P, m = rotT >= 0 ? 1.8 : 1, hot = 1; b.b = 64; const wisp = (x0, y0, hgt, ph, k) => { for (let i = 0; i < hgt; i++) { const a = i / hgt, x = x0 + Math.sin(i * .13 - t * 1.1 + ph) * (1 + a * 5) + a * 4, puff = Math.sin(i * .21 - t * 2 + ph * 2), w = (1.2 + puff * 1.3 + a * 2.2) * k, fade = a > .55 ? (1 - a) * 2 : 1; if (w < .5) continue; for (let j = -F(w / 2 + .5); j <= w / 2; j++) { const X = R(x) + j, Y = R(y0 - i); if (fade < 1 && bay(X, Y) > fade) continue; b.p(X, Y, j > 0 ? 22 : 23); } } };
      const open = rotT >= 0 && rotT < rotD; wisp(gx - 9, gt - 37 + (open ? 7 : 0), R(34 * m), 0, .8 * hot); wisp(gx + 8, gt - 37 + (open ? 7 : 0), R(28 * m), 2.4, .66 * hot); if (open) wisp(gx, gt - 30, 50, 4, 1); if (st.loai !== 'sua' && st.muc > .12) wisp(gx - 10, R(P.g - 8 - fill(st.muc)), 15, 1, .5); b.b = 0; }
    function bulb(b) { const a = swing * .5 + Math.sin(t * .8) * .03, len = P.by, x = R(P.bx + Math.sin(a) * 26), y = P.by, n = night * lamp;
      if (n > .1) { const r = 17 + n * 7 + (Math.sin(t * 3) > .9 ? 1 : 0); for (let j = -r - 8; j <= r + 12; j++) for (let i = -r - 10; i <= r + 10; i++) { const X = R(x + i), Y = R(y + 8 + j); if (X < 0 || Y < P.top || X >= W || Y >= P.cat - 5) continue; const d = Math.hypot(i, j), q = Y * W + X; if (fb.d[q] < 64 && (r + 9 - d) / 14 > bay(X, Y)) fb.d[q] |= 64; } }
      b.b = 64; b.l(P.bx, 0, x, y - 6, 1); b.r(x - 2, y - 7, 5, 4, 1); for (let i = 0; i < 6; i++) { const w = [3, 5, 8, 10, 11, 12][i]; b.r(x - w, y - 3 + i, w * 2 + 1, 1, i === 5 ? 22 : 15); b.r(x - w, y - 3 + i, 3, 1, i === 5 ? 23 : 16); b.r(x + w - 3, y - 3 + i, 4, 1, i === 5 ? 20 : 14); } b.r(x - 3, y + 3, 7, 5, 57); b.r(x - 2, y + 8, 5, 1, 57); b.r(x - 1, y + 9, 3, 1, 58); b.r(x - 2, y + 4, 2, 2, 23); b.p(x + 3, y + 7, 58); b.b = 0; }

    function small(b) { b.b = 64; if (night * lamp > .5 && sweep <= 0) for (let i = 0; i < 2; i++) { const a = t * (2.1 + i * .7) + i * 3, x = R(P.bx + Math.cos(a) * (13 + i * 4) + Math.sin(a * 2.7) * 4), y = R(P.by + 9 + Math.sin(a * 1.3) * 9), f = F(t * 14 + i) % 2; b.p(x, y, 4); b.p(x - 1, y - f, 23); b.p(x + 1, y - f, 23); } b.b = 0;
      for (let i = 0; i < 2; i++) { const q = (t * .09 + i * .53) % 1, y = R(P.top + 14 + q * (P.cat - P.top - 26)), x = R(P.cx + 80 - q * 90 - i * 26 + Math.sin(q * 30 + i) * 6), f = F(t * 3 + i) % 2; if (q < .97) { b.r(x, y, f ? 3 : 2, 1, 16); b.p(x + 1, y + (f ? -1 : 1), 14); } } }

    /* ---------- one step ---------- */
    const moodOf = m => st.ngu ? 'ngu' : m <= Math.max(.1, st.nguong * 1.15) ? 'ngu' : m >= (cat.mood === 'tang' ? .68 : .75) ? 'tang' : 'thuc';
    function step(dt) {
      t += dt; for (const k of ['muc', 'nguong']) { const a = an[k]; if (a) { a.t += dt * 1000; const q = clamp(a.t / a.ms, 0, 1); st[k] = lerp(a.a, a.b, ease(q)); if (q >= 1) an[k] = null; } }
      st.lk = Math.min(1, st.lk + dt / 1.4); const mv = (v, to, s) => v < to ? Math.min(to, v + dt * s) : Math.max(to, v - dt * s);
      rainK = mv(rainK, st.mua ? 1 : 0, .7); wetK = mv(wetK, st.mua ? 1 : .2, st.mua ? .5 : .12); lamp = mv(lamp, st.den === false ? 0 : 1, 4); sweep = mv(sweep, st.ngu ? 1 : 0, .8); night = Math.max(nightness(st.gio % 24), 0);
      swingV += (-swing * 14 - swingV * 1.1) * dt; swing = clamp(swing + swingV * dt, -1.2, 1.2); slosh = Math.max(0, slosh - dt * .9);
      if (rotT >= 0) { rotT += dt; if (rotT > .7 && rotT < rotD) slosh = Math.max(slosh, .5); if (rotT > rotD + .5) { rotT = -1; cat.ear = .4; } }
      cat.ear = Math.max(0, cat.ear - dt); cat.t += dt; if (cat.keu >= 0) { cat.keu += dt; if (cat.keu > 2.2) cat.keu = -1; }
      const m = moodOf(st.muc); if (m !== cat.mood) { cat.mood = m; cat.t = 0; if (m !== 'tang') cat.run = -1; cat.nextRun = 1.2; } cat.blink -= dt; if (cat.blink < 0) cat.blink = 1.6 + Math.random() * 3.4, cat.look = F(Math.random() * 3) - 1;
      if (cat.mood === 'tang' && cat.run < 0 && (cat.nextRun -= dt) < 0) { cat.run = 0; }
      if (cat.run >= 0) { cat.run += dt; const a = P.catx, l = Math.max(P.x0 + 37, P.cx - 120), T = 2.4, k = cat.run / T; if (k >= 1) { cat.run = -1; cat.nextRun = 3 + Math.random() * 3; cat.x = a; } else { const h = k < .5 ? ease(k * 2) : 1 - ease(k * 2 - 1); cat.dir = k < .5 ? -1 : 1; cat.x = lerp(a, l, h); } } else cat.x = P.catx;
      /* drip */
      if (rotT < 0) { if (dripY < 0) { drip += dt / 1.5; if (drip >= 1) { drip = 0; dripY = 0; dripV = 12; } } else { dripV += 210 * dt; dripY += dripV * dt; if (dripY > P.hg - 9 - fill(st.muc)) { dripY = -1; rip.push({ t: 0 }); emit('giot'); } } } else dripY = -1;
      for (const q of rip) q.t += dt; rip = rip.filter(q => q.t < .6);
      nextA -= dt; if (nextA < 0) { nextA = (night > .9 ? 3.2 : 1.9) + Math.random() * 3; spawn(); } for (const A of actors) { A.x += A.v * A.dir * dt; A.a += dt * (A.kind === 'xe' ? 1.4 : 1); } actors = actors.filter(A => A.x > -60 && A.x < W + 60);
      const n = R(rainK * W * .42); while (drops.length < n) drops.push({ x: Math.random() * (W + 30), y: Math.random() * P.cat, v: 190 + Math.random() * 90, e: P.base + Math.random() * (P.cat - P.base - 6), s: -1, n: Math.random() < .5 }); if (drops.length > n) drops.length = n;
      for (const d of drops) { if (d.s >= 0) { d.s += dt; if (d.s > .28) { d.s = -1; d.y = P.top - Math.random() * 40; d.x = Math.random() * (W + 30); d.e = P.base + Math.random() * (P.cat - P.base - 6); } } else { d.y += d.v * dt; d.x -= d.v * dt * .16; if (d.y > d.e) { d.y = d.e; d.s = 0; } } }
    }
    function rain(b) { b.b = 0; for (const d of drops) { const x = R(d.x), y = R(d.y); if (d.s < 0) { for (let i = 0; i < (d.n ? 6 : 4); i++) { const Y = y - i; if (Y > P.top && !(x > P.sx - 3 && x < P.sx + 27 && Y > P.sy && Y < P.sy + 32)) b.p(x + (i >> 2), Y, d.n ? 22 : 27); } } else if (d.s < .1) { b.p(x - 1, y - 1, 22); b.p(x + 1, y - 1, 22); } else { b.r(x - 2, y, 2, 1, 21); b.r(x + 2, y, 2, 1, 21); } }
      if (rainK > .3) for (let i = 0; i < W / 12; i++) { const k = (t * (.9 + i % 3 * .2) + i * .37) % 1, x = R(P.cx % 12 + i * 12 - 6); b.b = 128; if (k < .4) b.r(x, P.top + 5, 1, k < .2 ? 1 : 2, 23); else { const y = P.top + 6 + (k - .4) * (k - .4) * 420; if (y < P.cat - 8) { b.r(x, y, 1, 3, 23); b.p(x, y - 1, 22); } } } b.b = 0; }
    function sky(b) { const n = night > .6 || sweep > 0, mx = P.cx + 27, my = P.top + 20; if (!n) return; const q = sweep * (H + 30) - 10; const free = (x, y) => { const c = b.at(x, y); return c >= 28 && c <= 31 && (night > .6 || y < q); };
      if (rainK < .5 || sweep > 0) { for (let i = 0; i < 26; i++) { const x = (i * 71 + 13) % W, y = P.top + 6 + i * 29 % 70; if (free(x, y) && Math.sin(t * 2 + i * 1.7) > -.6) b.p(x, y, i % 4 ? 22 : 23); } for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const d = x * x + y * y; if (d > 52 || (x - 3) * (x - 3) + (y + 2) * (y + 2) < 34) continue; if (free(mx + x, my + y)) b.p(mx + x, my + y, 60); } } }
    function draw() {
      if (!fb) return; palette(); const b = fb; b.d.set(bg.d); b.b = 0; b.ox = b.oy = 0; b.f = 1; sky(b);
      if (night > .5 && Math.sin(t * 1.3) > .97 && F(t * 24) % 2) for (let y = P.sy; y < P.sy + 32; y++) for (let x = P.sx; x < P.sx + 27; x++) if (b.at(x, y) === 55) b.p(x, y, 32);
      if (night > .5 && sweep < .5) { /* the neon breathes on the wall and on the road */
        const q = .42 + Math.sin(t * 2) * .05; for (let y = -9; y < 41; y++) for (let x = -9; x < 36; x++) { const dx = Math.max(0, -x, x - 26), dy = Math.max(0, -y, y - 31), e = Math.hypot(dx, dy); if (e > 0 && bay(P.sx + x, P.sy + y) < q * (1 - e / 10)) b.p(P.sx + x, P.sy + y, 33); } }
      reflect();
      if (night > .5 && sweep < .5 && wetK > .15) for (let j = 2; j < P.cat - 5 - P.kerb; j++) { const w = R(Math.sin(t * 2.4 + j * .8) * 1.6), y = P.kerb + j; if (j % 3 === 2 || (j * 5 + F(t * 2)) % 13 === 0) continue; const e = R((4 + 9 * Math.abs(Math.sin(j * 1.9 + t * .7))) * Math.min(1, wetK * 1.2) * (1 - j / 70)), cream = j > 8 && j < 15; for (let x = -e; x <= e; x++) b.p(P.sx + 13 + x + w, y, (cream && Math.abs(x) < e * .5 ? 57 : Math.abs(x) > e - 2 ? 33 : 55) | 192); }
      for (const A of actors) actor(b, A); for (const A of actors) if (A.kind === 'xe') mirror(b, A);
      small(b); rain(b);
      const d = b.d, f = fg.d; for (let i = 0, n = d.length; i < n; i++) if (f[i]) d[i] = f[i];
      bulb(b); drawCat(b); glass(b); steam(b);
      if (cat.mood === 'ngu' && cat.keu < 0) for (let i = 0; i < 3; i++) { const k = (t * .28 + i / 3) % 1; b.b = 64; if (k < .9) text(b, 'z', R(cat.x + 2 + k * 12 + Math.sin(k * 9) * 2), R(P.cat - 24 - k * 24), k > .7 ? 21 : 23); b.b = 0; }
      if (cat.keu >= 0 && cat.keu < 1.5) bubble(b, cat.mood === 'ngu' ? 'gừ...' : cat.mood === 'tang' ? 'meoo!!' : 'meo!', R(cat.x) - 8, P.cat - (cat.mood === 'ngu' ? 42 : 62));
      /* palette, with the evening curtain coming down row by row */
      if (sweep <= 0) for (let i = 0, n = d.length; i < n; i++) u32[i] = pal[d[i]];
      else { const q = sweep * (H + 30) - 15; for (let y = 0; y < H; y++) { const o = y * W; if (y < q - 8) for (let x = 0; x < W; x++) u32[o + x] = pal2[d[o + x]]; else if (y > q + 8) for (let x = 0; x < W; x++) u32[o + x] = pal[d[o + x]]; else for (let x = 0; x < W; x++) u32[o + x] = ((q + 8 - y) / 16 > bay(x, y) ? pal2 : pal)[d[o + x]]; } }
      ctx.putImageData(img, 0, 0);
    }
    function mirror(b, A) { if (wetK < .3) return; const n = Math.min(20, P.cat - 5 - A.y), x0 = R(A.x) - 20, sn = new Uint8Array(40); for (let j = 1; j < n; j++) { if (j % 5 === 4) continue; const sy = (A.y - R(j * 1.4)) * W, dy = (A.y + j) * W, q = R(Math.sin(t * 5 + j * .8) * 1.3); for (let i = 0; i < 40; i++) { const x = x0 + i; sn[i] = x < 0 || x >= W ? 0 : b.d[sy + x] === bg.d[sy + x] ? 0 : b.d[sy + x] & 63; } for (let i = 0; i < 40; i++) { const x = x0 + i + q; if (sn[i] && x >= 0 && x < W) b.d[dy + x] = sn[i] | 192; } } }
    function loop(now) { if (!on) return; raf = requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, .1); last = now; const a = performance.now(); step(dt); draw(); cost = lerp(cost || 1, performance.now() - a, .05); frames++; if (now - fpsT > 1000) { fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; } }

    /* ---------- touch ---------- */
    let down = null;
    function where(x, y) { const { gx, g, gt, cat: c, bx, by, cx } = P; if (Math.abs(x - cat.x) < 27 && y > c - 50 && y < c + 9) return 'meo'; if (Math.abs(x - gx) < 34 && y > gt - 48 && y < gt + 3) return 'phin'; if (Math.abs(x - gx) < 30 && y >= gt && y < g + 8) return 'ly'; if (Math.abs(x - bx) < 15 && y > by - 24 && y < by + 16) return 'den'; return y < c - 4 ? 'duong' : null; }
    const pt = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const pd = e => { down = [e.clientX, e.clientY, e.pointerId]; }, pu = e => { if (!down || down[2] !== e.pointerId) return; const far = Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 12; down = null; if (far || disposed) return; const [x, y] = pt(e), w = where(x, y); if (!w) return; if (w === 'den') swingV += x < P.bx ? 5 : -5; if (w === 'ly') slosh = Math.max(slosh, .8); emit('tap', w); }, pc = () => { down = null; };
    canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointerup', pu); canvas.addEventListener('pointercancel', pc);
    const api = {
      set(o, q) { o = o || {}; const ms = q && q.ms !== undefined ? q.ms : 900; for (const k of ['muc', 'nguong']) if (Number.isFinite(o[k])) { const v = clamp(o[k], 0, k === 'muc' ? 1.5 : 1); if (ms > 0) an[k] = { a: st[k], b: v, t: 0, ms }; else { an[k] = null; st[k] = v; } }
        if (o.loai && LIQ[o.loai] && o.loai !== st.loai) { st.loai0 = st.loai; st.loai = o.loai; st.lk = ms > 0 ? 0 : 1; } if (Number.isFinite(o.gio)) st.gio = (o.gio % 24 + 24) % 24; if (o.mua !== undefined) { st.mua = !!o.mua; if (!(ms > 0)) { rainK = st.mua ? 1 : 0; wetK = st.mua ? 1 : .2; } } if (!(ms > 0)) { const m = moodOf(st.muc); if (m !== cat.mood) { cat.mood = m; cat.t = 9; cat.run = -1; cat.nextRun = 2; } } if (!on && fb) { night = nightness(st.gio); draw(); } return api; },
      rot(loai, q) { if (loai && LIQ[loai] && loai !== st.loai) { st.loai0 = st.loai; st.loai = loai; st.lk = 0; } rotD = clamp(((q && q.ms) || 2600) / 1000, 1.4, 12); rotT = 0; drip = 0; dripY = -1; return api; },
      keu() { cat.keu = 0; cat.run = -1; cat.nextRun = 3; return api; }, ngu() { st.ngu = true; return api; }, day() { st.ngu = false; return api; }, den(v) { st.den = v === undefined ? st.den === false : !!v; return api; },
      setInsets(o) { Object.assign(ins, o); return resize(); }, on(n, f) { (ev[n] = ev[n] || []).push(f); return api; },
      start() { if (on || disposed) return api; on = true; last = fpsT = performance.now(); frames = 0; raf = requestAnimationFrame(loop); return api; }, pause() { on = false; cancelAnimationFrame(raf); return api; }, resize,
      stats() { return { fps: R(fps), ms: +cost.toFixed(2), w: W, h: H, scale: S, px: P.u, mood: cat.mood, muc: st.muc, actors: actors.length, drops: drops.length, lop: { ly: [P.gx, P.gt, P.g], meo: [cat.x, P.cat], phin: P.gt - 41, free: [P.x0, P.y0, P.x1, P.y1], line: R(P.g - 6 - fill(st.nguong)), bulb: [P.bx, P.by], top: P.top } }; },
      dispose() { disposed = true; api.pause(); canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointerup', pu); canvas.removeEventListener('pointercancel', pc); for (const k in ev) delete ev[k]; },
      _step(s, n) { for (let i = 0; i < (n || 1); i++) step(s); draw(); return api; }, _spawn(a) { actors.push(Object.assign({ kind: 'xe', dir: 1, x: 100, y: P.kerb + 31, v: 40, c: 0, a: 0 }, a)); return api; }, _t: () => t
    };
    resize(); night = nightness(st.gio); return api;
  } };
})(typeof window !== 'undefined' ? window : globalThis);
