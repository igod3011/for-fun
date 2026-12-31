// node dev/build-data.js : research/*.json + the hand-written plan below -> js/data.js
const fs = require('fs'), path = require('path'), R = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../research', f), 'utf8'));
const V = R('visa-disney.json'), G = R('gia-diem.json');
const src = x => (x && x.nguon || []).filter(n => /^https:/.test(n.url || '')).slice(0, 2).map(n => [n.ten || new URL(n.url).hostname, n.url]);
const by = (a, id) => a.find(x => x.id === id), v = id => by(V.visa, id), d = id => by(V.disney, id), P = id => by(G.diem, id), F = id => by(G.an, id);
// geo id : [research id, minutes to stay, HKD by level [tk, vua, tot], arrival line of the traveller, our own short pitch]
const say = t => t ? t.split(/(?<=[.!?])\s+/).filter(x => !/[Tt]ọa độ|đối chiếu nguồn|đối chiếu thực đơn|cần kiểm tra lại|22\.\d{3}/.test(x)).join(' ').trim() || null : null, open = t => t && !/chưa kiểm tra|không tìm thấy/i.test(t) ? t : null;
const places = {
  hkg: [null, 45, 0, 'Hạ cánh rồi! Hồng Kông nhanh hơn nhà mình 1 tiếng nha.', 'Không phải điền tờ khai nhập cảnh nữa. Cầm sẵn hộ chiếu, bản in e-Visa, vé về và địa chỉ khách sạn, rồi mua thẻ Octopus ngay sảnh đến.'],
  tst: [null, 45, 0, 'Cất vali, thay dép, đi quẩy!', 'Khu ở hợp nhất cho lần đầu: đi bộ ra bến cảng, có xe A21 chạy thẳng sân bay.'],
  saotst: ['avenueofstars', 75, 0, 'Hây da! Lý Tiểu Long chụp cùng em một kiểu.'],
  bentst: ['starferry', 10, 0, 'Xếp hàng lên phà, đứng bên phải cho đẹp hình.'],
  bencentral: [null, 10, 0, 'Cập bến! Tóc hơi rối nhưng mà vui.', 'Bến phía đảo Hồng Kông. Từ đây ra phà đi Lamma, Cheung Chau hoặc đi bộ vào Central.'],
  temple: ['temple', 100, 0, 'Thầy bói phán: hôm nay có số ăn khuya.'],
  disney: ['disneyland', 675, [669, 759, 939], 'Lớn đầu rồi mà vẫn chạy ù vào cổng như trẻ con!'],
  tungchung: [null, 15, 0, 'Chuẩn bị lên cáp treo. Ai sợ độ cao giơ tay... em.', 'Ga cuối tuyến, chỗ lên cáp treo Ngong Ping và xe buýt đi Tai O.'],
  phat: ['bigbuddha', 130, 0, '268 bậc thang. Bữa dim sum sáng nay có vẻ là sai lầm.'],
  taio: ['taio', 120, [0, 50, 50], 'Mùi mắm tôm! Tự nhiên thấy nhớ nhà.'],
  mongkok: ['ladies', 190, 0, 'Trả nửa giá, quay lưng đi, đếm tới ba... chị ơi quay lại!'],
  central: [null, 45, 0, 'Trà sữa vợt tất trước, tham quan sau.', 'Ăn sáng kiểu Hồng Kông: trà sữa Lan Fong Yuen và bánh trứng Tai Cheong cách nhau vài bước chân.'],
  soho: ['escalator', 150, 0, 'Đứng yên mà vẫn lên dốc. Phát minh vĩ đại nhất loài người.', 'Thang cuốn ngoài trời Central Mid-Levels, rẽ vào nhà tù cũ Tai Kwun và khu thiết kế PMQ. Thang chạy chiều lên từ 10:30.'],
  sheungwan: [null, 60, 0, 'Phố thuốc bắc, hít một hơi khoẻ cả người.', 'Phố cổ, tiệm hải sản khô, quán cà phê nhỏ. Có xe điện ding ding chạy qua.'],
  causeway: [null, 75, 0, 'Đông thế này mà ai cũng đi thẳng được, phục.', 'Khu mua sắm dày đặc nhất đảo, xe điện chạy qua giữa phố.'],
  monster: ['monster', 35, 0, 'Suỵt, nói nhỏ thôi. Quái vật này có người ở đấy.'],
  gatram: [null, 25, 0, 'Dốc gì mà dốc dữ vậy trời.', 'Ga dưới của tàu leo núi. Cuối tuần hay xếp hàng dài, mua vé trước cho nhanh.'],
  peak: ['peak', 140, [0, 66, 66], 'Đẹp quá... mà gió bay mất cái mũ rồi!'],
  wts: ['wongtaisin', 60, 0, 'Lắc ra quẻ rồi: sếp duyệt tăng lương. Tin được không?'],
  chilin: ['chilin', 70, 0, 'Đi nhẹ nói khẽ cười duyên, đang đóng phim cổ trang.'],
  choihung: ['choihung', 40, 0, 'Bảy màu! Đứng im cho con mèo chụp cái.'],
  ssp: ['ssp', 90, 0, 'Bánh bao xá xíu ơi, anh tới đây.'],
  jordan: [null, 45, 0, 'Một tô mì hoành thánh chưa đủ dính răng.', 'Giữa Tsim Sha Tsui và Mong Kok, toàn quán ngon bình dân.'],
  westk: ['mplus', 150, [0, 190, 190], 'Nghệ thuật đương đại: em hiểu được khoảng 40%.'],
  kaitak: ['kaitak', 100, 0, 'Ngày xưa máy bay đáp giữa phố, phi công chắc tóc bạc sớm.'],
  lionrock: ['lionrock', 210, 0, 'Con sư tử đang ngủ. Em cũng muốn ngủ.'],
  stanley: ['stanley', 150, 0, 'Gió biển mát rượi, xe buýt vừa rồi lắc hơn tàu lượn.'],
  dragon: ['dragonsback', 180, 0, 'Đi trên lưng rồng mà thở như cá mắc cạn.'],
  sheko: ['sheko', 120, 0, 'Bãi biển! Ai bảo Hồng Kông chỉ có nhà cao tầng.'],
  lamma: ['lamma', 300, 0, 'Đảo không ô tô, chỉ có mèo và tào phớ.'],
  cheungchau: ['cheungchau', 300, 0, 'Ở đây người ta leo núi... bằng bánh bao.'],
  lioncity: null
};
delete places.lioncity;
const DIEM = {};
for (const [id, [rid, phut, gia, noi, cau]] of Object.entries(places)) { const p = rid ? P(rid) : null; if (rid && !p) throw Error('no ' + rid); DIEM[id] = { ten: p ? p.ten : null, phut, gia: Array.isArray(gia) ? gia : [gia, gia, gia], noi, cau: cau || p.vui, gio: p ? open(p.gio) : null, luc: p ? p.luc_dep : null, meo: p ? say(p.ghichu) : null, mtr: p ? p.mtr : null, trong: p ? p.trongnha !== 'ngoai' : false, nguon: src(p) }; }
DIEM.saotst.ten = 'Đại lộ Ngôi sao'; DIEM.phat.ten = 'Phật Lớn Ngong Ping'; DIEM.mongkok.ten = 'Chợ Mong Kok'; DIEM.mongkok.cau = 'Phố cá vàng, phố giày Fa Yuen rồi chợ Quý Bà: sân tập mặc cả, cứ trả nửa giá rồi làm mặt lạnh quay đi.'; DIEM.disney.ten = 'Disneyland'; DIEM.bentst.ten = 'Bến phà Star Ferry'; DIEM.dragon.ten = 'Đường mòn Lưng Rồng'; DIEM.peak.ten = 'Đỉnh Peak'; DIEM.soho.ten = 'Thang cuốn Soho và Tai Kwun'; DIEM.westk.ten = 'Bảo tàng M+'; DIEM.kaitak.ten = 'Kai Tak'; DIEM.chilin.ten = 'Ni viện Chi Lin, vườn Nan Lian'; DIEM.monster.ten = 'Toà nhà quái vật'; DIEM.lionrock.ten = 'Núi Sư Tử'; DIEM.ssp.ten = 'Sham Shui Po';
DIEM.disney.gio = 'Giờ tháng 4 và 5/2027 chưa công bố. Thường mở 10:00 đến 10:30, đóng 20:30 đến 21:00'; DIEM.disney.meo = d('gio_mo').ghichu; DIEM.peak.gia = [0, 66, 66];
// a food stop belongs to a place on the map
const near = { timhowan: 'ssp', onedimsum: 'mongkok', kams: 'causeway', yatlok: 'central', makmankee: 'jordan', adc: 'jordan', kamwah: 'mongkok', lanfongyuen: 'central', taicheong: 'central', bakehouse: 'tst', leekeungkee: 'tst', cheunghingkee: 'tst', hingkee: 'temple', oimansang: 'ssp', kungwo: 'ssp', kaukee: 'soho' };
const icon = { timhowan: 'banhbao', onedimsum: 'dimsum', kams: 'ngong', yatlok: 'ngong', makmankee: 'mi', adc: 'trung', kamwah: 'banhdua', lanfongyuen: 'trasua', taicheong: 'banhtrung', bakehouse: 'banhtrung', leekeungkee: 'tonong', cheunghingkee: 'banhbao', hingkee: 'niêu', oimansang: 'chao', kungwo: 'taopho', kaukee: 'mi' };
const AN = G.an.map(a => ({ id: a.id, ten: a.ten, mon: a.mon, o: near[a.id], ve: (icon[a.id] || 'mi').replace('niêu', 'nieu'), gia: a.hkd_nguoi, gio: open(a.gio) || 'Chưa tra được giờ mở', meo: a.meo, dc: a.diachi, ghi: [/^Chưa chắc/.test(a.con_mo || '') ? a.con_mo : '', say(a.ghichu) || ''].filter(Boolean).join(' '), nguon: src(a) }));
// one-way rides we have figures for: vehicle, minutes (our estimate where the survey found none), HKD weekday, HKD weekend
const CHANG = {
  'hanoi>hkg': ['maybay', 125, 0], 'hkg>hanoi': ['maybay', 135, 0], 'hkg>tst': ['bus', 60, 34.6], 'tst>hkg': ['bus', 60, 34.6], 'hkg>tst/tot': ['aex', 35, 105], 'tst>hkg/tot': ['aex', 35, 105],
  'tst>disney': ['mtr', 40, 22.2], 'disney>tst': ['mtr', 40, 22.2], 'tst>tungchung': ['mtr', 40, 18.7], 'tungchung>tst': ['mtr', 40, 18.7], 'tungchung>mongkok': ['mtr', 40, 18.7], 'tungchung>disney': ['mtr', 20, 15.9], 'tungchung>central': ['mtr', 35, 24.3],
  'tungchung>phat': ['captreo', 25, 205], 'phat>tungchung': ['captreo', 25, 205], 'tungchung>phat/tk': ['bus', 45, 20.4, 37], 'phat>tungchung/tk': ['bus', 45, 20.4, 37], 'phat>taio': ['bus', 20, 7.9, 19.2], 'taio>phat': ['bus', 20, 7.9, 19.2], 'taio>tungchung': ['bus', 50, 14, 23.3], 'tungchung>taio': ['bus', 50, 14, 23.3],
  'bentst>bencentral': ['pha', 10, 6, 8.3], 'bencentral>bentst': ['pha', 10, 6, 8.3], 'tst>bentst': ['dibo', 10, 0], 'bentst>tst': ['dibo', 10, 0], 'bencentral>central': ['dibo', 12, 0], 'central>bencentral': ['dibo', 12, 0], 'central>soho': ['thangcuon', 10, 0], 'soho>central': ['dibo', 10, 0], 'soho>sheungwan': ['dibo', 10, 0],
  'soho>causeway': ['dingding', 35, 3.3], 'central>causeway': ['dingding', 30, 3.3], 'soho>monster': ['dingding', 55, 3.3], 'central>monster': ['dingding', 50, 3.3], 'causeway>monster': ['dingding', 25, 3.3], 'sheungwan>causeway': ['dingding', 35, 3.3], 'sheungwan>monster': ['dingding', 60, 3.3],
  'gatram>peak': ['leonui', 10, 116], 'peak>gatram': ['leonui', 10, 0], 'gatram>peak/tk': ['bus', 40, 13], 'peak>gatram/tk': ['bus', 35, 13], 'central>gatram': ['dibo', 12, 0], 'gatram>central': ['dibo', 12, 0], 'gatram>bencentral': ['dibo', 20, 0], 'peak>bencentral': ['bus', 40, 13],
  'saotst>temple': ['mtr', 15, 5.9], 'tst>saotst': ['dibo', 10, 0], 'saotst>tst': ['dibo', 10, 0], 'temple>tst': ['mtr', 12, 5.9], 'mongkok>tst': ['mtr', 12, 5.9], 'tst>mongkok': ['mtr', 12, 5.9], 'mongkok>temple': ['dibo', 20, 0], 'jordan>temple': ['dibo', 6, 0], 'temple>jordan': ['dibo', 6, 0],
  'central>stanley': ['bus', 50, 11.7], 'stanley>central': ['bus', 50, 11.7], 'bencentral>lamma': ['phadao', 30, 24.9, 34.7], 'lamma>bencentral': ['phadao', 30, 24.9, 34.7], 'bencentral>cheungchau': ['phadao', 55, 16.7, 24.8], 'cheungchau>bencentral': ['phadao', 55, 16.7, 24.8], 'dragon>sheko': ['bus', 12, 9.4], 'tst>central': ['mtr', 10, 10.6], 'central>tst': ['mtr', 10, 10.6], 'tst>causeway': ['mtr', 18, 13.2], 'causeway>tst': ['mtr', 18, 13.2], 'wts>chilin': ['mtr', 12, 5.9], 'chilin>choihung': ['mtr', 10, 5.9]
};
// the plan. gio: when the day begins; tu: where it begins; ve: where it ends
const NGAY = [
  { ten: 'Bay sang, chào cảng', y: 'Đến chiều, cất vali, ngắm cảng lên đèn rồi ăn đêm', gio: '11:15', tu: 'hanoi', diem: ['hkg', 'tst', 'saotst', 'temple'], ve: 'tst', mua: 'Mưa thì đổi Đại lộ Ngôi sao thành bảo tàng M+ ở West Kowloon.' },
  { ten: 'Trọn ngày Disneyland', y: 'Đi thứ Năm hoặc thứ Sáu cho bớt đông, ở lại tới show đêm', gio: '09:00', tu: 'tst', diem: ['disney'], ve: 'tst', mua: 'Mưa nhẹ vẫn vui vì nhiều trò trong nhà. Mưa giông thì đổi vé sang ngày khác trước 0 giờ.' },
  { ten: 'Cáp treo, Phật Lớn, làng chài', y: 'Sáng lên núi, chiều xuống làng nổi, tối lạc ở Mong Kok', gio: '09:00', tu: 'tst', diem: ['tungchung', 'phat', 'taio', 'tungchung', 'mongkok'], ve: 'tst', mua: 'Gió to cáp treo dừng thì đi xe buýt 23. Mưa cả ngày thì đổi với ngày 4.' },
  { ten: 'Đảo Hồng Kông và đỉnh Peak', y: 'Phà, thang cuốn, xe điện, quái vật, rồi hoàng hôn trên đỉnh', gio: '09:00', tu: 'tst', diem: ['bentst', 'bencentral', 'central', 'soho', 'causeway', 'monster', 'gatram', 'peak', 'bencentral', 'bentst'], ve: 'tst', mua: 'Trời mù thì bỏ Peak, vào Tai Kwun và bảo tàng M+.' },
  { ten: 'Xin xăm, dim sum, về', y: 'Đền chùa buổi sáng, bữa dim sum chốt, ra sân bay', gio: '08:15', tu: 'tst', diem: ['wts', 'chilin', 'ssp', 'tst', 'hkg'], ve: 'hanoi', mua: 'Mưa thì bỏ vườn Nan Lian, ăn dim sum lâu hơn. Không ai trách đâu.' }
];
const t4 = x => x.replace('thứ ', 'Thứ ');
const CUA = by(V.thoigian, 'xep_hang').dot.map(o => ({ id: o.tu, tu: o.tu, den: o.den, khoang: o.khoang.replace('/2027', ''), thu: t4(o.thu), phep: o.ngay_phep, phepvao: o.phep_vao.join(', '), nhan: o.nhan, uu: o.uu, nhuoc: o.nhuoc, disney: o.ngay_disney }));
const nop = Object.fromEntries(v('nop_khi_nao').khoang.map(k => [k.chuyen, k.nop]));
CUA.forEach(c => { c.nop = nop[c.khoang]; if (!c.nop) throw Error('nop ' + c.khoang); });
const VISA = {
  buoc: [
    { ten: 'Chụp ảnh, scan hộ chiếu', cau: 'Ảnh thẻ mới, scan trang có ảnh. Hộ chiếu nên còn hạn từ 6 tháng.', nguon: src(v('ho_so')) },
    { ten: 'Gom giấy tiền và việc', cau: 'Sao kê hoặc sổ tiết kiệm, đơn nghỉ phép đã duyệt, phiếu lương hoặc hợp đồng. Cục Nhập cảnh không nêu số tiền tối thiểu; cơ quan du lịch Hồng Kông từng gợi ý từ 50 triệu đồng.', nguon: [['Cẩm nang e-Visa của cơ quan du lịch Hồng Kông', 'https://www.discoverhongkong.com/content/dam/dhk/market-site/th/highlights/travel-fair-2025/hk-evisa-guide-vn-compressed.pdf']] },
    { ten: 'Giữ chỗ bay và phòng', cau: 'Chọn loại huỷ được. Kèm lịch trình từng ngày, bấm nút bên dưới để chép lịch của bạn bằng tiếng Anh.', nguon: src(v('nop_khi_nao')) },
    { ten: 'Dịch giấy tiếng Việt', cau: 'Giấy tiếng Việt cần bản dịch tiếng Anh hoặc tiếng Trung có chứng nhận.', nguon: [['Cẩm nang e-Visa của cơ quan du lịch Hồng Kông', 'https://www.discoverhongkong.com/content/dam/dhk/market-site/th/highlights/travel-fair-2025/hk-evisa-guide-vn-compressed.pdf']] },
    { ten: 'Nộp online', cau: 'Nộp ở trang của Cục Nhập cảnh Hồng Kông, mẫu tương đương ID 1003A. Tệp JPEG hoặc PDF, mỗi tệp dưới 5 MB. Không cần tới đâu ở Hà Nội.', link: ['Trang nộp của Cục Nhập cảnh', 'https://www.immd.gov.hk/eng/services/visas/visit_transit.html'], nguon: src(v('noi_nop')) },
    { ten: 'Chờ khoảng 4 tuần', cau: 'Đó là mức chính thức, tính từ khi đủ giấy. Bên dịch vụ nói nhanh hơn, nhưng cứ tính 4 tuần. Có thể bị xin thêm giấy, nhớ xem email.', nguon: src(v('thoi_gian')) },
    { ten: 'Trả 330 HKD, tải e-Visa', cau: 'Đậu rồi mới trả tiền, bằng thẻ. In ra một bản mang theo.', nguon: src(v('phi')) }
  ],
  hoso: v('ho_so').danhsach.map(x => [x.muc, x.loai]),
  hoi: ['can_visa', 'bao_lanh', 'hieu_luc', 'ly_do_truot', 'truot_mat_phi', 'nhap_canh', 'macau', 'tham_quyen'].map(id => ({ hoi: v(id).nhan, dap: v(id).giatri, ghi: v(id).ghichu || '', tin: v(id).dotin, nguon: src(v(id)) }))
};
const DISNEY = {
  gia: d('gia_ve').bac.map(b => [b.mota, b.nguoilon, b.treem]), giaNguon: src(d('gia_ve')), giaGhi: 'Chỉ mức thấp nhất 669 có trên trang chính thức. Ba mức kia lấy từ các trang khác, khớp nhau. Giá theo từng ngày hiện khi mở bán, khoảng 90 ngày trước.',
  lich: d('thu_tu').lich, lichGhi: d('thu_tu').ghichu,
  meo: [['Vào sớm 1 tiếng', '199 HKD', 'Chơi khu Frozen trước khi cổng chính mở. Mua chậm nhất 30 phút trước giờ mở.', src(d('vao_som'))], ['Vé ưu tiên 3 trò', 'từ 209 HKD', 'Đáng tiền vào cuối tuần. Ngày thường vắng thì chưa cần.', src(d('dpa'))], ['Vé ưu tiên 8 trò', 'từ 459 HKD', 'Thêm Frozen Ever After và Hyperspace Mountain.', src(d('dpa'))], ['Vé 2 ngày liền', 'thêm 100 HKD', 'Rẻ bất ngờ, nhưng mất thêm một ngày của chuyến 5 ngày.', src(d('ve_2_ngay'))]],
  dong: [d('dong_cua'), d('khach_san')].map(x => x.giatri), moi: d('moi').giatri, show: 'Show đêm Momentous 20:30, dài 20 phút. Giữ chỗ từ khoảng 19:35.', nguon: [].concat(src(d('dong_cua')), src(d('momentous')), src(d('moi')))
};
const BAY = G.bay.hang.filter(h => h.di && h.di.gio).map(h => ({ ten: h.ten, di: h.di.gio, ve: h.ve.gio, sohieu: [h.di.chuyen, h.ve.chuyen].join(', '), ghi: h.ghichu.replace(/Lịch mùa đông 2026–27\. Lịch hè \(từ cuối tháng 3\/2027\) chưa tìm thấy, giờ có thể lệch\. ?/, ''), nguon: src(h) }));
const GIAVE = ['cx_tu', 'vna_tu', 'gf_thang5', 'uo_re'].map(id => { const g = by(G.bay.giave, id); return { ten: g.ten, vnd: [].concat(g.vnd), ghi: g.ghichu, nguon: src(g) }; });
const KS = G.khachsan.danhsach.map(k => ({ ten: k.ten, muc: { tietkiem: 0, vua: 1, thoaimai: 2 }[k.muc], khu: k.khu, mtr: k.mtr || '', phut: k.phutdibo || 0, hkd: k.hkd_dem, diem: k.diem, cau: say(k.nhanxet), ghi: k.ghichugia, nguon: src(k) }));
const KHU = G.khachsan.khuvuc.map(k => ({ ten: k.ten, uu: k.uu, nhuoc: k.nhuoc, disney: k.disneyland }));
const N = G.ngansach.muc;
const GIA = { ty: 3380, bay: N.map(m => m.vnd.vemaybay), phong: N.map(m => m.hkd.phong_moi_dem_gom_thue_phi), an: N.map(m => m.hkd.an_moi_ngay), phatsinh: [60, 120, 450], esim: N.map(m => m.vnd.esim), noibai: N.map(m => m.vnd.noibai), baohiem: [150000, 250000, 500000], visa: 330, octopus: 39 };
const LE = [['2027-04-09', '2027-04-11', 'Giải Hong Kong Sevens, phòng đắt'], ['2027-05-01', '2027-05-05', 'Tuần lễ Vàng của Trung Quốc, rất đông']];
const TROI = by(V.thoigian, 'thoi_tiet').ky.map(k => ({ ky: k.ky, cao: k.cao, thap: k.thap, mua: k.mua_mm }));
const CU = [ // things to do before leaving; days before departure
  [90, 'Xem giá vé Disneyland, vừa mở bán'], [75, 'Đặt phòng loại huỷ được'], [51, 'Nộp visa'], [28, 'Muộn nhất phải có đủ giấy cho visa'], [21, 'Có visa rồi: chốt vé bay, vé Disneyland'], [7, 'Mua eSIM, bảo hiểm, xem dự báo thời tiết'], [1, 'In e-Visa, làm thủ tục online, xếp vali']
];
const VALI = ['Hộ chiếu, bản in e-Visa', 'Bản in vé về và đặt phòng', 'Ổ cắm chuyển chân vuông kiểu Anh (G)', 'Áo khoác mỏng: ngoài nóng, trong máy lạnh buốt', 'Ô gấp hoặc áo mưa mỏng', 'Giày đi bộ êm, mỗi ngày dễ hơn 15.000 bước', 'Sạc dự phòng (để xách tay)', 'Ít tiền mặt HKD: vài quán không nhận thẻ', 'Thuốc đau bụng, dầu gió', 'Một chỗ trống trong vali cho quà'];
const CAU = [['Mm goi', 'm̀h gōi', 'Làm ơn, cảm ơn (khi được phục vụ), cho em qua'], ['Do zeh', 'dō jeh', 'Cảm ơn (khi được tặng, được cho)'], ['Gei do cin?', 'géi dō chín', 'Bao nhiêu tiền?'], ['Tai gwai la!', 'taai gwai la', 'Đắt quá đi!'], ['Hou mei', 'hóu meih', 'Ngon ghê'], ['Maai daan', 'màaih dāan', 'Tính tiền']];
const out = { capnhat: '31/12/2026', DIEM, AN, CHANG, NGAY, CUA, VISA, DISNEY, BAY, GIAVE, KS, KHU, GIA, LE, TROI, CU, VALI, CAU, lang: { symphony: src(P('avenueofstars')) } };
fs.writeFileSync(path.join(__dirname, '../js/data.js'), '/* Built by dev/build-data.js from research/*.json. Prices surveyed on 31/12/2026. */\n(function (root) { const Hk = root.Hk = root.Hk || {}; Hk.DATA = ' + JSON.stringify(out, null, 1).replace(/: không tìm thấy/g, ': chưa tra được').replace(/không tìm thấy/g, 'chưa tra được').replace(/Không tìm thấy điểm trung bình/g, 'Chưa tra được điểm đánh giá').replace(/Không tìm thấy/g, 'Chưa tra được') + ";\n if (typeof module !== 'undefined') module.exports = Hk.DATA; })(typeof window !== 'undefined' ? window : globalThis);\n");
console.log(Object.keys(DIEM).length, 'places', AN.length, 'food', KS.length, 'hotels', BAY.length, 'flights', fs.statSync(path.join(__dirname, '../js/data.js')).size);
