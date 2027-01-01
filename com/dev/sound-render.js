// node dev/sound-render.js <outDir> [filter-regexp] [trim|cost]  – renders Com.Sound offline to 48 kHz float WAV and prints loudness.
// files: o_<one-shot>, v_<action>, al_<alarm>, bep_<level><boil>, mus, long_mus, x_*. "trim" prints the TRIM table that brings everything to its target. Pictures: python3 dev/sound-measure.py <outDir> <regexp> png
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = process.argv[2], filt = new RegExp(process.argv[3] || '^(o|v|al|bep)_'), mode = process.argv[4]; if (!out) { console.log('node dev/sound-render.js <outDir> [regexp] [trim|cost]'); process.exit(1); } fs.mkdirSync(out, { recursive: true });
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
  await pg.goto('about:blank'); for (const f of ['base', 'sound']) await pg.addScriptTag({ path: path.join(__dirname, '../js/' + f + '.js') });
  if (mode === 'cost') { console.log(await pg.evaluate(() => { let all = 0, ms = 0; const o = Object.entries(Com.Sound._R).map(([n, q]) => { let tot = 0, mx = 0, s, it = q[1](q[0], Math.random); do { const t = performance.now(); s = it.next(); const d = performance.now() - t; tot += d; mx = Math.max(mx, d); } while (!s.done); const x = Array.isArray(s.value) ? s.value[0] : s.value, mb = x.length * 4 / 1e6; all += mb; ms += tot; const bad = x.some(v => !isFinite(v)); return `${n} ${tot.toFixed(1)}ms slice ${mx.toFixed(1)} ${mb.toFixed(2)}MB${bad ? ' NaN!' : ''}`; }); return o.join(' | ') + '\nall ' + all.toFixed(1) + ' MB ' + ms.toFixed(0) + ' ms'; })); await br.close(); return; }
  const { one, vi, al } = await pg.evaluate(() => ({ one: Com.Sound.names, vi: Object.keys(Com.VIEC), al: Com.Sound.alarms })), jobs = [];
  one.forEach(n => jobs.push({ f: 'o_' + n, len: 3.6, one: n })); vi.forEach(n => jobs.push({ f: 'v_' + n, len: n === 'dunnuoc' ? 34 : 24, viec: n })); al.forEach(n => jobs.push({ f: 'al_' + n, len: 20, al: n }));
  [[.5, 0], [1, .3], [1, 1]].forEach(q => jobs.push({ f: 'bep_' + q.join('_'), len: 30, stove: q }));
  jobs.push({ f: 'mus', len: 164, mus: 1 }, { f: 'long_mus', len: 900, mus: 1 }, { f: 'x_mix', len: 60, mus: 1, stove: [.8, .5], viec: 'thai' }, { f: 'x_alarm', len: 40, mus: 1, stove: [1, 1], viec: 'xao', cue: [[6, 'vot'], [14, null], [18, 'nhac'], [26, 'com'], [35, null]] }, { f: 'x_all', len: 12, mus: 1, stove: [1, 1], viec: 'xao', multi: one, al: 'vot' });
  const T = {};
  for (const j of jobs.filter(j => filt.test(j.f))) {
    const res = await pg.evaluate(async j => {
      const sr = 48000, c = new OfflineAudioContext(2, j.len * sr, sr), e = new Com.Sound._Engine(c, { seed: 11, sync: true }), t0 = performance.now(), cue = j.cue || [];
      e.warm(); while (e.slice(50)); if (j.one) e.play(j.one, { at: .1 }); if (j.multi) j.multi.forEach(n => e.play(n, { at: 1, gain: 1.6 }));
      if (j.viec) e.viec(j.viec); if (j.al) e.alarm(j.al); if (j.stove) e.stove(...j.stove); if (j.mus) e.music(true);
      if (!j.one) { e.pump(); for (let t = .2; t < j.len - .1; t += .2) c.suspend(t).then(() => { while (cue.length && cue[0][0] <= t + .01) e.alarm(cue.shift()[1]); e.pump(); c.resume(); }); }
      const t1 = performance.now(), b = await c.startRendering(), enc = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return { l: enc(b.getChannelData(0)), r: enc(b.getChannelData(1)), ms: performance.now() - t1, st: e.stats() };
    }, j);
    const d = s => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, chs = [d(res.l), d(res.r)];
    fs.writeFileSync(path.join(out, j.f + '.wav'), wav(chs, 48000)); if (j.len > 200) { console.log(j.f, 'audio cpu', (res.ms / j.len / 10).toFixed(1) + '%', 'peak MB', (res.st.peakBytes / 1e6).toFixed(1)); continue; }
    const m = loud(chs, 48000); T[j.f] = m; console.log(j.f.padEnd(14), `LUFS ${m.lufs.toFixed(1)}  max400 ${m.max.toFixed(1)}  peak ${m.peak.toFixed(1)}  phone ${m.phone.toFixed(1)}`, ` ${(res.st.peakBytes / 1e6).toFixed(1)}MB  audio ${(res.ms / j.len / 10).toFixed(1)}% cpu`);
  }
  if (mode === 'trim') { // targets: one-shots and alarms by their loudest 400 ms, actions by gated loudness (quiet ones on purpose), never above a peak
    const one = { o_tick: -31, o_pop: -30, o_page: -31, o_tiep: -27, o_xong: -24, o_sai: -28, o_mam: -21, al_vot: -15, al_nhac: -17, al_com: -16 }, vt = { nghi: -38, ngam: -36, camcom: -31, nem: -32, hap: -33 }, t = await pg.evaluate(() => Com.Sound._TRIM);
    for (const f in T) { const a = f[0] === 'a', g = f[0] === 'v' ? Math.min((vt[f.slice(2)] || -30) - T[f].lufs, -24 - T[f].max) : f[0] === 'b' ? 0 : f === 'mus' ? -31 - T[f].lufs : one[f] - T[f].max, k = f === 'mus' ? 'nhac' : f; if (f[0] === 'b') { if (f === 'bep_1_1') t.bep = +((t.bep || 0) - 36 - T[f].lufs).toFixed(1); continue; } if (/^(o|v|al|mus)/.test(f)) t[k] = +((t[k] || 0) + Math.min(g, (a ? -6.3 : -11) - T[f].peak)).toFixed(1); }
    if (process.argv[5] === 'write') { const p = path.join(__dirname, '../js/sound.js'); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\/\*TRIM\*\/.*?\/\*END\*\//, '/*TRIM*/' + JSON.stringify(t) + '/*END*/')); } else console.log(JSON.stringify(t)); }
  await br.close();
})();
