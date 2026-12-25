// SPOILERS. Things, papers and the player's own conclusions. Statements are in loikhai.js.
// k: vat = object, giay = paper, suy = conclusion.  ch: earliest chapter.  pl: where it is found.
// h: what the player reads.  y: what it proves (end recap only).  ex: whom or what it rules out.
// f: machine-readable facts for giai.js. Every fact quotes the card text in q.
const M = require('./model').M;

const cards = [

// ================= CHƯƠNG 1
{ id: 'baocao', ch: 1, pl: 'đầu chương 1', k: 'giay', n: 'Báo cáo của phường', src: 'Anh Tín, công an phường, 6 giờ 15 sáng 13/11/2009',
  h: `<div class="doc typed"><h4>Báo cáo ban đầu</h4>
<p>Người chết: ông Lương Văn Thạnh, 68 tuổi, chủ nhà số 19 phố Bến.</p>
<p>5 giờ 20 sáng, anh Huy (con trai) và chú Đấu (người làm) bắc thang từ dưới sân, leo lên hiên nhà sau. Hai người thấy ông gục trên bàn viết.</p>
<p>6 giờ tôi tới nơi, dán niêm phong phòng. Trước tôi chỉ có hai người đó bước vào.</p>
<p>Đêm qua nước lụt trong sân sâu hơn hai mét. Nhà sau chỉ có một mình ông Thạnh. Sáu người còn lại đều ở trên lầu nhà trước: anh Huy, chị Ngân, chú Đấu, bà Hường, ông Định, cô Quyên.</p>
<p>Cái sân nằm kín ở giữa. Hai bên là tường cao của nhà hàng xóm, không có cửa.</p></div>`,
  y: 'Chỉ có sáu người ở gần ông Thạnh đêm đó, và giữa họ với ông là một cái sân đầy nước.', key: 1,
  f: [{ t: 'closed', q: 'Hai bên là tường cao của nhà hàng xóm, không có cửa' }, { t: 'six', q: 'Sáu người còn lại đều ở trên lầu nhà trước' }] },

{ id: 'banve', ch: 1, pl: 'đầu chương 1', k: 'giay', n: 'Bản vẽ ngôi nhà', i: 'v-banve', src: 'Chị Ngân đưa. Người vẽ là cô Quyên',
  h: `<div class="doc"><h4>Nhà số 19 phố Bến, bản vẽ hiện trạng</h4>
<p>Người vẽ: Đỗ Thanh Quyên. Vẽ xong lúc 23 giờ 40, ngày 12/11/2009.</p>
<ol class="log">
<li><b>Lầu nhà trước</b><span>Phía phố: phòng 1 (chị Ngân), phòng 2 (ông Định). Ở giữa: gian giữa, có cầu thang và lỗ kéo đồ. Phía sân: phòng 3 (cô Quyên), phòng 4 (anh Huy), phòng kho.</span></li>
<li><b>Hiên nhà trước</b><span>Gian giữa, phòng 3 và phòng 4 đều có cửa mở ra hiên này.</span></li>
<li><b>Sân</b><span>Bốn chum nước, hai ghế đá. Cây hoa giấy ở góc sân.</span></li>
<li><b>Phòng ông Thạnh, lầu nhà sau</b><span>Giường ở vách trái. Tủ áo ở vách phải. Bàn viết ở góc trong, sau tủ áo. Kệ sách cạnh giường. Rương nằm trên nắp cầu thang.</span></li>
</ol></div>
<p>“Vẽ kỹ ghê,” chị Hạ trải tờ giấy ra bàn. “Mình dùng bản này làm bản đồ luôn.”</p>`,
  y: 'Bản vẽ có hai chỗ không ổn. Trong sân thiếu cái bục gỗ. Còn trong phòng ông Thạnh, cái bàn viết nằm đúng chỗ ông mới kéo tới trong đêm, chỗ mà chỉ người đã vào phòng mới biết. Cái rương trên nắp cầu thang cũng vậy.', key: 1,
  f: [{ t: 'deskDrawn', by: 'quyen', at: M('23:40'), q: 'Bàn viết ở góc trong, sau tủ áo' }, { t: 'ownDoor', who: ['quyen', 'huy'], q: 'Gian giữa, phòng 3 và phòng 4 đều có cửa mở ra hiên này' }] },

{ id: 'khamnghiem', ch: 1, pl: 'phongong', k: 'giay', n: 'Biên bản khám nghiệm', src: 'Bác sĩ pháp y, sáng 13/11',
  h: `<div class="doc typed"><h4>Khám nghiệm tại chỗ</h4>
<p>Lương Văn Thạnh, nam, 68 tuổi.</p>
<p>Chết trong khoảng 21 giờ tới 24 giờ ngày 12/11.</p>
<p>Nguyên nhân: một vết dập ở phía sau đầu, hình tròn, rộng 3 cm. Vật gây ra vết này nặng, nhẵn, không có cạnh.</p>
<p>Ông đang ngồi ở bàn viết thì bị đánh từ phía sau, chết gần như ngay lập tức. Không có dấu vật lộn. Quần áo khô. Không ai dời ông đi chỗ khác.</p></div>
<p>“Ông ngồi quay lưng lại với người đó,” bác sĩ nói. “Một là ông không nghe tiếng chân. Hai là ông không sợ.”</p>`,
  y: 'Ông Thạnh chết ngay tại bàn viết, bị một vật nặng và nhẵn đánh từ phía sau.', key: 1,
  f: [{ t: 'doctor', a: M('21:00'), b: M('00:00'), q: 'Chết trong khoảng 21 giờ tới 24 giờ' }, { t: 'diedHere', place: 'R', q: 'Không ai dời ông đi chỗ khác' }, { t: 'wound', q: 'nặng, nhẵn, không có cạnh' }] },

{ id: 'banviet', ch: 1, pl: 'phongong', k: 'vat', n: 'Mặt bàn viết', i: 'v-banviet', src: 'Phòng ông Thạnh',
  h: `<p>Cái bàn gỗ nhỏ kê sát góc trong, khuất sau tủ áo. Đèn dầu trên bàn đã cháy cạn.</p>
<p>Mặt bàn phủ một lớp bụi mỏng. Trên lớp bụi có hai khoảng sạch. Một khoảng hình con cá, dài một gang tay. Một khoảng vuông, bằng cuốn vở học trò.</p>
<p>“Hai món đồ từng nằm ở đây lâu ngày,” chị Hạ nói. “Giờ mất cả hai.”</p>`,
  y: 'Hung thủ lấy đi hai món trên bàn: vật nặng hình con cá và một cuốn vở.', key: 1,
  f: [{ t: 'missing', q: 'Một khoảng hình con cá' }, { t: 'missingBook', q: 'Một khoảng vuông, bằng cuốn vở học trò' }] },

{ id: 'sankho', ch: 1, pl: 'phongong', k: 'vat', n: 'Sàn phòng ông Thạnh', i: 'v-sankho', src: 'Phòng ông Thạnh',
  h: `<p>Sàn gỗ có hai hàng dấu chân bùn, đi từ cửa hiên tới bàn viết. Đó là dấu của anh Huy và chú Đấu lúc 5 giờ 20 sáng nay. Anh Tín đã so từng dấu.</p>
<p>Ngoài hai hàng dấu đó, sàn sạch. Không có vết bùn nào khác, cũng không có vệt nước lụt. Sàn hiên và lan can bên ngoài cũng vậy.</p>
<p>Chị Hạ nhúng ngón tay vào ca nước lụt, nhỏ một giọt xuống sàn. Giọt nước khô đi, để lại một đốm bùn đỏ.</p>
<p>“Đêm qua ai lội nước mà vào đây thì phải nhỏ đầy sàn,” chị nói. “Người đó vào phòng lúc còn khô.”</p>`,
  y: 'Người vào phòng ông Thạnh trong đêm không hề lội nước.', key: 1, ex: 'Loại cách bơi hoặc lội qua sân. Vì vậy cũng loại người bị ướt đêm đó.',
  f: [{ t: 'dryFloor', q: 'Không có vết bùn nào khác, cũng không có vệt nước lụt' }] },

{ id: 'napthang', ch: 1, pl: 'phongong', k: 'vat', n: 'Cái rương trên nắp cầu thang', i: 'v-ruong', src: 'Phòng ông Thạnh',
  h: `<p>Phòng này có một cầu thang đi thẳng xuống bếp nhà sau. Miệng cầu thang đậy bằng nắp gỗ. Trên nắp có một cái rương đầy sách, nặng chừng 60 kg.</p>
<p>Anh Tín đứng dưới cầu thang đẩy thử. Cái nắp không nhúc nhích.</p>
<p>Mấy bậc thang trên cùng không bị ngập. Trên đó không có một dấu bùn nào. Dấu chân của chị Ngân lúc 5 giờ sáng dừng lại ở mấy bậc bên dưới.</p>`,
  y: 'Không ai vào phòng bằng cầu thang nhà sau. Chỉ còn đường qua hiên.', key: 1, ex: 'Loại đường cầu thang nhà sau.',
  f: [{ t: 'hatch', q: 'Cái nắp không nhúc nhích' }] },

{ id: 'xodot', ch: 1, pl: 'phongong', k: 'vat', n: 'Cái xô hứng nước dột', src: 'Phòng ông Thạnh',
  h: `<p>Cái xô nhựa đặt sát cửa sổ nhìn ra sân. Trong xô có nước mưa, trong veo, sâu 6 cm. Ngay phía trên có một viên ngói bị xô lệch.</p>
<p>Sàn quanh cái xô còn đọng nước mưa, chưa ai lau.</p>`,
  y: 'Đêm đó mái nhà dột ngay cạnh cửa sổ, đúng chỗ ông Thạnh vẫn kê bàn viết.',
  f: [{ t: 'leak', q: 'Cái xô nhựa đặt sát cửa sổ nhìn ra sân' }] },

{ id: 'trangcuoi', ch: 1, pl: 'phongong', k: 'giay', n: 'Cuốn sổ và cái chuông của ông Thạnh', i: 'v-chuong', src: 'Phòng ông Thạnh, trên bàn viết',
  h: `<div class="doc hand"><h4>12/11</h4><ol class="log">
<li><b>19 giờ</b><span>Gõ chuông.</span></li>
<li><b>20 giờ</b><span>Gõ chuông. Mưa lớn.</span></li>
<li><b>21 giờ</b><span>Gõ chuông. Con Ngân ra hiên vẫy.</span></li>
<li><b>22 giờ</b><span>Gõ chuông. Tạnh mưa rồi. Nước còn lên.</span></li></ol></div>
<p>Sau dòng 22 giờ là giấy trắng. Cạnh cuốn sổ có cái chuông đồng nhỏ.</p>
<p>“Nhà em có lệ,” chị Ngân nói. “Đêm lụt, ai ở nhà sau thì cứ đầu giờ gõ ba tiếng chuông, cho nhà trước yên tâm.”</p>`,
  y: '22 giờ ông Thạnh còn sống. 23 giờ thì không còn ai gõ chuông nữa.', key: 1,
  f: [{ t: 'aliveBell', at: M('22:00'), q: '<li><b>22 giờ</b><span>Gõ chuông' }, { t: 'silent', at: M('23:00'), q: 'Sau dòng 22 giờ là giấy trắng' }] },

{ id: 'dienthoai', ch: 1, pl: 'phongong', k: 'vat', n: 'Điện thoại của ông Thạnh', src: 'Phòng ông Thạnh, trong túi áo khoác',
  h: `<p>Cuộc gọi cuối cùng ông bắt máy: chị Ngân gọi tới lúc 21 giờ 48, nói sáu phút.</p>
<p>Từ đó tới 23 giờ, máy không gọi đi, cũng không có ai gọi tới. Sau đó là hai cuộc gọi nhỡ của chị Ngân, lúc 23 giờ 06 và 23 giờ 08.</p>`,
  y: 'Lúc 21 giờ 54 ông Thạnh vừa nói chuyện xong với con gái. Sau đó ông không nói chuyện điện thoại với ai nữa. Vậy tiếng nói bà Hường nghe thấy là ông đang nói với người đứng trong phòng.', key: 1,
  f: [{ t: 'call', a: M('21:48'), b: M('21:54'), q: 'lúc 21 giờ 48, nói sáu phút' }, { t: 'missed', at: [M('23:06'), M('23:08')], q: 'lúc 23 giờ 06 và 23 giờ 08' }] },

{ id: 'canhhoa', ch: 1, pl: 'phongong', k: 'vat', n: 'Hai cánh hoa giấy', i: 'v-canhhoa', src: 'Phòng ông Thạnh, cách cửa hiên ba bước',
  h: `<p>Hai cánh hoa giấy màu hồng dính trên sàn. Cánh hoa bị giẫm bẹp nhưng sạch, không dính chút bùn nào.</p>
<p>Cây hoa giấy trồng ở góc sân, leo theo vách tường lên tới ngang mái hiên. Hoa rụng xuống sân thì dính bùn đỏ hết.</p>
<p>“Hai cánh hoa này theo chân ai đó vào phòng,” chị Hạ nói. “Mà chân người đó không có bùn.”</p>`,
  y: 'Hung thủ mang hai cánh hoa sạch từ mặt bục vào phòng.',
  f: [{ t: 'cleanPetals', q: 'không dính chút bùn nào' }] },

{ id: 'phongbi', ch: 1, pl: 'phongong', k: 'giay', n: 'Phong bì rỗng', src: 'Phòng ông Thạnh, trong sọt giấy',
  h: `<div class="doc"><p>Gửi: ông Lương Văn Thạnh, số 19 phố Bến.</p><p>Không ghi tên người gửi. Dấu bưu điện Đà Nẵng, ngày 2/10/2009.</p></div>
<p>Trong phong bì không còn lá thư nào.</p>`,
  y: 'Có người gửi thư không ký tên cho ông Thạnh. Chị Ngân đã cất lá thư đi.',
  f: [{ t: 'envelope', q: 'Không ghi tên người gửi' }] },

{ id: 'bantin', ch: 1, pl: 'giangiua', k: 'giay', n: 'Bản tin lũ lúc 22 giờ', i: 'v-radio', src: 'Gian giữa. Bà Hường chép vào mặt sau tờ lịch',
  h: `<div class="doc hand"><p>22 giờ. Nước sông còn lên. Đỉnh lũ khoảng 22 giờ 30. Sau nửa đêm nước rút nhanh.</p></div>
<p>“Cả sáu người ngồi quanh cái radio này,” bà Hường nói. “Đài đang đọc thì nghe ba tiếng chuông bên phòng ông. 22 giờ 05 hết bản tin, ai về phòng nấy.”</p>`,
  y: 'Lúc ông Thạnh gõ chuông, cả sáu người đều ngồi ở gian giữa. Vậy đúng là ông gõ, và trước 22 giờ 05 không ai qua phòng ông được.', key: 1,
  f: [{ t: 'gathered', a: M('22:00'), b: M('22:05'), q: 'Cả sáu người ngồi quanh cái radio này' }] },

{ id: 'vachphan', ch: 1, pl: 'giangiua', k: 'giay', n: 'Vạch phấn đo nước', src: 'Vách cầu thang nhà trước. Chú Đấu vạch, chị Hạ đo lại',
  h: `<div class="doc"><h4>Nước sâu bao nhiêu, tính từ nền sân</h4><ol class="log">
<li><b>18 giờ</b><span>0,20 m</span></li><li><b>19 giờ</b><span>0,65 m</span></li><li><b>20 giờ</b><span>1,15 m</span></li><li><b>21 giờ</b><span>1,70 m</span></li>
<li><b>22 giờ</b><span>2,10 m</span></li><li><b>22 giờ 30</b><span>2,15 m, cao nhất</span></li><li><b>23 giờ</b><span>2,10 m</span></li><li><b>24 giờ</b><span>1,85 m</span></li>
</ol><p>Nền sân và nền tầng trệt cao bằng nhau.</p></div>`,
  y: 'Từ 22 giờ tới 23 giờ nước sâu hơn hai mét. Muốn lội qua sân thì ướt từ đầu tới chân.', key: 1,
  f: [{ t: 'water', m: [['18:00', .20], ['19:00', .65], ['20:00', 1.15], ['21:00', 1.70], ['22:00', 2.10], ['22:30', 2.15], ['23:00', 2.10], ['00:00', 1.85]].map(([a, b]) => [M(a), b]), q: '2,15 m, cao nhất' }] },

{ id: 'nhangden', ch: 1, pl: 'giangiua', k: 'vat', n: 'Bát nhang và hai cây nến', i: 'v-nhangden', src: 'Gian giữa, dưới gầm bàn thờ',
  h: `<p>Bát nhang nhỏ có ba chân nhang còn mới. Bên cạnh là hai cây nến cháy dở.</p>
<p>Bao nến ghi: cháy được 2 giờ. Hai cây nến đều còn đúng một nửa.</p>
<p>“Vậy là có người ngồi đây chừng một tiếng,” chị Hạ nói. “Mà sao phải giấu dưới gầm?”</p>`,
  y: 'Có người thức ở gian giữa chừng một tiếng. Lời khai “ngủ liền” là không đúng.',
  f: [{ t: 'candles', mins: 60, q: 'Hai cây nến đều còn đúng một nửa' }] },

{ id: 'vetbun', ch: 1, pl: 'giangiua', k: 'vat', n: 'Vệt bùn trên cầu thang', i: 'v-vetbun', src: 'Gian giữa',
  h: `<p>Mấy bậc thang trên cùng không bị ngập, vậy mà dính đầy bùn đỏ.</p>
<p>Bùn nhỏ thành vệt, băng qua gian giữa, tới trước cửa phòng 4 thì hết. Phòng 4 là phòng anh Huy.</p>
<p>Vệt bùn này đã khô cứng, nứt ra từng miếng. Dấu chân còn ướt của chị Ngân lúc sáng sớm in đè lên trên.</p>`,
  y: 'Trong đêm anh Huy đã xuống nước rồi trở lên phòng.',
  f: [{ t: 'huyWet', q: 'tới trước cửa phòng 4 thì hết' }] },

{ id: 'bangkhen', ch: 1, pl: 'giangiua', k: 'giay', n: 'Tấm bằng khen năm 1996', i: 'v-bangkhen', src: 'Gian giữa, treo giữa vách', key: 1,
  h: `<div class="doc typed"><p>Khen ông LƯƠNG VĂN THẠNH, phường Bến Thu, đã một mình chèo ghe cứu năm người trong đêm lụt 14 rạng 15/11/1996.</p></div>
<p>Cạnh tấm bằng là ảnh ông Thạnh đứng bên một chiếc ghe gỗ.</p>
<p>“Bà Hường là một trong năm người đó,” chị Ngân nói. “Ở phố này ai cũng nhớ ơn ba em.”</p>`,
  y: 'Cả phố tin ông Thạnh là người cứu năm mạng người. Lời khen này đặt sai chỗ.',
  f: [{ t: 'heroClaim', q: 'một mình chèo ghe cứu năm người' }] },

{ id: 'viecchieu', ch: 1, pl: 'giangiua', k: 'giay', n: 'Bảng chia việc chiều 12/11', src: 'Chị Ngân viết, dán ở vách gian giữa',
  h: `<div class="doc hand"><h4>Chạy lụt</h4><ol class="log">
<li><b>Chú Đấu</b><span>Buộc cái bục gỗ ngoài sân. Xong thì xuống tầng trệt cột đồ vào dây.</span></li>
<li><b>Anh Huy</b><span>Ở tầng trệt, cột đồ vào dây.</span></li>
<li><b>Ngân, bà Hường</b><span>Ở gian giữa, kéo đồ lên.</span></li>
<li><b>Cô Quyên</b><span>Lấy cây sào có móc, gỡ đèn lồng ngoài sân, cất vào thùng.</span></li>
<li><b>Bác Định</b><span>Khách, khỏi làm.</span></li></ol></div>
<p>Trên sàn gian giữa có một cái lỗ vuông, có nắp đậy. Mùa lụt, người ta kéo đồ từ tầng trệt lên lầu qua cái lỗ này.</p>`,
  y: 'Chiều đó chỉ có một người được giao việc ở ngoài sân sau khi chú Đấu buộc bục xong.',
  f: [{ t: 'jobs', q: 'gỡ đèn lồng ngoài sân, cất vào thùng' }] },

{ id: 'haihien', ch: 1, pl: 'hien', k: 'giay', n: 'Khoảng cách hai cái hiên', src: 'Chị Hạ và bạn đo bằng thước dây',
  h: `<div class="doc"><ol class="log">
<li><b>4,40 m</b><span>từ hiên nhà trước sang hiên nhà sau</span></li>
<li><b>2,70 m</b><span>từ nền sân lên sàn hiên, hai bên cao bằng nhau</span></li>
<li><b>0,90 m</b><span>lan can của mỗi hiên</span></li></ol></div>
<p>Giữa mỗi lan can có một cánh cửa nhỏ. Hai cánh cửa nằm đối diện nhau.</p>
<p>“Nhảy thì không ai nhảy nổi,” chị Hạ nói. “Mà đêm qua bên dưới toàn là nước.”</p>`,
  y: 'Hai cái hiên đối diện nhau, cách nhau 4,40 m. Sàn hiên cao hơn nền sân 2,70 m.', key: 1,
  f: [{ t: 'gap', d: 4.40, h: 2.70, q: 'từ hiên nhà trước sang hiên nhà sau' }] },

{ id: 'chotcua', ch: 1, pl: 'hien', k: 'vat', n: 'Chốt cửa lan can', i: 'v-chotcua', src: 'Hiên nhà trước',
  h: `<p>Cánh cửa nhỏ giữa lan can cài bằng một cái chốt sắt rỉ. Trên lớp rỉ có vết xước mới, sáng màu sắt. Rỉ sét nên không lấy được dấu tay.</p>
<p>Anh Tín qua xem cánh cửa bên hiên nhà sau. Chốt bên đó cũng có vết xước mới.</p>
<p>“Cả năm nay không ai mở hai cánh cửa này,” chị Ngân nói.</p>`,
  y: 'Trong đêm có người mở cả hai cánh cửa lan can.', key: 1,
  f: [{ t: 'gates', q: 'Chốt bên đó cũng có vết xước mới' }] },

{ id: 'maingoi', ch: 1, pl: 'hien', k: 'vat', n: 'Mái ngói và đầu tường', src: 'Anh Tín leo thang xem khắp',
  h: `<p>Muốn đi trên cao từ nhà trước ra nhà sau thì phải leo lên mái ngói, rồi đi dọc theo đầu tường.</p>
<p>Ngói cũ, giẫm lên là bể. Anh Tín không thấy viên nào bể. Rêu trên đầu tường còn nguyên, không có chỗ nào bị trầy.</p>`,
  y: 'Không ai đi trên mái.', ex: 'Loại đường mái ngói, và loại người lạ từ nhà hàng xóm leo sang.',
  f: [{ t: 'roof', q: 'Rêu trên đầu tường còn nguyên' }] },

{ id: 'daydenlong', ch: 1, pl: 'hien', k: 'vat', n: 'Dây treo đèn lồng', src: 'Hiên nhà trước',
  h: `<p>Một sợi dây kẽm căng dưới mái, cao hơn đầu người, từ hiên này sang hiên kia. Trên dây có mười hai cái móc. Không còn cái đèn nào.</p>
<p>Sợi dây chỉ to bằng cây tăm. Treo đèn thì được, người đu lên là đứt.</p>`,
  y: 'Không ai đu dây qua sân. Mười hai cái móc là mười hai cái đèn.',
  f: [{ t: 'wire', q: 'người đu lên là đứt' }, { t: 'lanternHooks', n: 12, q: 'Trên dây có mười hai cái móc' }] },

// ================= CHƯƠNG 2
{ id: 'bucgo', ch: 2, pl: 'san', k: 'vat', n: 'Cái bục gỗ giữa sân', i: 'v-bucgo', src: 'Sân',
  h: `<p>Đây là sân khấu nhỏ. Tối thứ bảy có người ngồi đờn hát cho khách nghe. Bục dài 4,00 m, rộng 2,00 m, cao 0,22 m. Hai đầu bục gần chạm tới chân hai cái hiên.</p>
<p>Bốn chum nước, hai ghế đá, nền gạch, chỗ nào cũng phủ bùn đỏ dày 1 cm. Riêng mặt bục không có bùn. Trên đó chỉ có hoa giấy, cánh hoa còn hồng.</p>`,
  y: 'Đồ vật nào chìm dưới nước lụt cũng bị phủ bùn. Mặt bục sạch, tức là đêm qua mặt bục chưa hề chìm.', key: 1,
  f: [{ t: 'stage', L: 4.00, W: 2.00, H: .22, q: 'dài 4,00 m, rộng 2,00 m, cao 0,22 m' }, { t: 'stageClean', q: 'Riêng mặt bục không có bùn' }] },

{ id: 'hoagiam', ch: 2, pl: 'san', k: 'vat', n: 'Lối hoa bị giẫm', i: 'v-hoagiam', src: 'Sân, trên mặt bục',
  h: `<p>Hoa giấy ướt dính kín mặt bục. Ở giữa có một lối đi thẳng từ đầu này sang đầu kia, hoa trên lối đó dập nát.</p>
<p>Hai đầu lối đi nằm ngay dưới hai cánh cửa lan can. Mưa làm hoa rụng tới 21 giờ 30 mới tạnh, vậy mà không có cánh hoa nào rơi đè lên chỗ dập.</p>
<p>Trên lối đi không có bùn. Sáng nay ai bước xuống sân cũng dính bùn tới mắt cá.</p>
<p>“Không nhìn ra cỡ chân,” chị Hạ nói. “Chỉ biết là người đó đi lên đây trước khi có bùn.”</p>`,
  y: 'Sau khi tạnh mưa, có người đi dọc cái bục, từ hiên này sang hiên kia, chân sạch.', key: 1,
  f: [{ t: 'crossed', q: 'một lối đi thẳng từ đầu này sang đầu kia' }, { t: 'afterRain', at: M('21:30'), q: 'không có cánh hoa nào rơi đè lên chỗ dập' }] },

{ id: 'daybuc', ch: 2, pl: 'san', k: 'vat', n: 'Dây buộc bục', i: 'v-nuthaitai', src: 'Sân, bốn góc bục',
  h: `<p>Bốn góc bục có bốn vòng sắt chôn dưới nền. Ba vòng còn dây. Vòng thứ tư trống không.</p>
<p>Mỗi sợi dây dài 3 m, nằm chùng dưới đất.</p>
<p>Đầu dây thắt một kiểu nút lạ, có hai vòng nhỏ chĩa ra hai bên như hai cái tai.</p>`,
  y: 'Dây dài 3 m thì cái bục có thể nổi lên cao hai mét. Và nút hai tai là nút của ông Lành.', key: 1,
  f: [{ t: 'longRopes', len: 3, q: 'Mỗi sợi dây dài 3 m' }, { t: 'knotOn', obj: 'dây buộc bục', q: 'hai vòng nhỏ chĩa ra hai bên như hai cái tai' }] },

{ id: 'denlong', ch: 2, pl: 'san', k: 'vat', n: 'Đèn lồng bẹp dưới mép bục', i: 'v-denlong', src: 'Sân, mép phải của bục',
  h: `<p>Một cái đèn lồng đỏ, khung sắt, bị mép bục đè bẹp.</p>
<p>Trên nền gạch còn vết cũ, chỗ cái bục nằm bao nhiêu năm nay. Bây giờ cái bục nằm lệch sang phải 40 cm so với vết đó.</p>
<p>“Bục nặng vậy mà lệch được bốn tấc,” anh Tín gãi đầu. “Đêm qua ai khiêng?”</p>`,
  y: 'Đèn lồng rơi xuống nước trong đêm, rồi cái bục hạ xuống đè lên. Vậy lúc đèn rơi, cái bục đang ở phía trên.', key: 1,
  f: [{ t: 'under', obj: 'đèn lồng', q: 'bị mép bục đè bẹp' }, { t: 'shift', d: .40, q: 'lệch sang phải 40 cm' }] },

{ id: 'concadong', ch: 2, pl: 'san', k: 'vat', n: 'Con cá đồng dưới gầm bục', i: 'v-concadong', src: 'Sân, dưới gầm bục',
  h: `<p>Sáu anh dân quân xúm lại mới nhấc nổi một bên bục. Anh Tín thò tay vào gầm, lấy ra một con cá chép bằng đồng, dài một gang tay, nặng 1,4 kg. Lưng cá tròn và nhẵn.</p>
<p>Chị Ngân nhìn là nhận ra. “Đồ chặn giấy của ba. Ba để trên bàn viết.”</p>
<p>“Ngâm nước lụt cả đêm, còn dấu tay nào nữa,” anh Tín tiếc rẻ.</p>`,
  y: 'Con cá đồng là vật gây án. Tối đó con cá còn ở trên bàn viết, vậy mà sáng ra nằm dưới gầm bục. Lúc hung thủ thả con cá xuống nước, cái bục phải đang nổi.', key: 1,
  f: [{ t: 'under', obj: 'con cá đồng', q: 'Anh Tín thò tay vào gầm, lấy ra một con cá chép bằng đồng' }, { t: 'weapon', id: 'cadong', q: 'Lưng cá tròn và nhẵn' }] },

{ id: 'khucgo', ch: 2, pl: 'san', k: 'giay', n: 'Thả thử khúc gỗ vào chậu nước', i: 'v-khucgo', src: 'Khúc gỗ dư lúc đóng bục, chú Đấu giữ lại',
  h: `<p>Khúc gỗ nặng 1,9 kg. Thả vào chậu nước, khúc gỗ nổi.</p>
<div class="doc hand"><p>Khúc gỗ: 4 lít. 4 lít nước nặng 4 kg. Gỗ nhẹ hơn nước.</p>
<p>Cả cái bục: 685 lít gỗ, nặng 330 kg.</p>
<p>Muốn dìm cái bục xuống phải đè thêm 355 kg nữa.</p>
<p>Một người đứng ở đầu bục thì chỗ đó chúi xuống chừng 2,5 cm. Mặt bục vẫn khô.</p>
<p>Nước sâu chừng 18 cm là bục bắt đầu nổi. Lúc nổi, mặt bục cao hơn mặt nước chừng 4 cm.</p>
<p>Nếu buộc bục xuống nền thì mỗi sợi dây bị kéo căng gần 90 kg. Tay không gỡ nút không nổi.</p></div>
<p>“Trên cạn thì sáu người khiêng,” chị Hạ gấp một chiếc thuyền giấy thả vào chậu, lấy ngón tay đẩy nhẹ. “Dưới nước thì một ngón tay là đủ.”</p>`,
  y: 'Bục gỗ nổi trên nước và chở được người. Khi nước đã nhấc bục lên thì dây căng cứng, không gỡ ra được.', key: 1,
  f: [{ t: 'floats', kg: 330, litres: 685, spare: 355, q: '685 lít gỗ, nặng 330 kg' }, { t: 'tight', kg: 90, q: 'mỗi sợi dây bị kéo căng gần 90 kg' }, { t: 'dip', cm: 2.5, q: 'chúi xuống chừng 2,5 cm' }, { t: 'liftAt', cm: 18, q: 'Nước sâu chừng 18 cm là bục bắt đầu nổi' }] },

{ id: 'gheco', ch: 2, pl: 'tangtret', k: 'vat', n: 'Chiếc ghe cũ', i: 'v-gheco', src: 'Tầng trệt nhà trước, để trên kệ cho khách xem',
  h: `<p>Tấm bảng nhỏ ghi: chiếc ghe cứu người đêm lụt 1996.</p>
<p>Đáy ghe thủng một lỗ bằng miệng tô, thủng từ nhiều năm trước. Trong lòng ghe đầy bùn.</p>
<p>Ghe rộng 1,20 m. Cửa ra sân chỉ rộng 0,90 m.</p>
<p>Sợi dây ở mũi ghe đã mục. Đầu dây thắt một cái nút có hai vòng nhỏ chĩa ra hai bên.</p>`,
  y: 'Chiếc ghe này không chở ai qua sân được. Nhưng cái nút trên dây ghe giống hệt nút trên dây buộc bục.', key: 1, ex: 'Loại cách dùng ghe.',
  f: [{ t: 'boat', w: 1.20, door: .90, q: 'Đáy ghe thủng một lỗ bằng miệng tô' }, { t: 'knotOn', obj: 'ghe năm 1996', q: 'một cái nút có hai vòng nhỏ chĩa ra hai bên' }] },

{ id: 'vachlut', ch: 2, pl: 'tangtret', k: 'vat', n: 'Vạch lụt trên tường', src: 'Tầng trệt nhà trước',
  h: `<p>Sau mỗi trận lụt lớn, nhà này sơn một vạch lên tường để nhớ.</p>
<div class="doc"><ol class="log"><li><b>1978</b><span>1,60 m</span></li><li><b>1996</b><span>2,20 m</span></li><li><b>2007</b><span>1,30 m</span></li></ol></div>
<p>Vạch bùn đêm qua còn ướt, cao 2,15 m.</p>
<p>“Chiều qua loa phường nói lũ xấp xỉ năm 1996,” anh Tín nhớ lại. “Ai nhìn cái vạch này cũng biết trước nước sẽ lên tới đâu.”</p>`,
  y: 'Người sắp đặt chuyện này biết trước đêm đó nước sẽ lên gần tới sàn hiên.',
  f: [{ t: 'mark96', h: 2.20, q: '<li><b>1996</b><span>2,20 m</span></li>' }] },

{ id: 'thang', ch: 2, pl: 'tangtret', k: 'vat', n: 'Cái thang và mấy tấm ván', src: 'Tầng trệt nhà trước',
  h: `<p>Cả nhà chỉ có một cái thang, dài 3,20 m. Tấm ván dài nhất là 2,50 m.</p>
<p>Anh Tín gác thử cái thang từ hiên này sang hiên kia. Thang hụt hơn một mét.</p>`,
  y: 'Không có thang hay ván nào bắc được qua sân.', ex: 'Loại cách bắc thang, bắc ván.',
  f: [{ t: 'ladder', len: 3.20, board: 2.50, q: 'Thang hụt hơn một mét' }] },

{ id: 'aouot', ch: 2, pl: 'phonghuy', k: 'vat', n: 'Bộ đồ ướt đầy bùn', i: 'v-aouot', src: 'Phòng 4, dưới gầm giường',
  h: `<p>Một cái áo thun và một cái quần đùi, còn ướt, dính đầy bùn đỏ, nhét sâu dưới gầm giường anh Huy.</p>`,
  y: 'Anh Huy đã ngụp dưới nước lụt trong đêm và cố giấu chuyện đó.',
  f: [{ t: 'huyWet', q: 'còn ướt, dính đầy bùn đỏ' }] },

{ id: 'capda', ch: 3, pl: 'phonghuy', k: 'giay', n: 'Cái cặp da ướt', i: 'v-capda', src: 'Phòng 4, sau tủ áo',
  h: `<p>Trong cặp có 200 triệu đồng và một tờ giấy, cả hai đều ướt sũng.</p>
<div class="doc typed"><p>GIẤY NHẬN CỌC. Bán nhà số 19 phố Bến. Đã nhận cọc 200 triệu đồng, ngày 5/11/2009.</p><p>Người bán: Lương Văn Thạnh <i>(chữ ký)</i></p></div>
<p>Chị Hạ đặt tờ giấy cạnh cuốn sổ của ông Thạnh. “Chữ ông nghiêng, nét mảnh. Chữ ký này đứng, nét đậm. Không phải ông ký.”</p>`,
  y: 'Anh Huy giả chữ ký cha để nhận cọc bán nhà. Đó là bí mật của anh, và cũng là lý do anh lội xuống nước.', key: 1,
  f: [{ t: 'forged', who: 'huy', q: 'Không phải ông ký' }] },

// ================= CHƯƠNG 3
{ id: 'anh1420', ch: 3, pl: 'phongdinh', k: 'giay', n: 'Ảnh lúc 14 giờ 20: phòng ông Thạnh', i: 'v-anh1420', src: 'Máy ảnh của ông Định. Giờ trong máy đúng với giờ điện thoại',
  h: `<p>Ông Thạnh ngồi ở bàn viết. Cái bàn kê sát cửa sổ nhìn ra sân.</p>
<p>Trên bàn có con cá đồng chặn giấy, cái đèn dầu và một cuốn vở bìa xanh. Cái rương nằm ở chân giường.</p>`,
  y: 'Chiều 12/11 cái bàn còn ở cạnh cửa sổ, cái rương còn ở chân giường. Con cá đồng và cuốn vở còn đủ.', key: 1,
  f: [{ t: 'deskWindow', at: M('14:20'), q: 'Cái bàn kê sát cửa sổ nhìn ra sân' }, { t: 'fishOnDesk', q: 'Trên bàn có con cá đồng chặn giấy' }] },

{ id: 'anh1708', ch: 3, pl: 'phongdinh', k: 'giay', n: 'Ảnh lúc 17 giờ 08: cái bục', i: 'v-anh1708', src: 'Máy ảnh của ông Định, chụp từ hiên nhà trước',
  h: `<p>Cái bục nằm giữa sân, mặt gỗ ướt nước mưa. Sân chưa có nước lụt.</p>
<p>Bốn góc bục buộc sát vào bốn vòng sắt bằng dây ngắn, căng thẳng. Nút buộc là nút tròn bình thường.</p>`,
  y: 'Chú Đấu nói thật: chú buộc bằng dây ngắn, buộc sát. Dây dài là do người khác thay vào sau 17 giờ 08.', key: 1, ex: 'Loại chuyện chú Đấu buộc lỏng.',
  f: [{ t: 'shortAt', at: M('17:08'), q: 'buộc sát vào bốn vòng sắt bằng dây ngắn' }] },

{ id: 'anhkeodo', ch: 3, pl: 'phongdinh', k: 'giay', n: 'Sáu tấm ảnh kéo đồ', i: 'v-anhkeodo', src: 'Máy ảnh của ông Định, chụp ở gian giữa',
  h: `<div class="doc"><p>17 giờ 16, 17 giờ 24, 17 giờ 33, 17 giờ 41, 17 giờ 49, 17 giờ 58.</p></div>
<p>Tấm nào cũng chụp cái lỗ kéo đồ từ trên nhìn xuống. Tấm nào cũng có đủ bốn người: chị Ngân và bà Hường ở trên, anh Huy và chú Đấu ở dưới.</p>
<p>Tấm nào cũng có một món đồ đang lơ lửng trên dây.</p>
<p>“Kéo lên, thòng xuống, không nghỉ tay,” chị Hạ nói. “Còn ông Định thì đứng bấm máy.”</p>
<p>Không tấm nào có cô Quyên.</p>`,
  y: 'Từ 17 giờ 12 tới 18 giờ 03, bốn người kéo đồ liền tay và ông Định đứng ngay bên cạnh. Chạy ra sân đổi một sợi dây rồi chạy vào cũng mất năm phút. Không ai trong năm người vắng mặt lâu như vậy.', key: 1, ex: 'Loại Huy, Ngân, chú Đấu, bà Hường, ông Định khỏi việc đổi dây.',
  f: [{ t: 'inPhotos', who: ['ngan', 'huong', 'huy', 'dau', 'dinh'], at: ['17:16', '17:24', '17:33', '17:41', '17:49', '17:58'].map(M), q: 'Tấm nào cũng có đủ bốn người' }] },

{ id: 'anh2346', ch: 3, pl: 'phongdinh', k: 'giay', n: 'Ảnh lúc 23 giờ 46: xem bản vẽ', i: 'v-anh2346', src: 'Máy ảnh của ông Định, chụp ở gian giữa',
  h: `<p>Cô Quyên trải bản vẽ trên bàn dưới ánh nến. Chị Ngân, bà Hường và chú Đấu đứng quanh.</p>
<p>Phóng to lên thì thấy rõ cả bản vẽ, giống hệt bản chị Hạ đang giữ.</p>
<p>Trên cái ghế sát mép bàn có túi máy ảnh của ông Định, nắp đang mở.</p>`,
  y: 'Bản vẽ đã có đủ cái bàn ở góc trong từ 23 giờ 46, trước khi có ai vào phòng ông Thạnh lúc sáng.', key: 1,
  f: [{ t: 'deskDrawn', by: 'quyen', at: M('23:46'), q: 'giống hệt bản chị Hạ đang giữ' }, { t: 'bagOpen', q: 'túi máy ảnh của ông Định, nắp đang mở' }] },

{ id: 'trochau', ch: 3, pl: 'phongdinh', k: 'vat', n: 'Tro giấy trong chậu', i: 'v-trochau', src: 'Phòng 2',
  h: `<p>Trong chậu rửa mặt có tro giấy còn mới. Một góc giấy chưa cháy hết, chữ viết tay:</p>
<div class="doc hand"><p>…bà cụ nói người chèo ghe không phải ông…</p></div>`,
  y: 'Ông Định đốt ghi chép năm 1996, trong đó có người nói ông Thạnh không phải là người chèo ghe.',
  f: [{ t: 'burnt', q: 'người chèo ghe không phải ông' }] },

{ id: 'sohang', ch: 3, pl: 'phongdinh', k: 'giay', n: 'Cuốn sổ hàng năm 1996', i: 'v-sohang', src: 'Phòng 2, dưới nệm. Cuốn vở bìa xanh, chữ ông Thạnh',
  h: `<div class="doc hand"><h4>Đêm 14 rạng 15/11/1996, chở đồ sứ lên chùa</h4><ol class="log">
<li><b>1 giờ</b><span>Chuyến 1: bốn thùng.</span></li><li><b>1 giờ 40</b><span>Chuyến 2: bốn thùng.</span></li><li><b>2 giờ 20</b><span>Chuyến 3: ba thùng.</span></li><li><b>3 giờ</b><span>Chuyến 4: ba thùng.</span></li></ol>
<p>Lành xin lấy ghe đi xóm Chùa một chuyến nữa. Biểu chờ, chở xong hàng đã.</p>
<p>Sáng đếm lại: đủ 14 thùng.</p></div>
<p>“Em gửi về tỉnh lấy dấu tay,” anh Tín nói. “Mà cả tuần mới có kết quả.”</p>`,
  y: 'Từ 1 giờ tới sau 3 giờ sáng, ông Thạnh dùng ghe chở đồ sứ, không phải chở người. Và không có thùng nào bị mất trộm.', key: 1,
  f: [{ t: 'ledger', trips: 4, boxes: [4, 4, 3, 3], total: 14, q: 'đủ 14 thùng' }, { t: 'refused', q: 'Biểu chờ, chở xong hàng đã' }] },

{ id: 'thungden', ch: 3, pl: 'kho', k: 'vat', n: 'Thùng đựng đèn lồng', i: 'v-thungden', src: 'Phòng kho',
  h: `<p>Mười một cái đèn lồng đỏ xếp ngay ngắn trong thùng.</p>
<p>Dưới đáy thùng có bốn sợi dây ngắn, mỗi sợi dài 0,60 m, dính bùn. Hai đầu dây còn nguyên, không có vết cắt mới.</p>
<p>Chú Đấu cầm lên coi. “Dây tui đó. Bốn sợi này tui buộc cái bục hồi chiều hôm qua.”</p>`,
  y: 'Bốn sợi dây ngắn của chú Đấu được gỡ bằng tay, tức là gỡ trước khi nước nhấc bục lên lúc 18 giờ. Người gỡ dây chính là người cất đèn lồng.', key: 1,
  f: [{ t: 'shortRopesUncut', len: .6, q: 'không có vết cắt mới' }, { t: 'lanternBox', n: 11, q: 'Mười một cái đèn lồng đỏ' }] },

{ id: 'tusu', ch: 3, pl: 'kho', k: 'vat', n: 'Đồ sứ có dán số', src: 'Phòng kho, đồ mới kéo từ tầng trệt lên',
  h: `<p>Tô, dĩa, bình sứ cổ xếp đầy phòng kho. Dưới đáy mỗi món có dán một mẩu giấy nhỏ, ghi C1, C2, C3 hoặc C4, và ngày 15/11/96.</p>
<p>“Ba dán từ hồi đó,” chị Ngân nói. “Ba không nói để làm gì.”</p>`,
  y: 'C1 tới C4 là bốn chuyến ghe chở đồ sứ trong đêm lụt 1996.',
  f: [{ t: 'stickers', trips: 4, q: 'ghi C1, C2, C3 hoặc C4' }] },

{ id: 'daygiau', ch: 3, pl: 'giangiua', k: 'vat', n: 'Sợi dây giấu dưới chiếu', i: 'v-daygiau', src: 'Gian giữa, dưới chiếu của chú Đấu',
  h: `<p>Một sợi dây dài 3 m, còn ướt, cuộn tròn giấu dưới chiếu. Một đầu vẫn còn nguyên cái nút hai tai.</p>`,
  y: 'Đây là sợi dây thứ tư của cái bục. Chú Đấu gỡ đem giấu lúc sáng sớm.', key: 1,
  f: [{ t: 'hiddenRope', q: 'cuộn tròn giấu dưới chiếu' }] },

{ id: 'vetban', ch: 3, pl: 'phongong', k: 'vat', n: 'Bốn vết vuông cạnh cửa sổ', i: 'v-vetban', src: 'Phòng ông Thạnh',
  h: `<p>Chỗ dột đã khô. Cạnh cửa sổ hiện ra bốn vết vuông nhạt màu trên sàn gỗ. Khoảng cách giữa bốn vết đúng bằng khoảng cách bốn chân bàn viết.</p>
<p>Từ đó có hai đường xước mới, chạy tới góc trong, sau tủ áo.</p>`,
  y: 'Cái bàn viết đứng cạnh cửa sổ nhiều năm, vừa mới bị kéo vào góc trong.', key: 1,
  f: [{ t: 'deskMoved', q: 'hai đường xước mới, chạy tới góc trong' }] },

{ id: 'lamthu', ch: 3, pl: 'san', k: 'giay', n: 'Anh Tín làm thử, chị Hạ coi đồng hồ', src: 'Sân, trưa 13/11',
  h: `<div class="doc"><ol class="log">
<li><b>3 phút</b><span>Gỡ một sợi dây ngắn ở góc bục, thay bằng một sợi dây dài. Bốn sợi là 12 phút.</span></li>
<li><b>5 phút</b><span>Từ chỗ kéo đồ ở tầng trệt chạy ra sân, đổi một sợi dây, chạy vào lại.</span></li>
<li><b>1 phút</b><span>Từ hiên nhà trước, bước xuống cái ghế cao năm tấc, đi hết 4 m, bước lên hiên nhà sau, vào tới bàn viết.</span></li>
<li><b>5 phút</b><span>Đi qua phòng ông Thạnh, làm mọi việc thật nhanh, rồi trở về. Không thể ít hơn.</span></li></ol></div>`,
  y: 'Đổi dây mất ít nhất 12 phút. Qua phòng ông Thạnh rồi trở về mất ít nhất 5 phút.', key: 1,
  f: [{ t: 'swapTime', mins: 12, q: 'Bốn sợi là 12 phút' }, { t: 'swapDash', mins: 5, q: 'đổi một sợi dây, chạy vào lại' }, { t: 'visitTime', mins: 5, q: 'Không thể ít hơn' }] },

{ id: 'sochi', ch: 3, pl: 'giangiua', k: 'giay', n: 'Sổ chi của chị Ngân', src: 'Gian giữa',
  h: `<div class="doc hand"><p>Tháng 8: lương chú Đấu. Đưa thêm chú Đấu 500.000 đồng.</p><p>Tháng 9: lương chú Đấu. Đưa thêm chú Đấu 500.000 đồng.</p><p>Tháng 10: lương chú Đấu. Đưa thêm chú Đấu 500.000 đồng.</p></div>
<p>Ở trang đầu, chị Ngân ghi: “Khoản đưa thêm này ba dặn trả mỗi tháng, từ cuối năm 1996 tới giờ. Ba dặn đừng hỏi.”</p>`,
  y: 'Ông Thạnh trả tiền cho chú Đấu im lặng về đêm lụt 1996.',
  f: [{ t: 'hush', who: 'dau', q: 'từ cuối năm 1996 tới giờ. Ba dặn đừng hỏi' }] },

{ id: 'bathu', ch: 3, pl: 'ngan', k: 'giay', n: 'Ba lá thư không ký tên', i: 'v-bathu', src: 'Chị Ngân cất giữ',
  h: `<div class="doc typed"><p><b>Tháng 8:</b> Ông Thạnh, người chèo ghe cứu người đêm 14/11/1996 không phải là ông. Xin ông nói lại cho đúng.</p>
<p><b>Tháng 9:</b> Tôi không cần tiền. Tôi chỉ cần ông nói lại một câu cho đúng.</p>
<p><b>Tháng 10:</b> Ông không trả lời. Vậy tôi sẽ tới gặp ông.</p></div>
<p>“Em đọc trước ba,” chị Ngân nói. “Ba biểu em đốt. Em không dám đốt, em bỏ vô phong bì cất trong ngăn kéo. Trừ bác Định, hễ ai hỏi chuyện năm 1996 là ba kêu em tiễn khách.”</p>`,
  y: 'Người viết thư biết ông Thạnh không phải là người cứu người, và báo trước là sẽ tới.', key: 1,
  f: [{ t: 'letters', q: 'người chèo ghe cứu người đêm 14/11/1996 không phải là ông' }, { t: 'willCome', q: 'Vậy tôi sẽ tới gặp ông' }] },

// ================= CHƯƠNG 4
{ id: 'sodo', ch: 4, pl: 'phongquyen', k: 'giay', n: 'Sổ đo của cô Quyên', i: 'v-sodo', src: 'Phòng 3, trên bàn vẽ',
  h: `<div class="doc hand"><p><b>Trang 6, sân:</b> 4,40 × 6,00. Bục gỗ 4,00 × 2,00, cao 0,22. Sàn hiên 2,70. Vạch lụt 1996: 2,20.</p>
<p>2,70 − 2,20 = <b>0,50</b> <i>(khoanh tròn hai lần)</i></p>
<p><b>Trang 9, phòng ông Thạnh, đo ngày 10/11:</b> bàn viết sát cửa sổ. Rương ở chân giường.</p></div>`,
  y: 'Trong sổ đo, cô Quyên ghi cái bàn ở cạnh cửa sổ. Cô cũng đã tính sẵn: nước lên như năm 1996 thì chỉ còn cách sàn hiên nửa mét.', key: 1,
  f: [{ t: 'notesDesk', q: 'bàn viết sát cửa sổ' }, { t: 'calc', q: '2,70 − 2,20' }, { t: 'knewStage', q: 'Bục gỗ 4,00 × 2,00' }] },

{ id: 'onggiay', ch: 4, pl: 'phongquyen', k: 'vat', n: 'Chiếc ghe gỗ nhỏ trên ống bản vẽ', i: 'v-onggiay', src: 'Phòng 3',
  h: `<p>Cô Quyên đựng bản vẽ trong một cái ống nhựa, có dán nhãn công ty, năm 2008. Ở quai ống có buộc một chiếc ghe gỗ nhỏ bằng ngón tay cái, đẽo bằng dao, đã lên nước bóng.</p>
<p>Sợi dây buộc chiếc ghe thắt nút hai tai. Dây sờn, nút chặt cứng, lâu rồi chưa ai mở.</p>`,
  y: 'Cô Quyên biết thắt nút hai tai từ trước khi tới ngôi nhà này. Chiếc ghe gỗ là món đồ cha cô đẽo cho cô.', key: 1,
  f: [{ t: 'knotOwner', who: 'quyen', q: 'Sợi dây buộc chiếc ghe thắt nút hai tai' }, { t: 'charm', who: 'quyen', q: 'một chiếc ghe gỗ nhỏ bằng ngón tay cái' }] },

{ id: 'vettay', ch: 4, pl: 'phongquyen', k: 'giay', n: 'Chỗ bị tẩy trên bản vẽ', i: 'v-vettay', src: 'Soi bản vẽ lên cửa sổ phòng 3',
  h: `<p>Bản vẽ dùng bút chì. Soi ra ánh sáng thì thấy giữa sân có một chỗ giấy mỏng hơn, còn hằn một khung chữ nhật với hai con số 4,00 và 2,00.</p>
<p>“Cái bục,” chị Hạ nói. “Lúc đầu có vẽ. Sau đó tẩy đi.”</p>`,
  y: 'Cô Quyên cố ý xóa cái bục khỏi bản vẽ, để người xem không nghĩ tới đường qua sân.', key: 1,
  f: [{ t: 'erased', q: 'Lúc đầu có vẽ. Sau đó tẩy đi' }] },

{ id: 'dungnhin', ch: 4, pl: 'hien', k: 'giay', n: 'Đứng ở hiên nhà trước nhìn sang', src: 'Anh Tín đứng thử ở từng chỗ',
  h: `<p>Anh Tín đứng khắp hiên nhà trước, từ đầu này tới đầu kia, nhìn qua cửa sổ phòng ông Thạnh. Chị Hạ ở bên phòng ông, đưa đèn dầu tới từng chỗ.</p>
<div class="doc"><p>Thấy được: cửa sổ, cái giường, nửa cái tủ áo.</p><p>Không thấy được: góc trong sau tủ áo, cái bàn viết, nắp cầu thang.</p></div>`,
  y: 'Từ nhà trước không thể thấy chỗ mới của cái bàn. Muốn biết thì phải vào tận phòng.', key: 1,
  f: [{ t: 'cannotSee', q: 'góc trong sau tủ áo, cái bàn viết' }] },

{ id: 'anhxom', ch: 4, pl: 'kho', k: 'giay', n: 'Ảnh xóm Chùa, Tết 1996', i: 'v-anhxom', src: 'Bà Hường giữ, cất trong rương ở phòng kho',
  h: `<p>Một người đàn ông ngồi trên mũi ghe, tay cầm dao đẽo gỗ. Cạnh ông là vợ và cô con gái chừng mười tám tuổi. Trên cổ cô gái đeo một chiếc ghe gỗ nhỏ bằng ngón tay cái.</p>
<p>“Ông Lành đóng ghe, với vợ ổng, với con Sẻ,” bà Hường nói. “Con nhỏ đi học xa từ sớm, tui ít gặp. Sau trận lụt hai mẹ con dọn đi, không ai biết đi đâu.”</p>
<p>“Xóm Chùa mất tên từ năm 1997 rồi. Giờ người ta kêu là khối 5. Đám trẻ ở đây có đứa còn không biết tên cũ.”</p>`,
  y: 'Con gái ông Lành đeo đúng chiếc ghe gỗ nhỏ đó. Còn cái tên “xóm Chùa” thì chỉ người ở đây lâu năm mới biết.', key: 1,
  f: [{ t: 'charm', who: 'con gái ông Lành', q: 'Trên cổ cô gái đeo một chiếc ghe gỗ nhỏ bằng ngón tay cái' }, { t: 'oldName', q: 'Xóm Chùa mất tên từ năm 1997 rồi' }] },

{ id: 'baocu', ch: 4, pl: 'phongdinh', k: 'giay', n: 'Bài báo tháng 11 năm 1996', src: 'Ông Định viết, báo tỉnh',
  h: `<div class="doc typed"><h4>Người hùng phố Bến</h4>
<p>Suốt từ 22 giờ tới 3 giờ sáng, một mình ông Lương Văn Thạnh chèo ghe, cứu được năm người ở xóm Chùa.</p>
<p>Cũng trong đêm đó, một kẻ trong xóm là Đỗ Văn Lành, thợ đóng ghe, đã lợi dụng nước lụt lấy trộm một thùng đồ sứ nhà ông Thạnh. Kẻ này sau đó chết đuối.</p></div>`,
  y: 'Bài báo gọi ông Lành là kẻ trộm. Cuốn sổ hàng cho thấy điều đó là bịa: đủ 14 thùng, không mất thùng nào.', key: 1,
  f: [{ t: 'slander', q: 'lấy trộm một thùng đồ sứ' }] },

{ id: 'lylich', ch: 4, pl: 'giangiua', k: 'giay', n: 'Giấy tờ của hai người khách', src: 'Anh Tín gọi về công an thị xã nhờ tra',
  h: `<div class="doc typed"><p><b>Hồ Khải Định</b>, sinh 1955. Nhà báo. Làm báo tỉnh từ 1990 tới 2002, sau đó chuyển ra Đà Nẵng.</p>
<p><b>Đỗ Thanh Quyên</b>, sinh tháng 1/1978. Kiến trúc sư. Nơi sinh: xóm Chùa, phường Bến Thu. Cha: Đỗ Văn Lành, chết năm 1996. Mẹ: Nguyễn Thị Sen, ở Đà Nẵng.</p></div>`,
  y: 'Cô Quyên là con gái ông Lành.', key: 1,
  f: [{ t: 'daughter', who: 'quyen', q: 'Cha: Đỗ Văn Lành' }] },

// ================= KẾT LUẬN CỦA NGƯỜI CHƠI
{ id: 's1', ch: 1, pl: 'câu 1', k: 'suy', n: 'Ông Thạnh còn sống lúc 22 giờ', h: '<p>22 giờ ông Thạnh gõ chuông và ghi sổ. Lúc đó cả sáu người đang ngồi nghe radio ở gian giữa tới 22 giờ 05. Đến 23 giờ thì không ai nghe chuông nữa.</p><p>Vậy ông chết sau 22 giờ 05 và trước 23 giờ.</p>', y: '' },
{ id: 's2', ch: 1, pl: 'câu 2', k: 'suy', n: 'Người vào phòng không lội nước', h: '<p>Sàn phòng sạch, nắp cầu thang bị rương đè. Người đó vào bằng cửa hiên, và người đó khô.</p><p>Nhưng giữa hai cái hiên là hơn hai mét nước.</p>', y: '' },
{ id: 's3', ch: 2, pl: 'câu 3', k: 'suy', n: 'Đêm qua cái bục nổi trên mặt nước', h: '<p>Mọi vật chìm dưới nước đều bị phủ bùn, riêng mặt bục sạch. Dưới gầm bục lại có đồ rơi xuống trong đêm.</p><p>Cái bục không nằm dưới đáy. Nước lên tới đâu, bục nổi lên tới đó. Nước rút thì bục hạ xuống chỗ cũ.</p>', y: '' },
{ id: 's4', ch: 2, pl: 'câu 4', k: 'suy', n: 'Hung thủ đi trên cái bục', h: '<p>Lúc nước cao nhất, mặt bục chỉ thấp hơn sàn hiên chừng nửa mét. Bục dài 4 m, gần kín khoảng cách 4,40 m giữa hai cái hiên.</p><p>Mở cửa lan can, bước xuống, đi bốn mét, bước lên. Không ướt áo. Sáng ra nước rút, cây cầu đó không còn nữa.</p>', y: '' },
{ id: 's5', ch: 3, pl: 'câu 5', k: 'suy', n: 'Anh Huy ở dưới nước vì cái cặp', h: '<p>Từ 22 giờ 08 tới 22 giờ 50, anh Huy mò tìm cái cặp da ở tầng trệt. Anh giấu vì tờ giấy nhận cọc giả.</p><p>Người anh đầy bùn. Phòng ông Thạnh thì không có giọt nước lụt nào trong đêm.</p>', y: '' },
{ id: 's6', ch: 3, pl: 'câu 6', k: 'suy', n: 'Có người bỏ cuốn sổ hàng vào túi ông Định', h: '<p>Ông Định không ra hiên lần nào, nên không thể lấy cuốn sổ trong phòng ông Thạnh. Lúc 23 giờ 46, túi máy ảnh của ông để mở trên ghế, giữa đám đông.</p><p>Hung thủ không hủy cuốn sổ, mà đưa cho một nhà báo. Người đó muốn có người đọc.</p>', y: '' },
{ id: 's7', ch: 3, pl: 'câu 7', k: 'suy', n: 'Dây bị đổi trước 18 giờ', h: '<p>17 giờ 08 cái bục còn buộc dây ngắn. Tới 18 giờ, nước sâu 0,20 m bắt đầu nhấc bục lên, dây căng cứng, không gỡ được nữa.</p><p>Bốn sợi dây ngắn được gỡ bằng tay, không bị cắt. Vậy có người đổi dây trong khoảng 17 giờ 08 tới 18 giờ.</p>', y: '' },
{ id: 's8', ch: 4, pl: 'câu 8', k: 'suy', n: 'Cái bàn viết trong bản vẽ', h: '<p>21 giờ cái bàn còn ở cạnh cửa sổ. Trước 21 giờ 48, ông Thạnh kéo bàn vào góc trong vì mái dột. Từ nhà trước không thể thấy góc đó.</p><p>Vậy mà bản vẽ xong lúc 23 giờ 40 lại có cái bàn ở đúng chỗ mới. Cái rương cũng vậy, bản vẽ đặt đúng trên nắp cầu thang. Người vẽ đã đứng trong phòng đó, sau khi ông kéo bàn.</p>', y: '', f: [] },
{ id: 's9', ch: 4, pl: 'câu 9', k: 'suy', n: 'Ông Lành mới là người cứu năm người', h: '<p>Đêm lụt 1996, ông Lành chèo ghe cứu năm người. Sau đó ông Thạnh lấy lại chiếc ghe để chở 14 thùng đồ sứ. Ông Lành quay lại xóm Chùa mà không có ghe, rồi không về nữa.</p><p>Ông Thạnh nhận công cứu người, và nói ông Lành ăn trộm.</p>', y: '' },
{ id: 's10', ch: 4, pl: 'câu 10', k: 'suy', n: 'Cô Quyên là con gái ông Lành', h: '<p>Chiếc ghe gỗ nhỏ trong ảnh cũ, cái nút hai tai và tờ lý lịch đều chỉ về một người.</p><p>Cô gái tên Sẻ năm đó mười tám tuổi. Bây giờ cô ba mươi mốt tuổi, là kiến trúc sư, và đang ở trong ngôi nhà này.</p>', y: '' },
];

// statements live in loikhai.js (testimony writer). Until that file exists, the designer's draft is used so the solver can run.
let say = []; try { say = require('./loikhai').cards; } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; console.error('cards.js: loikhai.js chưa có'); }
module.exports = { cards: cards.concat(say) };
