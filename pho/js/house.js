/* Pho.House – procedurally built Hanoi tube houses.
 * One shared texture atlas (materials, interiors, people, plants) is painted once; every house is merged geometry with
 * vertex colours + vertex glow, and owns a single small canvas for its lettering (signs, number plate).
 * Draw calls per house: solid, cut-out, signs, light = 4 (8 while a floor is being dropped). */
(function () {
  'use strict';
  const Pho = window.Pho = window.Pho || {};
  const DIM = Pho.DIM, TYPES = Pho.TYPES;
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- colour helpers (all in sRGB 0..1)
  const hexCache = Object.create(null);
  function hx(c) {
    if (typeof c !== 'string') return c;
    let v = hexCache[c];
    if (!v) { const n = parseInt(c.slice(1), 16); v = hexCache[c] = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
    return v;
  }
  const mix = (a, b, t) => { a = hx(a); b = hx(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const mul = (a, k) => { a = hx(a); return [Math.min(1, a[0] * k), Math.min(1, a[1] * k), Math.min(1, a[2] * k)]; };
  const css = (a, al) => { a = hx(a); return 'rgba(' + Math.round(a[0] * 255) + ',' + Math.round(a[1] * 255) + ',' + Math.round(a[2] * 255) + ',' + (al === undefined ? 1 : al) + ')'; };
  const desat = (a, t) => { a = hx(a); const l = a[0] * .3 + a[1] * .59 + a[2] * .11; return mix(a, [l, l, l], t); };
  const WHITE = [1, 1, 1], BLACK = [0, 0, 0];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---------------------------------------------------------------- canvas painting helpers
  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function RR(g, x, y, w, h, r, c) { g.fillStyle = c; g.beginPath(); rr(g, x, y, w, h, r); g.fill(); }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function C(g, x, y, r, c, ry) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, TAU); g.fill(); }
  function L(g, pts, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); }
  function PL(g, pts, c) { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
  function T(g, s, x, y, px, c, font, al) { g.fillStyle = c; g.font = (font || "700 $px 'Barlow Condensed',sans-serif").replace('$px', px + 'px'); g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function VG(g, x, y, w, h, stops) { const l = g.createLinearGradient(0, y, 0, y + h); stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s)); R(g, x, y, w, h, l); }
  function RG(g, x, y, r, c0, c1) { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, c0); l.addColorStop(1, c1); R(g, x - r, y - r, r * 2, r * 2, l); }
  function blotches(g, rnd, w, h, n, r0, r1, col, a) {
    for (let i = 0; i < n; i++) { const r = r0 + rnd() * (r1 - r0), x = rnd() * w, y = rnd() * h; RG(g, x, y, r, css(col, a * (.4 + rnd() * .6)), css(col, 0)); }
  }
  function speckle(g, rnd, w, h, n, a) { for (let i = 0; i < n; i++) { const d = rnd() < .5; g.fillStyle = 'rgba(' + (d ? '40,30,20,' : '255,255,250,') + (a * rnd()) + ')'; const s = 1 + rnd() * 2; g.fillRect(rnd() * w, rnd() * h, s, s); } }

  // ---------------------------------------------------------------- little people, drawn with fat rounded strokes
  // (x,y) = point on the floor, s = pixels per metre, face = 1 looks right / -1 looks left / 0 to the viewer
  function man(g, x, y, s, o) {
    o = o || {}; const f = o.face === undefined ? 1 : o.face, k = f || 1, top = o.top || '#c8553d', bot = o.bot || '#2e3b52', skin = o.skin || '#e9b48a', hair = o.hair || '#241a17';
    const pose = o.pose || 'stand', lw = .15 * s; let hy, hipx = x;
    const dark = css(mul(top, .78));
    if (pose === 'stand') { hy = y - .84 * s; L(g, [x - .07 * s, hy, x - .09 * s, y - .04 * s], lw, bot); L(g, [x + .07 * s, hy, x + .1 * s, y - .04 * s], lw, bot); C(g, x - .08 * s, y - .02 * s, .09 * s, '#2a2320', .04 * s); C(g, x + .12 * s, y - .02 * s, .09 * s, '#2a2320', .04 * s); }
    else if (pose === 'sit') { const sh = (o.seat || .42) * s; hy = y - sh - .06 * s; const kx = x + k * .36 * s; L(g, [x, hy, kx, hy + .02 * s, kx + k * .02 * s, y - .05 * s], lw, bot); C(g, kx + k * .06 * s, y - .02 * s, .09 * s, '#2a2320', .04 * s); }
    else { hy = y - .12 * s; L(g, [x - .26 * s, y - .07 * s, x + .26 * s, y - .07 * s], lw * 1.1, bot); }
    const lean = (o.lean || 0) * s * k, shx = hipx + lean, shy = hy - .46 * s;
    L(g, [hipx, hy - .02 * s, shx, shy + .1 * s], .3 * s, top); if (!f) L(g, [shx - .06 * s, shy + .08 * s, shx + .06 * s, shy + .08 * s], .24 * s, top);
    L(g, [hipx - k * .1 * s, hy - .04 * s, shx - k * .1 * s, shy + .1 * s], .07 * s, dark);
    if (o.dress) PL(g, [x - .15 * s, hy - .1 * s, x + .15 * s, hy - .1 * s, x + .26 * s, y - .3 * s, x - .26 * s, y - .3 * s], top);
    const a = o.arm || 'down', al = .1 * s, ax = shx, ay = shy + .08 * s; let hx2, hy2;
    if (a === 'down') { hx2 = ax + k * .1 * s; hy2 = ay + .5 * s; L(g, [ax, ay, ax + k * .02 * s, ay + .25 * s, hx2, hy2], al, dark); }
    else if (a === 'fwd') { hx2 = ax + k * .44 * s; hy2 = ay + .16 * s; L(g, [ax, ay, ax + k * .16 * s, ay + .25 * s, hx2, hy2], al, dark); }
    else if (a === 'eat') { hx2 = ax + k * .26 * s; hy2 = ay - .06 * s; L(g, [ax, ay, ax + k * .24 * s, ay + .2 * s, hx2, hy2], al, dark); }
    else if (a === 'cheer') { hx2 = ax + k * .42 * s; hy2 = ay - .22 * s; L(g, [ax, ay, ax + k * .22 * s, ay + .06 * s, hx2, hy2], al, dark); }
    else if (a === 'up') { hx2 = ax + .34 * s; hy2 = ay - .5 * s; L(g, [ax + .1 * s, ay, ax + .3 * s, ay - .16 * s, hx2, hy2], al, dark); L(g, [ax - .1 * s, ay, ax - .3 * s, ay - .16 * s, ax - .34 * s, hy2], al, dark); C(g, ax - .34 * s, hy2, .055 * s, skin); }
    C(g, hx2, hy2, .058 * s, skin);
    const hdx = shx + lean * .25 + k * .015 * s * (f ? 1 : 0), hdy = shy - .15 * s, r = .135 * s;
    L(g, [shx, shy + .02 * s, hdx, hdy], .09 * s, css(mul(skin, .85)));
    C(g, hdx, hdy, r, skin, r * 1.08);
    g.fillStyle = hair; g.beginPath();
    if (f) { g.ellipse(hdx - k * r * .12, hdy - r * .18, r * 1.06, r * 1.02, 0, Math.PI * (k > 0 ? .75 : 1.0), Math.PI * (k > 0 ? 2.0 : 2.25)); g.fill(); if (o.long) RR(g, hdx - k * r * 1.1 - r * .35, hdy - r * .5, r * .95, r * 2.3, r * .4, hair); C(g, hdx - k * r * 1.15, hdy + r * .1, o.bun ? r * .45 : 0.01, hair); }
    else { g.ellipse(hdx, hdy - r * .2, r * 1.08, r, 0, Math.PI, TAU); g.fill(); if (o.long) { RR(g, hdx - r * 1.12, hdy - r * .3, r * .4, r * 1.9, r * .2, hair); RR(g, hdx + r * .72, hdy - r * .3, r * .4, r * 1.9, r * .2, hair); } if (o.back) C(g, hdx, hdy, r * 1.05, hair); }
    if (f && !o.noface) { C(g, hdx + k * r * .5, hdy + r * .02, r * .1, '#2a1a16'); C(g, hdx + k * r * .42, hdy + r * .38, r * .18, 'rgba(226,104,84,.45)'); }
    if (!f && !o.back) { C(g, hdx - r * .38, hdy + r * .1, r * .1, '#2a1a16'); C(g, hdx + r * .38, hdy + r * .1, r * .1, '#2a1a16'); g.strokeStyle = '#8c3b2c'; g.lineWidth = r * .1; g.beginPath(); g.arc(hdx, hdy + r * .32, r * .26, .3, Math.PI - .3); g.stroke(); }
    if (o.hat === 'non') { PL(g, [hdx - r * 2, hdy - r * .25, hdx, hdy - r * 1.9, hdx + r * 2, hdy - r * .25], '#ecd9a0'); PL(g, [hdx, hdy - r * 1.9, hdx + r * 2, hdy - r * .25, hdx + r * .3, hdy - r * .25], '#c9ad6c'); }
    if (o.hat === 'chef') { RR(g, hdx - r, hdy - r * 1.9, r * 2, r * 1.2, r * .5, '#f7f2e6'); }
    if (o.hat === 'cap') { R(g, hdx - r, hdy - r * 1.05, r * 2, r * .55, '#2b5fa8'); R(g, hdx + (k > 0 ? 0 : -r * 1.7), hdy - r * .6, r * 1.7, r * .2, '#1f467e'); }
    return { hx: hx2, hy: hy2, headx: hdx, heady: hdy, r: r, shy: shy };
  }
  function stool(g, x, y, s, c) { const h = .3 * s, w = .28 * s; R(g, x - w / 2, y - h, w, h * .28, c); PL(g, [x - w * .46, y - h * .72, x - w * .28, y - h * .72, x - w * .42, y, x - w * .6, y], css(mul(c, .8))); PL(g, [x + w * .46, y - h * .72, x + w * .28, y - h * .72, x + w * .42, y, x + w * .6, y], css(mul(c, .8))); R(g, x - w * .42, y - h * .5, w * .84, h * .1, css(mul(c, .7))); }
  function lampShade(g, x, y, s, c) { L(g, [x, 0, x, y], 2, '#1b1512'); PL(g, [x - s * .3, y + s * .5, x + s * .3, y + s * .5, x + s * .12, y, x - s * .12, y], c); C(g, x, y + s * .5, s * .16, '#fffbe6'); RG(g, x, y + s * .6, s * 2, 'rgba(255,232,170,.5)', 'rgba(255,232,170,0)'); }
  function frame(g, x, y, w, h, c, inner) { R(g, x, y, w, h, c); R(g, x + 3, y + 3, w - 6, h - 6, inner); }
  function bottles(g, rnd, x, y, w, pal) { for (let i = x; i < x + w - 5;) { const bw = 5 + rnd() * 5, bh = 14 + rnd() * 14; RR(g, i, y - bh, bw, bh, 2, pal[rnd() * pal.length | 0]); R(g, i + 1, y - bh * .6, bw - 2, bh * .25, 'rgba(255,255,255,.45)'); i += bw + 1.5; } }
  function books(g, rnd, x, y, w, h, pal) { for (let i = x; i < x + w - 4;) { const bw = 4 + rnd() * 6, bh = h * (.7 + rnd() * .28); if (rnd() < .06) { i += 8; continue; } R(g, i, y - bh, bw, bh, pal[rnd() * pal.length | 0]); R(g, i + 1, y - bh * .8, bw - 2, 2, 'rgba(255,255,255,.5)'); i += bw + .8; } }
  function monitor(g, x, y, w, h, scr, kind) {
    R(g, x + w * .42, y + h, w * .16, h * .22, '#20242a'); R(g, x + w * .25, y + h * 1.2, w * .5, 3, '#20242a'); RR(g, x - 3, y - 3, w + 6, h + 6, 3, '#15181d'); R(g, x, y, w, h, scr);
    if (kind === 'code') for (let i = 0; i < h / 6 - 1; i++) R(g, x + 4 + (i * 7 % 3) * 5, y + 4 + i * 6, w * (.25 + (i * 37 % 50) / 100), 2.4, ['#7dffe9', '#ffd36b', '#b7f7ff', '#ff8fb0'][i % 4]);
    if (kind === 'chart') { for (let i = 0; i < 5; i++) R(g, x + 5 + i * (w - 10) / 5, y + h - 5 - (i * 13 % 9 + 4) * h / 18, (w - 10) / 5 - 2, (i * 13 % 9 + 4) * h / 18, i === 3 ? '#ff9b45' : '#3d8bd4'); }
  }

  // ---------------------------------------------------------------- the interiors: back wall (384x256) and foreground cut-out (384x208)
  const ROOM = {
    an: { wall: '#e8c98c', floor: '#c98f62' }, caphe: { wall: '#7d5333', floor: '#6b4128' }, tap: { wall: '#9ccfb9', floor: '#4c6a62' }, hoc: { wall: '#e9d6a2', floor: '#a97b4c' },
    lam: { wall: '#c8d6df', floor: '#8b98a3' }, yeu: { wall: '#d98a8a', floor: '#8d4a4a' }, giadinh: { wall: '#e8c27a', floor: '#a4633a' }, khoe: { wall: '#bfdccb', floor: '#a9c4b3' },
    choi: { wall: '#4a2b73', floor: '#33204f' }, tao: { wall: '#27505a', floor: '#2b3b40' }, nghi: { wall: '#565892', floor: '#4a3f63' }, di: { wall: '#b5d9e6', floor: '#8a9ba3' },
    mua: { wall: '#f0c3d8', floor: '#c99ab0' }, ban: { wall: '#efb765', floor: '#a8653e' }, viecnha: { wall: '#d9dcc0', floor: '#a7a58c' }, khac: { wall: '#d9c493', floor: '#96724c' },
  };
  function wallBase(g, t, w, h) { const c = ROOM[t].wall; VG(g, 0, 0, w, h, [css(mul(c, .8)), css(mul(c, 1.06)), css(mul(c, .74))]); RG(g, w / 2, h * .28, w * .55, css(mix(c, WHITE, .6), .55), css(c, 0)); R(g, 0, h - 7, w, 7, css(mul(c, .45))); }
  const BACK = {
    an(g, w, h, r) {
      for (let y = 120; y < h - 7; y += 17) for (let x = 0; x < w; x += 17) R(g, x, y, 16, 16, (x / 17 + y / 17) % 5 < .3 ? '#9fc4c6' : '#dcdcc8'); R(g, 0, 114, w, 7, '#3f8a9c');
      RR(g, 112, 18, 168, 84, 3, '#a81f16'); T(g, 'PHỞ · BÚN · MIẾN', 196, 34, 21, '#ffe45c'); ['Tái chín    45', 'Đặc biệt    60', 'Trà đá      3'].forEach((s, i) => T(g, s, 196, 54 + i * 16, 14, '#fff6df'));
      C(g, 58, 56, 27, '#dfe7e4'); C(g, 58, 56, 23, '#5c8790'); for (let i = 0; i < 4; i++) { g.save(); g.translate(58, 56); g.rotate(i * TAU / 4 + .4); C(g, 11, 0, 11, '#bfe0e2', 6); g.restore(); } C(g, 58, 56, 5, '#e8efe9');
      frame(g, 312, 22, 40, 56, '#7a2e1d', '#fff4dc'); T(g, '28', 332, 52, 26, '#c8281e'); R(g, 316, 27, 32, 8, '#c8281e');
      R(g, 300, 116, 62, 134, '#d9e6e6'); R(g, 305, 122, 52, 86, '#7fb7c4'); for (let i = 0; i < 4; i++) bottles(g, r, 307, 142 + i * 20, 48, ['#d3452f', '#e9a13b', '#3a8b4f', '#f2f0dc']);
      R(g, 20, 150, 74, 5, '#8a5a33'); bottles(g, r, 24, 150, 66, ['#b5371f', '#d98e2b', '#6b3a22', '#e9e0c4']);
    },
    caphe(g, w, h, r) {
      for (let x = 0; x < w; x += 32) { R(g, x, 0, 2, h, 'rgba(30,15,5,.35)'); } R(g, 0, 150, w, 100, 'rgba(40,20,8,.35)');
      RR(g, 24, 28, 118, 92, 2, '#8a5a33'); R(g, 29, 33, 108, 82, '#23302a'); T(g, 'Cà phê trứng', 83, 50, 24, '#fff3d2', "400 $px Pattaya,cursive"); ['Nâu đá · 30', 'Bạc xỉu · 35', 'Đen nóng · 25'].forEach((s, i) => T(g, s, 83, 72 + i * 15, 14, '#f1d7a0'));
      [44, 82, 120].forEach(y => { R(g, 176, y, 180, 5, '#3a2415'); bottles(g, r, 180, y, 172, ['#c98a4b', '#e8d2a0', '#6b3a22', '#9db28a', '#d9b25e']); });
      frame(g, 40, 140, 36, 44, '#d9b25e', '#8fae9b'); frame(g, 88, 132, 48, 36, '#2b1a10', '#d98c5a'); C(g, 112, 150, 9, '#f6e2a8');
      [70, 200, 316].forEach((x, i) => lampShade(g, x, 6 + i % 2 * 8, 26, '#d08a2e'));
      R(g, 176, 176, 180, 74, '#4a2c18'); R(g, 172, 168, 188, 9, '#a86f3c'); RR(g, 290, 130, 46, 38, 4, '#c9ced0'); R(g, 296, 137, 34, 10, '#4b4f52'); C(g, 302, 157, 4, '#d33'); 
    },
    tap(g, w, h, r) {
      R(g, 16, 26, 210, 150, '#5f8b86'); VG(g, 20, 30, 202, 142, ['#d6f3ea', '#9fc9c0']); g.save(); g.globalAlpha = .35; PL(g, [50, 30, 96, 30, 60, 172, 20, 172, 20, 120], '#fff'); PL(g, [150, 30, 166, 30, 126, 172, 110, 172], '#fff'); g.restore();
      R(g, 121, 26, 4, 150, '#5f8b86'); R(g, 20, 206, 206, 6, '#2b3b3b'); for (let i = 0; i < 7; i++) { const x = 34 + i * 28, rr2 = 11 - i * .8; C(g, x - 8, 200 - 2, rr2, ['#d6483b', '#2f3f42', '#e6a92e'][i % 3]); C(g, x + 8, 198, rr2, ['#d6483b', '#2f3f42', '#e6a92e'][i % 3]); R(g, x - 8, 196, 16, 4, '#dfe5e4'); }
      L(g, [286, 0, 286, 34], 3, '#333'); RR(g, 266, 34, 40, 112, 12, '#c93a2c'); R(g, 266, 62, 40, 8, '#f3e8d0'); R(g, 266, 120, 40, 5, '#7e1f18');
      frame(g, 322, 40, 50, 70, '#17403a', '#f2d64b'); T(g, 'CỐ', 347, 62, 25, '#c8281e'); T(g, 'LÊN', 347, 88, 25, '#c8281e');
      L(g, [338, 240, 326, 160], 5, '#8f5c2f'); C(g, 324, 146, 18, '#e6a92e', 22); C(g, 324, 146, 14, '#f8f3df', 18);
    },
    hoc(g, w, h, r) {
      R(g, 14, 12, 250, 232, '#7a4e2a'); for (let j = 0; j < 5; j++) { R(g, 19, 18 + j * 45, 118, 39, '#4a2d18'); R(g, 141, 18 + j * 45, 118, 39, '#4a2d18'); books(g, r, 21, 57 + j * 45, 114, 38, ['#c8553d', '#e0b04a', '#2f6d8f', '#4a8a5a', '#efe2c4', '#8c4a7a', '#d98046']); books(g, r, 143, 57 + j * 45, 114, 38, ['#c8553d', '#e0b04a', '#2f6d8f', '#4a8a5a', '#efe2c4', '#35466e']); }
      frame(g, 284, 24, 82, 60, '#4a2d18', '#aed6e2'); C(g, 318, 54, 14, '#5aa06a', 18); C(g, 340, 50, 10, '#e5cf8a', 16); C(g, 304, 44, 8, '#d98a5a');
      T(g, '“Mỗi ngày', 325, 108, 20, '#7a4422', "400 $px Pattaya,cursive"); T(g, 'một trang”', 325, 128, 20, '#7a4422', "400 $px Pattaya,cursive");
      C(g, 340, 182, 24, '#3f86ad'); C(g, 333, 176, 10, '#7dbb6a', 8); C(g, 349, 190, 8, '#7dbb6a', 6); g.strokeStyle = '#c99c48'; g.lineWidth = 3; g.beginPath(); g.arc(340, 182, 28, -.9, 2.1); g.stroke(); R(g, 326, 208, 30, 5, '#8a5a2e'); R(g, 290, 213, 82, 6, '#7a4e2a');
    },
    lam(g, w, h, r) {
      for (let i = 0; i < 3; i++) { const x = 18 + i * 92; R(g, x, 26, 84, 110, '#6d8494'); VG(g, x + 4, 30, 76, 102, ['#33557a', '#7fa9c9']); for (let y = 0; y < 14; y++) R(g, x + 4, 32 + y * (4 + i * 1.7), 76, 2.4, '#e4edf2'); }
      frame(g, 304, 32, 66, 88, '#8b9aa5', '#f7fafb'); L(g, [312, 104, 326, 84, 338, 92, 360, 56], 3, '#d0402f'); L(g, [312, 48, 344, 48], 3, '#3d8bd4'); L(g, [312, 58, 332, 58], 3, '#3d8bd4'); R(g, 344, 74, 14, 14, '#ffe45c'); 
      C(g, 337, 14, 11, '#fff'); L(g, [337, 14, 337, 7], 2, '#222'); L(g, [337, 14, 342, 16], 2, '#222');
      R(g, 60, 5, 100, 6, '#ffffff'); R(g, 200, 5, 100, 6, '#ffffff'); R(g, 20, 176, 90, 72, '#a9b7c0'); for (let i = 0; i < 3; i++) { R(g, 24, 181 + i * 22, 82, 19, '#c9d5db'); R(g, 58, 188 + i * 22, 14, 3, '#5b6972'); }
      C(g, 330, 180, 24, '#4c8f55', 30); C(g, 318, 168, 14, '#66ab66', 22); C(g, 346, 170, 13, '#5da05f', 24); R(g, 318, 204, 26, 34, '#e9e4d8');
    },
    yeu(g, w, h, r) {
      VG(g, 0, 0, w, h, ['#8d3b4c', '#d98585', '#934a50']); for (let i = 0; i < 3; i++) { const y0 = 24 + i * 6; g.strokeStyle = '#4a1f28'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, y0); g.quadraticCurveTo(w * (.3 + i * .2), y0 + 62, w, y0 + i * 9); g.stroke(); }
      for (let i = 0; i < 26; i++) { const x = 8 + i * 14.6, u = x / w, y = 26 + 4 * u * (1 - u) * 34 + (i % 3) * 9; C(g, x, y, 3.2, '#fff2c0'); RG(g, x, y, 12, 'rgba(255,220,140,.55)', 'rgba(255,220,140,0)'); }
      frame(g, 150, 88, 84, 58, '#e8c69a', '#f8e6dd'); heart(g, 192, 118, 15, '#d23c5c'); frame(g, 40, 92, 50, 62, '#5d2733', '#f0c1a8'); C(g, 58, 118, 8, '#5d2733'); C(g, 73, 120, 8, '#7f3b2c'); PL(g, [44, 151, 52, 130, 66, 134, 80, 132, 86, 151], '#a54a55');
      R(g, 276, 150, 90, 6, '#5d2733'); C(g, 320, 128, 22, '#d23c5c', 15); C(g, 306, 122, 9, '#ff7f93'); C(g, 330, 118, 10, '#ff9aa8'); R(g, 311, 136, 18, 15, '#f3e3d2'); 
      PL(g, [0, 0, 34, 0, 20, 130, 26, 250, 0, 250], '#6f2437'); PL(g, [w, 0, w - 34, 0, w - 20, 130, w - 26, 250, w, 250], '#6f2437');
    },
    giadinh(g, w, h, r) {
      RG(g, 194, 58, 120, 'rgba(255,120,50,.55)', 'rgba(255,120,50,0)'); R(g, 118, 92, 152, 9, '#6b2413'); R(g, 126, 101, 136, 12, '#8d3219'); R(g, 124, 14, 140, 78, '#8f1f14'); R(g, 130, 20, 128, 72, '#b5321c'); C(g, 194, 48, 24, '#e6a92e'); C(g, 194, 48, 19, '#b5321c'); T(g, 'PHÚC', 194, 49, 18, '#ffe07a');
      [146, 242].forEach(x => { R(g, x - 3, 70, 6, 22, '#c9942e'); C(g, x, 64, 8, '#ff3b1f', 10); C(g, x, 64, 4, '#ffe6a0', 6); RG(g, x, 64, 26, 'rgba(255,90,40,.6)', 'rgba(255,90,40,0)'); }); RR(g, 182, 78, 24, 14, 4, '#e9e4dc'); [188, 194, 200].forEach(x => { L(g, [x, 78, x, 58], 1.4, '#7a3a1c'); C(g, x, 57, 1.8, '#ffdf8a'); }); C(g, 164, 85, 7, '#e0782a'); C(g, 173, 86, 6, '#e8b22e'); C(g, 220, 85, 7, '#5f9a3a');
      frame(g, 24, 34, 60, 76, '#a84028', '#fff1d2'); T(g, 'THÁNG', 54, 50, 13, '#a84028'); T(g, '12', 54, 76, 34, '#c8281e'); R(g, 34, 96, 40, 3, '#bbb');
      R(g, 286, 134, 86, 58, '#1d2126'); VG(g, 290, 138, 78, 50, ['#6db7e0', '#3a8f5a']); C(g, 318, 160, 7, '#ffd9a8'); R(g, 310, 167, 16, 20, '#d33f3f'); R(g, 276, 196, 100, 50, '#7a4420'); R(g, 280, 202, 44, 38, '#935729'); R(g, 328, 202, 44, 38, '#935729');
      R(g, 18, 156, 84, 90, '#6d3b1c'); R(g, 23, 161, 36, 80, '#8a4e26'); R(g, 62, 161, 36, 80, '#8a4e26'); C(g, 56, 200, 2.5, '#e6c06a'); C(g, 65, 200, 2.5, '#e6c06a');
    },
    khoe(g, w, h, r) {
      for (let j = 0; j < 5; j++) { const y = 46 + j * 38; R(g, 14, y, 356, 4, '#8fb5a0'); for (let x = 16; x < 366;) { const bw = 12 + r() * 16, bh = 12 + r() * 19; if (x > 150 && x < 236 && j < 3) { x = 236; continue; } R(g, x, y - bh, bw, bh, ['#ffffff', '#5cb3d9', '#f2c14e', '#e86a5c', '#6cbf84', '#c9d9e8'][r() * 6 | 0]); R(g, x + 2, y - bh * .55, bw - 4, 3, 'rgba(20,70,110,.55)'); x += bw + 2; } }
      RR(g, 152, 14, 82, 82, 8, '#0b8f4d'); R(g, 184, 26, 18, 58, '#fff'); R(g, 164, 46, 58, 18, '#fff'); R(g, 40, 3, 300, 6, '#fff');
    },
    choi(g, w, h, r) {
      VG(g, 0, 0, w, h, ['#2a1547', '#5e2f8f', '#28153f']); RR(g, 92, 36, 200, 118, 6, '#0d0a16'); const l = g.createLinearGradient(98, 42, 286, 148); l.addColorStop(0, '#ff5fa8'); l.addColorStop(.5, '#7a4bff'); l.addColorStop(1, '#25d7e6'); R(g, 98, 42, 188, 106, l);
      PL(g, [98, 148, 98, 118, 140, 90, 172, 122, 206, 96, 250, 128, 286, 108, 286, 148], '#1d1145'); C(g, 236, 68, 14, '#fff3a6'); T(g, 'Hát đi em ơi…', 192, 138, 17, '#fff06a');
      g.shadowBlur = 14; g.shadowColor = '#ff3da8'; g.strokeStyle = '#ff8fd0'; g.lineWidth = 4; g.beginPath(); g.moveTo(30, 108); g.lineTo(52, 60); g.lineTo(74, 108); g.closePath(); g.stroke(); g.shadowColor = '#24e0ff'; g.strokeStyle = '#a7f6ff'; g.beginPath(); g.arc(335, 78, 24, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(322, 65); g.lineTo(348, 91); g.moveTo(348, 65); g.lineTo(322, 91); g.stroke(); g.shadowBlur = 0;
      RR(g, 40, 176, 40, 72, 4, '#171021'); C(g, 60, 196, 11, '#3a2b55'); C(g, 60, 226, 15, '#3a2b55'); RR(g, 306, 176, 40, 72, 4, '#171021'); C(g, 326, 196, 11, '#3a2b55'); C(g, 326, 226, 15, '#3a2b55'); R(g, 110, 172, 164, 8, '#7a4bff'); C(g, 192, 14, 12, '#d9d3ee');
      for (let i = 0; i < 30; i++) C(g, r() * w, r() * h * .7, 1.8, ['#ff9ad8', '#9af0ff', '#fff3a6'][i % 3]);
    },
    tao(g, w, h, r) {
      R(g, 18, 20, 214, 116, '#8c6a42'); for (let y = 28; y < 132; y += 9) for (let x = 26; x < 228; x += 9) R(g, x, y, 2, 2, '#4f3a22');
      L(g, [48, 40, 48, 92], 6, '#d9dee0'); R(g, 36, 34, 24, 13, '#566068'); L(g, [84, 44, 84, 74], 5, '#c9ced0'); L(g, [84, 74, 84, 102], 9, '#e8662a'); C(g, 122, 62, 17, '#dfe5e6'); C(g, 122, 62, 6, '#8c6a42'); L(g, [152, 42, 168, 70, 184, 42], 5, '#c9ced0'); L(g, [160, 100, 168, 70, 176, 100], 7, '#d33f3f'); R(g, 200, 40, 14, 62, '#f2c14e'); for (let i = 0; i < 7; i++) R(g, 200, 44 + i * 8, 6, 1.6, '#222');
      R(g, 256, 26, 110, 74, '#0b161a'); VG(g, 260, 30, 102, 66, ['#0f3b46', '#11606a']); g.strokeStyle = '#6cf3e0'; g.lineWidth = 2; g.strokeRect(286, 44, 34, 34); g.strokeRect(300, 54, 34, 34); L(g, [286, 44, 300, 54], 2, '#6cf3e0'); L(g, [320, 44, 334, 54], 2, '#6cf3e0'); L(g, [320, 78, 334, 88], 2, '#6cf3e0'); L(g, [286, 78, 300, 88], 2, '#6cf3e0');
      [150, 192].forEach(y => { R(g, 18, y + 20, 350, 5, '#18313a'); for (let x = 22; x < 356; x += 34) { RR(g, x, y - 4 + r() * 5, 28, 23, 2, ['#e8662a', '#2f8f8a', '#e6c04a', '#4a6f8a', '#a8b5b8'][r() * 5 | 0]); R(g, x + 7, y + 6, 14, 5, '#f7f2e2'); } });
      R(g, 90, 6, 200, 5, '#d9fffa');
    },
    nghi(g, w, h, r) {
      VG(g, 0, 0, w, h, ['#34355f', '#5f61a0', '#3b3764']); R(g, 104, 22, 128, 118, '#d8d2ea'); VG(g, 110, 28, 116, 106, ['#131a45', '#3f4f91']); C(g, 190, 60, 16, '#fff6cf'); C(g, 183, 56, 14, '#1c2553'); for (let i = 0; i < 16; i++) C(g, 114 + r() * 108, 32 + r() * 70, 1.2, '#fff'); R(g, 166, 28, 4, 106, '#d8d2ea');
      PL(g, [84, 14, 132, 14, 116, 80, 122, 156, 84, 156], '#8783c4'); PL(g, [252, 14, 204, 14, 220, 80, 214, 156, 252, 156], '#8783c4'); R(g, 78, 10, 180, 6, '#2a2748');
      R(g, 300, 176, 60, 72, '#4a3350'); R(g, 326, 150, 6, 28, '#d9b25e'); PL(g, [308, 152, 350, 152, 342, 122, 316, 122], '#ffcf8a'); RG(g, 329, 146, 70, 'rgba(255,196,120,.65)', 'rgba(255,196,120,0)'); frame(g, 24, 46, 44, 56, '#2a2748', '#9a94cf'); PL(g, [28, 98, 44, 70, 64, 98], '#6a66a8'); RR(g, 304, 166, 14, 10, 2, '#e9e4dc'); 
    },
    di(g, w, h, r) {
      RR(g, 18, 22, 196, 112, 3, '#f1ead2'); PL(g, [44, 34, 84, 40, 96, 64, 80, 90, 104, 122, 60, 126, 40, 96, 34, 60], '#9cc78f'); PL(g, [120, 36, 176, 40, 196, 80, 160, 118, 128, 100, 112, 66], '#e8c176'); g.setLineDash([5, 4]); g.strokeStyle = '#d0402f'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(62, 60); g.quadraticCurveTo(110, 20, 160, 84); g.stroke(); g.setLineDash([]); C(g, 62, 60, 5, '#d0402f'); C(g, 160, 84, 5, '#d0402f');
      [['HÀ NỘI', '#0c6fae', 10], ['ĐÀ NẴNG', '#e8872a', 1], ['PARIS', '#3f8a5a', 4]].forEach((a, i) => { const x = 250 + i * 48; C(g, x, 40, 18, '#fff'); g.strokeStyle = a[1]; g.lineWidth = 3; g.beginPath(); g.arc(x, 40, 18, 0, TAU); g.stroke(); L(g, [x, 40, x + 9 * Math.cos(a[2]), 40 + 9 * Math.sin(a[2])], 2.4, '#222'); L(g, [x, 40, x, 27], 1.8, '#222'); T(g, a[0], x, 68, 12, '#1d3c50'); });
      [['SA PA', '#2f8f6a', '#bfe6d4'], ['HỘI AN', '#d9872a', '#ffe0a0'], ['ĐÀ LẠT', '#a0508a', '#f6cfe2']].forEach((a, i) => { const x = 234 + i * 48; R(g, x, 84, 42, 58, '#fff'); R(g, x + 3, 87, 36, 40, a[2]); PL(g, [x + 3, 127, x + 15, 100, x + 24, 114, x + 32, 104, x + 39, 127], a[1]); T(g, a[0], x + 21, 135, 12, '#1d3c50'); });
      R(g, 60, 4, 260, 5, '#fff'); R(g, 20, 176, 130, 72, '#5f7f90'); for (let i = 0; i < 3; i++) RR(g, 28 + i * 40, 150 + i % 2 * 6, 34, 28, 4, ['#d0503a', '#2f7f6a', '#e8b23a'][i]);
    },
    mua(g, w, h, r) {
      RG(g, 90, 0, 120, 'rgba(255,255,255,.6)', 'rgba(255,255,255,0)'); RG(g, 290, 0, 120, 'rgba(255,255,255,.6)', 'rgba(255,255,255,0)');
      R(g, 18, 52, 170, 4, '#8a5a78'); for (let i = 0; i < 9; i++) { const x = 26 + i * 18, c = ['#d11f7a', '#f2c14e', '#3f8fb5', '#ffffff', '#6bb38a', '#e8662a', '#7a4b9a', '#f5b5c8', '#2f3f5e'][i]; L(g, [x + 7, 54, x + 7, 60], 1.5, '#333'); PL(g, [x, 66, x + 7, 60, x + 15, 66, x + 17, 112 + i % 3 * 12, x - 2, 112 + i % 3 * 12], c); }
      [70, 118, 166].forEach((y, j) => { R(g, 216, y, 150, 5, '#a86f92'); for (let i = 0; i < 4; i++) { const x = 224 + i * 36, c = ['#c22f58', '#e6a92e', '#35586b', '#f3e3d2', '#5fa07a'][(i + j * 2) % 5]; if (j < 2) { RR(g, x, y - 23, 26, 23, 3, c); g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); g.arc(x + 13, y - 23, 7, Math.PI, TAU); g.stroke(); } else { C(g, x + 13, y - 5, 13, c, 6); R(g, x + 4, y - 8, 3, 8, c); } } });
      T(g, 'SALE 50%', 102, 28, 27, '#d11f7a', "800 $px Phudu,sans-serif"); R(g, 30, 190, 140, 56, '#c77f9f'); R(g, 26, 184, 148, 8, '#fff');
    },
    ban(g, w, h, r) {
      R(g, 0, 150, w, 100, '#5f9a86'); R(g, 0, 146, w, 5, '#3a6a5a'); RR(g, 98, 20, 190, 56, 3, '#e8a21e'); RR(g, 103, 25, 180, 46, 2, '#fff2c4'); T(g, 'BIA HƠI', 193, 40, 27, '#c8281e', "800 $px Phudu,sans-serif"); T(g, 'mát lạnh · lạc rang · nem chua', 193, 61, 13, '#7a3a1c');
      C(g, 52, 60, 28, '#e3ddcb'); C(g, 52, 60, 24, '#6d8f88'); for (let i = 0; i < 3; i++) { g.save(); g.translate(52, 60); g.rotate(i * TAU / 3); C(g, 12, 0, 12, '#d9ebe4', 7); g.restore(); } C(g, 52, 60, 5, '#c8281e');
      [320, 352].forEach(x => { L(g, [x, 0, x, 24], 1.5, '#222'); C(g, x, 32, 8, '#fff3c0'); RG(g, x, 32, 30, 'rgba(255,226,150,.7)', 'rgba(255,226,150,0)'); });
      [30, 76].forEach(x => { RR(g, x, 176, 40, 70, 6, '#b9c2c4'); R(g, x, 194, 40, 5, '#87959a'); R(g, x, 224, 40, 5, '#87959a'); R(g, x + 5, 178, 5, 64, 'rgba(255,255,255,.6)'); }); for (let j = 0; j < 3; j++) { R(g, 286, 176 + j * 24, 76, 21, ['#d0402f', '#e8a21e', '#2f7f9a'][j]); for (let i = 0; i < 5; i++) R(g, 291 + i * 14, 180 + j * 24, 9, 9, 'rgba(0,0,0,.28)'); }
      frame(g, 300, 72, 64, 48, '#6b3a1c', '#8cc0a8'); T(g, 'CẤM THƠ', 332, 96, 16, '#fff6df');
    },
    viecnha(g, w, h, r) {
      for (let y = 100; y < h - 7; y += 20) for (let x = 0; x < w; x += 20) R(g, x, y, 19, 19, '#eef1e2'); R(g, 0, 94, w, 7, '#5a8f8a');
      RR(g, 26, 146, 84, 102, 5, '#f7f8f4'); C(g, 68, 204, 29, '#a9b5b8'); C(g, 68, 204, 23, '#3d5f73'); C(g, 62, 210, 12, '#e6a0a8'); C(g, 77, 203, 8, '#e8d27a'); R(g, 33, 153, 30, 12, '#cfd8d8'); C(g, 96, 159, 5, '#d0402f');
      R(g, 130, 56, 160, 5, '#7a5a3a'); bottles(g, r, 136, 56, 150, ['#3f8fd0', '#e8662a', '#fff', '#5fb06a', '#e86a9a']); L(g, [320, 40, 320, 200], 5, '#c99a5a'); PL(g, [300, 200, 340, 200, 348, 246, 292, 246], '#d9b23e'); for (let i = 0; i < 8; i++) L(g, [302 + i * 5, 202, 296 + i * 7, 244], 1.4, '#96701f'); L(g, [356, 44, 356, 210], 4, '#3f8fd0'); C(g, 356, 226, 14, '#e6efe8', 20);
      R(g, 130, 170, 140, 78, '#a8b0a0'); R(g, 126, 162, 148, 9, '#e9ebe2'); RR(g, 176, 130, 6, 32, 3, '#aab5b8'); L(g, [179, 132, 198, 132, 198, 142], 5, '#aab5b8'); [142, 156].forEach(x => C(g, x, 154, 9, '#fff', 9));
    },
    khac(g, w, h, r) {
      frame(g, 30, 28, 78, 56, '#6b4524', '#bcd9d2'); PL(g, [33, 81, 58, 48, 76, 66, 90, 54, 105, 81], '#4f8a72'); C(g, 86, 44, 6, '#f7e6a0'); frame(g, 124, 40, 40, 48, '#3a2a1e', '#e8a86a'); C(g, 144, 60, 9, '#3a2a1e'); R(g, 134, 69, 20, 16, '#3a2a1e');
      C(g, 206, 48, 21, '#6b4524'); C(g, 206, 48, 17, '#fff8e4'); L(g, [206, 48, 206, 36], 2.4, '#222'); L(g, [206, 48, 215, 52], 2.4, '#222'); R(g, 250, 40, 118, 206, '#7a4e2a'); for (let j = 0; j < 4; j++) { R(g, 255, 46 + j * 50, 108, 44, '#4a2d18'); if (j % 2) books(g, r, 258, 90 + j * 50, 60, 36, ['#c8553d', '#e0b04a', '#2f6d8f', '#4a8a5a']); else bottles(g, r, 260, 90 + j * 50, 96, ['#c98a4b', '#e8d2a0', '#7aa0a8', '#d9b25e']); }
      R(g, 30, 178, 150, 70, '#8a5a33'); R(g, 34, 184, 70, 58, '#a06c40'); R(g, 108, 184, 68, 58, '#a06c40'); RR(g, 48, 142, 62, 36, 4, '#b5533a'); C(g, 66, 160, 12, '#3a2a1e'); R(g, 84, 150, 20, 8, '#ffe9a8'); lampShade(g, 146, 108, 0.1, '#fff'); PL(g, [130, 156, 166, 156, 158, 130, 138, 130], '#ffd98a'); R(g, 146, 156, 4, 22, '#6b4524'); RG(g, 148, 146, 46, 'rgba(255,220,150,.7)', 'rgba(255,220,150,0)');
    },
  };
  function heart(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .75, y - s * 1.1, x, y - s * .35); g.bezierCurveTo(x + s * .75, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9); g.fill(); }
  function table(g, x, y, w, h, c) { R(g, x - w / 2, y - h, w, 7, c); const d = css(mul(c, .62)); R(g, x - w / 2 + 5, y - h + 7, 5, h - 7, d); R(g, x + w / 2 - 10, y - h + 7, 5, h - 7, d); }
  function bowl(g, x, y, r) { g.fillStyle = '#f6f3ea'; g.beginPath(); g.arc(x, y - r * .7, r, 0, Math.PI); g.fill(); R(g, x - r, y - r * .8, r * 2, 2, '#3a6ea5'); C(g, x, y - r * .8, r * .8, '#e0a04a', 2); }
  // foreground: floor line at the bottom edge
  const FRONT = {
    an(g, w, h, s) {
      R(g, 14, h - 84, 118, 84, '#7f8d92'); R(g, 10, h - 90, 126, 8, '#c3cdd0'); R(g, 18, h - 76, 50, 70, '#94a1a6'); R(g, 74, h - 76, 52, 70, '#94a1a6'); RR(g, 24, h - 132, 58, 44, 5, '#9aa7ab'); R(g, 30, h - 130, 7, 40, '#f5f9f9'); C(g, 53, h - 132, 31, '#e6eceb', 7); C(g, 53, h - 132, 25, '#c98a4b', 5); 
      for (let i = 0; i < 3; i++) bowl(g, 98 + i * 13, h - 90 - i % 2 * 5, 8);
      const p = man(g, 108, h, s, { face: -1, arm: 'fwd', top: '#f5f0e4', bot: '#3b4a5e', hat: 'chef' }); L(g, [p.hx, p.hy, p.hx - 18, p.hy + 16], 3, '#8f999b'); R(g, 92, h - 84, 44, 84, '#87959a'); R(g, 90, h - 90, 48, 8, '#c9d2d4');
      man(g, 216, h, s, { pose: 'sit', seat: .3, face: 1, arm: 'eat', top: '#2f7fb0', lean: .06 }); stool(g, 212, h, s, '#d6332a'); man(g, 336, h, s, { pose: 'sit', seat: .3, face: -1, arm: 'eat', top: '#e0a030', long: 1, bot: '#5b3a5e', lean: .06 }); stool(g, 340, h, s, '#2a6fd6');
      table(g, 276, h, 74, 48, '#3a86c8'); bowl(g, 258, h - 47, 10); bowl(g, 294, h - 47, 10); R(g, 272, h - 62, 6, 14, '#c8281e'); R(g, 281, h - 58, 5, 10, '#e9b13b');
    },
    caphe(g, w, h, s) {
      man(g, 84, h, s, { pose: 'sit', seat: .45, face: 1, arm: 'eat', top: '#3f7a6a', long: 1, bot: '#26313f' }); table(g, 146, h, 66, 66, '#a86f3c'); R(g, 134, h - 80, 13, 14, '#f7efe0'); R(g, 131, h - 84, 19, 4, '#bfc6c8'); R(g, 158, h - 76, 12, 10, '#7a4a28'); man(g, 208, h, s, { pose: 'sit', seat: .45, face: -1, arm: 'fwd', top: '#c8743d', bot: '#33415c' });
      R(g, 68, h - 44, 34, 5, '#6b4424'); R(g, 72, h - 40, 4, 40, '#4a2c18'); R(g, 95, h - 40, 4, 40, '#4a2c18'); R(g, 194, h - 44, 34, 5, '#6b4424'); R(g, 198, h - 40, 4, 40, '#4a2c18'); R(g, 221, h - 40, 4, 40, '#4a2c18');
      man(g, 318, h, s, { face: -1, arm: 'fwd', top: '#efe6d2', bot: '#3a2a1e', bun: 1 }); R(g, 262, h - 88, 108, 88, '#5b3720'); R(g, 256, h - 95, 120, 9, '#c08a4e'); for (let i = 0; i < 4; i++) R(g, 270 + i * 25, h - 78, 18, 70, '#6f4629'); R(g, 266, h - 112, 12, 17, '#f7efe0'); R(g, 284, h - 108, 10, 13, '#7a4a28'); C(g, 352, h - 108, 13, '#4c8f55', 15);
    },
    tap(g, w, h, s) {
      const p = man(g, 110, h, s, { face: 0, arm: 'up', top: '#e8662a', bot: '#1f2f33' }); L(g, [48, p.hy, 172, p.hy], 5, '#dfe6e6'); [52, 168].forEach(x => { RR(g, x - 6, p.hy - 24, 11, 48, 4, '#c8281e'); RR(g, x + (x < 100 ? -13 : 6), p.hy - 17, 8, 34, 3, '#1b2427'); });
      const q = man(g, 292, h - 14, s, { face: -1, arm: 'cheer', top: '#1d4e89', bot: '#ffffff', lean: .05, long: 1 }); RR(g, 238, h - 14, 104, 12, 5, '#27343a'); L(g, [246, h - 12, 236, h - 104], 7, '#3a4a50'); RR(g, 226, h - 116, 28, 16, 3, '#1b2427'); R(g, 230, h - 112, 20, 8, '#d9ff9c');
    },
    hoc(g, w, h, s) {
      man(g, 146, h, s, { pose: 'sit', seat: .45, face: 1, arm: 'fwd', top: '#c8553d', bot: '#2e3b52', lean: .1 }); R(g, 126, h - 46, 40, 6, '#7a4e2a'); R(g, 130, h - 42, 5, 42, '#5a3820'); R(g, 158, h - 42, 5, 42, '#5a3820'); R(g, 122, h - 100, 6, 58, '#7a4e2a'); 
      table(g, 234, h, 150, 70, '#a9743e'); PL(g, [188, h - 72, 212, h - 80, 236, h - 72, 212, h - 70], '#fffbe8'); L(g, [212, h - 79, 212, h - 71], 1.5, '#b8a878'); L(g, [288, h - 70, 288, h - 104, 262, h - 118], 4, '#2f5d50'); PL(g, [250, h - 122, 272, h - 124, 276, h - 104, 240, h - 102], '#2f8a6a'); RG(g, 256, h - 96, 40, 'rgba(255,240,170,.8)', 'rgba(255,240,170,0)');
      [['#c8553d', 0], ['#2f6d8f', 1], ['#e0b04a', 2], ['#4a8a5a', 3]].forEach(a => R(g, 270 + a[1] % 2 * 3, h - 78 - a[1] * 8, 34, 7, a[0])); for (let i = 0; i < 6; i++) R(g, 26 + i % 2 * 4, h - 11 - i * 11, 50, 10, ['#8c4a7a', '#e0b04a', '#2f6d8f', '#c8553d', '#efe2c4', '#4a8a5a'][i]);
    },
    lam(g, w, h, s) {
      man(g, 72, h, s, { pose: 'sit', seat: .45, face: 1, arm: 'fwd', top: '#f2f4f7', bot: '#2a3548' }); R(g, 52, h - 46, 40, 6, '#29323c'); R(g, 68, h - 42, 6, 42, '#29323c'); R(g, 46, h - 104, 6, 56, '#29323c'); table(g, 142, h, 112, 68, '#d9c6a2'); monitor(g, 134, h - 116, 48, 32, '#d9ecff', 'chart'); R(g, 98, h - 73, 24, 4, '#444');
      man(g, 250, h, s, { pose: 'sit', seat: .45, face: 1, arm: 'fwd', top: '#3d7fc0', bot: '#2a3548', long: 1 }); R(g, 230, h - 46, 40, 6, '#29323c'); R(g, 246, h - 42, 6, 42, '#29323c'); R(g, 224, h - 104, 6, 56, '#29323c'); table(g, 320, h, 112, 68, '#d9c6a2'); monitor(g, 312, h - 116, 48, 32, '#cfe8ff', 'code'); R(g, 278, h - 80, 9, 11, '#c8281e'); R(g, 292, h - 73, 16, 4, '#444');
    },
    yeu(g, w, h, s) {
      man(g, 128, h, s, { pose: 'sit', seat: .45, face: 1, arm: 'fwd', top: '#2f4a6e', bot: '#26263a', lean: .05 }); man(g, 262, h, s, { pose: 'sit', seat: .45, face: -1, arm: 'eat', top: '#d23c5c', bot: '#d23c5c', long: 1, lean: .05 });
      R(g, 108, h - 46, 40, 5, '#4a1f28'); R(g, 112, h - 42, 4, 42, '#4a1f28'); R(g, 142, h - 42, 4, 42, '#4a1f28'); R(g, 104, h - 100, 5, 58, '#4a1f28'); R(g, 242, h - 46, 40, 5, '#4a1f28'); R(g, 246, h - 42, 4, 42, '#4a1f28'); R(g, 276, h - 42, 4, 42, '#4a1f28'); R(g, 281, h - 100, 5, 58, '#4a1f28');
      PL(g, [154, h - 70, 236, h - 70, 242, h - 22, 148, h - 22], '#fff1ea'); R(g, 191, h - 24, 8, 24, '#5d2733'); R(g, 192, h - 92, 6, 22, '#fff8ea'); C(g, 195, h - 98, 4, '#ffd36b', 8); RG(g, 195, h - 97, 34, 'rgba(255,210,120,.8)', 'rgba(255,210,120,0)'); [170, 218].forEach(x => { PL(g, [x - 5, h - 88, x + 5, h - 88, x, h - 78], '#b8324e'); L(g, [x, h - 78, x, h - 71], 1.6, '#fff'); }); C(g, 208, h - 78, 5, '#d23c5c');
    },
    giadinh(g, w, h, s) {
      PL(g, [40, h - 3, 74, h - 30, 310, h - 30, 344, h - 3], '#c9a24e'); PL(g, [54, h - 6, 80, h - 26, 304, h - 26, 330, h - 6], '#d9b865'); for (let i = 0; i < 9; i++) L(g, [84 + i * 27, h - 26, 62 + i * 32, h - 6], 1.2, '#a8823a');
      man(g, 156, h - 22, s, { pose: 'low', face: 0, arm: 'eat', top: '#7d4a8a', bot: '#3a2f4a', hair: '#d9d6d0' }); man(g, 234, h - 22, s * .84, { pose: 'low', face: 0, arm: 'eat', top: '#e8662a', bot: '#2f5d8a' });
      man(g, 86, h - 6, s, { pose: 'low', face: 1, arm: 'eat', top: '#2f7f6a', bot: '#2e3b52' }); man(g, 306, h - 6, s, { pose: 'low', face: -1, arm: 'eat', top: '#d0485a', bot: '#4a3550', long: 1 });
      C(g, 196, h - 17, 66, '#b9c4c6', 13); C(g, 196, h - 19, 62, '#e3e9e8', 11); [[160, '#5f9a3a'], [184, '#c8743d'], [208, '#e0a83a'], [232, '#d0402f']].forEach((a, i) => { C(g, a[0], h - 22 + i % 2 * 5, 11, '#fff', 5); C(g, a[0], h - 23 + i % 2 * 5, 8, a[1], 3.4); }); RR(g, 336, h - 34, 34, 32, 5, '#dfe6e6'); C(g, 353, h - 34, 17, '#fff', 6);
    },
    khoe(g, w, h, s) {
      man(g, 172, h, s, { face: 0, arm: 'down', top: '#ffffff', bot: '#dfe9e4', long: 1 }); R(g, 24, h - 82, 240, 82, '#e9f3ec'); R(g, 20, h - 90, 248, 9, '#ffffff'); R(g, 32, h - 74, 224, 44, '#9fd3c0'); for (let i = 0; i < 11; i++) R(g, 38 + i * 20, h - 56 + i % 3 * 4, 15, 22 - i % 3 * 4, ['#fff', '#e86a5c', '#5cb3d9', '#f2c14e'][i % 4]); R(g, 32, h - 26, 224, 20, '#0b8f4d'); T(g, 'NHÀ THUỐC', 144, h - 15, 16, '#fff');
      R(g, 60, h - 104, 26, 15, '#fff'); R(g, 69, h - 102, 8, 11, '#0b8f4d'); R(g, 215, h - 112, 32, 20, '#25323a'); man(g, 318, h, s, { face: -1, arm: 'fwd', top: '#5c86c0', bot: '#444f63', hair: '#8d8780' });
    },
    choi(g, w, h, s) {
      const p = man(g, 78, h, s, { face: 1, arm: 'eat', top: '#ff5fa8', bot: '#1d1535', long: 1 }); C(g, p.hx + 3, p.hy - 5, 5, '#fff06a'); L(g, [p.hx, p.hy, p.hx - 1, p.hy + 9], 3.4, '#111');
      man(g, 206, h - 24, s, { pose: 'stand', face: 0, back: 1, top: '#3fb0c8', arm: 'cheer', bot: '#1d1535' }); man(g, 292, h - 24, s, { pose: 'stand', face: 0, back: 1, long: 1, top: '#e8a83a', bot: '#1d1535' }); RR(g, 148, h - 66, 200, 60, 12, '#7a2fae'); RR(g, 136, h - 52, 24, 52, 9, '#612391'); RR(g, 336, h - 52, 24, 52, 9, '#612391'); R(g, 247, h - 62, 2, 50, '#4d1a78');
    },
    tao(g, w, h, s) {
      man(g, 152, h, s, { pose: 'sit', seat: .48, face: 1, arm: 'fwd', top: '#e8b23a', bot: '#26313f', lean: .06 }); R(g, 132, h - 50, 40, 6, '#1b2a30'); R(g, 149, h - 46, 6, 46, '#1b2a30'); R(g, 126, h - 108, 6, 58, '#1b2a30'); table(g, 254, h, 170, 72, '#a9835a'); monitor(g, 214, h - 126, 58, 38, '#0c2a33', 'code'); monitor(g, 286, h - 126, 50, 38, '#103a44', 'chart'); R(g, 192, h - 77, 28, 5, '#dff');
      L(g, [52, h, 52, h - 60, 84, h - 98, 108, h - 78], 9, '#e8662a'); C(g, 52, h - 60, 8, '#33454c'); C(g, 84, h - 98, 7, '#33454c'); L(g, [108, h - 78, 116, h - 66], 4, '#c9d5d8'); R(g, 30, h - 14, 46, 14, '#33454c');
    },
    nghi(g, w, h, s) {
      R(g, 50, h - 92, 10, 92, '#4a2f3a'); R(g, 322, h - 60, 10, 60, '#4a2f3a'); R(g, 50, h - 40, 282, 20, '#6b4452'); RR(g, 58, h - 58, 268, 22, 8, '#e9e4f5'); RR(g, 64, h - 74, 62, 24, 10, '#fff'); C(g, 108, h - 74, 15, '#e9b48a', 14); g.fillStyle = '#241a17'; g.beginPath(); g.ellipse(102, h - 79, 16, 13, -.3, Math.PI * .9, Math.PI * 2); g.fill(); L(g, [110, h - 72, 116, h - 71], 1.6, '#5a2a1c');
      g.fillStyle = '#7d8fe0'; g.beginPath(); g.moveTo(120, h - 40); g.quadraticCurveTo(128, h - 92, 178, h - 84); g.quadraticCurveTo(232, h - 98, 262, h - 72); g.quadraticCurveTo(312, h - 78, 326, h - 40); g.fill(); g.strokeStyle = '#a9b6f5'; g.lineWidth = 3; g.beginPath(); g.moveTo(150, h - 44); g.quadraticCurveTo(170, h - 78, 200, h - 82); g.moveTo(230, h - 46); g.quadraticCurveTo(240, h - 70, 268, h - 70); g.stroke();
      T(g, 'z', 134, h - 104, 20, '#e6e2ff'); T(g, 'z', 146, h - 122, 25, '#e6e2ff'); T(g, 'Z', 162, h - 144, 32, '#e6e2ff'); R(g, 272, h - 6, 14, 6, '#c8553d'); R(g, 292, h - 6, 14, 6, '#c8553d'); 
    },
    di(g, w, h, s) {
      man(g, 96, h, s, { face: 1, arm: 'fwd', top: '#0c6fae', bot: '#26313f', bun: 1 }); R(g, 30, h - 84, 152, 84, '#e8eef0'); R(g, 24, h - 92, 164, 9, '#0c6fae'); T(g, 'VÉ TÀU · XE · BAY', 106, h - 44, 21, '#0c6fae'); R(g, 142, h - 116, 30, 24, '#22313c');
      man(g, 252, h, s, { face: -1, arm: 'fwd', top: '#e8872a', bot: '#3b4a6a', hat: 'cap' }); RR(g, 262, h - 118, 28, 46, 9, '#2f7f6a'); man(g, 330, h, s, { face: -1, top: '#c94a6a', bot: '#35304a', long: 1 }); RR(g, 288, h - 52, 32, 46, 5, '#e8b23a'); L(g, [294, h - 52, 294, h - 74, 312, h - 74, 312, h - 52], 3, '#444'); C(g, 294, h - 3, 3.5, '#222'); C(g, 314, h - 3, 3.5, '#222'); for (let i = 0; i < 3; i++) R(g, 295 + i * 8, h - 46, 2, 34, '#b8842a');
    },
    mua(g, w, h, s) {
      [[52, '#d11f7a'], [118, '#2f7fa0']].forEach(a => { const x = a[0]; L(g, [x, h - 4, x, h - 60], 4, '#777'); C(g, x, h - 3, 18, '#999', 4); PL(g, [x - 13, h - 128, x + 13, h - 128, x + 9, h - 96, x + 28, h - 40, x - 28, h - 40, x - 9, h - 96], a[1]); R(g, x - 3, h - 138, 6, 10, '#ead9cc'); C(g, x, h - 150, 10, '#ead9cc', 13); L(g, [x - 13, h - 124, x - 20, h - 88], 6, '#ead9cc'); L(g, [x + 13, h - 124, x + 20, h - 88], 6, '#ead9cc'); });
      const p = man(g, 228, h, s, { face: 1, top: '#f2c14e', bot: '#35304a', long: 1 }); RR(g, p.hx - 14, p.hy + 6, 28, 32, 2, '#c22f58'); L(g, [p.hx - 7, p.hy + 6, p.hx, p.hy - 2, p.hx + 7, p.hy + 6], 2, '#c22f58'); man(g, 338, h, s, { face: -1, arm: 'fwd', top: '#7a4b9a', bot: '#241f35', bun: 1 }); R(g, 284, h - 78, 94, 78, '#f7e6ee'); R(g, 278, h - 85, 104, 8, '#d11f7a'); R(g, 292, h - 104, 30, 19, '#2b2433'); heart(g, 350, h - 44, 13, '#d11f7a');
    },
    ban(g, w, h, s) {
      const gl = (x, y) => { R(g, x - 5, y - 16, 10, 16, '#f2b52e'); R(g, x - 5, y - 19, 10, 5, '#fffbe8'); };
      man(g, 194, h - 6, s, { pose: 'sit', seat: .3, face: 0, arm: 'cheer', top: '#3f8a5a', bot: '#2e3b52' }); const a = man(g, 118, h, s, { pose: 'sit', seat: .3, face: 1, arm: 'cheer', top: '#2f6fb0', bot: '#2e3b52', lean: .08 }), b = man(g, 270, h, s, { pose: 'sit', seat: .3, face: -1, arm: 'cheer', top: '#d0503a', bot: '#4a3f35', lean: .08 }); gl(a.hx + 3, a.hy + 2); gl(b.hx - 3, b.hy + 2); gl(a.hx + 30, a.hy - 4);
      stool(g, 112, h, s, '#2a6fd6'); stool(g, 276, h, s, '#d6332a'); table(g, 194, h, 84, 44, '#e0b23a'); C(g, 176, h - 46, 13, '#fff', 4); C(g, 176, h - 48, 9, '#b8763a', 3); C(g, 212, h - 46, 13, '#fff', 4); C(g, 212, h - 48, 9, '#7fae4a', 3); gl(194, h - 45); man(g, 346, h, s, { face: -1, arm: 'fwd', top: '#f2e6c4', bot: '#3b4a5e' }); C(g, 316, h - 97, 17, '#b9c4c6', 4); gl(309, h - 99); gl(321, h - 99); stool(g, 48, h, s, '#2a6fd6'); stool(g, 48, h - 12, s, '#2a6fd6'); stool(g, 48, h - 24, s, '#2a6fd6');
    },
    viecnha(g, w, h, s) {
      const p = man(g, 132, h, s, { face: 1, arm: 'fwd', top: '#d9708a', bot: '#4a5a6a', bun: 1, lean: .05 }); L(g, [p.hx - 8, p.hy - 40, p.hx + 18, h - 24], 4, '#c99a5a'); PL(g, [p.hx + 8, h - 28, p.hx + 26, h - 30, p.hx + 40, h - 2, p.hx + 6, h - 2], '#d9b23e');
      PL(g, [28, h - 34, 74, h - 34, 68, h, 34, h], '#2f86c8'); C(g, 51, h - 34, 23, '#bfe6f5', 5); R(g, 232, h - 76, 124, 8, '#e6e0d0'); L(g, [250, h - 68, 330, h], 4, '#8f999b'); L(g, [330, h - 68, 250, h], 4, '#8f999b'); PL(g, [264, h - 78, 298, h - 78, 298, h - 88, 280, h - 94, 264, h - 90], '#d0402f'); PL(g, [306, h - 77, 350, h - 77, 346, h - 84, 310, h - 84], '#8fb8d9'); 
    },
    khac(g, w, h, s) {
      man(g, 144, h, s, { pose: 'sit', seat: .4, face: 1, arm: 'fwd', top: '#5f8a7a', bot: '#3b3f4a' }); RR(g, 104, h - 104, 26, 98, 10, '#a8543a'); RR(g, 104, h - 50, 70, 44, 10, '#c0664a'); R(g, 110, h - 8, 6, 8, '#3a2415'); R(g, 164, h - 8, 6, 8, '#3a2415'); PL(g, [186, h - 88, 206, h - 92, 206, h - 70, 186, h - 66], '#f6f0de');
      table(g, 254, h, 72, 44, '#8a5a33'); R(g, 240, h - 58, 15, 14, '#f7f2e6'); C(g, 270, h - 50, 9, '#7aa0a8', 7); R(g, 324, h - 34, 36, 34, '#d9d2c0'); for (let i = 0; i < 9; i++) { const a = -Math.PI * (.12 + i * .095); g.save(); g.translate(342, h - 34); g.rotate(a); C(g, 34, 0, 34, i % 2 ? '#4c8f55' : '#66ab66', 8); g.restore(); } catShape(g, 58, h, 30, '#d98a3a');
    },
  };
  function catShape(g, x, y, s, c) { // sitting cat, s = height/1.6
    g.strokeStyle = c; g.lineWidth = s * .2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * .4, y - s * .12); g.quadraticCurveTo(x - s * .95, y - s * .1, x - s * .8, y - s * .65); g.stroke();
    C(g, x, y - s * .45, s * .42, c, s * .47); C(g, x + s * .12, y - s * 1.08, s * .34, c, s * .3); PL(g, [x - s * .2, y - s * 1.2, x - s * .1, y - s * 1.6, x + s * .08, y - s * 1.32], c); PL(g, [x + s * .2, y - s * 1.32, x + s * .36, y - s * 1.58, x + s * .44, y - s * 1.16], c);
    R(g, x + s * .02, y - s * .4, s * .16, s * .4, c); R(g, x + s * .26, y - s * .4, s * .14, s * .4, c); C(g, x + s * .12, y - s * .5, s * .2, 'rgba(255,248,230,.75)', s * .28); C(g, x + s * .02, y - s * 1.1, s * .06, '#1f3a1f'); C(g, x + s * .26, y - s * 1.1, s * .06, '#1f3a1f'); C(g, x + s * .14, y - s * .99, s * .035, '#b0564a');
  }

  // ---------------------------------------------------------------- the shared atlas
  const AW = 3072, AH = 2048, cells = Object.create(null);
  let atlas = null, atlasInfo = {};
  function defs() {
    const list = [], S = (n, w, h, f) => list.push({ n, w, h, f, alpha: false }), A = (n, w, h, f) => list.push({ n, w, h, f, alpha: true });
    const FR = 98; // px per metre in the interiors
    Object.keys(TYPES).forEach(t => {
      S('b_' + t, 384, 256, (g, w, h, r) => { wallBase(g, t, w, h); BACK[t](g, w, h, r); VG(g, 0, h - 40, w, 40, ['rgba(30,12,0,0)', 'rgba(30,12,0,.32)']); });
      A('f_' + t, 384, 208, (g, w, h) => FRONT[t](g, w, h, FR));
      A('i_' + t, 96, 96, (g, w, h) => icon(g, t));
    });
    // --- walls (near white, tinted by vertex colour)
    const plaster = (g, w, h, r, dirt) => {
      R(g, 0, 0, w, h, '#eeebe4'); blotches(g, r, w, h, 26, 40, 130, '#dcd2be', .5); blotches(g, r, w, h, 14, 30, 90, '#ffffff', .6); speckle(g, r, w, h, 1500, .09);
      for (let i = 0; i < dirt * 26; i++) { const x = r() * w, y = r() * h * .25, l = 40 + r() * h * .7, ww = 3 + r() * 16; const k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, 'rgba(70,62,48,' + (.05 + r() * .14) + ')'); k.addColorStop(1, 'rgba(70,62,48,0)'); R(g, x, y, ww, l, k); }
      for (let i = 0; i < 4 + dirt * 6; i++) { let x = r() * w, y = r() * h; const p = [x, y]; for (let k = 0; k < 7; k++) { x += (r() - .5) * 34; y += 6 + r() * 22; p.push(x, y); } L(g, p, .9, 'rgba(70,58,44,.35)'); }
      VG(g, 0, h * .84, w, h * .16, ['rgba(90,84,60,0)', 'rgba(86,84,62,' + (.18 + dirt * .22) + ')']);
    };
    const blob = (g, r, x, y, s, c) => { const p = []; const n = 13; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = s * (.6 + r() * .6); p.push(x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q); } PL(g, p, c); };
    S('pl0', 512, 384, (g, w, h, r) => plaster(g, w, h, r, .5));
    S('pl1', 512, 384, (g, w, h, r) => { // peeling: older paint and brick under the skin
      plaster(g, w, h, r, 1);
      [[60, 320, 44], [420, 60, 34], [470, 330, 52], [230, 372, 40], [30, 60, 22], [300, 24, 24]].forEach(b => { const s = r() * 1e4 | 0; const q = Pho.rng(s); blob(g, q, b[0] + 2, b[1] + 3, b[2] * 1.06, 'rgba(60,48,36,.55)'); g.save(); const q2 = Pho.rng(s); g.beginPath(); const n = 13; for (let i = 0; i < n; i++) { const a = i / n * TAU, k = b[2] * (.6 + q2() * .6); g[i ? 'lineTo' : 'moveTo'](b[0] + Math.cos(a) * k * 1.3, b[1] + Math.sin(a) * k); } g.closePath(); g.clip(); R(g, b[0] - 90, b[1] - 80, 180, 160, '#c9c2b2'); if (b[2] > 38) for (let y = 0; y < 10; y++) for (let x = 0; x < 9; x++) R(g, b[0] - 60 + x * 17 + (y % 2) * 8, b[1] - 40 + y * 9, 15, 7.4, ['#c98d70', '#b87a5e', '#d49c7e'][r() * 3 | 0]); g.restore(); });
    });
    S('pl2', 512, 384, (g, w, h, r) => { plaster(g, w, h, r, 1.0); blotches(g, r, w, h, 14, 20, 70, '#6e7a5a', .16); for (let i = 0; i < 40; i++) RG(g, r() * w, h - r() * r() * 160, 16 + r() * 40, 'rgba(82,98,60,.17)', 'rgba(82,98,60,0)'); });
    S('conc', 256, 256, (g, w, h, r) => { R(g, 0, 0, w, h, '#c9c6bf'); blotches(g, r, w, h, 24, 20, 70, '#8f8c84', .35); speckle(g, r, w, h, 1400, .2); for (let i = 0; i < 30; i++) C(g, r() * w, r() * h, 1 + r() * 1.6, 'rgba(50,46,40,.4)'); R(g, 0, 84, w, 1.5, 'rgba(40,36,30,.35)'); R(g, 0, 170, w, 1.5, 'rgba(40,36,30,.35)'); });
    S('brick', 256, 256, (g, w, h, r) => { R(g, 0, 0, w, h, '#a79a8a'); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { R(g, x * 32 + (y % 2) * 16, y * 16, 30, 13.6, ['#b5603f', '#a8533a', '#c26c48', '#9a4a34'][r() * 4 | 0]); } speckle(g, r, w, h, 700, .2); });
    S('tiles', 256, 256, (g, w, h, r) => { R(g, 0, 0, w, h, '#5a2a1c'); for (let y = -1; y < 13; y++) for (let x = -1; x < 13; x++) { const cx = x * 21.4 + (y % 2) * 10.7 + 10, c = ['#c4553a', '#b0462f', '#d0644a', '#9a3d2b', '#8a4a38'][r() * 5 | 0]; g.fillStyle = c; g.beginPath(); g.moveTo(cx - 10, y * 21.4); g.lineTo(cx + 10, y * 21.4); g.lineTo(cx + 10, y * 21.4 + 14); g.arc(cx, y * 21.4 + 14, 10, 0, Math.PI); g.closePath(); g.fill(); g.strokeStyle = 'rgba(40,12,6,.5)'; g.lineWidth = 1.6; g.stroke(); } blotches(g, r, w, h, 8, 20, 50, '#3f4a2c', .3); });
    S('corr', 256, 128, (g, w, h, r) => { for (let i = 0; i < 24; i++) { const x = i * w / 24; const l = g.createLinearGradient(x, 0, x + w / 24, 0); l.addColorStop(0, '#9b9d9d'); l.addColorStop(.45, '#f4f5f4'); l.addColorStop(1, '#8b8d8d'); R(g, x, 0, w / 24 + 1, h, l); } for (let i = 0; i < 16; i++) RG(g, r() * w, r() < .5 ? h : r() * h, 6 + r() * 20, 'rgba(150,80,36,.5)', 'rgba(150,80,36,0)'); });
    S('roller', 256, 256, (g, w, h, r) => { for (let i = 0; i < 26; i++) { const y = i * h / 26; VG(g, 0, y, w, h / 26 + 1, ['#fbfbf8', '#c9cac6', '#8e908d']); } blotches(g, r, w, h, 10, 14, 50, '#7d6a52', .25); R(g, 0, h - 9, w, 9, '#8a8c8a'); R(g, w / 2 - 14, h - 24, 28, 7, '#5c5f5e'); });
    S('louvre', 128, 256, (g, w, h) => { R(g, 0, 0, w, h, '#d9d9d2'); R(g, 0, 0, 3, h, '#fff'); R(g, w - 4, 0, 4, h, '#8d8f88'); [[12, 10, 104, 142], [12, 164, 104, 82]].forEach(b => { R(g, b[0], b[1], b[2], b[3], '#4d504b'); for (let y = b[1] + 1; y < b[1] + b[3] - 4; y += 9.4) VG(g, b[0] + 2, y, b[2] - 4, 7.4, ['#ffffff', '#b9bbb3', '#777a73']); }); });
    S('panel', 128, 256, (g, w, h) => { R(g, 0, 0, w, h, '#d6d2c8'); R(g, 0, 0, 3, h, '#fff'); R(g, w - 4, 0, 4, h, '#8a867c'); [[14, 14, 100, 100], [14, 126, 100, 46], [14, 184, 100, 58]].forEach(b => { R(g, b[0], b[1], b[2], b[3], '#8f8b80'); R(g, b[0] + 4, b[1] + 4, b[2] - 6, b[3] - 6, '#e9e6dc'); R(g, b[0] + 14, b[1] + 14, b[2] - 28, b[3] - 28, '#cfcbc0'); }); C(g, 114, 136, 4, '#e6c06a'); });
    S('floor', 128, 128, (g, w, h) => { R(g, 0, 0, w, h, '#f3ead6'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const a = x * 32, b = y * 32; if ((x + y) % 2) { R(g, a, b, 32, 32, '#b8bfae'); PL(g, [a + 16, b + 4, a + 28, b + 16, a + 16, b + 28, a + 4, b + 16], '#f0e6cf'); C(g, a + 16, b + 16, 4, '#b5533a'); } else { C(g, a + 16, b + 16, 10, '#d9b48c'); C(g, a + 16, b + 16, 5, '#f3ead6'); } } });
    S('wood', 128, 128, (g, w, h, r) => { for (let i = 0; i < 8; i++) { R(g, 0, i * 16, w, 15, ['#c79560', '#b98450', '#d1a26e', '#b37b48'][r() * 4 | 0]); R(g, 0, i * 16 + 15, w, 1.4, '#5f3c1e'); for (let k = 0; k < 4; k++) R(g, r() * w, i * 16 + r() * 14, 20 + r() * 50, 1, 'rgba(90,50,20,.35)'); } });
    S('stripe', 128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) R(g, i * 16, 0, 16, h, i % 2 ? '#fffaf0' : '#8c8c8c'); });
    S('inox', 128, 64, (g, w, h) => { const l = g.createLinearGradient(0, 0, w, 0); [[0, '#7d888d'], [.18, '#cfd8db'], [.32, '#ffffff'], [.46, '#aab6bb'], [.62, '#717e84'], [.8, '#dfe6e8'], [1, '#7a868b']].forEach(s => l.addColorStop(s[0], s[1])); R(g, 0, 0, w, h, l); });
    S('ac', 192, 128, (g, w, h) => { R(g, 0, 0, w, h, '#f1efe6'); R(g, 0, 0, w, 4, '#fff'); R(g, 0, h - 6, w, 6, '#b8b5aa'); C(g, 72, 64, 53, '#8d8f8a'); C(g, 72, 64, 49, '#3a3e3f'); for (let i = 0; i < 5; i++) { g.save(); g.translate(72, 64); g.rotate(i * TAU / 5); C(g, 24, 6, 22, '#6a7071', 10); g.restore(); } g.strokeStyle = '#d5d4ca'; g.lineWidth = 2; for (let k = 12; k < 50; k += 9) { g.beginPath(); g.arc(72, 64, k, 0, TAU); g.stroke(); } L(g, [22, 64, 122, 64], 2, '#d5d4ca'); L(g, [72, 14, 72, 114], 2, '#d5d4ca'); for (let y = 16; y < 80; y += 8) R(g, 138, y, 42, 3, '#a5a49a'); R(g, 140, 92, 38, 14, '#3d7fc0'); R(g, 8, 108, 26, 14, 'rgba(150,90,40,.25)'); });
    S('meter', 128, 160, (g, w, h) => { R(g, 0, 0, w, h, '#8e8a80'); for (let i = 0; i < 4; i++) { const x = 6 + i % 2 * 60, y = 6 + (i >> 1) * 76; R(g, x, y, 56, 70, '#d9d6cb'); R(g, x + 6, y + 8, 44, 36, '#39474c'); C(g, x + 28, y + 26, 13, '#e9efea'); R(g, x + 18, y + 22, 20, 6, '#222'); R(g, x + 10, y + 52, 36, 5, i % 3 ? '#e8b23a' : '#c8281e'); } });
    S('books', 128, 64, (g, w, h, r) => { R(g, 0, 0, w, h, '#4a2d18'); books(g, r, 0, h, w, h, ['#c8553d', '#e0b04a', '#2f6d8f', '#4a8a5a', '#efe2c4', '#8c4a7a']); });
    S('screen', 128, 80, (g, w, h) => { R(g, 0, 0, w, h, '#0c2a33'); for (let i = 0; i < 9; i++) R(g, 10 + (i % 3) * 8, 9 + i * 7.4, 30 + (i * 37 % 60), 3.6, ['#7dffe9', '#ffd36b', '#b7f7ff', '#ff8fb0'][i % 4]); });
    S('white', 24, 24, (g, w, h) => R(g, 0, 0, w, h, '#fff'));
    S('fan', 32, 32, (g, w, h) => { R(g, 0, 0, w, h, '#fff'); R(g, 0, h * .5, w, h * .5, '#ddd'); });
    // --- cut-outs
    const VN = ['0900.000.000', '0900.000.000'];
    ['KHOAN CẮT BÊ TÔNG', 'THÔNG TẮC BỂ PHỐT'].forEach((s, i) => A('sten' + i, 320, 84, (g, w, h, r) => { const c = i ? '#1f4f9a' : '#b3261c'; T(g, s, w / 2, 25, i ? 41 : 42, c); T(g, VN[i], w / 2, 62, 38, c); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 90; k++) C(g, r() * w, r() * h, r() * 2.6, 'rgba(0,0,0,.6)'); }));
    A('stain', 128, 192, (g, w, h, r) => { for (let i = 0; i < 16; i++) { const x = 8 + r() * 108, l = 50 + r() * 130, ww = 3 + r() * 12, k = g.createLinearGradient(0, 0, 0, l); k.addColorStop(0, 'rgba(48,44,32,' + (.2 + r() * .35) + ')'); k.addColorStop(1, 'rgba(48,44,32,0)'); g.fillStyle = k; g.beginPath(); g.ellipse(x, 0, ww, l, 0, 0, Math.PI); g.fill(); } });
    A('shade', 32, 64, (g, w, h) => VG(g, 0, 0, w, h, ['rgba(26,16,18,.85)', 'rgba(26,16,18,.32)', 'rgba(26,16,18,0)']));
    A('soft', 64, 64, (g, w, h) => { const l = g.createRadialGradient(32, 32, 0, 32, 32, 32); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(.25, 'rgba(255,255,255,.55)'); l.addColorStop(.6, 'rgba(255,255,255,.14)'); l.addColorStop(1, 'rgba(255,255,255,0)'); R(g, 0, 0, w, h, l); });
    A('spill', 128, 128, (g, w, h) => { for (let y = 0; y < h; y += 1) { const v = y / h, e = .05 + v * .16, l = g.createLinearGradient(0, 0, w, 0), a = Math.pow(1 - v, 1.7); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.22 - e, 'rgba(255,255,255,0)'); l.addColorStop(.22 + e, 'rgba(255,255,255,' + a + ')'); l.addColorStop(.78 - e, 'rgba(255,255,255,' + a + ')'); l.addColorStop(.78 + e, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(255,255,255,0)'); R(g, 0, y, w, 1, l); } });
    A('puff', 64, 64, (g, w, h, r) => { for (let i = 0; i < 9; i++) RG(g, 18 + r() * 28, 18 + r() * 28, 17, 'rgba(255,255,255,.3)', 'rgba(255,255,255,0)'); });
    A('glass', 128, 192, (g, w, h) => { VG(g, 0, 0, w, h, ['rgba(214,236,245,.5)', 'rgba(170,205,220,.26)', 'rgba(120,150,165,.22)']); PL(g, [10, 0, 52, 0, 0, 92, 0, 18], 'rgba(255,255,255,.34)'); PL(g, [66, 0, 78, 0, 0, 136, 0, 116], 'rgba(255,255,255,.26)'); PL(g, [128, 70, 128, 128, 80, 192, 44, 192], 'rgba(255,255,255,.13)'); });
    A('curtain', 128, 192, (g, w, h) => { for (let i = 0; i < 12; i++) { const l = g.createLinearGradient(i * 10.7, 0, i * 10.7 + 10.7, 0); l.addColorStop(0, 'rgba(225,225,225,.95)'); l.addColorStop(.5, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(165,165,165,.95)'); R(g, i * 10.7, 0, 10.8, h - (i % 2) * 5, l); } });
    // iron flower railings "hoa sắt"
    const iron = (g, p, w) => L(g, p, w || 4.5, '#fff');
    const arc = (g, x, y, r, a, b, w) => { g.strokeStyle = '#fff'; g.lineWidth = w || 4; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
    A('rail0', 160, 128, (g, w, h) => { iron(g, [0, 8, w, 8], 7); iron(g, [0, h - 8, w, h - 8], 6); for (let x = 0; x <= w; x += 20) iron(g, [x, 8, x, h - 8], 4); [40, 120].forEach(x => { arc(g, x, 46, 13, 0, TAU, 4); arc(g, x, 84, 13, 0, TAU, 4); }); });
    A('rail1', 160, 128, (g, w, h) => { iron(g, [0, 8, w, 8], 7); iron(g, [0, 28, w, 28], 4); iron(g, [0, h - 8, w, h - 8], 6); [0, 80, 160].forEach(x => iron(g, [x, 8, x, h - 8], 5)); [40, 120].forEach(x => { arc(g, x - 14, 58, 14, Math.PI * .5, Math.PI * 2, 4); arc(g, x + 14, 58, 14, Math.PI, Math.PI * 2.5, 4); arc(g, x - 14, 90, 14, 0, Math.PI * 1.5, 4); arc(g, x + 14, 90, 14, Math.PI * 1.5, Math.PI * 3, 4); C(g, x, 74, 6, '#fff'); iron(g, [x, 28, x, 48], 4); }); for (let x = 10; x < w; x += 20) C(g, x, 18, 4, '#fff'); });
    A('rail2', 160, 128, (g, w, h) => { iron(g, [0, 8, w, 8], 7); iron(g, [0, h - 8, w, h - 8], 6); for (let x = 0; x <= 160; x += 80) iron(g, [x, 8, x, h - 8], 5); for (let i = 0; i < 2; i++) { const x = i * 80; iron(g, [x, 8, x + 80, h - 8], 4); iron(g, [x + 80, 8, x, h - 8], 4); PL(g, [x + 40, 34, x + 62, 64, x + 40, 94, x + 18, 64], 'rgba(255,255,255,0)'); L(g, [x + 40, 34, x + 62, 64, x + 40, 94, x + 18, 64, x + 40, 34], 4, '#fff'); C(g, x + 40, 64, 8, '#fff'); } });
    A('balus', 160, 128, (g, w, h) => { for (let i = 0; i < 5; i++) { const x = 16 + i * 32, l = g.createLinearGradient(x - 12, 0, x + 12, 0); l.addColorStop(0, '#a9a69c'); l.addColorStop(.35, '#ffffff'); l.addColorStop(1, '#8f8b80'); R(g, x - 9, 0, 18, 12, l); R(g, x - 5, 12, 10, 10, l); g.fillStyle = l; g.beginPath(); g.moveTo(x - 4, 20); g.bezierCurveTo(x - 7, 50, x - 14, 62, x - 11, 88); g.quadraticCurveTo(x, 104, x + 11, 88); g.bezierCurveTo(x + 14, 62, x + 7, 50, x + 4, 20); g.fill(); R(g, x - 5, 94, 10, 12, l); R(g, x - 10, 106, 20, 22, l); } });
    A('cage', 192, 192, (g, w, h) => { for (let x = 0; x <= w; x += 16) iron(g, [x, 0, x, h], 3); [2, 64, 128, 190].forEach(y => iron(g, [0, y, w, y], 5)); [48, 144].forEach(x => { arc(g, x, 96, 16, 0, TAU, 3.4); }); });
    const vent = (n, f) => A(n, 192, 192, (g, w, h) => { R(g, 0, 0, w, h, '#fff'); g.save(); g.globalCompositeOperation = 'destination-out'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.save(); g.translate(x * 48 + 24, y * 48 + 24); f(g); g.restore(); } g.restore(); g.globalCompositeOperation = 'source-atop'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.strokeStyle = 'rgba(60,50,40,.35)'; g.lineWidth = 1.6; g.strokeRect(x * 48, y * 48, 48, 48); } VG(g, 0, 0, w, h, ['rgba(80,70,50,.0)', 'rgba(80,70,50,.18)']); });
    vent('vent0', g => { [0, 1, 2, 3].forEach(i => { g.save(); g.rotate(i * Math.PI / 2); g.beginPath(); g.moveTo(3, 3); g.quadraticCurveTo(20, 2, 20, 20); g.quadraticCurveTo(2, 20, 3, 3); g.fill(); g.restore(); }); });
    vent('vent1', g => { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(a => { g.beginPath(); g.ellipse(a[0] * 10.5, a[1] * 10.5, 8.2, 8.2, 0, 0, TAU); g.fill(); }); });
    vent('vent2', g => { [[0, -13], [0, 13], [-13, 0], [13, 0]].forEach(a => PL(g, [a[0], a[1] - 9, a[0] + 9, a[1], a[0], a[1] + 9, a[0] - 9, a[1]], '#000')); });
    // --- plants
    const leaf = (g, x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -w, l, 0); g.quadraticCurveTo(l * .45, w, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,220,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .9, 0); g.stroke(); g.restore(); };
    const GR = ['#2f6a35', '#3f8240', '#56994a', '#77b356', '#274f2e'];
    A('bush', 160, 160, (g, w, h, r) => { for (let i = 0; i < 130; i++) { const u = i / 130, a = r() * TAU, d = Math.sqrt(r()) * 58; leaf(g, 80 + Math.cos(a) * d, 84 + Math.sin(a) * d * .9, a + (r() - .5), 20 + r() * 14, 6 + r() * 4, GR[u < .4 ? (r() < .5 ? 4 : 0) : 1 + (r() * 3 | 0)]); } });
    A('palm', 160, 160, (g, w, h, r) => { for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + (r() - .5) * 2.5, l = 74 + r() * 60; g.strokeStyle = GR[i % 4]; g.lineWidth = 7 - r() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(80 + (r() - .5) * 14, 158); g.quadraticCurveTo(80 + Math.cos(a) * l * .6, 158 + Math.sin(a) * l * 1.1, 80 + Math.cos(a) * l, 158 + Math.sin(a) * l * .92); g.stroke(); } });
    A('vine', 256, 160, (g, w, h, r) => { for (let i = 0; i < 24; i++) { const x = 6 + r() * 244, l = 40 + r() * 104; for (let y = 0; y < l; y += 6) leaf(g, x + Math.sin(y * .08 + i) * 5, y, Math.PI * (r() < .5 ? .15 : .8) + (r() - .5), 12 + r() * 6, 4 + r() * 2, GR[r() * 5 | 0]); } });
    A('bougain', 256, 192, (g, w, h, r) => { for (let i = 0; i < 120; i++) { const x = 128 + (r() - .5) * 220, y = 80 + (r() - .5) * 130 * (1 - Math.abs(x - 128) / 200) + Math.abs(x - 128) * .25; leaf(g, x, y, r() * TAU, 18 + r() * 8, 6, GR[r() * 4 | 0]); } for (let i = 0; i < 260; i++) { const x = 128 + (r() + r() - 1) * 118, y = 78 + (r() + r() - 1) * 66 + Math.abs(x - 128) * .28; const c = ['#d6246e', '#ee4a90', '#ff7ab0', '#b8185c'][r() * 4 | 0]; for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + i; C(g, x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 4.3, c); } C(g, x, y, 1.3, '#fff3c0'); } });
    A('flowers', 192, 96, (g, w, h, r) => { for (let i = 0; i < 70; i++) leaf(g, 12 + r() * 168, 92 - r() * 40, -Math.PI / 2 + (r() - .5) * 1.6, 24 + r() * 10, 5, GR[r() * 4 | 0]); for (let i = 0; i < 30; i++) { const x = 12 + r() * 168, y = 16 + r() * 48, c = ['#ff5b4a', '#ffd23f', '#ff8fc0', '#ffffff', '#ff9a2e'][r() * 5 | 0]; for (let k = 0; k < 5; k++) C(g, x + Math.cos(k * TAU / 5) * 5, y + Math.sin(k * TAU / 5) * 5, 4.6, c); C(g, x, y, 3, c === '#ffd23f' ? '#b5651d' : '#ffd23f'); } });
    A('banana', 128, 256, (g, w, h) => { L(g, [64, 256, 64, 10], 5, '#a9bf55'); g.fillStyle = '#4f9440'; g.beginPath(); g.moveTo(64, 2); g.bezierCurveTo(130, 60, 128, 180, 66, 236); g.lineTo(62, 236); g.bezierCurveTo(0, 180, -2, 60, 64, 2); g.fill(); g.fillStyle = '#6cb24e'; g.beginPath(); g.moveTo(64, 2); g.bezierCurveTo(4, 60, 2, 180, 62, 236); g.fill(); for (let y = 20; y < 226; y += 8) { L(g, [64, y + 12, 110, y - 6], 1, 'rgba(20,60,20,.28)'); L(g, [64, y + 12, 18, y - 6], 1, 'rgba(20,60,20,.28)'); } L(g, [64, 256, 64, 10], 4, '#c9d873'); g.globalCompositeOperation = 'destination-out'; PL(g, [128, 96, 82, 116, 128, 112], '#000'); PL(g, [0, 150, 44, 168, 0, 164], '#000'); PL(g, [128, 176, 92, 186, 128, 190], '#000'); });
    // --- washing, animals, things
    const wash = [(g) => { PL(g, [30, 8, 50, 14, 70, 8, 94, 26, 84, 44, 74, 36, 74, 116, 26, 116, 26, 36, 16, 44, 6, 26], '#fff'); R(g, 26, 60, 48, 9, 'rgba(0,0,0,.14)'); }, (g) => { PL(g, [20, 6, 80, 6, 84, 120, 58, 120, 50, 40, 42, 120, 16, 120], '#fff'); R(g, 20, 6, 60, 7, 'rgba(0,0,0,.2)'); }, (g) => { R(g, 8, 6, 84, 92, '#fff'); for (let i = 0; i < 4; i++) R(g, 8, 18 + i * 20, 84, 8, 'rgba(0,0,0,.16)'); }, (g) => { PL(g, [34, 6, 40, 20, 60, 20, 66, 6, 76, 10, 70, 46, 90, 116, 10, 116, 30, 46, 24, 10], '#fff'); for (let i = 0; i < 9; i++) C(g, 24 + i * 7, 74 + i % 3 * 14, 3.4, 'rgba(0,0,0,.18)'); }];
    wash.forEach((f, i) => A('wash' + i, 100, 124, g => { R(g, 24, 1, 5, 9, '#c8281e'); R(g, 70, 1, 5, 9, '#c8281e'); f(g); g.globalCompositeOperation = 'source-atop'; const l = g.createLinearGradient(0, 0, 100, 0); l.addColorStop(0, 'rgba(0,0,0,.12)'); l.addColorStop(.4, 'rgba(255,255,255,.1)'); l.addColorStop(1, 'rgba(0,0,0,.22)'); R(g, 0, 0, 100, 124, l); }));
    A('cat0', 96, 96, g => { catShape(g, 48, 92, 54, '#e0913f'); g.globalCompositeOperation = 'source-atop'; [[26, 52], [26, 64], [44, 14]].forEach(p => L(g, [p[0], p[1], p[0] + 15, p[1] + 3], 4, 'rgba(130,66,20,.55)')); });
    A('cat1', 128, 64, g => { L(g, [22, 52, 8, 46, 12, 26], 8, '#4a4a52'); C(g, 56, 46, 38, '#4a4a52', 16); C(g, 98, 34, 17, '#4a4a52', 15); PL(g, [84, 26, 88, 8, 98, 20], '#4a4a52'); PL(g, [100, 20, 110, 8, 113, 28], '#4a4a52'); L(g, [86, 58, 112, 58], 8, '#e9e6df'); C(g, 104, 40, 8, '#e9e6df', 6); L(g, [92, 34, 97, 35], 2, '#d9e86a'); L(g, [103, 35, 108, 34], 2, '#d9e86a'); });
    A('dog', 128, 112, g => { const c = '#c98a4b'; L(g, [24, 60, 10, 40, 18, 26], 9, c); L(g, [28, 62, 86, 58], 38, c); [30, 42, 78, 90].forEach((x, i) => L(g, [x, 70, x + (i % 2 ? 2 : -2), 106], 10, i % 2 ? '#b3763b' : c)); C(g, 98, 34, 21, c, 19); C(g, 115, 42, 11, '#ecd3ab', 9); C(g, 123, 38, 4, '#241a17'); PL(g, [80, 26, 78, 2, 96, 18], '#9c6330'); PL(g, [98, 16, 110, 2, 112, 24], '#9c6330'); C(g, 104, 31, 2.8, '#241a17'); L(g, [84, 52, 104, 57], 6, '#c8281e'); C(g, 96, 62, 4, '#ffd23f'); L(g, [112, 49, 115, 57], 4, '#e86a7a'); });
    A('bike', 256, 160, g => { const wheel = x => { arc(g, x, 108, 44, 0, TAU, 7); g.strokeStyle = '#20262a'; g.lineWidth = 7; g.beginPath(); g.arc(x, 108, 44, 0, TAU); g.stroke(); for (let i = 0; i < 9; i++) L(g, [x, 108, x + Math.cos(i * TAU / 9) * 41, 108 + Math.sin(i * TAU / 9) * 41], 1.2, '#aab4b8'); C(g, x, 108, 5, '#cfd6d8'); }; wheel(56); wheel(200); const c = '#2f8f8a'; L(g, [56, 108, 92, 52, 172, 50, 118, 108, 56, 108], 6, c); L(g, [92, 52, 118, 108], 6, c); L(g, [200, 108, 170, 34], 6, c); L(g, [170, 34, 152, 28], 5, '#cfd6d8'); L(g, [170, 34, 186, 24], 5, '#cfd6d8'); RR(g, 74, 34, 40, 11, 5, '#3a2415'); L(g, [92, 52, 94, 42], 5, '#cfd6d8'); C(g, 118, 108, 12, '#8b979b'); L(g, [118, 108, 130, 126], 5, '#3a4448'); R(g, 178, 34, 52, 34, '#c79560'); for (let i = 0; i < 5; i++) R(g, 183 + i * 10, 36, 2, 30, '#7a4e2a'); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(56, 108, 52, Math.PI * 1.05, Math.PI * 1.9); g.stroke(); });
    A('cake', 96, 96, g => { C(g, 48, 84, 42, '#e9e4dc', 9); RR(g, 14, 46, 68, 38, 6, '#fff3e6'); RR(g, 14, 44, 68, 14, 6, '#ff8fb0'); for (let i = 0; i < 6; i++) C(g, 20 + i * 11.4, 58, 5.6, '#ff8fb0', 8); [30, 48, 66].forEach((x, i) => { R(g, x - 2, 26, 5, 19, ['#4ab0e0', '#ffd23f', '#6cc07a'][i]); C(g, x + .5, 18, 4, '#ffb52e', 8); C(g, x + .5, 20, 2, '#fffbe0', 4); }); });
    A('vot', 112, 128, g => { [[34, -.42, '#c8281e'], [78, .42, '#1d6fae']].forEach(a => { g.save(); g.translate(56, 122); g.rotate(a[1]); L(g, [0, 0, 0, -58], 6, '#3a2415'); L(g, [0, -4, 0, -26], 8, a[2]); g.strokeStyle = a[2]; g.lineWidth = 5; g.beginPath(); g.ellipse(0, -84, 19, 26, 0, 0, TAU); g.stroke(); for (let i = -2; i < 3; i++) { L(g, [i * 7, -106 + Math.abs(i) * 4, i * 7, -62 - Math.abs(i) * 4], 1.2, '#fff'); L(g, [-16, -84 + i * 9, 16, -84 + i * 9], 1.2, '#fff'); } g.restore(); }); PL(g, [46, 20, 66, 20, 60, 38, 52, 38], '#fff'); C(g, 56, 40, 5, '#c8281e'); });
    A('gift', 112, 112, g => { R(g, 12, 56, 88, 50, '#d11f3a'); R(g, 6, 44, 100, 17, '#e8344f'); R(g, 48, 44, 16, 62, '#ffd23f'); g.strokeStyle = '#ffd23f'; g.lineWidth = 7; g.beginPath(); g.ellipse(40, 32, 16, 10, .5, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(72, 32, 16, 10, -.5, 0, TAU); g.stroke(); });
    A('cam', 96, 128, g => { L(g, [48, 56, 20, 126], 5, '#2a2f33'); L(g, [48, 56, 76, 126], 5, '#2a2f33'); L(g, [48, 56, 48, 122], 5, '#3a4146'); RR(g, 12, 18, 72, 42, 7, '#22272b'); R(g, 34, 10, 28, 12, '#22272b'); C(g, 48, 40, 17, '#5c666c'); C(g, 48, 40, 13, '#1a3344'); C(g, 43, 35, 4.5, '#bfe6f5'); C(g, 74, 26, 3, '#ff3b30'); });
    A('birdcage', 112, 160, g => { const c = '#c99a4a'; L(g, [56, 0, 56, 22], 3, '#4a3520'); g.strokeStyle = c; g.lineWidth = 3; for (let i = 0; i < 7; i++) { const x = 14 + i * 14; g.beginPath(); g.moveTo(56, 22); g.quadraticCurveTo(x, 34, x, 70); g.lineTo(x, 142); g.stroke(); } [70, 108].forEach(y => L(g, [13, y, 99, y], 3, c)); RR(g, 10, 138, 92, 12, 4, '#8a5a2a'); L(g, [26, 112, 86, 112], 3, '#8a5a2a'); C(g, 54, 98, 12, '#3a3f45', 10); C(g, 66, 90, 7, '#3a3f45'); PL(g, [72, 89, 80, 91, 72, 94], '#ff9a2e'); C(g, 68, 89, 1.6, '#fff'); L(g, [44, 102, 32, 114], 5, '#3a3f45'); });
    A('flag', 144, 96, g => { R(g, 0, 0, 144, 96, '#d8231c'); star(g, 72, 49, 27, '#ffe02e'); });
    A('sil0', 96, 176, g => man(g, 48, 172, 100, { face: 0, top: '#8a5a4a', arm: 'down' })); A('sil1', 128, 176, g => man(g, 52, 172, 100, { face: 1, top: '#4a6a8a', arm: 'eat', long: 1 }));
    A('sil2', 128, 176, g => man(g, 60, 172, 100, { face: 0, top: '#c94a6a', arm: 'cheer', bun: 1 })); 
    A('lantern', 96, 128, g => { L(g, [48, 0, 48, 12], 3, '#3a2415'); R(g, 32, 10, 32, 8, '#c9942e'); const l = g.createLinearGradient(8, 0, 88, 0); l.addColorStop(0, '#b0301c'); l.addColorStop(.5, '#ff7a3a'); l.addColorStop(1, '#b0301c'); C(g, 48, 52, 38, l, 36); for (let i = 1; i < 4; i++) { g.strokeStyle = 'rgba(120,20,10,.5)'; g.lineWidth = 2; g.beginPath(); g.ellipse(48, 52, i * 11, 36, 0, 0, TAU); g.stroke(); } R(g, 34, 86, 28, 7, '#c9942e'); for (let i = 0; i < 5; i++) L(g, [38 + i * 5, 92, 38 + i * 5, 122 - i % 2 * 5], 2.4, '#e8b23a'); });
    A('zz', 64, 64, g => T(g, 'Z', 32, 34, 60, '#fff'));
    A('grass', 192, 64, (g, w, h, r) => { for (let i = 0; i < 90; i++) { const x = r() * w; L(g, [x, h, x + (r() - .5) * 26, h - 14 - r() * 44], 2.4, GR[r() * 5 | 0]); } });
    return list;
  }
  function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .39 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  function icon(g, t) { // white pictogram, 96x96
    const w = '#ffffff', l = (p, k) => L(g, p, k || 8, w); g.lineCap = 'round';
    const arcs = (x, y, r, a, b, k) => { g.strokeStyle = w; g.lineWidth = k || 7; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
    ({
      an() { g.fillStyle = w; g.beginPath(); g.arc(48, 48, 34, 0, Math.PI); g.fill(); R(g, 34, 78, 28, 7, w); l([54, 40, 80, 10], 5); l([64, 42, 88, 18], 5); arcs(28, 26, 8, 2, 5, 4); arcs(42, 24, 8, 2, 5, 4); },
      caphe() { RR(g, 18, 34, 46, 42, 10, w); arcs(66, 52, 12, -1.4, 1.4); R(g, 10, 80, 64, 6, w); arcs(32, 18, 9, 2, 5, 4); arcs(48, 18, 9, 2, 5, 4); },
      tap() { R(g, 22, 44, 52, 9, w); RR(g, 16, 24, 14, 48, 4, w); RR(g, 66, 24, 14, 48, 4, w); RR(g, 6, 34, 8, 28, 3, w); RR(g, 82, 34, 8, 28, 3, w); },
      hoc() { PL(g, [8, 24, 45, 32, 45, 82, 8, 72], w); PL(g, [88, 24, 51, 32, 51, 82, 88, 72], w); },
      lam() { RR(g, 10, 32, 76, 48, 6, w); L(g, [34, 30, 34, 18, 62, 18, 62, 30], 7, w); g.globalCompositeOperation = 'destination-out'; R(g, 10, 52, 76, 4, '#000'); R(g, 42, 48, 12, 13, '#000'); },
      yeu() { heart(g, 48, 48, 32, w); }, giadinh() { PL(g, [48, 8, 90, 46, 6, 46], w); R(g, 18, 46, 60, 40, w); g.globalCompositeOperation = 'destination-out'; heart(g, 48, 62, 13, '#000'); },
      khoe() { R(g, 36, 10, 24, 76, w); R(g, 10, 36, 76, 24, w); }, choi() { g.save(); g.translate(48, 46); g.rotate(.6); RR(g, -12, -38, 24, 40, 12, w); g.restore(); l([40, 58, 20, 86], 9); arcs(62, 28, 26, .2, 1.9, 5); star(g, 24, 26, 12, w); },
      tao() { l([22, 78, 60, 40], 13); arcs(68, 30, 15, -.4, 4.2, 11); }, nghi() { C(g, 46, 50, 34, w); g.globalCompositeOperation = 'destination-out'; C(g, 62, 38, 28, '#000'); g.globalCompositeOperation = 'source-over'; star(g, 72, 28, 11, w); },
      di() { g.save(); g.translate(48, 48); g.rotate(-.5); RR(g, -40, -7, 80, 14, 7, w); PL(g, [-6, 0, -22, -34, -8, -34, 18, 0], w); PL(g, [-6, 0, -22, 34, -8, 34, 18, 0], w); PL(g, [-34, 0, -44, -20, -34, -20, -22, 0], w); g.restore(); },
      mua() { PL(g, [14, 34, 82, 34, 88, 88, 8, 88], w); arcs(48, 34, 17, Math.PI, TAU); }, ban() { RR(g, 18, 28, 44, 58, 6, w); arcs(64, 54, 13, -1.5, 1.5, 8); C(g, 26, 26, 12, w); C(g, 42, 20, 14, w); C(g, 56, 27, 11, w); },
      viecnha() { l([66, 8, 42, 50], 7); PL(g, [30, 46, 56, 58, 48, 90, 12, 74], w); }, khac() { [22, 48, 74].forEach(x => C(g, x, 48, 10, w)); },
    }[t] || (() => { }))();
  }
  function ensureAtlas() {
    if (atlas) return atlas;
    const t0 = performance.now(), cv = mkCanvas(AW, AH), G = cv.getContext('2d', { willReadFrequently: true });
    const list = defs().sort((a, b) => b.h - a.h || b.w - a.w), P = 5, shelves = []; let bottom = 0, used = 0;
    const tmp = mkCanvas(512, 384), g = tmp.getContext('2d', { willReadFrequently: true });
    list.forEach(c => {
      const w = c.w + P * 2, h = c.h + P * 2; let s = shelves.find(q => q.h >= h && q.x + w <= AW && q.h < h * 1.6);
      if (!s) { s = shelves.find(q => q.h >= h && q.x + w <= AW && bottom + h > AH); }
      if (!s) { s = { x: 0, y: bottom, h }; shelves.push(s); bottom += h; if (bottom > AH) console.warn('Pho.House: atlas overflow at', c.n, bottom); }
      c.x = s.x + P; c.y = s.y + P; s.x += w; used += w * h;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.shadowBlur = 0; g.clearRect(0, 0, 512, 384); g.save(); g.beginPath(); g.rect(0, 0, c.w, c.h); g.clip(); c.f(g, c.w, c.h, Pho.rng('atlas' + c.n)); g.restore();
      if (!c.alpha) G.drawImage(tmp, 0, 0, c.w, c.h, c.x - P, c.y - P, w, h);
      G.drawImage(tmp, 0, 0, c.w, c.h, c.x, c.y, c.w, c.h);
      const e = .6; cells[c.n] = { u0: (c.x + e) / AW, v0: (c.y + c.h - e) / AH, u1: (c.x + c.w - e) / AW, v1: (c.y + e) / AH };
    });
    const id = G.getImageData(0, 0, AW, AH), d = id.data;
    // give transparent texels of cut-outs the average colour of their cell so that mip-maps have no dark fringes
    list.forEach(c => {
      if (!c.alpha) return; let r = 0, gg = 0, b = 0, n = 0; const x0 = c.x - P, x1 = c.x + c.w + P, y0 = c.y - P, y1 = c.y + c.h + P;
      for (let y = c.y; y < c.y + c.h; y += 2) for (let x = c.x, i = (y * AW + x) * 4; x < c.x + c.w; x += 2, i += 8) if (d[i + 3] > 128) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      if (!n) { r = gg = b = 255; n = 1; if (c.n === 'shade' || c.n === 'stain') { r = 40; gg = 32; b = 28; } } r = r / n | 0; gg = gg / n | 0; b = b / n | 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * AW + x) * 4; x < x1; x++, i += 4) if (d[i + 3] < 8) { d[i] = r; d[i + 1] = gg; d[i + 2] = b; }
    });
    if (atlasInfo.keep) atlasInfo.canvas = cv; else { cv.width = cv.height = 1; }
    atlas = new THREE.DataTexture(new Uint8Array(d.buffer), AW, AH, THREE.RGBAFormat, THREE.UnsignedByteType);
    atlas.colorSpace = THREE.SRGBColorSpace; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; atlas.needsUpdate = true;
    atlasInfo.ms = performance.now() - t0; atlasInfo.fill = used / AW / AH; atlasInfo.bottom = bottom;
    return atlas;
  }

  // ---------------------------------------------------------------- geometry batches (scratch arrays are reused between builds)
  class Bag {
    constructor(cap) { this.cap = 0; this.n = 0; this.alloc(cap); }
    alloc(cap) {
      const o = this.cap ? this : null; const grow = (k, T, s) => { const a = new T(cap * s); if (o) a.set(o[k]); this[k] = a; };
      grow('p', Float32Array, 12); grow('t', Float32Array, 8); grow('nr', Int8Array, 16); grow('c', Uint8Array, 16); grow('l', Uint8Array, 16); grow('f', Uint8Array, 16); this.cap = cap;
    }
    geometry(sort) {
      const n = this.n, g = new THREE.BufferGeometry(), A = (name, a, s, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, s, norm));
      A('position', this.p.slice(0, n * 12), 3); A('uv', this.t.slice(0, n * 8), 2); A('normal', this.nr.slice(0, n * 16), 4, true); A('color', this.c.slice(0, n * 16), 4, true); A('glow', this.l.slice(0, n * 16), 4, true); A('fx', this.f.slice(0, n * 16), 4, true);
      let ord = null; if (sort) { const p = this.p, z = new Float32Array(n); ord = new Array(n); for (let i = 0; i < n; i++) { ord[i] = i; z[i] = p[i * 12 + 2] + p[i * 12 + 5] + p[i * 12 + 8] + p[i * 12 + 11]; } ord.sort((a, b) => z[a] - z[b] || a - b); }
      const ix = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
      for (let i = 0, k = 0; i < n; i++) { const v = (ord ? ord[i] : i) * 4; ix[k++] = v; ix[k++] = v + 1; ix[k++] = v + 2; ix[k++] = v; ix[k++] = v + 2; ix[k++] = v + 3; }
      g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    }
  }
  const mkSet = () => ({ op: new Bag(5000), cut: new Bag(900), sign: new Bag(60), glow: new Bag(160) });
  const setA = mkSet(), setB = mkSet(); let S = setA; // S = batches currently written to
  let xf = null;            // optional transform [ox,oy,oz, cosY,sinY, scale, tiltX(cos,sin)]
  const NOGLOW = [0, 0, 0], FX0 = [0, 0, 0, 0];

  /* a,b,c,d = corners bottom-left, bottom-right, top-right, top-left seen from the front. col / glow: sRGB triple, or [bl,br,tr,tl] array of triples. */
  const N = [0, 0, 1];
  function quad(bag, a, b, c, d, uv, col, glow, o) {
    if (bag.n >= bag.cap) bag.alloc(bag.cap * 2);
    const i = bag.n++, p = bag.p, q = i * 12; let P = [a, b, c, d];
    if (xf) P = P.map(tx);
    const p0 = P[0], p1 = P[1], p3 = P[3]; let nx, ny, nz;
    if (o && o.n) { nx = o.n[0]; ny = o.n[1]; nz = o.n[2]; }
    else { let ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2]; if (ax * ax + ay * ay + az * az < 1e-9) { ax = P[2][0] - p3[0]; ay = P[2][1] - p3[1]; az = P[2][2] - p3[2]; } let bx = p3[0] - p0[0], by = p3[1] - p0[1], bz = p3[2] - p0[2]; if (bx * bx + by * by + bz * bz < 1e-9) { bx = P[2][0] - p0[0]; by = P[2][1] - p0[1]; bz = P[2][2] - p0[2]; } nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; }
    const multi = col && col.length === 4 && col[0].length === 3, multiG = glow && glow.length === 4 && glow[0].length === 3, al = o && o.a !== undefined ? o.a : 1, ga = o && o.day !== undefined ? o.day : 0, fx = o && o.fx || FX0;
    for (let k = 0; k < 4; k++) {
      const v = P[k]; p[q + k * 3] = v[0]; p[q + k * 3 + 1] = v[1]; p[q + k * 3 + 2] = v[2];
      const e = (i * 4 + k) * 4, cc = multi ? col[k] : col || WHITE, gg = multiG ? glow[k] : glow || NOGLOW;
      bag.nr[e] = nx * 127; bag.nr[e + 1] = ny * 127; bag.nr[e + 2] = nz * 127;
      bag.c[e] = cc[0] * 255; bag.c[e + 1] = cc[1] * 255; bag.c[e + 2] = cc[2] * 255; bag.c[e + 3] = (al.length ? al[k] : al) * 255;
      bag.l[e] = gg[0] * 255; bag.l[e + 1] = gg[1] * 255; bag.l[e + 2] = gg[2] * 255; bag.l[e + 3] = ga * 255;
      bag.f[e] = fx[0] * 255; bag.f[e + 1] = fx[1] * 255; bag.f[e + 2] = fx[2] * 255; bag.f[e + 3] = fx[3] * 255;
    }
    if (o && o.hang) { bag.f[(i * 4 + 2) * 4] = 0; bag.f[(i * 4 + 3) * 4] = 0; } // pinned at the top
    if (o && o.grow) { bag.f[(i * 4) * 4] = 0; bag.f[(i * 4 + 1) * 4] = 0; }     // rooted at the bottom
    const t = bag.t, w = i * 8; t[w] = uv.u0; t[w + 1] = uv.v0; t[w + 2] = uv.u1; t[w + 3] = uv.v0; t[w + 4] = uv.u1; t[w + 5] = uv.v1; t[w + 6] = uv.u0; t[w + 7] = uv.v1;
  }
  function tx(v) { let x = v[0] * xf[5], y = v[1] * xf[5], z = v[2] * xf[5]; if (xf[6] !== undefined) { const yy = y * xf[6] - z * xf[7]; z = y * xf[7] + z * xf[6]; y = yy; } return [xf[0] + x * xf[3] + z * xf[4], xf[1] + y, xf[2] - x * xf[4] + z * xf[3]]; }
  function withXf(ox, oy, oz, ry, sc, f, tilt) { const old = xf; xf = [ox, oy, oz, Math.cos(ry), Math.sin(ry), sc]; if (tilt) xf.push(Math.cos(tilt), Math.sin(tilt)); f(); xf = old; }
  const sub = (c, a, b, x, y) => ({ u0: c.u0 + (c.u1 - c.u0) * a, u1: c.u0 + (c.u1 - c.u0) * b, v0: c.v0 + (c.v1 - c.v0) * (x || 0), v1: c.v0 + (c.v1 - c.v0) * (y === undefined ? 1 : y) }); // y measured upwards
  const K = n => cells[n] || cells.white;

  // facing +z rectangle
  function face(bag, x0, y0, x1, y1, z, cell, col, glow, o) { quad(bag, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], cell, col, glow, o); }
  /* axis aligned box; faces string: f(ront) b(ack) l r t(op) u(nder) */
  function box(x0, y0, z0, x1, y1, z1, col, cell, faces, glow, o) {
    const B = S.op, c = cell || cells.white, w = cells.white; col = hx(col); faces = faces || 'flrtu'; const lo = mul(col, .84), up = mul(col, 1.08), un = mul(col, .55), gr = [lo, lo, col, col];
    if (faces.includes('f')) quad(B, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, gr, glow, o);
    if (faces.includes('b')) quad(B, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, gr, glow, o);
    if (faces.includes('l')) quad(B, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, gr, glow, o);
    if (faces.includes('r')) quad(B, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, gr, glow, o);
    if (faces.includes('t')) quad(B, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, up, glow, o);
    if (faces.includes('u')) quad(B, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], w, un, glow, o);
  }
  // square-section stick between two points (wires, legs, frames)
  function stick(a, b, r, col, glow, o) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1; let ux = 0, uy = 1, uz = 0; if (Math.abs(dy) / l > .9) { ux = 0; uy = 0; uz = 1; }
    let sx = dy * uz - dz * uy, sy = dz * ux - dx * uz, sz = dx * uy - dy * ux; const sl = Math.hypot(sx, sy, sz); sx *= r / sl; sy *= r / sl; sz *= r / sl; let tx2 = sy * dz - sz * dy, ty = sz * dx - sx * dz, tz = sx * dy - sy * dx; tx2 /= l; ty /= l; tz /= l;
    const e = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; col = hx(col);
    for (let i = 0; i < 4; i++) { const f = e[i], h = e[(i + 1) % 4], q = (p, k) => [p[0] + sx * k[0] + tx2 * k[1], p[1] + sy * k[0] + ty * k[1], p[2] + sz * k[0] + tz * k[1]]; quad(S.op, q(a, f), q(b, f), q(b, h), q(a, h), cells.white, col, glow, o); }
  }
  function wire(pts, r, col) { for (let i = 0; i < pts.length - 1; i++) stick(pts[i], pts[i + 1], r, col); }
  function sag(a, b, d, n, r, col) { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - d * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } wire(p, r, col); }
  /* lathe: profile [[r,y],…] from bottom to top around a vertical axis (or along x / z) */
  function lathe(cx, cy, cz, prof, seg, col, cell, axis, glow, o) {
    col = hx(col); const c = cell || cells.white, m = (r, y, a) => { const u = Math.cos(a) * r, v = Math.sin(a) * r; return axis === 'x' ? [cx + y, cy + u, cz + v] : axis === 'z' ? [cx + u, cy + v, cz + y] : [cx + v, cy + y, cz + u]; };
    for (let i = 0; i < prof.length - 1; i++) { const A = prof[i], B = prof[i + 1]; for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU, uv = cell ? sub(c, k / seg, (k + 1) / seg, i / (prof.length - 1), (i + 1) / (prof.length - 1)) : c; const c0 = Array.isArray(A[2]) ? A[2] : col, c1 = Array.isArray(B[2]) ? B[2] : col; quad(S.op, m(A[0], A[1], a0), m(A[0], A[1], a1), m(B[0], B[1], a1), m(B[0], B[1], a0), uv, [c0, c0, c1, c1], glow, o); } }
  }
  const cyl = (x, y, z, r, h, seg, col, cell, axis, glow) => lathe(x, y, z, [[0, 0], [r, 0], [r, h], [0, h]], seg, col, cell, axis, glow);
  const ball = (x, y, z, r, col, glow, o) => { const pr = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; pr.push([Math.cos(a) * r, Math.sin(a) * r * (o && o.sq || 1)]); } lathe(x, y, z, pr, 8, col, null, null, glow, o); };
  // cut-out sprite standing at (x,y) facing the street
  function sprite(name, x, y, z, w, h, col, glow, o) { o = Object.assign({ n: [0, .35, .93] }, o); const s = o.flip ? -1 : 1, c = K(name), uv = s < 0 ? { u0: c.u1, u1: c.u0, v0: c.v0, v1: c.v1 } : c, a = (o.ry || 0), cx = Math.cos(a) * w / 2, sz = Math.sin(a) * w / 2, t = o.tilt || 0; quad(S.cut, [x - cx, y, z + sz], [x + cx, y, z - sz], [x + cx, y + h, z - sz + t], [x - cx, y + h, z + sz + t], uv, col || WHITE, glow, o); }
  // additive light card. facing the street, or flat on the ground when flat = true
  function halo(x, y, z, w, h, col, o) { quad(S.glow, [x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], K('soft'), WHITE, hx(col), o); }
  function shadeUnder(x0, x1, yTop, h, z, a) { face(S.cut, x0, yTop - h, x1, yTop, z, K('shade'), WHITE, null, { a: a === undefined ? .6 : a }); }

  // wall with rectangular or arched holes. holes: {x0,x1,y0,y1,arch}
  function wall(x0, x1, y0, y1, z, holes, cell, col, glow) {
    const W = x1 - x0, H = y1 - y0, u = x => (x - x0) / W, v = y => (y - y0) / H, B = S.op, sh = y => mul(col, .86 + .16 * Math.min(1, v(y) * 1.6));
    const put = (a, b, c, d) => { if (b - a < .002 || d - c < .002) return; const lo = sh(c), hi = sh(d); quad(B, [a, c, z], [b, c, z], [b, d, z], [a, d, z], sub(cell, u(a), u(b), v(c), v(d)), [lo, lo, hi, hi], glow); };
    holes = holes.slice().sort((a, b) => a.x0 - b.x0); let x = x0;
    holes.forEach(h => {
      put(x, h.x0, y0, y1); put(h.x0, h.x1, y0, h.y0); const cx = (h.x0 + h.x1) / 2, r = (h.x1 - h.x0) / 2;
      if (h.arch) { const n = 8, ya = h.y1; for (let i = 0; i < n; i++) { const a0 = Math.PI - i * Math.PI / n, a1 = Math.PI - (i + 1) * Math.PI / n, xa = cx + Math.cos(a0) * r, xb = cx + Math.cos(a1) * r, k = h.arch, y2 = ya + Math.sin(a0) * r * k, y3 = ya + Math.sin(a1) * r * k; const c = sh(y2); quad(B, [xa, y2, z], [xb, y3, z], [xb, y1, z], [xa, y1, z], sub(cell, u(xa), u(xb), v(y2), v(y1)), c, glow); quad(B, [xb, y3, z], [xa, y2, z], [xa, y2, z - .24], [xb, y3, z - .24], cells.white, mul(col, .62), glow); } }
      else { put(h.x0, h.x1, h.y1, y1); quad(B, [h.x0, h.y1, z - .24], [h.x1, h.y1, z - .24], [h.x1, h.y1, z], [h.x0, h.y1, z], cells.white, mul(col, .55), glow); }
      const d = z - .24, c1 = mul(col, .72), rg = h.rg ? [h.rg[0] * col[0], h.rg[1] * col[1], h.rg[2] * col[2]] : null; quad(B, [h.x0, h.y0, z], [h.x0, h.y0, d], [h.x0, h.y1, d], [h.x0, h.y1, z], cells.white, c1, rg); quad(B, [h.x1, h.y0, d], [h.x1, h.y0, z], [h.x1, h.y1, z], [h.x1, h.y1, d], cells.white, c1, rg); quad(B, [h.x0, h.y0, z], [h.x1, h.y0, z], [h.x1, h.y0, d], [h.x0, h.y0, d], cells.white, mul(col, 1), rg);
      x = h.x1;
    });
    put(x, x1, y0, y1);
  }

  // ---------------------------------------------------------------- materials (pooled; programs are shared by cache key)
  const VERT_HEAD = 'attribute vec4 glow; attribute vec4 fx; uniform vec4 uP; varying vec3 vGlow; varying float vStreet;\n'; // uP = night, lit, time, 0
  const GLOWFN = 'float fl = 1.0 - fx.y * (0.5 + 0.5 * sin(uP.z * 9.0 + fx.z * 40.0) * sin(uP.z * 5.3 + fx.z * 17.0)) * 0.55;\n vGlow = pow(glow.rgb, vec3(2.2)) * mix(glow.a, 1.0, uP.x) * uP.y * fl * GAIN;\n';
  const SWAY = 'transformed.x += sin(uP.z * 1.5 + fx.z * 6.283 + position.y * 0.7) * fx.x * 0.16; transformed.z += cos(uP.z * 1.15 + fx.z * 6.283) * fx.x * 0.12;\n';
  // sodium street lamps, baked: warm light low on everything that faces the road, fading with height (night only)
  const STREET = 'vStreet = uP.x * mix(0.3, 1.0, uP.y) * (0.30 + 0.70 * max(normal.z, normal.y * 0.6)) * (0.17 + 0.83 * exp(-max(position.y - 1.0, 0.0) * 0.30)) * smoothstep(-7.0, 0.5, position.z);\n';
  const progs = Object.create(null);
  function lambert(kind, map, U) {
    const m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
    if (kind === 'cut') { m.transparent = true; m.alphaTest = .05; m.side = THREE.DoubleSide; m.forceSinglePass = true; }
    if (!progs[kind]) progs[kind] = function () { };
    m.userData.kind = kind;
    m.onBeforeCompile = sh => {
      sh.uniforms.uP = U;
      sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <color_vertex>', 'vColor = vec4(pow(color.rgb, vec3(2.2)), color.a);\n' + GLOWFN.replace('GAIN', kind === 'sign' ? '1.3' : '1.12')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + SWAY + STREET);
      sh.fragmentShader = 'varying vec3 vGlow; varying float vStreet;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow * sampledDiffuseColor.rgb + diffuseColor.rgb * vec3(0.42, 0.295, 0.185) * vStreet;');
      if (kind === 'cut') sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif\n');
    };
    m.customProgramCacheKey = () => 'pho-house-' + kind;
    return m;
  }
  function glowMat(map, U) {
    const m = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]), transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'attribute vec4 color;\n' + VERT_HEAD + 'varying vec2 vU; varying float vA;\n#include <fog_pars_vertex>\nvoid main(){ vStreet = 0.0;\n vec3 transformed = position; float k = 1.0;\n if (fx.w > 0.5) { float q = fract(uP.z * 0.22 + fx.z); transformed.y += q * 1.05; transformed.x += sin(q * 6.0 + fx.z * 9.0) * 0.12 + (uv.x > -1.0 ? 0.0 : 0.0); k = sin(q * 3.1416) * (1.0 - q * .4); } else {' + SWAY + '}\n' + GLOWFN.replace('GAIN', '1.0') + ' vGlow *= k; vA = color.a; vU = uv;\n vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: 'uniform sampler2D map; varying vec3 vGlow; varying vec2 vU; varying float vA;\n#include <common>\n#include <fog_pars_fragment>\nvoid main(){\n vec3 c = vGlow * texture2D(map, vU).a * vA;\n#ifdef USE_FOG\n #ifdef FOG_EXP2\n  float f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);\n #else\n  float f = smoothstep(fogNear, fogFar, vFogDepth);\n #endif\n c *= 1.0 - f;\n#endif\n gl_FragColor = vec4(c, 0.0);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n}',
    });
    m.uniforms.map.value = map; m.uniforms.uP = U; return m;
  }
  const pool = [];
  function takeMats() { const m = pool.pop(); if (m) return m; const U = { value: new THREE.Vector4(0, 1, 0, 0) }, a = ensureAtlas(); return { U, op: lambert('op', a, U), cut: lambert('cut', a, U), sign: lambert('sign', a, U), glow: glowMat(a, U) }; }

  // ---------------------------------------------------------------- lettering
  const F_PHUDU = "800 $px Phudu,sans-serif", F_DELA = "400 $px 'Dela Gothic One',sans-serif", F_BAR = "700 $px 'Barlow Condensed',sans-serif", F_BVN = "700 $px 'Be Vietnam Pro',sans-serif", F_PAT = "400 $px Pattaya,cursive";
  const setF = (g, f, px) => { g.font = f.replace('$px', px + 'px'); };
  const title = s => s.toLocaleLowerCase('vi').replace(/(^|[\s\-–·&(])(\S)/g, (m, a, b) => a + b.toLocaleUpperCase('vi'));
  function lineBox(g, s) { const m = g.measureText(s); return { s, w: m.width, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; }
  function fitText(g, text, f, W, H, maxLines) { // best size on one or two lines (three for tall boards), with up to 18 % condensing
    setF(g, f, 100); g.textBaseline = 'alphabetic'; g.textAlign = 'center'; /* the ascent of stacked marks is measured from the baseline */ const words = text.split(/\s+/).filter(Boolean), sp = f === F_DELA ? '  ' : ' ', cands = [[words.join(sp)]]; const CAP = lineBox(g, 'ẤH').a, DSC = Math.max(4, lineBox(g, 'Ạ').d);
    if (maxLines > 1) for (let i = 1; i < words.length; i++) cands.push([words.slice(0, i).join(sp), words.slice(i).join(sp)]);
    if (maxLines > 2) { for (let i = 1; i < words.length; i++) for (let j = i + 1; j < words.length; j++) cands.push([words.slice(0, i).join(sp), words.slice(i, j).join(sp), words.slice(j).join(sp)]); if (words.length > 1 && words.length < 6) cands.push(words); }
    let best = null;
    cands.forEach(c => { const ls = c.map(s => lineBox(g, s)), w = Math.max.apply(null, ls.map(l => l.w)); ls.forEach((l, i) => { l.a = Math.max(l.a, i ? CAP * .98 : l.a); l.d = Math.min(Math.max(l.d, 2), DSC * 1.3); }); const h = ls.reduce((s, l) => s + l.a + l.d, 0) + (ls.length - 1) * 7; const sh = H / h, sw = W / w, sz = Math.min(sh, sw * 1.2); const sc = sz * (ls.length > 1 ? .97 : 1); if (!best || sc > best.score) best = { score: sc, k: sz, sx: Math.min(1, sw / sz), ls, h }; });
    return best;
  }
  function putText(g, fit, f, cx, cy, paint) {
    const px = fit.k * 100; let y = cy - fit.h * fit.k / 2; fit.ls.forEach(l => { y += l.a * fit.k; g.save(); g.translate(cx, y); g.scale(fit.sx, 1); setF(g, f, px); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.miterLimit = 2; paint(l.s, px); g.restore(); y += (l.d + 7) * fit.k; });
  }
  const iconCache = {};
  function putIcon(g, t, x, y, s, col) {
    let c = iconCache[t]; if (!c) { c = iconCache[t] = mkCanvas(96, 96); icon(c.getContext('2d'), t); }
    const q = iconCache._t || (iconCache._t = mkCanvas(96, 96)), k = q.getContext('2d'); k.globalCompositeOperation = 'copy'; k.drawImage(c, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = col; k.fillRect(0, 0, 96, 96); g.drawImage(q, x, y, s, s);
  }
  const SUBS = {
    an: ['Ngon · Nóng · Nhanh', 'Có ship tận nhà', 'Bán đến khi hết'], caphe: ['Trứng · Phin · Nâu đá', 'Ngồi bao lâu cũng được'], tap: ['Mỏi mới là vui', 'Mở cửa 5 giờ sáng'], hoc: ['Học đi kẻo muộn', 'Mỗi ngày một trang'], lam: ['Tầng trên đang họp', 'Uy tín · Đúng hẹn'], yeu: ['Bàn hai người', 'Có nến · Có nhạc'], giadinh: ['Cơm nhà là nhất', 'Về ăn cơm'], khoe: ['Tận tâm · Nhẹ tay', 'Uống nhiều nước vào'],
    choi: ['Hát hết mình', 'Cuối tuần thả ga'], tao: ['Nhận làm mọi thứ', 'Hàng tự tay làm'], nghi: ['Đi nhẹ · Nói khẽ', 'Xin đừng bấm chuông'], di: ['Đi là để trở về', 'Xe · Tàu · Máy bay'], mua: ['Hàng mới về', 'Xem không mất tiền'], ban: ['Trăm phần trăm', 'Mát lạnh · Đông vui'], viecnha: ['Làm một loáng là xong', 'Sửa · Giặt · Dọn'], khac: ['Mời vào xem', 'Chuyện gì cũng có'],
  };
  const SIGNSTYLE = { an: [2, 0, 5, 1], caphe: [4, 4, 1, 0], tap: [2, 0, 5], hoc: [0, 1, 5], lam: [1, 0, 5], yeu: [4, 1, 3], giadinh: [0, 5, 4], khoe: [1, 0, 1], choi: [3, 3, 2], tao: [3, 1, 0], nghi: [0, 4, 3], di: [0, 2, 1], mua: [1, 2, 3], ban: [2, 5, 0], viecnha: [5, 0, 1], khac: [0, 1, 5] };
  const FACE = { an: [F_PHUDU, F_DELA, F_PHUDU], caphe: [F_PAT, F_PHUDU], tap: [F_BAR, F_DELA], hoc: [F_BVN, F_PHUDU], lam: [F_BVN, F_BAR], yeu: [F_PAT], giadinh: [F_PHUDU, F_PAT], khoe: [F_BVN, F_BAR], choi: [F_DELA, F_PAT], tao: [F_BAR, F_DELA], nghi: [F_PAT, F_PHUDU], di: [F_BAR, F_BVN], mua: [F_PAT, F_DELA], ban: [F_PHUDU, F_DELA], viecnha: [F_PHUDU, F_BAR], khac: [F_PHUDU, F_BAR] };
  function drawSign(g, w, h, j) {
    const T0 = TYPES[j.type] || TYPES.khac, bg = T0.sign, ink = T0.ink, r = j.r; let f = j.face, text = j.text.trim(); if (f === F_PAT) text = title(text);
    const tall = h > w * 1.3, lines = tall ? 5 : 2; let st = j.style; if (tall && st === 4) st = 0;
    const m = Math.min(w, h), pad = m * .1; let ax = pad * 1.5, ay = pad, aw = w - pad * 3, ah = h - pad * 2, main = ink, back = css(mul(bg, .5)), glowTxt = null, subCol = ink;
    if (st === 0) { R(g, 0, 0, w, h, bg); VG(g, 0, 0, w, h, ['rgba(255,255,255,.14)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.18)']); g.strokeStyle = ink; g.lineWidth = m * .028; g.beginPath(); rr(g, m * .045, m * .045, w - m * .09, h - m * .09, m * .06); g.stroke(); }
    else if (st === 1) { R(g, 0, 0, w, h, '#fffaf0'); VG(g, 0, 0, w, h, ['rgba(255,255,255,.5)', 'rgba(230,215,190,.35)']); main = css(mul(bg, .95)); back = '#ffffff'; subCol = css(mul(bg, .8)); if (tall) { R(g, 0, 0, w, w * .86, bg); putIcon(g, j.type, w * .2, w * .13, w * .6, '#fff'); ay = w * .92; ah = h - ay - pad; } else { R(g, 0, 0, h * .92, h, bg); putIcon(g, j.type, h * .15, h * .19, h * .62, '#ffffff'); ax = h * .92 + pad; aw = w - ax - pad; R(g, 0, h - m * .06, w, m * .06, bg); } }
    else if (st === 2) { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, css(mul(bg, 1.25))); l.addColorStop(.6, bg); l.addColorStop(1, css(mul(bg, .62))); R(g, 0, 0, w, h, l); g.save(); g.globalAlpha = .13; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; PL(g, [w / 2, h * .6, w / 2 + Math.cos(a) * w, h * .6 + Math.sin(a) * w, w / 2 + Math.cos(a + .2) * w, h * .6 + Math.sin(a + .2) * w], '#ffe45c'); } g.restore(); R(g, 0, 0, w, m * .035, '#ffe45c'); R(g, 0, h - m * .035, w, m * .035, '#ffe45c'); }
    else if (st === 3) { R(g, 0, 0, w, h, '#191322'); VG(g, 0, 0, w, h, [css(mix('#191322', bg, .35)), '#140f1c']); glowTxt = T0.glow; g.save(); g.shadowBlur = m * .09; g.shadowColor = T0.glow; g.strokeStyle = css(mix(T0.glow, WHITE, .3)); g.lineWidth = m * .025; g.beginPath(); rr(g, m * .07, m * .07, w - m * .14, h - m * .14, m * .14); g.stroke(); g.restore(); main = css(mix(T0.glow, WHITE, .72)); ax = pad * 1.9; aw = w - ax * 2; ay = pad * 1.4; ah = h - ay * 2; subCol = main; }
    else if (st === 4) { const rn = Pho.rng(j.text); R(g, 0, 0, w, h, '#5a3820'); for (let i = 0, y = 0; y < h; i++) { const q = h / 3; R(g, 0, y, w, q - 1.5, css(mul(i % 2 ? '#6b4426' : '#754b2b', .9 + rn() * .2))); y += q; } for (let i = 0; i < 26; i++) R(g, rn() * w, rn() * h, 20 + rn() * 90, 1, 'rgba(30,14,4,.3)'); g.strokeStyle = '#d9b25e'; g.lineWidth = m * .022; g.strokeRect(m * .05, m * .05, w - m * .1, h - m * .1); main = '#ffe6ae'; back = '#2b170a'; subCol = '#e9c98c'; }
    else { R(g, 0, 0, w, h, bg); if (tall) { R(g, 0, h * .9, w, h * .1, ink); } else if (!j.sub) { R(g, 0, h * .86, w, h * .14, ink === '#ffffff' ? '#ffd23f' : ink); ah = h * .86 - pad * 1.2; } }
    if (j.sub) { const sh = h * .19; if (st === 5) { R(g, 0, h - sh * 1.3, w, sh * 1.3, ink === '#ffffff' ? '#ffd23f' : ink); subCol = css(mul(bg, .8)); } setF(g, F_BVN, sh * .78); g.fillStyle = subCol; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(j.sub, ax + aw / 2, h - sh * (st === 5 ? .62 : .85) - (st === 5 ? 0 : pad * .25), aw); ah -= sh * (st === 5 ? 1.1 : 1.22); }
    if (st === 2) { const o = ah * .06; ay += o; ah -= o * 2; }
    if (!tall && j.icon && st !== 1 && w / h > 3.2) { const s = ah * .82; putIcon(g, j.type, ax, ay + (ah - s) / 2, s, main); ax += s + pad; aw -= s + pad; }
    const fit = fitText(g, text, f, aw, ah, lines);
    putText(g, fit, f, ax + aw / 2, ay + ah / 2, (s, px) => {
      if (glowTxt) { g.shadowBlur = px * .28; g.shadowColor = glowTxt; g.fillStyle = css(glowTxt); g.fillText(s, 0, 0); g.shadowBlur = px * .1; g.fillStyle = main; g.fillText(s, 0, 0); g.shadowBlur = 0; return; }
      if (st === 2) { g.strokeStyle = css(mul(bg, .32)); g.lineWidth = px * .17; g.strokeText(s, 0, 0); g.fillStyle = main; g.fillText(s, 0, 0); return; }
      if (st === 1) { g.fillStyle = main; g.fillText(s, 0, 0); return; }
      g.fillStyle = back; g.fillText(s, px * .04, px * .045); g.fillStyle = main; g.fillText(s, 0, 0);
    });
  }
  function drawPlate(g, w, h, j) { // blue enamel
    RR(g, 0, 0, w, h, h * .1, '#fff'); RR(g, h * .05, h * .05, w - h * .1, h * .9, h * .08, '#12479c'); g.strokeStyle = '#fff'; g.lineWidth = h * .035; g.beginPath(); rr(g, h * .11, h * .11, w - h * .22, h * .78, h * .06); g.stroke();
    const f = j.big ? F_BVN : F_BAR, fit = fitText(g, j.text, f, w - h * .4, h * (j.sub ? .46 : .56), 1); putText(g, fit, f, w / 2, h * (j.sub ? .4 : .5), s => { g.fillStyle = '#fff'; g.fillText(s, 0, 0); }); if (j.sub) { setF(g, F_BVN, h * .15); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(j.sub, w / 2, h * .76, w - h * .3); }
    C(g, h * .16, h / 2, h * .035, '#0a2c66'); C(g, w - h * .16, h / 2, h * .035, '#0a2c66'); if (j.rust) { RG(g, w * .9, h * .95, h * .35, 'rgba(120,60,20,.55)', 'rgba(120,60,20,0)'); RG(g, w * .1, h * .08, h * .22, 'rgba(120,60,20,.5)', 'rgba(120,60,20,0)'); }
  }
  function drawBoard(g, w, h, j) { R(g, 0, 0, w, h, '#f3ead2'); for (let i = 0; i < 4; i++) R(g, 0, i * h / 4, w, 1.5, 'rgba(120,90,50,.35)'); g.strokeStyle = '#b3261c'; g.lineWidth = h * .035; g.strokeRect(h * .06, h * .06, w - h * .12, h * .88); const fit = fitText(g, j.text, F_PHUDU, w - h * .4, h * .48, 1); putText(g, fit, F_PHUDU, w / 2, h * .38, s => { g.fillStyle = '#b3261c'; g.fillText(s, 0, 0); }); setF(g, F_PAT, h * .19); g.fillStyle = '#2f4a6a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(j.sub, w / 2, h * .77, w - h * .3); }

  /* collects the lettering of one house, packs it on one canvas. Quads are written with provisional uv in pixels and rescaled at the end. */
  class Letters {
    constructor() { this.jobs = []; this.quads = []; }
    add(j) { j.pw = Math.round(j.pw); j.ph = Math.round(j.ph); this.jobs.push(j); return j; }
    use(j, setRef, idx) { this.quads.push([j, setRef, idx]); }
    layout() {
      const W = 512, js = this.jobs.slice().sort((a, b) => b.ph - a.ph); let sh = [], bot = 0;
      js.forEach(j => { let s = sh.find(q => q.x + j.pw <= W && q.h >= j.ph); if (!s) { s = { x: 0, y: bot, h: j.ph + 4 }; sh.push(s); bot += s.h; } j.x = s.x; j.y = s.y; s.x += j.pw + 4; });
      this.k = bot > 1024 ? 1024 / bot : 1; this.H = Math.max(64, Math.ceil(Math.min(bot, 1024) / 32) * 32); this.W = W;
      this.quads.forEach(q => { const j = q[0], t = q[1].t, o = q[2] * 8, k = this.k, e = 1; const u0 = (j.x * k + e) / W, u1 = ((j.x + j.pw) * k - e) / W, v0 = ((j.y + j.ph) * k - e) / this.H, v1 = (j.y * k + e) / this.H, a = q[3]; t[o] = u0; t[o + 1] = v0; t[o + 2] = u1; t[o + 3] = v0; t[o + 4] = u1; t[o + 5] = v1; t[o + 6] = u0; t[o + 7] = v1; });
    }
    paint(cv) {
      cv = cv || mkCanvas(this.W, this.H); const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#888'; g.fillRect(0, 0, this.W, this.H);
      this.jobs.forEach(j => { g.save(); g.scale(this.k, this.k); g.translate(j.x, j.y); g.beginPath(); g.rect(0, 0, j.pw, j.ph); g.clip(); (j.draw || drawSign)(g, j.pw, j.ph, j); g.restore(); }); return cv;
    }
  }
  let LT = null; // letters of the house being built
  function signFace(j, a, b, c, d, glow, o) { const idx = S.sign.n; quad(S.sign, a, b, c, d, cells.white, WHITE, glow, o); LT.use(j, S.sign, idx); }
  function signCard(j, x0, y0, x1, y1, z, glow, o) { signFace(j, [x0, y0, z], [x1, y0, z], [x1, y1, z + (o && o.tilt || 0)], [x0, y1, z + (o && o.tilt || 0)], glow, o); }

  // ---------------------------------------------------------------- the house
  const HW = 2.18, pick = (r, a) => a[r() * a.length | 0];
  const BASES = { phap: ['#e6b04a', '#ebc06a', '#dfa850', '#e9cd8c'], baocap: ['#d9ceb0', '#c4c8b2', '#dcc594', '#c2ccc4'], nhaong: ['#9fcfc4', '#f1bfa8', '#f3da92', '#aecde2', '#e8b0a8', '#c8dca8'], moi: ['#f0ece2', '#dad6cd', '#e8dcc8', '#c5ccca'] };
  const TRIMS = { phap: ['#2f6b52', '#2f6b52', '#3b7f86', '#7a3a26'], baocap: ['#4c7f8c', '#5f7a52', '#8a5a3a'], nhaong: ['#8a4a2a', '#2f6b8a', '#39735a', '#d9d9d2'], moi: ['#2a3033', '#8a5a35', '#2a3033'] };
  const lvOf = m => [.42, .66, .92, 1, 1.0][clamp(Math.round(m || 0), -2, 2) + 2];
  function lightOf(e) { const t = TYPES[e.type] || TYPES.khac, m = clamp(Math.round(e.mood || 0), -2, 2); let c = mix(t.glow, WHITE, .35); if (m <= -2) c = mix(c, '#6f8ae0', .62); else if (m === -1) c = mix(c, '#93a0d8', .22); return { col: mul(c, Math.pow(lvOf(m), .6)), raw: m <= -2 ? mix(t.glow, '#5f7ae0', .75) : hx(t.glow), k: lvOf(m) }; }
  const dim = (c, k) => mul(c, Math.pow(Math.max(0, k), .4545)); // scale light linearly although colours are stored in sRGB

  function room(x0, x1, y0, y1, zb, zf, e, L0, frontW, frontZ) {
    const t = e.type in TYPES ? e.type : 'khac', rm = ROOM[t], wc = dim(rm.wall, .22), g = L0.col, o = { day: .42 }, G = (k, tint) => dim([g[0] * tint[0], g[1] * tint[1], g[2] * tint[2]], k), w = hx(rm.wall), fl = hx(rm.floor);
    const side = [G(.32, w), G(.62, w), G(.85, w), G(.45, w)], sideR = [G(.62, w), G(.32, w), G(.45, w), G(.85, w)];
    face(S.op, x0, y0, x1, y1, zb, K('b_' + t), dim(WHITE, .22), g, o);
    quad(S.op, [x0, y0, zf], [x0, y0, zb], [x0, y1, zb], [x0, y1, zf], cells.white, wc, side, o); quad(S.op, [x1, y0, zb], [x1, y0, zf], [x1, y1, zf], [x1, y1, zb], cells.white, wc, sideR, o);
    quad(S.op, [x0, y0, zf], [x1, y0, zf], [x1, y0, zb], [x0, y0, zb], K('floor'), dim(fl, .3), [G(.3, fl), G(.3, fl), G(.75, fl), G(.75, fl)], o);
    quad(S.op, [x0, y1, zb], [x1, y1, zb], [x1, y1, zf], [x0, y1, zf], cells.white, wc, [G(.9, w), G(.9, w), G(.45, w), G(.45, w)], o);
    const fw = frontW || (x1 - x0) * .96, cx = (x0 + x1) / 2; if (e.mood > -2 || t === 'nghi') face(S.cut, cx - fw / 2, y0 + .01, cx + fw / 2, y0 + fw * 208 / 384, frontZ || (zb + zf) * .45, K('f_' + t), dim(WHITE, .22), dim(g, .92), { day: .44 });
  }
  function glassLeaves(x0, x1, y0, y1, z, n, col, L0, o) {
    o = o || {}; const w = (x1 - x0) / n, t = o.t || .05, c = hx(col);
    for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w; if (o.open === i) continue; box(a, y0, z - .03, a + t, y1, z + .03, c, null, 'flr'); box(b - t, y0, z - .03, b, y1, z + .03, c, null, 'flr'); box(a + t, y0, z - .02, b - t, y0 + (o.kick || t), z + .02, c, null, 'ft'); box(a + t, y1 - t, z - .02, b - t, y1, z + .02, c, null, 'fu'); if (o.mid) box(a + t, y0 + (y1 - y0) * o.mid, z - .02, b - t, y0 + (y1 - y0) * o.mid + .035, z + .02, c, null, 'f'); face(S.cut, a + t, y0 + t, b - t, y1 - t, z, K('glass'), WHITE, null, { a: .6 }); }
  }
  function leafDoor(xh, dir, w, y0, y1, z, deg, col, cell) { // hinged leaf, deg 0 = closed, 180 = flat against the wall
    const a = deg * Math.PI / 180, x2 = xh + dir * Math.cos(a) * w, z2 = z + Math.sin(a) * w, c = K(cell || 'louvre'); let p = [xh, z], q = [x2, z2]; if (q[0] < p[0]) { const s = p; p = q; q = s; }
    const cc = mul(col, 1 - .16 * Math.sin(a)); quad(S.op, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c, cc); quad(S.op, [q[0], y0, q[1] - .03], [p[0], y0, p[1] - .03], [p[0], y1, p[1] - .03], [q[0], y1, q[1] - .03], c, mul(cc, .7));
  }
  function pot(x, y, z, r, h, col) { lathe(x, y, z, [[0, 0], [r * .7, 0], [r, h], [r * .85, h], [0, h - .02, hx('#3a2a1e')]], 7, col); }
  function plant(x, y, z, s, kind, r, col) { pot(x, y, z, .16 * s, .26 * s, col || pick(r, ['#b5603a', '#e9e4d8', '#3a6a8a', '#8a4a30'])); const fx = [.25, 0, r(), 0], k = kind || pick(r, ['bush', 'palm', 'bush']); const w = (k === 'palm' ? .95 : .75) * s, h = (k === 'palm' ? .95 : .72) * s, y0 = y + (k === 'palm' ? .22 : .2) * s; sprite(k, x, y0, z - .05, w, h, null, null, { fx, grow: 1, ry: .5 }); sprite(k, x, y0, z + .02, w * .95, h, [.92, .95, .9], null, { fx, grow: 1, ry: -.45, flip: 1 }); if (k === 'bush' && r() < .5) sprite('flowers', x, y0 + h * .3, z + .1, w * .9, h * .55); }
  function acUnit(x, y, z) { box(x - .4, y, z, x + .4, y + .54, z + .3, '#e9e6dc', null, 'lrtu'); face(S.op, x - .4, y, x + .4, y + .54, z + .3, K('ac'), WHITE); stick([x - .3, y - .02, z], [x - .3, y - .02, z + .32], .015, '#6b6b66'); stick([x + .3, y - .02, z], [x + .3, y - .02, z + .32], .015, '#6b6b66'); wire([[x + .36, y + .1, z + .05], [x + .47, y - .2, z + .04], [x + .47, y - .85, z + .03]], .018, '#e9e6dc'); shadeUnder(x - .42, x + .42, y, .5, z + .012, .5); }
  function lantern(x, y, z, s, L) { stick([x, y, z], [x, y - .16 * s, z], .008, '#2a2018'); const g = dim('#ff2a10', .4), c = hx('#d8301a'), g2 = dim('#ff4a18', .62); lathe(x, y - .62 * s, z, [[.1 * s, 0, hx('#c9942e')], [.12 * s, .05 * s], [.23 * s, .15 * s], [.26 * s, .25 * s], [.22 * s, .36 * s], [.11 * s, .45 * s], [.1 * s, .48 * s, hx('#c9942e')]], 8, c, null, null, [g, g, g2, g2], { fx: [0, .12, x * .37 % 1, 0], day: .12 }); for (let i = -1; i < 2; i++) stick([x + i * .04 * s, y - .62 * s, z], [x + i * .045 * s, y - .86 * s, z], .007, '#e8b23a'); halo(x, y - .36 * s, z + .05, 1.6 * s, 1.6 * s, dim('#ff4a1a', .2), { fx: [0, .2, x * .37 % 1, 0] }); }
  function balloon(x, y, z, r, c, ph, y0) { ball(x, y, z, r, c, dim(c, .1), { sq: 1.18, fx: [.35, 0, ph, 0] }); stick([x, y - r * 1.15, z], [x * .9, y0, z], .006, '#f5f5f0'); face(S.cut, x - r * .5, y + r * .2, x - r * .05, y + r * .75, z + r * .92, K('soft'), WHITE, null, { a: .75, fx: [.35, 0, ph, 0] }); }
  function plasticStool(x, y, z, c) { c = hx(c); lathe(x, y, z, [[.19, 0, mul(c, .6)], [.15, .27, mul(c, .9)], [.16, .3, c], [0, .3, mul(c, 1.1)]], 6, c); }
  function motorbike(x, y, z, ry, col, sc) { // the family Wave: step-through scooter bike
    const c = hx(col), d = '#1d2124', m = '#aab2b5';
    withXf(x, y, z, ry, sc || 1, () => {
      [-.62, .62].forEach(a => { lathe(a, .29, -.045, [[.2, 0], [.29, .012], [.29, .078], [.2, .09]], 12, d, null, 'z'); lathe(a, .29, -.01, [[0, 0], [.19, .0], [.21, .02], [0, .03]], 8, m, null, 'z'); lathe(a, .29, -.02, [[.06, 0], [.06, .1], [0, .1]], 6, '#6b7377', null, 'z'); });
      const slab = (pts, w, cc) => { const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; quad(S.op, [q[0], q[1], w], [p[0], p[1], w], [p[0], p[1], -w], [q[0], q[1], -w], cells.white, mul(cc, 1.05)); } for (let i = 1; i < n - 1; i++) { quad(S.op, [pts[0][0], pts[0][1], w], [pts[i][0], pts[i][1], w], [pts[i + 1][0], pts[i + 1][1], w], [pts[i + 1][0], pts[i + 1][1], w], cells.white, cc); quad(S.op, [pts[i + 1][0], pts[i + 1][1], -w], [pts[i][0], pts[i][1], -w], [pts[0][0], pts[0][1], -w], [pts[0][0], pts[0][1], -w], cells.white, mul(cc, .75)); } };
      slab([[-.78, .62], [-.3, .5], [.02, .42], [.02, .54], [-.24, .7], [-.72, .78], [-.86, .74]], .1, c); slab([[.2, .36], [.32, .34], [.52, .86], [.42, .9]], .15, c); slab([[-.1, .3], [.28, .3], [.3, .42], [-.1, .46]], .09, mul(c, .8)); slab([[-.7, .77], [-.2, .69], [.0, .7], [.0, .77], [-.25, .8], [-.72, .86]], .11, hx('#231d1c'));
      slab([[-.24, .2], [.16, .2], [.2, .34], [-.26, .36]], .1, hx('#7d8588')); slab([[.36, .56], [.62, .6], [.84, .5], [.82, .56], [.6, .66], [.4, .64]], .05, c); slab([[.4, .88], [.56, .86], [.58, 1.0], [.44, 1.04]], .09, c); slab([[-.95, .7], [-.84, .68], [-.84, .76], [-.94, .77]], .06, hx('#d8231c'));
      quad(S.op, [.575, .87, .07], [.575, .87, -.07], [.585, .98, -.06], [.585, .98, .06], cells.white, hx('#fff3cf'), dim('#fff0c0', .2), { day: .3 });
      stick([.6, .3, .06], [.44, .92, .06], .018, m); stick([.6, .3, -.06], [.44, .92, -.06], .018, m); stick([.42, 1.0, .3], [.46, 1.02, -.3], .018, d); stick([.4, 1.0, .22], [.44, 1.24, .28], .008, m); stick([.4, 1.0, -.22], [.44, 1.24, -.28], .008, m); ball(.44, 1.26, .3, .05, d); ball(.44, 1.26, -.3, .05, d); stick([-.66, .28, .09], [-.05, .24, .1], .032, m); stick([-.9, .2, .1], [-.5, .25, .1], .042, m); stick([-.62, .29, .07], [-.5, .66, .09], .018, m); stick([-.05, .25, .1], [-.02, .0, .22], .014, d);
    });
    quad(S.cut, [x - .95, y + .012, z + .5], [x + .95, y + .012, z + .5], [x + .95, y + .012, z - .5], [x - .95, y + .012, z - .5], K('soft'), hx('#120c10'), null, { a: .75, n: [0, 1, 0] });
  }
  function umbrella(x, y, z, r, c1, c2, foot) { const n = 8; stick([x, foot, z], [x, y + 1.9, z], .02, '#8a8f92'); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, c = i % 2 ? hx(c1) : hx(c2), top = [x, y + 2.05, z], p = [x + Math.sin(a) * r, y + 1.62, z + Math.cos(a) * r], q = [x + Math.sin(b) * r, y + 1.62, z + Math.cos(b) * r]; quad(S.op, p, q, top, top, cells.white, c); quad(S.op, q, p, top, top, cells.white, mul(c, .5)); } }
  function laundry(x0, x1, y, z, r, n) { stick([x0, y, z], [x1, y, z], .012, '#c9cdd0'); const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const k = 'wash' + (r() * 4 | 0), h = .62 + r() * .12, c = hx(pick(r, ['#f5f2ea', '#5f9ac4', '#e2604c', '#f0c04a', '#7fb08a', '#e79ab4', '#3f5a86', '#f5f2ea'])); face(S.cut, x0 + i * w + .02, y - h, x0 + i * w + .02 + Math.min(.56, w * 1.15), y + .02, z + .01 + i % 2 * .01, K(k), c, dim(c, .035), { hang: 1, n: [0, .3, .95], fx: [.5, 0, r(), 0] }); } }
  function bunting(x0, x1, y, z, r) { const n = 11, cs = ['#e2483a', '#ffd23f', '#4a9ad0', '#6cc07a', '#ff8fb8']; let p0 = null; for (let i = 0; i <= n; i++) { const t = i / n, p = [x0 + (x1 - x0) * t, y - .5 * t * (1 - t), z]; if (p0) { stick(p0, p, .006, '#f0ede4'); const c = hx(cs[i % 5]); quad(S.cut, [(p0[0] + p[0]) / 2, (p0[1] + p[1]) / 2 - .3, z + .02], [(p0[0] + p[0]) / 2, (p0[1] + p[1]) / 2 - .3, z + .02], [p[0], p[1], z], [p0[0], p0[1], z], cells.white, c, dim(c, .05), { hang: 1, fx: [.3, 0, t, 0], n: [0, .2, .98] }); } p0 = p; } }
  function steam(x, y, z, n, k) { for (let i = 0; i < (n || 3); i++) face(S.glow, x - .24, y - .1, x + .24, y + .5, z + i * .02, K('puff'), WHITE, dim('#fff1dc', k || .16), { fx: [0, 0, i / 3 + .07, 1], day: .8 }); }

  // ---- the 20 small things. c = {x,y,z (a free spot on a floor or pavement), w: wall z, top: ceiling y, ground, r, e, L}
  const PROP = {
    meo(c) { if (c.rail) sprite(c.r() < .5 ? 'cat0' : 'cat1', c.x, c.rail + .02, c.zr, .62, c.r() < .5 ? .58 : .46); else sprite('cat0', c.x, c.y, c.z, .52, .52, null, null, { flip: c.r() < .5 }); shadow(c.x, c.y, c.z, .5); },
    cho(c) { sprite('dog', c.x, c.y, c.z, .86, .76, null, null, { flip: c.r() < .5 }); shadow(c.x, c.y, c.z, .8); },
    xemay(c) { if (c.ground) motorbike(c.x, c.y, c.z, (c.r() < .5 ? .25 : Math.PI - .3) + c.r() * .2, pick(c.r, ['#b8202a', '#2456a8', '#2b2f33', '#e9e6de', '#1f7a6a'])); else sprite('gift', c.x, c.y, c.z, .01, .01); },
    hoa(c) { [-.28, .1, .42].forEach((d, i) => { pot(c.x + d, c.y, c.z, .13, .22, ['#b5603a', '#e9e4d8', '#3a6a8a'][i]); sprite('flowers', c.x + d, c.y + .16, c.z + .02, .62, .46, null, null, { fx: [.12, 0, i * .3, 0], grow: 1 }); }); },
    cay(c) { plant(c.x, c.y, c.z, c.ground ? 1.7 : 1.35, 'palm', c.r); },
    den_long(c) { const n = c.ground ? 3 : 2; for (let i = 0; i < n; i++) lantern(c.lx + (i - (n - 1) / 2) * 1.25, c.top - .02 - (i % 2) * .1, c.zl, 1.0); },
    dieu_hoa(c) { acUnit(c.wx, c.wy, c.w); },
    quan_ao(c) { laundry(-1.7, 1.5, c.ground ? c.top - .1 : c.y + 1.98, c.zr - .08, c.r, 6); },
    bong_bay(c) { const cs = ['#e2483a', '#ffc93c', '#4a9ad0', '#ff8fb8', '#6cc07a']; for (let i = 0; i < 5; i++) balloon(c.x + (i - 2) * .26, c.y + 1.75 + (i * 37 % 5) * .13, c.z + (i % 2) * .16, .21, cs[i], i * .21, c.y + .7); },
    sach(c) { const cs = ['#c8553d', '#e0b04a', '#2f6d8f', '#4a8a5a', '#8c4a7a']; box(c.x - .32, c.y, c.z - .16, c.x + .32, c.y + .34, c.z + .16, '#a9743e', K('wood')); for (let i = 0; i < 5; i++) box(c.x - .24 + (i * 31 % 5) * .015, c.y + .34 + i * .075, c.z - .13, c.x + .2 + (i * 17 % 4) * .02, c.y + .41 + i * .075, c.z + .13, cs[i]); },
    may_tinh(c) { const y = c.y + .5; box(c.x - .42, c.y + .44, c.z - .2, c.x + .42, c.y + .5, c.z + .2, '#a9743e', null, 'flrt'); [-.36, .36].forEach(d => stick([c.x + d, c.y, c.z], [c.x + d, c.y + .44, c.z], .025, '#3a2a1e')); box(c.x - .3, y + .1, c.z - .06, c.x + .3, y + .5, c.z - .02, '#15181d', null, 'flrt'); face(S.op, c.x - .27, y + .13, c.x + .27, y + .47, c.z - .015, K('screen'), dim(WHITE, .5), WHITE, { day: .7 }); box(c.x - .22, y, c.z + .04, c.x + .2, y + .025, c.z + .16, '#dfe3e4', null, 'ft'); halo(c.x, y + .3, c.z + .05, 1.3, 1, dim('#5ff0e0', .16)); },
    bia(c) { const x = c.x; [0, 1].forEach(j => box(x - .3, c.y + j * .3, c.z - .2, x + .3, c.y + .28 + j * .3, c.z + .2, ['#d0402f', '#e8a21e'][j])); for (let i = 0; i < 4; i++) cyl(x - .2 + i * .13, c.y + .58, c.z, .045, .2, 5, i % 2 ? '#3a6a3a' : '#7a4a1e'); cyl(x + .55, c.y, c.z, .19, .55, 9, WHITE, K('inox')); },
    banh_sinh_nhat(c) { box(c.x - .34, c.y, c.z - .2, c.x + .34, c.y + .48, c.z + .2, '#a9743e', K('wood'), 'flrt'); sprite('cake', c.x, c.y + .46, c.z + .06, .62, .62, null, dim('#ffcf8a', .25), { n: [0, .2, .98] }); halo(c.x, c.y + .98, c.z + .1, .8, .7, dim('#ffb84a', .55), { fx: [0, .6, .3, 0] }); },
    vot(c) { sprite('vot', c.x, c.y, c.z, .82, .94, null, null, { tilt: -.12 }); },
    mua(c) { umbrella(c.x, c.y - (c.ground ? 0 : .7), c.z, .72, pick(c.r, ['#d8433a', '#2f6fb0', '#e8b23a']), '#f5f0e2', c.y); },
    qua(c) { sprite('gift', c.x - .1, c.y, c.z, .6, .6); sprite('gift', c.x + .34, c.y, c.z + .1, .4, .4, [.6, .85, 1]); shadow(c.x, c.y, c.z, .8); },
    loa(c) { const x = c.wx, y = c.top - .5, z = c.w; [[-.17, -.35], [.17, .35]].forEach(a => { withXf(x + a[0], y, z + .15, a[1], 1, () => lathe(0, 0, 0, [[.05, -.02], [.07, .12], [.2, .36], [.24, .42], [.2, .4, hx('#5f6668')], [.0, .14, hx('#2f3436')]], 9, '#aab3b4', null, 'z')); }); stick([x, y - .3, z], [x, y + .3, z + .06], .025, '#5f6668'); },
    xe_dap(c) { sprite('bike', c.x, c.y, c.z, 1.55, .97, null, null, { ry: .12 }); shadow(c.x, c.y, c.z, 1.5); },
    long_chim(c) { sprite('birdcage', c.lx + .9, c.top - .88, c.zl, .58, .84, null, dim('#ffcf8a', .06), { fx: [.12, 0, .4, 0], hang: 1 }); },
    may_anh(c) { sprite('cam', c.x, c.y, c.z, .84, 1.14); shadow(c.x, c.y, c.z, .5); },
  };
  function shadow(x, y, z, w) { quad(S.cut, [x - w / 2, y + .012, z + .2], [x + w / 2, y + .012, z + .2], [x + w / 2, y + .012, z - .2], [x - w / 2, y + .012, z - .2], K('soft'), hx('#120c10'), null, { a: .7, n: [0, 1, 0] }); }

  function sideWalls(y0, y1, zf, col, r, i, last) {
    const c = mul(desat(col, .35), .93), cl = K(i ? 'pl2' : 'conc'), H = y1 - y0, lo = mul(c, i ? .84 : .62), hi = mul(c, .95);
    const p = (s, z) => s < 0 ? z : -9 + (zf - z), quads = [[-9, -4.5], [-4.5, zf]];
    [-1, 1].forEach(s => {
      const x = s * HW, Q = (z0, z1, a, b, uv, cc, bag, d, gl, o) => s < 0 ? quad(bag || S.op, [x - (d || 0), a, z0], [x - (d || 0), a, z1], [x - (d || 0), b, z1], [x - (d || 0), b, z0], uv, cc, gl, o) : quad(bag || S.op, [x + (d || 0), a, z1], [x + (d || 0), a, z0], [x + (d || 0), b, z0], [x + (d || 0), b, z1], uv, cc, gl, o);
      quads.forEach((q, k) => { const f = (k + i) % 2; Q(q[0], q[1], y0, y1, f ? sub(cl, 0, 1) : { u0: cl.u1, u1: cl.u0, v0: cl.v0, v1: cl.v1 }, [lo, lo, hi, hi]); });
      if (!i) return;
      Q(-9 + r() * 3, -1 - r() * 2, y1 - 2.3, y1, K('stain'), WHITE, S.cut, .012, null, { a: .8 }); box(s < 0 ? x - .04 : x, y0 - .07, -9, s < 0 ? x : x + .04, y0 + .05, zf, mul(c, .8), null, s < 0 ? 'lt' : 'rt');
      const win = r() < .55; if (win) { const z0 = -1.6 - r() * 1.6, w = .62, a = y0 + 1.15, b = a + .78, lit = r() < .6; Q(z0 - w, z0, a, b, cells.white, hx('#2a2f36'), S.op, .012, lit ? dim(pick(r, ['#ffcf8a', '#ffe2b0', '#cfe4ff']), .55) : null, { day: .05 }); const xx = s * (HW + .03); [z0 - w, z0 - w / 2, z0].forEach(z => stick([xx, a, z], [xx, b, z], .025, '#e6e0d2')); stick([xx, a, z0 - w], [xx, a, z0], .03, '#e6e0d2'); stick([xx, b, z0 - w], [xx, b, z0], .03, '#e6e0d2'); box(s < 0 ? x - .3 : x, b + .06, z0 - w - .1, s < 0 ? x : x + .3, b + .1, z0 + .1, '#a9b0ae'); }
      if (r() < .6) { const z = (win ? -7.2 : -3.6) - r() * (win ? 1.6 : 3); if (r() < .6) Q(z, z + 3.1, y0 + .35 + r() * .4, y0 + 1.16 + r() * .4, K('sten' + (r() * 2 | 0)), WHITE, S.cut, .014, null, { a: .82 }); }
      if (r() < .3) { const z = -.5 - r() * .5; Q(z - .8, z, y0 + 1.5, y0 + 2.04, K('ac'), WHITE, S.op, .32); box(s < 0 ? x - .31 : x, y0 + 1.5, z - .8, s < 0 ? x : x + .31, y0 + 2.04, z, '#dedbd0', null, 'fbt'); }
    });
    quad(S.op, [HW, y0, -9], [-HW, y0, -9], [-HW, y1, -9], [HW, y1, -9], K('pl2'), c);
  }
  const SIGN_GLOW = [.6, .5, .66, .95, .5, .6]; // white boards stay low: the street adds bloom
  function boxSign(j, x0, y0, x1, y1, z, d, L) { // framed board standing off the wall, lit from inside or by lamps
    const T0 = TYPES[j.type] || TYPES.khac, k = SIGN_GLOW[j.style] * (.45 + .55 * L.k), g = dim(WHITE, k); box(x0, y0, z, x1, y1, z + d, j.style === 4 ? '#4a2c18' : j.style === 3 ? '#1a1420' : '#dcdad2', null, 'lrtu'); signCard(j, x0, y0, x1, y1, z + d + .002, g, { day: .06, fx: j.style === 3 ? [0, L.k < .5 ? .9 : .25, (x0 + y0) % 1, 0] : FX0 });
    const w = x1 - x0, h = y1 - y0; halo((x0 + x1) / 2, (y0 + y1) / 2, z + d + .12, w * 1.35, h * 2.3, dim(j.style === 1 ? mix(T0.sign, WHITE, .5) : j.style === 3 ? T0.glow : mix(T0.sign, T0.ink, .3), .1 * L.k)); shadeUnder(x0, x1, y0, .32, z + .013, .5);
  }
  const REF = { u: 128 }; // sign pixels per metre
  function signJob(e, w, h, r, extra) { const t = e.type in TYPES ? e.type : 'khac', long = e.sign.length > 11; let f = pick(r, FACE[t]); if (long && f === F_DELA) f = F_PHUDU; const k = Math.min(REF.u, 508 / w); return LT.add(Object.assign({ text: e.sign || '…', type: t, style: pick(r, SIGNSTYLE[t]), face: f, pw: w * k, ph: h * k, icon: r() < .55 }, extra)); }

  function groundFloor(e, ctx, r) {
    const { base, trim, sty } = ctx, H = DIM.GROUND, L = lightOf(e), t = e.type in TYPES ? e.type : 'khac', wc = mix(base, TYPES[t].wall, .4), full = r() < .3, x0 = -1.98, x1 = full ? 1.98 : 1.0, y0 = .26, y1 = 2.68, cell = K(sty === 'moi' ? 'pl0' : pick(r, ['pl0', 'pl1', 'pl2']));
    const rg = dim(L.col, .12), holes = [{ x0, x1, y0, y1, rg }]; if (!full) holes.push({ x0: 1.26, x1: 1.98, y0, y1: 2.24 });
    wall(-HW, HW, 0, H, 0, holes, cell, wc); sideWalls(0, H, 0, wc, r, 0);
    box(-HW, 0, 0, HW, .18, .42, '#b9b2a4', K('conc'), 'flrt'); box(-HW, .18, 0, HW, y0, .2, '#c9c0ae', K('conc'), 'flrt'); // steps
    shadeUnder(-HW, HW, H - .1, .5, .012, .55); face(S.cut, -HW, .26, HW, .9, .011, sub(K('shade'), 0, 1, 1, 0), WHITE, null, { a: .35 });
    room(x0 - .05, x1 + .05, y0, y1 + .12, -2.75, -.24, e, L, full ? 3.9 : 3.35, -1.05);
    { const cx = (x0 + x1) / 2; box(cx - .55, y1 + .02, -1.55, cx + .55, y1 + .07, -1.45, WHITE, null, 'fu', dim(L.col, 1), { day: .5 }); halo(cx, y1 - .3, -1.3, 2.6, 1.6, dim(L.raw, .12 * L.k), { day: .15 }); }
    // roller shutter, folded up by mood
    const drop = e.mood <= -2 ? 1.35 : e.mood === -1 ? .7 : .16 + r() * .22, sc = pick(r, ['#c9ced0', '#8fb3bd', '#7f9f8c', '#c9ced0', '#b0705a']); box(x0, y1 - .02, -.22, x1, y1 + .02, -.02, mul(sc, .7), null, 'fu'); face(S.op, x0, y1 - drop, x1, y1, -.12, sub(K('roller'), 0, 1, 0, Math.min(1, drop / 2.4)), mul(sc, .95)); box(x0, y1 - drop - .05, -.14, x1, y1 - drop, -.1, mul(sc, .6), null, 'fu'); [x0, x1 - .06].forEach(x => box(x, y0, -.16, x + .06, y1, -.08, mul(sc, .75), null, 'flr'));
    if (r() < .4 && e.mood > -2) for (let s = 0; s < 2; s++) for (let i = 0; i < 4; i++) { const a = s ? x1 - .06 - i * .09 : x0 + .06 + i * .09, d = s ? -.09 : .09; const z = i % 2; quad(S.op, [Math.min(a, a + d), y0, s ? (z ? -.02 : .06) : (z ? .06 : -.02)], [Math.max(a, a + d), y0, s ? (z ? .06 : -.02) : (z ? -.02 : .06)], [Math.max(a, a + d), y1 - .05, s ? (z ? .06 : -.02) : (z ? -.02 : .06)], [Math.min(a, a + d), y1 - .05, s ? (z ? -.02 : .06) : (z ? .06 : -.02)], sub(K('louvre'), .1, .4), trim); }
    if (!full) { leafDoor(1.26, 1, .36, y0, 2.24, -.14, 0, trim, 'panel'); leafDoor(1.98, -1, .36, y0, 2.24, -.14, 0, trim, 'panel'); face(S.op, 1.3, 2.3, 1.94, 2.62, .012, K(pick(r, ['vent1', 'vent0'])), mul(wc, .9)); }
    // awning
    const aw = r(), ax1 = full ? 2.08 : 1.12, ay = 2.8, dz = 1.15; if (aw < .72) {
      const st = aw < .5, ac = st ? pick(r, ['#d8433a', '#2f7f6a', '#2f6fb0', '#e8922e']) : pick(r, ['#7f98a0', '#a8604a', '#6f8f7a']), y2 = ay - .42, C0 = K(st ? 'stripe' : 'corr'), sh = [mul(ac, 1.12), mul(ac, 1.12), mul(ac, .8), mul(ac, .8)], ug = dim(L.raw, .26 * L.k); const cc = st ? sh.map(c => mix(c, WHITE, .12)) : sh;
      quad(S.op, [-2.08, y2, dz], [ax1, y2, dz], [ax1, ay, .02], [-2.08, ay, .02], C0, cc); quad(S.op, [ax1, y2 - .02, dz], [-2.08, y2 - .02, dz], [-2.08, ay - .02, .02], [ax1, ay - .02, .02], C0, mul(ac, .55), ug); if (st) { const n = 12, w = (ax1 + 2.08) / n; for (let i = 0; i < n; i++) { const a = -2.08 + i * w, c = i % 2 ? hx('#fff8ea') : hx(ac); face(S.op, a, y2 - .14, a + w, y2, dz + .004, cells.white, c, dim(L.raw, .05)); quad(S.op, [a + w * .2, y2 - .19, dz + .004], [a + w * .8, y2 - .19, dz + .004], [a + w, y2 - .14, dz + .004], [a, y2 - .14, dz + .004], cells.white, c, dim(L.raw, .05)); } } else box(-2.08, y2 - .06, dz - .03, ax1, y2, dz + .02, mul(ac, .7), null, 'flr'); [-2.02, ax1 - .06].forEach(x => { stick([x, ay - .75, .02], [x, y2, dz - .03], .018, '#5f6668'); });
    }
    // the big sign
    const sx = 2.12, sy0 = 2.9, sy1 = 3.6, long = e.sign.length > 13, j = signJob(e, sx * 2, sy1 - sy0, r, { sub: !long && r() < .7 ? pick(r, SUBS[t]) : null }); j.style === 1 && (j.sub = null); boxSign(j, -sx, sy0, sx, sy1, .03, .16, L);
    if (j.style === 0 || j.style === 4 || j.style === 5) [-1.2, 0, 1.2].forEach(x => { wire([[x, sy1 + .02, .1], [x, sy1 + .12, .3], [x, sy1 + .04, .46]], .012, '#2b2f31'); lathe(x, sy1 - .06, .46, [[.09, 0], [.03, .09], [0, .1]], 6, '#2b2f31'); halo(x, sy1 - .22, .24, 1.2, .6, dim('#ffd9a0', .1 * L.k)); });
    // number plate
    const d = ctx.lot.day.split('-'), pj = LT.add({ draw: drawPlate, text: (+d[2]) + '/' + (+d[1]), pw: 104, ph: 62 }), px = full ? 1.86 : 1.13, py = 1.72; box(px - .23, py, .012, px + .23, py + .275, .035, '#e9e9ea', null, 'lrtu'); signCard(pj, px - .23, py, px + .23, py + .275, .037, dim(WHITE, .16), {});
    box(-2.14, 1.25, .01, -1.86 - .0, 1.62, .1, '#8e8a80', null, 'lrtu'); face(S.op, -2.14, 1.25, -1.86, 1.62, .1, K('meter'), WHITE); wire([[-2.05, 1.62, .05], [-2.05, 2.8, .05]], .014, '#22262a');
    // light on the pavement
    { const G = dim(L.raw, .62 * L.k), y = DIM.WALK_Y + .022; quad(S.glow, [x0 - .9, y, 3], [x1 + .9, y, 3], [x1 + .9, y, .42], [x0 - .9, y, .42], K('spill'), WHITE, G); quad(S.glow, [x0 - .1, .275, .2], [x1 + .1, .275, .2], [x1 + .1, .275, -.2], [x0 - .1, .275, -.2], cells.fan, WHITE, dim(L.raw, .22 * L.k)); halo((x0 + x1) / 2, 1.5, .5, 4.6, 3.8, dim(L.raw, .06 * L.k)); }
    quad(S.cut, [-HW, .175, .95], [HW, .175, .95], [HW, .175, .42], [-HW, .175, .42], K('shade'), WHITE, null, { a: .5, n: [0, 1, 0] });
    sidewalk(t, e, r, L, full);
    const c = { ground: true, r, e, L, y: DIM.WALK_Y, z: .95, w: .02, top: aw < .72 ? 2.36 : 2.72, zl: aw < .72 ? 1.0 : .5, lx: (x0 + x1) / 2, zr: 1.05, wx: full ? -1.4 : 1.62, wy: 2.3 }; const spots = [[1.55, .9], [-1.5, 1.15], [.35, 1.2]]; const used = {};
    (e.props || []).slice(0, 3).forEach((p, i) => { if (!PROP[p] || used[p]) return; used[p] = 1; const big = p === 'xemay' || p === 'xe_dap'; c.x = big ? .95 : spots[i][0]; c.z = big ? .98 : spots[i][1]; if (p === 'dieu_hoa') { c.wx = 1.62; c.wy = full ? 3.62 : 3.62; acUnit(-1.5, 3.62 - 3.62 + 1.9 + .0, -9); PROP.dieu_hoa({ wx: 1.55, wy: 2.28 + (full ? 0 : 0), w: .02 }); return; } PROP[p](c); });
    if (e.mood >= 1 && !used.hoa) plant(-1.95, DIM.WALK_Y, .72, 1.05, 'bush', r);
    if (e.mood >= 2) bunting(-2.1, 2.1, 2.86, .5, r);
  }
  function sidewalk(t, e, r, L, full) { // furniture that spills out of the shop
    const y = DIM.WALK_Y, tb = (x, z, c, h, w) => { box(x - w, y + h - .05, z - w * .8, x + w, y + h, z + w * .8, c); [-1, 1].forEach(a => [-1, 1].forEach(b => stick([x + a * w * .8, y, z + b * w * .6], [x + a * w * .8, y + h - .05, z + b * w * .6], .02, mul(c, .6)))); shadow(x, y, z, w * 3); };
    if (e.mood <= -2) return;
    if (t === 'an' || t === 'ban') { const c = t === 'an' ? '#3f86c4' : '#e0a83a'; tb(-1.05, .95, c, .46, .34); plasticStool(-1.68, y, 1.0, '#d6332a'); plasticStool(-.42, y, .92, '#2a6fd6'); plasticStool(-1.1, y, 1.42, '#d6332a'); lathe(-1.15, y + .46, .95, [[.05, 0], [.11, .08], [.09, .07, hx('#d9913f')], [0, .06, hx('#d9913f')]], 7, '#f7f4ea'); cyl(-.9, y + .46, .9, .035, .16, 5, t === 'an' ? '#c8281e' : '#f2b52e'); if (t === 'an') { steam(-1.15, y + .62, .98, 3, .13); steam(-1.42, 1.72, -.75, 4, .13); } else cyl(-1.05, y + .46, 1.1, .04, .14, 6, '#f2b52e', null, null, dim('#ffb52e', .1)); }
    else if (t === 'caphe') { tb(-1.2, 1.0, '#8a5a35', .5, .28); [[-1.72, 1.05], [-.68, 1.05]].forEach(p => { box(p[0] - .16, y + .26, p[1] - .16, p[0] + .16, y + .31, p[1] + .16, '#a9703c'); [-.12, .12].forEach(a => [-.12, .12].forEach(b => stick([p[0] + a, y, p[1] + b], [p[0] + a, y + .28, p[1] + b], .018, '#5f3c1e'))); }); cyl(-1.22, y + .5, 1.0, .05, .1, 6, '#f7f2e6'); steam(-1.22, y + .66, 1.02, 2, .1); }
    else if (t === 'khoe') { const x = full ? -1.7 : 1.62, yy = 2.62; box(x - .28, yy - .0, .5, x + .28, yy + .02, .62, '#e9f3ec', null, 'f'); [[-.09, -.28, .09, .28], [-.28, -.09, .28, .09]].forEach(b => box(x + b[0], yy + b[1] + .1, .5, x + b[2], yy + b[3] + .1, .62, '#12a85a', null, 'flrtu', dim('#3dff9a', .9 * L.k), { day: .25 })); stick([x, yy + .1, .02], [x, yy + .1, .5], .025, '#8b9598'); halo(x, yy + .1, .7, 1.7, 1.7, dim('#2fff8f', .24 * L.k)); }
    else if (t === 'mua') { const x = -1.45; stick([x - .4, y, 1.1], [x - .4, y + 1.25, 1.1], .02, '#b9bfc2'); stick([x + .4, y, 1.1], [x + .4, y + 1.25, 1.1], .02, '#b9bfc2'); laundry(x - .42, x + .42, y + 1.25, 1.12, r, 3); shadow(x, y, 1.1, 1.1); }
    else if (t === 'viecnha') { cyl(-1.6, y, 1.0, .19, .3, 8, '#2f86c8'); cyl(-1.2, y, 1.15, .16, .24, 8, '#d8433a'); shadow(-1.4, y, 1.05, 1.1); }
    else if (t === 'di') { box(-1.75, y + .04, .85, -1.35, y + .66, 1.1, '#e8a83a'); box(-1.3, y + .04, .95, -.98, y + .5, 1.15, '#2f7f6a'); shadow(-1.4, y, 1, 1.2); }
    else if (t === 'choi') { box(-1.95, y, .5, -1.5, y + 1.15, .85, '#2a1a40'); face(S.op, -1.9, y + .55, -1.55, y + 1.05, .856, K('screen'), dim(WHITE, .4), WHITE, { day: .4, fx: [0, .5, .4, 0] }); halo(-1.72, y + .8, 1, 1.4, 1.4, dim('#c46bff', .2)); }
    else if (t === 'tao') { box(-1.9, y, .75, -1.2, y + .4, 1.15, '#a9834e', K('wood')); stick([-1.7, y + .4, .9], [-1.3, y + 1.1, .8], .03, '#e8662a'); shadow(-1.55, y, 1, 1.1); }
  }

  function upperFloor(e, i, y, ctx, r, top) {
    const { base, trim, sty, oz } = ctx, H = DIM.FLOOR, L = lightOf(e), t = e.type in TYPES ? e.type : 'khac', wc = mix(base, TYPES[t].wall, .42), mood = clamp(Math.round(e.mood || 0), -2, 2), z = oz, YB = y + H;
    const place = r() < .3 && e.sign.length < 15 && Math.max.apply(null, e.sign.split(/\s+/).map(w => w.length)) < 6 ? 'v' : r() < .52 ? 'band' : 'balc', X0 = -2.0, X1 = place === 'v' ? 1.32 : 2.0, mx = u => (X0 + X1) / 2 + u * (X1 - X0) / 2, plan = pick(r, sty === 'phap' ? ['ba', 'doi', 'vom', 'ba'] : sty === 'baocap' ? ['doi', 'vent', 'ban', 'doi'] : sty === 'moi' ? ['kinh', 'kinh', 'vent', 'ban'] : ['ban', 'vom', 'doi', 'kinh']);
    const yt = y + (place === 'band' ? 2.32 : 2.48), rg = dim(L.col, .12), H0 = (u0, u1, a, b, ar) => ({ x0: mx(u0), x1: mx(u1), y0: y + a, y1: b, arch: ar || 0, rg }), hs = []; let door = true;
    if (plan === 'ba') [-.98, -.27, .44].forEach(u => hs.push(H0(u, u + .54, .14, yt - .3, .55))); else if (plan === 'vom') hs.push(H0(-.98, -.4, .85, yt - .36, .7), H0(-.27, .27, .14, yt - .36, .8), H0(.4, .98, .85, yt - .36, .7)); else if (plan === 'doi') hs.push(H0(-.9, -.2, .14, yt), H0(.08, .92, .86, yt)); else if (plan === 'ban') hs.push(H0(-.78, .78, .14, yt)); else if (plan === 'vent') hs.push(H0(-.94, -.38, .3, yt - .04), H0(-.2, .94, .14, yt)); else hs.push(H0(-.96, .96, .14, yt));
    const cell = K(sty === 'moi' ? 'pl0' : sty === 'baocap' ? pick(r, ['pl2', 'pl1']) : pick(r, ['pl0', 'pl1', 'pl0']));
    wall(-HW, HW, y, YB, z, hs, cell, wc); sideWalls(y, YB, z, wc, r, i); quad(S.op, [-HW, YB, z], [HW, YB, z], [HW, YB, -9], [-HW, YB, -9], K('conc'), hx('#b5b0a6'));
    room(-2.1, 2.1, y + .1, y + 2.72, z - 2.05, z - .24, e, L, 3.7, z - 1.0);
    { box(-.5, y + 2.62, z - 1.3, .5, y + 2.67, z - 1.2, WHITE, null, 'fu', dim(L.col, 1), { day: .5 }); }
    if (i === 1 && z > .01) { quad(S.op, [-HW, y, 0], [HW, y, 0], [HW, y, z], [-HW, y, z], cells.white, mul(wc, .5)); }
    // floor ledge and shading
    const lc = sty === 'moi' ? mul(wc, .92) : mix(wc, WHITE, .5); box(-HW, y - .12, z - .02, HW, y + .07, z + .13, lc, K('conc'), 'flrtu'); if (sty === 'phap') box(-HW, y - .2, z - .02, HW, y - .12, z + .07, mul(lc, .92), null, 'fu'); if (i > 1) shadeUnder(-HW, HW, y - .12, .55, z + .011, .5); face(S.cut, -HW, y + .07, HW, y + .5, z + .011, sub(K('shade'), 0, 1, 1, 0), WHITE, null, { a: .28 });
    if (sty === 'phap') [-HW, HW - .2].forEach(x => { box(x, y + .07, z, x + .2, YB - .2, z + .05, lc, null, 'flr'); box(x - .0, YB - .36, z, x + .2, YB - .28, z + .09, lc, null, 'flru'); });
    if (sty !== 'moi') face(S.cut, -HW + r(), YB - 2.1, -HW + 1.6 + r() * 1.4, YB - .1, z + .012, K('stain'), WHITE, null, { a: .55 });
    // window filling
    const shut = sty === 'phap' || (sty === 'baocap' && r() < .6) || (sty === 'nhaong' && r() < .35), open = mood <= -2 ? 26 : mood === -1 ? 78 : 150 + r() * 20;
    hs.forEach((h, k) => {
      const w = h.x1 - h.x0, isV = plan === 'vent' && k === 0, zz = z - .12, yy = h.arch ? h.y1 + .02 : h.y1; halo((h.x0 + h.x1) / 2, (h.y0 + yy) / 2, z + .3, w * 1.9 + .5, (yy - h.y0) * 1.7, dim(L.raw, .07 * L.k));
      if (isV) { const vn = 'vent' + (ctx.vent % 3), n = 2; for (let a = 0; a < n; a++) for (let b = 0; b < 3; b++) face(S.cut, h.x0 + a * w / n, h.y0 + b * (h.y1 - h.y0) / 3, h.x0 + (a + 1) * w / n, h.y0 + (b + 1) * (h.y1 - h.y0) / 3, z - .06, K(vn), mul(wc, 1.02), dim(L.raw, .02)); return; }
      if (h.arch) { const n = 10, cx = (h.x0 + h.x1) / 2, R0 = w / 2, fc = shut ? trim : hx('#efe9da'); for (let q = 1; q < 4; q++) { const a = q * Math.PI / 4; stick([cx, h.y1, zz], [cx + Math.cos(a) * R0, h.y1 + Math.sin(a) * R0 * h.arch, zz], .02, fc); } box(h.x0, h.y1 - .03, zz - .02, h.x1, h.y1 + .03, zz + .03, fc, null, 'fut'); for (let q = 0; q < n; q++) { const a0 = q * Math.PI / n, a1 = (q + 1) * Math.PI / n, r1 = R0 + .1; const P = (a, rr2) => [cx + Math.cos(a) * rr2, h.y1 + Math.sin(a) * (R0 * h.arch + rr2 - R0), z + .04]; quad(S.op, P(a0, R0), P(a0, r1), P(a1, r1), P(a1, R0), cells.white, lc, null, { n: [0, 0, 1] }); } }
      if (shut) {
        if (w > 1.7) { glassLeaves(h.x0, h.x1, h.y0, h.y1, zz, 4, mul(trim, .95), L, { open: mood >= 0 ? 1 : -1, kick: .5 }); }
        const lw = Math.min(w / 2, .62), a2 = mood <= -2 ? 8 : open - r() * 14; { const tri = plan === 'ba' || plan === 'vom', o1 = tri && k > 0 ? Math.min(open, 102) : open, o2 = tri && k < hs.length - 1 ? Math.min(a2, 98) : a2; leafDoor(h.x0, 1, lw, h.y0, h.y1, z + .03, o1, trim); leafDoor(h.x1, -1, lw, h.y0, h.y1, z + .03, o2, trim); } if (w <= 1.7 && r() < .6 && mood > -2) { const q = h.y0 + .0; for (let a = 1; a < 6; a++) stick([h.x0 + a * w / 6, q, zz], [h.x0 + a * w / 6, h.y1, zz], .011, '#3a3f3f'); }
      } else glassLeaves(h.x0, h.x1, h.y0, h.y1, zz, Math.max(2, Math.round(w / .85)), sty === 'moi' ? '#2a3033' : mix(trim, WHITE, .1), L, { open: mood >= 1 && h.y0 < y + .5 ? 1 : -1, t: .055, mid: r() < .5 ? .72 : 0, kick: h.y0 < y + .5 && sty !== 'moi' ? .38 : 0 });
      if (h.y0 > y + .5) box(h.x0 - .08, h.y0 - .08, z, h.x1 + .08, h.y0, z + .12, lc, null, 'flrtu'); if (!h.arch && sty !== 'moi') { box(h.x0 - .1, h.y1 + .0, z, h.x1 + .1, h.y1 + .07, z + .12, lc, null, 'flrtu'); shadeUnder(h.x0 - .1, h.x1 + .1, h.y1, .16, z + .012, .4); }
      if (mood <= 0 && r() < (mood < 0 ? .9 : .3)) { const cw = w * (mood < 0 ? .62 : .3); face(S.cut, h.x0, h.y0, h.x0 + cw, h.y1, z - .3, K('curtain'), pick(r, ['#c9a08a', '#8fa6b5', '#c7b58a', '#a98aa6'].map(hx)), dim(L.raw, .06 * L.k)); }
    });
    // balcony
    const bal = mood >= -2 && (plan !== 'vom' || r() < .8), bz = z + (plan === 'kinh' && sty === 'moi' ? .62 : .82), bx = 2.0, rh = .92, by = y + .07; let railZ = z + .16, railTop = null;
    if (bal) {
      box(-bx, y - .1, z, bx, by, bz, mul(lc, .97), K('conc'), 'flrtu'); shadeUnder(-bx, bx, y - .12, 1.0, (i > 1 || z > .01 ? z : 0) + .013, .55);
      const kind = sty === 'phap' ? pick(r, ['balus', 'rail1', 'rail1']) : sty === 'moi' ? pick(r, ['glass', 'rail0', 'vent']) : pick(r, ['rail1', 'rail2', 'rail0', 'balus']), zr = bz - .05; railZ = zr; railTop = by + rh;
      const rc = kind === 'balus' ? mix(wc, WHITE, .6) : sty === 'nhaong' && r() < .4 ? hx('#dfe5e6') : mul(pick(r, ['#3a5a50', '#2f3a40', '#6b4a35', '#3f6f7a']), 1);
      const pan = (a, b, cellN, c, k) => { const n = Math.max(1, Math.round((b[0] - a[0] + Math.abs(b[2] - a[2])) / 1.2)); for (let q = 0; q < n; q++) { const u = q / n, v = (q + 1) / n, p = [a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u], s = [a[0] + (b[0] - a[0]) * v, a[2] + (b[2] - a[2]) * v]; quad(S.cut, [p[0], by, p[1]], [s[0], by, s[1]], [s[0], by + rh - .04, s[1]], [p[0], by + rh - .04, p[1]], K(cellN), c, null, k); } };
      if (kind === 'glass') { pan([-bx + .04, 0, zr], [bx - .04, 0, zr], 'glass', WHITE, { a: .8 }); } else if (kind === 'vent') { for (let q = 0; q < 5; q++) face(S.cut, -bx + q * .8, by, -bx + (q + 1) * .8, by + .82, zr, K('vent' + ctx.vent % 3), lc, null); } else { pan([-bx + .04, 0, zr], [bx - .04, 0, zr], kind, rc); pan([-bx + .04, 0, z], [-bx + .04, 0, zr], kind, mul(rc, .8)); pan([bx - .04, 0, zr], [bx - .04, 0, z], kind, mul(rc, .8)); }
      const tr = kind === 'balus' || kind === 'vent' ? .07 : .028, tc = kind === 'glass' ? hx('#cfd6d8') : rc; box(-bx, by + rh - .05, zr - tr, bx, by + rh + .01, zr + tr, tc, null, 'flrtu'); [-bx, bx - tr * 2].forEach(x => box(x, by + rh - .05, z, x + tr * 2, by + rh + .01, zr, tc, null, 'flrtu')); if (kind === 'balus') [-bx, bx - .16].forEach(x => box(x, by, zr - .08, x + .16, by + rh + .08, zr + .08, tc, null, 'flrt'));
      if (sty === 'baocap' && r() < .5 && place !== 'balc') { const cy = by + rh, ch = 1.32, cc = hx('#8fa0a4'); for (let q = 0; q < 3; q++) face(S.cut, -bx + q * bx * 2 / 3, cy, -bx + (q + 1) * bx * 2 / 3, cy + ch, zr, K('cage'), cc); quad(S.cut, [-bx, cy, z], [-bx, cy, zr], [-bx, cy + ch, zr], [-bx, cy + ch, z], K('cage'), mul(cc, .8)); quad(S.cut, [bx, cy, zr], [bx, cy, z], [bx, cy + ch, z], [bx, cy + ch, zr], K('cage'), mul(cc, .8)); quad(S.op, [-bx - .08, cy + ch - .02, zr + .22], [bx + .08, cy + ch - .02, zr + .22], [bx + .08, cy + ch + .2, z], [-bx - .08, cy + ch + .2, z], K('corr'), hx(pick(r, ['#a8604a', '#7f98a0', '#7d9a86']))); }
    } else [-1, 1].forEach(s => { const x = s * 1.25; box(x - .55, y + .5, z, x + .55, y + .72, z + .26, lc, null, 'flrtu'); sprite('flowers', x, y + .66, z + .18, 1.1, .5); });
    if (plan === 'kinh' && sty === 'moi') { for (let q = 0; q < 7; q++) { const x = X0 + .12 + q * .13; box(x, y + .07, z + .02, x + .05, yt + .12, z + .14, '#9a6538', null, 'flr'); } if (r() < .6) sprite('vine', .4, by - .26, bz + .03, 2.4, .72, null, null, { fx: [.12, 0, r(), 0], hang: 1 }); }
    // sign of this floor
    const hang = e.sign.length <= 18; let j;
    if (place === 'v') { j = signJob(e, .78, 2.17, r, { pw: 158, ph: 440 }); boxSign(j, 1.36, y + .3, 2.14, y + 2.47, bal ? bz + .0 : z + .3, .12, L); }
    else if (place === 'band') { const w = clamp(e.sign.length * .26, 2.5, 4.0); j = signJob(e, w, .52, r); boxSign(j, -w / 2, y + 2.46, w / 2, y + 2.98, z + .1, .12, L); }
    else { const w = clamp(e.sign.length * .27, 2.3, 3.7), yy = bal ? by + .1 : y + .35, zz = bal ? bz + .0 : z + .3; j = signJob(e, w, .7, r); boxSign(j, -w / 2, yy, w / 2, yy + .7, zz, .07, L); }
    if (r() < .34) { // small projecting box with the pictogram
      const s = r() < .5 ? -1 : 1, x = s * 2.02, yy = y + 1.62, za = z + .12, zb2 = z + .66, T0 = TYPES[t], c = hx(T0.sign), gl = dim(mix(T0.sign, WHITE, .1), .7 * L.k), ig = dim(WHITE, .85 * L.k); if (!(place === 'v' && s > 0)) { box(x - .06, yy, za, x + .06, yy + .54, zb2, c, null, 'flrtu', gl, { day: .1 }); [-1, 1].forEach(q => { const xx = x + q * .064, C0 = K('i_' + t); if (q < 0) quad(S.cut, [xx, yy + .04, za + .04], [xx, yy + .04, zb2 - .04], [xx, yy + .5, zb2 - .04], [xx, yy + .5, za + .04], C0, hx(T0.ink), ig, { day: .1 }); else quad(S.cut, [xx, yy + .04, zb2 - .04], [xx, yy + .04, za + .04], [xx, yy + .5, za + .04], [xx, yy + .5, zb2 - .04], C0, hx(T0.ink), ig, { day: .1 }); }); stick([x, yy + .46, z], [x, yy + .46, za], .02, '#5f6668'); halo(x, yy + .27, zb2 + .05, .9, 1, dim(T0.sign, .22 * L.k)); }
    }
    // life on the balcony
    const zc = bal ? z + .42 : z + .1, c = { r, e, L, y: bal ? by : y + .08, z: zc, w: z + .02, top: bal ? YB - .14 : YB - .2, zl: bal ? bz - .12 : z + .45, lx: 0, zr: bal ? bz - .1 : z + .35, rail: railTop, wx: place === 'v' ? -1.62 : 1.62, wy: bal ? y + 1.3 : y + 1.4 }; const spots = [1.5, -1.5, .25]; if (place === 'v') spots[0] = 1.0; const used = {}, raise = place === 'balc' ? .0 : 0;
    (e.props || []).slice(0, 3).forEach((p, k) => { if (!PROP[p] || used[p]) return; used[p] = 1; c.x = spots[k]; if (p === 'xemay') { c.x = spots[k]; toyBike(c); return; } if (p === 'loa' && place === 'band') { c.top = y + 2.45; PROP.loa(c); c.top = bal ? YB - .14 : YB - .2; return; } if (p === 'dieu_hoa') { c.wx = place === 'v' ? -1.65 : (k % 2 ? -1.68 : 1.68); c.wy = y + 1.75; PROP.dieu_hoa(c); return; } c.y = (bal ? by : y + .3) + (place === 'balc' && bal && !{ den_long: 1, quan_ao: 1, long_chim: 1, loa: 1, bong_bay: 1, mua: 1 }[p] ? .42 : 0); if (c.y > by + .3 && !{ den_long: 1, quan_ao: 1, long_chim: 1, loa: 1, meo: 1, bong_bay: 1 }[p]) box(c.x - .42, by, zc - .2, c.x + .42, c.y, zc + .2, '#a9743e', K('wood')); PROP[p](c); });
    if (bal) {
      if (sty !== 'moi' && !used.dieu_hoa && r() < .4 && place !== 'v') acUnit(r() < .5 ? -1.72 : 1.72, y + 1.9, z + .01);
      if (!used.hoa && !used.cay && r() < .55 + mood * .15) { plant(-1.68, by, zc, 1.15, null, r); if (r() < .6) plant(-1.25, by, zc + .1, .8, 'bush', r); }
      if (mood >= 1 && r() < .8) { for (let q = 0; q < 3; q++) sprite('flowers', -1.2 + q * 1.2, by + rh - .16, bz + .02, 1.15, .42); }
      if (!used.quan_ao && mood > -2 && r() < .1) laundry(-1.5, .6, y + 1.95, bz - .25, r, 4);
      if (mood > -2 && r() < .3) { const s = pick(r, ['sil0', 'sil1', 'sil2']), sx = pick(r, [.5, -.5, 1.1]); sprite(s, sx, by, zc - .1, s === 'sil0' ? .9 : 1.2, 1.65, dim(WHITE, .8), dim(L.raw, .1 * L.k), {}); }
    }
    if (mood >= 2) bunting(-2.05, 2.05, place === 'band' ? y + 2.42 : YB - .14, bal ? bz : z + .3, r);
    if (sty === 'phap' && r() < .25 || (mood >= 1 && r() < .2)) sprite('bougain', r() < .5 ? -1.3 : 1.2, by + .35, bz + .05, 1.9, 1.35, null, null, { fx: [.1, 0, r(), 0] });
    return { bal, bz };
  }
  function toyBike(c) { sprite('bike', c.x, c.y, c.z, 1.25, .78); }

  function tank(x, y, z, r, up) { // inox water tank "Tân Á" style
    const c = K('inox'); [-.45, .45].forEach(a => [-.3, .3].forEach(b => stick([x + a, y, z + b], [x + a * .9, y + up, z + b], .03, '#5b6468'))); stick([x - .45, y + up, z + .3], [x + .45, y + up, z + .3], .03, '#5b6468'); stick([x - .45, y + up, z - .3], [x + .45, y + up, z - .3], .03, '#5b6468');
    if (r() < .5) { lathe(x - .78, y + up + .44, z, [[0, 0], [.3, .02], [.43, .14], [.43, .5], [.45, .52], [.43, .54], [.43, 1.02], [.45, 1.04], [.43, 1.06], [.43, 1.42], [.3, 1.54], [0, 1.56]], 12, '#d8dfe2', null, 'x'); face(S.op, x - .4, y + up + .3, x + .4, y + up + .5, z + .435, cells.white, hx('#2456a8')); }
    else lathe(x, y + up, z, [[.5, 0], [.52, .02], [.5, .06], [.5, .55], [.52, .57], [.5, .6], [.5, 1.1], [.3, 1.26], [.1, 1.32], [0, 1.33]], 12, WHITE, c);
    wire([[x + .3, y + up + .1, z + .35], [x + .62, y + up - .1, z + .4], [x + .62, y, z + .4]], .022, '#dfe5e6');
  }
  function antenna(x, y, z) { stick([x, y, z], [x, y + 1.9, z], .018, '#7d868a'); for (let i = 0; i < 5; i++) stick([x - .34 + i * .04, y + 1.8, z - .4 + i * .18], [x + .34 - i * .04, y + 1.8, z - .4 + i * .18], .01, '#9aa3a6'); stick([x, y + 1.8, z - .45], [x, y + 1.8, z + .4], .013, '#9aa3a6'); }
  function rebar(x, y, z, r, h) { box(x - .13, y, z - .13, x + .13, y + h, z + .13, '#b9b4aa', K('conc'), 'flrtb'); [[-.08, -.08], [.08, -.08], [.08, .08], [-.08, .08]].forEach(p => stick([x + p[0], y + h, z + p[1]], [x + p[0] + (r() - .5) * .16, y + h + .62 + r() * .3, z + p[1] + (r() - .5) * .1], .014, '#8a4a2c')); }
  function roofs(y, ctx, r, eTop, extra) {
    const { base, trim, sty, oz, lot } = ctx, today = !!lot.today, wc = mix(base, TYPES[eTop.type in TYPES ? eTop.type : 'khac'].wall, .42), z = ctx.single ? 0 : oz, lc = mix(wc, WHITE, .45); let top = y;
    quad(S.op, [-HW, y + .002, z], [HW, y + .002, z], [HW, y + .002, -9], [-HW, y + .002, -9], K('conc'), hx('#b9b4a8')); box(-HW, y - .1, z - .02, HW, y + .1, z + .18, lc, K('conc'), 'flrtu'); shadeUnder(-HW, HW, y - .1, .5, z + .011, .45);
    const para = (h, c) => { box(-HW, y, z - .12, HW, y + h, z, c || wc, K('pl0'), 'fbtlr'); box(-HW, y, -9, -HW + .12, y + h, z - .12, mul(wc, .9), K('pl2'), 'lrt'); box(HW - .12, y, -9, HW, y + h, z - .12, mul(wc, .9), K('pl2'), 'lrt'); box(-HW - .02, y + h, z - .15, HW + .02, y + h + .06, z + .05, lc, null, 'flrtu'); };
    if (today) { // waiting for the next floor
      para(.32); [[-1.95, z - .2], [1.95, z - .2], [-1.95, -4], [1.95, -4], [0, -4]].forEach(p => rebar(p[0], y, p[1], r, .85 + r() * .15));
      const bam = '#c9a25a', X = [-2.0, -.7, .7, 2.0], zs = z - .75; X.forEach(x => stick([x, y, zs], [x, y + 2.5, zs], .035, bam)); [.9, 1.8].forEach(h => stick([-2.15, y + h, zs + .04], [2.15, y + h, zs + .04], .03, bam)); stick([-2.0, y + .1, zs + .06], [-.7, y + 1.8, zs + .06], .025, bam); stick([2.0, y + .1, zs + .06], [.7, y + 1.8, zs + .06], .025, bam); box(-1.95, y + 1.8, zs - .3, .8, y + 1.85, zs + .2, '#b98a4a', K('wood')); 
      for (let a = 0; a < 3; a++) for (let b = 0; b < 4 - a; b++) box(-1.0 + b * .26 + a * .13, y + .0 + a * .14, z - 1.6, -.76 + b * .26 + a * .13, y + .13 + a * .14, z - 1.2, ['#b5603f', '#c26c48', '#a8533a'][(a + b) % 3]); box(1.0, y + 1.85, zs - .16, 1.0, y + 1.85, zs, WHITE); face(S.cut, -.35, y + .86, .68, y + 1.78, zs + .07, K('curtain'), hx('#3f86c4'), dim('#3f86c4', .03), { a: .92, fx: [.25, 0, .3, 0], hang: 1 });
      // a naked bulb: someone is still here
      wire([[-.7, y + 2.5, zs], [.1, y + 2.28, zs + .1], [.1, y + 2.1, zs + .1]], .008, '#22262a'); ball(.1, y + 2.03, zs + .1, .06, '#fff3cf', dim('#ffe2a0', 1), { day: .2 }); halo(.1, y + 2.03, zs + .16, 1.9, 1.9, dim('#ffc46a', .42)); return y + 2.5;
    }
    const v = r(); let kind = sty === 'phap' ? (v < .55 ? 'ngoi' : 'tran') : sty === 'baocap' ? (v < .6 ? 'ton' : v < .85 ? 'tum' : 'ngoi') : sty === 'nhaong' ? (v < .6 ? 'tum' : v < .85 ? 'ton' : 'ngoi') : (v < .7 ? 'vuon' : 'tum');
    if (kind === 'ngoi') { const zf = z + .5, rg = y + 1.55, zr = z - 2.7, ov = .06, tc = [mul(WHITE, .95), mul(WHITE, .95), WHITE, WHITE]; quad(S.op, [-HW - ov, y + .02, zf], [HW + ov, y + .02, zf], [HW + ov, rg, zr], [-HW - ov, rg, zr], K('tiles'), tc); quad(S.op, [HW + ov, y + .02, zr * 2 - zf], [-HW - ov, y + .02, zr * 2 - zf], [-HW - ov, rg, zr], [HW + ov, rg, zr], K('tiles'), tc); [-1, 1].forEach(s => { const x = s * HW, a = [x, y, s < 0 ? zr * 2 - z : z], b = [x, y, s < 0 ? z : zr * 2 - z], c = [x, rg - .06, zr]; quad(S.op, a, b, c, c, sub(K('pl2'), 0, 1), mul(wc, .92)); }); box(-HW - ov, rg - .05, zr - .1, HW + ov, rg + .08, zr + .1, '#8f4632'); box(-HW - ov, y - .04, zf - .05, HW + ov, y + .03, zf + .02, '#7a4a30'); quad(S.op, [-HW, y - .02, z], [HW, y - .02, z], [HW, y, zf], [-HW, y, zf], cells.white, hx('#5a3a28')); [-1, 1].forEach(s => box(s * HW - .09, rg - .1, zr - .14, s * HW + .09, rg + .3, zr + .14, lc)); if (r() < .6) { box(.7, y + .55, z - 1.35, 1.35, y + 1.6, z - .75, '#c9806a', K('brick')); } else { const wx = -.55; box(wx - .5, y + .3, z - 1.6, wx + .5, y + 1.12, z - .55, wc, null, 'flr'); face(S.op, wx - .34, y + .5, wx + .34, y + 1.0, z - .54, cells.white, hx('#3a3f44'), dim('#ffd08a', .6), { day: .05 }); [-.34, 0, .34].forEach(q => stick([wx + q, y + .5, z - .53], [wx + q, y + 1.0, z - .53], .022, '#efe6d2')); quad(S.op, [wx - .62, y + 1.1, z - .42], [wx + .62, y + 1.1, z - .42], [wx + .62, y + 1.5, z - 2.3], [wx - .62, y + 1.5, z - 2.3], K('tiles'), WHITE); } antenna(-1.5, rg - .1, zr); top = rg + .3; }
    else if (kind === 'tran') { para(.55); for (let i = 0; i < 4; i++) face(S.cut, -HW + .1 + i * 1.0, y + .06, -HW + 1.05 + i * 1.0, y + .56, z + .012, K('balus'), lc); const n = 10; for (let i = 0; i < n; i++) { const a0 = i * Math.PI / n, a1 = (i + 1) * Math.PI / n, x = 0, w = 1.15, P = a => [x + Math.cos(a) * w, y + .6 + Math.sin(a) * .85, z + .01]; quad(S.op, P(a0), P(a1), [x, y + .6, z + .01], [x, y + .6, z + .01], cells.white, wc, null, { n: [0, 0, 1] }); const O = (a, k) => [x + Math.cos(a) * (w + k), y + .6 + Math.sin(a) * (.85 + k), z + .06]; quad(S.op, O(a0, 0), O(a0, .1), O(a1, .1), O(a1, 0), cells.white, lc, null, { n: [0, 0, 1] }); quad(S.op, [O(a0, .1)[0], O(a0, .1)[1], z + .06], [O(a0, .1)[0], O(a0, .1)[1], z - .12], [O(a1, .1)[0], O(a1, .1)[1], z - .12], [O(a1, .1)[0], O(a1, .1)[1], z + .06], cells.white, lc); } lathe(0, y + .98, z + .02, [[.3, 0], [.3, .05], [.22, .06], [0, .05]], 12, lc, null, 'z'); [-2.0, 2.0].forEach(x => { box(x - .16, y, z - .2, x + .16, y + .85, z + .06, lc); ball(x, y + 1.0, z - .07, .16, lc); }); tank(-.9, y, -4.5, r, 1.1); top = y + 1.6; }
    else if (kind === 'ton') { para(.75); const h = 2.1, c = pick(r, ['#3f78a8', '#a8503c', '#4f8a72', '#8b9ba0']); [-2.0, 2.0].forEach(x => [z - .2, -4.6].forEach(zz => stick([x, y, zz], [x, y + h + (zz < -1 ? .5 : 0), zz], .035, '#7d868a'))); quad(S.op, [-HW - .1, y + h, z + .35], [HW + .1, y + h, z + .35], [HW + .1, y + h + .6, -5], [-HW - .1, y + h + .6, -5], K('corr'), hx(c)); quad(S.op, [HW + .1, y + h - .02, z + .35], [-HW - .1, y + h - .02, z + .35], [-HW - .1, y + h + .58, -5], [HW + .1, y + h + .58, -5], K('corr'), mul(c, .42)); box(-HW - .1, y + h - .09, z + .32, HW + .1, y + h, z + .36, mul(c, .75), null, 'f'); laundry(-1.6, 1.6, y + 1.72, z - .7, r, 6); tank(1.1, y + h + .35, -3.6, r, .2); plant(-1.7, y + .75, z - .06, .7, 'bush', r); plant(1.6, y + .75, z - .06, .7, 'palm', r); if (r() < .5) antenna(-1.7, y + h, -2); wire([[-1.0, y + h + .1, -1.2], [-1.0, y + h - .18, -1.2]], .008, '#22262a'); ball(-1.0, y + h - .24, -1.2, .06, '#fff3cf', dim('#ffe2a0', .9), { day: .1 }); halo(-1.0, y + h - .24, -1.1, 1.7, 1.5, dim('#ffc46a', .25)); top = y + h + .6; }
    else if (kind === 'tum') { para(.28); const rc = pick(r, ['rail1', 'rail0', 'rail2']); for (let i = 0; i < 4; i++) face(S.cut, -HW + .06 + i * 1.06, y + .3, -HW + .06 + (i + 1) * 1.06, y + .98, z - .06, K(rc), hx(pick(r, ['#dfe5e6', '#39454a']))); box(-HW, y + .95, z - .09, HW, y + 1.0, z - .03, '#cfd6d8'); const zt = z - 2.0, x0 = -2.0, x1 = .3, h = 2.35; box(x0, y, zt - 3, x1, y + h, zt, mul(wc, 1.02), K('pl0'), 'flr'); box(x0 - .15, y + h, zt - 3.2, x1 + .3, y + h + .14, zt + .45, lc, K('conc')); face(S.op, -1.65, y + .02, -.85, y + 2.0, zt + .012, K('panel'), trim); face(S.op, -.6, y + 1.0, .05, y + 1.75, zt + .012, cells.white, hx('#39414a'), dim('#ffd08a', .5), { day: .05 }); [-.6, -.275, .05].forEach(x => stick([x, y + 1, zt + .02], [x, y + 1.75, zt + .02], .025, '#efe6d2')); shadeUnder(x0, x1, y + h, .5, zt + .014, .5); tank(-1.0, y + h + .14, zt - 1.2, r, .45); if (r() < .5) solar(1.2, y, z - 3); plant(1.65, y + .02, z - .5, 1.5, 'palm', r); plant(1.1, y + .02, z - .45, 1.2, 'bush', r); if (r() < .5) laundry(.45, 2.0, y + 1.8, z - 1.2, r, 3); top = y + h + 1.8; }
    else { para(.5); for (let i = 0; i < 4; i++) { const x = -1.65 + i * 1.1; sprite(i % 2 ? 'bush' : 'palm', x, y + .4, z - .1, 1.2, .85 + r() * .4, null, null, { fx: [.2, 0, r(), 0], grow: 1 }); } sprite('vine', -1.35, y - .32, z + .2, 1.6, .85, null, null, { fx: [.1, 0, .2, 0], hang: 1 }); sprite('vine', 1.5, y - .28, z + .19, 1.3, .8, null, null, { fx: [.1, 0, .7, 0], hang: 1, flip: 1 }); const h = 2.25, wd = '#8f5f38'; [-1.95, 1.95].forEach(x => [z - .5, z - 3].forEach(zz => box(x - .06, y, zz - .06, x + .06, y + h, zz + .06, wd))); box(-2.1, y + h, z - .58, 2.1, y + h + .14, z - .44, wd); box(-2.1, y + h, z - 3.08, 2.1, y + h + .14, z - 2.94, wd); for (let i = 0; i < 8; i++) box(-1.95 + i * .55, y + h + .14, z - 3.4, -1.88 + i * .55, y + h + .24, z - .15, wd); for (let i = 0; i < 9; i++) { const t = i / 8, x = -1.9 + t * 3.8, yy = y + h - .08 - 1.2 * t * (1 - t); ball(x, yy, z - .5, .035, '#fff3cf', dim('#ffe2a0', 1), { day: .1 }); halo(x, yy, z - .45, .5, .5, dim('#ffc46a', .4)); } sag([-1.95, y + h, z - .5], [1.95, y + h, z - .5], .3, 8, .008, '#22262a'); tank(1.0, y, -6.4, r, .9); top = y + h + .3; }
    if (extra && extra.length) extra.slice(-3).forEach((e, i) => { const L = lightOf(e), w = 1.32, x = (i - (Math.min(3, extra.length) - 1) / 2) * 1.42, j = signJob(e, 2.1, .72, r); boxSign(j, x - w / 2, y + .18, x + w / 2, y + .18 + w * .345, z + .2, .08, L); });
    if (r() < .07) { stick([1.9, y + .4, z + .1], [1.9, y + 1.9, z + .75], .02, '#e9e4d8'); sprite('flag', 1.9, y + 1.05, z + .72, .95, .64, null, dim(WHITE, .03), { fx: [.4, 0, .2, 0], hang: 1 }); }
    return top;
  }
  function solar(x, y, z) { lathe(x - .75, y + 1.25, z, [[0, 0], [.2, .01], [.2, 1.49], [0, 1.5]], 9, '#d8dfe2', null, 'x'); for (let i = 0; i < 9; i++) stick([x - .66 + i * .165, y + .35, z + 1.0], [x - .66 + i * .165, y + 1.15, z + .1], .045, '#23284a'); [-.7, .7].forEach(a => { stick([x + a, y, z + 1.05], [x + a, y + 1.1, z], .025, '#9aa3a6'); stick([x + a, y, z - .1], [x + a, y + 1.1, z], .025, '#9aa3a6'); }); }

  function buildHouse(lot, opts, out) {
    const r = Pho.rng('nha' + lot.id), sty = pick(r, ['phap', 'phap', 'baocap', 'nhaong', 'nhaong', 'moi']), n = clamp(lot.entries.length, 1, DIM.MAX_FLOORS), es = lot.entries.slice(0, n), extra = lot.entries.slice(n);
    const oz = r() < .45 && sty !== 'phap' ? .32 : 0, ctx = { lot, sty, base: hx(pick(r, BASES[sty])), trim: hx(pick(r, TRIMS[sty])), oz, vent: r() * 3 | 0, single: n === 1 };
    const dropI = opts.dropId ? lot.entries.findIndex(e => e.id === opts.dropId) : -1, di = dropI < 0 ? -1 : Math.min(dropI, n - 1);
    let y = 0; const ys = [];
    es.forEach((e, i) => {
      if (i === di) S = setB; // from the new floor upwards everything belongs to the drop group
      const fr = Pho.rng(lot.id + '/' + e.id + '/' + i), h = i ? DIM.FLOOR : DIM.GROUND; if (i) upperFloor(e, i, y, ctx, fr); else groundFloor(e, ctx, fr);
      if (i) { stick([-2.12, y + (i === 1 ? -.4 : 0), oz + .06], [-2.12, y + h, oz + .06], .035, '#b9bdb8'); }
      ys.push(y); out.floors.push({ entryId: e.id, y, h }); y += h;
      if (i === 0) { const wr = fr; for (let k = 0; k < 4; k++) sag([-2.2, 3.66 + k * .035, .22 + k * .03], [2.2, 3.68 + k * .03, .24 + k * .03], .03 + wr() * .1, 5, .012, '#1c2023'); }
    });
    extra.forEach(e => out.floors.push({ entryId: e.id, y: ys[n - 1], h: n > 1 ? DIM.FLOOR : DIM.GROUND }));
    if (di >= 0) S = setB; // the roof always travels with the drop
    out.height = roofs(y, ctx, Pho.rng(lot.id + 'mai' + n), es[n - 1], extra); S = setA;
  }

  function plateLabel(lot) { const n = lot.days || 1; return 'NGÕ ' + n + ' NGÀY'; }
  function buildGap(lot, out) {
    const r = Pho.rng('ngo' + lot.id), Y = DIM.WALK_Y, j = LT.add({ draw: drawPlate, text: plateLabel(lot), sub: pick(r, ['phố vắng, không ai kể gì', 'những ngày yên lặng', 'đi thẳng là tới']), big: 1, rust: 1, pw: 300, ph: 112 });
    if (r() < .55) { // narrow alley between two old walls
      const ax0 = -.72, ax1 = .82, D = -8.6, H1 = 3.5, H2 = 4.3, c1 = hx(pick(r, ['#dcb560', '#cfc6a6', '#b9c9bd'])), c2 = hx(pick(r, ['#c9bfa4', '#d9a878', '#a9c0b8']));
      const wallX = (x, y1, c, s) => { const zs = [0, -2.2, -4.4, -6.6, D]; for (let i = 0; i < 4; i++) { const a = 1 - i * .17, b = 1 - (i + 1) * .17, L0 = dim('#ffc27a', [.5, .34, .1, .22][i]), L1 = dim('#ffc27a', [.34, .1, .22, .3][i]), lo = .55; const A = [x, 0, zs[i]], B = [x, 0, zs[i + 1]]; if (s > 0) quad(S.op, A, B, [x, y1, zs[i + 1]], [x, y1, zs[i]], K(i % 2 ? 'pl2' : 'pl1'), [mul(c, a * lo), mul(c, b * lo), mul(c, b), mul(c, a)], [L0, L1, dim(L1, .3), dim(L0, .4)].map(q => [q[0] * c[0], q[1] * c[1], q[2] * c[2]])); else quad(S.op, B, A, [x, y1, zs[i]], [x, y1, zs[i + 1]], K(i % 2 ? 'pl1' : 'pl2'), [mul(c, b * lo), mul(c, a * lo), mul(c, a), mul(c, b)], [L1, L0, dim(L0, .4), dim(L1, .3)].map(q => [q[0] * c[0], q[1] * c[1], q[2] * c[2]])); } };
      wall(-HW, ax0, 0, H1, 0, [], K('pl1'), c1); wall(ax1, HW, 0, H2, 0, [{ x0: 1.18, x1: 1.88, y0: 1.5, y1: 2.6, rg: null }], K('pl2'), c2); wallX(ax0, H1, c1, 1); wallX(ax1, H2, c2, -1);
      [[-HW, H1, -1, c1], [HW, H2, 1, c2]].forEach(a => { const x = a[0]; if (a[2] < 0) quad(S.op, [x, 0, -9], [x, 0, 0], [x, a[1], 0], [x, a[1], -9], K('pl2'), mul(a[3], .85)); else quad(S.op, [x, 0, 0], [x, 0, -9], [x, a[1], -9], [x, a[1], 0], K('pl2'), mul(a[3], .85)); });
      quad(S.op, [ax0, Y, .02], [ax1, Y, .02], [ax1, Y, D], [ax0, Y, D], K('floor'), [hx('#8a857a'), hx('#8a857a'), hx('#4a463f'), hx('#4a463f')], [dim('#ffb866', .16), dim('#ffb866', .16), dim('#ffb866', .1), dim('#ffb866', .1)]); face(S.op, ax0, 0, ax1, 3.4, D, K('brick'), mul(WHITE, .55), dim('#ffb866', .1)); face(S.op, -.3, Y, .42, 2.2, D + .02, K('panel'), hx('#3b7f86'), dim('#ffb866', .16));
      // tiled lean-to roofs on both sides
      quad(S.op, [-HW - .03, H1 - .02, .4], [ax0 + .08, H1 - .02, .4], [ax0 + .08, H1 + 1.1, -2.2], [-HW - .03, H1 + 1.1, -2.2], K('tiles'), WHITE); quad(S.op, [ax0 + .08, H1 + 1.1, -2.2], [ax0 + .08, H1 + 1.1, -2.2], [ax0 + .08, H1, -4.6], [ax0 + .08, H1, .35], K('pl2'), mul(c1, .8)); quad(S.op, [ax0 + .08, H1, -4.8], [-HW, H1, -4.8], [-HW, H1 + 1.1, -2.2], [ax0 + .08, H1 + 1.1, -2.2], K('tiles'), WHITE); box(-HW, H1 - .1, .3, ax0 + .06, H1 - .02, .42, '#7a4a30'); shadeUnder(-HW, ax0, H1 - .02, .7, .012, .6);
      box(ax1, H2, -9, HW, H2 + .12, .12, mix(c2, WHITE, .3), K('conc')); shadeUnder(ax1, HW, H2, .6, .012, .5); sprite('grass', 1.5, H2 + .1, .02, 1.3, .36); sprite('vine', 1.55, H2 - 1.0, .06, 1.25, 1.2, null, null, { fx: [.08, 0, .3, 0], hang: 1 });
      face(S.op, 1.18, 1.5, 1.88, 2.6, -.24, sub(K('b_' + pick(r, ['giadinh', 'khac', 'hoc'])), .33, .7, .3, .95), dim(WHITE, .1), dim('#ffcf8a', .7), { day: .15 }); leafDoor(1.18, 1, .35, 1.5, 2.6, .02, 160, '#3f7f72'); leafDoor(1.88, -1, .35, 1.5, 2.6, .02, 60, '#3f7f72'); halo(1.53, 2.05, .25, 1.6, 1.8, dim('#ffbe72', .14)); box(1.1, 1.42, 0, 1.96, 1.5, .1, mix(c2, WHITE, .3));
      // gate arch over the alley with the plate
      box(ax0 - .02, 2.95, -.12, ax1 + .02, 3.5, .06, mix(c1, WHITE, .25), K('pl0'), 'fubt'); signCard(j, -.68, 3.0, .78, 3.0 + 1.46 * 112 / 300, .075, dim(WHITE, .22), {}); face(S.cut, ax0, .16, ax1, .8, -.01, K('grass'), hx('#555'), null, { a: .0 });
      stick([ax0, 2.72, -.3], [ax0 + .34, 2.8, -.3], .02, '#30363a'); lathe(ax0 + .36, 2.66, -.3, [[.15, 0], [.05, .12], [0, .14]], 7, '#30363a'); ball(ax0 + .36, 2.66, -.3, .055, '#fff3cf', dim('#ffd890', 1), { day: .1 }); halo(ax0 + .36, 2.6, -.2, 2.0, 2.0, dim('#ffb45a', .42), { fx: [0, .35, .7, 0] }); const y = Y + .02; quad(S.glow, [ax0 - .8, y, 2.6], [ax1 + .8, y, 2.6], [ax1 + .8, y, 0], [ax0 - .8, y, 0], K('spill'), WHITE, dim('#ffb45a', .32)); halo(.05, 2.3, -6.4, 1.5, 1.6, dim('#ffb45a', .4));
      motorbike(.02, Y, -3.4, Math.PI / 2 - .12, pick(r, ['#b8202a', '#2456a8', '#1f7a6a']), .95); sprite(r() < .5 ? 'cat0' : 'cat1', -1.35, Y, .42, .56, .5); shadow(-1.35, Y, .42, .5); laundry(ax0 + .02, ax1 - .02, 3.9, -2.6, r, 3); plant(-1.95, Y, .32, 1.15, 'bush', r); box(-1.3, 1.2, .0, -.95, 1.62, .1, '#8e8a80', null, 'lrtu'); face(S.op, -1.3, 1.2, -.95, 1.62, .1, K('meter'), WHITE); face(S.cut, -2.1, 1.85, -.85, 2.2, .013, K('sten0'), WHITE, null, { a: .8 }); wire([[-1.12, 1.62, .04], [-1.12, 3.4, .04]], .015, '#1c2023'); sag([-2.2, 3.62, .5], [2.2, 3.7, .5], .16, 7, .012, '#1c2023'); sag([-2.2, 3.7, .54], [2.2, 3.74, .52], .28, 7, .012, '#1c2023'); out.height = H1 + 1.2;
    } else { // old mossy wall and bougainvillea
      const H = 2.75, c = hx(pick(r, ['#d9b566', '#cfc3a0', '#c9b48c'])); wall(-HW, HW, 0, H, 0, [], K('pl1'), c); [-HW, -.12, HW - .24].forEach(x => { box(x, 0, 0, x + .24, H + .12, .1, mul(c, .97), K('pl2'), 'flrt'); }); box(-HW, H, -.22, HW, H + .1, .12, mix(c, '#7d8a64', .45), K('conc')); quad(S.op, [-HW, 0, -9], [-HW, 0, 0], [-HW, H, 0], [-HW, H, -9], K('pl2'), mul(c, .8)); quad(S.op, [HW, 0, 0], [HW, 0, -9], [HW, H, -9], [HW, H, 0], K('pl2'), mul(c, .8)); quad(S.op, [-HW, Y, 0], [HW, Y, 0], [HW, Y, -9], [-HW, Y, -9], K('conc'), hx('#6f7a55')); quad(S.op, [-HW, 0, -9], [HW, 0, -9], [HW, 3.6, -9], [-HW, 3.6, -9], K('pl2'), mul(c, .6)); face(S.cut, -HW, 0.02, HW, 1.1, .013, sub(K('shade'), 0, 1, 1, 0), hx('#5f7a45'), null, { a: .7 }); shadeUnder(-HW, HW, H, .5, .013, .5); face(S.cut, -1.9, .3, .2, H, .014, K('stain'), WHITE, null, { a: .8 });
      for (let i = 0; i < 26; i++) stick([-HW + .08 + i * .168, H + .1, -.05], [-HW + .06 + i * .168 + r() * .05, H + .2 + r() * .1, -.05 + r() * .04], .012, ['#5f9a7a', '#8ac0c4', '#a9874a'][i % 3]);
      // tree behind the wall
      wire([[1.0, 0, -1.6], [1.15, 2.4, -1.5], [.7, 3.9, -1.2]], .1, '#6b5138'); wire([[1.15, 2.4, -1.5], [1.7, 3.8, -1.0]], .07, '#6b5138'); [[.6, 3.2, -1.0, 2.6, 2.0], [1.5, 2.9, -.7, 2.3, 1.8], [-.3, 2.75, -.5, 2.1, 1.5]].forEach((b, i) => sprite('bush', b[0], b[1], b[2], b[3], b[4], [.8 + i * .1, .85 + i * .07, .75], null, { fx: [.2, 0, i * .3, 0] })); sprite('bougain', .9, 2.05, .2, 2.7, 1.9, null, null, { fx: [.12, 0, .1, 0] }); sprite('bougain', -.55, 2.3, .16, 1.9, 1.25, null, null, { fx: [.12, 0, .6, 0], flip: 1 }); sprite('vine', 1.5, 1.15, .14, 1.3, 1.5, null, null, { fx: [.08, 0, .3, 0], hang: 1 }); for (let i = 0; i < 12; i++) { const x = .2 + r() * 1.8, z = .25 + r() * 1.0; quad(S.cut, [x, Y + .012, z + .06], [x + .08, Y + .012, z + .05], [x + .07, Y + .012, z], [x, Y + .012, z], cells.white, hx(['#d6246e', '#ff7ab0'][i % 2]), null, { n: [0, 1, 0] }); }
      box(-1.66, 1.55, .0, -.24, 2.09, .03, '#e9e9ea', null, 'lrtu'); signCard(j, -1.66, 1.55, -.24, 2.085, .034, dim(WHITE, .22), {}); face(S.cut, .3, .62, 1.75, 1.0, .015, K('sten' + (r() * 2 | 0)), WHITE, null, { a: .75 });
      // street lamp fixed on the wall
      wire([[-1.95, H, -.05], [-1.95, H + 1.3, -.05], [-1.75, H + 1.6, .25], [-1.35, H + 1.62, .7]], .03, '#4a5458'); lathe(-1.3, H + 1.5, .75, [[.2, 0], [.07, .14], [0, .16]], 8, '#3a4448'); ball(-1.3, H + 1.5, .75, .075, '#fff3cf', dim('#ffd890', 1), { day: .1 }); halo(-1.3, H + 1.45, .85, 2.2, 2.2, dim('#ffb45a', .3)); quad(S.glow, [-3, Y + .02, 3], [.6, Y + .02, 3], [.6, Y + .02, .02], [-3, Y + .02, .02], K('soft'), WHITE, dim('#ffb45a', .4)); face(S.glow, -2.18, 0.1, .8, H, .03, K('soft'), WHITE, dim('#ffb45a', .22)); sprite('grass', -1.2, Y, .16, 1.9, .34); sprite('grass', 1.3, Y, .18, 1.7, .3); if (r() < .7) { sprite('cat1', .1, H + .1, .03, .72, .4); } out.height = H + 1.8;
    }
  }
  function buildEmpty(lot, out) {
    const r = Pho.rng('dat' + lot.id), Y = DIM.WALK_Y; quad(S.op, [-HW, Y - .02, .0], [HW, Y - .02, .0], [HW, Y - .02, -9], [-HW, Y - .02, -9], K('conc'), hx('#a88a62'));
    [[-HW, 1], [HW, -1]].forEach(a => { const x = a[0], p = (z0, z1) => a[1] > 0 ? quad(S.op, [x, 0, z0], [x, 0, z1], [x, 2.6, z1], [x, 2.6, z0], K('brick'), [hx('#a89a90'), hx('#8a7d75'), hx('#b5a89c'), hx('#d9ccc0')]) : quad(S.op, [x, 0, z0], [x, 0, z1], [x, 2.6, z1], [x, 2.6, z0], K('brick'), [hx('#8a7d75'), hx('#a89a90'), hx('#d9ccc0'), hx('#b5a89c')]); if (a[1] > 0) { p(0, -4.5); p(-4.5, -9); } else { p(-4.5, 0); p(-9, -4.5); } }); face(S.op, -HW, 0, HW, 3.0, -8.9, K('pl2'), hx('#a89f88')); [[-2.0, -6.5, 1.4], [-.4, -7.4, 1.2], [1.5, -6.9, 1.5]].forEach(b => sprite('grass', b[0], Y, b[1], b[2] * 1.4, b[2] * .5));
    // corrugated fence, one sheet pushed aside: come in
    const cs = ['#7f9fae', '#8fae9c', '#a9806a', '#7f9fae', '#9aa7a8']; const sheet = (x0, x1, h, k, z, tw) => { const c = hx(cs[k]); quad(S.op, [x0, .12, z], [x1, .12, z + tw], [x1, h + .02 * (k % 2), z + tw], [x0, h, z], K('corr'), [mul(c, .75), mul(c, .8), mul(c, 1.05), c]); quad(S.op, [x1, .12, z + tw - .02], [x0, .12, z - .02], [x0, h, z - .02], [x1, h + .02 * (k % 2), z + tw - .02], K('corr'), mul(c, .55)); };
    sheet(-2.16, -1.4, 1.72, 0, .06, .02); sheet(-1.42, -.62, 1.62, 1, .1, -.03); sheet(1.02, 1.62, 1.66, 2, .07, .04); sheet(1.58, 2.16, 1.75, 3, .1, -.02); sheet(.2, .74, 1.6, 4, .75, -.55); [-2.1, -.62, 1.02, 2.1].forEach(x => stick([x, 0, .02], [x + .02, 1.95, .02], .045, '#8a6a44')); [[-2.14, -.6], [1.0, 2.14]].forEach(a => stick([a[0], 1.4, .13], [a[1], 1.44, .13], .025, '#a9834e'));
    // brick pile, sand, trowel, wheelbarrow feeling
    for (let l = 0; l < 4; l++) for (let a = 0; a < 5 - l; a++) for (let b = 0; b < 2; b++) { const x = .55 + a * .27 + l * .13, z = -1.5 - b * .34; box(x, Y + l * .16, z - .3, x + .25, Y + .15 + l * .16, z, ['#c26c48', '#b5603f', '#a8533a', '#cc7a55'][(a * 3 + b + l) % 4]); } shadow(1.2, Y, -1.4, 2.4);
    { const c = '#d9bd84'; lathe(-1.15, Y - .02, -2.3, [[.95, 0, hx('#b89a62')], [.6, .3], [.25, .52], [0, .58, hx('#ecd39c')]], 9, c); stick([-1.0, Y + .3, -1.9], [-.6, Y + 1.35, -1.75], .022, '#a9743e'); } [0, 1].forEach(k => { box(-.5 + k * .1, Y + k * .15, -1.2, .1 + k * .1, Y + .15 + k * .15, -.8, '#c9c3b2'); });
    // banana tree
    const bx = -1.45, bz = -3.1; lathe(bx, Y, bz, [[.17, 0], [.13, 1.2], [.1, 2.4], [.06, 2.7]], 7, '#9ab36a'); lathe(bx + .4, Y, bz + .5, [[.09, 0], [.06, 1.1], [.03, 1.3]], 6, '#a9bf6e'); [[-1.05, 2.5, .1], [-.5, 2.2, .35], [.1, 2.35, -.1], [.62, 2.3, .3], [1.15, 2.1, .0]].forEach((a, i) => { const s = Math.sin(a[0]), c = Math.cos(a[0]), l = a[1], w = .42, o = [bx, Y + 2.55, bz + a[2]], u = [o[0] + s * l * .55, o[1] + c * l * .5 + .35, o[2] + .2], t = [o[0] + s * l, o[1] + c * l * .62 + (.1 - Math.abs(s) * .5), o[2] + .35], C0 = K('banana'), fx = [.45, 0, i * .2, 0]; const nx = c * w, ny = -s * w; quad(S.cut, [o[0] - nx * .5, o[1] - ny * .5, o[2]], [o[0] + nx * .5, o[1] + ny * .5, o[2]], [u[0] + nx, u[1] + ny, u[2]], [u[0] - nx, u[1] - ny, u[2]], sub(C0, 0, 1, 0, .5), mul(WHITE, .85 + i * .03), null, { n: [0, .7, .7], fx: [.18, 0, i * .2, 0] }); quad(S.cut, [u[0] - nx, u[1] - ny, u[2]], [u[0] + nx, u[1] + ny, u[2]], [t[0] + nx * .5, t[1] + ny * .5, t[2]], [t[0] - nx * .5, t[1] - ny * .5, t[2]], sub(C0, 0, 1, .5, 1), WHITE, null, { n: [0, .7, .7], fx: [.18, 0, i * .2, 0] }); }); sprite('banana', bx + .45, Y + 1.1, bz + .55, .5, 1.3, null, null, { fx: [.3, 0, .5, 0], grow: 1, ry: .3 }); sprite('banana', bx + .2, Y + 1.0, bz + .6, .45, 1.1, null, null, { fx: [.3, 0, .8, 0], grow: 1, tilt: .3 });
    // board
    const j = LT.add({ draw: drawBoard, text: 'ĐẤT CHỜ XÂY', sub: 'mời đặt viên gạch đầu tiên', pw: 384, ph: 160 }), sx = -1.02; [sx - .55, sx + .55].forEach(x => stick([x, 0, .2], [x, 2.35, .2], .035, '#8a6a44')); box(sx - .78, 1.62, .2, sx + .78, 2.27, .25, '#a9834e', null, 'lrtub'); signCard(j, sx - .78, 1.62, sx + .78, 2.27, .254, dim(WHITE, .42), { day: 0 });
    // a bulb on a string, waiting
    stick([.88, 0, -.4], [.9, 3.3, -.4], .04, '#8a6a44'); sag([.9, 3.3, -.4], [-HW, 2.9, -.6], .25, 7, .01, '#1c2023'); wire([[.02, 2.95, -.45], [.02, 2.62, -.45]], .009, '#1c2023'); ball(.02, 2.55, -.45, .075, '#fff3cf', dim('#ffd890', 1), { day: .15 }); halo(.02, 2.55, -.35, 3.4, 3.4, dim('#ffb45a', .5), { fx: [0, .12, .2, 0] }); quad(S.glow, [-2.2, Y + .015, 1.6], [2.2, Y + .015, 1.6], [2.2, Y + .015, -3.2], [-2.2, Y + .015, -3.2], K('soft'), WHITE, dim('#ffb45a', .55)); face(S.glow, -2.1, .1, 2.1, 2.6, .2, K('soft'), WHITE, dim('#ffb45a', .12)); sprite('grass', -1.9, Y, .3, 1.0, .3); sprite('grass', 1.7, Y, .3, 1.2, .34); if (r() < .6) { sprite('cat0', .42, Y, .35, .5, .5); shadow(.42, Y, .35, .5); } out.height = 3.4;
  }

  // ---------------------------------------------------------------- public API
  const live = new Set(); let ready = false, warming = null;
  function meshes(set, mats, tex, group) {
    const add = (bag, mat, name, order, shadow2) => { if (!bag.n) return; const m = new THREE.Mesh(bag.geometry(name === 'cut'), mat); m.name = name; m.renderOrder = order; m.castShadow = shadow2; m.receiveShadow = shadow2; m.matrixAutoUpdate = true; group.add(m); };
    add(set.op, mats.op, 'solid', 0, true); add(set.sign, mats.sign, 'sign', 0, false); add(set.cut, mats.cut, 'cut', 0, false); add(set.glow, mats.glow, 'light', 1, false);
  }
  function build(lot, opts) {
    opts = opts || {}; ensureAtlas(); const t0 = performance.now(); [setA, setB].forEach(s => { s.op.n = s.cut.n = s.sign.n = s.glow.n = 0; }); S = setA; xf = null; LT = new Letters();
    const out = { height: 3, floors: [] }, isHouse = lot.kind === 'house' && lot.entries && lot.entries.length; try { if (isHouse) buildHouse(lot, opts, out); else if (lot.kind === 'gap') buildGap(lot, out); else buildEmpty(lot, out); } finally { S = setA; }
    LT.layout(); const letters = LT, mats = takeMats(); let tex = null, cv = null; LT = null;
    if (letters.jobs.length) { cv = letters.paint(); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 4; tex.minFilter = THREE.LinearMipmapLinearFilter; mats.sign.map = tex; }
    const group = new THREE.Group(); group.name = 'nha ' + lot.id; meshes(setA, mats, tex, group); let drop = null; if (setB.op.n) { drop = new THREE.Group(); drop.name = 'tang moi'; meshes(setB, mats, tex, drop); group.add(drop); }
    const U = mats.U.value; U.set(0, 1, 0, 0); let dead = false;
    const house = {
      group, height: out.height, floors: out.floors, drop, ms: performance.now() - t0,
      setNight(n) { U.x = n; }, setLit(k) { U.y = k; }, update(t) { U.z = t % 4096; },
      dispose() { if (dead) return; dead = true; live.delete(house); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (tex) { tex.dispose(); cv.width = cv.height = 1; } mats.sign.map = atlas; if (group.parent) group.parent.remove(group); pool.push(mats); },
      _repaint() { if (tex) { letters.paint(cv); tex.needsUpdate = true; } },
    };
    live.add(house); return house;
  }
  function warm() {
    if (warming) return warming; const s = 'ĂÂĐÊÔƠƯăâđêôơưẤẶỆỘỢỰữỳ ABC abc 0123';
    const f = typeof document !== 'undefined' && document.fonts ? Promise.all([F_PHUDU, F_DELA, F_BAR, F_BVN, F_PAT].map(x => document.fonts.load(x.replace('$px', '40px'), s).catch(() => null))) : Promise.resolve();
    const limit = new Promise(ok => setTimeout(ok, 4000)); // never block the app on fonts
    warming = Promise.race([f, limit]).then(() => { ensureAtlas(); ready = true; live.forEach(h => h._repaint()); f.then(() => live.forEach(h => h._repaint())); }); return warming;
  }
  Pho.House = { build, warm, info: atlasInfo, _drawSign: drawSign, _signs: { FACE, SIGNSTYLE, SUBS }, get ready() { return ready; } };
})();
