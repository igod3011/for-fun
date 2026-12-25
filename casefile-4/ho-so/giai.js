// SPOILERS. Solves the case from the cards alone and checks that everything agrees with src/model.js.  node ho-so/giai.js
// 1 facts are quoted  2 hypotheses: who x minute x where x how x where the letter came from  3 chains  4 reachability, random play
// 5 times, walks, counts, dates  6 showdown, accusation, hints  7 nothing is named before it can be known
const fs = require('fs'), path = require('path');
const src = f => path.join(__dirname, 'src', f), opt = f => fs.existsSync(src(f)) ? require(src(f)) : null;
const T = require('./src/model.js'), { M, clock, go } = T, W = require('./src/world.js'), { quansat } = require('./src/quansat.js');
const talk = opt('loikhai.js'), ppl = opt('people.js'), duel = opt('doichat.js'), tips = opt('goiy.js');
const cards = [...require('./src/cards.js').cards, ...(talk ? talk.cards : [])], card = Object.fromEntries(cards.map(c => [c.id, c])), ids = cards.map(c => c.id);
let bad = 0; const fail = m => { bad++; console.log('  LỖI', m); }, plain = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const WHO = ['loc', 'dung', 'phuong', 'suu', 'thoa'];

// ---------- 1
let nf = 0; for (const c of cards) for (const f of c.f || []) { nf++; if (f.t !== 'noteText' && (!f.q || !plain(c.h).toLowerCase().includes(plain(f.q).toLowerCase()))) fail(`dữ kiện không có trong thẻ ${c.id}: ${f.q}`); }
if (new Set(ids).size !== ids.length) fail('trùng mã thẻ');
console.log(`1. ${cards.length} thẻ, ${nf} dữ kiện trích nguyên văn`);

// ---------- 2
const WHERE = ['ST', 'HL4', 'P401', 'SAN'], HOW = ['day', 'tron', 'tu', 'truot'], NOTE = ['chep', 'tuviet', 'ep', 'gia'], A0 = M('21:00'), A1 = M('22:10');
const all = []; for (const who of [...WHO, 'nguoila', 'khongai']) for (let t = A0; t <= A1; t++) for (const at of WHERE) for (const how of HOW) for (const note of NOTE) {
  if (who === 'khongai' && (how === 'day' || how === 'tron')) continue; all.push({ who, t, at, how, note }); }
