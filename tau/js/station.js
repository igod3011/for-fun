/* Tau.Station – the platform where the train stops. prepare(stop, s) builds it once at track position s (metres); it then slides past with the
   world and may stand still for hours. A big station (Tau.STATIONS) gets a hall, a small halt a little ochre house.
   Six draw calls: building, people and animals (joints move in the vertex shader), lettering, contact shadows, lamplight, trees. People come from Pho.Life. */
(function (root) {
  'use strict';
  const Tau = root.Tau = root.Tau || {}, K = Tau.Mesh, { M, colour, ik, nrm, lerp, clamp, smooth } = K;
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max, PI = Math.PI;
  const J = { WHEEL: 1, LEG: 2, SWING: 3, OSC: 4, YAW: 5, CLOTH: 6, SWAY: 7, RAISE: 10, BOB: 12, TAIL: 15, FLAG: 17, HOUR: 18, MINUTE: 19 };
  const PLAIN = 0, WALL = 1, TILE = 2, PAVE = 3, METAL = 4, GLASS = 5, TEXT = 6, LEAFY = 7;
  /* ---------------------------------------------------------------- people */
  const SKIN = '#e3ab7f', HAIR = '#1d1716', DARK = '#23232a', STRAW = '#ecd9a2';
  function head(m, x, y, z, o) {
    const sk = o.skin || SKIN, hat = o.hat, hs = (o.hs || 1) * 1.13;
    if (o.look !== 0) m.joint(J.YAW, x, y - 0.12, z, o.look === undefined ? 0.35 : o.look, o.lph || 0);
    m.push(x, y, z, o.yaw || 0, o.nod || 0, 0, hs);
    m.ball(0.005, 0, 0, 0.13, 0.158, 0.124, sk, 10);
    m.dot(0.134, -0.03, 0, 0.027, sk);
    if (!o.glasses) for (const s of [-1, 1]) { m.push(0.119, 0.018, s * 0.05, -s * 0.35); m.loft([[0, -0.026, 0, 0.005], [0, 0, 0, 0.017, 0.012], [0, 0.026, 0, 0.005]], '#1a1412', { n: 4, cap: 'n' }); m.pop(); }
    if (hat === 'hood' && o.glasses) m.ball(0.052, 0.012, 0, 0.106, 0.044, 0.152, '#17171c', 9, { rows: 4 }); else if (o.glasses) { for (const s of [-1, 1]) m.ball(0.104, 0.02, s * 0.056, 0.036, 0.036, 0.054, '#17171c', 7, { rows: 4 }); }
    if (o.brow) for (const s of [-1, 1]) m.box(0.125, 0.062, s * 0.05, 0.02, 0.014, 0.05, o.brow, 0);
    if (o.smile) m.box(0.118, -0.075, 0, 0.012, 0.012, 0.05, '#a5402f', 0);
    if (o.mask && hat === 'hood') m.ball(0.034, -0.088, 0, 0.132, 0.092, 0.122, o.mask, 9); else if (o.mask) m.with(() => m.ball(0.03, -0.064, 0, 0.126, 0.088, 0.124, o.mask, 9), o.maskBit || m.bit);
    if (o.beard) m.loft([[0.10, -0.09, 0, 0.055, 0.04], [0.11, -0.19, 0, 0.035, 0.03], [0.10, -0.27, 0, 0.012]], o.beard, { n: 6 });
    const hc = o.hairCol || HAIR;
    if (o.hair !== 'none' && hat !== 'hood') {
      if (o.hair === 'bald') m.torus(-0.02, 0.0, 0, 0.115, 0.03, hc, 8, 5, 2.3, 4.0, 0.115);
      else if (hat === 'helmet' || hat === 'non' || hat === 'cap' || hat === 'coi') m.ball(-0.028, 0.012, 0, 0.122, 0.13, 0.132, hc, 9);
      else m.loft([[-0.095, -0.075, 0, 0.085, 0.04], [-0.062, 0.02, 0, 0.134, 0.085], [-0.022, 0.085, 0, 0.135, 0.128], [-0.005, 0.15, 0, 0.085, 0.09]], hc, { n: 9, T: [0, 1, 0], ck: 0.45 });
      if (o.hair === 'bun') m.ball(-0.155, 0.05, 0, 0.065, 0.065, 0.065, hc, 7);
      if (o.hair === 'pony') m.loft([[-0.13, 0.04, 0, 0.04], [-0.2, -0.05, 0, 0.055], [-0.2, -0.2, 0, 0.02]], hc, { n: 6 });
      if (o.hair === 'long') m.loft([[-0.06, 0.05, 0, 0.13, 0.10], [-0.085, -0.12, 0, 0.13, 0.07], [-0.11, -0.32, 0, 0.10, 0.04]], hc, { n: 8 });
    }
    if (hat === 'non') {
      m.loft([[0, 0.045, 0, 0.30], [0, 0.12, 0, 0.19], [0, 0.2, 0, 0.095], [0, 0.285, 0, 0.006]], o.hatCol || STRAW, { n: 14, cap: 'n', k0: 0.86, k1: 1.1, T: [0, 1, 0] });
      m.loft([[0, 0.043, 0, 0.30], [0, 0.10, 0, 0.13]], '#a98f58', { n: 14, cap: 'n', T: [0, 1, 0], k0: 0.8, k1: 0.5 });
      m.torus(0, 0, 0, 0.13, 0.008, o.strap || '#e2577f', 10, 3, 3.6, 5.8);
    }
    if (hat === 'helmet') {
      const c = o.hatCol || 'C';
      m.loft([[-0.01, 0.0, 0, 0.158, 0.165], [-0.01, 0.06, 0, 0.16, 0.168], [-0.01, 0.13, 0, 0.128, 0.138], [-0.01, 0.175, 0, 0.07, 0.08]], c, { n: 11, cap: 'nr', T: [0, 1, 0], ck: 0.3 });
      m.loft([[0.10, 0.045, 0, 0.12, 0.012], [0.225, 0.02, 0, 0.085, 0.008]], o.visor || '#24242b', { n: 7, ck: 0.5 });
      m.torus(-0.01, 0.004, 0, 0.16, 0.012, '#24242b', 12, 4, PI * 0.5, PI * 1.5);
    }
    if (hat === 'cap') {
      m.loft([[-0.01, 0.04, 0, 0.14, 0.145], [-0.01, 0.11, 0, 0.125, 0.13], [-0.01, 0.15, 0, 0.06, 0.06]], o.hatCol || 'C', { n: 9, cap: 'nr', T: [0, 1, 0], ck: 0.2 });
      m.loft([[0.10, 0.052, 0, 0.09, 0.012], [0.22, 0.035, 0, 0.07, 0.01]], o.hatCol || 'C*0.8', { n: 6, ck: 0.5 });
    }
    if (hat === 'coi') { // mũ cối
      m.loft([[0, 0.035, 0, 0.205, 0.225], [0, 0.055, 0, 0.15, 0.16], [0, 0.13, 0, 0.125, 0.135], [0, 0.18, 0, 0.06, 0.065]], '#67703f', { n: 12, cap: 'nr', T: [0, 1, 0], ck: 0.3 });
    }
    if (o.over) { m.loft([[-0.035, 0.065, 0, 0.172, 0.172], [-0.035, 0.12, 0, 0.162, 0.164], [-0.035, 0.185, 0, 0.115, 0.118], [-0.035, 0.215, 0, 0.06, 0.06]], 'C', { n: 11, cap: 'nr', T: [0, 1, 0], ck: 0.3 }); m.loft([[0.08, 0.095, 0, 0.12, 0.012], [0.21, 0.085, 0, 0.09, 0.008]], 'C*0.7', { n: 7, ck: 0.5 }); }
    if (hat === 'hood') m.loft([[-0.05, -0.17, 0, 0.125, 0.125], [-0.035, -0.05, 0, 0.158, 0.14], [-0.025, 0.07, 0, 0.158, 0.15], [-0.03, 0.15, 0, 0.10, 0.105]], o.hoodCol || 'B', { n: 10, cap: 'nr', T: [0, 1, 0], ck: 0.45 });
    m.pop(); m.off();
  }
  const add = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z];
  /* o: hip [x,y,z], lean, top, sleeve 'long'|'short'|'none', bottom, shorts, foot colour, hands {r,l}, feet {r,l}, walk, head options, arm joints */
  function person(m, o) {
    const h = o.hip, L = o.lean || 0, dx = sin(L), dy = cos(L), sk = o.skin || SKIN, top = o.top || 'B', bot = o.bottom || '#33405c', w = o.w || 1, fat = o.fat || 0, fem = o.fem ? 1 : 0;
    const at = (t, f = 0, s = 0) => [h[0] + dx * t + dy * f, h[1] + dy * t - dx * f, h[2] + s];
    const S = (t, a, b, f = 0) => { const p = at(t, f); return [p[0], p[1], p[2], a * w, b * w]; };
    // legs
    for (const s of ['r', 'l']) {
      const sg = s === 'r' ? 1 : -1, H = [h[0], h[1], h[2] + sg * 0.085], low = o.shorts ? sk : bot, r = o.legR || 0.078;
      if (o.walk) {
        m.joint(o.kick && s === 'r' ? J.KICK : J.LEG, H[0], H[1], H[2], 1, o.kick && s === 'r' ? o.kick - 1 : s === 'r' ? 0 : PI);
        m.loft([[H[0], H[1], H[2], r + 0.012], [H[0] + 0.005, H[1] - 0.2, H[2], r], [H[0], H[1] - 0.37, H[2], r * 0.82]].concat(o.shorts ? [] : [[H[0], H[1] - 0.55, H[2], r * 0.78], [H[0], H[1] - 0.70, H[2], r * (o.flare || 0.72)]]), bot, { n: 7, cap: o.shorts ? 'rf' : 'rf' });
        if (o.shorts || o.bare) m.limb([H[0], H[1] - 0.34, H[2]], [H[0], H[1] - 0.72, H[2]], 0.055, 0.042, sk);
        m.loft([[H[0] - 0.035, H[1] - 0.755, H[2], 0.045, 0.04], [H[0] + 0.12, H[1] - 0.765, H[2], 0.05, 0.03]], o.foot || '#e9e4d6', { n: 6 });
      } else if (o.pedal) {
        m.joint(J.THIGH, H[0], H[1], H[2], 1, s === 'r' ? 0 : PI); m.loft([[H[0], H[1], H[2], r], [H[0], H[1] - 0.4, H[2], r * 0.8]], bot, { n: 7 });
        m.joint(J.SHIN, H[0], H[1], H[2], 1, s === 'r' ? 0 : PI); m.limb([H[0], H[1], H[2]], [H[0], H[1] - 0.36, H[2]], r * 0.78, 0.05, o.shorts ? sk : bot);
        m.loft([[H[0] - 0.03, H[1] - 0.40, H[2], 0.045, 0.035], [H[0] + 0.12, H[1] - 0.40, H[2], 0.048, 0.028]], o.foot || '#e9e4d6', { n: 6 });
      } else if (o.feet) {
        const F = o.feet[s]; if (!F) continue; const A = add(F, -0.03, 0.06, 0), K = ik(H, A, 0.4, 0.38, o.knee || [1, 0.35, sg * 0.25]);
        m.loft([[H[0], H[1], H[2], r + 0.01], [K[0], K[1], K[2], r * 0.88]].concat(o.shorts ? [] : [[A[0], A[1] + 0.03, A[2], r * 0.68]]), bot, { n: 7, cap: o.shorts ? 'rf' : 'rf' });
        if (o.shorts) m.limb(K, A, 0.056, 0.042, sk);
        const fd = o.footDir || 0; m.loft([[F[0] - 0.05, F[1] + 0.035, F[2], 0.045, 0.036], [F[0] + 0.12 * cos(fd), F[1] + 0.03 + 0.12 * sin(fd), F[2], 0.05, 0.028]], o.foot || '#e9e4d6', { n: 6 });
      }
      m.off();
    }
    // pelvis + torso
    m.loft([S(-0.05, 0.128, 0.10), S(0.03, 0.128 + fem * 0.012, 0.096 + fat * 0.3)], bot, { n: 9, ck: 0.5 });
    if (o.torso !== 0) m.loft([S(o.hem === undefined ? 0.0 : o.hem, 0.172 + fem * 0.014, 0.136 + fat * 0.6, fat * 0.4), S(0.14, 0.142 - fem * 0.012, 0.115 + fat, fat * 0.7), S(0.31, 0.172 - fem * 0.012, 0.128 + fat * 0.3, 0.008), S(0.42, 0.17 - fem * 0.014, 0.105), S(0.485, 0.075, 0.07)], top, { n: 10, k0: 0.88, ck: 0.4, cap: 'fr' });
    const nb = at(0.46), hc = [nb[0] + 0.025 + dx * 0.05, nb[1] + 0.215, nb[2]];
    m.limb(nb, [hc[0] - 0.01, hc[1] - 0.10, hc[2]], 0.055, 0.052, sk, 6, 'n');
    // arms
    for (const s of ['r', 'l']) {
      const sg = s === 'r' ? 1 : -1, sh = at(0.405, 0, sg * 0.168 * w), H = o.hands && o.hands[s]; if (H === null) continue;
      const E = H ? ik(sh, H, 0.255, 0.25, o.elbow || [-0.5, -1, sg * 0.45]) : add(sh, -0.035, -0.25, sg * 0.035), Hn = H || add(sh, 0.05, -0.47, sg * 0.03);
      const a = o.arm && o.arm[s]; if (a) m.joint(a[0], sh[0], sh[1], sh[2], a[1], a[2] || 0, a[3] || 1); else if (o.walk && !H) m.joint(J.SWING, sh[0], sh[1], sh[2], 0.85, s === 'r' ? PI : 0);
      const ur = 0.058, sl = o.sleeve || 'short', T = o.sleeveCol || top;
      if (sl === 'long') { m.loft([[sh[0], sh[1], sh[2], ur], [E[0], E[1], E[2], ur * 0.92], [lerp(E[0], Hn[0], 0.86), lerp(E[1], Hn[1], 0.86), lerp(E[2], Hn[2], 0.86), ur * 0.8]], T, { n: 6 }); }
      else {
        m.limb(sh, E, 0.045, 0.04, sk); m.limb(E, Hn, 0.04, 0.033, sk);
        if (sl === 'short') m.loft([[sh[0], sh[1], sh[2], ur + 0.006], [lerp(sh[0], E[0], 0.62), lerp(sh[1], E[1], 0.62), lerp(sh[2], E[2], 0.62), ur + 0.012]], T, { n: 6, cap: 'rf' });
      }
      m.ball(Hn[0], Hn[1], Hn[2], 0.042, 0.042, 0.036, o.glove || sk, 5, { rows: 3 });
      if (o.hold && o.hold[s]) o.hold[s](Hn);
      m.off();
    }
    head(m, hc[0], hc[1], hc[2], Object.assign({ skin: sk }, o.head));
    return { head: hc, at };
  }
  const P = (base, o) => Object.assign({}, base, o);
  function basket(m, x, y, z, r, h, col = '#b98a4c') { m.loft([[x, y, z, r * 0.72], [x, y + h * 0.5, z, r * 0.92], [x, y + h, z, r]], col, { n: 11, cap: 'fn', k0: 0.75, T: [0, 1, 0] }); m.push(x, y + h, z, 0, 0, PI / 2); m.torus(0, 0, 0, r, 0.016, '#94662f', 12, 4); m.pop(); m.cyl([x, y + h * 0.8, z], [x, y + h * 0.86, z], r * 0.93, r * 0.93, '#7a5528', 11); }
  function stool(m, x, z, col) { m.loft([[x, 0.25, z, 0.125], [x, 0.275, z, 0.13]], col, { n: 8, e: 3.4, cap: 'f', T: [0, 1, 0] }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.rod([x + a * 0.085, 0.25, z + b * 0.085], [x + a * 0.125, 0, z + b * 0.125], 0.02, col); m.torus(x, 0.1, z, 0.001, 0.001, col, 3, 3); }
  const sit = o => P({ hip: [0, 0.35, 0], lean: 0.12, feet: { r: [0.36, 0, 0.15], l: [0.30, 0, -0.17] }, knee: [0.6, 1, 0.3] }, o);
  function catSit(m, B, C) {
      const cat = (x, y, z, look) => { m.joint(J.YAW, x - 0.06, y, z, look, 0); m.ball(x, y, z, 0.082, 0.074, 0.088, B, 9); m.ball(x + 0.055, y - 0.02, z, 0.034, 0.026, 0.036, C, 6, { rows: 4 }); m.dot(x + 0.088, y - 0.008, z, 0.011, '#e88a8a'); for (const s of [-1, 1]) { m.loft([[x - 0.005, y + 0.045, z + s * 0.045, 0.034, 0.024], [x - 0.01, y + 0.095, z + s * 0.052, 0.006]], B+'*0.85', { n: 4, cap: 'n' }); m.glow = 0.5; m.dot(x + 0.066, y + 0.016, z + s * 0.03, 0.013, '#b6e05a'); m.glow = 0; } m.off(); };

        m.loft([[-0.06, 0.05, 0, 0.10, 0.12], [-0.04, 0.13, 0, 0.095, 0.105], [0.0, 0.24, 0, 0.062, 0.062], [0.02, 0.29, 0, 0.045, 0.045]], B, { n: 9, T: [0, 1, 0] }); m.loft([[0.045, 0.24, 0, 0.04, 0.03], [0.06, 0.12, 0, 0.045, 0.03]], C, { n: 6 }); for (const s of [-1, 1]) { m.limb([0.05, 0.18, s * 0.035], [0.075, 0.03, s * 0.035], 0.026, 0.024, B, 5); m.ball(-0.04, 0.05, s * 0.09, 0.075, 0.055, 0.035, B, 6); }
        m.joint(J.TAIL, -0.15, 0.03, 0, 0.5, 0, 1.3); m.tube([[-0.14, 0.03, 0, 0.026], [-0.23, 0.025, 0.02, 0.024], [-0.29, 0.027, 0.09, 0.022], [-0.27, 0.03, 0.19, 0.02]], 0.02, B, 5); m.off(); cat(0.035, 0.36, 0, 0.9);
  }
  function dogFlat(m, B, C) {
 // dog flat on its side like a rug, breathing
        m.joint(J.OSC, 0.3, 0.02, 0, 0.022, 0, 1.6); m.loft([[-0.30, 0.10, 0, 0.13, 0.09], [-0.10, 0.12, 0, 0.13, 0.11], [0.14, 0.13, 0, 0.14, 0.115], [0.28, 0.12, 0, 0.09, 0.09]], B, { n: 9 }); m.off();
        m.ball(0.42, 0.10, 0.03, 0.105, 0.085, 0.09, B, 8); m.loft([[0.48, 0.075, 0.05, 0.05, 0.045], [0.59, 0.055, 0.06, 0.035, 0.032]], C, { n: 6 }); m.dot(0.625, 0.065, 0.062, 0.022, '#1d1716'); m.box(0.49, 0.115, 0.115, 0.045, 0.01, 0.01, '#1d1716', 0); m.joint(J.OSC, 0.36, 0.15, 0.07, 0.25, 0, 0.9); m.loft([[0.37, 0.16, 0.07, 0.03, 0.02], [0.31, 0.10, 0.13, 0.035, 0.014]], B+'*0.7', { n: 5 }); m.off();
        for (const [x, z] of [[0.20, 0.16], [0.13, 0.20], [-0.28, 0.14], [-0.20, 0.19]]) m.loft([[x, 0.07, z - 0.04, 0.036], [x + 0.03, 0.04, z + 0.13, 0.028], [x + 0.07, 0.03, z + 0.19, 0.028]], C, { n: 5 }); m.joint(J.TAIL, -0.38, 0.1, 0, 0.18, 0, 0.7); m.tube([[-0.36, 0.11, 0, 0.035], [-0.48, 0.06, 0.03, 0.03], [-0.56, 0.035, 0.10, 0.018]], 0.03, B, 5); m.off();
  }

  /* ---------------------------------------------------------------- lettering */
  const TW = 1024, TH = 512, rg = (x, y, w, h) => [x / TW, 1 - (y + h) / TH, (x + w) / TW, 1 - y / TH];
  const R = { ten: rg(0, 0, 1024, 250), mat: rg(0, 260, 200, 200), ve: rg(210, 260, 250, 74), cho: rg(210, 342, 250, 74), xoi: rg(470, 260, 270, 100), ke: rg(470, 368, 130, 90), hall: rg(0, 466, 460, 44), nuoc: rg(610, 368, 130, 90), poster: rg(750, 260, 130, 200), gio: rg(890, 260, 130, 200) };
  const BC = "'Barlow Condensed','Arial Narrow',sans-serif", PH = "'Phudu','Barlow Condensed',Impact,sans-serif";
  function paint(g, stop, prev, next, big) {
    const T = (s, x, y, w, px, fam, wt) => { let p = px; do { g.font = `${wt || 700} ${p}px ${fam || BC}`; p -= 2; } while (g.measureText(s).width > w && p > 14); g.fillText(s, x, y); };
    g.clearRect(0, 0, TW, TH); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#174a8c'; g.fillRect(0, 0, TW, 250); g.strokeStyle = '#f4f3ec'; g.lineWidth = 7; g.strokeRect(14, 14, TW - 28, 222); g.fillStyle = '#ffffff'; T('GA ' + stop.ten.toUpperCase(), TW / 2, 104, 930, 158, BC, 700);
    g.fillStyle = '#f4f3ec'; g.fillRect(40, 178, TW - 80, 4); g.textAlign = 'left'; if (prev) T('‹ ' + prev.ten, 46, 209, 340, 42); g.textAlign = 'right'; if (next) T(next.ten + ' ›', TW - 46, 209, 340, 42); g.textAlign = 'center'; g.fillStyle = '#f5cf4a'; T('KM ' + stop.km, TW / 2, 209, 220, 42);
    { g.fillStyle = '#f6f1e2'; g.beginPath(); g.arc(100, 360, 98, 0, TAU); g.fill(); g.strokeStyle = '#2a2a2c'; g.lineWidth = 7; g.beginPath(); g.arc(100, 360, 92, 0, TAU); g.stroke(); g.lineCap = 'butt'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = i % 3 ? 74 : 66; g.lineWidth = i % 3 ? 6 : 11; g.beginPath(); g.moveTo(100 + sin(a) * q, 360 - cos(a) * q); g.lineTo(100 + sin(a) * 84, 360 - cos(a) * 84); g.stroke(); } }
    const board = (r, bg, fg, s, px, fam) => { const x = r[0] * TW, y = (1 - r[3]) * TH, w = (r[2] - r[0]) * TW, h = (r[3] - r[1]) * TH; g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = fg; T(s, x + w / 2, y + h / 2 + 3, w - 18, px, fam, fam === PH ? 800 : 700); };
    board(R.ve, '#1f5f4d', '#fff7e0', 'PHÒNG BÁN VÉ', 50); board(R.cho, '#1f5f4d', '#fff7e0', 'PHÒNG CHỜ TÀU', 50); board(R.xoi, '#f3d34e', '#b3261c', 'XÔI · CHÈ', 70, PH); board(R.ke, '#174a8c', '#ffffff', big ? 'KE 1' : 'KE', 64); board(R.nuoc, '#d8332a', '#fff7e0', 'NƯỚC', 50, PH); board(R.hall, big ? '#7c2018' : '#f2e6c4', big ? '#f8df9c' : '#7c2018', 'GA ' + stop.ten.toUpperCase(), 44);
    { g.fillStyle = '#efe6cf'; g.fillRect(750, 260, 130, 200); g.fillStyle = '#b3261c'; g.fillRect(756, 266, 118, 50); g.fillStyle = '#e8b23a'; g.beginPath(); g.arc(815, 360, 34, 0, TAU); g.fill(); g.fillStyle = '#2d6a57'; g.fillRect(756, 374, 118, 80); g.fillStyle = '#efe6cf'; T('TÀU', 815, 293, 100, 44, PH, 800); g.fillRect(770, 400, 90, 26); g.fillStyle = '#2d6a57'; for (let i = 0; i < 4; i++) g.fillRect(776 + i * 21, 405, 14, 10); }
    { g.fillStyle = '#f7f3e6'; g.fillRect(890, 260, 130, 200); g.fillStyle = '#174a8c'; g.fillRect(890, 260, 130, 34); g.fillStyle = '#fff'; T('GIỜ TÀU', 955, 279, 116, 30); g.fillStyle = '#5a5f66'; for (let i = 0; i < 9; i++) { g.fillRect(898, 304 + i * 17, 40, 6); g.fillRect(946, 304 + i * 17, 30 + (i * 13) % 30, 6); } }
  }

  /* ---------------------------------------------------------------- buildings. local metres: x along the track, z negative away from the train */
  const quad = (m, x0, y0, x1, y1, z, col, uv, k = 1) => m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], col, k, uv);
  const bx = (m, x0, y0, z0, x1, y1, z1, col, r = 0.02) => m.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, abs(x1 - x0), abs(y1 - y0), abs(z1 - z0), col, r);
  function opening(m, x, y, w, h, z, o) { // o: arch, door, shutter colour, lit
    const T = o.trim || '#f3ead2', gl = o.lit === undefined ? 1 : o.lit; m.mt(PLAIN); m.glow = gl; const n = 9, C = colour('#4b3f33'), pts = [[x - w / 2, y], [x + w / 2, y]]; if (o.arch) for (let i = 0; i <= n; i++) { const a = i / n * PI; pts.push([x + cos(a) * w / 2, y + h - w / 2 + sin(a) * w / 2]); } else pts.push([x + w / 2, y + h], [x - w / 2, y + h]);
    const b = m.nv; for (const p of pts) m.v([p[0], p[1], z + 0.02], [0, 0, 1], C); for (let i = 1; i < pts.length - 1; i++) m.ix.push(b, b + i, b + i + 1); m.glow = 0;
    const out = pts.slice(1); out.push(pts[0]); m.tube(out.map(p => [p[0], p[1], z + 0.05]), 0.085, T, 4, 'n'); if (!o.door) bx(m, x - w / 2 - 0.16, y - 0.12, z, x + w / 2 + 0.16, y, z + 0.18, T); const sh = o.arch ? h - w / 2 : h;
    if (o.shut) for (const s of [-1, 1]) { const a = x + s * (w / 2 + 0.02), q = a + s * w * 0.46; bx(m, min(a, q), y + 0.03, z + 0.04, max(a, q), y + sh, z + 0.09, o.shut, 0.01); for (let i = 1; i < 7; i++) bx(m, min(a, q) + 0.07, y + sh * i / 7 - 0.03, z + 0.085, max(a, q) - 0.07, y + sh * i / 7 + 0.025, z + 0.105, o.shut + '*0.62', 0); }
    m.mt(PLAIN); const fr = '#3c5a4c'; if (o.door) { m.glow = 0; for (const s of [-1, 1]) bx(m, x + s * w * 0.5 - (s > 0 ? w * 0.2 : 0), y, z + 0.03, x + s * w * 0.5 + (s < 0 ? w * 0.2 : 0), y + sh * 0.98, z + 0.07, fr, 0.01); bx(m, x - w / 2, y + sh - 0.05, z + 0.02, x + w / 2, y + sh + 0.05, z + 0.08, T); } else { bx(m, x - 0.03, y, z + 0.02, x + 0.03, y + h * (o.arch ? 0.99 : 1), z + 0.07, fr, 0); bx(m, x - w / 2, y + sh * 0.6 - 0.03, z + 0.02, x + w / 2, y + sh * 0.6 + 0.03, z + 0.07, fr, 0); }
    if (o.arch && w > 1) for (let i = 1; i < 4; i++) { const a = i / 4 * PI; m.rod([x, y + sh, z + 0.05], [x + cos(a) * w / 2, y + sh + sin(a) * w / 2, z + 0.05], 0.025, fr, 3); }
  }
  function hip(m, x0, x1, z0, z1, y, h, over, col, flat = 0.5) { // hipped tile roof with ridge
    m.mt(TILE); const a = x0 - over, b = x1 + over, c = z0 + over, d = z1 - over, zc = (c + d) / 2, r = min((c - d) / 2, (b - a) / 2) * (1 - flat * 0.2), A = [a, y, c], B = [b, y, c], C2 = [b, y, d], D = [a, y, d], E = [a + r, y + h, zc], F = [b - r, y + h, zc], C = colour(col), face = (p, uvs) => { const u = K.cross(K.sub(p[1], p[0]), K.sub(p[2], p[0])), n = nrm(u[1] < 0 ? [-u[0], -u[1], -u[2]] : u), b0 = m.nv; p.forEach((q, i) => m.v(q, n, C, q[1] > y ? 1.06 : 0.9, uvs[i][0], uvs[i][1])); for (let i = 1; i < p.length - 1; i++) m.ix.push(b0, b0 + i, b0 + i + 1); }, s = Math.hypot((c - d) / 2, h);
    face([A, B, F, E], [[a, 0], [b, 0], [b - r, s], [a + r, s]]); face([C2, D, E, F], [[b, 0], [a, 0], [a + r, s], [b - r, s]]); face([B, C2, F], [[c, 0], [d, 0], [zc, s]]); face([D, A, E], [[d, 0], [c, 0], [zc, s]]);
    m.mt(PLAIN); m.tube([E, F].map(p => [p[0], p[1] + 0.03, p[2]]), 0.11, '#c98a62', 5); for (const [p, q] of [[A, E], [B, F]]) m.tube([p, q].map(p => [p[0], p[1] + 0.03, p[2]]), 0.08, '#c07d56', 5); bx(m, a, y - 0.14, c - 0.12, b, y + 0.0, c + 0.02, '#efe4c8');
  }
  const cornice = (m, x0, x1, y, z, col, d = 0.2) => { bx(m, x0 - d, y, z - 0.1, x1 + d, y + 0.14, z + d, col); bx(m, x0 - d * 0.6, y - 0.12, z - 0.1, x1 + d * 0.6, y, z + d * 0.6, col); };
  const pilaster = (m, x, y0, y1, z, col) => { bx(m, x - 0.2, y0, z, x + 0.2, y1, z + 0.13, col); bx(m, x - 0.27, y0, z, x + 0.27, y0 + 0.35, z + 0.19, col); bx(m, x - 0.27, y1 - 0.22, z, x + 0.27, y1, z + 0.19, col); };
  function clock(m, t, x, y, z, r) { m.mt(PLAIN); m.push(x, y, z); m.torus(0, 0, 0.03, r * 1.04, r * 0.09, '#6b4a2a', 24, 6); m.pop(); t.glow = 0.9; quad(t, x - r, y - r, x + r, y + r, z + 0.04, '#ffffff', R.mat); t.glow = 0; }
  const hands = (l, x, y, z, r) => { l.mt(PLAIN); for (const [k, L, w] of [[J.HOUR, 0.52, 0.075], [J.MINUTE, 0.8, 0.05]]) { l.joint(k, x, y, z); l.box(x, y + r * L * 0.42, z + (k === J.MINUTE ? 0.02 : 0), r * w * 1.6, r * L * 1.12, 0.012, '#1c1c20', 0); } l.off(); l.ball(x, y, z + 0.02, r * 0.07, r * 0.07, 0.03, '#a5281f', 8); };

  function lampPost(m, x, y, z, h, big) { m.mt(METAL); const c = '#2f4a42'; m.lathe([[0.16, y], [0.15, y + 0.25], [0.07, y + 0.4], [0.055, y + h * 0.6], [0.045, y + h]], c, { n: 9, x, z }); for (const s of big ? [-1, 1] : [1]) { m.tube([[x, y + h - 0.35, z], [x + s * 0.35, y + h + 0.05, z], [x + s * 0.75, y + h - 0.02, z]], 0.028, c, 5); m.lathe([[0.06, y + h + 0.02], [0.24, y + h - 0.12], [0.26, y + h - 0.16]], c, { n: 12, x: x + s * 0.75, z }); m.mt(PLAIN); m.glow = 3; m.ball(x + s * 0.75, y + h - 0.18, z, 0.12, 0.11, 0.12, '#fff0cc', 9); m.glow = 0; m.mt(METAL); m.lamps.push([x + s * 0.75, y + h - 0.2, z]); } }
  function bench(m, x, y, z, w, col) { m.mt(PLAIN); for (let i = 0; i < 3; i++) bx(m, x - w / 2, y + 0.42, z - 0.2 + i * 0.15, x + w / 2, y + 0.46, z - 0.08 + i * 0.15, col, 0.01); for (let i = 0; i < 2; i++) bx(m, x - w / 2, y + 0.62 + i * 0.17, z - 0.27, x + w / 2, y + 0.74 + i * 0.17, z - 0.23, col, 0.01); m.mt(METAL); for (const s of [-1, 1]) { m.tube([[x + s * w * 0.4, y, z + 0.2], [x + s * w * 0.4, y + 0.42, z + 0.18], [x + s * w * 0.4, y + 0.42, z - 0.22], [x + s * w * 0.4, y + 0.95, z - 0.29]], 0.03, '#2e3532', 5); m.rod([x + s * w * 0.4, y, z - 0.25], [x + s * w * 0.4, y + 0.44, z - 0.2], 0.03, '#2e3532', 5); } }
  function nameBoard(m, t, x, y, z, w, legs = true) { const h = w * 250 / 1024; m.mt(METAL); bx(m, x - w / 2 - 0.05, y - 0.05, z - 0.07, x + w / 2 + 0.05, y + h + 0.05, z, '#dfe3e4', 0.01); if (legs) for (const s of [-1, 1]) { m.cyl([x + s * w * 0.41, legs, z - 0.1], [x + s * w * 0.41, y + h + 0.12, z - 0.1], 0.05, 0.05, '#e4e2d6', 8); m.cyl([x + s * w * 0.41, legs + 0.01, z - 0.1], [x + s * w * 0.41, legs + 0.5, z - 0.1], 0.054, 0.054, '#b3261c', 8); } t.glow = 0.55; quad(t, x - w / 2, y, x + w / 2, y + h, z + 0.012, '#ffffff', R.ten); t.glow = 0; }
  function pot(m, x, y, z, s, rnd, flower) { m.mt(PLAIN); m.lathe([[0.2 * s, y], [0.28 * s, y + 0.34 * s], [0.31 * s, y + 0.38 * s], [0.26 * s, y + 0.36 * s]], '#b5623c', { n: 10, x, z }); m.mt(LEAFY); for (let i = 0; i < 9; i++) { const a = rnd() * TAU, q = rnd() * 0.2 * s; m.ball(x + cos(a) * q, y + (0.5 + rnd() * 0.32) * s, z + sin(a) * q, 0.17 * s, 0.13 * s, 0.17 * s, i % 3 ? '#4d7d34' : '#7ba445', 5, { rows: 3 }); } if (flower) for (let i = 0; i < 12; i++) { const a = rnd() * TAU, q = 0.12 + rnd() * 0.2; m.dot(x + cos(a) * q * s, y + (0.62 + rnd() * 0.25) * s, z + sin(a) * q * s, 0.045 * s, flower); } }
  function bougain(m, x, y, z, w, h, rnd) { m.mt(PLAIN); m.tube([[x, y, z, 0.07], [x + 0.1, y + h * 0.4, z + 0.05, 0.055], [x - 0.15, y + h * 0.8, z, 0.04]], 0.05, '#7b6247', 5); m.mt(LEAFY); const pal = ['#d02a72', '#e8488e', '#b81e60', '#f26aa4', '#de3a80'];
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()) * 0.8; m.ball(x + cos(a) * q * w, y + h + sin(a) * q * 0.45 - abs(cos(a) * q) * 0.45, z + 0.1, 0.24, 0.17, 0.2, i % 3 ? '#8f1f50' : '#4f7a34', 6, { rows: 4 }); }
    for (let i = 0; i < 330; i++) { const a = rnd() * TAU, q = Math.sqrt(rnd()), k = 1 - q * q * 0.5, d = nrm([rnd() - 0.5, rnd() * 0.9 - 0.1, 0.4 + rnd()]); m.bloom(x + cos(a) * q * w, y + h + sin(a) * q * 0.62 * k - abs(cos(a) * q) * 0.45, z + 0.2 + rnd() * 0.32 * k, d, 0.075 + rnd() * 0.055, i % 7 === 0 ? '#6a9a40' : pal[Math.floor(rnd() * 5)], 4); } }

  function tree(m, x, y, z, h, r, rnd) { // round shade tree: many small leaf clumps, sunny on top
    m.mt(PLAIN); const th = h - r * 1.25; m.tube([[x, y, z, h * 0.032], [x + 0.15, y + th * 0.5, z, h * 0.024], [x, y + th, z, h * 0.02]], 0.2, '#75604a', 7); for (let i = 0; i < 4; i++) { const a = i * 1.7 + rnd(); m.tube([[x, y + th * 0.82, z, h * 0.014], [x + cos(a) * r * 0.6, y + th + r * 0.25, z + sin(a) * r * 0.5, h * 0.006]], 0.1, '#6a5642', 5); }
    m.mt(LEAFY); const n = Math.round(28 + r * 9); for (let i = 0; i < n; i++) { const u = 1 - (i + 0.5) / n * 1.7, a = i * 2.39996, k = Math.sqrt(max(0, 1 - u * u)), w = 0.72 + rnd() * 0.32, s = r * (0.21 + rnd() * 0.11); m.ball(x + cos(a) * k * r * w, y + th + r * 0.55 + u * r * 0.72 * w, z + sin(a) * k * r * w, s * 1.25, s * 0.8, s * 1.15, ['#4d7332', '#5c8439', '#6f9840', '#86a94a', '#416229'][clamp(Math.floor(2 + u * 1.6 + rnd() * 1.4), 0, 4)], 6, { rows: 4 }); } m.ball(x, y + th + r * 0.5, z, r * 0.75, r * 0.5, r * 0.75, '#37522a', 8, { rows: 5 }); }
  function palm(m, x, y, z, h, rnd) { // areca: ringed grey stem, green crown shaft, arching fronds
    m.mt(PLAIN); m.tube([[x, y, z, 0.13], [x + 0.06, y + h * 0.5, z, 0.095], [x, y + h - 0.9, z, 0.085]], 0.1, '#aaa38c', 7); m.tube([[x, y + h - 0.9, z, 0.11], [x, y + h, z, 0.07]], 0.1, '#7f9f48', 7); m.mt(LEAFY); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd() * 0.4, L = 1.5 + rnd() * 0.5, up = 0.5 + (i % 3) * 0.35, pt = t => [x + cos(a) * L * t, y + h + up * sin(t * 2.2) * 0.8 - 1.1 * t * t, z + sin(a) * L * t]; for (const s of [-1, 1]) for (let k = 1; k < 10; k++) { const p = pt(k / 10), q = 0.5 * sin(PI * (0.12 + k / 12)), e = [p[0] - sin(a) * s * q + cos(a) * 0.18, p[1] - 0.22, p[2] + cos(a) * s * q + sin(a) * 0.18], c = colour(k % 2 ? '#6d9340' : '#88ab4c'), b = m.nv, p2 = pt(k / 10 + 0.06), N = [0, 1, 0.2]; m.v(p, N, c); m.v(p2, N, c); m.v(e, N, c, 1.1); m.ix.push(b, b + 1, b + 2); } m.tube([0, 0.33, 0.66, 1].map(pt), 0.014, '#9aae58', 3, 'n'); } }
  function bush(m, x, y, z, s, rnd) { m.mt(LEAFY); for (let i = 0; i < 16; i++) { const a = rnd() * TAU, q = rnd() * 0.8; m.ball(x + cos(a) * q * s, y + (0.25 + rnd() * 0.6 * (1 - q * 0.6)) * s, z + sin(a) * q * s * 0.6, 0.3 * s, 0.24 * s, 0.3 * s, ['#55803a', '#6d9742', '#466c30'][i % 3], 6, { rows: 4 }); } }

  const STYLE = { 'Huế': ['phap', '#d9806c'], 'Sài Gòn': ['moi', '#e9e6dc'], 'Hà Nội': ['moi', '#efe3bd'], 'Vinh': ['moi', '#e6dfd0'], 'Ninh Bình': ['moi', '#ead9ae'], 'Đồng Hới': ['moi', '#e4dcc6'], 'Biên Hòa': ['phap', '#e3b55c'], 'Nha Trang': ['phap', '#ecc76a'], 'Đà Nẵng': ['phap', '#e9cf8e'], 'Thanh Hóa': ['moi', '#e5d7b2'] };
  function hallFrench(m, t, l, wall, y, z, rnd) { // three part French-era station: tall middle with clock gable, long wings with arcades
    const T = '#f6eed8', sh = '#3f7a63', roof = '#b0573a', Wc = 4.6, W = 17, Hw = 4.5, Hc = 7.0; m.mt(WALL); for (const s of [-1, 1]) bx(m, s * Wc, y, z - 8, s * W, y + Hw, z, wall, 0); bx(m, -Wc, y, z - 8.5, Wc, y + Hc, z + 0.55, wall, 0); m.mt(PLAIN); bx(m, -W, y, z, W, y + 0.6, z + 0.07, '#a9917a', 0); bx(m, -Wc, y, z + 0.5, Wc, y + 0.6, z + 0.63, '#a9917a', 0);
    for (const s of [-1, 1]) { cornice(m, min(s * Wc, s * W), max(s * Wc, s * W), y + Hw, z, T); hip(m, min(s * (Wc - 1), s * W), max(s * (Wc - 1), s * W), z, z - 8, y + Hw + 0.14, 2.2, 0.55, roof); for (let i = 0; i < 4; i++) { const x = s * (Wc + 1.65 + i * 3.05); opening(m, x, y + (i === 1 ? 0.02 : 1.0), 1.25, i === 1 ? 2.9 : 1.95, z, { arch: 1, door: i === 1, shut: i === 1 ? 0 : sh, trim: T }); pilaster(m, s * (Wc + 0.12 + i * 3.05), y, y + Hw - 0.1, z, T); } pilaster(m, s * (W - 0.2), y, y + Hw - 0.1, z, T); }
    const zc = z + 0.55; for (const s of [-1, 1]) { pilaster(m, s * (Wc - 0.25), y, y + Hc - 0.1, zc, T); pilaster(m, s * 1.62, y, y + Hc - 0.1, zc, T); opening(m, s * 3.0, y + 0.02, 1.35, 2.95, zc, { arch: 1, door: 1, trim: T }); opening(m, s * 3.0, y + 4.2, 1.1, 1.75, zc, { arch: 1, shut: sh, trim: T }); } opening(m, 0, y + 0.02, 2.0, 3.35, zc, { arch: 1, door: 1, trim: T }); opening(m, 0, y + 4.25, 1.35, 1.75, zc, { arch: 1, trim: T });
    cornice(m, -Wc, Wc, y + Hc, zc, T, 0.3); hip(m, -Wc, Wc, zc - 0.2, z - 8.5, y + Hc + 0.14, 2.9, 0.35, roof);
    { m.mt(WALL); const y0 = y + Hc + 0.14, C = colour(wall), b = m.nv, g = [[-2.3, 0], [2.3, 0], [2.3, 0.55], [1.75, 0.75], [1.35, 1.75], [0.7, 2.25], [0, 2.4], [-0.7, 2.25], [-1.35, 1.75], [-1.75, 0.75], [-2.3, 0.55]]; for (const p of g) m.v([p[0], y0 + p[1], zc + 0.12], [0, 0, 1], C); for (let i = 1; i < g.length - 1; i++) m.ix.push(b, b + i, b + i + 1); m.mt(PLAIN); m.tube(g.slice(1).map(p => [p[0], y0 + p[1], zc + 0.12]), 0.11, T, 6); m.ball(0, y0 + 2.62, zc + 0.1, 0.17, 0.2, 0.17, T, 8); clock(m, t, 0, y0 + 1.22, zc + 0.15, 0.72); hands(l, 0, y0 + 1.22, zc + 0.23, 0.72); }
    // glass and iron awning
    const ya = y + 3.75, zo = z + 3.6; m.mt(METAL); for (let i = -5; i <= 5; i++) { const x = i * 3.05; if (abs(i) > 5) continue; m.tube([[x, ya - 0.95, z + 0.4], [x, ya - 0.35, z + 0.9], [x, ya - 0.1, z + 2.0], [x, ya, zo]], 0.04, '#2f5a4e', 4); m.rod([x, ya + 0.3, z + 0.1], [x, ya, zo], 0.04, '#2f5a4e', 4); } m.mt(GLASS); m.quad([-15.4, ya + 0.03, zo], [15.4, ya + 0.03, zo], [15.4, ya + 0.36, z], [-15.4, ya + 0.36, z], nrm([0, 1, 0.1]), '#8fb0a6'); m.mt(PLAIN); for (let i = 0; i < 50; i++) { const x = -15.4 + i * 0.616; m.quad([x, ya - 0.17, zo + 0.01], [x + 0.308, ya - 0.27, zo + 0.01], [x + 0.616, ya - 0.17, zo + 0.01], [x + 0.308, ya + 0.04, zo + 0.01], [0, 0, 1], i % 2 ? '#e9e0c6' : '#3f7a63'); } bx(m, -15.4, ya - 0.02, zo - 0.04, 15.4, ya + 0.1, zo + 0.05, '#2f5a4e', 0);
    quad(t, 1.75, y + 3.05, 4.25, y + 3.75, zc + 0.12, '#ffffff', R.ve); quad(t, -4.25, y + 3.05, -1.75, y + 3.75, zc + 0.12, '#ffffff', R.cho); quad(t, 5.35, y + 1.2, 6.25, y + 2.6, z + 0.16, '#ffffff', R.gio); quad(t, -8.3, y + 1.2, -7.4, y + 2.6, z + 0.16, '#ffffff', R.poster);
    for (const x of [-11, -4.6, 4.6, 11]) { m.mt(PLAIN); m.glow = 3; m.ball(x, ya - 0.35, z + 1.9, 0.12, 0.12, 0.12, '#ffeccb', 8); m.glow = 0; m.lamps.push([x, ya - 0.35, z + 1.9]); }
  }
  function hallModern(m, t, l, wall, y, z, rnd) { // seventies and later: concrete frame, tall glass, long flat canopy
    const T = '#f4f1e6', W = 17, H = 7.2; m.mt(WALL); bx(m, -W, y, z - 9, W, y + H, z, wall, 0); m.mt(PLAIN); bx(m, -W - 0.5, y + H, z - 9.5, W + 0.5, y + H + 0.55, z + 0.9, T); bx(m, -W, y, z, W, y + 0.5, z + 0.06, '#8f8a80', 0);
    for (let i = -7; i <= 7; i++) { const x = i * 2.35; bx(m, x - 0.14, y, z, x + 0.14, y + H, z + 0.42, T); if (i < 7) { m.mt(PLAIN); m.glow = 0.9; bx(m, x + 0.3, y + 3.95, z, x + 2.05, y + 6.55, z + 0.05, '#5a7f8c', 0); m.glow = 0; for (let k = 1; k < 4; k++) bx(m, x + 0.3, y + 3.95 + k * 0.65 - 0.025, z + 0.05, x + 2.05, y + 3.95 + k * 0.65 + 0.025, z + 0.09, '#e6e3d8', 0); bx(m, x + 1.15, y + 3.95, z + 0.05, x + 1.2, y + 6.55, z + 0.09, '#e6e3d8', 0); const dr = i % 3 === 0 || i === -1; m.glow = 1; bx(m, x + 0.32, y + (dr ? 0.02 : 1.05), z, x + 2.03, y + 2.85, z + 0.05, dr ? '#54463a' : '#5a6f74', 0); m.glow = 0; if (!dr) for (let k = 1; k < 3; k++) bx(m, x + 0.3 + k * 0.58 - 0.02, y + 1.05, z + 0.05, x + 0.3 + k * 0.58 + 0.02, y + 2.85, z + 0.08, '#dfe3e0', 0); } }
    const ya = y + 3.5, zo = z + 5.0; bx(m, -W + 1, ya, z, W - 1, ya + 0.26, zo, T, 0.03); bx(m, -W + 1, ya + 0.02, zo, W - 1, ya + 0.3, zo + 0.05, '#1f5f8c', 0); for (let i = -3; i <= 3; i++) { const x = i * 4.7 + (i === 0 ? 2.35 : 0); if (i === 0) continue; m.cyl([x, y, zo - 0.8], [x, ya, zo - 0.8], 0.15, 0.15, T, 12); m.cyl([x, y + 0.02, zo - 0.8], [x, y + 0.9, zo - 0.8], 0.157, 0.157, '#1f5f8c', 12); }
    { m.mt(PLAIN); bx(m, -2.9, y + H + 0.5, z - 0.4, 2.9, y + H + 2.5, z + 0.7, T); clock(m, t, -1.85, y + H + 1.5, z + 0.74, 0.8); hands(l, -1.85, y + H + 1.5, z + 0.82, 0.8); t.glow = 0.8; quad(t, -0.85, y + H + 1.22, 2.65, y + H + 1.78, z + 0.72, '#ffffff', R.hall); t.glow = 0; }
    clock(m, t, 2.9, ya - 0.62, zo + 0.02, 0.38); hands(l, 2.9, ya - 0.62, zo + 0.10, 0.38); m.mt(METAL); m.rod([2.9, ya, zo], [2.9, ya - 0.25, zo], 0.03, '#3a4144', 4);
    quad(t, -6.6, y + 2.92, -4.6, y + 3.42, z + 0.44, '#ffffff', R.ve); quad(t, 4.9, y + 2.92, 6.9, y + 3.42, z + 0.44, '#ffffff', R.cho); quad(t, 7.6, y + 1.2, 8.6, y + 2.75, z + 0.3, '#ffffff', R.gio); quad(t, -1.9, y + 1.2, -0.95, y + 2.7, z + 0.3, '#ffffff', R.poster); for (let i = -5; i <= 5; i++) { m.mt(PLAIN); m.glow = 2.6; bx(m, i * 2.9 - 0.6, ya - 0.07, zo - 2.0, i * 2.9 + 0.6, ya, zo - 1.86, '#f4fbff', 0); m.glow = 0; if (i % 2 === 0) m.lamps.push([i * 2.9, ya - 0.1, zo - 1.9]); }
  }
  function halt(m, t, l, wall, y, z, rnd) { // little ochre house with a veranda
    const T = '#f6eed8', sh = ['#3f7a63', '#4a7f96', '#6b8a4a'][Math.floor(rnd() * 3)], W = 4.7, H = 3.35, roof = ['#b0573a', '#a34d34', '#9a5a42'][Math.floor(rnd() * 3)]; m.mt(WALL); bx(m, -W, y, z - 5, W, y + H, z, wall, 0); m.mt(PLAIN); bx(m, -W, y, z, W, y + 0.45, z + 0.06, '#9c8468', 0); cornice(m, -W, W, y + H, z, T, 0.14); hip(m, -W, W, z, z - 5, y + H + 0.14, 1.9, 0.6, roof);
    opening(m, 0, y + 0.02, 1.35, 2.75, z, { arch: 1, door: 1, trim: T }); for (const x of [-3.0, 3.0]) opening(m, x, y + 0.95, 1.05, 1.6, z, { arch: rnd() < 0.5, shut: sh, trim: T }); for (const x of [-W + 0.2, -1.35, 1.35, W - 0.2]) pilaster(m, x, y, y + H - 0.1, z, T);
    const ya = y + 2.95, zo = z + 2.3; m.mt(TILE); m.quad([-W - 0.2, ya - 0.35, zo], [W + 0.2, ya - 0.35, zo], [W + 0.2, ya + 0.4, z], [-W - 0.2, ya + 0.4, z], nrm([0, 1, 0.33]), roof, 1, [-W, 0, W, 2.4]); m.mt(PLAIN); bx(m, -W - 0.2, ya - 0.47, zo - 0.05, W + 0.2, ya - 0.33, zo + 0.02, T, 0); for (const x of [-W + 0.1, -1.7, 1.7, W - 0.1]) { m.cyl([x, y, zo - 0.15], [x, ya - 0.42, zo - 0.15], 0.075, 0.065, '#e9e0c6', 8); m.cyl([x, y, zo - 0.15], [x, y + 0.4, zo - 0.15], 0.11, 0.1, '#9c8468', 8); }
    clock(m, t, 0, y + H + 1.12, z + 0.62, 0.40); { m.mt(WALL); bx(m, -0.6, y + H + 0.2, z - 0.4, 0.6, y + H + 1.65, z + 0.55, wall, 0.02); m.mt(PLAIN); bx(m, -0.72, y + H + 1.62, z - 0.5, 0.72, y + H + 1.76, z + 0.66, T); } hands(l, 0, y + H + 1.12, z + 0.70, 0.40);
    quad(t, -1.05, ya - 0.33 - 0.36, 1.05, ya - 0.33 - 0.13, zo + 0.03, '#ffffff', R.hall); quad(t, 1.5 + 0.35, y + 1.2, 1.5 + 0.95, y + 2.1, z + 0.03, '#ffffff', R.gio); m.mt(PLAIN); m.glow = 3; m.ball(0.0, y + 2.42, z + 1.2, 0.1, 0.12, 0.1, '#ffd9a0', 8); m.glow = 0; m.lamps.push([0, y + 2.4, z + 1.2]);
    pot(m, -1.25, y, z + 0.5, 1.0, rnd, '#e8c02e'); pot(m, 1.25, y, z + 0.5, 0.9, rnd, '#e2413c'); pot(m, -4.3, y, zo + 0.4, 1.2, rnd); bougain(m, 4.6, y, zo - 0.1, 1.9, 2.5, rnd);
  }

  /* ---------------------------------------------------------------- people. all face +x; yaw -PI/2 turns them to the train */
  const FACE = -PI / 2;
  const SHIRT = ['#f4f1e6', '#7fb2e0', '#e0784a', '#58b98a', '#d8d2c0', '#c9574a', '#40618f', '#f0c23c', '#9a86c4', '#e9a6b4'], PANT = ['#33405c', '#2b2d38', '#6b5a45', '#4a4f3c', '#59627a'];
  const bag = (m, col, big) => { m.loft([[-0.17, 0.92, 0, 0.13, big ? 0.11 : 0.08], [-0.18, 1.2, 0, 0.12, big ? 0.1 : 0.07]], col, { n: 8, e: 3 }); };
  const suitcase = (m, x, z, col, h = 0.58) => { m.box(x, h / 2 + 0.05, z, 0.24, h, 0.4, col, 0.04); m.tube([[x, h + 0.03, z - 0.1], [x, h + 0.42, z - 0.1], [x, h + 0.42, z + 0.1], [x, h + 0.03, z + 0.1]], 0.014, '#c9ced6', 4, 'n'); for (const s of [-1, 1]) m.ball(x, 0.04, z + s * 0.14, 0.04, 0.04, 0.03, '#1c1c20', 6); };
  const std = { hip: [0, 0.80, 0], feet: { r: [0.02, 0, 0.11], l: [-0.02, 0, -0.11] }, knee: [1, 0, 0] };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const CAST = {
    man(m, r) { person(m, P(std, { lean: 0.02, fat: 0.02 + r() * 0.03, top: pick(r, SHIRT), bottom: pick(r, PANT), foot: '#33333a', arm: { r: [J.OSC, 0.05, r() * 6, 0.9] }, hands: { r: [0.12, 0.8, 0.24], l: [0.22, 1.12, -0.08] }, hold: { l: p => { m.box(p[0] + 0.03, p[1] + 0.05, p[2], 0.015, 0.14, 0.075, '#15161b', 0.004); m.glow = 0.8; m.box(p[0] + 0.02, p[1] + 0.05, p[2], 0.01, 0.12, 0.06, '#cfe6ff', 0); m.glow = 0; } }, head: { hair: 'short', nod: -0.22, look: 0.3, lph: r() * 6 } })); bag(m, pick(r, ['#33507f', '#7a3a2c', '#3f6a4c']), 1); suitcase(m, 0.1, 0.45, pick(r, ['#b3261c', '#2f6fa8', '#e8b23a', '#4a4f63'])); },
    girl(m, r) { person(m, P(std, { fem: 1, top: pick(r, SHIRT), bottom: '#e3ab7f', legR: 0.064, foot: '#f2d9cf', arm: { r: [J.OSC, 0.05, 1, 0.8] }, hands: { r: [0.16, 0.9, 0.22], l: [0.12, 0.92, -0.2] }, head: { hair: pick(r, ['long', 'pony']), look: 0.6, lph: r() * 6, smile: 1 } })); m.loft([[0, 0.83, 0, 0.175, 0.135], [0, 0.66, 0, 0.215, 0.175], [0, 0.46, 0, 0.25, 0.21]], pick(r, ['#e2577f', '#3a7a92', '#f2b83c', '#6d4a9c']), { n: 11, cap: 'n', T: [0, 1, 0] }); bag(m, pick(r, ['#e8c04a', '#e2577f', '#7fb2e0'])); },
    farewell(m, r) { // grandmother in ba ba waving, a child pulling her sleeve
      person(m, P(std, { fem: 1, lean: 0.06, top: pick(r, ['#8a5bb0', '#2f7a72', '#b0528a']), sleeve: 'long', bottom: '#241f28', foot: '#d8b08c', arm: { r: [J.OSC, 0.32, 0, 4.2] }, elbow: [0.1, -1, 0.5], hands: { r: [0.22, 1.62, 0.3], l: [0.14, 0.84, -0.26] }, head: { hair: 'bun', hairCol: '#c9c6c2', smile: 1, look: 0.15 } })); m.push(0.12, 0, -0.5, 0.2, 0, 0, 0.64); person(m, P(std, { shorts: 1, top: pick(r, ['#f0c23c', '#e2413c', '#7fb2e0']), bottom: '#33405c', foot: '#f0c23c', arm: { l: [J.OSC, 0.4, 1, 5.3] }, elbow: [0.1, -1, 0.3], hands: { l: [0.22, 1.66, -0.24], r: [0.1, 1.2, 0.34] }, head: { hair: 'short', hs: 1.15, smile: 1, look: 0.3 } })); m.pop(); },
    couple(m, r) { person(m, P(std, { top: '#40618f', bottom: '#2b2d38', foot: '#e9e4d6', hands: { r: [0.1, 0.8, 0.22], l: [0.02, 1.12, -0.44] }, head: { hair: 'short', yaw: 0.7, look: 0.1 } })); m.push(0.0, 0, -0.5, 0.1, 0, 0, 0.94); person(m, P(std, { fem: 1, lean: 0.03, top: '#f3b7bd', bottom: '#59627a', foot: '#f5f5f0', hands: { r: [0.05, 1.0, 0.3], l: [0.12, 0.85, -0.2] }, head: { hair: 'long', yaw: -0.6, look: 0.1, smile: 1 } })); m.pop(); suitcase(m, 0.15, 0.5, '#c98a4a', 0.5); },
    soldier(m, r) { person(m, P(std, { top: '#5f7046', sleeve: 'long', bottom: '#5a6a42', foot: '#23232a', hands: { r: [0.1, 0.8, 0.22], l: [0.1, 1.2, -0.05] }, head: { hat: 'coi', look: 0.5 } })); m.loft([[-0.2, 0.82, 0, 0.17, 0.12], [-0.22, 1.25, 0, 0.16, 0.12]], '#66744a', { n: 9, e: 3 }); },
    chief(m) { // station master: white shirt, red-banded cap, green flag, red flag rolled under the arm
      person(m, P(std, { lean: -0.01, fat: 0.03, top: '#eef0ee', bottom: '#1f2a44', foot: '#17171c', arm: { r: [J.FLAG, 1, 0, 1] }, elbow: [-0.1, -1, 0.35], hands: { r: [0.1, 0.80, 0.26], l: [0.14, 0.98, -0.2] }, hold: { r: p => { m.cyl([p[0] - 0.04, p[1] + 0.05, p[2]], [p[0] + 0.10, p[1] - 0.52, p[2] + 0.02], 0.012, 0.012, '#e9dcb8', 5); const c = colour('#1f9a4c'), b = m.nv; for (let i = 0; i <= 4; i++) for (const u of [0, 1]) m.v([p[0] + 0.0 + u * 0.10 + i * 0.085, p[1] - 0.12 - u * 0.36 + i * 0.02, p[2] + 0.02 + 0.03 * sin(i * 1.7)], [0, 0, 1], c, 0.9 + 0.12 * (i % 2)); for (let i = 0; i < 4; i++) { const q = b + i * 2; m.ix.push(q, q + 1, q + 3, q, q + 3, q + 2); } }, l: p => m.cyl([p[0] + 0.1, p[1] + 0.04, p[2]], [p[0] - 0.42, p[1] + 0.02, p[2] + 0.02], 0.03, 0.03, '#c8281e', 7) }, head: { hair: 'short', look: 0.35 } }));
      const h = [0.03, 1.555, 0]; m.lathe([[0.13, h[1] - 0.01], [0.135, h[1] + 0.05]], '#c8281e', { n: 12, x: h[0], z: 0 }); m.lathe([[0.135, h[1] + 0.05], [0.185, h[1] + 0.10], [0.17, h[1] + 0.135], [0.004, h[1] + 0.14]], '#1f2a44', { n: 12, x: h[0] - 0.01, z: 0 }); m.loft([[0.12, h[1], 0, 0.1, 0.01], [0.23, h[1] - 0.03, 0, 0.07, 0.01]], '#17171c', { n: 7 }); m.dot(0.165, h[1] + 0.035, 0, 0.022, '#f0c23c'); },
    vendor(m, r) { // squatting seller in a conical hat between two baskets: boiled corn, eggs, rice cakes
      stool(m, 0, 0, '#2f7ad1'); person(m, sit({ fem: 1, top: pick(r, ['#8a5bb0', '#c9574a', '#2f7a72']), sleeve: 'long', bottom: '#241f28', foot: '#c98a4a', arm: { r: [J.OSC, 0.2, 0, 2.3] }, hands: { r: [0.42, 0.62, 0.22], l: [0.3, 0.5, -0.14] }, head: { hat: 'non', hair: 'bun', strap: '#e2577f', smile: 1, look: 0.7 } })); const steam = [];
      for (const s of [-1, 1]) { basket(m, 0.55, 0, s * 0.42, 0.3, 0.24); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = 0.065 * Math.sqrt(i); if (s > 0) { m.push(0.55 + cos(a) * q, 0.27 - q * 0.12, 0.42 + sin(a) * q, a); m.loft([[-0.09, 0, 0, 0.012], [-0.04, 0.0, 0, 0.032], [0.05, 0, 0, 0.034], [0.09, 0, 0, 0.015]], i % 4 ? '#f2c83a' : '#8fb84a', { n: 5 }); m.pop(); } else m.ball(0.55 + cos(a) * q, 0.27 - q * 0.12, -0.42 + sin(a) * q, 0.042, 0.05, 0.042, i % 3 ? '#efd9bd' : '#e2bd96', 6, { rows: 4 }); } } void steam; },
    ganh(m) { // walking with a shoulder pole
      person(m, { hip: [0, 0.80, 0], lean: 0.08, fem: 1, walk: 1, top: '#5a4fa0', sleeve: 'long', bottom: '#241f28', foot: '#d8b08c', hands: { r: [0.26, 1.24, 0.17], l: [-0.02, 0.76, -0.24] }, head: { hat: 'non', hair: 'bun', strap: '#7a4fc0' } }); const pole = []; for (let i = 0; i <= 6; i++) { const x = -0.92 + i * 0.307; pole.push([x, 1.285 - x * x * 0.07, 0.17, 0.018]); } m.loft(pole, '#a8793f', { n: 5 });
      for (const s of [-1, 1]) { const x = s * 0.86; m.joint(J.BOB, x, 1.24, 0.17, 0.045, s > 0 ? 0 : 0.5, 0.10); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; m.rod([x, 1.23, 0.17], [x + cos(a) * 0.27, 0.40, 0.17 + sin(a) * 0.27], 0.008, '#6e4d28', 3); } basket(m, x, 0.22, 0.17, 0.31, 0.20); for (let i = 0; i < 12; i++) { const a = i * 2.4, q = 0.07 * Math.sqrt(i); m.ball(x + cos(a) * q, 0.47 - q * q * 1.5, 0.17 + sin(a) * q, 0.065, 0.065, 0.065, s > 0 ? (i % 2 ? '#ff9d1f' : '#ffb52e') : (i % 2 ? '#8fc44a' : '#5f9a3a'), 6, { rows: 4 }); } m.off(); } },
    traveller(m, r) { person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.05, fat: 0.02, top: pick(r, SHIRT), bottom: pick(r, PANT), foot: '#e9e4d6', head: { hair: 'short', hat: r() < 0.4 ? 'cap' : undefined, hatCol: '#c8281e', look: 0.4 } }); bag(m, pick(r, ['#2f6fa8', '#7a3a2c', '#3f6a4c']), 1); },
    student(m, r) { person(m, { hip: [0, 0.80, 0], walk: 1, fem: 1, lean: 0.03, top: '#f4f4f0', bottom: '#2b3a5c', foot: '#f5f5f0', head: { hair: 'pony', look: 0.4, smile: 1 } }); bag(m, '#e2577f'); },
    porter(m) { // pushing a luggage barrow
      person(m, { hip: [0, 0.80, 0], walk: 1, lean: 0.16, top: '#2f5a9c', bottom: '#33405c', foot: '#6b4a32', hands: { r: [0.44, 0.98, 0.2], l: [0.44, 0.98, -0.2] }, head: { hair: 'short', hat: 'cap', hatCol: '#2f5a9c' } }); m.rod([0.44, 0.98, -0.24], [0.44, 0.98, 0.24], 0.018, '#c8281e', 5); for (const s of [-1, 1]) m.rod([0.44, 0.98, s * 0.24], [0.62, 0.3, s * 0.3], 0.02, '#c8281e', 4); m.box(1.15, 0.3, 0, 1.15, 0.05, 0.66, '#b0483a', 0.01); for (const x of [0.75, 1.55]) for (const s of [-1, 1]) { m.push(x, 0.14, s * 0.28); m.torus(0, 0, 0, 0.1, 0.035, '#1c1c20', 10, 5); m.pop(); }
      m.box(0.92, 0.52, 0.04, 0.5, 0.38, 0.5, '#b98a4c', 0.03); m.box(1.42, 0.48, -0.05, 0.42, 0.3, 0.54, '#2f6f62', 0.04); m.box(1.0, 0.83, 0, 0.6, 0.24, 0.42, '#c8483a', 0.05); m.loft([[1.4, 0.62, 0.05, 0.2, 0.2], [1.42, 0.86, 0.05, 0.18, 0.18], [1.42, 0.95, 0.05, 0.06, 0.06]], '#e4dcc4', { n: 8, T: [0, 1, 0] }); },
    seated(m, r) { person(m, P(sit({}), { hip: [0, 0.50, 0], lean: -0.06, feet: { r: [0.4, 0, 0.12], l: [0.36, 0, -0.14] }, top: pick(r, SHIRT), bottom: pick(r, PANT), foot: '#c98a4a', hands: { r: [0.3, 0.62, 0.1], l: [0.28, 0.6, -0.1] }, head: { hair: pick(r, ['short', 'bun']), nod: -0.12, look: 0.4, lph: r() * 6 } })); },
    oldman(m) { person(m, P(sit({}), { hip: [0, 0.50, 0], lean: 0.05, feet: { r: [0.4, 0, 0.12], l: [0.36, 0, -0.14] }, top: '#e9e4d6', sleeve: 'long', bottom: '#59603a', foot: '#6b4a32', hands: { r: [0.42, 0.86, 0.06], l: [0.4, 0.84, -0.05] }, head: { hair: 'short', hairCol: '#d8d6d2', beard: '#e4e2de', look: 0.35 } })); m.cyl([0.46, 0, 0.0], [0.42, 0.9, 0], 0.014, 0.018, '#7a4d28', 5); },
  };
  function cart(m, t, l, x, y, z, r) { // steel food trolley with a glass case, sticky rice and hot pots under a striped awning
    m.mt(METAL); m.push(x, y, z); m.box(0, 0.55, 0, 1.5, 0.62, 0.7, '#c4cbd0', 0.03); m.box(0, 0.89, 0, 1.58, 0.05, 0.78, '#dfe4e6', 0.01); for (const a of [-0.55, 0.55]) for (const s of [-1, 1]) { m.push(a, 0.14, s * 0.3); m.torus(0, 0, 0, 0.11, 0.035, '#1c1c20', 10, 5); m.pop(); } for (const a of [-0.76, 0.76]) for (const s of [-1, 1]) m.rod([a, 0.9, s * 0.36], [a, 2.05, s * 0.36], 0.018, '#d9dde2', 4);
    m.mt(PLAIN); m.glow = 0.55; m.box(-0.35, 1.0, 0, 0.7, 0.18, 0.5, '#f0d27a', 0.03); m.glow = 0; for (let i = 0; i < 8; i++) m.box(-0.62 + (i % 4) * 0.18, 1.14, -0.12 + (i > 3 ? 0.24 : 0), 0.15, 0.09, 0.18, ['#f4f1e6', '#e8a53a', '#7cb04a', '#a03a6a'][i % 4], 0.02); m.mt(METAL); for (const px of [0.2, 0.55]) { m.lathe([[0.15, 0.91], [0.155, 1.16], [0.16, 1.17]], '#b9c0c5', { n: 11, x: px, z: 0 }); m.lathe([[0.16, 1.17], [0.1, 1.22], [0.02, 1.24], [0.02, 1.27], [0.004, 1.27]], '#d5dadd', { n: 11, x: px, z: 0 }); }
    m.mt(PLAIN); for (let i = 0; i < 8; i++) { const a = -0.92 + i * 0.23; m.quad([a, 1.98, 0.62], [a + 0.23, 1.98, 0.62], [a + 0.23, 2.3, 0], [a, 2.3, 0], nrm([0, 1, 0.5]), i % 2 ? '#f4efe0' : '#d8402f'); m.quad([a, 1.98, -0.62], [a + 0.23, 1.98, -0.62], [a + 0.23, 2.3, 0], [a, 2.3, 0], nrm([0, 1, -0.5]), i % 2 ? '#f4efe0' : '#d8402f'); m.quad([a, 1.84, 0.63], [a + 0.23, 1.84, 0.63], [a + 0.23, 1.98, 0.62], [a, 1.98, 0.62], [0, 0, 1], i % 2 ? '#f4efe0' : '#d8402f'); } m.glow = 3; m.ball(0, 1.78, 0.1, 0.06, 0.08, 0.06, '#ffd88a', 7); m.glow = 0; m.lamps.push([x, y + 1.75, z + 0.1, 0.5]); m.pop(); quad(t, x - 0.6, y + 0.34, x + 0.6, y + 0.78, z + 0.365, '#ffffff', R.xoi);
    l.push(x + 0.1, y, z - 0.62, FACE); person(l, P(std, { fem: 1, lean: 0.12, top: '#3f8fa8', bottom: '#2b2d38', foot: '#e9e4d6', arm: { r: [J.OSC, 0.16, 0, 3.1] }, hands: { r: [0.42, 1.12, 0.2], l: [0.36, 1.06, -0.16] }, head: { hat: 'cap', hatCol: '#3f8fa8', hair: 'pony', smile: 1, look: 0.5 } })); l.box(0.155, 0.95, 0, 0.02, 0.5, 0.3, '#f4efe0', 0); l.pop(); l.blobs.push([x, z, 0.95, 0.6], [x + 0.1, z - 0.62, 0.35, 0.35]);
  }

  /* ---------------------------------------------------------------- shaders */
  const NM = 6, NL = 6;
  const VS = `attribute vec3 color; attribute vec4 aP,aQ,aR; uniform vec4 uM[${NM}],uMw[${NM}]; uniform float uT,uFlag,uWind; uniform vec2 uClk; varying vec3 vC,vN,vW,vL; varying vec2 vU; varying vec3 vQ;
void rot(inout vec3 p,inout vec3 n,vec3 o,vec3 k,float a){ float c=cos(a),s=sin(a); vec3 v=p-o; p=o+v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); n=n*c+cross(k,n)*s+k*dot(k,n)*(1.-c); }
void main(){ vec3 p=position,n=normal; vec4 mw=vec4(0.); vec4 mp=vec4(0.); if(aQ.w>-.5){ int i=int(aQ.w+.5); mp=uM[i]; mw=uMw[i]; }
  float ty=aP.x; if(ty>.5){ vec3 o=aP.yzw,ax=vec3(sin(aR.z),0.,cos(aR.z)); float amp=aR.x,ph=aR.y,fr=aR.w,g=mw.x,W=mw.y;
    if(ty<2.5){ float s=sin(g+ph),k=smoothstep(o.y-.30,o.y-.44,p.y); rot(p,n,vec3(o.x,o.y-.37,o.z),ax,-k*W*2.1*max(0.,cos(g+ph))); rot(p,n,o,ax,W*s); }
    else if(ty<3.5) rot(p,n,o,ax,amp*W*sin(g+ph)); else if(ty<4.5) rot(p,n,o,ax,amp*sin(uT*fr+ph)); else if(ty<5.5) rot(p,n,o,vec3(0.,1.,0.),amp*1.3*sin(uT*.41+ph+1.7*sin(uT*.23+ph)));
    else if(ty<12.5){ p.y+=amp*sin(g*2.+ph)*step(.01,W); rot(p,n,o,vec3(0.,0.,1.),fr*sin(g+ph*2.)*W*2.); }
    else if(ty<15.5){ float d=length(p-o); rot(p,n,o,vec3(0.,1.,0.),amp*d*4.*sin(uT*fr-d*5.)); }
    else if(ty<17.5) rot(p,n,o,ax,uFlag*(2.35+.14*sin(uT*3.1)));
    else rot(p,n,o,vec3(0.,0.,1.),-(ty<18.5?uClk.x:uClk.y)); }
  if(aQ.w>-.5){ p.y-=.8*(1.-cos(mw.y*sin(mw.x))); float c=cos(mp.w),s=sin(mp.w); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+mp.xyz; n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c); }
  vL=p; vN=n; vC=color; vU=uv; vQ=aQ.xyz; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const FS = `precision highp float; uniform vec3 uHs,uHg,uSunC,uSunD,uHz,uHor; uniform float uNight,uRain,uT,uSp,uFog,uSx; uniform vec4 uB; uniform float uCan; uniform vec4 uL[${NL}]; uniform sampler2D uTx; varying vec3 vC,vN,vW,vL,vQ; varying vec2 vU;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
