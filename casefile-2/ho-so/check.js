// SPOILERS. Works on the PACKED data (what the player really gets), never on the truth table, except in part 5.
// 1 every fact is quoted from the card text  2 enumerate hypotheses, eliminate by facts  3 essential clues
// 4 reachability, dead ends, random play orders  5 the true timeline obeys all facts and the walking times
const fs = require('fs'), path = require('path');
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../js/data.js'), 'utf8'));
const buf = Buffer.from(window.HO_SO, 'base64'), key = 'ben-chua-2007'; for (let i = 0; i < buf.length; i++) buf[i] ^= key.charCodeAt(i % key.length) ^ (i * 31 & 255);
const D = JSON.parse(buf.toString()), card = Object.fromEntries(D.cards.map(c => [c.id, c]));
const mins = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; }, clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
let bad = 0; const fail = m => { bad++; console.log('  LỖI', m); }, plain = h => h.replace(/<[^>]+>/g, '');

// ---- 1. no fact may say more than the card says
let facts = 0; for (const c of D.cards) for (const f of c.f || []) { facts++; if (!f.q || !plain(c.h).toLowerCase().includes(plain(f.q).toLowerCase())) fail(`dữ kiện không có trong thẻ: ${c.id} "${f.q}"`); }
console.log(`1. ${facts} dữ kiện, dữ kiện nào cũng trích được nguyên văn từ thẻ: ${bad ? 'KHÔNG' : 'đạt'}`);

