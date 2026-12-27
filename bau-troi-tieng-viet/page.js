'use strict';
{
const $ = (s, g = document) => g.querySelector(s), $$ = (s, g = document) => [...g.querySelectorAll(s)];
const AM = window.AM, KIEU = window.KIEU, PH = window.PHATHIEN, Tieng = window.Tieng, Troi = window.Troi;
const MAU = ['#F4E4B8', '#86AAF0', '#8FD3B4', '#CB9FE6', '#FFB45E', '#F07A66'];
const THANH = ['ngang', 'huyền', 'hỏi', 'ngã', 'sắc', 'nặng'];
const it = matchMedia('(prefers-reduced-motion:reduce)').matches;
const so = (n, d = 0) => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const thoat = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cho = ms => new Promise(r => setTimeout(r, ms));
const nho = {
  lay(k, m) { try { const v = JSON.parse(localStorage.getItem('btv.' + k)); return v ?? m; } catch { return m; } },
  cat(k, v) { try { localStorage.setItem('btv.' + k, JSON.stringify(v)); return true; } catch { return false; } }
};

/* ---------- dữ liệu ---------- */
const S = AM.s, chu = i => S[i][0], thanh = i => S[i][3], hang = i => S[i][4], loai = i => S[i][5];
const kin = new Set(AM.kin || []);
const khoa = (o, r, t) => (o * 1000 + r) * 6 + t;
const theoKhoa = new Map(S.map((s, i) => [khoa(s[1], s[2], s[3]), i]));
const dungAm = S.reduce((n, s) => n + (s[5] > 0), 0);
const phoBien = S.map((s, i) => i).filter(i => hang(i) > 0).sort((a, b) => hang(a) - hang(b));
const SO = { tong: S.length, dung: dungAm, kieu: KIEU ? KIEU.lines.length : 0 };
$$('[data-so]').forEach(e => { e.textContent = so(SO[e.dataset.so]); });

/* ---------- giọng ---------- */
let coTieng = true;
const LUOC = [[.62, .62, .61, .6], [.42, .34, .26, .2], [.45, .22, .08, .2, .42], [.56, .6, .4, .72, .96], [.58, .64, .78, .97], [.46, .38, .2, .04]];
let day = null;
const dang = i => {            // dáng cao độ, 0 thấp .. 1 cao
  if (Tieng && Tieng.caoDo) try {
    if (!day) {
      const m = phoBien.slice(0, 120).flatMap(j => [...Tieng.caoDo(j)]).filter(Number.isFinite).sort((a, b) => a - b);
      day = [m[Math.floor(m.length * .01)], m[Math.floor(m.length * .99)]];
    }
    const c = [...Tieng.caoDo(i)];           // NaN: chỗ gãy của thanh ngã
    if (c.length > 2 && day[1] > day[0]) return c.map(v => Number.isNaN(v) ? NaN : Math.max(-.04, Math.min(1.04, .06 + .88 * (v - day[0]) / (day[1] - day[0]))));
  } catch (e) { /* dùng dáng ước lệ */ }
  return LUOC[thanh(i)];
};
const net = (i, w = 100, h = 60, le = 9) => {
  const c = dang(i), n = c.length - 1; let d = '', dut = true;
  c.forEach((v, k) => { if (Number.isNaN(v)) { dut = true; return; } d += (dut ? 'M' : 'L') + (le + (w - 2 * le) * k / n).toFixed(1) + ',' + (h - v * h).toFixed(1); dut = false; });
  return d;
};
let luot = 0;                   // mỗi lần đọc mới huỷ lần cũ
const im = () => { luot++; try { Tieng && Tieng.tat && Tieng.tat(); } catch {} };
const noi = async (i, o) => {
  if (coTieng && Tieng) try { const r = Tieng.noi(i, o); const v = r && r.then ? await r : r; return v; } catch (e) { console.warn(e); }
};
const cau = async (ds, onAm, nhanh = 1) => {
  const l = ++luot, goi = (k) => { if (l === luot) onAm && onAm(k, ds[k]); };
  if (coTieng && Tieng && Tieng.cau) try {
    let co = false;
    const p = Promise.resolve(Tieng.cau(ds, { nhanh, onAm: k => { co = true; goi(k); } }));
    const r = await Promise.race([p.then(() => 1), cho(1600).then(() => co ? p.then(() => 1) : 0)]);
    if (r) return l === luot;
  } catch (e) { console.warn(e); }
  for (let k = 0; k < ds.length; k++) { if (l !== luot) return false; goi(k); await cho(430 / nhanh); }
  return l === luot;
};
$('#tieng').onclick = e => {
  coTieng = !coTieng; if (!coTieng && Tieng && Tieng.tat) try { Tieng.tat(); } catch {}
  e.target.textContent = coTieng ? 'Tắt tiếng' : 'Bật tiếng'; e.target.setAttribute('aria-pressed', coTieng);
};

/* ---------- trời ---------- */
const T = {};
for (const k of ['bay', 'chom', 'xoa', 'loc', 'viTri', 'veNhà', 'nhipDap', 'tuongTac', 'tam', 'dung', 'khung'])
  T[k] = (...a) => { try { return Troi && Troi[k] ? Troi[k](...a) : undefined; } catch (e) { console.warn(k, e); } };
const hep = () => innerWidth <= 820;
const tamTrai = () => T.tam(hep() ? { x: .5, y: .3 } : { x: .67, y: .46 });
if (Troi) try {
  Troi.mo($('#troi'), AM, { mau: MAU, nen: '#160D12', font: 'Alegreya, "Noto Serif", Georgia, serif', giamDong: it });
  if (Troi.tim) Troi.tim({ onPick: i => i >= 0 && chon(i, true), onHover: () => {} });
} catch (e) { console.warn(e); }
tamTrai();
addEventListener('resize', () => { if (!document.body.classList.contains('kham')) tamTrai(); });

/* ---------- câu nói về một tiếng ---------- */
const tu = (i, them = '') => `<button type="button" class="tu${loai(i) ? '' : ' mo'}" data-i="${i}" style="--m:${MAU[thanh(i)]}"${them}>${thoat(chu(i))}</button>`;
const coi = i => loai(i) === 2 ? (hang(i) > 0 ? `Tiếng hay gặp thứ ${so(hang(i))} trong ${so(phoBien.length)} tiếng có đếm được.` : 'Tiếng đang được dùng.')
  : loai(i) === 1 ? 'Hiếm lắm: có trong danh sách tiếng, nhưng ít khi gặp.' : 'Chưa từ điển nào chúng tôi tra ghi nghĩa cho tiếng này.';
const ganDay = i => {
  const [, o, r, t] = S[i], song = j => j !== undefined && j !== i && loai(j) === 2 && !kin.has(j);
  const theo = (a, b) => (hang(a) || 1e9) - (hang(b) || 1e9);
  return {
    thanh: [0, 1, 2, 3, 4, 5].map(k => theoKhoa.get(khoa(o, r, k))).filter(song),
    dau: AM.on.map((_, k) => theoKhoa.get(khoa(k, r, t))).filter(song).sort(theo).slice(0, 7),
    van: AM.rimes.map((_, k) => theoKhoa.get(khoa(o, k, t))).filter(song).sort(theo).slice(0, 7)
  };
};
const veGan = (i, ngan) => {
  const g = ganDay(i);
  return [['Chỉ khác thanh', g.thanh], ['Chỉ khác âm đầu', g.dau], ['Chỉ khác vần', ngan ? [] : g.van]].filter(x => x[1].length)
    .map(([n, d]) => `<div class="gan"><span>${n}</span><div>${d.slice(0, ngan ? 6 : 7).map(j => tu(j)).join('')}</div></div>`).join('');
};
document.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { const i = +b.dataset.i; chon(i, !!b.closest('#sao')||document.body.classList.contains('kham')); } });

