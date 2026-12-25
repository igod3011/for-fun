// SPOILERS. Scenes, questions, alibi board, accusation. The chapter texts come from doichat.js, the hints and wrong-accusation replies from goiy.js.
const { M } = require('./model.js');

const scenes = [
{ id: 'sansau', n: 'Sân sau', ch: 1, x: 66, y: 38, lab: 'r',
  intro: 'Sân xi măng nằm giữa dãy nhà và bức tường rào. Có nhà để xe đạp, mấy dây phơi quần áo. Dưới chân tường là một hình người vẽ bằng phấn. Thầy Nhã đã được đưa về bệnh viện từ đêm qua.',
  spots: [
    { x: 32, y: 78, l: 'Hình vẽ phấn dưới chân tường', t: 'Đây là chỗ thầy rơi xuống. Nhìn thẳng lên là lan can sân thượng, cách mặt đất 13 mét. Chị Khuê đưa bạn tờ giấy khám nghiệm.', g: ['khamnghiem'] },
    { x: 80, y: 46, l: 'Tờ giấy dán ở nhà để xe', t: 'Một tờ lịch phân công, bọc ni lông, gió thổi phần phật.', g: ['lichtruc'] },
    { x: 14, y: 56, l: 'Cửa sau phòng 101', t: 'Bà Tý ở phòng này. Bà kể: “Tôi nghe thầy kêu có một tiếng, ngắn lắm, rồi huỵch một cái. Tôi tìm mãi mới ra cái đèn pin. Soi thấy thầy, tôi mới kêu lên.”\n\nTừ lúc nghe tiếng rơi tới lúc bà kêu là bốn phút. Trong bốn phút ấy chưa có ai ra sân.\n\n“Rồi ông Lộc xuống,” bà kể. “Từ lúc ấy ông đứng với tôi mãi, tới lúc mở rương.”' },
    { x: 56, y: 30, l: 'Dãy cửa sổ phía trên', t: 'Tầng nào cũng có hành lang dài, hai đầu là hai cầu thang. Đầu Đông có tiệm vàng xây áp vào tường. Đầu Tây sát bờ rào, ít người qua lại.' } ] },

{ id: 'santhuong', n: 'Sân thượng', ch: 1, x: 44, y: 14, lab: 't',
  intro: 'Mái bằng, lan can thấp, chỉ quá đầu gối một chút. Ở giữa là bể nước xi măng có mái tôn nhỏ. Hai đầu có hai cánh cửa sắt, mỗi cửa thông xuống một cầu thang. Đêm qua có trăng, trên này nhìn được lờ mờ.',
  spots: [
    { x: 48, y: 52, l: 'Gờ bể nước', t: 'Gờ bể rộng như cái ghế băng. Hai người ngồi vừa. Mấy món đồ của thầy vẫn để nguyên chỗ cũ.', g: ['phich'],
      more: [{ l: 'Xem cái van nước', g: ['vanbe'] }, { l: 'Nhờ rút nước, xem đáy bể', needs: 'ch3', g: ['chenbe'] }] },
    { x: 86, y: 40, l: 'Cửa Đông', t: 'Cánh cửa này đêm qua người ta phải nạy mới vào được.', g: ['cuadong'] },
    { x: 13, y: 36, l: 'Cửa Tây', t: 'Cánh cửa ở đầu bên kia, gần như không ai để ý.', g: ['cuatay'],
      more: [{ l: 'Xem bóng đèn ở cầu thang Tây', needs: 'ch3', g: ['bongden'] }] },
    { x: 62, y: 80, l: 'Lan can', t: 'Lan can chỉ cao 70 cm. Đứng sát mà cúi nhìn xuống thì rất dễ mất thăng bằng.\n\nChị Khuê cúi xem từng đoạn. “Đêm qua nước tràn chảy về phía máng, chỗ này vẫn khô. Không có dấu trèo. Cũng không có dấu trượt chân.”' },
    { x: 30, y: 70, l: 'Chuồng chim bồ câu', t: 'Chuồng chim của chú Sửu, mười hai con. Bà con kể chú hay ngồi đây uống chè với thầy Nhã, tay thì vãi thóc.' },
    { x: 13, y: 58, l: 'Mặt ngoài cửa Tây', needs: 'ch3', type: 'quan-sat', qs: 'cuatay', t: 'Bạn vòng xuống, đi lên bằng cầu thang Tây và soi cánh cửa từ phía bên kia.' } ] },

{ id: 'p401', n: 'Phòng 401, nhà thầy Nhã', ch: 1, x: 70, y: 24, lab: 'r',
  intro: 'Một phòng cho hai chú cháu. Giường của thầy kê sát tường, anh Dũng ngủ ghế xếp. Sách nhiều hơn quần áo. Trên bàn thờ là ảnh vợ thầy.',
  spots: [
    { x: 58, y: 50, l: 'Bàn viết', type: 'quan-sat', qs: 'banviet', t: 'Bàn viết kê cạnh cửa sổ. Từ đêm qua chưa ai dọn.' },
    { x: 28, y: 84, l: 'Rương gỗ gầm giường', t: 'Bạn kéo cái rương ra chỗ sáng.', g: ['ruong'], more: [{ l: 'Soi khe đáy rương', g: ['maubao'] }] },
    { x: 82, y: 32, l: 'Tủ sách', t: 'Sách bọc giấy báo cẩn thận, gáy nào cũng ghi tên. Trong cuốn từ điển kẹp một lá thư gấp tư.', g: ['thumoi'], more: [{ l: 'Xem bàn cờ cạnh tủ', g: ['ghico'] }] },
    { x: 60, y: 74, l: 'Ngăn kéo bàn', t: 'Kim chỉ, thuốc ho, tem thư và một cuốn sổ mỏng.', g: ['chuthuong'] },
    { x: 94, y: 60, l: 'Tường đầu hồi', t: 'Trong tường có ống khói bếp cũ, chạy thẳng xuống tầng một. Áp tai vào thì nghe được cả tiếng nói dưới tiệm vàng.\n\nAnh Dũng bảo nửa tháng nay tối nào cũng có tiếng đục, nghe như đục ngay trong tường nhà mình.' },
    { x: 44, y: 36, l: 'Quyển lịch trên kệ con cạnh cửa sổ', needs: 'ch2', t: 'Lịch để bàn, mỗi ngày một trang. Bây giờ bạn mới để ý: tối nào thầy cũng ghi một dòng ngắn.', g: ['lichban'], more: [{ l: 'Xem mẩu giấy kẹp ở ngày 22/1', g: ['biennhan'] }] },
    { x: 10, y: 40, l: 'Tờ giấy ghim cạnh cửa', needs: 'ch2', t: 'Tờ giấy ghi đồ mua Tết. Giấy trắng dày, khác hẳn giấy vở trong phòng.', g: ['giayhong'], more: [{ l: 'Soi đèn pin nghiêng', g: ['vethan'] }] } ] },

{ id: 'cong', n: 'Cổng và phòng bảo vệ', ch: 2, shut: 'Chú Sửu đang bận với công an phường ở cổng. Xem xong trên này rồi hãy xuống.', x: 84, y: 68, lab: 'b',
  intro: 'Cổng sắt hai cánh, bên cạnh là phòng bảo vệ vừa đủ kê một cái giường. Dãy ô thư bằng gỗ đóng trên tường, mỗi căn hộ một ô.',
  spots: [
    { x: 24, y: 44, l: 'Dãy ô thư', t: 'Ô nào cũng sơn số phòng. Phần lớn để không.', g: ['othu'] },
    { x: 62, y: 66, l: 'Ngăn bàn chú Sửu', t: 'Thóc cho chim, thuốc lào, một xấp giấy gói cẩn thận trong ni lông.', g: ['phongbi'] },
    { x: 80, y: 40, l: 'Điện thoại', t: 'Cả khu dùng chung một máy. Chị Khuê đã nhờ tỉnh hỏi về nhà sách Tâm Việt.', g: ['nhasach'],
      more: [{ l: 'Đọc tờ fax mới gửi tới', needs: 'ch3', g: ['bienbanbac'] }] },
    { x: 44, y: 28, l: 'Đường ra nhà máy cũ', t: 'Con đường chạy thẳng tới cổng nhà máy dệt. Buổi tối đèn đường cái sáng cái tắt, chỉ có hàng ngô nướng là đỏ lửa.',
      more: [{ l: 'Hàng ngô vừa nhóm lò, ra hỏi bà bán hàng', needs: ['ch4', 'suu3'], g: ['hangngo'] }] } ] },

{ id: 'phongdoc', n: 'Phòng đọc cũ của nhà máy', ch: 2, shut: 'Phòng đọc cũ ở tận cuối phố, đi bộ 12 phút. Chưa có lý do để ra đó.', x: 14, y: 82, lab: 'r',
  intro: 'Nhà máy giải thể, phòng đọc bỏ không. Kệ sách trống trơn. Giữa phòng còn một cái bàn, một cái ghế và một cây đèn. Thầy Nhã đã ngồi đây mười sáu tối.',
  spots: [
    { x: 50, y: 56, l: 'Mặt bàn', t: 'Bàn lau sạch. Đồ dùng xếp ngay ngắn, như của người ngày nào cũng ngồi đó.', g: ['giaytrang'] },
    { x: 74, y: 42, l: 'Tờ giấy dán góc bàn', t: 'Mấy dòng đánh máy, dán bằng hồ.', g: ['quydinh'] },
    { x: 40, y: 78, l: 'Ngăn kéo', t: 'Ngăn kéo không khóa. Đêm qua thầy chép xong, để cả vào đây rồi về.', g: ['trangcuoi'] },
    { x: 14, y: 40, l: 'Kệ sách trống', t: 'Bụi phủ dày trên kệ. Trên nền nhà có một lối đi sạch bụi từ cửa tới bàn.' } ] },

{ id: 'p408', n: 'Phòng 408, nhà cô Thoa', ch: 2, shut: 'Cô Thoa xin một lúc để dọn hàng. Lát nữa quay lại.', x: 24, y: 24, lab: 'l',
  intro: 'Phòng sát cầu thang Tây. Vải lụa treo kín một bên tường, giữa phòng là bàn cắt. Gần Tết nhiều đám cưới, áo may xong treo trên sào, cái áo cưới thì mặc trên con ma nơ canh.',
  spots: [
    { x: 50, y: 46, l: 'Cô Thoa', type: 'quan-sat', qs: 'taythoa', t: 'Cô Thoa rót nước mời bạn rồi đứng nép bên bàn.' },
    { x: 80, y: 60, l: 'Vật phủ khăn hoa', needs: 'taythoa', t: 'Chị Khuê nhấc tấm khăn lên.', g: ['maychu'] },
    { x: 18, y: 56, l: 'Tủ vải', needs: 'thoa2', t: 'Cô Thoa tự mở tủ. Dưới lớp lụa là một chồng giấy mỏng, tập nào cũng buộc dây.', g: ['banthan'], more: [{ l: 'Nhìn xuống gầm máy chữ', g: ['phieunhap'] }] },
    { x: 34, y: 28, l: 'Quyển hẹn thử áo', needs: 'ch3', t: 'Trang ngày 28/1 chỉ có một dòng: “20 giờ 50, bà Nhàn, áo mẹ cô dâu”. Bà Nhàn ở phố bên, chị Khuê cho người mời tới ngay.', g: ['khachao'] } ] },

{ id: 'tiemvang', n: 'Tiệm vàng Kim Phượng', ch: 3, shut: 'Tiệm đóng cửa. Bà Phượng nói hôm nay nghỉ để tính sổ.', x: 82, y: 46, lab: 'r',
  intro: 'Gian nhà nhỏ xây áp vào đầu hồi Đông. Tủ kính bày nhẫn và dây chuyền. Tủ kính lau rất sạch, nhưng dưới sàn có bụi vữa.',
  spots: [
    { x: 30, y: 38, l: 'Tấm lịch to trên tường', t: 'Tấm lịch năm mới treo thấp hơn bình thường. Bụi vữa rơi nhiều nhất ở ngay dưới nó. Chị Khuê nhấc tấm lịch ra.', g: ['hoctuong'],
      more: [{ l: 'Hỏi người thợ đục, vừa đi làm về', needs: ['ch4', 'hoctuong'], g: ['thocuu'] }, { l: 'Xem đáy hộp sắt', needs: ['ch4', 'hoctuong'], g: ['soho'] }] },
    { x: 62, y: 62, l: 'Tủ kính', t: 'Nhẫn, dây chuyền, hoa tai. Mỗi món một mảnh giấy ghi giá.' },
    { x: 86, y: 48, l: 'Cửa ra buồng trong', t: 'Em Mận, mười chín tuổi, giúp việc cho tiệm. Em bưng nước ra rồi đi vào ngay.', more: [{ l: 'Hỏi em Mận về đêm qua', needs: 'phuong4', g: ['gapman'] }] } ] },

{ id: 'phongsh', n: 'Phòng sinh hoạt', ch: 3, shut: 'Phòng 108, chỗ họp của khu nhà, đang khóa. Chị Khuê đã cho người đi lấy chìa.', x: 26, y: 56, lab: 'l',
  intro: 'Phòng 108, cuối tầng một phía Tây. Một cái bàn dài, hai chục cái ghế, trên tường có khẩu hiệu, cái loa và tấm bảng treo chìa mấy phòng kho đã bỏ. Sáng thứ Hai tới, bà con hẹn nhau ở đây để cùng đi nộp tiền.',
  spots: [
    { x: 50, y: 62, l: 'Cuốn sổ trên bàn dài', t: 'Chị Khuê đã lấy cuốn sổ của ban mua nhà ra khỏi tủ.', g: ['soquy'] },
    { x: 18, y: 42, l: 'Tủ sắt của nhà máy', t: 'Tủ sắt sơn xanh, từ hồi nhà máy còn chạy. Chú Sửu đang lần thử từng cái chìa trong chùm.', more: [{ l: 'Xem cuốn sổ chú Sửu vừa tìm thấy', needs: 'ch4', g: ['sochia'] }] },
    { x: 80, y: 36, l: 'Giá báo và tủ sách', t: 'Báo cũ, sách cũ, mấy tập nội san của nhà máy.', more: [{ l: 'Tìm xem mẩu báo cắt từ tờ nào', needs: ['ch4', 'maubao'], g: ['baodai'] }, { l: 'Lật mấy tập nội san', needs: 'ch4', g: ['noisan'] }] } ] },

{ id: 'p208', n: 'Phòng 208, nhà ông Lộc', ch: 4, shut: 'Chị Khuê còn chờ lệnh khám các phòng của ban mua nhà.', x: 26, y: 42, lab: 'l',
  intro: 'Phòng sát cầu thang Tây, tầng hai. Lệnh khám của tỉnh đã tới. Ông Lộc tự mở cửa cho bạn, tay không đeo găng. “Đồng chí cứ xem,” ông nói rồi ra ngồi ở hành lang.',
  spots: [
    { x: 48, y: 54, l: 'Trong phòng', type: 'quan-sat', qs: 'phongloc', needs: 'phieunhap', t: 'Một căn phòng ngăn nắp.' },
    { x: 14, y: 72, l: 'Xô xỉ ngoài hành lang', t: 'Mỗi nhà một cái xô, sơn số phòng. Sáng nay xô nào cũng còn đầy.', g: ['xoxi'], more: [{ l: 'Đổ xỉ ra tờ báo, bới kỹ', needs: 'xoxi', g: ['chiatay'] }] },
    { x: 82, y: 30, l: 'Tấm ảnh trên tường', t: 'Ảnh chụp năm 1969. Hai người đàn ông trẻ đứng cạnh nhau trước một ô cửa sổ, một người đeo kính tròn. Mặt sau ghi: “Tôi và Nhã, 1969. Mùa đông hai người chung một cái chăn”.' } ] },
];

