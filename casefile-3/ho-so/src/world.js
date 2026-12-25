// SPOILERS. Places, chapters, questions, alibi board, accusation. Replies to wrong accusations and hints are in goiy.js.
const M = require('./model').M;

const scenes = [
{ id: 'phongong', n: 'Phòng ông Thạnh', ch: 1, x: 84, y: 40, lab: 't',
  intro: 'Anh Tín căng dây quanh giữa sân, chỉ chừa một lối ván sát vách tường. Bạn và chị Hạ đi trên ván, rồi leo thang lên hiên nhà sau. Căn phòng thấp, vách gỗ tối màu. Ông Thạnh đã được đưa đi. Cái ghế ông ngồi vẫn quay vào vách.',
  spots: [
    { x: 12, y: 56, l: 'Bàn viết trong góc', t: 'Cái bàn nằm khuất sau tủ áo. Đứng ở cửa thì không thấy.', g: ['khamnghiem', 'banviet', 'trangcuoi'] },
    { x: 38, y: 70, l: 'Sàn phòng', t: 'Chị Hạ ngồi xổm xuống, nghiêng đầu nhìn sát mặt sàn.', g: ['sankho'] },
    { x: 74, y: 70, l: 'Cái rương', t: 'Cái rương nằm ở cuối chân giường, đè lên một cái nắp gỗ.', g: ['napthang'] },
    { x: 70, y: 30, l: 'Cửa sổ', t: 'Cửa sổ nhìn ra sân. Đứng đây thấy rõ hiên nhà trước.', g: ['xodot'], more: [{ l: 'Xem chỗ sàn quanh cái xô', needs: 'ch3', g: ['vetban'], t: 'Chỗ này sáng nay còn ướt nên không ai để ý.' }] },
    { x: 49, y: 30, l: 'Cửa ra hiên', t: 'Cửa hai cánh, chỉ khép, không khóa. Khóa cửa vẫn treo trên đinh.', g: ['canhhoa'] },
    { x: 21, y: 30, l: 'Tủ áo', t: 'Trong tủ có mấy bộ đồ và một cái áo khoác dày. Áo quần xếp thẳng thớm, không ai lục.', g: ['dienthoai'] },
    { x: 33, y: 86, l: 'Sọt giấy', t: 'Trong sọt có mấy tờ lịch cũ và một cái phong bì.', g: ['phongbi'] } ] },

{ id: 'giangiua', n: 'Gian giữa', ch: 1, x: 20, y: 38, lab: 't',
  intro: 'Gian giữa rộng nhất nhà trước. Muốn từ phòng 1, phòng 2 hay cầu thang ra hiên thì đều phải đi ngang qua đây. Cả nhà ngồi rải rác, không ai nói với ai.',
  spots: [
    { x: 57, y: 43, l: 'Bàn dài và cái radio', t: 'Cái radio còn đứng giữa bàn, chung quanh là sáu cái ly.', g: ['bantin'] },
    { x: 27, y: 84, l: 'Cầu thang', t: 'Cầu thang gỗ chạy xuống tầng trệt.', g: ['vachphan', 'vetbun'] },
    { x: 45, y: 27, l: 'Gầm bàn thờ', t: 'Có người nhét vội mấy món đồ vào tận trong cùng.', g: ['nhangden'] },
    { x: 38, y: 10, l: 'Tấm bằng khen', t: 'Tấm bằng treo cao, ngay chỗ khách bước lên là thấy.', g: ['bangkhen'] },
    { x: 81, y: 22, l: 'Tờ giấy dán trên vách', t: 'Tờ giấy dán sát cái lỗ kéo đồ.', g: ['viecchieu'] },
    { x: 92, y: 62, l: 'Hai cái chiếu', t: 'Hai cái chiếu cuốn tròn, dựng ở chân cột. Đêm qua chú Đấu và bà Hường trải chiếu ở đây.', needs: 'ch3', g: ['daygiau'] },
    { x: 56, y: 24, l: 'Ngăn kéo tủ thờ', t: 'Chị Ngân tự mở ngăn kéo cho bạn xem sổ sách.', needs: 'ch3', g: ['sochi'] },
    { x: 40, y: 46, l: 'Phong bì của công an thị xã', t: 'Anh Tín vừa đem về, đặt giữa bàn.', needs: 'ch4', g: ['lylich'] } ] },

{ id: 'hien', n: 'Hiên nhà trước', ch: 1, x: 51, y: 38, lab: 't',
  intro: 'Cái hiên hẹp, sàn gỗ. Bên kia là hiên nhà sau, giống hệt, gần tới mức nghe được tiếng nói chuyện. Lúc bạn mới tới, dưới sân còn nước ngang mắt cá. Hoa giấy rụng phủ lên mọi vật dưới đó: chum, ghế đá, bục gỗ.',
  spots: [
    { x: 34, y: 75, l: 'Khoảng trống giữa hai hiên', t: 'Anh Tín cầm một đầu thước dây ở hiên bên kia.', g: ['haihien'] },
    { x: 51, y: 86, l: 'Cửa lan can', t: 'Giữa lan can có một cánh cửa nhỏ. Ngày xưa người ta mở ra để kéo đồ từ dưới ghe lên.', g: ['chotcua'] },
    { x: 57, y: 26, l: 'Dây treo đèn', t: 'Sợi dây kẽm chạy ngang phía trên khoảng trống.', g: ['daydenlong'] },
    { x: 38, y: 32, l: 'Mái nhà', t: 'Mái ngói cũ phủ rêu, nối với đầu tường hai bên sân.', g: ['maingoi'] },
    { x: 63, y: 57, l: 'Đứng nhìn sang phòng ông Thạnh', t: 'Chị Hạ muốn biết từ hiên bên này thấy được những gì trong phòng bên kia.', needs: ['ch4', 'ngan5'], g: ['dungnhin'] } ] },

{ id: 'san', n: 'Sân', ch: 2, needs: 'ch2', shut: 'Giữa sân còn căng dây. Đợi nước rút hết, anh Tín chụp ảnh xong mới cho vào.', x: 63, y: 70, lab: 'b',
  intro: '8 giờ 30, sân đã rút hết nước. Anh Tín chụp ảnh từng chỗ xong mới gỡ dây cho mọi người vào. Mùi bùn hăng lên trong nắng.',
  spots: [
    { x: 52, y: 88, l: 'Cái bục gỗ', t: 'Cái bục nằm giữa sân, kéo dài từ chân hiên này gần tới chân hiên kia.', g: ['bucgo'] },
    { x: 32, y: 79, l: 'Hoa giấy trên mặt bục', t: 'Chị Hạ không cho ai đặt chân lên. Chị cúi xuống nhìn ngang mặt gỗ.', g: ['hoagiam'] },
    { x: 13, y: 92, l: 'Góc bục', t: 'Ở mỗi góc có một vòng sắt chôn dưới nền.', g: ['daybuc'] },
    { x: 79, y: 80, l: 'Mép phải của bục', t: 'Có một góc vải đỏ lòi ra dưới mép gỗ.', g: ['denlong'] },
    { x: 68, y: 92, l: 'Gầm bục', t: 'Chị Hạ áp má xuống nền gạch, rọi đèn pin vào khe hở. Có ánh kim loại.', needs: 'denlong', g: ['concadong'] },
    { x: 10, y: 50, l: 'Chậu nước của anh Tín', t: 'Chị Hạ xin chú Đấu một khúc gỗ dư, cùng loại với gỗ đóng bục.', needs: 'bucgo', g: ['khucgo'] },
    { x: 90, y: 48, l: 'Anh Tín xắn tay áo', t: '“Để em làm thử cho. Chị coi đồng hồ nghe.”', needs: ['ch3', 'thungden'], g: ['lamthu'] } ] },

{ id: 'tangtret', n: 'Tầng trệt nhà trước', ch: 2, needs: 'ch2', shut: 'Tầng trệt còn ngập bùn, chưa đi được.', x: 24, y: 72, lab: 'b',
  intro: 'Bùn phủ từ nền lên tới quá đầu người. Phía ngoài là cửa ra phố, ngay đó có cái lỗ kéo đồ trên trần. Phía trong là cửa ra sân. Cầu thang đứng ở giữa, nên từ chỗ kéo đồ không nhìn thấy sân.',
  spots: [
    { x: 22, y: 74, l: 'Chiếc ghe cũ', t: 'Chiếc ghe nằm trên kệ gỗ. Kệ cũng ngập, bùn bám lên tới mạn ghe.', g: ['gheco'] },
    { x: 35, y: 28, l: 'Bức tường', t: 'Trên tường có mấy vạch sơn cũ, mỗi vạch ghi một năm.', g: ['vachlut'] },
    { x: 74, y: 50, l: 'Cái thang và mấy tấm ván', t: 'Anh Tín đem hết những món dài trong nhà ra một chỗ.', g: ['thang'] } ] },

{ id: 'phonghuy', n: 'Phòng 4, anh Huy', ch: 2, needs: 'ch2', shut: 'Anh Huy đứng chắn trước cửa. “Phòng tôi có gì đâu mà xem.”', x: 39, y: 50, lab: 'r', sub: 'giangiua',
  intro: 'Phòng bừa bộn. Một cánh cửa mở ra gian giữa, một cánh mở thẳng ra hiên. Anh Huy đứng khoanh tay ở góc phòng, nhìn theo từng bước của bạn.',
  spots: [
    { x: 36, y: 78, l: 'Gầm giường', t: 'Mùi bùn bốc ra từ dưới gầm.', g: ['aouot'] },
    { x: 92, y: 40, l: 'Sau tủ áo', t: 'Có giấy khám phòng, anh Tín đẩy cái tủ ra. Phía sau có một cái cặp da còn nhỏ nước.', needs: 'ch3', g: ['capda'] } ] },

{ id: 'phongdinh', n: 'Phòng 2, ông Định', ch: 3, needs: 'ch3', shut: 'Ông Định giữ cửa, lịch sự mà cương quyết. “Phòng tôi toàn tài liệu riêng. Chừng nào có giấy khám thì tôi mở.”', x: 9, y: 34, lab: 'b', sub: 'giangiua',
  intro: 'Giấy tờ, băng ghi âm, sách cũ chất khắp phòng. Cửa sổ có song, nhìn ra phố. Phòng này chỉ có một cửa, mở ra gian giữa.',
  spots: [
    { x: 58, y: 46, l: 'Máy ảnh', t: 'Có điện lại rồi. Ông Định cắm máy, mở từng tấm cho bạn xem.', g: ['anh1420', 'anh1708', 'anhkeodo', 'anh2346'] },
    { x: 28, y: 89, l: 'Chậu rửa mặt', t: 'Cái chậu nằm sát chân bàn. Trong chậu không có nước.', g: ['trochau'] },
    { x: 82, y: 64, l: 'Cái giường', t: 'Tấm nệm hơi cộm lên ở một góc.', needs: 'trochau', g: ['sohang'] },
    { x: 8, y: 52, l: 'Chồng báo cũ', t: 'Ông Định giữ mọi bài mình từng viết, xếp theo năm.', needs: 'ch4', g: ['baocu'] } ] },

{ id: 'kho', n: 'Phòng kho', ch: 3, needs: 'ch3', shut: 'Đồ mới kéo lên chất kín lối vào. Chị Ngân đang dọn cho có chỗ đi.', x: 30, y: 24, lab: 't', sub: 'giangiua',
  intro: 'Đồ đạc kéo từ tầng trệt lên chất kín phòng. Chiều hôm qua cửa phòng để mở cho mọi người ra vào.',
  spots: [
    { x: 49, y: 68, l: 'Thùng đèn lồng', t: 'Bạn nhấc từng cái đèn ra khỏi thùng.', g: ['thungden'] },
    { x: 22, y: 45, l: 'Mấy chồng đồ sứ', t: 'Bạn lật thử đáy một cái tô.', g: ['tusu'] },
    { x: 80, y: 80, l: 'Rương của bà Hường', t: 'Bà Hường mở khóa, lấy ra một tấm ảnh bọc trong khăn tay.', needs: ['ch4', 'huong6'], g: ['anhxom'] } ] },

{ id: 'phongquyen', n: 'Phòng 3, cô Quyên', ch: 4, needs: 'ch4', shut: 'Chưa có lý do gì để khám phòng này.', x: 40, y: 26, lab: 'r', sub: 'giangiua',
  intro: 'Căn phòng gọn gàng. Một cánh cửa mở ra gian giữa, một cánh cửa kính mở thẳng ra hiên. “Anh chị cứ xem,” cô Quyên nói. “Tôi chỉ xin đừng làm nhăn bản vẽ.”',
  spots: [
    { x: 20, y: 56, l: 'Bàn vẽ', t: 'Bút chì xếp theo độ dài. Cuốn sổ đo đặt ngay ngắn ở góc bàn.', g: ['sodo'] },
    { x: 70, y: 42, l: 'Ống đựng bản vẽ', t: 'Cái ống treo trên móc sau cửa.', g: ['onggiay'] },
    { x: 43, y: 33, l: 'Cửa kính', t: 'Nắng chiều chiếu thẳng vào. Chị Hạ áp tờ bản vẽ lên mặt kính.', g: ['vettay'] } ] },
];

