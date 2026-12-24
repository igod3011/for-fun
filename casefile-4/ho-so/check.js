// SPOILERS in the output. Works on the PACKED data, that is on what the player really gets.
// node ho-so/check.js [folder]    Lists for one case (names of things, forbidden words) are in src/soat.js.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), { read, covers, list, Game, root } = require('./lib');
const arg = process.argv.slice(2).find(a => !a.startsWith('--')), dir = arg ? path.resolve(arg) : root, D = read(dir), own = dir === root;
const card = Object.fromEntries(D.cards.map(c => [c.id, c])), plain = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
let bad = 0, warn = 0; const fail = m => { bad++; console.log('  LỖI', m); }, hint = m => { warn++; console.log('  xem lại', m); };
let R = {}; const rs = path.join(__dirname, 'src/soat.js'); if (own && fs.existsSync(rs)) R = require(rs);
const srcCards = own && fs.existsSync(path.join(__dirname, 'src/cards.js')) ? (() => { const m = new Map(); for (const f of ['cards', 'loikhai']) for (const c of require('./src/' + f).cards) m.set(c.id, c); return [...m.values()]; })() : null;

// ---- 1 ids and references
{ const n0 = bad, dup = (a, w) => { const s = new Set(); for (const x of a) { if (s.has(x)) fail(`${w} trùng: ${x}`); s.add(x); } };
  dup(D.cards.map(c => c.id), 'thẻ'); dup(D.questions.map(c => c.id), 'câu hỏi'); dup(D.people.map(c => c.id), 'người'); dup(D.scenes.map(c => c.id), 'nơi'); dup(D.cards.map(c => c.n), 'tên thẻ');
  const Q = new Set(D.questions.map(q => q.id)), P = new Set(D.people.map(p => p.id)), on = new Set(D.people.flatMap(p => p.breaks.map(b => b.on)));
  const C = (a, w) => list(a).forEach(i => card[i] || fail(`${w}: không có thẻ ${i}`)), N = (a, w) => list(a).forEach(x => { x = x.replace(/^!/, ''); if (!(/^ch\d+$/.test(x) || x === 'alibi' || Q.has(x) || card[x] || (x.startsWith('x:') && on.has(x.slice(2))))) fail(`${w}: điều kiện lạ ${x}`); });
  for (const c of D.cards) { if (!'vat giay loi suy'.split(' ').includes(c.k)) fail(`${c.id}: loại ${c.k}`); if (!c.n || !c.h) fail(`${c.id}: thiếu tên hoặc nội dung`); if (c.k === 'loi' && !P.has(c.who)) fail(`${c.id}: không rõ người khai`); if (c.i && !D.pic[c.i]) fail(`${c.id}: không có tranh ${c.i}`); if (!c.y && c.k !== 'suy') hint(`${c.id}: thiếu y`); }
  for (const c of D.chapters) { C(c.g, 'chương ' + c.n); if (!c.x.length) fail(`chương ${c.n}: chưa có lời mở`); }
  for (const s of D.scenes) { N(s.needs, s.id); s.spots.forEach((p, i) => { const w = `${s.id}.${i}`; N(p.needs, w); C(p.g, w); if (!p.l || !p.t) fail(w + ': thiếu tên hoặc lời tả'); if (!(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100)) fail(w + ': tọa độ'); (p.more || []).forEach((m, j) => { N(m.needs, w + '.' + j); C(m.g, w + '.' + j); }); if (p.type === 'quan-sat' && !(D.quansat || {})[p.qs]) fail(`${w}: không có dữ liệu quan sát ${p.qs}`); }); if (s.alt) N(s.alt.needs, s.id); }
  for (const p of D.people) { const w = p.id; if (!p.hello || !p.no || p.no.length < 2) fail(w + ': thiếu hello hoặc no'); (p.hi || []).forEach(h => N(h.needs, w + '.hi')); dup(p.topics.map(t => t.id), w + ' topic');
    for (const t of p.topics) { N(t.needs, w + '.' + t.id); C(t.gives, w + '.' + t.id); } for (const b of p.breaks) { C([b.on, ...b.with, ...list(b.gives), ...Object.keys(b.as || {}), ...Object.keys(b.near || {})], w + ':' + b.on); if (card[b.on] && card[b.on].who !== p.id) fail(`${w}: ${b.on} không phải lời của người này`); if (!b.a && !b.with.every(x => (b.as || {})[x])) fail(`${w}:${b.on} thiếu lời đáp`); for (const x of Object.keys(b.near || {})) if (b.with.includes(x)) fail(`${w}:${b.on} ${x} vừa đúng vừa sai`); }
    for (const k in p.near || {}) { C([k, ...Object.keys(p.near[k])], w + '.near'); if (card[k] && card[k].who !== p.id) fail(`${w}.near ${k} không phải lời của người này`); for (const x in p.near[k]) if (p.breaks.some(b => b.on === k && b.with.includes(x))) fail(`${w}.near ${k}: ${x} đã phá được lời khai`); }
    (p.them || []).forEach(x => { N(x.needs, w + '.them'); if (!x.t) fail(w + '.them: thiếu t'); });
    for (const k in p.holds || {}) { C([k, ...p.holds[k]], w + '.holds'); if (card[k] && card[k].who !== p.id) fail(`${w}.holds ${k} không phải lời của người này`); for (const x of p.holds[k]) if (p.breaks.some(b => b.on === k && b.with.includes(x))) fail(`${w}.holds ${k}: ${x} đã phá được lời khai`); } C(Object.keys(p.show || {}), w + '.show'); }
  for (const q of D.questions) { N(q.needs, q.id); if (q.after && !Q.has(q.after)) fail(q.id + ': after'); list(q.openNeeds).forEach(x => Q.has(x) || fail(q.id + ': openNeeds ' + x)); q.need.forEach(g => C(g, q.id)); C(q.extra, q.id); C(q.g, q.id); if ((q.miss || []).length < q.need.length) fail(`${q.id}: ${q.need.length} nhóm mà chỉ ${(q.miss || []).length} lời nhắc`);
    if (q.ans.type === 'time') { if (!q.early || !q.late) fail(q.id + ': thiếu early hoặc late'); } else { const o = q.ans.opts === 'people' ? D.people.map(p => p.id) : q.ans.opts.map(x => x[0]); q.ans.ok.forEach(x => o.includes(x) || fail(q.id + ': đáp án ' + x)); for (const x of o) if (!q.ans.ok.includes(x) && !((q.wrongs || {})[x] || q.wrongAns)) fail(`${q.id}: thiếu lời đáp cho ${x}`); } }
  N(D.board.needs, 'bảng giờ'); for (const a of D.alibis) { if (!P.has(a.who)) fail('bảng giờ ' + a.who); a.need.forEach(g => C(g, 'bảng giờ ' + a.who)); C(a.extra, 'bảng giờ ' + a.who); if (a.miss.length < a.need.length || !a.wrong || !a.done) fail(`bảng giờ ${a.who}: thiếu lời đáp`); if (a.claim2) C(a.claim2[0], 'bảng giờ ' + a.who); }
  const A = D.accuse; N(A.needs, 'buộc tội'); if (!A.again) fail('buộc tội: thiếu again');
  for (const f of A.fields) if (f.type === 'time') { if (!f.early || !f.late) fail(`buộc tội ${f.id}: thiếu lời đáp về giờ`); } else { const o = f.type === 'people' ? [...D.people.map(p => p.id), ...(f.more || []).map(x => x[0])] : f.opts.map(x => x[0]); if (!o.includes(f.ok)) fail(`buộc tội ${f.id}: đáp án`); for (const x of o) if (x !== f.ok && !f.no[x] && !f.no['*']) fail(`buộc tội ${f.id}: thiếu lời đáp cho ${x}`); }
  for (const k in A.cards) { C(A.cards[k].ok, 'buộc tội ' + k); C(Object.keys(A.cards[k].nos || {}), 'buộc tội ' + k); if (!A.cards[k].no) fail('buộc tội ' + k + ': thiếu no'); }
  for (const h of D.hints) { if (h.until !== 'end') N(h.until, 'gợi ý'); if (h.h.length !== 3) fail('gợi ý ' + h.until + ': cần ba nấc'); } if (D.hints[D.hints.length - 1].until !== 'end') fail('gợi ý cuối phải là end');
  for (const s of D.final.steps) { C(s.ok, s.id); (s.need || []).forEach(g => C(g, s.id)); C(Object.keys(s.nos || {}), s.id); C(Object.keys(s.opens || {}), s.id); for (const f of ['say', 'ask', 'win', 'done', 'no']) if (!s[f]) fail(`${s.id}: thiếu ${f}`); for (const x of Object.keys(s.nos || {})) if ((s.ok || []).includes(x)) fail(`${s.id}: ${x} vừa đúng vừa sai`); }
  const spots = new Set([...D.scenes.map(s => s.id), ...Object.keys(D.truth.places || {})]); for (const w in D.truth.at) for (const [, p] of D.truth.at[w]) if (!spots.has(p)) hint(`bản dựng lại: nơi ${p} chưa có trên bản đồ`);
  console.log(`1. ${D.cards.length} thẻ, ${D.scenes.length} nơi, ${D.people.length} người, ${D.questions.length} câu hỏi, ${D.final.steps.length} bước đối mặt: ${bad > n0 ? 'có chỗ sai' : 'mọi tham chiếu đều đúng'}`); }

