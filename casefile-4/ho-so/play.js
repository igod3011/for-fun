// SPOILERS in the pictures. A machine plays the whole game with the mouse, wrong answers included, at three sizes.
// node ho-so/play.js <output folder> [game folder] [390,768,1366,1920]
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), { read, covers, list, root } = require('./lib');
const out = process.argv[2] || path.join(root, '../.shots-play'), dir = process.argv[3] ? path.resolve(process.argv[3]) : root, D = read(dir);
const sizes = (process.argv[4] || '390,768,1366').split(',').map(Number); fs.mkdirSync(out, { recursive: true });
const card = Object.fromEntries(D.cards.map(c => [c.id, c])), HIGH = { 390: 844, 360: 740, 768: 1024, 1366: 768, 1920: 1080 };

// runs inside the page: what a careful eye would complain about
const audit = () => { const o = [], root = [...document.querySelectorAll('dialog[open]')].pop() || document.body, box = e => e.getBoundingClientRect(), name = e => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} “${e.textContent.trim().slice(0, 34)}”`;
  if (document.documentElement.scrollWidth > innerWidth + 1) o.push(`tràn ngang ${document.documentElement.scrollWidth}`);
  for (const e of root.querySelectorAll('button,input[type=range],summary,.opts label,textarea,input[type=search]')) { const q = box(e); if (q.width && !e.closest('.read') && (q.width < 43.5 || q.height < 43.5)) o.push(`nút nhỏ ${Math.round(q.width)}x${Math.round(q.height)} ${name(e)}`); }
  const text = [...root.querySelectorAll('*')].filter(e => !/^(svg|path|g|circle|rect|script|style)$/i.test(e.tagName) && !e.closest('svg,.sr,.watch') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && box(e).width);
  for (const e of text) { const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 15.99) o.push(`chữ ${s.fontSize} ${name(e)}`); if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && s.display !== 'inline' && s.overflowX === 'visible' && !e.closest('.spot,.tabs,.scale')) o.push('chữ tràn ' + name(e)); }
  for (const e of root.querySelectorAll('.pin,.bar,.doc,.evid,.gotcard,table,.btn,.time,.step')) { const p = (e.parentElement.closest('.panel,.evid,.ebody,.dbody,.dfoot,.bd,.sheet,main,.time') || document.body), q = box(e), k = box(p); if (q.width && (q.right > k.right + 1 || q.left < k.left - 1)) o.push('thò ra ngoài ' + name(e)); }
  const hit = (a, b, t) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > t && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > t;
  const pts = [...root.querySelectorAll('.spot i,.place i')].map(e => [e, box(e)]); pts.forEach((a, i) => pts.slice(0, i).forEach(b => hit(a[1], b[1], 1) && o.push(`hai điểm bấm chạm nhau: ${a[0].parentElement.getAttribute('aria-label')} / ${b[0].parentElement.getAttribute('aria-label')}`)));
  const nm = [...root.querySelectorAll('.place b,.pname')].map(e => [e, box(e)]); nm.forEach((a, i) => { const f = box(a[0].closest('.chart')); if (a[1].left < f.left - 1 || a[1].right > f.right + 1) o.push('tên nơi thò ra ngoài: ' + a[0].textContent); nm.slice(0, i).forEach(b => hit(a[1], b[1], 2) && o.push(`hai tên nơi đè nhau: ${a[0].textContent} / ${b[0].textContent}`)); pts.forEach(p => p[0].closest('.place') && p[0].parentElement !== a[0].parentElement && hit(a[1], p[1], 3) && o.push(`tên ${a[0].textContent} đè lên điểm khác`)); });
  const num = v => (v.match(/[\d.]+/g) || []).map(Number), lum = c => { const k = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * k[0] + .7152 * k[1] + .0722 * k[2]; };
  const flood = [201, 143, 71]; for (const e of text) { if (e.closest('.cover,.place,[disabled]') || e.matches('.pname')) continue; let q = e, bg = null; while (q && !bg) { const c = num(getComputedStyle(q).backgroundColor); if (c.length && (c[3] === undefined || c[3] > .9)) bg = c.slice(0, 3); q = q.parentElement; }
    const x = lum(num(getComputedStyle(e).color).slice(0, 3)), k = b => { const y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }; if (!bg) bg = flood; if (k(bg) < 4.5) o.push(`khó đọc ${k(bg).toFixed(1)} ${name(e)}`); }
  for (const i of document.images) if (i.getAttribute('src') && i.complete && !i.naturalWidth) o.push('ảnh hỏng ' + i.src.split('/').pop());
  for (const e of root.querySelectorAll('button')) if (!(e.getAttribute('aria-label') || e.textContent).trim()) o.push('nút không tên');
  return o; };

async function run(w) {
  const h = HIGH[w] || 800, touch = w < 900, b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage();
  p.setDefaultTimeout(5000); const errs = [], issues = new Map(); let shots = 0, picks = 0;
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => /^https?:/.test(r.url()) && errs.push('gọi mạng ' + r.url()));
  const look = async n => { for (const x of await p.evaluate(audit)) if (!issues.has(x)) issues.set(x, n); };
  const shot = async (n, full = true) => { await p.waitForTimeout(90); await look(n); shots++; await p.screenshot({ path: `${out}/${w}-${String(shots).padStart(3, '0')}-${n}.png`, fullPage: full && !await p.locator('dialog[open]').count() }); };
  const nav = async v => { await p.click(`.nav [data-go=${v}]`); }, state = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), D.ui.slot);
  const top = () => p.locator('dialog[open]').last();
  const pick = async ids => { await p.waitForTimeout(40); const d = top(); for (const id of ids) { const it = d.locator(`[data-sel="${id}"]`);
      if (!await it.count()) { if (picks++ % 2) { await d.locator('[type=search]').fill(card[id].n.replace(/<[^>]+>/g, '')); } else { await d.locator('[data-pm=by]').click(); for (let i = 0; i < 60 && !await it.count(); i++) { const g = d.locator('.grp[aria-expanded=false]').first(); if (!await g.count()) break; await g.click(); } } }
      if (!await it.count()) throw Error('không thấy đầu mối ' + id); await it.first().click(); const q = d.locator('[type=search]'); if (await q.count() && await q.inputValue()) await q.fill(''); }
    if (picks === 3) await shot('chon-dau-moi'); await look('chọn đầu mối'); await d.locator('[data-ok]').click(); };
  const chapter = async () => { for (let i = 0; i < 4 && await p.locator('.sheet').count(); i++) { await shot('chuong-' + (await state()).ch); await p.click('.foot .btn'); } };
  let pictured = new Set();
  // walk through every place and every person until nothing is left to press
  const roam = async () => {
    for (let again = 1; again;) { again = 0; await nav('map'); const st0 = (await state()).cards.length;
      for (const s of D.scenes) { await nav('map'); if (await p.locator(`.list [data-scene=${s.id}]`).count() === 0) continue; const cls = await p.locator(`.list [data-scene=${s.id}] small`).textContent(); if (/đã xem hết/.test(cls)) continue; await p.click(`.list [data-scene=${s.id}]`);
        if (await p.locator('dialog[open]').count()) { if (!pictured.has('khoa')) { pictured.add('khoa'); await shot('noi-chua-mo'); } await top().locator('[data-ok]').click(); continue; }
        if (!pictured.has(s.id)) { pictured.add(s.id); await shot('canh-' + s.id); }
        for (let i = 0; i < s.spots.length; i++) { const sp = p.locator(`.spot[data-spot="${i}"]`), li = p.locator(`.list [data-spot="${i}"]`); if (!await sp.count() && !await li.count()) { const k = p.locator('[data-spot="-1"]'); if (await k.count()) await k.click(); } if (!await sp.count()) continue; await sp.click(); if (await p.locator('#qs').count()) { await watch(s, s.spots[i]); if (await p.locator('[data-spot="-1"]').count()) await p.click('[data-spot="-1"]'); continue; }
          for (let j = 0; j < 9; j++) { const m = p.locator('[data-more]'); if (!await m.count()) break; await m.first().click(); } await look(`${s.id}.${i}`); if (i === 0 && !pictured.has(s.id + '+')) { pictured.add(s.id + '+'); await shot('canh-' + s.id + '-mo', w < 900); } } }
      for (const x of D.people) { await nav('folk'); if (!pictured.has('folk')) { pictured.add('folk'); await shot('nguoi'); } await p.click(`[data-talk=${x.id}]`); for (let i = 0; i < 40; i++) { const n = p.locator('.asks button:not(.old)'); if (!await n.count()) break; await n.first().click(); await look('hỏi ' + x.id); } if (!pictured.has(x.id)) { pictured.add(x.id); await shot('hoi-' + x.id); } }
      for (const x of D.people) for (let i = 0; i < x.breaks.length; i++) { const br = x.breaks[i], s = await state(); if (s.broke[`${br.on}#${i}`] || !s.cards.includes(br.on)) continue; const ev = br.with.find(c => s.cards.includes(c)); if (!ev) continue; await nav('folk'); await p.click(`[data-talk=${x.id}]`);
          const bad = s.cards.find(c => card[c].who !== x.id && !br.with.includes(c)); if (bad) { await p.click('[data-act=break]'); await pick([br.on]); await pick([bad]); await look('đối chất sai'); }
          await p.click('[data-act=break]'); await pick([br.on]); await pick([ev]); await shot(`doi-chat-${x.id}-${i}`); if (!(await state()).broke[br.on]) throw Error('đối chất không ăn: ' + br.on); again = 1; }
      if ((await state()).cards.length > st0) again = 1; }
  };
  const watch = async (s, sp) => { await p.waitForTimeout(150); await shot('quan-sat-' + sp.qs); const f = path.join(__dirname, 'quan-sat-choi.js'); if (fs.existsSync(f)) await require(f)(p, D.quansat[sp.qs], { shot, look }); };
  const setTime = (id, m) => p.locator(`[data-range="${id}"]`).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, m);
  const opts = q => q.ans.opts === 'people' ? D.people.map(x => x.id) : q.ans.opts.map(x => x[0]);

  await p.goto('file://' + path.join(dir, 'index.html')); await p.waitForTimeout(300); await shot('bia', false); await p.click('[data-act=start]'); await chapter(); await shot('ban-do');
  for (let guard = 0; guard < 60; guard++) {
    await roam(); const s = await state(), q = D.questions.find(x => !s.q[x.id] && x.ch <= s.ch && (!x.after || s.q[x.after]) && covers(x.need, new Set(s.cards))); if (!q) break;
    await nav('think'); const open = p.locator(`[data-q="${q.id}"]`); if (await open.getAttribute('aria-expanded') !== 'true') await open.click(); const t = p.locator(`[data-try="${q.id}"]`), a = q.ans;
    await t.click(); await look('chưa chọn gì'); const right = []; for (const g of q.need) right.push(g.find(c => s.cards.includes(c) && !right.includes(c)));
    if (right.includes(undefined)) throw Error('không ghép được ' + q.id);
    if (a.type === 'time') await setTime(q.id, a.min); else { const no = opts(q).find(x => !a.ok.includes(x)); if (no) await p.click(`label:has(input[name="${q.id}"][value="${no}"])`); }
    await p.click(`[data-pin="q:${q.id}"]`); await pick(right.slice(0, 1)); await t.click(); await shot('sai-' + q.id);
    if (a.type === 'time') { await setTime(q.id, a.max); await t.click(); await look(q.id); await setTime(q.id, a.ok[0]); } else await p.click(`label:has(input[name="${q.id}"][value="${a.ok[0]}"])`);
    if (right.length > 1) { await t.click(); await look(q.id + ' thiếu'); await p.click(`[data-pin="q:${q.id}"]`); await pick(right.slice(1)); }
    await t.click(); await p.waitForSelector('dialog [data-ok]', { timeout: 3000 }).catch(async () => { throw Error(`${q.id} không được nhận: ${await p.locator('.fb').textContent()}`); }); await shot('dung-' + q.id); await top().locator('[data-ok]').click(); await p.waitForTimeout(50); await chapter();
  }
  let s = await state(); const lost = D.cards.filter(c => !s.cards.includes(c.id)).map(c => c.id); if (lost.length) issues.set('không tìm thấy: ' + lost.join(', '), 'cả ván');
  if (Object.keys(s.q).length !== D.questions.length) throw Error('còn câu hỏi: ' + D.questions.filter(q => !s.q[q.id]).map(q => q.id));
  await nav('think'); await shot('suy-luan-xong'); await p.click('.tabs [data-t=al]');
  for (const a of D.alibis) { const right = []; for (const g of a.need) right.push(g.find(c => s.cards.includes(c) && !right.includes(c))); await p.click(`[data-pin="a:${a.who}"]`); await pick(right); await p.click(`[data-who="${a.who}"][data-al="${a.ok ? 0 : 1}"]`); await look('bảng giờ'); if (a === D.alibis[0]) await shot('bang-gio-sai'); await p.click(`[data-who="${a.who}"][data-al="${a.ok ? 1 : 0}"]`); await p.waitForTimeout(30); if (!(await state()).al[a.who]) throw Error('bảng giờ không nhận ' + a.who + ': ' + await p.locator(`#al-${a.who} .fb`).textContent()); }
  await shot('bang-gio'); await nav('hint'); await shot('goi-y'); for (let i = 0; i < 3; i++) { const x = p.locator('[data-act=hint]'); if (await x.count()) await x.click(); } await shot('goi-y-3');
  // the accusation: every wrong option once, then every wrong kind of proof, then the truth
  await nav('think'); await p.click('.tabs [data-t=ac]'); await p.click('[data-act=accuse]'); await shot('buoc-toi-thieu'); const A = D.accuse, say = p.locator('.fb');
  const put = async (f, v) => f.type === 'time' ? setTime('acc-' + f.id, v) : p.click(`label:has(input[name="acc-${f.id}"][value="${v}"])`); const fill = async () => { for (const k in A.cards) { const f = (await state()).form[k]; if (A.cards[k].ok.includes(f)) continue; await p.click(`[data-fpick="${k}"]`); await pick([A.cards[k].ok.find(c => s.cards.includes(c))]); } };
  for (const f of A.fields) await put(f, f.type === 'time' ? f.ok[0] : f.ok);
  let wrongs = 0; for (const f of A.fields) { const all = f.type === 'time' ? [f.min, f.max] : f.type === 'people' ? [...D.people.map(x => x.id), ...(f.more || []).map(x => x[0])] : f.opts.map(x => x[0]); for (const v of all) { if (v === f.ok) continue; await fill(); await put(f, v); await p.click('[data-act=accuse]'); wrongs++; const t = await say.textContent(); if (!t || /undefined|\{/.test(t)) throw Error(`buộc tội ${f.id}=${v}: ${t}`); await look('buộc tội'); if (wrongs === 3) await shot('buoc-toi-sai'); } await put(f, f.type === 'time' ? f.ok[0] : f.ok); }
  for (const k in A.cards) { await fill(); const no = s.cards.find(c => !A.cards[k].ok.includes(c)); await p.click(`[data-fpick="${k}"]`); await pick([no]); await p.click('[data-act=accuse]'); await look('buộc tội'); }
  await fill(); await shot('buoc-toi'); await p.click('[data-act=accuse]'); await p.waitForTimeout(60); if (!await p.locator('[data-act=answer]').count()) throw Error('lời buộc tội đúng không được nhận: ' + await say.textContent());
  for (let i = 0; i < D.final.steps.length; i++) { const st = D.final.steps[i], oks = st.need ? st.need.flat() : st.ok, no = Object.keys(st.nos || {}).find(c => s.cards.includes(c)) || s.cards.find(c => !oks.includes(c)); await shot('doi-mat-' + (i + 1)); await p.click('[data-act=answer]'); await pick([no]); await shot(`doi-mat-${i + 1}-sai`, false);
    if (i === 1) { await p.click('[data-go=map]'); await shot('tam-dung', false); await p.click('.duelnote .btn'); }
    let sel = []; if (st.need) for (const g of st.need) sel.push(g.find(c => s.cards.includes(c) && !sel.includes(c))); else sel = [st.ok.find(c => s.cards.includes(c))]; await p.click('[data-act=answer]'); await pick(sel); await p.waitForTimeout(40); if ((await state()).fin !== i + 1) throw Error('bước ' + st.id + ' không nhận ' + sel); }
  await shot('doi-mat-cuoi'); await p.click('[data-act=end]'); await shot('thu-nhan'); await p.click('[data-act=end-next]'); await shot('dung-lai'); for (let i = 1; i < D.truth.steps.length; i++) { await p.click('[data-rep="1"]'); await p.waitForTimeout(20); await look('dựng lại ' + D.truth.steps[i][0]); if (i % 5 === 0) { await p.waitForTimeout(1050); await shot('dung-lai-' + i, false); } }
  await p.click('[data-act=end-next]'); await shot('sau-do'); await p.click('[data-act=end-next]'); await shot('tong-ket');
  await b.close(); console.log(`${w}x${h}: chơi hết ván, ${shots} ảnh chụp, ${wrongs} lời buộc tội sai, ${errs.length} lỗi, ${issues.size} chỗ cần xem`);
  errs.slice(0, 10).forEach(e => console.log('  LỖI', e)); [...issues].slice(0, 40).forEach(([x, n]) => console.log(`  [${n}] ${x}`)); return errs.length + issues.size;
}
(async () => { let n = 0; for (const w of sizes) try { n += await run(w); } catch (e) { n++; console.log(`${w}: DỪNG`, e.message.split('\n').slice(0, 4).join(' ')); } console.log(n ? 'KHÔNG ĐẠT' : 'ĐẠT'); process.exit(n ? 1 : 0); })();