// ---- 2. a hypothesis: who struck, which minute, where, with what
const PEOPLE = [...D.people.map(p => p.id), 'nguoila', 'khongai'];
const PLACES = D.accuse.places.map(p => p[0]), MEANS = D.accuse.means.map(m => m[0]);
const A0 = mins('23:30'), A1 = mins('03:00');
function rules(have) {
  const F = []; for (const id of have) for (const f of card[id].f || []) F.push({ ...f, id });
  const get = t => F.filter(f => f.t === t), one = t => get(t)[0], R = [];
  const travel = one('travel');
  // walking times over the measured table; without the table nobody can be placed anywhere
  const dist = (a, b) => { if (a === b) return 0; if (!travel) return 0; const q = { [a]: 0 }, todo = [a]; while (todo.length) { const x = todo.shift(); for (const k in travel.m) { const [u, v] = k.split('>'); if (u === x && (q[v] === undefined || q[v] > q[x] + travel.m[k])) { q[v] = q[x] + travel.m[k]; todo.push(v); } } } return q[b] === undefined ? 20 : q[b]; };
  const deed = travel ? travel.deed : 0;

  // when
  const dead = one('deathBetween'); if (dead) R.push(['khung giờ chết của bác sĩ', h => h.t >= dead.a && h.t <= dead.b]);
  const alive = one('victimAlive'); if (alive) R.push(['nạn nhân còn sống lúc 1 giờ 05', h => h.t >= alive.at + dist(alive.from, h.place)]);
  // the plaster set on his back where he fell, so he lay still before the barrow crossed the yard
  const moved = one('sawBarrow'), sets = one('plasterSets'), onBody = get('plasterNew').some(f => f.on === 'thi thể');
  if (moved && sets && onBody) R.push(['hồ thạch cao kịp cứng trên lưng trước khi xác đi qua sân', h => h.t <= moved.at - sets.mins]);

  // where
  const blood = one('bloodAt'); if (blood) R.push(['máu khô trong khe mép bể', h => h.place === blood.place]);
  for (const nb of get('noBloodAt')) R.push([`không một giọt máu ở ${nb.place}`, h => h.place !== nb.place]);
  const gp = one('gratePrint'), ga = get('grateAt'); if (gp && ga.length && onBody) R.push(['vằn nắp rãnh in trên thạch cao ở lưng', h => ga.some(g => g.gap === gp.gap && g.place === h.place)]);

  // who
  if (one('noStranger')) R.push(['con chó và bà Mười: không người lạ vào xưởng', h => h.who !== 'nguoila']);
  if (one('barrowTrack') || one('rackPulled')) R.push(['có người chở xác và kéo đổ giàn phơi', h => h.who !== 'khongai']);
  // the floor was washed in the night and the print was pressed into the wet film
  const sp = one('sandalPrint'), owns = get('ownsSandal'), allS = one('allSandals'), washed = one('floorWashed');
  if (sp && allS && washed && owns.some(o => o.size === sp.size && o.patch === sp.patch))
    R.push([`dấu dép cỡ ${sp.size} vá ${sp.patch} trong màng hồ`, h => h.who === 'nguoila' || h.who === 'khongai' || owns.some(o => o.who === h.who && o.size === sp.size && o.patch === sp.patch)]);

  // with what
  const we = one('weaponEdge'), wo = one('woundEdge');
  if (we && wo && Math.abs(we.len - wo.len) <= 1) R.push(['vết lõm chín phân khớp nẹp sắt mép bể', h => h.m === 'mepbe']);
  if (one('boardsClean')) R.push(['ván giàn phơi không dính máu hay tóc', h => h.m !== 'van']);
  if (wo && wo.grit) R.push([`trong vết thương có ${wo.grit}`, h => h.m !== 'cay']);

  // alibis: a place somebody else can vouch for. The deed takes deed minutes on the spot
  const pres = get('present').concat(get('asleep').map(a => ({ who: a.who, at: a.at, a: a.a, b: a.b, id: a.id })));
  for (const p of pres) R.push([`có mặt: ${p.who} ở ${p.at} lúc ${clock(p.a)}`,
    h => h.who !== p.who || h.t >= p.b + dist(p.at, h.place) || h.t + deed + dist(h.place, p.at) <= p.a]);
  return R;
}
const all = []; for (const who of PEOPLE) for (let t = A0; t <= A1; t++) for (const place of PLACES) for (const m of MEANS) all.push({ who, t, place, m });
const solve = have => { const R = rules(have); return all.filter(h => R.every(r => r[1](h))); };
const sum = L => { const g = {}; for (const h of L) { const k = [h.who, h.place, h.m].join(' '); (g[k] = g[k] || []).push(h.t); } return Object.entries(g).map(([k, t]) => `${k} ${clock(Math.min(...t))}–${clock(Math.max(...t))}`); };
const every = D.cards.map(c => c.id), full = solve(every);
console.log(`2. ${all.length} giả thuyết (${PEOPLE.length} người x ${A1 - A0 + 1} phút x ${PLACES.length} nơi x ${MEANS.length} thứ gây ra vết thương). Còn lại ${full.length} phút-giả thuyết, gộp thành ${sum(full).length} lời giải:`);
sum(full).forEach(s => console.log('   ', s));
if (sum(full).length !== 1) fail('lời giải không duy nhất');
{ const t = full.map(h => h.t), k = D.accuse.ok.time; if (Math.min(...t) !== k[0] || Math.max(...t) !== k[1]) fail(`khung giờ nhận lời buộc tội ${clock(k[0])}–${clock(k[1])} khác khung suy ra ${clock(Math.min(...t))}–${clock(Math.max(...t))}`); }
{ const h = full[0], o = D.accuse.ok; if (h.who !== o.who || h.place !== o.place || h.m !== o.means) fail('lời giải khác đáp án của trò chơi'); }
const elim = {}; { let left = all; for (const [n, f] of rules(every)) { const k = left.filter(f); if (k.length < left.length) elim[n] = left.length - k.length; left = k; } }
console.log('   Loại lần lượt:', Object.entries(elim).map(([k, v]) => `${k} −${v}`).join('; '));

