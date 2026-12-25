// SPOILERS. The solver. Proves that the cards the player can find single out one answer, and checks every text against model.js.
// Run: node ho-so/giai.js            (LOIKHAI=/path/draft.js stands in while src/loikhai.js does not exist)
const fs = require('fs'), path = require('path'), src = f => path.join(__dirname, 'src', f);
const K = require('./src/model'), { M, clock, size, depth, at, names, need } = K;
let bad = 0, warn = 0; const V = process.argv.includes('-v');
const fail = s => { bad++; console.log('  LỖI   ' + s); }, note = s => { warn++; if (V) console.log('  xem   ' + s); }, ok = s => console.log('  đúng  ' + s), head = s => console.log('\n' + s);
const load = (f, d) => fs.existsSync(src(f)) ? require(src(f)) : (console.log(`(chưa có src/${f})`), d);
const say = process.env.LOIKHAI ? require(path.resolve(process.env.LOIKHAI)).cards : fs.existsSync(src('loikhai.js')) ? require(src('loikhai.js')).cards : [];
const cards = [...require('./src/cards').cards.filter(c => !say.some(s => s.id === c.id)), ...say], C = Object.fromEntries(cards.map(c => [c.id, c]));
const W = require('./src/world'), P = load('people.js', null), G = load('goiy.js', null), D = load('doichat.js', null);
const plain = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,:?!”])/g, '$1').trim();
const list = x => x == null ? [] : Array.isArray(x) ? x : [x];
const who6 = ['ngan', 'huy', 'dau', 'huong', 'dinh', 'quyen'];

// ---------------------------------------------------------------- 1. facts are really written on the cards
head('1. Mỗi dữ kiện đều có câu chữ thật trên thẻ');
{ let n = 0; for (const c of cards) for (const f of c.f || []) { n++; if (!f.q || !plain(c.h).toLowerCase().includes(plain(f.q).toLowerCase())) fail(`thẻ ${c.id}: không thấy câu “${f.q}”`); }
  const dup = cards.map(c => c.id).filter((x, i, a) => a.indexOf(x) !== i); if (dup.length) fail('trùng id ' + dup); ok(`${n} dữ kiện, ${cards.filter(c => c.k !== 'suy').length} đầu mối, ${cards.filter(c => c.k === 'suy').length} kết luận`); }
const fact = (have, t, p = () => true) => { for (const id of have) for (const f of (C[id] && C[id].f) || []) if (f.t === t && p(f)) return { ...f, card: id }; return null; };

// ---------------------------------------------------------------- 2. physics
head('2. Vật lý của cách gây án');
{ const w = K.wood, near = (a, b, e, s) => Math.abs(a - b) <= e ? ok(s + ` (${a.toFixed(3)} so với ${b})`) : fail(s + ` (${a.toFixed(3)} so với ${b})`);
  const fl = fact(cards.map(c => c.id), 'floats'), ti = fact(cards.map(c => c.id), 'tight'), dp = fact(cards.map(c => c.id), 'dip'), li = fact(cards.map(c => c.id), 'liftAt');
  near(w.kg, fl.kg, 5, 'khối lượng bục, kg'); near(w.vol * 1000, fl.litres, 5, 'thể tích gỗ, lít'); near(w.spare, fl.spare, 5, 'chở thêm được, kg'); near(w.pull, ti.kg, 3, 'lực căng mỗi dây ngắn, kg');
  near(K.dip(size.killer) * 100, dp.cm, .3, 'đầu bục chúi xuống khi có người 50 kg, cm'); if (K.dip(size.killer) >= w.free) fail('đầu bục ngập nước khi có người đứng'); else ok(`đầu bục vẫn cao hơn mặt nước ${((w.free - K.dip(size.killer)) * 100).toFixed(1)} cm`);
  if (K.dip(size.heavy) >= w.free) fail('người 75 kg làm ngập đầu bục'); if (w.draft * 100 > li.cm) fail('nước 20 cm chưa nhấc được bục');
  const lift = (() => { for (let t = M('17:30'); t < M('19:00'); t++) if (depth(t) >= w.draft) return t; })(), land = (() => { for (let t = M('04:00'); t < M('07:00'); t++) if (depth(t) < w.draft) return t; })();
  ok(`bục bắt đầu nổi lúc ${clock(lift)}, chạm nền lúc ${clock(land)}`); if (lift < M('17:50')) fail('bục nổi trước khi đổi dây xong'); if (land < M('05:00')) fail('Ngân không thể thấy bục lắc lúc 5 giờ');
  for (const t of ['22:10', '22:12', '22:25', '22:27']) { const drop = size.floorH - K.deckTop(M(t)); if (drop > size.step) fail(`lúc ${t} phải bước xuống ${drop.toFixed(2)} m`); }
  ok(`bước xuống ${(size.floorH - K.deckTop(M('22:11'))).toFixed(2)} m, rồi bước lên cũng chừng đó`); if (size.gap - size.L > .5) fail('khe hở quá rộng');
  if (size.longRope - size.knots < Math.hypot(K.deckTop(M('22:30')) - size.H, size.shift)) fail('dây dài không đủ dài ở đỉnh lũ'); else ok('dây 3 m trừ hai nút vẫn đủ dài lúc nước cao nhất');
  const L = fact(cards.map(c => c.id), 'ladder'); if (L.len >= size.gap || L.board >= size.gap) fail('thang hay ván đủ dài'); if (size.coil - size.coilLeft !== 4 * size.longRope) fail('cuộn dây không khớp'); if (size.L + 2 * 0 > size.gap) fail('bục dài hơn khoảng trống'); }

