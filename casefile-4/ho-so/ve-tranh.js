// Renders every picture of case 4 from src/tranh/*.js to images/ (progressive JPEG, about double size, neutral names) and the thumbnails.
// NODE_PATH=$(npm root -g) node ho-so/ve-tranh.js            everything
// NODE_PATH=$(npm root -g) node ho-so/ve-tranh.js canh vat   only these groups; --thu DIR writes PNG proofs and a contact sheet instead
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), dir = path.join(__dirname, 'src', 'tranh'), out = path.join(root, 'images');
const args = process.argv.slice(2), ti = args.indexOf('--thu'), thu = ti >= 0 ? args[ti + 1] : null, only = args.filter((a, i) => !a.startsWith('--') && (ti < 0 || i !== ti + 1));
const { tranh } = require('./src/tranh.js');
const mods = { canh: 'canh', quansat: 'quansat', nguoi: 'nguoi', bia: 'bia', vat: 'vat' }, all = {};
for (const k in mods) { const f = path.join(dir, mods[k] + '.js'); if (!fs.existsSync(f)) continue; const s = require(f); for (const id in s) all[id] = { svg: s[id], g: k }; }
const face = (n, f, st = 'normal', w = 400) => ['latin', 'vietnamese'].map(l => { const p = path.join(root, '..', 'casefile-3', 'fonts', f.replace('*', l)); return fs.existsSync(p) ? `@font-face{font-family:${n};font-style:${st};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(p).toString('base64')}) format('woff2');unicode-range:${l === 'latin' ? 'U+0000-00FF' : 'U+0100-1EFF,U+20AB'}}` : ''; }).join('');
const css = face('Playpen', 'playpen-sans-*-400-normal.woff2') + face('Plex', 'ibm-plex-mono-*-400-normal.woff2') + face('Literata', 'literata-*-400-normal.woff2') + face('Literata', 'literata-*-400-italic.woff2', 'italic');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage(); fs.mkdirSync(path.join(out, 'nho'), { recursive: true }); if (thu) fs.mkdirSync(thu, { recursive: true });
  const shot = async (body, w, h, s, file, q) => { const c = pg.context(); await pg.setViewportSize({ width: w, height: h }); await pg.setContent(`<style>${css}*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden;background:#888}svg{display:block}</style>${body}`); await pg.evaluate(() => document.fonts.ready); await pg.screenshot({ path: file, ...(q ? { type: 'jpeg', quality: q } : {}) }); };
  let sum = 0; const sheet = [];
  for (const id in all) { const a = all[id]; if (only.length && !only.includes(a.g) && !only.includes(id)) continue;
    const m = a.svg.match(/width="(\d+)" height="(\d+)">/), w = +m[1], h = +m[2], big = a.g === 'quansat' ? 2.1 : a.g === 'canh' ? 1.75 : w >= 1000 ? 1.4 : a.g === 'nguoi' ? 1.8 : 2;
    const at = (k, f, q) => shot(a.svg.replace(m[0], `width="${Math.round(w * k)}" height="${Math.round(h * k)}">`), Math.round(w * k), Math.round(h * k), 1, f, q);
    if (thu) { const f = path.join(thu, id + '.png'); await at(1, f); sheet.push([id, f, w, h]); continue; }
    const m2 = a.g === 'nguoi' && id.match(/^(.*)-(\d)$/), t = m2 ? { f: tranh[m2[1]].f + '-' + m2[2] } : tranh[id]; if (!t) { console.log('no name for', id); continue; }
    const f = path.join(out, t.f + '.jpg'); await at(big, f.replace('.jpg', '.png')); execFileSync('convert', [f.replace('.jpg', '.png'), '-sampling-factor', '4:2:0', '-interlace', 'Plane', '-strip', '-quality', '80', f]); fs.unlinkSync(f.replace('.jpg', '.png')); const kb = Math.round(fs.statSync(f).size / 1024); sum += kb; if (/^(vat|nguoi)/.test(t.f)) await at(320 / Math.max(w, h), path.join(out, 'nho', t.f + '.jpg'), 78); console.log(id, t.f, kb + ' KB'); }
  if (sheet.length > 1) { const H = 300, c = sheet.map(([id, f, w, h]) => `<figure style="margin:3px"><img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="height:${H}px;display:block"><figcaption style="font:14px sans-serif">${id}</figcaption></figure>`).join('');
    await pg.setViewportSize({ width: 1700, height: 400 }); await pg.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap;background:#ddd">${c}`); await pg.waitForTimeout(200); await pg.screenshot({ path: path.join(thu, 'tat-ca.png'), fullPage: true }); }
  if (!thu) console.log('sum', sum, 'KB'); await b.close();
})();