const without = types => D.cards.map(c => ({ ...c, f: (c.f || []).filter(f => !types.includes(f.t)) }));
const orig = { ...card };
const trial = (label, types) => { for (const c of without(types)) card[c.id] = c; const s = sum(solve(every)); Object.assign(card, orig); const who = [...new Set(s.map(x => x.split(' ')[0]))]; console.log(`   ${label}: ${s.length === 1 ? 'vẫn duy nhất' : s.length + ' lời giải, nghi can: ' + who.join(', ')}`); return who; };
console.log('   Bỏ hẳn từng mạch bằng chứng:');
const PATHS = {
  'không dùng dấu dép (chỉ ngoại phạm)': ['sandalPrint', 'ownsSandal', 'allSandals'],
  'không dùng ngoại phạm (chỉ dấu dép)': ['present', 'asleep'],
  'không dùng vằn nắp rãnh': ['gratePrint', 'grateAt'],
  'không dùng vết máu ở mép bể': ['bloodAt'],
  'không dùng lời chị Thắm thấy xe rùa': ['sawBarrow'],
};
for (const k in PATHS) { const who = trial(k, PATHS[k]); if (!who.includes(D.accuse.ok.who)) fail('mạch hỏng: ' + k); }
{ // two people working together: 18 minutes on the spot instead of 25
  const c = card.duongdi, keep = JSON.parse(JSON.stringify(c.f)), tr = c.f.find(f => f.t === 'travel');
  if (!plain(c.h).includes('18 phút')) fail('không có số phút cho hai người trong thẻ');
  const was = tr.deed; tr.deed = tr.pair; const s = sum(solve(every)); c.f = keep;
  const who = [...new Set(s.map(x => x.split(' ')[0]))];
  console.log(`   Hai người đồng lõa (${tr.pair} phút thay vì ${was}): ${s.length} lời giải, vẫn là: ${who.join(', ')}`);
  if (who.length !== 1 || who[0] !== D.accuse.ok.who) fail('hai người đồng lõa mở ra lời giải khác');
}

// ---- 3. which single card the proof cannot do without
const withF = D.cards.filter(c => (c.f || []).length).map(c => c.id), ess = [];
const ansOf = L => sum(L).map(s => s.replace(/ \S+$/, '')).sort().join('|'), base = ansOf(full);
for (const id of withF) { const s = solve(every.filter(x => x !== id)); if (ansOf(s) !== base) ess.push([id, new Set(s.map(h => h.who)).size]); }
console.log(`3. Thiếu đúng một thẻ mà lời giải không còn duy nhất: ${ess.length ? ess.map(e => `${e[0]} (${e[1]} người)`).join(', ') : 'không thẻ nào'}`);
let min = [...withF]; for (const id of withF.slice().reverse()) { const t = min.filter(x => x !== id); if (ansOf(solve(t)) === base) min = t; }
console.log(`   Một bộ tối thiểu đủ để giải (${min.length} thẻ): ${min.join(', ')}`);

