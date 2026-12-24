// SPOILERS. Works on the PACKED data (what the player really gets), never on the truth table, except in part 5.
// 1 every fact is quoted from the card text  2 enumerate hypotheses, eliminate by facts  3 essential clues
// 4 reachability, dead ends, random play orders  5 the true timeline obeys all facts and the walking times
// 6 motive chain  7 reading time  8 well-formed pictures  9 duty roster  10 one time per event
// 11 replies that name something not found yet  12 wrong answers that give the right one away
// 13 pictures that show a locked thing open  14 real contradictions the game would deny  15 labels in pictures  16 wording
// 17 the confrontation run on every pair  18 sentences the proof hangs on  19 pictures counted against the text
const fs = require('fs'), path = require('path');
global.window = {}; eval(fs.readFileSync(path.join(__dirname, '../js/data.js'), 'utf8'));
const buf = Buffer.from(window.HO_SO, 'base64'), key = 'ben-chua-2007'; for (let i = 0; i < buf.length; i++) buf[i] ^= key.charCodeAt(i % key.length) ^ (i * 31 & 255);
const D = JSON.parse(buf.toString()), card = Object.fromEntries(D.cards.map(c => [c.id, c]));
const mins = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; }, clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
let bad = 0; const fail = m => { bad++; console.log('  LỖI', m); }, plain = h => h.replace(/<[^>]+>/g, ''), plain2 = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// ---- 1. no fact may say more than the card says
let facts = 0; for (const c of D.cards) for (const f of c.f || []) { facts++; if (!f.q || !plain(c.h).toLowerCase().includes(plain(f.q).toLowerCase())) fail(`dữ kiện không có trong thẻ: ${c.id} "${f.q}"`); }
console.log(`1. ${facts} dữ kiện, dữ kiện nào cũng trích được nguyên văn từ thẻ: ${bad ? 'KHÔNG' : 'đạt'}`);

// ---- 1b. every number inside a fact must be readable in the words it quotes (q, plus further quotes in q2).
// ref = the hours are those of another card's event; suy = worked out from other numbers, checked by the sums below
{ const W = { không: 0, một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, năm: 5, lăm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10 };
  const num = w => { if (/^\d/.test(w)) return parseFloat(w.replace(',', '.')); const t = w.toLowerCase().split(/\s+/); let v = 0; for (let i = 0; i < t.length; i++) { if (t[i] === 'mươi' || t[i] === 'chục') v *= 10; else if (t[i] === 'mười') v = 10; else if (t[i] in W) v += W[t[i]]; } return v; };
  const D0 = '(?:không|một|hai|ba|bốn|năm|sáu|bảy|tám|chín)', NW = `(?:${D0} (?:mươi|chục)(?: (?:mốt|lăm|${D0}))?|mười(?: (?:lăm|${D0}))?|${D0}|\\d+(?:,\\d+)?)`, B = '(?<![\\p{L}\\d,.])', E = '(?![\\p{L}\\d])';
  const nums = t => { const S1 = new Set(); for (const m of t.matchAll(new RegExp(B + NW + E, 'giu'))) S1.add(num(m[0])); return S1; };
  const hours = t => { const o = []; for (const m of t.matchAll(new RegExp(`(gần |chừng |khoảng )?${B}(${NW}) giờ(?! kém)(?: (rưỡi|${NW})(?! (?:phút nữa|bó)))?${E}`, 'giu'))) { const v = num(m[2]) * 60 + (!m[3] ? 0 : /rưỡi/i.test(m[3]) ? 30 : num(m[3])); o.push([v % 720, m[1] && /gần/i.test(m[1]) ? 10 : m[1] ? 5 : 0]); } for (const m of t.matchAll(new RegExp(`(${NW}) giờ kém (${NW})${E}`, 'giu'))) o.push([(num(m[1]) * 60 - num(m[2])) % 720, 0]); for (const m of t.matchAll(/(\d\d):(\d\d)/g)) o.push([(m[1] * 60 + +m[2]) % 720, 0]); for (const m of t.matchAll(/(\d\d) tới (\d\d) giờ/g)) o.push([m[1] * 60 % 720, 0], [m[2] * 60 % 720, 0]); return o; };
  let n = 0, der = 0; const all1 = D.cards.flatMap(c => (c.f || []).map(f => ({ ...f, id: c.id })));
  for (const c of D.cards) for (const f of c.f || []) { const h = plain(c.h).toLowerCase(), t = plain2([f.q, ...(f.q2 || [])].join(' | ')); for (const x of f.q2 || []) if (!h.includes(plain(x).toLowerCase())) fail(`${c.id} (${f.t}): câu trích thêm không có trong thẻ "${x}"`);
    const H1 = hours(t), N1 = nums(t);
    for (const k in f.ref || {}) { der++; const [rt, id, key, who] = f.ref[k], r = all1.find(x => x.t === rt && x.id === id && (!who || x.who === who)); if (!r || r[key] !== f[k]) fail(`${c.id} (${f.t}): giờ ${k} không khớp với thẻ ${id}`); }
    if (f.t === 'shift') for (const x of [f.q, ...f.q2]) if (!D.people.find(p => p.id === f.who).n.split(' ').slice(1).some(w => x.includes(w))) fail(`bảng ca: dòng "${x}" không có tên ${f.who}`);
    for (const [k, v] of Object.entries(f)) { if (typeof v !== 'number' || ['straight', 'full'].includes(k)) continue; if ((f.suy || []).includes(k)) { der++; continue; } if (f.ref && f.ref[k]) continue; n++;
      const ok = ['a', 'b', 'at'].includes(k) ? H1.some(([x, slack]) => { const d = ((x - v) % 720 + 720) % 720; return d <= slack; }) : N1.has(v);
      if (!ok) fail(`${c.id} (${f.t}): ${k} = ${['a', 'b', 'at'].includes(k) ? clock(v) : v} không đọc được trong câu trích "${t}"`); }
    if (f.m) { const rows = c.h.split('<li>').slice(1).map(plain2), nm = { nhatren: 'nhà trên', sanphoi: 'sân phơi', phonggiay: 'phòng giấy', buongkhuon: 'buồng khuôn', lo: 'miệng lò', khocui: 'nhà kho củi', hotro: 'hố tro', ngo: 'nhà bà Mười' };
      if (rows.length !== Object.keys(f.m).length) fail(`${c.id}: bảng có ${rows.length} dòng, dữ kiện có ${Object.keys(f.m).length}`);
      for (const k in f.m) { n++; const [u, v] = k.split('>'); if (!rows.some(r => r.startsWith(`${f.m[k]} ${nm[u]} và ${nm[v]}`))) fail(`${c.id}: đoạn ${k} = ${f.m[k]} phút không có trong bảng`); } } }
  const g = (t, k) => all1.find(f => f.t === t)[k], sums = [[g('woodCount', 'start') - g('logClaim', 'total'), g('woodCount', 'should'), 'củi phải còn'], [g('woodCount', 'left') - g('woodCount', 'should'), g('bundleSum', 'spare'), 'củi dư'], [g('bundleSum', 'forged') - g('bundleSum', 'burnt'), g('bundleSum', 'spare'), 'ba dòng ghi bù trừ hai bó đốt dồn'], [g('logForged', 'n') * g('stokeRate', 'bundles'), g('bundleSum', 'forged'), 'ba đợt, mỗi đợt hai bó'], [g('coil', 'mins'), g('coil', 'turn') * 1.5, 'nhang một vòng rưỡi'], [g('logForged', 'b') - g('logForged', 'a'), (g('logForged', 'n') - 1) * g('stokeRate', 'every'), 'ba dòng sổ cách nhau hai mươi phút'], [g('gratePrint', 'gap'), g('grateAt', 'gap'), 'khe nắp rãnh'], [g('crate', 'width'), g('pulled', 'width'), 'nẹp thùng và vệt bầm'], [g('cut', 'a'), g('cutEnd', 'a'), 'giờ cúp điện trong sổ và ở trạm'], [g('woodCount', 'burnt'), g('logClaim', 'total'), 'số bó đã đốt trong hai thẻ'], [g('cashIn', 'each') * 3, g('cashIn', 'total'), 'ba lần trả nợ'], [g('receipt', 'paid') + g('receipt', 'rest'), g('debt', 'sum'), 'giá sáu món và món nợ'], [g('debt', 'sum') - g('cashIn', 'total') <= g('receipt', 'rest'), true, 'tiền còn lại đủ trả hết nợ'], [g('handPrint', 'size'), all1.find(f => f.t === 'hand' && f.who === D.accuse.ok.who).size, 'dấu tay trên xô'], [g('sandalPrint', 'size'), all1.find(f => f.t === 'ownsSandal' && f.who === D.accuse.ok.who).size, 'cỡ dép']];
  for (const [x, y, what] of sums) if (x !== y) fail(`phép tính không khớp: ${what} (${x} khác ${y})`);
  console.log(`1b. ${n} con số trong dữ kiện đọc được ngay trong câu trích; ${der} số suy ra; ${sums.length} phép tính khớp`);
}

