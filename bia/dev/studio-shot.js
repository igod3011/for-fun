/* node dev/studio-shot.js OUTDIR N WxH 'name={json spec}' ...   renders specs (opt key _alpha:'vat') to PNG, prints timings. Also a 168x94 copy. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [dir, n, wh, ...sp] = process.argv.slice(2), [w, h] = wh.split('x').map(Number); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 800, height: 600 } });
  let dem = 0; p.on('console', m => { const t = m.text(); if (dem < 4 && !/useProgram|deprecated|GPU stall|CLOSE_PATH/.test(t)) { dem++; console.log(t.slice(0, 900)); } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
  await p.goto('file://' + path.resolve(__dirname, 'studio.html') + '?im=1');
  await p.evaluate(([w, h]) => { window.S = Bia.Studio.create(document.getElementById('c'), { w, h }); }, [w, h]);
  for (const a of sp) {
    const i = a.indexOf('='), name = a.slice(0, i), spec = JSON.parse(a.slice(i + 1)); const t = Date.now();
    const r = await p.evaluate(async ([s, w, h, n]) => { const M = Bia.Studio.MAC; s.sang = Object.assign({}, M.sang, s.sang); s.nen = Object.assign({}, M.nen, s.nen); S.set(Object.assign({ do2: 'congtay', goc: { yaw: 0, pitch: 0, zoom: 1, x: .2, y: 0 }, trong: 0, hat: .35, mo: .35 }, s)); const c = await S.render(w, h, { samples: n, alpha: s._alpha || false }); const k = document.createElement('canvas'); k.width = 168; k.height = 94; const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 168, 94); return [c.toDataURL(), k.toDataURL(), JSON.stringify(S.box())]; }, [spec, w, h, +n]);
    fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(r[0].split(',')[1], 'base64')); fs.writeFileSync(path.join(dir, name + '_s.png'), Buffer.from(r[1].split(',')[1], 'base64')); console.log(name, Date.now() - t, 'ms box', r[2]);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
