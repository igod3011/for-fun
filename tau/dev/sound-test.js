// node dev/sound-test.js [life|joints|cpu|long]  – no argument: everything except the 2-hour run ("long", about a minute or two)
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const what = process.argv[2] || 'all', on = n => what === n || what === 'all' && n !== 'long', js = f => path.join(__dirname, '../js', f);
const CUES = ['coi', 'chuyenbanh', 'phanh', 'loa', 'loa_noi', 'bam', 'dat', 'tra', 'giay', 'cham', 'sanga', 'sanga_tat', 'hanhtrinhxong', 'khong_co', 'constructor'];
(async () => {
  const br = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const page = async (init, blank) => { const p = await br.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (!/nominal range/.test(m.text())) p.errs.push(m.text()); }); if (init) await p.addInitScript(init); if (blank) { await p.goto('about:blank'); await p.addScriptTag({ path: js('route.js') }); await p.addScriptTag({ path: js('sound.js') }); } else await p.goto('file://' + path.join(__dirname, 'sound.html')); return p; };

  if (on('life')) {
    const poke = p => p.evaluate(async C => { const S = Tau.Sound, u = S.unlock(); S.update({ km: 3, S: NaN, speed: NaN, night: 9 }); S.update({}); S.update(); S.setMix({ tau: 9, mua: NaN }); S.setMix(); C.forEach(n => { S.play(n); S.play(n, { pan: 9, gain: -1, pitch: 0 }); }); S.duck(500); S.duck(); S.sleepFade(1); S.sleepFade(0); S.setMuted(true); S.setMuted(false);['tau_nguoc', 'sam', 'chuong', 'duongngang', 'x'].forEach(S.event); await new Promise(r => setTimeout(r, 300)); return [u, S.stats().state]; }, CUES);
    for (const [name, init] of [
      ['missing', () => { delete window.AudioContext; delete window.webkitAudioContext; }],
      ['constructor throws', () => { window.AudioContext = function () { throw new Error('blocked'); }; }],
      ['compressor throws', () => { BaseAudioContext.prototype.createDynamicsCompressor = function () { throw new Error('no'); }; }],
      ['resume rejects', () => { AudioContext.prototype.resume = function () { return Promise.reject(new Error('NotAllowed')); }; }],
      ['iOS interrupted', () => { Object.defineProperty(BaseAudioContext.prototype, 'state', { get: () => 'interrupted' }); AudioContext.prototype.resume = () => { throw new Error('InvalidState'); }; }],
      ['no StereoPanner', () => { BaseAudioContext.prototype.createStereoPanner = undefined; }],
      ['no gesture', null]]) { const p = await page(init); console.log(name.padEnd(24), JSON.stringify(await poke(p)), 'errors', p.errs.length, p.errs[0] || ''); assert(!p.errs.length); await p.close(); }

    const p = await page(); await p.click('text=Bật tiếng'); await p.waitForFunction(() => Tau.Sound.stats().state === 'running'); await p.waitForFunction(() => Tau.Sound.stats().pending === 0, null, { timeout: 30000 });
    const st = () => p.evaluate(() => Tau.Sound.stats()); console.log('warm', JSON.stringify(await st()));
    for (const n of CUES) await p.evaluate(n => Tau.Sound.play(n), n);
    await p.evaluate(() => { sp = 1; }); await p.waitForTimeout(1000);
    // hidden tab: no frames, no timers. The audio clock has to carry on alone
    await p.evaluate(() => { window.requestAnimationFrame = () => 0; for (let i = 1; i < 9999; i++) { clearInterval(i); clearTimeout(i); } });
    const a = await st(); await p.waitForTimeout(5000); const b = await st(); console.log('tab hidden 5 s: moved', (b.pos - a.pos).toFixed(1) + ' m at', (b.speed * 14).toFixed(1) + ' m/s, free', b.free, 'grains', b.grains, 'hits', b.hits);
    assert(b.free && Math.abs(b.pos - a.pos - b.speed * 14 * 5) < 6 && b.hits > 0 && b.speed > .9);
    await p.close();

    const q = await page(); await q.click('text=Bật tiếng'); await q.waitForFunction(() => Tau.Sound.stats().state === 'running'); const s2 = () => q.evaluate(() => Tau.Sound.stats());
    await q.evaluate(() => Tau.Sound.setMuted(true)); await q.waitForTimeout(800); const m = (await s2()).state; await q.evaluate(() => Tau.Sound.setMuted(false)); await q.waitForTimeout(500); console.log('muted →', m, ' unmuted →', (await s2()).state); assert.equal((await s2()).state, 'running'); assert.equal(m, 'suspended');
    await q.evaluate(() => Tau.Sound.sleepFade(.03)); await q.waitForTimeout(3000); const z = await s2(); await q.evaluate(() => Tau.Sound.unlock()); await q.waitForTimeout(300); const z2 = await s2(); await q.evaluate(() => Tau.Sound.sleepFade(0)); await q.waitForTimeout(500); const z3 = await s2();
    console.log('sleep →', z.state, z.asleep, ' a tap →', z2.state, ' sleepFade(0) →', z3.state); assert(z.asleep && z.state === 'suspended' && z2.state === 'suspended' && z3.state === 'running');
    assert(!q.errs.length, q.errs.join('\n')); await q.close();
  }

  if (on('joints')) {
    const p = await page(null, true), r = await p.evaluate(async () => {
      const sr = 24000, run = async (len, prof, frames, stop, back) => {   // prof(t) = speed 0..1.4 ; exact S by fine integration
        const N = len * 1000, X = new Float64Array(N + 1); X[0] = 30000; for (let i = 1; i <= N; i++) X[i] = X[i - 1] + 14 * prof((i - .5) / 1000) / 1000;
        const at = t => { const i = Math.min(N - 1, Math.floor(t * 1000)); return X[i] + (X[i + 1] - X[i]) * (t * 1000 - i); }, log = [];
        const c = new OfflineAudioContext(1, len * sr, sr), e = new Tau.Sound._Engine(c, { seed: 5, log: (ax, x, t, k) => { if (!k) log.push([ax, x, t]); } }); for (let i = 0; i < 6; i++) e.buf('tach' + i);
        const up = t => e.update({ S: at(t) + (back && t > back[0] ? back[1] : 0), km: at(t) / 1000, speed: prof(t), hour: 12 });
        up(0); e.frame(); let l = 0; for (const f of frames) { const t = Math.floor(f * sr / 128) * 128 / sr; if (t <= l || t > len - .1) continue; l = t; const live = !stop || t < stop[0] || t > stop[1]; c.suspend(t).then(() => { if (live) { up(t); e.frame(); } else e.pump(); c.resume(); }); }
        await c.startRendering();
        const inv = x => { let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (X[m] < x) a = m; else b = m; } return (a + (x - X[a]) / Math.max(1e-12, X[b] - X[a])) / 1000; };
        return { log, at, inv };
      };
      const fr = (len, fps, jit, r) => { const o = []; for (let t = 0; t < len;) { t += (1 / fps) * (1 + jit * (r() - .5)); if (r() < .004 && jit) t += .35; o.push(t); } return o; }, rnd = Tau.rng('khung hình');
      const out = {}, st = a => { a = a.map(Math.abs).sort((x, y) => x - y); return { n: a.length, median: +(a[a.length >> 1] * 1000).toFixed(2), p95: +(a[a.length * .95 | 0] * 1000).toFixed(2), max: +(a[a.length - 1] * 1000).toFixed(2) }; };
      const err = q => st(q.log.filter(l => l[2] > 3).map(l => l[2] - q.inv(l[1])));   // l[1] = where the reference axle is when this axle strikes
      const steady = [.3, .7, 1, 1.4]; for (const v of steady) { const q = await run(30, () => v, fr(30, 15, .8, rnd)); const t = q.log.filter(l => l[0] === 0 && l[2] > 3).map(l => l[2]), d = t.slice(1).map((x, i) => x - t[i] - 12.5 / 14 / v); out['steady ' + v + ' 15 fps, ms'] = { period: +(12.5 / 14 / v).toFixed(4), ...st(d) }; }
      const ease = t => .1 + 1.2 * (.5 - .5 * Math.cos(Math.min(1, t / 40) * Math.PI)); out['0.1 → 1.3 in 40 s, 60 fps, error ms'] = err(await run(55, ease, fr(55, 60, 0, rnd))); out['same, 15 fps, jitter, 350 ms hitches'] = err(await run(55, ease, fr(55, 15, .8, rnd)));
      const brk = t => Math.max(0, 1 - t / 30); out['braking to a stop, 15 fps'] = err(await run(34, brk, fr(34, 15, .5, rnd)));
      const h = await run(40, () => 1, fr(40, 15, .5, rnd), [10, 25], [25, 4321.7]), g = h.log.filter(l => l[0] === 0 && l[2] > 3).map(l => l[2]); out['no update() 10–25 s, then S jumps 4.3 km: gap between joints, ms from 893'] = st(g.slice(1).map((x, i) => x - g[i] - 12.5 / 14)); out.jointsHeard = [g.length, Math.round(37 * 14 / 12.5)];
      return out;
    });
    console.log(r); for (const k in r) if (r[k].max != null) assert(r[k].p95 < 8, k); assert(Math.abs(r.jointsHeard[0] - r.jointsHeard[1]) <= 1); assert(!p.errs.length, p.errs.join('\n')); await p.close();
  }

  if (on('cpu')) {
    const p = await page(null, true); console.log('cost of 40 s, 48 kHz stereo:', await p.evaluate(async () => { const o = {}; for (const [n, v] of Object.entries({ 'night, cruising': { km: 30, night: 1, hour: 23, speed: 1 }, 'rain': { km: 200, rain: 1, hour: 16, speed: 1 }, 'iron bridge': { km: 1196.1, bridge: 1, iron: true, hour: 9, speed: 1 }, 'tunnel': { km: 762, tunnel: 1, hour: 9, speed: 1 }, 'platform': { km: 319, station: 1, hour: 9, speed: 0 } })) { let best = 1e9; for (let k = 0; k < 3; k++) { const c = new OfflineAudioContext(2, 40 * 48000, 48000), e = new Tau.Sound._Engine(c, { seed: 1 }); Object.keys(Tau.Sound._recipes).forEach(e.buf); const st = t => { e.update({ ...v, km: v.km + t * v.speed * .014 }); e.frame(); }; st(0); for (let i = 1; i < 398; i++) c.suspend(Math.floor(i * 37.5) / 375).then(() => { st(c.currentTime); c.resume(); }); const t = performance.now(); await c.startRendering(); best = Math.min(best, performance.now() - t); } o[n] = (best / 400).toFixed(2) + '% of one core'; } return o; }));
    assert(!p.errs.length, p.errs.join('\n')); await p.close();
  }

  if (on('long')) {                                      // 2 h, 100 km, rain comes and goes, 17 h → 19 h, at 8 kHz so that it fits
    const p = await page(null, true);
    const r = await p.evaluate(async () => {
      const con = AudioNode.prototype.connect, dis = AudioNode.prototype.disconnect, set = new WeakSet(); let live = 0; AudioNode.prototype.connect = function () { if (!set.has(this)) { set.add(this); live++; } return con.apply(this, arguments); }; AudioNode.prototype.disconnect = function () { if (!arguments.length && set.has(this)) { set.delete(this); live--; } return dis.apply(this, arguments); };
      const L = 7200, c = new OfflineAudioContext(1, L * 8000, 8000), e = new Tau.Sound._Engine(c, { seed: 9 }), rows = []; e.warm(); let S = 60000, l = 0, mb = 0;
      const st = t => { const v = (t % 1500) < 1380 ? 1 : 0; S += v * 14 * (t - l); l = t; const km = S / 1000; let tunnel = 0, bridge = 0, iron = false; for (const f of Tau.FEATURES) if (S >= f.km * 1000 && S <= f.km * 1000 + f.len) { if (f.kind === 'ham') tunnel = 1; else { bridge = 1; iron = !!f.iron; } }
        e.update({ S, km, speed: v, hour: 17 + t / 3600, night: t > 4000 ? 1 : 0, rain: Math.max(0, Math.sin(t / 700)), tunnel, bridge, iron, station: v ? 0 : 1, wind: .4 }); e.pump(); e.slice(3); const q = e.stats(); mb = Math.max(mb, q.bytes); if (t % 600 < .25) rows.push([Math.round(t / 60) + ' min', 'nodes ' + live, 'grains ' + q.grains, 'hits ' + q.hits, 'cues ' + q.sfx, (q.bytes / 1e6).toFixed(1) + ' MB', q.segment, q.layers.join(' '), performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) + ' MB heap' : ''].join('  ')); if (t % 97 < .25) e.play(['dat', 'cham', 'loa', 'coi', 'phanh'][Math.floor(t / 97) % 5]); };
      st(0); for (let i = 1; i < L * 4 - 2; i++) c.suspend(i * .25 - (i * .25 % .016)).then(() => { st(c.currentTime); c.resume(); });
      const t = performance.now(), b = await c.startRendering(), d = b.getChannelData(0); let bad = 0, pk = 0; const m = []; for (let i = 0; i < d.length; i++) { const v = d[i]; if (!(v > -2 && v < 2)) bad++; if (v > pk) pk = v; if (i % 4800000 === 0) m.push(0); m[m.length - 1] += v * v; }
      return { rows, took: Math.round((performance.now() - t) / 1000) + ' s', maxMB: +(mb / 1e6).toFixed(1), bad, peak: +pk.toFixed(3), rmsPer10min: m.map(v => +(10 * Math.log10(v / 4800000)).toFixed(1)) };
    });
    console.log(r.rows.join('\n')); delete r.rows; console.log(r); assert(!r.bad && r.maxMB < 12); assert(!p.errs.length, p.errs.join('\n')); await p.close();
  }
  await br.close(); console.log('OK');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
