// SPOILERS. Word lists for check.js: what must be known before a name may be used, words a wrong answer must not
// contain, pairs the game may never call unlinked. From the designer's handover, sections 6 and 10.
module.exports = {
  ten: [
    [/cái bục|bục gỗ|mặt bục/i, ['bucgo', 'ch2', 'viecchieu']], [/con cá đồng|cá chép đồng/i, ['concadong', 'anh1420', 'ch2']], [/nút hai tai/i, ['daybuc', 'gheco', 'ch2']],
    [/ông Lành|thằng Lành/, ['sohang', 'huong4', 'dau3', 'ch3']], [/sổ hàng/i, ['sohang', 'ch3']], [/dây ngắn/i, ['daybuc', 'dau2', 'thungden', 'ch2']], [/thư không ký tên|ba lá thư/i, ['bathu', 'phongbi', 'ch3']],
    [/cái cặp( da)?/i, ['capda', 'huy3', 'ch3']], [/kéo (cái )?bàn|dời (cái )?bàn/i, ['vetban', 'ngan5', 'ch3']], [/ghe gỗ nhỏ/i, ['onggiay', 'anhxom', 'ch4']], [/con Sẻ|tên Sẻ|bé Sẻ/i, ['anhxom', 'ch4']],
    [/sổ đo/i, ['sodo', 'ch4']], [/lý lịch/i, ['lylich', 'ch4']], [/mấy sợi dây|sợi dây giấu/i, ['daygiau', 'daybuc', 'thungden', 'ch2']], [/bộ đồ (ướt|bùn)/i, ['aouot', 'vetbun', 'ch2']], [/ngồi cúng|cúng ông/i, ['huong3', 'huong4', 'nhangden', 'ch3']],
  ],
  lo: {
    q2: /cái bục|bơi thì không/i, q3: /nổi (trên|lên)|bục nổi/i, q4: /trên cái bục|đi trên bục/i, q5: /cái cặp/i, q6: /bỏ vào túi|cô Quyên/i, q7: /17 giờ (0?8|3\d|4\d|5\d)/, q8: /bàn viết|cái bàn/i, q9: /ông Lành|thằng Lành/i, q10: /cô Quyên/i,
    'ac-who': /cô Quyên|phòng 3|kiến trúc/i, 'ac-cach': /cái bục|đi trên bục/i, 'ac-vat': /con cá|chặn giấy/i, 'ac-gio': /cô Quyên/i,
  },
  khongKhop: [
    ['quyen1', ['banve', 'anh2346', 'ngan5']], ['quyen2', ['anhxom', 'bucgo']], ['quyen4', ['sodo']], ['dau2', ['daybuc']], ['dau1', ['nhangden']], ['huong1', ['vetbun']], ['dinh1', ['sohang', 'anh2346']], ['huy1', ['capda']],
  ],
  cam: [/—|–(?! ?\d)|→/, /sự việc/i, /thứ đó|cái đó thì/i, /khống/i, /lập luận hỏng/i],
};
