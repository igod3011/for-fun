// SPOILERS. Chị Khuê's hints (three steps each: where to look, clearer, what to do) and the replies to a wrong accusation.
// Hints before chapter 4 never name the culprit. The replies in `sai` say why the CHOSEN answer fails, never the right one.
const hints = [
// ---------------- chương 1
{ until: 'phich', h: ['Người ta bảo thầy ở trên đó một mình. Đồng chí đã tự mình xem chưa?', 'Thầy lên trực nước, rồi ngồi lại một lúc. Xem chỗ thầy ngồi.', 'Vào Sân thượng, bấm “Gờ bể nước”.'] },
{ until: 'khaychen', h: ['Đồ trên sân thượng là đồ nhà thầy mang lên. Nhà thầy giờ thiếu những món gì?', 'Xem cái bàn thầy ngồi trước lúc lên sân thượng.', 'Vào Phòng 401, bấm “Bàn viết”, rồi xem cái khay chén.'] },
{ until: 'q1', h: ['Đếm đi. Đếm ở dưới này, rồi đếm ở trên kia.', 'Khay có sáu chỗ, còn bốn chén. Trên gờ bể chỉ có một cái. Một người uống chè thì mang mấy cái chén?', 'Vào Suy luận, chọn “Thầy Nhã và một người nữa”. Ghim khay chén trên bàn thầy với phích chè và cái chén.'] },
{ until: 'muctim', h: ['Chữ là chữ thầy. Còn giấy với mực là của ai?', 'Lá thư viết mực xanh đen, trên giấy trắng không kẻ. Trên bàn thầy có những loại nào?', 'Vào Phòng 401, bấm “Bàn viết”, rồi xem lọ mực và chồng vở.'] },
{ until: 'q2', h: ['So lá thư với bàn viết của thầy. Có khớp không?', 'Ở nhà thầy chỉ có mực tím và giấy kẻ ô.', 'Vào Suy luận, chọn “Không, thầy viết ở nơi khác”. Ghim lá thư trên sân thượng với lọ mực tím và chồng vở.'] },
// ---------------- chương 2
{ until: 'lichban', h: ['Mười sáu tối thầy đi chép sách. Thầy là người hay ghi. Thầy ghi ở đâu?', 'Trên kệ con cạnh cửa sổ có một món ngày nào thầy cũng viết vào.', 'Vào Phòng 401, bấm “Quyển lịch trên kệ con cạnh cửa sổ”. Xem luôn mẩu giấy kẹp ở ngày 22/1.'] },
{ until: 'giayhong', h: ['Trong phòng thầy có một tờ giấy không phải giấy nhà thầy. Đồng chí thấy chưa?', 'Người tiết kiệm thì không vứt giấy hỏng. Người ta dùng mặt sau.', 'Vào Phòng 401, bấm “Tờ giấy ghim cạnh cửa”.'] },
{ until: 'vethan', h: ['Thầy viết bằng ngòi sắt, tay ấn mạnh. Tờ nằm bên dưới thì sao?', 'Tờ giấy ghi đồ Tết còn một khoảng trắng. Nhìn thẳng thì không thấy gì. Nhìn nghiêng thì sao?', 'Vào Phòng 401, bấm “Tờ giấy ghim cạnh cửa”, rồi bấm “Soi đèn pin nghiêng”.'] },
{ until: 'q3', h: ['Tờ hỏng mang số 49. Tìm xem thầy chép tới số ấy vào hôm nào.', 'Quyển lịch ghi từng tối. Có một tối thầy ghi: hỏng một tờ.', 'Vào Suy luận, chọn “Thứ Năm 21/1”. Ghim vết hằn trên tờ 49 với lịch bàn của thầy Nhã.'] },
{ until: 'quydinh', h: ['Biết ngày viết rồi thì tới tận chỗ viết mà xem.', 'Người thuê không ngồi đó, nhưng có để lại lời dặn.', 'Vào Phòng đọc cũ, bấm “Tờ giấy dán góc bàn”.'] },
{ until: 'taythoa', h: ['Thư mời, tờ dặn, bản truyện: chữ g nào cũng cụt đuôi. Vậy là có mấy cái máy chữ?', 'Trong khu này có một người mà mấy đầu ngón tay lúc nào cũng đen. Nhìn tay người ta trước khi hỏi.', 'Vào Phòng 408, bấm “Cô Thoa”. Ghép ngón tay lem đen với tờ giấy đen dưới tập vải.'] },
{ until: 'x:thoa1', h: ['Cô Thoa bảo cô chỉ may. Đồng chí có tin không?', 'Hỏi cô về tối qua trước đã. Rồi đặt cạnh câu trả lời của cô một món cho thấy cô có đánh máy.', 'Gặp Cô Thoa, bấm Đối chất. Chọn câu “không nghe thấy gì”, rồi đưa “Cô Thoa vừa đánh máy” hoặc cái máy chữ.'] },
{ until: 'banthan', h: ['Người đánh máy cẩn thận thì giữ lại một bản cho mình.', 'Cô Thoa đã khai chuyện đánh máy. Giờ cô sẽ cho xem chỗ cô cất giấy tờ.', 'Vào Phòng 408, bấm “Tủ vải”.'] },
{ until: 'q4', h: ['Trong cuốn truyện có một tờ không giống những tờ khác. Tờ nào?', 'Tờ dặn bảo: chỗ nào là thư từ thì chép riêng ra một tờ. Trong truyện có đúng một lá thư.', 'Vào Suy luận, chọn “Cần một lá thư do chính tay thầy viết”. Ghim bản giấy than của cuốn truyện với tờ dặn người chép.'] },
// ---------------- chương 3
{ until: 'maubao', h: ['Cái rương trống. Trống hẳn chưa?', 'Rương gỗ cũ thì có khe. Khe thì giữ lại đồ vụn.', 'Vào Phòng 401, bấm “Rương gỗ gầm giường”, rồi bấm “Soi khe đáy rương”.'] },
{ until: 'bienbanbac', h: ['Anh Dũng nói tối qua chạy xe. Khách nào thì anh không nhớ. Đồng chí có thấy tiện quá không?', 'Phường bên cạnh vừa gửi fax tới đấy.', 'Vào Cổng và phòng bảo vệ, bấm “Điện thoại”, rồi bấm “Đọc tờ fax mới gửi tới”.'] },
{ until: 'x:dung1', h: ['Có giấy rồi thì đem cho người có tên trong giấy đọc.', 'Đặt tờ biên bản cạnh câu anh Dũng kể về tối qua.', 'Gặp Anh Dũng, bấm Đối chất. Chọn câu “chạy xe cả tối”, rồi đưa biên bản của công an phường Ga.'] },
{ until: 'x:dung3', h: ['Người thua bạc thì cần tiền. Trong nhà anh Dũng có một cái rương.', 'Anh vừa nói không biết gì về cái rương. Trong rương thì còn sót một mẩu giấy.', 'Gặp Anh Dũng, bấm Đối chất. Chọn câu “đánh bạc ở phố Ga”, rồi đưa mẩu giấy báo trong rương.'] },
{ until: 'q5', h: ['Mẩu giấy ấy to bằng cái gì? Đồng chí đã thấy tôi ướm rồi đấy.', 'Anh Dũng là người duy nhất chịu nói đã nhìn vào bên trong gói.', 'Vào Suy luận, chọn “Giấy báo cắt giống tiền”. Ghim mẩu giấy báo trong rương với lời anh Dũng về hai gói giấy báo.'] },
{ until: 'cuataysoi', h: ['Cửa Đông cài trong. Còn một cánh cửa nữa, ai cũng bảo mất chìa. Ai cũng bảo thì đã chắc chưa?', 'Hôm trước mới xem cửa ấy từ phía sân thượng. Khóa thì nằm ở phía bên kia.', 'Vào Sân thượng, bấm “Mặt ngoài cửa Tây”. Ghép vệt dầu ở lỗ khóa với mạng nhện rách.'] },
{ until: 'q6', h: ['Loại từng lối một. Lối nào còn lại thì đi lối ấy.', 'Cái khóa cửa Tây vừa được tra dầu. Còn cửa Đông thì người đã ra khỏi không cài then lại được.', 'Vào Suy luận, chọn “Cửa Tây”. Ghim “Cửa Tây vừa được mở bằng chìa” với biên bản của công an phường.'] },
{ until: 'hoctuong', h: ['Tối nào cũng có tiếng đục. Đục ở đâu thì phải rơi vữa ở đấy.', 'Nhìn sàn tiệm vàng, rồi nhìn lên tường ngay phía trên.', 'Vào Tiệm vàng Kim Phượng, bấm “Tấm lịch to trên tường”.'] },
{ until: 'phuong3', h: ['Bà Phượng nói tối qua ngồi tính sổ. Tính sổ thì không rơi vữa.', 'Hỏi bà về tối qua, rồi cho bà xem lại chính cái tường nhà bà.', 'Gặp Bà Phượng, bấm Đối chất. Chọn câu “ngồi tính sổ”, rồi đưa hốc tường sau tấm lịch.'] },
{ until: 'q7', h: ['Cái hốc sâu bao nhiêu? Một người có chui qua được không?', 'Trong hốc có gì thì cái hốc dùng để làm việc ấy.', 'Vào Suy luận, chọn “Làm chỗ giấu vàng của mình”. Ghim hốc tường sau tấm lịch với lời bà Phượng về chỗ giấu vàng.'] },
// ---------------- chương 4
{ until: 'soquy', h: ['Tiền thu rồi thì phải có người ghi. Đồng chí đã đọc sổ chưa?', 'Cuốn sổ của ban mua nhà ở chỗ cả khu vẫn họp.', 'Vào Phòng sinh hoạt, bấm “Cuốn sổ trên bàn dài”.'] },
{ until: 'soho', h: ['Người cất hộp sắt trong tường thì cất vàng thôi sao?', 'Dưới lớp vàng còn một cuốn sổ nữa.', 'Vào Tiệm vàng Kim Phượng, bấm “Tấm lịch to trên tường”, rồi bấm “Xem đáy hộp sắt”.'] },
{ until: 'q8', h: ['Đặt hai cuốn sổ cạnh nhau. So ngày trước, so tiền sau.', 'Hai ngày thu quỹ cũng là hai ngày có người gửi lãi. Mỗi lần thiếu đúng một suất.', 'Vào Suy luận, chọn “Vào dây họ của bà Phượng”. Ghim cuốn sổ họ của bà Phượng với sổ quỹ mua nhà.'] },
{ until: 'phuong4', h: ['Bà Phượng bảo tự tay gói 180 triệu. Sổ của bà thì nói khác.', 'Hỏi bà về hai gói tiền, rồi đặt cuốn sổ họ lên bàn.', 'Gặp Bà Phượng, hỏi “Bà đổi tiền và gói hai gói cho ban mua nhà à?”. Rồi bấm Đối chất, chọn câu “đổi tiền và gói hộ”, đưa cuốn sổ họ.'] },
{ until: 'gapman', h: ['Tối qua bà Phượng có sai một người đi đưa phong bì. Người ấy thấy gì?', 'Em Mận ở ngay trong tiệm thôi.', 'Vào Tiệm vàng Kim Phượng, bấm “Cửa ra buồng trong”, rồi bấm “Hỏi em Mận về đêm qua”.'] },
{ until: 'noisan', h: ['“Biếu tác giả.” Thầy biết tác giả là ai. Mình thì chưa.', 'Truyện tên là “Người coi kho”. Nhà máy này ngày xưa có in nội san.', 'Vào Phòng sinh hoạt, bấm “Giá báo và tủ sách”, rồi bấm “Lật mấy tập nội san”.'] },
{ until: 'phieunhap', h: ['Bản nháp trả hết rồi. Cô Thoa nói thế. Máy chữ cũ thì gầm hay kẹt giấy.', 'Quay lại chỗ cô Thoa cất bản giấy than, nhìn xuống thấp hơn.', 'Vào Phòng 408, bấm “Tủ vải”, rồi bấm “Nhìn xuống gầm máy chữ”.'] },
{ until: 'cuonphieu', h: ['Tờ nháp viết trên phiếu xuất kho, có số in sẵn. Số ấy thuộc cuốn nào?', 'Có lệnh khám rồi. Tới phòng người ghi sổ quỹ mà xem.', 'Vào Phòng 208, bấm “Trong phòng”. Ghép cuốn phiếu xuất kho với mấy tờ ghi ván cờ.'] },
{ until: 'q9', h: ['Cần ba món: cái tên, tờ nháp, và chỗ tờ nháp được xé ra.', 'Đọc ngược lại bút danh Tiến Vũ. Rồi nhìn số 004446 nằm ở khoảng nào trong cuốn phiếu.', 'Vào Suy luận, chọn ông Lộc. Ghim nội san nhà máy, tờ nháp còn sót và cuốn phiếu xuất kho dùng dở.'] },
{ until: 'sochia', h: ['Cửa Tây mở bằng chìa. Chìa thì phải có người mượn.', 'Chú Sửu lục tủ từ sáng. Giờ chú tìm được rồi.', 'Vào Phòng sinh hoạt, bấm “Tủ sắt của nhà máy”, rồi bấm “Xem cuốn sổ chú Sửu vừa tìm thấy”.'] },
{ until: 'xoxi', h: ['Từ 22 giờ 05 không ai ra khỏi cổng. Muốn vứt đồ thì vứt vào đâu?', 'Xe rác sáng nay không vào được. Nhà nào cũng còn nguyên một cái xô.', 'Vào Phòng 208, bấm “Xô xỉ ngoài hành lang”.'] },
{ until: 'chiatay', h: ['Lửa đốt được giấy. Sắt thì không.', 'Đừng nhìn mặt trên của cái xô. Tới tận đáy.', 'Vào Phòng 208, bấm “Xô xỉ ngoài hành lang”, rồi bấm “Đổ xỉ ra tờ báo, bới kỹ”.'] },
{ until: 'gangtay', h: ['Cái xô để ngoài hành lang, ai đi qua cũng bỏ đồ vào được. Phải có thêm một món ở trong phòng.', 'Khóa vừa tra dầu thì dây dầu ra chỗ cầm. Mùa này người ta cầm khóa bằng gì?', 'Vào Phòng 208, bấm “Trong phòng”, rồi xem đôi găng tay len trên thành bếp.'] },
{ until: 'q10', h: ['Có mấy cái chìa? Ai mượn? Giờ nó nằm ở đâu?', 'Cuốn sổ cho biết tên người mượn. Cái xô và đôi găng cho biết người ấy vừa dùng cái khóa.', 'Vào Suy luận, chọn ông Lộc. Ghim sổ mượn chìa khóa cũ, cái chìa trong xô xỉ và đôi găng tay len.'] },
{ until: 'phongbi', h: ['Bốn người kia cũng phải xét cho công bằng. Bắt đầu từ người gác cổng.', 'Chú Sửu có nhận một món gì đó mà chú cất kỹ.', 'Vào Cổng và phòng bảo vệ, bấm “Ngăn bàn chú Sửu”.'] },
{ until: 'x:suu1', h: ['Người ta hẹn chú lấy tiền tối thứ Năm. Mà chú bảo ngồi ở cổng cả tối.', 'Hỏi chú về tối qua, rồi để hai cái phong bì cạnh câu trả lời.', 'Gặp Chú Sửu, bấm Đối chất. Chọn câu “ngồi ở cổng cả tối”, rồi đưa phong bì trong ngăn bàn chú.'] },
{ until: 'hangngo', h: ['Chú Sửu nói mình đi đâu thì phải có người thấy.', 'Chú kể có ngồi ở một hàng ngô. Chiều rồi, hàng ấy vừa nhóm lò.', 'Vào Cổng và phòng bảo vệ, bấm “Đường ra nhà máy cũ”, rồi bấm “Hàng ngô vừa nhóm lò, ra hỏi bà bán hàng”.'] },
{ until: 'khachao', h: ['Cô Thoa bảo tối qua có khách. Khách ấy có tai, có mắt.', 'Thợ may thì có quyển hẹn. Hôm trước cô tìm chưa ra.', 'Vào Phòng 408, bấm “Quyển hẹn thử áo”.'] },
{ until: 'thoa4', h: ['Hai người đứng chung một phòng. Một người nghe thấy, một người bảo không.', 'Đặt lời bà khách cạnh lời cô Thoa.', 'Gặp Cô Thoa, bấm Đối chất. Chọn câu “không nghe thấy gì”, rồi đưa lời bà Nhàn.'] },
{ until: 'thocuu', h: ['Bà Phượng nói tối qua đứng soi đèn. Soi cho ai thì hỏi người ấy.', 'Người thợ đục tường giờ đã đi làm về.', 'Vào Tiệm vàng Kim Phượng, bấm “Tấm lịch to trên tường”, rồi bấm “Hỏi người thợ đục, vừa đi làm về”.'] },
{ until: 'alibi', h: ['Năm người. Xét từng người một, đừng bỏ ai, kể cả người đồng chí quý.', 'Mỗi người cần hai món: lời khai thật của họ, và một người ngoài nhìn thấy họ. Ai không có người ngoài thì lời khai ấy chưa tin được.', 'Vào Suy luận, mở Bảng giờ. Anh Dũng với biên bản phường Ga, bà Phượng với ông Cửu, chú Sửu với bà Ngọ, cô Thoa với bà Nhàn. Ông Lộc thì chọn lời khai chưa tin được, ghim lời em Mận và cái chìa trong xô xỉ.'] },
{ until: 'q11', h: ['Xét xong từng người rồi thì cộng lại.', 'Bốn người có người ngoài làm chứng. Còn một người thì chỉ có tiếng đài.', 'Vào Suy luận, chọn ông Lộc. Ghim biên bản phường Ga, lời ông Cửu, lời bà Ngọ, lời bà Nhàn và lời em Mận.'] },
{ until: 'end', h: ['Đủ rồi. Vào Suy luận, mở phần Buộc tội.', 'Phải nói được bốn điều: ai, bằng cách nào, lá thư ở đâu ra, và vì sao. Rồi thêm hai bằng chứng, một về người, một về lý do.', 'Ông Lộc. Đẩy thầy, rồi ra bằng cửa Tây và khóa lại. Lá thư là một tờ thầy chép thuê từ cuốn truyện. Ông cần một người chết nhận thay chỗ tiền đã mất. Bằng chứng: cái chìa trong xô xỉ, và cuốn sổ họ của bà Phượng.'] },
];

