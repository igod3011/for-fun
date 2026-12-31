// node dev/app-shot.js outDir step...   env W,H,NOW
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = process.argv[2], steps = process.argv.slice(3);
const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', woff2: 'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), W = +(process.env.W || 390), H = +(process.env.H || 844), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message, (e.stack || '').split('\n')[1])); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader/i.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
  if (process.env.SEED) await p.addInitScript(s => { if (!localStorage.getItem('nhacotet')) localStorage.setItem('nhacotet', JSON.stringify({ q: {}, docs: s })); }, JSON.parse(process.env.SEED));
  await p.goto(`http://127.0.0.1:${srv.address().port}/?now=${process.env.NOW || '2027-01-20T10:00'}`); await p.waitForFunction('window.ready', null, { timeout: 40000 }); await p.waitForTimeout(1500); const pre = (process.env.T || 'a') + '-', shot = n => p.screenshot({ path: path.join(out, pre + n + '.png') });
  const over = async n => { const r = await p.evaluate(() => { const nd = document.getElementById('nd'), bad = []; if (nd.scrollWidth > nd.clientWidth + 1) bad.push('scroll ' + nd.scrollWidth); nd.querySelectorAll('button,input').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height < 43.5) bad.push(e.textContent.slice(0, 20) + ' ' + r.height); }); return bad.slice(0, 5); }); if (r.length) console.log(n, r); };
  for (const s of steps) { try {
    if (s === 'nha') { await shot(s); } else if (s === 'tick') { await p.click('[data-tick="v03"],[data-tick="v05"]'); await p.waitForTimeout(1500); await shot('tick1'); await p.waitForTimeout(5000); await shot('tick2'); }
    else if (s === 'mo') { await p.locator('[data-mo]').first().click(); await p.waitForTimeout(300); await shot(s); } else if (s === 'nguoi') { await p.click('#bnha'); await p.waitForTimeout(300); await shot(s); await p.click('#hop [type=submit]'); }
    else if (s === 'xem') { await p.click('#lich'); await p.waitForTimeout(4000); await shot('xem1'); await p.waitForTimeout(9000); await shot('xem2'); await p.click('#thoi'); await p.waitForTimeout(+(process.env.VE || 2500)); await shot('xem3'); }
    else if (s === 'them') { await p.click(`[data-t=lixi]`); for (const [t, n, k] of [['Bin', '50k', '1'], ['Các cháu nhà bác', '100', '3']]) { await p.click('[data-do=lixi]'); await p.fill('#hop [name=ten]', t); await p.fill('#hop [name=tien]', n); await p.fill('#hop [name=so]', k); await p.click('#hop [type=submit]'); } await p.waitForTimeout(200); await shot(s); }
    else { await p.click(`[data-t=${s}]`); await p.evaluate(() => App.height(84)); await p.waitForTimeout(500); await over(s); await shot(s); }
    if (s === 'viec') await over(s);
  } catch (e) { console.log(s, e.message.slice(0, 200)); await shot(s + '-loi'); } }
  await b.close(); srv.close();
})();
