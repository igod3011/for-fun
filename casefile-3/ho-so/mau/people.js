const people = [
  { id: 'nam', n: 'Cậu Nam', x: 'cậu', full: 'Nguyễn Văn Nam, 19 tuổi', role: 'Người rót trà', bio: 'Nhanh nhẹn, hay cười.', hello: 'Cậu lau tay vào tạp dề.', m: 'binh',
    topics: [{ id: 't1', q: 'Tối đó em ở đâu?', a: 'Cậu nghĩ một chút.', gives: ['nam1'], m: 'binh' }, { id: 't2', q: 'Ai còn ở trong phòng?', needs: 'dongho', a: '“Bác Ba với cô Mai.”', m: 'binh' }, { id: 't3', q: 'Cho xem điện thoại được không?', needs: 'nam1', a: 'Cậu đưa điện thoại ra.', gives: ['tinnhan'], m: 'canh' }],
    breaks: [], holds: {}, show: { hopbanh: '“Hộp này lúc con rót trà còn đầy mà.”' }, no: ['“Con không biết món này.”', 'Cậu lắc đầu.'] },
  { id: 'mai', n: 'Cô Mai', x: 'cô', full: 'Trần Thị Mai, 34 tuổi', role: 'Người cắt bánh', bio: 'Kỹ tính.', hello: 'Cô đang xếp dĩa.', m: 'canh',
    topics: [{ id: 't1', q: 'Cô cắt bánh lúc mấy giờ?', a: 'Cô nhìn lên đồng hồ.', gives: ['mai1'], m: 'binh' }],
    breaks: [], holds: { mai1: ['s2'] }, show: {}, no: ['“Tôi chỉ lo phần bánh.”', '“Hỏi người khác đi.”'] },
  { id: 'ba', n: 'Bác Ba', x: 'bác', full: 'Lê Văn Ba, 61 tuổi', role: 'Khách', bio: 'Mê đồ ngọt.', hello: 'Bác gấp tờ báo lại.', m: 'binh',
    hi: [{ needs: 'x:ba1', a: 'Bác không nhìn bạn nữa.', m: 'canh' }],
    topics: [{ id: 't1', q: 'Tối đó bác làm gì?', a: 'Bác hắng giọng.', gives: ['ba1'], m: 'binh' }],
    breaks: [{ on: 'ba1', with: ['khantay', 's2'], gives: ['ba2'], m: 'vo', a: 'Bác nhìn cái khăn, mặt đỏ lên.', near: { dongho: '“Đồng hồ đứng thì liên quan gì tới tôi?”' } }],
    holds: { ba1: ['s1'] }, near: { ba2: { hopbanh: '“Tôi đã nói là có đứng dậy rồi.”' } }, them: [{ needs: 'x:ba1', t: 'Có rời ghế trong lúc tiệc.' }], show: { hopbanh: { a: '“Ai mà ăn hết vậy?”', m: 'cai' } }, no: ['Bác nhún vai.', '“Cái này lạ quá.”'] },
];
module.exports = { people };
