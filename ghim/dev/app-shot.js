// [W= H=] node dev/app-shot.js outDir step...   drives the real page
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2] || '/tmp', only = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0].replace(/\/$/, '/index.html'))); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const KB = `In March 2023, a bank with $209 billion in assets collapsed in two days.\n\nIt had put its customers' deposits into long-term bonds. When interest rates rose, those bonds lost value.\n\nThen customers started to leave. On March 9 alone, they tried to withdraw $42 billion.\n\nRegulators confirmed the bank was closed the next morning. Whether earlier warnings were ignored is still debated.\n\nThe lesson is simple: a bank can look healthy on Wednesday and be gone by Friday.`;
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 1366), height: +(process.env.H || 768) }, deviceScaleFactor: 1 });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|deprecated/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); }); p.on('pageerror', e => console.log('PAGEERROR', e.stack.slice(0, 600)));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/'); await p.waitForFunction(() => document.getElementById('boot').classList.contains('off'), null, { timeout: 50000 });
  const shot = async n => { await p.screenshot({ path: path.join(out, n + '.png'), timeout: 50000 }); console.log('shot', n); }, ready = () => p.waitForFunction(() => Ghim.app.film && document.getElementById('cho').hidden, null, { timeout: 50000 });
  const S = {
    async home() { await p.fill('#kb', KB); await p.waitForTimeout(500); await shot('home'); },
    async dung() { await p.fill('#kb', KB); await p.click('#dung'); await ready(); await p.waitForTimeout(500); console.log(await p.evaluate(() => JSON.stringify(Ghim.app.film.canh.map(c => [c.tu, c.den, c.may, c.mon.map(m => m.loai + ':' + (m.so || m.den || m.chu || m.vat || ''))])) + ' ' + Ghim.app.warns.length)); await shot('dung'); for (const i of (process.env.I || '1,2').split(',')) { await p.evaluate(i => Ghim.app.go(Ghim.app.film.canh[i].id), +i); await p.waitForTimeout(300); await shot('canh' + i); } },
    async mau() { await p.click(`[data-mau="${process.env.M || 1}"]`); await ready(); await p.waitForTimeout(300); for (const t of (process.env.T || '3,12,30').split(',')) { await p.evaluate(t => Ghim.app.seek(t), +t); await shot('t' + t); } },
    async bia() { await p.setViewportSize({ width: 1100, height: 640 }); await p.click(`[data-mau="${process.env.M || 0}"]`); await ready(); for (const t of process.env.T.split(',')) { const u = await p.evaluate(([t, w]) => { const b = Ghim.app.board; b.size(w, w * 9 / 16); for (let i = 0; i < 40; i++) b.ahead(); b.seek(t < 0 ? b.duration() + t : t); b.render(); return b.canvas.toDataURL('image/jpeg', .84); }, [+t, +(process.env.S || 960)]); fs.writeFileSync(path.join(out, 'm' + (process.env.M || 0) + '-' + t + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); console.log(t); } },
    async sua() { await p.click('.thu button'); await p.waitForTimeout(2500); await shot('sua'); await p.click('[data-a=khoanh]'); await p.click('#lui'); await p.click('#kho [data-k="9:16"]'); await p.waitForTimeout(600); await shot('doc'); }
  };
  for (const s of only) try { await S[s](); } catch (e) { console.log('FAIL', s, e.message.slice(0, 300)); }
  console.log(JSON.stringify(await p.evaluate(() => Ghim.app.board.stats()))); await b.close(); srv.close();
})();