const chapters = [
  { n: 1, t: 'Lá thư trên sân thượng', x: ['(lời dẫn ở doichat.js)'], g: ['bienban', 'lathu', 'duongdi'] },
  { n: 2, t: 'Việc nhẹ lương cao', x: ['(lời dẫn ở doichat.js)'] },
  { n: 3, t: 'Hai gói tiền', x: ['(lời dẫn ở doichat.js)'] },
  { n: 4, t: 'Người coi kho', x: ['(lời dẫn ở doichat.js)'] },
];

const questions = [
{ id: 'q1', ch: 1, n: 'Đêm qua trên sân thượng có mấy người?', p: 'Cửa cài then từ bên trong, soi khắp nơi không thấy ai. Công an phường tin là thầy ở một mình. Hãy xem lại những món đồ thầy mang theo.',
  ans: { opts: [['mot', 'Chỉ có thầy Nhã'], ['hai', 'Thầy Nhã và một người nữa'], ['nhieu', 'Một nhóm người']], ok: ['hai'] },
  need: [['khaychen', 's12'], ['phich']], extra: ['khamnghiem', 'vanbe', 'cuadong', 'lichtruc', 'bienban'],
  miss: ['Cần xem ở nhà thầy thiếu những gì.', 'Cần xem trên sân thượng còn lại những gì.'],
  wrongs: { mot: 'Bộ chén của thầy và số chén trên sân thượng không khớp với một người.', nhieu: 'Số chén rời khỏi khay không đủ cho cả nhóm.' },
  g: ['s1'], done: 'Có người thứ hai uống chè với thầy. Người ấy biến mất trước khi mọi người lên tới nơi.' },
{ id: 'q2', ch: 1, after: 'q1', n: 'Lá thư có được viết ở nhà thầy không?', p: 'Chữ đúng là của thầy. Vậy hãy xét tới giấy và mực.',
  ans: { opts: [['toiqua', 'Có, thầy viết tối qua'], ['nha', 'Có, thầy viết từ trước'], ['noikhac', 'Không, thầy viết ở nơi khác']], ok: ['noikhac'] },
  need: [['lathu'], ['muctim', 's13']], extra: ['khamnghiem', 'chuthuong', 'thumoi'],
  miss: ['Cần có chính lá thư.', 'Cần biết ở nhà thầy có loại giấy và mực nào.'],
  wrongs: { toiqua: 'Ở nhà thầy không có loại mực và loại giấy của lá thư.', nha: 'Hôm trước cũng vậy, ở nhà không có giấy và mực của lá thư.' },
  g: [], open: 2, openNeeds: ['q1'], done: 'Lá thư viết bằng giấy và mực của một nơi khác.' },

{ id: 'q3', ch: 2, n: 'Lá thư được viết ngày nào?', p: 'Thầy đi chép sách mười sáu tối. Hãy tìm dấu vết của lá thư trên một tờ giấy khác, rồi so với lịch của thầy.',
  ans: { opts: [['d11', 'Thứ Hai 11/1, tối chép đầu tiên'], ['d21', 'Thứ Năm 21/1'], ['d24', 'Chủ nhật 24/1'], ['d28', 'Thứ Năm 28/1, đêm thầy mất']], ok: ['d21'] },
  need: [['vethan'], ['lichban', 'biennhan']], extra: ['giayhong', 'giaytrang', 'quydinh', 'banthan'],
  miss: ['Cần có tờ giấy còn giữ dấu vết của lá thư.', 'Cần biết tờ giấy ấy dùng vào ngày nào.'],
  wrongs: { d11: 'Tối đầu tiên thầy chỉ chép tới trang 5.', d24: 'Chủ nhật thầy không đi chép. Hôm ấy thầy ở nhà.', d28: 'Tối 28/1 thầy chép trang 75 tới 79. Dấu vết của lá thư nằm trên một tờ có số nhỏ hơn.' },
  g: ['s2'], done: 'Lá thư được viết tối 21/1 ở phòng đọc cũ, bảy ngày trước khi thầy chết.' },
{ id: 'q4', ch: 2, after: 'q3', n: 'Người thuê thầy chép sách thật ra cần gì?', p: 'Không có nhà sách nào tên Tâm Việt. Vậy trả 30.000 đồng một tối để làm gì?',
  ans: { opts: [['vang', 'Cần thầy vắng nhà để đào tường sang tiệm vàng'], ['ruong', 'Cần thầy vắng nhà để lục phòng thầy'], ['thu', 'Cần một lá thư do chính tay thầy viết'], ['sach', 'Thật lòng muốn có cuốn sách chép tay']], ok: ['thu'] },
  need: [['banthan'], ['quydinh', 'biennhan']], extra: ['thumoi', 'nhasach', 'trangcuoi', 'maychu', 'vethan', 's2'],
  miss: ['Cần biết trong cuốn truyện có gì.', 'Cần biết người thuê đã làm cách nào để tờ ấy đứng riêng ra.'],
  wrongs: { vang: 'Người muốn nhà trống thì không cần đếm từng trang, cũng không cần nhận lại đủ từng tờ.', ruong: 'Muốn vào phòng thì chỉ cần thầy đi một buổi. Người này thuê tới mười sáu tối.', sach: 'Người muốn in sách thì phải có nhà sách. Tâm Việt không có thật.' },
  g: ['s3'], open: 3, openNeeds: ['q3'], done: 'Người ấy cần một lá thư vĩnh biệt bằng chữ thật của thầy. Cái chết đã được tính từ trước.' },

{ id: 'q5', ch: 3, n: 'Hai gói trong rương chứa gì?', p: 'Bà con tin là trong rương có 180 triệu. Thầy Nhã cũng tin vậy.',
  ans: { opts: [['tien', 'Tiền thật, đêm qua mới bị lấy mất'], ['tieu', 'Tiền thật, thầy đã tiêu dần'], ['bao', 'Giấy báo cắt giống tiền']], ok: ['bao'] },
  need: [['maubao'], ['dung4']], extra: ['ruong', 'soquy', 'lichban'],
  miss: ['Cần có vật còn sót lại trong rương.', 'Cần có người đã nhìn thấy bên trong gói.'],
  wrongs: { tien: 'Nếu là tiền thật thì sao dưới đáy rương lại có mẩu giấy ấy?', tieu: 'Chủ nhật 24/1 thầy còn ghi hai gói nguyên niêm phong.' },
  g: ['s4'], done: 'Hai gói là giấy báo, ít nhất từ ngày 26/1, khi thầy còn sống. Chủ nhật 24/1 thầy vẫn ghi là còn đủ, nguyên niêm phong.' },
{ id: 'q6', ch: 3, n: 'Người thứ hai rời sân thượng bằng đường nào?', p: 'Người ấy ở trên đó lúc 21 giờ 44. Bảy phút sau, hàng xóm đã tới trước cửa Đông.',
  ans: { opts: [['dong', 'Cửa Đông'], ['tay', 'Cửa Tây'], ['trondau', 'Nấp lại, rồi trà trộn vào đám đông'], ['ongkhoi', 'Theo ống khói cũ']], ok: ['tay'] },
  need: [['cuataysoi'], ['bienban', 'khachao', 'thoa4', 'cuadong']], extra: ['cuatay', 'bongden', 'chenbe'],
  miss: ['Cần có dấu vết cho thấy lối ấy mới được dùng.', 'Cần loại các lối khác, hoặc có người nghe thấy người ấy đi.'],
  wrongs: { dong: 'Cửa Đông cài then từ phía sân thượng. Người đã đi ra thì không cài được then ấy.', trondau: 'Ba người đã soi khắp sân thượng, và có một người đứng giữ cửa cho tới lúc công an tới.', ongkhoi: 'Ống khói cũ chạy từ phòng 401 xuống, không thông lên sân thượng.' },
  g: ['s5'], done: 'Người ấy đi lối cầu thang phía Tây và khóa cửa lại từ phía cầu thang.' },
{ id: 'q7', ch: 3, n: 'Bà Phượng đục tường để làm gì?', p: 'Tối nào cũng có tiếng đục, đúng vào những giờ thầy Nhã vắng nhà.',
  ans: { opts: [['trom', 'Mở đường cho kẻ trộm vào tiệm'], ['len', 'Mở đường lên phòng thầy Nhã'], ['giau', 'Làm chỗ giấu vàng của mình'], ['sua', 'Sửa lại tường bị ẩm']], ok: ['giau'] },
  need: [['hoctuong'], ['phuong3']], extra: ['thumoi', 'soquy'],
  miss: ['Cần xem tận mắt chỗ bị đục.', 'Cần có lời khai rõ ràng về việc này.'],
  wrongs: { trom: 'Hốc tường nằm phía trong tiệm và không thông ra ngoài.', len: 'Hốc chỉ sâu 20 cm, trong cùng là gạch nguyên. Nó không chạm tới ống khói.', sua: 'Sửa tường ẩm thì không ai làm lén ban đêm rồi treo lịch che đi.' },
  g: ['s6'], open: 4, openNeeds: ['q5', 'q6'], done: 'Bà Phượng giấu vàng của tiệm. Không ai đào vào tiệm vàng cả.' },

{ id: 'q8', ch: 4, n: '180 triệu của bà con đã đi đâu?', p: 'Tiền qua tay mấy người trước khi thành hai gói. Hãy so ngày và so số tiền.',
  ans: { opts: [['dung', 'Anh Dũng thua bạc'], ['ho', 'Vào dây họ của bà Phượng'], ['thay', 'Thầy Nhã giấu ở nơi khác'], ['trao', 'Bà Phượng tráo lúc gói tiền']], ok: ['ho'] },
  need: [['soho'], ['soquy', 'phuong4']], extra: ['maubao', 'chongbao', 'baodai', 'xoxi'],
  miss: ['Cần biết ai đã nhận món tiền ấy, ngày nào.', 'Cần có sổ ghi ngày thu và số tiền thu.'],
  wrongs: { dung: 'Ngày 26/1 anh mở gói ra mới biết là giấy báo. Người lấy tiền thì phải biết trước.', thay: 'Thầy chưa hề mở hai gói.', trao: 'Chưa có gì cho thấy bà tráo tiền. Hãy tìm xem bà có giữ sổ sách nào về món tiền ấy không.' },
  g: ['s7'], done: 'Ông Lộc gửi lãi cả hai lần, mỗi lần 87 triệu. Dây họ vỡ, tiền mất hết. Phần thiếu mỗi lần 3 triệu là phần ông chưa bao giờ nộp.' },
{ id: 'q9', ch: 4, n: 'Ai viết cuốn truyện “Người coi kho”?', p: 'Hãy tìm tên tác giả, rồi tìm nơi tờ nháp ra đời.',
  ans: { opts: 'people', ok: ['loc'] },
  need: [['noisan'], ['s11', 'cuonphieu']], extra: ['phieunhap', 'ghico', 'banthan', 'lichban', 'biennhan', 'loc6'],
  miss: ['Cần có tên tác giả in trên giấy.', 'Cần biết giấy nháp của cuốn truyện lấy từ đâu ra.'],
  wrongAns: 'Chưa có gì nối người này với tên tác giả hay với những tờ phiếu dùng làm giấy nháp.',
  g: ['s8'], done: 'Ông Lộc viết truyện, thuê đánh máy và thuê thầy Nhã chép.' },
{ id: 'q10', ch: 4, n: 'Ai mở được cửa Tây?', p: 'Khóa không bị cạy. Hãy tìm xem có mấy cái chìa, và ai giữ.',
  ans: { opts: 'people', ok: ['loc'] },
  need: [['sochia'], ['chiatay']], extra: ['gangtay', 'cuataysoi', 'xoxi', 'cuatay'],
  miss: ['Cần biết ai đã mượn chìa.', 'Cần biết cái chìa ấy bây giờ nằm ở đâu.'],
  wrongAns: 'Chưa có gì cho thấy người này từng giữ chìa cửa Tây.',
  g: ['s9'], done: 'Cửa Tây có một chìa duy nhất. Ông Lộc mượn năm 1992, và đêm qua đã dùng nó.' },
{ id: 'q11', ch: 4, n: 'Ai không có người làm chứng lúc 21 giờ 44?', p: 'Năm người, năm lời khai về tối qua. Hãy xét từng người trong Bảng giờ trước, rồi ghim người làm chứng của bốn người kia và thứ cho thấy người còn lại nói sai.',
  ans: { opts: 'people', ok: ['loc'] },
  need: [['bienbanbac'], ['thocuu'], ['hangngo'], ['khachao'], ['gapman']], extra: ['dung3', 'phuong3', 'suu3', 'thoa4', 'loc1', 'loc5'],
  miss: ['Còn anh Dũng. Ai thấy anh lúc ấy?', 'Còn bà Phượng. Ai thấy bà lúc ấy?', 'Còn chú Sửu. Ai thấy chú lúc ấy?', 'Còn cô Thoa. Ai thấy cô lúc ấy?', 'Cần có người đã tới tìm người còn lại mà không gặp.'],
  wrongAns: 'Lúc ấy người này có người ngoài nhìn thấy ở chỗ khác. Hãy xem lại Bảng giờ.',
  g: ['s10'], done: 'Bốn người có người ngoài làm chứng. Chỉ có ông Lộc là không ở nơi ông khai.' },
];

