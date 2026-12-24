// SPOILERS. Scenes, chapters, deductions, alibi board, accusation, hints. The showdown and the ending are in doichat.js.
const M = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };

const scenes = [
{ id: 'sanphoi', n: 'Sân phơi', ch: 1, x: 45, y: 71, lab: 'b',
  intro: 'Sân rộng, phủ cát dày tới mắt cá. Bốn cái giàn xếp thành hàng, trên giàn phơi hàng mộc, tức là đồ đất đã nặn xong mà chưa nung. Giàn thứ ba nằm nghiêng. Chú Mẫn đã cắm bốn cây tre, giăng dây quanh chỗ đó.',
  spots: [
  { x: 46, y: 88, l: 'Người nằm dưới giàn phơi', t: 'Bác sĩ Đoan vừa khám xong. Ông đưa bạn tờ biên bản rồi nói: “Cán bộ đọc đoạn cuối trước đi.”', g: ['khamnghiem'],
    more: [{ l: 'Xem chiếc áo', g: ['aobay'] }, { l: 'Xem hai bàn tay', g: ['taybay'] }, { l: 'Xem đôi dép', g: ['depbay'] }, { l: 'Lục túi quần', g: ['chiabay'] }] },
  { x: 52, y: 64, l: 'Giàn phơi đổ', t: 'Chú Mẫn đỡ một đầu giàn lên cho bạn nhìn vào bên dưới.', g: ['gianphoi'] },
  { x: 30, y: 86, l: 'Chỗ cát dưới đầu', t: 'Chú Mẫn quỳ xuống, lấy que tre gạt lớp cát ra từng chút một.', g: ['catsan'] },
  { x: 76, y: 84, l: 'Vệt trên mặt cát', t: 'Có một vệt dài chạy ngang sân, cúi thấp mới thấy rõ.', g: ['vetbanh'] },
  { x: 16, y: 70, l: 'Đống tô rơi dưới đất', t: 'Hơn hai chục cái tô chưa nung rơi khỏi giàn. Chúng nằm nối nhau thành một hàng dài, chỉ bể có bốn cái.\n\n“Giàn sụm thì đồ phải văng tứ tung,” chú Mẫn nói. “Nằm gọn vầy là có người nghiêng cái giàn từ từ cho đồ tuột xuống, rồi mới kéo đổ.”' },
  { x: 8, y: 46, l: 'Lán thợ ở rìa sân', t: 'Lán lợp lá, ba bên không vách, kê hai cái chõng tre. Chị Năm Thắm ngủ lại đây mỗi khi xưởng đốt lò.\n\nTừ chõng nhìn ra thấy được cả sân phơi. Dưới chõng có một cái giỏ đan phủ khăn.' }] },

{ id: 'nhatren', n: 'Nhà trên', ch: 1, x: 19, y: 60, lab: 'b',
  intro: 'Nhà ba gian, cột gỗ, nền gạch tàu. Gian giữa là bàn thờ. Gian bên là buồng khách, đêm qua ông Kỳ ngủ ở đó. Cuối hiên có một lối đi lợp mái, chạy sang buồng khuôn rồi ra tới miệng lò. Người trong nhà ngồi rải rác ngoài hiên, không ai nói với ai.',
  spots: [
  { x: 24, y: 30, l: 'Tờ giấy dán trên cột', t: 'Trên cột gỗ dán một tờ giấy kẻ ô, ghi ai đốt lò giờ nào.', g: ['bangca'] },
  { x: 50, y: 74, l: 'Bàn nước buồng khách', t: 'Ba cái tách, một bình thủy, một cây đèn dầu và một khoanh nhang muỗi cháy dở.', g: ['bantra'] },
  { x: 74, y: 40, l: 'Buồng ngủ của ông Kỳ', t: 'Một cái giường, một cái vali nhỏ đã đóng, một đôi giày để ngay ngắn dưới chân giường.', g: ['depky'] },
  { x: 30, y: 86, l: 'Thềm nhà trên', t: 'Thềm xi măng, chỗ cả nhà để dép. Chú Mẫn đã giăng dây ngang thềm.\n\n“Sáu giờ mười tui tới, tui giăng dây liền,” chú nói. “Từ lúc đó không ai đụng vô mấy đôi dép này.”',
    more: [{ l: 'Coi giày dép chú Mẫn đã gom lại', needs: 'dauchanho', g: ['depkhac'] }, { l: 'Lật đế đôi dép của anh Chương', needs: 'depkhac', g: ['depchuong'] }] },
  { x: 88, y: 90, l: 'Sau bếp', t: 'Con chó vện buộc vào gốc mít, dây dài chừng hai mét. Từ đây nó thấy cả lối đi ra sân phơi.\n\nCạnh đó là cái lu hứng nước mưa, nước đầy tới miệng.',
    more: [{ l: 'Nhờ chú Mẫn hỏi quanh xóm về cơn mưa đêm qua', g: ['muadem'] }] },
  { x: 66, y: 92, l: 'Lối ra ngõ', t: 'Ngõ đất chạy từ sân nhà trên ra đường cái, dài chừng hai trăm mét. Nhà bà Mười ở ngay đầu ngõ, nhà chú Tám cách đó ba căn.\n\nĐi bộ vào xưởng thì chỉ có lối này. Phía sông thì có bến đò.',
    more: [{ l: 'Nhờ chú Mẫn hỏi bà Mười', needs: 'ch3', g: ['bamuoi'] }, { l: 'Lật đế đôi dép của chú Tám', needs: 'depkhac', g: ['deptam'] }] }] },

{ id: 'lo', n: 'Lò bầu', ch: 1, x: 71, y: 50, lab: 'r',
  intro: 'Lò bầu nằm dọc triền đất, gồm ba bầu nối nhau như ba cái mu rùa úp. Lửa vẫn đang cháy, đứng xa chục bước còn thấy nóng. Trưa nay đóng lò.',
  spots: [
  { x: 28, y: 64, l: 'Miệng lò và cuốn sổ lò', t: 'Cuốn sổ treo trên cái đinh cạnh miệng lò, bìa cháy sém một góc. Chú Tám giở tới trang đêm qua rồi đưa bạn.', g: ['solo'],
    more: [{ l: 'Soi kỹ nét chữ từng dòng', needs: 'ch3', g: ['netchu'] }, { l: 'Lật lại trang đêm đầu của mẻ lò', needs: 'ch3', g: ['solodem1'] }] },
  { x: 14, y: 36, l: 'Đống củi', t: 'Củi tràm chẻ nhỏ, bó bằng dây chuối, xếp mười bó một chồng. Đây là củi dành cho ca đêm qua, còn lại một mớ chưa đốt.',
    more: [{ l: 'Cùng chú Mẫn đếm lại đống củi', needs: 'ch3', g: ['demcui'] }] },
  { x: 75, y: 49, l: 'Lỗ nhòm bầu sau', t: 'Một lỗ nhỏ bằng đồng xu trên vách bầu sau, bịt bằng mẩu gạch. Chú Tám khều mẩu gạch ra, ánh lửa vàng cam hắt lên mặt bạn. Bên trong có ba cái chóp đất nhỏ đứng thành hàng.',
    more: [{ l: 'Hỏi chú Tám mấy cái chóp đất đó là gì', needs: 'ch3', g: ['con7'] }] },
  { x: 85, y: 84, l: 'Quạt thổi và cầu dao', t: 'Quạt điện đặt dưới gầm miệng lò để thổi gió vào, dây chạy lên cầu dao trên cột. Quạt đang chạy, kêu ro ro.',
    more: [{ l: 'Nhờ chú Mẫn hỏi trạm điện về lúc mất điện đêm qua', needs: 'solo', g: ['tramdien'] }] }] },

{ id: 'buongkhuon', n: 'Buồng khuôn', ch: 2, shut: 'Buồng khuôn nằm ở đầu kia sân phơi, cửa mở toang như mọi ngày. Bạn chưa có lý do gì để vào đó.',
  x: 43, y: 32, lab: 't', alt: { needs: 'tukhuon', suffix: '-mo' },
  intro: 'Phòng gạch, mái tôn, cửa không khóa bao giờ. Ở đây người ta lọc đất sét và đúc khuôn thạch cao. Nền xi măng, chính giữa có một cái rãnh thoát nước. Mùi thạch cao hăng và khô.',
  spots: [
  { x: 20, y: 56, l: 'Bể lọc đất', t: 'Bể xây sát vách, nước đất sánh như sữa đặc. Chú Mẫn cúi xuống, rọi đèn dọc theo mép bể.', g: ['beloc'] },
  { x: 50, y: 86, l: 'Rãnh thoát nước', t: 'Rãnh chạy giữa nền, đậy nắp gang. Bạn ngồi xuống nhìn cho gần.', g: ['ranh'],
    more: [{ l: 'Xem cái vòi nước ở góc', g: ['voinuoc'] }, { l: 'Soi nền nhà chung quanh rãnh', needs: 'ch3', g: ['dauchanho'] }] },
  { x: 92, y: 46, l: 'Xô thạch cao', t: 'Xô nhựa xanh để cạnh bàn đổ khuôn.', g: ['thungho'],
    more: [{ l: 'Nhờ chú Mẫn đo bàn tay cả nhà', needs: ['ch3', 'thungho'], g: ['cobantay'] }] },
  { x: 78, y: 40, l: 'Bàn đổ khuôn', t: 'Bàn gỗ dày, mặt bàn loang lổ thạch cao. Trên bàn có một cái tô.', g: ['tododang'] },
  { x: 18, y: 80, l: 'Góc để bao thạch cao', t: 'Hai cái bao dựa vách, một cao một thấp. Cạnh cửa có một đống bột thạch cao đổ từ lâu, giẫm lên kêu lạo xạo.', g: ['baothachcao'] },
  { x: 62, y: 22, l: 'Tủ khuôn', t: 'Tủ gỗ hai cánh cao tới trần. Chú Mẫn kéo thử: khóa. Ổ khóa còn nguyên, không có vết cạy.\n\n“Phải có chìa, cán bộ. Phá ra thì uổng cái tủ.”',
    more: [{ l: 'Mở bằng cái chìa trong túi quần ông Bảy', needs: 'chiabay', g: ['tukhuon'] }, { l: 'Lật cuốn sổ khuôn treo trong tủ', needs: 'tukhuon', g: ['sokhuon'] }] },
  { x: 94, y: 88, l: 'Góc khuất sau buồng khuôn', needs: 'ch3', t: 'Lối sau buồng khuôn hẹp, cỏ mọc cao, không ai có việc gì phải ra đây. Vậy mà cỏ lại bị giẫm thành lối.', g: ['hungam'] }] },

{ id: 'khocui', n: 'Nhà kho củi', ch: 2, shut: 'Nhà kho củi ở cuối sân, chất củi và đồ nghề. Để lát nữa.', x: 85, y: 72, lab: 'b',
  intro: 'Nhà kho lợp tôn, ba bên vách ván, chất củi dự trữ và đồ nghề của xưởng. Cửa kho nhìn thẳng ra miệng lò, cách chừng ba chục bước.',
  spots: [
  { x: 30, y: 40, l: 'Cái võng mắc ngay cửa', t: 'Võng dù xanh, mắc giữa hai cột. Bạn sờ thử lòng võng.', g: ['vongnghia'] },
  { x: 11, y: 44, l: 'Sau cánh cửa kho', t: 'Mấy cái móc đóng vào ván, treo nón lá, bao tay và một cái áo mưa.', g: ['aomua'] },
  { x: 70, y: 80, l: 'Xe rùa dựng sau kho', t: 'Xe rùa dựng nghiêng vào vách. Cả xưởng chỉ có một chiếc này.', g: ['xerua'] },
  { x: 28, y: 70, l: 'Đống đất sét', t: 'Đất sét ủ thành đống cao quá đầu, phủ bao tải cho khỏi khô. Phía sau đống đất tối om, vừa đủ một người lách vào.', g: ['ketgo'] },
  { x: 46, y: 46, l: 'Chồng củi dự trữ', t: 'Củi dự trữ xếp thành dãy, còn chừng tám chục bó. Chú Tám nói mẻ này đốt hết bốn trăm mấy chục bó.' }] },

{ id: 'phongbay', n: 'Buồng ông Bảy', ch: 3, sub: 1, x: 19, y: 60, lab: 'l',
  intro: 'Buồng nhỏ sát chái nhà trên, kê một cái giường tre, một cái rương và một bàn con. Trên bàn là bộ đồ nghề: dao chuốt, bàn xoay tay, mấy cây bút lông. Đồ đạc ít mà món nào cũng để đúng chỗ.',
  spots: [
  { x: 26, y: 40, l: 'Dưới gối', t: 'Dưới gối có một cuốn sổ bìa cứng, gáy đã long.', g: ['sotaybay'] },
  { x: 42, y: 66, l: 'Gầm giường', t: 'Dưới gầm giường có mấy cái lọ hỏng và một gói giấy báo.', g: ['tomau'] },
  { x: 86, y: 60, l: 'Cái rương', t: 'Trong rương có hai bộ đồ bà ba, một cái radio, một xấp ảnh cũ. Một tấm chụp đám thợ đứng trước lò mới xây, năm 1979. Ông Bảy đứng ngoài cùng bên trái, trẻ măng.\n\nĐứng giữa là anh ruột ông, chủ lò đời trước, tay quàng vai một thằng bé chừng mười ba tuổi.' },
  { x: 62, y: 36, l: 'Bàn đồ nghề', t: 'Một cái khay nhỏ đựng mười mấy mẩu men thử, mẩu nào cũng dán nhãn.\n\nNhãn có hai kiểu chữ: chữ xấu mà thẳng hàng của ông Bảy, và chữ đẹp của một người khác.' }] },

{ id: 'phonggiay', n: 'Phòng giấy', ch: 3, sub: 1, x: 19, y: 60, lab: 'l',
  intro: 'Phòng làm việc của xưởng, liền vách nhà trên. Có một cái bàn, một cái ghế, một tủ hồ sơ và một cái quạt bàn. Trên tường treo tấm ảnh ông chủ lò đời trước.',
  spots: [
  { x: 44, y: 57, l: 'Ngăn kéo bàn', t: 'Ngăn kéo không khóa. Giấy tờ kẹp thành từng xấp, xấp nào cũng ghi nhãn.', g: ['giayno', 'bienlai'] },
  { x: 26, y: 36, l: 'Sổ thu chi', t: 'Ba cuốn sổ dày, bìa bọc giấy xi măng. Chữ nhỏ, đều, dễ đọc.', g: ['sosach'] },
  { x: 14, y: 70, l: 'Ngăn kéo dưới cùng', t: 'Ngăn này kẹt, phải kéo mạnh. Bên trong không có giấy tờ xưởng, chỉ có một cuốn sổ bìa da đã sờn và một hộp thiếc đựng men thử.', g: ['sotaychuong'] },
  { x: 76, y: 28, l: 'Tấm ảnh trên tường', t: 'Ảnh chụp năm 1984. Ông chủ lò đời trước đứng cạnh một cái bình men nâu cao ngang ngực, tay đặt lên miệng bình. Góc ảnh có dòng chữ: “Bình lớn nhất lò Hữu Thành làm được.”\n\nChú Mẫn nhìn tấm ảnh rồi nói nhỏ: “Cái bình đó anh Hai Chương chuốt hồi mười tám tuổi. Cả ấp ai cũng biết, mà tấm hình thì không ghi.”' }] },

{ id: 'hotro', n: 'Hố tro và bờ sông', ch: 3, shut: '“Vệt bánh xe có vòng qua ngoài đó, tui cho người canh rồi,” chú Mẫn nói. “Mà hố tro thì rộng, mình phải biết tìm thứ gì đã.”', x: 80, y: 22, lab: 'b',
  intro: 'Sau lò, tro đổ xuống một cái hố cạn trên bờ, lâu lâu người ta xúc đi bón ruộng. Tro còn ướt vì mưa đêm qua. Bờ sông cách đó mười bước, nước đang lên.',
  spots: [
  { x: 26, y: 80, l: 'Hố tro', t: 'Tro ướt nhão, đi lên lún tới mắt cá. Mặt tro phẳng, trừ một chỗ gần mép hố: chỗ đó tro tơi ra, như mới bị xới lên.\n\nChú Mẫn xắn quần lội xuống, thọc tay vào.', g: ['manhkhuon'] },
  { x: 84, y: 52, l: 'Bến đò', t: 'Bến lát ván, cọc tre, có hai chiếc ghe buộc ở đây.', g: ['benso'] },
  { x: 50, y: 60, l: 'Bờ sông', t: 'Chú Mẫn nhìn mực nước rồi nhìn đồng hồ.\n\n“Chiều nay nước tràn vô hố tro, cán bộ. Để tới mai thì trôi hết.”' }] },
];

