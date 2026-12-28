/* The page itself: one input, one street. */
(async function () {
  const Pho = window.Pho, $ = id => document.getElementById(id);
  const { Brain, Store, Street, Sound = {} } = Pho;
  const el = { t: $('t'), say: $('say'), big: $('big'), small: $('small'), acts: $('acts'), chips: $('chips'), where: $('where'), sheet: $('sheet') };
  const snd = (fn, ...a) => { try { return Sound[fn] && Sound[fn](...a); } catch (e) { console.warn(e); } };
  const cap = async name => { try { return window.claude && claude.use ? await claude.use(name) : null; } catch { return null; } };
  // before 4 am it is still 'today' for someone who is up late
  const NOW = () => { const d = new Date(); if (d.getHours() < 4) { d.setDate(d.getDate() - 1); d.setHours(23, 59, 30, 0); } return +d; };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  let sample = null, tts = null, lots = [], demo = null, building = 0, dirty = false, over = false, hour = null, sayTimer = 0, sayMode = null, touched = false;
  cap('sample').then(s => sample = s); cap('tts').then(s => tts = s);
  const store = await Store.open({ claude: window.claude });
  const all = () => demo || store.entries;

  /* ---------- street ---------- */
  try { await Promise.race([Pho.House.warm(), wait(4000)]); } catch {}
  const street = Street.create($('gl'), {
    quality: 'auto',
    onFocus(lot) { label(lot); if (sayMode === 'floor') hush(); },
    onTap(lot, entryId) { if (over) return; const e = entryId && lot.entries.find(x => x.id === entryId); snd('play', 'chon'); e ? showEntry(e) : lot.today && !demo ? el.t.focus() : showLot(lot); }
  });
  Pho.street = street; Pho.store = store;
  const insets = () => { const wide = innerWidth >= 900; street.setInsets && street.setInsets({ top: wide ? 40 : 104, bottom: wide ? 110 : (sayMode === 'ask' || sayMode === 'loa') ? 150 + el.say.offsetHeight : 138 }); };
  insets(); addEventListener('resize', () => { insets(); street.resize(); });
  street.on('build', p => snd('play', p));
  street.on('tick', i => i && snd('ambience', i));
  street.on('overview', on => { over = on; $('city').setAttribute('aria-pressed', on); if (lots.length) label(focusedLot()); });

  const WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayName = day => { const [y, m, d] = day.split('-').map(Number); const t = new Date(y, m - 1, d); return WD[t.getDay()] + ' ' + d + '/' + m + (y === new Date().getFullYear() ? '' : '/' + y); };
  function label(lot) {
    document.body.classList.toggle('over', over);
    if (!lot || over) { el.where.textContent = ''; return; }
    el.where.textContent = lot.kind === 'gap' ? (lot.days || 1) + ' ngày vắng' : lot.today ? 'Hôm nay, ' + dayName(lot.day).toLowerCase() : dayName(lot.day);
    chips();
  }
  function rebuild(keep = true) {
    if (building) { dirty = true; return; }
    dirty = false;
    lots = Brain.lots(all(), NOW());
    street.setLots(lots, { keepFocus: keep });
  }
  const todayIndex = () => lots.length - 1;
  const lotOf = id => lots.findIndex(l => l.entries && l.entries.some(e => e.id === id));
  const focusedLot = () => lots[street.focusIndex()];

  /* ---------- the little card ---------- */
  function say(big, { small = '', acts = [], quiet = false, ms = 0, mode = 'say' } = {}) {
    clearTimeout(sayTimer); sayMode = mode;
    el.big.textContent = big; el.small.textContent = small; el.say.classList.toggle('quiet', quiet); el.say.classList.toggle('toast', mode === 'toast');
    el.acts.replaceChildren(...acts.map(([txt, fn, cls]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (cls) b.className = cls; if (cls === 'x') b.setAttribute('aria-label', 'Đóng'); b.onclick = fn; return b; }));
    el.say.hidden = true; void el.say.offsetWidth; el.say.hidden = false; insets();
    if (ms) sayTimer = setTimeout(hush, ms);
  }
  function hush() { clearTimeout(sayTimer); el.say.hidden = true; if (sayMode === 'ask') { street.spotlight(null); snd('play', 'den_len'); } if (sayMode === 'loa') stopLoa(); sayMode = null; insets(); }
  const X = ['×', () => hush(), 'x'];

  const clock = ms => { const d = new Date(ms); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const money = n => n >= 1e6 ? (n / 1e6).toLocaleString('vi', { maximumFractionDigits: 2 }) + ' triệu' : Math.round(n / 1000) + 'k';
  function showEntry(e) {
    const small = [dayName(e.day), clock(e.at), e.amount ? money(e.amount) : ''].filter(Boolean).join(' · ');
    const acts = demo ? [X] : [['Sửa', () => edit(e)], ['Phá tầng này', () => remove(e)], X];
    say(e.text, { small, acts, quiet: true, mode: 'floor' });
  }
  function showLot(lot) {
    if (lot.kind === 'gap') return say((lot.days || 1) + ' ngày không ai kể gì.', { quiet: true, ms: 2600, mode: 'floor' });
    if (lot.entries.length) showEntry(lot.entries[0]);
  }
  let editing = null;
  function edit(e) { hush(); editing = e; el.t.value = e.text; el.t.focus(); el.t.select(); }
  async function remove(e) {
    await store.remove(e.id); snd('play', 'gach'); rebuild();
    say('Đã phá: ' + (e.sign || e.text), { quiet: true, ms: 7000, mode: 'toast', acts: [['Xây lại', async () => { hush(); building++; store.restore(e); await wait(0); building--; await raise([e]); }, 'hot']] });
  }

  /* ---------- telling and asking ---------- */
  let site = Promise.resolve();                         // one building site at a time
  const raise = entries => site = site.catch(() => {}).then(() => raiseNow(entries));
  async function raiseNow(entries) {                       // the new floors go up, one at a time
    building++;
    try {
      for (const e of entries) {
        lots = Brain.lots(all(), NOW());
        const later = entries.slice(entries.indexOf(e) + 1).map(x => x.id);
        const now = lots.map(l => l.entries && l.entries.some(x => later.includes(x.id)) ? { ...l, entries: l.entries.filter(x => !later.includes(x.id)) } : l);
        const i = now.findIndex(l => l.entries && l.entries.some(x => x.id === e.id));
        if (i < 0) continue;
        if (now[i].entries.length === 1 && now[i].kind !== 'house') now[i].kind = 'house';
        street.setLots(now, { keepFocus: true, building: e.id });
        await Promise.race([street.build(now[i], e.id), wait(9000)]);
      }
    } finally { building--; }
    if (dirty || !building) rebuild();
  }
  async function tell(text, old) {
    if (Brain.isQuestion(text) && !old) return ask(text);
    if (demo) leaveDemo();
    if (over) { street.overview(false); await wait(500); }
    const now = NOW(), ctx = { now, recent: store.entries.slice(-20), habits: Brain.rhythms(store.entries, now) };
    const found = Brain.localUnderstand(text, ctx);
    if (old) {
      if (found.length) {
        const { id, ...n } = found[0];
        await store.update(old.id, { ...n, text, day: old.day, at: old.at }); rebuild();
        refine([{ ...old, ...n, text, day: old.day, at: old.at }], text);
      }
      return;
    }
    if (!found.length) return say('Phố chưa hiểu câu này, kể lại nhé.', { quiet: true, ms: 4000 });
    hush();
    building++;                                          // hold redraws until the floor drops
    let added; try { added = store.add(found); await wait(0); } finally { building--; }
    if (!added.length) return;
    navigator.vibrate && navigator.vibrate(12);
    const better = refine(added, text);
    await raise(added);
    await Promise.race([better, wait(2500)]);
    if (sayMode === 'ask') return;
    const last = store.entries.find(e => e.id === added[added.length - 1].id) || added[added.length - 1];
    const past = last.day !== Pho.today() ? ' · ' + dayName(last.day) : '';
    say(last.sign || 'Đã xây', { small: (added.length > 1 ? added.length + ' tầng mới' : 'Tầng mới') + past, ms: 5000, mode: 'toast', acts: [['Hoàn tác', async () => { hush(); for (const e of added) await store.remove(e.id); rebuild(); }]] });
  }
  Pho.today = () => { const d = new Date(NOW()); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  async function refine(entries, text) {
    if (!sample) return;
    try {
      const out = await Brain.refine(entries, text, { sample });
      for (const e of out || []) { const o = store.entries.find(x => x.id === e.id); if (o && JSON.stringify(o) !== JSON.stringify(e)) { const { id, ...p } = e; await store.update(id, p); } }
      rebuild();
    } catch (e) { console.warn(e); }
  }
  let askNo = 0;
  async function ask(text) {
    const my = ++askNo; document.body.classList.add('busy'); sayMode = 'ask'; await site.catch(() => {}); if (my !== askNo) return; snd('play', 'den');
    if (over) { street.overview(false); await wait(400); }
    street.spotlight([]);
    let a; try { a = await Brain.ask(text, all(), { now: NOW(), sample: demo ? null : sample }); } catch (e) { console.warn(e); a = { say: 'Phố chưa nghe rõ câu này.', ids: [] }; }
    document.body.classList.remove('busy'); if (my !== askNo) return;
    const hits = [...new Set(a.ids.map(lotOf).filter(i => i >= 0))];
    if (!hits.length) { street.spotlight(null); return say(a.say, { acts: [X], ms: 6000 }); }
    street.spotlight(hits.map(i => lots[i].id));
    let k = 0;
    const show = () => {
      street.focus(hits[k], { animate: true });
      const e = all().find(x => x.id === a.ids.find(id => lotOf(id) === hits[k]));
      const acts = [];
      if (k < hits.length - 1) acts.push(['Trước đó', () => { k++; show(); }]);
      if (k > 0) acts.push(['Gần hơn', () => { k--; show(); }]);
      acts.push(X);
      say(a.say, { small: (e ? '“' + e.text + '” · ' + dayName(e.day) : '') + (hits.length > 1 ? ' · ' + (k + 1) + '/' + hits.length : ''), acts, mode: 'ask' });
    };
    show();
  }

  /* ---------- chips: the way back, habits that are due, examples ---------- */
  let chipKey = '';
  function chips() {
    const list = [], now = NOW(), away = lots.length && street.focusIndex() < todayIndex();
    if (demo) list.push(['Về phố của tôi', '', leaveDemo, 'due']);
    else if (away) list.push(['Về hôm nay', '', () => { hush(); street.focus(todayIndex(), { animate: true }); }]);
    if (demo) for (const q of ['Lần cuối cắt tóc khi nào?', 'Tháng này ăn phở mấy lần?', 'Tiêu bao nhiêu cho cà phê?']) list.push([q, '', () => ask(q)]);
    else {
      for (const h of Brain.rhythms(store.entries, now).filter(h => h.due && h.due !== 'som').slice(0, 3)) list.push([h.label, h.daysSince + ' ngày', () => tell(h.label), 'due']);
      if (list.length < 3) for (const s of Brain.suggestions(store.entries, now).slice(0, 3)) list.push([s, '', () => /^(lần cuối|hôm qua)/.test(s) ? ask(s) : (el.t.focus(), el.t.placeholder = s)]);
    }
    const key = JSON.stringify(list.map(l => l.slice(0, 2))); if (key === chipKey) return; chipKey = key;
    el.chips.replaceChildren(...list.map(([txt, sm, fn, cls]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (sm) { const s = document.createElement('small'); s.textContent = sm; b.append(s); } if (cls) b.className = cls; b.onclick = fn; return b; }));
  }

  /* ---------- ward loudspeaker ---------- */
  let loaOn = false;
  async function loa() {
    if (loaOn) return hush();
    loaOn = true; $('loa').classList.add('on');
    const b = Brain.bulletin(all(), NOW(), pname());
    say(b.text, { quiet: true, acts: [X], mode: 'loa' });
    snd('play', 'loa'); snd('duck', 20000);
    await wait(2400); if (!loaOn) return;
    snd('play', 'loa_nen');
    if (tts && !store.settings.muted) { try { await tts.speak(b.text, { language: 'vi', rate: .95 }); } catch { await wait(7000); } } else await wait(9000);
    if (loaOn) hush();
  }
  function stopLoa() { loaOn = false; $('loa').classList.remove('on'); try { tts && tts.stop(); } catch {} snd('play', 'loa_nen_stop'); snd('duck', 0); }
  $('loa').onclick = loa;

  /* ---------- city, sheet ---------- */
  $('city').onclick = () => { hush(); over = !over; $('city').setAttribute('aria-pressed', over); street.overview(over); label(focusedLot()); };
  const pname = () => demo ? 'MẪU' : (store.settings.street || 'CỦA TÔI');
  function applySettings() { $('pname').textContent = pname(); street.setName && street.setName(pname()); snd('setMuted', !!store.settings.muted); $('ssound').setAttribute('aria-checked', !store.settings.muted); }
  $('plate').onclick = () => { hush(); $('sname').value = store.settings.street || ''; $('smode').textContent = store.mode === 'db' ? 'Nhật ký lưu trong tài khoản Claude của bạn.' : 'Đang lưu tạm trên máy này.'; el.sheet.showModal(); document.activeElement.blur(); };
  el.sheet.onclick = e => { if (e.target === el.sheet) el.sheet.close(); };
  el.sheet.onclose = () => { const v = $('sname').value.trim().toUpperCase(); if (v !== (store.settings.street || '')) Promise.resolve(store.setSettings({ street: v })).then(applySettings); };
  $('ssound').onclick = async () => { await store.setSettings({ muted: !store.settings.muted }); applySettings(); };
  $('ssky').onclick = e => { const b = e.target.closest('button'); if (!b) return; for (const x of $('ssky').children) x.setAttribute('aria-pressed', x === b); hour = b.dataset.h ? +b.dataset.h : null; street.setHour(hour); };
  $('scopy').onclick = async e => { try { await navigator.clipboard.writeText(store.exportJSON()); e.target.textContent = 'Đã chép'; } catch { e.target.textContent = 'Không chép được'; } setTimeout(() => e.target.textContent = 'Chép toàn bộ nhật ký', 1800); };
  $('sdemo').onclick = () => { el.sheet.close(); enterDemo(); };
  cap('downloads').then(d => { if (!d) return; $('sphoto').hidden = false; $('sphoto').onclick = async () => { el.sheet.close(); try { await d.save({ filename: 'pho.png', data: await street.snapshot(1080, 1920) }); } catch (e) { console.warn(e); } }; });
  function enterDemo() { hush(); demo = Pho.demo(NOW()); applySettings(); rebuild(false); street.focus(todayIndex(), { animate: false }); say('Đây là phố mẫu, dữ liệu bịa.', { small: 'Vuốt đi, hoặc bấm một câu hỏi bên dưới.', quiet: true, ms: 5000 }); chips(); label(focusedLot()); }
  function leaveDemo() { hush(); demo = null; applySettings(); street.spotlight(null); rebuild(false); street.focus(todayIndex(), { animate: false }); chips(); label(focusedLot()); }

  /* ---------- typing, speaking ---------- */
  $('f').onsubmit = e => { e.preventDefault(); const v = el.t.value.trim(); snd('unlock'); if (!v) { el.t.focus(); return; } const old = editing; editing = null; el.t.value = ''; el.t.blur(); tell(v, old).catch(err => { console.error(err); el.t.value = v; editing = old; say('Chưa xây được, thử lại nhé.', { quiet: true, ms: 4000 }); }); };
  el.t.onfocus = () => { document.body.classList.add('typing'); if (sayMode && sayMode !== 'ask') hush(); };
  el.t.onblur = () => { document.body.classList.remove('typing'); if (editing && !el.t.value) editing = null; };
  if (window.visualViewport) { const kb = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'); visualViewport.addEventListener('resize', kb); visualViewport.addEventListener('scroll', kb); }
  cap('dictation').then(d => {
    if (!d) return; const m = $('mic'); m.hidden = false; let on = false, base = '';
    d.onPartial(({ text }) => el.t.value = (base + ' ' + text).trim()); d.onFinal(({ text }) => { base = (base + ' ' + text).trim(); el.t.value = base; });
    d.onState(({ state }) => { on = state === 'listening'; m.classList.toggle('on', on); });
    m.onclick = () => { if (on) return d.stop().then(() => $('f').requestSubmit()); base = ''; d.start().catch(e => { if (e.code === 'not_granted') m.hidden = true; }); };
  });
  addEventListener('pointerdown', () => { if (!touched) { touched = true; } snd('unlock'); }, { capture: true });
  addEventListener('keydown', e => { if (e.key === 'Escape') hush(); });

  try { const hot = window.claude && claude.hot; if (hot) { hot.snapshot(() => ({ t: el.t.value })); hot.ready && hot.ready(d => { if (d && d.t) el.t.value = d.t; }); } } catch {}

  /* ---------- go ---------- */
  store.onChange(() => { applySettings(); if (!demo) { rebuild(); chips(); } });
  var day = Pho.today(); setInterval(() => { if (Pho.today() !== day) { day = Pho.today(); if (!demo) rebuild(); } }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Pho.today() !== day) { day = Pho.today(); rebuild(false); } });
  applySettings(); rebuild(false); street.focus(todayIndex(), { animate: false }); label(focusedLot()); chips();
  await wait(350); $('boot').classList.add('off');
  if (window.claude && claude.use) {} else if (location.hash === '#mau') enterDemo();
})().catch(e => { console.error(e); const b = document.getElementById('boot'); b.classList.remove('off'); b.innerHTML = '<b>PHỐ</b>'; const p = document.createElement('p'); p.textContent = 'Phố chưa mở được. Tải lại trang giúp mình.'; b.append(p); });
