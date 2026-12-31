/* node dev/sound-under.js : what the listener gets - voice, music and effects measured apart inside the finished mix, and the music's level through one pause */
const L = require('./sound-lib.js'), S = L.G.Sound, M = S._t.Meter;
(async () => {
  const { voice, truth } = L.hasEspeak ? L.espeak(L.EN, 5) : L.babble(L.EN, 5), f = L.film(L.EN, truth), seg = await S.speech(voice), on = i => seg.some(s => s.tu < (i - 3) / 10 && s.den > (i + 1) / 10);
  for (const m of ['tram', 'cang', 'nhe']) {
    const x = await S.mixer({ film: f, events: L.events(f), voice, music: m }), run = mute => { mute.forEach(w => x._mute(w)); const q = new M(), n = 48000; let pk = 0; for (let a = 0; a < x.length; a += n) { const [l, r] = x.read(a, Math.min(n, x.length - a)); q.push(l, r, l.length); for (const v of l) pk = Math.max(pk, Math.abs(v)); } return q; };
    const all = run([]), noV = run(['giong']), mus = run(['tieng']); // each mute adds to the one before
    const sh = mus.b.map((p, i) => i > 2 ? -0.691 + 10 * Math.log10((mus.b[i] + mus.b[i - 1] + mus.b[i - 2] + mus.b[i - 3]) / 4 + 1e-12) : -99);
    const gaps = truth.slice(1).map((t, i) => [truth[i].den, t.tu]).filter(g => g[1] - g[0] > 0.9), pk = gaps.map(g => Math.max(...sh.slice(Math.round(g[0] * 10) + 3, Math.round(g[1] * 10) + 1)).toFixed(1));
    console.log(m.padEnd(5), 'all', all.integrated().toFixed(1), '| music under speech', mus.integrated(on).toFixed(1), '| music+sfx under speech', noV.integrated(on).toFixed(1), '| music in pauses >0.9s', pk.join(' '), '| end', Math.max(...sh.slice(-45)).toFixed(1), '| limiter', x.stats.limiter.toFixed(1));
  }
})();