function rules(have, off = []) {
  const F = []; for (const id of have) for (const f of card[id].f || []) F.push({ ...f, id });
  const get = t => F.filter(f => f.t === t), one = t => get(t)[0], has = (...t) => t.every(one), R = [], on = k => !off.includes(k);
  if (has('fall')) R.push(['giờ rơi 21:44', h => h.t === one('fall').at]);
  if (has('height')) R.push(['rơi từ 13 mét, tức là từ sân thượng', h => h.at === 'ST']);
  if (has('noteGenuine')) R.push(['giám định: chữ thật', h => h.note !== 'gia']);
  if (has('homeInk', 'noteInk')) R.push(['mực và giấy không có ở nhà', h => h.note !== 'tuviet']);
  if (has('impression', 'log')) R.push(['vết hằn: viết tối 21/1, không phải đêm 28/1', h => h.note !== 'ep' && h.note !== 'gia']);
  if (has('novelLetter', 'ruleLetter')) R.push(['lá thư nằm trong cuốn truyện', h => h.note === 'chep']);
  const cups = has('cupTray', 'cupRoof'); if (cups && one('cupTray').set - one('cupTray').n - one('cupRoof').n >= 1) R.push(['bộ chén thiếu hai: có người thứ hai', h => h.who !== 'khongai']);
  // the letter was in the hirer's hands since 22/1, so whoever laid it on the roof came with it ready
  const prepared = has('handedOver', 'novelLetter'); if (prepared) R.push(['lá thư ở tay người thuê từ 22/1, được mang sẵn lên', h => h.how === 'day' || h.how === 'tron']);
  if (has('roofEmpty', 'eastWatched')) R.push(['soi khắp sân thượng, có người giữ cửa', h => h.how !== 'tron']);
  // chain A, the novel: whoever hired the copying held the letter; the hirer is the author and his draft paper comes from one pad
  const fc = one('formsChess'), fb = one('formsBlock'), fd = one('formDraft');
  const pad = fc && fb && fd && fd.no > fc.b && fd.no < fb.rest && fd.no >= fb.a && fb.rest - fc.b - 1 === T.pages + 1 && fd.no === fc.b + fd.page;
  if (on('A') && prepared && has('author') && pad && one('author').who === fb.who) R.push(['A: người viết và thuê chép cuốn truyện', h => h.who === one('author').who]);
  // chain B, the west door
  if (on('B') && has('eastBolted', 'westLocked', 'westUsed', 'oneKey', 'keyLoan') && (has('keyFound') || has('gloveOil'))) R.push(['B: chìa duy nhất của cửa Tây', h => h.how !== 'day' || h.who === one('keyLoan').who]);
  // chain C, the money
  if (on('C') && has('hui', 'fund', 'cutPaper', 'sealed') && (has('ash') || has('packetsFake'))) R.push(['C: người đã làm mất tiền và cần người chết nhận thay', h => h.who === one('hui').who]);
  // chain D, who was seen elsewhere; the packets left a locked room, three people had a key
  if (on('D')) { for (const p of get('present')) R.push([`D: ${T.names[p.who]} ở ${T.places[p.at]} tới ${clock(p.b)}`, h => h.who !== p.who || h.t >= p.b + go(p.at, 'ST') || h.t + 1 + go('ST', p.at) <= p.a]);
    if (has('noForce', 'keys401', 'trunkEmpty', 'absent')) R.push(['D: chỉ người có chìa phòng 401 lấy được hai gói', h => h.who === 'khongai' || one('keys401').who.includes(h.who)]); }
  return R;
}
const solve = (have, off) => { const R = rules(have, off); return all.filter(h => R.every(r => r[1](h))); };
const names = L => [...new Set(L.map(h => [h.who, h.at, h.how, h.note, clock(h.t)].join(' ')))];
{ let left = all; const out = []; for (const [n, f] of rules(ids)) { const k = left.filter(f); if (k.length < left.length) out.push(`${n} −${left.length - k.length}`); left = k; }
  console.log(`2. ${all.length} giả thuyết. Còn ${left.length}: ${names(left).join(' | ')}\n   ${out.join('\n   ')}`);
  if (left.length !== 1 || names(left)[0] !== 'loc ST day chep 21:44') fail('lời giải không duy nhất hoặc sai'); }

// ---------- 3
const whoOf = L => [...new Set(L.map(h => h.who))].join(', ');
for (const k of ['A', 'B', 'C', 'D']) { const w = whoOf(solve(ids, [k])); if (w !== 'loc') fail(`bỏ mạch ${k}: ${w}`); const o = whoOf(solve(ids, ['A', 'B', 'C', 'D'].filter(x => x !== k))); if (o !== 'loc') fail(`chỉ mạch ${k}: ${o}`); console.log(`3. Bỏ mạch ${k}: ${w}. Chỉ giữ mạch ${k}: ${o}`); }
{ const w = whoOf(solve(ids, ['A', 'B', 'C', 'D'])); console.log(`   Bỏ cả bốn mạch: ${w}`); if (w.split(', ').length < 6) fail('dữ kiện chung đã chỉ tên hung thủ'); }
{ const ess = ids.filter(i => (card[i].f || []).length && solve(ids.filter(x => x !== i)).length !== 1); console.log(`   Thiếu một thẻ mà không còn đúng một lời giải: ${ess.join(', ') || 'không có'}`);
  const whoLost = ess.filter(i => whoOf(solve(ids.filter(x => x !== i))) !== 'loc'); if (whoLost.length) fail('một thẻ quyết định cả tên hung thủ: ' + whoLost); }
// by the end of each chapter: who can still be guilty
for (const n of [1, 2, 3]) { const h = ids.filter(i => chOf(i) <= n), w = whoOf(solve(h)); console.log(`   Hết chương ${n} còn nghi được: ${w}`); if (n < 3 && w.split(', ').filter(x => WHO.includes(x)).length < 5) fail(`chương ${n} đã loại quá sớm`); if (w.split(', ').filter(x => WHO.includes(x)).length < 3) fail(`hết chương ${n} đã gần lộ tên`); }
function chOf(i) { return card[i].ch || 1; }

