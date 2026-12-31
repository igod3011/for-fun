/* node dev/sound-render.js <outdir> [bank|music|mix] : wav files to look at and listen to */
const L = require('./sound-lib.js'), S = L.G.Sound, fs = require('fs'), d = process.argv[2], w = process.argv[3] || 'all'; fs.mkdirSync(d, { recursive: true });
(async () => {
  if (/bank|all/.test(w)) for (const n of S.NAMES) { const g = L.SR * 0.35, v = [0, 1, 2].slice(0, S._t.ONE[n][1]).map(i => S._t.shot(n, i)), N = v.reduce((a, z) => a + z.l.length + g, 0), l = new Float32Array(N), r = new Float32Array(N); let o = 0; v.forEach(z => { l.set(z.l, o); r.set(z.r, o); o += z.l.length + g; }); L.wav(`${d}/s_${n}.wav`, L.buffer([l, r])); }
  if (/music|all/.test(w)) for (const m of ['tram', 'cang', 'nhe']) { const t = Date.now(), b = await S.mix({ music: m, duration: +process.argv[4] || 90 }); L.wav(`${d}/m_${m}.wav`, b); console.log(m, Date.now() - t, 'ms', JSON.stringify(b.stats)); }
  if (/mix|all/.test(w)) { const { voice, truth } = L.hasEspeak ? L.espeak(L.EN, 5) : L.babble(L.EN, 5), f = L.film(L.EN, truth), ev = L.events(f); L.wav(`${d}/x_voice.wav`, voice); for (const m of ['tram', 'cang', 'nhe']) { const b = await S.mix({ film: f, events: ev, voice, music: m }); L.wav(`${d}/x_${m}.wav`, b); console.log(m, JSON.stringify(b.stats)); } fs.writeFileSync(`${d}/x.json`, JSON.stringify({ truth, ev, film: f })); }
})();
