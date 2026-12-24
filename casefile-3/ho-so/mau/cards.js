// An invented mini case. It exists only to test the engine and to show the shapes of hop-dong.md.
const M = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };
const cards = [
  { id: 'giaomoi', k: 'giay', n: 'Giấy mời dự tiệc', src: 'Ban tổ chức đưa', h: `<div class="doc letter"><h4>Giấy mời</h4><p>Kính mời ông bà tới dự tiệc trà, 19 giờ, thứ bảy.</p><p class="sig">Ban tổ chức</p></div>`, y: 'Bữa tiệc bắt đầu lúc 19 giờ.' },
  { id: 'hopbanh', k: 'vat', n: 'Hộp bánh trống', i: 'v-hopbanh', src: 'Trên bàn', h: `<p>Hộp thiếc còn vụn bánh. Nắp hộp dính <b>một vệt mứt dâu</b>.</p>`, y: 'Người lấy bánh có mứt trên tay.', key: 1, f: [{ t: 'jam', q: 'một vệt mứt dâu' }] },
  { id: 'dongho', k: 'vat', n: 'Đồng hồ quả lắc', src: 'Trên tường', h: `<p>Đồng hồ đứng lúc 20 giờ 15. Ai đó đã va vào nó.</p>`, y: 'Bánh mất lúc 20 giờ 15.', key: 1 },
  { id: 'lichtruc', k: 'giay', n: 'Bảng chia việc', src: 'Dán trên cửa bếp', h: `<div class="doc typed"><h4>Tối thứ bảy</h4><ol class="log"><li><b>19 giờ</b><span>Cậu Nam rót trà.</span></li><li><b>20 giờ</b><span>Cô Mai cắt bánh.</span></li></ol></div>`, y: '20 giờ cô Mai có mặt ở bàn bánh.' },
  { id: 'khantay', k: 'vat', n: 'Khăn tay lấm mứt', i: 'v-khantay', src: 'Trong ngăn tủ', h: `<p>Khăn tay thêu chữ B, lấm mứt dâu còn ướt.</p>`, y: 'Khăn của bác Ba.', key: 1 },
  { id: 'tinnhan', k: 'giay', n: 'Tin nhắn của cậu Nam', src: 'Điện thoại của cậu Nam', h: `<div class="doc phone"><h4>20:12</h4><p>Con ra cổng đón khách nha.</p><p class="me">Ừ, ra lẹ đi.</p></div>`, y: 'Lúc 20 giờ 12 cậu Nam ở ngoài cổng.' },
];
module.exports = { cards };
