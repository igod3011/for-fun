// SPOILERS. Full play-through by clicking, with wrong branches. node play.js <outdir>
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const out = process.argv[2] || '/tmp/play'; fs.mkdirSync(out, { recursive: true });
const { cards } = require('./src/cards'), { people } = require('./src/people'), W = require('./src/world'); const name = Object.fromEntries(cards.map(c => [c.id, c.n]));
async function run(tag, w, h, touch) {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(); const errs = [], net = [], issues = new Set(); let shots = 0, checks = 0;
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => /^https?:/.test(r.url()) && net.push(r.url()));
  await p.goto('file://' + path.join(__dirname, '../index.html'));
  const audit = async l => { checks++; const r = await p.evaluate(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push('overflow ' + document.documentElement.scrollWidth); const root = document.querySelector('dialog:last-of-type') || document; for (const e of root.querySelectorAll('button,input[type=range],summary,.opts label')) { const q = e.getBoundingClientRect(); if (q.width && (q.width < 43.5 || q.height < 43.5)) o.push(`small ${Math.round(q.width)}x${Math.round(q.height)} ${e.className || e.textContent.slice(0, 20)}`); } for (const e of root.querySelectorAll('h1,h2,h3,p,b,small,span,td,button')) if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflowX === 'visible' && e.clientWidth && !e.closest('.spot,.place,.tabs')) o.push('text spill ' + e.textContent.slice(0, 30)); for (const e of root.querySelectorAll('.time button,table,.time,.pin,.bar,img,svg')) { const q = e.getBoundingClientRect(), k = ((e.matches('.time button') ? e.closest('.time') : e.closest('.doc,.dbody,.bd,main,.nav') ) || document.body).getBoundingClientRect(); if (q.width && !e.closest('.cover') && (q.right > k.right + 1 || q.left < k.left - 1)) o.push('sticks out ' + e.tagName + '.' + e.className); } for (const i of document.images) if (i.complete && !i.naturalWidth) o.push('broken image'); return o; }); r.forEach(x => issues.add(l + ': ' + x)); };
  const shot = async (n, full) => { await p.waitForTimeout(120); await audit(n); shots++; await p.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: !!full }); };
  const click = s => p.click(s), navTo = v => click(`.nav [data-go=${v}]`), closeAll = async () => { while (await p.locator('dialog[open]').count()) { await p.locator('dialog[open]').last().locator('.x').click(); await p.waitForTimeout(30); } };
  const pick = async (ids, okBtn = true) => { await p.waitForTimeout(30); const d = p.locator('dialog[open]').last(); for (const id of ids) await d.locator(`[data-sel="${id}"]`).click(); await audit('pick'); if (okBtn) await d.locator('[data-ok]').click(); };
  const visit = async (id, full) => { await navTo('map'); await click(`.list [data-scene=${id}]`); if (full) await shot('scene-' + id); const s = W.scenes.find(x => x.id === id); for (let i = 0; i < s.spots.length; i++) { await click(`.spot[data-spot="${i}"]`); for (let j = 0; j < (s.spots[i].more || []).length; j++) { if (!await p.locator(`[data-more="${j}"]`).count()) continue; await click(`[data-more="${j}"]`); await audit('card'); await closeAll(); } } if (full) await shot('sceneA-' + id, true); };
  const talkAll = async id => { await navTo('folk'); await click(`[data-talk=${id}]`); for (let i = 0; i < 12; i++) { const n = p.locator('.asks button:not(.old)'); if (!await n.count()) break; await n.first().click(); await audit('talk-' + id); } };
  const confront = async (id, st, ev) => { await navTo('folk'); await click(`[data-talk=${id}]`); await click('[data-act=break]'); await pick([st]); await pick([ev]); await audit('confront'); };
  const setTime = async (id, m) => { await p.locator(`[data-range="${id}"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, m); };
  const T = s => { const [a, c] = s.split(':').map(Number); return (a < 12 ? a + 24 : a) * 60 + c; };
  const solveQ = async (id, pins, ans, wrong) => { await navTo('think'); if (!await p.locator(`[data-try="${id}"]`).count()) await click(`[data-q="${id}"]`); if (wrong) { await click(`[data-try="${id}"]`); await p.waitForSelector('.fb'); await shot('wrong-' + id, true); }
    if (typeof ans === 'number') await setTime(id, ans); else if (ans) await p.locator(`.opts label:has(input[name="${id}"][value="${ans}"])`).click();
    await click(`[data-pin="q:${id}"]`); await pick(pins); await click(`[data-try="${id}"]`); await p.waitForSelector('dialog [data-ok]', { timeout: 4000 }).catch(async () => { throw Error(id + ' not accepted: ' + await p.locator('.fb').textContent()); }); await p.locator('dialog [data-ok]').click(); };

  await shot('cover'); await click('[data-act=start]'); await shot('ch1', true); await click('[data-go=map]'); await shot('map', true);
  await click('.list [data-scene=bendau]'); await shot('shut'); await closeAll();
  for (const s of ['ghenh', 'hien', 'phongtruc', 'chanthap']) await visit(s, true);
  for (const x of ['thuc', 'nga', 'khanh', 'duong', 'hien', 'vy']) await talkAll(x); await navTo('folk'); await shot('folk', true);
  // wrong confrontation, shown items
  await confront('khanh', 'khanh1', 'bangtrieu'); await shot('confront-wrong', true);
  await click('[data-act=show]'); await pick(['okhoa']); await shot('show', true);
  await confront('khanh', 'khanh1', 'okhoa'); await shot('confront-right', true); await talkAll('khanh');
  await navTo('hint'); await click('[data-act=hint]'); await click('[data-act=hint]'); await click('[data-act=hint]'); await shot('hint', true);
  await solveQ('q1', ['okhoa', 'khanh2'], null, true); await shot('ch2'); await click('[data-go=map]');
  await p.reload(); await shot('reload'); await click('[data-act=resume]');
  await visit('dinhthap', true); await visit('giengta', true); for (const x of ['thuc', 'nga', 'khanh', 'duong', 'hien', 'vy']) await talkAll(x);
  await solveQ('q2', ['phim1', 'okhoa'], 'khong', true); await solveQ('q3', ['lodinh', 'sothap', 'baocao'], T('22:39')); await solveQ('q4', ['tay', 'thuc5'], 'bendau'); await click('[data-go=map]');
  await visit('bendau', true); await visit('khodau', true); for (const x of ['thuc', 'nga', 'duong', 'vy']) await talkAll(x);
  // reading the main documents
  await navTo('notes'); await shot('notes', true); for (const c of ['bangtrieu', 'thuocnuoc', 'phanthung', 'sothap', 'somay', 'thithe', 'phim1', 'baocao', 'okhoa']) { await click(`[data-card="${c}"]`); await shot('card-' + c); await closeAll(); }
  await click('[data-f=mine]'); await p.fill('#note', 'Nghi cái đồng hồ.'); await shot('mine');
  await solveQ('q5', ['phanthung', 'somay'], T('23:00')); await navTo('think'); await p.click('[data-q="q6"]').catch(() => {}); if (!await p.locator('[data-try="q6"]').count()) await click('[data-q="q6"]'); await setTime('q6', T('22:40')); await click('[data-pin="q:q6"]'); await pick(['thuocnuoc', 'bangtrieu']); await click('[data-try="q6"]'); await p.waitForSelector('.fb'); await shot('wrongtime', true); await setTime('q6', T('23:15')); await click('[data-try="q6"]'); await p.locator('dialog [data-ok]').click(); await shot('ch4', true); await click('[data-go=map]');
  // accuse at once, wrongly, through every wrong branch
  const form = async o => { await navTo('think'); await click('[data-t=ac]'); for (const k of ['who', 'place']) if (o[k]) await p.locator(`.opts label:has(input[name="${k}"][value="${o[k]}"])`).click(); if (o.t) await setTime('acc', T(o.t)); for (const k of ['fall', 'timer', 'weapon']) if (o[k]) { await click(`[data-fpick="${k}"]`); await pick([o[k]]); } await click('[data-act=accuse]'); };
  await form({}); await shot('accuse-empty', true);
  const fb = async re => { const t = await p.locator('.fb').textContent(); if (!re.test(t)) throw Error('feedback: ' + t); if (/Vỹ/.test(t)) throw Error('feedback leaks: ' + t); };
  await form({ who: 'khanh', place: 'thap', t: '22:40', fall: 'chia1', timer: 'okhoa', weapon: 'chia1' }); await fb(/22:40/); await shot('accuse-1', true);
  await form({ t: '23:08' }); await fb(/chìm/); await form({ t: '23:20' }); await fb(/nơi tìm thấy máu/); await form({ place: 'bendau', t: '23:58' }); await fb(/điểm danh/); await form({ t: '23:20' });
  for (const x of ['khanh', 'nga', 'thuc', 'duong', 'hien', 'ram', 'la', 'khong']) { await form({ who: x }); if ((await p.locator('.fb').textContent()).length < 60) throw Error('thin feedback ' + x); await fb(/./); } await shot('accuse-who', true);
  await form({ who: 'vy' }); if (!await p.locator('.fb').count()) throw Error('accepted without method'); 
  // the honest road
  for (const s of ['dayphong', 'bencap', 'hien']) await visit(s, true); for (const x of people.map(q => q.id)) await talkAll(x);
  await confront('nga', 'nga1', 'baohiem'); await shot('nga', true); await confront('hien', 'hien2', 'ao5'); await confront('thuc', 'thuc2', 'duyenhai'); await confront('duong', 'duong1', 'baocu'); await confront('vy', 'vy1', 'okhoa'); await confront('vy', 'vy2', 'duyenhai'); await confront('vy', 'vy3', 'ao3'); await shot('vy', true); for (const x of people.map(q => q.id)) await talkAll(x);
  await solveQ('q7', ['ao4', 'phim2'], T('22:50')); await solveQ('q8', ['duyenhai', 'baocao'], T('23:05')); await solveQ('q9', ['thithe', 'tayquay']); await solveQ('q10', ['chia1', 'sochia'], 'vy'); await shot('think-done', true);
  await click('[data-t=al]'); await shot('board', true); await click('[data-who=vy][data-al="1"]'); await p.waitForSelector('.fb'); 
  const al = { nga: ['duyenhai', 'phieu'], khanh: ['phieu', 'duongdi'], thuc: ['duyenhai', 'duongdi'], duong: ['duyenhai'], hien: ['phim2', 'duyenhai'], vy: ['duong2', 'sothap'], ram: ['dondo'] };
  for (const k in al) { await click(`[data-pin="a:${k}"]`); await pick(al[k]); if (k === 'nga') { await click(`[data-who=nga][data-al="0"]`); await p.waitForSelector('#al-nga .fb'); } await click(`[data-who=${k}][data-al="${k === 'vy' ? 0 : 1}"]`); if (!await p.locator(`#al-${k} .stamp`).count()) throw Error('alibi ' + k); } await shot('board-done', true);
  await p.reload(); await click('[data-act=resume]');
  await form({ weapon: 'tayquay' }); await form({ fall: 'ao1' }); await form({ timer: 'lodinh' }); await shot('final-1', true);
  await click('[data-act=answer]'); await pick(['giaymoi']); await shot('final-wrong', true); await click('[data-go=map] >> nth=0'); await p.reload(); await click('[data-act=resume]');
  for (const a of ['phanthung', 'duyenhai', 'ao3', 'tayquay', 'hopcompa']) { await click('[data-act=answer]'); await pick([a]); } await shot('final-end', true);
  await click('[data-act=end]'); await shot('confess', true); await click('[data-act=end-next]'); for (let i = 0; i < W.truth.steps.length - 1; i++) { if (i === 8) { await p.waitForTimeout(1300); await shot('replay'); } if (i === 12) { await p.waitForTimeout(1300); await shot('replay2'); } await click('[data-rep="1"]'); } await click('[data-act=end-next]'); await shot('epi', true); await click('[data-act=end-next]'); await shot('ledger', true);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('casefile.v1'))); const miss = cards.filter(c => !st.cards.includes(c.id));
  await p.reload(); await click('[data-act=resume]'); if (!await p.locator('.ledger').count()) throw Error('ending not saved');
  console.log(`${tag} ${w}x${h}: xong. ${shots} ảnh, ${checks} lần soi bố cục, lỗi trang ${errs.length}, yêu cầu mạng ${net.length}, thẻ bỏ sót ${miss.map(c => c.id).join(',') || 0}, buộc tội sai ${st.acc}`); errs.slice(0, 5).forEach(e => console.log('  ERR', e)); [...issues].slice(0, 25).forEach(i => console.log('  ', i));
  await b.close(); return errs.length + net.length + issues.size + miss.length; }
(async () => { let n = 0; n += await run('m', 390, 844, true); n += await run('d', 1366, 800, false); n += await run('s', 340, 640, true); console.log(n ? 'CÒN VẤN ĐỀ' : 'ĐẠT'); process.exit(n ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
