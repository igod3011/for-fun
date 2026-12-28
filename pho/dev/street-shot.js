/* node dev/street-shot.js <outDir> [name ...]   – screenshots of the street through SwiftShader. Q='mock&nolife' adds query flags. */
let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const fs = require('fs'), path = require('path'), out = process.argv[2] || '/tmp/pho-street', want = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const extra = process.env.Q ? '&' + process.env.Q : '';
const P = [390, 844], L = [1280, 760];
const J = { // name: [size, query, action]
  h7: [P, 'h=7'], h13: [P, 'h=13'], h18: [P, 'h=18'], h21: [P, 'h=21'], h21low: [P, 'h=21&q=low'], h21med: [P, 'h=21&q=medium'],
  tall: [P, 'h=18.6', ['f', 33]], two: [P, 'h=21', ['f', 36]], rain: [P, 'h=20', ['f', 27]], rainday: [P, 'h=14', ['f', 27]], joy: [P, 'h=16.5', ['f', 18]], tet: [P, 'h=9&tet=1', ['f', 30]], empty: [P, 'h=17.6&empty=1'],
  land18: [L, 'h=18', ['f', 30]], land21: [L, 'h=21', ['f', 30]], land13: [L, 'h=13', ['f', 30]],
  n1: [P, 'h=20&n=1', ['city']], n14: [P, 'h=20&n=14', ['city']], n14day: [P, 'h=10&n=14', ['city']], n330: [P, 'h=18.3&n=330', ['city']], n14land: [L, 'h=20&n=14', ['city']], n14spot: [P, 'h=20&n=14', ['cityspot']],
  a13: [P, 'h=19&n=14', ['f', 13]], a12: [P, 'h=19&n=14', ['f', 12]], a11: [P, 'h=19&n=14', ['f', 11]], a10: [P, 'h=19&n=14', ['f', 10]], a9: [P, 'h=19&n=14', ['f', 9]], a7: [P, 'h=10&n=14', ['f', 7]], mid: [P, 'h=19&n=14', ['m', 9.5]],
  t1: [P, 'h=19&n=14', ['t', 200]], t2: [P, 'h=19&n=14', ['t', 700]], t3: [P, 'h=19&n=14', ['t', 1010]], t4: [P, 'h=19&n=14', ['t', 1160]], t5: [P, 'h=19&n=14', ['t', 2600]],
  landlow: [L, 'h=21&q=low', ['f', 30]], talllow: [P, 'h=21&q=low', ['f', 33]], landrain: [L, 'h=20&rain=1', ['f', 30]],
  spot: [P, 'h=16', ['spot']], fly1: [P, 'h=19&n=800', ['fly', .25]], fly2: [P, 'h=19&n=800', ['fly', .5]], fly3: [P, 'h=19&n=800', ['fly', .78]], flys: [P, 'h=18.3', ['flys', .5]],
  city40: [P, 'h=21&n=40', ['city']], city800: [P, 'h=21&n=800', ['city']], cityday: [P, 'h=8&n=800', ['city']], citydusk: [P, 'h=18&n=800', ['city']], cityland: [L, 'h=20&n=800', ['city']], cityspot: [P, 'h=21&n=800', ['cityspot']],
  b1: [P, 'h=18.6', ['b', 640]], b2: [P, 'h=18.6', ['b', 800]], b3: [P, 'h=18.6', ['b', 1010]], b4: [P, 'h=18.6', ['b', 1130]], b5: [P, 'h=18.6', ['b', 1300]], b6: [P, 'h=18.6', ['b', 1900]], snap: [P, 'h=18.4', ['snap']], up: [P, 'h=20', ['up']],
};
let bad = 0; const say = (...a) => { if (bad++ < 3) console.log(...a); };
(async () => {
  const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  for (const n of want.length ? want : Object.keys(J)) {
    const [sz, q, act] = J[n], pg = await br.newPage({ viewport: { width: sz[0], height: sz[1] } }), t0 = Date.now(); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|ERR_FILE|deprecated with/.test(m.text())) say('  [' + n + ']', m.text().slice(0, 900)); }); pg.on('pageerror', e => say('  [' + n + '] PAGE', e.message));
    await pg.goto('file://' + path.resolve(__dirname, 'street.html') + '?manual=1&' + (/q=/.test(q) ? '' : 'q=high&') + q + extra); await pg.waitForFunction('window.ready', null, { timeout: 60000 });
    const r = await pg.evaluate(async act => { const go = (ms, f) => street.advance(ms, f); go(1000, 40); let url = null;
      if (act) { const k = act[0], v = act[1]; if (k === 'f') { street.focus(v, { animate: false }); go(1600, 60); } if (k === 'm') { street.focus(Math.floor(v), { animate: false }); go(1200, 40); const S = street._.S; S.drag = { moved: true }; S.x = v * 4.4; go(200, 12); } if (k === 't') { grow(); go(v, Math.ceil(v / 16)); }
        if (k === 'spot') { street.spotlight([lots[35].id, lots[33].id, lots[20].id]); street.focus(35); go(2600, 90); } if (k === 'fly') { street.focus(100); go(1900 * v, Math.ceil(60 * v)); } if (k === 'flys') { street.focus(26); go(1350 * v, 40); }
        if (k === 'city') { street.overview(true); go(2600, 60); } if (k === 'up') { street.overview(true); go(560, 20); } if (k === 'cityspot') { street.spotlight(lots.filter((l, i) => i % 17 === 3).map(l => l.id)); street.overview(true); go(3000, 70); }
        if (k === 'b') { street.focus(36, { animate: false }); go(1500, 50); grow(); go(v, Math.ceil(v / 16)); } if (k === 'snap') { const b = await street.snapshot(1080, 1350); url = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); } }
      return { st: street.stats(), log: log.slice(-5), url, mock: !!Pho.House.mock, life: !!Pho.Life }; }, act);
    if (r.url) fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(r.url.split(',')[1], 'base64')); else await pg.screenshot({ path: path.join(out, n + '.png') });
    delete r.url; console.log(n, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(r)); await pg.close();
  }
  await br.close(); if (bad) process.exit(1);
})();
