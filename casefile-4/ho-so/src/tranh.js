// Picture id -> file name in images/ (neutral names, the player may open the folder). Drawn by src/tranh/*.js, rendered by ../ve-tranh.js.
// diem = marks on the finished pictures, in percent, in the order of the spots in world.js (added by whoever mounts them).
// noi = place of each scene on the map, with a short name.
const tranh = {
  bia: { f: 'bia', alt: 'Bàn viết ban đêm, ngọn đèn soi một tờ giấy chép dở; ngoài cửa sổ là khu nhà tập thể dưới trăng' },
  bando: { f: 'bando', alt: 'Khu nhà tập thể bốn tầng, sân sau, cổng, tiệm vàng ở đầu nhà bên phải, nhà máy cũ ở xa bên trái' },
};
['nha', 'loc', 'dung', 'phuong', 'suu', 'thoa', 'khue'].forEach((k, i) => tranh['p-' + k] = { f: 'nguoi-0' + (i + 1) });
['sansau', 'santhuong', 'p401', 'cong', 'phongdoc', 'p408', 'tiemvang', 'phongsh', 'p208'].forEach((k, i) => tranh['c-' + k] = { f: 'canh-0' + (i + 1) });
const alt = { banviet: 'Mặt bàn viết của thầy Nhã, nhìn từ trên xuống', taythoa: 'Cô Thoa đứng sau bàn cắt vải, một tay giơ lên', cuatay: 'Cửa sắt phía cầu thang Tây, nhìn gần', phongloc: 'Phòng ông Lộc nhìn từ trong ra, cửa mở ra hành lang' };
['banviet', 'taythoa', 'cuatay', 'phongloc', 'phich', 'khaychen', 'muctim', 'ruong', 'maubao', 'vethan', 'giaytrang', 'othu', 'maychu', 'chenbe', 'bongden', 'hoctuong', 'cuonphieu', 'gangtay', 'xoxi', 'chiatay', 'bancuoi', 'cuadong', 'matcuatay', 'vanbe', 'chongbao']
  .forEach((k, i) => tranh['v-' + k] = { f: 'vat-' + String(i + 1).padStart(2, '0'), ...(alt[k] ? { alt: alt[k] } : {}) });
const diem = {
  'c-sansau': [[55, 74], [24.5, 60], [90, 42], [36, 30]],
  'c-santhuong': [[44, 66], [84, 61], [8, 69], [62, 87], [71.5, 60], [17, 52]],
  'c-p401': [[56, 55], [14, 70], [71, 43], [38, 66], [91, 50], [29, 41], [5.5, 41]],
  'c-cong': [[29, 35], [13, 56], [28, 62], [56, 26]],
  'c-phongdoc': [[60, 56], [38, 58], [48, 69], [21, 35]],
  'c-p408': [[60, 70], [26, 52], [16, 31], [38, 38]],
  'c-tiemvang': [[66, 35], [34, 66], [81.5, 48]],
  'c-phongsh': [[34, 59], [15.5, 48], [85, 51]],
  'c-p208': [[72, 64], [25, 76], [43, 32]],
};
const noi = { santhuong: [56, 17, 't', 'Sân thượng'], p401: [72, 32, 'r', 'Phòng 401'], p408: [38.6, 32, 'l', 'Phòng 408'], p208: [38.6, 53, 'l', 'Phòng 208'], phongsh: [38.6, 63.5, 'l', 'Phòng 108'], tiemvang: [85, 62, 'b', 'Tiệm vàng'], sansau: [50, 75, 'b', 'Sân sau'], cong: [84, 82, 'b', 'Cổng'], phongdoc: [16.5, 35, 'b', 'Phòng đọc cũ'] };
module.exports = { tranh, diem, noi };
