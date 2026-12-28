// node dev/sound-render.js <outDir> [filter-regexp]  – renders Pho.Sound offline to 48 kHz float WAV files
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2] || '/tmp/pho-sound', filt = new RegExp(process.argv[3] || '.');
fs.mkdirSync(out, { recursive: true });
const jobs = [];
for (const n of ['gach', 'roi', 'xong', 'loa', 'chuong', 'coi', 'go', 'chon', 'den', 'den_len', 'chim']) jobs.push({ file: 's_' + n, fall: 0.5, len: n === 'xong' ? 3.6 : n === 'loa' ? 3.6 : 2.6, one: n, seed: 7 });
for (let i = 1; i <= 5; i++) jobs.push({ file: 's_xong_v' + i, len: 3.6, one: 'xong', seed: 100 + i * 13 });
jobs.push({ file: 's_roi_impact', len: 2, one: 'roi', seed: 7 }, { file: 's_vu', len: 1, one: 'vu', fall: 0.26, seed: 7 });
jobs.push({ file: 's_loa_nen', len: 4, one: 'loa_nen', seed: 1, off: 2.6 });
for (const [n, h] of [['bike', 8], ['horn', 8], ['glass', 9], ['thunder', 15], ['train', 23], ['vendor', 8], ['vendor', 15], ['vendor', 22], ['gecko', 23], ['birds', 6]]) jobs.push({ file: `e_${n}_${h}`, len: n === 'train' ? 18 : n === 'thunder' ? 10 : n === 'bike' ? 10 : 4.5, event: n, hour: h, seed: 5 });
for (const [f, env] of [['07', { hour: 7, month: 10 }], ['13', { hour: 13, month: 6 }], ['13_winter', { hour: 13, month: 12 }], ['18', { hour: 18, month: 10, night: 0.6 }], ['23', { hour: 23, month: 10, night: 1 }], ['03', { hour: 3, month: 10, night: 1 }],
  ['18_rain', { hour: 18, month: 7, rain: 1 }], ['01_rain', { hour: 1, month: 7, rain: 0.35, night: 1 }], ['23_glide', { hour: 23, month: 10, speed: 1 }]]) jobs.push({ file: 'a_' + f, len: 41, env, seed: 11 });
// torture + long runs, only when asked for by name
if (/long|mix/.test(process.argv[3] || '')) jobs.push({ file: 'long_01', len: 600, env: { hour: 1, month: 9, night: 1 }, seed: 3 }, { file: 'long_18', len: 600, env: { hour: 18, month: 9 }, seed: 4 },
  { file: 'mix_all', len: 4, multi: ['roi', 'loa', 'xong', 'den', 'coi', 'chuong', 'gach'], gain: 2, seed: 2 });
function wav(chs, sr) {
  const n = chs[0].length, b = Buffer.alloc(44 + n * 8);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { b.writeFloatLE(chs[0][i], 44 + i * 8); b.writeFloatLE(chs[1][i], 48 + i * 8); }
  return b;
}
(async () => {
  const br = await chromium.launch(), pg = await br.newPage();
  pg.on('pageerror', e => console.log('PAGEERROR', e.message)); pg.on('console', m => console.log(m.text()));
  await pg.goto('about:blank'); await pg.addScriptTag({ path: path.join(__dirname, '../js/sound.js') });
  for (const j of jobs.filter(j => filt.test(j.file))) {
    const res = await pg.evaluate(async j => {
      const sr = 48000, c = new OfflineAudioContext(2, j.len * sr, sr), e = new Pho.Sound._Engine(c, { seed: j.seed });
      const t0 = performance.now();
      Object.keys(Pho.Sound._recipes).forEach(n => { if (!j.env && !j.event || j.event) return; e.buf(n); });
      if (j.event) ['may1', 'may2', 'may3', 'sam', 'coitau', 'ray', 'xucxac', 'tote', 'thach', 'chuong'].forEach(e.buf);
      const steps = Math.floor(j.len / 0.2);
      if (j.one) { e.play(j.one, { at: 0.1, fall: j.fall }); if (j.off) c.suspend(j.off).then(() => { e.play(j.one, { on: false }); c.resume(); }); }
      if (j.multi) j.multi.forEach(n => e.play(n, { at: 0.1, gain: j.gain, fall: 0.12 }));
      if (j.event) { e.set({ hour: j.hour }); e.event(j.event, 0.1); }
      if (j.env) { e.set(j.env); e.pump(); for (let i = 1; i < steps; i++) c.suspend(i * 0.2).then(() => { e.pump(); c.resume(); }); }
      const setup = performance.now() - t0, b = await c.startRendering();
      const enc = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return { l: enc(b.getChannelData(0)), r: enc(b.getChannelData(1)), setup, stats: e.stats(), ms: performance.now() - t0 };
    }, j);
    const d = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
    fs.writeFileSync(path.join(out, j.file + '.wav'), wav([d(res.l), d(res.r)], 48000));
    console.log(j.file, 'setup', res.setup.toFixed(0) + 'ms', 'total', res.ms.toFixed(0) + 'ms', (res.stats.bytes / 1e6).toFixed(1) + 'MB');
  }
  // cost of each recipe
  if (process.argv[4] === 'cost') console.log(await pg.evaluate(() => Object.entries(Pho.Sound._recipes).map(([n, q]) => {
    const c = new OfflineAudioContext(2, 48, 48000); let tot = 0, mx = 0, s, it = q[1](q[0], Math.random);
    do { const t = performance.now(); s = it.next(); const d = performance.now() - t; tot += d; mx = Math.max(mx, d); } while (!s.done);
    const v = Array.isArray(s.value) ? s.value : [s.value]; return `${n} ${tot.toFixed(1)}ms (longest slice ${mx.toFixed(1)}) ${(v.length * v[0].length * 4 / 1e6).toFixed(2)}MB`;
  }).join('\n')));
  await br.close();
})();
