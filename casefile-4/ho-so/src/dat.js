// The engineer's measurements on the finished pictures. They win over world.js, tranh.js and doichat.js, so nobody's text has to change.
// noi = place of each scene on the map (percent, side of the label, short name), truth = points of the replay that are not scenes,
// diem = marks in the scene pictures, in the order of the spots, qs = marks in the observation pictures: id -> [x, y, r]
const noi = {
  santhuong: [56.4, 17.5, 't', 'Sân thượng'], p408: [38.6, 32, 't', 'Phòng 408'], p401: [71.5, 32, 'r', 'Phòng 401'], p208: [35.5, 52.7, 'l', 'Phòng 208'], phongsh: [45, 63.3, 'r', 'Phòng sinh hoạt'],
  tiemvang: [84.5, 61, 't', 'Tiệm vàng'], sansau: [54, 80, 'b', 'Sân sau'], cong: [86, 81.5, 'b', 'Cổng'], phongdoc: [16.5, 36, 'b', 'Phòng đọc cũ'] };
const truth = { hangngo: [13, 60, 'Hàng ngô'], quanga: [89, 97, 'Quán phố Ga'] };
const diem = {}, qs = {};
// ids of pictures that are called differently in tranh.js
const tranh = { 'v-taythoa': 'v-cothoa' };
module.exports = { noi, truth, diem, qs, tranh };
