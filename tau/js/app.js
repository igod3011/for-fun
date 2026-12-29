/* The page: a ticket, a journey, a book of stubs. */
(async function () {
  const Tau = window.Tau, T = Tau.Trip, $ = id => document.getElementById(id), now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms));
  const snd = (f, ...a) => { try { return Tau.Sound && Tau.Sound[f] && Tau.Sound[f](...a); } catch (e) { console.warn(e); } };
  const el = (tag, txt, cls) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  const store = await Tau.Store.open({ claude: window.claude });
  const world = Tau.World.create($('gl'), { quality: 'auto' }), cabin = Tau.Cabin && Tau.Cabin.create(world), station = Tau.Station && Tau.Station.create(world);
  Tau.app = { store, world, cabin, station };

  let state = 'ga', trip = null, phut = 25, sky = null, rain = null, shown = null, nghiDen = 0, touched = 0, cues = {}, lamp = null;
  const CRUISE = 14, city = km => km < 6 || km > 1712;   // metres per second at speed 1; trains crawl through Hà Nội and Sài Gòn
  // where the train is after t seconds of a trip: it starts gently and stops exactly at the station
  function along(tr, t) { const L = tr.phut * 60, D = (tr.den - tr.tu) * 1000, a = Math.min(city(tr.tu) ? 200 : 50, L * .3), b = Math.min(city(tr.den) ? 130 : 40, L * .2), v = D / (L - (a + b) / 2); if (t <= 0) return { d: 0, v: 0 }; if (t >= L) return { d: D, v: 0 }; if (t < a) return { d: v * t * t / (2 * a), v: v * t / a }; if (t > L - b) { const r = L - t; return { d: D - v * r * r / (2 * b), v: v * r / b }; } return { d: v * (t - a / 2), v }; }

  /* ---------- layout ---------- */
  const layout = () => { const f = document.querySelector('footer').offsetHeight; world.setInsets && world.setInsets({ top: 66, bottom: state === 'chay' ? 96 : f + 6 }); };
  addEventListener('resize', () => { world.resize(); layout(); });
  const show = s => { state = s; document.body.className = s; $('ve').hidden = s !== 'ga'; $('chay').hidden = s !== 'chay'; $('den').hidden = s !== 'den'; $('nut').hidden = true; layout(); };
  const mm = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const gio = m => m < 60 ? Math.round(m) + ' phút' : Math.floor(m / 60) + ' giờ' + (Math.round(m % 60) ? ' ' + Math.round(m % 60) + ' phút' : '');
  const here = () => T.where(store.trips()), stop = km => Tau.stopAt(km);

  /* ---------- the ticket ---------- */
  $('phut').append(...[25, 50, 90].map(m => { const b = el('button', m + "'"); b.type = 'button'; b.dataset.m = m; b.setAttribute('aria-label', m + ' phút'); b.onclick = () => { phut = m; store.set({ phut: m }); snd('play', 'cham'); form(); }; return b; }));
  function form() {
    for (const b of $('phut').children) b.setAttribute('aria-pressed', +b.dataset.m === phut);
    const km = here(), d = Tau.destination(km, phut); $('toi').textContent = stop(km).ten + ' đi ' + d.ten + ', ' + (d.km - km) + ' km';
    const seen = [...new Set(store.trips().slice().reverse().map(t => t.viec).filter(Boolean))].slice(0, 6), key = seen.join('\n');
    if ($('cu').dataset.k !== key) { $('cu').dataset.k = key; $('cu').replaceChildren(...seen.map(v => { const b = el('button', v); b.type = 'button'; b.onclick = () => { $('viec').value = v; snd('play', 'giay'); }; return b; })); layout(); }
  }
  function ticket(t) { cabin && cabin.setTicket && cabin.setTicket(t ? { viec: t.viec || 'Ngồi yên một lúc', phut: t.phut, tu: stop(t.tu).ten, den: stop(t.den).ten, so: String(store.trips().length + 1).padStart(4, '0') } : null); }
  const halts = (...k) => world.setStops && world.setStops(k.map(x => x * 1000));
  function atStation(km) { halts(km, trip ? trip.den : km); world.setSpeed(0, { now: true }); world.setKm(km); shown = null; station && station.prepare(stop(km), km * 1000); }

  $('ve').onsubmit = e => {
    e.preventDefault(); $('viec').blur(); snd('unlock'); if (state !== 'ga') return;
    const t = T.make($('viec').value, phut, here(), now()); store.setCurrent(t); board(t, true);
  };
  function board(t, fresh) {
    trip = t; cues = {}; ticket(t); $('lam').textContent = t.viec; show('chay'); awake();
    if (fresh) { atStation(t.tu); snd('play', 'sanga_tat'); snd('play', 'coi'); setTimeout(() => snd('play', 'chuyenbanh'), 1800); }
    else { halts(t.tu, t.den); const p = along(t, T.elapsed(t, now()) / 1000); world.setKm(t.tu + p.d / 1000); }
    if (!fresh && station) station.prepare(stop(t.den), t.den * 1000);
    cues.next = !fresh; keepAwake();
  }

  /* ---------- every frame ---------- */
  let clock = 0;
  world.on('tick', (dt, t, env) => {
    try { cabin && cabin.update(dt, t, env); station && station.update(dt, t, env); } catch (e) { if (!cues.err) { cues.err = 1; console.error(e); } }
    if (state === 'chay' && trip) {
      const s = T.elapsed(trip, now()) / 1000, p = along(trip, s), goal = trip.tu * 1000 + p.d, err = goal - world.km() * 1000;
      if (Math.abs(err) > 400) world.setKm(goal / 1000);
      world.setSpeed(trip.tamdung ? 0 : Math.max(0, Math.min(1.6, (p.v + (Math.abs(err) > 1.5 || p.v < 3 ? err / 3 : 0)) / CRUISE)));
      const left = trip.phut * 60 - s;
      if (!cues.next && p.d > 900) { cues.next = 1; station && station.prepare(stop(trip.den), trip.den * 1000); }
      if (left < 11 && !cues.brk) { cues.brk = 1; snd('play', 'phanh'); }
      if (left <= 0) arrive();
    }
    env.station = state === 'chay' ? 0 : 1; env.segment = Tau.segmentAt(env.km).id; snd('update', env);
    if ((clock += dt) > .25) { clock = 0; second(); }
  });
  
  function second() {
    if (state === 'chay' && trip) {
      $('con').textContent = mm(trip.phut * 60000 - T.elapsed(trip, now())); $('da').style.width = 100 * T.part(trip, now()) + '%';
      const km = world.km(), n = Tau.stationAfter(km), txt = trip.tamdung ? 'Tàu đang dừng' : Tau.segmentAt(km).ten; if (txt !== shown) { shown = txt; $('noi').textContent = txt; } $('noi').title = 'Ga lớn tiếp theo: ' + n.ten;
      if (trip.tamdung) { document.body.classList.remove('yen'); $('tam').textContent = 'Chạy tiếp'; $('nut').hidden = false; } else if (now() - touched > 6000 && !document.querySelector('dialog[open]')) { document.body.classList.add('yen'); if (!$('nut').hidden && now() - touched > 9000) $('nut').hidden = true; }
      const hi = Tau.stationBefore(km + .001); if (hi.qua && hi.km > trip.tu && !gifts.has(hi.qua)) gift(hi);
    } else {
      const t = 'Ga ' + stop(world.km()).ten; if (t !== shown) { shown = t; $('noi').textContent = t; }
      if (nghiDen) { const l = nghiDen - now(); $('nghi').textContent = l > 0 ? 'Nghỉ ' + mm(l) : 'Hết giờ nghỉ'; if (l <= 0) { nghiDen = 0; snd('play', 'loa'); } }
    }
    const h = sky == null ? new Date().getHours() : sky, want = store.settings().den == null ? (h < 7 || h >= 17 ? 1 : 0) : store.settings().den ? 1 : 0; if (want !== lamp) { lamp = want; cabin && cabin.lamp && cabin.lamp(want); }
  }
  /* things on the table */
  const gifts = new Set();
  function table() { const g = T.gifts(store.trips(), trip ? T.km(trip, now()) : 0).map(s => s.qua); if (g.join() === [...gifts].join()) return; gifts.clear(); g.forEach(x => gifts.add(x)); cabin && cabin.setItems(g); }
  function gift(s) { gifts.add(s.qua); cabin && cabin.addItem(s.qua, { animate: true }); snd('play', 'dat'); say(s.ten + ': ' + s.quaTen.toLowerCase()); }

  function arrive() {
    const f = T.finish(trip, now()), late = now() - f.ketthuc > 20000; trip = null; store.setCurrent(null); store.saveTrip(f);
    const whole = f.den >= Tau.TOTAL; world.setSpeed(0); if (late || Math.abs(world.km() - f.den) > .3) atStation(f.den); $('noi').textContent = '';
    show('den'); nghiDen = 0; $('nghi').textContent = 'Nghỉ 5 phút';
    $('dh').textContent = whole ? 'Sài Gòn! Bạn đã đi hết nước.' : 'Tới ga ' + stop(f.den).ten; $('dp').textContent = gio(f.phut) + (f.viec ? ' cho “' + f.viec + '”' : '') + '. Tuần này ' + gio(T.week(store.trips(), now()).sum) + '.';
    const s = Tau.STATIONS.find(x => x.km === f.den && x.qua); if (s && !gifts.has(s.qua)) gift(s);
    snd('play', whole ? 'hanhtrinhxong' : 'loa'); setTimeout(() => { snd('play', 'loa_noi'); snd('play', 'sanga'); }, 2600); setTimeout(() => { cabin && cabin.punch && cabin.punch(); setTimeout(() => snd('play', 'bam'), 790); }, 1500);
    navigator.vibrate && navigator.vibrate([60, 80, 60]); layout();
  }
  function home() { trip = null; const km = here(); if (Math.abs(world.km() - km) > .05) atStation(km); ticket(null); show('ga'); $('viec').value = ''; form(); table(); layout(); }
  $('tiep').onclick = () => { snd('unlock'); const last = store.trips().slice(-1)[0], v = last ? last.viec : ''; const t = T.make(v, phut, here(), now()); store.setCurrent(t); if (t.tu === 0) table(); board(t, true); };
  $('nghi').onclick = () => { nghiDen = nghiDen ? 0 : now() + 300000; if (!nghiDen) $('nghi').textContent = 'Nghỉ 5 phút'; snd('play', 'tra'); second(); };
  $('thoi').onclick = () => { snd('play', 'giay'); home(); };

  $('dong').onclick = () => { awake(); $('nut').hidden = !$('nut').hidden; $('tam').textContent = trip && trip.tamdung ? 'Chạy tiếp' : 'Dừng tàu'; $('xuong').textContent = 'Xuống tàu'; delete $('xuong').dataset.sure; };
  $('tam').onclick = () => { if (!trip) return; trip = trip.tamdung ? T.resume(trip, now()) : T.pause(trip, now()); store.setCurrent(trip); snd('play', trip.tamdung ? 'phanh' : 'coi'); $('tam').textContent = trip.tamdung ? 'Chạy tiếp' : 'Dừng tàu'; awake(); second(); };
  $('xuong').onclick = () => {
    if (!trip) return; const b = $('xuong'), f = T.finish(trip, now()); awake();
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = f ? 'Xuống, giữ ' + gio(f.phut) : 'Xuống, bỏ vé này'; return; }
    delete b.dataset.sure; store.setCurrent(null); if (f) store.saveTrip(f); snd('play', 'phanh'); home(); snd('play', 'sanga');
  };
  function awake() { touched = now(); document.body.classList.remove('yen'); }
  addEventListener('pointerdown', e => { awake(); snd('unlock'); if (e.target === $('gl') && cabin && cabin.pick) { const id = cabin.pick(e.clientX, e.clientY); if (id) { cabin.knock(id); snd('play', id === 'tra' ? 'tra' : 'cham'); const s = Tau.STATIONS.find(s => s.qua === id); if (s) say(s.quaTen + ', ga ' + s.ten); } } }, true);
  let lock = null; async function keepAwake() { try { lock = await navigator.wakeLock.request('screen'); } catch {} }
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (state === 'chay') { keepAwake(); if (trip) { const p = along(trip, T.elapsed(trip, now()) / 1000); world.setKm(trip.tu + p.d / 1000); if (T.part(trip, now()) >= 1) arrive(); } } });
  // a computer keeps the tab in the background: no frames there, so a slow clock announces the arrival
  setInterval(() => {
    if (!document.hidden) return; let v = 0, km = world.km();
    if (state === 'chay' && trip) { const t = T.elapsed(trip, now()) / 1000, p = along(trip, t); km = trip.tu + p.d / 1000; v = trip.tamdung ? 0 : p.v / CRUISE; if (trip.phut * 60 - t < 11 && !cues.brk) { cues.brk = 1; snd('play', 'phanh'); } if (T.part(trip, now()) >= 1) { arrive(); v = 0; } }
    snd('update', { ...world.env, km, S: km * 1000, speed: v, station: state === 'chay' ? 0 : 1, segment: Tau.segmentAt(km).id });
    if (nghiDen && now() > nghiDen) { nghiDen = 0; snd('play', 'loa'); }
  }, 1000);
  world.on('feature', f => { if (!f || f.on === false) return; const e = { tauNguoc: 'tau_nguoc', chan: 'duongngang', sam: 'sam' }[f.kind]; if (e) setTimeout(() => snd('event', e), 1000 * (f.delay || 0)); });

  /* ---------- sheets ---------- */
  let toastT = 0; function say(txt, undo) { const t = $('toast'); t.firstElementChild.textContent = txt; t.lastElementChild.hidden = !undo; t.lastElementChild.onclick = () => { undo(); t.hidden = true; }; t.style.bottom = document.querySelector('dialog[open]') ? '20px' : document.querySelector('footer').offsetHeight + 12 + 'px'; (document.querySelector('dialog[open]') || document.body).append(t); t.style.position = t.parentNode === document.body ? 'absolute' : 'sticky'; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3000); }
  const press = (box, f) => { for (const b of box.children) b.setAttribute('aria-pressed', f(b)); };
  function settings() { const s = store.settings(); $('mtau').value = s.mix.tau * 100; $('mmua').value = s.mix.mua * 100; $('mngoai').value = s.mix.ngoai * 100; $('tieng').setAttribute('aria-checked', !s.tat); $('denban').setAttribute('aria-checked', !!lamp); press($('troi'), b => b.dataset.h === (sky == null ? '' : String(sky))); press($('ngu'), b => +b.dataset.p === ngu); $('imlang').setAttribute('aria-checked', !!s.vankeu); press($('mua'), b => b.dataset.r === (rain == null ? '' : String(rain))); snd('setMix', s.mix); snd('setMuted', !!s.tat); }
  $('bam').onclick = () => { settings(); $('dcd').showModal(); };
  for (const [id, k] of [['mtau', 'tau'], ['mmua', 'mua'], ['mngoai', 'ngoai']]) { $(id).oninput = () => snd('setMix', { ...store.settings().mix, [k]: $(id).value / 100 }); $(id).onchange = () => store.set({ mix: { ...store.settings().mix, [k]: $(id).value / 100 } }); }
  $('tieng').onclick = () => { store.set({ tat: !store.settings().tat }); settings(); };
  let ngu = 0; $('ngu').onclick = e => { const b = e.target.closest('button'); if (!b) return; ngu = +b.dataset.p; snd('sleepFade', ngu); settings(); };
  $('imlang').onclick = () => { store.set({ vankeu: !store.settings().vankeu }); session(); settings(); };
  function session() { if (Tau.Sound) Tau.Sound.session = store.settings().vankeu ? 'playback' : 'ambient'; try { if (navigator.audioSession) navigator.audioSession.type = Tau.Sound.session; } catch {} }
  $('denban').onclick = () => { store.set({ den: !lamp }); second(); settings(); };
  $('troi').onclick = e => { const b = e.target.closest('button'); if (!b) return; sky = b.dataset.h === '' ? null : +b.dataset.h; world.setHour(sky); second(); settings(); };
  $('mua').onclick = e => { const b = e.target.closest('button'); if (!b) return; rain = b.dataset.r === '' ? null : +b.dataset.r; world.setWeather(rain == null ? null : { rain, cloud: rain ? .9 : .3, fog: rain ? .3 : .1 }); settings(); };
  function book() {
    const tr = store.trips(), w = T.week(tr, now()), km = trip ? T.km(trip, now()) : here(), all = tr.reduce((a, t) => a + t.phut, 0);
    $('stuan').textContent = w.sum ? 'Tuần này ' + gio(w.sum) : 'Tuần này chưa đi chuyến nào';
    $('sviec').replaceChildren(...w.rows.slice(0, 6).map(([v, m]) => { const d = el('div', null, 'thanh'), r = el('div'); r.append(el('span', v), el('b', gio(m))); const i = el('i'); i.style.width = Math.max(2, 100 * m / w.rows[0][1]) + '%'; d.append(r, i); return d; }));
    const line = $('stuyen'), p = 100 * km / Tau.TOTAL, i = el('i'), b = el('b'); i.style.width = p + '%'; b.style.left = p + '%'; const laps = T.laps(tr); line.replaceChildren(i, b, el('span', 'Hà Nội'), el('span', 'Sài Gòn, còn ' + Math.round(Tau.TOTAL - km).toLocaleString('vi') + ' km')); line.title = laps ? 'Đã đi hết nước ' + laps + ' lần' : '';
    $('scuong').replaceChildren(...(tr.length ? tr.slice().reverse().slice(0, 60).map(t => { const d = el('div', null, 'cuong'), l = el('div'), dt = new Date(t.batdau); l.append(el('b', t.viec || 'Không ghi việc'), el('small', stop(t.tu).ten + ' đi ' + stop(t.den).ten + ', ' + dt.getDate() + '/' + (dt.getMonth() + 1))); const x = el('button', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Bỏ cuống vé này'); x.onclick = () => { const old = store.removeTrip(t.id); book(); say('Đã bỏ một cuống vé', () => { store.saveTrip(old); book(); }); }; d.append(l, el('em', Math.round(t.phut) + "'"), x); return d; }) : [el('p', 'Đi xong chuyến đầu là có cuống vé.', 'mo')]));
    $('smode').textContent = (all ? 'Tổng cộng ' + gio(all) + (laps ? ', đi hết nước ' + laps + ' lần' : '') + '. ' : '') + (store.mode === 'db' ? '' : 'Đang lưu tạm trên máy này.');
  }
  $('bso').onclick = () => { book(); $('dso').showModal(); snd('play', 'giay'); };
  for (const d of document.querySelectorAll('dialog')) { d.onclick = e => { if (e.target === d) d.close(); }; d.onclose = () => { document.body.append($('toast')); $('toast').hidden = true; if (d.id === 'dso' && state === 'ga') home(); awake(); }; }

  /* ---------- go ---------- */
  store.onChange(() => { const c = store.current(); if (state === 'ga') { if (c && !trip && T.part(c, now()) < 1) return board(c, false); form(); if (Math.abs(world.km() - here()) > .05) home(); } else if (state === 'chay' && trip && !c && store.mode === 'db' && store.trips().some(t => t.id === trip.id)) home(); else if (state === 'chay' && c && trip && c.id === trip.id && (c.tamdung !== trip.tamdung || c.dung !== trip.dung)) trip = c; if (state !== 'chay') table(); });
  phut = store.settings().phut || 25; session(); settings();
  const cur = store.current(); atStation(here()); form(); table();
  try { const hot = window.claude && claude.hot; if (hot) { hot.snapshot(() => ({ v: $('viec').value })); hot.ready && hot.ready(d => { if (d && d.v) $('viec').value = d.v; }); } } catch {}
  show('ga'); if (cur) { board(cur, false); if (T.part(cur, now()) >= 1) arrive(); } second(); world.start();
  await wait(500); $('boot').classList.add('off');
})().catch(e => { console.error(e); const b = document.getElementById('boot'); b.classList.remove('off'); b.replaceChildren(Object.assign(document.createElement('b'), { textContent: 'Ghế cửa sổ' }), Object.assign(document.createElement('p'), { textContent: 'Tàu chưa chạy được. Tải lại trang giúp mình.' })); });