const bang = $('#sao');
function chon(i, moBang) {
  im(); T.nhipDap(i); noi(i);
  if (!moBang) { if (!hep()) T.bay(i, { ms: 900 }); return; }
  bang.style.setProperty('--m', MAU[thanh(i)]);
  bang.innerHTML = `<button type="button" class="dong">Đóng</button><div class="to">${thoat(chu(i))}</div><p>Thanh ${THANH[thanh(i)]}. ${coi(i)}</p>
  <div class="hang nut"><button type="button" class="chinh" data-nghe="${i}">Nghe</button>${loai(i) ? '' : `<button type="button" data-dat="${i}">Đặt nghĩa</button>`}</div>${veGan(i)}`;
  bang.hidden = false;
  if (document.body.classList.contains('kham')) T.bay(i, { ms: 800 });
}
bang.onclick = e => {
  const t = e.target;
  if (t.matches('.dong')) bang.hidden = true;
  if (t.dataset.nghe) { im(); T.nhipDap(+t.dataset.nghe); noi(+t.dataset.nghe); }
  if (t.dataset.dat) { const i = +t.dataset.dat; ra(); datMoi(i, false); $('#chua-ra-doi').scrollIntoView(); $('#nghia').focus({ preventScroll: true }); }
};

/* ---------- tên thành chòm sao ---------- */
const boDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const tim = t => { try { const i = AM.tim(t); return Number.isInteger(i) ? i : -1; } catch { return -1; } };
let khongDau = null;
const bangKhongDau = () => {
  if (khongDau) return khongDau;
  khongDau = new Map();
  for (const i of phoBien) { if (kin.has(i)) continue; const k = boDau(chu(i)); if (!khongDau.has(k)) khongDau.set(k, i); }
  // tên người: ưu tiên dạng hay làm tên khi gõ không dấu
  for (const t of ['nguyễn', 'trần', 'phạm', 'huỳnh', 'hoàng', 'phan', 'vũ', 'đặng', 'bùi', 'đỗ', 'ngô', 'dương', 'lý', 'linh', 'hương', 'thị', 'văn', 'đức', 'tuấn', 'dũng', 'hùng', 'phương', 'thảo', 'trang', 'hằng', 'hiền', 'nam', 'long', 'quang', 'quân', 'tú', 'sơn', 'hà', 'hải', 'thủy', 'thu', 'việt', 'khánh', 'ngọc', 'lê', 'minh', 'anh', 'hồ', 'xuân']) { const i = tim(t); if (i >= 0) khongDau.set(boDau(t), i); }
  return khongDau;
};
const xa = (a, b) => {
  const n = b.length; let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= n; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : /[aeiouy]/.test(a[i - 1]) === /[aeiouy]/.test(b[j - 1]) ? 1.1 : 2.4)); p = q; }
  return p[n];
};
const phienAm = t => {         // chữ lạ -> vài tiếng Việt gần nhất
  let s = boDau(t).replace(/[^a-z]/g, '').replace(/ph|f/g, 'ph').replace(/j|dg/g, 'gi').replace(/w/g, 'u').replace(/z/g, 'd').replace(/ck/g, 'c').replace(/sh/g, 's').replace(/([b-df-hj-np-tv-z])\1/g, '$1').slice(0, 16);
  const kd = bangKhongDau(); if (kd.has(s)) return [kd.get(s)];
  const ds = [...kd], hay = new Map(), gan = m => {
    if (hay.has(m)) return hay.get(m);
    let b = [9, -1]; if (kd.has(m)) b = [0, kd.get(m)];
    else for (const [k, i] of ds) { if (Math.abs(k.length - m.length) > 2) continue; const d = xa(m, k) + hang(i) / 1e5; if (d < b[0]) b = [d, i]; }
    hay.set(m, b); return b;
  };
  const f = [[0, []]];
  for (let e = 1; e <= s.length; e++) { f[e] = [1e9, []]; for (let a = Math.max(0, e - 6); a < e; a++) { const [d, i] = gan(s.slice(a, e)); if (i < 0) continue; const c = f[a][0] + d + .75; if (c < f[e][0]) f[e] = [c, [...f[a][1], i]]; } }
  return s ? f[s.length][1] : [];
};
const doc = vanBan => {
  const ds = [], la = [];
  for (const t of (vanBan.normalize('NFC').match(/[\p{L}\p{M}]+/gu) || []).slice(0, 24)) {
    const i = tim(t);
    if (i >= 0) ds.push([i, t]);
    else { const p = phienAm(t); la.push([t, p]); p.forEach(j => ds.push([j, chu(j)])); }
  }
  return { ds, la };
};
const DONG = ['giữ ngang', 'xuống nhẹ', 'trũng xuống rồi vòng lên', 'gãy ở giữa rồi vút lên', 'đi lên', 'rơi xuống rồi tắt'];
const BAC = ['', '', ' hai tiếng', ' ba tiếng', ' bốn tiếng', ' năm tiếng'];
const keDieu = ds => {
  const g = []; ds.forEach(i => { const t = thanh(i); g.length && g.at(-1)[0] === t ? g.at(-1)[1]++ : g.push([t, 1]); });
  return g.map(([t, n]) => DONG[t] + (BAC[n] ?? ' nhiều tiếng')).join(', rồi ');
};
const veKhuc = (o, ds, cho) => {
  const dai = ds.reduce((n, [, t]) => n + t.length + .6, 0), W = Math.min(600, innerWidth - 40);
  const co = Math.max(34, Math.min(ds.length < 3 ? 104 : 92, W / dai * 1.72));
  o.style.setProperty('--co', co.toFixed(0) + 'px'); o.classList.toggle('cho', !!cho);
  o.innerHTML = ds.map(([i, t], k) => `<button type="button" class="am" data-k="${k}" style="--m:${MAU[thanh(i)]}" aria-label="Nghe ${thoat(t)}"><svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="${net(i)}"/></svg><span>${thoat(t)}</span></button>`).join('');
};
let ten = null;
const sang = (o, k) => $$('.am', o).forEach((e, j) => { if (j <= k) e.classList.add('da'); e.classList.toggle('dang', j === k); });
async function thap(vb) {
  const r = doc(vb); if (!r.ds.length) { $('#goi-y').textContent = 'Chưa thấy chữ nào để thắp. Bạn gõ một tên hay một câu, bằng chữ cái nhé.'; $('#ten').focus(); return; }
  im(); const l = luot; ten = r; nho.cat('ten', vb); bang.hidden = true;
  const o = $('#khuc'), ids = r.ds.map(x => x[0]);
  veKhuc(o, r.ds, true); $('#kq-loi').innerHTML = ''; $('#f-ten').hidden = true; $('#mo-dau').hidden = true; $('#kq').hidden = false;
  if (scrollY > innerHeight * .3) scrollTo({ top: 0 });
  T.xoa(); tamTrai();
  const nhanh = ids.length > 5;
  if (!nhanh) for (let k = 0; k < ids.length; k++) {
    T.bay(ids[k], { ms: it ? 0 : k ? 850 : 1500 }); await cho(it ? 80 : k ? 760 : 1350); if (l !== luot) return;
    T.nhipDap(ids[k]); T.chom(ids.slice(0, k + 1), { khung: false, noi: false }); sang(o, k);
    noi(ids[k]); await cho(620); if (l !== luot) return;
  }
  T.chom(ids); if (!nhanh) await cho(it ? 50 : 1300); if (l !== luot) return;
  keTen(r);
  await cau(ids, k => { sang(o, k); T.nhipDap(ids[k]); });
  $$('.am', o).forEach(e => e.classList.remove('dang'));
}
function keTen({ ds, la }) {
  const ids = ds.map(x => x[0]), c = [];
  for (const [t, p] of la) c.push(p.length ? boDau(t) === boDau(p.map(chu).join('')) ? `Bạn gõ “${thoat(t)}” không dấu, tôi đọc là <b>${p.map(j => thoat(chu(j))).join(' ')}</b>. Chưa đúng thì gõ lại có dấu nhé.`
    : `“${thoat(t)}” ghép theo lối khác tiếng Việt nên không có ngôi sao mang đúng tên ấy. Những tiếng gần nhất trên trời là <b>${p.map(j => thoat(chu(j))).join(' ')}</b>.` : `“${thoat(t)}” viết bằng chữ khác, tôi chưa đọc được.`);
  const chuaCo = ids.filter(i => loai(i) === 0);
  if (chuaCo.length) c.push(`Lạ thật: “${thoat(chu(chuaCo[0]))}” không có trong từ điển nào chúng tôi tra, vậy mà ở đây có người gọi.`);
  const d = keDieu(ids); c.push(d[0].toUpperCase() + d.slice(1) + '. Đó là giai điệu khi gọi lên.');
  if (!la.length) { const h = ids.filter(i => hang(i) > 0).sort((a, b) => hang(b) - hang(a))[0]; if (h !== undefined && ids.length > 1) c.push(`Hiếm nhất ở đây là “${thoat(chu(h))}”, tiếng hay gặp thứ ${so(hang(h))}.`); }
  $('#kq-loi').innerHTML = c.map(x => `<p>${x}</p>`).join('');
}
$('#f-ten').onsubmit = e => { e.preventDefault(); $('#ten').blur(); thap($('#ten').value); };
$$('[data-thu]').forEach(b => { b.onclick = () => { $('#ten').value = b.dataset.thu; thap(b.dataset.thu); }; });
$('#khuc').onclick = e => { const b = e.target.closest('.am'); if (b) { const i = ten.ds[b.dataset.k][0]; im(); sang($('#khuc'), 99); noi(i); T.nhipDap(i); $$('#khuc .am').forEach(x => x.classList.toggle('dang', x === b)); } };
$('#nghe-lai').onclick = async () => { const ids = ten.ds.map(x => x[0]); im(); T.chom(ids); veKhuc($('#khuc'), ten.ds, true); await cau(ids, k => { sang($('#khuc'), k); T.nhipDap(ids[k]); }); };
$('#ten-khac').onclick = () => { im(); T.xoa(); T['veNhà'](); $('#kq').hidden = true; $('#f-ten').hidden = false; $('#mo-dau').hidden = false; $('#ten').focus(); $('#ten').select(); };
$('#ten').value = nho.lay('ten', '');