// ---------------------------------------------------------------- 3. master timeline obeys the walking times and the water
head('3. Dòng thời gian thật');
const placeAt = (p, t) => { let r = null; for (const [s, w] of at[p]) if (M(s) <= t) r = w; return r; };
{ let moves = 0; for (const p in at) for (let i = 1; i < at[p].length; i++) { const [a, x] = at[p][i - 1], [b, y] = at[p][i]; if (M(b) < M(a)) fail(`${p}: ${b} đứng sau ${a}`); if (x === y || x === 'NGOAI') continue; moves++;
    const bridge = p === 'quyen' && M(b) >= M('22:10') && M(b) <= M('22:27'), g = K.go(x, y, !bridge); if (M(b) - M(a) < g) fail(`${names[p]}: ${x} (${a}) tới ${y} (${b}) cần ${g} phút`);
    if (['S', 'T'].includes(y) && depth(M(b)) > 1.0 && p !== 'huy') fail(`${names[p]} lội nước sâu lúc ${b}`); }
  for (let t = M('22:00'); t < M('22:05'); t++) for (const p of who6) if (placeAt(p, t) !== 'F') fail(`${names[p]} không có ở gian giữa lúc ${clock(t)}`);
  for (let t = M('22:05'); t < M('23:10'); t++) for (const p of ['huong', 'dau']) if (placeAt(p, t) !== 'F') fail(`${names[p]} rời gian giữa lúc ${clock(t)}`);
  for (let t = M('17:12'); t <= M('18:00'); t++) for (const p of ['ngan', 'huong', 'dinh', 'huy', 'dau']) if (!['F', 'T'].includes(placeAt(p, t))) fail(`${names[p]} bỏ việc kéo đồ lúc ${clock(t)}`);
  ok(`${moves} lần đi lại đều đủ thời gian`); }
{ // every dated fact agrees with the timeline, except on cards marked as lies
  const inn = (p, a, b, set) => { for (let t = a; t < b; t++) if (!set.includes(placeAt(p, t))) return false; return true; };
  for (const c of cards) for (const f of c.f || []) { if (c.true === 0) continue; const e = s => fail(`thẻ ${c.id} (${f.t}) không khớp dòng thời gian: ${s}`);
    if (f.t === 'phone' && !inn(f.who, f.a, f.b, ['P1'])) e('Ngân không ở phòng 1');
    if (f.t === 'inWater' && !inn(f.who, f.a, f.b, ['T'])) e('Huy không ở tầng trệt');
    if (f.t === 'seenF' && !inn(f.who, f.a, f.b, ['F'])) e(f.who + ' không ở gian giữa');
    if (f.t === 'aloneYard') { if (!inn('quyen', f.a, f.b, ['S'])) e('Quyên không ở sân'); for (const p of who6) if (p !== 'quyen') for (let t = f.a; t < f.b; t++) if (placeAt(p, t) === 'S') { e(p + ' cũng ở sân'); break; } }
    if (f.t === 'inPhotos') for (const p of f.who) for (const t of f.at) if (!['F', 'T'].includes(placeAt(p, t))) e(`${p} ${clock(t)}`);
    if (f.t === 'water') for (const [t, d] of f.m) if (Math.abs(depth(t) - d) > .01) e(clock(t));
    if (f.t === 'noAnswer' && placeAt(f.who, f.at) === 'P3') e('Quyên đang ở phòng 3');
    if (f.t === 'blankAt' && placeAt('huong', f.at) !== 'P3') e('bà Hường không ở phòng 3');
    if (f.t === 'splash' && f.at !== M('22:25')) e('giờ tiếng tõm');
    if (f.t === 'deskMovedBy' && f.at < M('21:30')) e('giờ kéo bàn'); if (f.t === 'deskWindow' && f.at >= M('21:30')) e('bàn đã kéo rồi');
    if (f.t === 'aliveBell' && f.at > M('22:21')) e('sau khi chết'); if (f.t === 'silent' && f.at < M('22:21')) e('ông còn sống'); }
  const lies = cards.filter(c => c.true === 0).length; ok(`mọi dữ kiện có giờ đều khớp (${lies} thẻ khai dối được bỏ qua)`); }

// ---------------------------------------------------------------- 4. enumeration
const people7 = [...who6, 'nguoila'];
// routes left open by the cards. every closed route names its card
const routes = have => { const r = { buc: 1, boi: 1, thangsau: 1, ghe: 1, thang: 1, mai: 1, day: 1 };
  if (fact(have, 'dryFloor')) delete r.boi; if (fact(have, 'hatch')) delete r.thangsau; if (fact(have, 'boat')) delete r.ghe;
  const g = fact(have, 'gap'), l = fact(have, 'ladder'); if (g && l && l.len < g.d && l.board < g.d) delete r.thang; if (fact(have, 'roof')) delete r.mai; if (fact(have, 'wire')) delete r.day;
  return Object.keys(r); };                                                                                                          // the stage itself is never closed; section 5 checks that it is proven
const waterOf = have => { const f = fact(have, 'water'); if (!f) return () => 9; const s = fact(have, 'shortAt'), m = [[s ? s.at : M('17:30'), 0], ...f.m]; return t => { if (t <= m[0][0]) return 0; for (let i = 1; i < m.length; i++) if (t <= m[i][0]) return m[i - 1][1] + (m[i][1] - m[i - 1][1]) * (t - m[i - 1][0]) / (m[i][0] - m[i - 1][0]); return 0; }; };
// chain A: who can make the trip at night
const night = have => { const out = new Set(), sols = [], w = waterOf(have), g = fact(have, 'gap'), st = fact(have, 'stage'), rs = routes(have);
  const visit = (fact(have, 'visitTime') || { mins: need.visit }).mins, doc = fact(have, 'doctor') || { a: M('21:00'), b: M('00:00') };
  const bell = fact(have, 'aliveBell'), quiet = fact(have, 'silent', f => f.at === M('23:00')), all = fact(have, 'gathered');
  const watch = fact(have, 'watch'), own = fact(have, 'ownDoor'), sit = fact(have, 'together'), heard = fact(have, 'heard'), closed = fact(have, 'closed'), roof = fact(have, 'roof');
  for (const who of people7) for (const rt of rs) for (let a = M('19:00'); a <= M('02:00'); a++) { const b = a + visit;                 // on the way from a to b, the blow in between
    for (let kill = a + 1; kill < b; kill++) {
      if (kill < doc.a || kill > doc.b) continue; if (bell && kill <= bell.at) continue; if (quiet && kill >= quiet.at) continue;
      if (rt === 'buc' && g && st) { const step = g.h - (Math.min(w(a), w(b)) - .20 + st.H); if (step > size.step) continue; }
      if (all && who !== 'nguoila' && a < all.b && b > all.a) continue;                                                              // sitting at the radio
      if (who === 'nguoila') { if (closed && (roof || watch)) continue; }
      else if (own && !own.who.includes(who)) {                                                                                       // must walk through the middle room
        if (watch && a >= watch.a && b <= watch.b) { if (!sit || !sit.who.includes(who)) continue; if (heard && heard.who.includes(who) && a >= heard.a - 3 && a <= heard.b) continue; if (b > (heard ? heard.b : 0) && watch) { if (sit.who.includes(who) && fact(have, 'seenF', f => f.who === 'huy')) continue; } } }
      else if (who === 'huy') { const iw = fact(have, 'inWater'), s1 = fact(have, 'seenF', f => f.who === 'huy'); if (iw && b > iw.a && a < iw.b) continue; if (s1 && b > s1.a && a < s1.b) continue; }
      out.add(who); sols.push([who, rt, a, kill]); } }
  return { who: [...out], sols }; };