const chapters = [
  { n: 1, t: 'Căn phòng khô', g: ['baocao', 'banve'] },
  { n: 2, t: 'Dưới sân', g: [] },
  { n: 3, t: 'Ba lời nói dối', g: [] },
  { n: 4, t: 'Người chèo ghe', g: [] },
];

const questions = [
{ id: 'q1', ch: 1, needs: 'trangcuoi', n: 'Lần cuối cùng chắc chắn ông Thạnh còn sống là lúc mấy giờ?', p: 'Tìm lúc muộn nhất mà ông còn làm một việc, và có người khác nghe hay thấy việc đó.',
  ans: { opts: [['21', '21 giờ, lúc chị Ngân vẫy tay với ông'], ['2154', '21 giờ 54, lúc ông nói điện thoại xong'], ['22', '22 giờ, lúc ông gõ chuông'], ['2305', '23 giờ 05, lúc phòng ông còn sáng đèn']], ok: ['22'] },
  need: [['trangcuoi'], ['bantin', 'huong1', 'ngan1']], extra: ['dienthoai', 'khamnghiem'],
  miss: ['Cần xem chính ông Thạnh ghi lại điều gì.', 'Giấy thì ai viết cũng được. Cần thêm lời của người đã nghe tận tai.'],
  wrongs: { 21: 'Lúc 21 giờ ông còn sống, đúng. Nhưng sau đó vẫn còn dấu vết khác của ông.', 2154: 'Sau cuộc gọi đó, ông Thạnh còn làm thêm một việc nữa.', 2305: 'Đèn dầu tự cháy được, không cần ai ngồi cạnh. Lúc đó chị Ngân kêu mà không ai thưa.' },
  g: ['s1'], done: 'Ông Thạnh chết sau 22 giờ 05 và trước 23 giờ.' },

{ id: 'q2', ch: 1, after: 'q1', needs: ['sankho', 'napthang'], n: 'Người vào phòng ông Thạnh trong đêm đã vào bằng cách nào?', p: 'Đêm đó dưới đất ngập sâu hơn hai mét. Hãy xem người đó để lại dấu gì, và không để lại dấu gì.',
  ans: { opts: [['boi', 'Bơi qua sân rồi leo lên hiên, người còn ướt'], ['thang', 'Đi cầu thang nhà sau, đẩy nắp mà lên'], ['tron', 'Trốn sẵn trong phòng từ trước khi nước lên'], ['kho', 'Vào bằng cửa hiên, người khô ráo']], ok: ['kho'] },
  need: [['sankho'], ['napthang']], extra: ['canhhoa', 'chotcua', 'maingoi', 'xodot'],
  miss: ['Cần một vật chứng cho biết người đó ướt hay khô.', 'Phòng này có hai lối vào. Cần loại được một lối.'],
  wrongs: { boi: 'Nước lụt đêm qua đầy bùn đỏ. Người ướt bước vào thì phải để lại dấu.', thang: 'Muốn lên bằng lối đó thì phải đẩy được cái nắp.', tron: 'Lúc 22 giờ cả sáu người ngồi nghe radio bên nhà trước. Không có ai ở sẵn trong phòng ông.' },
  g: ['s2'], done: 'Người đó vào bằng cửa hiên, và người đó khô. Nhưng giữa hai cái hiên là một cái sân đầy nước.', open: 2, openNeeds: ['q1'] },

{ id: 'q3', ch: 2, needs: 'bucgo', n: 'Đêm qua, lúc nước cao nhất, cái bục gỗ ở đâu?', p: 'So cái bục với những món khác trong sân. Rồi xem có gì nằm dưới gầm.',
  ans: { opts: [['day', 'Nằm yên dưới đáy nước, vì bục nặng và đã buộc xuống nền'], ['noi', 'Nổi trên mặt nước'], ['khieng', 'Được khiêng đi chỗ khác, gần sáng mới khiêng về']], ok: ['noi'] },
  need: [['bucgo', 'hoagiam'], ['concadong', 'denlong']], extra: ['khucgo', 'daybuc', 'dau2', 'ngan3', 'huong3', 'vachphan'],
  miss: ['Cần một dấu vết cho biết mặt bục có bị ngập hay không.', 'Cần một vật cho thấy đêm qua gầm bục từng trống.'],
  wrongs: { day: 'Hễ chìm dưới nước lụt là phải dính bùn. Hãy nhìn lại mặt bục.', khieng: 'Sáu người mới nhấc nổi một bên bục. Mà 5 giờ sáng chị Ngân là người đầu tiên bước xuống sân.' },
  g: ['s3'], done: 'Đêm qua cái bục nổi trên mặt nước. Nước lên tới đâu, bục lên tới đó.' },

{ id: 'q4', ch: 2, after: 'q3', needs: ['gheco', 'thang'], n: 'Hung thủ qua sân bằng cách nào mà không ướt?', p: 'Lấy độ cao của sàn hiên trừ đi độ sâu của nước lúc 22 giờ. Rồi so chiều dài của từng món trong nhà với khoảng trống giữa hai hiên.',
  ans: { opts: [['ghe', 'Chèo chiếc ghe cũ'], ['thang', 'Bắc cái thang hoặc tấm ván'], ['mai', 'Đi trên mái ngói và đầu tường'], ['day', 'Đu theo sợi dây treo đèn'], ['buc', 'Đi bộ trên cái bục đang nổi']], ok: ['buc'] },
  need: [['haihien'], ['vachphan'], ['hoagiam', 'chotcua']], extra: ['s3', 'bucgo', 'khucgo', 'canhhoa', 'concadong', 'denlong', 'gheco', 'thang', 'maingoi', 'daydenlong', 'daybuc'],
  miss: ['Cần biết hai cái hiên cách nhau bao xa.', 'Cần biết lúc đó nước cao tới đâu.', 'Cần một dấu vết cho thấy có người thật sự đã đi qua.'],
  wrongs: { ghe: 'Hãy xem lại đáy ghe, rồi đo cửa ra sân.', thang: 'Anh Tín đã gác thử cả thang lẫn ván.', mai: 'Anh Tín đã xem từng viên ngói và cả lớp rêu trên đầu tường.', day: 'Sợi dây đó chỉ đủ sức treo mấy cái đèn.' },
  g: ['s4'], done: 'Hung thủ mở cửa lan can, bước xuống cái bục đang nổi, đi bốn mét, rồi bước lên hiên nhà sau.', open: 3 },

{ id: 'q5', ch: 3, needs: 'capda', n: 'Đêm qua anh Huy lội xuống tầng trệt để làm gì?', p: 'Anh Huy đã kể chuyện này nhiều lần, mỗi lần một khác. Hãy tìm lần kể có vật chứng đi kèm.',
  ans: { opts: [['xem', 'Xem đồ đạc có trôi không'], ['cap', 'Tìm cái cặp da anh giấu ở đó'], ['qua', 'Tìm đường sang phòng ông Thạnh'], ['giau', 'Giấu vật đã dùng để đánh ông Thạnh']], ok: ['cap'] },
  need: [['capda'], ['huy3', 'huong4']], extra: ['aouot', 'vetbun', 'huong2', 'sankho'],
  miss: ['Cần một vật còn ướt mà anh đem từ dưới nước lên.', 'Cần lời khai cho biết anh ở dưới đó bao lâu.'],
  wrongs: { xem: 'Xem đồ đạc thì đâu cần giấu ai. Hãy tìm xem anh đã đem món gì lên.', qua: 'Người anh đầy bùn. Hãy nhớ lại sàn phòng ông Thạnh.', giau: 'Vật đánh ông Thạnh nằm ở chỗ khác, không phải trong tầng trệt.' },
  g: ['s5'], done: 'Anh Huy ở dưới nước từ 22 giờ 08 tới 22 giờ 50 để tìm cái cặp da. Bí mật của anh là tờ giấy nhận cọc giả.' },

{ id: 'q6', ch: 3, needs: 'sohang', n: 'Vì sao cuốn sổ hàng của ông Thạnh lại ở trong phòng ông Định?', p: 'Cuốn sổ mất khỏi bàn ông Thạnh trong đêm. Hãy xem ai có thể cầm được cuốn sổ, và lúc nào túi của ông Định để hở.',
  ans: { opts: [['lay', 'Ông Định lén sang lấy lúc nửa đêm'], ['cho', 'Ông Thạnh đưa cho ông Định hồi chiều'], ['bo', 'Có người khác lén bỏ vào túi của ông Định']], ok: ['bo'] },
  need: [['dinh3'], ['huong4'], ['anh2346']], extra: ['trochau', 'anh1420', 'banviet'],
  miss: ['Cần nghe chính ông Định nói thật về cuốn sổ.', 'Cần người chứng kiến cho biết ông Định có ra hiên đêm đó hay không.', 'Cần một vật chứng cho thấy lúc nào người khác chạm được vào túi của ông.'],
  wrongs: { lay: 'Phòng ông Định chỉ có một cửa, mở ra gian giữa. Hãy tìm xem đêm đó ở gian giữa có ai.', cho: 'Nếu được cho đàng hoàng thì ông Định đâu cần giấu dưới nệm.' },
  g: ['s6'], done: 'Có người lén bỏ cuốn sổ hàng vào túi máy ảnh của ông Định, trong lúc mọi người đứng xem bản vẽ.' },

{ id: 'q7', ch: 3, needs: 'thungden', n: 'Bốn sợi dây buộc bục bị đổi vào lúc nào?', p: 'Tìm lúc muộn nhất mà dây ngắn còn ở chỗ cũ. Rồi tìm lúc sớm nhất mà không ai gỡ dây được nữa.',
  ans: { opts: [['truoc', 'Trước 17 giờ 08'], ['chieu', 'Từ 17 giờ 08 tới 18 giờ'], ['toi', 'Từ 18 giờ tới 22 giờ, khi trời đã tối'], ['khuya', 'Sau nửa đêm, lúc nước rút']], ok: ['chieu'] },
  need: [['anh1708'], ['thungden'], ['khucgo', 'vachphan', 'lamthu']], extra: ['daybuc', 'daygiau', 'dau2', 'dau3', 'dau4', 'anhkeodo', 'ngan6'],
  miss: ['Cần một vật chứng cho biết lúc nào dây ngắn còn ở chỗ cũ.', 'Cần xem lại chính bốn sợi dây ngắn.', 'Cần biết khi nước lên thì dây ra sao, hoặc việc đổi dây mất bao lâu.'],
  wrongs: { truoc: 'Trong máy ảnh của ông Định có một tấm chụp cái bục. Hãy xem giờ của tấm đó.', toi: 'Khi nước đã sâu, dây ngắn bị kéo căng cứng, lại nằm dưới nước. Hãy xem lại hai đầu của mấy sợi dây ngắn.', khuya: 'Nếu tới lúc đó dây ngắn vẫn còn thì cả đêm cái bục nằm dưới đáy.' },
  g: ['s7'], done: 'Dây bị đổi trong khoảng 17 giờ 08 tới 18 giờ. Người đó biết trước là nước sẽ lên, và đã chuẩn bị sẵn đường qua.', open: 4, openNeeds: ['q5', 'q6'] },

{ id: 'q8', ch: 4, needs: ['ngan5'], n: 'Trong phòng ông Thạnh trên bản vẽ, món đồ nào nằm ở chỗ mà người vẽ không thể biết?', p: 'Bản vẽ xong lúc 23 giờ 40. Hãy tìm món đồ mới đổi chỗ trong ngày hôm đó, mà từ nhà trước không ai nhìn thấy.',
  ans: { opts: [['giuong', 'Cái giường'], ['tu', 'Cái tủ áo'], ['ke', 'Kệ sách'], ['ruong', 'Cái rương'], ['ban', 'Cái bàn viết']], ok: ['ban', 'ruong'] },
  need: [['banve', 'anh2346'], ['ngan5', 'vetban', 'anh1420', 'sodo', 'huong2', 'huong5'], ['dungnhin']], extra: ['xodot', 'banviet', 'vettay', 'napthang'],
  miss: ['Cần đặt chính bản vẽ lên bàn.', 'Cần cho thấy món đó trước đây nằm ở chỗ khác.', 'Cần biết chắc là đứng bên nhà trước thì không thấy được món đó.'],
  wrongs: { giuong: 'Cái giường nằm ở chỗ đó từ trước tới giờ.', tu: 'Cái tủ áo nằm ở chỗ đó từ trước tới giờ.', ke: 'Kệ sách nằm ở chỗ đó từ trước tới giờ.' },
  g: ['s8'], done: 'Cái bàn viết mới bị kéo vào góc trong đêm. Cái rương cũng mới nằm lên nắp cầu thang hồi chiều. Bản vẽ có cả hai ở đúng chỗ mới. Người vẽ đã đứng trong phòng ông Thạnh, sau khi ông kéo bàn.' },

{ id: 'q9', ch: 4, needs: ['sohang', 'huong6'], n: 'Đêm lụt năm 1996, ai chèo ghe cứu năm người?', p: 'So cuốn sổ hàng với bài báo. Rồi hỏi người đã ngồi trên chiếc ghe đó.',
  ans: { opts: [['thanh', 'Ông Thạnh'], ['dau', 'Chú Đấu'], ['lanh', 'Ông Lành']], ok: ['lanh'] },
  need: [['sohang'], ['huong6'], ['dau5', 'gheco']], extra: ['baocu', 'tusu', 'bathu', 'trochau', 'dinh4', 'daybuc', 'dau3', 'bangkhen', 'anhxom', 'sochi'],
  miss: ['Cần biết đêm đó ông Thạnh dùng chiếc ghe để làm gì.', 'Cần lời của người từng ngồi trên ghe.', 'Cần thêm một người trong cuộc, hoặc dấu vết còn lại trên chính chiếc ghe.'],
  wrongs: { thanh: 'Cuốn sổ hàng cho biết từ 1 giờ sáng ông Thạnh bận chở món gì.', dau: 'Chú Đấu có chèo ghe đêm đó, nhưng trên ghe không phải là người.' },
  g: ['s9'], done: 'Ông Lành chèo ghe cứu người, rồi chết khi quay lại cứu người thứ sáu. Ông Thạnh nhận công, còn nói ông Lành ăn trộm.' },

{ id: 'q10', ch: 4, after: 'q9', needs: 'anhxom', n: 'Con gái ông Lành bây giờ là ai?', p: 'Trong tấm ảnh cũ, cô gái đeo một món đồ. Hãy tìm xem ai còn giữ món đó.',
  ans: { opts: [['ngan', 'Chị Ngân'], ['quyen', 'Cô Quyên'], ['vang', 'Một người không có mặt ở đây']], ok: ['quyen'] },
  need: [['anhxom'], ['onggiay'], ['lylich']], extra: ['daybuc', 'gheco', 'dau3', 'quyen2', 's9'],
  miss: ['Cần tấm ảnh có mặt cô gái.', 'Cần tìm lại món đồ cô gái đeo trên cổ.', 'Giống nhau chưa đủ. Cần giấy tờ.'],
  wrongs: { ngan: 'Chị Ngân là con ruột ông Thạnh, cả phố đều biết.', vang: 'Món đồ trong tấm ảnh đang nằm trong ngôi nhà này.' },
  g: ['s10'], done: 'Cô Quyên là con gái ông Lành.' },
];