const sai = {
  who: {
    dung: '21 giờ 40 công an phường Ga ghi tên anh Dũng ở phố Ga, tới 22 giờ 40 mới cho về. Lúc thầy Nhã rơi, anh đang đứng trước mặt công an.',
    phuong: 'Người thợ đục tường thấy bà Phượng đứng soi đèn từ 20 giờ 30 tới 21 giờ 50. Khoảng ấy bà không rời tiệm.',
    suu: 'Lúc 21 giờ 42 chú Sửu mới trả tiền ngô rồi đi. Từ đó về khu nhà mất 11 phút, chú không kịp có mặt lúc 21 giờ 44.',
    thoa: 'Cô Thoa ghim áo trên người bà khách từ 20 giờ 50 tới 21 giờ 55. Bà khách nói cô không rời tay.',
    nguoila: 'Khóa cửa Tây không bị cạy, mà mở bằng đúng chìa. Người ngoài không có cái chìa ấy.',
    khongai: 'Thầy mang lên hai cái chén, và sau tiếng rơi có tiếng chân người đi xuống cầu thang Tây.',
    '*': 'Chưa có gì nối người này với sân thượng đêm qua.',
  },
  cach: {
    tu: 'Người định chết thì không mở van chờ nước đầy, cũng không mang chén mời khách. Thầy còn hẹn lấy một món quà vào chiều nay.',
    truot: 'Chị Khuê đã xem từng đoạn lan can, không có dấu trượt chân. Mà nếu chỉ là tai nạn thì sao lại có sẵn một lá thư dưới cái phích?',
    tron: 'Lúc 21 giờ 58 ba người đã soi khắp sân thượng, cả sau bể nước và trong chuồng chim. Có người đứng giữ cửa cho tới lúc công an tới.',
    '*': 'Cách này không khớp với những dấu vết trên sân thượng.',
  },
  thu: {
    tuviet: 'Ở nhà thầy chỉ có mực tím và giấy kẻ ô. Lá thư viết mực xanh đen trên giấy trắng.',
    ep: 'Vết hằn trên tờ 49 cho biết lá thư có từ tối 21/1. Đêm 28/1 không ai phải ép thầy viết nữa.',
    gia: 'Người giám định của tỉnh đã xem. Chữ ấy đúng là của thầy Nhã, từng nét.',
    '*': 'Giấy, mực và ngày viết của lá thư đều nói khác.',
  },
  lydo: {
    vang: 'Cái hốc sâu có 20 cm, trong cùng là gạch nguyên. Không ai đào sang tiệm vàng, trừ chính bà chủ tiệm đục tường nhà mình.',
    trom: 'Trong rương chỉ có giấy báo, ít nhất là từ ngày 26/1. Không ai giết người để lấy hai gói giấy báo.',
    thu: 'Kẻ có thù riêng thì không cần thuê thầy chép sách suốt mười sáu tối, trả tiền đủ từng buổi.',
    '*': 'Lý do này không giải thích được vì sao phải có lá thư.',
  },
  again: '“Dừng bút,” chị Khuê nói. Chị bóc một viên kẹo gừng, đẩy viên nữa sang cho bạn. “Đồng chí đang đoán. Kể lại tối qua cho tôi nghe, từ 21 giờ trở đi, mỗi phút một câu. Câu nào phải bịa thì quay lại tìm cho ra.”',
};

module.exports = { hints, sai };
