// The engineer's measurements on the finished pictures. They win over world.js, tranh.js and doichat.js, so nobody's text has to change.
// noi = place of each scene on the map (percent, side of the label, short name), truth = points of the replay that are not scenes,
// diem = marks in the scene pictures, in the order of the spots, qs = marks in the observation pictures: id -> [x, y, r]
const noi = {
  santhuong: [56.4, 17.5, 't', 'Sân thượng'], p408: [38.6, 32, 't', 'Phòng 408'], p401: [71.5, 32, 'r', 'Phòng 401'], p208: [35.5, 52.7, 'l', 'Phòng 208'], phongsh: [45, 63.3, 'r', 'Phòng sinh hoạt'],
  tiemvang: [84.5, 61, 't', 'Tiệm vàng'], sansau: [54, 80, 'b', 'Sân sau'], cong: [86, 81.5, 'b', 'Cổng'], phongdoc: [16.5, 36, 'b', 'Phòng đọc cũ'] };
const truth = { hangngo: [13, 60, 'Hàng ngô'], quanga: [86.5, 44, 'Quán phố Ga'] };
const diem = {}; // the marks in tranh.js fit
const qs = {
  banviet: { phich: [10.2, 47, 6], khay: [31, 62.5, 9], muc: [49.5, 38.5, 5.5], vo: [70.5, 51, 7.5], phieu: [51.5, 73.5, 7], kinh: [71.6, 79.5, 7], 'Lọ hoa': [90, 36, 7] },
  taythoa: { tay: [46.5, 51, 7.5], thuoc: [38, 40, 6.5], kim: [68.5, 43.8, 6.5], may: [82, 65, 10], than: [31, 83, 8], phan: [59, 82, 6] },
  cuatay: { mang: [24, 12, 8], giay: [49.5, 33, 7], dau: [66, 60, 6], khoen: [82.3, 50, 6], banle: [22.3, 62, 6], bui: [56, 92, 8] },
  phongloc: { gang: [9.8, 39.5, 8], phieu: [33, 62, 6.5], to: [53.4, 74.5, 6], dai: [62, 33, 7], bao: [85.7, 59, 8], 'Bàn cờ tướng': [52, 58, 5.5] } };
// pictures for cards that have none in cards.js, and for the last moment of the showdown
const the = { cuadong: 'v-cuadong', cuatay: 'v-matcuatay', vanbe: 'v-vanbe', chongbao: 'v-chongbao' }, cuoi = 'v-bancuoi', alt = { 'v-bancuoi': 'Cái bìa sách bọc vải xanh, viền chỉ vàng, nằm trên tờ giấy gói mở dở; bên cạnh là một mảnh giấy gấp' };
module.exports = { noi, truth, diem, qs, the, cuoi, alt };
