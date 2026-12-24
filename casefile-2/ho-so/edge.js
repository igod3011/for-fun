// SPOILERS (only in the leak test at the end). Odd conditions: blocked storage, a damaged save, keyboard only,
// replaced and missing pictures, touch highlight, reduced motion, text contrast. node ho-so/edge.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os');
const root = path.join(__dirname, '..'), url = 'file://' + path.join(root, 'index.html');
let bad = 0; const t = (n, ok) => { console.log(ok ? 'đạt ' : 'HỎNG', n); if (!ok) bad++; };

(async () => {
  const b = await chromium.launch();

  // 1. the browser refuses localStorage: the game still runs and says so
  { const p = await b.newPage(), e = []; p.on('pageerror', x => e.push(x.message));
    await p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
    await p.goto(url); await p.click('[data-act=start]'); await p.click('[data-go=map]');
    await p.click('.list [data-scene=sanphoi]'); await p.click('.spot');
    t('chơi được khi trình duyệt chặn lưu trữ, có báo cho người chơi', !e.length && await p.locator('.warn').count() === 1); }

  // 2. a damaged save must not block the game, and must not be mistaken for blocked storage
  { const p = await b.newPage(), e = []; p.on('pageerror', x => e.push(x.message));
    await p.goto(url); await p.evaluate(() => localStorage.setItem('benchua.v2', '{"v":2,"on":1,"ch":'));
    await p.reload(); const started = await p.locator('[data-act=start]').count();
    await p.click('[data-act=start]'); await p.click('[data-go=map]');
    t('bản lưu hỏng: chơi lại từ đầu, không báo nhầm là bị chặn lưu', !e.length && started === 1 && await p.locator('.warn').count() === 0);
    // a save from a future version is ignored, not half-loaded
    await p.evaluate(() => localStorage.setItem('benchua.v2', JSON.stringify({ v: 9, on: 1, ch: 3 })));
    await p.reload(); const v9 = await p.locator('[data-act=start]').count() === 1;
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('benchua.v1', JSON.stringify({ v: 1, on: 1, ch: 3, cards: ['khamnghiem'] })); });
    await p.reload(); t('bản lưu của phiên bản khác thì bỏ qua', v9 && await p.locator('[data-act=start]').count() === 1); }

  // 3. one round trip using nothing but the keyboard
  { const p = await b.newPage(); await p.goto(url);
    const press = k => p.keyboard.press(k), until = async sel => { for (let i = 0; i < 80; i++) { if (await p.evaluate(s => document.activeElement.matches(s), sel)) return true; await press('Tab'); } return false; };
    let ok = await until('[data-act=start]'); await press('Enter');
    ok = ok && await until('[data-go=map]'); await press('Enter');
    ok = ok && await until('.list [data-scene=sanphoi], .place[data-scene=sanphoi]'); await press('Enter');
    ok = ok && await until('[data-spot="0"]'); await press('Enter');
    await p.waitForTimeout(60); ok = ok && await p.locator('#panel h2').count() === 1;
    await press('3'); await p.waitForTimeout(60); ok = ok && await p.locator('.cards button').count() > 0;
    ok = ok && await until('.cards button'); await press('Enter'); await p.waitForTimeout(60);
    ok = ok && await p.locator('dialog[open]').count() === 1;
    await press('Escape'); await p.waitForTimeout(120);
    ok = ok && await p.locator('dialog').count() === 0 && await p.evaluate(() => document.activeElement.matches('.cards button'));
    await press('4'); await p.waitForTimeout(60); ok = ok && await p.locator('.tabs, .think, h1').count() > 0;
    t('đi hết một vòng chỉ bằng bàn phím, Esc trả lại chỗ cũ', ok); }

  // 4. pictures: a replaced one is used, a missing one falls back to the drawing
  { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bc-'));
    for (const d of ['css', 'js', 'fonts', 'images']) fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true });
    fs.copyFileSync(path.join(root, 'index.html'), path.join(tmp, 'index.html'));
    fs.writeFileSync(path.join(tmp, 'images/bia.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="#a00"/></svg>');
    fs.writeFileSync(path.join(tmp, 'images/danh-sach.js'), 'window.ANH_THAY=["bia.svg","khong-co-that.png"];');
    const p = await b.newPage(); await p.goto('file://' + tmp + '/index.html'); await p.waitForTimeout(250);
    const cover = await p.locator('.cover img').getAttribute('src');
    await p.click('[data-act=start]'); await p.click('[data-go=map]'); await p.waitForTimeout(300);
    await p.click('.list [data-scene=sanphoi]'); await p.waitForTimeout(250);
    const drawn = await p.locator('.scene img').evaluate(i => i.src.slice(0, 10) + ':' + i.naturalWidth);
    t('ảnh thay vào được dùng, ảnh thiếu tự quay về tranh vẽ sẵn', cover === 'images/bia.svg' && /^data:image:\d{3,}$/.test(drawn));
    fs.rmSync(tmp, { recursive: true }); }

  // 5. tapping on a phone must not leave a highlighted button behind on the next screen
  { const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage();
    await p.goto(url); let n = 0;
    const lit = async () => { n += await p.evaluate(() => [...document.querySelectorAll('.list button,.btn:not(.go),.gotcard,.place')].filter(e => getComputedStyle(e).backgroundColor === 'rgb(232, 223, 201)').length); };
    await p.tap('[data-act=start]'); await p.tap('[data-go=map]'); await lit();
    for (const s of ['sanphoi', 'nhatren', 'lo']) { await p.tap(`.list [data-scene=${s}]`); await lit(); await p.tap('[data-spot="0"]'); await lit(); await p.tap('.head [data-go=map]'); await lit(); }
    t('chạm trên điện thoại không để lại nút sáng ở màn hình sau', !n); await c.close(); }

  // 5b. a card that has nothing to do with a statement gets the same kind of answer whether the statement is a lie or not
  { const { people } = require('./src/people'), { cards } = require('./src/cards'), p = await b.newPage(); await p.goto(url); await p.click('[data-act=start]'); await p.click('[data-go=map]');
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('benchua.v2'))); save.cards = cards.filter(c => c.who).map(c => c.id).concat('duongdi'); save.fresh = []; save.ch = 4;
    let odd = [], n = 0;
    for (const w of people) for (const c of cards.filter(c => c.who === w.id)) { const br = w.breaks.find(x => x.on === c.id); if (br && (br.with.includes('duongdi') || (br.near || {}).duongdi) || ((w.holds || {})[c.id] || []).includes('duongdi')) continue; n++;
      await p.evaluate(s => localStorage.setItem('benchua.v2', JSON.stringify(s)), save); await p.reload(); await p.click('[data-act=resume]'); if (!await p.locator('.nav').count()) await p.click('[data-go=map]');
      await p.click('.nav [data-go=folk]'); await p.click(`[data-talk=${w.id}]`); await p.click('[data-act=break]');
      const choose = async id => { const d = p.locator('dialog[open]').last(), it = d.locator(`[data-sel="${id}"]`); if (!await it.count()) await d.locator('[type=search]').fill(cards.find(x => x.id === id).n); await it.click(); await d.locator('[data-ok]').click(); };
      await choose(c.id); await choose('duongdi'); await p.waitForTimeout(40);
      const said = (await p.locator('.say').first().innerText()).replace(/\s+/g, ' ');
      if (!w.no.some(x => said.includes(x.replace(/\s+/g, ' ') + ' Thứ này không làm câu ấy sai.'))) odd.push(c.id + ': ' + said.slice(0, 160)); }
    t(`đối chất bằng vật không liên quan: ${n} lời khai, thật hay dối đều một kiểu đáp ${odd.slice(0, 3).join(' | ')}`, n > 20 && !odd.length); await p.close(); }

  // 5c. chapter 4 just opened: the accusation stays shut until the questions are answered, then until the seven statements are judged
  { const p = await b.newPage(); await p.goto(url); await p.click('[data-act=start]'); await p.click('[data-go=map]');
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('benchua.v2'))), seen = [];
    for (const q of [{}, { q8: 1, q9: 1, q10: 1 }]) { save.ch = 4; save.q = q; await p.evaluate(s => localStorage.setItem('benchua.v2', JSON.stringify(s)), save); await p.reload(); await p.click('[data-act=resume]'); if (!await p.locator('.nav').count()) await p.click('[data-go=map]');
      await p.click('.nav [data-go=think]'); await p.click('.tabs [data-t=ac]'); seen.push(await p.locator('[data-act=accuse]').count() + '|' + await p.locator('main, #app').first().innerText()); }
    t('buộc tội khóa cho tới khi trả lời hết câu hỏi và xét xong Bảng giờ', /^0\|[^]*trả lời hết các câu hỏi/.test(seen[0]) && /^0\|[^]*xét xong lời khai/.test(seen[1])); await p.close(); }

  // 6. reduced motion stops the embers
  { const p = await b.newPage({ reducedMotion: 'reduce' }); await p.goto(url);
    t('giảm chuyển động: than không thở', await p.locator('.ember').evaluate(e => getComputedStyle(e).animationName) === 'none'); }

  // 7. nothing in the files the player gets may give the answer away in plain text
  { const files = ['index.html', 'README.md', 'HUONG-DAN-ANH.md', 'css/style.css', 'js/app.js', 'js/data.js', 'images/danh-sach.js'].filter(f => fs.existsSync(path.join(root, f)));
    const leak = /mép bể|khuôn số 9|xô chú|giật cái|thùng gỗ|Conan|thủ phạm là/i;
    const hit = files.filter(f => leak.test(fs.readFileSync(path.join(root, f), 'utf8')));
    const data = fs.readFileSync(path.join(root, 'js/data.js'), 'utf8');
    const readable = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i.test(data);
    if (readable) hit.push('js/data.js còn chữ đọc được');
    t('không lộ lời giải trong tệp giao cho người chơi ' + (hit.length ? hit.join(', ') : ''), !hit.length); }

  // 8. text contrast on the colours the interface really uses
  { const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const cr = (a, z) => { const [x, y] = [lum(a), lum(z)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
    const ink = '#241A13', ink2 = '#5E4F3E', clay = '#A33F26', clay2 = '#7E2F1C', pine = '#24301F', ok = '#3A6B3C', bad2 = '#96351A';
    const paper = '#E8DFC9', sheet = '#F4EEDE', plaster = '#FBF7EA', sand = '#DCCFB0', glow = '#E2A32A';
    const pairs = [[ink, paper], [ink, sheet], [ink, plaster], [ink, sand], [ink2, paper], [ink2, sand], [ink2, sheet], [ink2, plaster],
      [clay, paper], [clay, sheet], [clay2, paper], [clay2, sand], [ok, paper], [bad2, paper], [bad2, sheet],
      ['#FBF7EA', pine], ['#FBF7EA', clay2], ['#E8DFC9', pine], [ink, glow]].map(([a, z]) => [a, z, cr(a, z)]);
    const low = pairs.filter(x => x[2] < 4.5);
    t('tương phản chữ thấp nhất ' + Math.min(...pairs.map(x => x[2])).toFixed(1) + ' ' + low.map(x => x.slice(0, 2)).join(' '), !low.length); }

  await b.close();
  console.log(bad ? `\nCÒN ${bad} VẤN ĐỀ` : '\nĐẠT'); process.exit(bad ? 1 : 0);
})();
