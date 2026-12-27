'use strict';
{
const $ = (s, g = document) => g.querySelector(s), $$ = (s, g = document) => [...g.querySelectorAll(s)];
const AM = window.AM, KIEU = window.KIEU, PH = window.PHATHIEN, Tieng = window.Tieng, Troi = window.Troi;
const MAU = ['#FFF4DE', '#FFC25C', '#78E6CC', '#E696DE', '#8CBDFF', '#FF7847'];   // cùng màu với sáu nhánh sao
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
const cau = async (ds, onAm, nhanh = 1, hat = false) => {
  const l = ++luot, goi = (k) => { if (l === luot) onAm && onAm(k, ds[k]); };
  if (coTieng && Tieng && Tieng.cau) try {
    let co = false;
    const p = Promise.resolve(Tieng.cau(ds, { nhanh, hat, onAm: k => { co = true; goi(k); } }));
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
let canh = 'mo', troi = null; const T = {};
for (const k of ['bay', 'chom', 'dan', 'xoa', 'loc', 'viTri', 'veNha', 'nhipDap', 'tuongTac', 'tam', 'dung', 'khung', 'chua'])
  T[k] = (...a) => { try { const r = troi && troi[k] ? troi[k](...a) : undefined; r && r.catch && r.catch(() => {}); return r; } catch (e) { console.warn(k, e); } };
const hep = () => innerWidth <= 820;
const tamTrai = () => T.tam(hep() ? canh === 'chua-ra-doi' ? { x: .28, y: .06 } : { x: .5, y: Math.max(.15, Math.min(.32, $('#mo .khoi').offsetTop / innerHeight * ($('#kq').hidden ? .62 : .5))) } : { x: .69, y: .47 });
if (Troi) try {
  troi = Troi.mo($('#troi'), AM, { phongSao: '"Alegreya Sans","Noto Sans",system-ui,sans-serif', phongTen: 'Alegreya,"Noto Serif",Georgia,serif' });
  troi.tim({ onPick: i => i >= 0 && chon(i, true) });
} catch (e) { console.warn(e); }
// tên các nhánh sao tránh khối chữ
const tranh = () => { const kh = document.body.classList.contains('khoa'); T.chua({ o: kh || canh !== 'mo' ? [] : $$('#mo-dau:not([hidden]),#f-ten:not([hidden]),#kq:not([hidden])').map(e => e.getBoundingClientRect()) }); };
tamTrai(); tranh(); if (document.fonts) document.fonts.ready.then(tranh);
addEventListener('resize', () => { if (!document.body.classList.contains('kham')) tamTrai(); tranh(); });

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
  if (document.body.classList.contains('kham')) { T.bay(i, { ms: 800 }); T.chom([i], { khung: false, mo: .25 }); }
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
  if (!s) return [];
  const ra = f[s.length][1]; if (ra.length < 2) return ra;       // tên nước ngoài: đưa về thanh ngang, vần tắc thì thanh sắc
  return ra.map(i => theoKhoa.get(khoa(S[i][1], S[i][2], /(p|t|c|ch)$/.test(AM.rimes[S[i][2]].w) ? 4 : 0)) ?? i).filter((i, k, a) => !kin.has(i));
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
const DONG = ['giữ ngang', 'xuống nhẹ', 'trũng xuống mà vòng lên', 'gãy giữa chừng mà vút lên', 'đi lên', 'rơi xuống mà tắt'];
const BAC = ['', '', ' hai tiếng', ' ba tiếng', ' bốn tiếng', ' năm tiếng'];
const keDieu = ds => {
  const g = []; ds.forEach(i => { const t = thanh(i); g.length && g.at(-1)[0] === t ? g.at(-1)[1]++ : g.push([t, 1]); });
  const v = g.slice(0, 7).map(([t, n]) => DONG[t] + (BAC[n] ?? ' nhiều tiếng')), c = v.pop();
  return (v.length ? v.join(', ') + ', rồi ' : '') + c;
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
  const r = doc(vb); if (!r.ds.length) { $('#goi-y').textContent = r.la.length ? 'Chữ này đẹp, nhưng bầu trời ở đây chỉ ghép bằng chữ cái tiếng Việt. Bạn thử viết tên theo cách người Việt gọi nhé.' : 'Chưa thấy chữ nào để thắp. Bạn gõ một tên hay một câu, bằng chữ cái nhé.'; $('#ten').focus(); return; }
  im(); const l = luot; ten = r; nho.cat('ten', vb); bang.hidden = true;
  const o = $('#khuc'), ids = r.ds.map(x => x[0]);
  veKhuc(o, r.ds, true); $('#kq-loi').innerHTML = ''; $('#f-ten').hidden = true; $('#mo-dau').hidden = true; $('#kq').hidden = false;
  if (scrollY > innerHeight * .3) scrollTo({ top: 0 });
  T.xoa(); tamTrai(); tranh();
  const nhanh = ids.length > 5;
  let hinh = null;
  if (nhanh || !troi) { hinh = T.chom(ids, { tay: true }); await cho(it ? 50 : 1100); }
  else await T.dan(ids, { ms: it ? 0 : 1250, onToi: k => { if (l !== luot) return; sang(o, k); noi(ids[k]); return cho(k === ids.length - 1 ? 800 : 480); } });
  if (l !== luot) return;
  keTen(r);
  await cau(ids, k => { sang(o, k); hinh ? hinh.buoc(k) : T.nhipDap(ids[k]); });
  $$('.am', o).forEach(e => e.classList.remove('dang'));
}
function keTen({ ds, la }) {
  const ids = ds.map(x => x[0]), c = [];
  for (const [t, p] of la) c.push(p.length ? p.length === 1 && boDau(t) === boDau(chu(p[0])) ? `Bạn gõ “${thoat(t)}” không dấu, tôi đọc là <b>${p.map(j => thoat(chu(j))).join(' ')}</b>. Chưa đúng thì gõ lại có dấu nhé.`
    : `“${thoat(t)}” ghép theo lối khác tiếng Việt nên không có ngôi sao mang đúng tên ấy. Những tiếng gần nhất trên trời là <b>${p.map(j => thoat(chu(j))).join(' ')}</b>.` : `“${thoat(t)}” viết bằng chữ khác, tôi chưa đọc được.`);
  const chuaCo = ids.filter(i => loai(i) === 0);
  if (chuaCo.length) c.push(`Lạ thật: “${thoat(chu(chuaCo[0]))}” không có trong từ điển nào chúng tôi tra, vậy mà ở đây có người gọi.`);
  const d = keDieu(ids); c.push(d[0].toUpperCase() + d.slice(1) + '. Đó là giai điệu khi gọi lên.');
  const don = PH && ids.find(i => PH.coDon.some(x => x[0] === chu(i)));
  if (don !== undefined && don) c.push(`“${thoat(chu(don))}” là tiếng một mình: đổi sang thanh nào khác cũng không thành tiếng đang dùng.`);
  if (!la.length) { const h = ids.filter(i => hang(i) > 0).sort((a, b) => hang(b) - hang(a))[0]; if (h !== undefined && ids.length > 1) c.push(`Hiếm nhất ở đây là “${thoat(chu(h))}”, tiếng hay gặp thứ ${so(hang(h))}.`); }
  $('#kq-loi').innerHTML = c.map(x => `<p>${x}</p>`).join('');
}
$('#f-ten').onsubmit = e => { e.preventDefault(); $('#ten').blur(); thap($('#ten').value); };
$$('[data-thu]').forEach(b => { b.onclick = () => { $('#ten').value = b.dataset.thu; thap(b.dataset.thu); }; });
$('#khuc').onclick = e => { const b = e.target.closest('.am'); if (b) { const i = ten.ds[b.dataset.k][0]; im(); sang($('#khuc'), 99); noi(i); T.nhipDap(i); $$('#khuc .am').forEach(x => x.classList.toggle('dang', x === b)); } };
$('#nghe-lai').onclick = async () => { const ids = ten.ds.map(x => x[0]); im(); T.xoa(); const hinh = T.chom(ids, { tay: true }); veKhuc($('#khuc'), ten.ds, true); await cau(ids, k => { sang($('#khuc'), k); hinh && hinh.buoc(k); }); $$('#khuc .am').forEach(e => e.classList.remove('dang')); };
$('#ten-khac').onclick = () => { im(); T.xoa(); T.veNha(); $('#kq').hidden = true; $('#f-ten').hidden = false; $('#mo-dau').hidden = false; tamTrai(); tranh(); $('#ten').focus(); $('#ten').select(); };
$('#ten').value = nho.lay('ten', '');

/* ---------- bay tự do ---------- */
const hud = $('#hud'); let truocCuon = 0;
function kham() {
  im(); truocCuon = scrollY; document.body.classList.add('khoa', 'kham'); hud.hidden = false; tranh(); T.dung(false); T.tam({ x: .5, y: hep() ? .36 : .5 }); T.tuongTac(true); $('#tim').focus({ preventScroll: true });
}
function ra() {
  im(); document.body.classList.remove('khoa', 'kham', 'dien'); hud.hidden = true; bang.hidden = true; $('#rap').hidden = true; T.tuongTac(false); T.loc(null); T.xoa(); locNut(-1); tamTrai(); tranh(); T.dung(!(trenMan.has('mo') || trenMan.has('chua-ra-doi')));
  scrollTo({ top: truocCuon, behavior: 'instant' });
  if (canh === 'chua-ra-doi') { T.bay(moi, { ms: 900 }); T.chom([moi], { khung: false, mo: .35 }); }
  else if (scrollY < innerHeight * .5) { if (ten && !$('#kq').hidden) T.chom(ten.ds.map(x => x[0])); else T.veNha(); }
}
$('#vao-bay').onclick = kham; $('#ra').onclick = ra;
const LOC = [['Tất cả', null], ...THANH.map((t, k) => ['Thanh ' + t, i => thanh(i) === k, MAU[k]]), ['Chưa ra đời', i => loai(i) === 0], ['Đang dùng', i => loai(i) === 2]];
$('.loc').innerHTML = LOC.map(([t, , m], k) => `<button type="button" data-l="${k}" aria-pressed="${!k}"${m ? ` style="--m:${m}"` : ''}>${t}</button>`).join('');
const locNut = k => $$('.loc button').forEach((b, j) => b.setAttribute('aria-pressed', j === Math.max(0, k)));
$('.loc').onclick = e => { const b = e.target.closest('button'); if (b) { locNut(+b.dataset.l); T.xoa(); bang.hidden = true; T.loc(LOC[b.dataset.l][1]); if (b.dataset.l > 0) T.veNha(); } };
$('#f-tim').onsubmit = async e => {
  e.preventDefault(); const { ds } = doc($('#tim').value); if (!ds.length) return; const ids = ds.map(x => x[0]);
  if (hep()) $('#tim').blur();
  if (ids.length === 1) { T.xoa(); chon(ids[0], true); } else { im(); bang.hidden = true; T.xoa(); const hinh = T.chom(ids, { tay: true }); await cho(900); cau(ids, k => hinh && hinh.buoc(k)); }
};
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#the').open) { if (!bang.hidden) bang.hidden = true; else if (document.body.classList.contains('khoa')) ra(); } });

/* ---------- tiếng chưa ra đời ---------- */
const chua = S.map((_, i) => i).filter(i => loai(i) === 0 && !kin.has(i));
const dep = (PH && PH.moHinh ? PH.moHinh.dangLeDaCo : []).map(x => tim(x[0])).filter(i => i >= 0 && loai(i) === 0 && !kin.has(i));  // những tiếng nghe như đã có từ lâu
let moi = -1;
function datMoi(i, doc = true) {
  moi = i; const o = $('#moi'); o.style.setProperty('--m', MAU[thanh(i)]);
  o.innerHTML = `<div class="to">${thoat(chu(i))}</div><svg viewBox="0 0 100 60" aria-hidden="true"><path d="${net(i)}"/></svg>`;
  $('#moi-gan').innerHTML = veGan(i, true); $$('.chu-moi').forEach(e => { e.textContent = chu(i); }); $('#nghia-bao').textContent = '';
  if (trenMan.has('chua-ra-doi') || doc) { T.xoa(); T.bay(i, { ms: it ? 0 : 1400 }); T.chom([i], { khung: false, mo: .35 }); }
  if (doc) { im(); noi(i); }
}
const boc = () => { let i, n = 0; const ro = dep.length && Math.random() < .8 ? dep : chua; do i = ro[Math.floor(Math.random() * ro.length)]; while ((i === moi || veGan(i).length < 200) && n++ < 40); return i; };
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
  const BT = ['#FFF4DE', '#D8402A'];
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
  const to = () => { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, c.width, c.height); g.drawImage(nen, 0, 0); const d = c.width / c.clientWidth; g.scale(d, d);
    const x = (cap % cot) * cw, y = Math.floor(cap / cot) * cao; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.strokeRect(x - 2.5, y - 2.5, cw + 4.5, oCao() + 4); };
  const cauHtml = k => [0, 1].map(h => `<span class="${h ? 'bat' : 'luc'}">${thoat(L[2 * k + h] || '')}</span>`).join('');
  const den = (k, cuon) => { cap = Math.max(0, Math.min(N - 1, k)); $('#cap').innerHTML = cauHtml(cap) + `<small>Câu ${so(2 * cap + 1)} và ${so(2 * cap + 2)}</small>`; c.setAttribute('aria-valuenow', cap + 1); c.setAttribute('aria-valuetext', `Câu ${2 * cap + 1}: ${L[2 * cap]} ${L[2 * cap + 1] || ''}`); nen && to();
    if (cuon) { const r = c.getBoundingClientRect(), y = r.top + Math.floor(cap / cot) * cao; if (y < 260 || y > innerHeight - 140) scrollBy({ top: y - innerHeight * .6 }); } };
  window.denCau = k => den(k >> 1); c.setAttribute('aria-valuemax', N); $('#r-truot').max = N - 1;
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
  let chay = false, phien = 0, hat = true;
  $('#r-hat').onclick = e => { hat = !hat; e.target.textContent = hat ? 'Đọc thường' : 'Ngâm nga'; if (chay) { im(); dien(cap); } };
  const veRap = k => { let n = 0; $('#rap-cau').innerHTML = [0, 1].map(h => `<span class="${h ? 'bat' : 'luc'}">${(L[2 * k + h] || '').split(/\s+/).map(w => { const co = /\p{L}/u.test(w), i = co ? tim((w.match(/[\p{L}\p{M}]+/u) || [''])[0]) : -1; return `<i${co ? ` data-n="${n++}" style="--m:${i < 0 ? '#fff' : MAU[thanh(i)]}"` : ''}>${thoat(w)}</i>`; }).join(' ')}</span>`).join(''); $('#r-truot').value = k; };
  async function dien(k, mot) {
    const p = ++phien; chay = true; $('#r-dung').textContent = 'Dừng'; T.dung(false);
    for (; k < N && p === phien; k++) {
      den(k); veRap(k); let n = 0;
      for (let h = 0; h < 2 && p === phien; h++) {
        const ds = X[2 * k + h] || [], ok = ds.filter(i => i >= 0), goc = ds.map((i, j) => [i, j]).filter(x => x[0] >= 0).map(x => x[1]);
        T.xoa(); const hinh = T.chom(ok, { tay: true }); await cho(it ? 200 : h ? 650 : 900); if (p !== phien) return;
        await cau(ok, j => { hinh && hinh.buoc(j); const e = $(`#rap-cau [data-n="${n + goc[j]}"]`); e && e.classList.add('da'); }, .95, hat);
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

/* ---------- bản đồ cho thấy gì ---------- */
const tam = (id, tieu, dan, hinh, chuThich) => `<div class="ph" id="${id}"><div class="rong"><h2>${tieu}</h2><p class="dan">${dan}</p></div>${hinh}${chuThich ? `<div class="rong"><p class="chu-thich">${chuThich}</p></div>` : ''}</div>`;
const pt = (a, b) => so(Math.round(100 * a / b)) + '%';
if (PH) {
  const G = PH.giaDinh, P = PH.phuSong, Y = PH.lay.Viet74K, K = PH.khoangTrong, tt = PH.chuaRaDoi.theoThanh;
  const GHEP = new Set('cấp cao,cấp cứu,cấp kỳ,cập cách,cập kỳ,lập luận,chấp chính,chấp chưởng,chấp chiếm,chấp chiếu,chấp chứa,hấp hơi,chập chồng,lập lại,tập tành,thấp thua'.split(',')); // từ ghép lẫn trong danh sách đếm máy
  const onW = s => AM.on[s[1]].w, vanCuoi = s => AM.rimes[s[2]].w;
  const TRONG = [['Cả bảng', null], ['r mà tròn môi', s => onW(s) === 'r' && !!AM.rimes[s[2]].g, `Ta có hoa, loan, khoe, tuy, nhưng trên ${so(K.r_oa.o)} chỗ kiểu <b>roa, roan, roe</b> thì ${K.r_oa.song ? so(K.r_oa.song) : 'không'} có tiếng nào đang dùng. Vài từ mượn như (cu) roa, ruy (băng) có trong danh sách, nhưng hiếm.`],
    ['kh mang dấu ngã', s => onW(s) === 'kh' && s[3] === 3, `Âm <b>kh</b> gần như chỉ đi với giọng cao. Mang dấu ngã thì chỉ có ${PH.khNga.map(x => `<b>${thoat(x)}</b>`).join(' và ')} là đang dùng. Người ta xem đây là dấu vết của thời thanh điệu mới hình thành.`],
    ['môi khép hai lần', s => ['b', 'm', 'ph', 'v'].includes(onW(s)) && /[mp]$/.test(vanCuoi(s)), `Mở đầu bằng môi (b, m, ph, v) rồi lại khép bằng môi (m, p) thì miệng hơi ngại: ${so(K.moi_moi.song)} tiếng đang dùng trên ${so(K.moi_moi.o)} chỗ, như ${K.moi_moi.vd.slice(0, 4).map(thoat).join(', ')}.`]];
  const don = PH.coDon.map(x => tim(x[0])).filter(i => i >= 0 && !kin.has(i)).slice(0, 12);
  const duNha = G.duSau.map(w => tim(w)).filter(i => i >= 0 && [0, 1, 2, 3, 4, 5].every(t => !kin.has(theoKhoa.get(khoa(S[i][1], S[i][2], t)))));
  $('#ban-do').innerHTML =
    tam('ph-bang', 'Khoảng một nửa tấm bảng còn trống', `Trải bầu trời ra thành một tấm bảng: mỗi cột là một vần, mỗi hàng là một âm đầu, sáu tầng là sáu thanh. Ô sáng là tiếng đang dùng, ô mờ là tiếng hiếm gặp, ô tối là tiếng chưa ra đời.`,
      `<canvas class="hinh" id="v-bang" aria-label="Bảng ghép âm đầu, vần và thanh"></canvas><div class="rong"><p class="doc-o" id="o-bang" aria-live="polite">Rê tay lên bảng để xem từng tiếng, bấm để nghe.</p><div class="hang" id="nut-trong">${TRONG.map((x, k) => `<button type="button" data-k="${k}" aria-pressed="${!k}">${x[0]}</button>`).join('')}</div></div>`,
      `Tầng thanh ngã vắng nhất: chỉ ${so(tt[3][2])} tiếng đang dùng, còn tầng thanh ngang có ${so(tt[0][2])}. Tỉ lệ trống dao động từ ${so(100 * PH.chuaRaDoi.tiLe)}% đến ${so(100 * PH.chuaRaDoi.chiTuDienVaKieu)}% tuỳ ta tin những danh sách nào.`) +
    tam('ph-nua', `${so(P.tabidots['50'])} tiếng này gánh nửa lời ta nói`, `Đếm trong một kho báo chí và phụ đề phim, cứ hai tiếng thì một tiếng nằm trong đám dưới đây. Càng hay gặp, chữ càng to. Bấm vào để nghe.`,
      `<div class="rong"><div class="hinh" id="v-nua">${P.dungDau.map((w, k) => { const i = tim(w); return i < 0 || kin.has(i) ? '' : tu(i).replace('style="', `style="font-size:calc(var(--co,1)*${(20 + 92 * Math.pow(1 / (1 + k * .16), .72)).toFixed(0)}px + var(--cong,0px));`); }).join(' ')}</div></div>`,
      `Để gặp 90% số lượt cần ${so(P.tabidots['90'])} tiếng, 99% thì ${so(P.tabidots['99'])}. Đếm lại bằng một bảng tần suất khác, một nửa là ${so(P.wordfreq['50'])} tiếng. Ngôn ngữ nào cũng vậy: ít tiếng gánh phần lớn lời nói.`) +
    tam('ph-nha', `${so(G.duSau.length)} gia đình đủ mặt sáu thanh`, `Giữ nguyên âm đầu và vần, chỉ đổi thanh, ta được một nhà sáu anh em. Có ${so(G.tong)} nhà như thế, nhưng rất ít nhà mà cả sáu tiếng đều đang được dùng. Chọn một nhà rồi nghe cả sáu.`,
      `<div class="rong"><div class="hinh" id="v-nha"></div><div class="hang nut"><button type="button" class="chinh" id="nha-nghe">Nghe cả nhà</button></div><div class="ds-nha">${duNha.map(i => `<button type="button" class="tu" data-nha="${i}">${thoat(chu(i))}</button>`).join('')}</div>
      <h3 class="tieu-nho">Còn “tên” thì không có anh em</h3><p>Tền, tển, tễn, tến, tện đều không có trong danh sách nào. Đây là vài tiếng một mình như vậy, bấm để nghe năm chỗ trống bên cạnh.</p><div class="ds-nha">${don.map(i => `<button type="button" class="tu" data-nha="${i}">${thoat(chu(i))}</button>`).join('')}</div></div>`,
      `Có ${so(Object.values(G.thieuMot).reduce((a, b) => a + b))} nhà chỉ thiếu đúng một thanh, trong đó ${so(G.thieuMot['ngã'])} nhà thiếu thanh ngã.${duNha.length < G.duSau.length ? ` Có ${so(G.duSau.length - duNha.length)} nhà lẫn tiếng tục nên không bày ra đây.` : ''}`) +
    tam('ph-ap', 'Vần “âp” cứ chập chờn', `Vần “âp” rất hay mở đầu từ láy. Đọc liền một hơi, bạn thử xem có thấy chúng cùng tả một kiểu: lúc có lúc không, lúc lên lúc xuống.`,
      `<div class="hinh" id="v-ap">${Y.viDuAp.filter(x => !GHEP.has(x) && !x.split(' ').some(t => tim(t) < 0 || kin.has(tim(t)))).slice(0, 84).map((x, k) => `<button type="button" class="tu" data-ap="${thoat(x)}" style="--k:${k * 37 % 23};--m:${MAU[thanh(tim(x.split(' ')[1]))]}">${thoat(x)}</button>`).join('')}</div>`,
      `So với từ ghép thường, vần này đứng đầu từ láy nhiều gấp ${so(Y.van[0].lan, 1)} lần. Phép đếm chỉ nói được đến đó, còn cái nghĩa “chập chờn” là do người nghe nhận ra. Hai tiếng của từ láy cũng hay cùng một bậc giọng, cao đi với cao, thấp đi với thấp: ${pt(Y.cungBac, 1)}, so với ${pt(Y.cungBacKhacPhuAm, 1)} ở các cặp khác âm đầu.`);
  // bảng ghép
  const c = $('#v-bang'), hOn = AM.on.length, rOn = AM.rimes.length;
  let b = null, chonLoc = 0, tro = -1;
  const veBang = W => {
    const doc = W < 700, cot = doc ? hOn * 6 : rOn, hg = doc ? rOn : hOn * 6, ke = doc ? 5 : 9, w = (W - (doc ? ke * 5 : 0)) / cot, h = doc ? 5.2 : Math.max(3.6, Math.min(5, W / 330)), H = hg * h + (doc ? 0 : ke * 5), g = but(c, W, H);
    b = { doc, w, h, ke, o: s => { const k = s[3] * hOn + s[1]; return doc ? [k * w + s[3] * ke, s[2] * h] : [s[2] * w, k * h + s[3] * ke]; } };
    const f = TRONG[chonLoc][1];
    for (const s of S) { const [x, y] = b.o(s), ngoai = f && !f(s); g.globalAlpha = ngoai ? (s[5] ? .13 : .04) : s[5] === 2 ? 1 : s[5] ? .42 : f ? .3 : .11; g.fillStyle = MAU[s[3]]; g.fillRect(x, y, Math.max(1, w - (doc ? .4 : .9)), Math.max(1, h - .8)); }
    if (tro >= 0) { const [x, y] = b.o(S[tro]); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x - 2, y - 2, w + 3, h + 3); }
  };
  const lamLai = tamVe(c, veBang);
  const timO = e => {
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, tang = (v, d) => { const cao = hOn * d, t = Math.min(5, Math.max(0, Math.floor(v / (cao + b.ke)))); return [t, Math.min(hOn - 1, Math.max(0, Math.floor((v - t * (cao + b.ke)) / d)))]; };
    const [t, o] = b.doc ? tang(x, b.w) : tang(y, b.h), v = Math.floor(b.doc ? y / b.h : x / b.w); return theoKhoa.get(khoa(o, v, t)) ?? -1;
  };
  const xemO = i => { if (i === tro || i < 0) return; tro = i; lamLai(); $('#o-bang').innerHTML = `<b class="to-o" style="--m:${MAU[thanh(i)]}">${thoat(chu(i))}</b> ${coi(i)}`; };
  c.onpointermove = e => xemO(timO(e)); c.onclick = e => { const i = timO(e); xemO(i); if (i >= 0) { im(); noi(i); } };
  $('#nut-trong').onclick = e => { const k = e.target.dataset.k; if (k === undefined) return; chonLoc = +k; tro = -1; lamLai(); $$('#nut-trong button').forEach((x, j) => x.setAttribute('aria-pressed', j === chonLoc)); $('#o-bang').innerHTML = TRONG[chonLoc][2] || 'Rê tay lên bảng để xem từng tiếng, bấm để nghe.'; };
  // một nhà sáu anh em
  let nha = [];
  const veNhaSau = i => { nha = [0, 1, 2, 3, 4, 5].map(t => theoKhoa.get(khoa(S[i][1], S[i][2], t))).filter(j => j !== undefined);
    $('#v-nha').innerHTML = nha.map(j => `<button type="button" data-i="${j}"${loai(j) === 2 ? '' : ' class="vang"'} style="--m:${MAU[thanh(j)]}"><svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="${net(j)}"/></svg><b>${thoat(chu(j))}</b><span>${THANH[thanh(j)]}</span></button>`).join('');
    $$('.ds-nha button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.nha === i)); };
  const ngheNha = () => { im(); const n = nha; cau(n, k => $$('#v-nha button').forEach((x, j) => x.classList.toggle('dang', j === k)), .8).then(() => n === nha && $$('#v-nha button').forEach(x => x.classList.remove('dang'))); };
  if (duNha.length) veNhaSau(duNha.find(i => chu(i) === 'la') ?? duNha[0]);
  $$('.ds-nha').forEach(d => { d.onclick = e => { if (e.target.dataset.nha) { veNhaSau(+e.target.dataset.nha); ngheNha(); const y = $('#v-nha').getBoundingClientRect(); if (y.top < 0) scrollBy({ top: y.top - 80 }); } }; }); $('#nha-nghe').onclick = ngheNha;
  $('#v-ap').onclick = e => { if (e.target.dataset.ap) { im(); cau(e.target.dataset.ap.split(' ').map(tim)); } };
  // dưới tấm dệt
  if (KIEU) {
    const LB = PH.lucBat, V = PH.kieuVon, vt = LB.tracTheoViTri, cotVe = a => a.map((p, k) => `<li class="${k % 2 ? 'khoa-l' : ''}"><i style="height:${(100 * p).toFixed(1)}%"></i><span>${so(100 * p)}%</span><b>${k + 1}</b></li>`).join('');
    $('#kieu-sau').innerHTML =
      tam('ph-luat', 'Chỗ nào chặt, chỗ nào lơi', `Phần đỏ là tỉ lệ tiếng trắc (hỏi, ngã, sắc, nặng) ở từng chỗ trong câu, đếm trên cả ${so(KIEU.lines.length)} câu. Tiếng thứ hai, tư, sáu, tám gần như bị khoá cứng: bằng, trắc, bằng, bằng. Những chỗ còn lại thì thả tự do, bằng trắc ngang ngửa.`,
        `<div class="rong"><div class="hinh cot-luat"><ol style="--n:6" aria-label="Câu sáu">${cotVe(vt[6])}</ol><ol style="--n:8" aria-label="Câu tám">${cotVe(vt[8])}</ol></div><h3 class="tieu-nho">${so(LB.phaLuat.length)} câu bước ra khỏi khuôn</h3><p>Tất cả đều là câu sáu, và đều ngắt làm đôi, ba tiếng rồi ba tiếng. Bấm để nghe.</p><ul id="ds-pha">${LB.phaLuat.map(([n, t]) => `<li><button type="button" class="tu" data-cau="${n}">${thoat(t)}</button> <span class="nho">câu ${so(n)}</span></li>`).join('')}</ul></div>`, '') +
      tam('ph-vang', 'Những tiếng Kiều không nói', `Bản Kiều dùng ở đây dài ${so(V.luot)} tiếng mà không có lấy một lần <b>nếu</b>, <b>bị</b>, <b>hiểu</b> hay <b>đúng</b>. Đây là những tiếng hôm nay ta dùng luôn miệng mà không gặp trong truyện.`,
        `<div class="rong"><div class="hinh" id="v-vang">${V.nayHayDungMaKieuKhongCo.map(w => { const i = tim(w); return i < 0 || kin.has(i) ? '' : tu(i); }).join(' ')}</div></div>`, `Cả truyện dùng ${so(V.khacNhau)} tiếng khác nhau, ${so(V.motLan)} tiếng trong đó chỉ xuất hiện đúng một lần. Gặp nhiều nhất là ${V.hayGap.slice(0, 5).map(x => `“${thoat(x[0])}” (${so(x[1])} lần)`).join(', ')}. Bản Kiều khác có thể khác.`);
    $('#ds-pha').onclick = e => { const n = e.target.dataset.cau; if (n) { im(); cau(KIEU.idx[n - 1].filter(i => i >= 0)); } };
  }
} else $('#ban-do').hidden = true;

/* ---------- cách làm ---------- */
$('#cach').innerHTML = [
  ['Ghép ra bầu trời', `Chúng tôi viết lại luật ghép âm của tiếng Việt thành chương trình rồi cho ghép hết. Mỗi ngôi sao là một âm: “lý” và “lí” là một, còn tr với ch, s với x, r với d với gi vẫn tách riêng theo chính tả. Trên trời, sáu nhánh là sáu thanh. Đi từ tâm ra rìa là đi qua các vần, đi ngang nhánh là đi qua các âm đầu.`],
  ['Thế nào là chưa ra đời', `Là không có trong danh sách nào chúng tôi tra. Không có nghĩa là chưa ai từng nói. Có thể ở đâu đó một vùng quê vẫn gọi, một đứa bé vẫn bập bẹ tiếng ấy. Đổi danh sách thì con số cũng đổi, nên xin chỉ nói là khoảng một nửa.`],
  ['Giọng đọc', `Không có bản thu nào. Mỗi tiếng được tính ra từ đầu ngay trong trình duyệt: dây thanh rung, luồng hơi đi qua khoang miệng, cao độ uốn theo thanh. Giọng theo chuẩn Bắc, sáu thanh. Nghe còn ra máy, mong bạn rộng lượng.`],
  ['Bản Kiều', `Ghép từ hai bản số hoá trên mạng, sửa một số lỗi in. Hai bản nhiều khả năng chung một gốc nên đối chiếu chéo không mạnh, và câu 308 đến 400 chỉ có ở một bản. Nếu bạn thuộc một bản khác, vài chữ sẽ khác.`],
  ['Nguồn', `Danh sách từ của Hồ Ngọc Đức (qua duyet/vietnamese-wordlist), vietnameselanguage/syllable, hunspell-vi, tần suất tabidots/vn-freqs (Leipzig Corpora và OpenSubtitles 2016) và wordfreq. Văn bản Kiều từ 1ec5/hunspell-vi và duyet/truyenkieu-word2vec. Mọi con số trên trang do các chương trình trong thư mục nghien-cuu đếm ra và chạy lại được.`],
  ['Riêng tư', `Tên bạn gõ và những từ bạn đặt nghĩa chỉ nằm trong trình duyệt này.`]
].map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('');

/* ---------- trên màn hình đang có gì ---------- */
var trenMan = new Set();
const mat = new IntersectionObserver(es => {
  for (const e of es) e.isIntersecting ? trenMan.add(e.target.id) : trenMan.delete(e.target.id);
  const khoaTrang = document.body.classList.contains('khoa'); if (khoaTrang) return;
  T.dung(!(trenMan.has('mo') || trenMan.has('chua-ra-doi')));
}, { rootMargin: '0px' });
$$('main>section').forEach(s => mat.observe(s));
const giua = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && !document.body.classList.contains('khoa')) {
  const id = e.target.id; if (id === canh) continue; canh = id;
  if (id === 'chua-ra-doi') { bang.hidden = true; T.xoa(); tamTrai(); T.bay(moi, { ms: it ? 0 : 1600 }); T.chom([moi], { khung: false, mo: .35 }); }
  tranh();
  if (id === 'mo') { tamTrai(); if (ten && !$('#kq').hidden) T.chom(ten.ds.map(x => x[0])); else { T.xoa(); T.veNha(); } }
} }, { rootMargin: '-49% 0px -49% 0px' });
$$('main>section').forEach(s => giua.observe(s));
datMoi(boc(), false);
window.TRANG = { troi, S, MAU, THANH, SO, so, thoat, tu, tamVe, but, theoKhoa, khoa, phoBien, thanh, loai, hang, chu, kin, noi, im, cau, $, $$ };
}