// ---- 2 every solver fact is quoted from its card
if (srcCards) { let n = 0; const p2 = h => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' '); for (const c of srcCards) for (const f of c.f || []) { n++; if (f.q && !c.h.includes(f.q) && !p2(c.h).toLowerCase().includes(p2(f.q).toLowerCase())) fail(`dữ kiện không có trong thẻ: ${c.id} "${f.q}"`); } console.log(`2. ${n} dữ kiện của máy giải đều trích từ chữ trên thẻ`); }

// ---- 3 everything can be found, in any order
{ const g = new Game(D).all(), miss = D.cards.filter(c => !g.c.has(c.id)).map(c => c.id);
  if (miss.length) fail('không tìm được: ' + miss.join(', ')); if (!g.finished()) fail(`chơi hết mà chưa xong: chương ${g.ch}, câu ${g.q.size}/${D.questions.length}, bảng giờ ${g.al.size}/${D.alibis.length}`);
  let seed = 7, stuck = 0; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, N = 300; for (let i = 0; i < N; i++) if (!new Game(D).random(rnd).finished()) stuck++; if (stuck) fail(`${stuck} ván kẹt`);
  // one card overlooked: the game may wait for it, and then a hint must lead to it
  const wait = []; for (const c of D.cards) if (c.k !== 'suy' && !new Game(D, new Set([c.id])).all().finished()) wait.push(c.id);
  console.log(`3. Tìm được ${g.c.size}/${D.cards.length} thẻ, ${N} ván theo thứ tự ngẫu nhiên: ${stuck} ván kẹt. Thẻ bắt buộc: ${wait.length}`); }

