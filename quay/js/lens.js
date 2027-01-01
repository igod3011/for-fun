/* Lens, framing and the order of a shooting day. No drawing here. Units: metres, degrees, full-frame-equivalent millimetres. */
(function (root) {
  const Q = root.Quay = root.Quay || {}, R = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* Typical phone lenses by equivalent focal length; real phones differ a little. */
  const ONG = [{ mm: 13, ten: 'Siêu rộng 0,5x' }, { mm: 24, ten: 'Thường 1x' }, { mm: 48, ten: 'Gần hơn 2x' }, { mm: 77, ten: 'Tele 3x' }, { mm: 120, ten: 'Tele 5x' }];
  const KHUNG = { doc: 9 / 16, ngang: 16 / 9, vuong: 1 };
  /* Equivalent focal length is defined on the 43.27 mm diagonal; video uses a 16:9 crop of the sensor's width, so the long side sees 36 mm. */
  function goc(mm, khung) { const dai = 2 * Math.atan(18 / mm), ngan = 2 * Math.atan(18 * 9 / 16 / mm); return khung === 'doc' ? { v: dai / R, h: ngan / R } : khung === 'vuong' ? { v: ngan / R, h: ngan / R } : { v: ngan / R, h: dai / R }; }
  /* how much of a subject's height fits at a distance, and back */
  const thay = (mm, khung, d) => { const g = goc(mm, khung); return { cao: 2 * d * Math.tan(g.v * R / 2), rong: 2 * d * Math.tan(g.h * R / 2) }; };
  const xa = (mm, khung, cao) => cao / (2 * Math.tan(goc(mm, khung).v * R / 2));
  /* shot sizes: the span of a standing person (share of height from the floor) that fills the frame */
  const CO = [{ id: 'dac', ten: 'Đặc tả mặt', tu: .79, den: 1.02 }, { id: 'can', ten: 'Cận', tu: .69, den: 1.07 }, { id: 'nguc', ten: 'Ngang ngực', tu: .6, den: 1.1 }, { id: 'hong', ten: 'Ngang hông', tu: .48, den: 1.12 }, { id: 'goi', ten: 'Ngang gối', tu: .25, den: 1.14 }, { id: 'toan', ten: 'Toàn thân', tu: -.05, den: 1.15 }, { id: 'rong', ten: 'Toàn cảnh', tu: -.55, den: 1.75 }];
  const GOC = [{ id: 'mat', ten: 'Ngang mắt', doc: 0 }, { id: 'cao', ten: 'Từ trên xuống', doc: 28 }, { id: 'thap', ten: 'Từ dưới lên', doc: -22 }, { id: 'dinh', ten: 'Thẳng từ trên', doc: 84 }];
  /* a seated person is the same head and chest, lower: shift the span down */
  function diem(ng, co) { const c = CO.find(x => x.id === co) || CO[2], H = ng.cao || 1.65, ha = ng.dang === 'ngoi' ? .27 * H : 0, a = c.tu * H - (c.tu > .4 ? ha : 0), b = c.den * H - ha; return { a, b, giua: (a + b) / 2, cao: b - a }; }
  /* where the camera goes: around the person by `huong` (0 = in front), up by the angle, as far as the lens needs */
  function dat(ng, o) { const P = diem(ng, o.co), g = (GOC.find(x => x.id === o.goc) || GOC[0]).doc * R, mm = o.mm || 24; let d = xa(mm, o.khung || 'doc', P.cao); const a = ((ng.quay || 0) + (o.huong || 0)) * R, t = { x: ng.x, y: P.giua, z: ng.z }; const h = Math.cos(g) * d, cam = { x: ng.x + Math.sin(a) * h, y: Math.max(.08, P.giua + Math.sin(g) * d), z: ng.z + Math.cos(a) * h }; return { cam, nhin: t, mm, xa: d }; }
  /* project a point to the frame: u, v in 0..1 from the top left, z = depth in front of the camera (<=0 is behind) */
  function chieu(s, p, khung) { const f = { x: s.nhin.x - s.cam.x, y: s.nhin.y - s.cam.y, z: s.nhin.z - s.cam.z }, L = Math.hypot(f.x, f.y, f.z) || 1; f.x /= L; f.y /= L; f.z /= L; let r = { x: -f.z, z: f.x }, rl = Math.hypot(r.x, r.z); if (rl < 1e-6) r = { x: 1, z: 0 }, rl = 1; r.x /= rl; r.z /= rl; const u = { x: -r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y }, q = { x: p.x - s.cam.x, y: p.y - s.cam.y, z: p.z - s.cam.z }, z = q.x * f.x + q.y * f.y + q.z * f.z, g = goc(s.mm, khung); if (z <= 1e-6) return { u: NaN, v: NaN, z }; return { u: .5 + (q.x * r.x + q.z * r.z) / z / Math.tan(g.h * R / 2) / 2, v: .5 - (q.x * u.x + q.y * u.y + q.z * u.z) / z / Math.tan(g.v * R / 2) / 2, z }; }
  /* honest remarks about one shot, most important first */
  function xet(s, nguoi, khung, phong) {
    const L = [], W = phong || { rong: 4, sau: 4 }; const ng = nguoi.filter(n => { const p = chieu(s, { x: n.x, y: dauY(n), z: n.z }, khung); return p.z > 0 && p.u > 0 && p.u < 1 && p.v > -.1 && p.v < 1; });
    if (nguoi.length && !ng.length) L.push({ id: 'trong', nang: 3, loi: 'Không có ai trong khung.' });
    for (const n of ng) { const p = chieu(s, { x: n.x, y: dauY(n) + .1, z: n.z }, khung), q = chieu(s, { x: n.x, y: dauY(n), z: n.z }, khung); if (p.v < 0 && s.xa > .7) L.push({ id: 'dau', nang: 2, loi: 'Đỉnh đầu ' + (n.ten || 'nhân vật') + ' bị cắt.' }); if (khung === 'doc' && q.v > .68) L.push({ id: 'chu', nang: 2, loi: 'Mặt ' + (n.ten || 'nhân vật') + ' nằm ở vùng phụ đề và nút bấm.' }); const d = Math.hypot(n.x - s.cam.x, dauY(n) - s.cam.y, n.z - s.cam.z); if (s.mm <= 15 && d < .8) L.push({ id: 'meo', nang: 2, loi: 'Ống siêu rộng ở gần dưới 80 cm làm mặt bị méo.' }); if (d < .2) L.push({ id: 'net', nang: 3, loi: 'Quá gần, điện thoại khó bắt nét.' }); }
    if (Math.abs(s.cam.x) > W.rong / 2 || Math.abs(s.cam.z) > W.sau / 2) L.push({ id: 'tuong', nang: 3, loi: 'Máy nằm ngoài phòng, cần ống rộng hơn hoặc cỡ cảnh hẹp hơn.' });
    if (s.cam.y > 2.3) L.push({ id: 'cao', nang: 1, loi: 'Máy cao ' + s.cam.y.toFixed(1).replace('.', ',') + ' m, cần giá treo hoặc đứng ghế.' });
    return L.sort((a, b) => b.nang - a.nang);
  }
  const dauY = n => (n.cao || 1.65) * (n.dang === 'ngoi' ? .67 : .94);
  /* 180-degree rule between two neighbouring shots of the same two people */
  function truc(a, b, p, q) { const s = c => (q.x - p.x) * (c.z - p.z) - (q.z - p.z) * (c.x - p.x), x = s(a.cam), y = s(b.cam); return Math.abs(x) > .05 && Math.abs(y) > .05 && x * y < 0; }
  /* what changing from one shot to the next costs, in minutes (studio rule of thumb, shown to people as an estimate) */
  function doi(a, b) { let t = 0; if (a.noi !== b.noi) t += 15; const d = Math.hypot(a.cam.x - b.cam.x, a.cam.y - b.cam.y, a.cam.z - b.cam.z); if (d > .25 || a.noi !== b.noi) t += 3; if (a.mm !== b.mm) t += .5; if ((a.ao || '') !== (b.ao || '')) t += 8; const x = new Set((a.do || []).concat(b.do || [])); for (const k of x) if (!(a.do || []).includes(k) || !(b.do || []).includes(k)) t += .5; return t; }
  const tong = L => L.reduce((s, x, i) => s + (i ? doi(L[i - 1], x) : 0), 0);
  /* order for the shooting day: exact up to 11 shots, then best insertion with 2-opt/or-opt */
  function thutu(L) { const n = L.length; if (n < 3) return L.map((_, i) => i); const D = L.map(a => L.map(b => doi(a, b)));
    if (n <= 11) { const N = 1 << n, c = new Float64Array(N * n).fill(Infinity), pr = new Int8Array(N * n).fill(-1); for (let i = 0; i < n; i++) c[(1 << i) * n + i] = 0; for (let m = 1; m < N; m++) for (let i = 0; i < n; i++) { const v = c[m * n + i]; if (v === Infinity) continue; for (let j = 0; j < n; j++) if (!(m >> j & 1)) { const k = (m | 1 << j) * n + j, w = v + D[i][j]; if (w < c[k] - 1e-9) c[k] = w, pr[k] = i; } } let e = 0, m = N - 1; for (let i = 1; i < n; i++) if (c[m * n + i] < c[m * n + e] - 1e-9) e = i; const o = []; while (e >= 0) { o.unshift(e); const p = pr[m * n + e]; m ^= 1 << e; e = p; } return o; }
    const cost = o => { let s = 0; for (let i = 1; i < o.length; i++) s += D[o[i - 1]][o[i]]; return s; }; let best = L.map((_, i) => i), bc = cost(best);
    for (let st = 0; st < Math.min(n, 12); st++) { const left = new Set(L.map((_, i) => i)), o = [st]; left.delete(st); while (left.size) { let b = -1, v = Infinity; for (const j of left) if (D[o[o.length - 1]][j] < v) v = D[o[o.length - 1]][b = j]; o.push(b); left.delete(b); } let c = cost(o), go = true; while (go) { go = false; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { const seg = o.slice(i, j + 1), rest = o.slice(0, i).concat(o.slice(j + 1)); const t = o.slice(0, i).concat(seg.slice().reverse(), o.slice(j + 1)), tc = cost(t); if (tc < c - 1e-9) { o.splice(0, n, ...t); c = tc; go = true; continue; } if (seg.length <= 3) for (let k = 0; k <= rest.length; k++) { const q = rest.slice(0, k).concat(seg, rest.slice(k)), qc = cost(q); if (qc < c - 1e-9) { o.splice(0, n, ...q); c = qc; go = true; break; } } } } if (c < bc - 1e-9) best = o.slice(), bc = c; }
    return best; }
  const giay = loi => { const n = String(loi || '').trim().split(/\s+/).filter(Boolean).length; return n ? Math.max(1.5, Math.round(n / 3.6 * 2) / 2) : 2; };
  Q.Lens = { ONG, KHUNG, CO, GOC, goc, thay, xa, diem, dat, chieu, xet, truc, doi, tong, thutu, giay, dauY, clamp }; if (typeof module !== 'undefined') module.exports = Q;
})(typeof window !== 'undefined' ? window : globalThis);
