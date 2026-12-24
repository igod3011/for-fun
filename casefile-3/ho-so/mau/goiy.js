const hints = [
  { until: 'hopbanh', h: ['Bắt đầu từ cái bàn.', 'Trong phòng trà.', 'Vào Phòng trà, bấm Bàn bánh.'] },
  { until: 'q1', h: ['Có vật nào chỉ giờ không?', 'Đồng hồ trên tường.', 'Kéo giờ tới 20:15, ghim đồng hồ và lời cô Mai.'] },
  { until: 'q2', h: ['Trong bếp có ngăn tủ.', 'Xem chữ thêu.', 'Chọn bác Ba, ghim khăn tay và hộp bánh.'] },
  { until: 'alibi', h: ['Xét từng người.', 'Bác Ba phải khai lại.', 'Đối chất bác Ba với khăn tay.'] },
  { until: 'end', h: ['Đủ rồi.', 'Vào Buộc tội.', 'Bác Ba, bốc bằng tay, 20:15.'] },
];
const sai = { who: { nam: 'Cậu Nam ở ngoài cổng.', mai: 'Cô Mai đang rót nước.', meo: 'Mèo không mở được nắp hộp.' }, cach: { dia: 'Dĩa thì sạch.' }, time: { early: '{t} thì sớm quá.', late: '{t} thì muộn quá.' }, again: '“Nghĩ lại từ đầu đi,” chú Tư nói.' };
module.exports = { hints, sai };