const chapters = [
{ n: 1, t: 'Cái giàn phơi', x: [
  'Đò cập bến Bến Chùa lúc 7 giờ 20 sáng thứ Bảy, 21 tháng 7 năm 2007. Trời còn mát. Trên bờ, khói lò bốc thẳng lên.',
  'Đêm qua, tại xưởng gốm Hữu Thành, ông Trần Hữu Lạc chết dưới một giàn phơi đổ. Ông 64 tuổi, là thợ cả của lò, người trong ấp gọi là ông Bảy. Một người thợ tìm thấy ông lúc 5 giờ 35 sáng.',
  '“Trông như tai nạn, cán bộ,” chú Mẫn, công an viên xã, nói nhỏ trong lúc dẫn bạn lên bờ. “Giàn phơi đó lung lay cả tháng nay, ai cũng biết. Mà bác sĩ Đoan khám xong thì biểu tui gọi cán bộ huyện xuống liền.”',
  'Trưa nay xưởng đóng lò. Chiều nay đò của viện kiểm sát tới chở thi thể đi, và nước sông sẽ tràn lên bờ. Bạn có một ngày.',
], g: ['duongdi'] },
{ n: 2, t: 'Màu của thạch cao', x: [
  'Vậy là ông Bảy không chết ở sân phơi. Có người chở ông tới đó bằng xe rùa, sau khi mưa tạnh, rồi kéo đổ một cái giàn lên người ông.',
  '“Vậy thì ổng chết ở đâu?” chú Mẫn hỏi. Quanh cái sân này có buồng khuôn, có lò, có kho củi, có nhà trên.',
  '“Phải là chỗ có xi măng, cán bộ,” chú nói. “Vết sau gáy ổng có bột xi măng.”',
] },
{ n: 3, t: 'Ba đợt củi', x: [
  'Ông Bảy chết trong buồng khuôn, bên bể lọc đất, trong lúc hai tay đang ôm một thùng khuôn.',
  'Sau đó có người xối nước rửa nền, xếp mấy cái khuôn trở vào tủ, rồi chở ông ra sân phơi. Chú Mẫn đã làm thử từng việc và coi đồng hồ: một mình thì ít nhất hai mươi lăm phút.',
  '“Đêm đốt lò thì cả xưởng thức, cán bộ,” chú gấp sổ lại. “Vậy mà hỏi ai cũng nói mình ở chỗ khác.”',
  '“Còn cái lò nữa. Lò phải có người bỏ củi suốt đêm. Hồi nãy chú Tám cứ càm ràm là đêm qua lửa yếu.”',
], g: ['lamthu'] },
{ n: 4, t: 'Cái tô trong sách', x: [
  'Bạn đã biết đêm qua ai ở trong buồng khuôn. Nhưng biết tên thôi thì chưa đủ để buộc tội. Người ta sẽ hỏi bạn: vì sao?',
  'Một giờ sáng, ông Bảy ôm mấy cái khuôn đi đâu? Và vì sao có người thà dựng hiện trường giả chứ không để ai hỏi câu đó?',
  'Chú Mẫn đưa bạn ca nước. “Hồi nãy con Lụa đứng ngoài cửa hai lần rồi bỏ đi,” chú nói. “Hình như nó muốn nói gì mà nó sợ.”',
] },
];

