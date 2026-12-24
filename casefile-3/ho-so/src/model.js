// SPOILERS. The physical truth: sizes, water, walking times, the master timeline. Everything else is checked against this file.
const M = s => { let [h, m] = s.split(':').map(Number); if (h < 12) h += 24; return h * 60 + m; };       // 12:00 on 12/11 .. 11:59 on 13/11
const clock = t => { t = ((Math.round(t) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

const size = {
  gap: 4.40, yardW: 6.00, floorH: 2.70, rail: 0.90,           // between the two balconies, yard width, balcony floor above yard, railing
  L: 4.00, W: 2.00, H: 0.22,                                   // the stage
  deck: 0.06, beams: 4, beamW: 0.08, beamH: 0.16,              // deck boards 6 cm, four lengthwise beams 8 x 16 cm
  density: 480,                                                // kg/m3, measured on the offcut: 1.9 kg for 4 litres
  shortRope: 0.60, longRope: 3.00, knots: 0.50,                // knots: rope used up by the two knots of a long rope
  coil: 50, coilLeft: 38, ladder: 3.20, board: 2.50, boatW: 1.20, doorW: 0.90, doorH: 2.10,
  shift: 0.40, step: 0.90,                                     // step: the tallest step a normal adult takes without climbing
  killer: 50, heavy: 75,
};
const wood = {};
wood.vol = size.L * size.W * size.deck + size.beams * size.beamW * size.beamH * size.L;   // m3
wood.kg = wood.vol * size.density;
wood.spare = wood.vol * 1000 - wood.kg;                                                   // kg it can carry before going under
const beamVol = size.beams * size.beamW * size.beamH * size.L;
const draft = load => { const v = (wood.kg + load) / 1000; return v <= beamVol ? v / beamVol * size.beamH : size.beamH + (v - beamVol) / (size.L * size.W); };
wood.draft = draft(0); wood.free = size.H - wood.draft;                                   // how deep it sits, how much deck shows
wood.pull = wood.spare / 4;                                                               // kg on each short rope once the yard is deep
// a person near one END tilts the raft: how far the deck goes down under the corner nearest to them (small angles, full water plane)
const dip = (kg, x = 1.8, y = 0.3) => kg / (1000 * size.L * size.W) + kg * x / (1000 * size.W * size.L ** 3 / 12) * (size.L / 2) + kg * y / (1000 * size.L * size.W ** 3 / 12) * Math.min(size.W / 2, y + .15);

// water depth in the yard, metres (yard floor and ground floor are level)
const water = [['17:30', 0], ['18:00', .20], ['19:00', .65], ['20:00', 1.15], ['21:00', 1.70], ['22:00', 2.10], ['22:30', 2.15], ['23:00', 2.10], ['00:00', 1.85], ['01:00', 1.50], ['02:00', 1.15], ['03:00', .80], ['04:00', .45], ['05:00', .20], ['06:00', .08], ['07:30', 0]].map(([t, d]) => [M(t), d]);
const depth = t => { if (t <= water[0][0]) return 0; for (let i = 1; i < water.length; i++) if (t <= water[i][0]) { const [a, x] = water[i - 1], [b, y] = water[i]; return x + (y - x) * (t - a) / (b - a); } return 0; };
const deckTop = (t, free = size.longRope - size.knots) => {                               // height of the deck above the yard floor
  const d = depth(t); if (d < wood.draft) return size.H;
  const bottom = Math.min(d - wood.draft, Math.sqrt(Math.max(0, free * free - size.shift * size.shift)));
  return bottom + size.H;
};

const places = { R: 'phòng ông Thạnh (lầu nhà sau)', HS: 'hiên nhà sau', HT: 'hiên nhà trước', F: 'gian giữa', P1: 'phòng 1', P2: 'phòng 2', P3: 'phòng 3', P4: 'phòng 4', KHO: 'phòng kho', T: 'tầng trệt nhà trước', S: 'sân' };
// minutes on foot; HT>R only exists while the stage floats high enough
const walk = { 'F>P1': 1, 'F>P2': 1, 'F>P3': 1, 'F>P4': 1, 'F>KHO': 1, 'F>HT': 1, 'P3>HT': 0, 'P4>HT': 0, 'F>T': 1, 'T>S': 1, 'S>R': 2, 'HT>R': 1 };
const go = (a, b, noBridge) => { if (a === b) return 0; const q = { [a]: 0 }, todo = [a]; while (todo.length) { todo.sort((x, y) => q[x] - q[y]); const x = todo.shift(); for (const k in walk) { if (noBridge && k === 'HT>R') continue; const [u, v] = k.split('>'); for (const [f, g] of [[u, v], [v, u]]) if (f === x && (q[g] === undefined || q[g] > q[x] + walk[k])) { q[g] = q[x] + walk[k]; todo.push(g); } } } return q[b]; };

const names = { thanh: 'Ông Thạnh', ngan: 'Chị Ngân', huy: 'Anh Huy', dau: 'Chú Đấu', huong: 'Bà Hường', dinh: 'Ông Định', quyen: 'Cô Quyên' };
// [from, place, what]
const at = {
  thanh: [['14:00', 'R', 'nói chuyện với ông Định tới 14:40'], ['15:30', 'R', 'cãi nhau với Huy'], ['16:55', 'R', 'đậy nắp cầu thang, kéo rương đè lên'], ['19:00', 'R', 'gõ chuông mỗi đầu giờ'], ['21:00', 'R', 'ngồi bàn bên cửa sổ, vẫy tay với Ngân'], ['21:30', 'R', 'mái dột sát bên bàn, kéo bàn vào góc trong'], ['21:48', 'R', 'nói điện thoại với Ngân tới 21:54'], ['22:00', 'R', 'gõ chuông lần cuối, ghi sổ'], ['22:21', 'R', 'chết']],
  ngan: [['14:00', 'T', 'coi quầy'], ['16:30', 'F', 'viết bảng chia việc, dọn chỗ'], ['17:12', 'F', 'kéo đồ lên'], ['18:05', 'P1', 'thay đồ'], ['18:55', 'F', 'ăn cơm'], ['19:50', 'P1', ''], ['20:58', 'F', ''], ['21:00', 'HT', 'vẫy cha'], ['21:03', 'F', ''], ['21:04', 'P1', 'gọi cha 21:48–21:54'], ['21:55', 'F', 'nghe radio'], ['22:06', 'P1', 'gọi chồng 22:07–22:39'], ['23:04', 'F', ''], ['23:05', 'HT', 'kêu cha, không nghe thưa; gọi điện 23:06 và 23:08'], ['23:10', 'F', 'ngồi với bà Hường, xem bản vẽ'], ['00:06', 'P1', 'ngủ'], ['04:58', 'F', ''], ['04:59', 'T', ''], ['05:00', 'S', 'lội qua sân, đẩy nắp cầu thang nhà sau'], ['05:11', 'T', ''], ['05:12', 'F', 'gọi Huy và chú Đấu'], ['05:14', 'T', ''], ['05:15', 'S', 'giữ thang']],
  huy: [['14:00', 'T', ''], ['15:28', 'R', 'cãi nhau với cha'], ['15:45', 'T', ''], ['17:12', 'T', 'cột đồ vào dây kéo'], ['18:03', 'F', ''], ['18:04', 'P4', 'thay đồ'], ['18:58', 'F', 'ăn cơm'], ['20:05', 'P4', ''], ['21:56', 'F', 'nghe radio'], ['22:06', 'P4', 'lấy đèn pin'], ['22:07', 'F', ''], ['22:08', 'T', 'mò cái cặp da'], ['22:50', 'F', 'lau người, uống trà gừng'], ['23:02', 'P4', 'ngủ'], ['05:13', 'F', ''], ['05:14', 'T', ''], ['05:15', 'S', 'bắc thang'], ['05:20', 'R', 'thấy cha đã chết']],
  dau: [['14:00', 'T', ''], ['16:39', 'S', 'buộc bục bằng bốn sợi dây ngắn, xong lúc 17:00'], ['17:01', 'T', ''], ['17:12', 'T', 'cột đồ vào dây kéo'], ['18:03', 'F', 'từ đây vạch phấn mực nước mỗi giờ'], ['22:05', 'F', 'cúng với bà Hường'], ['23:10', 'F', 'dọn nhang nến; 23:40 xem bản vẽ; ngủ sau 00:06'], ['05:13', 'T', ''], ['05:14', 'S', 'lấy thang'], ['05:20', 'R', 'thấy ông Thạnh đã chết'], ['05:35', 'S', 'một mình; gỡ được một sợi dây thì anh Tín tới'], ['06:00', 'F', 'giấu sợi dây dưới chiếu']],
  huong: [['14:00', 'T', ''], ['16:48', 'S', ''], ['16:50', 'R', 'đem cơm'], ['16:55', 'S', ''], ['16:57', 'T', ''], ['16:58', 'F', 'nấu ăn'], ['17:12', 'F', 'kéo đồ lên'], ['18:03', 'F', ''], ['21:00', 'P3', 'đem trà'], ['21:03', 'F', ''], ['22:05', 'F', 'cúng với chú Đấu; 22:15 gõ cửa phòng 3'], ['23:10', 'F', 'dọn nhang nến; 23:40 xem bản vẽ; ngủ sau 00:06']],
  dinh: [['14:00', 'R', 'phỏng vấn, chụp ảnh 14:20'], ['14:44', 'F', ''], ['17:07', 'HT', 'chụp cái bục 17:08'], ['17:12', 'F', 'chụp sáu tấm kéo đồ'], ['18:03', 'P2', ''], ['18:58', 'F', 'ăn cơm'], ['20:10', 'P2', ''], ['21:55', 'F', 'nghe radio'], ['22:06', 'P2', 'chép băng ghi âm'], ['22:40', 'F', 'xin nước nóng'], ['22:45', 'P2', ''], ['23:41', 'F', 'chụp bản vẽ 23:46'], ['00:06', 'P2', '00:30 thấy cuốn sổ hàng, 01:00 đốt ghi chép cũ']],
  quyen: [['14:00', 'NGOAI', 'ra xóm Chùa'], ['15:00', 'P3', ''], ['17:30', 'F', ''], ['17:31', 'T', 'ôm thùng đèn, trong thùng giấu sẵn 12 m dây cắt từ tối 11/11'], ['17:33', 'S', '17:34–17:50 đổi bốn sợi dây; 17:50–18:00 gỡ 11 đèn lồng'], ['18:02', 'T', ''], ['18:03', 'F', ''], ['18:04', 'KHO', 'cất thùng đèn, giấu dây ngắn dưới đáy'], ['18:05', 'F', ''], ['18:06', 'P3', 'thay đồ'], ['18:57', 'F', 'ăn cơm'], ['19:45', 'P3', 'vẽ'], ['21:56', 'F', 'nghe radio'], ['22:06', 'P3', ''], ['22:10', 'HT', 'mở cửa lan can; bước xuống bục thì đụng rơi cái đèn lồng còn kẹt trên dây, gạt đèn xuống nước'], ['22:12', 'R', 'nói chuyện; 22:21 đánh; 22:24 lấy cuốn sổ hàng và con cá đồng'], ['22:26', 'HT', '22:25 đang đi trên bục thì thả con cá đồng xuống nước'], ['22:27', 'P3', 'vẽ phòng ông Thạnh, tẩy cái bục'], ['23:40', 'F', 'đưa bản vẽ; bỏ cuốn sổ vào túi máy ảnh'], ['00:06', 'P3', '']],
};
// every time printed in the game must be one of these
const marks = {
  '14:00': 'phỏng vấn', '14:20': 'ảnh phòng ông Thạnh', '14:40': 'hết phỏng vấn', '15:00': 'Quyên về nhà', '15:30': 'cãi nhau', '16:50': 'đem cơm', '16:55': 'đậy nắp', '17:00': 'buộc bục xong', '17:08': 'ảnh cái bục',
  '17:12': 'bắt đầu kéo đồ', '17:16': 'ảnh kéo đồ', '17:24': 'ảnh kéo đồ', '17:33': 'ảnh kéo đồ', '17:41': 'ảnh kéo đồ', '17:49': 'ảnh kéo đồ', '17:58': 'ảnh kéo đồ', '17:30': 'nước vào sân, Quyên ra sân', '18:00': 'nước nhấc bục', '18:03': 'kéo đồ xong', '19:00': 'chuông', '20:00': 'chuông', '21:00': 'chuông',
  '21:30': 'tạnh mưa', '21:48': 'Ngân gọi cha', '21:54': 'hết cuộc gọi', '22:00': 'chuông cuối', '22:05': 'hết bản tin', '22:07': 'Ngân gọi chồng', '22:08': 'Huy xuống nước', '22:10': 'thắp nến', '22:12': 'Quyên vào phòng', '22:15': 'gõ cửa phòng 3', '22:21': 'đánh', '22:25': 'tiếng tõm', '22:26': 'Quyên về tới hiên',
  '22:30': 'đỉnh lũ', '22:39': 'hết cuộc gọi với chồng', '22:40': 'Định xin nước', '22:45': 'Định về phòng', '22:50': 'Huy lên', '23:00': 'không có chuông', '23:02': 'Huy về phòng', '23:05': 'Ngân ra hiên', '23:06': 'cuộc gọi nhỡ', '23:08': 'cuộc gọi nhỡ', '23:10': 'tắt nến', '23:40': 'đưa bản vẽ', '23:46': 'ảnh bản vẽ', '00:00': 'nửa đêm', '00:05': 'về phòng', '00:30': 'Định thấy sổ', '01:00': 'Định đốt giấy',
  '05:00': 'Ngân lội qua sân', '05:12': 'gọi người', '05:15': 'bắc thang', '05:20': 'tìm thấy', '05:35': 'chú Đấu xuống sân', '06:00': 'anh Tín tới', '06:15': 'báo cáo', '06:40': 'người chơi tới', '07:30': 'nước rút hết', '08:30': 'xuống sân', '10:30': 'có điện', '13:00': 'chương 4', '16:00': 'đối mặt (chiều 13/11)',
};
const past = { '22:00': 1, '00:30': 1, '01:00': 1, '01:40': 1, '02:20': 1, '03:00': 1 };   // the night of 14/11/1996
const photos = ['17:16', '17:24', '17:33', '17:41', '17:49', '17:58'];
const need = { swapOne: 3, swapAll: 12, visit: 5 };                                       // minutes: one rope, four ropes, across + blow + back

// the right answers. world.js is compared with this
const truth = { who: 'quyen', cach: 'buc', kill: '22:21', vat: 'ca', q: { q1: ['22'], q2: ['kho'], q3: ['noi'], q4: ['buc'], q5: ['cap'], q6: ['bo'], q7: ['chieu'], q8: ['ban', 'ruong'], q9: ['lanh'], q10: ['quyen'] },
  born: { quyen: 1978, dinh: 1955 }, age: { thanh: 68, huy: 41, ngan: 36, dau: 57, huong: 62, dinh: 54, quyen: 31, ha: 46 }, year: 2009, flood: 1996, boxes: 14, saved: 5, lanterns: 12, bag: 200, hush: 500 };

module.exports = { M, clock, size, wood, draft, dip, water, depth, deckTop, places, walk, go, names, at, marks, past, photos, need, truth };
if (require.main === module) {
  console.log('thể tích', wood.vol.toFixed(4), 'm3; nặng', wood.kg.toFixed(0), 'kg; gánh thêm', wood.spare.toFixed(0), 'kg; mớn nước', wood.draft.toFixed(3), 'm; mặt bục hở', (wood.free * 100).toFixed(1), 'cm; mỗi dây căng', wood.pull.toFixed(0), 'kg; mép bục chúi khi có người', (dip(size.killer) * 100).toFixed(1), 'cm (50 kg)', (dip(size.heavy) * 100).toFixed(1), 'cm (75 kg)');
  for (const t of ['17:50', '17:58', '18:00', '21:00', '22:00', '22:12', '22:25', '22:30', '23:05', '00:00', '05:00', '05:10']) console.log(t, 'nước', depth(M(t)).toFixed(2), 'mặt bục', deckTop(M(t)).toFixed(2), 'thấp hơn hiên', (size.floorH - deckTop(M(t))).toFixed(2));
}
