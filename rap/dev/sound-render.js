// node dev/sound-render.js <outDir> [filter-regexp] [trim|cost]  – renders Rap.Sound offline to 48 kHz float WAV and prints loudness.
// files: o_<one-shot>, m_<mo|phim|ket>, c_<n>_<mood>, may, xuoc, x_*, long_phim, long_crowd. "trim [write]" brings everything to its target. Pictures and clicks: python3 ../com/dev/sound-measure.py <outDir> <regexp> png
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2], filt = new RegExp(process.argv[3] || '^(o|m|c)_|^may'), mode = process.argv[4]; if (!out) { console.log('node dev/sound-render.js <outDir> [regexp] [trim|cost]'); process.exit(1); } fs.mkdirSync(out, { recursive: true });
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
  if (mode === 'cost') { console.log(await pg.evaluate(() => { let all = 0, ms = 0; const o = Object.entries(Rap.Sound._R).map(([n, q]) => { let tot = 0, mx = 0, s, it = q[1](q[0], Math.random); do { const t = performance.now(); s = it.next(); const d = performance.now() - t; tot += d; mx = Math.max(mx, d); } while (!s.done); const x = Array.isArray(s.value) ? s.value[0] : s.value, mb = x.length * 4 / 1e6; all += mb; ms += tot; const bad = x.some(v => !isFinite(v)); return `${n} ${tot.toFixed(1)}ms slice ${mx.toFixed(1)} ${mb.toFixed(2)}MB${bad ? ' NaN!' : ''}`; }); return o.join(' | ') + '\nall ' + all.toFixed(1) + ' MB ' + ms.toFixed(0) + ' ms'; })); await br.close(); return; }
  const one = await pg.evaluate(() => Rap.Sound.names), jobs = one.map(n => ({ f: 'o_' + n, len: 6.5, one: n, o: {} }));
  jobs.push({ f: 'o_dung7', len: 5, one: 'dung', o: { size: 1 } }, { f: 'o_irismo', len: 2, one: 'iris', o: { open: true } }, { f: 'o_ngap5', len: 7, one: 'ngap', o: { size: 1 } });
  jobs.push({ f: 'm_mo', len: 6.5, mus: 'mo' }, { f: 'm_ket', len: 10, mus: 'ket' }, { f: 'm_phim', len: 130, mus: 'phim' }, { f: 'm_noi', len: 14, mus: true });
  [[1, .1], [1, .5], [1, .95], [.3, .5], [.05, .2]].forEach(c => jobs.push({ f: 'c_' + c.join('_'), len: 40, crowd: c }));
  jobs.push({ f: 'may', len: 12, proj: true }, { f: 'x_mix', len: 60, mus: 'phim', proj: true, crowd: [1, .6], cue: [[10, 'cuoi'], [20, 'dung'], [22, 'cua'], [30, 'cuoito'], [45, 'votayto']] }, { f: 'x_all', len: 9, mus: 'mo', proj: true, crowd: [1, 1], multi: one }, { f: 'long_phim', len: 600, mus: 'phim' }, { f: 'long_crowd', len: 600, crowd: [1, .6] });
  const T = {};
  for (const j of jobs.filter(j => filt.test(j.f))) {
    const res = await pg.evaluate(async j => {
      const sr = 48000, c = new OfflineAudioContext(2, j.len * sr, sr), e = new Rap.Sound._Engine(c, { seed: 11, sync: true }), t0 = performance.now(), cue = j.cue || [];
      e.warm(); while (e.slice(50)); if (j.one) e.play(j.one, Object.assign({ at: .1 }, j.o)); if (j.multi) j.multi.forEach(n => e.play(n, { at: 1, gain: 1.6, size: 1 }));
      if (j.crowd) e.crowd(...j.crowd); if (j.proj) e.projector(true); if (j.mus) e.music(j.mus);
      if (!j.one) { e.pump(); for (let t = .2; t < j.len - .1; t += .2) c.suspend(t).then(() => { while (cue.length && cue[0][0] <= t + .01) e.play(cue.shift()[1]); e.pump(); c.resume(); }); }
      const t1 = performance.now(), b = await c.startRendering(), enc = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return { l: enc(b.getChannelData(0)), r: enc(b.getChannelData(1)), ms: performance.now() - t1, st: e.stats() };
    }, j);
    const d = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, chs = [d(res.l), d(res.r)];
    fs.writeFileSync(path.join(out, j.f + '.wav'), wav(chs, 48000)); if (j.len > 700) { console.log(j.f, 'audio cpu', (res.ms / j.len / 10).toFixed(1) + '%', 'peak MB', (res.st.peakBytes / 1e6).toFixed(1)); continue; }
    const m = loud(chs, 48000); T[j.f] = m; console.log(j.f.padEnd(14), `LUFS ${m.lufs.toFixed(1)}  max400 ${m.max.toFixed(1)}  peak ${m.peak.toFixed(1)}  phone ${m.phone.toFixed(1)}`, ` ${(res.st.peakBytes / 1e6).toFixed(1)}MB  audio ${(res.ms / j.len / 10).toFixed(1)}% cpu`);
  }
  if (mode === 'trim') { // targets: one-shots by their loudest 400 ms, music and crowd by gated loudness, never above a peak
    const one = { tick: -38, pop: -31, page: -32, but: -35, sua: -32, iris: -29, cuoi: -27, cuoito: -22, oh: -26, ngap: -29, ho: -28, xi: -31, dung: -28, cua: -24, votay: -27, votayto: -22, dech: -32, chuong: -26 }, rest = { m_mo: -30, m_ket: -30, m_phim: -32.5, may: -41 }, t = await pg.evaluate(() => Rap.Sound._TRIM);
    const add = (k, d, pk) => t[k] = +((t[k] || 0) + Math.min(d, -11 - pk)).toFixed(1);
    for (const f in T) { const m = T[f]; if (f[0] === 'o' && one[f.slice(2)]) add(f, one[f.slice(2)] - m.max, m.peak); else if (rest[f]) add(f, rest[f] - m.lufs, m.peak); else if (f === 'c_1_0.5') add('crowd', -34 - m.lufs, -99); }
    if (t.xuoc === undefined) t.xuoc = -33;
    if (process.argv[5] === 'write') { const p = path.join(__dirname, '../js/sound.js'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\/\*TRIM\*\/.*?\/\*END\*\//, '/*TRIM*/' + JSON.stringify(t) + '/*END*/')); } else console.log(JSON.stringify(t)); }
  await br.close();
})();
