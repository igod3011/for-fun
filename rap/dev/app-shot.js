// node dev/app-shot.js outDir step...   env W,H,T,WAIT,AF,FAKE
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = process.argv[2], steps = process.argv.slice(3);
const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', woff2: 'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: 1 }); p.setDefaultTimeout(9000);
  p.on('pageerror', e => console.log('PAGE ERROR', e.message, (e.stack || '').split('\n')[1])); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader|three.js|404/i.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
  if (process.env.FAKE) await p.addInitScript(f => { window.claude = { use: async n => n === 'sample' ? { json: async () => JSON.parse(f) } : null }; }, process.env.FAKE);
  await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ready', null, { timeout: 50000 }); await p.waitForTimeout(+(process.env.WAIT || 1500)); const pre = (process.env.T || 'a') + '-', shot = n => p.screenshot({ path: path.join(out, pre + n + '.png') }), js = s => p.evaluate(s => { const b = document.querySelector(s); if (!b) throw Error('no ' + s); b.click(); }, s);
  const over = async n => { const r = await p.evaluate(() => { const nd = document.getElementById('nd'), bad = []; if (nd.scrollWidth > nd.clientWidth + 1) bad.push('scroll ' + nd.scrollWidth); document.querySelectorAll('#to button,#hop button').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height < 43.5 && e.id !== 'keo' && !e.dataset.cau) bad.push(e.textContent.slice(0, 20) + ' ' + r.height); }); return bad.slice(0, 5); }); if (r.length) console.log(n, r); };
  for (const s of steps) { try {
    if (s === 'nha') {} else if (s === 'hay' || s === 'chan') await js(`[data-mau=${s}]`); else if (/^cho\d+/.test(s)) await p.waitForTimeout(+s.slice(3) * 1000); else if (s === 'het') await js('[data-do=het]'); else if (s === 'ca') await js('[data-xem=ca]'); else if (s === 'cuoi') await p.evaluate(() => { document.querySelector('#nd').scrollTop = 420; }); else if (s === 'sua') { await js('[data-sua]'); } else if (s === 'nho') { await js('#nho'); await p.waitForSelector('.cach'); } else if (s === 'cat') await js('#cat'); else if (s === 'cao') await p.evaluate(() => App.height(84));
    await p.waitForTimeout(+(process.env.AF || 900)); await over(s); await shot(s);
  } catch (e) { console.log(s, e.message.slice(0, 250)); await shot(s + '-loi').catch(() => {}); } }
  await b.close(); srv.close();
})();