// ---- 4. play as a machine that knows nothing: do whatever is open until nothing changes
const okC = n => n || [];
function closure(ban = new Set()) {
  const got = new Set(), q = new Set(); let ch = 1, ch0 = 0;
  const met = n => !n || [].concat(n).every(x => /^ch\d$/.test(x) ? ch >= +x[2] : got.has(x)), add = a => { for (const x of okC(a)) if (!ban.has(x)) got.add(x); };
  const groups = (need, i = 0, used = []) => i === need.length || need[i].some(c => got.has(c) && !used.includes(c) && groups(need, i + 1, [...used, c]));
  for (let n = -1; n !== got.size + q.size * 100 + ch * 10000;) {
    n = got.size + q.size * 100 + ch * 10000; if (ch !== ch0) { add(D.chapters[ch - 1].g); ch0 = ch; }
    for (const s of D.scenes) if (s.ch <= ch) for (const p of s.spots) if (met(p.needs)) { add(p.g); for (const m of p.more || []) if (met(m.needs)) add(m.g); }
    for (const p of D.people) { for (const t of p.topics) if (met(t.needs)) add(t.gives); for (const b of p.breaks) if (got.has(b.on) && b.with.some(w => got.has(w))) add(b.gives); }
    for (const x of D.questions) if (x.ch <= ch && !q.has(x.id) && (!x.after || q.has(x.after)) && groups(x.need)) { q.add(x.id); add(x.g); }
    for (const x of D.questions) if (x.open && x.open > ch && q.has(x.id) && (x.openNeeds || []).every(o => q.has(o))) ch = x.open;
  }
  return { got, q, ch, groups };
}
const C = closure(), missing = every.filter(x => !C.got.has(x));
console.log(`4. Tới được chương ${C.ch}/${D.chapters.length}, trả lời được ${C.q.size}/${D.questions.length} câu hỏi, thẻ không thể tìm thấy: ${missing.length ? missing.join(', ') : 0}`);
if (C.ch !== D.chapters.length || missing.length || C.q.size !== D.questions.length) fail('có thứ không tới được');
for (const a of D.alibis) if (!C.groups(a.need)) fail('bảng giờ ' + a.who);
for (const s of D.accuse.final.steps) if (!s.ok.some(o => C.got.has(o))) fail('đối chất ' + s.id);
for (const k in D.accuse.cards) if (!D.accuse.cards[k].ok.some(o => C.got.has(o))) fail('phiếu buộc tội ' + k);
{ let seed = 5; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647; let stuck = 0; const N = 300;
  for (let g = 0; g < N; g++) {
    const got = new Set(), done = new Set(); let ch = 1; okC(D.chapters[0].g).forEach(x => got.add(x));
    const met = n => !n || [].concat(n).every(x => /^ch\d$/.test(x) ? ch >= +x[2] : got.has(x)), grp = (need, i = 0, u = []) => i === need.length || need[i].some(c => got.has(c) && !u.includes(c) && grp(need, i + 1, [...u, c]));
    for (let guard = 0; guard < 3000; guard++) {
      const acts = [];
      for (const s of D.scenes) if (s.ch <= ch) s.spots.forEach((p, i) => { if (!met(p.needs)) return; const k = s.id + i; if (!done.has(k)) acts.push([k, p.g]); else (p.more || []).forEach((m, j) => { if (met(m.needs) && !done.has(k + '.' + j)) acts.push([k + '.' + j, m.g]); }); });
      for (const p of D.people) { for (const t of p.topics) if (met(t.needs) && !done.has(p.id + t.id)) acts.push([p.id + t.id, t.gives]); for (const b of p.breaks) if (!done.has(p.id + b.on) && got.has(b.on) && b.with.some(w => got.has(w))) acts.push([p.id + b.on, b.gives]); }
      for (const q of D.questions) if (q.ch <= ch && !done.has(q.id) && (!q.after || done.has(q.after)) && grp(q.need)) acts.push([q.id, q.g]);
      if (!acts.length) break;
      const [k, g2] = acts[Math.floor(rnd() * acts.length)]; done.add(k); okC(g2).forEach(x => got.add(x));
      for (let r = 0; r < 3; r++) for (const x of D.questions) if (x.open > ch && done.has(x.id) && (x.openNeeds || []).every(o => done.has(o))) { ch = x.open; for (const c of D.chapters) if (c.n <= ch) okC(c.g).forEach(y => got.add(y)); }
    }
    if (ch !== D.chapters.length || got.size !== D.cards.length || !D.alibis.every(a => grp(a.need))) stuck++;
  }
  if (stuck) fail('ván kẹt: ' + stuck); console.log(`   ${N} ván chơi theo thứ tự ngẫu nhiên: ${stuck} ván kẹt`);
}
const refs = []; const chk = (id, w) => { if (!card[id] && !D.questions.find(q => q.id === id)) refs.push(w + ':' + id); };
for (const q of D.questions) { [...q.need.flat(), ...okC(q.extra), ...q.g].forEach(x => chk(x, q.id)); if (q.after) chk(q.after, q.id); if (q.near) [...q.near.all, ...q.near.any].forEach(x => chk(x, q.id)); }
for (const a of D.alibis) { [...a.need.flat(), ...okC(a.extra)].forEach(x => chk(x, a.who)); if (a.claim2) chk(a.claim2[0], a.who); }
for (const p of D.people) { for (const t of p.topics) [...okC(t.gives), ...[].concat(t.needs || []).filter(x => !/^ch\d/.test(x))].forEach(x => chk(x, p.id)); for (const b of p.breaks) [b.on, ...b.with, ...okC(b.gives), ...Object.keys(b.near || {})].forEach(x => chk(x, p.id)); Object.keys(p.show || {}).forEach(x => chk(x, p.id + '.show')); }
for (const h of D.hints) if (!['alibi', 'end'].includes(h.until)) chk(h.until, 'gợi ý');
for (const s of D.scenes) for (const p of s.spots) [...okC(p.g), ...(p.more || []).flatMap(m => m.g)].forEach(x => chk(x, s.id));
for (const s of D.accuse.final.steps) [...s.ok, ...Object.keys(s.nos || {}), ...Object.keys(s.opens || {})].forEach(x => chk(x, s.id));
for (const k in D.accuse.cards) D.accuse.cards[k].ok.forEach(x => chk(x, 'phiếu.' + k));
if (refs.length) fail('mã tham chiếu sai ' + refs.join(' '));
console.log(`   Không có ngõ cụt: thẻ chỉ được cộng thêm. Mã tham chiếu sai: ${refs.length}`);
{ const pre = solve([...C.got].filter(x => card[x])); if (ansOf(pre) !== base) fail('cần thẻ không tìm được trước khi buộc tội'); else console.log('   Chỉ dùng thẻ tìm được trước khi buộc tội: vẫn đúng một lời giải'); }
{ const h = D.hints.filter(x => x.h.length !== 3); if (h.length) fail('gợi ý không đủ ba mức: ' + h.map(x => x.until).join(',')); }
{ const keyMiss = D.cards.filter(c => c.key && !c.y).map(c => c.id); if (keyMiss.length) fail('thẻ then chốt thiếu dòng tổng kết: ' + keyMiss.join(',')); }

