// SPOILERS. A full play-through by clicking, wrong branches included. node ho-so/play.js <outdir>
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const out = process.argv[2] || '/tmp/play'; fs.mkdirSync(out, { recursive: true });
const { cards } = require('./src/cards'), { people } = require('./src/people'), W = require('./src/world');
const name = Object.fromEntries(cards.map(c => [c.id, c.n]));
const T = s => { const [a, b] = s.split(':').map(Number); return (a < 12 ? a + 24 : a) * 60 + b; };

async function run(tag, w, h, touch) {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage();
  const errs = [], net = [], issues = new Set(); let shots = 0, checks = 0, picks = 0;
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  p.on('request', r => /^https?:/.test(r.url()) && net.push(r.url()));
  await p.goto('file://' + path.join(__dirname, '../index.html'));
  const audit = async l => { checks++; const r = await p.evaluate(() => { const o = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) o.push('tràn ngang ' + document.documentElement.scrollWidth);
    const root = document.querySelector('dialog:last-of-type') || document;
    for (const e of root.querySelectorAll('button,input[type=range],summary,.opts label')) { const q = e.getBoundingClientRect(); if (q.width && (q.width < 43.5 || q.height < 43.5)) o.push(`nút nhỏ ${Math.round(q.width)}x${Math.round(q.height)} ${e.className || e.textContent.slice(0, 20)}`); }
    for (const e of root.querySelectorAll('h1,h2,h3,p,b,small,span,td,button')) if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflowX === 'visible' && e.clientWidth && !e.closest('.spot,.place,.tabs,.scale')) o.push('chữ tràn ' + e.textContent.slice(0, 30));
    for (const e of root.querySelectorAll('.time button,table,.time,.pin,.bar,img,svg')) { const q = e.getBoundingClientRect(), k = ((e.matches('.time button') ? e.closest('.time') : e.closest('.doc,.dbody,.bd,main,.nav')) || document.body).getBoundingClientRect(); if (q.width && !e.closest('.cover') && (q.right > k.right + 1 || q.left < k.left - 1)) o.push('thò ra ngoài ' + e.tagName + '.' + e.className); }
    for (const i of document.images) if (i.complete && !i.naturalWidth) o.push('ảnh hỏng');
    return o; }); r.forEach(x => issues.add(l + ': ' + x)); };
  const shot = async (n, full) => { await p.waitForTimeout(110); await audit(n); shots++; await p.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: !!full }); };
  const click = s => p.click(s);
  const navTo = async v => { await p.waitForTimeout(40); if (!await p.locator('.nav').count()) await click('[data-go=map]'); await click(`.nav [data-go=${v}]`); };
  const closeAll = async () => { while (await p.locator('dialog[open]').count()) { await p.locator('dialog[open]').last().locator('.x').click(); await p.waitForTimeout(30); } };
  const pick = async (ids, okBtn = true) => { await p.waitForTimeout(30); const d = p.locator('dialog[open]').last();
    const rich = await d.locator('.tabs').count();
    for (const id of ids) { const it = d.locator(`[data-sel="${id}"]`);
      if (!await it.count() && rich) { picks++; if (picks % 3 === 0) await d.locator('[type=search]').fill(name[id]);
        else if (picks % 3 === 1) await d.locator('[data-pm=new]').click();
        else { await d.locator('[data-pm=by]').click(); for (let i = 0; i < 40 && !await it.count(); i++) { const g = d.locator('.grp[aria-expanded=false]').first(); if (!await g.count()) break; await g.click(); } } }
      if (!await it.count()) throw Error('không thấy đầu mối ' + id + ' trong bảng chọn');
      await it.click(); const q = d.locator('[type=search]'); if (await q.count() && await q.inputValue()) await q.fill(''); }
    if (picks === 2) await shot('chon-dau-moi'); await audit('pick'); if (okBtn) await d.locator('[data-ok]').click(); };
  const visit = async (id, full) => { await navTo('map'); await click(`.list [data-scene=${id}]`); if (full) await shot('canh-' + id);
    const s = W.scenes.find(x => x.id === id);
    for (let i = 0; i < s.spots.length; i++) { const sp = p.locator(`.spot[data-spot="${i}"]`); if (!await sp.count()) continue; await sp.click();
      for (let j = 0; j < (s.spots[i].more || []).length; j++) { if (!await p.locator(`[data-more="${j}"]`).count()) continue; await click(`[data-more="${j}"]`); if (!await p.locator('.evid[open]').count()) throw Error('thẻ không mở tại chỗ'); await audit('card'); } }
    if (full) await shot('canhA-' + id, true); };
  const talkAll = async id => { await navTo('folk'); await click(`[data-talk=${id}]`);
    for (let i = 0; i < 20; i++) { const n = p.locator('.asks button:not(.old)'); if (!await n.count()) break; await n.first().click(); await audit('talk-' + id); } };
  const confront = async (id, st, ev) => { await navTo('folk'); await click(`[data-talk=${id}]`); await click('[data-act=break]'); await pick([st]); await pick([ev]); await p.waitForTimeout(60); await audit('confront'); };
  const setTime = async (id, m) => { await p.locator(`[data-range="${id}"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, m); };
  const openQ = async id => { await navTo('think'); if (!await p.locator(`[data-try="${id}"]`).count()) { if (await p.locator('.solved').count()) await p.locator('.solved summary').click().catch(() => {}); await click(`[data-q="${id}"]`); } };
  const solveQ = async (id, pins, ans, wrong) => { await openQ(id);
    if (wrong) { await click(`[data-try="${id}"]`); await p.waitForSelector('.fb'); await shot('sai-' + id, true); }
    if (typeof ans === 'number') await setTime(id, ans); else if (ans) await p.locator(`.opts label:has(input[name="${id}"][value="${ans}"])`).click();
    await click(`[data-pin="q:${id}"]`); await pick(pins); await click(`[data-try="${id}"]`);
    await p.waitForSelector('dialog [data-ok]', { timeout: 4000 }).catch(async () => { throw Error(id + ' không được chấp nhận: ' + await p.locator('.fb').textContent()); });
    await p.locator('dialog [data-ok]').click(); };

  // ---- chapter 1
  await shot('bia'); await click('[data-act=start]'); await shot('chuong1', true); await click('[data-go=map]'); await shot('bando', true);
  await click('.list [data-scene=buongkhuon]'); await shot('chua-mo'); await closeAll();
  for (const s of ['sanphoi', 'nhatren', 'lo']) await visit(s, true);
  for (const x of people.map(q => q.id)) await talkAll(x); await navTo('folk'); await shot('nguoi', true);
  await navTo('hint'); for (let i = 0; i < 3; i++) await click('[data-act=hint]'); await shot('goiy', true);
  // a wrong thing shown, a wrong confrontation
  await navTo('folk'); await click('[data-talk=chuong]'); await click('[data-act=show]'); await pick(['khamnghiem']); await shot('dua-vat', true);
  await confront('chuong', 'chuong1', 'khamnghiem'); await shot('doichat-sai', true);
  // a question with the wrong pins, then the near miss, then right
  await openQ('q1'); await click(`[data-pin="q:q1"]`); await pick(['duongdi']); await click('[data-try=q1]'); await p.waitForSelector('.fb'); await shot('thieu-dau-moi', true);
  await click('[data-unpin="duongdi"]');
  await solveQ('q1', ['khamnghiem', 'gianphoi'], 'khong', true);
  await openQ('q2'); await click('[data-pin="q:q2"]'); await pick(['vetbanh', 'gianphoi']); await click('[data-try=q2]'); await p.waitForSelector('.fb');
  if (!/vệt chân/.test(await p.locator('.fb').textContent())) throw Error('không ra lời nhắc gần đúng của q2');
  await click('[data-unpin="gianphoi"]'); await click('[data-pin="q:q2"]'); await pick(['depbay']);
  await p.locator('.opts label:has(input[name="q2"][value="tu"])').click(); await click('[data-try=q2]'); await p.waitForSelector('.fb'); await shot('sai-loi-dap', true);
  await solveQ('q2', [], 'xe');
  await shot('chuong2', true); await click('[data-go=map]');
  await p.reload(); await shot('mo-lai'); await click('[data-act=resume]');

  // ---- chapter 2
  for (const s of ['buongkhuon', 'khocui']) await visit(s, true);
  for (const x of ['tham', 'chuong', 'tam', 'nghia']) await talkAll(x);
  await solveQ('q3', ['aobay', 'ranh', 'beloc'], 'buongkhuon', true);
  await navTo('think'); if (await p.locator('#q-q5').count()) throw Error('q5 mở quá sớm');
  await solveQ('q4', ['tukhuon', 'ketgo', 'taybay'], 'lay');
  await shot('chuong3', true); await click('[data-go=map]');

  // ---- chapter 3
  for (const s of ['phongbay', 'phonggiay', 'hotro']) await visit(s, true);
  for (const s2 of ['buongkhuon', 'nhatren']) await visit(s2); // corners and favours that open only now
  for (const x of people.map(q => q.id)) await talkAll(x);
  // the breaks that open the rest of the case
  await confront('nghia', 'nghia1', 'khamnghiem'); await shot('doichat-gan', true);
  await confront('nghia', 'nghia1', 'vongnghia'); await shot('doichat-dung', true);
  await confront('chuong', 'chuong1', 'nghia2');
  await confront('tham', 'tham5', 'vetbanh');
  await confront('tam', 'tam1', 'bamuoi');
  await confront('chuong', 'chuong2', 'dauchanho');
  await confront('ky', 'ky1', 'hungam');
  await confront('lua', 'lua1', 'sotaybay');
  await confront('sau', 'sau5', 'bienlai');
  await confront('chuong', 'chuong5', 'manhkhuon');
  await confront('chuong', 'chuong4', 'sosach');
  for (const x of people.map(q => q.id)) await talkAll(x);
  await navTo('notes'); await shot('sotay', true);
  for (const c of ['khamnghiem', 'duongdi', 'solo', 'bangca', 'depkhac', 'sachanh', 'thubaotang', 'aobay']) { await click(`[data-card="${c}"]`); await shot('the-' + c); await closeAll(); }
  await click('[data-f=suy]'); await shot('sotay-suy', true); await click('[data-f=mine]'); await p.fill('#note', 'Chú ý cái tủ khuôn.'); await click('[data-f=all]');
  await p.fill('#nq', 'thạch cao'); await p.waitForTimeout(80); await shot('sotay-tim', true); await p.fill('#nq', '');
  for (const s2 of ['sanphoi', 'nhatren', 'lo', 'buongkhuon', 'khocui']) await visit(s2); // nothing left unturned
  await solveQ('q5', ['sau3', 'chiabay', 'tukhuon'], 'chuong', true);
  await solveQ('q6', ['demcui', 'solo', 'bangca'], 'chuong');
  await solveQ('q7', ['dauchanho', 'depchuong', 'depkhac'], 'chuong');
  await openQ('q8'); await setTime('q8', T('01:45')); await click('[data-pin="q:q8"]'); await pick(['nghia2', 'tham4', 'khamnghiem']);
  await click('[data-try=q8]'); await p.waitForSelector('.fb'); const w1 = await p.locator('.fb').textContent();
  await click('[data-try=q8]'); if (w1 === await p.locator('.fb').textContent()) throw Error('lần sai thứ hai nói y hệt lần đầu');
  await shot('sai-gio', true); await setTime('q8', T('01:18')); await click('[data-try=q8]'); await p.locator('dialog [data-ok]').click();
  await shot('chuong4', true); await click('[data-go=map]');

  // ---- chapter 4: the board, then a wrong accusation down every branch
  await openQ('q9'); await click('[data-pin="q:q9"]'); await pick(['sachanh', 'manhkhuon', 'hungam']);
  await p.locator('.opts label:has(input[name="q9"][value="vot"])').click(); await click('[data-try=q9]'); await p.waitForSelector('.fb');
  await solveQ('q9', [], 'khuon9');
  await solveQ('q10', ['sokhuon', 'biennhan', 'bienlai'], 'chuong');
  for (const x of people.map(q => q.id)) await talkAll(x);
  await navTo('think'); await click('[data-t=al]'); await shot('bang-gio', true);
  await click('[data-who=tam][data-al="1"]'); await p.waitForSelector('#al-tam .fb'); await shot('bang-gio-chua-khai', true);
  const al = { sau: ['sau1', 'lua2'], lua: ['lua2', 'ky3'], ky: ['depky', 'depkhac'], tam: ['bamuoi', 'deptam'], tham: ['tham4', 'depkhac'], nghia: ['nghia2', 'vongnghia'], chuong: ['demcui', 'nghia2', 'dauchanho'] };
  for (const k in al) { await click(`[data-pin="a:${k}"]`); await pick(al[k]);
    if (k === 'sau') { await click('[data-who=sau][data-al="0"]'); await p.waitForSelector('#al-sau .fb'); }
    await click(`[data-who=${k}][data-al="${k === 'chuong' ? 0 : 1}"]`);
    if (!await p.locator(`#al-${k} .stamp`).count()) throw Error('bảng giờ ' + k + ' không chốt được'); }
  await shot('bang-gio-xong', true);
  const form = async o => { await navTo('think'); await click('[data-t=ac]');
    for (const k of ['who', 'place', 'means']) if (o[k]) await p.locator(`.opts label:has(input[name="${k}"][value="${o[k]}"])`).click();
    if (o.t) await setTime('acc', T(o.t));
    for (const k of ['noi', 'dongco']) if (o[k]) { await click(`[data-fpick="${k}"]`); await pick([o[k]]); }
    await click('[data-act=accuse]'); };
  const fb = async re => { const t = await p.locator('.fb').textContent(); if (!re.test(t)) throw Error('lời đáp: ' + t); if (/Chương/.test(t) && !/anh Chương/.test(t)) throw Error('lộ tên: ' + t); };
  await form({}); await shot('buoctoi-thieu', true);
  await form({ who: 'tam', place: 'sanphoi', t: '00:45', means: 'van', noi: 'aobay', dongco: 'sachanh' }); await fb(/miệng lò còn có người|Trước một giờ/); await shot('buoctoi-sai1', true);
  await form({ t: '01:05' }); await fb(/01:05|hai phút đi bộ/);
  await form({ t: '01:20' }); await fb(/Sân phơi|chín phân/);
  await form({ place: 'buongkhuon', t: '02:10' }); await fb(/02:10|gần 2 giờ/);
  await form({ t: '01:20' }); await fb(/Vết sau gáy|xi măng/);
  await form({ means: 'mepbe' });
  for (const x of ['sau', 'tam', 'tham', 'nghia', 'ky', 'lua', 'nguoila', 'khongai']) { await form({ who: x }); const t = await p.locator('.fb').textContent(); if (t.length < 50) throw Error('lời đáp hời hợt cho ' + x); }
  await shot('buoctoi-ai', true);
  await form({ who: 'chuong', noi: 'duongdi' }); await fb(/./);
  await form({ noi: 'aobay', dongco: 'duongdi' }); await fb(/./);
  await form({ dongco: 'manhkhuon' });
  await p.waitForSelector('.final', { timeout: 4000 }); await shot('doichat-1', true);

  // ---- the showdown: a wrong card first, then withdraw, then the whole chain
  await click('[data-act=answer]'); await pick(['gianphoi']); await shot('doichat-sai-the', true);
  await click('[data-act=withdraw]'); if (!await p.locator('[data-act=accuse]').count()) throw Error('rút lời không về phiếu');
  await shot('rut-loi', true); await click('[data-act=accuse]'); await p.waitForSelector('.final');
  await p.reload(); await click('[data-act=resume]');
  const chain = ['aobay', 'baothachcao', 'dauchanho', 'sau4', 'demcui', 'solodem1', 'xerua', 'tukhuon', 'sachanh', 'manhkhuon', 'thubaotang', 'taybay'];
  for (let i = 0; i < chain.length; i++) { await click('[data-act=answer]'); await pick([chain[i]]);
    if (i === 3) await shot('doichat-giua', true);
    if (!await p.locator('.duel').count()) throw Error('mất màn đối chất ở bước ' + (i + 1)); }
  await shot('doichat-cuoi', true);
  await click('[data-act=end]'); await shot('thu-toi', true);
  await click('[data-act=end-next]');
  for (let i = 0; i < W.truth.steps.length - 1; i++) { if (i === 6) { await p.waitForTimeout(900); await shot('dung-lai'); } await click('[data-rep="1"]'); }
  await shot('dung-lai-cuoi', true); await click('[data-act=end-next]'); await shot('sau-dem-ay', true);
  await click('[data-act=end-next]'); await shot('tong-ket', true);
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('benchua.v1')));
  const miss = cards.filter(c => !st.cards.includes(c.id));
  await p.reload(); await click('[data-act=resume]'); if (!await p.locator('.ledger').count()) throw Error('kết thúc không được lưu');
  console.log(`${tag} ${w}x${h}: xong. ${shots} ảnh, ${checks} lần soi bố cục, lỗi trang ${errs.length}, yêu cầu mạng ${net.length}, thẻ bỏ sót ${miss.map(c => c.id).join(',') || 0}, buộc tội sai ${st.acc}, lập luận hỏng ${st.tries}`);
  errs.slice(0, 5).forEach(e => console.log('  LỖI', e)); [...issues].slice(0, 25).forEach(i => console.log('  ', i));
  await b.close(); return errs.length + net.length + issues.size + miss.length;
}
(async () => { const a = process.argv[3];
  let n = 0;
  if (!a || a === 'm') n += await run('dt', 390, 844, true);
  if (!a || a === 'd') n += await run('may', 1366, 800, false);
  if (!a || a === 's') n += await run('nho', 340, 640, true);
  console.log(n ? 'CÒN VẤN ĐỀ' : 'ĐẠT'); process.exit(n ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