const board = { t0: '21:30', t1: '00:00', a: '22:05', b: '23:00', needs: ['ch4', 'huong4'], ch: 4,
  lock: 'Muốn xét từng người thì phải có lời khai thật của người thức suốt đêm qua. Hãy tìm ra người đó trước.',
  t: 'Ông Thạnh chết sau 22 giờ 05 và trước 23 giờ. Qua phòng ông rồi trở về mất ít nhất 5 phút. Với từng người, hãy đưa ra bằng chứng cho lời khai, hoặc bằng chứng cho thấy lời khai không đúng.',
  legend: { s: 'khoảng giờ người đó khai', w: 'khoảng giờ ông Thạnh chết' } };

const alibis = [
{ who: 'ngan', ok: true, claim: 'Ở phòng 1, gọi điện cho chồng.', seg: [['22:06', '23:04']], need: [['ngan1'], ['huong4']], extra: ['dienthoai', 'huy3'],
  miss: ['Cần lời khai của chính chị.', 'Phòng 1 chỉ có cửa mở ra gian giữa. Cần người ngồi ở đó cho biết chị có đi ngang hay không.'],
  wrong: 'Máy của chị Ngân ghi rõ giờ gọi. Muốn ra hiên thì chị phải đi ngang gian giữa, và người ngồi ở đó chỉ thấy chị lúc 23 giờ 05.', done: 'Chị Ngân gọi điện tới 22 giờ 39. Trước 23 giờ 05 chị không đi ngang gian giữa lần nào.' },
{ who: 'huy', ok: true, first: 'huy3', claim: 'Ngủ trong phòng 4 suốt đêm.', claim2: ['huy3', 'Tìm cái cặp da ở tầng trệt, sau đó ngồi uống trà gừng ở gian giữa.'], seg: [['22:08', '23:02']], need: [['huy3'], ['huong4'], ['sankho']], extra: ['capda', 'aouot', 'vetbun', 's5'],
  miss: ['Cần lời khai thật của chính anh.', 'Cần người thấy anh xuống và thấy anh lên.', 'Phòng 4 và tầng trệt đều gần sân. Cần một vật chứng ở phòng ông Thạnh cho thấy người ướt chưa từng vào đó.'],
  wrong: 'Bà Hường thấy anh xuống nước, rồi thấy anh lên. Người anh ướt đầy bùn, còn phòng ông Thạnh thì khô.', done: 'Anh Huy ở dưới nước tới 22 giờ 50, rồi ngồi với bà Hường tới 23 giờ 02. Người đầy bùn như anh không thể vào phòng ông Thạnh mà không để lại dấu.' },
{ who: 'dau', ok: true, first: 'huong4', claim: 'Ngủ ở gian giữa.', claim2: ['huong4', 'Thức ở gian giữa, ngồi cúng với bà Hường.'], seg: [['22:05', '23:10']], need: [['huong4'], ['huy3']], extra: ['nhangden', 'dinh3', 'dau3'],
  miss: ['Cần lời khai của người ngồi cạnh chú.', 'Hai người ngồi chung thì có thể nói giúp nhau. Cần một người thứ ba nghe tiếng chú suốt thời gian đó.'],
  wrong: 'Có người ngồi ngay cạnh chú, lại có người khác nghe tiếng chú ho suốt gần một tiếng.', done: 'Chú Đấu ngồi cúng ở gian giữa. Anh Huy ở dưới nghe tiếng chú ho từ đầu tới cuối.' },
{ who: 'huong', ok: true, first: 'huong4', claim: 'Ngủ ở gian giữa.', claim2: ['huong4', 'Thức ở gian giữa, ngồi cúng với chú Đấu.'], seg: [['22:05', '23:10']], need: [['huong4'], ['huy3']], extra: ['nhangden', 'dinh3'],
  miss: ['Cần lời khai thật của bà.', 'Hai người ngồi chung thì có thể nói giúp nhau. Cần một người thứ ba nghe tiếng bà suốt thời gian đó.'],
  wrong: 'Lời bà khớp với hai cây nến, và khớp với lời của người ở dưới tầng trệt.', done: 'Bà Hường ngồi cúng ở gian giữa. Anh Huy ở dưới nghe tiếng bà khấn từ đầu tới cuối.' },
{ who: 'dinh', ok: true, claim: 'Ở phòng 2, chép băng ghi âm.', claim2: ['dinh3', 'Ở phòng 2, có ra gian giữa xin nước nóng lúc 22 giờ 40.'], seg: [['22:06', '23:40']], need: [['dinh3'], ['huong4']], extra: ['huy3', 'dinh1'],
  miss: ['Cần lời khai thật của ông.', 'Phòng 2 chỉ có cửa mở ra gian giữa. Cần người ngồi ở đó cho biết ông có ra hiên hay không.'],
  wrong: 'Ông Định chỉ ra khỏi phòng một lần để xin nước nóng, và có hai người thấy. Phòng ông không có cửa ra hiên.', done: 'Ông Định chỉ ra gian giữa năm phút, trước mặt hai người, rồi vào lại phòng.' },
{ who: 'quyen', ok: false, claim: 'Ngồi vẽ trong phòng 3, không ra ngoài.', seg: [['22:06', '23:40']], need: [['huong5'], ['banve', 'anh2346', 's8']], extra: ['quyen1', 'quyen3', 'ngan5', 'dungnhin', 'vettay', 'vetban', 'sodo'],
  miss: ['Cần lời của người đã tới trước cửa phòng 3 trong khoảng giờ đó.', 'Không ai thưa thì chưa chắc là phòng trống. Cần thêm một vật chứng cho thấy cô đã ở chỗ khác.'],
  wrong: 'Có người đã tới gõ cửa phòng 3 trong khoảng giờ đó. Cũng nên xem lại việc cô nói mình đã làm lúc ấy.', done: 'Lúc 22 giờ 15 trong phòng 3 không ai thưa. Còn bản vẽ thì có một món đồ mà người ngồi trong phòng 3 không thể biết.' },
];