const board = { t0: '21:00', t1: '22:10', a: '21:24', b: '21:47', needs: 'q7', ch: 4, lock: 'Hãy trả lời xong các câu hỏi của chương 3 đã.',
  t: 'Thầy Nhã qua cổng lúc 21 giờ 12, về pha chè, rồi lên trực nước lúc gần 21 giờ 30. Thầy rơi lúc 21 giờ 44. Người thứ hai phải có mặt trên ấy trong khoảng đó, cộng thêm lúc đi lên và đi xuống. Hãy xét từng người: lúc ấy họ ở đâu, và ai làm chứng cho họ?',
  legend: { s: 'khoảng giờ người đó khai', w: 'khoảng giờ cần xem' } };

const alibis = [
{ who: 'dung', ok: true, claim: 'Chạy xe ôm cả tối.', seg: [['21:00', '22:10']], claim2: ['dung3', 'đánh bạc ở phố Ga từ 19 giờ 30.'], first: 'Anh Dũng chưa nói thật về tối qua. Phải làm cho anh khai lại đã.',
  need: [['dung3'], ['bienbanbac']], extra: ['dung1', 'duongdi'], miss: ['Cần lời khai thật của anh.', 'Cần giấy tờ chứng minh lời ấy.'],
  wrong: 'Lúc 21 giờ 40 công an phường Ga đang ghi tên anh. Phố Ga cách đây 10 phút đi bộ.', done: 'Anh Dũng ngồi ở phố Ga từ 19 giờ 30. Lúc thầy Nhã rơi, anh đang đứng trước mặt công an.' },
{ who: 'phuong', ok: true, claim: 'Ngồi trong tiệm tính sổ.', seg: [['21:00', '21:50']], claim2: ['phuong3', 'đứng soi đèn cho thợ đục tường.'], first: 'Bà Phượng còn giấu chuyện tiếng đục. Phải làm cho bà khai lại đã.',
  need: [['phuong3'], ['thocuu']], extra: ['hoctuong', 'phuong1'], miss: ['Cần lời khai thật của bà.', 'Cần người có mặt cùng bà lúc ấy.'],
  wrong: 'Bà đã khai lại rồi. Hãy tìm người có mặt cùng bà lúc ấy, trước khi bảo bà nói dối.', done: 'Bà Phượng đứng cạnh người thợ suốt từ 20 giờ 30 tới 21 giờ 50.' },
{ who: 'suu', ok: true, claim: 'Ngồi ở cổng cả tối.', seg: [['21:00', '22:10']], claim2: ['suu3', 'bỏ cổng từ 21 giờ 18 tới 21 giờ 55, ra phòng đọc lấy tiền thuê.'], first: 'Chú Sửu chưa nói thật về việc gác cổng. Phải làm cho chú khai lại đã.',
  need: [['suu3'], ['hangngo']], extra: ['phongbi', 'suu1', 'duongdi'], miss: ['Cần lời khai thật của chú.', 'Cần người nhìn thấy chú lúc ấy.'],
  wrong: 'Chú đã khai lại rồi. Hãy tìm người gặp chú trên đường, trước khi bảo chú nói dối.', done: 'Lúc 21 giờ 42 chú Sửu mới rời hàng ngô, cách khu nhà 11 phút đi bộ.' },
{ who: 'thoa', ok: true, claim: 'Ở nhà may áo, không nghe thấy gì.', seg: [['21:00', '22:10']], claim2: ['thoa4', 'ở nhà ghim áo cho khách, có nghe tiếng khóa và tiếng chân ở cầu thang Tây.'], first: 'Cô Thoa nói không nghe gì. Phải làm cho cô khai lại đã.',
  need: [['thoa4'], ['khachao']], extra: ['thoa1', 'banthan'], miss: ['Cần lời khai thật của cô.', 'Cần người có mặt cùng cô lúc ấy.'],
  wrong: 'Bà khách đứng cho cô ghim áo từ 20 giờ 50 tới 21 giờ 55, cô không rời tay.', done: 'Cô Thoa ghim áo cho bà Nhàn suốt từ 20 giờ 50 tới 21 giờ 55. Cả hai cùng nghe tiếng chân xuống cầu thang.' },
{ who: 'loc', ok: false, claim: 'Ở phòng 208 nghe đài tới lúc nghe ồn ào.', seg: [['21:00', '21:50']],
  need: [['gapman'], ['chiatay', 'gangtay', 'sochia']], extra: ['loc1', 'loc3', 'loc5', 'cuataysoi', 'xoxi'], miss: ['Cần người đã tới phòng ông lúc ấy.', 'Cần vật cho thấy ông đã tới cửa Tây.'],
  wrong: 'Lời khai này chưa có ai làm chứng. Khoan tin đã.', done: 'Lúc 21 giờ 35 phòng 208 có đèn, có tiếng đài, mà không ai mở cửa. Và ông đã dùng cái khóa cửa Tây.' },
];

