/* The line Hà Nội – Sài Gòn. Browser (window.Tau) and Node. Kilometre posts are the usual timetable figures, rounded. */
(function (root) {
  const Tau = root.Tau = root.Tau || {};
  // km, name, what appears on the little table when you reach it
  const S = Tau.STATIONS = [
    [0, 'Hà Nội', 'tra', 'Cốc trà nóng'], [5, 'Giáp Bát'], [56, 'Phủ Lý', 'banhcuon', 'Bánh cuốn chả'], [87, 'Nam Định', 'keosiuchau', 'Kẹo sìu châu'], [115, 'Ninh Bình', 'comchay', 'Cơm cháy'],
    [141, 'Bỉm Sơn'], [175, 'Thanh Hóa', 'nemchua', 'Nem chua'], [279, 'Chợ Sy'], [319, 'Vinh', 'luon', 'Cháo lươn'], [387, 'Hương Phố', 'buoi', 'Bưởi Phúc Trạch'], [436, 'Đồng Lê'],
    [522, 'Đồng Hới', 'khoaideo', 'Khoai deo'], [622, 'Đông Hà', 'banhbotloc', 'Bánh bột lọc'], [688, 'Huế', 'mexung', 'Mè xửng'], [755, 'Lăng Cô', 'oc', 'Vỏ ốc biển'], [791, 'Đà Nẵng', 'miquang', 'Mì Quảng'],
    [865, 'Tam Kỳ', 'comga', 'Cơm gà'], [928, 'Quảng Ngãi', 'keogung', 'Kẹo gương'], [1017, 'Bồng Sơn', 'dua', 'Trái dừa'], [1096, 'Diêu Trì', 'banhit', 'Bánh ít lá gai'], [1198, 'Tuy Hòa', 'cangu', 'Mắt cá ngừ'],
    [1281, 'Ninh Hòa', 'nemnuong', 'Nem nướng'], [1315, 'Nha Trang', 'buncha', 'Bún chả cá'], [1408, 'Tháp Chàm', 'nho', 'Chùm nho'], [1551, 'Bình Thuận', 'thanhlong', 'Thanh long'], [1603, 'Suối Kiết'],
    [1649, 'Long Khánh', 'chomchom', 'Chôm chôm'], [1697, 'Biên Hòa', 'buoitanrieu', 'Bưởi Tân Triều'], [1726, 'Sài Gòn', 'caphe', 'Cà phê sữa đá']
  ].map((a, i) => ({ i, km: a[0], ten: a[1], qua: a[2] || null, quaTen: a[3] || null }));
  Tau.TOTAL = 1726; Tau.KMH = 50;                       // average pace of the real train, stops included
  // [from km, biome id, short name shown to the passenger, sky tint family]
  const B = Tau.SEGMENTS = [
    [0, 'phoduongtau', 'Phố đường tàu'], [6, 'ngoaithanh', 'Ngoại thành Hà Nội'], [14, 'dongbang', 'Đồng bằng sông Hồng'], [72, 'nhatho', 'Làng đạo Nam Định'], [108, 'nuidavoi', 'Núi đá vôi Ninh Bình'],
    [146, 'thanhnghe', 'Đồng ruộng Thanh Nghệ'], [330, 'doihatinh', 'Đồi Hà Tĩnh'], [400, 'nuiquangbinh', 'Núi rừng Quảng Bình'], [500, 'cattrang', 'Cồn cát trắng'], [596, 'quangtrihue', 'Ruộng vườn Trị Thiên'],
    [704, 'dampha', 'Đầm phá'], [760, 'haivan', 'Đèo Hải Vân'], [784, 'danang', 'Đà Nẵng'], [803, 'quangnam', 'Đồng lúa xứ Quảng'], [985, 'xudua', 'Xứ dừa Bình Định'], [1110, 'phuyen', 'Hoa vàng cỏ xanh Phú Yên'],
    [1216, 'deoca', 'Biển Đại Lãnh'], [1296, 'nhatrang', 'Nha Trang'], [1330, 'camranh', 'Đầm tôm Cam Ranh'], [1388, 'ninhthuan', 'Nắng gió Phan Rang'], [1488, 'thanhlong', 'Vườn thanh long'], [1598, 'caosu', 'Rừng cao su'],
    [1688, 'bienhoa', 'Khu công nghiệp Biên Hòa'], [1713, 'saigon', 'Sài Gòn']
  ].map((a, i, A) => ({ i, from: a[0], to: i + 1 < A.length ? A[i + 1][0] : 1726, id: a[1], ten: a[2] }));
  // things right at the track. len in metres
  Tau.FEATURES = [
    { km: 54.6, kind: 'cau', ten: 'Cầu sông Châu', len: 90 }, { km: 113.8, kind: 'cau', ten: 'Cầu sông Vân', len: 60 }, { km: 172.5, kind: 'cau', ten: 'Cầu Hàm Rồng', len: 160, iron: true },
    { km: 325, kind: 'cau', ten: 'Cầu Yên Xuân', len: 420, iron: true }, { km: 404, kind: 'ham', ten: 'Hầm Khe Nét', len: 250 }, { km: 520, kind: 'cau', ten: 'Cầu sông Nhật Lệ', len: 150 },
    { km: 620, kind: 'cau', ten: 'Cầu Đông Hà', len: 170, iron: true }, { km: 687, kind: 'cau', ten: 'Cầu Bạch Hổ', len: 400, iron: true }, { km: 751, kind: 'ham', ten: 'Hầm Phú Gia', len: 445 },
    { km: 762, kind: 'ham', ten: 'Hầm Hải Vân', len: 560 }, { km: 766, kind: 'ham', ten: 'Hầm Hải Vân', len: 180 }, { km: 770, kind: 'cau', ten: 'Cầu cạn Hải Vân', len: 90 }, { km: 774, kind: 'ham', ten: 'Hầm Hải Vân', len: 300 },
    { km: 1196, kind: 'cau', ten: 'Cầu Đà Rằng', len: 1100, iron: true }, { km: 1224, kind: 'ham', ten: 'Hầm Bãi Gió', len: 400 }, { km: 1229, kind: 'ham', ten: 'Hầm Vũng Rô', len: 300 },
    { km: 1312, kind: 'ham', ten: 'Hầm Rù Rì', len: 200 }, { km: 1699, kind: 'cau', ten: 'Cầu Ghềnh', len: 220, iron: true }, { km: 1720, kind: 'cau', ten: 'Cầu Bình Lợi', len: 270, iron: true }
  ];
  // every place a trip may end, small halts included
  Tau.STOPS = ('0 Hà Nội|5 Giáp Bát|9 Văn Điển|17 Thường Tín|26 Chợ Tía|33 Phú Xuyên|44 Đồng Văn|56 Phủ Lý|66 Bình Lục|73 Cầu Họ|81 Đặng Xá|87 Nam Định|93 Trình Xuyên|100 Núi Gôi|108 Cát Đằng|115 Ninh Bình|125 Ghềnh|134 Đồng Giao|141 Bỉm Sơn|152 Đò Lèn|161 Nghĩa Trang|175 Thanh Hóa|187 Yên Thái|197 Minh Khôi|207 Thị Long|219 Văn Trai|228 Khoa Trường|238 Trường Lâm|245 Hoàng Mai|261 Cầu Giát|271 Yên Lý|279 Chợ Sy|291 Mỹ Lý|308 Quán Hành|319 Vinh|330 Yên Xuân|340 Yên Trung|351 Yên Duệ|358 Hòa Duyệt|370 Thanh Luyện|381 Chu Lễ|387 Hương Phố|396 Phúc Trạch|409 Tân Ấp|426 Kim Lũ|436 Đồng Lê|450 Ngọc Lâm|459 Lạc Sơn|467 Lệ Sơn|482 Minh Lệ|489 Ngân Sơn|499 Thọ Lộc|507 Hoàn Lão|522 Đồng Hới|529 Lệ Kỳ|539 Long Đại|551 Mỹ Đức|565 Mỹ Trạch|572 Thượng Lâm|588 Sa Lung|600 Tiên An|610 Hà Thanh|622 Đông Hà|634 Quảng Trị|643 Diên Sanh|652 Mỹ Chánh|660 Phò Trạch|670 Hiền Sỹ|678 Văn Xá|688 Huế|698 Hương Thủy|715 Truồi|729 Cầu Hai|742 Thừa Lưu|755 Lăng Cô|767 Hải Vân|777 Kim Liên|791 Đà Nẵng|814 Nông Sơn|825 Trà Kiệu|842 Phú Cang|857 An Mỹ|865 Tam Kỳ|879 Diêm Phổ|890 Núi Thành|909 Bình Sơn|920 Đại Lộc|928 Quảng Ngãi|940 Hòa Vinh Tây|949 Mộ Đức|959 Thạch Trụ|968 Đức Phổ|991 Sa Huỳnh|1004 Tam Quan|1017 Bồng Sơn|1033 Vạn Phú|1049 Phù Mỹ|1060 Khánh Phước|1071 Phù Cát|1085 Bình Định|1096 Diêu Trì|1111 Tân Vinh|1123 Vân Canh|1139 Phước Lãnh|1155 La Hai|1171 Chí Thạnh|1184 Hòa Đa|1198 Tuy Hòa|1210 Phú Hiệp|1220 Hảo Sơn|1232 Đại Lãnh|1243 Tu Bông|1254 Giã|1270 Hòa Huỳnh|1281 Ninh Hòa|1303 Lương Sơn|1315 Nha Trang|1329 Cây Cầy|1341 Hòa Tân|1351 Suối Cát|1364 Ngã Ba|1381 Kà Rôm|1398 Phước Nhơn|1408 Tháp Chàm|1419 Hòa Trinh|1436 Cà Ná|1446 Vĩnh Hảo|1465 Sông Lòng Sông|1484 Sông Mao|1494 Châu Hanh|1506 Sông Lũy|1523 Long Thạnh|1533 Ma Lâm|1551 Bình Thuận|1568 Suối Vận|1583 Sông Phan|1596 Sông Dinh|1603 Suối Kiết|1614 Gia Huynh|1631 Gia Ray|1640 Bảo Chánh|1649 Long Khánh|1661 Dầu Giây|1678 Trảng Bom|1688 Hố Nai|1697 Biên Hòa|1707 Dĩ An|1711 Sóng Thần|1718 Bình Triệu|1722 Gò Vấp|1726 Sài Gòn').split('|').map(x => { const i = x.indexOf(' '); return { km: +x.slice(0, i), ten: x.slice(i + 1) }; });
  Tau.stopAt = km => Tau.STOPS.reduce((a, b) => Math.abs(b.km - km) < Math.abs(a.km - km) ? b : a);
  Tau.stopBefore = km => { let r = Tau.STOPS[0]; for (const s of Tau.STOPS) if (s.km <= km + 1e-6) r = s; return r; };
  // where a trip of so many minutes ends: the halt nearest to the true pace, always at least one ahead
  Tau.destination = (km, minutes) => { const want = km + minutes * Tau.KMH / 60, ahead = Tau.STOPS.filter(s => s.km > km + .5); return ahead.length ? ahead.reduce((a, b) => Math.abs(b.km - want) < Math.abs(a.km - want) ? b : a) : Tau.STOPS[Tau.STOPS.length - 1]; };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  Tau.stationAfter = km => S.find(s => s.km > km + 1e-6) || S[S.length - 1];
  Tau.stationBefore = km => { let r = S[0]; for (const s of S) if (s.km <= km + 1e-6) r = s; return r; };
  Tau.segmentAt = km => { km = clamp(km, 0, 1725.999); for (const b of B) if (km >= b.from && km < b.to) return b; return B[B.length - 1]; };
  // {a: segment id, b: segment id, k: 0..1} – the last 3 km of a segment (1 km for short ones) melt into the next
  Tau.blendAt = km => { const a = Tau.segmentAt(km), n = B[a.i + 1]; if (!n) return { a: a.id, b: a.id, k: 0 }; const w = Math.min(3, (a.to - a.from) * .2), k = clamp((km - (a.to - w)) / w, 0, 1); return { a: a.id, b: n.id, k: k * k * (3 - 2 * k) }; };
  Tau.minutesFor = km => km / Tau.KMH * 60;
  Tau.rng = seed => { let h = 1779033703; const s = String(seed); for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  if (typeof module !== 'undefined') module.exports = Tau;
})(typeof window !== 'undefined' ? window : globalThis);
