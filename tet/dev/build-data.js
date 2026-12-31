// node dev/build-data.js : research/tet.json -> js/data.js
const fs = require('fs'), path = require('path'), D = JSON.parse(fs.readFileSync(path.join(__dirname, '../research/tet.json'), 'utf8')), T = require('../js/base.js');
const src = x => [].concat(x && x.url || []).filter(u => /^https:\/\//.test(u)).slice(0, 2).map(u => [new URL(u).hostname.replace(/^www\./, ''), u]);
const row = x => ({ ten: x.ten, dap: x.giaTri, ghi: x.ghiChu && !/chưa mở được|URL|suy ra/.test(x.ghiChu) ? x.ghiChu : '', uoc: x.tinCay === 'estimate' || !!x.mau2026, tuc: x.tinCay === 'custom', nguon: src(x) }), known = x => x.giaTri && !/^chưa tra được/i.test(x.giaTri);
const list = a => a.filter(known).map(row);
const viec = D.viec.map(v => { if (v.canh && !T.CANH[v.canh]) throw Error(v.canh); return { id: v.id, ten: v.ten, ngay: v.offset, phut: v.phut, meo: v.meo, canh: v.canh || null }; });
const mon = Object.fromEntries(D.an.mon.map(m => [m.id, { ten: m.ten, mien: m.mien, nl: m.nguyenLieu.map(n => [n.ten, n.luong, n.donVi]), nau: m.phutNau, cb: m.phutChuanBi, truoc: m.lamTruocNgay, lam: m.lamTruoc, meo: m.meo || '' }]));
const menu = D.an.menu.map(m => ({ mien: m.mien, mon: m.nguoi6.filter(x => x.mon).map(x => x.mon), them: m.nguoi10.them.filter(x => x.mon).map(x => x.mon), san: m.nguoi6.filter(x => !x.mon).map(x => [x.ten, x.mua]) }));
const gia = Object.fromEntries(['hoaCay', 'anUong', 'quaDichVu', 'diLai'].map(k => [k, D.gia[k].filter(x => x.min || x.max).map(x => ({ id: x.id, ten: x.ten, min: x.min || x.max, max: x.max || x.min, dv: x.donVi, ky: x.ky || '', nguon: src(x) }))]));
const out = {
  viec, mon, menu, gia, lixi: D.gia.lixi.filter(x => x.min).map(x => ({ id: x.id, ten: x.ten, min: x.min, max: x.max })), doiTien: list(D.gia.doiTien),
  banhchung: { nl: D.an.banhchung.nguyenLieu.map(n => [n.ten, n.luong, n.luongDen, n.donVi]), buoc: D.an.banhchung.buoc.map(b => [b.ten, b.gio, b.ghiChu || '']), noi: D.an.banhchung.noi, nguon: src(D.an.banhchung) }, anToan: list(D.an.anToan),
  ngay: { nghi: list(D.ngay.nghi), ve: list(D.ngay.ve), choHoa: list(D.ngay.choHoa), phaoHoa: list(D.ngay.phaoHoa), rac: list(D.ngay.racSieuThi), troi: list(D.ngay.thoiTiet) },
  tuc: { ongtao: list(D.tuc.ongtao), tatnien: list(D.tuc.tatnien), giaothua: list(D.tuc.giaothua), nguqua: list(D.tuc.nguqua), xongdat: list([].concat(D.tuc.xongdat.chung, D.tuc.xongdat.hop, D.tuc.xongdat.tranh, D.tuc.xongdat.giachu)), xuathanh: list(D.tuc.xuathanh), kiengky: D.tuc.kiengky.map(k => [k.ten, k.giaTri, k.vung]), hoavang: list(D.tuc.hoavang), khaixuan: list(D.tuc.khaixuan), vankhan: D.tuc.vankhan.map(v => ({ ten: v.ten, nguon: src(v) })).filter(v => v.nguon.length) },
  chuc: D.loichuc.map(l => [l.nhom, l.cau]), dap: D.traloi.map(t => [t.hoi, t.dap])
};
const js = JSON.stringify(out, null, 1).replace(/chưa tra được/g, 'chưa có thông tin'); fs.writeFileSync(path.join(__dirname, '../js/data.js'), '/* Built by dev/build-data.js from research/tet.json, surveyed on 1/1/2027. */\n(function (root) { const T = root.Tet = root.Tet || {}; T.DATA = ' + js + ";\n if (typeof module !== 'undefined') module.exports = T.DATA; })(typeof window !== 'undefined' ? window : globalThis);\n");
console.log(viec.length, Object.keys(mon).length, out.chuc.length, [...new Set(out.chuc.map(c => c[0]))].join(', '), Object.keys(T.CANH).filter(c => !viec.some(v => v.canh === c)), js.length);
