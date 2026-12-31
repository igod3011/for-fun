// node dev/app-shot.js outDir step...   env W,H,T
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), out = process.argv[2], steps = process.argv.slice(3);
const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', woff2: 'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +(process.env.W || 390), height: +(process.env.H || 844) }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('PAGE ERROR', e.message, (e.stack || '').split('\n')[1])); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader|three.js|404/i.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
  if (process.env.FAKE) await p.addInitScript(f => { const json = async () => JSON.parse(f); window.claude = { use: async n => n === 'sample' ? Object.assign(async () => ({ text: '' }), { json, limits: async () => ({ images: true }) }) : null }; }, process.env.FAKE);
  p.setDefaultTimeout(7000); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ready', null, { timeout: 40000 }); await p.waitForTimeout(1500); const pre = (process.env.T || 'a') + '-', shot = n => p.screenshot({ path: path.join(out, pre + n + '.png') }), W = +(process.env.WAIT || 1500);
  const over = async n => { const r = await p.evaluate(() => { const nd = document.getElementById('nd'), bad = []; if (nd.scrollWidth > nd.clientWidth + 1) bad.push('scroll ' + nd.scrollWidth); document.querySelectorAll('#to button,#to input').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height < 43.5 && e.id !== 'keo') bad.push(e.textContent.slice(0, 20) + ' ' + r.height); }); return bad.slice(0, 5); }); if (r.length) console.log(n, r); };
  for (const s of steps) { try {
    if (s === 'home') {} else if (s === 'mau') { await p.click('[data-do=mau]'); await p.waitForTimeout(W); }
    else if (s === 'moi') { await p.click('[data-do=moi]'); await p.fill('#hop [name=t]', 'Tôi, Đức, Hà, Long'); await shot('moi0'); await p.click('#hop [type=submit]'); await p.waitForTimeout(W); }
    else if (s === 'go') { await p.fill('#go textarea', '5 bia hơi 60k, lẩu 320k, nem chua rán 2 đĩa 90k, vat 8%'); await p.click('#go [type=submit]'); await p.waitForTimeout(W); }
    else if (s === 'an') { await p.click('[data-b=an]'); await p.waitForTimeout(400); await shot('an0'); await p.locator('[data-an]').nth(1).click(); await p.waitForTimeout(300); await p.locator('[data-chon]').nth(0).click(); await p.locator('[data-chon]').nth(2).click(); await p.waitForTimeout(W); }
    else if (s === 'dem') { await p.locator('[data-do=het]').click(); await p.locator('[data-an]').nth(0).click(); await p.click('[data-do=dem]'); await p.waitForTimeout(500); }
    else if (s === 'chia') { await p.click('#buoc [data-b=chia]'); await p.waitForTimeout(W); await p.evaluate(() => { const x = document.querySelector('[data-tra][aria-pressed=true]'); if (!x) document.querySelector('[data-tra]').click(); }); await p.waitForTimeout(500); }
    else if (s === 'qr') { await p.locator('[data-no]').first().click(); await p.waitForTimeout(400); if (await p.locator('#hop [name=bin]').count()) { await shot('tk'); await p.selectOption('#hop [name=bin]', '970422'); await p.fill('#hop [name=so]', '0123 456 789'); await p.click('#hop [type=submit]'); } await p.waitForSelector('#qr canvas'); await p.waitForTimeout(300); fs.writeFileSync(path.join(out, pre + 'card.png'), Buffer.from(await p.evaluate(() => document.querySelector('#qr canvas').toDataURL().split(',')[1]), 'base64')); }
    else if (s === 'tra') { await p.click('#da'); await p.waitForTimeout(W); } else if (s === 've') { await p.click('#ve'); await p.waitForTimeout(W); }
    else if (s === 'anh') { await p.setInputFiles('#anh', path.join(out, 'hd.png')); await p.waitForTimeout(2500); }
    else if (s === 'cao') await p.evaluate(() => { App.height(84); document.getElementById('nd').scrollTop = 0; }); else if (s === 'cuoi') await p.evaluate(() => { document.getElementById('nd').scrollTop = 9999; });
    await p.waitForTimeout(250); await over(s); await shot(s);
  } catch (e) { console.log(s, e.message.slice(0, 250)); await shot(s + '-loi'); } }
  await b.close(); srv.close();
})();