// what stands between this point and the sun: the hall in the morning, the train in the afternoon
float shade(vec3 P){ if(uSunD.z<-.02){ if(P.z<uB.x-.2) return 1.; if(P.z<uB.x+uCan&&P.y<uB.w+3.9) return 0.; float t=(uB.x-2.-P.z)/uSunD.z; vec3 q=P+uSunD*t; float s=.1+.05*t; return 1.-smoothstep(uB.y+s,uB.y-s,q.y)*smoothstep(uB.z+s,uB.z-s,abs(q.x)); }
  if(uSunD.z>.02){ float t=(-1.4-P.z)/uSunD.z; vec3 q=P+uSunD*t; q.x+=uSx; float s=.05+.03*t; float body=smoothstep(3.75+s,3.75-s,q.y); vec2 w=vec2(mod(q.x+.6,1.7)-.85,q.y-2.3); float hole=smoothstep(.55+s,.55-s,abs(w.x))*smoothstep(.42+s,.42-s,abs(w.y))*.55; return 1.-body*(1.-hole); } return 1.; }
void main(){ vec3 n=normalize(vN),e=vW-cameraPosition; float D=length(e); vec3 v=e/D; if(dot(n,v)>.12) n=-n; float m=floor(vQ.x+.5),g=.12; vec3 a=vC,E=vec3(0.); float gl=vQ.z;
  if(m==1.){ float s=ns(vL.xy*vec2(.9,.7)),s2=ns(vL.xy*vec2(5.,1.1)); a*=.86+.22*s; float y=vL.y-uB.w; a=mix(a,a*vec3(.62,.58,.50),smoothstep(1.6,.2,y+s2*1.3)*.55+smoothstep(.72,.95,s2)*.16); a*=.95+.1*ns(vL.xy*22.); }
  else if(m==2.){ float r=vU.y/.24,c=vU.x/.20+.5*mod(floor(r),2.); float k=fract(r); a*=.72+.42*h2(vec2(floor(c),floor(r)))*.7+.18*k; a*=.72+.28*smoothstep(.0,.25,k); a*=.9+.14*abs(sin(c*3.1416)); a=mix(a,a*vec3(.6,.62,.5),smoothstep(.55,.9,ns(vU*.7))*.5); }
  else if(m==3.){ vec2 q=vL.xz/vec2(.4,.4); vec2 f=abs(fract(q)-.5); float ln=smoothstep(.5,.455,max(f.x,f.y)); a*=(.82+.2*h2(floor(q)))*mix(.72,1.,mix(1.,ln,smoothstep(26.,8.,D))); a*=.86+.24*ns(vL.xz*.8); g=.25+uRain*.6*(.4+.6*ns(vL.xz*.6)); a*=1.-.35*uRain; }
  else if(m==4.) g=.55; else if(m==5.) g=.7; else if(m==6.){ vec4 t=texture2D(uTx,vU); if(t.a<.5) discard; a=t.rgb*t.rgb*(t.rgb*.305+.695)*vC; g=.02; }
  else if(m==7.) a*=.8+.4*ns(vL.xy*6.+vL.z*4.);
  float s=shade(vL); vec3 L=mix(uHg,uHs,n.y*.5+.5); L*=1.-.38*smoothstep(uB.x+5.5,uB.x,vL.z)*step(vL.y,uB.w+3.7)*.8; float d=dot(n,uSunD); L+=uSunC*s*(m==7.?max(d*.6+.4,0.):max(d,0.))*.62; vec3 c=a*L;
  for(int i=0;i<${NL};i++){ vec3 l=uL[i].xyz-vL; float d2=dot(l,l); vec3 u=l*inversesqrt(d2); c+=a*vec3(1.,.66,.32)*uL[i].w*max(0.,(dot(n,u)+.25)/1.25)*smoothstep(-.35,.25,u.y)/(1.2+d2)*uNight; }
  vec3 R=reflect(v,n); float F=.04+.96*pow(1.-max(0.,-dot(v,n)),5.); c+=mix(uHg,mix(uHor,uHs,.4),smoothstep(-.15,.25,R.y))*F*g*(m==3.?.8:.7); c+=uSunC*s*pow(max(dot(normalize(uSunD-v),n),0.),60.)*g*.7;
  if(m==3.&&uRain>.05){ for(int i=0;i<${NL};i++){ vec3 l=uL[i].xyz-vL; vec3 rr=normalize(R*vec3(1.,1.,1.)+vec3(0.,.02,0.)); float q=max(dot(normalize(l),rr),0.); c+=vec3(1.,.66,.32)*uL[i].w*pow(q,90.)*uNight*uRain*.05; } }
  if(gl>0.&&gl<1.2&&m<.5) c+=mix(uHor,uHs,.3)*(.05+.16*smoothstep(.35,.75,ns(vL.xy*vec2(.8,.35)+vL.yx*.25+uSx*.05)));
  if(gl>0.){ float on=smoothstep(.25,.6,uNight); if(m==6.) E=a*gl*on*.9; else if(gl<1.2){ float fl=h2(floor(vL.xy*.7)+3.); E=vec3(1.25,.74,.33)*gl*on*(.35+.75*fl)*(.65+.35*ns(vL.xy*3.)); } else E=a*gl*on*1.25; c+=E; }
  c=mix(c,uHz,1.-exp(-D*uFog)); gl_FragColor=vec4(c,1.-min(uSp*.28/max(D,1.),.12)*8.); }`;
  const DV = `attribute vec4 aC; attribute vec2 aK; uniform vec4 uM[${NM}]; uniform vec3 uSunD; varying vec2 q; varying float k,vD; void main(){ q=position.xy; vec3 p=vec3(aC.x,position.z+.012,aC.y); if(aK.y>-.5){ vec4 m=uM[int(aK.y+.5)]; p.xz+=m.xz; } vec2 r=aC.zw; if(aK.x<.5){ p.xz+=q*r*1.35; k=.5; } else { vec2 d=normalize(-uSunD.xz+vec2(1e-4)); float L=min(1.7*length(uSunD.xz)/max(uSunD.y,.1),4.5); vec2 s=vec2(-d.y,d.x); p.xz+=d*(q.x*(L*.5+.1)+L*.5)+s*q.y*r.x*.85; k=-1.; p.y+=.004; } vec4 w=modelMatrix*vec4(p,1.); vD=0.; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z-=.0006*gl_Position.w; }`;
  const DF = `precision highp float; varying vec2 q; varying float k,vD; uniform float uSunK; void main(){ float d=length(q); float a=k>0.?pow(max(0.,1.-d),1.2)*.62:smoothstep(1.,.5,d)*uSunK*.42*(1.-.4*q.x); gl_FragColor=vec4(.012,.012,.02,a); }`;

  /* ---------------------------------------------------------------- hour by hour: how many people */
  const HB = [.18, .1, .08, .1, .3, .7, 1, 1, .85, .75, .7, .7, .6, .5, .55, .65, .8, 1, 1, .95, .8, .6, .4, .28, .18];
  const curve = h => { h = ((h % 24) + 24) % 24; const i = Math.floor(h); return lerp(HB[i], HB[i + 1], h - i); };

  function create(world) {
    const THREE = world.THREE || root.THREE, group = new THREE.Group(); group.name = 'station'; group.matrixAutoUpdate = false; group.visible = false; (world.outside || world.scene).add(group);
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const g2 = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4; tx.colorSpace = THREE.NoColorSpace || '';
    const V3 = () => ({ value: new THREE.Vector3() }), arr = (n, f) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(f || 0, 0, 0, 0)) }), num = v => ({ value: v });
    const U = { uHs: V3(), uHg: V3(), uSunC: V3(), uSunD: V3(), uHz: V3(), uHor: V3(), uNight: num(0), uRain: num(0), uT: num(0), uSp: num(0), uFog: num(0.0006), uSx: num(0), uCan: num(3), uB: { value: new THREE.Vector4(-18, 9, 17, 0.95) }, uL: arr(NL), uTx: { value: tx }, uM: arr(NM), uMw: arr(NM), uFlag: num(0), uWind: num(0), uClk: { value: new THREE.Vector2() }, uSunK: num(0) };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, side: THREE.DoubleSide, toneMapped: false }), dec = new THREE.ShaderMaterial({ vertexShader: DV, fragmentShader: DF, uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    let cur = null, S0 = 0, built = '', movers = [], flagT = 0, lastV = 0, T = 0, dead = false, stats = { calls: 0, tris: 0, buildMs: 0 };
    const mesh = (geo, m, ro) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ro; group.add(o); return o; };
    function clear() { for (const o of group.children.slice()) { group.remove(o); if (o.geometry) o.geometry.dispose(); } }

    function build(stop, hour) {
      const t0 = Date.now(); clear(); const st = (Tau.STATIONS || []).find(s => s.km === stop.km && (s.qua || !Tau.STOPS)), r = Tau.rng('ga' + stop.ten), rp = Tau.rng('nguoi' + stop.ten + Math.floor(hour)), i0 = (Tau.STOPS || []).findIndex(s => s.km === stop.km), prev = i0 > 0 ? Tau.STOPS[i0 - 1] : null, next = i0 >= 0 && Tau.STOPS[i0 + 1] || null, big = !!st;
      paint(g2, stop, prev, next, big); tx.needsUpdate = true; if (document.fonts && document.fonts.load) Promise.all(["700 40px 'Barlow Condensed'", '800 40px Phudu'].map(f => document.fonts.load(f, 'GA CHỢ TÍA ệữơđẳ'))).then(() => { if (cur === stop && !dead) { paint(g2, stop, prev, next, big); tx.needsUpdate = true; } }).catch(() => {});
      const mk = () => { const m = new M(1); m.slot = -1; m.ao = 0; m.lamps = []; m.blobs = []; m.mat = PLAIN; return m; }, m = mk(), t = mk(), l = mk(); t.mat = TEXT; const y = big ? 0.95 : 0.7, L = big ? 95 : 42, zf = big ? -18 : -13.6; l.lamps = m.lamps; l.blobs = m.blobs;
      // platform: paving, stone lip, yellow line, white dashes; the bed of the track between train and platform stays the world's
      m.mt(PAVE); m.quad([-L, y, -2.75], [L, y, -2.75], [L, y, zf - 4], [-L, y, zf - 4], [0, 1, 0], big ? '#b9ae9a' : '#b3a48c'); m.mt(PLAIN); m.quad([-L, y + 0.004, -2.0], [L, y + 0.004, -2.0], [L, y + 0.004, -2.75], [-L, y + 0.004, -2.75], [0, 1, 0], '#cfc8b8'); m.quad([-L, y + 0.01, -2.8], [L, y + 0.01, -2.8], [L, y + 0.01, -2.98], [-L, y + 0.01, -2.98], [0, 1, 0], '#e9b72c'); m.mt(WALL); m.quad([-L, -0.6, -2.0], [L, -0.6, -2.0], [L, y, -2.0], [-L, y, -2.0], [0, 0, 1], '#8f887a'); for (const s of [-1, 1]) m.quad([s * L, y, -2], [s * (L + 9), -0.4, -2], [s * (L + 9), -0.4, zf - 4], [s * L, y, zf - 4], [0, 1, 0], '#a59a86'); m.quad([-L, -0.6, zf - 4], [L, -0.6, zf - 4], [L, y, zf - 4], [-L, y, zf - 4], [0, 0, -1], '#8f887a');
      const sty = big ? STYLE[stop.ten] || ['phap', ['#e6b450', '#ebc66e', '#dfa848', '#e9cd8a'][Math.floor(r() * 4)]] : ['halt', ['#e3ae4a', '#e8c06a', '#dba344', '#e5c98c'][Math.floor(r() * 4)]]; (sty[0] === 'phap' ? hallFrench : sty[0] === 'moi' ? hallModern : halt)(m, t, l, sty[1], y, zf, r);
      U.uB.value.set(zf, big ? y + 8 : y + 4.6, big ? 17 : 4.8, y);
      U.uCan.value = sty[0] === 'moi' ? 5 : sty[0] === 'phap' ? 3.6 : 2.3;
      // furniture
      const zs = big ? -11.4 : -10.2, sx = big ? 0.35 : 0.3; nameBoard(m, t, sx, y + (big ? 2.2 : 1.75), zs, big ? 3.7 : 3.1, y); m.blobs.push([sx - (big ? 1.5 : 1.27), zs - 0.1, 0.22, 0.22], [sx + (big ? 1.5 : 1.27), zs - 0.1, 0.22, 0.22]);
      if (big) { for (const x of [-31, 31, -62, 62]) nameBoard(m, t, x, y + 2.2, zs, 3.7, y); for (let i = -4; i <= 4; i++) { const x = i * 11 + 5.6; lampPost(m, x, y, -9.2, 4.6, 1); m.blobs.push([x, -9.2, 0.35, 0.3]); } for (const x of [-7.4, -2.9, 3.6, 8.6, 15, -14]) { bench(m, x, y, -13.2, 1.9, '#9a6a3c'); m.blobs.push([x, -13.2, 1.1, 0.4]); } for (const x of [-5.1, 6.2, -11, 12]) pot(m, x, y, -13.6, 1.5, r, pick(r, ['#e2413c', '#e8c02e', '#f3b7d0'])); m.mt(METAL); for (const x of [-9.5, 9.6]) { m.cyl([x, y, -12.2], [x, y + 0.75, -12.2], 0.22, 0.25, '#2f7a4c', 12); } m.mt(PLAIN); quad(t, 4.95, y + 2.9, 5.55, y + 3.32, -9.1, '#ffffff', R.ke); }
      else { lampPost(m, -2.35, y, -9.4, 4.0, 0); m.blobs.push([-2.35, -9.4, 0.32, 0.28]); bench(m, -2.35, y, -11.2, 1.8, '#8a6238'); m.blobs.push([-2.35, -11.2, 1.0, 0.36]); m.mt(PLAIN); for (let i = -9; i <= 9; i++) if (abs(i) > 2) { const x = i * 2.1; bx(m, x - 0.06, y, zf - 2.0, x + 0.06, y + 1.05, zf - 1.88, '#efe9d8'); bx(m, x, y + 0.8, zf - 1.97, x + 2.1, y + 0.88, zf - 1.91, '#efe9d8', 0); bx(m, x, y + 0.42, zf - 1.97, x + 2.1, y + 0.5, zf - 1.91, '#efe9d8', 0); } }
      // people
      const dens = curve(hour), put = (key, x, z, yaw, k = 1) => { l.push(x, y, z, yaw, 0, 0, k); CAST[key](l, rp); l.pop(); l.blobs.push([x, z, 0.36, 0.34]); }, seat = (key, x, z) => { l.push(x, y - 0.0, z, FACE); CAST[key](l, rp); l.pop(); }; movers = []; const mover = (key, z, x0, R0, v) => { if (movers.length >= NM) return; const i = movers.length; l.slot = i; CAST[key](l, rp); l.slot = -1; l.blobs.push([0, 0, key === 'ganh' ? 0.9 : key === 'porter' ? 0.9 : 0.36, 0.34, i]); movers.push({ z, x0, R: R0, v: abs(v), u: rp() * 4 * R0, yaw: 0, y }); };
      if (big) {
        put('chief', -1.75, -8.7, FACE + 0.25); const n = Math.round(1 + dens * 6), spots = [['farewell', 2.35, -9.3], ['man', -0.65, -13.2], ['girl', 3.35, -12.5], ['couple', -4.3, -10.4], ['soldier', 5.0, -10.8], ['man', 8.2, -9.8], ['girl', -7.6, -9.9], ['farewell', -10.5, -10.6], ['man', 12.8, -11.5]]; for (let i = 0; i < min(n, spots.length); i++) put(spots[i][0], spots[i][1], spots[i][2], FACE + (rp() - 0.5) * 0.9);
        if (dens > 0.25) { cart(m, t, l, -4.6 + (rp() < 0.5 ? 0 : 0.6), y, -12.0, rp); if (dens > 0.6) cart(m, t, l, 9.9, y, -11.9, rp); } if (dens > 0.45) { put('vendor', 0.95, -8.9, FACE - 0.2); put('vendor', 6.5, -9.0, FACE + 0.3); } seat('oldman', 3.3, -13.1); if (dens > 0.4) { seat('seated', 4.0, -13.1); seat('seated', -7.6, -13.1); }
        if (dens > 0.2) mover('traveller', -10.3, 1, 13, 1.15); if (dens > 0.5) { mover('porter', -7.9, -2, 17, 0.8); mover('student', -14.2, 2, 11, 1.2); mover('ganh', -9.7, 0, 15, 0.95); } if (dens > 0.8) mover('traveller', -12.6, -3, 12, 1.3);
        l.push(-3.4, y, -8.8, -0.9); catSit(l, '#e08a35', '#fff6e6'); l.pop(); l.blobs.push([-3.4, -8.8, 0.18, 0.16]);
      } else {
        put('chief', -0.4, -8.8, FACE + 0.12); seat('oldman', -2.65, -11.1); if (dens > 0.35) put('girl', 2.5, -11.0, FACE + 0.3); if (dens > 0.6) put('farewell', -4.1, -9.4, FACE + 0.35); if (dens > 0.45) put('vendor', 3.6, -8.8, FACE + 0.3); if (dens > 0.7) mover(rp() < 0.5 ? 'ganh' : 'student', -9.7, 0, 11, 0.95);
        if (r() < 0.7) { l.push(0.95, y, -8.8, 0.25, 0, 0, 1.05); dogFlat(l, pick(r, ['#d79a53', '#6b4a3a', '#e4d2b0']), '#f3e6d0'); l.pop(); l.blobs.push([1.02, -8.8, 0.55, 0.26]); } else { l.push(0.3, y, -8.6, -1.1); catSit(l, pick(r, ['#e08a35', '#4a4648', '#f1e7d6']), '#fff6e6'); l.pop(); l.blobs.push([0.3, -8.6, 0.18, 0.16]); }
      }
      // trees and palms round the yard
      { const q = big ? [[-21, zf - 3, 12, 4.4], [21.5, zf - 4, 11, 4], [-25.5, -13, 6.5, 2.4], [26, -13, 6, 2.2], [40, -15, 8, 3], [-40, -15, 8.5, 3.2]] : [[-9.2, zf - 5.5, 9.5, 3.5], [11, zf - 3, 7, 2.6], [-15, -12.5, 6, 2.2], [19, -13, 6.4, 2.4]]; for (const a of q) tree(m, a[0], big ? y - 0.3 : y - 0.2, a[1], a[2], a[3], r); for (const a of big ? [[-5.7, zf + 4.2, 9.4], [6.3, zf + 4.0, 8.4]] : [[3.4, zf - 6.4, 8.4], [5.0, zf - 7.4, 9.4]]) palm(m, a[0], y - 0.1, a[1], a[2], r); if (!big) { bush(m, -6.7, y, zf + 0.3, 0.8, r); bush(m, 7.1, y, zf + 0.4, 0.75, r); } }
      // lamps nearest to the middle light the scene
      const lamps = m.lamps.slice().sort((a, b) => (abs(a[0]) + abs(a[2] + 10) * 0.4) - (abs(b[0]) + abs(b[2] + 10) * 0.4)); for (let i = 0; i < NL; i++) { const q = lamps[i]; if (q) U.uL.value[i].set(q[0], q[1], q[2], 11 * (q[3] || 1)); else U.uL.value[i].set(0, 9, 0, 0); }
      mesh(m.build(THREE), mat, 2); mesh(l.build(THREE), mat, 1); mesh(t.build(THREE), mat, 3);
      { const p = [], c = [], k = [], ix = []; for (const kind of [0, 1]) for (const b of m.blobs) { const o = p.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(u, v, y); c.push(b[0], b[1], b[2], b[3]); k.push(kind, b[4] === undefined ? -1 : b[4]); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(p, 3)); g.setAttribute('aC', f(c, 4)); g.setAttribute('aK', f(k, 2)); g.setIndex(ix); mesh(g, dec, 60); }
      let c = 0, n = 0; group.traverse(o => { if (o.isMesh) { c++; const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); stats = { calls: c, tris: Math.round(n), buildMs: Date.now() - t0, style: sty[0], people: l.nv };
    }
    const cp = (o, f, d) => { if (o && o.isColor) f.set(o.r, o.g, o.b); else if (o && o.isVector3) f.copy(o); else f.set(d, d, d); };
    const api = {
      group,
      /* stop {km, ten}; s in metres (default: its own kilometre). The scene is built here and reused while the same stop is asked for. */
      prepare(stop, s) { if (!stop) { cur = null; group.visible = false; return; } const h = world.env ? world.env.hour : 12, key = stop.ten + '@' + stop.km + '#' + Math.floor(h / 2); S0 = min(s === undefined ? stop.km * 1000 : +s, (Tau.TOTAL || 1e9) * 1000 - 10); if (key === built && cur) { cur = stop; return; } cur = stop; built = key; build(stop, h); flagT = 0; },
      update(dt, t, env) {
        if (!cur) return; env = env || world.env; const x = S0 - env.S; if (abs(x) > 175) { group.visible = false; return; } group.visible = true; dt = min(dt, 0.1); T += dt; const e = group.matrix.elements, H = world.xOf ? world.xOf(0, 1) - world.xOf(0, 0) : 0; e[12] = x + H * 10.8; e[8] = H; /* on a curve the line turns about the name board */ group.matrixWorldNeedsUpdate = true;
        // hours pass while the train waits: refill the platform every two hours
        if (env.speed < 0.001 && cur) { const key = cur.ten + '@' + cur.km + '#' + Math.floor(env.hour / 2); if (key !== built) { built = key; build(cur, env.hour); } }
        U.uT.value = T; U.uSx.value = x; const day = 1 - (env.tunnel || 0); cp(env.skyLight, U.uHs.value, 0.7); cp(env.groundLight, U.uHg.value, 0.3); cp(env.sunColor, U.uSunC.value, 1); cp(env.haze, U.uHz.value, 0.7); cp(env.hor, U.uHor.value, 0.7); U.uSunD.value.copy(env.sun); if (U.uSunD.value.y < 0.06) U.uSunD.value.y = 0.06; U.uSunD.value.normalize(); if (env.night > 0.6) U.uSunD.value.set(0.38, 0.75, 0.54); void day;
        U.uNight.value = env.night; U.uRain.value = env.rain || 0; U.uSp.value = env.speed; U.uFog.value = 0.0005 + 0.0016 * (env.rain || 0) + 0.0035 * (env.fog || 0); U.uWind.value = env.wind || 0; U.uSunK.value = (1 - smooth(0.3, 0.7, env.night)) * (1 - 0.95 * smooth(0.3, 0.9, env.cloud || 0)) * (1 - (env.rain || 0)); const h = env.hour; U.uClk.value.set((h % 12) / 12 * TAU, (h % 1) * TAU);
        const v = env.speed || 0; if (v > lastV + 1e-5 && v > 0.002 && v < 0.6) flagT = 6; lastV = v; flagT = max(0, flagT - dt); U.uFlag.value += ((flagT > 0 ? 1 : 0) - U.uFlag.value) * (1 - Math.exp(-dt * 3.2));
        for (let i = 0; i < movers.length; i++) { const q = movers[i]; q.u += q.v * dt; const P4 = 4 * q.R, u = q.u % P4, dir = u < 2 * q.R ? 1 : -1, px = q.x0 + (dir > 0 ? u - q.R : 3 * q.R - u), want = dir > 0 ? 0 : PI; q.yaw += (want - q.yaw) * (1 - Math.exp(-dt * 5)); U.uM.value[i].set(px, q.y, q.z, q.yaw); U.uMw.value[i].set((q.u * 4.83) % TAU, 0.40, 0, 0); }
      },
      stats: () => stats, uniforms: U,
      dispose() { dead = true; clear(); if (group.parent) group.parent.remove(group); mat.dispose(); dec.dispose(); tx.dispose(); cv.width = cv.height = 1; },
    };
    return api;
  }
  Tau.Station = { create };
})(typeof window !== 'undefined' ? window : globalThis);
