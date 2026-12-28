// node dev/sound-test.js – lifecycle, missing/blocked WebAudio, node leaks, cost
const { chromium } = require('playwright'), path = require('path'), assert = require('assert');
const file = path.join(__dirname, '../js/sound.js');
const ALL = ['gach', 'roi', 'xong', 'vu', 'loa', 'loa_nen', 'chuong', 'coi', 'go', 'chon', 'den', 'den_len', 'chim', 'khong_co', 'loa_nen_stop', 'constructor'];
(async () => {
  const br = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const page = async init => { const p = await br.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => p.errs.push(m.text())); if (init) await p.addInitScript(init); await p.goto('file://' + path.join(__dirname, 'sound.html')); return p; };
  const poke = p => p.evaluate(async ALL => { const S = Pho.Sound; const u = S.unlock(); S.ambience({ hour: 3, rain: 1, speed: NaN, night: 9 }); S.ambience(); ALL.forEach(n => { S.play(n); S.play(n, { on: false, pan: 9, gain: -1, pitch: 0 }); }); S.duck(500); S.duck(); S.setMuted(true); S.setMuted(false); S._event('bike'); await new Promise(r => setTimeout(r, 300)); return [u, S.stats().state]; }, ALL);
  for (const [name, init] of [
    ['missing', () => { delete window.AudioContext; delete window.webkitAudioContext; }],
    ['constructor throws', () => { window.AudioContext = function () { throw new Error('blocked'); }; }],
    ['createDynamicsCompressor throws', () => { AudioContext.prototype.createDynamicsCompressor = BaseAudioContext.prototype.createDynamicsCompressor = function () { throw new Error('no'); }; }],
    ['resume rejects', () => { AudioContext.prototype.resume = function () { return Promise.reject(new Error('NotAllowed')); }; }],
    ['stays suspended, resume rejects', () => { Object.defineProperty(BaseAudioContext.prototype, 'state', { get: () => 'suspended' }); AudioContext.prototype.resume = () => Promise.reject(new Error('NotAllowed')); }],
    ['iOS interrupted', () => { Object.defineProperty(BaseAudioContext.prototype, 'state', { get: () => 'interrupted' }); AudioContext.prototype.resume = () => { throw new Error('InvalidState'); }; }],
    ['no StereoPanner', () => { BaseAudioContext.prototype.createStereoPanner = undefined; }],
    ['no gesture', null]]) { const p = await page(init); console.log(name.padEnd(34), JSON.stringify(await poke(p)), 'errors', p.errs.length, p.errs[0] || ''); assert(!p.errs.length); await p.close(); }

  const p = await page();
  await p.click('text=chon'); await p.waitForFunction(() => Pho.Sound.stats().state === 'running');
  await p.waitForFunction(() => Pho.Sound.stats().pending === 0, null, { timeout: 30000 });
  console.log('warm', JSON.stringify(await p.evaluate(() => Pho.Sound.stats())));
  // every played source must end; count live nodes with FinalizationRegistry-free bookkeeping: connects minus disconnects
  await p.evaluate(() => { window.live = 0; const c = AudioNode.prototype.connect, d = AudioNode.prototype.disconnect; const set = new WeakSet(); AudioNode.prototype.connect = function (x) { if (!set.has(this)) { set.add(this); live++; } return c.apply(this, arguments); }; AudioNode.prototype.disconnect = function () { if (set.has(this)) { set.delete(this); live--; } return d.apply(this, arguments); }; });
  const spam = await p.evaluate(async ALL => { const S = Pho.Sound; let mx = 0, t = performance.now(); for (let k = 0; k < 3000; k++) { S.play(ALL[k % 14], { on: false }); S.play('go'); mx = Math.max(mx, S.stats().sfx); if (k % 100 === 99) await new Promise(r => setTimeout(r, 30)); } return { mx, ms: performance.now() - t, liveNow: live }; }, ALL);
  await p.waitForTimeout(4500);
  const after = await p.evaluate(() => [live, Pho.Sound.stats()]); console.log('6000 plays', JSON.stringify(spam), 'after 4.5 s: sfx', after[1].sfx, 'live nodes', after[0], '(ambient voices', after[1].amb + ')');
  assert.equal(after[1].sfx, 0);
  console.log('ambience() x 100000:', await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 1e5; i++) Pho.Sound.ambience({ night: i % 100 / 100, rain: 0, hour: i % 24, speed: .5 }); return (performance.now() - t).toFixed(0) + 'ms'; }));
  // every season and weather: total memory
  for (const v of [[13, 7, 0], [23, 7, 0], [18, 7, 1]]) { await p.evaluate(v => { ['hour', 'month', 'rain'].forEach((k, i) => { document.getElementById(k).value = v[i]; }); }, v); await p.waitForTimeout(3000); }
  await p.evaluate(() => { ['thunder', 'train', 'vendor', 'gecko', 'bike'].forEach(Pho.Sound._event); document.getElementById('hour').value = 15; document.getElementById('speed').value = 1; }); await p.waitForTimeout(2500);
  await p.evaluate(() => { Pho.Sound._event('vendor'); Pho.Sound._event('bike'); Pho.Sound._event('bike'); Pho.Sound._event('bike'); }); await p.waitForTimeout(2000);
  const st = await p.evaluate(() => Pho.Sound.stats()); console.log('everything loaded', (st.bytes / 1e6).toFixed(2) + ' MB', st.buffers, 'buffers', st.loops.join()); assert(st.bytes < 12e6);
  await p.evaluate(() => { document.getElementById('rain').value = 0; document.getElementById('speed').value = 0; });
  await p.waitForTimeout(12000); console.log('loops after the rain', (await p.evaluate(() => Pho.Sound.stats().loops)).join());
  // hidden / visible, mute
  const vis = async h => { await p.evaluate(h => { Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, h); await p.waitForTimeout(500); return (await p.evaluate(() => Pho.Sound.stats().state)); };
  console.log('hidden →', await vis(true), ' visible →', await vis(false));
  await p.evaluate(() => Pho.Sound.setMuted(true)); await p.waitForTimeout(700); const m = await p.evaluate(() => Pho.Sound.stats().state); await p.evaluate(() => Pho.Sound.setMuted(false)); await p.waitForTimeout(400);
  console.log('muted →', m, ' unmuted →', await p.evaluate(() => Pho.Sound.stats().state));
  assert(!p.errs.length, p.errs.join('\n'));
  // audio-thread cost: offline speed at rush hour + rain, 60 s
  console.log('render cost, 60 s of', await p.evaluate(async () => { const out = []; for (const env of [{ hour: 18, month: 7, rain: 1, speed: 1 }, { hour: 23, month: 7 }]) { const c = new OfflineAudioContext(2, 60 * 48000, 48000), e = new Pho.Sound._Engine(c, { seed: 1 }); Object.keys(Pho.Sound._recipes).forEach(e.buf); e.set(env); e.pump(); for (let i = 1; i < 299; i++) c.suspend(i * .2).then(() => { e.pump(); c.resume(); }); const t = performance.now(); await c.startRendering(); out.push(JSON.stringify(env) + ' = ' + ((performance.now() - t) / 600).toFixed(2) + '% of one core'); } return out.join(' ; '); }));
  await br.close(); console.log('OK');
})().catch(e => { console.error('FAIL', e); process.exit(1); });