// ---- 5. the true timeline, which the player never sees, must obey the same facts
{ const at = (w, m) => { let p = null; for (const [t, pl] of D.truth.at[w]) if (mins(t) <= m) p = pl; return p; }; let n = 0;
  for (const c of D.cards) for (const f of c.f || []) {
    if (f.t === 'present' || f.t === 'asleep') { n++; for (const m of [f.a, Math.max(f.a, f.b - 1)]) if (at(f.who, m) !== f.at) fail(`dòng thời gian: ${f.who} lúc ${clock(m)} ở ${at(f.who, m)} chứ không phải ${f.at} (${c.id})`); }
    if (f.t === 'victimAlive') { n++; if (mins(D.truth.at.bay.find(x => x[1] === 'buongkhuon')[0]) < f.at) fail('nạn nhân vào buồng khuôn trước lúc còn được trông thấy'); }
  }
  const tr = D.cards.flatMap(c => c.f || []).find(f => f.t === 'travel'); let legs = 0;
  for (const w in D.truth.at) { const L = D.truth.at[w]; for (let i = 1; i < L.length; i++) { const from = L[i - 1][1], to = L[i][1]; if (from === to) continue; legs++; const slow = tr.m[from + '>' + to]; if (slow === undefined) fail(`không có đường ${w} ${from}>${to}`); else if (mins(L[i][0]) - mins(L[i - 1][0]) < slow) fail(`đi quá nhanh ${w} ${from}>${to}`); } }
  if (!full.some(h => h.t === D.truth.attack)) fail('giờ thật không nằm trong tập lời giải');
  const back = mins(D.truth.at.chuong.find(x => mins(x[0]) > D.truth.attack && x[1] === 'lo')[0]) - D.truth.attack;
  if (back < tr.deed) fail(`chỉ có ${back} phút để dọn, cần ${tr.deed}`);
  console.log(`5. Dòng thời gian thật khớp ${n} mốc có mặt và ${legs} chặng đi lại; thủ phạm có ${back} phút để dọn (cần ${tr.deed})`);
}