// chain B: who can have changed the ropes
const ropes = have => { const s = fact(have, 'shortAt'), t = fact(have, 'tight'), u = fact(have, 'shortRopesUncut'), n = fact(have, 'nonstop'), ph = fact(have, 'inPhotos'), dash = fact(have, 'swapDash'), al = fact(have, 'aloneYard'), li = fact(have, 'liftAt'), w = waterOf(have), closed = fact(have, 'closed');
  if (!(s && t && u && dash && li && fact(have, 'water'))) return people7; let end = s.at; while (end < M('20:00') && w(end) * 100 < li.cm) end++;
  return people7.filter(p => { if (p === 'nguoila') return !(closed && al); const busy = n && ph && n.who.includes(p) && ph.who.includes(p);
    for (let a = s.at; a + dash.mins <= end; a++) if (!busy || a + dash.mins <= n.a - 1) return true; return false; }); };
// chain C: the drawing knows the room
const drawing = have => { const d = fact(have, 'deskDrawn'), m = fact(have, 'deskMovedBy') || fact(have, 'deskMoved'), old = fact(have, 'deskWindow'), v = fact(have, 'cannotSee'); return d && m && old && v ? [d.by] : people7; };
// chain D: the knot
const knot = have => { const a = fact(have, 'knotOn', f => /bục/.test(f.obj)), r = fact(have, 'knotRare'), o = fact(have, 'knotOwner'); return a && r && o ? [o.who] : people7; };
const motive = have => { const d = fact(have, 'daughter'), l = fact(have, 'ledger') || fact(have, 'truth96'); return d && l ? [d.who] : people7; };
const chains = { A: { n: 'ngoại phạm ban đêm', cards: ['huong4', 'huy3', 'dinh3', 'nhangden'] }, B: { n: 'đổi dây buổi chiều', cards: ['anhkeodo', 'ngan6', 'dau4', 'anh1708', 'thungden'] }, C: { n: 'bản vẽ biết quá nhiều', cards: ['banve', 'anh2346', 'ngan5', 'vetban', 'dungnhin', 'sodo', 'anh1420'] }, D: { n: 'cái nút và thân thế', cards: ['onggiay', 'dau3', 'anhxom', 'lylich', 'daybuc', 'gheco'] } };
const solve = have => { const n = night(have), sets = { A: n.who, B: ropes(have), C: drawing(have), D: knot(have) }; let s = people7; for (const k in sets) s = s.filter(p => sets[k].includes(p)); return { s, sets, n }; };

// ---------------------------------------------------------------- 5. what the player can reach
const plan = { ngan1: [], ngan2: [], huy1: [], dau1: [], huong1: [], huong2: [], dinh1: [], quyen1: [], quyen2: [], huy2: ['huy1', ['vetbun', 'aouot']], ngan4: ['ngan1', ['aouot']], ngan3: ['bucgo'], dau2: ['bucgo'], huong3: ['huong1', ['nhangden']], huy3: ['huy2', ['capda']], huong4: ['huong3', ['huy3', 'dinh3', 'daygiau']],
  dau3: ['dau2', ['daygiau', 'anh1708', 'thungden']], dau4: ['thungden'], ngan6: ['anhkeodo'], dinh2: ['dinh1', ['trochau']], dinh3: ['dinh2', ['sohang']], ngan5: ['vetban'], bathu: ['phongbi', 'ch3'], huong5: ['ch4'], huong6: ['ch4', 'huong4', 'gheco'], dau5: ['ch4', 'dau3', 'sohang'], dinh4: ['dinh3', ['baocu'], 'ch4'], quyen3: ['quyen1', ['huong5']], quyen4: ['vettay'] };
const has = (S, n) => list(n).every(x => x.startsWith('!') ? true : /^ch\d$/.test(x) ? S.ch >= +x[2] : /^q\d+$/.test(x) ? S.q.has(x) : x.startsWith('x:') ? S.x.has(x.slice(2)) : x === 'alibi' ? W.alibis.every(a => S.al.has(a.who)) : S.c.has(x));
const match = (S, groups, used = new Set(), i = 0) => i === groups.length || groups[i].some(c => S.c.has(c) && !used.has(c) && match(S, groups, new Set([...used, c]), i + 1));
const events = [];                                                                                                                    // {id, ready(S), run(S)}
const gone = new Set(), give = (S, g) => { for (const x of list(g)) { if (!C[x]) { if (!gone.has(x)) { gone.add(x); fail(`có chỗ đưa thẻ không tồn tại: ${x}`); } } else if (!S.ban.has(x)) S.c.add(x); } };
for (const c of W.chapters) events.push({ id: 'ch' + c.n, ready: S => S.ch >= c.n, run: S => give(S, c.g) });
for (const s of W.scenes) for (const [i, sp] of s.spots.entries()) { const open = S => S.ch >= s.ch && has(S, s.needs) && has(S, sp.needs);
  events.push({ id: `${s.id}.${i}`, ready: open, out: list(sp.g), run: S => give(S, sp.g), text: [sp.l, sp.t], where: s.id }); for (const [j, m] of (sp.more || []).entries()) events.push({ id: `${s.id}.${i}.${j}`, ready: S => open(S) && has(S, m.needs), out: list(m.g), run: S => give(S, m.g), text: [m.l, m.t], where: s.id }); }