// ---- 4 nothing is said before the player can know it (names in src/soat.js)
const said = [];
{ const put = (w, t, needs, gives) => said.push([w, plain(t), list(needs), list(gives)]);
  for (const p of D.people) { put(p.id + '.hello', p.hello + ' ' + p.bio + ' ' + p.role, []); (p.hi || []).forEach((h, i) => put(`${p.id}.hi${i}`, h.a, h.needs)); p.no.forEach((t, i) => put(`${p.id}.no${i}`, t, []));
    for (const t of p.topics) { put(`${p.id}/${t.id} hỏi`, t.q, t.needs); put(`${p.id}/${t.id} đáp`, t.a, t.needs, t.gives); }
    for (const b of p.breaks) { for (const w of b.with) put(`${p.id}:${b.on}+${w}`, (b.as || {})[w] || b.a, [b.on, w], b.gives); for (const w in b.near || {}) put(`${p.id}:${b.on}~${w}`, b.near[w].a || b.near[w], [b.on, w]); }
    for (const k in p.near || {}) for (const w in p.near[k]) put(`${p.id}:${k}~${w}`, p.near[k][w].a || p.near[k][w], [k, w]); (p.them || []).forEach((x, i) => put(`${p.id}.them${i}`, x.t, x.needs));
    for (const w in p.show || {}) put(`${p.id} xem ${w}`, p.show[w].a || p.show[w], [w]); }
  for (const c of D.cards) { const o = (srcCards || []).find(x => x.id === c.id) || {}; put('thẻ ' + c.id, c.n + ' ' + c.h, o.ch ? ['ch' + o.ch] : [], [c.id]); }
  for (const s of D.scenes) { put(s.id, s.n + ' ' + s.intro, ['ch' + s.ch, ...list(s.needs)]); put(s.id + ' khóa', s.shut || '', []); s.spots.forEach((x, i) => { put(`${s.id}.${i}`, x.l + ' ' + x.t, ['ch' + s.ch, ...list(s.needs), ...list(x.needs)], x.g); (x.more || []).forEach((m, j) => put(`${s.id}.${i}.${j}`, m.l + ' ' + (m.t || ''), ['ch' + s.ch, ...list(s.needs), ...list(x.needs), ...list(m.needs)], [...list(x.g), ...list(m.g)])); }); }
  D.questions.forEach(q => { const n = ['ch' + q.ch, ...list(q.after), ...list(q.needs)]; put(q.id, q.n + ' ' + q.p + ' ' + (Array.isArray(q.ans.opts) ? q.ans.opts.map(o => o[1]).join('. ') : ''), n); put(q.id + ' sai', [q.wrongAns, q.early, q.late, ...Object.values(q.wrongs || {})].filter(Boolean).join(' '), n); q.miss.forEach((t, i) => put(`${q.id} thiếu ${i}`, t, n)); put(q.id + ' xong', q.done, [...n, '=' + q.id]); });
  const seenH = []; D.hints.forEach(h => { h.h.forEach((t, i) => put(`gợi ý ${h.until}.${i + 1}`, t, [...seenH])); if (h.until !== 'alibi' && h.until !== 'end') seenH.push(h.until); });
  D.chapters.forEach(c => put('chương ' + c.n, c.t + ' ' + c.x.join(' '), ['ch' + c.n], c.g));
  const cache = new Map(), without = ids => { const k = ids.join(); if (!cache.has(k)) cache.set(k, new Game(D, new Set(ids)).all()); return cache.get(k); };
  let n = 0, early = 0; for (const [w, t, needs, gives] of said) for (const [re, ids] of R.ten || []) { const m = t.match(re); if (!m) continue; n++; if (ids.some(i => needs.includes(i) || gives.includes(i))) continue; if (w.startsWith('thẻ ') && !ids.some(i => card[i])) continue;
      const g = without(ids.filter(i => card[i])), self = w.startsWith('thẻ ') ? g.c.has(w.slice(4)) : needs.every(x => x[0] === '=' ? g.q.has(x.slice(1)) : g.one(x)); const chs = ids.filter(i => /^ch\d/.test(i)); if (chs.some(x => needs.some(y => /^ch\d/.test(y) && y >= x))) continue;
      if (self) { early++; hint(`${w} nhắc “${m[0]}” khi có thể chưa tìm thấy ${ids.join(' / ')}`); } }
  console.log(`4. ${said.length} đoạn chữ, ${n} lần nhắc tên: ${early} lần có thể sớm`); }

