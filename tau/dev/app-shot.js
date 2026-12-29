// [SEED=file.json] [HOUR=21] [W= H=] node dev/app-shot.js outDir [steps]   drives the real page; __skip moves the clock on
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || '/tmp', only = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html'))); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: 1, timezoneId: 'Asia/Ho_Chi_Minh', hasTouch: true });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|deprecated/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('PAGEERROR', e.stack));
  await p.addInitScript(() => { window.__skip = 0; const n = Date.now.bind(Date); Date.now = () => n() + window.__skip; });
  if (process.env.SEED) await p.addInitScript({ content: '{const exports={};' + fs.readFileSync(path.join(root, 'test/fake-db.js'), 'utf8') + ';const D=exports.makeDb({docs:' + fs.readFileSync(process.env.SEED, 'utf8') + '});window.claude={use:async n=>n==="db"?D.api:null}}' });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout: 60000 });
  if (process.env.HOUR) await p.evaluate(h => Tau.app.world.setHour(h), +process.env.HOUR); if (process.env.RAIN) await p.evaluate(r => Tau.app.world.setWeather({ rain: r, cloud: .9, fog: .3 }, { now: true }), +process.env.RAIN);
  const shot = async n => { await p.screenshot({ path: path.join(out, n + '.png'), timeout: 60000 }); console.log('shot', n, await p.evaluate(() => Tau.app.world.km().toFixed(2) + ' ' + document.body.className + ' ' + document.getElementById('noi').textContent)); };
  const skip = async m => { await p.evaluate(m => { window.__skip += m * 60000; }, m); await p.waitForTimeout(3000); };
  const go = async f => { if (!only.length || only.includes(f.name)) { try { await f(); } catch (e) { console.log('FAIL', f.name, e.message.slice(0, 300)); } } };
  await go(async function ga() { await p.waitForTimeout(2500); await shot('ga'); });
  await go(async function len() { await p.fill('#viec', 'Sửa BRD cho khách'); await p.click('#len'); await p.waitForTimeout(5000); await shot('len'); await skip(2); await shot('phut2'); });
  await go(async function giua() { await skip(10); await shot('giua'); await p.click('#dong', { force: true }); await p.waitForTimeout(900); await shot('nut'); await p.click('#tam'); await p.waitForTimeout(1500); console.log('paused', await p.textContent('#con')); await skip(5); console.log('after 5 min paused', await p.textContent('#con')); await p.click('#tam'); });
  if (only.includes('reload')) await go(async function reload() {
    const st = () => p.evaluate(() => JSON.stringify({ con: document.getElementById('con').textContent, body: document.body.className, km: +Tau.app.world.km().toFixed(1), cur: !!Tau.app.store.current(), n: Tau.app.store.trips().length, last: (Tau.app.store.trips().slice(-1)[0] || {}).den }));
    await skip(6); console.log('6 min', await st());
    const left = await p.evaluate(() => window.__skip); await p.addInitScript(l => { window.__skip = l + 60000; }, left); await p.reload(); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout: 40000 }); await p.waitForTimeout(1500); console.log('reloaded a minute later', await st());
    await p.mouse.click(200, 300); await p.click('#dong', { force: true }); await p.click('#xuong'); console.log(await p.textContent('#xuong')); await p.click('#xuong'); await p.waitForTimeout(1500); console.log('left early', await st(), await p.textContent('#toi'));
    await p.click('#len'); await skip(300); console.log('came back 5 h later', await st(), await p.textContent('#dh'));
  });
  if (only.includes('chang')) await go(async function chang() { // CH=km@hour,km@hour : the same seat at many places
    await p.fill('#viec', 'Dựng video'); await p.click('#len'); await p.waitForTimeout(800);
    for (const c of (process.env.CH || '130@6.3').split(',')) { const [k, h] = c.split('@').map(Number); await p.evaluate(([k, h]) => { const w = Tau.app.world, c = Tau.app.store.current(); w.setQuality('high'); w.setHour(h); Tau.Trip.elapsed = () => 60000 * 12; Object.assign(c, {}); Tau.app.force = k; const f = w.__set = w.__set || w.setKm; w.setKm = f; f(k); w.setKm = () => {}; }, [k, h]); await p.waitForTimeout(3500); await shot('k' + k); }
  });
  await go(async function den() { await skip(60); await p.waitForTimeout(4000); await shot('den'); await p.click('#nghi'); await p.waitForTimeout(600); console.log(await p.textContent('#nghi')); });
  await go(async function so() { if (await p.isVisible('#thoi')) await p.click('#thoi'); await p.waitForTimeout(800); await p.click('#bso'); await p.waitForTimeout(700); await shot('so'); await p.click('#dso .chinh'); await p.click('#bam'); await p.waitForTimeout(500); await shot('dat'); await p.click('#dcd .chinh'); });
  console.log(JSON.stringify(await p.evaluate(() => Tau.app.world.stats()))); await b.close(); srv.close();
})();
