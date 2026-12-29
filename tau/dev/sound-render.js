// node dev/sound-render.js <outDir> [filter-regexp] [cost]  – renders Tau.Sound offline to 48 kHz float WAV; prints cost and memory
// dev/sound-measure.py <outDir> then measures loudness, spectrum, joints, repetition and draws spectrograms
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2] || '/tmp/tau-sound', filt = new RegExp(process.argv[3] || '.');
fs.mkdirSync(out, { recursive: true });
const jobs = [];
for (const [n, len] of [['coi', 8.5], ['chuyenbanh', 7.5], ['phanh', 9], ['loa', 5], ['loa_noi', 4.5], ['bam', 1.2], ['dat', 1.2], ['tra', 1.6], ['giay', 1.6], ['cham', 1], ['hanhtrinhxong', 10.5]]) jobs.push({ file: 'c_' + n, len, one: n, seed: 7 });
// env: constants; tl: [[t, {..}]...] linear between the numbers. S follows from speed.
const E = { night: 0, rain: 0, hour: 15, speed: 1, wind: .3 };
const J = (file, len, km, env, tl, more) => jobs.push(Object.assign({ file, len, km, env: Object.assign({}, E, env), tl, seed: 11 }, more));
J('a_cruise_day', 120, 30, {}); J('a_cruise_night', 120, 30, { night: 1, hour: 23 }); J('a_slow', 60, 30, { speed: .5 }); J('a_fast', 60, 30, { speed: 1.4 });
J('a_noon_hills', 60, 420, { hour: 12.5 }); J('a_sea', 60, 1250, { hour: 16 }); J('a_city', 60, 1716, { hour: 18.5 }); J('a_rain', 90, 200, { rain: 1, hour: 16 }); J('a_rain_light', 60, 200, { rain: .3, hour: 21, night: 1 });
J('a_stopped_field', 60, 40, { speed: 0, night: 1, hour: 22 }); J('a_platform', 90, 319, { speed: 0, station: 1, hour: 17 });
J('p_iron', 80, 324.65, {}, null, { feat: 1 }); J('p_concrete', 50, 519.8, {}, null, { feat: 1 }); J('p_tunnel', 80, 761.7, {}, null, { feat: 1 });
J('p_depart', 90, 319, { station: 1, speed: 0, hour: 17 }, [[0, { speed: 0, station: 1 }], [8, { speed: 0, station: 1 }], [40, { speed: .6, station: 0 }], [60, { speed: 1, station: 0 }]], { cue: [[6, 'coi'], [7.5, 'chuyenbanh']] });
J('p_arrive', 80, 318.55, { station: 0, speed: 1, hour: 17 }, [[0, { speed: 1, station: 0 }], [15, { speed: .6, station: .1 }], [52, { speed: 0, station: 1 }]], { cue: [[45, 'phanh'], [60, 'loa'], [63, 'loa_noi']] });
J('p_oncoming', 30, 30, {}, null, { ev: [[8, 'tau_nguoc']] }); J('p_crossing', 34, 30, {}, null, { ev: [[4, 'duongngang']] }); J('p_church', 60, 90, { hour: 18.05 }); J('p_thunder', 30, 200, { rain: 1 }, null, { ev: [[4, 'sam']] });
J('p_sweep', 90, 30, {}, [[0, { speed: .1 }], [45, { speed: 1.4 }], [90, { speed: .1 }]], { fps: 15 });
J('x_joints', 40, 30, {}, null, { solo: 1 });
if (/long/.test(process.argv[3] || '')) { J('long_day', 300, 30, { hour: 9 }); J('long_night', 300, 30, { night: 1, hour: 23 }); J('long_bed_only', 300, 30, { hour: 9 }, null, { bed: 1 }); }
if (/mix/.test(process.argv[3] || '')) J('mix_all', 8, 325, { rain: 1 }, null, { feat: 1, cue: ['coi', 'chuyenbanh', 'phanh', 'loa', 'hanhtrinhxong', 'dat', 'bam', 'tra'].map(n => [1, n]), gain: 1.5, mix: { tau: 1.5, mua: 1.5, ngoai: 1.5 } });
function wav(chs, sr) {
  const n = chs[0].length, b = Buffer.alloc(44 + n * 8);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { b.writeFloatLE(chs[0][i], 44 + i * 8); b.writeFloatLE(chs[1][i], 48 + i * 8); }
  return b;
}
(async () => {
  const br = await chromium.launch(), pg = await br.newPage();
  pg.on('pageerror', e => console.log('PAGEERROR', e.message)); pg.on('console', m => console.log(m.text()));
  await pg.goto('about:blank'); for (const f of ['route.js', 'sound.js']) await pg.addScriptTag({ path: path.join(__dirname, '../js', f) });
  for (const j of jobs.filter(j => filt.test(j.file))) {
    const res = await pg.evaluate(async j => {
      const sr = 48000, c = new OfflineAudioContext(2, j.len * sr, sr), t0 = performance.now(), log = [];
      const e = new Tau.Sound._Engine(c, { seed: j.seed }), R = Tau.Sound._recipes;
      if (j.one) e.play(j.one, { at: .1 });
      else {
        Object.keys(R).forEach(n => e.buf(n));
        if (j.bed) for (const n in R) if (/^(tach|keng|coi)/.test(n)) e.buf(n).getChannelData(0).fill(0);
        if (j.solo) e.setMix({ mua: 0, ngoai: 0 });
        if (j.mix) e.setMix(j.mix);
        let S = j.km * 1000, prev = 0; const q = { ...j.env }, fps = j.fps || 60, cue = (j.cue || []).slice(), ev = (j.ev || []).slice();
        const step = t => {
          if (j.tl) { let i = 0; while (i < j.tl.length - 1 && j.tl[i + 1][0] <= t) i++; const a = j.tl[i], b = j.tl[i + 1] || a, k = b === a ? 0 : (t - a[0]) / (b[0] - a[0]); for (const x in a[1]) q[x] = a[1][x] + (b[1][x] - a[1][x]) * k; }
          S += q.speed * 14 * (t - prev); prev = t; q.S = S; q.km = S / 1000;
          if (j.feat) { q.tunnel = q.bridge = 0; q.iron = false; for (const f of Tau.FEATURES) { const d = Math.min(S - f.km * 1000, f.km * 1000 + f.len - S), k = Math.max(0, Math.min(1, d / 6 + .5)); if (k > 0) { if (f.kind === 'ham') q.tunnel = k; else { q.bridge = k; q.iron = !!f.iron; } } } }
          e.update(q); e.frame();
          while (cue[0] && cue[0][0] <= t) e.play(cue.shift()[1], { gain: j.gain }); while (ev[0] && ev[0][0] <= t) e.event(ev.shift()[1]);
        };
        step(0); let last = 0; for (let i = 1; i / fps < j.len - .05; i++) { const t = Math.floor(i / fps * sr / 128) * 128 / sr; if (t <= last) continue; last = t; c.suspend(t).then(() => { try { step(t); } catch (e) { console.log('THROW', e.message); } c.resume(); }); }
      }
      const setup = performance.now() - t0, t1 = performance.now(), b = await c.startRendering(), rt = performance.now() - t1;
      const enc = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return { l: enc(b.getChannelData(0)), r: enc(b.getChannelData(1)), setup, rt, stats: e.stats() };
    }, j);
    const d = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
    fs.writeFileSync(path.join(out, j.file + '.wav'), wav([d(res.l), d(res.r)], 48000));
    console.log(j.file.padEnd(18), 'setup', res.setup.toFixed(0) + 'ms', 'render', (res.rt / j.len / 10).toFixed(2) + '% of a core', (res.stats.bytes / 1e6).toFixed(1) + 'MB', res.stats.layers.join(' '));
  }
  if (process.argv[4] === 'cost') console.log(await pg.evaluate(() => { let all = 0; const o = Object.entries(Tau.Sound._recipes).map(([n, q]) => { let tot = 0, mx = 0, s, it = q[1](q[0], Math.random); do { const t = performance.now(); s = it.next(); const d = performance.now() - t; tot += d; mx = Math.max(mx, d); } while (!s.done); all += s.value.length * 4; return `${n} ${tot.toFixed(0)}ms (slice ${mx.toFixed(1)}) ${(s.value.length * 4 / 1e6).toFixed(2)}MB`; }); return o.join('\n') + '\nall ' + (all / 1e6).toFixed(2) + 'MB'; }));
  await br.close();
})();