// ---- 2. a hypothesis: who struck, which minute, where, with what
const PEOPLE = [...D.people.map(p => p.id), 'nguoila', 'khongai'];
const PLACES = D.accuse.places.map(p => p[0]), MEANS = D.accuse.means.map(m => m[0]);
const A0 = mins('23:30'), A1 = mins('03:00');
// walking times: the measured table, both directions, shortest way round
const ways = m => { const D2 = {}, at = new Set(); for (const k in m) { const [u, v] = k.split('>'); at.add(u); at.add(v); (D2[u] = D2[u] || {})[v] = m[k]; (D2[v] = D2[v] || {})[u] = m[k]; }
  return (a, b) => { if (a === b) return 0; if (a === 'phongbay' || a === 'phonggiay') a = 'nhatren'; const q = { [a]: 0 }, todo = [a]; while (todo.length) { const x = todo.shift(); for (const v in D2[x] || {}) if (q[v] === undefined || q[v] > q[x] + D2[x][v]) { q[v] = q[x] + D2[x][v]; todo.push(v); } } return q[b]; }; };
// One assumption is made and only one: whoever tidied up is whoever struck. Two people working together are tried further down.
function rules(have) {
  const F = []; for (const id of have) for (const f of card[id].f || []) F.push({ ...f, id, by: card[id].who });
  const get = t => F.filter(f => f.t === t), one = t => get(t)[0], R = [];
  const travel = one('travel'), way = travel && ways(travel.m), dist = (a, b) => { if (!way) return 0; const d = way(a, b); return d === undefined ? 20 : d; };
  const work = one('deedTime'), deed = work ? work.deed : 0;

  // when
  const dead = one('deathBetween'); if (dead) R.push(['khung giờ chết của bác sĩ', h => h.t >= dead.a && h.t <= dead.b]);
  // seen alive, then he walked there, then he took four moulds out and packed them
  const alive = one('victimAlive'), packed = one('moldsMissing') && one('crate') && one('packMoulds');
  if (alive) R.push([`nạn nhân còn sống lúc ${clock(alive.at)}${packed ? ', rồi còn xếp khuôn vào thùng' : ''}`, h => h.t >= alive.at + dist(alive.from, h.place) + (packed ? one('packMoulds').mins : 0)]);
  // the plaster set on his back where he fell, so he lay still before the barrow crossed the yard
  const moved = one('sawBarrow'), sets = one('plasterSets'), onBody = get('plasterNew').some(f => f.on === 'thi thể');
  if (moved && sets && onBody) R.push(['thạch cao kịp cứng trên lưng trước khi xác đi qua sân', h => h.t <= moved.at - sets.mins]);

  // where
  const blood = one('bloodAt'); if (blood) R.push(['máu khô trong khe mép bể', h => h.place === blood.place]);
  for (const nb of get('noBloodAt')) R.push([`không một giọt máu ở ${nb.place}`, h => h.place !== nb.place]);
  const gp = one('gratePrint'), ga = get('grateAt'); if (gp && ga.length && onBody) R.push(['hàng vạch nắp rãnh in trên thạch cao ở lưng', h => ga.some(g => g.gap === gp.gap && g.place === h.place)]);

  // who
  const outside = h => h.who === 'nguoila' || h.who === 'khongai';
  if (one('noStranger') && one('noBoat')) R.push(['con chó, bà Mười và anh lái ghe: không người lạ vào xưởng', h => h.who !== 'nguoila']);
  if (one('barrowTrack') || one('rackPulled')) R.push(['có người chở xác và kéo đổ giàn phơi', h => h.who !== 'khongai']);
  // chain 1, the sole: pressed into the wet film in the night, by the only pair that fits, and its owner had it on his feet
  const sp = one('sandalPrint'), owns = get('ownsSandal'), fit = sp ? owns.filter(o => o.size === sp.size && o.patch === sp.patch) : [];
  if (sp && one('allSandals') && one('floorWashed') && (one('filmDry') || one('barefootMorning')) && fit.length === 1 && get('woreSandals').some(w => w.who === fit[0].who))
    R.push([`dấu dép cỡ ${sp.size} vá ${sp.patch}, chủ đôi dép đang mang nó đêm đó`, h => outside(h) || h.who === fit[0].who]);
  // chain 2, the hand on the bucket, over the spilt plaster
  const hp = one('handPrint'), hands = get('hand');
  if (hp && one('bucketTipped') && hands.length === D.people.length) R.push([`dấu bàn tay ${hp.size} cm đủ năm ngón trên xô`, h => outside(h) || hands.some(x => x.who === h.who && Math.abs(x.size - hp.size) < .3 && x.full === hp.full)]);
  // chain 3, the key: the cupboard was locked after the spill, and his own key was sealed in his pocket by then
  const keys = one('keys'); if (keys && one('cabinetLocked') && one('mouldsReturnedAfterSpill') && one('pocketSealed') && one('keyClean')) R.push(['chìa thứ hai khóa tủ sau khi xô đổ', h => h.who === 'khongai' || (keys.who.includes(h.who) && h.who !== 'bay')]);

  // with what
  const we = one('weaponEdge'), wo = one('woundEdge');
  if (we && wo && blood && we.straight === wo.straight && we.len >= wo.len && wo.grit) R.push(['vết lõm thẳng cạnh có xi măng, khớp mép bể có tóc và máu', h => h.m === 'mepbe']);
  if (one('boardsClean')) R.push(['ván giàn phơi không dính máu hay tóc', h => h.m !== 'van']);
  if (wo && wo.grit) R.push([`trong vết thương có ${wo.grit}`, h => h.m !== 'cay']);

  // alibis: only a place somebody else, or a thing, vouches for. The deed takes deed minutes on the spot
  const pres = get('present').filter(p => p.by !== p.who).concat(one('hammockWet') ? get('asleep') : []);
  const coil = one('coil'), cut = one('cut') || one('cutEnd'); if (coil && cut) pres.push({ who: 'lua', at: 'nhatren', a: cut.a, b: cut.a + coil.mins });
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
const SOLE = ['sandalPrint'], HAND = ['handPrint'], KEY = ['keys'], ALIBI = ['present', 'asleep', 'coil'];
const only = (name, off) => { const who = trial(name, off); if (who.length !== 1 || who[0] !== D.accuse.ok.who) fail('mạch này đứng một mình thì không đủ: ' + name); };
only('chỉ dấu dép (bỏ dấu tay, chìa, ngoại phạm)', [...HAND, ...KEY, ...ALIBI]);
only('chỉ dấu tay (bỏ dấu dép, chìa, ngoại phạm)', [...SOLE, ...KEY, ...ALIBI]);
only('chỉ cái chìa (bỏ dấu dép, dấu tay, ngoại phạm)', [...SOLE, ...HAND, ...ALIBI]);
only('không dùng ngoại phạm', ALIBI);
only('không dùng dấu dép', SOLE);
const PATHS = {
  'chỉ ngoại phạm (bỏ cả ba mạch dấu dép, dấu tay, chìa)': [...SOLE, ...HAND, ...KEY],
  'không dùng hàng vạch nắp rãnh': ['gratePrint', 'grateAt'],
  'không dùng vết máu ở mép bể': ['bloodAt'],
  'không dùng lời chị Thắm thấy xe rùa': ['sawBarrow'],
};
for (const k in PATHS) { const who = trial(k, PATHS[k]); if (!who.includes(D.accuse.ok.who)) fail('mạch hỏng: ' + k); }
{ // two people working together: 18 minutes on the spot instead of 25
  const c = D.cards.find(x => (x.f || []).some(f => f.t === 'deedTime')), tr = card[c.id].f.find(f => f.t === 'deedTime');
  if (!plain(c.h).includes(tr.pair + ' phút')) fail('không có số phút cho hai người trong thẻ');
  const was = tr.deed; tr.deed = tr.pair; const s = sum(solve(every)); tr.deed = was;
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
for (const q of D.questions) { [...q.need.flat(), ...okC(q.extra), ...q.g].forEach(x => chk(x, q.id)); if (q.after) chk(q.after, q.id); const o = q.ans.opts, L = o === 'people' ? D.people.map(p => p.id) : (o || []).map(x => x[0]); if (Object.keys(q.wrongs || {}).some(k => !L.includes(k) || q.ans.ok.includes(k))) refs.push(q.id + ':wrongs'); if (o) for (const k of L) if (!q.ans.ok.includes(k) && !(q.wrongs && q.wrongs[k]) && !q.wrongAns) refs.push(q.id + ':thiếu lời cho ' + k); if (!o && !(q.early && q.late)) refs.push(q.id + ':early/late'); if (q.miss.length !== q.need.length) refs.push(q.id + ':miss'); }
for (const a of D.alibis) { [...a.need.flat(), ...okC(a.extra)].forEach(x => chk(x, a.who)); if (a.claim2) chk(a.claim2[0], a.who); if (a.miss.length !== a.need.length || !a.wrong) refs.push(a.who + ':miss'); }
for (const p of D.people) { for (const t of p.topics) [...okC(t.gives), ...[].concat(t.needs || []).filter(x => !/^ch\d/.test(x))].forEach(x => chk(x, p.id)); for (const b of p.breaks) { [b.on, ...b.with, ...okC(b.gives), ...Object.keys(b.near || {}), ...Object.keys(b.as || {})].forEach(x => chk(x, p.id)); if (Object.keys(b.as || {}).some(x => !b.with.includes(x))) refs.push(p.id + ':as'); if ([...Object.keys(b.near || {}), ...((p.holds || {})[b.on] || [])].some(x => b.with.includes(x))) refs.push(p.id + ':near/holds trùng with ' + b.on); } Object.keys(p.show || {}).forEach(x => chk(x, p.id + '.show')); for (const st in p.holds || {}) { if (card[st].who !== p.id) refs.push(p.id + ':holds ' + st); p.holds[st].forEach(x => chk(x, p.id + '.holds')); } if (!p.x) refs.push(p.id + ':x'); }
for (const h of D.hints) if (!['alibi', 'end'].includes(h.until)) chk(h.until, 'gợi ý');
for (const s of D.scenes) for (const p of s.spots) [...okC(p.g), ...(p.more || []).flatMap(m => m.g)].forEach(x => chk(x, s.id));
for (const s of D.accuse.final.steps) [...s.ok, ...Object.keys(s.nos || {}), ...Object.keys(s.opens || {})].forEach(x => chk(x, s.id));
for (const k in D.accuse.cards) [...D.accuse.cards[k].ok, ...Object.keys(D.accuse.cards[k].nos || {})].forEach(x => chk(x, 'phiếu.' + k));
for (const x of [D.board.needs, ...D.accuse.needs]) if (!D.questions.find(q => q.id === x)) refs.push('khóa:' + x);
for (const s of D.scenes) if (s.alt) { chk(s.alt.needs, s.id); if (!D.art[s.i2]) refs.push(s.id + ':i2'); }
for (const s of D.accuse.final.steps) if (!s.done || Object.keys(s.opens || {}).some(x => !s.ok.includes(x)) || Object.keys(s.nos || {}).some(x => s.ok.includes(x))) refs.push(s.id + ':opens/nos/done');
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
  const facts5 = D.cards.flatMap(c => c.f || []), way = ways(facts5.find(f => f.t === 'travel').m), deed5 = facts5.find(f => f.t === 'deedTime').deed; let legs = 0;
  for (const w in D.truth.at) { const L = D.truth.at[w]; for (let i = 1; i < L.length; i++) { const from = L[i - 1][1], to = L[i][1]; if (from === to) continue; legs++; const slow = way(from, to); if (slow === undefined) fail(`không có đường ${w} ${from}>${to}`); else if (mins(L[i][0]) - mins(L[i - 1][0]) < slow) fail(`đi quá nhanh ${w} ${from}>${to} (${L[i][0]}, cần ${slow} phút)`); } }
  if (!full.some(h => h.t === D.truth.attack)) fail('giờ thật không nằm trong tập lời giải');
  const back = mins(D.truth.at.chuong.find(x => mins(x[0]) > D.truth.attack && x[1] === 'lo')[0]) - D.truth.attack;
  if (back < deed5) fail(`chỉ có ${back} phút để dọn, cần ${deed5}`);
  console.log(`5. Dòng thời gian thật khớp ${n} mốc có mặt và ${legs} chặng đi lại; thủ phạm có ${back} phút để dọn (cần ${deed5})`);
}

// ---- 6. the motive: every link must be on a card the player can hold, and all of them before the accusation
{ const chain = [
  ['cái tô trong sách ảnh có một đường gân nổi', 'catalogueScar'],
  ['khuôn số 9 được vá, chỗ vá lõm xuống nên món đồ nổi gân', 'moldScar'],
  ['tô mới ra lò mang đúng đường gân ấy', 'scarOnBowl'],
  ['hũ ngâm cho đồ mới ra vẻ đồ cũ', 'ageingJar'],
  ['sổ khuôn: ai mượn khuôn số 9', 'moldUser'],
  ['biên nhận sáu món gốm giao cho người buôn', 'receipt'],
  ['tiền nợ được nộp bằng tiền mặt', 'cashIn'],
  ['nạn nhân đã lần ra và không tin nữa', 'victimKnew'],
  ['lá thư viết dở', 'victimWriting'],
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
  D.people.flatMap(p => [p.hello, ...p.topics.map(t => t.q + ' ' + t.a), ...p.breaks.map(b => b.a)]),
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
// ---- 9. the duty roster against what people say about themselves
{ const F = D.cards.flatMap(c => (c.f || []).map(f => ({ ...f, id: c.id, by: c.who }))), shifts = F.filter(f => f.t === 'shift'); let n = 0;
  const on = (w, m) => shifts.some(s => s.who === w && m >= s.a && m < s.b);
  for (let m = mins('19:00'); m < mins('07:00'); m += 20) { const k = D.people.filter(p => on(p.id, m)).length; if (k !== 2) fail(`bảng ca lúc ${clock(m)} có ${k} người`); }
  for (const f of F.filter(f => f.t === 'offDutyAt')) { n++; if (on(f.who, f.at)) fail(`${f.id}: ${f.who} nói đang nghỉ lúc ${clock(f.at)} mà bảng ca ghi đang trực`); }
  for (const f of F.filter(f => (f.t === 'claim' || f.t === 'logClaim') && (f.at === 'lo' || f.t === 'logClaim'))) { n++; for (let m = f.a; m < f.b; m += 10) if (!on(f.who, m)) { fail(`${f.id}: ${f.who} khai ở lò lúc ${clock(m)} mà bảng ca không có tên`); break; } }
  const found = F.find(f => f.t === 'offDutyAt' && f.who === 'tham'), run = F.find(f => f.t === 'barefootMorning');
  if (!found || !run || on(run.who, found.at)) fail('người chạy chân đất sáng ấy lại đang trong ca'); else n++;
  // in the true timeline whoever is on duty is at the kiln, except the two the story is about
  const at = (w, m) => { let p = null; for (const [t, pl] of D.truth.at[w]) if (mins(t) <= m) p = pl; return p; };
  for (const s of shifts) for (let m = Math.max(s.a, mins('00:30')) + 6; m < s.b; m += 10) { if (s.who === D.accuse.ok.who || (s.who === 'nghia' && m < mins('03:00'))) continue; if (at(s.who, m) !== 'lo') { fail(`dòng thời gian: ${s.who} đang ca lúc ${clock(m)} mà ở ${at(s.who, m)}`); break; } }
  console.log(`9. Bảng ca: mỗi giờ đúng hai người, khớp với ${n} lời khai về việc đang trực hay đang nghỉ`);
}

// ---- 10. one time per event: the recap against the cards, and every clock time printed anywhere against the known list
{ const F = D.cards.flatMap(c => c.f || []), g = (t, w) => F.find(f => f.t === t && (!w || f.who === w)); let n = 0;
  const EV = [['mưa bắt đầu', /Mưa rào đổ/, g('rain').a], ['mưa tạnh', /Mưa tạnh/, g('rain').b], ['mất điện', /mất điện/, g('cutEnd').a], ['có điện lại', /Có điện lại/, g('cutEnd').b],
    ['nạn nhân ra miệng lò', /Ông Bảy đi theo hiên/, g('victimAlive').at], ['Nghĩa vào võng', /chui vào võng/, g('asleep').a], ['lúc ngã', /ngã ngửa/, D.truth.attack], ['tìm thấy xác', /thấy bàn chân ông Bảy/, g('offDutyAt', 'tham').at],
    ['ghi bù sổ', /ghi bù ba dòng/, mins('02:05')], ['lên ca ba giờ', /Chú Tám và bà Sáu lên ca/, mins('03:00')], ['xe rùa qua sân', /thấy một người mặc áo mưa/, g('sawBarrow').at, 2], ['kéo giàn', /nghe cái rầm/, null], ['giấu mảnh khuôn', /vùi bao mảnh khuôn/, null], ['cất thùng gỗ', /thùng gỗ và cây đèn pin sang/, null], ['Tám ở nhà bà Mười', /ngồi hút thuốc với bà Mười/, mins('01:20')]];
  for (const [what, re, t, slack] of EV) { n++; const L = D.truth.steps.filter(s => re.test(s[1])); if (L.length !== 1) fail(`bản dựng lại kể "${what}" ${L.length} lần`); else if (t !== null && Math.abs(mins(L[0][0]) - t) > (slack || 0)) fail(`"${what}": bản dựng lại ${L[0][0]}, trong thẻ ${clock(t)}`); }
  for (let i = 1; i < D.truth.steps.length; i++) if (mins(D.truth.steps[i][0]) <= mins(D.truth.steps[i - 1][0])) fail('bản dựng lại không theo thứ tự giờ: ' + D.truth.steps[i][0]);
  const OK = new Set('00:20 00:30 00:38 00:40 01:00 01:05 01:10 01:12 01:15 01:20 01:25 01:30 01:35 01:40 01:50 01:55 02:00 02:05 02:10 02:20 02:30 02:40 02:50 03:00 03:20 05:35 06:10 07:20 16:40 23:00 23:20 23:40 00:00'.split(' ').map(x => mins(x)));
  const texts = JSON.stringify({ ...D, art: 0, truth: 0, scenes: D.scenes.map(s => ({ ...s, i: 0 })) }).replace(/"q":"[^"]*"/g, ''); const odd = new Set(); let seen = 0;
  for (const m of texts.matchAll(/\b([0-2]?\d)(?: giờ (\d\d)(?! phút)|:([0-5]\d))\b/g)) { seen++; let t = mins(m[1] + ':' + (m[2] || m[3])); if (![t, t + 720, t - 720].some(x => OK.has(x))) odd.add(m[0]); }
  if (odd.size) fail('giờ lạ, không có trong dòng thời gian: ' + [...odd].join(', '));
  console.log(`10. ${n} sự kiện, mỗi sự kiện một giờ duy nhất trong bản dựng lại; ${seen} mốc giờ in ra đều nằm trong dòng thời gian`);
}

// ---- 11. nobody may talk about a thing the player has not found yet
{ const NAMES = [[/dấu dép/i, ['dauchanho']], [/cái võng|võng/i, ['vongnghia']], [/bốn cái hũ|mấy cái hũ|hũ thứ/i, ['hungam', 'sotaybay']], [/mảnh khuôn|mảnh vỡ/i, ['manhkhuon']], [/thùng gỗ|đèn pin/i, ['ketgo', 'nghia2']], [/côn số|côn chưa|cái côn/i, ['con7', 'solo', 'tam2']],
    [/xe rùa/i, ['xerua', 'vetbanh']], [/trang 44|sách ảnh/i, ['sachanh', 'sotaybay', 'ky2', 'ky4', 'thubaotang']], [/dư (có )?bốn|củi dư/i, ['demcui']], [/dấu (bàn )?tay/i, ['thungho']], [/biên nhận/i, ['biennhan', 'sau6']], [/biên lai/i, ['bienlai']], [/lá thư|tờ thư/i, ['thubaotang', 'sachanh']], [/ba dòng/i, ['netchu', 'solo', 's7']],
    [/ngăn số 9|ngăn 9/i, ['tukhuon']], [/khuôn số (9|chín)/i, ['tukhuon', 'sokhuon', 'tham2', 'sotaybay', 'manhkhuon', 'thubaotang']], [/miếng vá/i, ['dauchanho', 'depchuong']], [/xô thạch cao|cái xô/i, ['thungho', 'chuong2']], [/bàn tay dài|dấu tay/i, ['thungho']], [/hai cái buồng/i, ['lua4']], [/hố tro|tro ướt/i, ['manhkhuon', 'depchuong', 'duongdi']], [/phong bì/i, ['lua1']], [/áo mưa/i, ['aomua', 'tham4']], [/hai cái chìa|cái chìa/i, ['chiabay', 'sau3', 'tukhuon']], [/rửa nền|xối nước/i, ['ranh', 'voinuoc', 'dauchanho']]];
  const R11 = []; for (const p of D.people) {
    for (const t of p.topics) R11.push([`${p.id}.${t.id}`, t.q + ' ' + t.a + ' ' + (t.gives || []).map(id => plain(card[id].h)).join(' '), [].concat(t.needs || []), t.gives]);
    for (const b of p.breaks) { for (const w of b.with) R11.push([`${p.id}.${b.on}+${w}`, ((b.as && b.as[w]) || b.a) + ' ' + b.gives.filter(id => card[id].who).map(id => plain(card[id].h)).join(' '), [b.on, w], b.gives]); for (const w in b.near || {}) R11.push([`${p.id}.${b.on}~${w}`, b.near[w], [b.on, w]]); }
    for (const w in p.show || {}) R11.push([`${p.id}.show.${w}`, p.show[w], [w]]);
  }
  for (const s of D.scenes) s.spots.forEach((x, i) => { R11.push([`${s.id}.${i}`, x.l + ' ' + x.t, ['ch' + s.ch, ...[].concat(x.needs || [])], x.g]); (x.more || []).forEach((m, j) => R11.push([`${s.id}.${i}.${j}`, m.l, ['ch' + s.ch, ...[].concat(m.needs || [])], [...(x.g || []), ...m.g]])); });
  for (const s of D.accuse.final.steps) { const all12 = D.questions.map(q => '?' + q.id); R11.push([s.id + '.say', s.say + ' ' + s.ask, all12]); for (const w of s.ok) R11.push([`${s.id}+${w}`, (s.opens || {})[w] || '', [...all12, w]]); R11.push([s.id + '.win', s.win, all12, s.ok.length === 1 ? s.ok : []]); for (const w in s.nos || {}) R11.push([`${s.id}~${w}`, s.nos[w], [...all12, w]]); }
  for (const w in D.accuse.whoNo) R11.push(['buộc tội.' + w, D.accuse.whoNo[w], [...D.questions.map(q => '?' + q.id), ...D.alibis.flatMap(a => a.need.map(n => n)).filter(n => n.length === 1).map(n => n[0])]]);
  for (const p of D.people) R11.push([p.id + '.chào', p.hello + ' ' + p.bio + ' ' + p.no.join(' '), []]);
  for (const s of D.scenes) R11.push([s.id + '.vào', s.intro, ['ch' + s.ch]]);
  for (const q of D.questions) { const base = ['ch' + q.ch, ...(q.after ? ['?' + q.after] : [])]; R11.push([q.id + ' (đề bài)', q.n + ' ' + q.p, base]); q.miss.forEach((t, i) => R11.push([`${q.id} (lời nhắc ${i + 1})`, t, [...base, ...q.need.slice(0, i).filter(g => g.length === 1).map(g => g[0])]])); for (const t of [q.wrongAns, q.early, q.late, ...Object.values(q.wrongs || {})]) if (t) R11.push([q.id + ' (trả lời sai)', t, base]); }
  for (const a of D.alibis) { const base = ['?' + D.board.needs]; R11.push([a.who + ' (bảng giờ)', [a.first, ...a.miss].join(' '), base]); R11.push([a.who + ' (bảng giờ, sai)', a.wrong, [...base, ...a.need.filter(g => g.length === 1).map(g => g[0])], a.need.flat()]); }
  const memo = {}, bans = ids => memo[ids.join()] || (memo[ids.join()] = closure(new Set(ids))); let n = 0, early = 0;
  const steps = D.accuse.final.steps, told = re => { const i = steps.findIndex(s => re.test(s.win)); return i < 0 ? 99 : i; };
  for (const [where, text, needs, gives] of R11) for (const [re, ids] of NAMES) { if (!re.test(text)) continue; n++;
    // standing at the ash pit is knowing the ash pit; and what the detective has said in the showdown is said
    if (where === 'q9 (đề bài)') continue; // the title of chapter 4 is that book, and this question sends the player to find it
    if (/^hotro\./.test(where) && ids.includes('manhkhuon')) continue;
    const at = steps.findIndex(s => where.startsWith(s.id + '.') || where.startsWith(s.id + '+') || where.startsWith(s.id + '~')); if (at > told(re)) continue;
    if (ids.some(i => needs.includes(i) || (gives || []).includes(i))) continue;
    const c = bans(ids), open = needs.every(x => x[0] === '?' ? c.q.has(x.slice(1)) : /^ch\d$/.test(x) ? c.ch >= +x[2] : c.got.has(x));
    if (open) { early++; fail(`${where} nhắc tới "${text.match(re)[0]}" khi người chơi có thể chưa tìm thấy (${ids.join(' / ')})`); } }
  console.log(`11. ${R11.length} câu đáp, ${n} lần nhắc tên một vật: ${early ? early + ' lần nhắc sớm' : 'lần nào người chơi cũng đã biết vật đó'}`);
}

// ---- 12. a wrong answer must not hear the right one
{ let n = 0; const RIGHT = { q1: /xe rùa|chở|đặt ông|kéo đổ/i, q2: /xe rùa|bánh xe|chở/i, q3: /buồng khuôn|nắp rãnh|rãnh|bể lọc/i, q4: /tủ khuôn|lấy .{0,12}khuôn|thùng gỗ|khuôn ra/i, q5: /Chương/, q6: /Chương/, q7: /Chương/, q8: /1 giờ (1[2-9]|2\d|30)|Chương|anh ta/, q9: /khuôn|hố tro|xưởng (mình|này|Hữu)/i, q10: /Chương|H\.C/ };
  const hear = (where, t, re) => { n++; if (t && re.test(t)) fail(`${where} nói lộ: "${t.match(re)[0]}"`); };
  for (const q of D.questions) { for (const t of [q.wrongAns, q.early, q.late, ...Object.values(q.wrongs || {})]) hear(q.id, t, RIGHT[q.id]); for (const t of [q.p, ...q.miss]) hear(q.id + ' (đề bài, lời nhắc)', t, q.ans.opts === 'people' ? /Chương/ : /$^/); }
  const A = D.accuse, P12 = /buồng khuôn|bể lọc|mép bể|nắp rãnh/i;
  for (const k in A.whoNo) hear('buộc tội ' + k, A.whoNo[k], /Chương|anh Hai/); for (const t of [A.before, A.mid, A.after]) hear('buộc tội, giờ', t, /Chương|anh ta|1 giờ (1[2-9]|2\d|30)/); hear('buộc tội, nơi', A.place, P12); hear('buộc tội, vật', A.meansNo, /bể|nẹp|mép/i);
  for (const k in A.cards) for (const t of [A.cards[k].no, ...Object.values(A.cards[k].nos || {})]) hear('buộc tội, ' + k, t, /Chương|anh ta|bể lọc|nắp rãnh|khuôn số 9|sách/i);
  // showdown: a reply to a wrong exhibit must not name a right one, unless the argument already did
  const nm = c => ({ aobay: /cái áo|chiếc áo/i, baothachcao: /bao mới|hai bao/i, dauchanho: /dấu dép/i, sau4: /chân đất/i, demcui: /đếm củi|đống củi/i, solodem1: /đêm đầu/i, xerua: /khe xe|rửa xe/i, tukhuon: /tủ khuôn/i, ketgo: /thùng gỗ/i, sachanh: /sách ảnh|trang 44/i, sotaybay: /cuốn sổ của/i, manhkhuon: /mảnh khuôn/i, thubaotang: /lá thư|viết thư/i, taybay: /vệt bầm|cẳng tay/i }[c]);
  for (const s of A.final.steps) for (const t of [s.no, ...Object.entries(s.nos || {})].flat()) if (typeof t === 'string' && !card[t]) for (const c of s.ok) { const re = nm(c); if (re && !re.test(s.say + s.ask)) hear('đối chất ' + s.id, t, re); }
  console.log(`12. ${n} lời đáp cho câu trả lời sai: không lời nào nói ra đáp án`);
}

// ---- 13. a picture may not show a locked thing open
{ let n = 0; for (const s of D.scenes) { const shut = D.art[s.i], open = s.i2 && D.art[s.i2]; if (s.alt) { n++; if (!/data-tt="dong"/.test(shut) || /data-tt="mo"/.test(shut)) fail(`${s.id}: tranh ban đầu phải vẽ cánh tủ đóng`); if (!/data-tt="mo"/.test(open) || /data-tt="dong"/.test(open)) fail(`${s.id}: tranh sau khi mở phải vẽ cánh tủ mở`); } else if (/data-tt="mo"/.test(shut)) fail(`${s.id}: tranh vẽ một thứ đang mở mà không có tranh lúc đóng`); }
  const lock = D.scenes.find(s => s.alt), sp = lock.spots.find(x => (x.more || []).some(m => m.g.includes(lock.alt.needs))); if (!sp || !sp.more.find(m => m.g.includes(lock.alt.needs)).needs) fail('thứ đang khóa phải cần chìa mới mở được');
  console.log(`13. ${n} cảnh có thứ khóa: tranh đóng trước khi mở, mở sau khi có chìa`);
}

// ---- 14. when a card really contradicts a statement, the game may not say it does not
{ const has = (c, t, w) => (c.f || []).some(f => f.t === t && (!w || f.who === w)), CLASH = {
    lo: c => ['expertGap', 'coneGap', 'woodCount', 'bundleSum', 'logForged'].some(t => has(c, t)) || has(c, 'sandalPrint') || has(c, 'ownsSandal', 'chuong') || has(c, 'coneLate') || ['s6', 's7', 's8', 'cobantay'].includes(c.id) || has(c, 'asleep') && c.id !== 'nghia2',
    'khong-buongkhuon': c => has(c, 'sandalPrint') || has(c, 'ownsSandal', 'chuong') || has(c, 'sackSealed') || has(c, 'castingLeft') || has(c, 'twoSacks') || has(c, 'handPrint') || ['s6', 's8', 'cobantay'].includes(c.id),
    'chuyen-men': c => has(c, 'overheard') || has(c, 'victimKnew') || has(c, 'victimWriting'), 'tien-hang-dat': c => has(c, 'receipt') || ['sosach', 'ky4', 's10'].includes(c.id),
    'mold9-bo': c => has(c, 'mouldStillUsed') || has(c, 'moldScar') || has(c, 'scarOnBowl') || has(c, 'catalogueScar') || has(c, 'victimKnew') || has(c, 'overheard') || c.id === 's9', 'to-ban-cho': c => has(c, 'ageingJar') || has(c, 'receipt') || has(c, 'catalogueScar') || has(c, 'victimKnew') || has(c, 'victimWriting') || ['s9', 's10', 'ky4'].includes(c.id), 'vay-ban': c => has(c, 'receipt'),
    'buongkhuon-sang': c => has(c, 'barefootMorning') || has(c, 'filmDry'), ngo: c => has(c, 'present', 'tam'), sanphoi: c => has(c, 'barrowTrack') || has(c, 'barrowWashed'),
    'chi-hang-cho': c => ['catalogueScar', 'scarOnBowl', 'victimKnew', 'victimWriting', 'receipt'].some(t => has(c, t)) && c.id !== 'biennhan' || c.id === 'sau6', 'mua-rach-gia': c => ['scarOnBowl', 'moldScar', 'victimKnew', 'victimWriting'].some(t => has(c, t)) || c.id === 'sau6' };
  let n = 0, stm = 0; for (const c of D.cards) for (const f of c.f || []) if (f.t === 'claim') { stm++; const p = D.people.find(x => x.id === c.who), b = p.breaks.find(x => x.on === c.id), known = new Set([...(b ? [...b.with, ...Object.keys(b.near || {})] : []), ...((p.holds || {})[c.id] || [])]); if (!CLASH[f.at]) { fail(`lời khai ${c.id}: chưa có luật cho "${f.at}"`); continue; }
    for (const e of D.cards) if (e.who !== c.who && CLASH[f.at](e)) { n++; if (!known.has(e.id)) fail(`${c.id} và ${e.id} đúng là mâu thuẫn, mà trò chơi sẽ nói là không dính gì`); } }
  console.log(`14. ${stm} lời khai sai, ${n} vật chứng thật sự mâu thuẫn: vật nào cũng có câu đáp riêng`);
}

// ---- 15. labels drawn inside the pictures: big enough, inside the frame, and gone from the thumbnails
{ let n = 0; const names = new Set(D.cards.filter(c => c.i).map(c => c.i)); for (const id of names) { const svg = D.art[id], inG = [...svg.matchAll(/<g class="nhan">(.*?)<\/g>/g)].map(m => m[1]).join('');
    for (const m of inG.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]*)</g)) { n++; const [, x, y, size, t] = m, w = t.length * +size * .5; if (+size < 20) fail(`${id}: chữ "${t}" cỡ ${size}, nhỏ quá`); if (+x < 4 || +x + w > 478 || +y < 16 || +y > 316) fail(`${id}: chữ "${t}" tràn khung (${Math.round(+x + w)})`); }
    for (const m of svg.replace(/<g class="nhan">.*?<\/g>/g, '').matchAll(/<text[^>]*>([^<]*)</g)) if (m[1].length > 10) fail(`${id}: chữ "${m[1]}" nằm ngoài lớp nhãn`); }
  console.log(`15. ${n} nhãn trong tranh vật chứng: đủ lớn, nằm gọn trong khung`);
}

