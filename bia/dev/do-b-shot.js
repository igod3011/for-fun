/* node do-b-shot.js out.jpg "oto,oto:2.2:.1:.5,nguoi/chay" [w h samples cols]   item = id[/pose|#lod][:yaw:pitch:dist:x:y:z] */
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const [out, items, w, h, n, cols] = process.argv.slice(2);
  const list = items.split(',').map(s => { const p = s.split(':'), o = {}; let id = p[0]; if (id.includes('#1')) { o.lod = 1; id = id.replace('#1', ''); } const q = id.split('/'); if (q[1]) o.pose = q[1]; if (p[1]) o.yaw = +p[1]; if (p[2]) o.pitch = +p[2]; if (p[3]) o.dist = +p[3]; if (p[4]) o.at = [+p[4], +p[5], +p[6]]; return [q[0], o]; });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), pg = await b.newPage();
  pg.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall|ERR_FILE/.test(m.text())) console.log(m.text().slice(0, 600)); }); pg.on('pageerror', e => console.log('PAGEERROR', e.message, (e.stack || '').split('\n')[1]));
  await pg.goto('file://' + path.join(__dirname, 'do-b.html'));
  const t = Date.now(), r = await pg.evaluate(([l, c, w, h, n]) => sheet(l, c, w, h, n), [list, +cols || Math.min(3, list.length), +w || 480, +h || 400, +n || 10]);
  fs.writeFileSync(out, Buffer.from(r.url.split(',')[1], 'base64')); for (const s of r.st) console.log(JSON.stringify(s)); console.log('shots', Date.now() - t, 'ms'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
