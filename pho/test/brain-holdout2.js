/* Lô đo thứ hai: viết sau khi đã sửa theo lô một. */
const D = (m, d, y) => (y || 2026) + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
module.exports = [
  ['bánh đa cua Hải Phòng 50k ngon bá cháy', 'an', { amt: 50000, mood: 1 }], ['ăn tạm gói mì rồi họp tiếp', 'an+lam'], ['tối ăn đồ thừa hôm qua', 'an', { day: D(12, 28) }], ['làm 2 cốc bia với Đức', 'ban', { who: ['Đức'], amt: null }],
  ['cơm bà nấu là nhất', 'an', { who: ['bà'] }], ['uống nâu ở Đinh', 'caphe'], ['trà chiều với hội chị em', 'caphe'], ['ngồi Highlands sửa brd', 'caphe|lam'], ['sáng ra quán làm việc cho tỉnh', 'lam|caphe'],
  ['đá phủi thua 2-5, đau chân', 'tap', { mood: -1 }], ['đi tập với PT 1 tiếng', 'tap', { key: 'gym' }], ['chạy 3km rồi thở không ra hơi', 'tap', { key: 'chay-bo' }], ['leo cầu thang bộ 12 tầng vì thang máy hỏng', 'tap'], ['đấm bốc giải stress', 'tap'],
  ['ngồi viết tài liệu bàn giao', 'lam|tao'], ['họp 4 cuộc liền', 'lam', { key: 'hop' }], ['bị khách bùng lịch hẹn', 'lam'], ['present trước ban giám đốc run cầm cập', 'lam'], ['cuối cùng cũng nghiệm thu xong dự án', 'lam', { mood: 1 }],
  ['training cho nhân viên mới', 'lam'], ['làm timesheet cuối tháng', 'lam'], ['bay HN - SG chuyến 6h sáng', 'di'], ['lên tàu về Vinh', 'di'], ['đi xe máy lên Tam Đảo săn mây', 'di'],
  ['lạc đường ở Hà Đông', 'di'], ['đi xem triển lãm ở Vincom Royal', 'choi'], ['đu concert Anh Trai Say Hi', 'choi'], ['đi hát với phòng', 'ban', { key: 'karaoke' }], ['đánh bi a thắng 200k', 'choi'], ['cắm mặt vào điện thoại cả tối', 'nghi'],
  ['hẹn ăn tối với bạn gái ở Tràng Tiền', 'an|yeu', { who: ['bạn gái'] }], ['bị người ta từ chối tình cảm', 'yeu', { mood: -1 }], ['mẹ lên chơi mang theo cả thùng rau', 'giadinh', { who: ['mẹ'] }], ['bố gửi gà lên', 'giadinh|an', { who: ['bố'] }], ['cãi nhau với anh trai', 'giadinh|yeu', { mood: -1 }],
  ['cháu gái chào đời 3kg2', 'giadinh', { mood: 2 }], ['tới nhà Phương chơi', 'ban', { who: ['Phương'] }], ['Quân mời ăn tân gia', 'ban', { who: ['Quân'] }], ['bạn cùng phòng chuyển đi rồi', 'ban|viecnha'], ['ông hàng xóm mất, sang thắp hương', 'giadinh', { mood: -2 }],
  ['cắt móng cho mèo', 'viecnha', { prop: 'meo' }], ['mua hạt cho chó 320k', 'mua|viecnha', { amt: 320000, prop: 'cho' }], ['thay bóng đèn nhà tắm', 'viecnha'], ['ống nước vỡ ngập hết bếp', 'viecnha'], ['lau quạt chuẩn bị hè', 'viecnha'],
  ['đi làm lại hộ chiếu', 'viecnha', { key: 'giay-to' }], ['rút tiền atm bị nuốt thẻ', 'viecnha|mua', { mood: -1 }], ['săn được vé máy bay 0 đồng', 'di|mua', { mood: 1 }], ['mua 2 ly trà đào 90k', 'caphe', { amt: 90000 }], ['đặt mua sách trên tiki 240k', 'mua', { amt: 240000 }],
  ['bị đau bao tử', 'khoe', { mood: -1 }], ['đo mắt cắt kính mới 1tr350', 'khoe|mua', { amt: 1350000 }], ['uống cà phê say luôn, run tay', 'caphe'], ['mất cả buổi sáng ở phòng khám', 'khoe'], ['tối thứ 5 thức khuya làm slide', 'lam|tao', { day: D(12, 24) }],
  ['hôm kia nữa đi bơi', 'tap', {day: D(12, 26) }], ['30/4 vừa rồi đi Quy Nhơn', 'di', { day: D(4, 30) }], ['tháng 8 năm ngoái cưới Hương', 'ban|giadinh', { day: '2025-08-01' }], ['sang nam cuoi vo', 'ban|yeu|giadinh'], ['dau nam di chua ha cau duyen', 'choi'],
  ['hom nay lam het viec som', 'lam', { mood: 1 }], ['di sieu thi voi vo het 1tr1', 'mua', { amt: 1100000 }], ['toi thu 7 xem phim o cgv', 'choi', { day: D(12, 26) }], ['an bun bo nam bo hang dieu', 'an', { key: 'bun-bo' }],
  ['trời đẹp quá trời', 'khac', { mood: 1 }], ['không có gì đặc biệt', 'khac'], ['ừ thì cũng qua một ngày', 'khac|nghi'], ['tự nhiên nhớ Hà Giang', 'khac'],
];
