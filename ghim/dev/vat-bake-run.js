/* node dev/vat-bake-run.js <outdir> [ids...] : renders objects to png pairs; then python packs them into js/vat.js (dev/vat-pack.py) */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = process.argv[2], ids = process.argv.slice(3), N = +(process.env.N || 40);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
  await p.goto(`http://127.0.0.1:${srv.address().port}/dev/vat-bake.html`); await p.waitForFunction('window.Ghim&&Ghim.bakeReady'); const all = await p.evaluate('Ghim.bakeIds'); console.log(all.length, (await p.evaluate('G=Ghim.VAT')).filter(x => !all.includes(x)));
  for (const id of ids.length ? ids : all) { const t = Date.now(); try { const u = await p.evaluate(([i, n]) => Ghim.bake(i, n), [id, N]); fs.writeFileSync(path.join(out, id + '.png'), Buffer.from(u.split(',')[1], 'base64')); console.log(id, Date.now() - t); } catch (e) { console.log(id, 'FAIL', e.message.slice(0, 300)); } }
  await b.close(); srv.close();
});
