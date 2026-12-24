// Prompts for anyone who wants to replace the drawn pictures with generated ones.
// `style` + `scenes` + `people` go into the public ../HUONG-DAN-ANH.md (no spoilers).
// `latePrompts` reveals clues, so the build writes it into this folder only.
const style = `Tranh minh họa cho một trò chơi trinh thám lấy bối cảnh một làng gốm ven sông miền Tây Nam Bộ năm 2007.
Phong cách thống nhất cho toàn bộ bộ tranh: tranh khắc gỗ tô màu, nét viền mực nâu đen dày và hơi run tay, mảng màu phẳng, bóng đổ bằng nét gạch chéo thưa, lấm tấm hạt như bụi thạch cao.
Bảng màu: nâu đen bồ hóng (#241A13), đất nung (#A8442A), lửa than (#E2A32A), giấy ngà (#EFE6D4), thạch cao trắng ngà (#F4EEDE), xanh lá cây đậm (#2E4034), xanh nước sông (#5F8079).
Không có chữ trong tranh. Không có logo, không có khung viền trang trí. Ánh sáng là ánh sáng buổi sớm hoặc ánh lửa lò, không bao giờ là đèn điện trắng.
Người vẽ theo lối tả thực giản lược: đúng dáng người lao động Nam Bộ, quần áo bà ba, áo sơ mi cũ, không mỹ hóa, không phong cách hoạt hình, không anime.`;

// 800x560
const scenes = {
  'c-sanphoi': 'Sân phơi hàng mộc của xưởng gốm lúc trời vừa sáng: mặt sân phủ cát dày, bốn giàn gỗ bốn tầng xếp hàng, giàn thứ ba nằm nghiêng, hàng mộc rơi vương vãi; bên trái có cái lán lợp lá kê chõng tre; phía xa là mái lò và một dải khói đứng thẳng',
  'c-nhatren': 'Hiên và ba gian nhà chính của một nhà chủ lò gốm miền Tây: cột gỗ, nền gạch tàu, mái tôn, bàn thờ ở gian giữa, một bàn nước có bình thủy và đèn dầu, dép để lộn xộn trên thềm xi măng, con chó vện buộc sau bếp, ngõ đất chạy ra đường cái',
  'c-lo': 'Lò bầu đốt củi ba bầu nối nhau trên triền đất, nhìn từ bên hông: miệng lò mở đỏ rực, củi tràm bó dây chuối xếp thành chồng, một cuốn sổ treo trên đinh cạnh miệng lò, quạt thổi gió chạy điện đặt dưới gầm, mái tôn thấp, đêm hoặc sáng sớm',
  'c-buongkhuon': 'Bên trong một buồng đổ khuôn thạch cao của xưởng gốm: tường gạch trần, mái tôn, nền xi măng có rãnh thoát nước đậy nắp gang chạy giữa nhà, một bể lọc đất xây xi măng, thùng nhựa đựng hồ thạch cao trên bàn, hai bao thạch cao để dưới nền ở góc gần, tủ gỗ nhiều ngăn đựng khuôn áp vào vách trong',
  'c-khocui': 'Bên trong nhà kho củi của xưởng gốm: vách ván, mái tôn, củi chất tới nóc, một cái võng dù mắc ngay cửa, áo mưa và nón lá treo sau cánh cửa, một xe rùa một bánh dựng nghiêng, đống đất sét phủ bao tải, ánh sáng ban mai hắt vào từ cửa bên phải',
  'c-phongbay': 'Buồng ngủ nhỏ của một người thợ gốm già sống một mình: giường tre, gối vải, một cái rương gỗ, bàn con bày dao chuốt và bàn xoay tay, khay men thử dán nhãn, cửa sổ gỗ hắt nắng sớm, mọi thứ xếp ngăn nắp và cũ kỹ',
  'c-phonggiay': 'Phòng giấy của một xưởng gốm nhỏ ở quê: một bàn gỗ, ngăn kéo, mấy cuốn sổ sách bìa bọc giấy xi măng, quạt bàn, tủ hồ sơ, một tấm ảnh đen trắng lồng khung treo trên tường chụp người chủ lò đời trước đứng cạnh một cái bình lớn',
  'c-hotro': 'Phía sau lò gốm: hố tro cạn đầy tro ướt, bờ sông nước đang lên, bến đò lát ván với cọc tre và một chiếc ghe buộc dây, lau sậy, trời sáng sớm',
};

