// Tests of the close-observation module with invented content: node ho-so/quan-sat.test.js
// Needs Playwright (NODE_PATH=$(npm root -g) if it is installed globally). No server and no network.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const at = f => path.join(__dirname, '..', f), Q = require(at('js/quan-sat.js'));

const pic = (w, h) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#9bb"/><g fill="#634">${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 137) % w}" cy="${(i * 211) % h}" r="${8 + i % 9}"/>`).join('')}</g></svg>`);
const make = (w, h, more) => Object.assign({
  n: 'Bức tranh thử', i: pic(w, h), w, h, alt: 'Một bức tranh thử có nhiều chấm tròn.', t: 'Bạn nhìn bức tranh.', gives: ['t1', 't2'],
  spots: [
    { id: 'a', x: 12, y: 10, r: 6, in: 'Góc trên bên trái', l: 'Chấm A', t: 'Chấm A có viền đậm.' },
    { id: 'b', x: 96, y: 40, r: 5, in: 'Mép bên phải', l: 'Chấm B', t: 'Chấm B bị khuyết.' },
    { id: 'c', x: 50, y: 97, r: 5, in: 'Mép dưới', l: 'Chấm C', t: 'Chấm C còn ướt.' },
    { id: 'd', x: 30, y: 70, r: 6, in: 'Nửa dưới bên trái', l: 'Chấm D', t: 'Chấm D nhạt màu.' } ],
  plain: [{ x: 70, y: 20, r: 6, in: 'Khoảng trống phía trên', t: 'Khoảng trống sạch sẽ.' }],
  thinks: [
    { id: 'q1', q: 'Chấm nào có trước?', opts: [['x', 'Kết luận X'], ['y', 'Kết luận Y'], ['z', 'Kết luận Z']], ok: 'y', by: [['a', 'b'], ['a', 'c']],
      wrongs: { x: 'Lý do X không đứng được.', z: { a: 'Viền đậm không hợp với Z.', '*': 'Lý do Z không đứng được.' } }, why: { d: 'Màu nhạt không nói gì về thứ tự.' }, miss: 'Hai chi tiết này còn hiểu theo nhiều cách.', g: 't1', n: 'Thẻ một', done: 'Chấm A có trước.' },
    { id: 'q2', q: 'Chấm nào có sau?', opts: [['x', 'Kết luận 1'], ['y', 'Kết luận 2'], ['z', 'Kết luận 3']], ok: 'x', by: [['c', 'd']],
      wrongs: { y: 'Lý do 2 không đứng được.', z: 'Lý do 3 không đứng được.' }, why: { a: 'Viền đậm không nói gì.', b: 'Chỗ khuyết không nói gì.' }, g: 't2', n: 'Thẻ hai', done: 'Chấm D có sau.' } ],
}, more);

let good = 0; const bad = [];
const ok = (what, cond, info) => { if (cond) good++; else { bad.push(what); console.log('  HỎNG  ' + what + (info === undefined ? '' : '  → ' + JSON.stringify(info))); } };
const wait = ms => new Promise(r => setTimeout(r, ms));

const shell = `<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${fs.readFileSync(at('css/quan-sat.css'), 'utf8')} body{margin:0;font:500 17px/1.5 sans-serif}main{padding:16px;max-width:1300px;margin:auto}.dai{height:900px}</style><p style="margin:0;height:60px">Đầu trang</p><main id="m"></main><div class="dai">Cuối trang</div>`;