/* ---------- bay tự do ---------- */
const hud = $('#hud'); let truocCuon = 0;
function kham() {
  im(); truocCuon = scrollY; document.body.classList.add('khoa', 'kham'); hud.hidden = false; T.dung(false); T.tam({ x: .5, y: hep() ? .36 : .5 }); T.tuongTac(true); $('#tim').focus({ preventScroll: true });
}
function ra() {
  im(); document.body.classList.remove('khoa', 'kham', 'dien'); hud.hidden = true; bang.hidden = true; $('#rap').hidden = true; T.tuongTac(false); T.loc(null); T.xoa(); locNut(-1); tamTrai();
  scrollTo({ top: truocCuon, behavior: 'instant' });
  if (scrollY < innerHeight * .5) { if (ten && !$('#kq').hidden) T.chom(ten.ds.map(x => x[0])); else T['veNhà'](); }
}
$('#vao-bay').onclick = kham; $('#ra').onclick = ra;
const LOC = [['Tất cả', null], ...THANH.map((t, k) => ['Thanh ' + t, i => thanh(i) === k, MAU[k]]), ['Chưa ra đời', i => loai(i) === 0], ['Đang dùng', i => loai(i) === 2]];
$('.loc').innerHTML = LOC.map(([t, , m], k) => `<button type="button" data-l="${k}" aria-pressed="${!k}"${m ? ` style="--m:${m}"` : ''}>${t}</button>`).join('');
const locNut = k => $$('.loc button').forEach((b, j) => b.setAttribute('aria-pressed', j === Math.max(0, k)));
$('.loc').onclick = e => { const b = e.target.closest('button'); if (b) { locNut(+b.dataset.l); T.loc(LOC[b.dataset.l][1]); if (b.dataset.l > 0) T['veNhà'](); } };
$('#f-tim').onsubmit = async e => {
  e.preventDefault(); const { ds } = doc($('#tim').value); if (!ds.length) return; const ids = ds.map(x => x[0]);
  if (hep()) $('#tim').blur();
  if (ids.length === 1) { T.xoa(); chon(ids[0], true); } else { im(); bang.hidden = true; T.chom(ids); await cho(900); cau(ids, k => T.nhipDap(ids[k])); }
};
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#the').open) { if (!bang.hidden) bang.hidden = true; else if (document.body.classList.contains('khoa')) ra(); } });