// 360x440 each; four expressions per person
const moods = { binh: 'vẻ mặt bình thản, nhìn thẳng', canh: 'vẻ mặt dè chừng, mắt hơi nheo, môi mím', dong: 'vẻ mặt nao núng, trán có mồ hôi, cánh mũi phập phồng', vo: 'vẻ mặt sụp xuống, mắt nhìn xuống, miệng hé, mi mắt nặng' };
const people = {
  'p-sau': 'Chân dung bán thân một bà chủ lò gốm 63 tuổi, tóc búi thấp đã bạc hai bên thái dương, áo bà ba sẫm, khăn rằn vắt vai, gương mặt xương, da rám nắng',
  'p-chuong': 'Chân dung bán thân một người đàn ông 41 tuổi quản lý xưởng gốm, tóc cắt ngắn gọn, áo sơ mi xanh xám xắn tay, bút cài túi áo, vai rộng, bàn tay thợ',
  'p-tam': 'Chân dung bán thân một người thợ đốt lò 49 tuổi, mặt đỏ vì lửa, tóc muối tiêu rối, khăn rằn quấn cổ, áo thun cũ bạc màu, mắt đỏ vì thiếu ngủ',
  'p-tham': 'Chân dung bán thân một người thợ vẽ men nữ 37 tuổi, tóc buộc sau gáy, áo bà ba tím than, tay áo xắn, dáng gầy chắc',
  'p-nghia': 'Chân dung bán thân một thợ học việc nam 19 tuổi, gầy, tóc dày lòa xòa, áo thun trắng ngả vàng, cổ áo rộng, vẻ mặt non nớt',
  'p-ky': 'Chân dung bán thân một người buôn đồ cổ 52 tuổi từ thành phố, kính gọng vàng, tóc chải, áo sơ mi trắng bỏ trong quần, không đeo nữ trang',
  'p-lua': 'Chân dung bán thân một người phụ nữ 34 tuổi bán hàng chợ huyện, tóc dài buộc thấp, áo sơ mi tối màu, mắt sưng vì khóc',
  'p-man': 'Chân dung bán thân một công an viên xã khoảng 50 tuổi, áo xanh lá cây bạc màu có cầu vai, mũ mềm gắn phù hiệu, mặt hiền, da sạm',
  'p-bay': 'Chân dung bán thân một ông thợ cả gốm 64 tuổi, tóc bạc trắng cắt ngắn, lông mày bạc, áo bà ba nâu, mặt khắc khổ, ánh mắt bướng bỉnh',
};

