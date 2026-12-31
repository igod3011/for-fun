/* node dev/ride-shot.js <outDir> <job> ...      contact sheets of the ride module on the plain stage (or real=1)
   job = kind:key=val,key=val
     ride:by=pha[,from=..,to=..,n=12,at=.1+.2,w=300,h=300,dist=12,yaw=.6,rel=1,pitch=.5,hour=12,quick=1,say=0]   filmstrip over the whole ride (n frames, or fractions of the way via at=)
     mood:[w,h,hour]        all emotes      idle:[n=8]     tiny:[px=60]     all vehicles + traveller at 60 px     page:by=,at=,size=p|l   one full-size screenshot */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
(async () => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  for (const job of process.argv.slice(3)) {
    const [kind, q] = job.split(/:(.*)/), o = Object.fromEntries((q || '').split(',').filter(Boolean).map(x => x.split('='))), t0 = Date.now(), full = o.size === 'l' ? [1280, 800] : o.size === 'p' ? [390, 844] : null, w = full ? full[0] : +o.w || 300, h = full ? full[1] : +o.h || 300;
    const pg = await br.newPage({ viewport: { width: w, height: h } }); await pg.route(/^https?:/, r => r.abort()); pg.on('pageerror', e => console.log('PAGE', e.stack.slice(0, 500))); pg.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall|ERR_F|deprecated|Scripts "build/.test(m.text())) console.log(m.text().slice(0, 900)); });
    await pg.goto('file://' + path.join(__dirname, 'ride.html') + '?manual=1' + (o.real ? '&real=1' : '') + (o.u ? '&u=' + o.u : '')); await pg.waitForFunction('window.ready');
    await pg.evaluate(o => { document.getElementById('p').style.display = 'none'; map.setHour(+o.hour || 12, { ms: 0 }); for (const k of ['dist', 'yaw', 'pitch', 'rel', 'fy', 'fov']) if (o[k] !== undefined) H[k] = +o[k]; }, o);
    const pics = [], snap = async n => { pics.push([n, (await pg.screenshot({ type: 'jpeg', quality: 93 })).toString('base64')]); };
    const run = (sec) => pg.evaluate(sec => { const R = !!new URLSearchParams(location.search).get('real'); const n = Math.max(1, Math.round(sec * 30)); if (R) map.advance(sec * 1000, n); else { for (let i = 0; i < n; i++) H.step(1 / 30); map.draw(); } const p = ride._peek(); return p && { st: p.stage, u: +p.u.toFixed(2) }; }, sec);
    if (kind === 'ride' || kind === 'page') {
      const info = await pg.evaluate(o => { const p = TRY[o.by]; window.done = null; ride.place(o.from || p[0], { quiet: true }); H.rel && (H.ry = 0); for (let i = 0; i < 3; i++) (map.tick ? H.step(1 / 30) : map.advance(33, 1)); const opt = { quick: !!o.quick }; if (o.say === '0') opt.say = false; ride.go(o.by, o.from || p[0], o.to || p[1], opt).then(r => window.done = r); if (H.rel) { const c = map.path(o.by, o.from || p[0], o.to || p[1]), a = c.getTangentAt(.5); H.ry = Math.atan2(a.x, a.z); } const k = ride._peek(); return k; }, o);
      const T = info.B + info.G + info.A, times = o.at ? o.at.split('+').map(x => x[0] === 'b' ? info.B * +x.slice(1) : x[0] === 'e' ? info.B + info.G + info.A * +x.slice(1) : info.B + info.G * +x) : Array.from({ length: +o.n || 12 }, (_, i) => (i + .5) / (+o.n || 12) * T); let now = 0;
      for (const t of times) { const s = await run(t - now); now += Math.max(1, Math.round((t - now) * 30)) / 30; await snap(s ? s.st + ' ' + s.u : 'end'); }
      console.log(o.by, JSON.stringify(info), 'done', JSON.stringify(await pg.evaluate(() => [window.done, errors, [...new Set(ride && sfxP.log)].join(' ')])));
    } else if (kind === 'mood') { await pg.evaluate(o => { H.dist = +o.dist || 9; H.pitch = +o.pitch || .3; ride.place('tst', { quiet: true }); }, o); await run(.6); for (const m of ['vui', 'met', 'doi', 'wow', 'lanh', 'so', 'no', 'chup']) { await pg.evaluate(([m, s]) => ride.emote(m, { say: s }), [m, !o.nosay]); await run(.3); await snap(m); await run(.75); await snap(m + ' 2'); await run(2); }
    } else if (kind === 'idle') { await pg.evaluate(o => { H.dist = +o.dist || 9; H.pitch = +o.pitch || .3; ride.place('tst'); }, o); for (let i = 0; i < (+o.n || 8); i++) { await run(i < 4 ? .12 : .9); await snap('idle ' + i); }
    } else if (kind === 'tiny') { for (const by of await pg.evaluate(() => Object.keys(TRY))) { const i = await pg.evaluate(([by, d, px]) => { H.dist = d; ride.go(by, ...TRY[by], { say: false }); return ride._peek(); }, [by, +o.dist || 9]); await run(i.B + i.G * .3); await snap(by); } }
    const cols = +o.cols || Math.max(1, Math.floor(1500 / w)), ow = Math.min(w, kind === 'tiny' ? +o.px || 60 : 9999), s = await br.newPage({ viewport: { width: Math.min(cols, pics.length) * ow, height: 100 } });
    await s.setContent(`<body style="margin:0;background:#111;display:flex;flex-wrap:wrap;font:700 12px sans-serif;color:#fff">${pics.map(p => `<div style="width:${ow}px;position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${p[1]}">${kind === 'page' ? '' : `<b style="position:absolute;left:4px;bottom:2px;text-shadow:0 0 3px #000">${p[0]}</b>`}</div>`).join('')}`); await s.waitForTimeout(150);
    await s.screenshot({ path: path.join(out, (o.name || kind + (o.by ? '-' + o.by : '')) + '.png'), fullPage: true }); await s.close(); await pg.close(); console.log(kind, o.by || '', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  await br.close();
})();
