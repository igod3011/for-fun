// [W=390 H=844] node dev/app-shot.js outDir step...   drives the real page
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || '/tmp', only = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html'))); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: 1, timezoneId: 'Asia/Ho_Chi_Minh', hasTouch: true });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|deprecated/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('PAGEERROR', e.stack.slice(0, 600)));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout: 50000 });
  const shot = async n => { await p.screenshot({ path: path.join(out, n + '.png'), timeout: 50000 }); console.log('shot', n, await p.evaluate(() => { const n = document.getElementById('nd'); return n.scrollWidth > n.clientWidth + 1 ? 'WIDE ' + n.scrollWidth : ''; })); };
  const S = {
    async home() { await p.waitForTimeout(1800); await shot('home'); },
    async tabs() { await p.evaluate(() => document.documentElement.style.setProperty('--to', '88%')); for (const t of ['visa', 'bay', 'tien', 'disney', 'an', 'choi', 'do']) { await p.evaluate(t => Hk.app.turn(t), t); await p.waitForTimeout(350); await shot('t-' + t); } },
    async stop() { await p.evaluate(() => { Hk.app.pick(3); }); await p.waitForTimeout(900); await p.click('[data-toi="0"]'); await p.waitForTimeout(2500); await shot('ride1'); await p.waitForTimeout(5000); await shot('ride2'); },
    async ngay() { const i = +(process.env.N || 0); await p.evaluate(i => Hk.app.pick(i), i); await p.waitForTimeout(1500); await shot('n' + i); await p.click('[data-do=chay]'); for (let k = 0; k < +(process.env.C || 5); k++) { await p.waitForTimeout(3300); await shot('n' + i + '-' + k); } },
    async chieu() { await p.evaluate(() => { Hk.app.pick(3); }); await p.waitForTimeout(500); await p.evaluate(() => { Hk.app.go(7, true); setTimeout(() => Hk.app.ride.skip(true), 2600); }); await p.waitForTimeout(3000); await shot('leonui'); await p.waitForTimeout(6000); await shot('peak'); await p.evaluate(() => { Hk.app.pick(0); Hk.app.go(3, true); }); await p.waitForTimeout(9500); await shot('temple'); },
    async edit() { await p.evaluate(() => Hk.app.pick(4)); await p.click('[data-toi="1"]'); await p.waitForTimeout(500); await p.click('[data-bo]'); await p.waitForTimeout(300); console.log(await p.textContent('#toast span'), await p.evaluate(() => Hk.app.st.ngay[4].join())); await p.click('#toast button'); console.log(await p.evaluate(() => Hk.app.st.ngay[4].join())); await p.evaluate(() => Hk.app.turn('choi')); await p.click('[data-vao=choihung]'); await p.waitForTimeout(300); await shot('them'); await p.click('[data-them^="4,"]'); await p.waitForTimeout(500); console.log(await p.evaluate(() => Hk.app.st.ngay[4].join() + ' ' + Hk.app.days[4].xong)); await shot('daThem'); await p.evaluate(() => Hk.app.pick(0)); await p.click('[data-do=cua]'); await p.waitForTimeout(300); await shot('cua'); await p.click('[data-cua="2027-05-06"]'); await p.waitForTimeout(300); console.log(await p.textContent('.dot')); }
  };
  for (const s of only.length ? only : Object.keys(S)) try { await S[s](); } catch (e) { console.log('FAIL', s, e.message.slice(0, 250)); }
  console.log(JSON.stringify(await p.evaluate(() => Hk.app.map.stats()))); await b.close(); srv.close();
})();