// 480x320. These reveal clues: the build keeps them in the ho-so/ folder.
const latePrompts = {
  'v-aobay': 'Một chiếc áo bà ba nâu trải trên bàn, vai và lưng áo dính một mảng thạch cao trắng đã đông cứng, trên mặt mảng thạch cao in rõ một hàng vạch song song đều nhau',
  'v-taybay': 'Cận cảnh hai bàn tay một người đàn ông già ngửa lên, lòng bàn tay sạch không trầy, kẽ móng dính bột trắng, mặt trong cẳng tay có hai vệt bầm dài nằm ngang',
  'v-depbay': 'Một đôi dép nhựa quai hậu cũ lật ngửa đế lên, kẽ đế đóng đầy bột thạch cao trắng, không có một hạt cát nào',
  'v-chiabay': 'Một chiếc chìa khóa sắt dẹp buộc mẩu dây chuối, nằm cạnh một mẩu bút chì thợ và mấy tờ giấy bạc cũ',
  'v-gianphoi': 'Một giàn phơi hàng mộc bằng gỗ bốn tầng đã đổ nghiêng trên nền cát, hai chân giàn gãy bật ra phía trước, mép ván bám đất sét',
  'v-catsan': 'Cận cảnh một khoảnh cát ẩm trong sân, có một hố nhỏ vừa khoét, cát trong hố sạch không vết thấm',
  'v-vetbanh': 'Cận cảnh mặt cát phẳng trong sân có một vệt bánh xe một bánh chạy ngang, đoạn vệt bên này in sâu, đoạn bên kia nông hơn, cứ một quãng lại có một vết lõm nhỏ do lốp bị sứt',
  'v-beloc': 'Một bể xây xi măng đựng nước đất sét trong xưởng gốm, mép bể nẹp thanh sắt góc, một khoảng mép bị lau sạch bụi thành vệt vòng cung, đèn pin soi vào khe giữa sắt và xi măng',
  'v-ranh': 'Cận cảnh rãnh thoát nước giữa nền xi măng, đậy bằng nắp gang đúc thành hàng vạch song song cách nhau hai phân, cuối rãnh đọng một lớp hồ thạch cao trắng',
  'v-thungho': 'Một thùng nhựa xanh 20 lít đựng hồ thạch cao đã đông cứng, mặt hồ trong thùng đông lại nghiêng hẳn về một bên, mép thùng có vết bàn tay quệt',
  'v-baothachcao': 'Hai bao thạch cao đặt cạnh nhau trên nền xưởng: một bao cũ miệng gấp lại, bột bên trong ngả vàng vón cục; một bao mới rạch bằng dao, bột trắng như bột gạo đổ ra ngoài',
  'v-tukhuon': 'Một tủ gỗ nhiều ngăn đựng khuôn thạch cao, cánh tủ mở, mỗi ngăn có số sơn đỏ và một bộ khuôn tròn, riêng một ngăn trống trơn',
  'v-dauchanho': 'Cận cảnh nền xi măng phủ một màng hồ thạch cao mỏng đã khô, trên đó in rõ dấu một chiếc dép rọ cao su cỡ lớn, quai dép vá một miếng cao su hình vuông in thành ô vuông nhỏ; bên cạnh là một vệt kéo lê mờ hơn',
  'v-voinuoc': 'Một ống nước mềm màu xanh cuộn vội trên móc sắt gắn vách, đầu vòi còn nhỏ giọt xuống nền',
  'v-xerua': 'Một chiếc xe rùa một bánh thùng tôn, rửa sạch bóng còn đọng nước, trong khe giữa thành và đáy thùng còn vệt bột trắng, lốp có một chỗ sứt',
  'v-ketgo': 'Một két gỗ thông cũ dùng khiêng hàng, lót rơm, trong rơm đầy bột thạch cao trắng và vài mảnh thạch cao vỡ; hai tay nắm sắt hai bên',
  'v-depchuong': 'Một chiếc dép rọ cao su cỡ lớn lật ngửa, quai trái vá bằng một miếng ruột xe cắt vuông khâu chỉ dù, kẽ đế có bột trắng',
  'v-deptam': 'Một chiếc dép rọ cao su cỡ lớn lật ngửa, quai trái vá bằng một đoạn kẽm buộc xoắn, đế bám bùn',
  'v-depky': 'Một đôi giày da đen đi phố, mũi và gót dính thạch cao ngả vàng đã khô cứng và bám bụi',
  'v-manhkhuon': 'Những mảnh vỡ của một khuôn thạch cao tròn được ghép lại trên bàn, mặt ngoài còn con số sơn đỏ, lòng khuôn có một đường nứt cũ đã vá bằng thạch cao và chỗ vá lõm xuống',
  'v-hungam': 'Bốn cái hũ sành lớn đậy nắp gỗ xếp ở góc khuất sau nhà, một cái mở nắp, bên trong là nước đục màu bùn, một cái tô men nâu vừa được vớt lên còn dính bùn',
  'v-benso': 'Một bến đò lát ván với cọc tre bên bờ sông, một chiếc ghe máy buộc dây còn thắt nút, trong khoang có hai thùng gỗ đóng nắp',
  'v-tomau': 'Một cái tô men nâu vẽ hoa dây còn mới tinh, đặt ngửa trên tờ giấy báo, trong lòng tô nổi một đường gân nhỏ dài bằng móng tay',
  'v-con7': 'Nhìn qua một lỗ nhòm nhỏ vào trong lò gốm đang cháy đỏ cam: ba cái côn báo nhiệt hình tháp nhỏ, cái thứ nhất đã gục hẳn, cái thứ hai còn đứng hơi nghiêng, cái thứ ba đứng thẳng',
  'v-demcui': 'Củi tràm chẻ nhỏ bó bằng dây chuối, xếp thành từng chồng mười bó một dựa vách lò, nhìn chính diện',
  'v-vongnghia': 'Một cái võng dù xanh mắc giữa hai cột trong nhà kho, một đầu võng ướt đẫm nước mưa, giữa chỗ ướt có một khoảng khô hình người nằm co',
  'v-aomua': 'Một chiếc áo mưa ni-lông màu xanh treo trên móc sau cánh cửa ván, mặt trong còn ẩm, vạt trước dính mấy đốm thạch cao trắng',
  'v-bantra': 'Một bàn nước gỗ với ba cái tách còn cặn trà, một bình thủy, một cây đèn dầu và một khoanh nhang muỗi cháy dở trên đĩa kê',
};

module.exports = { style, scenes, people, moods, latePrompts };
