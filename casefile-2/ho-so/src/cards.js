// SPOILERS. Every clue the player can hold.
// k: vat = thing, giay = paper, loi = statement, suy = the player's own conclusion
// h: body html. y: what it meant (shown in the end recap). key: decisive. opt: nice to have.
// f: machine-readable facts for ho-so/check.js. Each one quotes the card text in q.
const M = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };

const cards = [

// ---------------- thi thể
{ id: 'khamnghiem', k: 'giay', n: 'Biên bản khám nghiệm', src: 'Bác sĩ Đoan, 8 giờ sáng 21/7',
  h: `<div class="doc typed"><h4>Khám nghiệm tại chỗ</h4>
<p>Trần Hữu Lạc, nam, 64 tuổi. Tìm thấy lúc 5 giờ 35 ở sân phơi, nằm sấp, dưới một giàn phơi đổ.</p>
<p>Chết trong khoảng 0 giờ 30 đến 2 giờ 30 đêm 20 rạng 21/7.</p>
<p>Nguyên nhân: vỡ xương sau gáy. Chỉ có một vết. Vết lõm thẳng cạnh, dài 9 phân, mép sắc. Trong vết có bột xi măng và cát mịn.</p>
<p>Hai bàn tay không xây xát. Móng tay, khuỷu tay, đầu gối đều không có vết chống đỡ.</p>
<p><b>Máu chỉ thấm vào tóc sau gáy và cổ áo phía sau.</b> Hai bên cổ, hai má, trán và ngực đều sạch, không có một vệt máu chảy nào.</p></div>
<p>Bác sĩ Đoan gõ bút vào dòng cuối. “Máu chảy xuôi theo chiều người nằm, cán bộ. Máu đọng hết ở sau gáy nghĩa là lúc còn chảy máu, ông này nằm ngửa, mặt hướng lên trời.”</p>
<p>“Nằm sấp như sáng nay thì máu phải chảy vòng xuống hai bên cổ, xuống mặt. Mặt ông sạch trơn. Mà giàn phơi đổ thì đổ, chứ nó không lật người ta.”</p>`,
  y: 'Một nhát duy nhất vào sau gáy, mép thẳng, có xi măng. Máu chỉ đọng ở sau gáy chứ không chảy xuống mặt, nghĩa là ông nằm ngửa trong lúc còn chảy máu, rồi mới có người đặt ông nằm sấp xuống sân phơi.', key: 1,
  f: [{ t: 'deathBetween', a: M('00:30'), b: M('02:30'), q: '0 giờ 30 đến 2 giờ 30' },
      { t: 'woundEdge', len: 9, grit: 'xi măng', q: 'Vết lõm thẳng cạnh, dài 9 phân' },
      { t: 'noDefence', q: 'không có vết chống đỡ' },
      { t: 'bledSupine', q: 'Máu chỉ thấm vào tóc sau gáy và cổ áo phía sau' }] },

{ id: 'aobay', k: 'vat', n: 'Áo ông Bảy', i: 'v-aobay', src: 'Trên thi thể',
  h: `<p>Áo bà ba nâu, vai trái và cả mảng lưng dính thạch cao. Thạch cao đã đông cứng, bẻ ra kêu rốp.</p>
<p>Thạch cao này <b>trắng tinh</b>, không ngả vàng.</p>
<p>Ở bả vai trái, mảng thạch cao in rõ một hàng vạch song song, vạch cách vạch hai phân, hằn sâu như cái khuôn.</p>
<p>Bác sĩ Đoan lật áo lên soi. “Hồ ướt đổ lên người rồi nó cứng tại chỗ. Lúc cứng thì ông ấy đang nằm ngửa, lưng đè lên cái gì có vạch.”</p>`,
  y: 'Thạch cao ướt đổ lên lưng ông rồi đông lại ngay trên người, in cả vằn của thứ ông đang nằm đè lên. Cả xưởng chỉ có một chỗ có vạch cách nhau hai phân.', key: 1,
  f: [{ t: 'plasterNew', on: 'thi thể', q: 'trắng tinh' },
      { t: 'gratePrint', gap: 2, q: 'vạch cách vạch hai phân' }] },

{ id: 'taybay', k: 'vat', n: 'Hai bàn tay ông Bảy', i: 'v-taybay', src: 'Trên thi thể',
  h: `<p>Lòng bàn tay sạch, không trầy, không dính cát.</p>
<p>Đầu mười ngón tay và kẽ móng đều dính bột thạch cao trắng.</p>
<p>Mặt trong hai cẳng tay có hai vệt bầm dài, nằm ngang, cách nhau chừng một gang rưỡi.</p>
<p>“Người ta ngã ngửa thì theo phản xạ phải chống tay,” bác sĩ Đoan nói. “Ông này không chống. Hoặc hai tay đang bận bưng thứ gì, hoặc có ai giữ.”</p>`,
  y: 'Ông ngã ngửa mà không chống tay, vì hai tay đang bưng một vật nặng. Hai vệt bầm ngang cẳng tay là chỗ vật ấy tì vào.',
  f: [{ t: 'handsFull', q: 'hai tay đang bận bưng thứ gì' },
      { t: 'plasterNew', on: 'tay nạn nhân', q: 'dính bột thạch cao trắng' }] },

{ id: 'depbay', k: 'vat', n: 'Đôi dép ông Bảy', i: 'v-depbay', src: 'Dưới chân thi thể',
  h: `<p>Dép nhựa quai hậu, còn ở chân ông.</p>
<p>Kẽ đế đầy bột thạch cao trắng, đóng thành bánh.</p>
<p>Không có hạt cát nào. Sân phơi thì phủ một lớp cát dày tới mắt cá.</p>`,
  y: 'Đi bộ qua sân phơi thì không thể không dính cát. Đôi dép này chưa từng bước vào sân phơi đêm qua.', key: 1,
  f: [{ t: 'noSand', q: 'Không có hạt cát nào' },
      { t: 'plasterNew', on: 'dép nạn nhân', q: 'bột thạch cao trắng' }] },

{ id: 'chiabay', k: 'vat', n: 'Chìa khóa trong túi quần ông Bảy', i: 'v-chiabay', src: 'Túi quần phải',
  h: `<p>Một chìa khóa sắt dẹp, có buộc một mẩu dây chuối. Chú Mẫn thử ngay: nó mở ổ khóa tủ khuôn.</p>
<p>Cùng túi còn một mẩu bút chì thợ và ba tờ giấy bạc hai nghìn.</p>`,
  y: 'Chìa của thợ cả vẫn nằm trong túi ông. Nếu tủ khuôn sáng nay khóa, thì người khóa nó không dùng chìa này.', key: 1,
  f: [{ t: 'keyInPocket', who: 'bay', q: 'nó mở ổ khóa tủ khuôn' }] },

// ---------------- sân phơi
{ id: 'gianphoi', k: 'vat', n: 'Giàn phơi đổ', i: 'v-gianphoi', src: 'Sân phơi',
  h: `<p>Giàn gỗ bốn tầng, cao ngang ngực, dùng để phơi hàng mộc. Nó nằm nghiêng, đè lên chân và hông ông Bảy. Không tấm ván nào chạm tới đầu ông.</p>
<p>Mép ván nào cũng bám một lớp đất sét ướt, tròn mòn vì dùng lâu năm. Không ván nào có máu hay tóc.</p>
<p>Hai chân giàn gãy bật ra phía trước, về phía lối đi, chứ không sụm xuống.</p>
<p>Hàng mộc trên giàn rơi xuống nhưng nằm thành một vệt gọn, vỡ có vài cái.</p>`,
  y: 'Giàn này bị kéo đổ từ phía lối đi, chứ không tự sụm. Và nó không hề chạm vào đầu ông Bảy.', key: 1,
  f: [{ t: 'rackPulled', q: 'gãy bật ra phía trước' },
      { t: 'boardsClean', q: 'Không ván nào có máu hay tóc' }] },

{ id: 'catsan', k: 'vat', n: 'Chỗ cát dưới đầu', i: 'v-catsan', src: 'Sân phơi',
  h: `<p>Cát ngay dưới đầu ông Bảy sạch. Không có vũng thấm, không có hạt cát nào đỏ.</p>
<p>Chú Mẫn lấy que khoét sâu xuống bốn phân. Vẫn sạch.</p>
<p>Vết thương sau gáy thì rộng, máu khô bám quanh mép, tóc sau gáy bết cứng lại.</p>`,
  y: 'Vết thương ấy chảy nhiều máu. Nếu ông ngã ngay tại sân phơi thì máu phải thấm xuống cát, nằm ngửa hay nằm sấp cũng vậy.', key: 1,
  f: [{ t: 'noBloodAt', place: 'sanphoi', q: 'Không có vũng thấm' }] },

{ id: 'vetbanh', k: 'vat', n: 'Vệt bánh xe trên cát', i: 'v-vetbanh', src: 'Sân phơi',
  h: `<p>Một vệt bánh xe độc nhất chạy từ lối sau lò, băng ngang sân phơi, tới đúng chỗ giàn phơi đổ, rồi quay ra.</p>
<p>Vệt đi vào in sâu, hai bên cát bị đùn lên. Vệt đi ra nông hơn hẳn.</p>
<p>Mưa đêm qua đã đập mặt cát phẳng lì. <b>Vệt bánh xe nằm đè lên mặt cát phẳng ấy</b>, nên nó được in sau khi mưa tạnh.</p>
<p>Giữa lốp có một chỗ sứt bằng đầu ngón tay, cứ một vòng lại in xuống cát một lần.</p>`,
  y: 'Một chiếc xe một bánh chở thứ gì rất nặng vào sân rồi đi ra nhẹ bỗng, sau khi mưa đã tạnh.', key: 1,
  f: [{ t: 'trackAfterRain', q: 'nằm đè lên mặt cát phẳng ấy' },
      { t: 'barrowTrack', from: 'lo', to: 'sanphoi', q: 'từ lối sau lò, băng ngang sân phơi' }] },

{ id: 'bangca', k: 'giay', n: 'Bảng phân ca lò', src: 'Dán ở cột nhà trên',
  h: `<div class="doc"><h4>Mẻ lò tháng 7 — phân ca</h4><ol class="log">
<li><b>19–21</b><span>Tám Riềng, Năm Thắm</span></li>
<li><b>21–23</b><span>Tám Riềng, Năm Thắm</span></li>
<li><b>23–01</b><span>Tám Riềng, Út Nghĩa <i>(Nghĩa đổi ca với Hai Chương)</i></span></li>
<li><b>01–03</b><span>Hai Chương, Út Nghĩa</span></li>
<li><b>03–05</b><span>Tám Riềng, bà Sáu</span></li>
<li><b>05–07</b><span>Hai Chương, Năm Thắm</span></li>
</ol><p>Cứ hai mươi phút tiếp một đợt củi. Mỗi đợt hai bó. Ghi sổ ngay sau khi tiếp.</p></div>
<p>Chữ viết bảng này là chữ anh Hai Chương.</p>`,
  y: 'Từ 1 giờ tới 3 giờ sáng, cái lò thuộc về Hai Chương và Út Nghĩa. Không ai khác có việc gì ở đó.', key: 1,
  f: [{ t: 'shift', who: 'chuong', a: M('01:00'), b: M('03:00'), q: '<li><b>01–03</b><span>Hai Chương, Út Nghĩa</span></li>' },
      { t: 'stokeRate', every: 20, bundles: 2, q: 'Cứ hai mươi phút tiếp một đợt củi. Mỗi đợt hai bó' }] },

{ id: 'duongdi', k: 'giay', n: 'Sơ đồ xưởng và thời gian đi lại', src: 'Chú Mẫn đo bằng bước chân, 9 giờ sáng',
  h: `<div class="doc"><h4>Đi bộ trong xưởng, tính bằng phút</h4><ol class="log">
<li><b>1</b><span>nhà trên → sân phơi</span></li>
<li><b>1</b><span>nhà trên → phòng giấy (liền vách)</span></li>
<li><b>2</b><span>sân phơi → buồng khuôn</span></li>
<li><b>2</b><span>sân phơi → miệng lò</span></li>
<li><b>2</b><span>miệng lò → buồng khuôn</span></li>
<li><b>1</b><span>miệng lò → nhà kho củi</span></li>
<li><b>2</b><span>miệng lò → hố tro, bờ sông</span></li>
<li><b>3</b><span>sân phơi → hố tro (vòng lối sau lò)</span></li>
<li><b>4</b><span>miệng lò → nhà bà Mười ngoài ngõ</span></li>
<li><b>2</b><span>nhà trên → buồng khuôn (theo hiên có mái, không bước xuống sân phơi)</span></li>
<li><b>3</b><span>nhà trên → nhà bà Mười ngoài ngõ</span></li>
</ol><p>Đẩy xe rùa có người nằm trong, từ buồng khuôn ra sân phơi: 4 phút một lượt. Chú Mẫn thử với một bao đất 60 ký.</p>
<p>Dọn hiện trường, chở xác, kéo đổ giàn phơi, rửa xe: <b>ít nhất 25 phút</b>. Hai người làm cùng vẫn mất 18 phút.</p></div>`,
  y: 'Cả xưởng nằm gọn trong một khoảnh vài chục bước. Nhưng dựng lại hiện trường thì không ai làm xong dưới hai mươi lăm phút.', key: 1,
  f: [{ t: 'travel', deed: 25, pair: 18, m: { 'nhatren>sanphoi': 1, 'sanphoi>nhatren': 1, 'nhatren>buongkhuon': 2, 'buongkhuon>nhatren': 2, 'nhatren>phonggiay': 1, 'phonggiay>nhatren': 1, 'sanphoi>buongkhuon': 2, 'buongkhuon>sanphoi': 2, 'sanphoi>lo': 2, 'lo>sanphoi': 2, 'lo>buongkhuon': 2, 'buongkhuon>lo': 2, 'lo>khocui': 1, 'khocui>lo': 1, 'lo>hotro': 2, 'hotro>lo': 2, 'sanphoi>hotro': 3, 'hotro>sanphoi': 3, 'lo>ngo': 4, 'ngo>lo': 4, 'nhatren>ngo': 3, 'ngo>nhatren': 3 }, q: 'Dọn hiện trường, chở xác, kéo đổ giàn phơi, rửa xe: <b>ít nhất 25 phút</b>' }] },

// ---------------- lò
{ id: 'solo', k: 'giay', n: 'Sổ lò, đêm 20 rạng 21', src: 'Treo ở miệng lò',
  h: `<div class="doc"><h4>Đêm 20 rạng 21/7 — bầu trước</h4><ol class="log">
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
</ol><p>Cộng theo sổ, từ 7 giờ tối tới 7 giờ sáng đốt hết 76 bó.</p></div>
<p>Ba dòng 01:20, 01:40 và 02:00 cùng một màu mực, nét đều nhau, chữ ngay ngắn. Các dòng khác của anh Chương thì nguệch ngoạc và đậm nhạt khác nhau.</p>`,
  y: 'Ba dòng giữa ca của Chương được viết một lượt, không phải viết ngay sau mỗi lần tiếp củi. Và chính anh ghi lại chuyện cúp điện.',
  key: 1,
  f: [{ t: 'logClaim', who: 'chuong', a: M('01:00'), b: M('03:00'), bundles: 12, total: 76, q: 'từ 7 giờ tối tới 7 giờ sáng đốt hết 76 bó' },
      { t: 'cut', a: M('01:12'), q: 'Cúp điện, quạt thổi tắt' },
      { t: 'coneLate', q: 'Côn 7 bầu sau chưa ngã' }] },

{ id: 'solodem1', k: 'giay', n: 'Sổ lò, đêm đầu của mẻ', src: 'Trang trước, cùng cuốn sổ',
  h: `<div class="doc"><h4>Đêm 18 rạng 19/7 — bầu trước</h4><ol class="log">
<li><b>00:20</b><span>2 bó. <i>Riềng</i></span></li>
<li><b>00:38</b><span>Cúp điện. Quạt thổi tắt. <i>Riềng</i></span></li>
<li><b>00:40</b><span>2 bó. Thổi tay bằng ống tre. <i>Riềng</i></span></li>
<li><b>01:00</b><span>3 bó. Vẫn chưa có điện. <i>Riềng</i></span></li>
<li><b>01:00</b><span>Có điện lại. 22 phút. <i>Riềng</i></span></li>
<li><b>01:20</b><span>2 bó. Lỗ nhòm đỏ cam, không tụt. <i>Riềng</i></span></li>
<li><b>01:40</b><span>2 bó. Côn 5 bầu sau ngã. <i>Riềng</i></span></li>
</ol></div>
<p>Đêm đầu cũng cúp điện, còn lâu hơn: hai mươi hai phút. Lửa không hề tụt, và côn vẫn ngã đúng giờ.</p>`,
  y: 'Cùng cái lò, cùng chuyện cúp điện, mà đêm đầu lửa không tụt. Khác nhau ở chỗ đêm đầu vẫn có người tiếp củi.', key: 1,
  f: [{ t: 'cutNoDip', mins: 22, q: 'Lửa không hề tụt' }] },

{ id: 'demcui', k: 'vat', n: 'Đống củi ở miệng lò', i: 'v-demcui', src: 'Đếm cùng chú Mẫn, 9 giờ 30 sáng',
  h: `<p>Củi xếp thành chồng mười bó một, dựa vách lò. Út Nghĩa xếp đủ 120 bó lúc 7 giờ tối hôm qua, trước mặt chú Tám. Đống này chỉ dùng cho ca đêm. Bảy giờ sáng nay chú Tám chuyển sang đống củi mới trong kho, đống cũ để nguyên đó.</p>
<p>Sổ lò ghi đêm qua đốt 76 bó. Vậy phải còn 44.</p>
<p>Đếm đi đếm lại ba lần: <b>còn 48 bó</b>.</p>
<p>Thừa ra bốn bó. Bốn bó này được ghi vào sổ là đã đốt, nhưng nó vẫn nằm đây.</p>`,
  y: 'Có bốn bó củi được ghi là đã đốt mà thật ra chưa vào lò. Số củi khống rơi đúng vào ca một giờ tới ba giờ.', key: 1,
  f: [{ t: 'woodCount', start: 120, left: 48, q: 'còn 48 bó' }] },

{ id: 'con7', k: 'vat', n: 'Côn báo nhiệt ở bầu sau', i: 'v-con7', src: 'Lỗ nhòm bầu sau',
  h: `<p>Trong lỗ nhòm có ba cái côn đất nhỏ hình tháp, số 5, 7 và 9. Nung đủ nóng đủ lâu thì côn mềm ra và ngã gục. Thợ lò nhìn côn để biết lò đã tới đâu.</p>
<p>Côn số 5 đã gục hẳn. <b>Côn số 7 còn đứng, mới hơi nghiêng.</b></p>
<p>Chú Tám đứng cạnh, nhìn vào rồi lắc đầu: “Theo cái đà hồi đầu đêm thì hai giờ sáng nó phải nằm rồi.”</p>`,
  y: 'Bầu sau thiếu nhiệt. Thứ đồ đất này không biết nói dối và cũng không ai sửa được nó.', key: 1,
  f: [{ t: 'coneGap', mins: 40, q: 'Côn số 7 còn đứng' }] },

{ id: 'tramdien', k: 'giay', n: 'Giấy xác nhận của trạm điện xã', src: 'Chú Mẫn xin về lúc 10 giờ',
  h: `<div class="doc typed"><h4>Trạm điện xã Bến Chùa</h4>
<p>Đêm 20 rạng 21/7/2007, tuyến Bến Chùa mất điện từ <b>1 giờ 12</b> đến <b>1 giờ 25</b>, do một nhánh gáo đổ vào đường dây ở ngã ba Cầu Ván.</p>
<p>Trước và sau khoảng đó, tuyến có điện bình thường.</p><p class="sig">Trực ban: Hồ Văn Tiến</p></div>
<p>Mười ba phút. Cả xóm tối, và cái quạt thổi lò đứng yên đúng mười ba phút ấy.</p>`,
  y: 'Mười ba phút mất điện là có thật, nhưng chỉ mười ba phút. Cái quạt tắt chừng ấy thì không đủ làm tụt cả bầu lò.', key: 1,
  f: [{ t: 'cutEnd', a: M('01:12'), b: M('01:25'), q: '1 giờ 12</b> đến <b>1 giờ 25' }] },

{ id: 'vongnghia', k: 'vat', n: 'Cái võng trong nhà kho củi', i: 'v-vongnghia', src: 'Nhà kho củi',
  h: `<p>Võng dù mắc giữa hai cột, ngay cửa kho.</p>
<p>Đầu võng phía cửa <b>ướt đẫm</b> vì mưa tạt vào. Giữa chỗ ướt ấy có một khoảng khô, hình một người nằm co.</p>
<p>Trên võng có mạt vỏ cây và hai cái đót thuốc lá.</p>
<p>Chú Mẫn sờ thử rồi nói: “Mưa tạt vô tới tận đây. Chỗ khô này là có người nằm che nó, đúng lúc đang mưa.”</p>`,
  y: 'Có người nằm võng ở đây trong lúc trời mưa, tức là trong khoảng một giờ tới một rưỡi.',
  f: [{ t: 'hammockWet', q: 'Chỗ khô này là có người nằm che nó, đúng lúc đang mưa' }] },

{ id: 'aomua', k: 'vat', n: 'Áo mưa ni-lông sau cửa kho', i: 'v-aomua', src: 'Nhà kho củi',
  h: `<p>Áo mưa ni-lông màu xanh của xưởng, ai cần thì lấy. Treo sau cánh cửa kho củi.</p>
<p>Mặt ngoài đã khô. Mặt trong còn ẩm và có mùi hôi của người mặc.</p>
<p>Vạt trước dính mấy đốm thạch cao trắng bằng hạt gạo.</p>`,
  y: 'Có người vừa mặc chiếc áo mưa này đêm qua, và người ấy vừa ở chỗ có thạch cao mới ra. Mặc áo mưa lúc trời đã tạnh thì chỉ để che người mình.',
  f: [{ t: 'plasterNew', on: 'áo mưa', q: 'thạch cao trắng bằng hạt gạo' }] },

{ id: 'bantra', k: 'vat', n: 'Bàn nước buồng khách', i: 'v-bantra', src: 'Nhà trên',
  h: `<p>Ba cái tách còn cặn trà dưới đáy, một bình thủy đã cạn, một cây đèn dầu bóng còn ám khói mới.</p>
<p>Trên cái đĩa kê có một khoanh nhang muỗi cháy hết hơn một vòng rưỡi rồi tắt vì gió tạt.</p>
<p>Chú Mẫn đốt thử một khoanh cùng loại: một vòng cháy hết bốn mươi phút.</p>`,
  y: 'Ba người ngồi ở bàn này trong đêm, đủ lâu để một khoanh nhang muỗi cháy hơn một vòng rưỡi và một bình thủy cạn.',
  f: [] },

{ id: 'muadem', k: 'giay', n: 'Giờ mưa đêm qua', src: 'Chú Mẫn hỏi quanh xóm, 9 giờ sáng',
  h: `<div class="doc"><h4>Cơn mưa đêm 20 rạng 21/7</h4><ol class="log">
<li><b>01:05</b><span>Mưa rào đổ xuống. Bà Mười ngoài ngõ, chú Tám, bà Sáu, ông Kỳ, chị Lụa đều nói giống nhau.</span></li>
<li><b>01:35</b><span>Tạnh hẳn. Bà Mười nhớ vì bà đứng chờ tạnh để đi ngủ.</span></li>
<li><b>—</b><span>Lu nước sau bếp dâng ba phân. Mái tôn kho củi còn vệt nước tạt vào sâu một gang.</span></li>
</ol></div>
<p>Ba mươi phút mưa. Trong ba mươi phút đó cát sân phơi bị đập phẳng lì, và mọi dấu vết in trước cơn mưa đều bị xóa sạch.</p>`,
  y: 'Cơn mưa từ 1 giờ 05 tới 1 giờ 35 chia đêm hôm ấy làm hai nửa: dấu vết in trước thì mất, in sau thì còn.', key: 1,
  f: [{ t: 'rain', a: M('01:05'), b: M('01:35'), q: '<li><b>01:35</b><span>Tạnh hẳn' }] },

{ id: 'bamuoi', k: 'giay', n: 'Lời bà Mười ngoài ngõ', src: 'Chú Mẫn ghi lời, 10 giờ sáng',
  h: `<div class="doc"><h4>Lời khai bà Nguyễn Thị Mười, 71 tuổi, nhà đầu ngõ</h4>
<p>“Cúp điện là tui thức. Nóng, tui ngồi quạt ngoài hè tới khi có điện lại mới vô.”</p>
<p>“Thằng Riềng có qua xin thuốc. Lúc đó mưa còn rơi lác đác. Nó đứng nói chuyện với tui chừng dăm phút rồi về.”</p>
<p>“Ngõ này chỉ có một lối. Tui ngồi ngay đó, ngoài thằng Riềng ra không có ai đi vô đi ra hết.”</p></div>`,
  y: 'Bà Mười thức suốt thời gian mất điện và xác nhận chú Tám ở ngoài ngõ. Bà cũng xác nhận không ai lạ đi vào xưởng lối ấy.', key: 1,
  f: [{ t: 'present', who: 'tam', at: 'ngo', a: M('01:28'), b: M('01:35'), q: 'Nó đứng nói chuyện với tui chừng dăm phút' },
      { t: 'noStranger', q: 'không có ai đi vô đi ra hết' }] },

// ---------------- buồng khuôn
{ id: 'beloc', k: 'vat', n: 'Bể lọc đất', i: 'v-beloc', src: 'Buồng khuôn',
  h: `<p>Bể xây xi măng, cao ngang hông, dùng để lọc đất sét. Mép bể đổ bằng xi măng trần, trên gờ có nẹp một thanh sắt góc để khỏi mẻ.</p>
<p>Chỗ góc bể gần cửa, lớp bụi thạch cao trên mép bị lau sạch thành một vệt vòng cung dài chừng bốn tấc. Chung quanh vẫn phủ bụi.</p>
<p>Chú Mẫn soi đèn vào khe giữa thanh sắt và mặt xi măng. Trong khe có <b>một sợi tóc bạc</b> và một vệt sẫm đã khô.</p>
<p>Bác sĩ Đoan đo thanh sắt: cạnh thẳng, dài hơn chín phân một chút.</p>`,
  y: 'Chính cái mép bể này in vào sau gáy ông Bảy. Có người đã lau nó, nhưng không lau được cái khe.', key: 1,
  f: [{ t: 'bloodAt', place: 'buongkhuon', q: 'một vệt sẫm đã khô' },
      { t: 'weaponEdge', len: 9, q: 'cạnh thẳng, dài hơn chín phân một chút' }] },

{ id: 'ranh', k: 'vat', n: 'Rãnh thoát nước và nắp rãnh', i: 'v-ranh', src: 'Buồng khuôn',
  h: `<p>Giữa nền buồng khuôn có một rãnh thoát nước chạy ra vườn, đậy bằng nắp gang đúc. Nắp là một hàng vạch song song, <b>vạch cách vạch hai phân</b>.</p>
<p>Trong hố lắng cuối rãnh có một lớp hồ thạch cao trắng mới, bên dưới còn mềm.</p>
<p>Nền chung quanh rãnh sạch hơn hẳn phần nền còn lại, như vừa bị xối nước.</p>`,
  y: 'Vằn in trên vai áo ông Bảy chính là vằn cái nắp này. Và có người đã xối nước rửa nền ở đây, nước ấy mang theo hồ thạch cao mới.', key: 1,
  f: [{ t: 'grateAt', place: 'buongkhuon', gap: 2, q: 'vạch cách vạch hai phân' },
      { t: 'floorWashed', q: 'như vừa bị xối nước' }] },

{ id: 'thungho', k: 'vat', n: 'Thùng hồ thạch cao', i: 'v-thungho', src: 'Buồng khuôn',
  h: `<p>Thùng nhựa 20 lít, trộn hồ thạch cao để đổ khuôn. Hồ còn lại đã đông cứng trong thùng.</p>
<p>Mặt hồ đông <b>nghiêng hẳn một bên</b>, cao thấp lệch nhau cả gang tay. Thùng để ngay ngắn thì mặt hồ phải phẳng.</p>
<p>Mép thùng có một vết bàn tay quệt, năm ngón rõ ràng, in bằng chính hồ ấy.</p>
<p>Chị Năm Thắm gõ gõ lên cục hồ: “Trộn xong chừng hai chục phút là nó đặc như cháo, rót vô khuôn không được nữa, mà hất ra thì vẫn đổ thành mảng. Phải thêm nửa tiếng nữa nó mới cứng ngắc như vầy.”</p>`,
  y: 'Thùng hồ bị đổ nghiêng rồi mới dựng lại, và lúc dựng lại hồ đã bắt đầu cứng. Có một bàn tay bám vào mép thùng.', key: 1,
  f: [{ t: 'plasterSets', mins: 20, hard: 50, q: 'chừng hai chục phút là nó đặc như cháo' },
      { t: 'bucketTipped', q: 'nghiêng hẳn một bên' }] },

{ id: 'baothachcao', k: 'vat', n: 'Hai bao thạch cao', i: 'v-baothachcao', src: 'Buồng khuôn',
  h: `<p>Góc buồng khuôn dựng hai bao thạch cao.</p>
<p><b>Bao cũ</b> để từ năm ngoái, miệng gấp lại bằng dây chuối. Bột trong bao hút ẩm nên <b>ngả vàng</b> và vón thành cục. Chỗ thạch cao khô đổ cạnh cửa cũng ngả vàng như vậy.</p>
<p><b>Bao mới</b> rạch miệng bằng dao, bột <b>trắng tinh</b> như bột gạo. Hóa đơn dán trên bao đề ngày 18/7.</p>
<p>Hai thứ bột để cạnh nhau, nhìn là thấy khác nhau ngay.</p>`,
  y: 'Trong xưởng có hai loại thạch cao, cũ thì vàng, mới thì trắng. Thứ dính vào người và vào vật là loại nào, câu đó quyết định rất nhiều chuyện.', key: 1,
  f: [{ t: 'twoSacks', q: 'ngả vàng' }] },

{ id: 'tukhuon', k: 'vat', n: 'Tủ khuôn', i: 'v-tukhuon', src: 'Buồng khuôn',
  h: `<p>Tủ gỗ hai cánh, bên trong chia 24 ngăn, ngăn nào cũng viết số bằng sơn đỏ. Mỗi ngăn một bộ khuôn thạch cao.</p>
<p>Cánh tủ <b>khóa</b>. Ổ khóa còn nguyên, không có vết cạy.</p>
<p>Mở ra thì: <b>ngăn số 9 trống trơn.</b> Khuôn số 11 nằm ở ngăn 14, khuôn 14 nằm ở ngăn 16, khuôn 16 nằm ở ngăn 11.</p>
<p>Đáy mỗi ngăn đều có một vệt bụi hình cái khuôn, chỗ khuôn nằm lâu ngày. Ba cái khuôn vừa kể đang nằm <b>đè lên bụi</b>, lệch hẳn khỏi vệt của chúng.</p>`,
  y: 'Bốn cái khuôn đã bị lấy ra khỏi tủ. Ba cái được xếp trả vội, nhầm ngăn. Cái số 9 không trở về.', key: 1,
  f: [{ t: 'cabinetLocked', q: 'Cánh tủ <b>khóa</b>' },
      { t: 'moldsMissing', n: 9, q: 'ngăn số 9 trống trơn' }] },

{ id: 'dauchanho', k: 'vat', n: 'Dấu dép in trong màng hồ', i: 'v-dauchanho', src: 'Nền buồng khuôn, sát rãnh',
  h: `<p>Nước xối rửa nền để lại một màng hồ thạch cao mỏng. Màng ấy khô đi và giữ lại dấu vết của ai giẫm lên nó lúc còn ướt.</p>
<p>Có hai loại dấu. Một là vệt của đôi dép nhựa quai hậu dưới chân ông Bảy: chỉ in nửa bàn rồi kéo dài ra thành vệt, kiểu hai bàn chân bị lôi đi chứ không phải bước đi.</p>
<p>Hai là <b>dép rọ cao su, cỡ 42</b>, in sâu và rõ. Quai trái của chiếc này được vá bằng <b>một miếng ruột xe hình vuông</b>, miếng vá in xuống màng hồ thành một ô vuông nhỏ.</p>
<p>Màng hồ khô cứng từ lâu. Giẫm lên lúc này chỉ làm nó vỡ ra, không in thêm được dấu nào.</p>`,
  y: 'Người đi đôi dép rọ cỡ 42 vá miếng ruột xe hình vuông đã đứng trong buồng khuôn lúc nền vừa xối xong, khi hồ còn ướt.', key: 1,
  f: [{ t: 'sandalPrint', size: 42, patch: 'vuông', q: 'dép rọ cao su, cỡ 42' }] },

{ id: 'voinuoc', k: 'vat', n: 'Vòi nước và sàn rửa', i: 'v-voinuoc', src: 'Buồng khuôn',
  h: `<p>Ống nước mềm cuộn vội quanh cái móc, đầu vòi còn nhỏ giọt. Ba người thợ đều nói cuối buổi chiều ai cũng cuộn gọn lại rồi khóa van.</p>
<p>Van sáng nay mở hé.</p>`,
  y: 'Ai đó đã dùng vòi nước này sau khi cả xưởng nghỉ.',
  f: [] },

{ id: 'sokhuon', k: 'giay', n: 'Sổ khuôn', src: 'Buồng khuôn, treo trong tủ',
  h: `<div class="doc"><h4>Khuôn của xưởng Hữu Thành</h4><ol class="log">
<li><b>7</b><span>Tô bún, cỡ lớn</span></li>
<li><b>8</b><span>Dĩa bàn men xanh</span></li>
<li><b>9</b><span>Tô hoa dây, cỡ nhỏ — <i>đúc lại năm 2005 theo cái tô cũ của ông nội</i></span></li>
<li><b>10</b><span>Chén trà, trơn</span></li>
<li><b>11</b><span>Hũ đựng, cỡ vừa</span></li>
</ol><p>Bên cạnh mỗi lần mượn khuôn, người mượn ký tên và ghi ngày.</p>
<p>Dòng của khuôn số 9 có mười một lần mượn trong hai năm. Mười một lần đều ký <b>H.C</b>, không có tên ai khác.</p></div>`,
  y: 'Khuôn số 9 là cái khuôn đúc lại từ một món đồ cổ trong nhà, và chỉ một người từng mượn nó.', key: 1,
  f: [{ t: 'moldUser', who: 'chuong', n: 9, q: 'Mười một lần đều ký <b>H.C</b>' }] },

// ---------------- kho củi, xe rùa
{ id: 'xerua', k: 'vat', n: 'Xe rùa', i: 'v-xerua', src: 'Dựng sau nhà kho củi',
  h: `<p>Xe rùa một bánh, thùng tôn. Cả xưởng chỉ có một chiếc.</p>
<p>Sáng nay nó sạch bóng, thành xe còn đọng nước. Mọi thứ khác trong xưởng đều phủ bụi đất.</p>
<p>Trong khe giữa thành và đáy thùng, chỗ giẻ lau không tới, còn <b>bột thạch cao trắng</b> đóng thành vệt.</p>
<p>Lốp xe có một chỗ sứt bằng đầu ngón tay, trùng với vết in trên cát sân phơi.</p>
<p>Mắc ở con bu-lông tay cầm là một <b>sợi tóc bạc</b>.</p>`,
  y: 'Chiếc xe duy nhất trong xưởng được rửa đêm qua. Nó từng chứa thạch cao mới và một người tóc bạc.', key: 1,
  f: [{ t: 'barrowWashed', q: 'Sáng nay nó sạch bóng' },
      { t: 'plasterNew', on: 'xe rùa', q: 'bột thạch cao trắng' },
      { t: 'barrowTire', q: 'trùng với vết in trên cát sân phơi' }] },

{ id: 'ketgo', k: 'vat', n: 'Két gỗ sau đống đất', i: 'v-ketgo', src: 'Nhà kho củi, sau đống đất sét',
  h: `<p>Một két gỗ thông cũ, loại dùng để khiêng hàng mộc, giấu sau đống đất sét trong kho.</p>
<p>Trong két lót rơm. Trên rơm đầy bột thạch cao trắng và hai mảnh thạch cao vỡ to bằng móng tay.</p>
<p>Hai tay nắm hai bên két cách nhau đúng một gang rưỡi, vừa khít hai vệt bầm trên cẳng tay ông Bảy.</p>`,
  y: 'Đây là thứ ông Bảy đang bưng bằng cả hai tay. Trong nó có khuôn, và nó bị giấu đi.', key: 1,
  f: [{ t: 'crate', q: 'vừa khít hai vệt bầm trên cẳng tay ông Bảy' }] },

{ id: 'depchuong', k: 'vat', n: 'Dép của anh Chương', i: 'v-depchuong', src: 'Thềm nhà trên',
  h: `<p>Dép rọ cao su, cỡ 42. Quai trái vá bằng một miếng ruột xe cắt vuông, khâu chỉ dù.</p>
<p>Kẽ đế có bột thạch cao <b>trắng</b>, còn mới, chưa bị cát sân chà mòn.</p>`,
  y: 'Đôi dép in đúng cái dấu trong màng hồ, và nó mang thạch cao của bao mới.', key: 1,
  f: [{ t: 'ownsSandal', who: 'chuong', size: 42, patch: 'vuông', q: 'vá bằng một miếng ruột xe cắt vuông' },
      { t: 'plasterNew', on: 'dép Chương', q: 'bột thạch cao <b>trắng</b>' }] },

{ id: 'deptam', k: 'vat', n: 'Dép của chú Tám', i: 'v-deptam', src: 'Nhà chú Tám, ngoài ngõ',
  h: `<p>Cũng dép rọ cao su cỡ 42, cũng vá quai trái. Nhưng chú Tám vá bằng <b>một đoạn kẽm buộc xoắn lại</b>, không phải miếng cao su.</p>
<p>Kẽm xoắn in xuống đất thành một vệt ngoằn ngoèo, không ra hình vuông.</p>
<p>Đế dép bám bùn ngõ và không có thạch cao.</p>`,
  y: 'Cùng cỡ, cùng kiểu, nhưng miếng vá khác hẳn. Đôi này không in ra cái dấu trong buồng khuôn.', key: 1,
  f: [{ t: 'ownsSandal', who: 'tam', size: 42, patch: 'kẽm', q: 'một đoạn kẽm buộc xoắn lại' }] },

{ id: 'depky', k: 'vat', n: 'Giày của ông Kỳ', i: 'v-depky', src: 'Buồng khách, nhà trên',
  h: `<p>Giày da đen cỡ 40, loại đi phố.</p>
<p>Mũi giày và gót dính thạch cao <b>ngả vàng</b>, đã khô cứng và bám bụi lên trên.</p>
<p>Chị Năm Thắm nhớ chiều qua ông Kỳ có giẫm vào vũng thạch cao khô cạnh cửa buồng khuôn, chỗ bột bao cũ.</p>`,
  y: 'Thạch cao trên giày ông Kỳ là loại cũ ngả vàng, dính từ buổi chiều. Và cỡ 40 không in ra dấu cỡ 42.', key: 1,
  f: [{ t: 'plasterOld', on: 'giày ông Kỳ', q: 'thạch cao <b>ngả vàng</b>' },
      { t: 'ownsSandal', who: 'ky', size: 40, patch: 'giày da', q: 'Giày da đen cỡ 40' }] },

{ id: 'depkhac', k: 'giay', n: 'Dép của những người còn lại', src: 'Chú Mẫn thu buổi trưa',
  h: `<div class="doc"><h4>Giày dép trong nhà, sáng 21/7</h4><ol class="log">
<li><b>Bà Sáu</b><span>Dép lê nhựa, cỡ 37</span></li>
<li><b>Chị Lụa</b><span>Dép quai nhựa, cỡ 36</span></li>
<li><b>Chị Năm Thắm</b><span>Dép nhựa mỏng, cỡ 36</span></li>
<li><b>Út Nghĩa</b><span>Dép tổ ong, cỡ 39</span></li>
<li><b>Ông Kỳ</b><span>Giày da, cỡ 40</span></li>
<li><b>Chú Tám</b><span>Dép rọ cao su, cỡ 42, vá kẽm</span></li>
<li><b>Anh Chương</b><span>Dép rọ cao su, cỡ 42, vá ruột xe</span></li>
</ol><p>Trong nhà không có đôi thứ tám nào cỡ 42.</p></div>`,
  y: 'Cả nhà chỉ có hai đôi cỡ 42, và hai đôi ấy vá bằng hai thứ khác nhau.', key: 1,
  f: [{ t: 'ownsSandal', who: 'sau', size: 37, patch: 'khong', q: 'Dép lê nhựa, cỡ 37' },
      { t: 'ownsSandal', who: 'lua', size: 36, patch: 'khong', q: 'Dép quai nhựa, cỡ 36' },
      { t: 'ownsSandal', who: 'tham', size: 36, patch: 'khong', q: 'Dép nhựa mỏng, cỡ 36' },
      { t: 'ownsSandal', who: 'nghia', size: 39, patch: 'khong', q: 'Dép tổ ong, cỡ 39' },
      { t: 'allSandals', q: 'Trong nhà không có đôi thứ tám nào cỡ 42' }] },

// ---------------- phòng giấy
{ id: 'giayno', k: 'giay', n: 'Giấy vay tiền', src: 'Ngăn kéo bàn phòng giấy',
  h: `<div class="doc typed"><h4>Giấy vay</h4>
<p>Bà Nguyễn Thị Chiêu vay của bà Trương Thị Hoa 180.000.000đ (một trăm tám mươi triệu đồng).</p>
<p>Lãi 3%/tháng. Hạn trả: 30/8/2007. Thế chấp: lò gốm và đất xưởng tại ấp Bến Chùa.</p>
<p class="sig">Ngày 30/8/2006</p></div>
<p>Lò sửa lại năm ngoái tốn hết số tiền này. Mẻ gốm bán ra mỗi tháng lời chừng tám, chín triệu.</p>`,
  y: 'Cái lò này đang gánh một món nợ gấp hai mươi lần tiền lời một tháng, và hạn trả chỉ còn hơn một tháng.',
  f: [] },

{ id: 'bienlai', k: 'giay', n: 'Ba tờ biên lai trả nợ', src: 'Kẹp cùng giấy vay',
  h: `<div class="doc"><h4>Biên lai nhận tiền</h4><ol class="log">
<li><b>20/2</b><span>15.000.000đ — tiền mặt — người nộp: Trần Hữu Chương</span></li>
<li><b>18/5</b><span>15.000.000đ — tiền mặt — người nộp: Trần Hữu Chương</span></li>
<li><b>14/7</b><span>15.000.000đ — tiền mặt — người nộp: Trần Hữu Chương</span></li>
</ol></div>
<p>Sổ sách xưởng không có khoản thu nào đủ lớn để đẻ ra ba lần mười lăm triệu tiền mặt ấy.</p>`,
  y: 'Có bốn mươi lăm triệu tiền mặt đi vào món nợ mà không đi qua sổ sách xưởng. Tiền ấy ở đâu ra.', key: 1,
  f: [{ t: 'cashIn', who: 'chuong', q: 'người nộp: Trần Hữu Chương' }] },

{ id: 'sosach', k: 'giay', n: 'Sổ sách xưởng', src: 'Phòng giấy',
  h: `<div class="doc"><h4>Thu chi tháng 5, 6, 7</h4><ol class="log">
<li><b>Thu</b><span>Bán hàng chợ huyện, bán cho mối Sài Gòn, bán hàng dạt. Cao nhất một tháng: 31 triệu.</span></li>
<li><b>Chi</b><span>Củi, men, đất, công thợ, điện. Thấp nhất một tháng: 22 triệu.</span></li>
<li><b>Hàng dạt</b><span>Bán xô cho lái, mỗi tháng được một, hai triệu.</span></li>
</ol></div>
<p>Chữ trong sổ là chữ anh Chương. Sổ ghi sạch sẽ, cộng trừ không sai đồng nào.</p>`,
  y: 'Xưởng làm ăn vừa đủ sống. Không có chỗ nào trong sổ này sinh ra nổi bốn mươi lăm triệu tiền mặt.',
  f: [] },

{ id: 'sotaychuong', k: 'giay', n: 'Sổ tay men của anh Chương', src: 'Ngăn kéo dưới cùng, phòng giấy', opt: 1,
  h: `<div class="doc"><h4>Sổ men</h4>
<p>Hơn trăm trang, toàn công thức men tro: tro trấu, tro rơm, vôi, đất đỏ. Mỗi trang có một mẩu men thử dán vào, ghi ngày và nhiệt độ. Nét chữ của người làm việc này lâu năm và mê nó.</p>
<p>Trang cuối cùng không có công thức nào. Chỉ có một dòng chép tay, chép lại từ đâu đó:</p>
<p style="font-family:var(--hand);font-size:1.25rem">“…bàn tay của người thợ vô danh thế kỷ XVII, đạt tới chỗ mà gốm Nam Bộ đời sau không ai với tới.”</p>
<p>Bên dưới không viết gì thêm.</p></div>`,
  y: 'Người giữ cuốn sổ này hiểu men hơn bất cứ ai trong xưởng. Và có một câu khen làm anh ta chép lại rồi để đó.',
  f: [] },

// ---------------- hố tro, bờ sông
{ id: 'manhkhuon', k: 'vat', n: 'Bao mảnh khuôn dưới hố tro', i: 'v-manhkhuon', src: 'Hố tro sau lò',
  h: `<p>Một bao xi măng cũ, nhét dưới lớp tro ướt, mới quăng xuống nên tro bên trên còn rời.</p>
<p>Trong bao là mảnh của một bộ khuôn thạch cao vỡ. Ghép lại được gần hết. Mặt ngoài còn số sơn đỏ: <b>9</b>.</p>
<p>Lòng khuôn có một vết nứt cũ chạy dài, đã được vá bằng thạch cao. Chỗ vá <b>lõm xuống</b> so với mặt khuôn, nên món đồ đúc ra sẽ <b>nổi lên</b> một đường gân, dài cỡ cái móng tay.</p>
<p>Bột thạch cao của mảnh vỡ ngả vàng, tức là khuôn này đúc đã mấy năm.</p>`,
  y: 'Khuôn số 9 bị đập vỡ và giấu đi ngay đêm ông Bảy chết. Khuôn này in dấu riêng lên mọi món đồ ra từ nó.', key: 1,
  f: [{ t: 'moldScar', n: 9, q: 'nổi lên</b> một đường gân' }] },

{ id: 'hungam', k: 'vat', n: 'Mấy cái hũ ngâm sau buồng khuôn', i: 'v-hungam', src: 'Góc khuất sau buồng khuôn',
  h: `<p>Bốn cái hũ sành to, đậy nắp gỗ, xếp sau buồng khuôn chỗ không ai đi qua.</p>
<p>Trong hũ là nước đục: bùn sông, muối hột, nước trà đặc và tro bếp. Mùi tanh.</p>
<p>Hũ thứ hai ngâm <b>một cái tô men nâu</b>. Vớt lên thì men đã ngả màu, rạn li ti, chân tô bám một lớp bùn cứng như đồ vớt dưới sông lên.</p>
<p>Trong lòng tô, chạy từ đáy lên thành, có một <b>đường gân nổi dài cỡ cái móng tay</b>.</p>`,
  y: 'Ở đây có người ngâm đồ mới cho ra vẻ đồ cũ. Và cái tô đang ngâm mang đúng cái gân của khuôn số 9.', key: 1,
  f: [{ t: 'ageingJar', q: 'men đã ngả màu, rạn li ti, chân tô bám một lớp bùn cứng như đồ vớt dưới sông lên' },
      { t: 'scarOnBowl', q: 'đường gân nổi dài cỡ cái móng tay' }] },

{ id: 'benso', k: 'vat', n: 'Bến đò và chiếc ghe của ông Kỳ', i: 'v-benso', src: 'Bờ sông sau lò',
  h: `<p>Ghe máy của ông Kỳ buộc ở cọc bến, dây còn thắt nút của lái đò.</p>
<p>Anh lái đò tên Thiện ngủ trong khoang suốt đêm, dậy nấu nước lúc 5 giờ. Anh nói ghe không rời bến, và ai bước xuống ghe thì sàn ghe kêu, anh phải biết.</p>
<p>Trong khoang có hai thùng gỗ đã đóng nắp, dán giấy “HÀNG DỄ VỠ”.</p>`,
  y: 'Ông Kỳ không rời bến bằng ghe trong đêm. Và ông có hai thùng hàng đã đóng sẵn, chờ sáng chở đi.',
  f: [{ t: 'boatStayed', who: 'ky', q: 'ghe không rời bến' }] },

// ---------------- buồng ông Bảy
{ id: 'sotaybay', k: 'giay', n: 'Sổ tay ông Bảy', src: 'Dưới gối, buồng ông Bảy',
  h: `<div class="doc"><h4>Sổ tay</h4><ol class="log">
<li><b>2/6</b><span>Trên nhà ông Kỳ thấy một cái tô hoa dây. Ổng nói đồ vớt tàu đắm, thế kỷ XVII. Tôi cầm lên tay. Cái gân trong lòng tô.</span></li>
<li><b>14/6</b><span>Về soi lại khuôn số 9. Đúng cái gân đó.</span></li>
<li><b>28/6</b><span>Hỏi thằng Chương. Nó nói nó mua lại của người ta rồi bán kiếm lời. Tôi tin nó.</span></li>
<li><b>12/7</b><span>Sau buồng khuôn có bốn cái hũ. Tôi mở ra coi. Không tin nữa.</span></li>
<li><b>19/7</b><span>Xin được cuốn sách ảnh. Trang 44.</span></li>
<li><b>20/7</b><span>Nói chuyện phải quấy với nó một lần nữa. Nếu không được thì thôi, tôi làm theo cách của tôi.</span></li>
</ol></div>`,
  y: 'Ông Bảy lần ra chuyện này suốt bảy tuần, từ một cái gân trong lòng tô. Và tối 20/7 ông đã nói chuyện với người cần nói.', key: 1,
  f: [{ t: 'victimKnew', q: 'Không tin nữa' }] },

{ id: 'tomau', k: 'vat', n: 'Cái tô ông Bảy giấu dưới gầm giường', i: 'v-tomau', src: 'Buồng ông Bảy',
  h: `<p>Một cái tô men nâu hoa dây, gói trong giấy báo, nhét dưới gầm giường cùng mấy cái lọ hỏng.</p>
<p>Tô này còn mới tinh, men chưa rạn, chân tô sạch.</p>
<p>Trong lòng tô có <b>đường gân nổi</b> quen thuộc, chạy từ đáy lên thành.</p>
<p>Lật đáy lên có vết bút chì mờ: “ra lò 4/7”.</p>`,
  y: 'Ông Bảy giữ sẵn một cái tô mới ra lò làm bằng chứng đối chiếu. Cùng khuôn, cùng gân, chỉ khác là chưa ngâm.', key: 1,
  f: [{ t: 'scarOnBowl', q: 'đường gân nổi' }] },

// ---------------- phong bì của chị Lụa (chương 4)
{ id: 'sachanh', k: 'giay', n: 'Sách ảnh, trang 44', src: 'Phong bì chị Lụa giữ',
  h: `<div class="doc typed"><h4>Gốm Nam Bộ — sưu tập Vũ Đình (2006), trang 44</h4>
<p>Ảnh một cái tô men nâu hoa dây, chụp nghiêng và chụp lòng tô.</p>
<p>Chú thích: <i>“Tô men nâu hoa dây, thế kỷ XVII, vớt tại vùng biển Nam Bộ. Hiện vật quý của sưu tập.”</i></p>
<p>Trong lòng tô, ngay chỗ ánh sáng hắt vào, có một đường gân nổi dài cỡ cái móng tay.</p>
<p>Ông Bảy khoanh bút chì quanh đường gân ấy và ghi ra lề: <i>“coi cái gân này”</i>.</p>
<p>Lời tựa sách, trang 5, có một câu được gạch chân hai lần: <i>“…bàn tay của người thợ vô danh thế kỷ XVII, đạt tới chỗ mà gốm Nam Bộ đời sau không ai với tới.”</i></p></div>`,
  y: 'Một món “đồ cổ thế kỷ XVII” in trong sách mang đúng cái gân của khuôn số 9 trong tủ xưởng này.', key: 1,
  f: [{ t: 'catalogueScar', q: 'một đường gân nổi dài cỡ cái móng tay' }] },

{ id: 'thubaotang', k: 'giay', n: 'Lá thư chưa viết xong', src: 'Phong bì chị Lụa giữ',
  h: `<div class="doc"><h4>Kính gửi Bảo tàng tỉnh</h4>
<p>Tôi tên Trần Hữu Lạc, thợ cả lò gốm Hữu Thành, ấp Bến Chùa.</p>
<p>Tôi xin báo một việc. Mấy món gốm ông Vũ Đình Kỳ đang giới thiệu là đồ cổ vớt tàu đắm thật ra là đồ mới. Trong số đó có cái tô in ở trang 44 cuốn sách ảnh của ông. Nó ra từ khuôn số 9 của xưởng chúng tôi. Tôi biết chắc vì cái khuôn đó do chính tôi</p>
<p>(Dừng ở đây. Mực còn mới. Ngày đề góc trên: 20/7/2007.)</p></div>`,
  y: 'Ông Bảy viết lá thư này ngay trong ngày cuối cùng của đời ông, và chưa kịp viết hết.', key: 1,
  f: [{ t: 'victimWriting', at: M('20:00'), q: 'Ngày đề góc trên: 20/7/2007' }] },

{ id: 'biennhan', k: 'giay', n: 'Biên nhận của ông Kỳ', src: 'Ông Kỳ đưa ra',
  h: `<div class="doc"><h4>Biên nhận</h4>
<p>Tôi, Vũ Đình Kỳ, nhận của anh T.H.C sáu món gốm, giao tại Bến Chùa.</p>
<p>Tạm ứng: 40.000.000đ (bốn mươi triệu đồng). Số còn lại thanh toán sau khi bán.</p>
<p class="sig">Ngày 12/5/2007 — Vũ Đình Kỳ</p></div>
<p>Ông Kỳ đặt tờ giấy xuống bàn, vuốt phẳng, rồi mới buông tay ra. “Tôi giữ giấy tờ cẩn thận. Nghề tôi phải vậy.”</p>`,
  y: 'Sáu món gốm, bốn mươi triệu tiền tạm ứng, trả cho một người ký tắt T.H.C ở chính cái xưởng này.', key: 1,
  f: [{ t: 'receipt', who: 'chuong', q: 'nhận của anh T.H.C sáu món gốm' }] },

// ---------------- lời khai: bà Sáu
{ id: 'sau1', k: 'loi', n: 'Bà Sáu: đêm qua bà làm gì', who: 'sau',
  h: `<p>“Tui ngủ sớm. Nửa đêm mưa rào, rồi cúp điện, tui dậy đi đóng cửa sổ. Ông Kỳ cũng dậy, con Lụa cũng dậy. Ba người ngồi ngoài buồng khách uống trà cho tới lúc có điện lại, trời cũng vừa tạnh. Chừng đó là mấy giờ tui không coi đồng hồ, nhưng cúp điện bao lâu thì cả xóm biết.”</p>
<p>“Rồi tui vô ngủ tiếp tới ba giờ, lên ca lò với thằng Tám.”</p>`,
  y: 'Bà Sáu, chị Lụa và ông Kỳ ngồi chung một bàn trà suốt thời gian mất điện.',
  f: [{ t: 'present', who: 'sau', at: 'nhatren', a: M('01:12'), b: M('01:40'), q: 'Ba người ngồi ngoài buồng khách uống trà' },
      { t: 'present', who: 'ky', at: 'nhatren', a: M('01:12'), b: M('01:40'), q: 'Ông Kỳ cũng dậy' },
      { t: 'present', who: 'lua', at: 'nhatren', a: M('01:12'), b: M('01:40'), q: 'con Lụa cũng dậy' }] },

{ id: 'sau2', k: 'loi', n: 'Bà Sáu: tiếng chó', who: 'sau',
  h: `<p>“Con vện buộc sau bếp. Khách lạ vô là nó sủa tới sáng, có đánh nó cũng sủa.”</p>
<p>“Đêm qua nó sủa một chặp hồi cúp điện, chừng mấy tiếng rồi nín. Tui còn nói với ông Kỳ: chắc con mèo.”</p>
<p>“Nó nín vậy là người nhà. Người nhà đi ngang thì nó ngóc đầu lên rồi nằm xuống.”</p>`,
  y: 'Con chó sủa mấy tiếng rồi nín trong lúc mất điện. Người đi ngang sân lúc ấy là người nó quen.',
  f: [{ t: 'noStranger', q: 'Nó nín vậy là người nhà' }] },

{ id: 'sau3', k: 'loi', n: 'Bà Sáu: hai cái chìa tủ khuôn', who: 'sau',
  h: `<p>“Tủ khuôn có hai chìa thôi, cán bộ. Chồng tui hồi còn sống đặt thợ làm đúng hai cái.”</p>
<p>“Một cái chú Bảy giữ, vì chú là thợ cả. Một cái thằng Chương giữ, vì nó coi kho.”</p>
<p>“Tui là chủ mà tui cũng không có chìa. Hồi đó chồng tui nói: đàn bà giữ tiền, thợ giữ khuôn.”</p>`,
  y: 'Cả xưởng chỉ có hai chìa mở tủ khuôn: của ông Bảy và của anh Chương.', key: 1,
  f: [{ t: 'keys', who: ['bay', 'chuong'], q: 'Tủ khuôn có hai chìa thôi' }] },

{ id: 'sau4', k: 'loi', n: 'Bà Sáu: lúc nghe la buổi sáng', who: 'sau',
  h: `<p>“Con Thắm la một tiếng là cả nhà bật dậy. Tui chạy ra trước, thằng Chương chạy sau lưng tui.”</p>
<p>“Nó chạy <b>chân đất</b>. Tui nhớ, vì tui còn la nó: cát sân phơi có mảnh gốm, mày không mang dép là đứt chân bây giờ. Đôi dép của nó còn nằm ở thềm nhà trên, tui bước qua lúc chạy ra.”</p>
<p>“Nó đứng ngoài sân tới lúc chú Mẫn tới mới vô nhà.”</p>`,
  y: 'Sáng hôm ấy anh Chương chạy ra sân chân đất, dép để lại ở thềm. Anh không thể giẫm vào buồng khuôn bằng đôi dép ấy trong buổi sáng.', key: 1,
  f: [{ t: 'barefootMorning', who: 'chuong', q: 'Nó chạy <b>chân đất</b>' }] },

{ id: 'sau5', k: 'loi', n: 'Bà Sáu: món nợ', who: 'sau',
  h: `<p>Bà ngồi xuống bậc cửa, chậm rãi như người nhấc một vật nặng.</p>
<p>“Năm ngoái lò nứt bầu sau, phải phá ra xây lại. Tui vay một trăm tám mươi triệu. Hạn ba mươi tháng tám năm nay.”</p>
<p>“Tui không nói với chú Bảy. Chú mà biết thì chú bán miếng đất hương hỏa của chú để đắp vô, mà tui không chịu được chuyện đó.”</p>
<p>“Mấy lần trả thì thằng Chương lo. Nó nói nó xoay được. Tui… tui không hỏi nó xoay ở đâu.”</p>`,
  y: 'Bà chủ lò biết tiền trả nợ không ra từ xưởng, và bà chọn cách không hỏi.',
  f: [] },

{ id: 'sau6', k: 'loi', n: 'Bà Sáu: tờ giấy trong ngăn kéo', who: 'sau',
  h: `<p>Bà nhìn tờ biên nhận rất lâu, rồi gật đầu một cái.</p>
<p>“Tháng năm tui có thấy một tờ giống vầy trong ngăn kéo nó. Tui đọc. Rồi tui để lại chỗ cũ.”</p>
<p>“Tui nghĩ: nó bán hàng mộc cho người ta chớ gì. Tui nghĩ vậy cho yên.”</p>
<p>“Cán bộ hỏi sao tui không hỏi nó hả? Tại tháng tám là tới hạn nợ. Tui sợ nghe câu trả lời rồi tui không trả nợ được nữa.”</p>`,
  y: 'Bà đã thấy giấy tờ của chuyện này từ tháng năm và tự dặn mình đừng hiểu.',
  f: [] },

// ---------------- lời khai: anh Chương
{ id: 'chuong1', k: 'loi', n: 'Anh Chương: ca lò một giờ tới ba giờ', who: 'chuong',
  h: `<p>“Một giờ tui ra nhận ca. Thằng Nghĩa ngồi với tui. Hai anh em ngồi ở miệng lò tới ba giờ, không đi đâu hết.”</p>
<p>“Mưa thì mưa, lò có mái. Cúp điện thì quạt tắt, tui ghi vô sổ. Tiếp củi hai chục phút một lần, tui ghi hết, cán bộ coi sổ thì biết.”</p>`,
  y: 'Lời khai gốc của anh Chương: suốt ca anh ở miệng lò, có Út Nghĩa ngồi cùng.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'lo', a: M('01:00'), b: M('03:00'), q: 'ngồi ở miệng lò tới ba giờ' }] },

{ id: 'chuong2', k: 'loi', n: 'Anh Chương: buồng khuôn', who: 'chuong',
  h: `<p>“Buồng khuôn hả? Chiều qua tui có vô, dẫn ông Kỳ coi khuôn một lát. Tối thì không.”</p>
<p>“Trộn hồ thạch cao à? Tui trộn hồi chiều, để đó mai đổ. Thạch cao trộn xong mà để lâu là bỏ, ai làm nghề cũng biết.”</p>
<p>Anh nói câu cuối hơi nhanh.</p>`,
  y: 'Anh khai chỉ vào buồng khuôn buổi chiều, và khai thùng hồ được trộn từ chiều.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'khong-buongkhuon', a: M('20:00'), b: M('05:00'), q: 'Tối thì không' }] },

{ id: 'chuong3', k: 'loi', n: 'Anh Chương: chuyện sau bếp với chú Bảy', who: 'chuong',
  h: `<p>“Tám giờ rưỡi tối chú Bảy có kêu tui ra sau bếp thiệt.”</p>
<p>“Chú chê men mẻ này. Chú nói tro trấu tui pha nhiều quá, ra lò nó đục. Chú với tui cãi men cả chục năm nay rồi, chuyện thường.”</p>
<p>“Chú Bảy thương tui lắm. Hồi nhỏ chú dắt tui đi coi lò.”</p>`,
  y: 'Anh kể cuộc nói chuyện tối hôm ấy chỉ là chuyện men.',
  f: [] },

{ id: 'chuong4', k: 'loi', n: 'Anh Chương: tiền trả nợ', who: 'chuong',
  h: `<p>“Má tui vay tiền sửa lò, chuyện đó cán bộ biết rồi.”</p>
<p>“Tiền trả hả? Tui gom hàng dạt bán cho lái, mỗi chuyến cũng được mấy triệu. Với lại tui có đi phụ người ta dựng lò ở xã khác.”</p>
<p>“Bốn mươi lăm triệu trong nửa năm thì… thì tui làm quần quật chớ sao.”</p>`,
  y: 'Anh giải thích bốn mươi lăm triệu bằng hàng dạt và công phụ dựng lò, trong khi sổ sách xưởng ghi hàng dạt mỗi tháng được một, hai triệu.',
  f: [] },

{ id: 'chuong5', k: 'loi', n: 'Anh Chương: khuôn số 9', who: 'chuong',
  h: `<p>“Khuôn tô hoa dây. Đúc lại năm 2005 theo cái tô cũ của ông nội tui.”</p>
<p>“Khuôn đó hư lâu rồi, nứt lòng. Nứt thì bỏ, tui quăng hồi đầu năm.”</p>
<p>“Chú Bảy tiếc cái khuôn đó lắm. Chú với tui cự nhau mấy lần vì nó.”</p>`,
  y: 'Anh khai khuôn số 9 bị nứt và anh đã vứt từ đầu năm.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'mold9-bo', a: M('01:00'), b: M('01:00'), q: 'tui quăng hồi đầu năm' }] },

{ id: 'chuong6', k: 'loi', n: 'Anh Chương: khai lại về ca lò', who: 'chuong',
  h: `<p>“Ừ. Thằng Nghĩa ngủ. Tui biểu nó ngủ, tội nó, nó làm hai ca liền.”</p>
<p>“Tui ngồi coi lò một mình tới ba giờ. Tui giấu chuyện nó ngủ là để má tui khỏi đuổi nó.”</p>
<p>“Chứ tui có đi đâu đâu.”</p>`,
  y: 'Khai lần hai: anh thừa nhận Nghĩa ngủ, nên không còn ai làm chứng cho anh, nhưng anh vẫn khai không rời miệng lò.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'lo', a: M('01:00'), b: M('03:00'), q: 'Tui ngồi coi lò một mình tới ba giờ' }] },

{ id: 'chuong7', k: 'loi', n: 'Anh Chương: “sáng nay tôi có vào buồng khuôn”', who: 'chuong',
  h: `<p>“Dép tui thì đúng là dép tui.”</p>
<p>“Mà sáng nay nghe la, tui chạy khắp xưởng. Tui có vô buồng khuôn ngó một cái. Giẫm nhằm chỗ đó thì cũng thường.”</p>`,
  y: 'Khai lần hai về buồng khuôn: anh nhận dấu dép là của mình, nhưng nói mình giẫm vào đó sáng nay.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'buongkhuon-sang', a: M('05:45'), b: M('05:45'), q: 'sáng nay nghe la, tui chạy khắp xưởng' }] },

{ id: 'chuong8', k: 'loi', n: 'Anh Chương: “tôi có dùng khuôn đó”', who: 'chuong',
  h: `<p>“Thì tui có xài khuôn đó. Xài đúc tô bán chớ gì.”</p>
<p>“Khuôn trong tủ nhà tui, tui xài mắc gì phải xin phép ai.”</p>
<p>Anh không giải thích vì sao hồi nãy anh nói đã quăng nó từ đầu năm.</p>`,
  y: 'Anh đổi lời: khuôn số 9 không bị vứt, anh vẫn dùng nó.', key: 1,
  f: [] },

{ id: 'chuong9', k: 'loi', n: 'Anh Chương: “tôi vay nóng bạn bè”', who: 'chuong',
  h: `<p>“Tui vay nóng của bạn bè. Vay rồi trả, trả rồi vay.”</p>
<p>“Cán bộ muốn tên ai thì tui ghi ra.”</p>
<p>Anh không ghi ra tên nào.</p>`,
  y: 'Lời giải thích thứ hai về bốn mươi lăm triệu, và anh không đưa được một cái tên nào.',
  f: [] },

{ id: 'tham5', k: 'loi', n: 'Chị Thắm: đêm qua ngủ trong lán', who: 'tham',
  h: `<p>“Tui ngủ trong lán thợ. Mẻ lò nào tui cũng ngủ lại, nhà tui ở xa.”</p>
<p>“Mưa thì tui thức dậy kéo tấm bạt che hàng mộc, rồi tui ngủ tiếp.”</p>
<p>“Tui không nghe gì, không thấy gì hết.”</p>`,
  y: 'Chị khai ngủ suốt đêm trong lán và không thấy gì.',
  f: [{ t: 'claim', who: 'tham', at: 'sanphoi', a: M('01:00'), b: M('05:00'), q: 'tui ngủ tiếp' }] },

// ---------------- lời khai: chú Tám
{ id: 'tam1', k: 'loi', n: 'Chú Tám: đêm qua', who: 'tam',
  h: `<p>“Tui trực từ bảy giờ tối tới một giờ khuya. Một giờ giao ca cho thằng Chương rồi tui về nhà ngủ một lèo tới gần ba giờ, vợ tui biết.”</p>
<p>“Ba giờ tui lên ca lại. Lửa yếu nhách. Tui chửi um lên, cán bộ hỏi bà Sáu thì biết.”</p>`,
  y: 'Chú Tám khai ngủ ở nhà suốt từ một giờ tới gần ba giờ, chỉ có vợ chú làm chứng.',
  f: [{ t: 'claim', who: 'tam', at: 'ngo', a: M('01:00'), b: M('02:50'), q: 'tui về nhà ngủ một lèo' }] },

{ id: 'tam2', k: 'loi', n: 'Chú Tám giảng về cái lò', who: 'tam',
  h: `<p>“Lò củi nó như con trâu, cán bộ. Mình cho ăn đều thì nó kéo đều. Bỏ đói một chặp là nó tụt, mà tụt rồi kéo lên lại mệt lắm.”</p>
<p>“Quạt thổi chỉ phụ thôi. Mất điện mười mấy phút thì thổi tay bằng ống tre, không sao. Đêm đầu cũng cúp mà lửa có tụt đâu.”</p>
<p>“Côn số 7 bầu sau tới ba giờ còn đứng là chuyện lạ. Muốn vậy thì phải bỏ lửa cỡ… bốn chục phút. Không tiếp củi, không thổi, không gì hết.”</p>`,
  y: 'Người đốt lò hai chục năm nói thẳng: côn 7 chưa ngã nghĩa là lò bị bỏ đói chừng bốn mươi phút. Và cúp điện không gây ra chuyện đó.', key: 1,
  f: [{ t: 'expertGap', mins: 40, q: 'phải bỏ lửa cỡ… bốn chục phút' }] },

{ id: 'tam3', k: 'loi', n: 'Chú Tám nói thật', who: 'tam',
  h: `<p>Chú ngồi phịch xuống đống củi.</p>
<p>“Thôi tui khai. Mười một giờ bốn mươi tui bỏ lò mười lăm phút, chạy về làm hai ly với ông anh vợ. Thằng Nghĩa trực một mình. Tui lạy cán bộ đừng nói bà Sáu, bả đuổi tui thiệt đó.”</p>
<p>“Còn một giờ rưỡi sáng tui có sang nhà bà Mười xin điếu thuốc. Bả thức vì cúp điện, bả ngồi quạt ngoài hè. Bả nhớ mặt tui.”</p>
<p>“Tui giấu, vì khai ra thì lòi cái vụ rượu.”</p>`,
  y: 'Chú Tám nói dối để giấu chuyện uống rượu và bỏ lò, chứ không phải để giấu chuyện ở sân xưởng. Một giờ rưỡi chú ở ngoài ngõ, trước mặt bà Mười.', key: 1,
  f: [{ t: 'present', who: 'tam', at: 'ngo', a: M('01:30'), b: M('01:33'), q: 'sang nhà bà Mười xin điếu thuốc' }] },

{ id: 'tam4', k: 'loi', n: 'Chú Tám: cách ghi sổ lò', who: 'tam',
  h: `<p>“Ghi sổ thì ghi liền, cán bộ. Tiếp củi xong, đóng cửa lò, quay qua ghi. Tay còn nóng, chữ xấu là phải.”</p>
<p>“Ai mà ngồi ghi một lượt ba dòng cho đẹp thì người đó không có đứng ở miệng lò.”</p>`,
  y: 'Thợ lò ghi sổ ngay sau mỗi đợt củi, nên chữ phải xấu và mực phải khác nhau.',
  f: [] },

// ---------------- lời khai: chị Năm Thắm
{ id: 'tham1', k: 'loi', n: 'Chị Thắm: buổi sáng', who: 'tham',
  h: `<p>“Năm giờ rưỡi tui ra sân phơi trở hàng mộc, như mọi bữa. Thấy cái giàn thứ ba đổ. Tui tưởng chó ủi.”</p>
<p>“Lại gần thấy bàn chân chú Bảy thò ra. Tui la rồi không nhớ gì nữa.”</p>
<p>“Tui có đụng vô người chú không hả? Không. Tui đứng xa cả thước.”</p>`,
  y: 'Chị Thắm phát hiện thi thể lúc 5 giờ 35 và không chạm vào hiện trường.',
  f: [] },

{ id: 'tham2', k: 'loi', n: 'Chị Thắm: chuyện nghe sau bếp', who: 'tham',
  h: `<p>“Tám giờ rưỡi tối tui đi ngang sau bếp, nghe chú Bảy với anh Hai nói chuyện. Tui không có rình, tui đi lấy men.”</p>
<p>“Nghe được hai câu thôi. Chú Bảy nói: <b>khuôn số chín</b>. Rồi chú nói: <b>sáng mai tao đem lên huyện</b>.”</p>
<p>“Giọng chú không lớn. Mà nghe nặng lắm, kiểu người ta nói lần cuối.”</p>`,
  y: 'Tối hôm ấy ông Bảy nói với anh Chương về khuôn số 9 và về chuyện sáng mai lên huyện.', key: 1,
  f: [{ t: 'overheard', q: 'sáng mai tao đem lên huyện' }] },

{ id: 'tham3', k: 'loi', n: 'Chị Thắm: bao thạch cao', who: 'tham',
  h: `<p>“Tám giờ tối tui vô buồng khuôn lấy men xanh. Tui nhớ rõ vì tui phải bước qua hai cái bao thạch cao dựng ngay lối.”</p>
<p>“Bao mới <b>còn nguyên</b>, chưa rạch. Tui còn tính bụng mai rạch ra trộn cho đỡ mỏi tay.”</p>
<p>“Sáng nay vô thì nó rạch rồi, bột đổ ra cả ngoài.”</p>`,
  y: 'Tám giờ tối bao thạch cao mới vẫn còn nguyên. Mọi vệt thạch cao trắng đều được tạo ra sau lúc đó.', key: 1,
  f: [{ t: 'sackSealed', at: M('20:00'), q: 'Bao mới <b>còn nguyên</b>' }] },

{ id: 'tham4', k: 'loi', n: 'Chị Thắm: cái bóng đẩy xe rùa', who: 'tham',
  h: `<p>Chị nhìn xuống đất một lúc lâu.</p>
<p>“Gần hai giờ sáng tui có thức. Tui đứng ở cửa lán. Trời vừa tạnh.”</p>
<p>“Tui thấy một người mặc áo mưa ni-lông đẩy xe rùa đi ngang sân phơi, đi chậm, nặng lắm. Tui tưởng chú Bảy chở đất, vì chú hay làm đêm.”</p>
<p>“Người đó trùm mũ áo mưa. Tui không thấy mặt, cán bộ đừng bắt tui nói tui thấy mặt.”</p>
<p>“Sao tui thức hả?” Chị im. “Tui lấy hai cái tô hàng dạt bỏ vô giỏ. Tô nứt chân, bán ngoài chợ được mười lăm ngàn một cái. Tui lấy, cán bộ muốn ghi thì ghi.”</p>`,
  y: 'Gần hai giờ sáng có một người mặc áo mưa đẩy xe rùa qua sân phơi. Chị Thắm giấu chuyện này vì chị đang lấy hàng dạt của xưởng.', key: 1,
  f: [{ t: 'sawBarrow', at: M('01:50'), q: 'đẩy xe rùa đi ngang sân phơi' },
      { t: 'present', who: 'tham', at: 'sanphoi', a: M('01:48'), b: M('01:52'), q: 'Tui đứng ở cửa lán' }] },

// ---------------- lời khai: Út Nghĩa
{ id: 'nghia1', k: 'loi', n: 'Nghĩa: lời khai đầu', who: 'nghia',
  h: `<p>“Dạ, một giờ tới ba giờ con ngồi với anh Hai ở miệng lò. Hai anh em ngồi suốt.”</p>
<p>“Tiếp củi hả? Dạ… anh Hai tiếp. Con ngồi coi.”</p>
<p>Cậu nhìn ra cửa trong lúc trả lời.</p>`,
  y: 'Nghĩa nói y hệt anh Chương, gần như từng chữ.',
  f: [{ t: 'claim', who: 'nghia', at: 'lo', a: M('01:00'), b: M('03:00'), q: 'con ngồi với anh Hai ở miệng lò' }] },

{ id: 'nghia2', k: 'loi', n: 'Nghĩa: cái võng', who: 'nghia',
  h: `<p>Cậu khóc trước khi nói, rồi nói một hơi.</p>
<p>“Con ngủ. Một giờ mười con chui vô võng trong kho củi, con ngủ tới hai giờ rưỡi mới dậy. Anh Hai biểu con: mày chợp mắt đi, tao coi lò cho.”</p>
<p>“Mưa tạt ướt đầu võng, con co chân lên ngủ tiếp. Dậy thì lưng dính đầy mạt vỏ cây.”
<p>“Trước lúc đó một chút, chừng <b>một giờ năm</b>, con thấy chú Bảy đi ngang miệng lò, cầm cái đèn pin, đi về phía buồng khuôn. Chú không nói gì với tụi con hết. Anh Hai nhìn theo chú một hồi lâu.”</p>
<p>“Con sợ bà Sáu đuổi. Má con mướn nhà, tiền nhà là anh Hai cho. Con xin lỗi.”</p>`,
  y: 'Một giờ năm, ông Bảy còn sống và đang đi về phía buồng khuôn. Năm phút sau Nghĩa chui vào võng ngủ tới hai giờ rưỡi, nên từ đó không ai đứng ở miệng lò làm chứng cho ai hết.', key: 1,
  f: [{ t: 'asleep', who: 'nghia', a: M('01:10'), b: M('02:30'), at: 'khocui', q: 'Một giờ mười con chui vô võng' },
      { t: 'victimAlive', at: M('01:05'), from: 'lo', q: 'chừng <b>một giờ năm</b>, con thấy chú Bảy đi ngang miệng lò' },
      { t: 'present', who: 'chuong', at: 'lo', a: M('01:00'), b: M('01:10'), q: 'anh Hai biểu con: mày chợp mắt đi, tao coi lò cho' }] },

{ id: 'nghia3', k: 'loi', n: 'Nghĩa: ai dặn khai thế nào', who: 'nghia',
  h: `<p>“Sáng nay, lúc còn đứng ngoài sân, anh Hai nói nhỏ với con: cứ nói hai anh em ngồi với nhau suốt ca, đừng nói mày ngủ, nói ra là mất việc.”</p>
<p>“Con tưởng ảnh thương con.”</p>`,
  y: 'Chính anh Chương dặn Nghĩa khai sai, ngay sáng hôm phát hiện thi thể.', key: 1,
  f: [{ t: 'coached', who: 'chuong', q: 'cứ nói hai anh em ngồi với nhau suốt ca' }] },

// ---------------- lời khai: ông Kỳ
{ id: 'ky1', k: 'loi', n: 'Ông Kỳ: tới đây làm gì', who: 'ky',
  h: `<p>“Tôi buôn đồ xưa hai mươi năm. Bến Chùa thì tôi lấy hàng mộc, hàng men, mỗi tháng một chuyến ghe.”</p>
<p>“Chuyến này tôi lấy hai thùng. Đóng sẵn từ chiều, sáng nay chở đi. Chuyện đau lòng quá, tôi ở lại tới khi nào cán bộ cho về.”</p>`,
  y: 'Ông Kỳ nhận mua hàng của xưởng đều đặn và đã đóng sẵn hai thùng.',
  f: [] },

{ id: 'ky2', k: 'loi', n: 'Ông Kỳ: cãi nhau ngoài hiên', who: 'ky',
  h: `<p>“Bảy giờ rưỡi tối ông Lạc ra hiên hỏi tôi về cuốn sách ảnh của tôi. Ông hỏi cái tô trang 44 tôi mua ở đâu.”</p>
<p>“Tôi nói tôi mua của một người ở Rạch Giá, giấy tờ đàng hoàng. Ông Lạc nói một câu rồi bỏ vô.”</p>
<p>“Câu gì à? Ông nói: ‘Ông với tôi cùng biết nó ở đâu ra.’ Tôi nghĩ ông già rồi, nói lẫn.”</p>`,
  y: 'Ông Bảy nói thẳng vào mặt ông Kỳ rằng cả hai đều biết cái tô ấy ở đâu ra.',
  f: [] },

{ id: 'ky3', k: 'loi', n: 'Ông Kỳ: lúc cúp điện', who: 'ky',
  h: `<p>“Mưa to, tôi dậy khép cửa. Mất điện thì tối thui, tôi ra buồng khách. Bà Sáu đốt đèn dầu, cô Lụa pha trà.”</p>
<p>“Ba người ngồi tới khi đèn sáng lại. Tôi có nhìn đồng hồ đeo tay: một giờ hai mươi lăm thì có điện.”</p>
<p>“Rồi tôi về buồng nằm, nghe tiếng mưa dứt thì ngủ.”</p>`,
  y: 'Lời ông Kỳ khớp với lời bà Sáu và chị Lụa về bàn trà lúc mất điện.',
  f: [] },

{ id: 'ky4', k: 'loi', n: 'Ông Kỳ nói thật', who: 'ky',
  h: `<p>Ông tháo kính ra lau, rất lâu, rồi đeo lại.</p>
<p>“Tôi biết. Từ món thứ hai tôi đã biết nó là đồ mới. Người trong nghề cầm lên tay là biết.”</p>
<p>“Nhưng cán bộ nghe cho rõ: tôi không đặt anh ta làm giả. Anh ta đem tới, tôi mua. Tôi bán lại cho người sưu tầm, họ thích thì họ mua, tôi có nói dối ai đâu.”</p>
<p>Ông ngừng. “Cuốn sách ảnh in tên tôi. Cái tô trang 44 là món tôi đắc ý nhất.”</p>`,
  y: 'Ông Kỳ biết mình đang bán đồ mới, và ông đã in một món trong đó vào sách ảnh của mình như hiện vật quý.',
  f: [] },

// ---------------- lời khai: chị Lụa
{ id: 'lua1', k: 'loi', n: 'Chị Lụa: cha chị mấy tháng nay', who: 'lua',
  h: `<p>“Mấy tháng nay cha tui kỳ lắm. Ghi chép hoài. Hỏi thì nói chuyện nghề.”</p>
<p>“Tối qua cha kêu tui lên buồng, đưa tui một cái phong bì. Cha nói: con cầm, chừng nào cha biểu thì đưa.”</p>
<p>Chị nắm chặt vạt áo. “Giờ cha tui chết rồi, ai biểu tui nữa.”</p>`,
  y: 'Tối 20/7 ông Bảy giao cho con gái một cái phong bì và dặn chờ ông bảo mới đưa.',
  f: [] },

{ id: 'lua2', k: 'loi', n: 'Chị Lụa: đêm qua', who: 'lua',
  h: `<p>“Tui ngủ chung buồng với bác Sáu. Nửa đêm mưa, cúp điện, ba người ngồi uống trà ngoài buồng khách.”</p>
<p>“Có điện lại thì bác Sáu vô ngủ, tui ngồi thêm một lát rồi cũng vô. Hai bác cháu nằm tới sáng.”</p>`,
  y: 'Chị Lụa ở cùng bà Sáu từ lúc mất điện cho tới sáng.',
  f: [{ t: 'present', who: 'lua', at: 'nhatren', a: M('01:12'), b: M('02:10'), q: 'Hai bác cháu nằm tới sáng' },
      { t: 'present', who: 'sau', at: 'nhatren', a: M('01:12'), b: M('02:10'), q: 'Hai bác cháu nằm tới sáng' }] },

{ id: 'lua3', k: 'loi', n: 'Chị Lụa đưa phong bì', who: 'lua',
  h: `<p>Chị đi vào buồng, lục dưới chiếu, cầm ra một cái phong bì giấy nâu đã nhàu.</p>
<p>“Tui giữ vì tui sợ. Cha tui mà tố người trong nhà thì cả họ nhìn tui ra sao. Mà xưởng sập thì chú Tám, chị Thắm, thằng Nghĩa lấy gì ăn.”</p>
<p>“Nhưng cán bộ nói đúng. Cha tui chết vì cái phong bì này.” Chị đặt nó xuống bàn. “Cán bộ mở đi.”</p>`,
  y: 'Chị Lụa giao cái phong bì sau khi thấy rằng giữ nó lại chỉ che cho người đã giết cha chị.',
  f: [] },

// ---------------- suy luận
{ id: 's1', k: 'suy', n: 'Giàn phơi không giết ông Bảy', h: `<p>Ván giàn phơi mép tròn, dính đất sét, không ván nào có máu hay tóc. Hai chân giàn gãy bật ra phía lối đi, nghĩa là giàn bị kéo đổ chứ không tự sụm.</p><p>Vết thương sau gáy thì thẳng cạnh, dài chín phân, trong vết có bột xi măng. Giàn phơi không có xi măng ở chỗ nào hết.</p>`, y: 'Người chơi gạt bỏ giả thuyết tai nạn ngay trong buổi sáng đầu tiên.' },
{ id: 's2', k: 'suy', n: 'Xác được chở tới bằng xe rùa', h: `<p>Cát dưới đầu ông Bảy sạch, không thấm máu. Dép ông không dính một hạt cát nào.</p><p>Trên sân có một vệt bánh xe, đi vào thì sâu, đi ra thì nông, và nó nằm đè lên mặt cát mà mưa đã đập phẳng.</p><p>Vậy ông Bảy được chở ra sân phơi, bằng chiếc xe một bánh của xưởng, sau khi mưa tạnh.</p>`, y: 'Sân phơi chỉ là nơi người ta đặt ông xuống.' },
{ id: 's3', k: 'suy', n: 'Ông Bảy chết trong buồng khuôn', h: `<p>Thạch cao trắng đông cứng trên lưng áo ông, in vằn vạch cách nhau hai phân. Cả xưởng chỉ có một thứ có vằn như vậy: cái nắp rãnh thoát nước trong buồng khuôn.</p><p>Trong khe mép bể lọc đất có tóc bạc và một vệt sẫm. Thanh sắt nẹp mép bể dài hơn chín phân, đúng bằng vết lõm sau gáy ông.</p>`, y: 'Hiện trường thật là buồng khuôn, cách chỗ tìm thấy xác sáu chục bước.', key: 1 },
{ id: 's4', k: 'suy', n: 'Ông Bảy chết sau nửa đêm, trước khi mưa tạnh', h: `<p>Tám giờ tối bao thạch cao mới còn nguyên. Vậy thạch cao trắng trên áo ông chỉ có thể dính sau lúc bao được rạch.</p><p>Hồ thạch cao đổ lên lưng ông lúc còn nhão rồi cứng lại ngay trên người ông, nên ông phải nằm ngửa yên một chỗ ít nhất hai mươi phút.</p><p>Máu chỉ đọng sau gáy, không chảy xuống mặt, cũng nói ông nằm ngửa trong lúc còn chảy máu. Vệt bánh xe thì in sau khi mưa tạnh lúc một rưỡi.</p>`, y: 'Khung giờ khép lại quanh khoảng một giờ sáng, trong lúc cả xóm mất điện.' },
{ id: 's5', k: 'suy', n: 'Ông Bảy vào buồng khuôn để lấy khuôn ra', h: `<p>Ngăn số 9 trống, ba cái khuôn khác bị xếp nhầm ngăn và nằm đè lên vệt bụi của chính chúng.</p><p>Trong kho củi có một két gỗ giấu sau đống đất, lót rơm, đầy bột thạch cao trắng và hai mảnh khuôn vỡ. Hai tay nắm của két cách nhau đúng bằng hai vệt bầm trên cẳng tay ông.</p>`, y: 'Ông Bảy đang bưng két khuôn đi, bằng cả hai tay, nên ngã mà không chống tay được.', key: 1 },
{ id: 's6', k: 'suy', n: 'Người khóa tủ khuôn là người giữ chìa thứ hai', h: `<p>Tủ khuôn sáng nay khóa, ổ khóa không có vết cạy. Chìa của ông Bảy vẫn nằm trong túi quần ông.</p><p>Cả xưởng chỉ có hai chìa. Chìa còn lại nằm trong tay anh Hai Chương.</p>`, y: 'Sau khi ông Bảy chết, có người lấy chìa thứ hai khóa tủ lại.', key: 1 },
{ id: 's7', k: 'suy', n: 'Cái lò bị bỏ bốn mươi phút trong ca một giờ tới ba giờ', h: `<p>Sổ lò ghi đốt 76 bó, đếm lại thừa ra 4 bó chưa cháy. Bốn bó ấy rơi vào ba dòng 01:20, 01:40 và 02:00, ba dòng viết một lượt cùng màu mực.</p><p>Côn số 7 ở bầu sau tới ba giờ sáng còn đứng. Thợ lò nói muốn vậy thì phải bỏ lửa chừng bốn mươi phút. Đêm đầu của mẻ cũng cúp điện hai mươi hai phút mà lửa không tụt, vì vẫn có người tiếp củi.</p>`, y: 'Trong ca của anh Chương, từ khoảng một giờ mười tới hai giờ, không ai đứng ở miệng lò.', key: 1 },
{ id: 's8', k: 'suy', n: 'Dấu dép trong màng hồ là dép anh Chương', h: `<p>Dấu in trong màng hồ là dép rọ cao su cỡ 42, quai vá bằng một miếng ruột xe hình vuông.</p><p>Trong nhà có đúng hai đôi cỡ 42. Chú Tám vá bằng kẽm xoắn, in ra vệt ngoằn ngoèo. Anh Chương vá bằng miếng ruột xe cắt vuông.</p><p>Màng hồ chỉ in được dấu lúc còn ướt, tức là ngay sau khi nền bị xối nước đêm qua. Sáng nay anh Chương chạy ra sân chân đất, dép còn để ở thềm nhà trên.</p>`, y: 'Anh Chương đứng trong buồng khuôn ngay sau khi nền vừa được xối rửa.', key: 1 },
{ id: 's9', k: 'suy', n: 'Cái tô “thế kỷ XVII” ra từ khuôn số 9', h: `<p>Lòng khuôn số 9 có một vết nứt vá bằng thạch cao, chỗ vá lõm xuống, nên món đồ đúc ra nổi một đường gân dài cỡ móng tay.</p><p>Cái tô ngâm trong hũ sau buồng khuôn có đường gân ấy. Cái tô ông Bảy giấu dưới gầm giường, ghi “ra lò 4/7”, cũng có đường gân ấy.</p><p>Và cái tô in ở trang 44 cuốn sách ảnh, chú thích là hiện vật thế kỷ XVII, cũng có đúng đường gân ấy, ngay chỗ ông Bảy khoanh bút chì.</p>`, y: 'Một món đồ cổ quý trong sách ảnh thật ra ra lò ở Bến Chùa, từ cái khuôn đã bị đập vỡ đêm qua.', key: 1 },
{ id: 's10', k: 'suy', n: 'Người làm đồ giả là người giữ khuôn số 9', h: `<p>Sổ khuôn ghi mười một lần mượn khuôn số 9 trong hai năm, lần nào cũng ký H.C.</p><p>Ông Kỳ viết biên nhận sáu món, tạm ứng bốn mươi triệu, cho một người ký tắt T.H.C. Ba lần trả nợ bằng tiền mặt mười lăm triệu đều do Trần Hữu Chương đứng nộp, trong khi sổ sách xưởng không sinh ra nổi số tiền đó.</p><p>Hũ ngâm đặt sau buồng khuôn, chỗ chỉ người coi kho mới có việc đi qua.</p>`, y: 'Chuỗi giấy tờ và chữ ký chỉ về một người, và người đó cũng là người giữ chìa tủ khuôn.', key: 1 },
];

module.exports = { cards };