// ---------- 4
const arr = x => x === undefined || x === null ? [] : [].concat(x);
function play(rnd, ban = []) {
  const got = new Set(), done = new Set(), q = new Set(); let ch = 0; const first = {};
  const add = a => { for (const x of arr(a)) if (!ban.includes(x) && !got.has(x)) { got.add(x); first[x] = ch; } };
  const met = n => arr(n).every(x => x[0] === '!' ? !got.has(x.slice(1)) : /^ch\d$/.test(x) ? ch >= +x[2] : /^x:/.test(x) ? done.has(x) : got.has(x) || q.has(x));
  const grp = (need, i = 0, u = []) => i === need.length || need[i].some(c => got.has(c) && !u.includes(c) && grp(need, i + 1, [...u, c]));
  const open = n => { ch = n; add((W.chapters.find(c => c.n === n) || {}).g); }; open(1);
  for (let g = 0; g < 4000; g++) {
    const acts = [], act = (k, a, after) => { if (!done.has(k)) acts.push(() => { done.add(k); add(a); if (after) after(); }); };
    for (const s of W.scenes) if (s.ch <= ch && met(s.needs)) s.spots.forEach((p, i) => { if (!met(p.needs)) return; const k = s.id + i; act(k, [...arr(p.g), ...(p.qs ? quansat[p.qs].gives : [])]); if (done.has(k)) (p.more || []).forEach((m, j) => { if (met(m.needs)) act(k + '.' + j, m.g); }); });
    if (ppl) for (const p of ppl.people) { for (const t of p.topics) if (met(t.needs)) act(p.id + t.id, t.gives); for (const b of p.breaks || []) if (got.has(b.on) && b.with.some(w => got.has(w))) { act('x:' + b.on + '>' + arr(b.gives)[0], b.gives, () => done.add('x:' + b.on)); }; }
    else for (const c of cards) if (c.k === 'loi' && c.ch <= ch) act('l:' + c.id, c.id);
    for (const x of W.questions) if (x.ch <= ch && met(x.needs) && (!x.after || q.has(x.after)) && grp(x.need)) act(x.id, x.g, () => { q.add(x.id); for (const y of W.questions) if (y.open > ch && q.has(y.id) && arr(y.openNeeds).every(o => q.has(o))) open(y.open); });
    if (!acts.length) break; acts[rnd ? Math.floor(rnd() * acts.length) : 0]();
  }
  return { got, q, ch, grp, first };
}
const full = play(), miss = ids.filter(i => !full.got.has(i));
console.log(`4. ${ppl ? '' : '(chưa có people.js) '}Tới chương ${full.ch}/4, trả lời ${full.q.size}/${W.questions.length} câu, thẻ không tới được: ${miss.join(', ') || 'không có'}`);
if (full.ch !== 4 || full.q.size !== W.questions.length || miss.length) fail('có chỗ không tới được');
if (whoOf(solve([...full.got])) !== 'loc') fail('thẻ tìm được trước khi buộc tội không đủ');
{ let seed = 7; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647; let stuck = 0; const early = {}; for (let i = 0; i < 300; i++) { const p = play(rnd); if (p.ch !== 4 || p.got.size !== ids.length) stuck++; for (const k in p.first) early[k] = Math.min(early[k] || 9, p.first[k]); }
  console.log(`   300 ván theo thứ tự ngẫu nhiên: ${stuck} ván kẹt`); if (stuck) fail('ván kẹt'); for (const i of ids) if (early[i] < chOf(i)) fail(`${i} ghi chương ${chOf(i)} mà tìm được từ chương ${early[i]}`); else if (early[i] > chOf(i)) fail(`${i} ghi chương ${chOf(i)} mà sớm nhất là chương ${early[i]}`); }
for (const a of W.alibis) { if (!full.grp(a.need) || a.need.length !== a.miss.length) fail('bảng giờ ' + a.who); for (const x of [...a.need.flat(), ...arr(a.extra), ...(a.claim2 ? [a.claim2[0]] : [])]) if (!card[x]) fail(`bảng giờ ${a.who}: ${x}`); }
for (const q of W.questions) { for (const x of [...q.need.flat(), ...arr(q.extra), ...q.g]) if (!card[x]) fail(`${q.id}: không có thẻ ${x}`); if (q.miss.length !== q.need.length) fail(q.id + ': miss'); if (q.ans.opts !== 'people') for (const [k] of q.ans.opts) if (!q.ans.ok.includes(k) && !(q.wrongs || {})[k]) fail(`${q.id}: thiếu lời cho ${k}`); }
for (const f of W.accuse.fields) if (f.type !== 'people' && !f.opts.some(o => o[0] === f.ok)) fail('buộc tội ' + f.id);
for (const k in W.accuse.cards) for (const x of [...W.accuse.cards[k].ok, ...Object.keys(W.accuse.cards[k].nos || {})]) if (!card[x]) fail(`buộc tội ${k}: ${x}`);

