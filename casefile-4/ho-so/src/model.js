// SPOILERS. The fixed truth: walking times, minute timeline, counts. Cards, questions and the solver are checked against this file.
// Evening of 28/1/1999. Hours before 12 belong to the next day.
const M = s => { let [h, m] = s.split(':').map(Number); if (h < 12) h += 24; return h * 60 + m; };
const clock = t => { t = ((Math.round(t) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

const places = { P401: 'phòng 401 (thầy Nhã)', P208: 'phòng 208 (ông Lộc)', P408: 'phòng 408 (cô Thoa)', ST: 'sân thượng', CONG: 'cổng', SAN: 'sân sau', TV: 'tiệm vàng', PD: 'phòng đọc cũ', GA: 'quán ở phố Ga', NM: 'hàng ngô cạnh nhà máy' };
// minutes on foot, both ways. P208>ST and P408>ST go up the west stairs, P401>ST the east stairs
const walk = { 'CONG>P401': 1, 'P401>ST': 1, 'P208>ST': 2, 'P408>ST': 1, 'P408>P401': 1, 'CONG>SAN': 1, 'TV>CONG': 1, 'TV>SAN': 1, 'P208>P401': 2, 'P208>SAN': 2, 'P208>CONG': 2, 'P401>SAN': 2, 'P408>SAN': 2, 'PD>CONG': 12, 'NM>PD': 1, 'NM>CONG': 11, 'GA>CONG': 10 };
const go = (a, b) => { if (a === b) return 0; const q = { [a]: 0 }, todo = [a]; while (todo.length) { todo.sort((x, y) => q[x] - q[y]); const x = todo.shift(); for (const k in walk) { const [u, v] = k.split('>'); for (const [f, g] of [[u, v], [v, u]]) if (f === x && (q[g] === undefined || q[g] > q[x] + walk[k])) { q[g] = q[x] + walk[k]; todo.push(g); } } } return q[b]; };

const names = { nha: 'Thầy Nhã', loc: 'Ông Lộc', dung: 'Anh Dũng', phuong: 'Bà Phượng', suu: 'Chú Sửu', thoa: 'Cô Thoa' };
// [arrives, place, what, leaves]
const at = {
  nha: [['18:00', 'P401', '', '18:45'], ['18:58', 'PD', 'chép trang 75 tới 79', '21:00'], ['21:12', 'CONG', 'dặn chú Sửu tối nay khỏi lên', '21:12'], ['21:13', 'P401', 'pha chè, lấy hai cái chén', '21:28'], ['21:29', 'ST', 'mở van bể, uống chè, rơi lúc 21:44', '21:44']],
  loc: [['18:00', 'P208', '', '19:58'], ['20:00', 'P401', 'lấy hai gói trong rương', '20:06'], ['20:08', 'P208', 'đốt giấy báo trong bếp than', '21:22'], ['21:24', 'ST', 'vặn lỏng bóng đèn, lên bằng cửa Tây', '21:45'], ['21:47', 'P208', '', '21:48'], ['21:50', 'SAN', 'xuống cùng mọi người', '23:30']],
  dung: [['18:00', 'P401', '', '19:20'], ['19:31', 'GA', 'đánh bạc; 21:40 công an phường Ga vào', '22:40'], ['22:50', 'CONG', '', '23:30']],
  phuong: [['18:00', 'TV', '20:30 ông Cửu tới đục tường', '21:50'], ['21:51', 'SAN', '', '23:30']],
  suu: [['18:00', 'CONG', '', '21:18'], ['21:30', 'PD', 'lấy phong bì tiền thuê phòng', '21:31'], ['21:32', 'NM', 'ăn ngô', '21:42'], ['21:55', 'CONG', '', '23:30']],
  thoa: [['18:00', 'P408', '20:50 bà Nhàn tới thử áo', '21:55'], ['21:57', 'SAN', '', '23:30']],
};
const event = { bring: M('21:29'), up: M('21:24'), fall: M('21:44'), out: M('21:45'), home: M('21:47'), firstUp: M('21:51'), open: M('21:58') };

// the hired copying, 11/1 to 28/1/1999, every evening but Sunday
const nights = [11, 12, 13, 14, 15, 16, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28];
const perNight = 5, letterNight = 21, ream = 100;
const log = []; { let p = 1; for (const d of nights) { const n = d === letterNight ? 4 : perNight; log.push({ d, from: p, to: p + n - 1, loose: d === letterNight ? 1 : 0, spoilt: d === letterNight ? 1 : 0 }); p += n; } }
const pages = log[log.length - 1].to, used = log.reduce((a, l) => a + (l.to - l.from + 1) + l.loose + l.spoilt, 0), blank = ream - used;
const letterAfter = 48, spoiltPage = 49, minPerPage = 24, wordsPerPage = 240;

const forms = { block: [4401, 4500], chess: [4409, 4416], draftFirst: 4417, draftLast: 4417 + pages, stray: 4446, strayPage: 30 };
forms.rest = forms.draftLast + 1;
const money = { homes: 30, perRound: 3000000, rounds: ['15/10/1998', '15/11/1998'], note: 50000, bundle: 100 };
money.round = money.homes * money.perRound; money.total = money.round * money.rounds.length; money.bundles = money.round / money.note / money.bundle;
money.real = (money.homes - 1) * money.perRound; money.realTotal = money.real * money.rounds.length;   // his own share was never paid
const paper = { issues: 20, first: '4/7/1998', last: '14/11/1998', perIssue: 192, pieces: 2 * money.round / money.note };
const letter = 'Tiền của mọi người, tôi không còn giữ được nữa. Lỗi này một mình tôi gây ra, một mình tôi chịu. Ăn ở với nhau mấy chục năm, nay tôi không còn mặt mũi nào gặp ai. Người nhà tôi không biết gì, xin đừng trách. Mong mọi người tha thứ. Tôi đi đây.';
const cups = { set: 6, tray: 4, roof: 1, tank: 1 };

module.exports = { M, clock, places, walk, go, names, at, event, nights, log, pages, used, blank, ream, letterAfter, letterNight, spoiltPage, minPerPage, wordsPerPage, forms, money, paper, letter, cups };