// ---- 16. words that confused the test reader stay out
{ const txt = JSON.stringify({ ...D, art: 0 }).replace(/"q":"[^"]*"/g, ''); const BANNED = [/két gỗ|cái két/i, /\bvằn/i, /màng hồ|thùng hồ|hồ thạch cao/i, /khống/i, /đứng vững|sụp đổ/i, /chống đỡ/i, /đường tiền/i, /vô can cần/i, /xin thuốc/i, /cái hộp/i, /bảo tàng/i, /tiếp củi/i, /cái khuôn dấu/i, /—|–|·|→/, /nhiều phần là/i, /lập luận hỏng/i, /soi ra|lần ra /i];
  for (const re of BANNED) { const m = txt.match(re); if (m) fail(`từ nên tránh "${m[0]}": …${txt.slice(Math.max(0, m.index - 50), m.index + 50)}…`); }
  console.log(`16. Không còn ${BANNED.length} kiểu chữ từng làm người đọc thử vấp`);
}
// ---- 17. the confrontation itself, run on every statement and every card: the common answer must be one and the same
{ const src = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8'), body = (src.match(/function confront\(\) \{[\s\S]*?\n\}/) || [''])[0];
  const play = new Function('person', 'card', 'arg', 'st', 'ev', 'S', 'noI', `let said, turn = 0; const pickCards = o => o.done([turn++ ? ev : st]), speak = o => { said = o; }, give = () => {}, save = () => {}; ${body}\nconfront(); return said;`);
  const person = Object.fromEntries(D.people.map(p => [p.id, p])); let n = 0, common = 0, lies = 0;
  for (const p of D.people) { const seen = new Set(); for (const c of D.cards.filter(x => x.who === p.id)) { const b = p.breaks.find(x => x.on === c.id), own = new Set([...(b ? [...b.with, ...Object.keys(b.near || {})] : []), ...((p.holds || {})[c.id] || [])]); if (b) lies++;
      for (const e of D.cards.filter(x => x.who !== p.id)) { n++; const r = play(person, card, p.id, c.id, e.id, { broke: {}, tries: 0 }, 0); if (!r) { fail(`đối chất ${c.id} với ${e.id}: không có lời đáp`); continue; }
        if (own.has(e.id)) continue; common++; seen.add(r.a + '|' + r.m + '|' + r.q.replace(card[e.id].n, '').replace(card[c.id].n, '')); } }
    if (seen.size > 1) fail(`${p.id}: vật không bẻ được lời khai mà có ${seen.size} kiểu đáp, người chơi đoán ra câu nào là dối`); }
  console.log(`17. Đối chất thử ${n} cặp lời khai và đầu mối (${lies} lời bẻ được): ${common} cặp không liên quan đều nghe cùng một câu`);
}

