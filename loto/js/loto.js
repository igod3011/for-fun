/* Tickets, drawing, checking and the rhymes. No drawing on screen here.
   Ticket n (1..200) is always the same paper, so printed tickets can be used every year. */
(function (root) {
  const L = root.Loto = root.Loto || {}, TO = 200;
  const rng = s => { let a = (s * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, tron = (A, r) => { for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; } return A; };
  const cot = n => n === 90 ? 8 : Math.floor(n / 10), COT = Array.from({ length: 9 }, (_, c) => Array.from({ length: 90 }, (_, i) => i + 1).filter(n => cot(n) === c));
  /* nine rows of five, nine columns of five, three rows to a block; no row repeats the pattern of its neighbour */
  const kho = new Map();
  function ve(so) { so = Math.round(so); if (!(so >= 1 && so <= TO)) return null; if (kho.has(so)) return kho.get(so); const r = rng(so * 7919 + 2027); let H = null;
    for (let t = 0; t < 4000 && !H; t++) { const con = Array(9).fill(5), R = []; let ok = true; for (let i = 0; i < 9 && ok; i++) { const left = 9 - i, must = [], may = []; con.forEach((c, k) => c === left ? must.push(k) : c > 0 && may.push(k)); if (must.length > 5) { ok = false; break; } tron(may, r); may.sort((a, b) => con[b] - con[a] + (r() - .5) * 1.6); const d = must.concat(may.slice(0, 5 - must.length)).sort((a, b) => a - b); if (d.length < 5 || R.length && d.join() === R[R.length - 1].join()) { ok = false; break; } d.forEach(k => con[k]--); R.push(d); } if (ok && con.every(c => c === 0)) H = R; }
    const S = COT.map(c => tron(c.slice(), r).slice(0, 5)), use = Array(9).fill(0), hang = H.map(d => { const o = Array(9).fill(0); d.forEach(k => o[k] = S[k][use[k]++]); return o; }); const v = { so, hang, mau: (so - 1) % 8 }; kho.set(so, v); return v; }
  /* a game: order is decided at the start, called one by one */
  const moi = () => { let s; try { s = crypto.getRandomValues(new Uint32Array(1))[0]; } catch { s = Math.floor(Math.random() * 4294967295); } return { hat: s, ra: 0, luc: Date.now() }; };
  const thutu = hat => tron(Array.from({ length: 90 }, (_, i) => i + 1), rng(hat));
  const daRa = v => thutu(v.hat).slice(0, v.ra);
  /* "Kinh": which rows are full, and how near the best row is */
  function do_(so, ra) { const t = ve(so); if (!t) return null; const S = new Set(ra), K = t.hang.map((h, i) => { const n = h.filter(Boolean), thieu = n.filter(x => !S.has(x)); return { i, thieu }; }), kinh = K.filter(k => !k.thieu.length); const sau = Math.max(-1, ...kinh.map(k => 0)); let luc = null; if (kinh.length) { luc = Math.min(...kinh.map(k => Math.max(...t.hang[k.i].filter(Boolean).map(x => ra.indexOf(x) + 1)))); } return { ve: t, kinh: kinh.map(k => k.i), luc, gan: K.slice().sort((a, b) => a.thieu.length - b.thieu.length)[0], tre: luc !== null ? ra.length - luc : null }; }
  /* how many numbers until somebody among tickets a..b wins, for choosing a pace */
  function uoc(ds, lan) { let T = 0; lan = lan || 60; for (let g = 0; g < lan; g++) { const o = thutu(g * 31 + 5), at = new Int16Array(91); o.forEach((n, i) => at[n] = i + 1); let b = 90; for (const s of ds) for (const h of ve(s).hang) { let m = 0; for (const n of h) if (n && at[n] > m) m = at[n]; if (m < b) b = m; } T += b; } return Math.round(T / lan); }
  const CHU = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']; const doc = n => n < 10 ? CHU[n] : n === 10 ? 'mười' : n < 20 ? 'mười ' + (n === 15 ? 'lăm' : CHU[n - 10]) : CHU[Math.floor(n / 10)] + ' mươi' + (n % 10 === 0 ? '' : ' ' + (n % 10 === 1 ? 'mốt' : n % 10 === 5 ? 'lăm' : n % 10 === 4 ? 'tư' : CHU[n % 10]));
  L.Choi = { TO, rng, tron, cot, ve, moi, thutu, daRa, do: do_, uoc, doc }; if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
