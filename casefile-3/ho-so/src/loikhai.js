// SPOILERS. Statements. who = speaker. Same card format as cards.js, times and counts from model.js.
// true: 0 = a lie, 1 = the truth, 2 = true but leaves something out.  f: facts for the solver, q quotes the card word for word.
const M = require('./model').M;
const L = (id, ch, who, n, h, y, o = {}) => ({ id, ch, pl: who, who, k: 'loi', n, h: h.trim().split(/\n+/).map(p => `<p>${p}</p>`).join('\n'), y, ...o });

const cards = [
// ================= CHƯƠNG 1
L('ngan1', 1, 'ngan', 'Chị Ngân: đêm qua', `
“21 giờ em ra hiên vẫy ba, ba ngồi bên đó vẫy lại. 21 giờ 48 em gọi điện hỏi thăm. Ba nói mái bên đó bị dột, ba lấy xô hứng rồi.”
“22 giờ cả nhà ngồi nghe radio, có nghe ba gõ chuông. Xong em về phòng gọi cho chồng em ở Đà Nẵng. Máy em còn ghi: từ 22 giờ 07 tới 22 giờ 39.”
“23 giờ em không nghe chuông. 23 giờ 05 em ra hiên kêu. Bên đó còn sáng đèn mà ba không thưa. Em gọi điện hai lần, 23 giờ 06 với 23 giờ 08, ba không bắt máy. Em tưởng ba ngủ quên, vì ba hay để điện thoại trong túi áo khoác. Lúc quay vô, em thấy cô Quyên đang ngồi vẽ trong phòng 3.”
“Nước sâu hơn hai mét, em có muốn qua cũng không được. Phải chi lúc đó em kêu thêm mấy tiếng nữa.”`,
  'Chị Ngân kể đúng giờ giấc. Chị chỉ giấu chuyện của anh Huy và ba lá thư.',
  { true: 2, f: [{ t: 'phone', who: 'ngan', a: M('22:07'), b: M('22:39'), q: 'từ 22 giờ 07 tới 22 giờ 39' }, { t: 'silent', at: M('23:00'), q: '23 giờ em không nghe chuông' }] }),

L('ngan2', 1, 'ngan', 'Chị Ngân: 5 giờ sáng', `
“5 giờ em xuống. Nước còn tới nửa ống chân, trời tối thui. Em lội qua sân, lên cầu thang nhà sau, đẩy cái nắp mà không được.”
“Em kêu hoài, ba không thưa. 5 giờ 12 em chạy vô gọi anh Huy với chú Đấu. Chú Đấu đi lấy thang, anh Huy leo lên trước.”
“Lúc em xuống thì cả nhà còn ngủ. Em là người đầu tiên ra sân.”`,
  'Chị Ngân dậy sớm nhất. Vì vậy hung thủ không kịp xuống sân buộc lại dây ngắn.',
  { true: 1, f: [{ t: 'firstDown', q: 'Em là người đầu tiên ra sân' }] }),

L('huy1', 1, 'huy', 'Anh Huy: đêm qua', `
“Nghe radio xong tôi về phòng, nằm xuống là ngủ. Tôi không ra khỏi phòng lần nào.”
“Sáng Ngân đập cửa thì tôi mới dậy. Hết rồi.”`,
  'Nói dối. Từ 22 giờ 08 anh lội dưới tầng trệt để tìm cái cặp da.', { true: 0 }),

L('dau1', 1, 'dau', 'Chú Đấu: đêm qua', `
“Tui với bà Hường trải chiếu ngủ ở gian giữa. Nghe radio xong là tui ngủ, không nghe tiếng gì hết. 23 giờ 40 cô Quyên đem bản vẽ ra, tui dậy coi một chút rồi ngủ lại.”
“Sáng ra cậu Huy với tui bắc thang leo lên hiên nhà sau. Cửa phòng không khóa. Ông chủ gục trên bàn.”`,
  'Nói dối. Chú thức tới 23 giờ 10, ngồi cúng với bà Hường.', { true: 0 }),

L('huong1', 1, 'huong', 'Bà Hường: đêm qua', `
“22 giờ tui còn nghe ổng gõ chuông, ba tiếng rõ ràng. Nghe radio xong tui với ông Đấu trải chiếu ngủ ngay ở gian giữa.”
“Tui già rồi, nằm xuống là ngủ liền. 23 giờ 40 cô Quyên đem bản vẽ ra, tui mới dậy coi.”`,
  'Tiếng chuông là thật. Chuyện ngủ liền là nói dối.', { true: 2, f: [{ t: 'aliveBell', at: M('22:00'), q: '22 giờ tui còn nghe ổng gõ chuông' }] }),

L('huong2', 1, 'huong', 'Bà Hường: chiều hôm qua', `
“15 giờ 30, ổng với cậu Huy cãi nhau, đứng dưới nhà trước cũng nghe. Ổng nói: tao còn sống thì nhà này không bán.”
“16 giờ 50 tui đem cơm qua. Tui năn nỉ ổng qua nhà trước mà ổng không chịu. Tui vừa xuống khỏi cầu thang là nghe ổng đậy nắp, kéo cái rương đè lên.”
“Ổng nói làm vậy cho khỏi ai lên quấy rầy.”`,
  'Cái rương nằm trên nắp cầu thang từ 16 giờ 55. Anh Huy có lý do để giận cha.',
  { true: 1, f: [{ t: 'trunkMoved', at: M('16:55'), q: 'kéo cái rương đè lên' }, { t: 'quarrel', who: 'huy', q: 'tao còn sống thì nhà này không bán' }] }),

L('dinh1', 1, 'dinh', 'Ông Định: đêm qua', `
“Tôi ở Đà Nẵng, về đây để viết một cuốn sách về trận lụt năm 1996. Chiều qua tôi ngồi với ông Thạnh từ 14 giờ tới 14 giờ 40.”
“Tối nghe radio xong tôi về phòng, chép lại băng ghi âm. 23 giờ 40 cô Quyên đem bản vẽ ra, tôi ra xem, chụp một tấm, rồi về ngủ. Ngoài ra tôi không đi đâu.”
“Máy ảnh của tôi hết pin rồi. Có điện lại thì tôi đưa ảnh cho xem. Làm báo thì cái gì cũng chụp.”`,
  'Ông Định bỏ qua chuyện ra xin nước nóng, chuyện đốt giấy và chuyện cuốn sổ hàng.', { true: 2 }),

L('quyen1', 1, 'quyen', 'Cô Quyên: đêm qua', `
“Ăn cơm xong tôi về phòng 3, ngồi vẽ. Gần 22 giờ tôi ra nghe radio. 22 giờ 05 tôi vào vẽ tiếp, tới 23 giờ 40 thì xong, đem ra cho mọi người xem.”
“Trong khoảng đó tôi không rời phòng lần nào. Tôi cũng không nghe tiếng gì lạ.”`,
  'Nói dối. Từ 22 giờ 10 tới 22 giờ 26 cô không có trong phòng.',
  { true: 0, f: [{ t: 'claimRoom', who: 'quyen', a: M('22:05'), b: M('23:40'), q: 'tôi không rời phòng lần nào' }] }),

L('quyen2', 1, 'quyen', 'Cô Quyên: công việc', `
“Tôi làm ở một công ty sửa nhà cổ ngoài Đà Nẵng. Tôi ở đây mười ngày rồi, để đo và vẽ ngôi nhà này. Trước đó tôi chưa tới phố này lần nào.”
“Chiều hôm qua tôi ra xóm Chùa xem nền đất, 15 giờ thì về. Lúc mọi người chạy lụt, tôi ra sân gỡ đèn lồng giùm chị Ngân.”`,
  'Nói dối một câu: cô sinh ra ở phố này. Cô lỡ miệng gọi cái tên “xóm Chùa”, cái tên đã bỏ từ năm 1997.',
  { true: 0, f: [{ t: 'slipName', q: 'tôi ra xóm Chùa xem nền đất' }, { t: 'claimNever', q: 'tôi chưa tới phố này lần nào' }] }),

// ================= CHƯƠNG 2
L('huy2', 1, 'huy', 'Anh Huy: xuống tầng trệt', `
“Ừ, tôi có lội xuống tầng trệt. Tôi xem đồ đạc có trôi không. Chừng mười phút thôi.”
“Tôi không nói, vì nói ra thì mấy người nghĩ ngay là tôi.”`,
  'Mới khai một nửa. Anh ở dưới nước bốn mươi hai phút, để tìm cái cặp da.', { true: 0 }),

L('ngan3', 2, 'ngan', 'Chị Ngân: cái sân lúc nửa đêm', `
“23 giờ 05 em cầm đèn dầu ra hiên. Cuối tháng âm, trời không trăng, sân tối đen. Đèn chỉ soi được một khoảng, thấy toàn hoa giấy.”
“Lạ là hoa ở giữa sân nằm yên một chỗ, còn hoa ở hai bên thì trôi vòng vòng.”
“Lúc 21 giờ trên dây còn một cái đèn lồng, hồi chiều bị kẹt móc nên gỡ không ra. 23 giờ 05 thì không thấy cái đèn đó nữa.”
“5 giờ sáng em lội qua sân, chân đụng trúng cái bục, thấy cái bục lắc lắc. Em tưởng mình chóng mặt.”`,
  'Hoa giữa sân nằm yên vì hoa nằm trên mặt bục. Cái đèn lồng rơi trong khoảng 21 giờ tới 23 giờ 05, khi bục đang nổi. Tới 5 giờ sáng cái bục vẫn còn hơi nổi.',
  { true: 1, key: 1, f: [{ t: 'lanternGone', a: M('21:00'), b: M('23:05'), q: '23 giờ 05 thì không thấy cái đèn đó nữa' }, { t: 'stillPetals', q: 'hoa ở giữa sân nằm yên một chỗ' }] }),

L('ngan4', 2, 'ngan', 'Chị Ngân: bộ đồ của anh Huy', `
“Sáng nay vô gọi ảnh, em thấy bộ đồ đầy bùn dưới chân giường. Em biểu ảnh giấu đi.”
“Em sợ chị nghĩ ảnh hại ba. Ảnh nóng tính vậy thôi, chứ ảnh không làm chuyện đó đâu. Em xin lỗi.”`,
  'Chị Ngân che cho anh trai.', { true: 1 }),

L('dau2', 2, 'dau', 'Chú Đấu: chuyện cái bục', `
“Năm 2007 lụt, cái bục nổi lên, húc gãy một cây cột hiên. Từ đó tui chôn bốn cái vòng sắt dưới nền. Hễ sắp lụt là tui buộc bục xuống, dây ngắn thôi, kéo cho sát.”
“Lụt xong năm nào tui cũng phải xịt bùn trên mặt bục cả buổi.”
“Chiều qua 17 giờ là tui buộc xong. Tui buộc sao thì giờ còn nguyên vậy.”`,
  'Chú Đấu nói thật về cách mình buộc. Câu cuối là nói dối: chú biết dây đã bị đổi.',
  { true: 2, key: 1, f: [{ t: 'usualMud', q: 'Lụt xong năm nào tui cũng phải xịt bùn trên mặt bục' }, { t: 'floatsIfFree', q: 'cái bục nổi lên, húc gãy một cây cột hiên' }] }),

L('huong3', 1, 'huong', 'Bà Hường: tiếng gỗ ngoài sân', `
“Thì tui có thắp nhang một chút rồi mới ngủ. Mà đêm qua ngoài sân cứ lộc cộc, lộc cộc, như có chiếc ghe cột vô chân nhà. Tui nghe mà nổi da gà.”
“Bà nói nằm xuống là ngủ liền mà?” chị Hạ hỏi.
“Lúc ngủ lúc thức chớ. Người già ai chẳng vậy.”`,
  'Tiếng lộc cộc là cái bục đang nổi, đụng vào chân cột. Bục buộc sát nền thì không kêu.', { true: 2, f: [{ t: 'knocking', q: 'lộc cộc, lộc cộc' }] }),

// ================= CHƯƠNG 3
L('huy3', 3, 'huy', 'Anh Huy: bốn mươi hai phút dưới nước', `
“Tôi giấu cái cặp trên nóc tủ ở tầng trệt. Lúc kéo đồ có chú Đấu đứng sát bên, tôi không dám đem lên. Tôi tưởng để cao vậy là chắc ăn. Tới tối radio nói nước còn lên, tôi sợ ướt giấy tờ. 22 giờ 08 tôi xuống. Cái tủ đã ngã, cái cặp trôi mất. Tôi mò tới 22 giờ 50 mới thấy.”
“Lúc tôi xuống, bà Hường với chú Đấu đang ngồi ở gian giữa. Lúc tôi lên, hai người vẫn còn đó. Ở dưới tôi nghe bà Hường khấn, chú Đấu ho, suốt từ đầu tới cuối. Ngoài sân thì tôi không thấy gì. Cửa ra sân ngập kín rồi.”
“Tôi giả chữ ký của ba để bán nhà. Chuyện đó tôi chịu. Nhưng tôi không giết ba.”`,
  'Sự thật. Lời này khớp với lời bà Hường, và làm chứng cho cả bà Hường lẫn chú Đấu.',
  { true: 1, key: 1, ex: 'Loại anh Huy. Xác nhận bà Hường và chú Đấu ngồi yên một chỗ.',
    f: [{ t: 'inWater', who: 'huy', a: M('22:08'), b: M('22:50'), q: '22 giờ 08 tôi xuống' }, { t: 'heard', who: ['huong', 'dau'], a: M('22:08'), b: M('22:50'), q: 'nghe bà Hường khấn, chú Đấu ho, suốt từ đầu tới cuối' }] }),

L('huong4', 3, 'huong', 'Bà Hường: một tiếng ngồi cúng', `
“Thôi, tui nói thiệt. Đêm qua tui với ông Đấu không ngủ. Hễ nước lên cao là tụi tui cúng một người chết lụt năm 1996. Ông chủ cấm nhắc tên người đó trong nhà này, nên tui giấu.”
“Tụi tui ngồi giữa gian, từ 22 giờ 05 tới 23 giờ 10. Ai ra hiên cũng phải đi ngang trước mặt. Cái đồng hồ treo ngay đó, tui nhìn hoài.”
“22 giờ 08 cậu Huy xuống cầu thang, 22 giờ 50 mới lên, ướt từ đầu tới chân. Tui nấu trà gừng, cậu ngồi với tui tới 23 giờ 02. 22 giờ 40 ông Định ra xin nước nóng, 22 giờ 45 vô lại phòng. 23 giờ 05 cô Ngân ra hiên. Ngoài ra không ai đi ngang.”
“Cậu Huy xuống được một lát thì tui nghe cái két. Tui tưởng cậu xô cái tủ ở dưới. Rồi có một lúc tui nghe tiếng ổng nói gì bên phòng ổng, nhỏ nhỏ. Tui tưởng ổng gọi điện cho cô Ngân.”
“22 giờ 25, ngoài sân nghe cái tõm, nặng như ai liệng cục đá xuống nước. Trước đó có một tiếng nữa, nhẹ hơn, tui không coi giờ. Tui sợ quá, không dám mở cửa.”`,
  'Lời khai quan trọng nhất. Từ 22 giờ 05 tới 23 giờ 05 không ai đi từ gian giữa ra hiên. Chỉ còn hai phòng có cửa riêng ra hiên: phòng 3 và phòng 4. Tiếng “tõm” lúc 22 giờ 25 là con cá đồng.',
  { true: 1, key: 1, ex: 'Loại chị Ngân, ông Định, chú Đấu, bà Hường và anh Huy.',
    f: [{ t: 'watch', a: M('22:05'), b: M('23:10'), q: 'Ai ra hiên cũng phải đi ngang trước mặt' }, { t: 'seenF', who: 'huy', a: M('22:50'), b: M('23:02'), q: 'cậu ngồi với tui tới 23 giờ 02' }, { t: 'splash', at: M('22:25'), q: '22 giờ 25, ngoài sân nghe cái tõm' }, { t: 'together', who: ['huong', 'dau'], a: M('22:05'), b: M('23:10'), q: 'Tụi tui ngồi giữa gian' }] }),

L('dau3', 3, 'dau', 'Chú Đấu: sợi dây lạ', `
“Dây đó không phải dây tui. Tui buộc dây ngắn. Đêm qua nghe lộc cộc là tui biết cái bục sút dây rồi, mà nước sâu quá, xuống sao được. Tui sợ ông chủ la nên nín luôn.”
“Trời hửng sáng tui xuống sân coi, thấy dây dài thòng. Tui sợ người ta nói tui buộc ẩu, nên gỡ đem giấu. Mới gỡ được một sợi thì anh Tín tới.”
“Mà tui sợ cái nút hơn. Cả đời tui chỉ biết có một người thắt cái nút hai tai đó. Mười ba năm nay tui coi cái nút trên chiếc ghe cũ, thắt thử hoài mà không ra. Người đó chết từ hồi đó rồi.”`,
  'Chú Đấu nhận ra cái nút của ông Lành. Chú giấu dây vì sợ, không phải vì có tội.',
  { true: 1, key: 1, f: [{ t: 'knotRare', q: 'chỉ biết có một người thắt cái nút hai tai đó' }] }),

L('dau4', 3, 'dau', 'Chú Đấu: lúc kéo đồ', `
“Lúc kéo đồ, tui với cậu Huy đứng dưới lỗ, sát cửa ra phố. Dây thòng xuống là phải cột đồ liền, không ai bỏ đi được.”
“Chỉ có cô Quyên ra sân, đi gỡ đèn. 17 giờ 30 cổ ôm cái thùng đi ra, hơn 18 giờ cổ mới vô. Cổ đeo cái đèn pin trên đầu. Cái cầu thang che khuất, tụi tui không thấy sân, chỉ thấy ánh đèn lúc cao lúc thấp.”
“À, cuộn dây năm chục mét tui mới mua hôm 10, chưa cắt lần nào, giờ còn có ba mươi tám mét. Không biết ai cắt mà không nói tui một tiếng.”`,
  'Cô Quyên ở ngoài sân một mình gần nửa tiếng, đúng khoảng dây bị đổi. Mười hai mét dây thiếu là bốn sợi, mỗi sợi 3 m.',
  { true: 1, key: 1, f: [{ t: 'aloneYard', who: 'quyen', a: M('17:33'), b: M('18:02'), q: 'Chỉ có cô Quyên ra sân' }, { t: 'coil', had: 50, left: 38, q: 'giờ còn có ba mươi tám mét' }] }),

L('dinh2', 3, 'dinh', 'Ông Định: chậu tro', `
“Tôi đốt giấy nháp. Người viết sách nào chẳng có giấy nháp bỏ đi.”
“Chuyện đó không liên quan gì tới ông Thạnh.”`,
  'Nói dối. Ông đốt ghi chép năm 1996.', { true: 0 }),

L('dinh3', 3, 'dinh', 'Ông Định: cuốn sổ trong túi', `
“Tôi không lấy cuốn sổ đó. 0 giờ 30 tôi mở túi máy ảnh thì thấy cuốn sổ nằm trong đó. Tôi biết cuốn vở này, chiều qua còn ở trên bàn ông Thạnh.”
“Lúc xem bản vẽ, tôi để túi trên ghế ở gian giữa, tới 0 giờ 05 mới xách về. Ai bỏ vào thì tôi không thấy.”
“Sáng ra nghe ông Thạnh chết, tôi sợ quá nên giấu dưới nệm. Còn một chuyện nhỏ nữa. 22 giờ 40 tôi có ra xin nước nóng, thấy bà Hường với chú Đấu đang thắp nhang.”`,
  'Sự thật. Hung thủ bỏ cuốn sổ vào túi ông, lúc mọi người xem bản vẽ.',
  { true: 1, key: 1, f: [{ t: 'planted', q: '0 giờ 30 tôi mở túi máy ảnh thì thấy' }, { t: 'seenF', who: 'dinh', a: M('22:40'), b: M('22:45'), q: '22 giờ 40 tôi có ra xin nước nóng' }] }),

L('ngan5', 3, 'ngan', 'Chị Ngân: chỗ kê bàn viết', `
Bạn đưa chị Ngân xem tấm ảnh chụp căn phòng sáng nay. Chị nhìn một lúc lâu.
“Sao bàn của ba lại nằm trong góc đó? Ba kê bàn bên cửa sổ mấy chục năm rồi. 21 giờ em ra hiên, ba còn ngồi ngay cửa sổ vẫy em.”
“À, 21 giờ 48 em gọi, ba nói mái dột sát bên bàn, ba vừa kéo bàn đi chỗ khác. Ba không nói kéo đi đâu. Em cũng chưa kể với ai.”`,
  'Cái bàn được kéo vào góc trong khoảng 21 giờ tới 21 giờ 48. Ngoài ông Thạnh, không ai ở nhà trước biết chỗ mới.',
  { true: 1, key: 1, f: [{ t: 'deskWindow', at: M('21:00'), q: '21 giờ em ra hiên, ba còn ngồi ngay cửa sổ' }, { t: 'deskMovedBy', at: M('21:48'), q: 'ba vừa kéo bàn đi chỗ khác' }, { t: 'toldNobody', q: 'Em cũng chưa kể với ai' }] }),

L('ngan6', 3, 'ngan', 'Chị Ngân: kéo đồ liền tay', `
“Tụi em kéo từ 17 giờ 12 tới hơn 18 giờ, liền tay, không nghỉ. Em với bà Hường kéo, anh Huy với chú Đấu cột đồ. Ở dưới ngưng một phút là em kêu liền. Mà em không phải kêu lần nào.”
“Bác Định thì đứng kế bên em bấm máy, vừa bấm vừa nói chuyện, không đi đâu hết.”`,
  'Trong khoảng dây bị đổi, năm người này lúc nào cũng thấy nhau. Không ai chạy ra sân được.',
  { true: 1, key: 1, ex: 'Loại anh Huy, chị Ngân, chú Đấu, bà Hường, ông Định khỏi việc đổi dây.', f: [{ t: 'nonstop', who: ['ngan', 'huong', 'huy', 'dau', 'dinh'], a: M('17:12'), b: M('18:00'), q: 'Ở dưới ngưng một phút là em kêu liền' }] }),

// ================= CHƯƠNG 4
L('huong5', 4, 'huong', 'Bà Hường: hai lần tới phòng 3', `
“21 giờ tui đem trà vô. Bản vẽ gần xong rồi, còn trống đúng một chỗ là phòng ông chủ. Cổ nói để khuya vẽ nốt.”
“22 giờ 15 tui bưng chén chè tới. Cửa phòng cổ cách chỗ tui ngồi có mấy bước. Tui gõ cửa ba lần, không nghe thưa. Tui tưởng cổ ngủ rồi.”
“Sao từ sáng tới giờ bà không kể?” chị Hạ hỏi.
“Có ai hỏi tui chuyện trà với chè đâu. Còn chuyện ổng kéo cái rương đè lên nắp, tui cũng chưa kể với ai trong nhà. Tui sợ cô Ngân lo.”`,
  'Lúc 21 giờ, chỗ vẽ phòng ông Thạnh còn trống. Lúc 22 giờ 15, cô Quyên không có trong phòng.',
  { true: 1, key: 1, f: [{ t: 'blankAt', at: M('21:00'), q: 'còn trống đúng một chỗ là phòng ông chủ' }, { t: 'noAnswer', who: 'quyen', at: M('22:15'), q: 'Tui gõ cửa ba lần, không nghe thưa' }] }),

L('huong6', 4, 'huong', 'Bà Hường: người chèo ghe năm đó', `
“Đêm đó tối đen. Người chèo ghe trùm áo mưa kín mít. Mưa gió ầm ầm, người đó có nói gì tui cũng không nghe. Tới đây, người đó cột ghe vô lan can rồi đỡ tui lên. Sáng ra ông Thạnh đứng đó phát mền. Tui cảm ơn, ổng không nói gì. Tui tưởng ổng khiêm tốn.”
Bà nhìn cái nút hai tai trên đoạn dây ghe rất lâu.
“Đêm đó người ta cột bằng cái nút này nè. Hồi đó tui sợ quá, có nghĩ gì tới cái nút đâu. Sau này chiếc ghe để dưới kho, tui cũng chưa bao giờ coi kỹ sợi dây.”
“Mà ông Thạnh đâu có biết cột cái nút này. Cả xóm chỉ có ông Lành. Trời ơi, mười ba năm nay tui cảm ơn lộn người.”`,
  'Người cứu bà Hường là ông Lành.', { true: 1, key: 1, f: [{ t: 'rowerKnot', q: 'Cả xóm chỉ có ông Lành' }] }),

L('dau5', 4, 'dau', 'Chú Đấu: đêm lụt năm 1996', `
“Thằng Lành chèo. Nó chở năm người về đây, từ 22 giờ tới hơn 0 giờ. 1 giờ sáng ông chủ lấy lại ghe để chở đồ sứ. Tui chèo cho ổng bốn chuyến.”
“Trong xóm Chùa còn một ông cụ. Lành xin ghe, ông chủ biểu chờ. Nó không chờ. Nó ôm bè chuối bơi ngược vô đó. Sáng ra không ai thấy hai người nữa.”
“Rồi nhà báo tới, ai cũng khen ông chủ. Ổng nhận luôn. Ổng nói thằng Lành ăn trộm, để không ai hỏi vì sao nó chết. Tháng nào ổng cũng đưa tiền cho tui. Tui lấy. Mười ba năm, tui lấy hết.”`,
  'Sự thật về đêm lụt 1996.', { true: 1, key: 1, f: [{ t: 'truth96', q: 'Thằng Lành chèo. Nó chở năm người về đây' }] }),

L('dinh4', 4, 'dinh', 'Ông Định: bài báo năm đó', `
“Có một bà cụ nói với tôi người chèo ghe không phải ông Thạnh. Tôi có ghi lại. Nhưng bài sắp lên khuôn, tôi không đi hỏi thêm.”
“Đêm qua đọc cuốn sổ hàng, tôi hiểu là mình đã viết sai. Tôi đốt tờ ghi chép đó. Tôi sợ.”
“Vậy mà tôi hay dạy phóng viên trẻ: mới nghe một phía thì đừng viết.”`,
  'Ông Định biết có lời khác mà vẫn viết. Ông đốt giấy vì sợ, không phải vì giết người.', { true: 1, f: [{ t: 'journalist', q: 'tôi hiểu là mình đã viết sai' }] }),

L('quyen3', 4, 'quyen', 'Cô Quyên: không nghe gõ cửa', `
“Lúc vẽ tôi hay đeo tai nghe. Chắc vì vậy nên tôi không nghe bà Hường gõ cửa.”
“Bà bưng chè tới mà tôi không ra, tôi cũng thấy áy náy.”`,
  'Nói dối. Lúc đó cô đang ở phòng ông Thạnh.', { true: 0 }),

L('quyen4', 4, 'quyen', 'Cô Quyên: cái bục thiếu trong bản vẽ', `
“Cái bục là đồ rời, khiêng đi được. Tôi vẽ ngôi nhà chứ không vẽ đồ rời.”
Bạn nhìn xuống bản vẽ. Bốn chum nước và hai ghế đá đều có đủ.`,
  'Nói dối. Cô đã vẽ cái bục rồi tẩy đi.', { true: 0, f: [{ t: 'excuseStage', q: 'Tôi vẽ ngôi nhà chứ không vẽ đồ rời' }] }),
];
module.exports = { cards };
