// SPOILERS. Things, papers and the player's own conclusions. Statements are in loikhai.js (testimony writer).
// f: facts for giai.js, each quoting the card text in q. pl, ch: where and when it can be found.
const { M, letter } = require('./model.js');

const cards = [
// ================= chương 1
{ id: 'bienban', k: 'giay', ch: 1, pl: 'phát sẵn', n: 'Biên bản của công an phường', src: 'Thiếu úy Hưng, đêm 28/1', key: 1,
  h: `<div class="doc typed"><h4>Biên bản sự việc</h4>
<ol class="log"><li><b>21 giờ 44</b><span>Bà Tý, phòng 101, nghe một tiếng kêu ngắn rồi tiếng rơi ở sân sau. Bà nhìn đồng hồ treo tường.</span></li>
<li><b>21 giờ 48</b><span>Bà Tý soi đèn pin ra sân, thấy ông Đàm Quang Nhã, phòng 401, nằm dưới đất. Bà kêu lên. Người trong khu đổ ra.</span></li>
<li><b>21 giờ 51</b><span>Ba người hàng xóm chạy lên sân thượng bằng cầu thang Đông. Cửa cài then từ phía sân thượng, không mở được.</span></li>
<li><b>21 giờ 58</b><span>Nạy được cửa. Ba người soi đèn khắp sân thượng, cả sau bể nước và trong chuồng chim. Không có ai. Một người đứng giữ cửa cho tới lúc công an tới.</span></li>
<li><b>22 giờ 05</b><span>Công an phường có mặt. Thu một lá thư đặt dưới cái phích trên gờ bể nước. Khóa cổng khu nhà, không cho ai ra ngoài tới khi có lệnh của tỉnh.</span></li>
<li><b>23 giờ</b><span>Mở rương gỗ trong phòng ông Nhã trước mặt ông Lộc và bà Tý. Rương trống. Đây là nơi giữ 180 triệu đồng tiền mua nhà của 30 hộ.</span></li></ol>
<p>Ý kiến ban đầu: ông Nhã đã tiêu mất tiền của tập thể, sợ bị phát hiện nên tự tử.</p></div>`,
  y: 'Cửa Đông cài từ bên trong và không có ai trên sân thượng. Công an phường hiểu là thầy ở trên đó một mình. Thật ra điều ấy chỉ có nghĩa là người kia đã đi bằng đường khác.',
  f: [{ t: 'fall', at: M('21:44'), q: '21 giờ 44' }, { t: 'cry', at: M('21:48'), q: '21 giờ 48' }, { t: 'eastBolted', q: 'Cửa cài then từ phía sân thượng' }, { t: 'roofEmpty', at: M('21:58'), q: 'Ba người soi đèn khắp sân thượng, cả sau bể nước và trong chuồng chim. Không có ai' }, { t: 'eastWatched', q: 'Một người đứng giữ cửa' }, { t: 'gateShut', at: M('22:05'), q: 'Khóa cổng khu nhà' }, { t: 'trunkEmpty', q: 'Rương trống' }] },

{ id: 'lathu', k: 'giay', ch: 1, pl: 'phát sẵn', n: 'Lá thư trên sân thượng', src: 'Dưới cái phích, trên gờ bể nước', key: 1,
  h: `<div class="doc letter"><p>${letter}</p></div>
<p>Giấy trắng, dày, không kẻ dòng. Mực xanh đen. Chữ nắn nót từng nét, nét thanh nét đậm rõ ràng, không gạch xóa chỗ nào.</p>
<p>Không đề ngày. Không ký tên.</p>
<p>Người giám định của tỉnh đã xem lúc sáng sớm: đúng là chữ của thầy Nhã, không phải chữ giả.</p>
<p>“Một thầy giáo dạy văn ba mươi năm,” chị Khuê nói. “Viết thư cho cả khu nhà mà quên ký tên.”</p>`,
  y: 'Chữ thầy là thật. Nhưng đây là lá thư của một nhân vật trong truyện. Thầy chép nó để lấy tiền công.',
  f: [{ t: 'noteGenuine', q: 'đúng là chữ của thầy Nhã' }, { t: 'noteInk', c: 'xanh đen', q: 'Mực xanh đen' }, { t: 'notePaper', q: 'Giấy trắng, dày, không kẻ dòng' }, { t: 'noteText' }] },

{ id: 'duongdi', k: 'giay', ch: 1, pl: 'phát sẵn', n: 'Thời gian đi bộ', src: 'Chị Khuê đi thử, sáng 29/1',
  h: `<div class="doc hand"><h4>Đi bộ hết mấy phút</h4><table>
<tr><th>Cổng – phòng 401</th><td>1 phút</td></tr>
<tr><th>Phòng 401 – sân thượng, cầu thang Đông</th><td>1 phút</td></tr>
<tr><th>Phòng 408 – sân thượng, cầu thang Tây</th><td>1 phút</td></tr>
<tr><th>Phòng 208 – sân thượng, cầu thang Tây</th><td>2 phút</td></tr>
<tr><th>Phòng 208 – phòng 401</th><td>2 phút</td></tr>
<tr><th>Tiệm vàng – cổng</th><td>1 phút</td></tr>
<tr><th>Cổng – sân sau</th><td>1 phút</td></tr>
<tr><th>Cổng – phòng đọc cũ của nhà máy</th><td>12 phút</td></tr>
<tr><th>Cổng – phố Ga</th><td>10 phút</td></tr></table></div>
<p>Khu nhà bốn tầng, mái bằng, có hai cầu thang ở hai đầu. Sân thượng có hai cửa sắt, mỗi cầu thang một cửa.</p>`,
  y: 'Từ sân thượng xuống phòng 208 chỉ mất hai phút.',
  f: [{ t: 'travel', q: 'Cổng – phòng đọc cũ của nhà máy' }] },

{ id: 'khamnghiem', k: 'giay', ch: 1, pl: 'sansau', n: 'Giấy khám nghiệm', src: 'Bác sĩ Lại, bệnh viện thị xã',
  h: `<div class="doc typed"><h4>Khám nghiệm</h4>
<p>Đàm Quang Nhã, nam, 67 tuổi. Chết ngay do rơi từ trên cao, chừng 13 mét. Giờ chết phù hợp với lời người nghe tiếng rơi: 21 giờ 44.</p>
<p>Không có dấu vật lộn. Không có rượu, không có thuốc ngủ. Trong dạ dày có nước chè mới uống.</p>
<p>Đầu ngón cái và ngón trỏ tay phải dính <b>mực xanh đen</b>, còn mới. Hai tay không nắm vật gì.</p></div>`,
  y: 'Mực xanh đen trên tay thầy là mực của phòng đọc, nơi thầy ngồi chép tới 21 giờ đêm đó.',
  f: [{ t: 'cause', q: 'Chết ngay do rơi từ trên cao' }, { t: 'height', m: 13, q: 'chừng 13 mét' }, { t: 'noFight', q: 'Không có dấu vật lộn' }, { t: 'inkHand', c: 'xanh đen', q: 'mực xanh đen' }] },

{ id: 'lichtruc', k: 'giay', ch: 1, pl: 'sansau', n: 'Lịch trực bể nước', src: 'Dán cạnh nhà để xe', opt: 1,
  h: `<div class="doc"><h4>Trực bể nước, 21 giờ 30</h4><table><tr><th>Thứ Hai</th><td>P.302</td></tr><tr><th>Thứ Ba</th><td>P.403</td></tr><tr><th>Thứ Tư</th><td>P.206</td></tr><tr><th>Thứ Năm</th><td>P.401, thầy Nhã</td></tr><tr><th>Thứ Sáu</th><td>P.305</td></tr><tr><th>Thứ Bảy</th><td>P.105</td></tr></table>
<p>Lên mở van cho nước vào bể. Đầy thì khóa van rồi mới xuống. Xin đừng quên.</p></div>`,
  y: 'Ai đọc tờ lịch này cũng biết tối thứ Năm thầy Nhã ở trên sân thượng.',
  f: [{ t: 'rota', q: 'P.401, thầy Nhã' }] },

{ id: 'phich', k: 'vat', ch: 1, pl: 'santhuong', n: 'Phích chè và cái chén', i: 'v-phich', src: 'Trên gờ bể nước', key: 1,
  h: `<p>Phích nhỏ, còn một nửa nước chè, sờ vỏ đã nguội. Bên cạnh có <b>một cái chén</b> men trắng, đáy còn cặn chè. Cây đèn pin của thầy nằm kế bên.</p>
<p>Lá thư đêm qua nằm dưới đáy phích này.</p>
<p>Thiếu úy Hưng nói: “Trên phích với trên lá thư chỉ có dấu tay của thầy. Phích thì có thêm mấy vệt mờ như len cọ vào, trời lạnh ai cũng đi găng.”</p>`,
  y: 'Thầy mang lên hai cái chén. Trên gờ bể chỉ còn một.',
  f: [{ t: 'cupRoof', n: 1, q: 'một cái chén' }, { t: 'woolSmear', q: 'vệt mờ như len cọ vào' }] },

{ id: 'vanbe', k: 'vat', ch: 1, pl: 'santhuong', n: 'Van bể nước còn mở', src: 'Sân thượng', opt: 1,
  h: `<p>Van nước vào bể mở hết cỡ. Sáng nay người ta mới khóa lại.</p>
<p>Bà Tý kể: đêm qua khoảng 22 giờ 10, nước tràn từ trên mái xuống sân. Người ta phải chạy đi tắt máy bơm.</p>
<p>Người trực đứng đợi nước đầy thì khóa van. Thầy Nhã mở van rồi mà chưa khóa.</p>`,
  y: 'Việc trực nước mới làm được một nửa. Người định chết thường không mở van rồi ngồi uống chè chờ nước đầy.',
  f: [{ t: 'taskHalf', q: 'mở van rồi mà chưa khóa' }] },

{ id: 'cuadong', k: 'vat', ch: 1, pl: 'santhuong', n: 'Cửa Đông của sân thượng', src: 'Sân thượng', opt: 1,
  h: `<p>Cửa sắt, then cài ở phía sân thượng. Then cong hẳn vì đêm qua bị nạy từ ngoài.</p>
<p>Người đứng trong cầu thang không thể với tay cài cái then này. Muốn cài thì phải đứng trên sân thượng.</p>`,
  y: 'Người cài then đứng trên sân thượng. Người ấy không nhất thiết là thầy.',
  f: [{ t: 'boltRoofSide', q: 'phải đứng trên sân thượng' }] },

{ id: 'cuatay', k: 'vat', ch: 1, pl: 'santhuong', n: 'Cửa Tây của sân thượng', src: 'Sân thượng, đầu bên kia',
  h: `<p>Cửa sắt gỉ nâu, đẩy không nhúc nhích. Cửa này không có then ở phía sân thượng. Nó khóa bằng một cái khóa móc ở <b>phía cầu thang Tây</b>.</p>
<p>Thiếu úy Hưng nói: “Cửa này bỏ lâu rồi. Cả khu ai cũng nói mất chìa từ hồi nhà máy giải thể.”</p>
<p>Chị Khuê nhờ chú Sửu tìm lại cuốn sổ mượn chìa khóa cũ của nhà máy. Chú gãi đầu: “Sổ nằm trong tủ sắt nào đó. Để tôi lục, chắc phải tới chiều.”</p>
<p>“Mặt ngoài cửa này thì phải đi vòng cầu thang bên kia mới thấy,” chị Khuê nói. Chị cho một công an ra đứng giữ ở đó. “Không ai được động vào. Lát nữa mình sang xem.”</p>`,
  y: 'Khóa nằm ở phía cầu thang, nên người đi ra có thể khóa lại sau lưng mình, nếu có chìa.',
  f: [{ t: 'westLocked', q: 'khóa móc ở phía cầu thang Tây' }] },

{ id: 'khaychen', k: 'vat', ch: 1, pl: 'p401', n: 'Khay chén trên bàn thầy', i: 'v-khaychen', src: 'Bàn viết của thầy Nhã', key: 1,
  h: `<p>Bộ chén men trắng, giống cái chén trên sân thượng. Trên khay còn <b>bốn cái</b>.</p>
<p>Khăn lót khay hằn sáu vòng tròn. Hai vòng không có chén.</p>`,
  y: 'Bộ sáu chén thiếu hai. Người uống chè một mình thì chỉ cần mang đi một cái.',
  f: [{ t: 'cupTray', n: 4, set: 6, q: 'bốn cái' }] },

{ id: 'muctim', k: 'vat', ch: 1, pl: 'p401', n: 'Lọ mực tím và chồng vở', i: 'v-muctim', src: 'Bàn viết của thầy Nhã',
  h: `<p>Trên bàn có một lọ mực tím, một cây bút sắt chấm mực và một chồng vở học trò kẻ ô.</p>
<p>Lục cả ngăn kéo cũng chỉ có mực tím và giấy kẻ ô. Không có mực màu khác, không có tờ giấy trắng dày nào.</p>`,
  y: 'Ở nhà thầy không có loại giấy và loại mực của lá thư.',
  f: [{ t: 'homeInk', c: 'tím', q: 'chỉ có mực tím và giấy kẻ ô' }] },

{ id: 'goiqua', k: 'giay', ch: 1, pl: 'p401', n: 'Biên nhận đóng bìa sách', src: 'Dưới cái chặn giấy, bàn thầy Nhã', key: 1,
  h: `<div class="doc"><h4>Hiệu đóng sách Minh Ký</h4><p>Nhận của: ông Nhã, nhà tập thể Dệt.</p><p>Một bìa sách bọc vải, chữ nhũ vàng, gói kín. Đề ngoài gói: <b>“Biếu tác giả”</b>.</p><p>Đã trả đủ tiền. Hẹn lấy 16 giờ thứ Sáu 29/1.</p></div>
<p>Chị Khuê gọi thiếu úy Hưng: “Ra hiệu ấy hỏi. Làm xong giờ nào thì mang về ngay giờ ấy.” Hưng về báo: vải mới dán, phải ép tới chiều.</p>`,
  y: 'Thầy chuẩn bị quà Tết cho người viết cuốn truyện. Tức là thầy biết người ấy là ai.',
  f: [{ t: 'giftOrdered', q: 'Biếu tác giả' }] },

{ id: 'chuthuong', k: 'giay', ch: 1, pl: 'p401', n: 'Sổ chi tiêu của thầy Nhã', src: 'Ngăn kéo bàn', opt: 1,
  h: `<div class="doc hand"><p>25/1. Gạo 10 cân. Than tổ ong 20 viên. Đưa Dũng 50.000, dặn cháu đừng chạy xe khuya.</p><p>26/1. Thuốc ho. Đậu xanh gói bánh.</p><p>27/1. Trả nốt tiền sách cho thư viện. Phạt 2.000 vì mượn quá hạn. Đáng.</p></div>
<p>Mực tím. Chữ viết nhanh, nối liền nhau, nghiêng hẳn sang phải. Lá thư trên sân thượng thì chữ đứng, rời, nắn nót như viết mẫu cho học trò.</p>
<p>Cùng một bàn tay viết, nhưng là hai kiểu chữ.</p>`,
  y: 'Thầy chỉ viết nắn nót như vậy khi chép thuê.',
  f: [{ t: 'twoHands', q: 'hai kiểu chữ' }] },

{ id: 'ruong', k: 'vat', ch: 1, pl: 'p401', n: 'Cái rương trống', i: 'v-ruong', src: 'Gầm giường thầy Nhã',
  h: `<p>Rương gỗ có khóa. Chìa treo trên cái đinh sau tấm ảnh vợ thầy, chỗ ấy người nhà ai cũng biết.</p>
<p>Ổ khóa rương không bị cạy. Cửa phòng cũng không bị cạy.</p>
<p>Đêm qua mở ra trước mặt nhiều người thì rương không còn gì. Bà con tin là trong đó có hai gói tiền niêm phong, mỗi gói 90 triệu.</p>`,
  y: 'Có người mở rương bằng đúng chìa. Người lấy hai gói đi phải vào được phòng thầy mà không phá cửa.',
  f: [{ t: 'noForce', q: 'Ổ khóa rương không bị cạy. Cửa phòng cũng không bị cạy' }] },

{ id: 'maubao', k: 'vat', ch: 1, pl: 'p401', n: 'Mẩu giấy báo trong rương', i: 'v-maubao', src: 'Kẹt ở khe đáy rương', key: 1,
  h: `<p>Một mẩu giấy báo cắt hình chữ nhật, bốn cạnh thẳng tắp. Trên mẩu báo còn đọc được một dòng: <b>“…ra ngày 7/11/1998”</b>.</p>
<p>Chị Khuê lấy trong ví ra một tờ 50.000 đồng, đặt chồng lên. Hai mảnh giấy bằng nhau, không thừa không thiếu.</p>`,
  y: 'Báo cắt đúng cỡ tờ 50.000 để làm ruột gói tiền giả.',
  f: [{ t: 'cutPaper', q: 'Hai mảnh giấy bằng nhau' }, { t: 'paperDate', d: '7/11/1998', q: '7/11/1998' }] },

{ id: 'thumoi', k: 'giay', ch: 1, pl: 'p401', n: 'Thư mời chép sách', src: 'Kẹp trong từ điển của thầy Nhã',
  h: `<div class="doc typed"><h4>Nhà sách Tâm Việt</h4><p>Ngày 9 tháng 1 năm 1999</p><p>Kính gửi thầy Đàm Quang Nhã,</p>
<p>Chúng tôi cần một người chữ đẹp chép tay một cuốn truyện, để in làm quà Tết. Bạn đọc bây giờ rất quý sách chép tay.</p>
<p>Mời thầy chép tại phòng đọc cũ của nhà máy, từ 19 giờ tới 21 giờ, mỗi tối, trừ Chủ nhật, bắt đầu từ thứ Hai 11/1. Tiền công <b>30.000 đồng một tối</b>, để sẵn trong ngăn kéo. Giấy bút có đủ. Chìa khóa phòng gửi kèm.</p>
<p>Xin thầy đừng mang giấy tờ ra ngoài và đừng kể với nhiều người, để sách còn là món quà bất ngờ.</p></div>
<p>Thư đánh máy, chữ g nào cũng bị cụt đuôi.</p>
<p>“Lương thầy giáo về hưu một ngày được mười ngàn,” chị Khuê nói. “Người ta trả gấp ba để thầy ngồi một mình trong căn phòng trống.”</p>`,
  y: 'Người thuê không cần sách chép tay. Người ấy cần một tờ trong đó.',
  f: [{ t: 'job', a: M('19:00'), b: M('21:00'), q: 'từ 19 giờ tới 21 giờ' }, { t: 'typeG', on: 'thư mời', q: 'chữ g nào cũng bị cụt đuôi' }] },

{ id: 'ghico', k: 'giay', ch: 1, pl: 'p401', n: 'Tập giấy ghi ván cờ', src: 'Trên bàn cờ, cạnh tủ sách phòng 401',
  h: `<p>Tám tờ giấy ghi từng nước cờ, bạn cờ thì nhiều: chú Sửu, ông Lộc, ông Cửu, có ván chỉ ghi “khách”. Ván cuối đề ngày 20/12/1998.</p>
<p>Giấy ghi cờ là mặt sau của <b>phiếu xuất kho</b> nhà máy dệt, số in sẵn từ <b>004409 tới 004416</b>.</p>
<p>“Nhà máy giải thể, phiếu thừa cả bao tải,” chị Khuê nói. “Khu này nhà nào cũng dùng làm giấy nháp.”</p>`,
  y: 'Tám tờ này xé từ cuốn phiếu của ông Lộc. Bản nháp cuốn truyện là 80 tờ kế tiếp trong cùng cuốn.',
  f: [{ t: 'formsChess', a: 4409, b: 4416, q: '004409 tới 004416' }] },

// ================= chương 2
{ id: 'lichban', k: 'giay', ch: 2, pl: 'p401', n: 'Lịch bàn của thầy Nhã', src: 'Kệ con cạnh cửa sổ', key: 1,
  h: `<p>Mỗi tối đi chép về, thầy ghi một dòng bằng mực tím.</p>
<div class="doc hand"><table><tr><th>Thứ Hai 11/1 tới thứ Tư 20/1</th><td>chín tối, trang 1 tới 45. Tối 13/1: “Trang 14 có chuyện cái chăn. Hóa ra là vậy. Vui quá. Mà thôi, coi như không biết.”</td></tr>
<tr><th>Thứ Năm 21/1</th><td><b>trang 46 tới 49, thêm một tờ rời, hỏng một tờ</b></td></tr>
<tr><th>Thứ Sáu 22/1 tới thứ Tư 27/1</th><td>năm tối, trang 50 tới 74</td></tr>
<tr><th>Chủ nhật 24/1</th><td>Xem rương. Còn đủ hai gói, niêm phong nguyên.</td></tr>
<tr><th>Thứ Năm 28/1</th><td>(để trống)</td></tr></table></div>`,
  y: 'Tối 21/1 có một tờ không đánh số. Đó là lá thư.',
  f: [{ t: 'log', q: 'trang 46 tới 49, thêm một tờ rời, hỏng một tờ' }, { t: 'packetsSeen', q: 'Còn đủ hai gói' }, { t: 'knewWho', q: 'coi như không biết' }] },

{ id: 'biennhan', k: 'giay', ch: 2, pl: 'p401', n: 'Biên nhận của người thuê chép', src: 'Kẹp ở trang 22/1 của lịch bàn', key: 1,
  h: `<div class="doc"><p>ĐÃ NHẬN TRANG 46 ĐẾN 49 VÀ MỘT TỜ THƯ RỜI. CÔNG 30.000 ĐỒNG.</p></div>
<p>Một mẩu giấy nhỏ, viết toàn chữ in hoa, không ký tên. Có lẽ nó nằm trong ngăn kéo phòng đọc cùng với tiền công tối 21/1.</p>
<p>Phía dưới thầy Nhã ghi bút chì: “Cẩn thận quá. Đúng tính người ấy.”</p>
<p>Thiếu úy Hưng đã soi dấu tay: chỉ có của thầy. Chữ in hoa nắn từng nét thì người giám định chưa so được với chữ của ai.</p>`,
  y: 'Từ ngày 22/1 lá thư nằm trong tay người thuê. Đêm 28/1 chỉ người ấy mới đem nó lên sân thượng được.',
  f: [{ t: 'handedOver', q: 'MỘT TỜ THƯ RỜI' }] },

{ id: 'giayhong', k: 'giay', ch: 2, pl: 'p401', n: 'Tờ giấy đi chợ Tết', src: 'Ghim trên tường cạnh cửa',
  h: `<div class="doc hand"><p>Gạo nếp 5 cân. Lá dong. Miến. Giấy đỏ viết câu đối. Mua cho Dũng đôi giày.</p></div>
<p>Thầy tiết kiệm, viết vào mặt sau một tờ giấy bỏ. Mặt trước có số trang <b>49</b>, năm dòng chữ nắn nót mực xanh đen, rồi một giọt mực to. Phần dưới để trắng.</p>
<p>Giấy trắng, dày, không kẻ dòng, giống giấy của lá thư.</p>`,
  y: 'Đây là tờ chép hỏng tối 21/1. Nó nằm ngay dưới lá thư lúc thầy viết lá thư.',
  f: [{ t: 'spoilt', p: 49, q: '49' }] },

{ id: 'vethan', k: 'vat', ch: 2, pl: 'p401', n: 'Vết hằn trên tờ 49', i: 'v-vethan', src: 'Soi đèn pin nghiêng', key: 1,
  h: `<p>Chị Khuê tắt đèn, để đèn pin nằm sát mặt giấy. Phần giấy trắng hiện lên những nét lõm rất mờ. Ngòi bút sắt đã ấn từ tờ bên trên xuống.</p>
<p>Bạn dò từng chữ: “…không còn mặt mũi nào gặp ai… xin đừng trách…”</p>
<p>Vết hằn trùng khít với lá thư trên sân thượng, từng dòng một.</p>`,
  y: 'Lá thư được viết khi nó nằm ngay trên tờ 49, tức là tối 21/1, giữa lúc chép sách.',
  f: [{ t: 'impression', q: 'trùng khít với lá thư trên sân thượng' }] },

{ id: 'giaytrang', k: 'vat', ch: 2, pl: 'phongdoc', n: 'Xấp giấy và lọ mực ở phòng đọc', i: 'v-giaytrang', src: 'Trên bàn phòng đọc cũ',
  h: `<p>Giấy trắng, dày, không kẻ dòng. Bao giấy in chữ “100 tờ”. Bạn đếm lại, còn <b>19 tờ</b>.</p>
<p>Lọ mực màu xanh đen, vơi quá nửa. Bên cạnh là cây bút sắt đã rửa sạch, đặt ngay ngắn trên miếng giấy thấm.</p>`,
  y: '79 trang, một tờ thư, một tờ hỏng, 19 tờ trắng: vừa đúng 100. Lá thư được viết bằng giấy và mực ở đây.',
  f: [{ t: 'blank', n: 19, of: 100, q: 'còn 19 tờ' }, { t: 'jobInk', c: 'xanh đen', q: 'Lọ mực màu xanh đen' }] },

{ id: 'quydinh', k: 'giay', ch: 2, pl: 'phongdoc', n: 'Tờ dặn người chép', src: 'Dán trên bàn phòng đọc cũ', key: 1,
  h: `<div class="doc typed"><ol><li>Mỗi tối chép năm trang. Đánh số từng trang.</li><li>Viết nắn nót, không gạch xóa. Tờ nào hỏng thì bỏ.</li>
<li><b>Chỗ nào trong truyện là thư từ thì chép riêng ra một tờ, viết giữa trang, không đánh số, không thêm chữ nào khác.</b></li>
<li>Chép xong để cả vào ngăn kéo. Không mang về.</li></ol></div>
<p>Cũng chữ đánh máy, chữ g cụt đuôi.</p>`,
  y: 'Theo tờ dặn này, thầy tự tay làm ra một lá thư vĩnh biệt không tên, không số trang.',
  f: [{ t: 'ruleLetter', q: 'chép riêng ra một tờ, viết giữa trang, không đánh số' }, { t: 'ruleLeave', q: 'Không mang về' }] },

{ id: 'trangcuoi', k: 'giay', ch: 2, pl: 'phongdoc', n: 'Năm trang chép đêm cuối', src: 'Ngăn kéo phòng đọc cũ',
  h: `<p>Trang 75 tới 79, chữ thầy Nhã, mực còn mới. Cuối trang 79 có chữ HẾT. Bên dưới là bản đánh máy của đúng năm trang ấy, <b>chữ g nào cũng cụt đuôi</b>.</p>
<p>Truyện kể về một ông thủ quỹ nghèo. Nửa sau là chuyện người ta tìm hiểu vì sao ông chết.</p>
<p>Bên lề trang 77 bản đánh máy, thầy ghi bút chì: “Ông thủ quỹ này nghèo mà hóm y như tôi. Tác giả cho ông ấy sống lại được không?”</p>`,
  y: 'Người thuê chưa kịp tới lấy, vì cổng khu nhà bị khóa từ đêm. Thầy chép xong trang cuối đúng tối bị giết.',
  f: [{ t: 'lastPages', a: 75, b: 79, q: 'Trang 75 tới 79' }, { t: 'typeG', on: 'bản truyện', q: 'chữ g nào cũng cụt đuôi' }] },

{ id: 'nhasach', k: 'giay', ch: 2, pl: 'cong', n: 'Trả lời về Nhà sách Tâm Việt', src: 'Sở Văn hóa trả lời điện thoại',
  h: `<div class="doc hand"><p>Trong tỉnh không có nhà sách nào tên Tâm Việt. Hỏi cả Hà Nội cũng không có. Địa chỉ trên phong bì thư mời là một bãi gửi xe.</p></div>`,
  y: 'Việc chép sách là bịa.', f: [{ t: 'fakeShop', q: 'không có nhà sách nào tên Tâm Việt' }] },

{ id: 'phongbi', k: 'giay', ch: 2, pl: 'cong', n: 'Phong bì trong ngăn bàn chú Sửu', src: 'Phòng bảo vệ', key: 1,
  h: `<p>Hai phong bì, viết toàn chữ in hoa. Cái đầu đề ngày 5/1:</p>
<div class="doc"><p>TÔI THUÊ PHÒNG ĐỌC CŨ TỪ 11 THÁNG 1. MỖI THÁNG 100.000. BÁC BỎ HAI CHÌA KHÓA VÀO Ô THƯ 304. ĐỪNG HỎI THÊM.</p></div>
<p>Cái thứ hai mới tới chiều thứ Tư 27/1:</p>
<div class="doc"><p>TIỀN THÁNG SAU TÔI KẸP SAU CÁNH CỬA PHÒNG ĐỌC. LẤY SAU 9 GIỜ TỐI THỨ NĂM 28.</p></div>`,
  y: 'Người thuê cố ý kéo chú Sửu rời cổng đúng đêm 28/1.',
  f: [{ t: 'lured', q: 'LẤY SAU 9 GIỜ TỐI THỨ NĂM 28' }, { t: 'rent', q: 'TÔI THUÊ PHÒNG ĐỌC CŨ' }] },

{ id: 'othu', k: 'vat', ch: 2, pl: 'cong', n: 'Ô thư số 304', i: 'v-othu', src: 'Dãy ô thư cạnh cổng', opt: 1,
  h: `<p>Căn 304 bỏ trống hai năm nay. Ô thư của các căn khác phủ bụi ở góc trong. Đáy ô 304 thì <b>sạch bóng</b>.</p>
<p>Ô thư không có khóa. Ai đi ngang cũng bỏ vào hoặc lấy ra được.</p>`,
  y: 'Người giấu mặt dùng ô thư này để đưa và nhận giấy tờ, không cần gặp ai.', f: [{ t: 'dropBox', q: 'sạch bóng' }] },

{ id: 'taythoa', k: 'suy', ch: 2, pl: 'p408', n: 'Cô Thoa vừa đánh máy', src: 'Bạn nhìn ra',
  h: `<p>Mực than chỉ lem ở đầu ngón tay, và giấy than còn thò ra dưới tập vải. Vật vuông phủ khăn trên bàn là một cái máy chữ.</p>`,
  y: 'Nghề chính của cô là may, nhưng cô còn nhận đánh máy thuê.' },

{ id: 'maychu', k: 'vat', ch: 2, pl: 'p408', n: 'Máy chữ của cô Thoa', i: 'v-maychu', src: 'Dưới tấm khăn, phòng 408', key: 1,
  h: `<p>Máy chữ cũ. Chị Khuê gõ thử một dòng: “gà gáy gọi gió”. Chữ g nào hiện ra cũng <b>cụt đuôi</b>.</p>`,
  y: 'Thư mời, tờ dặn và cuốn truyện đều được đánh trên máy này.', f: [{ t: 'typeG', on: 'máy', q: 'cụt đuôi' }] },

{ id: 'banthan', k: 'giay', ch: 2, pl: 'p408', n: 'Bản giấy than của cuốn truyện', src: 'Tủ vải của cô Thoa', key: 1,
  h: `<p>Cô Thoa có lệ giữ một bản giấy than của mỗi món đánh thuê, phòng khi khách kêu thiếu trang.</p>
<p>Nhan đề: “Người coi kho”. Không đề tên tác giả. Truyện dài 79 trang. Giữa trang 48 và trang 49 có một tờ không số, trên cùng ghi: “Lá thư ông thủ quỹ để lại”.</p>
<div class="doc typed"><p>${letter}</p></div>
<p>Từng chữ, từng dấu chấm đều giống lá thư trên sân thượng.</p>`,
  y: 'Lá thư vĩnh biệt là một đoạn trong truyện.', f: [{ t: 'novelLetter', q: 'đều giống lá thư trên sân thượng' }, { t: 'novelPages', n: 79, q: 'Truyện dài 79 trang' }] },

{ id: 'phieunhap', k: 'giay', ch: 2, pl: 'p408', n: 'Tờ nháp còn sót', src: 'Kẹt dưới máy chữ của cô Thoa', key: 1,
  h: `<p>Người thuê đánh máy đòi trả lại hết bản nháp. Cô Thoa trả rồi, nhưng một tờ kẹt dưới gầm máy. Đó là <b>trang 30</b> của cuốn truyện, viết tay, toàn chữ in hoa.</p>
<p>Mặt sau là một tờ <b>phiếu xuất kho</b> của nhà máy dệt, số in sẵn <b>004446</b>.</p>`,
  y: 'Trang 30 nằm trên phiếu 004446, vậy trang 1 là phiếu 004417, ngay sau tờ ghi cờ cuối cùng.',
  f: [{ t: 'formDraft', no: 4446, page: 30, q: '004446' }] },

// ================= chương 3
{ id: 'cuataysoi', k: 'suy', ch: 3, pl: 'santhuong', n: 'Cửa Tây vừa được mở bằng chìa', src: 'Bạn nhìn ra', key: 1,
  h: `<p>Quanh lỗ khóa có dầu mới, mùi dầu máy khâu. Mạng nhện giăng từ cửa sang tường bị rách. Trên khóa và trên khoen sắt không có vết cạy.</p>
<p>Mấy hôm nay đã có người mở cửa này, bằng đúng chìa của nó, rồi khóa lại.</p>`,
  y: 'Người ra khỏi sân thượng đêm đó đi lối này.', f: [{ t: 'westUsed', q: 'bằng đúng chìa của nó' }] },

{ id: 'chenbe', k: 'vat', ch: 3, pl: 'santhuong', n: 'Cái chén dưới đáy bể nước', i: 'v-chenbe', src: 'Bể nước trên sân thượng', key: 1,
  h: `<p>Người ta rút nước để rửa bể. Dưới đáy có <b>một cái chén</b> men trắng, cùng bộ với chén của thầy Nhã, nằm sát dưới chỗ đặt phích.</p>
<p>Bể sâu hơn một mét. Ban đêm đứng trên nhìn xuống thì không thấy đáy.</p>`,
  y: 'Chén của người thứ hai. Tay áo quệt nó rơi xuống bể.', f: [{ t: 'cupTank', n: 1, q: 'một cái chén' }] },

{ id: 'bongden', k: 'vat', ch: 3, pl: 'santhuong', n: 'Bóng đèn cầu thang Tây', i: 'v-bongden', src: 'Cầu thang Tây, tầng bốn', opt: 1,
  h: `<p>Bóng đèn tối, nhưng dây tóc còn nguyên. Bạn vặn vào nửa vòng thì đèn sáng.</p>
<p>Bụi trên bóng có một chỗ bị quệt sạch, đúng chỗ người ta nắm để vặn.</p>`,
  y: 'Có người vặn lỏng bóng đèn để không ai nhìn thấy mình trên cầu thang.', f: [{ t: 'bulbLoose', q: 'vặn vào nửa vòng thì đèn sáng' }] },

{ id: 'bienbanbac', k: 'giay', ch: 3, pl: 'cong', n: 'Biên bản của công an phường Ga', src: 'Fax trưa 29/1', key: 1,
  h: `<div class="doc typed"><p>Hồi <b>21 giờ 40</b> ngày 28/1/1999, tại quán nước số 6 phố Ga, bắt quả tang năm người đánh bạc. Trong đó có: Đàm Việt Dũng, 26 tuổi, trú tại nhà tập thể Dệt.</p>
<p>Chủ quán khai anh Dũng ngồi tại quán từ 19 giờ 30. Lập biên bản, phạt tiền, tạm giữ xe máy, cho về lúc 22 giờ 40.</p></div>`,
  y: 'Lúc thầy Nhã rơi, anh Dũng đang đứng trước mặt công an phường Ga.',
  f: [{ t: 'present', who: 'dung', at: 'GA', a: M('19:31'), b: M('22:40'), q: 'Trong đó có: Đàm Việt Dũng' }] },

{ id: 'hangngo', k: 'giay', ch: 4, pl: 'cong', n: 'Lời bà Ngọ bán ngô nướng', src: 'Cạnh cổng nhà máy cũ',
  h: `<div class="doc hand"><p>Chú Sửu bảo vệ thì tôi quen. Tối qua, loa phố báo 21 giờ 30 được một lúc thì chú từ trong nhà máy đi ra, ngồi ăn hai bắp ngô, chừng mười phút. Chú đi lúc <b>21 giờ 42</b>, tôi nhìn đồng hồ vì chú trả tiền xong tôi dọn hàng.</p></div>
<p>Hàng ngô ở cách khu nhà 11 phút đi bộ.</p>`,
  y: 'Lúc 21 giờ 44 chú Sửu còn cách khu nhà hơn chín phút đi bộ.',
  f: [{ t: 'present', who: 'suu', at: 'NM', a: M('21:32'), b: M('21:42'), q: 'Chú đi lúc 21 giờ 42' }] },

{ id: 'khachao', k: 'giay', ch: 3, pl: 'p408', n: 'Lời bà Nhàn, khách may áo', src: 'Mẹ cô dâu, phố bên', key: 1,
  h: `<div class="doc hand"><p>Tôi lên thử áo lúc <b>21 giờ kém 10</b>, đèn cầu thang Tây còn sáng. Cô Thoa ghim áo cho tôi suốt, không rời tay.</p>
<p>Đang thử thì nghe tiếng huỵch ngoài sân sau. Tôi nhìn đồng hồ nhà cô: 21 giờ 44. Rồi có tiếng <b>sắt kêu lách cách</b> ở phía cầu thang và tiếng chân người đi xuống. Tôi hỏi thì cô Thoa bảo chắc hàng xóm.</p>
<p>Mấy phút sau ngoài sân có người kêu to. Tôi thay áo để về, mà kim gài khắp người nên mãi mới cởi ra được. Tôi xuống lúc <b>21 giờ 55</b>, đèn đã tối om.</p></div>`,
  y: 'Bà Nhàn làm chứng cho cô Thoa. Bà còn nghe tiếng khóa cửa Tây và bước chân người đi xuống ngay sau khi thầy rơi.',
  f: [{ t: 'present', who: 'thoa', at: 'P408', a: M('20:50'), b: M('21:55'), q: 'không rời tay' }, { t: 'stepsWest', at: M('21:45'), q: 'tiếng sắt kêu lách cách ở phía cầu thang và tiếng chân người đi xuống' }] },

{ id: 'hoctuong', k: 'vat', ch: 3, pl: 'tiemvang', n: 'Hốc tường sau tấm lịch', i: 'v-hoctuong', src: 'Tiệm vàng Kim Phượng', key: 1,
  h: `<p>Sau tấm lịch to là một cái hốc mới đục, rộng bằng cái khay, sâu <b>20 cm</b>, vữa còn ẩm. Phía trong cùng là gạch nguyên. Hốc không thông sang đâu cả, cũng không chạm tới ống khói cũ.</p>
<p>Trong hốc có một cái hộp sắt, bên trong là vàng của tiệm.</p>`,
  y: 'Tiếng đục tường hằng đêm chỉ là bà Phượng làm chỗ giấu vàng.', f: [{ t: 'holeShallow', cm: 20, q: 'Hốc không thông sang đâu cả' }] },

{ id: 'thocuu', k: 'giay', ch: 4, pl: 'tiemvang', n: 'Lời ông Cửu thợ nề', src: 'Người đục tường',
  h: `<div class="doc hand"><p>Bà Phượng thuê tôi làm buổi tối, mỗi tối đục một ít, cho khỏi ai để ý. Hôm qua tôi đục từ <b>20 giờ 30 tới 21 giờ 50</b>. Bà ấy đứng cầm đèn soi cho tôi từ đầu tới cuối, sợ tôi thấy hộp vàng rồi nảy lòng tham.</p>
<p>Đang đục thì nghe ngoài sân kêu, hai chúng tôi cùng chạy ra.</p></div>`,
  y: 'Bà Phượng ở trong tiệm suốt lúc thầy Nhã rơi.', f: [{ t: 'present', who: 'phuong', at: 'TV', a: M('20:30'), b: M('21:50'), q: 'Bà ấy đứng cầm đèn soi cho tôi từ đầu tới cuối' }] },

{ id: 'soquy', k: 'giay', ch: 3, pl: 'phongsh', n: 'Sổ quỹ mua nhà', src: 'Phòng sinh hoạt khu nhà', key: 1,
  h: `<div class="doc hand"><h4>Quỹ mua nhà, 30 hộ</h4><table><tr><th>15/10/1998</th><td>mỗi hộ 3 triệu, thu đủ 30 hộ</td><td>90 triệu</td></tr><tr><th>15/11/1998</th><td>mỗi hộ 3 triệu, thu đủ 30 hộ</td><td>90 triệu</td></tr></table>
<p>Người thu và ghi sổ: Vũ Tiến Lộc, P.208. Đổi tiền chẵn và niêm phong: tiệm Kim Phượng.</p>
<p>Người giữ: Đàm Quang Nhã, P.401. Đã nhận hai gói, <b>nguyên niêm phong</b>, không mở.</p>
<p>Hạn nộp cho nhà nước: 8 giờ thứ Hai 1/2/1999.</p></div>
<p>Trong danh sách 30 hộ, hộ nào cũng có dấu “đã nộp”.</p>`,
  y: 'Tiền qua tay ba người: ông Lộc, bà Phượng, thầy Nhã. Thầy không hề nhìn thấy bên trong hai gói.',
  f: [{ t: 'fund', homes: 30, per: 3, round: 90, q: 'mỗi hộ 3 triệu, thu đủ 30 hộ' }, { t: 'sealed', q: 'nguyên niêm phong' }, { t: 'deadline', q: 'thứ Hai 1/2/1999' }] },

// ================= chương 4
{ id: 'soho', k: 'giay', ch: 4, pl: 'tiemvang', n: 'Cuốn sổ họ của bà Phượng', src: 'Đáy hộp sắt trong hốc tường', key: 1,
  h: `<div class="doc hand"><table><tr><th>15/10/1998</th><td>anh L. kho sợi gửi lãi</td><td><b>87 triệu</b></td></tr><tr><th>15/11/1998</th><td>anh L. kho sợi gửi lãi</td><td><b>87 triệu</b></td></tr><tr><th>8/12/1998</th><td colspan="2">Vỡ. Người cầm họ ở Hà Nội trốn. Mất hết.</td></tr></table></div>
<p>“Họ” ở đây là góp tiền cho nhau vay lấy lãi. Người cầm tiền bỏ trốn thì ai gửi cũng mất.</p>
<p>Hai ngày gửi trùng với hai ngày thu quỹ mua nhà. Mỗi lần thiếu <b>3 triệu</b>, đúng một suất.</p>`,
  y: 'Ông Lộc đem hết tiền của bà con gửi lãi, và chính ông là hộ chưa hề nộp.',
  f: [{ t: 'hui', who: 'loc', each: 87, q: 'anh L. kho sợi gửi lãi' }, { t: 'burst', d: '8/12/1998', q: 'Mất hết' }] },

{ id: 'gapman', k: 'giay', ch: 4, pl: 'tiemvang', n: 'Lời em Mận giúp việc', src: 'Tiệm vàng Kim Phượng', key: 1,
  h: `<div class="doc hand"><p>Cô Phượng đưa cháu một phong bì dán kín, dặn đưa tận tay ông Lộc. Cháu lên phòng 208 lúc <b>21 giờ 35</b>. Đèn sáng, đài kêu, mà cháu gõ với gọi ba phút không ai mở. Cháu thử đẩy, cửa khóa.</p>
<p>Hành lang khét mùi giấy cháy. Cháu mang phong bì về trả cô.</p></div>`,
  y: 'Ông Lộc để đèn và đài cho người ta tưởng mình ở nhà. Lúc 21 giờ 35 ông không có trong phòng.',
  f: [{ t: 'absent', who: 'loc', at: 'P208', a: M('21:35'), b: M('21:38'), q: 'gõ với gọi ba phút không ai mở' }] },

{ id: 'sochia', k: 'giay', ch: 4, pl: 'phongsh', n: 'Sổ mượn chìa khóa cũ', src: 'Tủ sắt của nhà máy, chú Sửu vừa lục ra', key: 1,
  h: `<div class="doc"><h4>Nhà máy dệt Vĩnh Lâm, sổ mượn chìa</h4><table><tr><th>Cửa Tây sân thượng nhà tập thể</th><td>một chìa, không có chìa thứ hai</td></tr><tr><th>Mượn 12/8/1992</th><td>Lộc, kho sợi. Sửa bể nước.</td></tr><tr><th>Ngày trả</th><td>(để trống)</td></tr></table></div>
<p>Các dòng khác trên trang đều có ngày trả.</p>`,
  y: 'Cửa Tây chỉ có một cái chìa, và người mượn sau cùng là ông Lộc.',
  f: [{ t: 'keyLoan', who: 'loc', q: 'Lộc, kho sợi. Sửa bể nước' }, { t: 'oneKey', q: 'một chìa, không có chìa thứ hai' }] },

{ id: 'baodai', k: 'giay', ch: 4, pl: 'phongsh', n: 'Danh sách đặt báo', src: 'Giá báo phòng sinh hoạt', opt: 1,
  h: `<div class="doc"><h4>Báo đặt năm 1998</h4><table><tr><th>Báo tỉnh</th><td>14 hộ</td></tr><tr><th>Thể thao</th><td>9 hộ</td></tr><tr><th>Tuần báo Bút Mới</th><td>1 hộ: P.208</td></tr></table></div>
<p>Bạn so kiểu chữ và cỡ giấy: mẩu báo trong rương được cắt từ tờ Bút Mới.</p>`,
  y: 'Trong khu chỉ ông Lộc có báo Bút Mới.', f: [{ t: 'subscriber', who: 'loc', q: '1 hộ: P.208' }, { t: 'cutFrom', q: 'được cắt từ tờ Bút Mới' }] },

{ id: 'noisan', k: 'giay', ch: 4, pl: 'phongsh', n: 'Nội san nhà máy, Tết 1979', src: 'Tủ sách phòng sinh hoạt', key: 1,
  h: `<div class="doc news"><h4>Người coi kho</h4><p>Truyện ngắn của Tiến Vũ, tổ kho sợi</p><p>“Ông coi kho có thói quen đếm mọi thứ. Ông đếm bậc thang, đếm cúc áo, đếm cả những ngày vợ đi vắng…”</p></div>
<p>Đoạn này giống hệt ba trang đầu của cuốn truyện thầy Nhã chép. Trang cuối nội san có danh sách tổ kho sợi năm 1979, sáu người. Trong khu nhà này bây giờ chỉ còn một người: <b>Vũ Tiến Lộc</b>.</p>`,
  y: 'Tiến Vũ là Vũ Tiến Lộc viết ngược lại. Ông là tác giả cuốn truyện.', f: [{ t: 'author', who: 'loc', q: 'Trong khu nhà này bây giờ chỉ còn một người: Vũ Tiến Lộc' }] },

{ id: 'cuonphieu', k: 'vat', ch: 4, pl: 'p208', n: 'Cuốn phiếu xuất kho dùng dở', i: 'v-cuonphieu', src: 'Cạnh bàn cờ, phòng 208', key: 1,
  h: `<p>Bìa ghi: 100 tờ, số 004401 tới 004500. Trong cuốn chỉ còn bốn tờ cuối, từ <b>004497</b>. Tám tờ đầu để cạnh bàn cờ, ghi mấy ván hồi tháng 11.</p>
<p>Ông Lộc nói ông xé dần làm giấy ghi cờ.</p>`,
  y: 'Sau tờ ghi cờ 004416 thiếu 80 tờ liền: đúng bằng 79 trang truyện và một lá thư.',
  f: [{ t: 'formsBlock', who: 'loc', a: 4401, b: 4500, rest: 4497, q: 'từ 004497' }] },

{ id: 'chongbao', k: 'vat', ch: 4, pl: 'p208', n: 'Chồng báo Bút Mới', src: 'Phòng 208', opt: 1,
  h: `<p>Báo xếp theo ngày, số nào ra số ấy, từ năm 1996. Riêng năm 1998 hụt hẳn <b>20 số liền</b>, từ 4/7 tới 14/11.</p>
<p>Chị Khuê nhẩm: một số báo cắt được chừng 192 mảnh bằng tờ 50.000. Hai mươi số được hơn 3.800 mảnh. Hai gói 90 triệu cần 3.600 mảnh.</p>`,
  y: 'Đây là chỗ giấy báo đã thành ruột hai gói tiền giả.', f: [{ t: 'papersGone', who: 'loc', n: 20, from: '4/7/1998', to: '14/11/1998', per: 192, q: '20 số liền' }] },

{ id: 'gangtay', k: 'vat', ch: 4, pl: 'p208', n: 'Đôi găng tay len', i: 'v-gangtay', src: 'Phơi trên thành bếp, trong phòng 208', key: 1,
  h: `<p>Găng len xám. Ngón cái và ngón trỏ bên phải có vệt <b>dầu lẫn gỉ sắt nâu</b>, sờ còn nhờn.</p>
<p>Chị Khuê đặt cạnh miếng giấy đã lau khóa cửa Tây. Hai vệt cùng màu, cùng mùi dầu máy khâu. “Loại dầu này hàng xén nào cũng bán,” chị nói. “Nhưng dầu lẫn gỉ sắt, dính ở đúng hai ngón người ta cầm chìa, thì ông ấy phải nói được là đã cầm vào đâu.”</p>`,
  y: 'Người đeo đôi găng này vừa cầm cái khóa cửa Tây.', f: [{ t: 'gloveOil', who: 'loc', q: 'Hai vệt cùng màu, cùng mùi dầu máy khâu' }] },

{ id: 'xoxi', k: 'vat', ch: 4, pl: 'p208', n: 'Xô xỉ than phòng 208', i: 'v-xoxi', src: 'Hành lang tầng hai', key: 1,
  h: `<p>Xô sơn số 208, đầy xỉ than tổ ong. Mọi sáng xe rác tới lúc 6 giờ, nhưng sáng nay cổng khóa nên xe không vào được.</p>
<p>Lẫn trong xỉ là <b>tro giấy dày từng tệp</b>, cạnh thẳng, to bằng tờ 50.000 đồng. Ở mép một tệp còn đọc được chữ báo in.</p>`,
  y: 'Hai gói trong rương đã cháy trong bếp của ông Lộc.', f: [{ t: 'ash', who: 'loc', q: 'tro giấy dày từng tệp' }, { t: 'truck', q: 'xe không vào được' }] },

{ id: 'chiatay', k: 'vat', ch: 4, pl: 'p208', n: 'Cái chìa trong xô xỉ', i: 'v-chiatay', src: 'Dưới đáy xô xỉ phòng 208', key: 1,
  h: `<p>Một cái chìa sắt, bị lửa đốt sém đen. Bạn đem lên cầu thang Tây tra vào khóa cửa sân thượng. Chìa xoay một vòng, khóa bật ra.</p>`,
  y: 'Ông Lộc thả chìa vào bếp than ngay khi về phòng. Sắt không cháy.', f: [{ t: 'keyFound', who: 'loc', q: 'khóa bật ra' }] },

// ================= suy luận
{ id: 's12', k: 'suy', ch: 1, pl: 'p401', n: 'Thầy pha chè cho hai người', h: '<p>Thầy mang lên sân thượng một phích chè và hai cái chén. Thầy định uống chè với một người nữa.</p>', y: 'Tối đó thầy chờ khách.' },
{ id: 's13', k: 'suy', ch: 1, pl: 'p401', n: 'Lá thư không viết ở nhà', h: '<p>Ở nhà thầy chỉ có mực tím và vở kẻ ô. Lá thư viết bằng mực xanh đen trên giấy trắng dày. Nó được viết ở một nơi khác.</p>', y: 'Nơi khác ấy là phòng đọc cũ.' },
{ id: 's1', k: 'suy', ch: 1, n: 'Có người thứ hai trên sân thượng', h: '<p>Bộ sáu chén, trên khay còn bốn, trên gờ bể có một. Thầy đã mang lên hai cái. Có một người nữa ngồi uống chè với thầy, rồi biến mất trước khi mọi người lên tới nơi.</p>', y: 'Thầy không ở đó một mình.' },
{ id: 's2', k: 'suy', ch: 2, n: 'Lá thư được chép tối 21/1', h: '<p>Vết hằn trên tờ 49 trùng với lá thư. Theo lịch bàn, tờ 49 hỏng tối 21/1. Vậy lá thư được viết ở phòng đọc cũ, bảy ngày trước khi thầy chết.</p>', y: 'Lá thư có trước cái chết một tuần.' },
{ id: 's3', k: 'suy', ch: 2, n: 'Việc chép sách là để lấy lá thư', h: '<p>Người ta trả tiền cho thầy chép một cuốn truyện, chỉ để thầy tự tay viết ra một lá thư vĩnh biệt. Người thuê chép giữ lá thư ấy từ 22/1. Đêm 28/1 chỉ người ấy mới có nó để đặt lên sân thượng.</p>', y: 'Đây là vụ giết người đã tính từ trước. Người thuê chép chính là hung thủ.' },
{ id: 's4', k: 'suy', ch: 3, n: 'Trong rương chỉ có giấy báo', h: '<p>Hai gói trong rương là giấy báo cắt bằng cỡ tiền, bọc ngoài cho giống. Ngày 26/1, khi thầy còn sống, chúng đã là giấy báo. Mà ngày 24/1 thầy vẫn ghi “còn đủ hai gói, niêm phong nguyên”. Chắc thầy không hề biết.</p>', y: 'Tiền đã mất từ trước khi tới tay thầy.' },
{ id: 's5', k: 'suy', ch: 3, n: 'Hung thủ ra bằng cửa Tây', h: '<p>Cửa Đông cài từ bên trong, trên sân thượng không có ai. Người thứ hai đã ra bằng cửa Tây, khóa lại bằng chìa, rồi đi xuống cầu thang Tây lúc khoảng 21 giờ 45.</p>', y: 'Người ấy có chìa cửa Tây.' },
{ id: 's6', k: 'suy', ch: 3, n: 'Bà Phượng chỉ giấu vàng của mình', h: '<p>Hốc tường sâu 20 cm, không thông sang đâu. Không ai đào vào tiệm vàng. Việc thầy Nhã vắng nhà mỗi tối không liên quan gì tới tiếng đục tường.</p>', y: 'Tiệm vàng là hướng sai.' },
{ id: 's7', k: 'suy', ch: 4, n: 'Tiền bà con mất trong dây họ', h: '<p>Hai lần thu quỹ, ông Lộc đem hết 174 triệu gửi lãi ở dây họ của bà Phượng. Ngày 8/12 dây họ vỡ. Ông đưa thầy Nhã hai gói giấy báo. Sáng 1/2 hai gói sẽ được mở trước mặt mọi người.</p>', y: 'Trước ngày 1/2, ông Lộc cần một người khác nhận là đã tiêu tiền.' },
{ id: 's8', k: 'suy', ch: 4, n: 'Người viết cuốn truyện', h: '<p>Truyện “Người coi kho” của Tiến Vũ, tức là Vũ Tiến Lộc. Bản nháp viết trên 80 tờ phiếu xé từ cuốn phiếu ở phòng 208. Ông Lộc là người thuê thầy Nhã chép sách.</p>', y: 'Tác giả, người thuê đánh máy và người thuê chép là một.' },
{ id: 's9', k: 'suy', ch: 4, n: 'Người giữ chìa cửa Tây', h: '<p>Cửa Tây chỉ có một chìa. Ông Lộc mượn năm 1992 và không trả. Sáng nay cái chìa nằm trong xô xỉ phòng 208.</p>', y: 'Chỉ ông Lộc mở được cửa Tây.' },
{ id: 's10', k: 'suy', ch: 4, n: 'Bốn người có chứng, một người không', h: '<p>Lúc 21 giờ 44, anh Dũng, bà Phượng, chú Sửu và cô Thoa đều có người ngoài làm chứng là đang ở chỗ khác. Chỉ có ông Lộc là không. Lúc 21 giờ 35 phòng ông có đèn, có tiếng đài, mà không có ai mở cửa.</p>', y: 'Chỉ còn một người có thể ở trên sân thượng.' },
{ id: 's11', k: 'suy', ch: 4, pl: 'p208', n: 'Bản nháp xé từ cuốn phiếu này', h: '<p>Cuốn phiếu có 100 tờ. Tập ghi cờ dừng ở số 004416, cuốn phiếu còn từ số 004497. Ở giữa thiếu 80 tờ. Trang 30 của bản nháp là tờ 004446, nằm đúng trong khoảng thiếu ấy.</p>', y: '79 trang truyện cộng một lá thư là 80 tờ.' },
];
let all = cards;
module.exports = { cards: all };
