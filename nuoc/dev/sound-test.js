// node dev/sound-test.js – contract, lifecycle, missing/blocked WebAudio, node leaks, memory (about 50 s)
const { chromium } = require('playwright'), path = require('path'), assert = require('assert'), url = 'file://' + path.join(__dirname, 'sound.html');
(async () => {
  const br = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const page = async init => { const p = await br.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (!/InvalidState|not allowed to start/.test(m.text())) p.errs.push(m.text()); }); if (init) await p.addInitScript(init); await p.goto(url); return p; };
  const poke = p => p.evaluate(async () => {
    const S = Nuoc.Sound, junk = ['khong_co', 'constructor', '', null, undefined, {}, 7]; S.flow({ vao: 1, ra: .5, muc: .5, can: .2 }); S.music(true); S.play('pop'); const u = S.unlock();
    [undefined, null, NaN, 9, -3, 'x'].forEach(x => { S.flow(x); S.flow({ vao: x, ra: x, muc: x, can: x, day: x }); }); S.names.concat(junk).forEach(n => { S.play(n); S.play(n, { pan: 9, gain: -1, pitch: 0 }); S.play(n, null); S.prepare(n); S.music(n); });
    [true, false, true].forEach(S.music); S.duck(500); S.duck(0); S.duck(); S.session('playback'); S.session(); S.setMuted(true); S.setMuted(false); S.unlock(); await new Promise(r => setTimeout(r, 500)); return [u, S.stats().state]; });
  for (const [name, init] of [
    ['missing', () => { delete window.AudioContext; delete window.webkitAudioContext; }], ['constructor throws', () => { window.AudioContext = function () { throw new Error('blocked'); }; }],
    ['createDynamicsCompressor throws', () => { AudioContext.prototype.createDynamicsCompressor = BaseAudioContext.prototype.createDynamicsCompressor = function () { throw new Error('no'); }; }],
    ['resume rejects', () => { AudioContext.prototype.resume = function () { return Promise.reject(new Error('NotAllowed')); }; }],
    ['iOS interrupted', () => { Object.defineProperty(BaseAudioContext.prototype, 'state', { get: () => 'interrupted' }); AudioContext.prototype.resume = () => { throw new Error('InvalidState'); }; }],
    ['no StereoPanner', () => { BaseAudioContext.prototype.createStereoPanner = undefined; }], ['no gesture', null]]) { const p = await page(init), r = await poke(p); console.log(name.padEnd(34), JSON.stringify(r), 'errors', p.errs.length, p.errs[0] || ''); assert(!p.errs.length); await p.close(); }

  const p = await page(), st = () => p.evaluate(() => Nuoc.Sound.stats()), wait = ms => p.waitForTimeout(ms), until = (f, t) => p.waitForFunction(f, null, { timeout: t || 8000 }); let s;
  assert.deepEqual(await p.evaluate(() => 'luong voi dong giot day can vit keo tick pop page bao'.split(' ').filter(n => Nuoc.Sound.names.indexOf(n) < 0)), []);
  await p.evaluate(() => { const S = Nuoc.Sound; S.flow({ vao: 1, ra: 1, muc: 1, can: 0 }); S.music(true); });        // asked before the first touch
  await p.click('button:text-is("tick")'); const t0 = Date.now(); await until(() => { const s = Nuoc.Sound.stats(); return s.state === 'running' && s.mus > 0 && s.loops === 9; }); console.log('everything asked before unlock plays after', Date.now() - t0, 'ms');
  await until(() => Nuoc.Sound.stats().pending === 0, 30000); s = await st(); console.log('warm', (s.bytes / 1e6).toFixed(1) + ' MB', s.buffers, 'buffers after', Date.now() - t0, 'ms'); const f0 = s.fill; await wait(1500); s = await st(); console.log('vessel fills', f0, '->', s.fill); assert(s.fill > f0);
  await p.evaluate(() => { const S = Nuoc.Sound; S.flow(null); S.music(false); }); await wait(9000);
  await p.evaluate(() => { window.live = 0; const c = AudioNode.prototype.connect, d = AudioNode.prototype.disconnect, set = new WeakSet(); AudioNode.prototype.connect = function (x) { if (!set.has(this)) { set.add(this); live++; } return c.apply(this, arguments); }; AudioNode.prototype.disconnect = function () { if (set.has(this)) { set.delete(this); live--; } return d.apply(this, arguments); }; });
  const slow = await p.evaluate(async () => { const S = Nuoc.Sound; let m = 0; for (let i = 0; i < 90; i++) { const t = performance.now(); S.flow(i % 20 === 19 ? null : { vao: i % 3 / 2, ra: i % 5 / 4, muc: i % 7 / 6, can: i % 10 / 9 }); S.play(S.names[i % S.names.length]); S.play('keo'); if (i % 8 === 0) S.music(i % 16 === 0); m = Math.max(m, performance.now() - t); await new Promise(r => setTimeout(r, 70)); } S.flow(null); S.music(false); return m; });
  await wait(13000); s = await st(); const live = await p.evaluate(() => live); console.log('spam: slowest call', slow.toFixed(1) + 'ms | after:', s.sfx, s.wat, s.mus, 'loops', s.loops, 'buses', s.buses, 'live nodes', live, 'peak', (s.peakBytes / 1e6).toFixed(1) + ' MB'); assert.equal(s.sfx + s.wat + s.mus + s.loops + s.buses, 0); assert(s.peakBytes < 10e6); assert(live <= 2, 'leak ' + live);
  await p.evaluate(() => { Nuoc.Sound.flow({ vao: 1 }); Nuoc.Sound.music(true); });
  const vis = async h => { await p.evaluate(h => { Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h); await wait(500); return (await st()).state; };
  const v = [await vis(true), await vis(false)]; await p.evaluate(() => Nuoc.Sound.setMuted(true)); await wait(700); v.push((await st()).state); await p.evaluate(() => { Nuoc.Sound.flow({ ra: 1 }); Nuoc.Sound.setMuted(false); }); await wait(600); s = await st(); v.push(s.state, !!s.music, s.flow.ra); console.log('hidden, visible, muted, unmuted (new flow, music back):', v.join(' | ')); assert.deepEqual(v, ['suspended', 'running', 'suspended', 'running', true, 1]);
  assert(!p.errs.length, p.errs.join('\n')); await br.close(); console.log('OK');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
