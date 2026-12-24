// The words and settings of the interface for this case. Nothing here gives the case away.
const { map, mapEnd, at } = require('./bando');
const ui = {
  slot: 'vu3.demnuoclen', day: 12, title: 'Đêm nước lên', color: '#17333A',
  about: 'Trò chơi trinh thám một người chơi, chạy thẳng trong trình duyệt.',
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' fill='#17333A'/><ellipse cx='16' cy='15' rx='10' ry='8' fill='#A14B30'/><path d='M12 5.500h8M12 24.500h8M16 25v4' stroke='#E5AE48' stroke-width='2.500'/></svg>`,
  kick: 'Phố cổ ven sông, tháng 11 năm 2009',
  blurb: 'Đêm lụt, nước trong sân sâu hơn hai mét. Ông chủ nhà ở một mình trên lầu nhà sau, và sáng ra ông đã chết. Sáu người ở lầu nhà trước đều nói mình không bước ra ngoài.',
  start: 'Vào nhà số 19', enter: 'Bước lên lầu',
  how: 'Bạn tự chọn nơi để xem, người để hỏi. Tìm được gì thì Sổ tay ghi lại hết. Muốn ghép các đầu mối với nhau thì vào mục Suy luận. Bí thì hỏi chị Hạ.',
  map, mapEnd, turn: 1, mapNames: [[...at(11, 14), 'Phòng 1']], mapAlt: 'Mặt bằng lầu nhà số 19: nhà trước ở phía phố, cái sân ở giữa, phòng ông Thạnh ở nhà sau', mapNote: 'Bản vẽ của cô Quyên, vẽ xong tối 12/11/2009. Ô nhỏ bên dưới là tầng trệt nhà trước.', mapNoteTall: 'Bản vẽ của cô Quyên, vẽ xong tối 12/11/2009. Phía phố ở trên. Ô hẹp bên cạnh là tầng trệt nhà trước.',
  words: { where: 'Đi đâu?', closed: 'chưa vào được', shut: 'Chưa có lý do gì để tới đó.', opened: 'Vừa có thêm việc để làm:',
    hold: 'Hai điều này đúng là không khớp nhau. Nhưng nói ra lúc này thì {x} kịp nghĩ cách chối. Bạn giữ lại đã.', nolink: 'Bạn đặt hai thứ cạnh nhau, chưa thấy chỗ nào vướng.', finalT: 'Gian giữa, 4 giờ chiều' },
  helper: { n: 'Chị Hạ', tab: 'Chị Hạ', p: 'p-ha', role: 'Đại úy, đội điều tra công an thị xã', bio: 'Nói nhỏ, hỏi ngắn. Túi áo lúc nào cũng có giấy vụn để gấp thuyền.', count: 'nhờ chị Hạ',
    first: '“Bí hả? Tôi gợi ý được, từ xa tới gần. Lần đầu tôi chỉ hướng thôi. Tới lần thứ ba thì tôi nói gần hết, mà nói hết rồi thì mất vui.”',
    ask: ['Nhờ chị chỉ hướng', 'Nhờ chị nói rõ hơn', 'Nhờ chị nói thẳng'], third: 'Thôi tôi nói thẳng.', spent: 'Bước này chị Hạ nói hết rồi. Làm xong thì chị gợi ý bước sau.',
    done: '“Tới đây thì bạn biết nhiều hơn tôi rồi. Vào Suy luận, mở phần Buộc tội.”',
    nudge: 'Chị Hạ ghé tai bạn: “Đưa không vậy thì người ta lảng đi. Đặt nó cạnh đúng câu họ đã khai ấy.”',
    odd: 'Chị Hạ nhìn mấy đầu mối bạn ghim. “Có {n} món tôi không thấy dính gì tới câu này. Bỏ bớt đi cho chắc.”' },
};
module.exports = { ui };
