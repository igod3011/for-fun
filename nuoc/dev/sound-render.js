// node dev/sound-render.js <outDir> [filter-regexp] [trim|cost]  – renders Nuoc.Sound offline to 48 kHz float WAV and prints loudness.
// files: o_<one-shot>, f_<flow state>, m_music, x_story, x_all, long_music, long_flow. "trim [write]" brings everything to its target. Pictures and clicks: python3 ../com/dev/sound-measure.py <outDir> <regexp> png
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2], filt = new RegExp(process.argv[3] || '^(o|m|f)_'), mode = process.argv[4]; if (!out) { console.log('node dev/sound-render.js <outDir> [regexp] [trim|cost]'); process.exit(1); } fs.mkdirSync(out, { recursive: true });
function kw(x, b, a) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x.map(v => { const y = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); }
function loud(chs, sr) { // gated LUFS, loudest 400 ms, peak, and the loss (dB) through a phone speaker that starts at 400 Hz
  const K = c => kw(kw(Float64Array.from(c), [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, .73248077421585]), [1, -2, 1], [-1.99004745483398, .99007225036621]);
  const w = sr * .4, h = sr * .1, meas = cs => { const b = []; for (let i = 0; i + w <= cs[0].length || i === 0; i += h) { let s = 0; for (const c of cs) for (let j = i; j < i + w && j < c.length; j++) s += c[j] * c[j]; b.push(s / w); } const d = p => -.691 + 10 * Math.log10(p + 1e-12), g = b.filter(p => d(p) > -70), m = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), g2 = g.filter(p => d(p) > d(m(g)) - 10); return [d(m(g2)), Math.max(...b.map(d))]; };
  const q = Math.SQRT1_2, W = 2 * Math.PI * 400 / sr, al = Math.sin(W) / 2 / q, c = Math.cos(W), a0 = 1 + al, hp = x => kw(x, [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0], [-2 * c / a0, (1 - al) / a0]);
  let pk = 0; for (const x of chs) for (const v of x) if (Math.abs(v) > pk) pk = Math.abs(v); const ks = chs.map(K), a = meas(ks), p = meas(ks.map(hp).map(hp)); return { lufs: a[0], max: a[1], peak: 20 * Math.log10(pk + 1e-9), phone: p[1] - a[1] };
}
function wav(chs, sr) { const n = chs[0].length, b = Buffer.alloc(44 + n * 8); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(3, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 8, 28); b.writeUInt16LE(8, 32); b.writeUInt16LE(32, 34); b.write('data', 36); b.writeUInt32LE(n * 8, 40); for (let i = 0; i < n; i++) { b.writeFloatLE(chs[0][i], 44 + i * 8); b.writeFloatLE(chs[1][i], 48 + i * 8); } return b; }
(async () => {
  const br = await chromium.launch(), pg = await br.newPage(); pg.on('pageerror', e => console.log('PAGEERROR', e.message)); pg.on('console', m => console.log(m.text()));
  await pg.goto('about:blank'); await pg.addScriptTag({ path: path.join(__dirname, '../js/sound.js') });
  if (mode === 'cost') { console.log(await pg.evaluate(() => { let all = 0, ms = 0; const o = Object.entries(Nuoc.Sound._R).map(([n, q]) => { let tot = 0, mx = 0, s, it = q[1](q[0], Math.random); do { const t = performance.now(); s = it.next(); const d = performance.now() - t; tot += d; mx = Math.max(mx, d); } while (!s.done); const x = Array.isArray(s.value) ? s.value[0] : s.value, mb = x.length * 4 / 1e6; all += mb; ms += tot; const bad = x.some(v => !isFinite(v)); return `${n} ${tot.toFixed(1)}ms slice ${mx.toFixed(1)} ${mb.toFixed(2)}MB${bad ? ' NaN!' : ''}`; }); return o.join(' | ') + '\nall ' + all.toFixed(1) + ' MB ' + ms.toFixed(0) + ' ms'; })); await br.close(); return; }
  const one = await pg.evaluate(() => Nuoc.Sound.names), jobs = one.map(n => ({ f: 'o_' + n, len: 7, one: n }));
  const Z = { vao: 0, ra: 0, muc: 0, can: 0 }, fl = (f, len, o, more) => jobs.push(Object.assign({ f, len, flow: [[0, Object.assign({}, Z, o)]] }, more));
  fl('f_full', 40, { vao: 1, ra: 1, muc: 1, day: .5 }); fl('f_rest', 40, {}); fl('f_vao', 15, { vao: 1 }); fl('f_ra', 15, { ra: 1 }); fl('f_ra02', 15, { ra: .2 }); fl('f_muc', 24, { muc: .8 }); fl('f_can', 40, { can: 1 });
  jobs.push({ f: 'm_music', len: 130, mus: true }, { f: 'x_story', len: 44, mus: true, flow: [[0, Z], [4, { vao: 1 }], [9, { ra: .6, muc: .7 }], [22, { ra: .9, can: .5 }], [30, { ra: .1, can: 1 }], [38, { vao: 1, can: .6 }]], cue: [[3, 'luong'], [9, 'voi'], [20, 'day'], [22, 'voi'], [25, 'bao'], [29, 'can'], [34, 'dong'], [37, 'luong']] });
  jobs.push({ f: 'x_all', len: 9, mus: true, flow: [[0, { vao: 1, ra: 1, muc: 1, can: .5 }]], multi: one }, { f: 'long_music', len: 600, mus: true }, { f: 'long_flow', len: 300, flow: [[0, { vao: .7, ra: .6, muc: 0, can: .2 }]] });
  const T = {};
  for (const j of jobs.filter(j => filt.test(j.f))) {
    const res = await pg.evaluate(async j => {
      const sr = 48000, c = new OfflineAudioContext(2, j.len * sr, sr), e = new Nuoc.Sound._Engine(c, { seed: 11, sync: true }), t0 = performance.now(), cue = j.cue || [];
      e.warm(); while (e.slice(50)); if (j.one) e.play(j.one, Object.assign({ at: .1 }, j.o)); if (j.multi) j.multi.forEach(n => e.play(n, { at: 1, gain: 1.6 }));
      const fl = j.flow || []; if (fl.length) e.flow(fl.shift()[1]); if (j.mus) e.music(true);
      if (!j.one) { e.pump(); for (let t = .2; t < j.len - .1; t += .2) c.suspend(t).then(() => { while (fl.length && fl[0][0] <= t + .01) e.flow(fl.shift()[1]); while (cue.length && cue[0][0] <= t + .01) e.play(cue.shift()[1]); e.pump(); c.resume(); }); }
      const t1 = performance.now(), b = await c.startRendering(), enc = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return { l: enc(b.getChannelData(0)), r: enc(b.getChannelData(1)), ms: performance.now() - t1, st: e.stats() };
    }, j);
    const d = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, chs = [d(res.l), d(res.r)];
    fs.writeFileSync(path.join(out, j.f + '.wav'), wav(chs, 48000)); if (j.len > 700) { console.log(j.f, 'audio cpu', (res.ms / j.len / 10).toFixed(1) + '%', 'peak MB', (res.st.peakBytes / 1e6).toFixed(1)); continue; }
    const m = loud(chs, 48000); T[j.f] = m; console.log(j.f.padEnd(14), `LUFS ${m.lufs.toFixed(1)}  max400 ${m.max.toFixed(1)}  peak ${m.peak.toFixed(1)}  phone ${m.phone.toFixed(1)}`, ` ${(res.st.peakBytes / 1e6).toFixed(1)}MB  audio ${(res.ms / j.len / 10).toFixed(1)}% cpu`);
  }
  if (mode === 'trim') { // targets: one-shots by their loudest 400 ms, music and crowd by gated loudness, never above a peak
    const one = { luong: -22, voi: -28, dong: -29, giot: -33, day: -24, can: -27, vit: -28, keo: -37, tick: -38, pop: -32, page: -34, bao: -29 }, t = await pg.evaluate(() => Nuoc.Sound._TRIM);
    const add = (k, d, pk) => t[k] = +((t[k] || 0) + Math.min(d, -11 - pk)).toFixed(1);
    for (const f in T) { const m = T[f]; if (f[0] === 'o' && one[f.slice(2)]) add(f, one[f.slice(2)] - m.max, m.peak); else if (f === 'm_music') add('music', -32 - m.lufs, -99); else if (f === 'f_full') add('flow', -32 - m.lufs, -99); }
    if (process.argv[5] === 'write') { const p = path.join(__dirname, '../js/sound.js'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\/\*TRIM\*\/.*?\/\*END\*\//, '/*TRIM*/' + JSON.stringify(t) + '/*END*/')); } else console.log(JSON.stringify(t)); }
  await br.close();
})();
