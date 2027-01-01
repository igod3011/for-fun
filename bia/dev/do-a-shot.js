/* node dev/do-a-shot.js out.png "id:key=val,key=val" ... [-w 640 -h 480 -n 16 -c columns]   many shots -> one sheet */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const a = process.argv.slice(2), out = a.shift(), D = { w: 640, h: 480, n: 16, c: 0 }, L = [];
  while (a.length) { const x = a.shift(); if (/^-[whnc]$/.test(x)) D[x[1]] = +a.shift(); else L.push(x); }
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage();
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) console.log('ERR', m.text().slice(0, 600)); }); p.on('pageerror', e => console.log('PAGE', String(e.stack).slice(0, 500)));
  await p.goto('file://' + path.join(__dirname, 'do-a.html') + '?bare=1'); await p.waitForFunction('window.ready', null, { timeout: 30000 });
  if (L[0] === 'all') { L.length = 0; L.push(...await p.evaluate(() => Object.keys(Bia.DO).filter(k => Bia.DO[k][2] === 'a' && Bia.Models[k]))); }
  const im = [];
  for (const s of L) { const [id, r] = s.split(/:(.*)/), o = { seed: 1, w: D.w, h: D.h, n: D.n }; (r || '').split(',').filter(Boolean).forEach(k => { const [x, y] = k.split('='); o[x] = y.includes('/') ? y.split('/').map(Number) : isNaN(+y) ? y : +y; }); const t = Date.now(); try { const q = await p.evaluate(([i, o]) => doa.shot(i, o), [id, o]); im.push([q.url, s + ' ' + q.tris]); console.log(s, q.tris + ' tris', 'build ' + q.ms + 'ms', 'total ' + (Date.now() - t) + 'ms', q.calls); } catch (e) { console.log('FAIL', s, String(e.stack).slice(0, 700)); } }
  if (im.length === 1) fs.writeFileSync(out, Buffer.from(im[0][0].split(',')[1], 'base64'));
  else if (im.length) { const u = await p.evaluate(async ([im, w, h, c]) => { c = c || Math.ceil(Math.sqrt(im.length)); const k = document.createElement('canvas'); k.width = w * c; k.height = h * Math.ceil(im.length / c); const g = k.getContext('2d'); g.font = '13px sans-serif'; g.fillStyle = '#9f9'; for (let i = 0; i < im.length; i++) { const e = new Image(); e.src = im[i][0]; await e.decode(); g.drawImage(e, i % c * w, Math.floor(i / c) * h); g.fillText(im[i][1].slice(0, 60), i % c * w + 6, Math.floor(i / c) * h + 15); } return k.toDataURL('image/png'); }, [im, D.w, D.h, D.c]); fs.writeFileSync(out, Buffer.from(u.split(',')[1], 'base64')); }
  await b.close();
})();
