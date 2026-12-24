const M = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };
const scenes = [
  { id: 'phongtra', n: 'Phòng trà', ch: 1, x: 30, y: 60, lab: 'b', intro: 'Bàn dài, sáu cái ghế.', spots: [
    { x: 40, y: 60, l: 'Bàn bánh', t: 'Trên bàn có một hộp thiếc.', g: ['hopbanh'], more: [{ l: 'Nhìn đồng hồ trên tường', g: ['dongho'], t: 'Quả lắc không chạy.' }] },
    { x: 75, y: 30, l: 'Bức tranh', t: 'Một bức tranh cũ. Không có gì lạ.' }] },
  { id: 'bep', n: 'Bếp', ch: 1, x: 70, y: 40, lab: 't', intro: 'Bếp nhỏ, gọn.', spots: [
    { x: 30, y: 30, l: 'Cửa bếp', t: 'Có một tờ giấy dán ngang tầm mắt.', g: ['lichtruc'] },
    { x: 60, y: 70, l: 'Ngăn tủ', needs: 'ch2', t: 'Ngăn tủ khép hờ.', type: 'quan-sat', qs: 'tu', g: ['khantay'] }] },
  { id: 'kho', n: 'Kho', ch: 2, sub: 1, x: 70, y: 40, shut: 'Kho đang khóa.', intro: 'Tối và bụi.', alt: { needs: 'ba2', suffix: '-sang' }, spots: [{ x: 50, y: 50, l: 'Kệ', t: 'Kệ trống.' }] },
];
const chapters = [{ n: 1, t: 'Hộp bánh trống', x: ['Tám giờ tối, hộp bánh trống trơn.'], g: ['giaomoi'] }, { n: 2, t: 'Vệt mứt', x: ['Giờ thì bạn biết lúc nào.'] }, { n: 3, t: 'Chữ B', x: ['Chỉ còn phải nói ra.'] }];
const questions = [
  { id: 'q1', ch: 1, n: 'Bánh bị lấy lúc mấy giờ?', p: 'Tìm một mốc giờ chắc chắn.', ans: { type: 'time', min: '19:00', max: '21:00', ok: ['20:10', '20:20'] }, early: 'Lúc đó bánh vẫn còn.', late: 'Lúc đó hộp đã trống.', need: [['dongho'], ['mai1', 'lichtruc']], extra: ['hopbanh'], miss: ['Còn thiếu một thứ chỉ giờ.', 'Còn thiếu lời của người thấy bánh sau cùng.'], g: ['s1'], open: 2, done: 'Bánh bị lấy lúc 20 giờ 15.' },
  { id: 'q2', ch: 2, n: 'Khăn tay là của ai?', p: 'Nhìn chữ thêu.', ans: { opts: 'people', ok: ['ba'] }, wrongAns: 'Chữ thêu không phải tên người này.', need: [['khantay'], ['hopbanh']], miss: ['Cần chính cái khăn.', 'Cần thứ cũng dính mứt.'], g: ['s2'], open: 3, openNeeds: ['q1'], done: 'Khăn tay là của bác Ba.' },
];
const board = { t0: '19:30', t1: '20:30', a: '20:10', b: '20:20', needs: 'q1', lock: 'Phải biết giờ trước.', t: 'Từ 20 giờ 10 tới 20 giờ 20, mỗi người ở đâu?', legend: { s: 'giờ người đó khai', w: 'giờ cần xem' } };
const alibis = [
  { who: 'nam', ok: true, claim: 'Ra cổng.', seg: [['20:10', '20:30']], need: [['nam1'], ['tinnhan']], miss: ['Cần lời cậu.', 'Cần thứ làm chứng.'], wrong: 'Tin nhắn khớp với lời cậu.', done: 'Cậu ở ngoài cổng.' },
  { who: 'mai', ok: true, claim: 'Cắt bánh, rót nước.', seg: [['19:50', '20:20']], need: [['mai1'], ['lichtruc']], miss: ['Cần lời cô.', 'Cần bảng chia việc.'], wrong: 'Bảng chia việc khớp với lời cô.', done: 'Cô làm đúng việc của mình.' },
  { who: 'ba', ok: false, claim: 'Ngồi đọc báo.', seg: [['19:30', '20:30']], first: 'Phải hỏi lại bác Ba trước.', claim2: ['ba2', 'Có đứng dậy một chút.'], need: [['ba2'], ['khantay']], miss: ['Cần lời khai lại.', 'Cần cái khăn.'], wrong: 'Bác đã tự nói là có đứng dậy.', done: 'Bác rời ghế đúng lúc đó.' },
];
const accuse = { needs: ['q1', 'q2'], lock: 'Hãy trả lời hết câu hỏi trước.', fields: [
  { id: 'who', l: 'Ai lấy bánh?', short: 'người lấy bánh', type: 'people', more: [['meo', 'Con mèo']], ok: 'ba' },
  { id: 'cach', l: 'Lấy bằng cách nào?', short: 'cách lấy', opts: [['tay', 'Bốc bằng tay'], ['dia', 'Dùng dĩa']], ok: 'tay' },
  { id: 'time', l: 'Lúc mấy giờ?', short: 'giờ', type: 'time', min: '19:00', max: '21:00', ok: ['20:10', '20:20'] }], order: ['time', 'cach', 'who'],
  cards: { vat: { l: 'Bằng chứng về người lấy', short: 'bằng chứng về người lấy', ok: ['khantay', 's2'], no: '“{c}” chưa nói được là ai.' } } };
module.exports = { scenes, chapters, questions, board, alibis, accuse };
