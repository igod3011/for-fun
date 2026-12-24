// Picture id -> file name in images/ (neutral names, the player may open the folder). diem = final marks on the real
// pictures, in the order of the spots in world.js. noi = place of each scene on the map (src/bando.js), with a short name.
const { at } = require('./bando');
const tranh = {
  bia: { f: 'bia', alt: 'Sân nhà cổ ngập nước trong đêm, hoa giấy trôi trên mặt nước, một ô cửa còn sáng đèn' },
  'p-ngan': { f: 'nguoi-01' }, 'p-huy': { f: 'nguoi-02' }, 'p-dau': { f: 'nguoi-03' }, 'p-huong': { f: 'nguoi-04' }, 'p-dinh': { f: 'nguoi-05' }, 'p-quyen': { f: 'nguoi-06' }, 'p-ha': { f: 'nguoi-07' }, 'p-thanh': { f: 'nguoi-08' },
};
['phongong', 'giangiua', 'hien', 'san', 'tangtret', 'phonghuy', 'phongdinh', 'kho', 'phongquyen'].forEach((k, i) => tranh['c-' + k] = { f: 'canh-0' + (i + 1) });
['banve', 'banviet', 'sankho', 'ruong', 'chuong', 'canhhoa', 'radio', 'nhangden', 'vetbun', 'bangkhen', 'chotcua', 'bucgo', 'hoagiam', 'nuthaitai', 'denlong', 'concadong', 'khucgo', 'gheco', 'aouot', 'capda', 'anh1420', 'anh1708', 'anhkeodo', 'anh2346', 'trochau', 'sohang', 'thungden', 'daygiau', 'vetban', 'bathu', 'sodo', 'onggiay', 'vettay', 'anhxom']
  .forEach((k, i) => tranh['v-' + k] = { f: 'vat-' + String(i + 1).padStart(2, '0') });
const diem = {};
const noi = {
  phongdinh: [...at(17, 46), 'b', 'Phòng 2'], giangiua: [...at(19.5, 30), 'b', 'Gian giữa'], kho: [...at(24, 13), 'b', 'Kho'], phongquyen: [...at(37, 13), 'b', 'Phòng 3'],
  phonghuy: [...at(37, 46), 'b', 'Phòng 4'], hien: [...at(46, 30), 'b', 'Hiên'], san: [...at(60, 30), 'b', 'Sân'], phongong: [...at(85, 30), 'b', 'Phòng ông Thạnh'], tangtret: [...at(27, 64), 'r', 'Tầng trệt'],
};
module.exports = { tranh, diem, noi };