for (const s of W.scenes) events.push({ id: s.id, ready: S => S.ch >= s.ch && has(S, s.needs), run() {}, text: [s.intro] });
if (P) for (const p of P.people) { const here = S => has(S, p.needs) && S.ch >= (p.ch || 1);
  for (const [i, h] of (p.hi || []).entries()) events.push({ id: `${p.id}.hi${i}`, ready: S => here(S) && has(S, h.needs), run() {}, text: [h.a], who: p.id });
  events.push({ id: `${p.id}.hello`, ready: here, run() {}, text: [p.hello, p.bio, p.role, ...(p.no || [])], who: p.id });
  for (const t of p.topics) events.push({ id: `${p.id}.${t.id}`, ready: S => here(S) && has(S, t.needs), run: S => give(S, t.gives), text: [t.q, t.a], who: p.id, gives: t.gives });
  for (const [i, b] of (p.breaks || []).entries()) for (const w of b.with) events.push({ id: `${p.id}.x${i}.${w}`, ready: S => here(S) && S.c.has(b.on) && S.c.has(w) && has(S, b.needs), run: S => { S.x.add(b.on); give(S, b.gives); }, text: [(b.as && b.as[w]) || b.a], who: p.id, gives: b.gives, soft: 1 });
  for (const [i, h] of (p.them || []).entries()) events.push({ id: `${p.id}.them${i}`, ready: S => here(S) && has(S, h.needs), run() {}, text: [h.t], who: p.id });
  for (const st in p.near || {}) { if (!C[st]) fail(`${p.id}.near: không có thẻ ${st}`); for (const n in p.near[st]) { if (!C[n]) fail(`${p.id}.near.${st}: không có thẻ ${n}`); events.push({ id: `${p.id}.near.${st}.${n}`, ready: S => here(S) && S.c.has(st) && S.c.has(n), run() {}, text: [p.near[st][n]], who: p.id }); } }
  for (const b of p.breaks || []) for (const n of [...b.with, ...Object.keys(b.near || {}), b.on]) if (!C[n]) fail(`${p.id}: không có thẻ ${n}`); for (const n in p.show || {}) if (!C[n]) fail(`${p.id}.show: không có thẻ ${n}`);
  for (const [i, b] of (p.breaks || []).entries()) for (const n in b.near || {}) events.push({ id: `${p.id}.near${i}.${n}`, ready: S => here(S) && S.c.has(b.on) && S.c.has(n), run() {}, text: [b.near[n]], who: p.id });
  for (const n in p.show || {}) events.push({ id: `${p.id}.show.${n}`, ready: S => here(S) && S.c.has(n), run() {}, text: [p.show[n].a || p.show[n]], who: p.id }); }
else for (const id in plan) { const n = plan[id]; events.push({ id: 'lời.' + id, ready: S => n.every(x => Array.isArray(x) ? x.some(y => S.c.has(y)) : has(S, x)), run: S => { if (Array.isArray(n[1])) S.x.add(n[0]); give(S, id); } }); }
for (const q of W.questions) events.push({ id: q.id, ready: S => S.ch >= q.ch && has(S, q.after) && has(S, q.needs) && match(S, q.need), run: S => { S.q.add(q.id); give(S, q.g); for (const r of W.questions) if (r.open && S.q.has(r.id) && has(S, r.openNeeds)) S.ch = Math.max(S.ch, r.open); } });
for (const a of W.alibis) events.push({ id: 'giờ.' + a.who, ready: S => has(S, W.board.needs) && has(S, a.first) && match(S, a.need), run: S => S.al.add(a.who) });
events.push({ id: 'BUỘC TỘI', ready: S => S.ch >= W.accuse.ch && has(S, W.accuse.needs), run: S => { S.end = 1; } });
const fresh = (ban = []) => ({ c: new Set(), q: new Set(), x: new Set(), al: new Set(), ch: 1, ban: new Set(ban), done: new Set() });
const play = (ban0, until) => { const ban = [...ban0], S = fresh(ban), shut = W.questions.filter(q => ban.some(b => list(q.g).includes(b))).map(q => q.id);     // no conclusion card without its question, no spot searched by halves
  let go = 1; while (go) { go = 0; for (const e of events) if (!S.done.has(e.id) && !shut.includes(e.id) && !(e.out && e.out.some(x => S.ban.has(x))) && !(until && until(e)) && e.ready(S)) { S.done.add(e.id); e.run(S); go = 1; } } return S; };

head('4. Mọi thẻ đều tìm được trước khi buộc tội');
const full = play([], e => e.id === 'BUỘC TỘI');
{ const lost = cards.filter(c => !full.c.has(c.id)).map(c => c.id); if (lost.length) fail('không tới được: ' + lost.join(', ')); else ok(`${full.c.size} thẻ`);
  for (const e of events) if (e.id !== 'BUỘC TỘI' && !full.done.has(e.id)) fail(`không bao giờ mở: ${e.id}`); if (!play([]).end) fail('không tới được phần buộc tội');
  const ref = new Set(); const chk = (w, ids) => list(ids).flat().forEach(i => { if (typeof i === 'string' && !/^(ch\d|q\d+|x:|!|alibi)/.test(i) && !C[i]) fail(`${w}: không có thẻ ${i}`); });
  for (const q of W.questions) { chk(q.id, [q.need, q.extra, q.needs, q.g]); if (q.miss.length !== q.need.length) fail(`${q.id}: số lời nhắc khác số nhóm`); for (const [o] of q.ans.opts) if (!q.ans.ok.includes(o) && !(q.wrongs || {})[o] && !q.wrongAns) fail(`${q.id}: chưa có lời đáp cho ${o}`); }
  for (const a of W.alibis) { chk('giờ.' + a.who, [a.need, a.extra, a.first]); if (a.miss.length !== a.need.length) fail(`giờ.${a.who}: số lời nhắc khác số nhóm`); } for (const k in W.accuse.cards) chk('buộc tội', [W.accuse.cards[k].ok, Object.keys(W.accuse.cards[k].nos || {})]);
  if (P) for (const id in plan) { const src1 = events.filter(e => list(e.gives).includes(id)); if (!src1.length) fail(`people.js không đưa ra thẻ ${id}`); }
  // chapters: a card must not come earlier than its chapter
  for (let n = 1; n < 4; n++) { const S = fresh(); let go = 1; while (go) { go = 0; for (const e of events) if (!S.done.has(e.id) && e.ready(S)) { const q = W.questions.find(q => q.id === e.id); if (q && q.open > n) continue; S.done.add(e.id); e.run(S); go = 1; } }
    for (const id of S.c) if (C[id] && C[id].ch > n) fail(`thẻ ${id} (chương ${C[id].ch}) tới tay từ chương ${n}`); for (const c of cards) if (c.ch <= n && !S.c.has(c.id) && c.k !== 'suy') note(`thẻ ${c.id} của chương ${c.ch} chưa tới tay hết chương ${n}`); } }
{ // random orders, no dead end
  let steps = 0, runs = 400, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < runs; r++) { const S = fresh(); for (;;) { const can = events.filter(e => !S.done.has(e.id) && e.ready(S)); if (!can.length) break; const e = can[Math.floor(rnd() * can.length)]; S.done.add(e.id); e.run(S); steps++; if (S.end) break; } if (!S.end) { fail(`ngõ cụt ở ván ngẫu nhiên ${r}: chương ${S.ch}`); break; } } ok(`${runs} ván ngẫu nhiên đều tới đích`); }

