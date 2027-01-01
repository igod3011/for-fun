// node dev/sound-render.js <outDir> [filter-regexp] [trim|cost]  – renders An.Sound offline to 48 kHz float WAV and prints loudness.
// files: o_<one-shot>, a_<tension>, m_<version>, long_*, x_*. "trim" prints the TRIM table that brings everything to its target. Pictures: python3 dev/sound-measure.py <outDir> <regexp> png
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2] || '/tmp/an-sound', filt = new RegExp(process.argv[3] || '^o_'), mode = process.argv[4]; fs.mkdirSync(out, { recursive: true });
const AIR = { '00': 0, '02': .2, '05': .5, '10': 1 };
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
  if (mode === 'cost') { console.log(await pg.evaluate(() => { let all = 0; const o = Object.entries(An.Sound._R).map(([n, q]) => { let tot = 0, mx = 0, s, it = q[1](q[0], Math.random); do { const t = performance.now(); s = it.next(); const d = performance.now() - t; tot += d; mx = Math.max(mx, d); } while (!s.done); const v = Array.isArray(s.value) ? s.value : [s.value], mb = v.length * v[0].length * 4 / 1e6; all += mb; let bad = v.some(c => c.some(x => !isFinite(x))); return `${n} ${tot.toFixed(1)}ms slice ${mx.toFixed(1)} ${mb.toFixed(2)}MB${bad ? ' NaN!' : ''}`; }); return o.join('\n') + '\nall ' + all.toFixed(1) + ' MB'; })); await br.close(); return; }
  const list = await pg.evaluate(() => An.Sound.names), jobs = [], V = { dieutra: 180, replay: 34, thang: 62 };
  list.forEach(n => jobs.push({ f: 'o_' + n, len: 3.6, one: n }));
  for (const k in AIR) jobs.push({ f: 'a_' + k, len: 64, env: AIR[k] });
  for (const k in V) jobs.push({ f: 'm_' + k, len: V[k], mus: k });
  jobs.push({ f: 'long_mus', len: 600, mus: 'dieutra' }, { f: 'long_air', len: 600, env: .3 }, { f: 'x_mix', len: 60, env: .3, mus: 'dieutra' }, { f: 'x_all', len: 8, multi: list, env: 1, mus: 'thang' }, { f: 'x_swap', len: 24, env: .3, seq: [[.1, 'dieutra'], [10, 'replay'], [18, 'thang']], cue: [[10, 'dongho'], [14, 'cup'], [15.6, 'renren'], [17.6, 'battqua'], [20, 'voitay']] });
  const T = {};
  for (const j of jobs.filter(j => filt.test(j.f))) {
    const res = await pg.evaluate(async j => {
      const sr = 48000, c = new OfflineAudioContext(2, j.len * sr, sr), e = new An.Sound._Engine(c, { seed: 11, sync: true }), t0 = performance.now(), wait = () => { while (e.slice(50)); };
      e.warm(); wait(); if (j.one) e.play(j.one, { at: .1, n: 3 }); if (j.multi) j.multi.forEach(n => e.play(n, { at: 1, gain: 1.6 }));
      if (j.env !== undefined) e.set(j.env); if (typeof j.mus === 'string') e.music(j.mus); const seq = j.seq || [], cue = j.cue || [];
      if (j.env !== undefined || j.mus || j.seq) { e.pump(); for (let t = .2; t < j.len - .1; t += .2) c.suspend(t).then(() => { while (seq.length && seq[0][0] <= t + .01) e.music(seq.shift()[1]); while (cue.length && cue[0][0] <= t + .01) e.play(cue.shift()[1]); e.pump(); c.resume(); }); }
      const setup = performance.now() - t0, t1 = performance.now(), b = await c.startRendering(), enc = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return { l: enc(b.getChannelData(0)), r: enc(b.getChannelData(1)), setup, ms: performance.now() - t1, st: e.stats() };
    }, j);
    const d = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, chs = [d(res.l), d(res.r)], m = loud(chs, 48000);
    fs.writeFileSync(path.join(out, j.f + '.wav'), wav(chs, 48000)); T[j.f] = m;
    console.log(j.f.padEnd(14), `LUFS ${m.lufs.toFixed(1)}  max400 ${m.max.toFixed(1)}  peak ${m.peak.toFixed(1)}  phone ${m.phone.toFixed(1)}`, ` ${(res.st.peakBytes / 1e6).toFixed(1)}MB  audio ${(res.ms / j.len / 10).toFixed(1)}% cpu`);
  }
  if (mode === 'trim') { // targets: loudest 400 ms
    const one = { nhac: -25, tha: -25, ve: -27, den: -28, gach: -29, but: -29, sai: -26, dung: -25, goi: -28, dongho: -25, cup: -23, renren: -26, battqua: -20, coi: -27, voitay: -26, page: -30, pop: -30, tick: -31, sao: -25 }, t = await pg.evaluate(() => An.Sound._TRIM);
    for (const f in T) if (f[0] === 'o') { const n = f.slice(2); t[n] = +((t[n] || 0) + Math.min(one[n] - T[f].max, -11 - T[f].peak)).toFixed(1); } console.log(JSON.stringify(t)); }
  await br.close();
})();
