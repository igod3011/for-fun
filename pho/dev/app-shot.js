// node dev/app-shot.js outDir  – drives the real page (local mode) and takes pictures
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || '/tmp', only = process.argv.slice(3);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html'))); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: 1, timezoneId: 'Asia/Ho_Chi_Minh', hasTouch: true });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('PAGEERROR', e.stack));
  const shot = async n => { await p.screenshot({ path: path.join(out, n + '.png'), timeout: 60000 }); console.log('shot', n); };
  const h = process.env.HOUR; const go = async f => { if (!only.length || only.includes(f.name)) { console.log('>>', f.name); try { await f(); } catch (e) { console.log('FAIL', f.name, e.message.slice(0, 400)); } } };
  if (process.env.SEED) { // pretend to be inside Claude: a database with documents, and a Claude that rewrites the sign
    const lib = fs.readFileSync(path.join(root, 'test/fake-db.js'), 'utf8');
    await p.addInitScript({ content: '{const exports={};' + lib + ';const D=exports.makeDb({docs:' + fs.readFileSync(process.env.SEED, 'utf8') + '});const sample=async()=>({text:"[]"});sample.json=async()=>{await new Promise(r=>setTimeout(r,700));return null};window.claude={use:async n=>n==="db"?D.api:n==="sample"?sample:null}}' });
  }
  if (process.env.NOW) await p.clock.setFixedTime(new Date(process.env.NOW));
  await p.goto(url); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout: 90000 });
  if (h) await p.evaluate(h => Pho.street.setHour(h), +h);
  const type = async s => { await p.fill('#t', s); await p.press('#t', 'Enter'); };
  await go(async function empty() { await p.waitForTimeout(3500); await shot('empty'); });
  await go(async function first() { await type('trưa ăn bún chả với Hùng 60k'); await p.waitForTimeout(2600); await shot('build1'); await p.waitForSelector('#say:not([hidden])',{timeout:40000}); await shot('built'); });
  await go(async function multi() { await type('chiều họp khách, tối đi bia hơi với hội bạn cũ'); await p.waitForTimeout(22000); await shot('multi'); console.log(await p.evaluate(() => JSON.stringify(Pho.store.entries.map(e => [e.day, e.type, e.sign, e.text])))); });
  if (only.includes('crud')) await go(async function crud() {
    const st = () => p.evaluate(() => Pho.store.entries.slice(-3).map(e => e.day + ' ' + e.type + ' ' + e.sign + ' | ' + e.text).join('\n') + '\nn=' + Pho.store.entries.length + ' pending=' + Pho.store.pending + ' mode=' + Pho.store.mode);
    const tap = async t => { await p.waitForSelector(`#acts button:text-is("${t}")`, { timeout: 30000 }); await p.click(`#acts button:text-is("${t}")`); await p.waitForTimeout(700); };
    await type('hôm qua cắt tóc 80k'); await p.waitForSelector('#say.toast:not([hidden])', { timeout: 30000 }); console.log('1 past day\n' + await st());
    await tap('Hoàn tác'); console.log('2 undone\n' + await st());
    await type('gọi mẹ'); await p.waitForSelector('#say.toast:not([hidden])', { timeout: 30000 });
    await p.waitForTimeout(1500); await p.touchscreen.tap(195, 560); await p.waitForTimeout(900); console.log('3 card:', await p.textContent('#say'));
    await tap('Phá tầng này'); console.log('4 removed\n' + await st());
    await tap('Xây lại'); await p.waitForTimeout(6000); console.log('5 restored\n' + await st());
    await p.touchscreen.tap(195, 560); await p.waitForTimeout(900); await tap('Sửa'); await type('gọi mẹ nói chuyện nửa tiếng'); await p.waitForTimeout(2500); console.log('6 edited\n' + await st());
    await type('hôm qua tôi làm gì?'); await p.waitForFunction(() => /Trước|×/.test(document.getElementById('acts').textContent)); console.log('7 ask:', await p.textContent('#say')); await shot('crud');
  });
  await go(async function walk() { for (let i = 0; i < 3; i++) { await p.evaluate(i => Pho.street.focus(Pho.street.focusIndex() - (i ? 3 : 1)), i); await p.waitForTimeout(6000); await shot('walk' + i); } });
  await go(async function sheet() { await p.click('#plate'); await p.waitForTimeout(700); await shot('sheet'); await p.keyboard.press('Escape'); });
  await go(async function demo() { await p.click('#plate'); await p.click('#sdemo'); await p.waitForTimeout(9000); await shot('demo'); });
  await go(async function ask() { await type('Lần cuối cắt tóc khi nào?'); await p.waitForTimeout(12000); await shot('ask'); await p.click('#acts button'); await p.waitForTimeout(9000); await shot('ask2'); await p.click('#acts .x'); });
  await go(async function city() { await p.click('#city'); await p.waitForTimeout(9000); await shot('city'); await p.click('#city'); await p.waitForTimeout(5000); });
  await go(async function loa() { await p.click('#loa'); await p.waitForTimeout(2500); await shot('loa'); });
  console.log(await p.evaluate(() => JSON.stringify(Pho.street.stats())));
  await b.close(); srv.close();
})();