/* ---------- tiếng chưa ra đời ---------- */
const chua = S.map((_, i) => i).filter(i => loai(i) === 0 && !kin.has(i));
const dep = AM.dep && AM.dep.length ? AM.dep : chua;
let moi = -1;
function datMoi(i, doc = true) {
  moi = i; const o = $('#moi'); o.style.setProperty('--m', MAU[thanh(i)]);
  o.innerHTML = `<div class="to">${thoat(chu(i))}</div><svg viewBox="0 0 100 60" aria-hidden="true"><path d="${net(i)}"/></svg>`;
  $('#moi-gan').innerHTML = veGan(i, true); $$('.chu-moi').forEach(e => { e.textContent = chu(i); }); $('#nghia-bao').textContent = '';
  if (trenMan.has('chua-ra-doi') || doc) { T.xoa(); T.bay(i, { ms: it ? 0 : 1400, zoom: undefined }); T.nhipDap(i); }
  if (doc) { im(); noi(i); }
}
const boc = () => { let i, n = 0; do i = dep[Math.floor(Math.random() * dep.length)]; while ((i === moi || veGan(i).length < 200) && n++ < 40); return i; };
$('#moi-khac').onclick = () => datMoi(boc());
$('#moi-nghe').onclick = () => { im(); T.nhipDap(moi); noi(moi); };
let soTay = nho.lay('sotay', []).filter(x => x && typeof x.t === 'string' && typeof x.n === 'string');
const veSoTay = () => {
  $('#so-tay').hidden = !soTay.length;
  $('#so-tay ul').innerHTML = soTay.map((x, k) => { const i = tim(x.t); return `<li style="--m:${MAU[i < 0 ? 0 : thanh(i)]}"><button type="button" data-the="${k}"><b>${thoat(x.t)}</b>${thoat(x.l)}. ${thoat(x.n)}</button><button type="button" class="bo" data-bo="${k}" aria-label="Bỏ ${thoat(x.t)}">Bỏ</button></li>`; }).join('');
};
$('#so-tay').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.the) moThe(soTay[b.dataset.the]); else { soTay.splice(+b.dataset.bo, 1); nho.cat('sotay', soTay); veSoTay(); } };
$('#f-nghia').onsubmit = e => {
  e.preventDefault(); const n = $('#nghia').value.trim().replace(/\s+/g, ' ');
  if (!n) { $('#nghia-bao').textContent = 'Bạn ghi cho nó một nghĩa đã, vài chữ cũng được.'; $('#nghia').focus(); return; }
  const d = new Date(), x = { t: chu(moi), l: $('#loai').value, n, d: [d.getDate(), d.getMonth() + 1, d.getFullYear()] };
  soTay = [x, ...soTay.filter(y => y.t !== x.t)]; const duoc = nho.cat('sotay', soTay); veSoTay(); $('#nghia').value = '';
  $('#nghia-bao').textContent = duoc ? `Đã ghi “${x.t}” vào từ điển của bạn.` : 'Trình duyệt này không cho lưu, bạn chụp lại tấm thẻ nhé.'; moThe(x);
};
function moThe(x) {
  const i = tim(x.t), h = $('#the'), g = i < 0 ? [] : ganDay(i), hx = i < 0 ? '' : [...g.dau, ...g.thanh].slice(0, 3).map(chu).join(', ');
  $('#the-trong').innerHTML = `<div class="the" style="--m:${MAU[i < 0 ? 0 : thanh(i)]}"><div class="dinh"><span>Từ mới của tiếng Việt</span><span>${x.d ? x.d.join('/') : ''}</span></div>
  <div class="tu-to" style="font-size:${Math.min(190, 640 / Math.max(3.1, x.t.length))}px">${thoat(x.t)}</div>${i < 0 ? '' : `<svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="${net(i, 100, 60, 12)}"/></svg>`}
  <div class="duoi"><em>${thoat(x.l)}</em><p${x.n.length > 90 ? ' style="font-size:20px"' : ''}>${thoat(x.n)}</p><div class="chan"><span>${hx ? 'Họ hàng gần: ' + thoat(hx) : ''}</span><span>Bầu trời tiếng Việt</span></div></div></div>
  <div class="hang"><button type="button" class="chinh" data-t="nghe">Nghe</button><button type="button" data-t="dong">Đóng</button></div><p class="nho">Chụp màn hình để giữ tấm thẻ.</p>`;
  h.onclick = e => { const t = e.target.dataset.t; if (t === 'nghe') { im(); noi(i); } else if (t === 'dong' || e.target.id === 'the-trong') h.close(); };
  if (!h.open) h.showModal(); im(); if (i >= 0) noi(i);
}
veSoTay();