const accuse = { ch: 4, needs: ['q8', 'q9', 'q10', 'q11', 'biennhan', 'giaytrang', 'trangcuoi', 'goiqua', 'chenbe', 'suu4', 'xoxi', 'gangtay', 'alibi'],
  // all questions are answered, but the showdown will put this on the table: chị Khuê says where it is
  locks: [['biennhan', '“Khoan đã,” chị Khuê nói. “Người ta sẽ bảo thầy tự giữ lá thư. Xem lại quyển lịch ở phòng 401, chỗ có mẩu giấy kẹp.”'],
    ['giaytrang', '“Khoan đã,” chị Khuê nói. “Mình chưa đếm giấy. Ra phòng đọc cũ, xem trên mặt bàn còn mấy tờ.”'],
    ['trangcuoi', '“Khoan đã,” chị Khuê nói. “Đêm cuối thầy chép những gì, mình chưa đọc. Mở ngăn kéo ở phòng đọc cũ đi.”'],
    ['goiqua', '“Khoan đã,” chị Khuê nói. “Trên bàn viết của thầy còn một mẩu giấy dưới cái chặn giấy. Đọc nó đi.”'],
    ['chenbe', '“Khoan đã,” chị Khuê nói. “Bộ chén vẫn thiếu một cái. Lên sân thượng, xem cho hết quanh bể nước.”'],
    ['suu4', '“Khoan đã,” chị Khuê nói. “Chú Sửu là người cuối cùng nói chuyện với thầy ở cổng. Hỏi chú xem thầy đã nói gì.”'],
    ['xoxi', '“Khoan đã,” chị Khuê nói. “Phòng 208 còn một món để ngoài hành lang. Mình chưa xem.”'],
    ['gangtay', '“Khoan đã,” chị Khuê nói. “Đồ để ngoài hành lang thì ai chạm vào cũng được. Tìm món nào nằm hẳn trong phòng 208.”'],
    ['alibi', '“Khoan đã,” chị Khuê nói. “Thế nào cũng có người hỏi: sao không nghi bốn người kia? Mở Bảng giờ, xét cho đủ năm người đã.”']],
  lock: 'Còn câu hỏi của chương 4 chưa trả lời. Phải biết đủ cả người, cách làm và lý do.',
  t: 'Chị Khuê đặt lên bàn một tờ giấy trắng. “Đồng chí viết đi. Ai, bằng cách nào, lá thư ở đâu ra, và vì sao. Thiếu một câu thì tôi chưa gọi người.”',
  fields: [
    { id: 'who', l: 'Ai là người thứ hai trên sân thượng?', short: 'người ra tay', type: 'people', more: [['nguoila', 'Một người ngoài khu nhà'], ['khongai', 'Không có ai, thầy tự tử']], ok: 'loc' },
    { id: 'cach', l: 'Chuyện xảy ra thế nào?', short: 'cách ra tay', opts: [['tu', 'Thầy tự nhảy xuống'], ['truot', 'Thầy trượt chân'], ['tron', 'Thầy bị đẩy, rồi người kia nấp lại trên sân thượng'], ['day', 'Thầy bị đẩy, rồi người kia ra bằng cửa Tây và khóa lại']], ok: 'day' },
    { id: 'thu', l: 'Lá thư ở đâu ra?', short: 'nguồn gốc lá thư', opts: [['tuviet', 'Thầy tự viết ở nhà'], ['ep', 'Thầy bị ép viết đêm đó'], ['gia', 'Người khác giả chữ thầy'], ['chep', 'Là một tờ thầy chép thuê từ cuốn truyện']], ok: 'chep' },
    { id: 'lydo', l: 'Vì sao thầy phải chết?', short: 'lý do', opts: [['vang', 'Để đào tường sang tiệm vàng'], ['trom', 'Để lấy tiền trong rương'], ['thu', 'Vì thù riêng'], ['tien', 'Để có một người chết nhận thay chỗ tiền đã mất']], ok: 'tien' } ],
  order: ['cach', 'thu', 'lydo', 'who'],
  cards: {
    nguoi: { l: 'Bằng chứng về người ra tay', short: 'bằng chứng về người ra tay', ok: ['chiatay', 'gangtay', 'sochia', 's9', 'noisan', 's8', 's11', 'cuonphieu'], no: '“{c}” chưa cho biết ai đã ở trên sân thượng.',
      nos: { gapman: 'Lời em Mận cho biết phòng không có người mở cửa. Còn cần vật cho biết người ấy đã đi đâu.', s10: 'Bốn người có chứng thì còn lại một người. Nhưng cần một vật nối thẳng người ấy với việc này.', lathu: 'Lá thư là chữ của thầy. Nó chưa cho biết ai đem lên.', xoxi: 'Tro giấy nói về hai gói trong rương, chưa nói về sân thượng.' } },
    lydo: { l: 'Bằng chứng về lý do', short: 'bằng chứng về lý do', ok: ['soho', 's7', 'phuong4', 'xoxi'], no: '“{c}” chưa cho biết vì sao có người cần thầy Nhã chết.',
      nos: { soquy: 'Sổ quỹ ghi đủ tiền. Phải có thứ cho biết tiền thật đã đi đâu.', maubao: 'Mẩu báo cho biết gói tiền là giả, chưa cho biết ai làm mất tiền thật.', chongbao: 'Chồng báo cho biết gói giả từ đâu ra, chưa cho biết tiền thật đi đâu.', s4: 'Gói giả thì đã rõ. Còn tiền thật ở đâu?' } } } };

module.exports = { scenes, chapters, questions, board, alibis, accuse };