head('4b. Đáp án và con số in trong truyện khớp với sự thật');
{ const T = K.truth, before = bad, card = id => plain(C[id] ? C[id].h : '');
  for (const q of W.questions) if ([].concat(q.ans.ok).sort().join() !== [...T.q[q.id]].sort().join()) fail(`${q.id}: đáp án ${q.ans.ok} khác sự thật ${T.q[q.id]}`);
  const F = Object.fromEntries(W.accuse.fields.map(f => [f.id, f])); for (const k of ['who', 'cach', 'vat']) if (F[k].ok !== T[k]) fail(`buộc tội, ${k}: ${F[k].ok} khác ${T[k]}`);
  if (F.gio.ok.join() !== '22:05,22:25' || M(T.kill) < M(F.gio.ok[0]) || M(T.kill) > M(F.gio.ok[1])) fail('buộc tội: giờ nhận sai ' + F.gio.ok);
  for (const a of W.alibis) if (a.ok === (a.who === T.who)) fail(`giờ.${a.who}: đúng sai bị ngược`); if (M(W.board.a) !== M('22:05') || M(W.board.b) !== M('23:00')) fail('bảng giờ: khoảng giờ xét');
  const N = { một: 1, hai: 2, ba: 3, bốn: 4, năm: 5 }, trips = [...card('sohang').matchAll(/Chuyến (\d): (\p{L}+) thùng/gu)].map(m => N[m[2]]); if (trips.length !== 4 || trips.reduce((a, b) => a + b, 0) !== T.boxes || !card('sohang').includes(`đủ ${T.boxes} thùng`)) fail('cuốn sổ hàng cộng không ra ' + T.boxes);
  if (!/mười hai cái móc/.test(card('daydenlong')) || !/Mười một cái đèn/.test(card('thungden')) || T.lanterns !== 12) fail('số đèn lồng'); for (const p of K.photos) { const [h, m] = p.split(':'); if (!card('anhkeodo').includes(`${+h} giờ ${+m}`)) fail('ảnh kéo đồ thiếu ' + p); }
  if (T.year - T.born.quyen !== T.age.quyen || !new RegExp(`Quyên, sinh tháng 1/${T.born.quyen}`).test(card('lylich')) || !new RegExp(`Định, sinh ${T.born.dinh}`).test(card('lylich'))) fail('năm sinh trong lý lịch'); if (!/mười tám tuổi/.test(card('anhxom')) || T.flood - T.born.quyen !== 18) fail('tuổi cô gái trong ảnh');
  if (!new RegExp(`${T.age.thanh} tuổi`).test(card('baocao'))) fail('tuổi ông Thạnh'); const cap = [...card('capda').matchAll(/(\d+) triệu/g)].map(m => +m[1]); if (cap.length < 2 || cap.some(x => x !== T.bag)) fail('số tiền cọc');
  if (P) for (const p of P.people) { const m = /(\d+) tuổi/.exec(p.full || ''); if (m && T.age[p.id] && +m[1] !== T.age[p.id]) fail(`${p.id}: ghi ${m[1]} tuổi, đúng là ${T.age[p.id]}`); }
  const num = { 'mười ba': 13, 'mười bốn': 14 }; let n = 0;
  for (const c of cards) for (const m of plain(c.h).matchAll(/(\d+|mười \p{L}+) năm (?:nay|rồi)/gu)) { n++; const v = num[m[1]] || +m[1]; if (v !== T.year - T.flood) fail(`thẻ ${c.id}: “${m[0]}”`); }
  if (bad === before) ok('mười câu hỏi, bảng giờ, phần buộc tội, thùng hàng, đèn lồng, tuổi, tiền đều khớp'); }

