// The engineer's measurements on the finished pictures. They win over world.js, tranh.js and doichat.js, so nobody's text has to change.
// noi = place of each scene on the map (percent, side of the label, short name), truth = points of the replay that are not scenes,
// diem = marks in the scene pictures, in the order of the spots, qs = marks in the observation pictures: id -> [x, y, r]
const noi = {
  santhuong: [56.4, 17.5, 't', 'Sân thượng'], p408: [38.6, 32, 't', 'Phòng 408'], p401: [71.5, 32, 'r', 'Phòng 401'], p208: [35.5, 52.7, 'l', 'Phòng 208'], phongsh: [45, 63.3, 'r', 'Phòng sinh hoạt'],
  tiemvang: [84.5, 61, 't', 'Tiệm vàng'], sansau: [54, 80, 'b', 'Sân sau'], cong: [86, 81.5, 'b', 'Cổng'], phongdoc: [16.5, 36, 'b', 'Phòng đọc cũ'] };
const truth = { hangngo: [13, 60, 'Hàng ngô'], quanga: [89, 97, 'Quán phố Ga'] };
const diem = {
  'c-sansau': [[55, 73], [9, 30], [21, 27], [59, 7]],
  'c-santhuong': [[43, 66], [86, 62], [8, 61], [62, 90], [73, 57], [18, 50]],
  'c-p401': [[58, 54], [15, 68], [71, 44], [36, 67], [93, 62], [47, 57], [95, 34]],
  'c-cong': [[28, 44], [7, 58], [17, 49], [52, 88]],
  'c-phongdoc': [[65, 53], [40, 60], [53, 67], [17, 44]],
  'c-p408': [[62, 70], [27, 51], [11, 44], [43, 54]],
  'c-tiemvang': [[67, 36], [36, 66], [90, 60]],
  'c-phongsh': [[35, 59], [20, 44], [86, 48]],
  'c-p208': [[63, 58], [25, 76], [42.5, 31]] };
const qs = {
  banviet: { phich: [50.3, 31.5, 6.5], khay: [22.7, 38, 12], muc: [67.7, 34, 6], vo: [60.5, 63, 8], phieu: [86, 66, 8], kinh: [23.4, 68.5, 7.5], 'Lọ hoa': [61, 11.5, 4.5] },
  taythoa: { tay: [29, 93.5, 8], thuoc: [33, 64, 7], kim: [51.5, 68, 6], may: [11, 73.5, 9], than: [88, 86.5, 9], phan: [12.5, 92, 6] },
  cuatay: { mang: [78.5, 15.5, 7.5], giay: [46.8, 24.5, 8.5], dau: [76, 65, 6], khoen: [83, 43.5, 5], banle: [15.5, 64.5, 6], bui: [73, 92, 8] },
  phongloc: { gang: [78, 47, 6], phieu: [44.5, 71.5, 7], to: [31, 71, 5], dai: [60, 38.5, 7], bao: [37, 57, 7], 'Bàn cờ tướng': [14, 72, 9] } };
// ids of pictures that are called differently in tranh.js
const tranh = { 'v-taythoa': 'v-cothoa' };
module.exports = { noi, truth, diem, qs, tranh };