// ---------- 5
{ let legs = 0; const where = (w, t) => { const r = T.at[w].find(x => t >= M(x[0]) && t <= M(x[3])); return r && r[1]; };
  for (const w in T.at) T.at[w].reduce((a, b) => { legs++; const d = M(b[0]) - M(a[3]); if (d < go(a[1], b[1])) fail(`${w}: ${a[1]} tới ${b[1]} chỉ có ${d} phút`); return b; });
  for (const c of cards) for (const f of c.f || []) { if (f.t === 'present') for (let t = f.a; t <= f.b; t++) if (where(f.who, t) !== f.at) { fail(`${c.id}: ${f.who} lúc ${clock(t)} ở ${where(f.who, t)}`); break; } if (f.t === 'absent') for (let t = f.a; t <= f.b; t++) if (where(f.who, t) === f.at) { fail(`${c.id}: ${f.who} lúc ${clock(t)} lại có mặt`); break; } }
  // every clock time in any text must belong to the timeline
  const ok = new Set(['19:00', '21:00', '18:45', '18:58', '19:20', '19:30', '19:31', '20:00', '20:06', '20:08', '20:30', '20:50', '21:12', '21:13', '21:18', '21:22', '21:24', '21:28', '21:29', '21:30', '21:32', '21:33', '21:35', '21:38', '21:40', '21:42', '21:44', '21:45', '21:46', '21:47', '21:48', '21:50', '21:51', '21:55', '21:56', '21:57', '21:58', '22:00', '22:05', '22:10', '22:40', '22:50', '23:00', '05:00', '06:00', '09:00', '08:00', '13:00', '16:00', '07:30', '21:05']);
  let n = 0; for (const f of ['cards', 'world', 'quansat', 'loikhai', 'people', 'doichat', 'goiy'].map(x => x + '.js')) if (fs.existsSync(src(f))) for (const m of fs.readFileSync(src(f), 'utf8').matchAll(/(\d{1,2}) giờ( kém)?(?: (\d{1,2})(?! (?:triệu|người|tờ|trang|bậc)))?/g)) { if (m[2]) continue; n++; const t = `${m[1].padStart(2, '0')}:${(m[3] || '0').padStart(2, '0')}`; if (!ok.has(t)) fail(`${f}: giờ lạ “${m[0]}”`); }
  console.log(`5. ${legs} chặng đi lại đủ thời gian, ${n} mốc giờ trong lời văn đều thuộc dòng thời gian`);
  const eq = (a, b, m) => { if (a !== b) fail(`${m}: ${a} khác ${b}`); };
  eq(T.used + T.blank, 100, 'ram giấy'); eq(card.giaytrang.f[0].n, T.blank, 'giấy trắng'); eq(T.pages, card.banthan.f.find(f => f.t === 'novelPages').n, 'số trang truyện');
  const l21 = T.log.find(l => l.d === 21), last = T.log[T.log.length - 1]; eq(`${l21.from}-${l21.to}`, '46-49', 'tối 21/1'); eq(`${last.from}-${last.to}`, '75-79', 'tối cuối'); eq(T.log.findIndex(l => l.d === 21), 9, 'chín tối trước 21/1'); eq(T.log.filter(l => l.d >= 22 && l.d <= 27).length, 5, 'năm tối'); eq(T.nights.length, 16, 'mười sáu tối');
  eq(5 * T.minPerPage, 120, 'năm trang trong hai giờ'); eq(T.forms.stray, T.forms.chess[1] + T.forms.strayPage, 'số phiếu trang 30'); eq(T.forms.rest - T.forms.chess[1] - 1, T.pages + 1, 'số tờ thiếu'); eq(T.forms.rest, card.cuonphieu.f[0].rest, 'tờ còn lại');
  eq(T.money.total, 180e6, 'tổng quỹ'); eq(T.money.round, 90e6, 'một đợt'); eq(T.money.real / 1e6, card.soho.f[0].each, 'sổ họ'); eq(T.money.round - T.money.real, T.money.perRound, 'thiếu đúng một suất'); eq(T.money.realTotal, 174e6, 'mất thật');
  eq(T.cups.tray + T.cups.roof + T.cups.tank, T.cups.set, 'bộ chén'); eq(T.paper.pieces, 3600, 'mảnh giấy báo'); if (T.paper.issues * T.paper.perIssue < T.paper.pieces) fail('không đủ báo để cắt'); eq((Date.UTC(1998, 10, 14) - Date.UTC(1998, 6, 4)) / 6048e5 + 1, T.paper.issues, 'số báo');
  for (const [d, m, y, w] of [[28, 1, 1999, 4], [21, 1, 1999, 4], [11, 1, 1999, 1], [13, 1, 1999, 3], [14, 1, 1999, 4], [22, 1, 1999, 5], [24, 1, 1999, 0], [27, 1, 1999, 3], [29, 1, 1999, 5], [1, 2, 1999, 1], [7, 11, 1998, 6], [4, 7, 1998, 6]]) eq(new Date(Date.UTC(y, m - 1, d)).getUTCDay(), w, `thứ của ${d}/${m}/${y}`);
  for (const id of ['lathu', 'banthan']) if (!plain(card[id].h).includes(T.letter)) fail(id + ': lá thư khác nguyên văn'); if (T.letter.split(' ').length !== 54) fail('lá thư không còn 54 chữ');
  console.log('   Giấy, phiếu, tiền, chén, báo, thứ trong tuần: khớp'); }

