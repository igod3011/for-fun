// Prompts for anyone who wants to replace the drawn pictures with generated ones.
// `style` + `scenes` + `people` go into the public ../HUONG-DAN-ANH.md (no spoilers).
// `latePrompts` reveals clues, so the build writes it into this folder only.
const style = `Tranh minh họa cho một trò chơi trinh thám, bối cảnh một xưởng gốm ven sông miền Tây Nam Bộ năm 2007.
Cả bộ tranh dùng chung một phong cách: tranh khắc gỗ tô màu, nét viền mực nâu đen dày và hơi run tay, mảng màu phẳng, bóng đổ bằng nét gạch chéo thưa, lấm tấm hạt như bụi thạch cao.
Bảng màu: nâu đen bồ hóng (#241A13), đất nung (#A8442A), vàng lửa than (#E2A32A), giấy ngà (#EFE6D4), trắng thạch cao (#F4EEDE), xanh lá đậm (#2E4034), xanh nước sông (#5F8079).
Không có chữ trong tranh. Không có logo, không có khung viền trang trí. Ánh sáng là nắng sớm hoặc lửa lò, không dùng ánh đèn điện trắng.
Vẽ tả thực, giản lược: dáng người lao động Nam Bộ, áo bà ba, áo sơ mi cũ, không tô hồng, không theo kiểu hoạt hình hay anime.`;

// 800x560
const scenes = {
  'c-sanphoi': 'Sân phơi gốm của một xưởng nhỏ lúc trời vừa sáng. Mặt sân phủ cát dày. Bốn giàn gỗ bốn tầng xếp hàng, ba giàn phủ bạt, một giàn đổ nghiêng, tô đất chưa nung rơi dưới cát. Bên trái có cái lán lợp lá kê chõng tre. Phía xa là mái lò và một dải khói đứng thẳng',
  'c-nhatren': 'Hiên và ba gian nhà chính của một chủ lò gốm miền Tây: cột gỗ, nền gạch tàu, mái ngói, bàn thờ ở gian giữa, một bàn nước có bình thủy và đèn dầu, dép để lộn xộn trên thềm xi măng, con chó vện buộc sau bếp, ngõ đất chạy ra đường cái',
  'c-lo': 'Lò bầu đốt củi gồm ba bầu nối nhau trên triền đất, nhìn từ bên hông: miệng lò đỏ rực, củi tràm bó dây chuối xếp thành chồng, một cuốn sổ treo trên đinh cạnh miệng lò, quạt điện thổi gió đặt dưới gầm, mái tôn thấp, trời gần sáng',
  'c-buongkhuon': 'Bên trong buồng đổ khuôn thạch cao của một xưởng gốm: tường gạch trần, mái tôn, nền xi măng có rãnh thoát nước đậy nắp gang chạy giữa nhà, bên trái là bể lọc đất xây xi măng, bên phải là bàn gỗ có cái tô và cái xô nhựa xanh, hai bao thạch cao dựng ở góc gần, tủ gỗ hai cánh cao tới trần áp vào vách trong, cánh tủ đóng kín, có ổ khóa, bên trái tủ là cửa sau mở ra đám cỏ cao',
  'c-khocui': 'Bên trong nhà kho củi của xưởng gốm: vách ván, mái tôn, củi chất tới nóc, một cái võng dù mắc ngay cửa, áo mưa và nón lá treo sau cánh cửa, một xe rùa một bánh dựng nghiêng, đống đất sét phủ bao tải, nắng sớm hắt vào từ cửa bên trái',
  'c-phongbay': 'Buồng ngủ nhỏ của một người thợ gốm già sống một mình: giường tre, gối vải, một cái rương gỗ, bàn con bày dao chuốt và bàn xoay tay, khay men thử dán nhãn, cửa sổ gỗ hắt nắng sớm, đồ đạc cũ mà ngăn nắp',
  'c-phonggiay': 'Phòng giấy của một xưởng gốm nhỏ ở quê: một bàn gỗ có ngăn kéo, mấy cuốn sổ bìa bọc giấy xi măng, quạt bàn, tủ hồ sơ, một tấm ảnh đen trắng lồng khung treo trên tường chụp ông chủ lò đời trước đứng cạnh một cái bình lớn',
  'c-hotro': 'Phía sau lò gốm: một hố tro cạn trên bờ, đầy tro ướt; bờ sông nước đang lên; bến đò lát ván với cọc tre và hai chiếc ghe buộc dây; lau sậy; trời sáng sớm',
};

