// Quick look at chosen screens. node shots.js <outdir> <w> <h> <json state patch> <list of steps "sel" ...>
const { chromium } = require('playwright'); const path = require('path');
(async () => { const [out, w, h, st, ...acts] = process.argv.slice(2); const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 600 });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CON', m.text()));
await p.goto('file://' + path.join(__dirname, '../index.html')); if (st && st !== '-') { await p.evaluate(s => localStorage.setItem('casefile.v1', s), st); await p.reload(); }
let i = 0; for (const a of acts) { if (a.startsWith('shot:')) { await p.waitForTimeout(250); await p.screenshot({ path: `${out}/${a.slice(5)}.png`, fullPage: a.includes('full') }); } else await p.click(a); }
await b.close(); })();
