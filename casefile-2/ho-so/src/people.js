// SPOILERS. topics: q = what the player asks, a = the answer, gives = card ids, needs = card ids or 'ch2'
// breaks: put a card against one of their own statements. show: reaction to a card put in front of them.
// m = which drawn expression to show: binh (calm), canh (guarded), dong (shaken), vo (broken).
const people = [

{ id: 'sau', n: 'Bà Sáu Chiêu', full: 'Nguyễn Thị Chiêu, 63 tuổi', role: 'Chủ lò gốm Hữu Thành', bio: 'Góa chồng sáu năm. Cầm tiền, cầm sổ, cầm cả cái lò.', claim: 'Ngồi uống trà với ông Kỳ và chị Lụa lúc cúp điện.',
  hello: 'Bà ngồi ở bậc cửa nhà trên, nhìn ra sân phơi. Tóc chưa búi. Thấy bạn, bà đứng dậy, phủi tay vào vạt áo rồi mới chào.', m: 'canh',
  topics: [
    { id: 't1', q: 'Đêm qua bà ở đâu, làm gì?', a: '“Tui kể từ đầu nghen cán bộ.”', gives: ['sau1'], m: 'binh' },
    { id: 't2', q: 'Nhà bà có nuôi chó không?', a: '“Có. Con vện.”', gives: ['sau2'], m: 'binh' },
    { id: 't3', q: 'Tủ khuôn ai giữ chìa?', a: '“Chìa hả?” Bà hỏi lại, rồi hiểu ra là câu hỏi thật.', gives: ['sau3'], m: 'canh' },
    { id: 't4', q: 'Sáng nay nghe chị Thắm la, ai chạy ra trước?', a: '“Tui chạy ra trước.”', gives: ['sau4'], m: 'binh' },
    { id: 't5', q: 'Ông Bảy với nhà bà là thế nào?', a: '“Chú Bảy là em chồng tui. Chồng tui mất, chú ở lại giữ lò, không lấy đồng lương nào hơn thợ.”\n\n“Chú với tui không hạp. Chú lo cái danh của lò, tui lo cái bụng của thợ. Hai chuyện đó hay đá nhau.”\n\n“Mà chú thương thằng Chương như con. Hồi nhỏ nó theo chú suốt.”', m: 'binh' },
    { id: 't6', q: 'Xưởng đang nợ nần gì không?', needs: 'giayno', a: '“Cán bộ coi giấy rồi hả.”', gives: ['sau5'], m: 'vo' },
    { id: 't7', q: 'Bà nghĩ ai làm chuyện này?', a: '“Tui nghĩ không ai làm hết. Giàn phơi đổ thì đổ.”\n\nBà im một lát rồi nói thêm, nhỏ hơn: “Mà nếu có ai, thì tui chỉ biết trong nhà này có một người lạ. Ông Kỳ.”\n\n“Nói vậy chớ tui cũng không tin. Ổng mua hàng của tui mấy năm rồi.”', m: 'canh' },
  ],
  breaks: [
    { on: 'sau5', with: ['bienlai', 'biennhan'], a: '“Tờ này…”\n\nBà cầm lên, đọc lại một lần nữa dù bà đã đọc rồi.', gives: ['sau6'], m: 'vo',
      near: { sosach: '“Sổ sách thì tui không rành bằng nó. Nó ghi sao tui coi vậy.”' } },
  ],
  show: {
    aobay: '“Thạch cao…” Bà sờ vào mảng cứng trên vai áo. “Cái vằn này tui coi quen mà tui không nhớ ra.”',
    khamnghiem: 'Bà không đọc hết. Bà đọc tới dòng nói về máu sau gáy ông Bảy thì đặt tờ giấy xuống và ngồi im rất lâu.',
    giayno: '“Giấy đó tui ký. Cán bộ muốn hỏi gì thì hỏi, nhưng đừng hỏi trước mặt thợ.”',
    xerua: '“Xe rùa mới rửa hả? Lạ thiệt. Cái xe đó quanh năm đóng đất, tui chưa thấy ai rửa nó bao giờ.”',
    sachanh: 'Bà lật trang 44, nhìn cái tô rất lâu. “Tô này… tô này giống đồ nhà mình.” Rồi bà ngừng, và không nói thêm câu nào.',
  },
  no: ['Bà cầm lên xem, rồi trả lại. “Cái này tui không biết.”', 'Bà lắc đầu. “Cán bộ hỏi thợ thì đúng hơn hỏi tui.”'] },

{ id: 'chuong', n: 'Anh Hai Chương', full: 'Trần Hữu Chương, 41 tuổi', role: 'Quản lý xưởng, con trai bà Sáu', bio: 'Coi kho, coi sổ, coi thợ. Người duy nhất trong xưởng viết chữ đẹp.', claim: 'Ở miệng lò suốt ca một giờ tới ba giờ, có Út Nghĩa ngồi cùng.',
  hello: 'Anh đang ngồi chẻ lạt ở hiên kho, tay làm đều đặn. Anh đứng dậy, kéo cái ghế đẩu ra mời bạn ngồi, rồi tự ngồi xuống bậc thềm thấp hơn.', m: 'binh',
  topics: [
    { id: 't1', q: 'Đêm qua anh trực ca nào?', a: '“Ca một giờ tới ba giờ.”', gives: ['chuong1'], m: 'binh' },
    { id: 't2', q: 'Tối qua anh có vào buồng khuôn không?', a: '“Không.”', gives: ['chuong2'], m: 'canh' },
    { id: 't3', q: 'Tám giờ rưỡi tối chú Bảy gọi anh ra sau bếp. Chuyện gì vậy?', needs: 'tham2', a: '“À.”\n\nAnh đặt con dao xuống.', gives: ['chuong3'], m: 'canh' },
    { id: 't4', q: 'Khuôn số 9 là khuôn gì?', needs: 'sokhuon', a: '“Khuôn tô hoa dây. Cũ rồi.”', gives: ['chuong5'], m: 'canh' },
    { id: 't5', q: 'Tiền trả nợ cho má anh ở đâu ra?', needs: 'bienlai', a: '“Tui làm thì tui có tiền chớ cán bộ.”', gives: ['chuong4'], m: 'dong' },
    { id: 't6', q: 'Anh học nghề gốm với ai?', a: '“Chú Bảy. Năm tui tám tuổi chú cho tui nhồi đất.”\n\n“Mười tám tuổi tui chuốt được cái bình cao bảy tấc. Cha tui coi, rồi nói: thằng này tay khá, mà nhà mình cần người biết chữ hơn người biết chuốt.”\n\nAnh cười. “Từ đó tui ngồi ghi sổ. Hai mươi ba năm.”', m: 'binh' },
    { id: 't7', q: 'Theo anh thì đêm qua xảy ra chuyện gì?', a: '“Chú Bảy hay ra sân phơi ban đêm. Chú trở hàng mộc cho đều gió.”\n\n“Cái giàn thứ ba lung lay từ tháng trước. Tui tính thay chân mà chưa thay.” Anh nhìn xuống tay mình. “Tui có lỗi chuyện đó.”', m: 'binh' },
  ],
  breaks: [
    { on: 'chuong1', with: ['nghia2', 'nghia3'], a: '“Thằng Nghĩa nói nó ngủ hả?”\n\nAnh im một lúc hơi lâu.\n\n“Ừ. Nó ngủ. Tui biểu nó ngủ, tội nó, nó làm hai ca liền. Tui ngồi coi lò một mình tới ba giờ.”\n\n“Tui giấu chuyện đó vì má tui mà biết thì bả đuổi nó. Chứ tui có đi đâu đâu.”', gives: ['chuong6'], m: 'canh',
      near: { demcui: '“Củi thiếu thì chắc thằng Nghĩa xếp lộn số. Nó mới làm, nó đếm trật hoài.”', con7: '“Côn không ngã là tại cúp điện, quạt thổi tắt. Cán bộ hỏi chú Tám coi.”' } },
    { on: 'chuong2', with: ['dauchanho', 'depchuong'], a: 'Anh nhìn cái khuôn dấu dép rất lâu, lâu hơn mức một người vô can cần nhìn.\n\n“Dép tui thì đúng là dép tui. Mà sáng nay nghe la, tui chạy khắp xưởng. Tui có vô buồng khuôn ngó một cái. Giẫm nhằm chỗ đó thì cũng thường.”', gives: ['chuong7'], m: 'canh',
      near: { baothachcao: '“Thạch cao thì tui đụng cả ngày, cán bộ. Nghề tui mà.”' } },
    { on: 'chuong5', with: ['manhkhuon', 'sokhuon'], a: 'Anh cầm mảnh khuôn lên, lật qua lật lại, rồi đặt xuống đúng chỗ cũ.\n\n“Thì tui có xài khuôn đó. Xài đúc tô bán chớ gì. Khuôn trong tủ nhà tui, tui xài mắc gì phải xin phép ai.”', gives: ['chuong8'], m: 'dong',
      near: { hungam: '“Mấy cái hũ sau buồng khuôn hả? Ngâm đất. Đất ngâm lâu mới dẻo.”' } },
    { on: 'chuong4', with: ['sosach', 'sachanh'], a: '“Cán bộ tính tiền giùm tui hả.”\n\nAnh nói câu đó nhẹ, nhưng cổ anh đã đỏ lên.\n\n“Tui vay nóng của bạn bè. Vay rồi trả, trả rồi vay. Cán bộ muốn tên ai thì tui ghi ra.”\n\nAnh không ghi ra tên nào.', gives: ['chuong9'], m: 'dong' },
  ],
  show: {
    aobay: 'Anh nhìn mảng thạch cao trên vai áo. Tay anh để yên trên đầu gối, quá yên. “Chú Bảy đổ khuôn cả ngày hôm qua mà.”',
    khamnghiem: 'Anh đọc hết, chậm, như đọc một bản dự toán. Tới dòng cuối thì anh đọc lại lần nữa. “Nằm ngửa rồi mới sấp,” anh lặp lại. “Vậy à.”',
    tukhuon: '“Ngăn 9 trống thiệt. Chắc chú Bảy lấy ra coi.” Anh ngừng. “Chú là thợ cả, chú lấy gì thì lấy.”',
    chiabay: 'Anh nhìn cái chìa lấy từ túi quần chú ruột mình. Anh không nói gì cả.',
    hungam: '“Mấy cái hũ đó ngâm đất.” Anh trả lời nhanh hơn những câu khác.',
    tomau: 'Anh cầm cái tô lên bằng cả hai tay, theo kiểu người ta cầm đồ của mình. Rồi anh nhớ ra, và đặt nó xuống bàn. “Tô này ra lò tháng này. Hàng bán chợ.”',
    sotaychuong: '“Sổ men đó tui ghi chơi.” Anh với tay định cầm lại. “Mười mấy năm ghi chơi.”',
    con7: '“Côn số 7 chưa ngã thì tại cúp điện. Quạt tắt thì lửa xuống, ai làm lò cũng biết.”',
  },
  no: ['Anh xem kỹ, rồi trả lại, hai tay. “Cái này tui không rõ.”', 'Anh gật đầu như một người đang nghe báo cáo. “Rồi sao nữa cán bộ?”', '“Thứ này ở đâu ra vậy?” Anh hỏi, rồi tự trả lời: “Mà thôi, không phải việc của tui.”'] },

{ id: 'tam', n: 'Chú Tám Riềng', full: 'Nguyễn Văn Riềng, 49 tuổi', role: 'Thợ đốt lò, hai mươi năm', bio: 'Đốt lò giỏi nhất ấp. Vợ cấm rượu, chú uống giấu.', claim: 'Về nhà ngủ từ một giờ tới gần ba giờ.',
  hello: 'Chú ngồi xổm trước miệng lò, cầm cây sắt khều than. Mặt đỏ vì lửa, mắt đỏ vì thiếu ngủ. “Cán bộ đứng lui ra chút, nó phả ra nóng lắm.”', m: 'binh',
  topics: [
    { id: 't1', q: 'Đêm qua chú ở đâu?', a: '“Tui hả?”', gives: ['tam1'], m: 'canh' },
    { id: 't2', q: 'Chú nói tôi nghe về cái lò này đi.', needs: 'con7', a: '“Cán bộ hỏi trúng nghề tui rồi.”', gives: ['tam2'], m: 'binh' },
    { id: 't3', q: 'Sổ lò ghi lúc nào?', a: '“Ghi liền chớ lúc nào.”', gives: ['tam4'], m: 'binh' },
    { id: 't4', q: 'Chú gặp ông Bảy lần cuối lúc nào?', a: '“Chín giờ tối. Chú ra miệng lò, ngồi coi tui tiếp củi một đợt.”\n\n“Chú ngồi im, không nói gì hết. Lúc đứng dậy chú vỗ vai tui một cái.” Chú khều than mạnh hơn. “Hai chục năm chú chưa vỗ vai tui lần nào.”', m: 'binh' },
    { id: 't5', q: 'Anh Chương làm nghề ra sao?', a: '“Thằng Chương hả? Tay nó hơn tay tui, hơn xa. Men nó pha, cả tỉnh này không ai pha được.”\n\n“Mà bà Sáu bắt nó ngồi ghi sổ. Chủ lò mà, bả tính vậy.”\n\n“Hồi năm kia có ông thầy trên tỉnh xuống coi hàng, khen một cái bình. Cái bình đó nó chuốt. Bả nói là của xưởng. Nó đứng kế bên, nó cười.”', m: 'binh' },
  ],
  breaks: [
    { on: 'tam1', with: ['bamuoi'], a: 'Chú thở ra một hơi dài, buông cây sắt xuống đất.', gives: ['tam3'], m: 'vo',
      near: { solo: '“Sổ đó tui ghi tới một giờ. Sau một giờ là chữ thằng Chương, cán bộ coi nét là ra.”' } },
  ],
  show: {
    solo: 'Chú đưa cuốn sổ ra xa, nheo mắt. “Ba dòng này đẹp quá.” Chú gõ ngón tay lên trang giấy. “Đứng ở miệng lò mà viết đẹp vầy thì tui lạy.”',
    demcui: '“Thằng Nghĩa xếp 120 bó, tui đứng đó tui đếm.” Chú đếm lại trên đầu ngón tay. “Dư bốn bó. Bốn bó này ai ghi là đã đốt vậy?”',
    con7: '“Đó, cán bộ thấy chưa. Cái côn nó không biết nói dối.”',
    aobay: '“Thạch cao bao mới.” Chú nói ngay. “Thứ này trắng như bột gạo. Bao cũ thì vàng khè.”',
    xerua: '“Xe này hồi chiều còn đầy đất. Ai rửa chi vậy trời.”',
  },
  no: ['Chú nhìn qua rồi lắc đầu. “Tui chỉ biết lửa thôi cán bộ.”', '“Cái này tui có thấy đâu.” Chú quay lại khều than.'] },

{ id: 'tham', n: 'Chị Năm Thắm', full: 'Phạm Thị Thắm, 37 tuổi', role: 'Thợ chuốt, thợ vẽ men', bio: 'Ngủ lại lán thợ mỗi khi xưởng đốt lò. Mắt rất tinh.', claim: 'Ngủ trong lán thợ suốt đêm.',
  hello: 'Chị ngồi trong lán, trước mặt là một mâm hàng mộc chưa vẽ. Chị không vẽ. Chị cứ xoay cái bút lông trong tay.', m: 'canh',
  topics: [
    { id: 't1', q: 'Sáng nay chị thấy gì?', a: '“Tui thấy… ” Chị hít một hơi rồi kể.', gives: ['tham1'], m: 'dong' },
    { id: 't2', q: 'Đêm qua chị ngủ ở đâu?', a: '“Trong lán này. Tui ngủ ở đây suốt mẻ lò.”', gives: ['tham5'], m: 'canh' },
    { id: 't3', q: 'Tối qua chị có nghe gì ở sau bếp không?', a: '“Có.” Chị đặt cây bút xuống.', gives: ['tham2'], m: 'binh' },
    { id: 't4', q: 'Tối qua buồng khuôn thế nào?', needs: 'baothachcao', a: '“Tám giờ tối tui có vô.”', gives: ['tham3'], m: 'binh' },
    { id: 't5', q: 'Hồi chiều ông Kỳ có vào buồng khuôn không?', a: '“Có. Anh Hai dẫn ổng vô coi khuôn, chừng bốn giờ rưỡi chiều.”\n\n“Ổng đi giày da, giẫm ngay vũng thạch cao khô cạnh cửa. Tui nhớ vì ổng chửi quá trời, phủi hoài không sạch.”\n\n“Chỗ đó là bột bao cũ đổ ra từ năm ngoái, vàng khè.”', m: 'binh' },
  ],
  breaks: [
    { on: 'tham5', with: ['vetbanh', 'xerua'], a: 'Chị nhìn cái vệt bánh xe in trên cát rất lâu. Rồi chị lấy tay che mặt.', gives: ['tham4'], m: 'vo',
      near: { gianphoi: '“Giàn đó lung lay lâu rồi. Tui nói với anh Hai hai lần.”' } },
  ],
  show: {
    baothachcao: '“Bao mới tối qua còn nguyên, tui thề. Tui bước qua nó, tui nhớ.”',
    thungho: '“Trộn hồ mà để từ chiều tới sáng là bỏ.” Chị nói chắc nịch. “Hai chục phút là nó đặc, rót không được nữa. Ai nói thùng này trộn hồi chiều thì người đó chưa trộn hồ bao giờ.”',
    aobay: 'Chị nhìn mảng thạch cao, rồi nhìn đi chỗ khác. “Trắng. Bao mới.”',
    vetbanh: 'Chị nhìn nó, rồi nhìn bạn, rồi lại nhìn nó.',
    gianphoi: '“Giàn đó yếu thiệt. Mà nó yếu ở chân sau, nó phải sụm xuống. Sao nó lại ngã ra phía lối đi?”',
  },
  no: ['“Cái này tui không biết.” Chị cầm cây bút lên, xoay tiếp.', 'Chị lắc đầu, không nói.'] },

{ id: 'nghia', n: 'Út Nghĩa', full: 'Lê Trọng Nghĩa, 19 tuổi', role: 'Thợ học việc, vào xưởng được bảy tháng', bio: 'Cháu ngoại bà Mười đầu ngõ. Gầy, tay chai, nói nhỏ.', claim: 'Ngồi cạnh anh Chương ở miệng lò suốt ca.',
  hello: 'Cậu đứng dựa cột kho củi, hai tay giấu sau lưng. Bạn chưa hỏi gì cậu đã nói: “Dạ con không biết gì hết.”', m: 'canh',
  topics: [
    { id: 't1', q: 'Ca một giờ tới ba giờ em trực với ai?', a: '“Dạ với anh Hai.”', gives: ['nghia1'], m: 'canh' },
    { id: 't2', q: 'Củi ai xếp?', a: '“Dạ con. Bảy giờ tối con xếp xong 120 bó, chú Tám đứng đếm với con.”\n\n“Con xếp mười bó một chồng cho dễ đếm. Chú Tám biểu vậy.”', m: 'binh' },
    { id: 't3', q: 'Lúc mưa em ở đâu?', a: '“Dạ…” Cậu nhìn xuống chân. “Dạ ở miệng lò.”\n\n“Mưa to lắm. Mà lò có mái.”\n\nCậu nói xong thì nuốt nước miếng.', m: 'canh' },
    { id: 't4', q: 'Anh Hai với chú Bảy thế nào?', a: '“Dạ anh Hai kêu chú Bảy bằng chú, ngọt lắm. Chú Bảy thì ít nói.”\n\n“Hôm kia chú Bảy có hỏi con: mày có thấy anh Hai mày đem khuôn đi đâu không. Con nói không. Con nói thiệt mà.”', m: 'binh' },
  ],
  breaks: [
    { on: 'nghia1', with: ['vongnghia', 'demcui', 'con7'], a: 'Cậu nhìn cái võng ướt. Môi cậu run, rồi cậu ngồi thụp xuống đống củi và khóc.', gives: ['nghia2', 'nghia3'], m: 'vo' },
  ],
  show: {
    vongnghia: '“Dạ… dạ võng đó con hay nằm.” Cậu nói nhỏ dần. “Con hay nằm ban ngày.”',
    demcui: '“Con xếp đủ 120 bó. Con đếm ba lần. Con không có đếm trật đâu.” Cậu nói câu này to hơn mọi câu khác.',
    solo: '“Dạ con không biết chữ nhiều. Sổ anh Hai ghi.”',
    xerua: '“Xe rùa con đẩy mỗi ngày. Hôm qua con đẩy đất tới bốn giờ chiều, lúc đó nó còn dơ.”',
  },
  no: ['“Dạ con không biết.” Cậu lùi lại nửa bước.', 'Cậu nhìn cái vật trong tay bạn như nhìn một con rắn, rồi lắc đầu.'] },

{ id: 'ky', n: 'Ông Vũ Đình Kỳ', full: 'Vũ Đình Kỳ, 52 tuổi', role: 'Khách buôn đồ xưa ở Sài Gòn', bio: 'Áo sơ mi bỏ trong quần, kính gọng vàng. Mỗi tháng một chuyến ghe xuống Bến Chùa.', claim: 'Uống trà với bà Sáu và chị Lụa lúc cúp điện, sau đó về buồng ngủ.',
  hello: 'Ông ngồi ở bàn nước nhà trên, trước mặt là ly trà đã nguội. Ông đứng lên bắt tay bạn, tay khô và chắc. “Cán bộ cứ hỏi. Tôi còn ở đây tới chiều.”', m: 'binh',
  topics: [
    { id: 't1', q: 'Ông xuống Bến Chùa làm gì?', a: '“Mua hàng.”', gives: ['ky1'], m: 'binh' },
    { id: 't2', q: 'Tối qua ông và ông Bảy nói chuyện gì ngoài hiên?', a: '“Chuyện cuốn sách của tôi.”', gives: ['ky2'], m: 'canh' },
    { id: 't3', q: 'Lúc cúp điện ông ở đâu?', a: '“Ở buồng khách, với bà Sáu và cô Lụa.”', gives: ['ky3'], m: 'binh' },
    { id: 't4', q: 'Hai thùng hàng trong ghe là gì?', a: '“Hàng mộc và hàng men. Cán bộ muốn mở ra coi thì mở, tôi không giấu gì.”\n\n(Chú Mẫn mở ra sau đó: tám cái chậu men xanh và mười hai cái hũ. Hàng chợ, không có gì lạ.)', m: 'binh' },
    { id: 't5', q: 'Cuốn sách ảnh này của ông?', needs: 'sachanh', a: '“Của tôi. Tôi in ba trăm cuốn, tặng người trong giới.”\n\n“Trang 44 là món tôi đắc ý nhất. Có người ở Hà Nội trả giá mà tôi chưa bán.”\n\nÔng nói câu đó xong thì nhìn bạn, và lần đầu tiên ông thôi mỉm cười.', m: 'canh' },
  ],
  breaks: [
    { on: 'ky1', with: ['hungam', 'tomau', 's9'], a: 'Ông đặt ly trà xuống, chỉnh lại cho cái quai quay đúng hướng.', gives: ['ky4', 'biennhan'], m: 'vo',
      near: { biennhan: '“Giấy đó là giấy tôi viết. Tôi viết rõ ràng, có gì sai đâu.”', sachanh: '“Sách in thì in rồi. Cán bộ bắt lỗi một cuốn sách à?”' } },
  ],
  show: {
    depky: '“Giày tôi thì đúng là giày tôi. Chiều qua giẫm phải chỗ thạch cao khô, phủi cả buổi không ra.”',
    hungam: 'Ông nhìn bốn cái hũ. “Bùn, muối, nước trà.” Ông đọc như đọc một công thức mà ông thuộc. “Ai làm cũng được, cán bộ. Chỉ cần kiên nhẫn sáu tháng.”',
    tomau: 'Ông cầm cái tô lên, lật đáy, soi ra sáng. Ông làm việc đó rất thạo. “Mới,” ông nói. “Mới tinh.”',
    sachanh: '“Cuốn sách này tôi in năm ngoái.” Ông vuốt bìa. “Ba trăm cuốn, giấy tốt.”',
    thubaotang: 'Ông đọc tới chữ “Vũ Đình Kỳ” thì dừng lại. Ông đọc lại từ đầu. Rồi ông gấp tờ thư lại và trả cho bạn bằng hai tay.',
  },
  no: ['Ông xem qua, rồi trả lại. “Món này không dính gì tới tôi.”', '“Tôi là khách, cán bộ. Khách thì biết mỗi việc mua bán.”'] },

{ id: 'lua', n: 'Chị Lụa', full: 'Trần Thị Lụa, 34 tuổi', role: 'Con gái ông Bảy, bán hàng chợ huyện', bio: 'Về xưởng chiều hôm qua, định sáng nay đi chợ sớm.', claim: 'Ngủ chung buồng với bà Sáu cho tới sáng.',
  hello: 'Chị ngồi cạnh chiếc chiếu phủ trắng, hai tay đặt trên đùi. Chị không khóc nữa. “Cán bộ hỏi đi. Tui tỉnh rồi.”', m: 'vo',
  topics: [
    { id: 't1', q: 'Cha chị mấy tháng nay thế nào?', a: '“Cha tui… kỳ lắm.”', gives: ['lua1'], m: 'vo' },
    { id: 't2', q: 'Đêm qua chị ở đâu?', a: '“Trong buồng bác Sáu.”', gives: ['lua2'], m: 'binh' },
    { id: 't3', q: 'Cha chị với anh Chương thế nào?', a: '“Cha tui không có con trai. Cha coi anh Hai như con.”\n\n“Năm anh Hai cưới vợ, cha tui cho cặp bình cưới mà cha giữ ba chục năm.”\n\n“Mấy tháng nay cha không nhắc tên ảnh nữa. Tui hỏi, cha nói: chuyện người lớn.”', m: 'vo' },
    { id: 't4', q: 'Trong phong bì cha chị gửi chị có gì?', needs: 'lua1', a: '“Tui không mở.”\n\nChị nói dối không khéo. Chị nói xong thì nhìn ra cửa.\n\n“Cán bộ đừng hỏi tui chuyện đó nữa.”', m: 'canh' },
  ],
  breaks: [
    { on: 'lua1', with: ['sotaybay', 'hungam', 's9'], a: 'Chị cầm cuốn sổ tay của cha mình, đọc dòng ngày 20 tháng 7. Chị đọc hai lần.', gives: ['lua3', 'sachanh', 'thubaotang'], m: 'vo',
      near: { khamnghiem: '“Cán bộ đừng đưa tui coi giấy đó nữa.”' } },
  ],
  show: {
    sotaybay: '“Chữ cha tui.” Chị lướt tay lên trang giấy, không đọc. “Cha viết chữ xấu mà thẳng hàng.”',
    tomau: '“Cái tô này cha tui giấu dưới gầm giường. Tui có thấy, tui tưởng đồ bể.”',
    khamnghiem: 'Chị không cầm. “Cán bộ đọc giùm tui đoạn nào cần, đừng đưa tui.”',
    biennhan: 'Chị nhìn chữ ký rất lâu. “Bốn chục triệu,” chị nói. “Cha tui cả đời chưa cầm số tiền đó.”',
  },
  no: ['Chị lắc đầu. “Tui ở chợ, tui không rành chuyện xưởng.”', '“Cái đó cán bộ hỏi bác Sáu.”'] },

];

module.exports = { people };