async function open(b, o, data) {
  const c = await b.newContext(o), p = await c.newPage(); p.loi = [];
  p.on('pageerror', e => p.loi.push(e.message));
  await p.route('**/*', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: shell }));
  p.start = async () => {
    await p.goto('http://thu.local/'); await p.addScriptTag({ content: fs.readFileSync(at('js/quan-sat.js'), 'utf8') });
    await p.evaluate(d => { window.KQ = []; window.THAY = []; window.G = QuanSat.mo(document.getElementById('m'), d, { luu: 'thu', xong: r => KQ.push(r), thay: s => THAY.push(s.id) }); }, data);
    await wait(700); p.R = await p.locator('.qs-stage').boundingBox();
  };
  p.xy = (x, y) => [p.R.x + x / 100 * p.R.width, p.R.y + y / 100 * p.R.height];
  p.state = () => p.evaluate(() => G.trangThai());
  p.note = () => p.locator('.qs-note').innerText();
  await p.start(); return p;
}
// real touches, so that the browser decides by itself whether the page scrolls
async function drag(p, from, to, hold) {
  const s = await p.context().newCDPSession(p), pt = (x, y) => [{ x, y, id: 1 }], n = 12;
  await s.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(...from) }); if (hold) await wait(hold);
  for (let i = 1; i <= n; i++) { await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n) }); await wait(16); }
  const up = async () => { await s.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(350); };
  up.move = async (x, y) => { await s.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x, y) }); await wait(420); };
  return up;
}