// ---- 5 wrong answers do not give the right one away
{ let n = 0; const hear = (w, t, re) => { if (!t || !re) return; n++; const m = plain(t).match(re); if (m) fail(`${w} nói lộ “${m[0]}”`); }; const L = R.lo || {};
  for (const q of D.questions) for (const t of [q.wrongAns, q.early, q.late, ...Object.values(q.wrongs || {})]) hear(q.id, t, L[q.id]);
  const A = D.accuse; for (const f of A.fields) for (const t of f.type === 'time' ? [f.early, f.late] : Object.entries(f.no).filter(([k]) => k !== f.ok).map(x => x[1])) { hear('buộc tội ' + f.id, t, L['ac-' + f.id]); if (f.id !== 'who') hear('buộc tội ' + f.id, t, L['ac-who']); }
  for (const k in A.cards) for (const t of [A.cards[k].no, ...Object.values(A.cards[k].nos || {})]) hear('buộc tội ' + k, t, L['ac-' + k]);
  if (L.truocCuoi) for (const [w, t, needs] of said) { if (needs.some(x => x === 'ch' + D.chapters.length)) continue; hear('trước chương cuối, ' + w, t, L.truocCuoi); }
  console.log(`5. ${n} lời đáp cho câu trả lời sai đã soát`); }

