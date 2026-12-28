// node dev/life-shot.js [outDir] [name...]   screenshots of the life harness
const { chromium } = require('playwright'), path = require('path');
const out = process.argv[2] || '/tmp', only = process.argv.slice(3);
const C = (a, b, c, d) => [a, b, c, d].map(h => parseInt(h, 16));
const st = (h, o = {}) => ({ h, ...o });
const shots = {
  p8: st(8), p13: st(13), p18: st(18.2), p22: st(22), p3: st(3), prain: st(9, { rain: 1 }), pnrain: st(20, { rain: 1 }), ptet: st(10, { tet: 1 }),
  l8: st(8, { land: 1 }), l18: st(18.2, { land: 1 }), l22: st(22, { land: 1 }), l3: st(3, { land: 1 }), ltet: st(10, { land: 1, tet: 1 }), lrain: st(17, { land: 1, rain: 1 }),
  A: { sheet: [{ key: 'wave', mask: 9 }, { key: 'wave', mask: 14, c: C('1f4fa3', 'e0784a', '17a354', '2b2d38') }, { key: 'ninja', mask: 1, c: C('8fd0c4', 'f08fb0', 'f3f0e6', '7a4fa0') }, { key: 'ninja', mask: 2, c: C('f2e6c9', '8fb6e8', 'e2413c', 'c04a72') }, { key: 'family', c: C('c8281e', 'f4f1e6', '2f7ad1', 'c79be0') }, { key: 'xeom', mask: 1 }], cols: 3 },
  B: { sheet: [{ key: 'water' }, { key: 'balloons' }, { key: 'peach' }, { key: 'kumquat' }, { key: 'fridge' }, { key: 'poncho', mask: 2, c: C('c8281e', 'f2c21f', 'f3f0e6', 'e2413c') }], cols: 3 },
  C: { sheet: [{ key: 'poncho', mask: 1, c: C('1f4fa3', '2f9e6b', 'e2413c', 'e2413c') }, { key: 'xichlo', dist: 1 }, { key: 'aodai', c: C('2b6d4f', 'fbfaf5', 'ffffff', 'b06fc0') }, { key: 'flowers', amp: .36, ph: 1, c: C('0', '5a4fa0', '0', 'f7f1ea') }, { key: 'banhmi', amp: .32, ph: 1, c: C('0', '59627a', '0', '0') }, { key: 'ganh', mask: 1, amp: .33, ph: 1, c: C('0', '8a5bb0', '0', 'f7f1ea') }], cols: 3, w: 2.8 },
  D: { sheet: [{ key: 'man', mask: 8, amp: .42, ph: 1.2 }, { key: 'woman', mask: 8, amp: .42, ph: 1.2, c: C('f2b83c', 'f4f1e6', '0', 'e2577f') }, { key: 'woman', mask: 4, amp: .42, ph: 2.5, c: C('f2b83c', '7fb2e0', 'e2413c', '6d4a9c') }, { key: 'ba', amp: .42, ph: 1.2, c: C('0', 'b0528a', '0', '0') }, { key: 'kid', amp: .55, ph: 1.2, sc: .64, c: C('0', 'f0c23c', 'e8232f', '33405c') }, { key: 'pets', mask: 1, amp: .36, ph: 1, sc: 2.5, c: C('0', 'e08a35', 'fff6e6', '0') }, { key: 'pets', mask: 2, sc: 2.5, yaw: -.8, c: C('0', '2a262a', 'f4f1ea', '0') }, { key: 'pets', mask: 4, sc: 1.8, c: C('0', 'd79a53', 'f3e6d0', '0') }], cols: 4, w: 2.2, hh: 2.6 },
  E: { sheet: [{ key: 'trada', mask: 1 }, { key: 'trada', mask: 3 }, { key: 'cotuong', mask: 1 }, { key: 'dacau' }], cols: 2, w: 3.6, hh: 2.7 },
  F: { sheet: [{ key: 'ngu' }, { key: 'sweeper', amp: .2, ph: 1 }, { key: 'sparrow', sc: 6 }, { key: 'sparrow', sc: 5, fly: 1 }], cols: 2, w: 3.4, hh: 2.4 },
};
for (const k of ['A', 'B', 'C', 'D', 'E', 'F']) shots[k + 'f'] = { sheet: shots[k].sheet, cols: shots[k].cols, w: shots[k].w, hh: shots[k].hh, a: .75 };
for (const k of ['A', 'C', 'E', 'F']) shots[k + 'n'] = { sheet: shots[k].sheet, cols: shots[k].cols, w: shots[k].w, hh: shots[k].hh, h: 22 };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const n of only.length ? only : Object.keys(shots)) {
    const s = shots[n], p = await b.newPage({ viewport: s.sheet ? { width: 1200, height: 800 } : s.land ? { width: 1300, height: 640 } : { width: 390, height: 844 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall|deprecated/.test(m.text())) console.log(m.text().slice(0, 1500)); });
    await p.goto('file://' + path.join(__dirname, 'life.html') + `?still=1&h=${s.h || 12}&rain=${s.rain || 0}&tet=${s.tet || 0}&dpr=${s.sheet ? 1 : s.land ? 1 : 2}&seed=${s.seed || 3}&q=${process.env.Q || 'high'}&x=${s.x || 0}`);
    const info = await p.evaluate(s => { if (s.sheet) { H.sheet(s.sheet, s); return { build: H.life.stats.buildMs }; } H.step(s.t || 14); const t = performance.now(); H.step(10); const ms = (performance.now() - t) / 300; return { ms, ...H.render() }; }, s);
    console.log(n, JSON.stringify(info)); await p.screenshot({ path: path.join(out, n + '.png') }); await p.close();
  }
  await b.close();
})();
