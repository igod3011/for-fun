/* node dev/map-shot.js <outDir> <name:key=val,key=val> ...   screenshots of the diorama (SwiftShader).
   keys: h rain focus(id or id+id) pop(id) adv(ms after everything) size=p|l|WxH q ui=0 dist yaw pitch x z mark=id+id route=id+id  shows=1 (light show)   'sheet=<name>' 'cols=n' put all on one contact sheet, 'crop=1' crops the covered area away */
let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const fs = require('fs'), path = require('path'), out = process.argv[2]; let sheet = null, cols = 4, W = 390; fs.mkdirSync(out, { recursive: true });
const args = process.argv.slice(3).filter(a => { const m = /^(sheet|cols|w)=(.*)$/.exec(a); if (!m) return true; if (m[1] === 'sheet') sheet = m[2]; else if (m[1] === 'cols') cols = +m[2]; else W = +m[2]; return false; });
(async () => {
  const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), pages = {}, pics = [];
  for (const a of args) {
    const [name, q] = a.split(/:(.*)/), o = Object.fromEntries((q || '').split(',').filter(Boolean).map(x => x.split('='))), sz = o.size === 'l' ? [1280, 800] : /x/.test(o.size || '') ? o.size.split('x').map(Number) : [390, 844], key = sz + '|' + o.q + o.ui, t0 = Date.now(); let pg = pages[key];
    if (!pg) { pg = pages[key] = await br.newPage({ viewport: { width: sz[0], height: sz[1] } }); await pg.route(/^https?:/, r => r.abort()); pg.on('console', m => { if (/error|warning/.test(m.type()) && !/GPU stall|ERR_F|deprecated|Scripts "build|DPR/.test(m.text())) console.log(' [' + name + ']', m.text().slice(0, 1500)); }); pg.on('pageerror', e => console.log(' PAGE', e.stack.slice(0, 600))); await pg.goto('file://' + path.resolve(__dirname, 'map.html') + '?manual=1' + (o.ui === '0' ? '' : '&ui=1') + (o.q ? '&q=' + o.q : '')); await pg.waitForFunction('window.ready', null, { timeout: 45000 }); }
    const st = await pg.evaluate(async o => {
      const l = s => s.split(' ').length > 1 ? s.split(' ') : s.split('+'); map.route(null); map.mark(o.mark ? l(o.mark).map((id, i) => ({ id, n: i + 1, state: i < 1 ? 'xong' : i < 2 ? 'dang' : 'toi' })) : []); if (o.route) map.route(l(o.route)); map.setHour(o.h ? +o.h : 10, { ms: 0 }); map.setRain(+o.rain || 0); const f = o.focus && l(o.focus); map.focus(f ? f.length > 1 ? { ids: f } : f[0] : null, { ms: 0 });
      if (map._ && map._.view) { const v = {}; for (const k of ['dist', 'yaw', 'pitch', 'x', 'z']) if (o[k] !== undefined) v[k] = +o[k]; map._.view(v); } map.advance(400, 4); if (o.pop) map.pop(o.pop); if (o.adv || o.pop) map.advance(+o.adv || 900, Math.ceil((+o.adv || 900) / 50)); map.advance(16, 1); return map.stats();
    }, o);
    const buf = await pg.screenshot({ type: sheet ? 'jpeg' : 'png', quality: sheet ? 92 : undefined, clip: o.crop ? sz[0] < 700 ? { x: 0, y: 0, width: sz[0], height: Math.round(sz[1] * .56) } : { x: 0, y: 0, width: sz[0] - 440, height: sz[1] } : undefined });
    if (sheet) pics.push([name, buf.toString('base64')]); else fs.writeFileSync(path.join(out, name + '.png'), buf); console.log(name, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(st));
  }
  if (sheet) { const pg = await br.newPage({ viewport: { width: cols * W, height: 400 } }); await pg.setContent(`<body style="margin:0;background:#111;display:flex;flex-wrap:wrap;font:700 13px sans-serif;color:#fff">${pics.map(p => `<div style="width:${W}px;position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${p[1]}"><b style="position:absolute;left:5px;top:3px;text-shadow:0 0 3px #000">${p[0]}</b></div>`).join('')}`); await pg.waitForTimeout(200); await pg.screenshot({ path: path.join(out, sheet + '.png'), fullPage: true }); }
  await br.close();
})();
