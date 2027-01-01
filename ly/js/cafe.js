/* How much caffeine is still around, and when the last cup should be. A rough model of an average adult, tuned by how the person says they slept.
   Times are hours as numbers since the epoch (ms / 3.6e6). Amounts are milligrams and are estimates: real cups vary a lot. */
(function (root) {
  const L = root.Ly = root.Ly || {};
  const DO = [{ id: 'phin', ten: 'Cà phê phin', mg: 150 }, { id: 'nausua', ten: 'Nâu đá, sữa đá', mg: 130 }, { id: 'bacxiu', ten: 'Bạc xỉu', mg: 60 }, { id: 'espresso', ten: 'Espresso', mg: 65 }, { id: 'latte', ten: 'Latte, cappuccino', mg: 90 }, { id: 'pha', ten: 'Americano, pha máy', mg: 120 }, { id: 'coldbrew', ten: 'Cold brew', mg: 170 }, { id: 'hoatan', ten: 'Cà phê hoà tan', mg: 60 }, { id: 'tra', ten: 'Trà nóng', mg: 40 }, { id: 'tradada', ten: 'Trà đá', mg: 15 }, { id: 'trasua', ten: 'Trà sữa', mg: 50 }, { id: 'matcha', ten: 'Matcha', mg: 65 }, { id: 'tangluc', ten: 'Nước tăng lực', mg: 80 }, { id: 'cola', ten: 'Cola', mg: 35 }];
  const KA = 5.5, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), moi = () => ({ nua: 5, nguong: 45, ngu: 23.5, ly: [], dem: [] });
  /* one cup after h hours: absorbed within the first hour, then halved every `nua` hours */
  function mot(mg, h, nua) { if (h <= 0) return 0; const ke = Math.LN2 / nua; return mg * KA / (KA - ke) * (Math.exp(-ke * h) - Math.exp(-KA * h)); }
  /* what is in the cup but not yet felt counts too when we ask about tonight */
  const con = (S, t) => S.ly.reduce((a, l) => a + (t - l.t < 72 ? mot(l.mg, t - l.t, S.nua) : 0), 0);
  /* shown in the glass: everything drunk and not yet cleared, absorbed or not */
  const ly = (S, t) => S.ly.reduce((a, l) => a + (t >= l.t - 1e-4 && t - l.t < 72 ? l.mg * Math.exp(-Math.LN2 / S.nua * Math.max(0, t - l.t)) : 0), 0);
  const tz = t => -new Date(t * 3.6e6).getTimezoneOffset() / 60, gio = t => ((t + tz(t)) % 24 + 24) % 24, ngay = t => Math.floor((t + tz(t) - 4) / 24);
  /* the coming bedtime; after it, until four in the morning, tonight is still tonight */
  function toiNgu(S, t) { const d = ngay(t) * 24 + 4 - tz(t), b = S.ngu < 4 ? S.ngu + 24 : S.ngu; return d + b - 4; }
  const homnay = (S, t) => S.ly.filter(l => ngay(l.t) === ngay(t) && l.t <= t + .02), tong = (S, t) => homnay(S, t).reduce((a, l) => a + l.mg, 0);
  /* latest moment today when one more cup of mg still leaves less than the threshold at bedtime; null = not any more, Infinity-free */
  function han(S, t, mg) { const b = toiNgu(S, t), co = con(S, b), du = S.nguong - co; if (b <= t || du <= 0) return null; if (mg <= du) return b - .5; let a = 0, c = 40; if (mot(mg, c, S.nua) > du) return null; a = Math.log(KA / Math.LN2 * S.nua) / (KA - Math.LN2 / S.nua); for (let i = 0; i < 50; i++) { const m = (a + c) / 2; mot(mg, m, S.nua) > du ? a = m : c = m; } const r = b - c; return r >= t ? r : null; }
  /* when the level falls under the threshold, from now */
  function dudiu(S, t) { if (con(S, t + 1) <= S.nguong && con(S, t) <= S.nguong) return t; let a = t, c = t; while (con(S, c) > S.nguong || con(S, c + .5) > S.nguong) { c += .5; if (c > t + 96) return c; } a = Math.max(t, c - .5); for (let i = 0; i < 30; i++) { const m = (a + c) / 2; con(S, m) > S.nguong ? a = m : c = m; } return c; }
  /* morning answer: 1 fell asleep easily, 2 took a while, 3 lay awake. Moves the threshold slowly towards what this body tolerates. */
  function cham(S, d, diem, t) { const b = (d * 24 + 4 - tz(t)) + (S.ngu < 4 ? S.ngu + 24 : S.ngu) - 4, c = con(S, b), D = S.dem.filter(x => x.d !== d).concat([{ d, diem, mg: Math.round(c) }]).sort((x, y) => x.d - y.d).slice(-120); let n = 45; for (const x of D) { if (x.diem === 1 && x.mg > n * .85) n += clamp((x.mg - n * .85) * .25, 1, 8); else if (x.diem === 3 && x.mg > 12 && x.mg < n * 1.6) n += clamp((x.mg * .75 - n) * .3, -8, -1); else if (x.diem === 2 && x.mg > 12 && x.mg < n) n += clamp((x.mg - n) * .15, -4, 0); n = clamp(n, 15, 110); } return { ...S, dem: D, nguong: Math.round(n) }; }
  const chua = (S, t) => { const d = ngay(t) - 1; return S.ly.some(l => ngay(l.t) === d) && !S.dem.some(x => x.d === d) ? d : null; };
  const duong = (S, t0, t1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / n; return { t, mg: ly(S, t) }; });
  const chu = t => { const g = gio(t), p = Math.round(g * 60) % 1440; return Math.floor(p / 60) + ':' + String(p % 60).padStart(2, '0'); };
  L.Cafe = { DO, moi, mot, con, ly, han, dudiu, toiNgu, homnay, tong, cham, chua, duong, gio, ngay, chu, clamp }; if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
