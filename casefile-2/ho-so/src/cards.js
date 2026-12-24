// SPOILERS. Things and papers. Statements and conclusions are in loikhai.js.
// k: vat = thing, giay = paper, loi = statement, suy = the player's own conclusion
// h: body html. y: what it meant (shown in the end recap). key: decisive. opt: nice to have.
// f: machine-readable facts for ho-so/check.js. Each one quotes the card text in q.
const M = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };

const cards = [

// ---------------- thi thể
{ id: 'khamnghiem', k: 'giay', n: 'Biên bản khám nghiệm', src: 'Bác sĩ Đoan, 8 giờ sáng 21/7',
  h: `<div class="doc typed"><h4>Khám nghiệm tại chỗ</h4>
<p>Trần Hữu Lạc, nam, 64 tuổi. Tìm thấy lúc 5 giờ 35 ở sân phơi, nằm sấp, dưới một giàn phơi đổ.</p>
<p>Chết trong khoảng 0 giờ 30 đến 2 giờ 30, đêm 20 rạng 21/7.</p>
<p>Nguyên nhân: vỡ xương sau gáy. Chỉ có một vết. Vết lõm thẳng cạnh, dài 5 cm, mép sắc. Trong vết có bột xi măng. Nạn nhân không chết ngay mà còn sống thêm vài phút.</p>
<p>Hai lòng bàn tay không trầy xước. Khuỷu tay, đầu gối cũng không.</p>
<p><b>Máu chỉ thấm vào tóc sau gáy và cổ áo phía sau.</b> Hai bên cổ, hai má, trán và ngực đều sạch, không có vệt máu chảy nào.</p></div>
<p>Bác sĩ Đoan gõ bút vào dòng cuối. “Máu chảy xuống chỗ thấp, cán bộ. Máu dồn hết ở sau gáy thì lúc còn chảy máu, ông này nằm ngửa, mặt hướng lên trời.”</p>
<p>“Nằm sấp như sáng nay thì máu phải chảy vòng xuống cổ, xuống mặt. Mặt ông sạch trơn. Giàn phơi đổ thì nó đè người ta, chứ nó đâu có lật người ta lại.”</p>`,
  y: 'Chỉ một vết ở sau gáy, thẳng cạnh, có xi măng. Máu dồn ở sau gáy mà không chảy xuống mặt: ông nằm ngửa trong lúc còn chảy máu, sau đó mới có người đặt ông nằm sấp ở sân phơi.', key: 1,
  f: [{ t: 'foundAt', at: M('05:35'), q: 'Tìm thấy lúc 5 giờ 35' },
      { t: 'deathBetween', a: M('00:30'), b: M('02:30'), q: '0 giờ 30 đến 2 giờ 30' },
      { t: 'woundEdge', len: 5, straight: 1, grit: 'xi măng', q: 'Vết lõm thẳng cạnh, dài 5 cm' },
      { t: 'diedSlowly', q: 'còn sống thêm vài phút' },
      { t: 'noDefence', q: 'Hai lòng bàn tay không trầy xước' },
      { t: 'bledSupine', q: 'Máu chỉ thấm vào tóc sau gáy và cổ áo phía sau' }] },

{ id: 'aobay', k: 'vat', n: 'Áo ông Bảy', i: 'v-aobay', src: 'Trên thi thể',
  h: `<p>Áo bà ba nâu. Vai trái và cả mảng lưng dính thạch cao, loang tới gấu áo bên phải. Thạch cao đã đông cứng, bẻ ra kêu rốp.</p>
<p>Thạch cao này <b>trắng tinh</b>.</p>
<p>Ở bả vai trái, mảng thạch cao in rõ một hàng vạch song song, <b>vạch cách vạch 2 cm</b>, hằn sâu như in bằng khuôn.</p>
<p>Bác sĩ Đoan lật áo lên soi. “Ông nằm ngửa ngay trên vũng thạch cao còn ướt, rồi nó cứng lại dưới lưng ông. Chỗ ông nằm phải có cái gì có vạch.”</p>`,
  y: 'Ông nằm ngửa trên vũng thạch cao ướt cho tới khi nó cứng, nên mảng thạch cao in luôn hàng vạch của cái nắp rãnh dưới lưng ông. Cả xưởng chỉ có một chỗ có vạch như vậy.', key: 1,
  f: [{ t: 'plasterNew', on: 'thi thể', q: 'trắng tinh' },
      { t: 'gratePrint', gap: 2, q: 'vạch cách vạch 2 cm' }] },

{ id: 'taybay', k: 'vat', n: 'Hai bàn tay ông Bảy', i: 'v-taybay', src: 'Trên thi thể',
  h: `<p>Lòng bàn tay sạch, không trầy, không dính cát. Đầu mười ngón tay và kẽ móng dính bột thạch cao trắng.</p>
<p>Mặt trong mỗi cẳng tay có <b>một vệt bầm nằm ngang, rộng đúng 3 cm</b>.</p>
<p>“Người ta ngã ngửa thì tự nhiên phải chống tay,” bác sĩ Đoan nói. “Ông này không chống. Hai tay ông đang ôm vật gì đó.”</p>
<p>Ông ấn nhẹ vào vệt bầm. “Ôm đồ nặng thì chỉ hằn đỏ rồi hết. Bầm tím vầy là vật đó bị giật mạnh.”</p>`,
  y: 'Ông ngã ngửa mà không chống tay vì đang ôm một vật nặng. Có người đã giật mạnh vật ấy, mép dưới của nó để lại hai vệt bầm.',
  f: [{ t: 'handsFull', q: 'Hai tay ông đang ôm vật gì đó' },
      { t: 'pulled', width: 3, q: 'Bầm tím vầy là vật đó bị giật mạnh', q2: ['rộng đúng 3 cm'] },
      { t: 'plasterNew', on: 'tay nạn nhân', q: 'dính bột thạch cao trắng' }] },

{ id: 'depbay', k: 'vat', n: 'Đôi dép ông Bảy', i: 'v-depbay', src: 'Dưới chân thi thể',
  h: `<p>Dép nhựa quai hậu, còn ở chân ông.</p>
<p>Kẽ đế đầy bột thạch cao trắng, đóng thành bánh.</p>
<p><b>Không có hạt cát nào</b>, trong khi sân phơi phủ cát dày tới mắt cá.</p>`,
  y: 'Đi bộ qua sân phơi thì dép phải dính cát. Đôi dép này đêm đó chưa hề chạm xuống cát sân phơi.', key: 1,
  f: [{ t: 'noSand', q: 'Không có hạt cát nào' },
      { t: 'plasterNew', on: 'dép nạn nhân', q: 'bột thạch cao trắng' }] },

{ id: 'chiabay', k: 'vat', n: 'Chìa khóa trong túi quần ông Bảy', i: 'v-chiabay', src: 'Túi quần bên phải',
  h: `<p>Một chìa khóa sắt dẹp, buộc mẩu dây chuối. Trong túi còn một mẩu bút chì và ba tờ hai nghìn đồng.</p>
<p>Thạch cao loang từ dưới lưng ra đã <b>bịt kín miệng túi rồi đông cứng</b>. Mặt thạch cao phẳng, không có dấu tay ai thọc qua. Bác sĩ Đoan phải bẻ lớp đó ra mới thò tay vào được.</p>
<p>Trong túi khô ráo. <b>Cái chìa sạch trơn</b>, không dính chút thạch cao nào.</p>
<p>Chú Mẫn nhìn là biết ngay: “Chìa tủ khuôn. Hồi nào tới giờ chú Bảy đeo nó trong người.”</p>`,
  y: 'Từ lúc thạch cao tràn ra dưới lưng ông, không ai đụng tới cái chìa này nữa. Nếu có người lấy ra dùng thì thạch cao phải có dấu tay, và chìa phải dính thạch cao.', key: 1,
  f: [{ t: 'keyInPocket', who: 'bay', q: 'Chìa tủ khuôn' },
      { t: 'pocketSealed', q: 'bịt kín miệng túi rồi đông cứng' },
      { t: 'keyClean', q: 'Cái chìa sạch trơn' }] },

// ---------------- sân phơi
{ id: 'gianphoi', k: 'vat', n: 'Giàn phơi đổ', i: 'v-gianphoi', src: 'Sân phơi',
  h: `<p>Giàn gỗ bốn tầng, cao ngang ngực, dùng để phơi hàng mộc (đồ đất đã nặn xong, chưa nung). Giàn nằm nghiêng, đè lên chân và hông ông Bảy. Không tấm ván nào chạm tới đầu ông.</p>
<p>Mép ván tròn, mòn vì dùng lâu năm, bám một lớp đất sét. Không ván nào có máu hay tóc.</p>
<p>Hai chân giàn gãy bật ra phía lối đi, chứ không sụm xuống tại chỗ.</p>
<p>Ba giàn bên cạnh còn phủ kín bạt che mưa. Tấm bạt của giàn này thì bị lật lên, <b>gấp gọn về một bên</b>.</p>`,
  y: 'Có người lật bạt rồi kéo đổ giàn về phía lối đi, sau khi mưa đã tạnh. Và giàn này không hề chạm vào đầu ông Bảy.', key: 1,
  f: [{ t: 'rackPulled', q: 'gãy bật ra phía lối đi' },
      { t: 'tarpFolded', q: 'gấp gọn về một bên' },
      { t: 'boardsClean', q: 'Không ván nào có máu hay tóc' }] },

{ id: 'catsan', k: 'vat', n: 'Chỗ cát dưới đầu', i: 'v-catsan', src: 'Sân phơi',
  h: `<p>Cát ngay dưới đầu ông Bảy sạch. Không có chỗ nào thấm máu.</p>
<p>Chú Mẫn lấy que khoét sâu xuống 4 cm. Vẫn sạch.</p>
<p>Trong khi đó vết thương sau gáy chảy nhiều máu, tóc ông bết cứng lại.</p>`,
  y: 'Vết thương ấy chảy nhiều máu. Nếu ông ngã ngay tại sân phơi thì máu phải thấm xuống cát.', key: 1,
  f: [{ t: 'noBloodAt', place: 'sanphoi', q: 'Không có chỗ nào thấm máu' }] },

{ id: 'vetbanh', k: 'vat', n: 'Vệt bánh xe trên cát', i: 'v-vetbanh', src: 'Sân phơi',
  h: `<p>Chỉ có một vệt bánh xe. Nó chạy từ lối sau lò, băng ngang sân phơi, tới đúng chỗ giàn phơi đổ rồi quay ra.</p>
<p>Vệt đi vào in sâu, cát đùn lên hai bên. Vệt đi ra nông hơn hẳn.</p>
<p>Mưa đêm qua đã đập mặt cát phẳng lì. <b>Vệt bánh xe nằm đè lên mặt cát phẳng ấy</b>, nên nó in xuống sau khi mưa tạnh.</p>
<p>Giữa lốp có một chỗ sứt bằng đầu ngón tay, cứ một vòng lại in xuống cát một lần.</p>
<p>Hai bên vệt có dấu chân người đẩy xe. Nhưng sáng nay cả nhà chạy ra chạy vào, giẫm chồng lên hết, không còn dấu nào nhìn ra hình. Vệt bánh sâu nên còn đọc được.</p>`,
  y: 'Một chiếc xe một bánh chở vật nặng vào sân rồi đi ra nhẹ hẳn, sau khi mưa đã tạnh.', key: 1,
  f: [{ t: 'trackAfterRain', q: 'nằm đè lên mặt cát phẳng ấy' },
      { t: 'barrowTrack', from: 'lo', to: 'sanphoi', q: 'chạy từ lối sau lò, băng ngang sân phơi' },
      { t: 'footprintsLost', q: 'không còn dấu nào nhìn ra hình' }] },

{ id: 'bangca', k: 'giay', n: 'Bảng phân ca lò', src: 'Dán ở cột nhà trên',
  h: `<div class="doc"><h4>Phân ca đốt lò, đêm 20 rạng 21/7</h4><ol class="log">
<li><b>19 tới 21 giờ</b><span>Tám Riềng, Năm Thắm</span></li>
<li><b>21 tới 23 giờ</b><span>Tám Riềng, Năm Thắm</span></li>
<li><b>23 tới 01 giờ</b><span>Tám Riềng, Út Nghĩa <i>(đổi ca với Hai Chương)</i></span></li>
<li><b>01 tới 03 giờ</b><span>Hai Chương, Út Nghĩa</span></li>
<li><b>03 tới 05 giờ</b><span>Tám Riềng, bà Sáu</span></li>
<li><b>05 tới 07 giờ</b><span>Tám Riềng, Út Nghĩa</span></li>
</ol><p>Cứ hai mươi phút bỏ củi một đợt. Mỗi đợt hai bó. Bỏ củi xong thì ghi sổ liền.</p></div>`,
  y: 'Từ một giờ tới ba giờ sáng, trông lò là việc của anh Hai Chương và Út Nghĩa. Lúc 5 giờ 35, cả anh Chương, bà Sáu lẫn chị Thắm đều đã hết ca.', key: 1,
  f: [{ t: 'shift', who: 'tam', a: M('19:00'), b: M('01:00'), q: '<li><b>19 tới 21 giờ</b><span>Tám Riềng, Năm Thắm', q2: ['<li><b>21 tới 23 giờ</b><span>Tám Riềng, Năm Thắm', '<li><b>23 tới 01 giờ</b><span>Tám Riềng, Út Nghĩa'] },
      { t: 'shift', who: 'tham', a: M('19:00'), b: M('23:00'), q: '<li><b>19 tới 21 giờ</b><span>Tám Riềng, Năm Thắm', q2: ['<li><b>21 tới 23 giờ</b><span>Tám Riềng, Năm Thắm'] },
      { t: 'shift', who: 'nghia', a: M('23:00'), b: M('03:00'), q: '<li><b>23 tới 01 giờ</b><span>Tám Riềng, Út Nghĩa', q2: ['<li><b>01 tới 03 giờ</b><span>Hai Chương, Út Nghĩa'] },
      { t: 'shift', who: 'chuong', a: M('01:00'), b: M('03:00'), q: '<li><b>01 tới 03 giờ</b><span>Hai Chương, Út Nghĩa', q2: [] },
      { t: 'shift', who: 'sau', a: M('03:00'), b: M('05:00'), q: '<li><b>03 tới 05 giờ</b><span>Tám Riềng, bà Sáu', q2: [] },
      { t: 'shift', who: 'tam', a: M('03:00'), b: M('07:00'), q: '<li><b>03 tới 05 giờ</b><span>Tám Riềng, bà Sáu', q2: ['<li><b>05 tới 07 giờ</b><span>Tám Riềng, Út Nghĩa'] },
      { t: 'shift', who: 'nghia', a: M('05:00'), b: M('07:00'), q: '<li><b>05 tới 07 giờ</b><span>Tám Riềng, Út Nghĩa', q2: [] },
      { t: 'stokeRate', every: 20, bundles: 2, q: 'Cứ hai mươi phút bỏ củi một đợt. Mỗi đợt hai bó' }] },

{ id: 'duongdi', k: 'giay', n: 'Thời gian đi lại trong xưởng', src: 'Chú Mẫn đi bộ thử trong lúc chờ đò',
  h: `<div class="doc"><h4>Đi bộ hết mấy phút</h4><ol class="log">
<li><b>1</b><span>nhà trên và sân phơi</span></li>
<li><b>1</b><span>nhà trên và phòng giấy</span></li>
<li><b>2</b><span>nhà trên và buồng khuôn, đi theo hiên có mái</span></li>
<li><b>2</b><span>buồng khuôn và miệng lò, cũng theo hiên có mái</span></li>
<li><b>2</b><span>sân phơi và buồng khuôn</span></li>
<li><b>2</b><span>sân phơi và miệng lò</span></li>
<li><b>1</b><span>miệng lò và nhà kho củi</span></li>
<li><b>3</b><span>buồng khuôn và nhà kho củi</span></li>
<li><b>2</b><span>miệng lò và hố tro</span></li>
<li><b>3</b><span>sân phơi và hố tro, vòng lối sau lò</span></li>
<li><b>4</b><span>miệng lò và nhà bà Mười ngoài đầu ngõ</span></li>
<li><b>3</b><span>nhà trên và nhà bà Mười ngoài đầu ngõ</span></li>
</ol><p>Đi theo hiên có mái thì không dính mưa, cũng không giẫm xuống cát sân phơi.</p></div>`,
  y: 'Cả xưởng nằm gọn trong mấy phút đi bộ. Và có một cái hiên nối nhà trên, buồng khuôn với miệng lò mà không phải bước qua sân phơi.', key: 1,
  f: [{ t: 'travel', m: { 'nhatren>sanphoi': 1, 'nhatren>phonggiay': 1, 'nhatren>buongkhuon': 2, 'buongkhuon>lo': 2, 'sanphoi>buongkhuon': 2, 'sanphoi>lo': 2, 'lo>khocui': 1, 'buongkhuon>khocui': 3, 'lo>hotro': 2, 'sanphoi>hotro': 3, 'lo>ngo': 4, 'nhatren>ngo': 3 }, q: 'nhà trên và buồng khuôn, đi theo hiên có mái' }] },

{ id: 'lamthu', k: 'giay', n: 'Chú Mẫn làm thử', src: 'Xe rùa mượn nhà bên, đẩy trên bãi đất trống',
  h: `<div class="doc"><h4>Tui làm thử, coi đồng hồ</h4><ol class="log">
<li><b>5 phút</b><span>Lấy bốn cái khuôn thạch cao trong tủ ra, lót rơm, xếp vào thùng gỗ.</span></li>
<li><b>4 phút</b><span>Đẩy xe rùa chở bao đất 60 ký, bằng quãng đường từ buồng khuôn ra sân phơi. Cửa trước buồng khuôn có ba bậc thềm, xe phải đi cửa sau, vòng lối sau lò.</span></li>
<li><b>25 phút</b><span>Xối nước, lau dọn, chở đi, kéo đổ một cái giàn, rửa xe. Một mình tui làm hết sức cũng mất <b>ít nhất 25 phút</b>. Có thêm thằng con phụ thì 18 phút.</span></li>
</ol></div>`,
  y: 'Lấy khuôn mất năm phút. Dọn dẹp rồi dựng lại cảnh tai nạn thì ít nhất hai mươi lăm phút. Hai con số này giúp tính ra giờ ông Bảy chết và khoảng giờ cần xem lại lời khai.', key: 1,
  f: [{ t: 'packMoulds', mins: 5, n: 4, q: '<b>5 phút</b><span>Lấy bốn cái khuôn thạch cao trong tủ ra, lót rơm, xếp vào thùng gỗ' },
      { t: 'deedTime', deed: 25, pair: 18, q: 'ít nhất 25 phút', q2: ['Có thêm thằng con phụ thì 18 phút'] }] },

// ---------------- lò
{ id: 'solo', k: 'giay', n: 'Sổ lò, đêm 20 rạng 21', src: 'Treo ở miệng lò',
  h: `<div class="doc"><h4>Đêm 20 rạng 21/7, bầu trước</h4><ol class="log">
<li><b>23:00</b><span>2 bó. Lỗ nhòm đỏ cam. <i>Riềng</i></span></li>
<li><b>23:20</b><span>2 bó. <i>Riềng</i></span></li>
<li><b>23:40</b><span>2 bó. <i>Nghĩa</i></span></li>
<li><b>00:00</b><span>2 bó. <i>Riềng</i></span></li>
<li><b>00:20</b><span>2 bó. <i>Riềng</i></span></li>
<li><b>00:40</b><span>2 bó. <i>Riềng</i></span></li>
<li><b>01:00</b><span>2 bó. Giao ca. <i>Chương</i></span></li>
<li><b>01:12</b><span>Cúp điện, quạt thổi tắt. <i>Chương</i></span></li>
<li><b>01:20</b><span>2 bó. <i>Chương</i></span></li>
<li><b>01:40</b><span>2 bó. <i>Chương</i></span></li>
<li><b>02:00</b><span>2 bó. Lỗ nhòm đỏ cam. <i>Chương</i></span></li>
<li><b>02:20</b><span>2 bó. <i>Chương</i></span></li>
<li><b>02:40</b><span>2 bó. <i>Chương</i></span></li>
<li><b>03:00</b><span>2 bó. Giao ca. Lửa yếu. Côn 7 bầu sau chưa ngã. <i>Riềng</i></span></li>
<li><b>03:20</b><span>3 bó. <i>Riềng</i></span></li>
</ol><p>Cộng theo sổ, từ 7 giờ tối tới 7 giờ sáng đốt hết 76 bó.</p></div>`,
  y: 'Sổ ghi đủ từng đợt củi, nhưng ba giờ sáng người lên ca lại thấy lửa yếu. Một trong hai chuyện đó không đúng.', key: 1,
  f: [{ t: 'logClaim', who: 'chuong', a: M('01:00'), b: M('03:00'), total: 76, q: 'từ 7 giờ tối tới 7 giờ sáng đốt hết 76 bó', q2: ['<b>01:00</b><span>2 bó. Giao ca. <i>Chương</i>', '<b>03:00</b><span>2 bó. Giao ca.'] },
      { t: 'cut', a: M('01:12'), q: '<b>01:12</b><span>Cúp điện, quạt thổi tắt' },
      { t: 'coneLate', q: 'Côn 7 bầu sau chưa ngã' }] },

{ id: 'netchu', k: 'giay', n: 'Ba dòng sổ cùng một nét mực', src: 'Sổ lò, soi dưới nắng',
  h: `<p>Bạn đưa trang sổ ra nắng, soi từng dòng.</p>
<p>Các dòng khác, của ai cũng vậy, đều nguệch ngoạc, mực chỗ đậm chỗ nhạt. Người ta ghi vội lúc vừa bỏ củi xong, tay còn nóng.</p>
<p>Riêng ba dòng <b>01:20, 01:40 và 02:00</b> thì chữ ngay ngắn, nét đều nhau, cùng một độ đậm. Giống như viết một hơi hết ba dòng.</p>`,
  y: 'Ba dòng ấy được ghi bù một lượt, chứ không phải bỏ củi tới đâu ghi tới đó.', key: 1,
  f: [{ t: 'logForged', n: 3, a: M('01:20'), b: M('02:00'), q: 'viết một hơi hết ba dòng', q2: ['<b>01:20, 01:40 và 02:00</b>'] }] },

{ id: 'solodem1', k: 'giay', n: 'Sổ lò, đêm đầu của mẻ', src: 'Trang trước, cùng cuốn sổ',
  h: `<div class="doc"><h4>Đêm 18 rạng 19/7, bầu trước</h4><ol class="log">
<li><b>00:20</b><span>2 bó. <i>Riềng</i></span></li>
<li><b>00:38</b><span>Cúp điện. Quạt thổi tắt. <i>Riềng</i></span></li>
<li><b>00:40</b><span>2 bó. Thổi tay bằng ống tre. <i>Riềng</i></span></li>
<li><b>01:00</b><span>2 bó. Có điện lại, cúp hết 22 phút. <i>Riềng</i></span></li>
<li><b>01:20</b><span>2 bó. Lỗ nhòm đỏ cam, lửa không tụt. <i>Riềng</i></span></li>
<li><b>01:40</b><span>2 bó. Côn 5 bầu sau ngã. <i>Riềng</i></span></li>
</ol></div>
<p>Đêm đầu cũng cúp điện, mà lửa không tụt, côn vẫn ngã.</p>`,
  y: 'Cùng cái lò, cùng chuyện cúp điện, mà đêm đầu lửa không tụt. Đêm đầu có người bỏ củi đều.', key: 1,
  f: [{ t: 'cutNoDip', mins: 22, q: 'lửa không tụt', q2: ['cúp hết 22 phút'] }] },

{ id: 'demcui', k: 'vat', n: 'Đống củi ở miệng lò', i: 'v-demcui', src: 'Đếm cùng chú Mẫn',
  h: `<p>Bảy giờ tối hôm qua, Út Nghĩa xếp đủ 120 bó cho ca đêm, chú Tám đứng đếm cùng. Bảy giờ sáng nay chú Tám chuyển sang đốt củi trong kho, đống này để nguyên.</p>
<p>Sổ lò ghi cả đêm đốt 76 bó. Vậy phải còn 44 bó.</p>
<p>Đếm đi đếm lại ba lần: <b>còn 48 bó</b>.</p>
<p>Dư bốn bó. Trong sổ thì bốn bó này đã đốt rồi.</p>`,
  y: 'Có bốn bó ghi trong sổ mà không đốt.', key: 1,
  f: [{ t: 'woodCount', start: 120, burnt: 76, should: 44, left: 48, q: 'còn 48 bó', q2: ['xếp đủ 120 bó', 'cả đêm đốt 76 bó', 'phải còn 44 bó'] }] },

{ id: 'con7', k: 'vat', n: 'Côn báo nhiệt ở bầu sau', i: 'v-con7', src: 'Lỗ nhòm bầu sau',
  h: `<p>Trong lỗ nhòm có ba cái côn, tức là ba cái chóp đất nhỏ đánh số 5, 7 và 9. Lò đủ nóng thì côn mềm ra rồi ngã xuống, số nhỏ ngã trước. Thợ nhìn côn là biết lò nóng tới đâu.</p>
<p>Côn số 5 đã ngã. <b>Côn số 7 còn đứng, mới hơi nghiêng.</b> Côn số 9 thẳng đơ.</p>
<p>Chú Tám nhìn vào rồi lắc đầu. “Theo cái đà hồi đầu đêm thì hai giờ sáng số 7 phải nằm rồi. Ba giờ tui lên ca nó còn đứng thẳng. Tui bỏ củi liên tục từ đó tới giờ nó mới chịu nghiêng.”</p>`,
  y: 'Đêm đó bầu sau thiếu nhiệt. Sổ lò có thể ghi sai, còn mấy cái côn thì không.', key: 1,
  f: [{ t: 'coneGap', q: 'Côn số 7 còn đứng' }] },

{ id: 'tramdien', k: 'giay', n: 'Giấy xác nhận của trạm điện xã', src: 'Chú Mẫn xin về lúc 10 giờ',
  h: `<div class="doc typed"><h4>Trạm điện xã Bến Chùa</h4>
<p>Đêm 20 rạng 21/7/2007, đường dây Bến Chùa mất điện từ <b>1 giờ 12</b> đến <b>1 giờ 25</b>, do một nhánh cây gãy rơi trúng dây ở ngã ba Cầu Ván.</p>
<p>Trước và sau khoảng đó có điện bình thường.</p><p class="sig">Trực ban: Hồ Văn Tiến</p></div>
<p>Mười ba phút. Cả xóm tối thui, và cái quạt thổi lò cũng đứng yên mười ba phút.</p>`,
  y: 'Mất điện là chuyện có thật, nhưng chỉ mười ba phút.', key: 1,
  f: [{ t: 'cutEnd', a: M('01:12'), b: M('01:25'), q: '1 giờ 12</b> đến <b>1 giờ 25' }] },

{ id: 'vongnghia', k: 'vat', n: 'Cái võng trong nhà kho củi', i: 'v-vongnghia', src: 'Nhà kho củi',
  h: `<p>Võng dù mắc giữa hai cột, ngay cửa kho.</p>
<p>Đầu võng phía cửa <b>ướt đẫm</b> vì mưa tạt vào. Giữa chỗ ướt có một khoảng khô, hình một người nằm co.</p>
<p>Lòng võng dính mạt vỏ cây, loại vỏ củi tràm.</p>
<p>Chú Mẫn sờ thử rồi nói: “Mưa tạt vô tới đây. Chỗ khô này là có người nằm che nó, đúng lúc đang mưa.”</p>`,
  y: 'Có người nằm võng ở đây trong lúc trời mưa, tức là khoảng một giờ tới một rưỡi sáng.',
  f: [{ t: 'hammockWet', q: 'Chỗ khô này là có người nằm che nó, đúng lúc đang mưa' }] },

{ id: 'aomua', k: 'vat', n: 'Áo mưa ni-lông sau cửa kho', i: 'v-aomua', src: 'Nhà kho củi',
  h: `<p>Áo mưa ni-lông xanh của xưởng, ai cần thì lấy. Treo sau cánh cửa kho củi.</p>
<p>Mặt ngoài khô ráo, <b>không có vệt nước mưa nào</b>. Vạt trước dính mấy đốm thạch cao trắng bằng hạt gạo.</p>`,
  y: 'Người mặc áo này vừa ở buồng khuôn ra, vạt áo còn dính thạch cao mới. Áo không dính mưa, nên người đó mặc nó sau khi mưa đã tạnh, chỉ để che mình.',
  f: [{ t: 'plasterNew', on: 'áo mưa', q: 'thạch cao trắng bằng hạt gạo' },
      { t: 'coatDry', q: 'không có vệt nước mưa nào' }] },

{ id: 'bantra', k: 'vat', n: 'Bàn nước gian giữa', i: 'v-bantra', src: 'Nhà trên',
  h: `<p>Ba cái tách còn cặn trà, một bình thủy đã cạn, một cây đèn dầu, bóng đèn còn ám khói mới.</p>
<p>Trên dĩa có một khoanh nhang muỗi, cháy hết <b>một vòng rưỡi</b> rồi có người dụi tắt.</p>
<p>Chú Mẫn đốt thử một khoanh cùng loại, coi đồng hồ: một vòng cháy hết bốn mươi phút.</p>`,
  y: 'Một vòng rưỡi là sáu mươi phút. Nhang đốt lúc mất điện, vậy tới hơn hai giờ sáng vẫn còn người ngồi ở bàn này.',
  f: [{ t: 'coil', mins: 60, turn: 40, suy: ['mins'], q: 'một vòng rưỡi', q2: ['một vòng cháy hết bốn mươi phút'] }] },

{ id: 'muadem', k: 'giay', n: 'Giờ mưa đêm qua', src: 'Chú Mẫn hỏi quanh xóm',
  h: `<div class="doc"><h4>Cơn mưa đêm 20 rạng 21/7</h4><ol class="log">
<li><b>01:05</b><span>Mưa rào đổ xuống. Nhà nào thức cũng nói vậy.</span></li>
<li><b>01:35</b><span>Tạnh hẳn. Bà Mười ngoài đầu ngõ coi đồng hồ rồi mới vô ngủ.</span></li>
</ol></div>
<p>Dưới mái kho củi, nền còn ướt sâu vào cả gang tay vì mưa tạt.</p>
<p>Ba mươi phút mưa. Cát sân phơi bị đập phẳng lì, dấu vết in trước cơn mưa đều mất sạch.</p>`,
  y: 'Mưa từ 1 giờ 05 tới 1 giờ 35. Dấu vết in trên sân phơi trước đó thì mất, in sau đó thì còn.', key: 1,
  f: [{ t: 'rain', a: M('01:05'), b: M('01:35'), q: '<li><b>01:35</b><span>Tạnh hẳn', q2: ['<li><b>01:05</b><span>Mưa rào đổ xuống'] }] },

{ id: 'bamuoi', k: 'giay', n: 'Lời bà Mười ngoài đầu ngõ', src: 'Chú Mẫn ghi lại',
  h: `<div class="doc"><h4>Bà Nguyễn Thị Mười, 71 tuổi, nhà đầu ngõ</h4>
<p>“Cúp điện là tui thức. Nóng quá, tui ra hè ngồi quạt, tạnh mưa mới vô ngủ.”</p>
<p>“Thằng Riềng có che cái nón lá chạy qua xin điếu thuốc. Nó qua lúc <b>chưa có điện lại</b>, ngồi nói chuyện với tui tới tạnh mưa mới về.”</p>
<p>“Ngõ này chỉ có một lối. Tui ngồi ngay đó, ngoài thằng Riềng ra không có ai đi vô đi ra hết.”</p></div>`,
  y: 'Bà Mười thức từ lúc mất điện tới lúc tạnh mưa. Chú Tám ngồi với bà, và không người lạ nào đi vào xưởng bằng lối ấy.', key: 1,
  f: [{ t: 'present', who: 'tam', at: 'ngo', a: M('01:25'), b: M('01:35'), ref: { a: ['cutEnd', 'tramdien', 'b'], b: ['rain', 'muadem', 'b'] }, q: 'ngồi nói chuyện với tui tới tạnh mưa mới về' },
      { t: 'noStranger', q: 'không có ai đi vô đi ra hết' }] },

// ---------------- buồng khuôn
{ id: 'beloc', k: 'vat', n: 'Bể lọc đất', i: 'v-beloc', src: 'Buồng khuôn',
  h: `<p>Bể xây xi măng, cao ngang hông, dùng để lọc đất sét. Mép bể có nẹp một thanh sắt góc cho khỏi mẻ, cạnh thẳng và sắc. Xi măng trét quanh thanh sắt đã mủn, sờ vào là dính bột.</p>
<p>Ở góc gần cửa, lớp bụi thạch cao trên mép bể bị lau sạch một đoạn chừng 40 cm. Hai bên vẫn phủ bụi.</p>
<p>Chú Mẫn soi đèn vào khe giữa thanh sắt và xi măng. Trong khe có <b>một sợi tóc bạc</b> và một vệt sẫm đã khô.</p>
<p>Bác sĩ Đoan đứng ngắm từ mép bể ra giữa phòng. “Bể cao ngang hông. Muốn gáy đập trúng mép thì phải đứng cách bể hơn một thước, rồi ngã ngửa thẳng ra sau.”</p>`,
  y: 'Gáy ông Bảy đập vào chính mép bể này. Có người đã lau mép bể nhưng không lau được trong khe.', key: 1,
  f: [{ t: 'bloodAt', place: 'buongkhuon', q: 'một vệt sẫm đã khô' },
      { t: 'weaponEdge', len: 40, straight: 1, q: 'cạnh thẳng và sắc', q2: ['một đoạn chừng 40 cm'] }] },

{ id: 'ranh', k: 'vat', n: 'Rãnh thoát nước và nắp rãnh', i: 'v-ranh', src: 'Buồng khuôn',
  h: `<p>Giữa nền buồng khuôn có một cái rãnh thoát nước, cách chân bể lọc đất chưa tới một bước, đậy bằng nắp gang. Nắp là một hàng thanh song song, <b>cách nhau đúng 2 cm</b>.</p>
<p>Cuối rãnh, thạch cao trắng lắng lại một lớp, bên dưới còn mềm. Kẽ mấy thanh ở phía gần bể còn kẹt vụn thạch cao trắng.</p>
<p>Nền chung quanh rãnh sạch hơn hẳn chỗ khác, như vừa bị xối nước.</p>`,
  y: 'Hàng vạch trên vai áo ông Bảy là do cái nắp này in lên. Có người đã xối nước rửa nền, nước cuốn thạch cao mới xuống rãnh.', key: 1,
  f: [{ t: 'grateAt', place: 'buongkhuon', gap: 2, q: 'cách nhau đúng 2 cm' },
      { t: 'floorWashed', q: 'như vừa bị xối nước' }] },

{ id: 'thungho', k: 'vat', n: 'Xô thạch cao', i: 'v-thungho', src: 'Buồng khuôn',
  h: `<p>Xô nhựa 20 lít để trộn thạch cao với nước. Thạch cao trắng còn lại đã đông cứng trong xô.</p>
<p>Mặt thạch cao <b>nghiêng hẳn một bên</b>. Xô để ngay ngắn thì mặt thạch cao phải bằng phẳng. Vậy cái xô từng bị đổ, đổ xong một lúc mới có người dựng dậy.</p>
<p>Bên hông xô có vệt thạch cao chảy tràn. Đè lên vệt ấy là <b>dấu một bàn tay phải, đủ năm ngón</b>, từ gốc bàn tay tới đầu ngón giữa dài 19,5 cm.</p>
<p>Chị Năm Thắm gõ gõ lên cục thạch cao. “Trộn xong chừng hai chục phút là nó đặc như cháo. Rót vô khuôn thì không được nữa, nhưng đổ xuống thì nó vẫn chảy thành một mảng dày. Đổ ra rồi thì <b>ít nhất hai chục phút nữa</b> nó mới cứng ngắc vầy.”</p>`,
  y: 'Xô thạch cao bị đổ rồi mới có người chụp lấy mép xô dựng dậy. Dấu tay in sau khi thạch cao đã chảy tràn, nên đó là tay của người dọn dẹp.', key: 1,
  f: [{ t: 'plasterSets', mins: 20, q: 'Đổ ra rồi thì <b>ít nhất hai chục phút nữa</b> nó mới cứng' },
      { t: 'bucketTipped', q: 'nghiêng hẳn một bên' },
      { t: 'handPrint', side: 'phải', full: 1, size: 19.5, q: 'dấu một bàn tay phải, đủ năm ngón', q2: ['dài 19,5 cm'] }] },

{ id: 'cobantay', k: 'giay', n: 'Bàn tay phải của bảy người', src: 'Chú Mẫn lấy phấn in tay cả nhà',
  h: `<div class="doc"><h4>Từ gốc bàn tay tới đầu ngón giữa</h4><ol class="log">
<li><b>Bà Sáu</b><span>16,5 cm</span></li>
<li><b>Chị Lụa</b><span>16 cm</span></li>
<li><b>Chị Thắm</b><span>17 cm</span></li>
<li><b>Út Nghĩa</b><span>17,5 cm</span></li>
<li><b>Ông Kỳ</b><span>18 cm</span></li>
<li><b>Chú Tám</b><span>19,5 cm, ngón út cụt một đốt</span></li>
<li><b>Anh Chương</b><span>19,5 cm, đủ năm ngón</span></li>
</ol></div>
<p>Chú Tám giơ bàn tay lên. “Hồi mười hai tuổi tui chẻ củi, chẻ luôn ngón tay.”</p>`,
  y: 'Chỉ hai người có bàn tay dài 19,5 cm. Chú Tám cụt ngón út, còn dấu tay trên xô thì đủ năm ngón.', key: 1,
  f: [{ t: 'hand', who: 'sau', size: 16.5, full: 1, q: '<li><b>Bà Sáu</b><span>16,5 cm</span></li>' },
      { t: 'hand', who: 'lua', size: 16, full: 1, q: '<li><b>Chị Lụa</b><span>16 cm</span></li>' },
      { t: 'hand', who: 'tham', size: 17, full: 1, q: '<li><b>Chị Thắm</b><span>17 cm</span></li>' },
      { t: 'hand', who: 'nghia', size: 17.5, full: 1, q: '<li><b>Út Nghĩa</b><span>17,5 cm</span></li>' },
      { t: 'hand', who: 'ky', size: 18, full: 1, q: '<li><b>Ông Kỳ</b><span>18 cm</span></li>' },
      { t: 'hand', who: 'tam', size: 19.5, full: 0, q: '19,5 cm, ngón út cụt một đốt' },
      { t: 'hand', who: 'chuong', size: 19.5, full: 1, q: '19,5 cm, đủ năm ngón' }] },

{ id: 'tododang', k: 'vat', n: 'Cái tô đổ thạch cao dở dang', i: 'v-tododang', src: 'Bàn đổ khuôn',
  h: `<p>Trên bàn đổ khuôn có một cái tô men nâu hoa dây. Lòng tô đổ thạch cao trắng <b>được một nửa rồi bỏ đó</b>, giờ đã cứng.</p>
<p>Chị Năm Thắm nhìn là hiểu. “Đổ thạch cao vô lòng tô, chờ cứng rồi lấy ra, là có cái khuôn mới theo cái tô đó. Mà phải đổ một lần cho đầy. Đổ nửa chừng vầy là đang làm thì có chuyện gì phải bỏ đi.”</p>`,
  y: 'Khuya hôm đó có người trộn thạch cao để đúc gấp một cái khuôn tô hoa dây mới, đang làm thì tới giờ giao ca. Vì vậy xô thạch cao mới nằm sẵn ở đó.', key: 1,
  f: [{ t: 'castingLeft', q: 'được một nửa rồi bỏ đó' }] },

{ id: 'baothachcao', k: 'vat', n: 'Hai bao thạch cao', i: 'v-baothachcao', src: 'Buồng khuôn',
  h: `<p>Góc buồng khuôn dựng hai bao thạch cao.</p>
<p><b>Bao cũ</b> để từ năm ngoái, bột bị ẩm nên <b>ngả vàng</b>, vón cục. Đống bột đổ cạnh cửa cũng ngả vàng như vậy.</p>
<p><b>Bao mới</b> rạch miệng bằng dao, bột <b>trắng tinh</b>. Hóa đơn dán trên bao đề ngày 18/7.</p>
<p>Để hai nắm bột cạnh nhau, nhìn là thấy khác ngay.</p>`,
  y: 'Xưởng có hai loại thạch cao: bao cũ ngả vàng, bao mới trắng tinh. Nhìn màu là biết vết dính từ bao nào.', key: 1,
  f: [{ t: 'twoSacks', q: 'ngả vàng' }] },

{ id: 'tukhuon', k: 'vat', n: 'Tủ khuôn', i: 'v-tukhuon', src: 'Buồng khuôn',
  h: `<p>Tủ gỗ hai cánh, bên trong chia 24 ngăn, ngăn nào cũng có số sơn đỏ. Mỗi ngăn để một cái khuôn thạch cao.</p>
<p>Sáng nay cánh tủ <b>khóa</b>. Ổ khóa còn nguyên, không có vết cạy.</p>
<p>Chú Mẫn bóp thử ổ khóa bằng tay: không ăn. “Ổ đời cũ, phải tra chìa vặn một vòng nó mới khóa.”</p>
<p>Mở ra: <b>ngăn số 9 trống.</b> Khuôn 11 nằm ở ngăn 14, khuôn 14 nằm ở ngăn 16, khuôn 16 nằm ở ngăn 11.</p>
<p>Đáy ngăn nào cũng có vệt bụi hình cái khuôn nằm lâu ngày. Ba cái khuôn kia đặt lệch khỏi vệt bụi, và cả ba đều <b>dính thạch cao trắng còn mới</b>.</p>`,
  y: 'Có bốn cái khuôn bị lấy ra. Ba cái được xếp trả vội, nhầm ngăn, sau khi xô thạch cao đã đổ. Rồi có người dùng chìa khóa tủ lại. Riêng khuôn số 9 thì mất luôn.', key: 1,
  f: [{ t: 'cabinetLocked', q: 'cánh tủ <b>khóa</b>' },
      { t: 'mouldsReturnedAfterSpill', q: 'dính thạch cao trắng còn mới' },
      { t: 'moldsMissing', n: 9, q: 'ngăn số 9 trống' }] },

{ id: 'dauchanho', k: 'vat', n: 'Dấu dép trên nền buồng khuôn', i: 'v-dauchanho', src: 'Nền buồng khuôn, sát rãnh',
  h: `<p>Nước xối rửa nền để lại một lớp thạch cao mỏng. Ai giẫm lên lúc nó còn ướt thì dấu in lại tới giờ.</p>
<p>Có hai loại dấu. Một là vệt dài của đôi dép nhựa ông Bảy: hai bàn chân bị kéo lê đi, chứ không phải bước đi.</p>
<p>Hai là dấu <b>dép rọ cao su, cỡ 42</b>, in rõ từng rãnh đế. Đế chiếc trái có <b>một miếng vá hình vuông</b>.</p>
<p>Lớp thạch cao này đã khô cứng từ lâu. Giờ giẫm lên thì nó vỡ ra, không in thêm dấu nào được nữa.</p>`,
  y: 'Người mang đôi dép rọ cỡ 42, đế trái vá miếng vuông, đã đứng trong buồng khuôn ngay sau khi nền bị xối nước.', key: 1,
  f: [{ t: 'sandalPrint', size: 42, patch: 'vuông', q: 'dép rọ cao su, cỡ 42' },
      { t: 'filmDry', q: 'không in thêm dấu nào được nữa' }] },

{ id: 'voinuoc', k: 'vat', n: 'Vòi nước', i: 'v-voinuoc', src: 'Buồng khuôn',
  h: `<p>Ống nước mềm quấn vội quanh cái móc, đầu vòi còn nhỏ giọt, van khóa chưa chặt.</p>
<p>Thợ trong xưởng đều nói cuối buổi chiều ai cũng cuộn ống lại cho gọn rồi khóa van.</p>`,
  y: 'Có người đã dùng vòi nước này sau khi cả xưởng nghỉ.',
  f: [] },

{ id: 'sokhuon', k: 'giay', n: 'Sổ khuôn', src: 'Treo bên trong tủ khuôn',
  h: `<div class="doc"><h4>Khuôn của xưởng Hữu Thành</h4><ol class="log">
<li><b>7</b><span>Tô bún, cỡ lớn</span></li>
<li><b>8</b><span>Dĩa bàn men xanh</span></li>
<li><b>9</b><span>Tô hoa dây, cỡ nhỏ. <i>Hai Chương đúc năm 2005, theo cái tô cũ của ông nội</i></span></li>
<li><b>10</b><span>Chén trà, trơn</span></li>
<li><b>11</b><span>Hũ đựng, cỡ vừa</span></li>
</ol><p>Ai mượn khuôn thì ký tên và ghi ngày.</p></div>
<p>Khuôn số 9 được mượn mười một lần trong hai năm. <b>Lần nào cũng ký H.C.</b> Lần cuối ghi ngày 1/7/2007. Khuôn 11, 14 và 16 mỗi cái cũng được mượn vài lần, cũng một chữ ký ấy.</p>`,
  y: 'Khuôn số 9 do anh Chương đúc, và chỉ một mình anh từng mượn nó. Lần cuối mới ba tuần trước.', key: 1,
  f: [{ t: 'moldUser', who: 'chuong', n: 9, q: 'Lần nào cũng ký H.C.', q2: ['Khuôn số 9 được mượn mười một lần'] },
      { t: 'mouldStillUsed', q: 'Lần cuối ghi ngày 1/7/2007' }] },

// ---------------- kho củi, xe rùa
{ id: 'xerua', k: 'vat', n: 'Xe rùa', i: 'v-xerua', src: 'Dựng sau nhà kho củi',
  h: `<p>Xe rùa một bánh, thùng tôn. Cả xưởng chỉ có một chiếc.</p>
<p>Sáng nay nó sạch bóng, thành xe còn đọng nước, trong khi đồ đạc khác trong xưởng đều đóng đất.</p>
<p>Khe giữa thành và đáy xe, chỗ giẻ lau không tới, còn <b>bột thạch cao trắng</b>.</p>
<p>Lốp xe có một chỗ sứt bằng đầu ngón tay, trùng với vết in trên cát sân phơi.</p>
<p>Mắc ở con bu-lông tay cầm là một <b>sợi tóc bạc</b>.</p>`,
  y: 'Chiếc xe duy nhất của xưởng được rửa ngay đêm đó. Nó đã chở một người tóc bạc, dính thạch cao mới.', key: 1,
  f: [{ t: 'barrowWashed', q: 'Sáng nay nó sạch bóng' },
      { t: 'plasterNew', on: 'xe rùa', q: 'bột thạch cao trắng' },
      { t: 'barrowTire', q: 'trùng với vết in trên cát sân phơi' }] },

{ id: 'ketgo', k: 'vat', n: 'Thùng gỗ sau đống đất', i: 'v-ketgo', src: 'Nhà kho củi, sau đống đất sét',
  h: `<p>Một thùng gỗ thông cũ, giấu sau đống đất sét. Hai cái quai đã sút, muốn bưng thì phải ôm từ dưới đáy. Đáy thùng đóng <b>nẹp gỗ rộng 3 cm</b>.</p>
<p>Trong thùng lót rơm. Trên rơm có bột thạch cao trắng và hai mảnh khuôn vỡ nhỏ bằng móng tay.</p>
<p>Dưới lớp rơm có một cây đèn pin vỡ kính. Thân đèn khắc chữ <b>LẠC</b>.</p>`,
  y: 'Đây là vật ông Bảy đang ôm bằng cả hai tay. Nẹp đáy thùng rộng đúng bằng hai vệt bầm trên cẳng tay ông. Có người giấu nó đi, cùng cây đèn pin của ông.', key: 1,
  f: [{ t: 'crate', width: 3, q: 'nẹp gỗ rộng 3 cm' },
      { t: 'victimTorch', q: 'Thân đèn khắc chữ <b>LẠC</b>' }] },

{ id: 'depchuong', k: 'vat', n: 'Đế dép của anh Chương', i: 'v-depchuong', src: 'Thềm nhà trên',
  h: `<p>Dép rọ cao su, cỡ 42. Đế chiếc trái thủng một lỗ, vá bằng <b>một miếng ruột xe cắt vuông</b>, khâu chỉ dù.</p>
<p>Kẽ đế đóng thạch cao <b>trắng</b>. Bám bên ngoài lớp thạch cao là cát, rồi tới tro ướt.</p>
<p>“Tro ở miệng lò thì khô queo,” chú Mẫn nói. “Tro ướt vầy chỉ có ngoài hố.”</p>
<p>Chú nhắc thêm: “Đôi này nằm ngoài thềm từ sáng. Sáu giờ mười tui tới, tui giăng dây, không ai đụng vô nữa.”</p>`,
  y: 'Đôi dép in đúng cái dấu trong buồng khuôn. Thạch cao, rồi cát, rồi tro: nó đã đi từ buồng khuôn, qua sân phơi, tới hố tro.', key: 1,
  f: [{ t: 'ownsSandal', who: 'chuong', size: 42, patch: 'vuông', q: 'một miếng ruột xe cắt vuông', q2: ['Dép rọ cao su, cỡ 42'] },
      { t: 'soleLayers', q: 'Bám bên ngoài lớp thạch cao là cát, rồi tới tro ướt' },
      { t: 'plasterNew', on: 'dép Chương', q: 'Kẽ đế đóng thạch cao <b>trắng</b>' }] },

{ id: 'deptam', k: 'vat', n: 'Đế dép của chú Tám', i: 'v-deptam', src: 'Dưới chân chú Tám',
  h: `<p>Cũng dép rọ cao su cỡ 42. Đế chiếc trái cũng nứt, nhưng chú Tám <b>khâu lại bằng dây kẽm</b>, mối kẽm lòi ra dưới đế.</p>
<p>In thử xuống đất, mối kẽm để lại một vệt ngoằn ngoèo, không ra hình vuông.</p>
<p>Kẽ đế toàn bùn ngõ, không có thạch cao.</p>`,
  y: 'Cùng cỡ, cùng kiểu, nhưng chỗ vá khác hẳn. Đôi này không in ra dấu trong buồng khuôn.', key: 1,
  f: [{ t: 'ownsSandal', who: 'tam', size: 42, patch: 'kẽm', q: 'khâu lại bằng dây kẽm', q2: ['dép rọ cao su cỡ 42'] }] },

{ id: 'depky', k: 'vat', n: 'Giày của ông Kỳ', i: 'v-depky', src: 'Buồng ông Kỳ ngủ, nhà trên',
  h: `<p>Giày da đen cỡ 40, loại đi phố.</p>
<p>Mũi giày và gót đều dính bột thạch cao, màu <b>ngả vàng</b>.</p>
<p>Chú Mẫn nhìn đôi giày, rồi nhìn sang chỗ ông Kỳ đang ngồi. Chú không nói gì.</p>`,
  y: 'Thạch cao trên giày ông Kỳ ngả vàng, tức là của bao cũ, dính từ buổi chiều. Giày cỡ 40 cũng không in ra dấu cỡ 42.', key: 1,
  f: [{ t: 'plasterOld', on: 'giày ông Kỳ', q: 'màu <b>ngả vàng</b>' },
      { t: 'ownsSandal', who: 'ky', size: 40, patch: 'giày da', q: 'Giày da đen cỡ 40' }] },

{ id: 'depkhac', k: 'giay', n: 'Giày dép của cả nhà', src: 'Chú Mẫn gom lại, để riêng ngoài thềm',
  h: `<div class="doc"><h4>Giày dép trong nhà, sáng 21/7</h4><ol class="log">
<li><b>Bà Sáu</b><span>Dép lê nhựa, cỡ 37</span></li>
<li><b>Chị Lụa</b><span>Dép quai nhựa, cỡ 36</span></li>
<li><b>Chị Thắm</b><span>Dép nhựa mỏng, cỡ 36</span></li>
<li><b>Út Nghĩa</b><span>Dép tổ ong, cỡ 39</span></li>
<li><b>Ông Kỳ</b><span>Giày da, cỡ 40</span></li>
<li><b>Chú Tám</b><span>Dép rọ cao su, cỡ 42 (chú đang mang)</span></li>
<li><b>Anh Chương</b><span>Dép rọ cao su, cỡ 42</span></li>
</ol><p>Trong nhà không có đôi thứ ba nào cỡ 42.</p></div>
<p>“Hai đôi bốn hai này đều có vá dưới đế,” chú Mẫn nói. “Cán bộ lật lên coi miếng vá.”</p>
<p>“Quần áo đêm qua của cả nhà tui cũng coi rồi,” chú nói thêm. “Ai cũng dính đất, không ai dính thạch cao trắng. Chỉ có bộ của thằng Chương là giặt rồi, vắt sau bếp còn nhỏ nước. Nó nói ra ca nóng quá nên giặt.”</p>`,
  y: 'Cả nhà chỉ có hai đôi cỡ 42, của chú Tám và của anh Chương. Phải so miếng vá dưới đế mới biết đôi nào.', key: 1,
  f: [{ t: 'ownsSandal', who: 'sau', size: 37, patch: 'khong', q: 'Dép lê nhựa, cỡ 37' },
      { t: 'ownsSandal', who: 'lua', size: 36, patch: 'khong', q: 'Dép quai nhựa, cỡ 36' },
      { t: 'ownsSandal', who: 'tham', size: 36, patch: 'khong', q: 'Dép nhựa mỏng, cỡ 36' },
      { t: 'ownsSandal', who: 'nghia', size: 39, patch: 'khong', q: 'Dép tổ ong, cỡ 39' },
      { t: 'allSandals', q: 'Trong nhà không có đôi thứ ba nào cỡ 42' }] },

// ---------------- phòng giấy
{ id: 'giayno', k: 'giay', n: 'Giấy vay tiền', src: 'Ngăn kéo bàn phòng giấy',
  h: `<div class="doc typed"><h4>Giấy vay</h4>
<p>Bà Nguyễn Thị Chiêu vay của bà Trương Thị Hoa 180.000.000đ (một trăm tám mươi triệu đồng).</p>
<p>Số tiền trên đã gồm cả tiền lời một năm. Hạn trả: 30/8/2007. Thế chấp: lò gốm và đất xưởng tại ấp Bến Chùa.</p>
<p class="sig">Ngày 30/8/2006</p></div>
<p>Tiền này đem sửa lò năm ngoái, hết sạch rồi. Xưởng bán hàng mỗi tháng chỉ lời chừng tám, chín triệu.</p>`,
  y: 'Món nợ gấp hai mươi lần tiền lời một tháng, hạn trả chỉ còn hơn một tháng. Không trả được thì mất lò.',
  f: [{ t: 'debt', sum: 180, q: '180.000.000đ' }] },

{ id: 'bienlai', k: 'giay', n: 'Ba tờ biên lai trả nợ', src: 'Kẹp cùng giấy vay',
  h: `<div class="doc"><h4>Biên lai nhận tiền</h4><ol class="log">
<li><b>5/2</b><span>15.000.000đ tiền mặt. Người nộp: Trần Hữu Chương</span></li>
<li><b>18/5</b><span>15.000.000đ tiền mặt. Người nộp: Trần Hữu Chương</span></li>
<li><b>14/7</b><span>15.000.000đ tiền mặt. Người nộp: Trần Hữu Chương</span></li>
</ol></div>
<p>Cộng lại là bốn mươi lăm triệu. Xưởng này lời mỗi tháng chỉ tám, chín triệu, mà tiền đó còn phải lo cơm nước cho cả nhà.</p>`,
  y: 'Bốn mươi lăm triệu tiền mặt đem trả nợ mà không phải tiền của xưởng.', key: 1,
  f: [{ t: 'cashIn', who: 'chuong', each: 15, total: 45, q: 'Người nộp: Trần Hữu Chương', q2: ['15.000.000đ tiền mặt', 'Cộng lại là bốn mươi lăm triệu'] }] },

{ id: 'sosach', k: 'giay', n: 'Sổ thu chi của xưởng', src: 'Phòng giấy',
  h: `<div class="doc"><h4>Thu chi từ tháng 1 tới tháng 7</h4><ol class="log">
<li><b>Thu</b><span>Bán chợ huyện, bán cho mối Sài Gòn, bán hàng dạt (đồ lỗi). Cao nhất một tháng: 31 triệu.</span></li>
<li><b>Chi</b><span>Củi, men, đất, công thợ, điện. Thấp nhất một tháng: 22 triệu.</span></li>
<li><b>Hàng dạt</b><span>Mỗi tháng được một, hai triệu.</span></li>
</ol></div>
<p>Sổ ghi rõ ràng, cộng trừ không sai đồng nào. Không có dòng nào nói tới bốn mươi lăm triệu đem trả nợ.</p>`,
  y: 'Xưởng làm chỉ đủ sống. Tiền đem trả nợ không phải lấy từ đây.',
  f: [] },

{ id: 'sotaychuong', k: 'giay', n: 'Sổ men của anh Chương', src: 'Ngăn kéo dưới cùng, phòng giấy', opt: 1,
  h: `<div class="doc"><h4>Sổ men</h4>
<p>Hơn trăm trang công thức men: tro trấu, tro rơm, vôi, đất đỏ. Trang nào cũng dán một mẩu men thử, ghi ngày và độ nóng. Người ghi phải mê lắm mới làm được vậy.</p>
<p>Trang cuối không có công thức. Chỉ có một câu chép tay:</p>
<p style="font-family:var(--hand);font-size:1.25rem">“…bàn tay của người thợ vô danh thế kỷ XVII, làm được cái đẹp mà gốm Nam Bộ đời sau không ai theo kịp.”</p>
<p>Bên dưới không viết gì thêm.</p></div>`,
  y: 'Anh Chương hiểu men hơn bất cứ ai trong xưởng. Anh đã chép lại một câu khen trong cuốn sách ảnh của ông Kỳ.',
  f: [] },

// ---------------- hố tro, bờ sông
{ id: 'manhkhuon', k: 'vat', n: 'Bao mảnh khuôn dưới hố tro', i: 'v-manhkhuon', src: 'Hố tro sau lò',
  h: `<p>Một bao xi măng cũ, vùi dưới lớp tro ướt. Tro bên trên còn tơi, mới bị xới lên.</p>
<p>Trong bao là mảnh của một cái khuôn thạch cao vỡ. Ghép lại gần đủ. Bên hông đế còn số sơn đỏ: <b>9</b>.</p>
<p>Đây là khuôn lồi, giống cái tô úp ngược. Thợ úp miếng đất lên rồi ép xuống, nên <b>lòng tô in y theo mặt khuôn</b>.</p>
<p>Mặt khuôn có một vết nứt cũ đã trám, chỗ trám hơi <b>lõm xuống</b>. Tô nào làm từ khuôn này, trong lòng cũng <b>nổi lên một đường gân</b> dài cỡ móng tay.</p>`,
  y: 'Khuôn số 9 bị vỡ và bị đem giấu ngay đêm ông Bảy chết. Tô nào làm từ khuôn này cũng có cùng một đường gân trong lòng.', key: 1,
  f: [{ t: 'moldScar', n: 9, q: 'nổi lên một đường gân', q2: ['số sơn đỏ: <b>9</b>'] }] },

{ id: 'hungam', k: 'vat', n: 'Mấy cái hũ ngâm sau buồng khuôn', i: 'v-hungam', src: 'Góc khuất sau buồng khuôn',
  h: `<p>Bốn cái hũ sành lớn, đậy nắp gỗ, xếp sau buồng khuôn, chỗ không ai đi qua.</p>
<p>Trong hũ là nước đục pha bùn sông, muối hột, trà đặc và tro bếp. Mùi tanh.</p>
<p>Hũ thứ hai ngâm <b>một cái tô men nâu</b>. Vớt lên thì men đã xỉn, rạn li ti, chân tô bám bùn cứng như đồ vớt dưới sông.</p>
<p>Trong lòng tô, từ đáy lên thành, có một <b>đường gân nổi dài cỡ móng tay</b>.</p>`,
  y: 'Có người ngâm đồ mới cho giống đồ cũ. Cái tô đang ngâm mang đúng đường gân của khuôn số 9.', key: 1,
  f: [{ t: 'ageingJar', q: 'men đã xỉn, rạn li ti, chân tô bám bùn cứng như đồ vớt dưới sông' },
      { t: 'scarOnBowl', q: 'đường gân nổi dài cỡ móng tay' }] },

{ id: 'benso', k: 'vat', n: 'Bến đò và chiếc ghe của ông Kỳ', i: 'v-benso', src: 'Bờ sông sau lò',
  h: `<p>Ghe máy của ông Kỳ buộc ở cọc bến. Anh lái ghe tên Thiện ngủ trong khoang suốt đêm. Anh đi chân đất, dưới ghe không có đôi dép nào.</p>
<p>“Ghe không rời bến, cũng <b>không có chiếc nào khác cặp vô</b>,” anh nói. “Có ghe vô là sóng vỗ, thế nào tui cũng biết. Chừng hai giờ tui nghe ai múc nước trên bờ. Tui tưởng thợ lò rửa đồ.”</p>
<p>Trong khoang có hai thùng hàng đã đóng nắp, dán giấy “HÀNG DỄ VỠ”.</p>`,
  y: 'Đêm đó không có ghe nào tới bến. Khoảng hai giờ có người múc nước sông, ngay cạnh hố tro.',
  f: [{ t: 'boatStayed', who: 'ky', q: 'Ghe không rời bến' },
      { t: 'noBoat', q: 'không có chiếc nào khác cặp vô' }] },

// ---------------- buồng ông Bảy
{ id: 'sotaybay', k: 'giay', n: 'Cuốn sổ của ông Bảy', src: 'Dưới gối, buồng ông Bảy',
  h: `<div class="doc"><h4>Ghi chép</h4><ol class="log">
<li><b>2/6</b><span>Lên nhà ông Kỳ thấy một cái tô hoa dây. Ổng nói đồ vớt tàu đắm, thế kỷ XVII. Tôi cầm lên coi. Trong lòng tô có cái gân.</span></li>
<li><b>14/6</b><span>Về soi lại khuôn số 9. Đúng cái gân đó.</span></li>
<li><b>28/6</b><span>Hỏi thằng Chương. Nó nói nó làm mấy cái bán chợ, ai mua đi bán lại sao nó không biết. Tôi muốn tin nó.</span></li>
<li><b>12/7</b><span>Sau buồng khuôn có bốn cái hũ. Tôi mở ra coi. Hết tin nó rồi.</span></li>
<li><b>19/7</b><span>Xin được cuốn sách ảnh. Trang 44.</span></li>
<li><b>20/7</b><span>Nói với nó một lần nữa. Nó không chịu ngưng thì sáng mai tôi đem mấy cái khuôn nó hay mượn lên huyện.</span></li>
</ol></div>`,
  y: 'Trong bảy tuần, ông Bảy phát hiện chuyện này nhờ một đường gân trong lòng cái tô. Ông định sáng 21 đem khuôn lên huyện.', key: 1,
  f: [{ t: 'victimKnew', q: 'Hết tin nó rồi' },
      { t: 'victimPlan', q: 'sáng mai tôi đem mấy cái khuôn nó hay mượn lên huyện' }] },

{ id: 'tomau', k: 'vat', n: 'Cái tô ông Bảy giấu dưới gầm giường', i: 'v-tomau', src: 'Buồng ông Bảy',
  h: `<p>Một cái tô men nâu hoa dây, gói giấy báo, nhét dưới gầm giường cùng mấy cái lọ hỏng.</p>
<p>Tô còn mới tinh, men chưa rạn, chân tô sạch.</p>
<p>Trong lòng tô có <b>đường gân nổi</b>, chạy từ đáy lên thành.</p>
<p>Lật đáy lên có vết bút chì mờ: “ra lò 14/7”.</p>`,
  y: 'Ông Bảy giữ sẵn một cái tô mới ra lò để đối chiếu. Cùng khuôn, cùng đường gân, chỉ khác là chưa ngâm.', key: 1,
  f: [{ t: 'scarOnBowl', q: 'đường gân nổi' },
      { t: 'mouldStillUsed', q: 'ra lò 14/7' }] },

// ---------------- phong bì của chị Lụa (chương 4)
{ id: 'sachanh', k: 'giay', n: 'Sách ảnh, trang 44', src: 'Phong bì chị Lụa giữ',
  h: `<div class="doc typed"><h4>Gốm Nam Bộ, sưu tập Vũ Đình (2006), trang 44</h4>
<p>Ảnh một cái tô men nâu hoa dây, chụp nghiêng và chụp lòng tô.</p>
<p>Chú thích: <i>“Tô men nâu hoa dây, thế kỷ XVII, vớt tại vùng biển Nam Bộ. Hiện vật quý của sưu tập.”</i></p>
<p>Trong lòng tô, ngay chỗ sáng nhất, có một đường gân nổi dài cỡ móng tay.</p>
<p>Ông Bảy khoanh bút chì quanh đường gân ấy và ghi bên lề: <i>“coi cái gân này”</i>.</p>
<p>Lời tựa ở trang 5 có một câu được gạch chân hai lần: <i>“…bàn tay của người thợ vô danh thế kỷ XVII, làm được cái đẹp mà gốm Nam Bộ đời sau không ai theo kịp.”</i></p></div>`,
  y: 'Một món “đồ cổ thế kỷ XVII” in trong sách lại có đúng đường gân của khuôn số 9 trong xưởng này.', key: 1,
  f: [{ t: 'catalogueScar', q: 'một đường gân nổi dài cỡ móng tay' }] },

{ id: 'thubaotang', k: 'giay', n: 'Lá thư chưa viết xong', src: 'Phong bì chị Lụa giữ',
  h: `<div class="doc"><h4>Kính gửi Phòng Văn hóa huyện</h4>
<p>Tôi tên Trần Hữu Lạc, thợ cả lò gốm Hữu Thành, ấp Bến Chùa.</p>
<p>Tôi xin báo một việc. Mấy món gốm ông Vũ Đình Kỳ nói là đồ cổ vớt tàu đắm thật ra là đồ mới. Cái tô in ở trang 44 cuốn sách ảnh của ông là một trong số đó. Nó ra từ khuôn số 9 của xưởng tôi. Tôi biết chắc, vì cái khuôn đó do chính tay cháu tôi</p>
<p>(Thư dừng ở đây. Góc trên đề ngày 20/7/2007.)</p></div>`,
  y: 'Ông Bảy viết lá thư này ngay ngày cuối cùng, tới chữ “cháu tôi” thì dừng lại.', key: 1,
  f: [{ t: 'victimWriting', q: 'Góc trên đề ngày 20/7/2007' }] },

{ id: 'biennhan', k: 'giay', n: 'Biên nhận của ông Kỳ', src: 'Ông Kỳ đưa ra',
  h: `<div class="doc"><h4>Biên nhận</h4>
<p>Tôi, Vũ Đình Kỳ, nhận của anh T.H.C sáu món gốm, giao tại Bến Chùa.</p>
<p>Đưa trước: 40.000.000đ. Phần còn lại 140.000.000đ trả sau khi bán, <b>chậm nhất ngày 20/8/2007</b>.</p>
<p class="sig">Ngày 12/5/2007, Vũ Đình Kỳ</p></div>
<p>Ông Kỳ đặt tờ giấy xuống bàn, vuốt phẳng. “Giấy viết hai bản, anh ta một bản, tôi một bản. Nghề tôi phải vậy.”</p>`,
  y: 'Sáu món gốm giá một trăm tám mươi triệu, đúng bằng món nợ. Người bán ghi tắt là T.H.C, ở ngay xưởng này. Tiền còn lại tới tháng tám mới có.', key: 1,
  f: [{ t: 'receipt', who: 'chuong', paid: 40, rest: 140, q: 'nhận của anh T.H.C sáu món gốm', q2: ['Đưa trước: 40.000.000đ', 'Phần còn lại 140.000.000đ'] }] },

...require('./loikhai.js').cards,
];

module.exports = { cards };
