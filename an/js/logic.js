/* An.Logic – builds a case with exactly one answer, solves it the way a person does, explains the next step.
   World: floors T (1 = ground) x columns C; each person was alone in one room; some rooms stay empty. Every clue is true.
   A clue is {k, a, b?, v?, n?}: see CLUES. Solution: {personId: roomIndex}; room r = (floor-1)*C + column. */
(function (root) {
  const A = root.An = root.An || {}; if (typeof module !== 'undefined') require('./base.js');
  const fl = (r, W) => Math.floor(r / W.C), co = (r, W) => r % W.C, near = (x, y, W) => fl(x, W) === fl(y, W) && Math.abs(co(x, W) - co(y, W)) === 1;
  // two-person relations as tests on (room of a, room of b)
  const REL = {
    tren: (x, y, W) => co(x, W) === co(y, W) && fl(x, W) === fl(y, W) + 1, canh: near, cungtang: (x, y, W) => fl(x, W) === fl(y, W), cungcot: (x, y, W) => co(x, W) === co(y, W), caohon: (x, y, W) => fl(x, W) > fl(y, W), khongcanh: (x, y, W) => !near(x, y, W), khactang: (x, y, W) => fl(x, W) !== fl(y, W), trai: (x, y, W) => fl(x, W) === fl(y, W) && co(x, W) < co(y, W), cheo: (x, y, W) => Math.abs(fl(x, W) - fl(y, W)) === 1 && Math.abs(co(x, W) - co(y, W)) === 1
  };
  // tests on one room
  const ONE = { tang: (r, c, W) => fl(r, W) === c.n, khongtang: (r, c, W) => fl(r, W) !== c.n, bien: (r, c, W) => co(r, W) === 0 || co(r, W) === W.C - 1, giua: (r, c, W) => co(r, W) > 0 && co(r, W) < W.C - 1, vat: (r, c, W) => W.vat[r] === c.v, khongvat: (r, c, W) => W.vat[r] !== c.v, canhvat: (r, c, W) => W.vat.some((v, q) => v === c.v && near(r, q, W)), trenvat: (r, c, W) => W.vat.some((v, q) => v === c.v && REL.tren(r, q, W)), duoivat: (r, c, W) => W.vat.some((v, q) => v === c.v && REL.tren(q, r, W)), covat: (r, c, W) => !!W.vat[r], trong: (r, c, W) => !W.vat[r] };
  const holds = (c, sol, W) => c.k in ONE ? ONE[c.k](sol[c.a], c, W) : c.k in REL ? REL[c.k](sol[c.a], sol[c.b], W) : c.k === 'phongtrong' ? !Object.values(sol).includes(c.n) : c.k === 'soTang' ? Object.values(sol).filter(r => fl(r, W) === c.n).length === c.m : false;

  /* possibilities as bitmasks over rooms */
  const bits = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; }, list = m => { const o = []; for (let i = 0; m >> i; i++) if (m >> i & 1) o.push(i); return o; };
  function start(W) { const all = (1 << W.T * W.C) - 1, D = {}; W.nguoi.forEach(p => D[p] = all); return D; }
  // one reasoning step: returns {kind, clue?, out:{person: removed mask}} or null. Kinds from easy to hard.
  function step(W, clues, D) {
    const diff = (p, keep) => D[p] & ~keep, P = W.nguoi, N = W.T * W.C;
    for (const c of clues) { if (c.k in ONE) { let k = 0; for (const r of list(D[c.a])) if (ONE[c.k](r, c, W)) k |= 1 << r; if (diff(c.a, k)) return { kind: 'mot', clue: c, out: { [c.a]: diff(c.a, k) } }; } if (c.k === 'phongtrong') { const o = {}; for (const p of P) if (D[p] >> c.n & 1) o[p] = 1 << c.n; if (Object.keys(o).length) return { kind: 'trong', clue: c, out: o }; } }
    for (const p of P) if (bits(D[p]) === 1) { const o = {}; for (const q of P) if (q !== p && D[q] & D[p]) o[q] = D[q] & D[p]; if (Object.keys(o).length) return { kind: 'chiem', who: p, out: o }; }
    for (const c of clues) if (c.k in REL) { let ka = 0, kb = 0; const la = list(D[c.a]), lb = list(D[c.b]); for (const x of la) for (const y of lb) if (x !== y && REL[c.k](x, y, W)) { ka |= 1 << x; kb |= 1 << y; } const o = {}; if (diff(c.a, ka)) o[c.a] = diff(c.a, ka); if (diff(c.b, kb)) o[c.b] = diff(c.b, kb); if (Object.keys(o).length) return { kind: 'hai', clue: c, out: o }; }
    for (const c of clues) if (c.k === 'soTang') { let f = 0; for (let r = 0; r < N; r++) if (fl(r, W) === c.n) f |= 1 << r; const sure = P.filter(p => !(D[p] & ~f)), may = P.filter(p => D[p] & f); const o = {}; if (sure.length === c.m) { for (const p of may) if (!sure.includes(p)) o[p] = D[p] & f; } else if (may.length === c.m) { for (const p of may) if (D[p] & ~f) o[p] = D[p] & ~f; } if (Object.keys(o).length) return { kind: 'dem', clue: c, out: o }; }
    // two people who can only be in the same two rooms keep everyone else out
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (bits(D[P[i]]) === 2 && D[P[i]] === D[P[j]]) { const o = {}; for (const q of P) if (q !== P[i] && q !== P[j] && D[q] & D[P[i]]) o[q] = D[q] & D[P[i]]; if (Object.keys(o).length) return { kind: 'cap', who: P[i], who2: P[j], out: o }; }
    return null;
  }
  const apply = (D, s) => { for (const p in s.out) D[p] &= ~s.out[p]; };
  function reason(W, clues, D) { D = D || start(W); const path = []; for (let g = 0; g < 400; g++) { const s = step(W, clues, D); if (!s) break; apply(D, s); path.push(s); if (W.nguoi.some(p => !D[p])) return { D, path, bad: true }; } return { D, path, done: W.nguoi.every(p => bits(D[p]) === 1) }; }
  // number of full answers, stops at `max`
  function count(W, clues, max) { let n = 0; const P = W.nguoi, go = D => { if (n >= max) return; const r = reason(W, clues, D); if (r.bad) return; if (r.done) { const s = {}; P.forEach(p => s[p] = list(r.D[p])[0]); if (new Set(Object.values(s)).size === P.length && clues.every(c => holds(c, s, W))) n++; return; } const p = P.filter(x => bits(r.D[x]) > 1).sort((a, b) => bits(r.D[a]) - bits(r.D[b]))[0]; for (const v of list(r.D[p])) go({ ...r.D, [p]: 1 << v }); }; go(start(W)); return n; }

  /* levels: [floors, columns, people, things, strong clues allowed] */
  const CAP = [null, [2, 3, 4, 3], [3, 3, 5, 4], [3, 3, 6, 4], [3, 4, 7, 5], [4, 4, 8, 6]];
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function candidates(W, sol, lv) {
    const L = [], P = W.nguoi, add = (k, w, o) => { const c = { k, ...o }; if (holds(c, sol, W)) L.push([c, w]); };
    for (const a of P) { for (let n = 0; n < W.T; n++) { add('tang', lv <= 2 ? 3 : 1.2, { a, n }); if (W.T > 2) add('khongtang', 1.5, { a, n }); } if (W.C > 2) { add('bien', 1, { a }); add('giua', 1.2, { a }); } add('trong', 1, { a }); add('covat', .7, { a }); for (const v of W.vat) if (v) { add('vat', lv <= 2 ? 2.2 : .5, { a, v }); add('khongvat', .35, { a, v }); add('canhvat', 2.4, { a, v }); add('trenvat', 2.2, { a, v }); add('duoivat', 2.2, { a, v }); } for (const b of P) if (a !== b) { add('tren', 3, { a, b }); add('caohon', 2, { a, b }); add('trai', 1.6, { a, b }); if (a < b) { add('canh', 3, { a, b }); add('cungtang', 2, { a, b }); add('cungcot', 1.8, { a, b }); add('khactang', .7, { a, b }); add('khongcanh', .4, { a, b }); add('cheo', 1.7, { a, b }); } } }
    for (let r = 0; r < W.T * W.C; r++) add('phongtrong', .5, { n: r }); for (let n = 0; n < W.T; n++) add('soTang', 1.6, { n, m: P.filter(p => fl(sol[p], W) === n).length }); return L;
  }
  function make(seed, lv) {
    const [T, C, n, nv] = CAP[lv];
    for (let g = 0; g < 400; g++) {
      const r = A.rng(seed + '/' + lv + '/' + g), W = { T, C, nguoi: shuffle(Object.keys(A.NGUOI), r).slice(0, n), vat: new Array(T * C).fill(null) }, rooms = shuffle([...Array(T * C).keys()], r), sol = {}; W.nguoi.forEach((p, i) => sol[p] = rooms[i]);
      const vs = shuffle(Object.keys(A.VAT), r).slice(0, nv); shuffle([...Array(T * C).keys()], r).slice(0, nv).forEach((q, i) => W.vat[q] = vs[i]);
      const thu = W.nguoi[Math.floor(r() * n)], an = sol[thu]; W.an = an; // the room of the crime is known, who was in it is the question
      const pool = candidates(W, sol, lv).filter(([c]) => !(c.k === 'phongtrong' && c.n === an)).map(([c, w]) => [c, Math.pow(r(), 1 / w)]).sort((a, b) => b[1] - a[1]).map(x => x[0]); let clues = [], use = {}, kinds = {};
      for (const c of pool) { if ((use[c.a || '-'] || 0) >= 3 || (kinds[c.k] || 0) >= (lv > 3 ? 3 : 2)) continue; if (c.b && clues.some(x => x.b && (x.a === c.a && x.b === c.b || x.a === c.b && x.b === c.a))) continue; clues.push(c); use[c.a || '-'] = (use[c.a || '-'] || 0) + 1; kinds[c.k] = (kinds[c.k] || 0) + 1; if (clues.length >= n - 1 && reason(W, clues).done) break; if (clues.length > n * 3) break; }
      let R = reason(W, clues); if (!R.done) continue;
      for (const c of shuffle(clues, r)) { const less = clues.filter(x => x !== c); if (reason(W, less).done) clues = less; }
      R = reason(W, clues); const direct = clues.filter(c => c.a === thu && (c.k === 'vat' && W.vat[an] === c.v)).length; if (direct) continue;
      // everyone is mentioned, the culprit is not settled by the very first clue
      if (W.nguoi.some(p => !clues.some(c => c.a === p || c.b === p)) && lv < 5) continue; const at = R.path.findIndex((s, i) => { const D = start(W); R.path.slice(0, i + 1).forEach(x => apply(D, x)); return bits(D[thu]) === 1; }); if (at < Math.min(3, lv + 1)) continue; if (clues.length > n + 3 || clues.length < Math.min(4, n)) continue;
      return { seed: String(seed), lv, W, sol, thu, clues: shuffle(clues, r), buoc: R.path.length };
    } return null;
  }
  /* next step for somebody stuck. marks = {person: room} that the player already placed */
  function hint(cs, marks) { const wrong = Object.keys(marks).filter(p => marks[p] != null && marks[p] !== cs.sol[p]); if (wrong.length) return { sai: wrong[0] }; const D = start(cs.W); for (const p in marks) if (marks[p] != null) D[p] = 1 << marks[p]; const used = []; for (let g = 0; g < 400; g++) { const s = step(cs.W, cs.clues, D); if (!s) return null; const before = { ...D }; apply(D, s); used.push(s); const p = Object.keys(s.out).find(q => bits(D[q]) === 1 && bits(before[q]) > 1 && marks[q] == null); if (p) { const near = used.filter(x => x.clue && (x.clue.a === p || x.clue.b === p || p in x.out)).slice(-3); return { nguoi: p, phong: list(D[p])[0], vi: [...new Set(near.map(x => x.clue))], kieu: s.kind, who: s.who }; } } return null; }
  A.Logic = { make, reason, count, holds, hint, start, step, apply, list, bits, fl, co, REL, ONE, CAP };
  if (typeof module !== 'undefined') module.exports = A;
})(typeof window !== 'undefined' ? window : globalThis);