// ---------- 6
if (duel) { const S = duel.final.steps; let n = 0; for (const s of S) { const ok = s.ok || (s.need || []).flat(); if (!ok.length) fail(s.id + ': không có vật chứng'); for (const x of [...ok, ...Object.keys(s.nos || {}), ...Object.keys(s.opens || {})]) { if (!card[x]) fail(`${s.id}: không có thẻ ${x}`); else n++; } for (const x of Object.keys(s.nos || {})) if (ok.includes(x)) fail(`${s.id}: ${x} vừa đúng vừa sai`); for (const k of ['say', 'ask', 'win', 'no', 'done']) if (!s[k]) fail(`${s.id}: thiếu ${k}`); }
  // miss any one card: either the accusation stays shut, or every step can still be answered and everything laid on the table is there
  const LAY = { f1: ['banthan'], f2: ['biennhan', 'giaytrang', 'vethan'], f3: ['chenbe', 'khaychen', 'phich', 'suu4'], f4: ['cuataysoi', 'khachao'], f5: ['sochia', 'chiatay'], f6: ['gangtay', 'xoxi'], f7: ['bienbanbac', 'hangngo', 'thocuu', 'khachao', 'gapman'], f8: ['noisan'], f9: ['phieunhap', 'cuonphieu', 'goiqua'], f10: ['soho', 'soquy', 'phuong4'], f11: ['lichban', 'dung4'], f12: ['xoxi', 'gapman'], last: ['trangcuoi', 'goiqua'] };
  // these come together with the second card (same picture, same drawer), so they cannot be the only one missing
  const PAIR = ['khaychen', 'lichban', 'cuonphieu'];
  let shut = 0; for (const x of ids) { if (card[x].k === 'suy' || PAIR.includes(x)) continue; const p = play(null, [x]), ready = p.ch === 4 && W.accuse.needs.every(n => n === 'alibi' ? W.alibis.every(b => p.grp(b.need) && (!b.claim2 || p.got.has(b.claim2[0]))) : p.got.has(n) || p.q.has(n)); if (!ready) { shut++; continue; }
    for (const s of S) { const g = s.need || [s.ok]; if (!g.every(o => o.some(c => p.got.has(c)))) fail(`${s.id}: thiếu ${x} thì không trả lời được`); }
    for (const k in LAY) for (const c of LAY[k]) if (!p.got.has(c)) fail(`${k}: bày ra ${c} mà người chơi có thể chưa tìm được (thiếu ${x})`); }
  console.log(`   Thiếu một thẻ bất kỳ: ${shut} thẻ thì phần buộc tội còn khóa, các thẻ khác thiếu vẫn đi hết màn đối chất`);
  for (const [c] of W.accuse.locks) if (!W.accuse.needs.includes(c)) fail('locks ' + c);
  if (new Set(S.map(s => s.say)).size !== S.length) fail('lời cãi lặp lại'); console.log(`6. Màn đối chất ${S.length} bước, ${n} vật chứng đều có thẻ`); } else console.log('6. (chưa có doichat.js)');
