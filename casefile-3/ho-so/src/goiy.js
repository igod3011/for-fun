// SPOILERS. Chị Hạ's hints (three steps each: where to look, clearer, what to do) and the replies to a wrong accusation.
// Hints before chapter 4 never name the culprit. The replies in `sai` say why the CHOSEN answer fails, never the right one.
const hints = [
// ---------------- chương 1
{ until: 'trangcuoi', h: ['Muốn biết ông Thạnh chết lúc nào thì phải biết ông còn sống tới lúc nào.', 'Đêm lụt nào ông cũng ghi chép. Bắt đầu từ chỗ ông ngồi đi.', 'Vào Phòng ông Thạnh, bấm “Bàn viết trong góc”.'] },
{ until: 'bantin', h: ['Ông ngồi viết một mình thì chưa chắc. Phải có người khác nghe thấy nữa.', 'Lúc 22 giờ cả nhà ngồi chung ở một chỗ bên nhà trước.', 'Vào Gian giữa, bấm “Bàn dài và cái radio”.'] },
{ until: 'q1', h: ['Đèn còn sáng chưa chắc là người còn sống. Tìm việc sau cùng mà chính tay ông làm.', 'Việc đó có ghi trong cuốn sổ của ông, và bên nhà trước ai cũng nghe.', 'Vào Suy luận, chọn “22 giờ, lúc ông gõ chuông”. Ghim cuốn sổ của ông Thạnh và bản tin lũ.'] },
{ until: 'sankho', h: ['Đêm qua ngoài sân toàn nước lụt. Ai lội nước thì đi tới đâu là để dấu tới đó.', 'Cúi xuống nhìn chỗ ông Thạnh chết, nhìn thấp hơn cái bàn.', 'Vào Phòng ông Thạnh, bấm “Sàn phòng”.'] },
{ until: 'napthang', h: ['Phòng ông Thạnh có hai lối vào. Bạn mới xem một lối thôi.', 'Lối kia nằm dưới một món đồ rất nặng.', 'Vào Phòng ông Thạnh, bấm “Cái rương”.'] },
{ until: 'q2', h: ['Hai lối vào, thử loại từng lối một.', 'Cái nắp cầu thang không đẩy lên được, còn sàn phòng thì sạch.', 'Vào Suy luận, chọn “Vào bằng cửa hiên, người khô ráo”. Ghim sàn phòng và cái rương trên nắp cầu thang.'] },
// ---------------- chương 2
{ until: 'bucgo', h: ['Nước rút rồi, xuống sân thôi. Xem món nào khác với mấy món còn lại.', 'Chum, ghế đá, nền gạch đều dính bùn. Có một món thì không.', 'Vào Sân, bấm “Cái bục gỗ”.'] },
{ until: 'hoagiam', h: ['Mặt bục sạch bùn, nhưng chưa chắc là không có dấu gì.', 'Hoa giấy phủ kín mặt bục. Có chỗ hoa không còn nguyên.', 'Vào Sân, bấm “Hoa giấy trên mặt bục”.'] },
{ until: 'denlong', h: ['Xem mặt bục rồi thì xem tới mép bục.', 'Bên mép phải có một góc vải đỏ lòi ra.', 'Vào Sân, bấm “Mép phải của bục”.'] },
{ until: 'concadong', h: ['Đèn lồng còn chui xuống dưới bục được, thì món khác cũng vậy.', 'Rọi đèn pin vào khe hở dưới bục, thấy có ánh kim loại.', 'Vào Sân, bấm “Gầm bục”.'] },
{ until: 'daybuc', h: ['Bục nặng vậy mà nằm lệch chỗ. Xem người ta giữ cái bục bằng gì.', 'Ở mỗi góc bục có một vòng sắt chôn dưới nền.', 'Vào Sân, bấm “Góc bục”.'] },
{ until: 'q3', h: ['Cái bục nặng hơn ba trăm ký, vậy mà có đồ nằm dưới gầm. Đồ chui vô lúc nào?', 'Mặt bục không dính bùn thì mặt bục chưa hề chìm. Mà nước thì sâu hơn hai mét.', 'Vào Suy luận, chọn “Nổi trên mặt nước”. Ghim cái bục gỗ và con cá đồng dưới gầm bục.'] },
{ until: 'haihien', h: ['Biết cái bục ở đâu rồi thì phải biết hai cái hiên cách nhau bao xa.', 'Anh Tín có thước dây. Lên hiên mà đo.', 'Vào Hiên nhà trước, bấm “Khoảng trống giữa hai hiên”.'] },
{ until: 'vachphan', h: ['Còn thiếu một con số: lúc đó nước cao tới đâu.', 'Đêm qua chú Đấu có đánh dấu mực nước từng giờ.', 'Vào Gian giữa, bấm “Cầu thang”.'] },
{ until: 'gheco', h: ['Trong nhà có món nào chở người qua nước được không? Tìm cho hết rồi hãy loại.', 'Tầng trệt có để một món cho khách coi.', 'Vào Tầng trệt nhà trước, bấm “Chiếc ghe cũ”.'] },
{ until: 'thang', h: ['Không chèo thì bắc ngang. Trong nhà có món nào đủ dài không?', 'Anh Tín đã gom hết những món dài ra một chỗ.', 'Vào Tầng trệt nhà trước, bấm “Cái thang và mấy tấm ván”.'] },
{ until: 'q4', h: ['Lấy độ cao của hiên trừ đi độ sâu của nước. Rồi so chiều dài cái bục với khoảng trống giữa hai hiên.', 'Lúc 22 giờ nước sâu 2,10 m, sàn hiên cao 2,70 m, còn cái bục thì đang nổi.', 'Vào Suy luận, chọn “Đi bộ trên cái bục đang nổi”. Ghim khoảng cách hai cái hiên, vạch phấn đo nước và lối hoa bị giẫm.'] },
// ---------------- chương 3
{ until: 'huy2', h: ['Trong nhà có một người khai là không ra khỏi phòng, mà dấu vết thì nói khác.', 'Vệt bùn trên cầu thang chạy tới cửa phòng 4 thì hết.', 'Hỏi anh Huy đêm qua ở đâu. Rồi bấm Đối chất, đặt vệt bùn trên cầu thang cạnh câu đó.'] },
{ until: 'capda', h: ['Anh Huy nói xuống coi đồ đạc. Coi đồ đạc thì đâu cần giấu ai.', 'Có giấy khám phòng rồi. Phòng anh Huy còn một chỗ chưa xem.', 'Vào Phòng 4, bấm “Sau tủ áo”.'] },
{ until: 'huy3', h: ['Có vật chứng trong tay rồi thì cho anh Huy kể lại.', 'Anh Huy khai xuống tầng trệt có mười phút. Đem cái cặp ra thì chắc anh nói khác.', 'Gặp anh Huy, bấm Đối chất, đặt cái cặp da ướt cạnh câu “xuống tầng trệt”.'] },
{ until: 'q5', h: ['Xuống nước mò lâu như vậy thì phải tìm món gì quý lắm.', 'Món đó còn ướt, và có dính tới chữ ký của ông Thạnh.', 'Vào Suy luận, chọn “Tìm cái cặp da anh giấu ở đó”. Ghim cái cặp da ướt và lời anh Huy kể bốn mươi hai phút dưới nước.'] },
{ until: 'nhangden', h: ['Hai người nằm ngủ ở gian giữa mà không nghe gì hết. Xem lại coi họ có ngủ thiệt không.', 'Ở gian giữa có mấy món bị nhét vội vào một chỗ kín.', 'Vào Gian giữa, bấm “Gầm bàn thờ”.'] },
{ until: 'huong3', h: ['Bà Hường nói nằm xuống là ngủ liền. Mà hai cây nến thì cháy hết một nửa.', 'Ai cúng thì người đó phải thức. Đem món dưới gầm bàn thờ hỏi thẳng bà.', 'Gặp bà Hường, bấm Đối chất, đặt bát nhang và hai cây nến cạnh câu “đêm qua” của bà.'] },
{ until: 'huong4', h: ['Bà Hường mới kể có một chút. Bà chờ người khác nói trước rồi bà mới nói.', 'Anh Huy đã kể là lúc xuống, lúc lên đều thấy bà.', 'Gặp bà Hường, bấm Đối chất, đặt lời anh Huy về bốn mươi hai phút dưới nước cạnh câu “tiếng gỗ ngoài sân”.'] },
{ until: 'trochau', h: ['Có giấy khám phòng rồi. Phòng ông Định mình chưa vào.', 'Đêm qua ông Định đốt một món gì trong phòng, chưa kịp đổ đi.', 'Vào Phòng 2, bấm “Chậu rửa mặt”.'] },
{ until: 'sohang', h: ['Trên bàn ông Thạnh mất hai món. Con cá đồng thì thấy rồi, còn một món nữa.', 'Phòng ông Định còn một chỗ cộm lên khác thường.', 'Vào Phòng 2, bấm “Cái giường”.'] },
{ until: 'dinh3', h: ['Ông Định phải giải thích hai chuyện: tro giấy trong chậu và cuốn sổ dưới nệm. Hỏi lần lượt từng chuyện.', 'Trước hết đặt tro giấy cạnh câu “đêm qua” của ông. Ông trả lời xong thì còn chỗ để hỏi tiếp.', 'Gặp ông Định, bấm Đối chất hai lần: tro giấy cạnh câu “đêm qua”, rồi cuốn sổ hàng cạnh câu “chậu tro”.'] },
{ until: 'anh2346', h: ['Ông Định nói để túi ở gian giữa lúc mọi người xem bản vẽ. Có gì chứng minh không?', 'Ông Định chụp ảnh suốt ngày, và tấm nào cũng có giờ.', 'Vào Phòng 2, bấm “Máy ảnh”.'] },
{ until: 'q6', h: ['Ông Định muốn qua phòng ông Thạnh thì phải đi ngang trước mặt ai?', 'Bà Hường ngồi ở gian giữa, thấy ông Định ra đúng một lần để xin nước nóng. Còn cái túi thì để mở trên ghế.', 'Vào Suy luận, chọn “Có người khác lén bỏ vào túi của ông Định”. Ghim lời ông Định về cuốn sổ trong túi, lời bà Hường ngồi cúng, và ảnh lúc 23 giờ 46.'] },
{ until: 'thungden', h: ['Cái bục nổi được là vì dây buộc quá dài. Vậy dây cũ của chú Đấu đâu rồi?', 'Đồ kéo lên chiều hôm qua dồn hết vào một phòng. Phòng đó giờ vào được rồi.', 'Vào Phòng kho, bấm “Thùng đèn lồng”.'] },
{ until: 'anh1708', h: ['Cần biết lúc nào dây cũ còn nằm đúng chỗ.', 'Trong máy ảnh của ông Định có một tấm chụp cái sân trước khi nước lên.', 'Vào Phòng 2, bấm “Máy ảnh”.'] },
{ until: 'q7', h: ['Tìm hai mốc: lúc dây cũ còn đó, và lúc không ai gỡ dây được nữa.', '17 giờ 08 dây cũ còn trong ảnh. Từ 18 giờ nước nhấc cái bục lên, dây căng cứng. Mà dây cũ lại không bị cắt.', 'Vào Suy luận, chọn “Từ 17 giờ 08 tới 18 giờ”. Ghim ảnh lúc 17 giờ 08, thùng đựng đèn lồng và vạch phấn đo nước.'] },
// ---------------- chương 4
{ until: 'ngan5', h: ['Trở lại phòng ông Thạnh một lần nữa. Chỗ dột khô rồi, sàn có khi khác lúc sáng.', 'Quanh cái xô có mấy dấu mới hiện ra. Xem xong thì hỏi chị Ngân về món đồ từng đứng ở đó.', 'Vào Phòng ông Thạnh, bấm “Cửa sổ”, rồi xem chỗ sàn quanh cái xô. Sau đó hỏi chị Ngân bàn viết xưa giờ kê ở đâu.'] },
{ until: 'dungnhin', h: ['Từ nhà trước nhìn sang thì thấy được những gì trong phòng ông Thạnh? Phải đứng thử mới biết.', 'Ra chỗ ai cũng nói đã đứng đêm qua, rồi nhìn sang.', 'Vào Hiên nhà trước, bấm “Đứng nhìn sang phòng ông Thạnh”.'] },
{ until: 'q8', h: ['Tấm bản đồ bạn dùng từ sáng tới giờ là do một người vẽ ngay trong đêm đó. Đọc lại thật kỹ đi.', 'So bản vẽ với ảnh lúc 14 giờ 20. Có món đã đổi chỗ, mà bản vẽ lại đặt ở chỗ mới.', 'Vào Suy luận, chọn “Cái bàn viết”. Ghim bản vẽ ngôi nhà, lời chị Ngân về chỗ kê bàn viết, và lần đứng thử ở hiên nhà trước.'] },
{ until: 'huong6', h: ['Gốc của chuyện này nằm ở năm 1996. Hỏi người đã ngồi trên chiếc ghe đêm đó.', 'Bà Hường là một trong năm người được cứu. Cái nút trên dây ghe sẽ làm bà nhớ lại.', 'Gặp bà Hường, hỏi đêm lụt năm 1996 ai chèo ghe tới cứu bà.'] },
{ until: 'q9', h: ['Đêm đó có một chiếc ghe mà hai công việc. Xem ai làm việc nào, lúc nào.', 'Cuốn sổ hàng ghi từ 1 giờ sáng ông Thạnh chở đồ sứ. Còn người cứu bà Hường thì cột ghe bằng cái nút hai tai.', 'Vào Suy luận, chọn “Ông Lành”. Ghim cuốn sổ hàng, lời bà Hường về người chèo ghe, và chiếc ghe cũ.'] },
{ until: 'anhxom', h: ['Ông Lành còn vợ và con gái. Tìm xem mặt mũi họ ra sao.', 'Bà Hường là người xóm cũ, bà còn giữ một tấm ảnh.', 'Vào Phòng kho, bấm “Rương của bà Hường”.'] },
{ until: 'onggiay', h: ['Nhìn kỹ món cô gái trong ảnh đeo trên cổ. Có người còn giữ một món y như vậy.', 'Bây giờ mình khám được phòng 3 rồi.', 'Vào Phòng 3, bấm “Ống đựng bản vẽ”.'] },
{ until: 'lylich', h: ['Giống nhau chưa đủ. Phải có giấy tờ.', 'Tôi có nhờ công an thị xã tra giúp, anh Tín vừa đem về.', 'Vào Gian giữa, bấm “Phong bì của công an thị xã”.'] },
{ until: 'q10', h: ['Năm 1996 cô gái mười tám tuổi. Tính xem bây giờ cô bao nhiêu tuổi.', 'Tấm ảnh, chiếc ghe gỗ nhỏ và tờ giấy của công an thị xã đều nói về một người.', 'Vào Suy luận, chọn “Cô Quyên”. Ghim ảnh xóm Chùa, chiếc ghe gỗ nhỏ trên ống bản vẽ, và giấy tờ của hai người khách.'] },
{ until: 'sodo', h: ['Trong phòng 3 còn một món phải đọc. Cô ấy sẽ lấy món đó ra để cãi.', 'Người đo nhà thì phải ghi số đo ở đâu đó.', 'Vào Phòng 3, bấm “Bàn vẽ”.'] },
{ until: 'vettay', h: ['Bản vẽ vẽ bằng bút chì. Chỗ nào bút chì đã tẩy thì giấy vẫn còn dấu.', 'Muốn thấy dấu tẩy thì phải soi tờ giấy ra chỗ có nắng.', 'Vào Phòng 3, bấm “Cửa kính”.'] },
{ until: 'bathu', h: ['Có người gửi thư cho ông Thạnh mà không ký tên. Mình phải đọc được mấy lá thư đó.', 'Trong sọt giấy phòng ông Thạnh có cái phong bì rỗng. Thư từ trong nhà này đều qua tay chị Ngân.', 'Vào Phòng ông Thạnh, bấm “Sọt giấy”. Rồi gặp chị Ngân, hỏi lá thư trong phong bì đâu rồi.'] },
{ until: 'quyen2', h: ['Người nào trong nhà này cũng phải được hỏi: tới đây làm gì, từ bao giờ.', 'Có một người khách mình chưa hỏi hết.', 'Gặp cô Quyên, hỏi cô tới đây làm việc gì.'] },
{ until: 'huong5', h: ['Cô Quyên nói ngồi trong phòng suốt. Có ai tới gõ cửa phòng cô không?', 'Trong nhà này ai cũng được bà Hường bưng đồ ăn tới tận nơi.', 'Gặp bà Hường, hỏi đêm qua bà có đem đồ ăn thức uống tới phòng ai không.'] },
{ until: 'alibi', h: ['Sáu người, xét từng người một. Ai cũng phải có người khác làm chứng.', 'Lời bà Hường về một tiếng ngồi cúng dùng được cho năm người. Người còn lại thì bà có tới gõ cửa.', 'Vào Suy luận, mở Bảng giờ. Với năm người, ghim lời bà Hường ngồi cúng cùng lời khai thật của họ hoặc lời anh Huy. Riêng anh Huy thì thêm sàn phòng ông Thạnh. Với cô Quyên, chọn lời khai không đúng, ghim hai lần bà Hường tới phòng 3 và bản vẽ.'] },
{ until: 'end', h: ['Đủ rồi đó. Vào Suy luận, mở phần Buộc tội.', 'Phải nói được ai, qua sân bằng cách nào, lúc mấy giờ, bằng vật gì. Rồi đưa ra hai bằng chứng: một cho thấy người đó đã vào phòng, một cho thấy vì sao.', 'Cô Quyên, đi trên cái bục đang nổi, khoảng 22 giờ 20, con cá đồng. Bằng chứng: cái bàn viết trong bản vẽ, và giấy tờ của hai người khách.'] },
];