// The answer is judged first. wrongs: a reply for each wrong option, never naming the right one. miss: only for a right answer.
const questions = [
{ id: 'q1', ch: 1, n: 'Có phải giàn phơi đổ làm ông Bảy chết không?',
  p: 'Ai cũng tin giàn phơi đổ đè chết ông. Hãy so vết thương với cái giàn.',
  ans: { opts: [['co', 'Phải, giàn đổ đè chết ông'], ['khong', 'Không, ông chết vì chuyện khác'], ['khong-biet', 'Chưa nói được']], ok: ['khong'] },
  need: [['khamnghiem'], ['gianphoi', 'catsan']], extra: ['aobay', 'taybay', 'tham1', 'depbay'],
  miss: ['Cần có kết luận của người đã khám nghiệm.', 'Còn phải xem chính cái giàn, hoặc chỗ cát dưới đầu ông.'],
  wrongs: { co: 'Vết sau gáy ông thẳng cạnh, trong vết có bột xi măng. Mép ván giàn phơi thì tròn và dính đất sét. Hai thứ đó không khớp nhau.', 'khong-biet': 'Biên bản khám nghiệm tả vết thương rất kỹ. Hãy đọc lại, rồi nhìn mép ván của cái giàn.' },
  g: ['s1'], done: 'Ông Bảy chết trước. Sau đó có người kéo đổ giàn phơi lên người ông cho giống tai nạn.' },

{ id: 'q2', ch: 1, n: 'Ông Bảy tới sân phơi bằng cách nào?', after: 'q1',
  p: 'Ông không chết ở đây. Vậy ông tới đây bằng cách nào? Hãy nhìn mặt cát.',
  ans: { opts: [['tu', 'Tự đi bộ ra sân'], ['xe', 'Có người chở bằng xe rùa'], ['khieng', 'Hai người khiêng ra']], ok: ['xe'] },
  need: [['vetbanh'], ['depbay', 'catsan']], extra: ['muadem', 'xerua', 'gianphoi', 's1', 'khamnghiem'],
  miss: ['Trên mặt cát có dấu vết cho biết ông tới đây bằng cách nào. Bạn chưa ghim dấu vết ấy.', 'Còn phải chứng minh ông không tự đi ra. Hãy xem lại đôi dép ông mang, hoặc chỗ cát dưới đầu ông.'],
  wrongs: { tu: 'Tự đi ra thì dép ông phải dính cát. Đế dép ông không có một hạt nào.', khieng: 'Hai người khiêng thì chỉ có dấu chân. Trên mặt cát còn có một dấu khác, sâu hơn nhiều.' },
  g: ['s2'], open: 2, openNeeds: ['q1'], done: 'Có người chở ông Bảy ra sân phơi bằng chiếc xe rùa của xưởng, sau khi mưa tạnh lúc 1 giờ 35.' },

{ id: 'q3', ch: 2, n: 'Ông Bảy chết ở đâu?',
  p: 'Vết sau gáy có bột xi măng. Trên lưng áo có thạch cao đông cứng, in một hàng vạch cách nhau 2 cm. Tìm xem trong xưởng chỗ nào vừa có xi măng, vừa có vật in ra được hàng vạch ấy.',
  ans: { opts: [['sanphoi', 'Sân phơi'], ['buongkhuon', 'Buồng khuôn'], ['lo', 'Miệng lò'], ['khocui', 'Nhà kho củi'], ['nhatren', 'Nhà trên'], ['hotro', 'Hố tro sau lò']], ok: ['buongkhuon'] },
  need: [['aobay'], ['ranh'], ['beloc']], extra: ['depbay', 'khamnghiem', 'voinuoc', 'taybay', 'baothachcao', 'thungho'],
  miss: ['Cần có cái áo, chỗ thạch cao in hàng vạch.', 'Hàng vạch trên áo là do vật gì in lên? Bạn chưa ghim vật đó.', 'Vết thương sau gáy là do đập vào đâu? Bạn chưa ghim chỗ đó.'],
  wrongAns: 'Chỗ này không có vật gì in ra được hàng vạch cách nhau 2 cm, cũng không có mép xi măng nào cạnh thẳng.',
  wrongs: { sanphoi: 'Cát dưới đầu ông sạch, và ở câu trước bạn đã biết ông được chở tới sân. Chỗ ông chết là chỗ khác.' },
  g: ['s3'], done: 'Ông Bảy chết trong buồng khuôn. Gáy ông đập vào mép bể lọc đất, rồi ông nằm ngửa trên nắp rãnh cho tới khi thạch cao cứng lại.' },

{ id: 'q4', ch: 2, n: 'Một giờ sáng, ông Bảy vào buồng khuôn làm gì?', after: 'q3',
  p: 'Tìm xem trong buồng khuôn có gì bị động tới, và hai tay ông lúc đó đang ôm vật gì.',
  ans: { opts: [['do', 'Đổ khuôn cho kịp sáng'], ['lay', 'Lấy mấy cái khuôn ra khỏi tủ'], ['tron', 'Trốn mưa'], ['gap', 'Hẹn gặp ai đó']], ok: ['lay'] },
  need: [['tukhuon'], ['ketgo'], ['taybay']], extra: ['sokhuon', 'chiabay', 'tham2', 'sotaybay', 'khamnghiem'],
  miss: ['Cần xem mấy cái khuôn cất trong buồng khuôn có còn đủ không.', 'Ông đang ôm một vật nặng. Vật đó bây giờ ở đâu? Bạn chưa ghim nó.', 'Vì sao ông ngã mà không chống tay? Bạn chưa ghim đầu mối cho câu này.'],
  wrongs: { do: 'Người đang đổ khuôn thì hai tay không ôm một vật nặng. Hãy xem lại hai vệt bầm trên cẳng tay ông.', tron: 'Trốn mưa thì không cần ôm theo vật nặng. Hãy xem lại hai vệt bầm trên cẳng tay ông.', gap: 'Có thể ông có gặp ai đó, nhưng lúc ấy hai tay ông đang ôm một vật nặng. Ông vào đây là để làm một việc.' },
  g: ['s5'], open: 3, openNeeds: ['q3'], done: 'Ông Bảy lấy bốn cái khuôn ra khỏi tủ, xếp vào thùng gỗ, và đang ôm thùng bằng cả hai tay thì ngã.' },

{ id: 'q6', ch: 3, n: 'Lò bị bỏ trong ca của ai?',
  p: 'Lò củi phải bỏ củi hai mươi phút một lần. Hãy đếm lại củi, xem mấy cái côn, rồi so với sổ lò.',
  ans: { opts: 'people', ok: ['chuong'] },
  need: [['demcui'], ['solo', 'bangca']], extra: ['con7', 'netchu', 'solodem1', 'tam2', 'tam4', 'tam5', 'tramdien', 'nghia2'],
  miss: ['Cần chứng minh là lò có lúc không ai bỏ củi. Hãy đếm lại đống củi, coi có khớp với sổ không.', 'Còn phải biết lúc đó là ca của ai. Có hai tờ giấy cho biết chuyện này.'],
  wrongAns: 'Lúc lò thiếu củi, bỏ củi không phải là việc của người này. Hãy xem lại ai ký tên ở mấy dòng sổ sau một giờ sáng.',
  g: ['s7'], done: 'Lò lỡ ba đợt củi, từ 1 giờ 20 tới 2 giờ, trong ca của anh Hai Chương. Ba dòng sổ của ba đợt ấy là ghi bù.' },

{ id: 'q7', ch: 3, n: 'Dấu dép trên nền buồng khuôn là của ai?',
  p: 'Nền buồng khuôn bị xối nước, còn lại một lớp thạch cao mỏng in dấu dép. Hãy soi nền chung quanh rãnh, rồi so với giày dép cả nhà. Chú Mẫn đã gom giày dép lại, để ngoài thềm nhà trên.',
  ans: { opts: 'people', ok: ['chuong'] },
  need: [['dauchanho'], ['depchuong'], ['deptam']], extra: ['depkhac', 'sau4', 'depky', 'chuong7', 'nghia4', 'thungho', 'cobantay'],
  miss: ['Cần có chính cái dấu in trên nền.', 'Cần có đôi dép in ra dấu ấy. Phải lật đế lên mà so.', 'Trong nhà có hai đôi cùng cỡ. Phải lật đế đôi kia mà loại nó ra thì mới chắc.'],
  wrongAns: 'Giày dép của người này không khớp. Dấu trên nền là dép rọ cỡ 42, đế trái có miếng vá vuông.',
  g: ['s8'], done: 'Dấu dép là của anh Hai Chương. Nó in lúc lớp thạch cao còn ướt, tức là ngay sau khi nền bị xối nước trong đêm.' },

{ id: 'q5', ch: 3, n: 'Sau khi ông Bảy ngã, ai khóa tủ khuôn lại?', after: 'q7',
  p: 'Sáng nay tủ khuôn khóa, ổ khóa không bị cạy. Tìm xem xưởng có mấy cái chìa, và lúc đó mỗi cái ở đâu.',
  ans: { opts: 'people', ok: ['chuong'] },
  need: [['sau3'], ['chiabay'], ['tukhuon']], extra: ['sokhuon', 'chuong2', 'aobay'],
  miss: ['Cần hỏi cho ra xưởng có mấy cái chìa. Người chủ xưởng biết chuyện này.', 'Còn cái chìa ông Bảy giữ thì sao? Có ai lấy nó ra dùng được không?', 'Cần có chính cái tủ, để biết nó bị khóa trước hay sau khi xô thạch cao đổ.'],
  wrongAns: 'Người này không giữ chìa tủ khuôn. Xưởng chỉ có hai cái, một cái đang nằm trong túi quần người chết.',
  g: ['s6'], open: 4, openNeeds: ['q6', 'q7'], done: 'Chìa của ông Bảy bị thạch cao bịt cứng trong túi quần. Người khóa tủ sau đó phải dùng chìa thứ hai, là chìa của anh Hai Chương.' },

{ id: 'q8', ch: 4, n: 'Ông Bảy chết lúc mấy giờ?',
  p: 'Tìm hai mốc giờ chắc chắn. Mốc thứ nhất: lần cuối có người thấy ông còn sống, cộng thêm thời gian ông đi bộ và xếp khuôn vào thùng. Mốc thứ hai: lúc ông được chở qua sân, trừ đi thời gian ông nằm yên cho thạch cao kịp cứng trên lưng.',
  ans: { type: 'time', min: M('00:30'), max: M('02:30'), ok: [M('01:12'), M('01:30')] },
  need: [['nghia2'], ['tham4'], ['khamnghiem', 'aobay', 'thungho']], extra: ['muadem', 'vetbanh', 'duongdi', 'lamthu', 'tramdien', 'gianphoi'],
  miss: ['Cần có lời của người cuối cùng thấy ông Bảy còn sống.', 'Cần có lời của người thấy chiếc xe rùa đi qua sân.', 'Cần có thứ cho biết thạch cao trên lưng ông bao lâu thì cứng, hoặc tờ giấy bác sĩ ghi khoảng giờ ông chết.'],
  early: 'Giờ này sớm quá. Sau lần cuối có người thấy ông Bảy còn sống, ông còn phải đi bộ tới buồng khuôn, mở tủ, lót rơm, xếp bốn cái khuôn vào thùng. Tờ “Chú Mẫn làm thử” ghi rõ việc xếp khuôn mất mấy phút.',
  late: 'Giờ này muộn quá. Lúc xe rùa đi qua sân thì thạch cao trên lưng ông đã cứng. Trước đó ông phải nằm yên một chỗ ít nhất hai mươi phút.',
  g: ['s4'], done: 'Ông Bảy chết trong khoảng 1 giờ 12 tới 1 giờ 30, rất có thể là ngay trong mười ba phút cả xóm mất điện.' },

{ id: 'q9', ch: 4, n: 'Cái tô “thế kỷ XVII” trong sách ảnh ra từ đâu?',
  p: 'Trong lòng cái tô ấy có một đường gân nổi. Tìm xem vật gì in ra đường gân đó.',
  ans: { opts: [['vot', 'Đồ cổ vớt dưới biển'], ['khuon9', 'Khuôn số 9 của xưởng Hữu Thành'], ['lokhac', 'Một lò gốm khác trong vùng'], ['khongbiet', 'Không xác định được']], ok: ['khuon9'] },
  need: [['sachanh'], ['manhkhuon'], ['hungam', 'tomau']], extra: ['sokhuon', 'sotaybay', 'thubaotang', 'ky4', 'tododang'],
  miss: ['Cần có trang sách in cái tô đó. Chị Lụa đang giữ một thứ mà chị chưa dám đưa.', 'Cần có vật đã in ra đường gân. Đêm qua có người đem giấu nó.', 'Cần thêm một cái tô mới làm, tìm được trong xưởng, có cùng đường gân ấy.'],
  wrongs: { vot: 'Đồ cổ dưới biển thì sao lại có đường gân giống hệt mấy cái tô mới ra lò tháng này?', lokhac: 'Lò khác thì không làm ra được đúng đường gân ấy, ở đúng chỗ ấy. Hãy so nó với mấy cái tô tìm được trong xưởng.', khongbiet: 'Xác định được. Đường gân trong lòng tô giống như dấu vân tay: hãy tìm xem còn cái tô nào có đường gân y như vậy.' },
  g: ['s9'], done: 'Cái tô trong sách ảnh làm ở Bến Chùa, từ khuôn số 9, rồi ngâm bùn muối cho giống đồ vớt dưới sông biển.' },

{ id: 'q10', ch: 4, n: 'Ai làm ra mấy món đồ giả ấy?', after: 'q9',
  p: 'Chuyện này có giấy tờ: sổ khuôn, biên nhận, biên lai trả nợ. Ghép lại sẽ thấy ai làm, bán cho ai, và tiền đi đâu.',
  ans: { opts: 'people', ok: ['chuong'] },
  need: [['sokhuon'], ['biennhan', 'ky4', 'sau6'], ['bienlai', 'sosach']], extra: ['giayno', 'hungam', 'sotaychuong', 'sau5', 'chuong8', 'sachanh'],
  miss: ['Cần có cuốn sổ ghi ai mượn khuôn số 9.', 'Cần có giấy tờ hoặc lời khai về chuyện mua bán với ông Kỳ.', 'Còn tiền bán đồ thì đi đâu? Giấy tờ trong phòng giấy sẽ cho biết.'],
  wrongs: { ky: 'Ông Kỳ có dính vào chuyện này, nhưng ông là người mua. Người làm ra mấy món ấy là người khác.' },
  wrongAns: 'Giấy tờ không chỉ về người này. Hãy đọc lại chữ ký trong sổ khuôn và cái tên viết tắt trong tờ biên nhận.',
  g: ['s10'], done: 'Người mượn khuôn số 9 mười một lần, người được gọi là T.H.C trong biên nhận, và người đem bốn mươi lăm triệu tiền mặt đi trả nợ là cùng một người: Trần Hữu Chương.' },
];

