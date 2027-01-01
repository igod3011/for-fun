/* node dev/mon-check.js – checks data/mon.json and data/nguon.json, then plans 40 random meals. Exit code 1 on any error. */
const fs = require('fs'), path = require('path'), C = require('../js/plan.js'), at = f => path.join(__dirname, '../data', f);
const M = JSON.parse(fs.readFileSync(at('mon.json'), 'utf8')), E = [], err = (d, s) => E.push((d.id || '?') + ': ' + s);
const DV = ['g', 'quả', 'mớ', 'bìa', 'thìa canh', 'thìa cà phê', 'nhánh', 'củ', 'lá', 'ml'], NOI = ['chao', 'noi', 'noikho', 'xung'], FLAG = ['trung', 'tom', 'ngao', 'ca', 'lac', 'dau', 'mi', 'heo', 'bo', 'ga'];
const FLAGNL = { trung: 'trung', tom: 'tom', ngheu: 'ngao', ca: 'ca', lac: 'lac', dauphu: 'dau', thitlon: 'heo', thitxay: 'heo', gio: 'heo', lapxuong: 'heo', thitbo: 'bo', thitga: 'ga' }, RAW = ['thitlon', 'thitbo', 'thitga', 'ca', 'tom'];
const KEYS = Object.entries(C.NL).flatMap(([id, v]) => v[2].split(',').map(k => [k, id])).concat([['oi tuoi', 'ot'], ['oi', null], ['dua chua', 'duachua'], ['dua cai', 'duachua'], ['thit lon xay', 'thitxay']]).filter(k => k[1]).sort((a, b) => b[0].length - a[0].length);
// shopping name -> film ingredient; 'dua' / 'gia' without accents are ambiguous, so the longest key at the start of the name wins
const nlOf = ten => { const s = ' ' + C.bare(ten) + ' '; const a = KEYS.find(([k]) => s.startsWith(' ' + k + ' ')) || KEYS.find(([k]) => s.includes(' ' + k + ' ')); return a ? a[1] : null; };
const ids = new Set(), LOAI = { com: 0, man: 0, rau: 0, canh: 0 }, tot = {};
for (const d of M) {
  if (!/^[a-z0-9-]+$/.test(d.id) || ids.has(d.id)) err(d, 'id'); ids.add(d.id); if (!(d.loai in LOAI)) err(d, 'loai'); else LOAI[d.loai]++;
  for (const k of ['ten', 'meo']) if (typeof d[k] !== 'string' || !d[k]) err(d, k); if (!(d.giu >= 5 && d.giu <= 60)) err(d, 'giu'); if (typeof d.cay !== 'boolean') err(d, 'cay'); if (!Array.isArray(d.gia)) err(d, 'gia');
  for (const i of d.nl) if (!C.NL[i]) err(d, 'nl ' + i); if (new Set(d.nl).size !== d.nl.length) err(d, 'nl twice');
  for (const f of d.tranh) if (!FLAG.includes(f)) err(d, 'tranh ' + f); for (const i of d.nl) if (FLAGNL[i] && !d.tranh.includes(FLAGNL[i])) err(d, 'missing flag ' + FLAGNL[i]);
  if (!(d.buoc.length >= 1 && d.buoc.length <= 12)) err(d, 'steps ' + d.buoc.length); const seen = new Set(), txt = C.bare(d.buoc.map(s => s.ten).join(' ')), need = new Set();
  d.buoc.forEach((s, i) => {
    const v = C.VIEC[s.viec], p = d.buoc[i - 1], x = d.buoc[i + 1]; if (!v) return err(d, 'viec ' + s.viec); const bep = v[2] === 'bep';
    if (bep !== NOI.includes(s.noi)) err(d, i + ' noi'); if (s.ten.length > 90) err(d, i + ' text ' + s.ten.length); if (s.canh && s.canh.length > 70) err(d, i + ' canh'); if (!Number.isInteger(s.phut) || s.phut < 1 || s.phut > 45 || (v[1] && s.phut > 6)) err(d, i + ' phut ' + s.phut);
    for (const n of s.nl) { seen.add(n); if (!d.nl.includes(n)) err(d, i + ' nl ' + n); } if (bep && p && p.noi && p.noi !== s.noi) err(d, i + ' pot changes inside a stove block');
    if (bep && !v[1] && !(x && C.VIEC[x.viec][2] === 'bep')) err(d, i + ' passive stove step is not ended by hand'); if (bep && !(x && C.VIEC[x.viec][2] === 'bep') && !/tắt bếp|rưới 2 thìa canh xì dầu/.test(s.ten)) err(d, i + ' stove never turned off');
    if (s.co !== undefined) err(d, i + ' co multiplies the minutes in plan.js already at 3 portions'); if (['thai', 'bam'].includes(s.viec) && s.nl.some(n => RAW.includes(n))) { const soi = d.buoc.slice(0, i).some(q => q.nl.some(n => RAW.includes(n)) && C.VIEC[q.viec][2] === 'bep'); if (!soi && !d.buoc.slice(i + 1, i + 3).some(q => q.viec === 'ruaBat')) err(d, i + ' board not washed after raw meat'); }
  });
  for (const i of d.nl) if (!seen.has(i)) err(d, 'never seen ' + i);
  for (const c of d.can) { const [ten, sl, dv] = c, n = nlOf(ten); if (c.length !== 3 || !(sl > 0) || !DV.includes(dv)) err(d, 'can ' + ten); if (!n) err(d, 'can without film: ' + ten); else { need.add(n); if (!seen.has(n)) err(d, 'not used: ' + ten + ' (' + n + ')'); } if (!C.bare(ten).split(' ').some(w => w.length > 1 && (' ' + txt + ' ').includes(' ' + w + ' '))) err(d, 'not named in any step: ' + ten); }
  for (const i of d.nl) if (!need.has(i)) err(d, 'not on the shopping list: ' + i);
  const t = tot[d.id] = d.buoc.reduce((a, s) => a + s.phut, 0); if (t < 9 || t > 95) err(d, 'total ' + t);
}
if (M.length !== 48) E.push('count ' + M.length);
const N = JSON.parse(fs.readFileSync(at('nguon.json'), 'utf8')); let src = 0; for (const [id, v] of Object.entries(N)) { if (id === 'ghiChu') continue; if (!ids.has(id)) E.push('nguon: unknown ' + id); else if (v.length < 2 || v.some(u => !/^https:\/\//.test(u))) E.push('nguon: ' + id); else src++; } if (src < 25) E.push('nguon: only ' + src);
console.log(LOAI, 'sources:', src); for (const l in LOAI) console.log(l + ':', M.filter(d => d.loai === l).sort((a, b) => tot[a.id] - tot[b.id]).map(d => d.id + ' ' + tot[d.id] + '/' + d.buoc.reduce((a, s) => a + (C.VIEC[s.viec][1] ? s.phut : 0), 0)).join(', '), '(total/hands)');
const r = C.rng('mon-check'), pick = l => { const a = M.filter(d => d.loai === l); return a[Math.floor(r() * a.length)]; }, T = [];
if (!E.length) for (let k = 0; k < 40; k++) { const S = ['com', 'man', 'rau', 'canh'].map(pick), P = C.Plan.plan(S, { seed: 's' + k }), e = C.Plan.check(P, S); if (e.length) E.push('plan ' + S.map(d => d.id) + ': ' + e[0]); const late = S.filter(d => P.mon[d.id].cho > d.giu).map(d => d.id + ' waits ' + P.mon[d.id].cho + '>' + d.giu); T.push(P.tong); console.log(String(P.tong).padStart(3) + ' min, hands ' + P.ban + ' | ' + S.slice(1).map(d => d.id).join(' + ') + (late.length ? ' | ' + late.join(', ') : '')); }
if (T.length) { T.sort((a, b) => a - b); console.log('median', T[20], 'range', T[0] + '-' + T[39], 'within 30-60:', T.filter(t => t >= 30 && t <= 60).length + '/40'); }
console.log(E.length ? 'ERRORS\n' + E.join('\n') : 'OK'); process.exit(E.length ? 1 : 0);