const accuse = { ch: 4, needs: ['q8', 'q9', 'q10', 'alibi', 'quyen2', 'daybuc', 'concadong', 'bathu', 'sodo', 'vettay'],
  // everything above is answered, but the showdown will talk about this clue: chị Hạ says where it is
  locks: [['quyen2', '“Khoan đã,” chị Hạ nói. “Mình chưa hỏi kỹ từng người. Cô Quyên tới đây làm việc gì, mình phải nghe chính cô ấy nói.”'],
    ['daybuc', '“Khoan đã,” chị Hạ nói. “Thế nào người ta cũng cãi chuyện dây nhợ. Mình phải xem tận mắt sợi dây ở góc bục, dưới sân.”'],
    ['concadong', '“Khoan đã,” chị Hạ nói. “Trên bàn ông Thạnh mất một món nặng, mà mình chưa tìm ra. Xuống sân xem lại từng khe hở đi.”'],
    ['bathu', '“Khoan đã,” chị Hạ nói. “Có người gửi thư cho ông Thạnh, mà mình chưa đọc được chữ nào. Xem cái phong bì trong sọt giấy phòng ông, rồi hỏi chị Ngân.”'],
    ['sodo', '“Khoan đã,” chị Hạ nói. “Phòng 3 còn một chỗ mình chưa xem. Xem cái bàn vẽ đi.”'],
    ['vettay', '“Khoan đã,” chị Hạ nói. “Bản vẽ này vẽ bằng bút chì. Đem ra cửa kính phòng 3, chỗ có nắng, mà soi thử.”']],
  lock: 'Buộc tội thì phải nói được ai, bằng cách nào, lúc nào và vì sao. Hãy trả lời hết các câu hỏi và xét đủ sáu người trên bảng giờ.',
  t: '“Bạn nói trước đi,” chị Hạ nói. “Nói sao cho người ta không cãi lại được.”',
  fields: [
    { id: 'who', l: 'Ai đã giết ông Thạnh?', short: 'người ra tay', type: 'people', more: [['nguoila', 'Một người từ ngoài vào']], ok: 'quyen' },
    { id: 'cach', l: 'Người đó qua sân bằng cách nào?', short: 'cách qua sân', opts: [['boi', 'Bơi qua'], ['ghe', 'Chèo chiếc ghe cũ'], ['buc', 'Đi trên cái bục đang nổi'], ['thang', 'Bắc thang hoặc ván'], ['mai', 'Đi trên mái']], ok: 'buc' },
    { id: 'gio', l: 'Ông Thạnh chết lúc mấy giờ?', short: 'giờ chết', type: 'time', min: '21:00', max: '00:00', ok: ['22:05', '22:25'] },
    { id: 'vat', l: 'Bằng vật gì?', short: 'vật đã dùng', opts: [['chuong', 'Cái chuông đồng'], ['den', 'Cái đèn dầu'], ['ca', 'Con cá đồng chặn giấy'], ['go', 'Khúc gỗ dư']], ok: 'ca' } ],
  order: ['cach', 'vat', 'gio', 'who'],
  cards: {
    duong: { l: 'Bằng chứng chính người đó đã qua phòng ông Thạnh', short: 'bằng chứng người đó đã qua phòng ông Thạnh', ok: ['s8', 'banve', 'anh2346'],
      no: '“{c}” chưa cho biết riêng người nào đã đứng trong phòng ông Thạnh đêm đó.',
      nos: { hoagiam: 'Lối hoa cho biết có người đi qua, chưa cho biết là ai.', concadong: 'Con cá đồng cho biết cái bục đã nổi, chưa cho biết ai đã đi trên bục.', huong4: 'Lời bà Hường loại được nhiều người. Nhưng cần thêm một vật do chính người đó để lại.', thungden: 'Bốn sợi dây cho biết có người chuẩn bị từ chiều. Cần một vật cho biết người đó đã vào phòng trong đêm.', onggiay: 'Cái nút cho biết ai đã đổi dây hồi chiều. Cần một vật cho biết người đó đã vào phòng trong đêm.', anhkeodo: 'Mấy tấm ảnh nói về buổi chiều. Cần một vật nói về ban đêm.', ngan6: 'Lời chị Ngân nói về buổi chiều. Cần một vật nói về ban đêm.', huong5: 'Không ai thưa trong phòng 3 thì chưa chắc là đã ở phòng ông Thạnh. Cần một vật chắc hơn.', ngan5: 'Lời chị Ngân cho biết cái bàn đã đổi chỗ. Cần chính món đồ cho thấy có người biết chỗ mới.', vetban: 'Mấy vết này cho biết cái bàn đã đổi chỗ. Cần chính món đồ cho thấy có người biết chỗ mới.', dungnhin: 'Bạn đã biết đứng ở hiên thì không thấy cái bàn. Cần chính món đồ cho thấy có người biết chỗ mới.', vettay: 'Chỗ bị tẩy cho biết có người muốn giấu cái bục. Cần một chỗ khác, cho biết người đó đã vào tận phòng.' } },
    lydo: { l: 'Bằng chứng về lý do', short: 'bằng chứng về lý do', ok: ['s10', 'lylich'],
      no: '“{c}” chưa cho biết vì sao người đó tìm tới ông Thạnh.',
      nos: { sohang: 'Cuốn sổ hàng cho biết ông Thạnh đã làm gì năm 1996, chưa cho biết ai trong nhà này giận ông vì chuyện đó.', s9: 'Chuyện năm 1996 là gốc của vụ này. Cần cho thấy người đó dính vào chuyện ấy ra sao.', dau5: 'Lời chú Đấu kể chuyện năm 1996. Cần cho thấy người đó dính vào chuyện ấy ra sao.', baocu: 'Bài báo cho biết ai bị oan, chưa cho biết ai trong nhà này đau vì chuyện đó.', bathu: 'Ba lá thư không ký tên. Cần giấy tờ cho biết người viết là ai.', anhxom: 'Tấm ảnh chụp đã mười ba năm. Cần giấy tờ cho biết cô gái đó bây giờ là ai.', onggiay: 'Chiếc ghe gỗ nhỏ là một dấu hiệu. Cần giấy tờ thì mới chắc.', capda: 'Tiền cọc là chuyện riêng của anh Huy.', sochi: 'Khoản tiền đó là chuyện riêng của chú Đấu.' } },
  } };

module.exports = { scenes, chapters, questions, board, alibis, accuse };