const board = { t0: '00:30', t1: '03:00', a: '01:12', b: '01:55', needs: 'q8',
  lock: 'Muốn xem lại lời khai thì phải biết cần xem khoảng giờ nào. Hãy trả lời câu “Ông Bảy chết lúc mấy giờ?” trước.',
  t: 'Ông Bảy chết trong khoảng 1 giờ 12 tới 1 giờ 30. Gần 2 giờ thì ông đã nằm ở sân phơi. Vậy từ 1 giờ 12 tới 1 giờ 55, mỗi người ở đâu, và ai làm chứng cho họ?',
  legend: { s: 'khoảng giờ người đó khai', w: 'khoảng giờ cần xem' } };

// wrong: the reply when the pinned cards say the opposite of the verdict chosen
const alibis = [
{ who: 'sau', ok: true, claim: 'Uống trà ở bàn nước lúc cúp điện, rồi vào buồng nằm tới gần ba giờ.', seg: [['01:12', '02:50']],
  need: [['sau1'], ['lua2']], extra: ['bantra', 'tramdien', 'ky3', 'cobantay', 'depkhac'],
  miss: ['Cần có lời khai của chính bà.', 'Từ lúc có điện lại thì ai biết bà ở trong buồng? Cần có lời của người ngồi ngay trước cửa.'],
  wrong: 'Chị Lụa ngồi trước cửa buồng tới hai giờ mười, không thấy bà đi ra. Hai lời khai ấy khớp nhau.',
  done: 'Lúc mất điện bà ngồi chung bàn với hai người. Sau đó bà vào buồng, mà chị Lụa ngồi ngay trước cửa tới 2 giờ 10. Đầu gối bà yếu, đi còn phải vịn, đẩy sao nổi chiếc xe chở nặng.' },

{ who: 'lua', ok: true, claim: 'Ngồi ở bàn nước tới hai giờ mười rồi vào ngủ với bà Sáu.', seg: [['01:12', '02:10']],
  need: [['lua2'], ['bantra', 'ky3']], extra: ['sau1', 'cobantay', 'depkhac'],
  miss: ['Cần có lời khai của chị.', 'Cần có thứ chứng minh chị ngồi đó lâu vậy: khoanh nhang trên bàn, hoặc lời của người nghe thấy chị.'],
  wrong: 'Khoanh nhang cháy đúng sáu mươi phút, và ông Kỳ nằm trong buồng còn nghe tiếng chị soạn đồ. Mấy thứ ấy khớp với lời chị.',
  done: 'Khoanh nhang đốt lúc mất điện cháy một vòng rưỡi, tức sáu mươi phút. Ông Kỳ nằm trong buồng nghe chị soạn đồ tới gần hai giờ. Chị ngồi đó thật.' },

{ who: 'ky', ok: true, claim: 'Uống trà lúc cúp điện, sau đó về buồng nằm.', seg: [['01:12', '02:10']],
  need: [['ky3', 'sau1'], ['lua2']], extra: ['depky', 'tham6', 'bantra', 'benso', 'depkhac', 'cobantay', 'baothachcao'],
  miss: ['Cần có lời khai về lúc mất điện, của ông hoặc của người ngồi cùng.', 'Từ lúc có điện lại thì ai biết ông ở trong buồng? Cần có lời của người ngồi ngay trước cửa.'],
  wrong: 'Chị Lụa ngồi trước cửa buồng ông tới hai giờ mười, còn nghe ông ngáy. Lời ấy khớp với lời ông.',
  done: 'Lúc mất điện ông ngồi với hai người. Sau đó ông về buồng, chị Lụa ngồi ngay trước cửa tới 2 giờ 10, còn nghe ông ngáy. Thạch cao trên giày ông là bột cũ ngả vàng, dính từ chiều.' },

{ who: 'tam', ok: true, claim: 'Ngủ ở nhà từ một giờ tới gần ba giờ, chỉ có vợ làm chứng.', seg: [['01:20', '01:35']],
  first: 'Chú Tám khai ngủ một mạch ở nhà, mà chỉ có vợ chú làm chứng. Phải làm cho chú nói thật đã, rồi mới xét được.',
  claim2: ['tam3', 'từ 1 giờ 20 ngồi với bà Mười tới lúc tạnh mưa.'],
  need: [['bamuoi', 'tam3'], ['deptam', 'cobantay']], extra: ['muadem', 'dauchanho', 'thungho', 'depkhac'],
  miss: ['Cần có lời của người đã ngồi với chú ngoài đầu ngõ.', 'Chú mang dép cùng cỡ với dấu trong buồng khuôn. Phải có thứ cho thấy dấu ấy không phải của chú: đế dép, hoặc bàn tay chú.'],
  wrong: 'Bà Mười ngồi với chú tới lúc tạnh mưa. Đế dép chú, bàn tay chú đều không khớp với dấu trong buồng khuôn.',
  done: 'Từ 1 giờ 20 tới 1 giờ 35 chú ngồi với bà Mười ngoài đầu ngõ. Đế dép chú khâu dây kẽm, còn bàn tay phải thì cụt một đốt ngón út. Không dấu nào trong buồng khuôn là của chú.' },

{ who: 'tham', ok: true, claim: 'Ngủ trong lán thợ suốt đêm, không thấy gì.', seg: [['01:12', '03:00']],
  first: 'Chị Thắm khai là ngủ suốt và không thấy gì. Phải làm cho chị kể ra chuyện chị giấu đã, rồi mới xét được.',
  claim2: ['tham4', 'gần 2 giờ đứng ở cửa lán, thấy một người đẩy xe rùa qua sân, rồi nghe cái rầm.'],
  need: [['tham4'], ['depkhac', 'cobantay']], extra: ['vetbanh', 'muadem', 'dauchanho', 'thungho', 'gianphoi'],
  miss: ['Cần có lời khai thật của chị.', 'Không ai làm chứng cho chị, nên phải so dấu vết: cỡ dép, hoặc cỡ bàn tay.'],
  wrong: 'Dấu dép trong buồng khuôn cỡ 42, dấu bàn tay trên xô dài 19,5 cm. Dép và bàn tay chị Thắm đều nhỏ hơn.',
  done: 'Không ai làm chứng cho chị, nhưng dấu vết thì loại được chị: chị mang dép cỡ 36, bàn tay dài 17 cm. Chị giấu chuyện vì lúc đó đang lấy hai cái tô hàng dạt.' },

{ who: 'nghia', ok: true, claim: 'Ngồi cạnh anh Chương ở miệng lò suốt ca.', seg: [['01:10', '02:30']],
  first: 'Lời Nghĩa khai giống hệt lời anh Chương, gần như từng chữ. Phải làm cho cậu nói thật đã, rồi mới xét được.',
  claim2: ['nghia2', 'ngủ võng trong nhà kho củi từ 1 giờ 10 tới 2 giờ 30.'],
  need: [['nghia2'], ['vongnghia', 'depkhac', 'cobantay']], extra: ['nghia3', 'demcui', 'muadem', 'dauchanho', 'thungho'],
  miss: ['Cần có lời khai thật của cậu.', 'Cần có thứ chứng minh lời ấy: cái võng, cỡ dép, hoặc cỡ bàn tay của cậu.'],
  wrong: 'Khoảng khô trên cái võng ướt cho thấy có người nằm đó đúng lúc trời mưa. Nó khớp với lời cậu.',
  done: 'Cái võng ướt mưa có một khoảng khô hình người nằm co, đúng như lời cậu. Dép cậu cỡ 39, bàn tay dài 17,5 cm, không khớp dấu nào. Nhưng cậu ngủ rồi thì cũng không làm chứng cho ai được.' },

{ who: 'chuong', ok: false, claim: 'Ở miệng lò suốt ca một giờ tới ba giờ.', seg: [['01:00', '03:00']],
  need: [['demcui', 'con7', 'netchu'], ['nghia2'], ['dauchanho', 'cobantay', 'depchuong']], extra: ['solo', 'solodem1', 'tam2', 'tam5', 'tramdien', 'tham4', 'thungho', 'nghia4', 'chuong1', 'chuong6', 'deptam'],
  miss: ['Cần có thứ chứng minh lò bị bỏ: đống củi, mấy cái côn, hoặc nét chữ trong sổ.', 'Cần có lời khai thật của người trực cùng ca.', 'Cần có dấu vết của anh ta trong buồng khuôn: dấu dép, đế dép, hoặc bàn tay.'],
  wrong: 'Anh ta khai ngồi ở miệng lò suốt ca. Vậy sao lò lại lỡ ba đợt củi, và sao dấu của anh ta lại nằm trong buồng khuôn?',
  done: 'Từ 1 giờ 10 không còn ai thấy anh ta. Lò lỡ ba đợt củi giữa ca của anh. Dấu dép và dấu bàn tay trong buồng khuôn đều khớp với anh.' },
];