// ---- 18. sentences the proof hangs on, word for word; and things nobody may ever say
{ const has = (id, ...t) => t.forEach(x => { if (!plain(card[id].h).includes(x)) fail(`thẻ ${id} mất câu then chốt: "${x}"`); });
  has('chiabay', 'bịt kín miệng túi rồi đông cứng', 'không có dấu tay ai thọc qua', 'Trong túi khô ráo'); has('aobay', 'nằm ngửa ngay trên vũng thạch cao còn ướt'); has('sau4', 'Nó chạy chân đất', 'Đôi dép của nó nằm ngay thềm'); has('nghia4', 'Ảnh có một đôi đó thôi', 'chân mang đôi đó');
  has('dauchanho', 'hai bàn chân bị kéo lê đi'); has('depkhac', 'không ai dính thạch cao trắng', 'giặt rồi'); has('sokhuon', 'Khuôn 11, 14 và 16'); has('sotaybay', 'mấy cái khuôn nó hay mượn'); has('giayno', 'đã gồm cả tiền lời'); has('benso', 'không có chiếc nào khác cặp vô'); has('sau2', 'Lần nào cúp điện nó cũng vậy'); has('sau3', 'Sáng nay nó vẫn đeo'); has('tham4', 'hai giờ kém mười');
  const txt = plain(JSON.stringify({ ...D, art: 0 })); for (const re of [/đổ lên người ông/i, /đổ (lên|xuống) lưng/i, /túi (quần )?(bị |có )?(rách|thủng)/i, /mượn đôi dép/i, /lãi 3%/i, /bàn nước buồng khách/i, /quay lại (buồng khuôn )?đổ cho xong/i]) { const m = txt.match(re); if (m) fail(`câu trái với dòng thời gian: "${m[0]}"`); }
  console.log('18. Các câu then chốt còn nguyên văn, không có câu nào trái với dòng thời gian');
}