// 360x440 each; six expressions per person
const moods = {
  binh: 'vẻ mặt bình thản, nhìn thẳng',
  canh: 'vẻ mặt dè chừng, mắt hơi nheo, môi mím',
  dong: 'vẻ mặt lo sợ, mắt mở to, trán có mồ hôi',
  vo: 'vẻ mặt đau buồn, mắt nhìn xuống, miệng hé',
  gan: 'vẻ mặt giận, cau mày, nghiến răng, mặt và cổ đỏ lên',
  guc: 'đầu cúi, mắt nhắm, nước mắt chảy',
};
const people = {
  'p-sau': 'Chân dung bán thân một bà chủ lò gốm 63 tuổi, tóc búi thấp đã bạc hai bên thái dương, áo bà ba sẫm, khăn rằn vắt vai, mặt xương, da rám nắng',
  'p-chuong': 'Chân dung bán thân một người đàn ông 41 tuổi quản lý xưởng gốm, tóc cắt ngắn, áo sơ mi xanh xám xắn tay, bút cài túi áo, vai rộng',
  'p-tam': 'Chân dung bán thân một người thợ đốt lò 49 tuổi, mặt đỏ vì lửa, tóc muối tiêu rối, khăn rằn quấn cổ, áo thun cũ bạc màu, mắt đỏ vì thiếu ngủ',
  'p-tham': 'Chân dung bán thân một người thợ vẽ men nữ 37 tuổi, tóc búi sau gáy, áo bà ba tím than, dáng gầy mà chắc',
  'p-nghia': 'Chân dung bán thân một thợ học việc nam 19 tuổi, gầy, tóc dày lòa xòa, áo thun trắng ngả vàng, cổ áo rộng, mặt còn non',
  'p-ky': 'Chân dung bán thân một người buôn đồ cổ 52 tuổi từ thành phố, kính gọng vàng, tóc chải gọn, áo sơ mi trắng bỏ trong quần',
  'p-lua': 'Chân dung bán thân một người phụ nữ 34 tuổi bán hàng chợ huyện, tóc dài buộc thấp, áo sơ mi tối màu, mắt sưng vì khóc',
  'p-man': 'Chân dung bán thân một công an viên xã khoảng 55 tuổi, áo xanh lá cây bạc màu có cầu vai, mũ mềm gắn phù hiệu, mặt hiền, da sạm',
  'p-bay': 'Chân dung bán thân một ông thợ gốm 64 tuổi, tóc bạc trắng cắt ngắn, lông mày bạc, áo bà ba nâu, mặt nhiều nếp nhăn, mắt nhìn cương quyết',
};