const accuse = {
  needs: ['q8', 'q9', 'q10'],
  lock: 'Buộc tội là phải nói được cả giờ chết lẫn lý do. Hãy trả lời hết các câu hỏi trước đã.',
  who: [['nguoila', 'Một người từ ngoài vào'], ['khongai', 'Không ai cả, đó là tai nạn']],
  places: [['sanphoi', 'Sân phơi'], ['buongkhuon', 'Buồng khuôn'], ['lo', 'Miệng lò'], ['khocui', 'Nhà kho củi'], ['nhatren', 'Nhà trên'], ['hotro', 'Hố tro sau lò']],
  means: [['mepbe', 'Mép bể lọc đất'], ['van', 'Tấm ván của giàn phơi'], ['cay', 'Một khúc gỗ'], ['da', 'Hòn đá hay viên gạch']],
  ok: { who: 'chuong', place: 'buongkhuon', time: [M('01:12'), M('01:30')], means: 'mepbe' },
  cards: {
    noi: { l: 'Bằng chứng về nơi ông Bảy chết', short: 'bằng chứng về nơi ông Bảy chết', ok: ['aobay', 'ranh', 'beloc', 's3'], no: '“{c}” chưa cho biết ông Bảy ngã ở đâu. Cần một vật chứng cho thấy vết trên người ông là do chỗ nào trong xưởng gây ra.' },
    dongco: { l: 'Bằng chứng về động cơ', short: 'bằng chứng về động cơ', ok: ['sachanh', 'manhkhuon', 'biennhan', 'thubaotang', 'sotaybay', 'tham2', 's9', 's10'], no: '“{c}” chưa cho biết vì sao có người muốn chặn ông Bảy lại đêm đó.',
      nos: { giayno: 'Món nợ cho biết vì sao có người cần tiền, chưa cho biết vì sao ông Bảy phải chết.', bienlai: 'Biên lai cho biết có người lo trả nợ, chưa cho biết vì sao ông Bảy phải chết.', sosach: 'Sổ thu chi cho biết xưởng không có tiền, chưa cho biết vì sao ông Bảy phải chết.' } },
  },
  again: '“Đoán hoài thì cũng có lúc trúng, mà người ta cãi một câu là mình cứng họng,” chú Mẫn nói. Chú cất hai bằng chứng bạn đã chọn trở lại Sổ tay. “Cán bộ nghĩ lại từ đầu rồi hãy chọn.”',
  before: 'Trước một giờ sáng thì sớm quá. Một giờ năm vẫn còn người thấy ông Bảy cầm đèn pin đi ngang.',
  mid: '{t} thì hơi sớm. Một giờ năm còn có người thấy ông Bảy. Từ lúc đó ông phải đi bộ hai phút, rồi mất năm phút xếp bốn cái khuôn vào thùng.',
  after: '{t} thì muộn quá. Gần hai giờ đã có người thấy chiếc xe rùa đi qua sân, mà trước đó ông Bảy phải nằm yên ít nhất hai mươi phút cho thạch cao kịp cứng trên lưng.',
  place: '{p} không có mép xi măng nào cạnh thẳng, cũng không có vật gì in ra được hàng vạch cách nhau 2 cm.',
  meansNo: 'Vết sau gáy thẳng cạnh, trong vết có bột xi măng. Vật bạn chọn không để lại một vết như vậy.',
  whoNo: {
    sau: 'Bà Sáu ngồi ở bàn nước lúc mất điện, sau đó vào buồng, chị Lụa ngồi ngay trước cửa. Đầu gối bà yếu, không đẩy nổi chiếc xe chở nặng.',
    tam: 'Từ 1 giờ 20 tới lúc tạnh mưa, chú Tám ngồi với bà Mười ngoài đầu ngõ. Bàn tay phải chú cụt một đốt, còn dấu tay trên xô thì đủ năm ngón.',
    tham: 'Chị Thắm mang dép cỡ 36, bàn tay dài 17 cm. Dấu để lại đêm đó lớn hơn nhiều.',
    nghia: 'Lúc trời mưa Nghĩa nằm võng trong kho củi, khoảng khô trên võng còn đó. Dép cậu cỡ 39, bàn tay cũng nhỏ hơn dấu tay trên xô.',
    ky: 'Lúc mất điện ông Kỳ ngồi với hai người, sau đó về buồng, chị Lụa ngồi ngay trước cửa. Thạch cao trên giày ông là bột cũ ngả vàng, dính từ chiều.',
    lua: 'Chị Lụa ngồi ở bàn nước tới hai giờ mười. Khoanh nhang cháy đúng sáu mươi phút, và ông Kỳ nằm trong buồng nghe chị soạn đồ.',
    nguoila: 'Người lạ đi vào thì con chó sủa tới sáng, mà đêm đó nó chỉ sủa mấy tiếng rồi nín. Bà Mười ngồi ngay đầu ngõ cũng không thấy ai đi vào.',
    khongai: 'Tai nạn không lau mép bể, không xối nước rửa nền, không khóa tủ khuôn lại, và không đẩy xe rùa qua sân sau khi mưa tạnh.',
  },
  final: require('./doichat.js').final,
};

