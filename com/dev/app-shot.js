// node dev/app-shot.js outDir step...   env W,H,T,Q (query, e.g. nhanh=60)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = process.argv[2], steps = process.argv.slice(3);
const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', woff2: 'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: 1 }); p.setDefaultTimeout(9000);
  p.on('pageerror', e => console.log('PAGE ERROR', e.message, (e.stack || '').split('\n')[1])); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader|three.js|404/i.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?${process.env.Q || ''}`); await p.waitForFunction('window.ready', null, { timeout: 50000 }); await p.waitForTimeout(+(process.env.WAIT || 1500)); const pre = (process.env.T || 'a') + '-', shot = n => p.screenshot({ path: path.join(out, pre + n + '.png') });
  const over = async n => { const r = await p.evaluate(() => { const nd = document.getElementById('nd'), bad = []; if (nd.scrollWidth > nd.clientWidth + 1) bad.push('scroll ' + nd.scrollWidth); document.querySelectorAll('#to button,#hop button').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height < 43.5 && e.id !== 'keo') bad.push(e.textContent.slice(0, 20) + ' ' + r.height); }); return bad.slice(0, 5); }); if (r.length) console.log(n, r); };
  for (const s of steps) { try {
    if (s === 'chon') { for (const x of ['thitlon', 'trung', 'raumuong', 'cachua']) await p.click(`[data-nl=${x}]`); } else if (s === 'nghi') await p.click('[data-do=nghi]'); else if (s === 'bua') await p.click('[data-bua="0"]'); else if (s === 'bat') await p.click('[data-do=bat]');
    else if (/^lam\d+/.test(s)) { for (let i = 0; i < +s.slice(3); i++) { const q = p.locator('#chan .nut').first(); if (await q.count()) { await q.click(); await p.waitForTimeout(250); } else await p.waitForTimeout(700); } }
    else if (s === 'het') { const t0 = Date.now(); while (Date.now() - t0 < 80000) { if (await p.locator('[data-do=nghibua]').count()) break; const q = p.locator('#chan .nut'); if (await q.count()) await q.first().click().catch(() => {}); await p.waitForTimeout(300); } console.log('het', await p.evaluate(() => document.querySelector('#nd').innerText.slice(0, 120))); }
    else if (s === 'mon' || s === 'bep' || s === 'ca') await p.click(`[data-do=${s}]`); else if (s === 'cao') await p.evaluate(() => { document.querySelector('#nd').scrollTop = 9999; });
    await p.waitForTimeout(+(process.env.AF || 900)); await over(s); await shot(s);
  } catch (e) { console.log(s, e.message.slice(0, 250)); await shot(s + '-loi'); } }
  await b.close(); srv.close();
})();