(async () => {
  // ---- the data checker
  ok('dữ liệu mẫu hợp lệ', !Q.kiem(make(1000, 1400)).length, Q.kiem(make(1000, 1400)));
  const broken = make(1000, 1400); broken.spots[1].x = 13; broken.spots[1].y = 11; delete broken.thinks[0].wrongs.x; delete broken.thinks[0].miss; delete broken.thinks[1].why.a; broken.thinks[1].g = 'khong'; broken.spots[2].t = '';
  const found = Q.kiem(broken, new Set(['t1', 't2'])).join('\n');
  for (const w of ['cách nhau', 'kết luận sai x', 'thiếu miss', 'thiếu why cho chi tiết a', 'không có thẻ khong', 'c: thiếu t', 'gives phải là']) ok('kiem() bắt lỗi: ' + w, found.includes(w), found);
  const t = make(1, 1).thinks[0];
  ok('đủ chỗ dựa thì đúng', Q.judge(t, ['a', 'b'], 'y').ok && Q.judge(t, ['c', 'a'], 'y').ok && Q.judge(t, ['a', 'b', 'd'], 'y').ok);
  ok('chi tiết không liên quan được trả lời giống nhau dù kết luận đúng hay sai', JSON.stringify(Q.judge(t, ['a', 'd'], 'y')) === JSON.stringify(Q.judge(t, ['a', 'd'], 'x')));

  const b = await chromium.launch();
  const sizes = [['390 chạm', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 1000, 1400], ['768 chạm', { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true }, 1500, 1000], ['1366 chuột', { viewport: { width: 1366, height: 768 } }, 1500, 1000]];
  for (const [name, o, w, h] of sizes) {
    console.log(name); const data = make(w, h), touch = !!o.hasTouch, p = await open(b, o, data), say = (x, c, i) => ok(`${name}: ${x}`, c, i);
    const hit = async (x, y) => { if (touch) await p.touchscreen.tap(x, y); else { await p.mouse.move(x, y, { steps: 3 }); await p.mouse.click(x, y); } await wait(120); };
    say('không tràn ngang', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    say('tranh đúng tỉ lệ', Math.abs(p.R.width / p.R.height - w / h) < .02, p.R);
    say('tranh nằm gọn trong màn hình', p.R.x >= 0 && p.R.x + p.R.width <= o.viewport.width && p.R.y + p.R.height <= o.viewport.height, p.R);
    say('đếm đủ lúc đầu', (await p.locator('.qs-count').innerText()) === 'Còn 4 chi tiết');
    say('chưa thấy đủ thì chưa suy ra', !(await p.locator('[data-act=think]').count()));
    // looking where nothing is
    await hit(...p.xy(70, 20)); say('chỗ thường có lời riêng', (await p.note()).includes('Khoảng trống sạch sẽ'));
    await hit(...p.xy(60, 55)); say('chỗ trống có lời đáp', /không có gì|không thấy gì|bình thường/.test(await p.note()), await p.note());
    // 44 px: a point 21 px away from the centre still counts, also at the edges
    const c = data.spots[0]; await hit(p.xy(c.x, c.y)[0] + 15, p.xy(c.x, c.y)[1] + 15); say('chạm lệch 21 px vẫn thấy', (await p.state()).seen.join() === 'a', (await p.state()).seen);
    say('chi tiết có tên và mô tả', (await p.note()).includes('Chấm A có viền đậm'));
    say('bộ đếm giảm', (await p.locator('.qs-count').innerText()) === 'Còn 3 chi tiết');
    say('trình đọc màn hình nghe được', (await p.locator('.qs-live').textContent()).includes('Chấm A'), await p.locator('.qs-live').textContent());
    if (touch) {
      // the glass floats above the finger; letting go looks closely; the page stays still
      const top = await p.evaluate(() => scrollY), want = p.xy(30, 70), off = await p.evaluate(() => { const r = document.querySelector('.qs-lens').getBoundingClientRect(); return r.width / 2 + 34; });
      const finger = [want[0], want[1] + off], up = await drag(p, p.xy(60, 40), finger); await wait(350);
      const centre = async () => { const l = await p.locator('.qs-lens').boundingBox(); return [l.x + l.width / 2, l.y + l.height / 2]; };
      for (let i = 0; i < 4; i++) { const m = await centre(); finger[0] += (want[0] - m[0]) * .8; finger[1] += (want[1] - m[1]) * .6; await up.move(...finger); }
      say('ngón tay không che tâm kính', finger[1] - (await centre())[1] > 45, [finger, await centre()]);
      say('kéo kính thì trang không cuộn', await p.evaluate(() => scrollY) === top);
      await up(); say('nhấc tay thì nhìn kỹ chỗ dưới kính', (await p.state()).seen.includes('d'), (await p.state()).seen);
      const up2 = await drag(p, p.xy(50, 50), p.xy(50, 50 + 40)); await up2();
      const y0 = p.R.y + p.R.height + 90, up3 = await drag(p, [200, Math.min(y0, o.viewport.height - 20)], [200, y0 - 330]); await up3(); await wait(400);
      say('vuốt ngoài tranh thì trang vẫn cuộn', await p.evaluate(() => scrollY) > top + 60, await p.evaluate(() => scrollY));
      await p.evaluate(() => scrollTo(0, 0)); await wait(200); p.R = await p.locator('.qs-stage').boundingBox();
    } else {
      await p.mouse.move(...p.xy(30, 70), { steps: 5 }); await wait(900);
      say('dừng trên chi tiết thì vành kính ấm lên', await p.locator('.qs-glass.warm').count() === 1);
      const l = await p.locator('.qs-lens').boundingBox(), m = p.xy(30, 70); say('tâm kính ở đúng con trỏ', Math.hypot(l.x + l.width / 2 - m[0], l.y + l.height / 2 - m[1]) < 2);
      await p.mouse.click(...m); await wait(200);
    }
    // edges of the picture
    await hit(...p.xy(96, 40)); say('chi tiết ở mép phải', (await p.state()).seen.includes('b'));
    const g = await p.locator('.qs-lens').boundingBox(); say('kính ở mép vẫn nằm trong màn hình', g.x >= -2 && g.x + g.width <= o.viewport.width + 2, g);
    // help twice: wide light, then narrow light
    await p.click('[data-act=help]'); await wait(200); say('gợi ý bật vùng sáng', await p.locator('.qs-light.on').count() === 1); say('gợi ý không nói tên chi tiết', !(await p.note()).includes('Chấm C'), await p.note());
    const wide = await p.locator('.qs-light').getAttribute('style'); await p.click('[data-act=help]'); await wait(100); say('xin lần nữa thì vùng sáng hẹp lại', parseInt((await p.locator('.qs-light').getAttribute('style')).match(/circle (\d+)/)[1]) < parseInt(wide.match(/circle (\d+)/)[1]));
    await hit(...p.xy(50, 97)); await wait(500); say('thấy đủ thì vùng sáng tắt', await p.locator('.qs-light.on').count() === 0);
    say('mỗi chi tiết chỉ báo một lần', (await p.evaluate(() => THAY.join())) === (await p.state()).seen.join());
    // small areas: every button is big enough
    const small = () => p.evaluate(() => [...document.querySelectorAll('.qs button,.qs label')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).map(b => b.outerHTML.slice(0, 80)));
    say('nút đủ lớn (nhìn)', !(await small()).length, await small());
    // linking
    await p.click('[data-act=think]'); await wait(200); say('nút đủ lớn (suy ra)', !(await small()).length, await small());
    say('không tràn ngang khi suy ra', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    say('chưa chọn thì chưa nối', await p.locator('[data-act=link]').isDisabled());
    for (const id of ['a', 'd', 'b', 'c']) await p.click(`[data-pick=${id}]`);
    say('không chọn quá 3', await p.locator('[data-pick][aria-pressed=true]').count() === 3); say('nói rõ vì sao không chọn thêm được', (await p.locator('.qs-fb').innerText()).includes('nhiều nhất 3'));
    await p.click('[data-pick=b]'); await p.click('input[value=y]'); await p.click('[data-act=link]'); await wait(200);
    let fb = await p.locator('.qs-fb').innerText(); say('chi tiết không liên quan có lời riêng', fb.includes('Màu nhạt không nói gì'), fb); say('lời đáp không nói kết luận nào đúng', !/Kết luận Y|đúng/.test(fb), fb);
    await p.click('[data-pick=d]'); await p.click('[data-pick=c]'); await p.click('input[value=x]'); await p.click('[data-act=link]'); await wait(200);
    fb = await p.locator('.qs-fb').innerText(); say('kết luận sai có lời riêng', fb.includes('Lý do X không đứng được') && !/Kết luận Y/.test(fb), fb);
    await p.click('input[value=z]'); await p.click('[data-act=link]'); await wait(100); say('lời đáp theo chi tiết đã chọn', (await p.locator('.qs-fb').innerText()).includes('Viền đậm không hợp với Z'));
    say('nhớ số lần đã thử', (await p.locator('.qs-opts').innerText()).includes('đã thử 1 lần'));
    await p.click('[data-act=hint]'); fb = await p.locator('.qs-fb').innerText(); say('gợi ý suy luận không nói kết luận', fb.includes('Chấm A') && !/Kết luận/.test(fb), fb);
    await p.click('input[value=y]'); await p.click('[data-act=link]'); await wait(300);
    say('đúng thì ra thẻ', (await p.locator('.qs-card').innerText()).includes('Thẻ một')); say('báo ra ngoài đúng một lần', (await p.evaluate(() => JSON.stringify(KQ))) === '[{"id":"q1","the":"t1","chiTiet":["a","c"],"het":false}]', await p.evaluate(() => KQ));
    // reload: the same place, nothing announced again
    await p.click('[data-at="1"]'); await wait(100); await p.start();
    say('mở lại đúng chỗ đang dở', (await p.locator('.qs-q').innerText()) === 'Chấm nào có sau?', await p.locator('.qs-q').innerText()); say('mở lại không báo lại', await p.evaluate(() => KQ.length) === 0);
    for (const id of ['c', 'd']) await p.click(`[data-pick=${id}]`); await p.click('input[value=x]'); await p.click('[data-act=link]'); await wait(300);
    say('suy ra hết thì báo hết', await p.evaluate(() => KQ.length === 1 && KQ[0].het));
    await p.click('[data-act=look]'); await wait(300); say('xem lại tranh được', await p.locator('.qs-stage').isVisible() && await p.locator('.qs-pins i').count() === 4);
    await p.evaluate(() => G.dong()); say('đóng thì dọn sạch', await p.evaluate(() => !document.getElementById('m').children.length));
    say('không có lỗi JavaScript', !p.loi.length, p.loi); await p.context().close();
  }

  // ---- keyboard alone, less motion
  console.log('bàn phím'); {
    const p = await open(b, { viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' }, make(1500, 1000)), k = s => p.keyboard.press(s), say = (x, c, i) => ok('bàn phím: ' + x, c, i);
    await k('Tab'); say('tranh nhận phím', await p.evaluate(() => document.activeElement.className === 'qs-stage'));
    const centre = async () => { const l = await p.locator('.qs-lens').boundingBox(); return [l.x + l.width / 2, l.y + l.height / 2]; };
    const walk = async (x, y) => { const [tx, ty] = p.xy(x, y); for (let i = 0; i < 80; i++) { const [cx, cy] = await centre(), dx = tx - cx, dy = ty - cy; if (Math.hypot(dx, dy) < 20) return; const far = Math.max(Math.abs(dx), Math.abs(dy)) > 90 ? 'Shift+' : ''; await k(far + (Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'ArrowRight' : 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp')); await wait(30); } };
    await walk(12, 10); await wait(80); say('nghe tên vùng dưới kính', (await p.locator('.qs-live').textContent()).includes('Góc trên bên trái'), await p.locator('.qs-live').textContent());
    await k('Enter'); say('Enter để nhìn kỹ', (await p.state()).seen.includes('a'));
    say('ít chuyển động: không có gì chạy', await p.evaluate(() => document.getAnimations().length) === 0);
    await k('g'); await wait(80); say('gợi ý nói hướng', /kính lúp/.test(await p.note()), await p.note());
    for (let i = 0; i < 4 && (await p.state()).seen.length < 4; i++) { await k('g'); await k('g'); await wait(60); await k('Enter'); await wait(60); }
    say('xin gợi ý hai lần là tới nơi', (await p.state()).seen.length === 4, (await p.state()).seen);
    const tab = async sel => { for (let i = 0; i < 25; i++) { if (await p.evaluate(s => document.activeElement.matches(s), sel)) return true; await k('Tab'); } return false; };
    say('tới được nút Suy ra', await tab('[data-act=think]')); await k('Enter');
    say('tới được chi tiết', await tab('[data-pick=a]')); await k('Space'); say('chọn xong vẫn đứng ở nút đó', await p.evaluate(() => document.activeElement.dataset.pick === 'a'));
    await tab('[data-pick=b]'); await k('Space'); say('tới được kết luận', await tab('input[type=radio]')); await k('Space'); await k('ArrowDown'); say('phím mũi tên đổi kết luận', await p.evaluate(() => document.activeElement.value === 'y' && document.activeElement.checked));
    say('tới được nút Nối lại', await tab('[data-act=link]')); await k('Enter'); await wait(80); say('nối được bằng phím', !!(await p.state()).done.q1);
    say('không có lỗi JavaScript', !p.loi.length, p.loi); await p.context().close();
  }

  // ---- help that comes by itself, and the socket of the shared engine
  console.log('tự gợi ý, ổ cắm của máy chơi'); {
    const p = await open(b, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, make(1000, 1400, { help: 1 }));
    await wait(2200); ok('lâu không thấy gì thì tự bật vùng sáng', await p.locator('.qs-light.on').count() === 1);
    const r = await p.evaluate(d => { const log = []; G.dong(); const saved = {}; const h = QUAN_SAT.mount(document.getElementById('m'), d, { state: { v: 1, seen: ['a', 'b', 'c', 'd'], done: { q1: ['a', 'b'] }, tried: {}, hint: {}, mode: 'think', at: 1 }, save: s => Object.assign(saved, s), give: a => { log.push('give ' + a); return a; }, done: () => log.push('done'), pic: id => ({ src: id, w: 1000, h: 1400 }), say: () => {}, reduced: true });
      for (const s of ['[data-pick=c]', '[data-pick=d]', 'input[value=x]', '[data-act=link]']) document.querySelector(s).click(); const at = saved.done.q2; h.unmount(); return [log.join(), at.join(), document.getElementById('m').children.length]; }, make(1000, 1400));
    ok('ổ cắm: trao thẻ, báo xong, lưu, gỡ sạch', JSON.stringify(r) === '["give t2,done","c,d",0]', r); await p.context().close();
  }
  await b.close();
  console.log(`\n${good} điểm đạt, ${bad.length} điểm hỏng`); process.exit(bad.length ? 1 : 0);
})();