const hints = [
{ until: 'khamnghiem', h: ['Đừng vội tin chuyện tai nạn. Cứ coi người chết trước đã.', 'Bác sĩ Đoan đang đứng ở sân phơi, tay cầm tờ biên bản.', 'Vào Sân phơi, bấm vào chỗ người nằm dưới giàn phơi.'] },
{ until: 'aobay', h: ['Còn mấy thứ trên người ông Bảy mà cán bộ chưa coi.', 'Lưng áo ông dính thứ gì trắng trắng, mà sân phơi thì đâu có thứ đó.', 'Ở Sân phơi, chỗ người nằm, bấm tiếp “Xem chiếc áo”.'] },
{ until: 'q1', h: ['Cán bộ thử so vết thương với cái giàn phơi coi có khớp không.', 'Vết sau gáy thẳng cạnh, có xi măng. Giàn phơi thì bằng gỗ, mép tròn, dính đất sét.', 'Vào Suy luận, trả lời “Không”, ghim biên bản khám nghiệm với cái giàn phơi (hoặc chỗ cát dưới đầu).'] },
{ until: 'vetbanh', h: ['Mưa xong thì mặt cát phẳng lì. Có gì đi qua là in lại.', 'Có một vệt dài chạy ngang sân, cúi thấp mới thấy.', 'Vào Sân phơi, bấm vào “Vệt trên mặt cát”.'] },
{ until: 'q2', h: ['Ông không tự đi ra sân thì phải có gì chở ông ra.', 'Vệt trên cát là của xe một bánh. Còn dép ông thì không dính hạt cát nào.', 'Vào Suy luận, chọn “Có người chở bằng xe rùa”, ghim vệt bánh xe với đôi dép (hoặc chỗ cát dưới đầu).'] },
{ until: 'ranh', h: ['Hàng vạch trên áo cách nhau 2 cm. Trong xưởng có gì giống vậy?', 'Coi dưới nền buồng khuôn đi cán bộ.', 'Vào Buồng khuôn, bấm vào “Rãnh thoát nước”.'] },
{ until: 'beloc', h: ['Vết sau gáy có bột xi măng. Trong buồng khuôn, cái gì xây bằng xi măng mà cao ngang hông?', 'Cái bể lọc đất đó. Mép bể có nẹp sắt.', 'Vào Buồng khuôn, bấm vào “Bể lọc đất”.'] },
{ until: 'q3', h: ['Cần ba thứ khớp nhau: hàng vạch trên áo, vật in ra hàng vạch, và chỗ gáy đập vào.', 'Cả ba đều nằm trong một căn phòng.', 'Vào Suy luận, chọn Buồng khuôn, ghim chiếc áo, cái rãnh và cái bể lọc đất.'] },
{ until: 'tukhuon', h: ['Trong buồng khuôn có một thứ đang khóa. Chìa thì cán bộ có thể đã thấy rồi.', 'Lúc lục túi quần ông Bảy, mình có tìm thấy một cái chìa.', 'Lục túi quần ông Bảy ở Sân phơi, rồi vào Buồng khuôn, bấm “Tủ khuôn” và mở bằng cái chìa đó.'] },
{ until: 'ketgo', h: ['Ông Bảy ngã mà không chống tay. Hai tay ông đang ôm vật gì?', 'Vật đó chắc bị giấu rồi. Kho củi có nhiều góc tối lắm.', 'Vào Nhà kho củi, bấm vào “Đống đất sét”.'] },
{ until: 'q4', h: ['Coi trong tủ khuôn thiếu cái gì, cái nào nằm sai chỗ.', 'Ngăn số 9 trống, ba cái khuôn khác nằm sai ngăn, và trong kho củi có một cái thùng gỗ.', 'Vào Suy luận, chọn “Lấy mấy cái khuôn ra khỏi tủ”, ghim tủ khuôn, thùng gỗ và hai bàn tay ông Bảy.'] },
{ until: 'demcui', h: ['Chú Tám nói đêm qua lửa yếu. Lửa yếu thì chỉ có thiếu củi.', 'Sổ ghi đốt bao nhiêu bó, mình đếm lại coi còn bao nhiêu.', 'Vào Lò bầu, bấm “Đống củi” rồi chọn đếm lại với tui.'] },
{ until: 'q6', h: ['Củi dư mà sổ ghi đốt rồi. Vậy có người ghi mà không bỏ củi.', 'Coi mấy dòng sổ sau một giờ sáng là của ai.', 'Vào Suy luận, chọn anh Hai Chương, ghim đống củi với sổ lò (hoặc bảng phân ca).'] },
{ until: 'dauchanho', h: ['Nền buồng khuôn bị xối nước. Nước rút rồi thì còn lại gì?', 'Còn một lớp thạch cao mỏng. Ai giẫm lên lúc nó ướt là in dấu.', 'Vào Buồng khuôn, bấm “Rãnh thoát nước” rồi chọn “Soi nền nhà chung quanh rãnh”.'] },
{ until: 'q7', h: ['Có cỡ dép, có miếng vá. Giờ đi so với giày dép cả nhà thôi. Tui gom hết ra thềm nhà trên rồi.', 'Có hai đôi cỡ 42. Phải lật đế hai đôi lên coi.', 'Vào Suy luận, chọn anh Hai Chương, ghim dấu dép trên nền, đế dép của anh Chương và đế dép của chú Tám. Đế dép của chú Tám thì coi ở “Lối ra ngõ”.'] },
{ until: 'q5', h: ['Tủ khuôn sáng nay khóa, mà ổ khóa không bị cạy. Hỏi coi xưởng có mấy cái chìa.', 'Bà Sáu biết chuyện chìa. Còn cái chìa trong túi quần ông Bảy, cán bộ đọc kỹ lại coi lấy nó ra được không.', 'Vào Suy luận, chọn anh Hai Chương, ghim lời bà Sáu về hai cái chìa, cái chìa trong túi quần ông Bảy và cái tủ khuôn.'] },
{ until: 'nghia2', h: ['Út Nghĩa khai giống hệt anh Chương. Giống quá thì cũng lạ.', 'Trong kho củi có một thứ cho biết lúc mưa Nghĩa nằm ở đâu.', 'Gặp Út Nghĩa, hỏi về ca trực, rồi Đối chất câu đó với cái võng trong nhà kho củi.'] },
{ until: 'tham4', h: ['Từ lán thợ nhìn ra thấy hết sân phơi. Vậy mà chị Thắm nói không thấy gì.', 'Vệt bánh xe chạy ngang ngay trước cửa lán chị.', 'Gặp chị Năm Thắm, hỏi đêm qua ngủ ở đâu, rồi Đối chất câu đó với vệt bánh xe.'] },
{ until: 'q8', h: ['Ai là người cuối cùng thấy ông Bảy còn sống? Ai thấy chiếc xe rùa đi qua?', 'Nghĩa thấy ông lúc 1 giờ 05, rồi ông còn đi bộ, xếp khuôn mất bảy phút. Chị Thắm thấy xe rùa lúc gần 2 giờ, mà trước đó ông phải nằm yên hai chục phút.', 'Vào Suy luận, kéo giờ về khoảng 1 giờ 15, ghim lời Nghĩa về cái võng, lời chị Thắm về xe rùa, và biên bản khám nghiệm.'] },
{ until: 'q9', h: ['Trong lòng cái tô ở trang 44 có một đường gân. Đường gân đó từ đâu mà có?', 'Chị Lụa đang giữ cuốn sách đó trong phong bì. Còn vật in ra đường gân thì nằm dưới hố tro.', 'Vào Suy luận, chọn “Khuôn số 9 của xưởng Hữu Thành”, ghim trang sách, bao mảnh khuôn dưới hố tro, và cái tô trong hũ ngâm (hoặc cái tô dưới gầm giường).'] },
{ until: 'q10', h: ['Làm ăn thì phải có giấy tờ. Coi lại sổ khuôn, biên nhận, tiền trả nợ.', 'Sổ khuôn ghi ai mượn khuôn. Biên nhận ghi ông Kỳ mua của ai. Biên lai ghi ai đem tiền đi trả.', 'Vào Suy luận, chọn anh Hai Chương, ghim sổ khuôn, biên nhận của ông Kỳ và ba tờ biên lai trả nợ.'] },
{ until: 'alibi', h: ['Bảy người, bảy lời khai. Có ba người phải làm cho họ nói thật trước đã.', 'Chú Tám, chị Thắm, Út Nghĩa ai cũng giấu một chuyện riêng, mà không chuyện nào là chuyện giết người.', 'Vào Suy luận, mở Bảng giờ. Chú Tám thì đối chất bằng lời bà Mười, chị Thắm bằng vệt bánh xe, Nghĩa bằng cái võng.'] },
{ until: 'end', h: ['Đủ rồi đó cán bộ. Vào Suy luận, mở Buộc tội.', 'Phải nói được ai, ở đâu, lúc mấy giờ, vết thương do vật gì, và đưa ra hai bằng chứng.', 'Anh Hai Chương, buồng khuôn, khoảng 1 giờ 15, mép bể lọc đất. Bằng chứng về nơi: chiếc áo. Bằng chứng về động cơ: trang sách ảnh.'] },
];

module.exports = { board, scenes, chapters, questions, alibis, accuse, hints, ...(({ truth, ending }) => ({ truth, ending }))(require('./doichat.js')) };