head('5. Chỉ có đúng một lời giải');
const every = [...full.c].filter(id => C[id].k !== 'suy' && C[id].true !== 0), sure = every.filter(id => !play([id]).end), must = id => sure.includes(id);
{ const r = solve(every); if (r.s.length !== 1 || r.s[0] !== 'quyen') fail('đủ thẻ mà còn: ' + r.s); else ok('đủ thẻ: ' + r.s.map(p => names[p])); for (const k in r.sets) (r.sets[k].length === 1 ? ok : fail)(`mạch ${k} (${chains[k].n}) đứng một mình còn: ${r.sets[k].map(p => names[p] || p)}`);
  const rt = [...new Set(r.n.sols.map(s => s[1]))], kills = r.n.sols.map(s => s[3]); if (rt.join() !== 'buc') fail('còn cách qua sân khác: ' + rt); else ok(`một cách qua sân; giờ chết theo thẻ: ${clock(Math.min(...kills))} tới ${clock(Math.max(...kills))}`); if (Math.min(...kills) > M('22:21') || Math.max(...kills) < M('22:21')) fail('giờ thật nằm ngoài khoảng');
  const n = people7.length * 7 * (M('02:00') - M('19:00') + 1) * 4; ok(`đã thử ${n.toLocaleString('vi')} tổ hợp người × cách đi × phút × phút ra tay`);
  for (const k in chains) { const left = every.filter(c => !chains[k].cards.includes(c)), s = solve(left).s; (s.length === 1 && s[0] === 'quyen' ? ok : fail)(`bỏ hẳn mạch ${k}: còn ${s.map(p => names[p] || p)}`); }
  for (const c of every) { const s = solve(every.filter(x => x !== c)).s; if (s.length !== 1) fail(`bỏ một thẻ ${c} thì còn ${s}`); } ok('bỏ bất kỳ một thẻ nào vẫn còn đúng một người');
  // two different people: one changed the ropes, another struck
  const pairs = []; for (const x of people7) for (const y of people7) { const R = [ropes(every), knot(every)], K2 = [night(every).who, drawing(every)]; if (R.every(s => s.includes(x)) && K2.every(s => s.includes(y))) pairs.push(x + '+' + y); } if (pairs.join() !== 'quyen+quyen') fail('cặp đồng phạm: ' + pairs); else ok('không có cặp đồng phạm nào khác');
  const rs = routes(every); if (rs.join() !== 'buc') fail('cách đi còn mở: ' + rs); for (const f of ['stageClean', 'crossed', 'under', 'floats', 'gates', 'cleanPetals']) if (!fact(every, f)) fail('thiếu bằng chứng cái bục đã nổi và có người đi: ' + f); if (motive(every).join() !== 'quyen') fail('lý do chưa chỉ một người');
  const g = solve(sure).s; (g.length === 1 ? ok : fail)(`chỉ với ${sure.length} thẻ mà ván nào cũng phải có: còn ${g.map(p => names[p] || p)}`); }
{ // nobody is singled out too early
  for (const n of [1, 2, 3]) { const ids = every.filter(id => C[id].ch <= n), r = solve(ids); ok(`tới hết chương ${n} còn ${r.s.length} người: ${r.s.map(p => names[p] || p).join(', ')}${n === 3 ? ' (lời khai và ảnh đã đủ cho người suy luận kỹ, trò chơi chưa nói ra)' : ''}`); if (n < 3 && r.s.length < 4) fail('lộ quá sớm'); } }