/* ---------- tấm hình vẽ theo bề ngang ---------- */
const tamVe = (c, ve) => {
  let w = 0; const lam = () => { const W = c.clientWidth; if (W && W !== w) { w = W; ve(W); } };
  new ResizeObserver(lam).observe(c); lam(); return () => { w = 0; lam(); };
};
const but = (c, W, H) => { const d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(W * d); c.height = Math.round(H * d); c.style.height = H + 'px'; const g = c.getContext('2d'); g.scale(d, d); return g; };

/* ---------- Kiều ---------- */
if (KIEU) {
  const L = KIEU.lines, X = KIEU.idx, N = Math.ceil(L.length / 2), c = $('#det');
  let cot = 6, cw = 5, ch = 7, bang_ = 1, cao = 0, cap = 0, bt = false, nen;
  const BT = ['#F4E4B8', '#C2412F'];
  const mauO = i => i < 0 || i == null ? '#4a3a3a' : bt ? BT[thanh(i) > 1 ? 1 : 0] : MAU[thanh(i)];
  const oCao = () => 14 * ch + 3;
  const ve = W => {
    bang_ = Math.max(6, Math.round(N / (W / (W < 600 ? 5 : 5.2)))); cot = Math.ceil(N / bang_); cw = W / cot; ch = W < 600 ? 5.4 : Math.max(6.4, Math.min(9, W / 190)); cao = oCao() + (W < 600 ? 11 : 15);
    const H = bang_ * cao; but(c, W, H); nen = document.createElement('canvas'); nen.width = c.width; nen.height = c.height;
    const g = nen.getContext('2d'), d = c.width / W; g.scale(d, d);
    for (let k = 0; k < N; k++) { const x = (k % cot) * cw, y = Math.floor(k / cot) * cao;
      for (let h = 0; h < 2; h++) (X[2 * k + h] || []).forEach((i, j) => { if (j > 7) return; g.fillStyle = mauO(i); g.fillRect(x, y + (h ? 6 * ch + 3 : 0) + j * ch, cw - (cw > 4.4 ? .7 : .4), ch - .7); }); }
    to();
  };
  const to = () => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(nen, 0, 0); const d = c.width / c.clientWidth; g.scale(d, d);
    const x = (cap % cot) * cw, y = Math.floor(cap / cot) * cao; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(x - 2.5, y - 2.5, cw + 4.5, oCao() + 4); };
  const cauHtml = k => [0, 1].map(h => `<span class="${h ? 'bat' : 'luc'}">${thoat(L[2 * k + h] || '')}</span>`).join('');
  const den = (k, cuon) => { cap = Math.max(0, Math.min(N - 1, k)); $('#cap').innerHTML = cauHtml(cap) + `<small>Câu ${so(2 * cap + 1)} và ${so(2 * cap + 2)}</small>`; c.setAttribute('aria-valuenow', cap + 1); c.setAttribute('aria-valuetext', `Câu ${2 * cap + 1}: ${L[2 * cap]} ${L[2 * cap + 1] || ''}`); nen && to();
    if (cuon) { const r = c.getBoundingClientRect(), y = r.top + Math.floor(cap / cot) * cao; if (y < 260 || y > innerHeight - 140) scrollBy({ top: y - innerHeight * .6 }); } };
  c.setAttribute('aria-valuemax', N); $('#r-truot').max = N - 1;
  const lay = e => { const r = c.getBoundingClientRect(), k = Math.floor((e.clientY - r.top) / cao) * cot + Math.floor((e.clientX - r.left) / cw); if (k >= 0 && k < N && k !== cap) den(k); };
  c.onpointermove = lay; c.onpointerdown = lay;
  c.onclick = () => { im(); const l = [...(X[2 * cap] || []), ...(X[2 * cap + 1] || [])].filter(i => i >= 0); cau(l); };
  c.onkeydown = e => { const b = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cot, ArrowUp: -cot, PageDown: 100, PageUp: -100 }[e.key]; if (b) { e.preventDefault(); den(cap + b, true); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); c.onclick(); } };
  const lai = tamVe(c, ve); den(0);
  const giai = () => { $('#chu-giai').innerHTML = (bt ? [['Bằng: ngang, huyền', BT[0]], ['Trắc: hỏi, ngã, sắc, nặng', BT[1]]] : THANH.map((t, k) => ['Thanh ' + t, MAU[k]])).map(([t, m]) => `<span><i style="--m:${m}"></i>${t}</span>`).join(''); };
  giai();
  $('#k-bt').onclick = e => { bt = !bt; e.target.setAttribute('aria-pressed', bt); e.target.textContent = bt ? 'Xem lại sáu thanh' : 'Chỉ xem bằng và trắc'; giai(); lai(); };
  let tu_ = '', cuoi = -1;
  $('#f-cau').onsubmit = e => {
    e.preventDefault(); const q = $('#cau').value.trim().normalize('NFC').toLowerCase(); if (!q) return; if (q !== tu_) { tu_ = q; cuoi = -1; }
    const kd = q === boDau(q), hop = L.map((v, k) => k).filter(k => { const v = L[k].normalize('NFC').toLowerCase(); return (' ' + v.replace(/[^\p{L}]+/gu, ' ') + ' ').includes(' ' + q + ' ') || (kd && (' ' + boDau(v).replace(/[^a-z]+/g, ' ') + ' ').includes(' ' + q + ' ')); });
    if (!hop.length) { $('#cau-bao').textContent = `Không thấy “${q}” trong bản này.`; return; }
    cuoi = hop.find(k => k > cuoi) ?? hop[0]; den(cuoi >> 1); $('#cau-bao').textContent = `Có ${so(hop.length)} câu. Đang ở câu ${so(cuoi + 1)}. Bấm Tìm lần nữa để sang câu sau.`;
  };
  // rạp: đọc giữa trời sao
  let chay = false, phien = 0;
  const veRap = k => { let n = 0; $('#rap-cau').innerHTML = [0, 1].map(h => `<span class="${h ? 'bat' : 'luc'}">${(L[2 * k + h] || '').split(/\s+/).map(w => { const co = /\p{L}/u.test(w), i = co ? tim((w.match(/[\p{L}\p{M}]+/u) || [''])[0]) : -1; return `<i${co ? ` data-n="${n++}" style="--m:${i < 0 ? '#fff' : MAU[thanh(i)]}"` : ''}>${thoat(w)}</i>`; }).join(' ')}</span>`).join(''); $('#r-truot').value = k; };
  async function dien(k, mot) {
    const p = ++phien; chay = true; $('#r-dung').textContent = 'Dừng'; T.dung(false);
    for (; k < N && p === phien; k++) {
      den(k); veRap(k); let n = 0;
      for (let h = 0; h < 2 && p === phien; h++) {
        const ds = X[2 * k + h] || [], ok = ds.filter(i => i >= 0), goc = ds.map((i, j) => [i, j]).filter(x => x[0] >= 0).map(x => x[1]);
        T.xoa(); T.chom(ok); await cho(it ? 200 : h ? 650 : 900); if (p !== phien) return;
        await cau(ok, j => { T.nhipDap(ok[j]); const e = $(`#rap-cau [data-n="${n + goc[j]}"]`); e && e.classList.add('da'); }, .95);
        n += ds.length; if (p !== phien) return; await cho(350);
      }
      await cho(700); if (mot) break;
    }
    if (p === phien) { chay = false; $('#r-dung').textContent = 'Đọc tiếp'; if (mot) cap = Math.min(N - 1, k); }
  }
  const moRap = (k, mot) => { truocCuon = scrollY; document.body.classList.add('khoa', 'dien'); $('#rap').hidden = false; T.tam({ x: .5, y: .36 }); dien(k, mot); $('#r-dung').focus({ preventScroll: true }); };
  const nghi = () => { phien++; chay = false; im(); $('#r-dung').textContent = 'Đọc tiếp'; };
  $('#k-doc').onclick = () => moRap(cap); $('#k-boi').onclick = () => moRap(Math.floor(Math.random() * N), true);
  $('#r-dung').onclick = () => chay ? nghi() : dien(cap);
  $('#r-lui').onclick = () => { im(); dien(Math.max(0, cap - 1)); }; $('#r-toi').onclick = () => { im(); dien(Math.min(N - 1, cap + 1)); };
  $('#r-truot').oninput = e => { nghi(); den(+e.target.value); veRap(cap); };
  $('#r-truot').onchange = () => dien(cap);
  const raCu = ra; $('#r-ra').onclick = () => { nghi(); raCu(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && chay) nghi(); });
} else $('#kieu').hidden = true;

