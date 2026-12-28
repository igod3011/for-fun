/* Viết sau khi bộ luật đã xong, để đo thật. Cùng định dạng với brain-table.js */
const D = (m, d, y) => (y || 2026) + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
module.exports = [
  ['vừa ăn xong bát bún ngan 45 cành', 'an', { key: 'bun-ngan' }], ['trưa nay order cơm gà xối mỡ cả phòng', 'an'], ['sáng dậy muộn lỡ họp', 'lam|nghi'], ['cả team đi ăn mừng dự án golive', 'an|lam|ban'],
  ['demo cho anh Khoa bên vinamilk ổn phết', 'lam', { who: ['anh Khoa'] }], ['khách đổi yêu cầu phút chót, ngồi sửa tới đêm', 'lam'], ['làm proposal gửi khách trước 5h', 'lam'], ['chốt được khách mới 🎉', 'lam', { mood: 1 }],
  ['1:1 với sếp', 'lam', { who: ['sếp'] }], ['nghỉ phép 1 ngày xả hơi', 'nghi'], ['ngồi cafe làm việc một mình', 'caphe'], ['đi cafe mèo ở Hàng Bông', 'viecnha|caphe', { prop: 'meo' }],
  ['tối qua đi ăn sinh nhật chị Hà', 'ban', { day: D(12, 27), who: ['chị Hà'] }], ['hôm thứ 5 đi xem Mai với bạn', 'choi|ban', { day: D(12, 24) }], ['24/12 đi chơi noel đông nghẹt', 'choi', { day: D(12, 24) }], ['hôm mùng 2/9 về quê', 'giadinh', { day: D(9, 2) }],
  ['chủ nhật tuần trước leo núi Hàm Lợn', 'tap', { day: D(12, 27) }], ['tuần trước đi khám tổng quát 2tr3', 'khoe', { day: D(12, 21), amt: 2300000 }], ['2 hôm trước đi spa', 'khoe', { day: D(12, 26), key: 'spa' }], ['tháng trước đi Ninh Bình', 'di', { day: D(11, 28) }],
  ['mua cho mẹ cái máy massage 1tr9', 'mua', { amt: 1900000, who: ['mẹ'] }], ['trả góp iphone tháng này 2,5 triệu', 'mua', { amt: 2500000 }], ['đóng học phí cho con 6 triệu', 'mua', { amt: 6000000 }], ['grab về nhà 85k', 'di', { amt: 85000 }],
  ['gửi xe 5k', 'di|khac', { amt: 5000 }], ['bún chả 40k trà đá 5k', 'an', { amt: 45000 }], ['ăn sáng 30 nghìn', 'an', { amt: 30000 }], ['cầu lông tối t6 thua 3-1', 'tap', { day: D(12, 25), mood: -1 }],
  ['đánh cầu với Minh Đức', 'tap', { who: ['Minh Đức'] }], ['tap gym xong ve nau com', 'tap+viecnha'], ['di lam ve muon tac duong', 'lam'], ['nay troi mua chan qua', 'khac', { mood: -1 }], ['o nha ngu ca ngay', 'nghi'], ['hop voi khach ben my dinh', 'lam'],
  ['di an cuoi ban than', 'ban'], ['me om phai ve que', 'khoe|giadinh', { mood: -1 }], ['cat toc xong thay xau qua', 'khoe', { key: 'cat-toc', mood: -1 }], ['hom qua di nhau voi may anh em cong ty', 'ban', { day: D(12, 27) }],
  ['cún nhà mình mất hôm qua', 'khac', { day: D(12, 27), mood: -2 }], ['ông ngoại phải mổ tim', 'khoe', { mood: -2 }], ['bạn thân bỏ mình đi lấy chồng 😭', 'ban|khac', { mood: -1 }], ['cãi nhau với mẹ', 'yeu|giadinh', { mood: -1 }],
  ['người yêu cũ nhắn tin', 'yeu', { }], ['được crush rủ đi xem phim', 'choi|yeu', { mood: 1 }], ['đi date lần đầu với Linh', 'yeu', { who: ['Linh'] }], ['ngồi ban công nghe mưa', 'khac|nghi|choi', { prop: 'mua' }],
  ['dạy con học toán phát điên', 'giadinh|hoc'], ['đưa bà đi tiêm', 'khoe', { who: ['bà'] }], ['cho mèo đi triệt sản 700k', 'viecnha', { prop: 'meo', amt: 700000 }], ['bình nóng lạnh hỏng, gọi thợ', 'viecnha'],
  ['wifi chập chờn cả ngày tức điên', 'viecnha|khac', { mood: -1 }], ['order bàn phím cơ về rồi', 'mua'], ['cày 3 tập phim hàn', 'choi', { key: 'xem-phim' }], ['đọc xong Nhà giả kim', 'hoc', { key: 'doc-sach' }], ['học claude code tới 1h sáng', 'hoc|tao'],
  ['đăng ký thi ielts', 'hoc'], ['quay tiktok với tụi nhỏ', 'tao'], ['sáng gym, trưa cơm bụi, chiều họp, tối nhậu, đêm đau đầu', 'tap+an+lam+ban'], ['sáng đưa con đi học, chiều đón con', 'giadinh+giadinh|giadinh'], ['ăn kem tràng tiền', 'an', { key: 'kem' }],
  ['lạnh quá nằm trong chăn', 'nghi|khac'], ['gió mùa về rồi', 'khac'], ['chờ sửa xe 2 tiếng', 'di', { key: 'sua-xe' }], ['xe chết máy giữa đường', 'di', { key: 'sua-xe' }], ['đi đăng kiểm ô tô', 'di'],
  ['Thảo cưới', 'ban', { who: ['Thảo'] }], ['nhớ nhà', 'khac|giadinh', { mood: -1 }], ['không uống cà phê hôm nay', 'caphe|khac', { key: null }], ['3 năm trước gặp nhau lần đầu ở Đà Lạt', 'ban|yeu|di', { day: D(12, 28, 2023) }], ['hiến máu lần thứ 5', 'khoe', { key: 'hien-mau' }],
];