// ---------------------------------------------------------------- 6. times and sizes in every text
head('6. Giờ và số đo trong mọi câu chữ');
const texts = [];                                                                                                                     // {id, t, free: past allowed}
{ const add = (id, ...t) => t.flat(9).forEach(x => { if (typeof x === 'string' && x) texts.push({ id, t: plain(x) }); });
  for (const c of cards) { add('thẻ ' + c.id, c.n, c.h, c.src || ''); add('cuối truyện, thẻ ' + c.id, c.y || ''); }
  for (const s of W.scenes) add('cảnh ' + s.id, s.intro, s.shut || '', s.spots.map(p => [p.l, p.t, (p.more || []).map(m => [m.l, m.t || ''])]));
  for (const q of W.questions) add(q.id, q.n, q.p, q.miss, q.done, Object.values(q.wrongs || {}), q.ans.opts.map(o => o[1])); add('bảng giờ', W.board.lock, W.board.t); for (const a of W.alibis) add('giờ.' + a.who, a.claim, (a.claim2 || [])[1] || '', a.miss, a.wrong, a.done);
  const deep = (id, o) => { if (typeof o === 'string') { if (/[ .]/.test(o)) add(id, o); } else if (o && typeof o === 'object') for (const k in o) if (!['id', 'needs', 'on', 'with', 'gives', 'ok', 'need', 'at', 'until', 'm', 'm2', 'i'].includes(k)) deep(`${id}.${o[k] && o[k].id || k}`, o[k]); };
  deep('buộc tội', W.accuse); if (P) for (const p of P.people) deep(p.id, p); if (G) deep('gợi ý', G); if (D) deep('đối mặt', D); }
{ let n = 0; const mk = new Set(Object.keys(K.marks)), ps = new Set(Object.keys(K.past)), hh = (h, m) => `${String(h % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
  const words = { một: 1, hai: 2, ba: 3, bốn: 4, năm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10, 'mười một': 11, 'mười hai': 12 }, wre = Object.keys(words).sort((a, b) => b.length - a.length).join('|');
  for (const { id, t } of texts) { const re = new RegExp(`(\\d{1,2}|(?<![\\p{L}])(?:${wre})) giờ(?!\\p{L})(?: (\\d{1,2})(?![\\d,]| ?(?:phút|cây|người|m|cm|kg)(?!\\p{L})))?`, 'gu'); let m;
    while ((m = re.exec(t))) { const num = isNaN(m[1]) ? words[m[1]] : +m[1], after = t.slice(re.lastIndex, re.lastIndex + 14), before = t.slice(Math.max(0, m.index - 18), m.index);
      if (/(cháy được|chừng|gần|suốt|hơn|mấy|mất|trong|từng|cả|sau) $/.test(before) && !m[2] && isNaN(m[1])) continue; if (/cháy được $/.test(before)) continue; if (/ đồng hồ/.test(after)) continue; n++;
      const c = [hh(num, m[2])]; if (num < 13 && !/sáng/.test(after)) c.push(hh(num + 12, m[2])); if (!c.some(x => mk.has(x) || ps.has(x))) fail(`${id}: giờ lạ “${t.slice(Math.max(0, m.index - 20), re.lastIndex + 15)}”`); } }
  ok(`${n} mốc giờ đều có trong model.js`); }
{ const okm = new Set([4.40, 4.00, 2.00, .22, 2.70, .90, 3.20, 2.50, 1.20, 6.00, 3, .60, 2.10, 1.60, 2.20, 1.30, 2.15, .20, .65, 1.15, 1.70, 1.85, .50, 4, 50, 38, 12]), okc = new Set([1, 2.5, 3, 4, 6, 18, 20, 22, 40]), okk = new Set([1.4, 1.9, 4, 330, 355, 60, 90]); let n = 0;
  for (const { id, t } of texts) for (const [re, set, u] of [[/(\d+(?:,\d+)?) m(?![\p{L}])/gu, okm, 'm'], [/(\d+(?:,\d+)?) cm/g, okc, 'cm'], [/(\d+(?:,\d+)?) kg/g, okk, 'kg']]) { let m; while ((m = re.exec(t))) { n++; if (!set.has(+m[1].replace(',', '.'))) fail(`${id}: số đo lạ ${m[1]} ${u} trong “${t.slice(Math.max(0, m.index - 25), m.index + 15)}”`); } }
  ok(`${n} số đo đều khớp`); }

// ---------------------------------------------------------------- 7. no text names a clue that may not have been found
head('7. Không câu nào nhắc manh mối chưa chắc đã tìm thấy');
// words -> any ONE of these cards (or groups) must be certain by then. First chapter gives baocao, banve.
const words = [
  [/con cá đồng|chặn giấy/i, ['concadong', 'anh1420', 'banviet']], [/dây ngắn/i, ['dau2', 'anh1708', 'thungden', 'dau3']], [/dây dài/i, ['daybuc']], [/hai tai/i, ['dau3', 'daybuc', 'gheco', 'onggiay']], [/ông Lành|thằng Lành|Đỗ Văn Lành/i, ['sohang', 'baocu', 'lylich']],
  [/con Sẻ|tên Sẻ/i, ['anhxom']], [/cuốn sổ hàng|sổ hàng/i, ['sohang']], [/sổ đo/i, ['sodo']], [/ghe gỗ nhỏ/i, ['onggiay', 'anhxom']], [/cặp da/i, ['capda']], [/giấy nhận cọc|tiền cọc|200 triệu/i, ['capda']], [/lối hoa/i, ['hoagiam']], [/chiếc ghe cũ/i, ['gheco']],
  [/bát nhang|cây nến|hai cây nến/i, ['nhangden', 'huong4']], [/tro giấy|chậu tro/i, ['trochau']], [/ba lá thư/i, ['bathu']], [/tẩy/i, ['vettay']], [/tiếng tõm|cái tõm|“tõm”/i, ['huong4']], [/tai nghe/i, ['quyen3']], [/thùng đèn/i, ['thungden', 'viecchieu']], [/khúc gỗ/i, ['khucgo']],
  [/chưa tới phố này/i, ['quyen2']], [/kêu chỗ kia là xóm Chùa/, ['quyen2']], [/tấm ảnh cũ|ảnh cũ/i, ['anhxom']], [/14 thùng|mười bốn thùng/i, ['sohang']], [/lý lịch/i, ['lylich']], [/bục (đang )?nổi|bục nổi/i, ['s3', 'dau2']], [/đèn lồng bẹp|đèn bị đè/i, ['denlong']], [/đổi dây|dây bị đổi/i, ['dau3', 'thungden', 'anh1708', 's7', 'daybuc']], [/kéo (cái )?bàn/i, ['ngan5', 'vetban']],
];
{ let n = 0; const memo = {}; const reach = (ev, ban) => { const k = ev.id + '|' + ban; if (!(k in memo)) memo[k] = play(ban, e => e.id === ev.id && false).done.has(ev.id); return memo[k]; };
  const test = (ev, texts, skip = []) => { for (const t of list(texts)) { if (!t) continue; for (const [re, ids] of words) { const m = re.exec(plain(t)); if (!m) continue; n++; const from = list(ev.gives); if (ids.some(i => from.includes(i) || skip.includes(i))) continue; if (reach(ev, ids)) fail(`${ev.id}: nói “${m[0]}” khi người chơi có thể chưa có ${ids.join(' / ')}`); } } };
  for (const e of events) if (e.text) test(e, e.text, e.run ? (() => { const S = fresh(); e.run(S); return [...S.c]; })() : []);
  // texts of questions: seen as soon as the question is open
  for (const q of W.questions) { const ev = { id: 'mở.' + q.id, ready: S => S.ch >= q.ch && has(S, q.after) && has(S, q.needs), run() {} }; events.push(ev); test(ev, [q.n, q.p, q.miss, Object.values(q.wrongs || {}), q.ans.opts.map(o => o[1])].flat()); test(events.find(e => e.id === q.id), [q.done], list(q.g)); }
  { const ev = { id: 'mở.bảng giờ', ready: S => has(S, W.board.needs), run() {} }; events.push(ev); test(ev, [W.board.t]); for (const a of W.alibis) { const e2 = { id: 'mở.giờ.' + a.who, ready: S => has(S, W.board.needs) && has(S, a.first), run() {} }; events.push(e2); test(e2, [a.claim, a.claim2 && a.claim2[1], a.miss, a.wrong].flat()); test(events.find(e => e.id === 'giờ.' + a.who), [a.done]); } }
  const end = events.find(e => e.id === 'BUỘC TỘI'), nosOf = (o, pre) => { for (const k in o.nos || {}) test({ ...end, id: end.id }, [o.nos[k]], [k]); if (o.no) test(end, [o.no]); };
  for (const k in W.accuse.cards) nosOf(W.accuse.cards[k]); if (G && G.sai) { const f = o => typeof o === 'string' ? test(end, [o]) : Object.values(o).forEach(f); f(G.sai); }
  if (D && D.final) for (const s of D.final.steps) { test(end, [s.say, s.ask, s.win, s.done, s.half].filter(Boolean), list(s.ok).length === 1 ? s.ok : []); nosOf(s); for (const k in s.opens || {}) test(end, [s.opens[k]], [k]); }
  if (D) test(end, [D.final.intro, D.final.last, D.ending.confess, D.ending.epi].flat());
  if (G) for (const [i, h] of G.hints.entries()) { const prev = G.hints.slice(0, i).map(x => x.until), u = h.until, ev = { id: 'gợi ý ' + (i + 1), ready: S => prev.every(p => p === 'end' || has(S, p)), run() {} }; events.push(ev); test(ev, h.h, [u]); if (u !== 'end' && u !== 'alibi' && !/^(q\d+|x:)/.test(u) && !C[u]) fail(`gợi ý ${i + 1}: không có ${u}`); }
  ok(`${n} chỗ nhắc manh mối đã xét`); }

// ---------------------------------------------------------------- 8. secrets kept, showdown sound, wording
head('8. Giữ bí mật, đối mặt, câu chữ');
{ const early = /(cô Quyên|Quyên).{0,60}(hung thủ|giết|nói dối|đáng ngờ|khả nghi)|hung thủ là|chính cô Quyên/i;
  if (G) { for (const [i, h] of G.hints.entries()) { const b = G.hints.findIndex(x => x.until === 'q7'); if (i <= b && h.h.some(t => /Quyên/.test(t) && !/bản vẽ|đèn/.test(t))) note(`gợi ý ${i + 1} nhắc cô Quyên trước chương 4`); if (h.h.length !== 3) fail(`gợi ý ${i + 1} không đủ ba nấc`); }
    const f = (o, w) => typeof o === 'string' ? (/Quyên/.test(o) && !/quyen/.test(w) && fail(`lời đáp buộc tội sai (${w}) nhắc tên hung thủ`)) : Object.keys(o).forEach(k => f(o[k], w + '.' + k)); if (G.sai) f(G.sai, 'sai'); }
  for (const e of events) if (e.text && early.test(e.text.filter(Boolean).map(plain).join(' '))) fail(`${e.id}: chỉ thẳng về hung thủ`);
  // before the last question of chapter 3 is solved, no reply, hint, question or board line may point at her
  { const point = /(chỉ còn|chỉ có|chính|là|phải) (cô )?Quyên(?! (ra sân|vẽ|đem|đang ngồi vẽ|với|mới))|Quyên.{0,40}(một mình|vắng mặt|không có trong phòng|nói dối|giấu)|(nghi|canh chừng|coi chừng|đề phòng).{0,20}Quyên/i;
    for (const q of W.questions) if (q.ch < 4) for (const t of [q.n, q.p, q.done, ...q.miss, ...Object.values(q.wrongs || {})]) if (/Quyên/.test(t)) fail(`${q.id}: nhắc tên cô Quyên trước chương 4: “${t}”`);
    if (G) { const last = G.hints.findIndex(x => x.until === 'q7'); G.hints.slice(0, last + 1).forEach((h, i) => h.h.forEach(t => point.test(t) && fail(`gợi ý ${i + 1}: chỉ về cô Quyên quá sớm: “${t}”`))); }
    if (P) for (const e of events.filter(e => e.text && e.who && !list(e.gives).some(g => C[g] && C[g].ch === 4))) for (const t of e.text) if (t && point.test(plain(t)) && !play(['s7', 'khong']).done.has(e.id) === false) note(`${e.id}: coi lại, có thể chỉ về cô Quyên: “${plain(t).slice(0, 160)}”`);
    for (const a of W.alibis) if (a.who !== 'quyen') for (const t of [a.claim, a.done, a.wrong, ...a.miss]) if (/Quyên/.test(t)) fail(`giờ.${a.who}: nhắc cô Quyên`); }
  if (P) for (const e of events.filter(e => e.text && e.who)) { const S = fresh(); let go = 1; while (go) { go = 0; for (const x of events) if (!S.done.has(x.id) && x.ready(S)) { const q = W.questions.find(q => q.id === x.id); if (q && q.open > 3) continue; S.done.add(x.id); x.run(S); go = 1; } } if (S.done.has(e.id) && /bản vẽ (thiếu|không có) cái bục|thiếu cái bục/i.test(e.text.join(' '))) fail(`${e.id}: nói bản vẽ thiếu cái bục trước chương 4`); }
  if (D && D.final) { const st = D.final.steps; if (st.length < 10 || st.length > 12) fail(`đối mặt có ${st.length} bước`); else ok(`đối mặt ${st.length} bước`);
    for (const s of st) { const groups = s.need || [s.ok]; for (const c of groups.flat()) { if (!C[c]) fail(`${s.id}: không có thẻ ${c}`); if (s.nos && s.nos[c]) fail(`${s.id}: thẻ ${c} vừa đúng vừa sai`); } if (!groups.every(g => !play(g).end)) fail(`${s.id}: có ván chơi tới đây mà không có thẻ nào dùng được`); for (const c in s.nos || {}) if (!C[c]) fail(`${s.id}: không có thẻ ${c}`); if (Object.keys(s.nos || {}).length < 3) note(`${s.id}: ít lời đáp riêng`); if (!s.no) fail(`${s.id}: thiếu lời đáp chung`); }
    if (new Set(st.map(s => s.say)).size !== st.length) fail('hai bước cãi giống nhau'); const all = plain(JSON.stringify(D.ending)); for (const n of ['Quyên', 'Ngân', 'Huy', 'Đấu', 'Hường', 'Định', 'Hạ', 'Thạnh', 'Lành', 'Sen']) if (!plain((D.ending.epi || []).join(' ')).includes(n)) fail(`đoạn kết thiếu ${n}`); }
  let k = 0; for (const { id, t } of texts) { if (/(?<!\p{L})(?<!đủ )(?<!mọi )thứ(?!\p{L}| tự| (hai|ba|tư|năm|sáu|bảy|tám|chín|mười|nhất|nhì|\d))/iu.test(t)) { k++; fail(`${id}: chữ “thứ” mơ hồ: ${t.slice(Math.max(0, t.search(/thứ/i) - 30), t.search(/thứ/i) + 30)}`); }
    if (/(?<!\p{L})nó(?!\p{L}| (chở|không chờ|chết|ôm))/iu.test(t)) note(`${id}: có chữ “nó”: ${t.slice(Math.max(0, t.search(/(?<!\p{L})nó(?!\p{L})/iu) - 30), t.search(/(?<!\p{L})nó(?!\p{L})/iu) + 25)}`);
    if (/[—–]/.test(t)) note(`${id}: có gạch ngang dài`); if (/(?<!\p{L})(răng|rứa|mô|chi rứa)(?!\p{L})/iu.test(t)) note(`${id}: tiếng địa phương khó`); }
  ok('đã rà câu chữ'); }

console.log(`\n${bad ? bad + ' LỖI' : 'TẤT CẢ ĐỀU ĐÚNG'}${warn ? `, ${warn} chỗ nên xem lại (chạy với -v)` : ''}`); process.exit(bad ? 1 : 0);