/* ---------- trên màn hình đang có gì ---------- */
var trenMan = new Set();
const mat = new IntersectionObserver(es => {
  for (const e of es) e.isIntersecting ? trenMan.add(e.target.id) : trenMan.delete(e.target.id);
  const khoaTrang = document.body.classList.contains('khoa'); if (khoaTrang) return;
  T.dung(!(trenMan.has('mo') || trenMan.has('chua-ra-doi')));
}, { rootMargin: '0px' });
$$('main>section').forEach(s => mat.observe(s));
let canh = 'mo';
const giua = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !document.body.classList.contains('khoa')) {
  const id = e.target.id; if (id === canh) continue; canh = id;
  if (id === 'chua-ra-doi') { bang.hidden = true; T.xoa(); tamTrai(); T.bay(moi, { ms: it ? 0 : 1600 }); }
  if (id === 'mo') { tamTrai(); if (ten && !$('#kq').hidden) T.chom(ten.ds.map(x => x[0])); else { T.xoa(); T['veNhà'](); } }
} }, { rootMargin: '-49% 0px -49% 0px' });
$$('main>section').forEach(s => giua.observe(s));
datMoi(boc(), false);
window.TRANG = { S, MAU, THANH, SO, so, thoat, tu, tamVe, but, theoKhoa, khoa, phoBien, thanh, loai, hang, chu, kin, noi, im, cau, $, $$ };
}
