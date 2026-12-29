/* Tau.Store – the ticket stubs, the trip under way, the settings. Database of the artifact when there is one, this device otherwise.
   Documents: trips/<id>, meta/dangdi (trip under way or {trong:true}), meta/caidat. Every unsent write waits in localStorage and is sent later. */
(function (root) {
  const Tau = root.Tau = root.Tau || {};
  const KEY = 'tau:v1';
  const okTrip = t => t && typeof t.id === 'string' && isFinite(t.tu) && isFinite(t.den) && isFinite(t.batdau) && isFinite(t.phut) && t.phut > 0;
  function open(o) {
    o = o || {}; let ls = null; try { ls = o.storage || root.localStorage; ls.getItem(KEY); } catch { ls = null; }
    let box = { docs: {}, q: {} }; try { const v = JSON.parse(ls.getItem(KEY)); if (v && v.docs && v.q) box = v; } catch {}
    const subs = new Set(), busy = new Set(); let db = null, timer = 0, tries = 0;
    const save = () => { try { ls && ls.setItem(KEY, JSON.stringify(box)); } catch {} };
    const val = p => p in box.q ? box.q[p].v : box.docs[p] || null;
    const st = {
      mode: 'local',
      get pending() { return db ? Object.keys(box.q).length : 0; },
      onChange(f) { subs.add(f); return () => subs.delete(f); },
      trips() { const ps = new Set(Object.keys(box.docs).concat(Object.keys(box.q)).filter(p => p.startsWith('trips/'))); return [...ps].map(val).filter(okTrip).sort((a, b) => a.batdau - b.batdau); },
      current() { const c = val('meta/dangdi'); return okTrip(c) ? c : null; },
      settings() { return Object.assign({ mix: { tau: 1, mua: 1, ngoai: 1 }, tat: false, phut: 25 }, val('meta/caidat') || {}); },
      saveTrip(t) { put('trips/' + t.id, t); }, removeTrip(id) { const t = val('trips/' + id); put('trips/' + id, null); return t; },
      setCurrent(t) { put('meta/dangdi', t || { trong: true }); }, set(patch) { put('meta/caidat', Object.assign({}, st.settings(), patch)); },
      flush: () => pump()
    };
    let told = false; const tell = () => { if (told) return; told = true; Promise.resolve().then(() => { told = false; subs.forEach(f => { try { f(st); } catch (e) { console.error(e); } }); }); };
    function put(p, v) { v = v == null ? null : JSON.parse(JSON.stringify(v)); if (JSON.stringify(val(p)) === JSON.stringify(v)) return; box.q[p] = { v, n: (box.q[p] ? box.q[p].n : 0) + 1 }; if (!db) settle(p); save(); tell(); pump(); }
    function settle(p) { if (!db && !o.claude) { const e = box.q[p]; if (e.v === null) delete box.docs[p]; else box.docs[p] = e.v; delete box.q[p]; } }
    async function pump() {
      if (!db || timer) return;
      for (const p of Object.keys(box.q)) {
        if (busy.has(p) || !box.q[p]) continue; busy.add(p); const e = box.q[p], n = e.n;
        try { const ref = db.doc(p); if (e.v === null) await ref.delete(); else await ref.set(e.v); if (e.v === null) delete box.docs[p]; else box.docs[p] = e.v; if (box.q[p] && box.q[p].n === n) delete box.q[p]; tries = 0; save(); tell(); }
        catch (x) { const c = x && x.code; if (c === 'not_granted' || c === 'revoked') { db = null; st.mode = 'local'; tell(); return; } timer = setTimeout(() => { timer = 0; pump(); }, Math.min(60000, 1500 * 2 ** tries++)); return; }
        finally { busy.delete(p); }
        if (box.q[p]) return pump();
      }
    }
    const take = (p, v, cache) => { if (v) box.docs[p] = v; else if (!cache) delete box.docs[p]; };
    function attach(d) {
      db = d; st.mode = 'db'; let known = [0, 0, 0]; let done; const first = new Promise(r => done = r), got = i => { known[i] = 1; if (known.every(Boolean)) done(); };
      const bad = i => () => got(i);
      d.collection('trips').orderBy('batdau', 'desc').limit(1000).onSnapshot(s => { const cache = s.metadata && s.metadata.fromCache, seen = new Set(); s.docs.forEach(x => { const p = 'trips/' + x.id; seen.add(p); take(p, Object.assign({}, x.data(), { id: x.id }), cache); }); if (!cache && s.docs.length < 1000) for (const p of Object.keys(box.docs)) if (p.startsWith('trips/') && !seen.has(p) && !busy.has(p)) delete box.docs[p]; save(); tell(); got(0); }, bad(0));
      ['dangdi', 'caidat'].forEach((k, i) => d.doc('meta/' + k).onSnapshot(s => { take('meta/' + k, s.exists ? JSON.parse(JSON.stringify(s.data())) : null, s.metadata && s.metadata.fromCache); save(); tell(); got(i + 1); }, bad(i + 1)));
      pump(); return first;
    }
    let use; try { use = o.db !== undefined ? Promise.resolve(o.db) : o.claude && o.claude.use ? Promise.resolve(o.claude.use('db')) : Promise.resolve(null); } catch { use = Promise.resolve(null); }
    const wired = use.catch(() => null).then(d => d ? attach(d) : void Object.keys(box.q).forEach(p => { const e = box.q[p]; if (!o.claude) { if (e.v === null) delete box.docs[p]; else box.docs[p] = e.v; delete box.q[p]; } }));
    return Promise.race([wired, new Promise(r => setTimeout(r, o.timeoutMs || 3500))]).then(() => st);
  }
  /* pure logic of a trip, shared with the tests */
  Tau.Trip = {
    make(viec, phut, tu, now) { const d = Tau.destination(tu, phut); return { id: 'v' + now.toString(36), viec: String(viec || '').trim().slice(0, 80), phut, tu, den: d.km, batdau: now, dung: 0, tamdung: null }; },
    elapsed(t, now) { return Math.max(0, Math.min(t.phut * 60000, (t.tamdung || now) - t.batdau - (t.dung || 0))); },
    part(t, now) { return Tau.Trip.elapsed(t, now) / (t.phut * 60000); },
    km(t, now) { return t.tu + (t.den - t.tu) * Tau.Trip.part(t, now); },
    endsAt(t, now) { return now + t.phut * 60000 - Tau.Trip.elapsed(t, now); },
    pause(t, now) { return t.tamdung ? t : Object.assign({}, t, { tamdung: now }); },
    resume(t, now) { return t.tamdung ? Object.assign({}, t, { dung: (t.dung || 0) + now - t.tamdung, tamdung: null }) : t; },
    // what goes in the book; null when it was too short to count
    finish(t, now) { const ms = Tau.Trip.elapsed(t, now), xong = ms >= t.phut * 60000 - 500, km = Tau.Trip.km(t, now); if (!xong && ms < 180000) return null; return { id: t.id, viec: t.viec, phut: Math.round(ms / 6000) / 10, tu: t.tu, den: xong ? t.den : Math.max(t.tu, Tau.stopBefore(km).km), batdau: t.batdau, ketthuc: Math.round(Math.min(now, t.batdau + (t.dung || 0) + t.phut * 60000)), xong }; },
    where(trips) { if (!trips.length) return 0; const l = trips.reduce((a, b) => b.batdau > a.batdau ? b : a); return l.den >= Tau.TOTAL ? 0 : l.den; },
    laps(trips) { return trips.filter(t => t.den >= Tau.TOTAL).length; },
    // stations whose gift is on the table: those reached in the present lap
    gifts(trips, extraKm) { const last = trips.filter(t => t.den >= Tau.TOTAL).reduce((a, b) => Math.max(a, b.batdau), 0), lap = trips.filter(t => t.batdau > last), hi = Math.max(0, extraKm || 0, ...lap.map(t => t.den)); return Tau.STATIONS.filter(s => s.qua && s.km <= hi + .01); },
    week(trips, now) { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); const m = new Map(); let sum = 0; for (const t of trips) if (t.batdau >= +d) { const k = t.viec || 'Không ghi'; m.set(k, (m.get(k) || 0) + t.phut); sum += t.phut; } return { sum, rows: [...m].sort((a, b) => b[1] - a[1]) }; }
  };
  Tau.Store = { open };
  if (typeof module !== 'undefined') module.exports = Tau;
})(typeof window !== 'undefined' ? window : globalThis);
