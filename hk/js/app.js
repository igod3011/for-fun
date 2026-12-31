/* The planner page: a toy city above, a plan below. */
(async function () {
  const Hk = window.Hk, D = Hk.DATA, P = Hk.Plan, $ = id => document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const wide = () => innerWidth >= 900, WD = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'], WS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dm = d => d.getDate() + '/' + (d.getMonth() + 1), dong = n => n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString('vi') + ' triệu' : Math.round(n / 1000).toLocaleString('vi') + 'k', hkd = n => (Math.round(n * 10) / 10).toLocaleString('vi') + ' HKD', gio = m => m < 60 ? m + ' phút' : Math.floor(m / 60) + ' giờ' + (m % 60 ? ' ' + m % 60 + ' phút' : '');
  const ten = id => (D.DIEM[id] && D.DIEM[id].ten) || (Hk.GEO[id] || [])[2] || id;
  const nguon = a => a && a.length ? '<p class="nguon">Nguồn: ' + a.map(n => '<a href="' + esc(n[1]) + '" target="_blank" rel="noopener">' + esc(n[0]) + '</a>').join(', ') + '</p>' : '';
  const sfx = Hk.Sfx || {}, snd = (f, ...a) => { try { return sfx[f] && sfx[f](...a); } catch (e) { console.warn(e); } };

  /* ---------- memory: one document, this device first ---------- */
  const KEY = 'hk5n4d'; let box = {}; try { box = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  let st = P.clean(box.st), viec = box.viec || {}, mode = 'local', ref = null, saving = false, dirty = !!box.dirty, am = box.am !== false;
  const snap = () => ({ st, viec, am });
  function local() { try { localStorage.setItem(KEY, JSON.stringify({ ...snap(), dirty })); } catch {} }
  async function push() { if (!ref || saving || !dirty) return; saving = true; dirty = false; const body = JSON.stringify(snap()); try { await ref.set({ body }); } catch (e) { dirty = true; if ((push.n = (push.n || 0) + 1) < 6) setTimeout(push, 4000 * push.n); } saving = false; local(); if (dirty) push(); }
  function save() { dirty = true; local(); clearTimeout(save.t); save.t = setTimeout(push, 400); }
  (async () => { let db = null; try { db = window.claude && claude.use ? await claude.use('db') : null; } catch {} if (!db) return; mode = 'db'; ref = db.collection('kehoach').doc('chinh');
    ref.onSnapshot(s => { if (s.exists && !dirty && !saving) { try { const v = JSON.parse(s.data().body); const t = JSON.stringify(v); if (t !== JSON.stringify(snap())) { st = P.clean(v.st); viec = v.viec || {}; am = v.am !== false; local(); if (window.Hk.ready) { plan(); draw(); } } } catch {} } else if (dirty) push(); }, () => { ref = null; mode = 'local'; }); })();

  /* ---------- the toy city ---------- */
  const map = Hk.Map.create($('gl'), { quality: 'auto' }), ride = Hk.Ride ? Hk.Ride.create(map, sfx) : null;
  let days = P.days(st), nay = 0, tab = 'lich', mo = -1, tai = null, dem = null, chay = 0, xong = new Set(), size = 52;
  const insets = () => map.setInsets(wide() ? { top: 90, right: 460, bottom: 0, left: 0 } : { top: 74, right: 0, bottom: innerHeight * Math.min(size, 60) / 100, left: 0 });
  function height(p, ms) { size = p; document.documentElement.style.setProperty('--to', p + '%'); insets(); }
  addEventListener('resize', () => { map.resize(); insets(); });
  map.on('tick', (dt, t) => { try { ride && ride.update(dt, t); } catch (e) { if (!map.err) { map.err = 1; console.error(e); } } });
  map.on('tap', id => { if (chay || !D.DIEM[id]) return; snd('play', 'pop'); map.pop(id); const k = days[nay].stops.findIndex(s => s.id === id); if (tab === 'lich' && k >= 0) { mo = k; draw(); show(k); } else about(id); });
  map.on('gag', (id, text) => { if (text === 'phao') snd('play', 'fireworks'); });
  const plan = () => { days = P.days(st); };
  function pins() { const d = days[nay]; map.mark(d.stops.map((s, k) => ({ id: s.id, n: k + 1, state: xong.has(k) ? 'xong' : tai === k ? 'dang' : 'toi' })).filter((m, i, a) => a.findIndex(x => x.id === m.id) === i)); map.route([d.tu, ...d.stops.map(s => s.id), d.ve.length ? d.ve[d.ve.length - 1].toi : null].filter(x => x && x !== 'hanoi')); }
  function sky(clock) { const h = dem == null ? clock : dem ? 21 : 11; map.setHour(h, { ms: 900 }); $('bdem').setAttribute('aria-pressed', h >= 18.7 || h < 6); }
  const hour = m => (m / 60) % 24;

  /* ride to stop k of today; the way starts wherever the traveller stands */
  async function go(k, solo) {
    const d = days[nay], s = d.stops[k], my = ++chay; if (!s) return; if (ride && ride.busy) ride.stop();
    if (my !== chay) return; tai = k; for (const x of [...xong]) if (x >= k) xong.delete(x); for (let i = 0; i < k; i++) xong.add(i);
    mo = k; draw(); show(k); pins(); sky(hour(s.denPhut)); $('boqua').hidden = false; if (!wide() && size > 60) height(52);
    if (s.chang.length && ride) { map.focus(s.chang[0].tu, { ms: 500 }); await wait(420); if (my !== chay) return; }
    try { for (const l of s.chang) { if (my !== chay) return; if (ride) await ride.go(l.bang, l.tu, l.toi, { speed: 1 }); else map.focus(l.toi, { ms: 900 }); } if (my !== chay) return; if (!s.chang.length && ride) ride.place(s.id); } catch (e) { console.warn(e); }
    if (my !== chay) return; map.focus(s.id, { ms: 800 }); map.pop(s.id); snd('play', 'pop'); if (ride) { ride.emote(['peak', 'saotst', 'monster', 'choihung'].includes(s.id) ? 'chup' : ['temple', 'ssp', 'central', 'jordan'].includes(s.id) ? 'doi' : ['phat', 'gatram'].includes(s.id) ? 'so' : 'vui'); ride.say(D.DIEM[s.id].noi, 3600); }
    xong.add(k); $('boqua').hidden = true; pins(); marks(); if (solo) chay = 0; return my;
  }
  async function whole() {
    const d = days[nay]; xong.clear(); tai = null; const first = d.tu; if (ride) ride.place(first); map.focus(first, { ms: 500 }); snd('music', am);
    for (let k = 0; k < d.stops.length; k++) { const my = await go(k); if (!my || my !== chay) return; await wait(2300); if (my !== chay) return; }
    const my = chay; for (const l of d.ve) { if (my !== chay) return; sky(hour(d.xongPhut)); $('boqua').hidden = false; if (ride) await ride.go(l.bang, l.tu, l.toi, {}); } $('boqua').hidden = true;
    if (my !== chay) return; chay = 0; tai = null; if (ride) { ride.emote(nay === 4 ? 'met' : 'no'); ride.say(nay === 4 ? 'Về nhà! Vali nặng thêm ba ký, người cũng vậy.' : 'Hết ngày ' + (nay + 1) + '. Ngủ thôi, mai đi tiếp!', 3600); } snd('play', 'fireworks'); draw(); pins();
  }
  $('boqua').onclick = () => { ride && ride.skip(); };
  function halt() { chay++; ride && ride.stop(); chay = 0; $('boqua').hidden = true; }
  function pick(i) { halt(); nay = i; mo = -1; tai = null; xong.clear(); snd('play', 'pop'); const d = days[i]; if (ride) ride.place(d.tu); sky(hour(d.stops.length ? d.stops[0].denPhut : 600)); const ids = [...new Set(d.stops.map(s => s.id))]; map.focus({ ids: ids.length ? ids : ['tst'] }, { ms: 1100 }); pins(); draw(true); }

  /* ---------- tabs ---------- */
  const TABS = [['lich', 'Lịch trình'], ['visa', 'Visa'], ['bay', 'Bay và ngủ'], ['tien', 'Tiền'], ['disney', 'Disneyland'], ['an', 'Ăn gì'], ['choi', 'Chỗ khác'], ['do', 'Xếp vali']];
  $('muc').innerHTML = TABS.map(t => `<button role="tab" data-t="${t[0]}" aria-selected="false">${t[1]}</button>`).join('');
  $('muc').onclick = e => { const b = e.target.closest('button'); if (b) turn(b.dataset.t); };
  function turn(t) { if (tab !== t) { tab = t; if (t !== 'lich') halt(); snd('play', 'page'); } if (!wide() && size < 45) height(52); draw(true); if (t === 'disney') { map.focus('disney', { ms: 1100 }); map.pop('disney'); } const b = $('muc').querySelector(`[data-t=${t}]`); b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  const cua = () => D.CUA.find(c => c.id === st.cua), khoang = c => c.khoang;

  const VIEW = {
    lich() {
      const d = days[nay], c = cua(), cost = d.stops.reduce((a, s) => a + s.gia + s.chang.reduce((x, l) => x + l.gia, 0), 0) + d.ve.reduce((x, l) => x + l.gia, 0), warn = P.warn(d);
      const leg = l => `<li class="xe">${Hk.icon(l.bang)}<span>${esc(Hk.VEHICLES[l.bang])}, ${l.chac ? '' : 'chừng '}${gio(l.phut)}${l.gia ? ', ' + hkd(l.gia) : ''}</span></li>`;
      return `<button class="dot" data-do="cua"><span><b>${khoang(c)}/2027</b>${esc(c.thu)}, nghỉ phép ${c.phep} ngày</span><em>Đổi đợt</em></button>
      <div class="ngay" role="group" aria-label="Chọn ngày">${days.map((x, i) => `<button data-ngay="${i}" aria-pressed="${i === nay}"><b>${i + 1}</b><small>${WS[x.date.getDay()]} ${dm(x.date)}</small></button>`).join('')}</div>
      <div><h2>${esc(d.ten)}</h2><p class="nho">${esc(d.y)}</p></div>
      <div class="hang"><button class="nut" data-do="chay">Đi cả ngày này</button><button class="nut nhe" data-do="them">Thêm chỗ</button>${JSON.stringify(st.ngay[nay]) !== JSON.stringify(D.NGAY[nay].diem) ? '<button class="nut nhe" data-do="goc">Trả về lịch gợi ý</button>' : ''}</div>
      ${warn.map(w => `<p class="canh">${esc(w)}</p>`).join('')}
      <ol class="ds">${d.tu === 'hanoi' ? `<li class="xe"><span></span><span>${d.gio} bay từ Nội Bài</span></li>` : `<li class="xe"><span></span><span>${d.gio} rời khách sạn ở Tsim Sha Tsui</span></li>`}
      ${d.stops.map((s, k) => s.chang.map(leg).join('') + `<li data-k="${k}" class="${tai === k ? 'dang' : xong.has(k) ? 'xong' : ''}"><button class="cho" data-toi="${k}"><span class="so">${k + 1}</span><span><b>${esc(ten(s.id))}</b><small>${s.o >= 30 ? 'Ở ' + gio(s.o) : 'Ghé nhanh'}${s.gia ? ', vé ' + hkd(s.gia) : ''}</small></span><time>${s.den}</time></button>${mo === k ? more(s.id, k) : ''}</li>`).join('')}
      ${d.ve.map(leg).join('')}<li class="xe"><span></span><span>${nay === 4 ? d.xong + ' hạ cánh Nội Bài (theo chuyến 16:55)' : d.xong + ' về tới khách sạn'}</span></li></ol>
      <p class="nho">Vé và xe trong ngày: khoảng ${hkd(Math.round(cost))}, tức ${dong(cost * D.GIA.ty)}. Giờ xe có chữ “chừng” là ước tính.</p><p class="canh xanh">${esc(d.mua)}</p>`;
    },
    visa() {
      const c = cua(), n = D.VISA.buoc.length, done = D.VISA.buoc.filter((_, i) => viec['v' + i]).length, start = P.add(c.tu, 0), today = new Date();
      return `<h2>Cần visa, nộp từ ${esc(c.nop.replace('/2027', '').replace('–', ' tới '))}</h2><p>Đi ${khoang(c)} thì nộp trong khoảng đó: đủ 4 tuần xét, thêm 2 tới 3 tuần phòng khi bị hỏi giấy. Nộp online, phí 330 HKD (khoảng ${dong(330 * D.GIA.ty)}), đậu mới trả.</p>
      <p class="nho">${done ? 'Xong ' + done + ' trên ' + n + ' bước' : 'Chạm vào số để đánh dấu đã xong'}</p>
      <ol class="buoc">${D.VISA.buoc.map((b, i) => `<li class="${viec['v' + i] ? 'da' : ''}"><button class="tick" role="checkbox" aria-checked="${!!viec['v' + i]}" aria-label="${esc(b.ten)}" data-viec="v${i}">${viec['v' + i] ? '✓' : i + 1}</button><div><b>${esc(b.ten)}</b><p>${esc(b.cau)}</p>${b.link ? `<p><a href="${b.link[1]}" target="_blank" rel="noopener">${esc(b.link[0])}</a></p>` : ''}${nguon(b.nguon)}</div></li>`).join('')}</ol>
      <div class="hang"><button class="nut" data-do="english">Chép lịch trình tiếng Anh</button></div><p class="nho">Bản tiếng Anh theo đúng lịch bạn đang xếp, để kèm hồ sơ.</p>
      <h3>Giấy cần gom</h3><div>${D.VISA.hoso.map((h, i) => check('h' + i, h[0], h[1])).join('')}</div>
      <h3>Hỏi nhanh</h3><div>${D.VISA.hoi.map(h => `<details><summary>${esc(h.hoi)}</summary><p>${esc(h.dap)}</p>${h.ghi ? `<p class="nho">${esc(h.ghi)}</p>` : ''}${nguon(h.nguon)}</details>`).join('')}</div>
      <h3>Mốc trước ngày đi</h3><dl class="moc">${D.CU.map(([k, t]) => { const x = P.add(c.tu, -k); return `<dt class="${x < today ? 'qua' : ''}">${dm(x)}</dt><dd class="${x < today ? 'qua' : ''}">${esc(t)}</dd>`; }).join('')}<dt>${dm(start)}</dt><dd>Bay!</dd></dl>`;
    },
    bay() {
      const lv = st.muc[1];
      return `<h2>Bay thẳng khoảng 2 giờ</h2><p>Hợp lịch này nhất là đi 11:15, về 16:55 của Cathay Pacific, hoặc cặp giờ của Vietnam Airlines. Vé rẻ của HK Express về lúc 7:35 sáng, coi như mất ngày cuối.</p>
      <div class="luoi">${D.BAY.map(b => `<div class="the"><b>${esc(b.ten)}</b><span class="gia">Đi ${esc(b.di)}, về ${esc(b.ve)}</span><span>${esc(b.ghi)}</span><span class="nho">${esc(b.sohieu)}</span>${nguon(b.nguon)}</div>`).join('')}</div>
      <p class="canh">Đây là giờ bay mùa đông. Lịch hè từ cuối tháng 3/2027 chưa tra được, xem lại trước khi đặt.</p>
      <h3>Giá khứ hồi đã thấy</h3><div>${D.GIAVE.map(g => `<details><summary><span>${esc(g.ten)}</span><strong>${g.vnd.map(dong).join(' tới ')}</strong></summary><p>${esc(g.ghi)}</p>${nguon(g.nguon)}</details>`).join('')}</div>
      <h3>Ngủ ở đâu</h3><p>Lần đầu đi thì ở Tsim Sha Tsui: gần cảng, xe A21 thẳng sân bay, MTR ra Disneyland khoảng 40 phút.</p>
      <div class="loc" role="group" aria-label="Mức giá">${['Tiết kiệm', 'Vừa', 'Thoải mái'].map((t, i) => `<button data-phong="${i}" aria-pressed="${i === lv}">${t}</button>`).join('')}</div>
      <div class="luoi">${D.KS.filter(k => k.muc === lv).map(k => `<div class="the"><b>${esc(k.ten)}</b><span class="gia">${k.hkd[0] === k.hkd[1] ? 'từ ' + k.hkd[0].toLocaleString('vi') : k.hkd.map(x => x.toLocaleString('vi')).join(' tới ')} HKD một đêm</span><span>${esc(k.cau)}</span><span class="nho">${esc(k.khu)}${k.mtr ? ', ga ' + esc(k.mtr) + (k.phut ? ' ' + k.phut + ' phút đi bộ' : '') : ''}. ${esc(k.diem)}</span><details><summary>Giá này từ đâu</summary><p>${esc(k.ghi)}</p>${nguon(k.nguon)}</details></div>`).join('')}</div>
      <p class="nho">Xem kỹ giá đã gồm 3% thuế lưu trú và 10% phí phục vụ chưa.</p>
      <h3>So các khu</h3><div>${D.KHU.map(k => `<details><summary>${esc(k.ten)}</summary><p>${esc(k.uu)} ${esc(k.nhuoc)}</p><p class="nho">Ra Disneyland: ${esc(k.disney)}</p></details>`).join('')}</div>`;
    },
    tien() {
      const c = P.cost(st), top = Math.max(...c.rows.map(r => r.so)), pos = { bay: 0, phong: 1, an: 2, choi: 3 }, L = ['Tiết kiệm', 'Vừa', 'Thoải mái'];
      return `<div class="tong"><span>Mỗi người khoảng</span><b>${dong(c.tu).replace(' triệu', '')} tới ${dong(c.den)}</b><span>${st.nguoi > 1 ? 'Cả nhóm ' + st.nguoi + ' người: chừng ' + dong(c.tong * st.nguoi) + '. ' : ''}Chưa tính mua sắm.</span></div>
      <div class="hang"><span>Đi mấy người</span><div class="dem"><button data-ng="-1" aria-label="Bớt một người">−</button><b>${st.nguoi}</b><button data-ng="1" aria-label="Thêm một người">+</button></div><span class="nho">${c.phong} phòng</span></div>
      <div>${c.rows.map(r => `<div class="muc3"><b>${esc(r.ten)}</b><strong>${dong(r.so)}</strong><div class="thanh"><i style="width:${Math.max(2, 100 * r.so / top)}%"></i></div>${r.id in pos ? `<div class="seg" role="group" aria-label="Mức ${esc(r.ten)}">${L.map((t, i) => `<button data-muc="${pos[r.id]},${i}" aria-pressed="${st.muc[pos[r.id]] === i}">${t}</button>`).join('')}</div>` : ''}</div>`).join('')}</div>
      <p class="nho">Đổi lịch trình thì vé vào cửa và tiền xe tự tính lại. Tỷ giá ${D.GIA.ty.toLocaleString('vi')} đồng một HKD, Vietcombank ngày ${D.capnhat}. Vé bay, phòng và ăn là mức ước theo giá đã khảo sát, nên tổng để dạng khoảng.</p>
      <h3>Mẹo bớt tiền</h3><p>Đi xe A21 thay Airport Express: 34,6 thay vì 105 HKD. Lên Peak bằng xe buýt 15 thay tàu: khoảng 13 thay vì 116 HKD. Phà Star Ferry 6 HKD ngày thường mà cảnh bằng du thuyền. Xe điện ding ding 3,3 HKD đi suốt tuyến.</p>`;
    },
    disney() {
      const x = D.DISNEY, c = cua();
      return `<h2>Disneyland: ${esc(c.disney)}</h2><p>${esc(x.show)}</p><div class="hang"><button class="nut" data-do="toidisney">Đi Disneyland ngay</button></div>
      <h3>Vé một ngày</h3><div>${x.gia.map(g => `<div class="muc3"><b>${esc(g[0])}</b><strong>${g[1]} HKD</strong></div>`).join('')}</div><p class="nho">Trẻ em và người cao tuổi từ ${x.gia[0][2]} HKD. ${esc(x.giaGhi)}</p>${nguon(x.giaNguon)}
      <h3>Chạy sao cho khỏi xếp hàng</h3><div class="gio">${x.lich.map(l => `<b>${l.gio}</b><span>${esc(l.viec)}</span>`).join('')}</div><p class="nho">${esc(x.lichGhi)}</p>
      <h3>Có nên mua thêm</h3><div class="luoi">${x.meo.map(m => `<div class="the"><b>${esc(m[0])}</b><span class="gia">${esc(m[1])}</span><span>${esc(m[2])}</span>${nguon(m[3])}</div>`).join('')}</div>
      <h3>Biết trước kẻo hụt</h3>${x.dong.map(t => `<p class="canh">${esc(t)}</p>`).join('')}<p class="canh xanh">${esc(x.moi)}</p>${nguon(x.nguon)}`;
    },
    an() { return `<h2>16 quán, ăn từ sáng tới khuya</h2><p>Bấm “Chỉ đường” để anh bạn trên sa bàn chạy tới tận nơi.</p><div class="luoi">${D.AN.map(a => `<div class="the mon">${Hk.icon(a.ve)}<b>${esc(a.mon)}</b><span>${esc(a.ten)}, ${esc(a.dc)}</span><span class="gia">${a.gia[0] === a.gia[1] ? a.gia[0] : a.gia.map(n => n.toLocaleString('vi')).join(' tới ')} HKD</span><span>${esc(a.meo)}</span><span class="nho">${esc(a.gio)}</span>${a.ghi ? `<span class="nho">${esc(a.ghi)}</span>` : ''}<div class="hang"><button class="nut nhe" data-xem="${a.o}">Chỉ đường</button></div>${nguon(a.nguon)}</div>`).join('')}</div>`; },
    choi() {
      const used = new Set(st.ngay.flat()), skip = ['hkg', 'tst', 'tungchung', 'bentst', 'bencentral', 'gatram', 'jordan'], ids = Object.keys(D.DIEM).filter(id => !skip.includes(id) && !used.has(id));
      return `<h2>Còn nhiều chỗ chưa vào lịch</h2><p>Thêm vào ngày nào thì giờ và tiền tự tính lại.</p><div class="luoi">${ids.map(id => { const p = D.DIEM[id]; return `<div class="the"><b>${esc(ten(id))}</b><span>${esc(p.cau)}</span><span class="nho">${gio(p.phut)}${p.gia[1] ? ', vé ' + hkd(p.gia[1]) : ', miễn phí'}${p.luc ? '. Đẹp nhất: ' + esc(p.luc.toLowerCase()) : ''}</span>${p.meo ? `<span class="nho">${esc(p.meo)}</span>` : ''}<div class="hang"><button class="nut nhe" data-xem="${id}">Xem trên sa bàn</button><button class="nut nhe" data-vao="${id}">Thêm vào lịch</button></div>${nguon(p.nguon)}</div>`; }).join('')}</div>
      <p class="canh">Ma Cao và Thâm Quyến: để dịp khác. Visa Hồng Kông một lần coi như dùng xong khi bạn rời đi, và hai nơi đó cần visa riêng.</p><p class="canh">Show ánh sáng Symphony of Lights đã ngừng từ 18/11/2026. Bài nào còn khuyên đi xem là bài cũ.</p>${nguon(D.lang.symphony)}`;
    },
    do() { return `<h2>Xếp vali</h2><div>${D.VALI.map((v, i) => check('d' + i, v)).join('')}</div><h3>Trời lúc đó</h3><div class="gio">${D.TROI.map(t => `<b>${t.ky.replace('–', ' tới ').split('/')[0].replace(' tới ', '-')}/${t.ky.split('/')[1]}</b><span>${t.thap.toLocaleString('vi')} tới ${t.cao.toLocaleString('vi')} độ, mưa khoảng ${Math.round(t.mua)} mm</span>`).join('')}</div><p class="nho">Trung bình nhiều năm của đài thiên văn Hồng Kông, không phải dự báo.</p>
      <h3>Sáu câu tiếng Quảng cho vui</h3><div>${D.CAU.map(c => `<div class="muc3"><b>${esc(c[0])}</b><span>${esc(c[2])}</span></div>`).join('')}</div><p class="nho">${mode === 'db' ? 'Kế hoạch lưu trong tài khoản Claude của bạn.' : 'Đang lưu trên máy này.'} Giá khảo sát ngày ${D.capnhat}, đọc qua kết quả tìm kiếm nên hãy bấm nguồn kiểm lại trước khi trả tiền.</p>`; }
  };
  const check = (id, a, b) => `<button class="chon" role="checkbox" aria-checked="${!!viec[id]}" data-viec="${id}"><i>${viec[id] ? '✓' : ''}</i><span>${esc(a)}${b ? `<br><small class="nho">${esc(b)}</small>` : ''}</span></button>`;
  function more(id, k) {
    const p = D.DIEM[id], eat = D.AN.filter(a => a.o === id);
    return `<div class="ct"><p>${esc(p.cau)}</p>${p.gio ? `<p class="nho">Giờ mở: ${esc(p.gio)}</p>` : ''}${p.meo ? `<p class="nho">${esc(p.meo)}</p>` : ''}${eat.length ? `<p>Ăn gần đây: ${eat.map(a => esc(a.ten) + ' (' + esc(a.mon[0].toLowerCase() + a.mon.slice(1)) + ')').join('; ')}</p>` : ''}${nguon(p.nguon)}<div class="hang"><button class="nut nhe" data-len="${k}" ${k ? '' : 'hidden'}>Lên trước</button><button class="nut nhe" data-xuong="${k}" ${k < days[nay].stops.length - 1 ? '' : 'hidden'}>Lùi sau</button><button class="nut nhe" data-bo="${k}">Bỏ chỗ này</button></div></div>`;
  }
  function draw(top) { const n = $('nd'), y = n.scrollTop; n.innerHTML = VIEW[tab](); n.scrollTop = top ? 0 : y; for (const b of $('muc').children) b.setAttribute('aria-selected', b.dataset.t === tab); }
  function marks() { $('nd').querySelectorAll('li[data-k]').forEach(l => { const k = +l.dataset.k; l.className = tai === k ? 'dang' : xong.has(k) ? 'xong' : ''; }); }
  function show(k) { const l = $('nd').querySelector(`li[data-k="${k}"]`); if (l) $('nd').scrollTo({ top: Math.max(0, l.offsetTop - $('nd').offsetTop - 70), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }

  /* ---------- changes ---------- */
  let toastT; function say(txt, undo) { const t = $('toast'); t.firstElementChild.textContent = txt; t.lastElementChild.hidden = !undo; t.lastElementChild.onclick = () => { undo(); t.hidden = true; }; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 6000 : 3000); }
  function change(fn, txt) { const old = JSON.stringify(st); halt(); fn(); st = P.clean(st); plan(); save(); xong.clear(); tai = null; pins(); draw(); if (txt) say(txt, () => { st = JSON.parse(old); plan(); save(); mo = -1; pins(); draw(); }); }
  function open(html) { $('hopnd').innerHTML = html; $('hop').showModal(); }
  $('hop').onclick = e => { if (e.target === $('hop')) $('hop').close(); };
  function about(id) { const p = D.DIEM[id]; open(`<h2>${esc(ten(id))}</h2><p>${esc(p.cau)}</p>${p.gio ? `<p class="nho">Giờ mở: ${esc(p.gio)}</p>` : ''}${p.meo ? `<p class="nho">${esc(p.meo)}</p>` : ''}${nguon(p.nguon)}<div class="hang"><button class="nut" data-vao="${id}">Thêm vào lịch</button><button class="nut nhe" data-do="dong">Đóng</button></div>`); }
  async function look(id) { halt(); const my = ++chay; if (!wide()) height(44); map.focus(id, { ms: 900 }); if (ride) { const from = 'tst'; if (id !== from) { $('boqua').hidden = false; for (const l of P.legs(from, id, st.muc[3], false)) { if (my !== chay) return; await ride.go(l.bang, l.tu, l.toi, {}); } $('boqua').hidden = true; } else ride.place(id); if (my !== chay) return; ride.emote('vui'); ride.say(D.DIEM[id].noi, 3600); } map.focus(id, { ms: 700 }); map.pop(id); chay = 0; }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-do],[data-ngay],[data-toi],[data-viec],[data-muc],[data-ng],[data-phong],[data-xem],[data-vao],[data-len],[data-xuong],[data-bo],[data-cua],[data-them]'); if (!b) return; const d = b.dataset; snd('unlock');
    if (d.ngay) pick(+d.ngay); else if (d.toi) { const k = +d.toi; if (mo === k && tai === k && !chay) { mo = -1; draw(); } else go(k, true); }
    else if (d.viec) { viec[d.viec] = !viec[d.viec]; snd('play', viec[d.viec] ? (d.viec[0] === 'v' ? 'stamp' : 'tick') : 'pop'); save(); draw(); }
    else if (d.muc) { const [i, v] = d.muc.split(',').map(Number); st.muc[i] = v; snd('play', 'cash'); plan(); save(); draw(); } else if (d.ng) { st.nguoi = Math.min(8, Math.max(1, st.nguoi + +d.ng)); snd('play', 'pop'); save(); draw(); } else if (d.phong) { st.muc[1] = +d.phong; save(); draw(); }
    else if (d.xem) { $('hop').close(); look(d.xem); } else if (d.bo) { const k = +d.bo, id = st.ngay[nay][k]; mo = -1; change(() => st.ngay[nay].splice(k, 1), 'Đã bỏ ' + ten(id)); }
    else if (d.len || d.xuong) { const k = +(d.len || d.xuong), j = d.len ? k - 1 : k + 1, a = st.ngay[nay]; mo = j; change(() => { [a[k], a[j]] = [a[j], a[k]]; }); }
    else if (d.vao) open(`<h2>Thêm ${esc(ten(d.vao))}</h2><p>Vào ngày nào?</p><div class="luoi">${days.map((x, i) => `<button class="cua" data-them="${i},${d.vao}"><b>Ngày ${i + 1}, ${WS[x.date.getDay()]} ${dm(x.date)}</b><span>${esc(x.ten)}, đang xong lúc ${x.xong}</span></button>`).join('')}</div>`);
    else if (d.them) { const [i, id] = d.them.split(','); $('hop').close(); nay = +i; const a = st.ngay[nay]; let at = a.length; if (nay === 4) at = Math.max(0, a.indexOf('tst')); else if (nay === 3) at = Math.max(0, a.indexOf('gatram')); if (at < 0) at = a.length; tab = 'lich'; mo = at; change(() => a.splice(at, 0, id), 'Đã thêm ' + ten(id) + ' vào ngày ' + (nay + 1)); show(at); map.focus(id, { ms: 900 }); }
    else if (d.cua) { $('hop').close(); st.cua = d.cua; plan(); save(); draw(); pins(); snd('play', 'page'); }
    else if (d.do === 'cua') open('<h2>Đi đợt nào?</h2>' + D.CUA.map(c => `<button class="cua" data-cua="${c.id}" aria-pressed="${c.id === st.cua}"><b>${khoang(c)}</b><span>${esc(c.nhan)}. ${esc(c.thu)}, nghỉ phép ${c.phep} ngày (${esc(c.phepvao)})</span><span>${esc(c.uu)}</span><span class="nho">${esc(c.nhuoc)}</span></button>`).join('') + '<p class="nho">Ngày nghỉ lễ 2027 tính theo Bộ luật Lao động, chưa có thông báo chính thức.</p>');
    else if (d.do === 'chay') { if (!wide()) height(44); whole(); } else if (d.do === 'dong') $('hop').close(); else if (d.do === 'goc') { mo = -1; change(() => { st.ngay[nay] = D.NGAY[nay].diem.slice(); }, 'Đã trả về lịch gợi ý'); }
    else if (d.do === 'them') turn('choi'); else if (d.do === 'toidisney') look('disney');
    else if (d.do === 'english') navigator.clipboard.writeText(P.english(st)).then(() => say('Đã chép lịch trình tiếng Anh'), () => open('<h2>Lịch trình tiếng Anh</h2><p class="nho">Giữ vào chữ để chép.</p><pre style="white-space:pre-wrap;font-size:14px;user-select:text;-webkit-user-select:text">' + esc(P.english(st)) + '</pre>'));
  });

  /* ---------- sheet handle, top buttons ---------- */
  { let y0 = null, s0 = 0, moved = 0; const k = $('keo'); k.onpointerdown = e => { y0 = e.clientY; s0 = size; moved = 0; k.setPointerCapture(e.pointerId); $('to').classList.add('keo'); }; k.onpointermove = e => { if (y0 == null) return; moved = Math.max(moved, Math.abs(e.clientY - y0)); size = Math.max(16, Math.min(90, s0 + (y0 - e.clientY) / innerHeight * 100)); document.documentElement.style.setProperty('--to', size + '%'); }; const up = () => { if (y0 == null) return; y0 = null; $('to').classList.remove('keo'); height(moved < 6 ? (size < 70 ? 88 : 52) : [18, 52, 88].reduce((a, b) => Math.abs(b - size) < Math.abs(a - size) ? b : a)); }; k.onpointerup = up; k.onpointercancel = up; k.onkeydown = e => { if (e.key === 'ArrowUp') height(88); if (e.key === 'ArrowDown') height(18); }; }
  $('bdem').onclick = () => { snd('unlock'); dem = $('bdem').getAttribute('aria-pressed') !== 'true'; sky(12); snd('play', 'pop'); };
  const sound = () => { $('btieng').setAttribute('aria-pressed', am); snd('setMuted', !am); };
  $('btieng').onclick = () => { am = !am; snd('unlock'); sound(); save(); };
  let first = true; addEventListener('pointerdown', () => { snd('unlock'); if (first) { first = false; if (am) snd('music', true); } }, true);

  /* ---------- go ---------- */
  Hk.app = { map, ride, go, whole, pick, turn, get st() { return st; }, get days() { return days; } }; Hk.ready = true;
  sound(); height(52); draw(); map.setHour(11, { ms: 0 }); if (ride) ride.place('hanoi'); pins(); map.start(); await wait(300); $('boot').classList.add('off');
  map.focus(null, { ms: 0 }); await wait(700); if (!chay && ride && !viec.daxem) { viec.daxem = true; local(); ride.say('Bấm “Đi cả ngày này” là em bay luôn!', 5200); }
})().catch(e => { console.error(e); const b = document.getElementById('boot'); b.classList.remove('off'); b.innerHTML = '<b>Hồng Kông</b><p>Sa bàn chưa mở được. Tải lại trang giúp mình.</p>'; });