if (tips) { for (const h of tips.hints) { if (h.h.length !== 3) fail('gợi ý ' + h.until); const u = h.until; if (!['alibi', 'end'].includes(u) && !card[u] && !/^q\d+$/.test(u) && !(/^x:/.test(u) && card[u.slice(2)])) fail('gợi ý tới ' + u); }
  for (const f of W.accuse.fields) { const have = (tips.sai || {})[f.id] || {}, L = f.type === 'people' ? [...WHO, ...arr(f.more).map(x => x[0])] : f.opts.map(o => o[0]); for (const k of L) if (k !== f.ok && !have[k] && !have['*']) fail(`thiếu lời đáp buộc tội sai ${f.id}.${k}`); } console.log(`   ${tips.hints.length} bậc gợi ý, lời đáp buộc tội sai đủ`); } else console.log('   (chưa có goiy.js)');

// ---------- 7. words that must not be said before their chapter
const LATE = [[/dây họ|sổ họ|vỡ họ|gửi lãi/i, 4, 'dây họ'], [/Tiến Vũ|nội san nhà máy, Tết/i, 4, 'Tiến Vũ'], [/xô xỉ phòng 208|chìa trong xô/i, 4, 'chìa trong xô'], [/004497/, 4, '004497'], [/giấy than/i, 2, 'giấy than'], [/vết hằn/i, 2, 'vết hằn'], [/ô thư 304/i, 2, 'ô thư 304'], [/đánh bạc|chiếu bạc/i, 3, 'đánh bạc'], [/hốc tường/i, 3, 'hốc tường'], [/12\/8\/1992|mượn[^.]*1992|1992[^.]*mượn/i, 4, 'sổ mượn chìa'], [/bà Nhàn|bà Ngọ|em Mận/i, 3, 'nhân chứng']];
{ const say = (where, ch, text) => { for (const [re, c, n] of LATE) if (ch < c && re.test(plain(text))) fail(`${where} (chương ${ch}) nói tới ${n}`); };
  const lv = n => Math.max(1, ...arr(n).map(x => /^ch\d$/.test(x) ? +x[2] : card[x.replace(/^x:|^!/, '')] ? chOf(x.replace(/^x:|^!/, '')) : (W.questions.find(q => q.id === x) || { ch: 1 }).ch));
  for (const c of cards) say('thẻ ' + c.id, chOf(c.id), c.n + ' ' + c.h);
  for (const s of W.scenes) { say(s.id, s.ch, s.intro); for (const p of s.spots) { say(s.id + ': ' + p.l, Math.max(s.ch, lv(p.needs)), p.l + ' ' + p.t); for (const m of p.more || []) say(s.id + ': ' + m.l, Math.max(s.ch, lv(p.needs), lv(m.needs)), m.l + ' ' + (m.t || '')); } }
  for (const q of W.questions) say(q.id, q.ch, [q.n, q.p, q.done, q.wrongAns, ...q.miss, ...Object.values(q.wrongs || {}), ...(q.ans.opts === 'people' ? [] : q.ans.opts.map(o => o[1]))].join(' '));
  if (ppl) for (const p of ppl.people) { say(p.id, 1, [p.hello, p.bio, p.role].join(' ')); for (const t of p.topics) say(`${p.id}.${t.id}`, lv(t.needs), t.q + ' ' + t.a); for (const b of p.breaks || []) { for (const w of b.with) say(`${p.id} ${b.on}+${w}`, Math.max(chOf(b.on), chOf(w)), (b.as || {})[w] || b.a); for (const k in b.near || {}) say(`${p.id} ${b.on}~${k}`, Math.max(chOf(b.on), chOf(k)), b.near[k]); } for (const k in p.show || {}) say(`${p.id} show ${k}`, chOf(k), typeof p.show[k] === 'string' ? p.show[k] : p.show[k].a); }
  console.log('7. Không câu nào nhắc trước chuyện chưa tìm ra' + (ppl ? '' : ' (chưa có people.js)')); }
console.log(bad ? `\nCÒN ${bad} LỖI` : '\nĐẠT HẾT'); process.exit(bad ? 1 : 0);
