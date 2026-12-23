// SPOILERS. Works on the PACKED data (what the player really gets), never on the truth table, except in part 5.
// 1 every fact is quoted from the card text  2 enumerate hypotheses, eliminate by facts  3 essential clues
// 4 reachability and dead ends  5 the true timeline obeys all facts and walking times
const fs = require('fs'), path = require('path');
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../js/data.js'), 'utf8'));
const buf = Buffer.from(window.HO_SO, 'base64'), key = 'hon-lang-1996'; for (let i = 0; i < buf.length; i++) buf[i] ^= key.charCodeAt(i % key.length) ^ (i * 31 & 255);
const D = JSON.parse(buf.toString()), card = Object.fromEntries(D.cards.map(c => [c.id, c]));
const mins = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; }, clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
let bad = 0; const fail = m => { bad++; console.log('  LỖI', m); }, plain = h => h.replace(/<[^>]+>/g, '');

// ---- 1
let facts = 0; for (const c of D.cards) for (const f of c.f || []) { facts++; if (!f.q || !(c.h.toLowerCase().includes(f.q.toLowerCase()) || plain(c.h).toLowerCase().includes(plain(f.q).toLowerCase()))) fail(`fact not in text: ${c.id} "${f.q}"`); }
console.log(`1. ${facts} dữ kiện, dữ kiện nào cũng trích được nguyên văn từ thẻ: ${bad ? 'KHÔNG' : 'đạt'}`);