// ---- 6 real contradictions are not denied (pairs in src/soat.js)
{ let n = 0; for (const [st, cards] of R.khongKhop || []) for (const ev of cards) { n++; const p = D.people.find(x => x.id === (card[st] || {}).who); if (!p || !card[ev]) { fail(`cặp ${st} / ${ev}: thiếu thẻ`); continue; } if (!(((p.holds || {})[st] || []).includes(ev) || p.breaks.some(b => b.on === st && (b.with.includes(ev) || (b.near || {})[ev])) || ((p.near || {})[st] || {})[ev])) fail(`${st} và ${ev} không khớp nhau mà trò chơi nói là không dính gì`); }
  if (n) console.log(`6. ${n} cặp thật sự không khớp đều có lời đáp riêng`); }

// ---- 7 the form of the texts
{ const all = [['', JSON.stringify({ ...D, pic: 0, ui: { ...D.ui, map: 0, mapEnd: 0, icon: 0 } })]], okTag = /^\/?(p|b|i|div|h4|ol|ul|li|span|table|tr|th|td|del|mark|br|tbody|thead)$/; let n = 0;
  for (const c of D.cards) { const st = []; for (const m of c.h.matchAll(/<(\/?)([a-z0-9]+)([^>]*)>/gi)) { n++; if (!okTag.test(m[2].toLowerCase())) fail(`${c.id}: thẻ HTML <${m[2]}>`); if (/style=|on\w+=|href|src/.test(m[3])) fail(`${c.id}: thuộc tính lạ ${m[3]}`); if (m[2] === 'br') continue; if (!m[1]) st.push(m[2]); else if (st.pop() !== m[2]) { fail(`${c.id}: thẻ HTML không khớp </${m[2]}>`); break; } } if (st.length) fail(`${c.id}: còn thẻ chưa đóng ${st}`); }
  const banned = [/undefined|\[object|NaN|TODO|PLACEHOLDER/, / {2,}/, ...(R.cam || [])]; for (const [, t] of all) for (const re of banned) { const m = t.match(re); if (m) hint(`chữ cần sửa “${m[0]}”: …${t.slice(Math.max(0, m.index - 40), m.index + 40)}…`); }
  const own2 = JSON.stringify([D.cards, D.scenes, D.people]).match(/sổ tay (của |ông|anh|chị|cô|bà|chú)[^.”"]{0,25}/i); if (own2) hint('một vật trùng tên với Sổ tay của người chơi: ' + own2[0]);
  console.log(`7. ${n} thẻ HTML đúng khuôn`); }

// ---- 8 pictures
{ const want = Object.entries(D.pic), miss = want.filter(([, p]) => p.x), big = []; let bytes = 0;
  for (const [id, p] of want) if (!p.x) { const f = path.join(dir, 'images', p.f), s = fs.existsSync(f) && fs.statSync(f).size; if (!s) fail('không có tệp ' + p.f); else { bytes += s; if (s > 450e3) big.push(p.f); } if (/^c-/.test(id) && (p.w / p.h < 1.2 || p.w / p.h > 2.1)) hint(`${p.f}: khổ ${p.w}x${p.h} lạ cho một cảnh`); }
  if (big.length) hint('ảnh nặng: ' + big.join(', ')); if (miss.length) (process.argv.includes('--thieu-anh') || !own ? hint : fail)(`còn thiếu ${miss.length} ảnh: ${[...new Set(miss.map(([id]) => id))].join(', ')}`);
  console.log(`8. ${want.length - miss.length}/${want.length} ảnh có đủ, tổng ${(bytes / 1048576).toFixed(1)} MB`); }

// ---- 8b the close observations: their own check, with the real size of the picture
if (D.quansat && fs.existsSync(path.join(root, 'js/quan-sat.js'))) { const QS = require('../js/quan-sat.js'), ids = new Set(D.cards.map(c => c.id)), used = new Set(D.scenes.flatMap(s => s.spots.map(p => p.qs)).filter(Boolean));
  for (const k in D.quansat) { const q = D.quansat[k], p = D.pic[q.i] || {}; if (!used.has(k)) fail(`quan sát ${k}: không nơi nào mở ra`); for (const e of QS.kiem({ ...q, w: p.x ? 3 : p.w, h: p.x ? 2 : p.h }, ids)) fail(`quan sát ${k}: ${e}`);
    const out = new Set([...q.spots.flatMap(s => s.g || []), ...q.thinks.map(t => t.g)].filter(Boolean)); for (const c of out) if (!q.gives.includes(c)) fail(`quan sát ${k}: ${c} thiếu trong gives`); for (const c of q.gives) if (!out.has(c)) fail(`quan sát ${k}: ${c} không chi tiết nào cho`); }
  console.log(`8b. ${Object.keys(D.quansat).length} cảnh quan sát đúng khuôn`); }

// ---- 8c the gate: once the accusation opens, no proof the showdown asks for can still be missing
{ let n = 0; const won = new Set(D.questions.flatMap(q => q.g || [])); // a conclusion comes with its question, it cannot be overlooked on its own
  const stops = (ids, w) => { n++; const g = new Game(D, new Set(ids.filter(i => !won.has(i)))).all(); if (g.ch >= D.accuse.ch && g.met(D.accuse.needs) && !ids.some(i => g.c.has(i))) fail(`buộc tội đã mở mà chưa có gì cho ${w}: ${ids.join(', ')}`); };
  for (const s of D.final.steps) for (const g of s.need || [s.ok]) stops(g, s.id); for (const k in D.accuse.cards) stops(D.accuse.cards[k].ok, 'ô ' + k);
  // a step that needs two cards at once: every single card gone must still leave a pair, or keep the accusation shut
  for (const s of D.final.steps) if (s.need) for (const c of new Set(s.need.flat())) if (!won.has(c)) { n++; const g = new Game(D, new Set([c])).all(); if (g.ch >= D.accuse.ch && g.met(D.accuse.needs) && !covers(s.need, g.c)) fail(`${s.id}: thiếu ${c} thì không ghép được mà buộc tội vẫn mở`); }
  for (const x of D.accuse.needs) { const lk = (D.accuse.locks || []).find(l => l[0] === x); if (card[x] && !lk) hint(`buộc tội cần ${x} mà không có lời chỉ chỗ`); }
  console.log(`8c. Cổng buộc tội: ${n} trường hợp thiếu bằng chứng đã thử`); }

// ---- 9 the page asks for nothing outside, and shows nothing in the source
{ const files = ['index.html', 'js/app.js', 'css/style.css', 'css/theme.css', 'js/quan-sat.js', 'css/quan-sat.css'].map(f => path.join(dir, f)).filter(fs.existsSync); for (const f of files) { const t = fs.readFileSync(f, 'utf8').replace(/http:\/\/www\.w3\.org\/\d{4}\/svg/g, ''); const m = t.match(/https?:\/\/[^\s"')]+/); if (m) fail(`${path.basename(f)} gọi ra ngoài: ${m[0]}`); if (!/index|theme/.test(f)) for (const p of D.people) if (t.includes(p.n)) fail(`${path.basename(f)} có tên ${p.n}`); }
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); if (!/noindex/.test(html)) fail('thiếu noindex'); const raw = fs.readFileSync(path.join(dir, 'js/data.js'), 'utf8'); if (D.people.some(p => raw.includes(p.n))) fail('data.js lộ tên người');
  console.log('9. Không gọi ra ngoài, có noindex, dữ liệu đã che'); }

// ---- 10 the designer's solver
if (own) { const g = path.join(__dirname, 'giai.js'); if (!fs.existsSync(g)) hint('chưa có giai.js'); else { const r = spawnSync('node', [g], { encoding: 'utf8' }); const l = (r.stdout || '').trim().split('\n'); console.log(`10. giai.js: ${r.status === 0 ? 'đạt' : 'KHÔNG ĐẠT'}\n    ` + l.slice(-4).join('\n    ')); if (r.status !== 0) { fail('máy giải không đạt'); console.log((r.stderr || '').split('\n').slice(0, 5).join('\n')); } } }

const words = said.map(x => x[1]).concat(D.final.intro, D.final.steps.flatMap(s => [s.say, s.win]), D.ending.confess, D.ending.epi, D.truth.steps.map(s => s[1])).join(' ').split(/\s+/).length;
console.log(`Khoảng ${words} chữ, chừng ${Math.round(words / 220)} phút đọc.`);
console.log(bad ? `KHÔNG ĐẠT: ${bad} lỗi, ${warn} chỗ xem lại` : `ĐẠT, ${warn} chỗ xem lại`); process.exit(bad ? 1 : 0);
