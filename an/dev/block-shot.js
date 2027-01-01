// node dev/block-shot.js outDir name[@query] ...   prefix P = 390x844 with top 64 + bottom 42%, L = 1280x800 right 460, F = full phone. DPR=2 EV=js
const { chromium } = require('playwright'), path = require('path'); const out = process.argv[2] || '/tmp', only = process.argv.slice(3);
const size = { '23': 'T=2&C=3&n=4', '33': 'T=3&C=3&n=6', '34': 'T=3&C=4&n=7', '44': 'T=4&C=4&n=8' };
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  for (const a of only.length ? only : ['P23', 'P33', 'P34', 'P44', 'L44']) { const [nm, ex] = a.split('@'), L = nm[0] === 'L', q = [size[nm.slice(1, 3)] || size['33'], L ? 'right=460' : nm[0] === 'F' ? '' : 'top=62&bot=371&panel=1', ex || ''].filter(Boolean).join('&');
    const p = await b.newPage({ viewport: L ? { width: 1280, height: 800 } : { width: 390, height: 844 }, deviceScaleFactor: +(process.env.DPR || 1) }); p.on('pageerror', e => console.log('ERR', e.message, (e.stack || '').split('\n').slice(1, 3).join('|'))); p.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall|ReadPixels|swiftshader|Automatic fallback|deprecated/i.test(m.text())) console.log(m.text().slice(0, 1800)); });
    await p.goto('file://' + path.join(__dirname, 'block.html') + '?manual=1&' + q); try { await p.waitForFunction('window.ready', null, { timeout: 20000 }); } catch (e) { console.log(nm, 'not ready'); await p.close(); continue; }
    const s = await p.evaluate(ev => { if (ev) (0, eval)(ev); block.advance(1000, 8); return block.stats(); }, process.env.EV || ''); console.log(nm, JSON.stringify(s)); await p.screenshot({ path: path.join(out, a.replace(/[^\w]+/g, '_') + '.png') }); await p.close(); }
  await b.close(); })();