// ---- 6. the motive: every link must be on a card the player can hold, and all of them before the accusation
{ const chain = [
  ['cái tô trong sách bảo tàng có một đường gân nổi', 'catalogueScar'],
  ['khuôn số 9 được vá, chỗ vá lõm xuống nên món đồ nổi gân', 'moldScar'],
  ['tô mới ra lò mang đúng đường gân ấy', 'scarOnBowl'],
  ['hũ ngâm cho đồ mới ra vẻ đồ cũ', 'ageingJar'],
  ['sổ khuôn: ai mượn khuôn số 9', 'moldUser'],
  ['biên nhận sáu món gốm giao cho người buôn', 'receipt'],
  ['tiền nợ được nộp bằng tiền mặt', 'cashIn'],
  ['nạn nhân đã lần ra và không tin nữa', 'victimKnew'],
  ['lá thư gửi bảo tàng viết dở', 'victimWriting'],
  ['câu nghe lỏm sau bếp: sáng mai tao đem lên huyện', 'overheard']];
  const where = t => D.cards.filter(c => (c.f || []).some(f => f.t === t)).map(c => c.id);
  let okAll = 1;
  for (const [what, t] of chain) { const ids = where(t); if (!ids.length) { fail('thiếu mắt xích động cơ: ' + what); okAll = 0; } else if (!ids.some(i => C.got.has(i))) { fail('mắt xích động cơ không tìm được: ' + what); okAll = 0; } }
  console.log(`6. Mạch động cơ ${chain.length} mắt, mắt nào cũng nằm trên một thẻ tìm được trước khi buộc tội: ${okAll ? 'đạt' : 'KHÔNG'}`);
  const steps = D.accuse.final.steps, motive = steps.filter(s => s.ok.some(o => (card[o].f || []).some(f => chain.some(c => c[1] === f.t))));
  console.log(`   Trong màn đối chất, ${motive.length}/${steps.length} bước dùng tới những thẻ ấy: ${motive.map(s => s.id).join(', ')}`);
}

// ---- 7. how much there is to read
const words = D.cards.map(c => plain(c.h)).concat(
  D.people.flatMap(p => [p.hello, ...p.topics.map(t => t.q + ' ' + t.a), ...p.breaks.map(b => b.a), ...Object.values(p.show || {})]),
  D.scenes.flatMap(s => [s.intro, ...s.spots.map(x => x.t)]), D.chapters.flatMap(c => c.x),
  D.questions.map(q => q.p + ' ' + q.done), D.accuse.final.steps.map(s => s.say + ' ' + s.win),
  [D.ending.confess, D.ending.epi, D.ending.source.x], D.truth.steps.map(s => s[1])).join(' ').split(/\s+/).length;
console.log(`7. Khoảng ${words} chữ phải đọc, tức ${Math.round(words / 220)} phút đọc ở tốc độ 220 chữ/phút`);

// ---- 8. every picture must be well-formed XML: the browser draws them with <img src="data:image/svg+xml,...">
{
  let nTag = 0, badPic = 0;
  for (const [name, svg] of Object.entries(D.art)) {
    const stack = []; let problem = '';
    const re = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
    let m, seen = 0;
    while ((m = re.exec(svg))) {
      seen += m[0].length; nTag++;
      const [, close, tag, attrs, self] = m;
      const names = (attrs.match(/[\w:-]+(?=\s*=\s*")/g) || []);
      const dup = names.find((a, i) => names.indexOf(a) !== i);
      if (dup && !problem) problem = `thẻ <${tag}> có thuộc tính trùng: ${dup}`;
      if (close) { if (stack.pop() !== tag && !problem) problem = `thẻ đóng </${tag}> không khớp`; }
      else if (!self) stack.push(tag);
    }
    const marks = (svg.match(/</g) || []).length;
    if (marks !== (svg.match(/<[A-Za-z\/]/g) || []).length && !problem) problem = 'có dấu < lạc trong nội dung';
    if (stack.length && !problem) problem = `còn ${stack.length} thẻ chưa đóng: ${stack.join(', ')}`;
    if (problem) { fail(`ảnh ${name}: ${problem}`); badPic++; }
  }
  console.log(`8. ${Object.keys(D.art).length} ảnh, ${nTag} thẻ SVG: ${badPic ? badPic + ' ảnh hỏng' : 'ảnh nào cũng đúng cú pháp XML'}`);
}
console.log(bad ? `\nKHÔNG ĐẠT: ${bad} lỗi` : '\nĐẠT'); process.exit(bad ? 1 : 0);