// ---- 19. pictures against the text: 24 pigeon-holes in 4 rows of 6, 48 bundles, sandals on the step
{ const { A } = require('./src/art'), left = D.cards.flatMap(c => c.f || []).find(f => f.t === 'woodCount').left;
  const grid = (svg, what) => { const at = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(\d{1,2})<\/text>/g)].map(m => [+m[3], +m[1], +m[2]]), rows = {}; for (const [n, , y] of at) { const k = Object.keys(rows).find(r => Math.abs(r - y) < 6) || y; (rows[k] = rows[k] || new Set()).add(n); } const full = [0, 1, 2, 3].filter(k => Object.values(rows).some(r => [1, 2, 3, 4, 5, 6].every(i => r.has(k * 6 + i)))); if (full.length !== 4) fail(`${what}: tủ khuôn phải có 4 hàng, mỗi hàng 6 ngăn (thấy ${full.length} hàng đủ số)`); };
  grid(A['v-tukhuon'], 'tranh vật chứng'); grid(A['c-buongkhuon-mo'], 'tranh cảnh');
  const seen = [A['v-demcui'].split('href="#bo"').length - 1, A['c-lo'].split('stroke="#8FA05A" stroke-width="3"').length - 1]; seen.forEach((n, i) => { if (n !== left) fail(`${i ? 'tranh lò' : 'tranh đống củi'} vẽ ${n} bó, thẻ ghi ${left}`); });
  console.log(`19. Tủ khuôn 6 x 4 ở cả hai tranh; đống củi vẽ đúng ${left} bó ở cả hai tranh`);
}

console.log(bad ? `\nKHÔNG ĐẠT: ${bad} lỗi` : '\nĐẠT'); process.exit(bad ? 1 : 0);
