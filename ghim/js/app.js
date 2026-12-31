/* The desk: script in, film out. */
(async function () {
  const G = window.Ghim, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), plain = v => JSON.parse(JSON.stringify(v));
  const mmss = s => { s = Math.max(0, s || 0); return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }, giay = s => (Math.round(s * 10) / 10).toLocaleString('vi') + ' giây';
  const cap = async n => { try { return window.claude && claude.use ? await claude.use(n) : null; } catch { return null; } };
  let sample = null, downloads = null; cap('sample').then(s => sample = s); cap('downloads').then(d => downloads = d);
  const store = await G.Store.open({ claude: window.claude });
  await Promise.race([G.Items.ready(), wait(15000)]);
  const board = G.Board.create($('cv')), S = G.Sound;

  /* the voice file stays on this computer */
  const vdb = (() => { let p; const o = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open('ghim-giong', 1); r.onupgradeneeded = () => r.result.createObjectStore('g'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })), t = (m, f) => o().then(d => new Promise((ok, no) => { const x = d.transaction('g', m), q = f(x.objectStore('g')); x.oncomplete = () => ok(q.result); x.onerror = () => no(x.error); })); return { get: k => t('readonly', s => s.get(k)).catch(() => null), set: (k, v) => t('readwrite', s => s.put(v, k)).catch(() => {}), }; })();

  let hist = null, film = null, assets = new Map(), voice = null, cur = null, mo = null, T = 0, playing = false, phude = true, warns = [], raf = 0, ready = false;
  const dur = () => board.duration() || 0;

  /* ---------- start page ---------- */
  let tepSrt = '', tepGiong = null, khoMoi = '16:9';
  function home() {
    stop(); film = null; document.body.className = 'nha'; $('nha').hidden = false; $('ban').hidden = true; $('thanh').hidden = true;
    const L = store.list(), mau = G.Brain.samples();
    $('dsphim').innerHTML = L.map(f => `<div class="phim"><button data-mo="${esc(f.id)}">${bia(f.id)}<b>${esc(f.ten)}</b><span class="nho">${f.soCanh} cảnh, ${mmss(f.dai)}, ${f.kho === '9:16' ? 'dọc' : 'ngang'}</span></button><div class="hang"><button data-ban="${esc(f.id)}">Nhân bản</button><button data-xoa="${esc(f.id)}">Bỏ</button></div></div>`).join('') + mau.map((f, i) => `<div class="phim"><button data-mau="${i}"><img src="data/mau-${i}.jpg" alt="Một cảnh trong phim mẫu"><b>${esc(f.ten)}</b><span class="nho">${f.canh.length} cảnh, ${mmss(f.canh[f.canh.length - 1].den)}. Phim mẫu, sửa thoải mái</span></button></div>`).join('');
  }
  const bia = id => { let u = ''; try { u = localStorage.getItem('ghim:bia:' + id) || ''; } catch {} return /^data:image\/jpeg;base64,[\w+/=]+$/.test(u) ? `<img src="${u}" alt="">` : '<span class="bia"></span>'; };
  const seg = (box, k) => { for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.k === k); };
  $('kmoi').onclick = e => { const b = e.target.closest('button'); if (b) { khoMoi = b.dataset.k; seg($('kmoi'), khoMoi); } };
  const count = () => { const B = G.Brain.parse($('kb').value), d = B.length ? B[B.length - 1].den : 0; $('demchu').textContent = B.length ? B.length + ' cảnh, phim dài khoảng ' + mmss(d) : ''; };
  let ct; $('kb').oninput = () => { clearTimeout(ct); ct = setTimeout(count, 300); };
  const label = (inp, f, txt) => { const l = inp.closest('.tep'); l.classList.toggle('co', !!f); l.lastElementChild.textContent = f ? f.name : txt; };
  $('fsrt').onchange = async e => { const f = e.target.files[0]; label(e.target, f, 'Chọn file .srt'); if (f) { if (f.size > 3e6) return say('File này lớn quá, phụ đề thường dưới 1 MB.'); $('kb').value = await f.text(); count(); } };
  $('fgiong').onchange = e => { tepGiong = e.target.files[0] || null; label(e.target, tepGiong, 'Chọn giọng đọc'); };
  $('dsphim').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; S.once && S.once('giay');
    if (d.mo) { const f = await store.get(d.mo); f ? open(f) : say('Chưa mở được phim này, thử lại sau.'); } else if (d.mau) { const f = G.Brain.samples()[+d.mau]; delete f.id; open(store.create(f)); }
    else if (d.ban) { await store.duplicate(d.ban); home(); } else if (d.xoa) { await store.remove(d.xoa); home(); say('Đã bỏ một phim', async () => { await store.restore(d.xoa); home(); }); } };
  $('ve').onclick = () => { if (film) { cover(); store.flush && store.flush(); home(); } };

  $('dung').onclick = async () => {
    const src = $('kb').value.trim(); if (!src && !tepGiong) { $('kb').focus(); return say('Dán kịch bản vào đã nhé.'); } if (!src) return say('Có giọng đọc rồi, còn thiếu lời. Dán kịch bản hoặc chọn file .srt.');
    let beats = G.Brain.parse(src); if (!beats.length) return say('Không đọc được câu nào trong này.');
    const btn = $('dung'); btn.disabled = true; btn.textContent = 'Đang dựng';
    try {
      let buf = null; const timed = /-->/.test(src); if (tepGiong) { try { buf = await S.decode(tepGiong); } catch { say('Không mở được file giọng đọc, tôi dựng phim không tiếng trước.'); } }
      if (buf && !timed) { const a = S.align(beats.map(b => b.loi), buf); if (a && a.length === beats.length) beats = beats.map((b, i) => ({ ...b, tu: a[i].tu, den: a[i].den })); }
      const lang = G.Brain.lang(src), f0 = G.Brain.designLocal(beats, { lang, kho: khoMoi }); f0.kho = khoMoi; f0.ten = (beats[0].loi.match(/^.{1,46}(?=\s|$)/u) || ['Phim mới'])[0].replace(/[.,;:!?]+$/, ''); f0.nhac = 'tram'; if (buf) f0.giong = { ten: tepGiong.name, dai: buf.duration };
      delete f0.id; const f = store.create(f0); if (buf) await vdb.set(f.id, tepGiong); await open(f, buf); $('kb').value = ''; $('demchu').textContent = ''; tepGiong = null; $('fsrt').value = $('fgiong').value = ''; label($('fsrt'), null, 'Chọn file .srt'); label($('fgiong'), null, 'Chọn giọng đọc');
      if (sample) refine(beats, lang);
    } catch (e) { console.error(e); say('Dựng chưa được: ' + (e.message || 'lỗi lạ')); }
    btn.disabled = false; btn.textContent = 'Dựng phim';
  };
  let ref = null;
  async function refine(beats, lang) {
    if (!sample || !film) return; if (ref) ref.abort(); ref = new AbortController(); const id = film.id, my = ref; status('Claude đang chọn cảnh hay hơn, bạn cứ xem thử');
    try {
      const out = await G.Brain.design(beats || film.canh.map(c => ({ loi: c.loi, tu: c.tu, den: c.den })), { lang, kho: film.kho, sample, signal: my.signal, onProgress: p => { if (film && film.id === id && p.xong != null && p.buoc !== 'nhap') status('Claude đã dựng ' + p.xong + ' trên ' + p.tong + ' cảnh'); } });
      if (!film || film.id !== id || my.signal.aborted) return; const n = { ...film, canh: out.canh }; edit(n, 'Claude dựng lại cảnh'); say('Claude đã dựng lại các cảnh', () => undo());
    } catch (e) { console.warn(e); } if (ref === my) { ref = null; status(''); }
  }
  const status = t => { $('cho').hidden = !t; $('cho').textContent = t; };

  /* ---------- the desk ---------- */
  async function open(f, buf) {
    stop(); $('nha').hidden = true; $('ban').hidden = false; $('thanh').hidden = false; document.body.className = 'dungphim'; status('Đang trải giấy tờ ra bàn');
    film = f; hist = G.Store.history(f); cur = f.canh[0] && f.canh[0].id; mo = null; T = 0; voice = buf || null; ready = false; $('ten').value = f.ten; seg($('kho'), f.kho);
    const L = await store.loadAssets(f); assets = L.assets; if (!voice && f.giong) { const b = await vdb.get(f.id); if (b) try { voice = await S.decode(b); } catch {} }
    fitCanvas(); await wait(30); try { await board.prepare(f, assets, () => {}); } catch (e) { console.warn(e); } board.setFilm(f, assets); ready = true; status(''); all(); seek(Math.min(1.8, dur() * .3)); if (f.giong && !voice) say('Giọng đọc nằm ở máy khác. Chọn lại file trong phần Âm thanh.');
  }
  function edit(n, nhan, gop) { film = hist.commit(n, gop ? { nhan, gop } : nhan); store.save(film); board.setFilm(film, assets); if (!film.canh.some(c => c.id === cur)) cur = film.canh[0] && film.canh[0].id; all(gop); draw(); }
  function undo() { const f = hist.undo(); if (f) again(f); } function redo() { const f = hist.redo(); if (f) again(f); }
  function again(f) { film = f; store.save(f); board.setFilm(f, assets); if (!f.canh.some(c => c.id === cur)) cur = f.canh[0] && f.canh[0].id; $('ten').value = f.ten; seg($('kho'), f.kho); fitCanvas(); all(); draw(); }
  $('lui').onclick = undo; $('toi').onclick = redo; $('ten').onchange = () => edit({ ...film, ten: $('ten').value.trim() || 'Phim chưa đặt tên' }, 'Đổi tên');
  $('kho').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.k === film.kho) return; edit({ ...film, kho: b.dataset.k }, 'Đổi khổ'); seg($('kho'), film.kho); fitCanvas(); draw(); };
  function fitCanvas() { const r = $('man').getBoundingClientRect(), a = film && film.kho === '9:16' ? 9 / 16 : 16 / 9; let w = r.width, h = w / a; if (h > r.height) { h = r.height; w = h * a; } if (w < 20) return; const k = Math.min(devicePixelRatio || 1, 1.5, 1280 / Math.max(w, h)); board.size(Math.round(w * k / 2) * 2, Math.round(h * k / 2) * 2); $('cv').style.width = w + 'px'; $('cv').style.height = h + 'px'; }
  addEventListener('resize', () => { if (film) { fitCanvas(); draw(); } });
  const canh = () => film.canh.find(c => c.id === cur), indexOf = id => film.canh.findIndex(c => c.id === id);
  function all(light) { warns = G.Brain.check(film, { anh: assets }); strip(); if (!light) inspector(); $('lui').disabled = !hist.canUndo; $('toi').disabled = !hist.canRedo; $('tua').max = dur(); $('tong').textContent = mmss(dur()); }

  /* playing */
  function draw() { if (!film || !ready) return; board.seek(T); board.render(); $('tua').value = T; $('gio').textContent = mmss(T); const id = board.sceneAt(T), c = film.canh.find(x => x.id === id); $('phude').textContent = phude && c && T < c.den ? line(c, T) : ''; if (id && id !== cur && playing) { cur = id; mark(); } }
  // the words being said now, one short line
  function line(c, t) { const w = c.loi.split(/\s+/), n = film.kho === '9:16' ? 6 : 11, k = Math.floor(Math.min(.999, Math.max(0, (t - c.tu) / (c.den - c.tu))) * w.length); const a = Math.floor(k / n) * n; return w.slice(a, a + n).join(' '); }
  function seek(t) { T = Math.max(0, Math.min(dur() - .01, t)); const id = board.sceneAt(T); if (id && id !== cur) { cur = id; mo = null; mark(); inspector(); } draw(); }
  function loop() { raf = requestAnimationFrame(loop); if (!playing) { if (film && ready && !tb) try { board.ahead() || board.ahead(true); } catch {} return; } const t = S.time(); if (t != null && isFinite(t)) T = t; if (T >= dur() - .02) { stop(); T = dur() - .02; } draw(); try { board.ahead(); } catch {} } loop();
  async function play() { if (!film) return; if (T > dur() - .3) T = 0; playing = true; icon(); try { await S.play(film, { events: board.events(), voice, music: film.nhac, at: T, duration: dur(), onend: stop, onerror: stop }); } catch (e) { console.warn(e); const t0 = performance.now(), a = T; const own = () => { if (!playing) return; T = a + (performance.now() - t0) / 1000; setTimeout(own, 30); }; own(); } }
  function stop() { if (playing) inspectorSoon(); playing = false; icon(); try { S.stop(); } catch {} } const inspectorSoon = () => setTimeout(() => film && inspector(), 30);
  const icon = () => { $('ichay').setAttribute('d', playing ? 'M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z' : 'M7 4.5v15l12.5-7.5z'); $('chay').setAttribute('aria-label', playing ? 'Dừng' : 'Phát'); };
  $('chay').onclick = () => playing ? stop() : play(); $('tua').oninput = () => { stop(); seek(+$('tua').value); }; $('pd').onclick = () => { phude = !phude; $('pd').setAttribute('aria-pressed', phude); draw(); };
  $('cv').onclick = e => { const r = $('cv').getBoundingClientRect(), k = $('cv').width / r.width, p = board.pick((e.clientX - r.left) * k, (e.clientY - r.top) * k); if (p && p.mon) { stop(); cur = p.canh; mo = p.mon; mark(); inspector(); board.highlight(mo); draw(); } else playing ? stop() : play(); };
  addEventListener('keydown', e => { if (!film || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; if (e.code === 'Space') { e.preventDefault(); playing ? stop() : play(); } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const i = indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1); if (film.canh[i]) { stop(); go(film.canh[i].id); } } });

  /* strip of scenes */
  function strip() { const bad = new Set(warns.filter(w => w.muc === 'nang').map(w => w.canh)); $('dai').innerHTML = film.canh.map((c, i) => `<button data-c="${esc(c.id)}" class="${bad.has(c.id) ? 'co' : ''}" style="--w:${Math.round(70 + (c.den - c.tu) * 14)}px" aria-current="${c.id === cur}"><b>${i + 1}<i>${mmss(c.tu)}</i></b><span>${esc(c.loi)}</span></button>`).join(''); }
  function mark() { for (const b of $('dai').children) { const on = b.dataset.c === cur; b.setAttribute('aria-current', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  function go(id) { cur = id; mo = null; const c = canh(); mark(); inspector(); const last = Math.max(...c.mon.map((m, i) => m.tre != null ? m.tre : .15 + .6 * i), 0); T = Math.min(c.den - .05, c.tu + Math.max((c.den - c.tu) * .55, Math.min(last + 1, c.den - c.tu - .1))); draw(); }
  $('dai').onclick = e => { const b = e.target.closest('button'); if (b) { stop(); go(b.dataset.c); } };

  /* ---------- editing one scene ---------- */
  const NHAN = { so: 'Con số', phu: 'Dòng nhỏ', tieude: 'Tít', nguon: 'Nguồn', ngay: 'Ngày', doan: 'Đoạn báo', boi: 'Câu bôi vàng', loi: 'Lời trích', ai: 'Ai nói', chu: 'Chữ', ten: 'Tên', vai: 'Vai trò', truoc: 'Trước số', sau: 'Sau số', tu: 'Từ', den: 'Đến', dau: 'Nhãn đầu', cuoi: 'Nhãn cuối', donvi: 'Đơn vị' };
  const MAUTEN = { do: 'Đỏ', xanh: 'Xanh', cam: 'Cam', xam: 'Xám', vang: 'Vàng', duong: 'Xanh dương', hong: 'Hồng', den: 'Đen' };
  const LIST = { // kinds that hold lists are edited as lines of text
    thoi: ['moc', 'Mỗi dòng một mốc: thời điểm | chuyện gì', m => m.moc.map(x => x.luc + ' | ' + x.viec), L => L.map(x => ({ luc: x[0] || '', viec: x[1] || '' }))],
    cot: ['cot', 'Mỗi dòng một cột: tên | số | nhãn hiện trên cột', m => m.cot.map(x => [x.ten, x.so, x.nhan || ''].join(' | ')), L => L.map(x => ({ ten: x[0] || '', so: num(x[1]), nhan: x[2] || x[1] || '' }))],
    tron: ['phan', 'Mỗi dòng một phần: tên | số', m => m.phan.map(x => x.ten + ' | ' + x.so), L => L.map(x => ({ ten: x[0] || '', so: num(x[1]) }))],
    duong: ['diem', 'Các điểm, cách nhau bằng dấu chấm phẩy', m => [m.diem.join('; ')], (L, raw) => raw.split(/[;\n]/).map(num).filter(isFinite)],
    bando: ['nuoc', 'Mã nước hai chữ, cách nhau bằng dấu phẩy. Đường đi viết US>VN', m => [m.nuoc.join(', ') + (m.duong && m.duong.length ? ', ' + m.duong.map(d => d.join('>')).join(', ') : '')], null],
    bang: ['bang', 'Ba phần, mỗi phần bắt đầu bằng dấu #', m => [['co', 0], ['noi', 1], ['chua', 2]].flatMap(([k, i]) => ['# ' + ((m.nhan || [])[i] || ['Confirmed', 'Claimed', 'Unknown'][i]), ...(m[k] || [])]), null],
    dong: ['day', 'Mỗi dòng một chặng: từ | tới | số tiền', m => { const n = Object.fromEntries((m.nut || []).map(x => [x.id, x.ten])); return m.day.map(d => [n[d[0]] || d[0], n[d[1]] || d[1], d[2] || ''].join(' | ')); }, null]
  };
  const num = s => { const n = parseFloat(String(s == null ? '' : s).replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  function readList(m, raw) {
    const rows = raw.split('\n').map(l => l.trim()).filter(Boolean), cells = rows.map(l => l.split('|').map(x => x.trim()));
    if (m.loai === 'bando') { const p = raw.toUpperCase().split(/[,\n]/).map(x => x.trim()).filter(Boolean), r = p.filter(x => x.includes('>')).map(x => x.split('>').map(y => y.trim())); return { nuoc: [...new Set(p.filter(x => /^[A-Z]{2}$/.test(x)).concat(r.flat()))], duong: r.filter(x => x.length === 2) }; }
    if (m.loai === 'bang') { const o = { co: [], noi: [], chua: [], nhan: [] }; let i = -1; for (const l of rows) { if (l[0] === '#') { i++; o.nhan[i] = l.slice(1).trim(); } else if (i >= 0 && i < 3) o[['co', 'noi', 'chua'][i]].push(l); } return o; }
    if (m.loai === 'dong') { const id = {}, nut = [], g = t => { if (!(t in id)) { id[t] = 'n' + nut.length; nut.push({ id: id[t], ten: t }); } return id[t]; }; const day = cells.filter(c => c[0] && c[1]).map(c => [g(c[0]), g(c[1]), c[2] || '']); return { nut, day }; }
    const [k, , , f] = LIST[m.loai]; return { [k]: f(cells, raw) };
  }
  const sum = m => m.loai === 'vat' ? (G.Items.TEN_VAT || {})[m.vat] || m.vat : m.loai === 'dem' ? (m.truoc || '') + m.tu + ' → ' + (m.truoc || '') + m.den + (m.sau || '') : m.so != null && m.loai === 'so' ? m.so : m.tieude || m.loi || m.chu || m.ten || (LIST[m.loai] ? LIST[m.loai][2](m).join(', ') : '') || (m.anh ? 'Ảnh của bạn' : '');
  const thumbs = new Map(); let tq = [], tb = false;
  function thumb(cv, m) { const k = JSON.stringify([{ ...m, id: 0, tre: 0, vt: 0, noi: 0 }]); const put = src => { cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); }; if (thumbs.has(k)) return put(thumbs.get(k)); tq.push([cv, m, k, put]); if (!tb) { tb = true; setTimeout(function step() { const j = tq.shift(); if (!j) { tb = false; return; } if (j[0].isConnected && !playing) try { const c = thumbs.get(j[2]) || G.Items.thumb(j[1], 200, { assets }); thumbs.set(j[2], c); j[3](c); } catch (e) { console.warn(e); } setTimeout(step, 16); }, 60); } }

  function inspector() {
    if (!film) return; const c = canh(); if (!c) { $('sua').innerHTML = '<h2>Phim chưa có cảnh nào</h2>'; return; }
    const i = indexOf(c.id), W = warns.filter(w => w.canh === c.id), rest = warns.filter(w => w.canh !== c.id && w.muc === 'nang').length, y = $('sua').scrollTop;
    $('sua').innerHTML = `<div class="dau"><h2>Cảnh ${i + 1} trên ${film.canh.length}</h2><span class="nho">${giay(c.den - c.tu)}</span></div>
      ${W.map((w, k) => `<div class="loi ${w.muc}"><span>${esc(w.loi.replace(/^Cảnh \d+: /, '').replace(/^./, x => x.toUpperCase()))}</span>${w.sua ? `<button data-w="${k}">${esc(w.nhan || 'Sửa giúp')}</button>` : ''}</div>`).join('')}${rest ? `<p class="nho">Còn ${rest} chỗ cần xem ở cảnh khác, đánh dấu chấm đỏ.</p>` : ''}
      <label>Lời dẫn<textarea id="sloi">${esc(c.loi)}</textarea></label>
      <div class="hang"><button class="lienket" data-a="tach">Tách đôi</button>${i + 1 < film.canh.length ? '<button class="lienket" data-a="gop">Gộp với cảnh sau</button>' : ''}<button class="lienket" data-a="xoacanh">Xoá cảnh</button></div>
      <div class="doi">${voice ? '' : `<label>Dài bao nhiêu giây<input type="number" id="sdai" min="1" max="60" step="0.5" value="${Math.round((c.den - c.tu) * 10) / 10}"></label>`}<label>Máy quay<select id="smay">${Object.entries(G.MAY).map(([k, t]) => `<option value="${k}" ${c.may === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <h2>Trên bảng</h2>${c.mon.map(m => card(m, c)).join('')}
      <div class="dau"><h2>Ghim thêm</h2>${sample ? '<button class="lienket" data-a="claude">Nhờ Claude dựng lại cả phim</button>' : ''}</div><div class="goi" id="goiy"></div><button class="lienket" data-a="loai">Chọn loại khác</button>
      <h2>Âm thanh</h2><div class="chip" id="nhac">${[['tram', 'Trầm'], ['cang', 'Căng'], ['nhe', 'Nhẹ'], ['', 'Không nhạc']].map(([k, t]) => `<button data-n="${k}" aria-pressed="${(film.nhac || '') === k}">${t}</button>`).join('')}</div>
      <label class="tep" style="border-color:var(--ke);color:var(--muc);max-width:100%"><input type="file" id="sgiong" accept="audio/*,.mp3,.wav,.m4a"><span>${film.giong ? 'Giọng đọc: ' + esc(film.giong.ten) + (voice ? '' : ' (chọn lại)') : 'Thêm giọng đọc'}</span></label>`;
    $('sua').scrollTop = y;
    $('sua').querySelectorAll('.thu canvas').forEach(cv => { const m = c.mon.find(x => x.id === cv.dataset.m); if (m) thumb(cv, m); });
    const G5 = G.Brain.suggest(c, { film, n: 6 }); $('goiy').replaceChildren(...G5.map(m => { const b = document.createElement('button'), cv = document.createElement('canvas'), s = document.createElement('span'); cv.width = 200; cv.height = 150; s.textContent = G.LOAI[m.loai].ten; b.append(cv, s); b.onclick = () => addMon(m); setTimeout(() => thumb(cv, m)); return b; }));
  }
  function card(m, c) {
    const on = mo === m.id; return `<div class="thu ${on ? 'mo' : ''}"><button data-m="${esc(m.id)}" aria-expanded="${on}"><canvas data-m="${esc(m.id)}" width="200" height="150"></canvas><span><b>${G.LOAI[m.loai].ten}</b><small>${esc(sum(m))}</small></span></button>${on ? `<div class="than">${fields(m)}
      <label>Hiện ra sau (giây)<input type="range" data-f="tre" min="0" max="${Math.max(.5, c.den - c.tu - .4).toFixed(1)}" step="0.05" value="${m.tre != null ? m.tre : .15}"></label>
      <div class="hang chip"><button data-a="khoanh" aria-pressed="${!!m.khoanh}">Khoanh đỏ</button><button data-a="noi" aria-pressed="${!!m.noi}">${m.noi ? 'Bỏ dây nối' : 'Nối dây đỏ'}</button><button data-a="xoamon">Gỡ xuống</button></div></div>` : ''}</div>`;
  }
  function fields(m) {
    let h = ''; const text = (k, big) => `<label>${NHAN[k] || k}${big ? `<textarea data-f="${k}">${esc(m[k])}</textarea>` : `<input type="text" data-f="${k}" value="${esc(m[k])}">`}</label>`;
    if (m.loai === 'vat') h += `<label>Đồ vật<select data-f="vat">${G.VAT.map(v => `<option value="${v}" ${m.vat === v ? 'selected' : ''}>${esc((G.Items.TEN_VAT || {})[v] || v)}</option>`).join('')}</select></label>`;
    if ('anh' in G.LOAI[m.loai].f) h += `<label class="tep" style="border-color:var(--ke);color:var(--muc)"><input type="file" data-anh="1" accept="image/*"><span>${m.anh ? 'Đổi ảnh khác' : 'Chọn ảnh của bạn'}</span></label>`;
    if (LIST[m.loai]) h += `<label>${LIST[m.loai][1]}<textarea data-list="1">${esc(LIST[m.loai][2](m).join('\n'))}</textarea></label>`;
    for (const k of Object.keys(G.LOAI[m.loai].f)) { if (k === 'mau') h += `<div class="chip">${Object.keys(MAUTEN).map(c => `<button data-mau="${c}" aria-pressed="${m.mau === c}">${MAUTEN[c]}</button>`).join('')}</div>`; else if (k === 'tu' || k === 'den') h += `<label>${NHAN[k]}<input type="number" step="any" data-f="${k}" value="${esc(m[k])}"></label>`; else if (typeof G.LOAI[m.loai].f[k] === 'string' && k !== 'vat') h += text(k, k === 'doan' || k === 'loi'); }
    return h;
  }
  const patchScene = (fn, nhan, gop) => { const f = plain(film), c = f.canh.find(x => x.id === cur); fn(c, f); edit(f, nhan, gop); }, patchMon = (p, nhan, gop) => patchScene(c => Object.assign(c.mon.find(x => x.id === mo), p), nhan, gop);
  function addMon(m) { const id = 'm' + Date.now().toString(36); patchScene(c => { c.mon.push({ ...plain(m), id }); }, 'Ghim thêm'); mo = id; inspector(); go2(m.tre); }
  const go2 = tre => { const c = canh(); T = Math.min(c.den - .05, c.tu + (tre || .15) + 1.2); draw(); };

  $('sua').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !film) return; const d = b.dataset, c = canh();
    if (d.m) { mo = mo === d.m ? null : d.m; board.highlight(mo); inspector(); draw(); } else if (d.w != null) { const w = warns.filter(x => x.canh === c.id)[+d.w]; const f = w.sua(film); if (f) edit(f, w.nhan || 'Sửa'); }
    else if (d.mau) { patchMon({ mau: d.mau }, 'Đổi màu'); inspector(); } else if (d.n != null) { edit({ ...film, nhac: d.n || null }, 'Đổi nhạc'); if (playing) { stop(); play(); } }
    else if (d.a === 'tach') { const f = G.Brain.split(film, c.id); f.canh.length > film.canh.length ? edit(f, 'Tách cảnh') : say('Câu này ngắn quá, không tách được.'); } else if (d.a === 'gop') edit(G.Brain.merge(film, c.id), 'Gộp cảnh');
    else if (d.a === 'xoacanh') { if (film.canh.length < 2) return say('Phim cần ít nhất một cảnh.'); const i = indexOf(c.id), f = plain(film), L = c.den - c.tu; f.canh.splice(i, 1); if (!voice) for (const x of f.canh.slice(i)) { x.tu -= L; x.den -= L; } else if (i > 0) f.canh[i - 1].den = c.den; cur = f.canh[Math.min(i, f.canh.length - 1)].id; edit(f, 'Xoá cảnh'); say('Đã xoá một cảnh', undo); }
    else if (d.a === 'khoanh') { const m = c.mon.find(x => x.id === mo); patchMon({ khoanh: !m.khoanh }, 'Khoanh đỏ'); inspector(); } else if (d.a === 'xoamon') { const id = mo; mo = null; patchScene(x => { x.mon = x.mon.filter(m => m.id !== id); }, 'Gỡ xuống'); say('Đã gỡ một thứ', undo); }
    else if (d.a === 'noi') { const m = c.mon.find(x => x.id === mo); if (m.noi) patchScene(x => { delete x.mon.find(q => q.id === mo).noi; }, 'Bỏ dây'); else { const prev = film.canh.slice(0, indexOf(c.id) + 1).flatMap(x => x.mon).filter(x => x.id !== mo).slice(-12).reverse(); if (!prev.length) return say('Chưa có gì trước đó để nối.'); $('hopnd').innerHTML = '<h2>Nối dây đỏ tới đâu?</h2>' + prev.map(x => `<button class="nut phu" data-noi="${esc(x.id)}">${G.LOAI[x.loai].ten}: ${esc(String(sum(x)).slice(0, 44))}</button>`).join(''); $('hop').showModal(); $('hopnd').onclick = ev => { const q = ev.target.closest('[data-noi]'); if (q) { $('hop').close(); patchMon({ noi: q.dataset.noi }, 'Nối dây'); inspector(); } }; } }
    else if (d.a === 'claude') refine(); else if (d.a === 'loai') { $('hopnd').innerHTML = '<h2>Ghim thứ gì?</h2><div class="chip">' + Object.entries(G.LOAI).map(([k, v]) => `<button data-l="${k}">${v.ten}</button>`).join('') + '</div>'; $('hop').showModal(); $('hopnd').onclick = ev => { const q = ev.target.closest('[data-l]'); if (q) { $('hop').close(); addMon({ loai: q.dataset.l, ...plain(G.LOAI[q.dataset.l].f), tre: .3 }); } }; }
  });
  let it; $('sua').addEventListener('input', e => {
    const t = e.target; if (!film) return; clearTimeout(it); const run = f => { it = setTimeout(f, 220); };
    if (t.id === 'sloi') run(() => patchScene(c => { c.loi = t.value; }, 'Sửa lời', 'loi' + cur)); else if (t.dataset.f === 'tre') { patchMon({ tre: +t.value }, 'Đổi lúc hiện', 'tre' + mo); T = canh().tu + +t.value + .7; draw(); }
    else if (t.dataset.list) run(() => { patchMon(readList(canh().mon.find(m => m.id === mo), t.value), 'Sửa chữ', 'list' + mo); }); else if (t.dataset.f && t.tagName !== 'SELECT') run(() => patchMon({ [t.dataset.f]: t.type === 'number' ? +t.value : t.value }, 'Sửa chữ', t.dataset.f + mo));
  });
  $('sua').addEventListener('change', async e => {
    const t = e.target; if (!film) return;
    if (t.id === 'smay') patchScene(c => { c.may = t.value; }, 'Đổi máy quay'); else if (t.dataset.f === 'vat') { patchMon({ vat: t.value }, 'Đổi đồ vật'); inspector(); }
    else if (t.id === 'sdai') { const n = Math.max(1, Math.min(60, +t.value || 1)); patchScene((c, f) => { const d = n - (c.den - c.tu), i = f.canh.indexOf(c); c.den += d; for (const x of f.canh.slice(i + 1)) { x.tu += d; x.den += d; } }, 'Đổi độ dài'); }
    else if (t.dataset.anh && t.files[0]) { try { const small = await shrink(t.files[0]), r = await store.addPicture(small); assets.set(r.id, await createImageBitmap(small)); patchMon({ anh: r.id }, 'Đặt ảnh'); inspector(); if (r.taiMay) say('Ảnh đang nằm trên máy này thôi.'); } catch (x) { console.warn(x); say('Không mở được ảnh này. Thử file JPG hoặc PNG.'); } }
    else if (t.id === 'sgiong' && t.files[0]) { const file = t.files[0]; status('Đang nghe giọng đọc'); try { const b = await S.decode(file), a = S.align(film.canh.map(c => c.loi), b); voice = b; await vdb.set(film.id, file); const f = a && a.length === film.canh.length ? G.Brain.retime(film, a.map((x, i) => ({ tu: x.tu, den: x.den, loi: film.canh[i].loi }))) : plain(film); f.giong = { ten: file.name, dai: b.duration }; edit(f, 'Thêm giọng đọc'); const low = a ? a.filter(x => x.tin < .4).length : 0; say(low ? 'Đã khớp giọng đọc. Nghe lại ' + low + ' cảnh tôi chưa chắc.' : 'Hình đã chạy theo giọng đọc.'); } catch (x) { console.warn(x); say('Không mở được file âm thanh này.'); } status(''); }
  });
  async function shrink(f) { const b = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(x => x ? ok(x) : no(new Error('ảnh')), /png|webp|gif/.test(f.type) ? 'image/png' : 'image/jpeg', .9)); }
  function cover() { try { if (!film || !ready) return; const t = T, c = document.createElement('canvas'), a = $('cv'); board.seek(Math.min(dur() * .4, film.canh[0].tu + 2.4)); board.render(); c.width = 320; c.height = 180; const k = Math.max(320 / a.width, 180 / a.height); c.getContext('2d').drawImage(a, (320 - a.width * k) / 2, (180 - a.height * k) / 2, a.width * k, a.height * k); localStorage.setItem('ghim:bia:' + film.id, c.toDataURL('image/jpeg', .72)); T = t; } catch {} }

  /* ---------- export ---------- */
  $('xuat').onclick = async () => {
    stop(); const doc = film.kho === '9:16', opt = { cao: 1080, fps: 30 }; let sup = null; const size = () => doc ? [opt.cao, Math.round(opt.cao * 16 / 9 / 2) * 2] : [Math.round(opt.cao * 16 / 9 / 2) * 2, opt.cao];
    const bad = warns.filter(w => w.muc === 'nang').length;
    async function form() {
      const [w, h] = size(); sup = await G.Export.support(w, h, opt.fps).catch(() => ({ ok: false, why: 'Trình duyệt này chưa ghi được video.' }));
      $('hopnd').innerHTML = `<h2>Xuất video</h2><p>${mmss(dur())}, ${film.canh.length} cảnh${voice ? ', có giọng đọc' : film.giong ? ', chưa có giọng đọc trên máy này' : ''}.</p>${bad ? `<div class="loi nang"><span>Còn ${bad} chỗ nên sửa trước khi xuất.</span></div>` : ''}
        <div class="seg" id="xc"><button data-v="720" aria-pressed="${opt.cao === 720}">720p</button><button data-v="1080" aria-pressed="${opt.cao === 1080}">1080p</button></div><div class="seg" id="xf"><button data-v="30" aria-pressed="${opt.fps === 30}">30 hình/giây</button><button data-v="60" aria-pressed="${opt.fps === 60}">60 hình/giây</button></div>
        ${sup.ok ? (sup.canhbao ? `<p class="nho">${esc(sup.canhbao)}</p>` : '') : `<div class="loi nang"><span>${esc(sup.why || 'Trình duyệt này chưa ghi được video. Mở trang bằng Chrome trên máy tính nhé.')}</span></div>`}
        <div class="hang"><button class="nut" id="xb" ${sup.ok ? '' : 'disabled'}>Bắt đầu xuất</button><button class="nut phu" id="xa">Lưu một khung hình</button></div><p class="nho">Trong lúc xuất cứ để trang mở. Lời dẫn hiện khi xem trước không nằm trong video.</p>`;
      $('xc').onclick = e => { const b = e.target.closest('button'); if (b) { opt.cao = +b.dataset.v; form(); } }; $('xf').onclick = e => { const b = e.target.closest('button'); if (b) { opt.fps = +b.dataset.v; form(); } };
      $('xb').onclick = run; $('xa').onclick = async () => { const [w, h] = size(); const b = await G.Export.frame(board, T, w, h); fitCanvas(); draw(); save(b, 'khung-hinh.png'); };
    }
    async function run() {
      const [w, h] = size(), ac = new AbortController(); ready = false;
      $('hopnd').innerHTML = `<h2>Đang xuất</h2><div class="tt"><i id="xt"></i></div><p id="xn">Chuẩn bị</p><button class="nut phu" id="xd">Dừng</button>`; $('xd').onclick = () => ac.abort(); const lock = e => { e.preventDefault(); }; $('hop').addEventListener('cancel', lock);
      try {
        const audio = await S.mixer({ film, events: board.events(), voice, music: film.nhac, duration: dur(), signal: ac.signal });
        const blob = await G.Export.run({ board, film, audio, w, h, fps: opt.fps, duration: dur(), signal: ac.signal, onProgress: p => { $('xt').style.width = 100 * p.p + '%'; $('xn').textContent = (p.buoc === 'hinh' ? Math.round(100 * p.p) + '%' : p.buoc === 'dong' ? 'Đang đóng gói' : 'Chuẩn bị') + (p.con ? ', còn khoảng ' + (p.con > 90 ? Math.round(p.con / 60) + ' phút' : Math.round(p.con) + ' giây') : ''); } });
        const name = (film.ten.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'phim') + (/webm/.test(blob.type) ? '.webm' : '.mp4');
        $('hopnd').innerHTML = `<h2>Xong rồi</h2><video controls playsinline style="width:100%;max-height:46vh;background:#000"></video><p>${(blob.size / 1e6).toLocaleString('vi', { maximumFractionDigits: 1 })} MB</p><div class="hang"><button class="nut" id="xs">Tải về</button><button class="nut phu" id="xk">Đóng</button></div>`; const u = URL.createObjectURL(blob); $('hopnd').querySelector('video').src = u; $('xs').onclick = () => save(blob, name); $('xk').onclick = () => { $('hop').close(); URL.revokeObjectURL(u); };
        G.lastExport = blob;
      } catch (e) { if (e.name !== 'AbortError') console.error(e); $('hopnd').innerHTML = `<h2>${e.name === 'AbortError' ? 'Đã dừng' : 'Chưa xuất được'}</h2><p>${esc(e.name === 'AbortError' ? 'Phim của bạn vẫn còn nguyên.' : e.message)}</p><button class="nut phu" id="xk">Đóng</button>`; $('xk').onclick = () => $('hop').close(); }
      $('hop').removeEventListener('cancel', lock); ready = true; fitCanvas(); draw();
    }
    $('hopnd').innerHTML = '<h2>Xuất video</h2><p>Đang xem trình duyệt ghi được loại nào</p>'; $('hop').showModal(); form();
  };
  async function save(blob, filename) { if (downloads) { try { await downloads.save({ filename, data: blob }); } catch (e) { if (e.code !== 'declined') say('Chưa tải được, thử lại nhé.'); } return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); }
  $('hop').onclick = e => { if (e.target === $('hop') && !$('xt')) $('hop').close(); };
  let toastT; function say(t, undoFn) { const b = $('toast'); b.firstElementChild.textContent = t; b.lastElementChild.hidden = !undoFn; b.lastElementChild.onclick = () => { undoFn(); b.hidden = true; }; b.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => b.hidden = true, undoFn ? 7000 : 4200); }

  store.onChange((s, why) => { if (!film && why !== 'luu') home(); });
  try { const hot = window.claude && claude.hot; if (hot) { hot.snapshot(() => ({ kb: $('kb').value, phim: film && film.id })); hot.ready && hot.ready(async d => { if (d && d.kb) { $('kb').value = d.kb; count(); } if (d && d.phim) { const f = await store.get(d.phim); if (f) open(f); } }); } } catch {}
  G.app = { board, store, open, seek, play, stop, go, get film() { return film; }, get T() { return T; }, get warns() { return warns; }, edit };
  home(); await wait(200); $('boot').classList.add('off');
})().catch(e => { console.error(e); const b = document.getElementById('boot'); b.classList.remove('off'); b.innerHTML = '<b>Bàn ghim</b><p>Bàn dựng chưa mở được. Tải lại trang giúp mình.</p>'; });
