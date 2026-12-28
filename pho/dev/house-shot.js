// node dev/house-shot.js [outDir] [shotName…]   renders the house harness; without names: everything plus the checks
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const out = process.argv[2] || '/tmp/pho-house', want = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const L = 4.4, SH = {}; // name: [w,h,set,night,view]
const P = [390, 844], W = [1280, 800];
[0, 1].forEach(n => { const s = n ? '_n' : '_d';
  SH['row1' + s] = [...W, 'row', n, [7, 5.5, 25, 10, 5.4]]; SH['row2' + s] = [...W, 'row', n, [27, 6.5, 27, 26, 7]]; SH['row3' + s] = [...W, 'row', n, [50, 4.5, 23, 46, 4.6]];
  [0, 2, 3, 5, 8, 10, 12, 13].forEach(i => SH['p' + i + s] = [...P, 'row', n, [i * L - 1.5, i === 5 ? 9 : 5, i === 5 ? 40 : 24, i * L, i === 5 ? 12 : 5.2]]);
  SH['ground1' + s] = [1600, 560, 'ground1', n, [15.4, 2.8, 20, 15.4, 2.6, 0, 26]]; SH['ground2' + s] = [1600, 560, 'ground2', n, [15.4, 2.8, 20, 15.4, 2.6, 0, 26]];
  SH['upper1' + s] = [1100, 1000, 'upper1', n, [6.6, 8.5, 31, 6.6, 8.6, 0, 30]]; SH['props' + s] = [1200, 1000, 'props', n, [8.8, 7, 32, 8.8, 7, 0, 30]]; SH['props2' + s] = [1700, 560, 'props2', n, [19.8, 2.8, 23, 19.8, 2.6, 0, 26]]; SH['props3' + s] = [1700, 560, 'props3', n, [19.8, 2.8, 23, 19.8, 2.6, 0, 26]];
  SH['edge' + s] = [1100, 1000, 'edge', n, [8.8, 11, 46, 8.8, 13, 0, 36]]; SH['gaps' + s] = [1500, 600, 'gaps', n, [11, 3, 20, 11, 2.8, 0, 26]]; SH['mood' + s] = [1200, 640, 'mood', n, [8.8, 4, 22, 8.8, 4.2, 0, 28]];
  SH['close' + s] = [900, 900, 'row', n, [1.2, 2.4, 9.5, .2, 2.6, 0, 38]]; SH['close2' + s] = [900, 900, 'row', n, [9.6, 7.5, 11, 8.8, 7, 0, 38]]; });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), pg = await b.newPage({ deviceScaleFactor: 1 });
  pg.on('console', m => { if (!/r150|ReadPixels|GPU stall/.test(m.text())) console.log('[' + m.type() + ']', m.text()); }); pg.on('pageerror', e => console.log('ERR', e.stack || e.message));
  await pg.goto('file://' + path.join(__dirname, 'house.html')); await pg.evaluate(() => boot); console.log('atlas', await pg.evaluate(() => JSON.stringify(Pho.House.info)));
  for (const k of Object.keys(SH)) { if (want.length ? !want.includes(k) : false) continue; const s = SH[k]; await pg.setViewportSize({ width: s[0], height: s[1] }); const i = await pg.evaluate(([set, n, v]) => { const ms = show(set); setNight(n); view(...v); return [draw(3), Math.round(Math.max(...ms) * 10) / 10]; }, [s[2], s[3], s[4]]); await pg.screenshot({ path: out + '/' + k + '.png' }); console.log(k, JSON.stringify(i)); }
  if (!want.length || want.includes('signs')) { await pg.setViewportSize({ width: 1640, height: 1330 }); await pg.evaluate(() => signSheet()); await pg.screenshot({ path: out + '/signs.png' }); await pg.evaluate(() => { document.getElementById('sheet').remove(); R3.domElement.style.display = ''; }); }
  if (!want.length || want.includes('check')) console.log('check', JSON.stringify(await pg.evaluate(() => {
    const o = {}, ls = SETS.row().concat(SETS.upper1()); show([]); draw(); const m0 = draw(); for (let k = 0; k < 6; k++) { show(ls); draw(); } o.live = draw(); show([]); const m1 = draw(); o.leak = [m0, m1];
    const t = []; for (let k = 0; k < 5; k++) ls.forEach(l => { const h = Pho.House.build(l); t.push(h.ms); h.dispose(); }); t.sort((a, b) => a - b); o.build = { median: t[t.length >> 1], p95: t[t.length * .95 | 0], max: t[t.length - 1] };
    const L3 = ls[2], h = Pho.House.build(L3, { dropId: L3.entries[4].id }); scene.add(h.group); h.drop.position.y = 4; view(0, 6, 28, 0, 7); o.drop = draw(); o.floors = h.floors; o.height = h.height; o.canvas = h.group.children.filter(m => m.name === 'sign').map(m => [m.material.map.image.width, m.material.map.image.height]); h.dispose(); const x = SETS.edge()[2], h2 = Pho.House.build(x); o.f12 = h2.floors.length; h2.dispose(); let v = 0; const h8 = Pho.House.build(SETS.edge()[1]); h8.group.traverse(m => { if (m.geometry) v += m.geometry.attributes.position.count; }); o.verts8 = v; h8.dispose(); return o; })));
  await b.close();
})();