// ---- 2. A hypothesis: who struck, minute, place, what fell at 22:40, weapon
const PEOPLE = [...D.people.map(p => p.id), 'nguoila', 'khongai'], PLACES = ['thap', 'chanthap', 'ghenh', 'bendau', 'bencap', 'nha'], FALL = ['nguoi', 'hinhnom-tay', 'hinhnom-ta'], WEAPON = ['ta-quay', 'da', 'cu-nga'];
const A0 = mins('21:45'), A1 = mins('05:00');
function rules(have) {
  const F = []; for (const id of have) for (const f of card[id].f || []) F.push({ ...f, id });
  const get = t => F.filter(f => f.t === t), one = t => get(t)[0], R = [];
  const travel = one('travel'), rate = one('rate'), wind = get('wind'), stop = one('lightStop');
  // walking times: shortest path over the measured table; without the table assume people can be anywhere at once
  const dist = (a, b) => { if (a === b || !travel) return 0; const q = { [a]: 0 }, todo = [a]; while (todo.length) { const x = todo.shift(); for (const k in travel.m) { const [u, v] = k.split('>'); if (u === x && (q[v] === undefined || q[v] > q[x] + travel.m[k])) { q[v] = q[x] + travel.m[k]; todo.push(v); } } } return q[b] === undefined ? 45 : q[b]; };
  const deed = travel ? travel.deed : 1, norm = p => p === 'chanthap' ? 'thap' : p;
  // tide curve -> first minute a level is out of the water
  const lvl = m => { const t = D.tide.map(([a, b]) => [mins(a), b]); for (let i = 1; i < t.length; i++) if (t[i][0] >= m) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (m - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return 9; };
  const blood = one('bloodAt'), tide = one('tideTable'), wrote = one('victimWrote');
  if (blood) { R.push(['máu bắn tại chỗ', h => h.place === blood.place]); if (tide) R.push(['máu nằm trên mực nước', h => lvl(h.t) <= blood.level + 1e-9]); }
  if (wrote) { const b = get('bulletin').filter(b => b.v === wrote.v); if (b.length) R.push(['còn sống lúc chép tin', h => h.t >= b[0].at]); }
  const dead = one('deathBetween'); if (dead) R.push(['giờ chết', h => h.t >= dead.a && h.t <= dead.b]);
  if (one('noFall') || one('dressedAfter')) R.push(['không phải cú ngã', h => h.w !== 'cu-nga']);
  if (one('dressedAfter')) R.push(['có người mặc áo cho xác', h => h.who !== 'khongai']);
  const wound = one('woundSquare'), crank = one('crank'); if (wound) R.push(['vết vuông', h => h.w !== 'da']); if (wound && crank && wound.mm !== crank.mm) fail('wound and crank sizes differ');
  // coat 4: seen at home 22:50, found on the body, nobody from outside came in
  const rack = get('coatOnRack')[0], body = one('bodyCoat'); if (rack && body) R.push(['áo số 4 rời nhà sau 22:50', h => h.t + deed > rack.at]);
  if (rack && body && one('noStranger')) R.push(['không người lạ vào nhà', h => h.who !== 'nguoila']);
  // what fell
  if (one('figureStill')) R.push(['bóng trắng bất động', h => h.fall !== 'nguoi']); if (one('dummy')) R.push(['vớt được hình nộm', h => h.fall !== 'nguoi']);
  if (one('lockedOutside') || one('lockStruckShut')) R.push(['tháp khóa ngoài', h => h.fall === 'hinhnom-ta']);
  const trig = one('trigger'); if (trig && rate && wind.length) { const at = wind[0].at + trig.depth / rate.perHour * 60; if (Math.abs(at - mins('22:40')) > 3) fail('trigger time ' + clock(Math.round(at))); R.push(['quả tạ hẹn giờ', h => h.fall === 'hinhnom-ta']); }
  // presence: places confirmed by something outside the suspect's own word
  const pres = get('present').map(p => ({ ...p })); const ship = one('ship'), sp = one('shipPhoto'); if (ship && sp) pres.push({ who: sp.who, at: sp.at, a: ship.at, b: ship.at + 1, id: sp.id + '+' + ship.id });
  const bell = one('bell'), claims = get('windClaim');
  // the winder is in the tower when the bell rings, or when the run that ended at the light stop began
  if (claims.length) { const t = bell ? bell.at : stop && rate ? stop.at - rate.run : null; if (t) pres.push({ who: claims[0].who, at: 'thap', a: t, b: t, id: 'chuông/đèn đứng' }); }
  // the crank hung on its hook in the morning and nobody left the house after 23:45: going home means passing the tower
  const home = (h, to) => h.w === 'ta-quay' && crank && deed ? dist(norm(h.place), 'thap') + dist('thap', to) : dist(norm(h.place), to);
  for (const p of pres) R.push([`có mặt: ${p.who} ở ${p.at} ${clock(p.a)}`, h => h.who !== p.who || h.t >= p.b + dist(p.at, norm(h.place)) || h.t + deed + home(h, p.at) <= p.a]);
  // crank: whoever winds holds it; he says it never left his hand
  const holder = one('crankHolder'); if (holder && wound && crank) R.push(['tay quay trong tay người lên tạ', h => h.w !== 'ta-quay' || h.t < holder.a || h.t > holder.b || h.who === holder.who]);
  // paint: a coat clean at 22:50 carries paint that exists only on one stair
  const paint = one('coatPaint'), only = one('paintOnlyAt'), clean = one('coatsClean'); if (paint && only && clean) { const w = get('wears').find(x => x.n === paint.n); if (w) R.push(['sơn trên áo', h => h.who === w.who || h.place !== only.place || h.t < clean.at]); }
  return R;
}
const all = []; for (const who of PEOPLE) for (let t = A0; t <= A1; t++) for (const place of PLACES) for (const fall of FALL) for (const w of WEAPON) { if ((who === 'khongai') !== (w === 'cu-nga')) continue; all.push({ who, t, place, fall, w }); }
const solve = have => { const R = rules(have); return all.filter(h => R.every(r => r[1](h))); };
const sum = L => { const g = {}; for (const h of L) { const k = [h.who, h.place, h.fall, h.w].join(' '); (g[k] = g[k] || []).push(h.t); } return Object.entries(g).map(([k, t]) => `${k} ${clock(Math.min(...t))}–${clock(Math.max(...t))}`); };
const every = D.cards.map(c => c.id), full = solve(every);
console.log(`2. ${all.length} giả thuyết (${PEOPLE.length} thủ phạm x ${A1 - A0 + 1} phút x ${PLACES.length} nơi x cách rơi x hung khí). Còn lại ${full.length} phút-giả thuyết, gộp thành ${sum(full).length} lời giải:`); sum(full).forEach(s => console.log('   ', s));
if (sum(full).length !== 1) fail('not unique');
{ const t = full.map(h => h.t), k = D.accuse.ok.time; if (Math.min(...t) !== k[0] || Math.max(...t) !== k[1]) fail('accepted time differs from the solution'); }
const elim = {}; { const R = rules(every); let left = all; for (const [n, f] of R) { const k = left.filter(f); if (k.length < left.length) elim[n] = left.length - k.length; left = k; } } console.log('   Loại lần lượt:', Object.entries(elim).map(([k, v]) => `${k} −${v}`).join('; '));
const without = types => D.cards.map(c => ({ ...c, f: (c.f || []).filter(f => !types.includes(f.t)) }));
const orig = { ...card }; const trial = (label, types) => { for (const c of without(types)) card[c.id] = c; const s = sum(solve(every)); Object.assign(card, orig); console.log(`   ${label}: ${s.length === 1 ? 'vẫn duy nhất' : s.length + ' lời giải: ' + [...new Set(s.map(x => x.split(' ')[0]))].join(', ')}`); return s; };
{ // two people working together: 7 minutes instead of 8. Everyone who could take part must survive on his own
  const c = card.duongdi, keep = JSON.parse(JSON.stringify(c.f)); if (!/vẫn mất 7 phút/.test(c.h)) fail('two-person time not in text'); c.f.find(f => f.t === 'travel').deed = 7; const s = sum(solve(every)); console.log(`   Hai người đồng lõa (7 phút thay vì 8): ${s.length} lời giải: ${s.join('; ')}`); if (new Set(s.map(x => x.split(' ')[0])).size !== 1) fail('collusion possible'); c.f = keep; }
{ // split roles: one strikes and leaves at once, another cleans up. Then nobody needs 8 minutes, so ask only: who could set foot on the landing at all?
  const c = card.duongdi, keep = JSON.parse(JSON.stringify(c.f)), old = { ...card }; for (const x of without(['coatPaint', 'crankHolder'])) card[x.id] = x; const f = card.duongdi.f = JSON.parse(JSON.stringify(keep)); f.find(x => x.t === 'travel').deed = 0;
  const who = [...new Set(solve(every).map(h => h.who))]; Object.assign(card, old); c.f = keep; console.log(`   Chia vai (kẻ đánh bỏ đi ngay, người khác dọn; bỏ cả sơn lẫn tay quay): ai có thể đặt chân xuống Bến Dầu từ 23:15, dù chỉ một phút: ${who.join(', ')}`); if (who.length !== 1) fail('split roles possible'); }
console.log('   Bỏ hẳn từng mạch bằng chứng:'); const PATHS = { 'không dùng vết sơn': ['coatPaint'], 'không dùng lời khai về tay quay': ['crankHolder'], 'chỉ dùng ngoại phạm và áo số 4 (bỏ cả sơn lẫn tay quay)': ['coatPaint', 'crankHolder'], 'không dùng ngoại phạm': ['present', 'ship', 'shipPhoto'] }; for (const k in PATHS) if (new Set(trial(k, PATHS[k]).map(s => s.split(' ')[0])).size !== 1) fail('path not unique: ' + k);

// ---- 3
const withF = D.cards.filter(c => (c.f || []).length).map(c => c.id), ess = [], ansOf = L => sum(L).map(s => s.replace(/ \S+$/, '')).sort().join('|'), base = ansOf(full);
for (const id of withF) { const s = solve(every.filter(x => x !== id)); if (ansOf(s) !== base) ess.push([id, new Set(s.map(h => h.who)).size]); }
console.log(`3. Thiếu đúng một thẻ mà lời giải không còn duy nhất: ${ess.length ? ess.map(e => `${e[0]} (${e[1]} người)`).join(', ') : 'không thẻ nào, mọi mạch đều có bằng chứng dự phòng'}`);
let min = [...withF]; for (const id of withF.slice().reverse()) { const t = min.filter(x => x !== id); if (ansOf(solve(t)) === base) min = t; } console.log(`   Một bộ tối thiểu đủ để giải (${min.length} thẻ): ${min.join(', ')}`);

// ---- 4. play as a machine that knows nothing: do whatever is open until nothing changes
const okC = n => (n || []);
function closure(ban = new Set(), order = 1, quiz = true) {
  const got = new Set(), q = new Set(); let ch = 1, ch0 = 0; const met = n => !n || [].concat(n).every(x => /^ch\d$/.test(x) ? ch >= +x[2] : got.has(x)), add = a => { for (const x of okC(a)) if (!ban.has(x)) got.add(x); };
  const steps = []; const visitPeople = () => { for (const p of D.people) if (met(p.needs)) { for (const t of p.topics) if (met(t.needs)) add(t.gives); for (const b of p.breaks) if (got.has(b.on) && b.with.some(w => got.has(w))) add(b.gives); } };
  const groups = (need, i = 0, used = []) => i === need.length || need[i].some(c => got.has(c) && !used.includes(c) && groups(need, i + 1, [...used, c]));
  for (let n = -1; n !== got.size + q.size * 100 + ch * 10000;) { n = got.size + q.size * 100 + ch * 10000; if (ch !== ch0) { add(D.chapters[ch - 1].g); ch0 = ch; }
    for (const s of D.scenes) if (s.ch <= ch) for (const p of s.spots) { add(p.g); for (const m of p.more || []) if (met(m.needs)) add(m.g); } visitPeople();
    for (const x of D.questions) if (x.ch <= ch && !q.has(x.id) && (!x.after || q.has(x.after)) && groups(x.need)) { q.add(x.id); add(x.g); }
    for (const x of D.questions) if (x.open && x.open > ch && q.has(x.id) && (x.openNeeds || []).every(o => q.has(o))) ch = x.open; steps.push(ch); }
  return { got, q, ch, groups };
}
const C = closure(), missing = every.filter(x => !C.got.has(x));
console.log(`4. Tới được chương ${C.ch}/4 trước khi buộc tội, trả lời được ${C.q.size}/${D.questions.length} câu, thẻ không thể tìm thấy: ${missing.length ? missing.join(', ') : 0}`); if (C.ch !== 4 || missing.length || C.q.size !== D.questions.length) fail('unreachable');
for (const a of D.alibis) if (!C.groups(a.need)) fail('alibi ' + a.who); for (const s of D.accuse.final.steps) if (!s.ok.some(o => C.got.has(o))) fail('final ' + s.id); for (const k in D.accuse.cards) if (!D.accuse.cards[k].ok.some(o => C.got.has(o))) fail('form ' + k);
{ let seed = 5; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647; let stuck = 0; const N = 300;
  for (let g = 0; g < N; g++) { const got = new Set(), done = new Set(); let ch = 1; D.chapters[0].g && D.chapters[0].g.forEach(x => got.add(x));
    const met = n => !n || [].concat(n).every(x => /^ch\d$/.test(x) ? ch >= +x[2] : got.has(x)), grp = (need, i = 0, u = []) => i === need.length || need[i].some(c => got.has(c) && !u.includes(c) && grp(need, i + 1, [...u, c]));
    for (let guard = 0; guard < 2000; guard++) { const acts = [];
      for (const s of D.scenes) if (s.ch <= ch) s.spots.forEach((p, i) => { const k = s.id + i; if (!done.has(k)) acts.push([k, p.g]); else (p.more || []).forEach((m, j) => { if (met(m.needs) && !done.has(k + '.' + j)) acts.push([k + '.' + j, m.g]); }); });
      for (const p of D.people) if (met(p.needs)) { for (const t of p.topics) if (met(t.needs) && !done.has(p.id + t.id)) acts.push([p.id + t.id, t.gives]); for (const b of p.breaks) if (!done.has(p.id + b.on) && got.has(b.on) && b.with.some(w => got.has(w))) acts.push([p.id + b.on, b.gives]); }
      for (const q of D.questions) if (q.ch <= ch && !done.has(q.id) && (!q.after || done.has(q.after)) && grp(q.need)) acts.push([q.id, q.g]);
      if (!acts.length) break; const [k, g2] = acts[Math.floor(rnd() * acts.length)]; done.add(k); (g2 || []).forEach(x => got.add(x));
      for (const x of D.questions) if (x.open > ch && done.has(x.id) && (x.openNeeds || []).every(o => done.has(o))) { ch = x.open; } for (const x of D.questions) if (x.open > ch && done.has(x.id) && (x.openNeeds || []).every(o => done.has(o))) ch = x.open; for (const c of D.chapters) if (c.n <= ch) (c.g || []).forEach(x => got.add(x)); }
    if (ch !== 4 || got.size !== D.cards.length || !D.alibis.every(a => grp(a.need))) stuck++; }
  if (stuck) fail('stuck games ' + stuck); console.log(`   ${N} ván chơi theo thứ tự ngẫu nhiên: ${stuck} ván kẹt`); }
const refs = []; const chk = (id, w) => { if (!card[id] && !D.questions.find(q => q.id === id)) refs.push(w + ':' + id); };
for (const q of D.questions) [...q.need.flat(), ...(q.extra || []), ...q.g].forEach(x => chk(x, q.id)); for (const a of D.alibis) [...a.need.flat(), ...a.extra].forEach(x => chk(x, a.who)); for (const q of D.questions) { if (q.after) chk(q.after, q.id); if (q.near) [...q.near.all, ...q.near.any].forEach(x => chk(x, q.id)); } for (const p of D.people) { for (const t of p.topics) [...okC(t.gives), ...[].concat(t.needs || []).filter(x => !/^ch\d/.test(x))].forEach(x => chk(x, p.id)); for (const b of p.breaks) [b.on, ...b.with, ...okC(b.gives), ...(b.alt ? [b.alt.has] : []), ...Object.keys(b.near || {})].forEach(x => chk(x, p.id)); Object.keys(p.show || {}).forEach(x => chk(x, p.id + '.show')); } for (const h of D.hints) if (!['alibi', 'end'].includes(h.until)) chk(h.until, 'hint'); for (const s of D.scenes) for (const p of s.spots) [...okC(p.g), ...(p.more || []).flatMap(m => m.g)].forEach(x => chk(x, s.id));
if (refs.length) fail('bad refs ' + refs.join(' ')); console.log(`   Nội dung chỉ được cộng thêm, không gì bị khóa lại, nên không có ngõ cụt. Mã tham chiếu sai: ${refs.length}`);
// solve again using only cards reachable BEFORE the accusation opens is the same closure; also check nothing decisive sits only in the ending
const pre = solve([...C.got].filter(x => card[x])); if (ansOf(pre) !== base) fail('needs unreachable clue'); else console.log('   Chỉ dùng thẻ tìm được trước khi buộc tội: vẫn đúng một lời giải');
const hintBad = D.hints.filter(h => h.h.length !== 3); if (hintBad.length) fail('hints');

// ---- 5
{ const at = (w, m) => { let p = null; for (const [t, pl] of D.truth.at[w]) if (mins(t) <= m) p = pl; return p; }; let n = 0;
  for (const c of D.cards) for (const f of c.f || []) if (f.t === 'present') { n++; for (const m of [f.a, Math.max(f.a, f.b - 1)]) if (at(f.who, m) !== f.at && !(f.at === 'nha' && m <= mins('22:51'))) fail(`truth: ${f.who} ${clock(m)} ${at(f.who, m)} != ${f.at} (${c.id})`); }
  const tr = D.cards.flatMap(c => c.f || []).find(f => f.t === 'travel').m; let legs = 0;
  for (const w in D.truth.at) { if (['buu', 'ram'].includes(w)) continue; const L = D.truth.at[w]; for (let i = 1; i < L.length; i++) { const from = L[i - 1][1], to = L[i][1], slow = tr[from + '>' + to]; legs++; if (slow === undefined && !(from === 'nha' && to === 'ghenh') && !(from === 'thap' && to === 'bencap')) fail(`no path ${w} ${from}>${to}`); } }
  const v = D.truth.at.vy, back = mins(v.find(x => mins(x[0]) > D.truth.attack && x[1] === 'thap')[0]) - tr['bendau>thap']; if (back - D.truth.attack < tr.deed || 0) fail('deed'); const dd = D.cards.flatMap(c => c.f || []).find(f => f.t === 'travel').deed; if (back - D.truth.attack < dd) fail('not enough time for the deed'); if (!full.some(h => h.t === D.truth.attack)) fail('truth not in the solution set');
  console.log(`5. Dòng thời gian thật khớp ${n} mốc có mặt, ${legs} chặng đi lại; ở hiện trường ${back - D.truth.attack} phút sau nhát đánh (cần ${dd})`); }
const words = D.cards.map(c => plain(c.h)).concat(D.people.flatMap(p => [p.hello, ...p.topics.map(t => t.q + ' ' + t.a), ...p.breaks.map(b => b.a)]), D.scenes.flatMap(s => [s.intro, ...s.spots.map(x => x.t + ' ' + (x.t2 || ''))]), D.chapters.flatMap(c => c.x), D.questions.map(q => q.p + ' ' + q.done), D.ending.confess, D.ending.epi, D.truth.steps.map(s => s[1])).join(' ').split(/\s+/).length;
console.log(`6. Khoảng ${words} chữ phải đọc, tức ${Math.round(words / 220)} phút đọc ở tốc độ 220 chữ/phút`);
console.log(bad ? `\nKHÔNG ĐẠT: ${bad} lỗi` : '\nĐẠT'); process.exit(bad ? 1 : 0);
