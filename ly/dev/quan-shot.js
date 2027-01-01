/* node quan-shot.js OUT name "query" [w h dpr] [js to run before the picture] ; film: name ending in _film takes 8 frames */
const { chromium } = require('playwright'), path = require('path');
(async () => { const jobs = JSON.parse(process.argv[3]), out = process.argv[2], b = await chromium.launch();
  for (const j of jobs) { const w = j.w || 390, h = j.h || 844, p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: j.dpr || 1 }); p.on('pageerror', e => console.log(j.n, 'ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(j.n, m.text()));
    await p.goto('file://' + path.join(__dirname, 'quan.html') + '?shot&still&' + (j.q || '')); await p.evaluate(s => { q._step(.05, 60); if (s) (0, eval)(s); }, j.js || '');
    if (!j.film) await p.screenshot({ path: path.join(out, j.n + '.png'), clip: j.clip }); else { /* filmstrip composed in page */
      const url = await p.evaluate(({ n, dt, cols, z, crop }) => { const c = document.getElementById('c'), C = crop || [0, 0, c.width, c.height], o = document.createElement('canvas'); o.width = C[2] * z * cols + (cols - 1) * 4; o.height = (C[3] * z + 4) * Math.ceil(n / cols); const g = o.getContext('2d'); g.imageSmoothingEnabled = false; for (let i = 0; i < n; i++) { q._step(dt / 4, 4); g.drawImage(c, C[0], C[1], C[2], C[3], (i % cols) * (C[2] * z + 4), F = Math.floor(i / cols) * (C[3] * z + 4), C[2] * z, C[3] * z); } return o.toDataURL(); }, { n: j.film, dt: j.dt || .1, cols: j.cols || 4, z: j.z || 2, crop: j.crop }); require('fs').writeFileSync(path.join(out, j.n + '.png'), Buffer.from(url.split(',')[1], 'base64')); }
    if (j.stat) console.log(j.n, JSON.stringify(await p.evaluate(() => q.stats()))); await p.close(); }
  await b.close(); })();