const sai = {
  who: {
    ngan: 'Chị Ngân nói điện thoại với chồng tới 22 giờ 39, máy còn ghi. Phòng 1 không có cửa ra hiên, mà người ngồi ở gian giữa chỉ thấy chị đi ngang lúc 23 giờ 05.',
    huy: 'Anh Huy ở dưới nước từ 22 giờ 08 tới 22 giờ 50. Người đầy bùn mà bước vào phòng ông Thạnh thì phải để lại dấu.',
    dau: 'Chú Đấu ngồi cạnh bà Hường từ 22 giờ 05 tới 23 giờ 10, anh Huy ở dưới còn nghe tiếng chú ho. Hồi chiều chú cũng không rời chỗ kéo đồ.',
    huong: 'Bà Hường ngồi cúng với chú Đấu từ 22 giờ 05 tới 23 giờ 10. Anh Huy ở dưới tầng trệt nghe tiếng bà khấn suốt.',
    dinh: 'Phòng 2 không có cửa ra hiên. Ông Định chỉ ra gian giữa năm phút để xin nước nóng, và có hai người thấy ông vào lại phòng.',
    nguoila: 'Hai bên sân là tường cao, rêu trên đầu tường còn nguyên. Đi từ ngoài phố vào thì phải qua gian giữa, mà hai người ngồi ở đó không thấy ai lạ.',
  },
  cach: {
    boi: 'Bơi thì phải ướt, mà nước đêm đó đầy bùn đỏ. Sàn phòng ông Thạnh không có một vệt nước lụt nào.',
    ghe: 'Đáy ghe thủng một lỗ bằng miệng tô. Ghe rộng 1,20 m, cửa ra sân chỉ rộng 0,90 m.',
    thang: 'Thang dài 3,20 m, tấm ván dài nhất 2,50 m. Hai cái hiên cách nhau 4,40 m.',
    mai: 'Ngói cũ giẫm lên là bể, mà không viên nào bể. Rêu trên đầu tường cũng còn nguyên.',
  },
  vat: {
    chuong: 'Vết thương tròn và nhẵn, không có cạnh. Miệng chuông thì có cạnh, và cái chuông vẫn còn nằm trên bàn.',
    den: 'Đèn dầu cháy tới cạn ngay trên bàn. Cầm đèn mà đánh thì dầu phải đổ, đèn phải tắt.',
    go: 'Gỗ đẽo ra thì có cạnh, mà nhẹ. Vết thương thì tròn, nhẵn, do một vật nặng.',
  },
  gio: {
    early: '{t} thì sớm quá. 22 giờ ông Thạnh còn gõ chuông, và tới 22 giờ 05 cả sáu người còn ngồi nghe hết bản tin.',
    late: '{t} thì muộn quá. 22 giờ 25 bà Hường nghe một cái tõm nặng ngoài sân. Lúc đó hung thủ đã xong việc và đang trên đường về.',
  },
  again: '“Khoan đã,” chị Hạ nói, tay gấp dở một chiếc thuyền giấy. “Đừng đoán nữa. Kể lại đêm qua cho tôi nghe đi, từ đầu tới cuối. Chỗ nào kể không trôi thì mình xem lại chỗ đó.”',
};

module.exports = { hints, sai };