// 480x320. These reveal clues: the build keeps them in the ho-so/ folder.
const latePrompts = {
  'c-buongkhuon-mo': 'Vẫn căn phòng của tranh trước, cùng góc nhìn, cùng ánh sáng, nhưng tủ gỗ đã mở hai cánh, thấy 24 ngăn nhỏ đựng khuôn thạch cao, một ngăn để trống',
  'v-aobay': 'Một chiếc áo bà ba nâu có hàng nút trước ngực và hai túi, trải trên bàn, vai và lưng áo dính một mảng thạch cao trắng đã đông cứng, trên mảng thạch cao in rõ một hàng vạch song song',
  'v-taybay': 'Hai cánh tay một ông già đặt ngửa, thấy rõ năm ngón mỗi bàn, lòng bàn tay sạch, đầu ngón dính bột trắng, mặt trong mỗi cẳng tay có một vệt bầm tím nằm ngang',
  'v-depbay': 'Một đôi dép nhựa quai hậu cũ, một chiếc lật ngửa, kẽ đế đóng đầy bột thạch cao trắng, không có cát',
  'v-chiabay': 'Một chìa khóa sắt dẹp có răng, đầu chìa có lỗ tròn buộc mẩu dây chuối, bên cạnh là mẩu bút chì và ba tờ giấy bạc cũ',
  'v-gianphoi': 'Một giàn phơi gốm bằng gỗ bốn tầng đổ nghiêng trên nền cát, hai chân giàn gãy, tấm bạt che mưa gấp gọn nằm một bên',
  'v-catsan': 'Một khoảnh cát ẩm trong sân, có một hố nhỏ vừa khoét, que tre cắm bên cạnh, cát trong hố sạch',
  'v-vetbanh': 'Mặt cát phẳng nhìn từ trên xuống, có hai vệt bánh xe một bánh, một vệt in sâu, một vệt nông hơn, cứ một quãng lại có một dấu sứt nhỏ, hai bên lốp là dấu chân giẫm chồng lên nhau',
  'v-beloc': 'Mép một bể xây xi măng nẹp thanh sắt góc, bụi trắng phủ trên mép bị lau sạch một đoạn, đèn pin soi vào khe giữa sắt và xi măng, trong khe có một sợi tóc bạc',
  'v-ranh': 'Rãnh thoát nước giữa nền xi măng, đậy nắp gang có hàng thanh song song, cuối rãnh đọng một lớp thạch cao trắng',
  'v-thungho': 'Một xô nhựa xanh 20 lít, thạch cao đông cứng bên trong nghiêng hẳn một bên, vệt trắng chảy tràn xuống hông xô, trên vệt ấy có dấu một bàn tay phải đủ năm ngón',
  'v-tododang': 'Một cái tô men nâu vẽ hoa dây đặt trên bàn gỗ, lòng tô đổ thạch cao trắng mới được một nửa, đã cứng, cạnh đó là cái ca nhựa dính thạch cao',
  'v-baothachcao': 'Hai bao thạch cao đặt cạnh nhau: bao cũ miệng xoắn lại, bột ngả vàng vón cục; bao mới bị rạch bằng dao, bột trắng tinh tràn ra ngoài',
  'v-tukhuon': 'Một tủ gỗ mở hai cánh, bên trong có 24 ngăn nhỏ đánh số đỏ, mỗi ngăn một cái khuôn thạch cao tròn, riêng ngăn số 9 trống, còn vệt bụi hình tròn',
  'v-dauchanho': 'Nền xi măng phủ một lớp thạch cao mỏng đã khô, trên đó in rõ một dấu đế dép rọ có rãnh ngang và một ô vuông, bên cạnh là hai vệt dài do kéo lê',
  'v-voinuoc': 'Một ống nước mềm màu xanh quấn vội trên móc sắt gắn vách, đầu vòi nhỏ giọt xuống nền',
  'v-xerua': 'Một chiếc xe rùa một bánh, thùng tôn, hai càng, rửa sạch bóng, trong khe giữa thành và đáy thùng còn vệt bột trắng, lốp có một chỗ sứt',
  'v-ketgo': 'Một thùng gỗ thông cũ, đáy đóng nẹp gỗ, trong thùng lót rơm, trên rơm có vài mảnh thạch cao vỡ và một cây đèn pin vỡ kính',
  'v-depchuong': 'Một chiếc dép rọ cao su lật ngửa đế lên, đế có rãnh ngang, giữa đế vá một miếng cao su hình vuông khâu chỉ, kẽ đế dính bột trắng, cát và tro',
  'v-deptam': 'Một chiếc dép rọ cao su lật ngửa đế lên, đế có rãnh ngang, một vết nứt khâu bằng dây kẽm ngoằn ngoèo, kẽ đế dính bùn',
  'v-depky': 'Một đôi giày da đen kiểu đi phố có dây buộc, mũi và gót dính bột thạch cao ngả vàng',
  'v-manhkhuon': 'Mấy mảnh vỡ của một khuôn thạch cao hình cái tô úp ngược, ghép lại trên bao xi măng, mặt khuôn có một vết nứt cũ trám lại, dưới chân khuôn có số 9 sơn đỏ',
  'v-hungam': 'Bốn cái hũ sành đậy nắp gỗ xếp ở góc khuất sau nhà, một cái mở nắp, bên trong là nước đục màu bùn, một bàn tay đang vớt lên một cái tô men nâu dính bùn',
  'v-benso': 'Một bến đò lát ván với cọc tre bên bờ sông, một chiếc ghe máy có mui buộc dây, trong khoang có hai thùng gỗ đóng nắp',
  'v-tomau': 'Một cái tô men nâu vẽ hoa dây còn mới tinh, đặt trên tờ giấy báo, nhìn thấy lòng tô, trong lòng tô nổi một đường gân nhỏ',
  'v-con7': 'Nhìn qua một lỗ tròn vào trong lò gốm đang cháy đỏ cam: ba cái chóp đất nhỏ đứng thành hàng, cái thứ nhất đã gục, cái thứ hai hơi nghiêng, cái thứ ba đứng thẳng',
  'v-demcui': 'Củi tràm chẻ nhỏ, bó bằng dây chuối, xếp thành từng chồng mười bó, nhìn chính diện',
  'v-vongnghia': 'Một cái võng dù xanh mắc giữa hai cột trong nhà kho, đầu võng phía cửa ướt đẫm, giữa chỗ ướt có một khoảng khô hình người nằm co',
  'v-aomua': 'Một chiếc áo mưa ni-lông xanh có mũ, treo trên móc sau cánh cửa ván, vạt trước dính mấy đốm trắng nhỏ',
  'v-bantra': 'Một bàn nước gỗ với ba cái tách còn cặn trà, một bình thủy, một cây đèn dầu và một khoanh nhang muỗi cháy dở trên dĩa',
  'v-bancuoi': 'Một thùng gỗ cũ đặt giữa bàn nước trong nhà, cạnh đó là một cây đèn pin vỡ kính, mấy mảnh thạch cao và một lá thư, nắng chiều hắt xiên qua mặt bàn',
};

module.exports = { style, scenes, people, moods, latePrompts };
