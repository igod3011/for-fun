// SPOILERS. Scenes, chapters, questions, alibi checks, accusation, hints, ending.
const { T } = require('./cards');
const scenes = [
{ id: 'ghenh', n: 'Ghềnh', ch: 1, x: 73, y: 20, lab: 'r', intro: 'Nước mới bắt đầu lên lại. Đá ở đây đen và nhọn, giữa các kẽ còn đọng bọt vàng. Nhàn đã căng dây quanh chỗ ông Bửu nằm.',
  spots: [
  { x: 50, y: 83, l: 'Người nằm dưới tấm bạt', t: 'Bác sĩ Quyền lật góc bạt lên rồi đưa bạn tờ giấy vừa gõ xong. Ông không nói gì về cái chết, chỉ bảo: “Xem tay ông ấy đi.”', g: ['thithe'], more: [{ l: 'Xem lòng bàn tay', g: ['tay'] }, { l: 'Xem chiếc áo mưa', g: ['ao4'] }, { l: 'Lục các túi', g: ['chia1'] }] },
  { x: 27, y: 22, l: 'Ban công tháp phía trên', t: 'Hai mươi tư mét. Từ đây ngước lên chỉ thấy gầm ban công và một mẩu lan can. Dưới chân ban công là nước sâu, không phải đá. Muốn rơi trúng mấy tảng đá chỗ ông Bửu nằm thì phải bay chếch sang trái gần mười mét.' },
  { x: 80, y: 62, l: 'Mặt nước', t: 'Rong trên đá còn rạp cả về hướng bắc, theo con nước ròng suốt đêm qua. Nhàn thả thử một mẩu gỗ. Nó trôi ngược lại, về phía nam: nước đã đổi chiều từ năm giờ sáng.' }] },
{ id: 'hien', n: 'Hiên nhà trạm', ch: 1, x: 31, y: 37, lab: 't', intro: 'Hiên lợp ngói, nhìn thẳng ra tháp. Bốn tách trà từ đêm qua vẫn nằm trên bàn, một con kiến chết trong tách thứ hai.',
  spots: [
  { x: 16, y: 42, l: 'Giá treo áo mưa', t: 'Mấy chiếc áo mưa trắng của trạm, in số trước ngực, còn sũng nước. “Em xin để ráo hẳn rồi hãy lật xem,” Nhàn nói. “Vuốt lúc này là nhòe hết vết.”', t2: 'Áo đã ráo. Nhàn trải sẵn tấm vải trắng dưới sàn để bạn lật từng chiếc.', g: ['giaao'], more: [{ l: 'Lật áo số 2', needs: 'ch4', g: ['ao2'] }, { l: 'Lật áo số 3', needs: 'ch4', g: ['ao3'] }, { l: 'Lật áo số 5', needs: 'ch4', g: ['ao5'] }, { l: 'Lật áo số 6', needs: 'ch4', g: ['ao6'] }] },
  { x: 48, y: 74, l: 'Bàn trà', t: 'Bốn tách, một ấm nguội, một tấm giấy bìa cứng kẹp dưới cái gạt tàn.', g: ['giaymoi'] },
  { x: 70, y: 66, l: 'Chân máy ảnh', t: 'Chân máy của ông Hiển, trên đó không có máy. Ba vết mũi nhọn bấm sâu vào gỗ sàn nằm lệch với chỗ nó đang đứng cả gang tay. Có người đã vác nó đi rồi đặt về.' },
  { x: 81, y: 28, l: 'Nhìn ra tháp', t: 'Bạn ngồi thử vào chỗ của bà Nga.', g: ['tamnhin'] }] },
{ id: 'phongtruc', n: 'Phòng trực', ch: 1, x: 23, y: 51, lab: 'b', intro: 'Mùi giấy cũ và mùi pin. Cái máy vô tuyến kêu rè rè, thỉnh thoảng nhả ra nửa câu của một con tàu nào đó.',
  spots: [
  { x: 33, y: 62, l: 'Máy vô tuyến và cuốn sổ', t: 'Cuốn sổ mở sẵn ở trang đêm qua.', g: ['somay'] },
  { x: 54, y: 24, l: 'Bảng phấn', t: 'Trạm nào cũng có một tấm bảng thế này. Tin bão chép lên cho người đi ngang đọc.', g: ['bangphan'] },
  { x: 80, y: 27, l: 'Tờ giấy ghim trên tường', t: 'Bảng thủy triều, giấy đã ố, cột tháng 10 được khoanh bút chì.', g: ['bangtrieu'] },
  { x: 82, y: 66, l: 'Hộp chìa khóa', t: 'Hai cái móc mang chữ THÁP 1 và THÁP 2 đều trống. Bên cạnh treo cuốn sổ bìa nâu.', g: ['sochia'] }] },
{ id: 'chanthap', n: 'Chân tháp', ch: 1, x: 62, y: 38, lab: 't', intro: 'Tháp xây bằng đá hộc, cao mười tám mét, đứng trên mỏm đá sáu mét. Không có cửa sổ nào ở tầm người với tới. Gió rít qua ổ khóa thành một nốt nhạc.',
  spots: [
  { x: 45, y: 60, l: 'Cửa tháp', t: 'Cửa gỗ lim bọc sắt. Lối duy nhất.', g: ['okhoa'] },
  { x: 73, y: 74, l: 'Kệ gỗ cạnh cửa', t: 'Sáu ngăn, năm bao.', g: ['baocat'] },
  { x: 16, y: 72, l: 'Lối mòn sau tháp', t: 'Lối xuống Bến Dầu, chắn bằng một thanh tre buộc hờ. Trên cỏ sau tháp có ba đầu lọc thuốc lá và một chỗ ngồi bị ép phẳng.' }] },
{ id: 'dinhthap', n: 'Buồng máy đèn', ch: 2, x: 62, y: 38, sub: 1, intro: 'Chín mươi sáu bậc xoáy. Trên cùng là một căn buồng tròn, ở giữa đặt cỗ máy bằng đồng cao ngang ngực, bánh răng ăn khớp nhau và kêu tách, tách, rất kiên nhẫn.',
  spots: [
  { x: 23, y: 73, l: 'Cuốn sổ trên bàn', t: 'Sổ bìa vải, mép giấy bóng vì mười mấy năm ngón tay lật.', g: ['sothap'] },
  { x: 11, y: 55, l: 'Tập giấy đánh máy', t: 'Bản nháp thứ ba, sửa bằng bút chì, nét chữ rất đều.', g: ['baocao'] },
  { x: 32, y: 33, l: 'Cây sắt treo trên tường', t: 'Nó treo đúng móc của nó. Nhàn định cầm lên thì khựng lại, xin bạn đôi găng.', g: ['tayquay'] },
  { x: 53, y: 55, l: 'Cỗ máy', t: 'Trục kéo quấn cáp thép, cáp chui xuống một lỗ vuông trên sàn. Bên dưới là giếng tạ. Trên nóc máy là cái chuông đồng to bằng quả bưởi, có búa gõ khi tạ lên hết.' },
  { x: 84, y: 60, l: 'Ban công', t: 'Gió đẩy bạn một cái như có người đứng sau lưng.', g: ['lancan'] }] },
{ id: 'giengta', n: 'Giếng tạ', ch: 2, x: 62, y: 38, sub: 1, intro: 'Một ống gỗ vuông chạy dọc ruột tháp, có nắp mở để bảo dưỡng ở từng tầng. Nhàn thòng đèn xuống. Quả tạ gang nặng tám mươi ký treo lơ lửng giữa bóng tối, nhích từng chút không nhìn ra được.',
  spots: [
  { x: 50, y: 13, l: 'Ròng rọc trên miệng giếng', t: 'Cáp thép chạy ở rãnh giữa. Rãnh bên cạnh lẽ ra phải bỏ không.', g: ['rongroc'] },
  { x: 70, y: 54, l: 'Vách giếng giữa vạch 7 và 8', t: 'Có gì đó trắng trắng trên nền gỗ đen.', g: ['lodinh'] },
  { x: 40, y: 40, l: 'Quả tạ', t: 'Cạnh dưới quả tạ có một vết xước mới, dính tí dăm gỗ. Nó đã đi ngang một thứ không nên ở đó.' }] },
{ id: 'bendau', n: 'Bến Dầu', ch: 3, x: 72, y: 75, lab: 'b', shut: '“Bến bỏ hoang từ hồi thôi chở dầu hỏa,” Nhàn nói. “Ai cũng khai đêm qua không xuống đó. Mình cần một lý do để mất công tám mươi tư bậc.”', intro: 'Tám mươi tư bậc đá xuống một vũng nước kín như lòng bát. Ngày trước người ta khuân dầu hỏa lên đây. Bây giờ chỉ còn tiếng nước vỗ, đều và nhẹ.',
  spots: [
  { x: 28, y: 36, l: 'Lan can', t: 'Màu đỏ cam chói đến mức trông như vật duy nhất còn sống ở bến này.', g: ['lancanson'] },
  { x: 65, y: 58, l: 'Tấm ván kẻ vạch', t: 'Thước nước. Bạn ngồi xuống bậc đá, mắt ngang mặt ván, và thấy những chấm nhỏ.', g: ['thuocnuoc'] },
  { x: 86, y: 38, l: 'Cửa kho dầu', t: 'Hốc đá có cánh cửa gỗ. Bản lề được tra dầu, mới tra. Kho bỏ hoang thì ai tra dầu bản lề?' }] },
{ id: 'khodau', n: 'Kho dầu cũ', ch: 3, x: 72, y: 75, sub: 1, intro: 'Mùi dầu hỏa đã ăn vào đá, ba mươi năm nữa cũng chưa bay hết. Đèn pin của bạn quét qua mấy thùng phuy và dừng lại ở một thứ không phải đồ cũ.',
  spots: [
  { x: 27, y: 73, l: 'Manh chiếu', t: 'Có người đã nằm ở đây, và nằm có chuẩn bị.', g: ['chonap'] },
  { x: 76, y: 56, l: 'Thùng phuy sau cánh cửa', t: 'Khép cửa lại mới thấy nắp thùng.', g: ['phanthung'] },
  { x: 52, y: 80, l: 'Nền đá gần cửa', t: 'Một vệt dài trên bụi, bề ngang cỡ cái túi xách, kéo ra phía mép nước. Có người đã lôi hành lý đi trong bóng tối và không quay lại xem mình còn sót gì.' }] },
{ id: 'dayphong', n: 'Dãy phòng khách', ch: 4, x: 31, y: 37, sub: 1, intro: 'Lệnh khám phòng đã được đọc qua máy vô tuyến lúc chín giờ. Hành lang bốn cửa, mỗi cửa một mùi khác nhau: dầu gió, thuốc lá, thuốc hiện hình, xà phòng.',
  spots: [
  { x: 14, y: 50, l: 'Phòng bà Nga', t: 'Giường không ai nằm. Vali khóa số, Nhàn thử ngày cưới và nó mở.', g: ['baohiem', 'giayghe'] },
  { x: 34, y: 50, l: 'Phòng Khánh', t: 'Quần áo vứt thành đống. Dưới gối có một tờ giấy gấp nhỏ bằng bao diêm.', g: ['giayno'] },
  { x: 58, y: 50, l: 'Phòng ông Hiển', t: 'Báo cũ phủ kín bàn. Cuốn sổ nhỏ bìa da nằm trên cùng.', g: ['baocu', 'sochup'] },
  { x: 80, y: 50, l: 'Phòng anh Vỹ', t: 'Chăn gấp vuông như hộp. Dép để song song. Căn phòng của một người sẵn sàng rời đi bất cứ lúc nào.', g: ['hopcompa'] },
  { x: 47, y: 82, l: 'Túi thuốc của cô Đường', t: 'Cô để ngoài hành lang cho ai cần thì lấy. Trong túi có một phiếu kẻ tay.', g: ['phieu'] }] },
{ id: 'bencap', n: 'Bến Cập', ch: 4, x: 13, y: 17, lab: 'r', shut: '“Cầu tàu thì mình vừa đi qua,” Nhàn nói. “Chưa có gì để xem. Để em cho người canh, có gì em báo.”', intro: 'Cầu tàu duy nhất còn dùng, ở mặt bắc đảo. Chiếc ghe câu sơn xanh buộc cạnh tàu công an, nhấp nhô như muốn xin đi trước.',
  spots: [
  { x: 24, y: 58, l: 'Lan can sắt', t: 'Gỉ tới mức chạm vào là bong từng vảy, hà bám kín chân. Có một đoạn vảy gỉ bị chà sạch, vừa đúng hai khuỷu tay. Cạnh đó là ba lỗ nhỏ xếp hình tam giác trên ván cầu.' },
  { x: 62, y: 66, l: 'Đống lưới trên ghe', t: 'Tư Rạm tránh sang một bên nhanh hơn mức cần thiết. Trong lưới có một vật màu trắng.', g: ['ao1'] },
  { x: 84, y: 34, l: 'Phao số 3 ngoài khơi', t: 'Phao đèn đánh dấu luồng, chớp hai cái một. Mỏm núi che nó khỏi phần còn lại của đảo. Chỉ đứng ở đây mới thấy.' }] },
];

const chapters = [
{ n: 1, t: 'Nước ròng', x: ['Tàu cập Hòn Lặng lúc 6 giờ 40 sáng chủ nhật, 13 tháng 10 năm 1996. Biển xám, chưa động, nhưng cả con tàu ai cũng nói nhỏ.', 'Đêm qua, sáu người ngồi quanh một bữa tiệc chia tay ngọn hải đăng cũ. Lúc 22 giờ 40, bốn người trong số họ nhìn thấy ông Trịnh Quốc Bửu rơi khỏi ban công tháp. Sáng nay người ta tìm thấy ông dưới Ghềnh.', '“Trông như tai nạn, thưa thủ trưởng,” thượng sĩ Nhàn nói, tay che cuốn sổ khỏi gió. “Bốn nhân chứng, cùng một câu chuyện.” Cô ngập ngừng. “Chỉ có điều họ kể giống nhau quá.”', 'Bão số 8 sẽ tới vào chiều nay. Tàu phải rời đảo lúc 17 giờ. Sau đó, người và dấu vết đều trôi đi hết.'] },
{ n: 2, t: 'Người đứng trên ban công', x: ['Bạn đứng dưới chân tháp, nhìn cái ổ khóa rồi nhìn lên ban công.', 'Một người ở trên. Ổ khóa bập ở dưới, từ bên ngoài. Hai điều đó cùng đúng lúc 22 giờ 25.', '“Em xin được chìa rồi,” Nhàn thở dốc. “Chìa trong túi ông Bửu. Mình lên chứ, thủ trưởng? Với lại ông nhà báo có vẻ đang chờ ai đó hỏi về ảnh.”'] },
{ n: 3, t: 'Tám mươi tư bậc', x: ['Nếu thứ rơi xuống không phải ông Bửu, thì lúc 22 giờ 40 ông Bửu đang ở đâu đó trên đảo, còn thở, và đang nghe tiếng vợ mình khóc.', 'Trong lòng bàn tay ông còn dính câu trả lời. Màu đỏ cam.', 'Nhàn gỡ thanh tre chắn lối mòn. “Bến bỏ hoang mà thủ trưởng,” cô nói, rồi tự im. Trên lan can có dấu tay người.'] },
{ n: 4, t: 'Hai mươi phút', x: ['Đêm qua người ta đếm sai giờ. Mọi người lo chứng minh mình ở đâu lúc 22 giờ 40, trong khi ông Bửu vẫn còn sống.', 'Câu hỏi bây giờ khác hẳn: từ sau 23 giờ 15, ai đã ở đâu?', 'Máy vô tuyến kêu lạch cạch. Đất liền đang đọc nhật ký đêm qua, Nhàn chép không kịp thở. Lệnh khám phòng cũng vừa tới. Ngoài hiên, mấy chiếc áo mưa đã ráo nước, lật xem được rồi. Dưới Bến Cập, tàu công an kè được một chiếc ghe câu lảng vảng quanh đảo từ đêm.', '“Em đi bấm giờ mấy con đường rồi,” Nhàn nói và chìa ra một tờ giấy. “Em chạy tới lần thứ ba thì hiểu vì sao người ta cần tới hai mươi phút.”'], g: ['duyenhai', 'duongdi'] },
];

// need: every group must have at least one pinned card. extra: allowed but not required.
const questions = [
{ id: 'q1', ch: 1, n: 'Lúc 22:25, tháp có điều gì vô lý?', p: 'Có một người đứng trên ban công, và có một chuyện khác xảy ra ở dưới chân tháp cùng lúc. Ghim vật chứng và lời khai cho thấy hai điều đó không thể cùng bình thường.',
  need: [['okhoa'], ['khanh2']], extra: ['chia1', 'sochia', 'giaymoi', 'tamnhin', 'hien1', 'nga1'], miss: ['Còn thiếu một thứ sờ được. Vật gì ở chân tháp đã ghi lại chuyện lúc ấy?', 'Còn thiếu lời người đã đứng ở đó lúc 22:25. Có ai khai mình ở chỗ khác mà tay lại kể chuyện khác không?'],
  g: ['s1'], open: 2, done: 'Khóa bập từ bên ngoài. Vậy ông Bửu bị nhốt trên đó, hoặc người trên đó không phải ông Bửu.' },
{ id: 'q2', ch: 2, n: 'Ai đã đứng ngoài ban công tối qua?', p: 'Bốn người thề đó là ông Bửu. Chọn câu trả lời của bạn và ghim ít nhất hai đầu mối, trong đó có một thứ cho thấy bóng áo trắng ấy đã đứng như thế nào.',
  ans: { type: 'pick', opts: [['buu', 'Ông Bửu'], ['khanh', 'Khánh'], ['vy', 'Anh Vỹ'], ['la', 'Một người lạ'], ['khong', 'Không phải người']], ok: ['khong'] },
  need: [['phim1'], ['okhoa', 'khanh2', 's1', 'baocat', 'lancan', 'ao1']], extra: ['tamnhin', 'giaao', 'rongroc', 'hien1', 'lodinh', 'chia1'], miss: ['Còn thiếu thứ cho thấy bóng áo trắng ấy đứng ra sao suốt bấy nhiêu phút.', 'Bức ảnh nói một nửa. Nửa kia nằm ở chân tháp hoặc trên lan can: vì sao không thể là người, hay nó được làm bằng gì?'], wrongAns: 'Nhàn nhìn lại hai tấm ảnh. “Nếu là một con người thì phải thở chứ, thủ trưởng.”',
  g: ['s2'], done: 'Một chiếc áo mưa nhồi bao cát. Bốn nhân chứng không nói dối, họ chỉ nhìn thấy đúng thứ người ta muốn họ thấy.' },
{ id: 'q3', ch: 2, n: 'Cái gì đã đẩy nó xuống?', p: 'Cửa khóa, tháp không người. Tính xem quả tạ đi ngang chỗ lạ trong giếng lúc mấy giờ, rồi ghim: chỗ lạ ấy, giờ lên tạ trước đó, và tốc độ của quả tạ.',
  ans: { type: 'time', min: T('21:00'), max: T('24:00'), ok: [T('22:38'), T('22:41')] },
  need: [['lodinh'], ['sothap'], ['baocao', 'thuc4']], extra: ['rongroc', 'lancan', 's2', 'phim1'], miss: ['Trong giếng tạ có một chỗ vừa bị đóng đinh. Bạn chưa ghim nó.', 'Muốn tính thì phải biết tạ bắt đầu xuống từ lúc nào. Trên tháp có chỗ ghi.', 'Còn thiếu tốc độ của quả tạ. Có người biết, và có người đã đo.'], wrongAns: 'Nhàn cộng nhẩm. “Em ra giờ khác. Thủ trưởng lấy số mét chia cho tốc độ, rồi cộng vào giờ tạ lên đủ xem.”',
  g: ['s3'], done: '7,3 mét chia 2 là 3 giờ 39 phút. Mười chín giờ cộng vào thành 22 giờ 39. Quả tạ đã làm thay việc của một bàn tay.' },
{ id: 'q4', ch: 2, n: 'Rời tháp, ông Bửu đã đi đâu?', p: 'Ông Bửu đã ở một chỗ nào đó trước khi chết. Người ông còn giữ dấu vết của chỗ ấy. Chọn nơi và ghim đầu mối.',
  ans: { type: 'pick', opts: [['nha', 'Nhà trạm'], ['bencap', 'Bến Cập'], ['bendau', 'Bến Dầu'], ['ghenh', 'Ghềnh'], ['thap', 'Vẫn ở trong tháp']], ok: ['bendau'] },
  need: [['tay'], ['thuc5']], extra: ['thithe', 'ao4', 's2', 'thuc6'], miss: ['Nhìn lại những gì tìm thấy trên người ông Bửu. Thứ nào không thể có ở ban công tháp?', 'Bạn có dấu vết, nhưng chưa có ai nói cho biết dấu vết ấy từ đâu ra. Hỏi người giữ đảo.'], wrongAns: '“Chỗ ấy em xem rồi, không có gì khớp với người ông Bửu cả,” Nhàn nói.',
  g: ['s4'], open: 3, openNeeds: ['q2', 'q3'], done: 'Cả đảo chỉ có một chỗ để dính thứ sơn ấy. Ông Bửu đã vịn tay xuống Bến Dầu.' },
{ id: 'q5', ch: 3, n: 'Ông Bửu còn sống chắc chắn tới lúc nào?', p: 'Trong kho dầu có một thứ ông Bửu chỉ có thể làm khi còn sống, và chỉ làm được sau một giờ nhất định. Chỉnh kim tới giờ ấy và ghim hai đầu mối.',
  ans: { type: 'time', min: T('21:30'), max: T('24:30'), ok: [T('22:59'), T('23:06')] },
  need: [['phanthung'], ['somay', 'duyenhai']], extra: ['bangphan', 'chonap'], miss: ['Ông Bửu đã để lại chữ viết ở đâu đó dưới bến.', 'Có chữ rồi. Nhưng con số ấy xuất hiện lần đầu lúc nào? Có một cuốn sổ ghi lại.'], wrongAns: '“Em so hai bản tin bão rồi. Số trên nắp thùng không phải số của giờ thủ trưởng chọn,” Nhàn nói.',
  g: ['s5'], done: 'Tọa độ ấy lên sóng lần đầu lúc 23 giờ. Hai mươi phút sau khi “rơi”, ông Bửu ngồi trong kho dầu chép tin bão.' },
{ id: 'q6', ch: 3, n: 'Nhát đánh không thể sớm hơn mấy giờ?', p: 'Máu trên thước nước cho biết mực nước lúc nó bắn lên. Tính giờ và ghim hai đầu mối.',
  ans: { type: 'time', min: T('21:30'), max: T('24:30'), ok: [T('23:13'), T('23:17')] },
  need: [['thuocnuoc'], ['bangtrieu']], extra: ['somay', 'thithe', 'phanthung', 's5'], miss: ['Hãy tìm nơi máu bắn lên mà nước biển chưa kịp xóa.', 'Muốn đổi mực nước ra giờ thì cần một thứ treo trong phòng trực.'], wrongAns: 'Nhàn dò ngón tay theo bảng. “Vạch thấp nhất có máu là 1,30. Lúc thủ trưởng nói, nước không nằm ở đó. Giữa hai mốc trong bảng thì nước xuống đều.”',
  g: ['s6'], open: 4, openNeeds: ['q5'], done: 'Giữa 23:00 và 23:30 nước xuống từ 1,40 tới 1,20. Vạch 1,30 ló lên lúc 23 giờ 15. Trước giờ đó, chưa có nhát đánh nào.' },
{ id: 'q7', ch: 4, n: 'Áo số 4 rời nhà sớm nhất lúc nào?', p: 'Người chết mặc áo số 4. Nhưng ông Bửu mặc áo khác khi đi khỏi nhà. Chỉnh kim tới giờ muộn nhất mà áo số 4 chắc chắn còn ở nhà, rồi ghim đầu mối.',
  ans: { type: 'time', min: T('21:30'), max: T('24:30'), ok: [T('22:49'), T('22:52')] },
  need: [['ao4', 'giaao'], ['duong1', 'phim2']], extra: ['ao1', 'duong3'], miss: ['Ghim chính chiếc áo hoặc chỗ nó từng treo.', 'Ai, hoặc cái gì, đã nhìn thấy chiếc áo ấy còn trên giá?'], wrongAns: '“Lúc ấy chưa phải lần cuối có người thấy nó, hoặc nó đã đi rồi,” Nhàn lật sổ. “Thủ trưởng xem lại lúc phát áo.”',
  g: ['s7'], done: 'Lúc 22:50 áo còn trên giá. Người mang nó xuống bến là người trong nhà, và biết phải mặc áo trắng cho cái xác.' },
{ id: 'q8', ch: 4, n: 'Tạ thật sự lên tới đỉnh lúc nào?', p: 'Sổ trực đèn ghi một giờ. Cỗ máy ghi một giờ khác. Chỉnh kim tới giờ thật và ghim đầu mối.',
  ans: { type: 'time', min: T('22:30'), max: T('24:00'), ok: [T('23:03'), T('23:07')] },
  need: [['duyenhai'], ['duong2', 'baocao', 'thuc4']], both: 1, extra: ['thuc3', 'thuc7', 'vy2', 'sothap', 'somay'], miss: ['Có hai cách: đếm lùi từ lúc đèn đứng, hoặc tìm giờ của tiếng chuông. Cách nào cũng cần một cuốn sổ không nằm trên đảo.', 'Còn thiếu một nửa phép tính. Một chu kỳ dài bao lâu, hoặc tiếng chuông rơi vào lúc nào của bản tin?'], wrongAns: '“Em thử ngược lại từ lúc thấu kính ngừng quay, không ra giờ này,” Nhàn nói.',
  g: ['s8'], done: 'Đèn đứng lúc 5 giờ 5, lùi sáu tiếng là 23 giờ 5. Đúng lúc cô Đường nghe chuông. Dòng 23:35 trong sổ là bịa.' },
{ id: 'q9', ch: 4, n: 'Thứ gì gây ra vết thương?', p: 'Ghim vết thương và vật khớp với nó.',
  need: [['thithe'], ['tayquay']], extra: ['vy2', 'sothap'], miss: ['Vết thương được mô tả chính xác tới từng mi-li-mét trong một tờ giấy.', 'Tìm vật có đầu vuông đúng cỡ ấy. Đáng lẽ nó phải bẩn mà lại sạch.'],
  g: ['s9'], done: 'Khối vuông 32 mm ở đầu tay quay. Ai lau nó bằng dầu hỏa thì biết mình đang lau cái gì.' },
{ id: 'q10', ch: 4, n: 'Ai mở khóa cửa tháp lúc 22:41?', p: 'Lúc 22:25 cửa còn khóa ngoài. Lúc 22:43 ông Hiển đã leo được nửa thang. Chọn người và ghim đầu mối về chìa khóa.',
  ans: { type: 'pick', opts: 'people', ok: ['vy'] },
  need: [['chia1'], ['sochia']], extra: ['okhoa', 'khanh2', 'vy1', 's1'], miss: ['Một chìa đang nằm ở đâu, bạn đã thấy tận mắt.', 'Có mấy chìa, ai giữ? Phòng trực có sổ.'], wrongAns: '“Người ấy lấy chìa ở đâu ra?” Nhàn hỏi.',
  g: ['s10'], done: 'Chìa THÁP 1 nằm trong túi quần cài khuy của người chết. Chỉ còn chìa THÁP 2. Ông Bửu cũng không quay lên mở: vết tay trần trên lan can Bến Dầu chỉ có chiều xuống. Người giữ chìa kia đã giúp dựng màn kịch.' },
];

// Alibi board. window 23:15–23:45. need groups + verdict
const alibis = [
{ who: 'nga', ok: true, claim: 'Nằm ở phòng khách', seg: [['22:51', '24:00']], need: [['duyenhai'], ['phieu']], extra: ['duong3', 'duongdi'], miss: ['Bà ấy có nói chuyện với người ngoài đảo. Tờ giấy nào ghi lại?', 'Từ 23:22 trở đi thì sao? Ai theo dõi bà ấy?'], done: '23:19 bà nói máy, 23:32 đã cắm kim truyền. Mười phút ở giữa không đủ xuống Bến Dầu rồi về.' },
{ who: 'khanh', ok: true, claim: 'Ở Ghềnh, rồi được dìu về nhà', seg: [['22:51', '23:27'], ['23:27', '24:00']], need: [['duyenhai', 'phieu'], ['duongdi']], extra: ['ao6', 'ao2', 'thuc1', 'khanh3', 'thuc7', 's6', 'phieu'], miss: ['Có tờ giấy nào ghi giờ cậu ấy về tới nhà không?', 'Đã biết giờ về. Giờ thử tính: từ 23:15 ở Bến Dầu thì sớm nhất mấy giờ về tới?'], done: 'Đánh lúc 23:15, thêm 8 phút, thêm 6 phút đường: sớm nhất 23:29 mới về tới. Khánh đã ở nhà lúc 23:27, bằng một chân.' },
{ who: 'thuc', ok: true, claim: 'Ở Ghềnh, dìu Khánh về, rồi cầm máy', seg: [['22:51', '23:27'], ['23:27', '24:00']], need: [['duyenhai'], ['duongdi']], extra: ['ao2', 'khanh3', 'phieu', 'thuc1', 's6'], miss: ['Đất liền có nghe thấy ông ấy không?', 'Đủ giờ có mặt rồi. Còn thiếu quãng đường để loại hẳn.'], done: 'Về tới nhà 23:27, cầm máy từ 23:31 tới 23:37, điểm danh 23:45. Không khoảng nào đủ mười chín phút.' },
{ who: 'duong', ok: true, claim: 'Ở phòng trực, nói máy với đất liền', seg: [['22:51', '24:00']], need: [['duyenhai']], extra: ['phieu', 'somay', 'duongdi', 'duong4'], miss: ['Cô ấy nói máy với ai? Phía bên kia có ghi sổ không?'], done: 'Đất liền giữ máy với cô liên tục từ 23:08 tới 23:31, sau đó cô cắm kim truyền lúc 23:32.' },
{ who: 'hien', ok: true, claim: 'Quanh quẩn trong sân', claim2: ['hien3', 'Ở Bến Cập chụp ảnh'], first: 'Ông ấy nói quanh quẩn trong sân. Áo mưa ông mặc lại dính thứ không có trong sân. Hỏi cho ra lời khai thật đã.', seg: [['22:51', '23:38'], ['23:38', '24:00']], need: [['phim2'], ['duyenhai']], extra: ['ao5', 'sochup', 'duongdi', 'hien3'], miss: ['Lời khai đầu của ông ấy không đúng. Có thứ gì chụp được chỗ ông ấy thật sự đứng?', 'Bức ảnh không ghi giờ. Nhưng con tàu trong ảnh thì có người ghi.'], done: 'Tàu ngang phao số 3 lúc 23:24, và chỉ ở Bến Cập mới chụp được. Từ đó tới Bến Dầu mười phút, không kịp trước cũng không kịp sau.' },
{ who: 'vy', ok: false, claim: 'Trên tháp, lên tạ tới 23:35', seg: [['22:51', '23:38'], ['23:38', '24:00']], need: [['duyenhai', 'duong2', 's8', 'thuc3'], ['sothap', 'vy2', 's8', 'baocao', 'thuc4']], both: 1, extra: ['thuc7', 'somay', 'duongdi'], miss: ['Bạn cần một thứ ghi nhận cỗ máy từ bên ngoài buồng máy.', 'Ghim thêm chính lời khai hoặc quy luật của cỗ máy để thấy chỗ vênh.'], done: 'Tạ tới đỉnh lúc 23:05. Từ đó tới lúc về nhà 23:40, ba mươi lăm phút không ai và không vật gì chứng thực.' },
{ who: 'ram', ok: true, claim: 'Trong đất liền, rồi trên ghe', seg: [['22:51', '23:40'], ['23:40', '24:00']], need: [['dondo']], extra: ['ram1', 'giayghe'], miss: ['Ông ấy có một tờ giấy đóng dấu.'], done: 'Xuất bến 23:40, bốn mươi lăm phút mới ra tới đảo.' },
];

const board = { a: '23:15', b: '23:45', t: 'Khoảng cần soi là từ 23:15, lúc bậc đá vừa ló khỏi nước, tới 23:45, lúc đài điểm danh. Với mỗi người, ghim thứ chứng thực hoặc đánh đổ lời khai, rồi kết luận.' };
const accuse = {
  who: [['khong', 'Không ai, đây là tai nạn hoặc tự vẫn'], ['la', 'Một người lạ lẻn lên đảo']],
  places: [['thap', 'Ban công hoặc trong tháp'], ['chanthap', 'Chân tháp'], ['ghenh', 'Ghềnh'], ['bendau', 'Bến Dầu'], ['bencap', 'Bến Cập'], ['nha', 'Nhà trạm']],
  ok: { who: 'vy', place: 'bendau', time: [T('23:15'), T('23:31')] },
  cards: {
    fall: { l: 'Thứ mọi người thấy rơi lúc 22:40', ok: ['ao1', 'baocat', 's2', 'phim1'], no: 'Bạn nói thứ rơi xuống là “{c}”. Bốn người đã nhìn thấy một bóng áo trắng đứng im rồi lật qua lan can. Vật bạn chọn không giải thích được cái bóng ấy.' },
    timer: { l: 'Thứ hẹn giờ cho cú rơi', ok: ['lodinh', 's3', 'baocao', 'rongroc', 'thuc4'], no: 'Bạn nói “{c}” làm cho cú rơi xảy ra đúng lúc. Nhưng tháp khóa từ bên ngoài, trong đó không có ai. Thứ gì trong tháp tự chuyển động đều đặn suốt đêm?' },
    weapon: { l: 'Hung khí', ok: ['tayquay', 's9'], no: 'Bác sĩ Quyền đặt “{c}” cạnh biên bản khám nghiệm và lắc đầu. Hình dạng vết thương không khớp.' } },
  before: 'Theo bạn, ông Bửu bị đánh lúc {t}. Nhưng có một dấu vết của chính ông xuất hiện sau giờ đó. Người chết không để lại thứ ấy được.',
  mid: 'Theo bạn, ông Bửu bị đánh lúc {t}. Lúc ấy chỗ có máu bắn vẫn còn chìm dưới nước.',
  after: 'Theo bạn, ông Bửu bị đánh lúc {t}. Muộn quá: tính cả thời gian thu xếp cái xác và đường về, kẻ ra tay không kịp có mặt ở lần điểm danh đầu tiên.',
  place: 'Bạn chọn {p}. Hãy nghĩ về nơi tìm thấy máu, chứ không phải nơi tìm thấy người.',
  whoNo: {
    khong: 'Nếu không có ai ra tay, thì ai đã mặc áo mưa cho ông Bửu sau khi ông đã ngã, rồi cài lệch hàng khuy?',
    la: 'Người lạ thì phải vào nhà lấy chiếc áo số 4, trong lúc có hai người ngồi nhìn thẳng ra hiên. Lại phải lên tháp mượn một món đồ rồi trả về đúng móc. Bạn giải thích hai chuyện ấy ra sao?',
    nga: 'Trong khoảng giờ bạn vừa chọn, bà Nga đã nói chuyện với một người không ở trên đảo. Và người muốn chồng chết thì đã không trả tiền cho ghe đến đón. Bạn đang đứng trên động cơ, chưa có thời gian.',
    khanh: 'Khánh có động cơ, nói dối, và vắng mặt lúc 22:40. Nhưng 22:40 không phải lúc ông Bửu chết. Tính từ giờ bạn chọn, cậu ta phải về tới nhà lúc nào? Có người đã ghi giờ cậu ta về thật.',
    thuc: 'Ông Thục có nói dối, nhưng về chuyện khác. Trong khoảng giờ bạn chọn, ông phải ở cạnh một người không đi nổi. Lúc họ về tới nhà có người ghi lại.',
    duong: 'Cô Đường có lý do để căm ghét ông Bửu. Nhưng vào đúng giờ bạn chọn, cô đang nói, và ở đầu bên kia có người vừa nghe vừa chép.',
    hien: 'Ông Hiển nói dối về chỗ đứng của mình. Nhưng chỗ đứng thật của ông có ghi trên phim, và con tàu trong ảnh có giờ chính xác.',
    ram: 'Tư Rạm tới đảo lúc nào? Trong túi ông có một con dấu trả lời thay ông.' },
  final: {
    last: 'Vỹ mở nắp hộp ra rồi đóng lại. Anh không còn gì để phản biện.',
    intro: ['Phòng khách. Gió đã bắt đầu giật cửa chớp. Sáu người ngồi đúng chỗ họ ngồi đêm qua.', 'Bạn nói tên anh. Không ai kêu lên. Chỉ có ông Thục từ từ quay đầu lại, như một cỗ máy cũ.', 'Vỹ đặt hai tay lên bàn, ngay ngắn. “Đồng chí cho tôi phản biện chứ?”'],
    steps: [
    { id: 'f1', say: '“Mười giờ bốn mươi, ông Bửu rơi. Lúc đó tôi ngồi ở hiên, bên cạnh ba người. Đồng chí không thể buộc tội tôi về một việc xảy ra trước mắt nhân chứng.”', ask: 'Đưa ra thứ cho thấy ông Bửu còn sống sau 22:40.', ok: ['phanthung', 'thuocnuoc', 's5', 's6'], win: '“Thứ rơi lúc ấy là một chiếc áo. Còn đây là việc ông Bửu làm sau khi đã ‘rơi’.”\n\nBà Nga bưng mặt. Vỹ gật đầu, như người chấm một bước giải đúng.', no: 'Vỹ xem qua. “Vật này không nói ông ấy còn sống lúc nào cả.”' },
    { id: 'f2', say: '“Vậy cứ cho là sau đó. Từ mười một giờ mười tới mười một giờ ba lăm tôi lên tạ. Sổ trực ghi rõ. Trước đó tôi gỡ cáp. Tôi không rời buồng máy.”', ask: 'Đưa ra thứ làm sập giờ giấc trong sổ của anh ta.', ok: ['duyenhai', 'duong2', 's8', 'thuc3'], win: '“Đèn đứng lúc năm giờ năm. Sáu tiếng, sai số hai phút. Tạ lên tới đỉnh lúc mười một giờ năm. Chuông kêu đúng lúc ấy, và chỉ kêu một lần.”\n\n“Sáu tiếng,” ông Thục lặp lại, rất khẽ. “Trăm năm nay nó vẫn sáu tiếng.”', no: '“Cái đó không cãi được với cuốn sổ,” Vỹ nói. Đúng là chưa cãi được. Bạn cần thứ gì đếm giờ chính xác hơn mực.' },
    { id: 'f3', say: '“Thế thì đồng chí chứng minh được tôi không ở trên tháp. Nhưng không ở trên tháp không có nghĩa là ở Bến Dầu. Tôi đã nói, tôi chưa hề xuống đó.”', ask: 'Đưa ra thứ đặt anh ta ở đúng nơi gây án.', ok: ['ao3'], win: 'Bạn trải chiếc áo mưa số 3 lên bàn, lật cổ tay phải ra. Vệt sơn đỏ cam vẫn chưa khô.\n\n“Cả đảo có đúng một lon sơn. Lúc mười giờ năm mươi chiếc áo này còn trắng tinh, và anh là người mặc nó.”\n\nVỹ nhìn cái vệt rất lâu. “Tối quá,” anh nói. “Tôi không nhìn thấy.”', no: '“Vật này có tên tôi không?” Vỹ hỏi. Bạn cần một dấu vết của Bến Dầu nằm trên thứ thuộc về anh ta trong đêm ấy.' },
    { id: 'f4', say: '“Tôi đánh ông ấy bằng gì?”', ask: 'Đưa ra hung khí.', ok: ['tayquay', 's9'], win: '“Tay quay máy đèn. Đầu vuông ba mươi hai mi-li-mét. Anh khai nó ở trong tay anh suốt từ mười giờ năm ba tới mười một giờ ba tám. Tôi tin câu đó.”', no: '“Nó không khớp,” bác sĩ Quyền nói nhỏ sau lưng bạn.' },
    { id: 'f5', say: 'Anh im lặng. Rồi hỏi, không phải như người chối tội mà như người thật sự muốn biết: “Tôi mới gặp ông ấy ba lần. Sao tôi phải làm thế?”', ask: 'Đưa ra lý do.', ok: ['hopcompa'], win: 'Bạn đặt cái hộp com-pa xuống bàn và mở nắp.\n\n“Ba Vinh,” ông Hiển đọc thành tiếng, rồi thôi.', no: '“Không,” Vỹ nói. “Không phải vì cái đó.”' }] },
};

const hints = [
{ until: 'okhoa', h: ['Có một nơi ai cũng nhắc tới mà bạn chưa xem kỹ.', 'Mọi chuyện bắt đầu ở tháp đèn. Hãy xem lối vào của nó.', 'Đến Chân tháp và xem cánh cửa.'] },
{ until: 'khanh1', h: ['Bốn người ngồi ở hiên lúc 22:40. Những người còn lại thì sao?', 'Có một người không ai nhìn thấy lúc ấy. Hỏi cậu ta.', 'Gặp Khánh, hỏi lúc bố cậu rơi thì cậu ở đâu.'] },
{ until: 'khanh2', h: ['Có một lời khai không khớp với bàn tay của chính người khai.', 'Khánh nói mình ở Bến Cập. Thứ ở chân tháp thì bảo có người đã đứng đó.', 'Vào phần Đối chất với Khánh, chọn lời khai về Bến Cập, đưa ra ổ khóa cửa tháp.'] },
{ until: 'q1', h: ['Bạn đã có đủ để nêu ra điều vô lý đầu tiên.', 'Vào mục Suy luận, đặt vật ở chân tháp cạnh lời khai mới của Khánh.', 'Ghim Ổ khóa cửa tháp và lời Khánh “cửa tháp khóa từ bên ngoài”.'] },
{ until: 'phim1', h: ['Có người đã nhìn ban công bằng thứ chính xác hơn mắt.', 'Máy ảnh trên hiên là của ai? Hỏi ông ấy.', 'Hỏi ông Hiển có chụp gì trước lúc đó không.'] },
{ until: 'q2', h: ['Xem kỹ mô tả hai tấm ảnh. Cái gì nhòe, cái gì không?', 'Ai đứng im được bốn mươi giây giữa gió? Và đứng y nguyên mười một phút sau?', 'Trả lời “Không phải người”, ghim hai tấm ảnh đêm cùng ổ khóa hoặc kệ cát.'] },
{ until: 'lodinh', h: ['Trong tháp có một thứ chuyển động suốt đêm mà không cần ai.', 'Cỗ máy quả tạ. Xem chỗ nó đi qua.', 'Đến Giếng tạ, xem vách giếng giữa vạch 7 và 8.'] },
{ until: 'q3', h: ['Quả tạ là một chiếc đồng hồ. Bạn chỉ cần đọc nó.', 'Giờ lên tạ có trong Sổ trực đèn, tốc độ có trong báo cáo khảo sát. Lấy 7,3 chia 2.', '19 giờ cộng 3 giờ 39 phút. Ghim lỗ đinh, sổ trực đèn và báo cáo khảo sát.'] },
{ until: 'thuc5', h: ['Người ông Bửu dính một thứ lạ.', 'Trong lòng bàn tay ông có vệt đỏ cam. Ai trên đảo biết nó từ đâu ra?', 'Xem kỹ bàn tay ông Bửu ở Ghềnh, rồi hỏi ông Thục chỗ nào mới sơn.'] },
{ until: 'q4', h: ['Dấu vết trên người ông Bửu chỉ đường đấy.', 'Ghép vệt trong lòng bàn tay với lời ông Thục về lon sơn.', 'Chọn Bến Dầu, ghim vệt đỏ cam và lời ông Thục về lon sơn duy nhất.'] },
{ until: 'phanthung', h: ['Có người đã chờ ở dưới bến khá lâu. Người chờ lâu thì hay làm gì đó.', 'Xem hết kho dầu, cả chỗ khuất.', 'Đến Kho dầu cũ, xem thùng phuy sau cánh cửa.'] },
{ until: 'q5', h: ['Mấy con số viết phấn kia là gì, và ai có thể biết chúng?', 'So tọa độ trên nắp thùng với hai bản tin trong Sổ máy vô tuyến.', 'Chỉnh kim tới 23:00, ghim nét phấn và sổ máy vô tuyến.'] },
{ until: 'q6', h: ['Biển cũng là một chiếc đồng hồ.', 'Hạt máu thấp nhất ở vạch 1,30. Tra bảng thủy triều xem lúc nào nước xuống tới đó.', 'Giữa 23:00 (1,40) và 23:30 (1,20) là 23:15. Ghim thước nước và bảng thủy triều.'] },
{ until: 'baohiem', h: ['Lệnh khám phòng đã có.', 'Dãy phòng khách giữ nhiều điều người ta không khai.', 'Đến Dãy phòng khách và xem từng phòng.'] },
{ until: 'nga2', h: ['Có người biết trước rằng chồng mình sẽ “rơi”.', 'Bà Nga nói chồng không định đi đâu. Trong phòng bà có giấy tờ nói ngược lại.', 'Đối chất bà Nga: chọn lời “không có gì bất thường”, đưa hợp đồng bảo hiểm hoặc giấy thuê ghe.'] },
{ until: 'phim2', h: ['Một nhân chứng nói máy mình hết phim. Áo mưa của ông ấy kể chuyện khác.', 'Gỉ sắt và vảy hà trên áo số 5 từ đâu ra? Sổ ghi kiểu chụp cũng có câu trả lời.', 'Đối chất ông Hiển: chọn lời “máy hết phim”, đưa áo mưa số 5 hoặc sổ ghi kiểu chụp.'] },
{ until: 'q8', h: ['Có một dòng trong Sổ trực đèn mà cỗ máy không đồng ý.', 'Đất liền ghi giờ đèn ngừng quay. Tạ chạy được đúng sáu tiếng. Đếm lùi.', '05:05 lùi sáu tiếng là 23:05. Ghim nhật ký Đài Duyên hải và báo cáo khảo sát.'] },
{ until: 'tayquay', h: ['Hung khí thường nằm đúng chỗ của nó, vì như thế không ai để ý.', 'Trong buồng máy đèn có một vật sạch hơn mọi vật khác.', 'Đến Buồng máy đèn, xem cây sắt treo trên tường.'] },
{ until: 'q9', h: ['Vết thương có hình của thứ gây ra nó.', 'Cạnh 32 mm, góc vuông. Bạn đã đo một vật như thế trong buồng máy đèn.', 'Ghim biên bản khám nghiệm và tay quay máy đèn.'] },
{ until: 'ao3', h: ['Có thứ bạn từng đi ngang qua ở hiên, lúc chưa biết phải tìm gì.', 'Bến Dầu để lại màu trên bất cứ ai vịn lan can. Áo mưa nào có màu ấy?', 'Đến Hiên nhà trạm, xem giá treo áo rồi lật từng chiếc.'] },
{ until: 'hopcompa', h: ['Bạn biết có người ra tay. Bạn đã biết vì sao chưa?', 'Có người trên đảo mang theo quà của cha mình.', 'Đến Dãy phòng khách, xem hết bốn phòng.'] },
{ until: 'alibi', h: ['Mở Bảng giờ. Loại từng người bằng giấy tờ, đừng bằng cảm giác.', 'Nhật ký Đài Duyên hải và bảng đo đường đi loại được gần hết. Riêng ông Hiển cần tấm ảnh, Tư Rạm cần con dấu.', 'Người cuối cùng còn lại là người có lời khai không đứng vững khi so với giờ đèn ngừng quay.'] },
{ until: 'end', h: ['Bạn đã có đủ để buộc tội. Nhớ: hỏi ai có mặt ở nơi có máu, sau khi nước rút.', 'So các áo mưa ở hiên với danh sách ai mặc số nào.', 'Tìm chiếc áo dính thứ sơn chỉ có ở Bến Dầu, rồi mở mục Buộc tội.'] },
];

// True timeline. at = place per person per minute segment; used by the ending replay and by the checker.
const truth = {
  steps: [
  ['19:00', 'Ông Thục lên đủ tạ. Cỗ máy bắt đầu một chu kỳ sáu tiếng. Chốt gỗ đã nằm sẵn ở vạch 7,3 từ buổi chiều, lúc Vỹ một mình “đo giếng tạ”.'],
  ['21:45', 'Ông Bửu mặc áo số 1, đi lên tháp. “Nửa đêm hãy lên nâng cốc với tôi.”'],
  ['21:55', 'Trên ban công, ông xỏ thanh tre vào hai ống tay áo, nhồi bao cát, dựng nó tì vào lan can. Một sợi cước giữ nó, chạy qua ròng rọc xuống cái chốt.'],
  ['22:02', 'Ông khóa cửa tháp từ bên ngoài, vịn lan can còn ướt sơn mà xuống Bến Dầu. Ít phút sau, bốn người ra hiên pha trà và ngắm một chiếc áo mưa.'],
  ['22:25', 'Khánh gọi bố. Áo mưa không trả lời. Cậu đập khóa đến đứt tay.'],
  ['22:39', 'Quả tạ đi ngang vạch 7,3. Chốt bật.'],
  ['22:40', '“Sao ông ấy nhoài ra thế kia,” Vỹ nói, và mọi người ngẩng lên vừa kịp.'],
  ['22:41', 'Vỹ chạy tới trước tiên, mở khóa bằng chìa THÁP 2, giật mẩu cước còn lại nhét vào túi. Một đoạn kẹt trong ròng rọc.'],
  ['22:50', 'Phát áo ở hiên. Vỹ quay lại “lấy đèn pin”, giấu áo số 4 dưới áo mình.'],
  ['22:53', 'Anh lên tháp quay tạ. Ông Bửu ở dưới kho dầu bật đài bán dẫn, đợi tin bão.'],
  ['23:05', 'Chuông kêu. Bản tin vừa hết. Ông Bửu viết xong dòng phấn. Vỹ cầm tay quay đi xuống cầu thang tám mươi tư bậc.'],
  ['23:09', 'Ông Bửu tưởng người ta xuống báo tin mọi việc trót lọt. Vỹ hỏi ông về một đêm tháng 11 năm 1987.'],
  ['23:20', 'Ông Bửu bước xuống bậc thứ năm nhìn ra biển tìm ánh đèn ghe, quay lưng lại.'],
  ['23:22', 'Vỹ lấy áo số 4 mặc cho người chết, vì bốn người đã thấy ông mặc áo trắng khi rơi. Trời tối, anh cài lệch một khuy.'],
  ['23:27', 'Ông Thục dìu Khánh vào nhà. Vỹ đẩy cái xác xuống nước ròng, ném theo túi hành lý, dội bậc đá.'],
  ['23:35', 'Anh trở lại buồng máy, lau tay quay bằng dầu hỏa, viết vào sổ một dòng sai.'],
  ['23:40', 'Vỹ về tới nhà, ngồi xuống giữa mọi người. 23:45, đài điểm danh đủ sáu.'],
  ['00:25', 'Tư Rạm gọi khẽ ở Bến Dầu. Không ai thưa.'],
  ['05:05', 'Ông Thục còn ngủ vì viên thuốc. Quả tạ chạm đáy, đèn đứng. Sáu tiếng, không sai một phút.'],
  ],
  // who: [from, place]
  at: {
    buu: [['19:00', 'nha'], ['21:47', 'thap'], ['22:10', 'bendau'], ['23:30', 'bien'], ['01:30', 'ghenh']],
    vy: [['19:00', 'nha'], ['22:41', 'thap'], ['22:49', 'nha'], ['22:53', 'thap'], ['23:09', 'bendau'], ['23:35', 'thap'], ['23:40', 'nha']],
    thuc: [['19:00', 'nha'], ['22:43', 'thap'], ['22:49', 'nha'], ['22:56', 'ghenh'], ['23:25', 'thap'], ['23:27', 'nha'], ['05:30', 'thap']],
    khanh: [['19:00', 'nha'], ['22:20', 'thap'], ['22:49', 'nha'], ['22:56', 'ghenh'], ['23:25', 'thap'], ['23:27', 'nha']],
    hien: [['19:00', 'nha'], ['22:43', 'thap'], ['22:49', 'nha'], ['22:56', 'bencap'], ['23:38', 'nha']],
    duong: [['19:00', 'nha']], nga: [['19:00', 'nha']],
    ram: [['19:00', 'datlien'], ['00:25', 'bendau'], ['01:10', 'bien'], ['06:40', 'bencap']] },
  attack: T('23:20'),
};

const ending = {
  t: 'Lời của Vỹ', dot: 'Chấm đỏ có chữ B là ông Bửu.',
  confess: ['“Tôi không định giết ông ấy,” Vỹ nói. Rồi anh nghĩ lại, vì anh là người cẩn thận. “Không đúng. Tôi có mang tay quay theo.”', '“Ông ấy tìm tôi hồi tháng tám, sau đợt khảo sát đầu. Ông ấy cần một người hiểu cỗ máy, và trả tiền rất khá. Ông ấy kể kế hoạch của mình như kể chuyện vui. Tôi ngồi nghe, và nhận ra người này đang nhờ con trai của ba tôi giúp ông ta chết giả.”', '“Tôi chỉ muốn ông ấy viết một dòng. ‘Đêm 3 tháng 11, đèn tắt.’ Ba tôi sẽ có lại cái tên của ba tôi. Tôi mang cả bút xuống bến.”', '“Ông ấy cười. Ông ấy bảo: ‘Cháu ạ, tối nay bác chết rồi. Người chết không ký giấy.’”', 'Ngoài kia có tiếng còi tàu giục.', '“Ông ấy nói đúng,” Vỹ nói. “Từ mười giờ bốn mươi, ông ấy đã chết trước bốn nhân chứng. Tôi chỉ… làm cho cuốn sổ khớp lại.”'],
  epi: ['Tàu rời Hòn Lặng lúc 16 giờ 50. Bà Nga ngồi trong khoang, tay cầm vỉ thuốc huyết áp còn hai mươi chín viên. Bà đã xin khai lại từ đầu, cả phần không ai hỏi tới.', 'Khánh đứng ở đuôi tàu, không bật lửa nữa. Ông Hiển ngồi viết, gạch đi, viết lại. Tít bài không phải về ngọn đèn, cũng không phải về ông Bửu. Nó bắt đầu bằng tên một thuyền trưởng.', 'Trước lúc lên tàu, bạn đã thấy ông Thục mở cuốn sổ trực đèn cũ nhất trong tủ, tìm tới một trang của tháng 11 năm 1987, và viết thêm một dòng bên dưới dòng chữ của chính mình.', 'Bão số 8 tới lúc chập tối. Người ta kể rằng đêm ấy đèn Hòn Lặng vẫn quay, bằng máy cũ, và cứ sáu tiếng lại nghe một tiếng chuông.'],
  source: { t: 'Vụ án gốc', x: ['Trò chơi này mượn ý từ vụ “Bản sonata Ánh trăng” trong Thám tử lừng danh Conan.', 'Phần mượn là kiểu bẫy: một thứ chạy theo hẹn giờ khiến mọi người tin án mạng xảy ra vào một lúc khác, và nhờ thế người ra tay có ngoại phạm. Trong truyện, đó là cuộn băng có một đoạn im lặng ở đầu. Bối cảnh món nợ cũ trên một hòn đảo cũng gợi lên từ đó.', 'Phần viết mới: nhân vật, hòn đảo, quả tạ, thủy triều, hung thủ và lý do. Và một chỗ lật ngược. Trong truyện, nạn nhân đã chết trước khi mọi người nghe thấy tiếng nhạc. Ở đây thì ngược lại: lúc mọi người “thấy” ông Bửu chết, ông còn sống, vì chính ông dựng màn kịch ấy. Kẻ giết người chỉ mượn lại nó.'] },
};
// neutral picture ids -> prompts that are only shown once the case is closed
const latePrompts = {
 'c-bendau': 'Tranh ngang 10:7. Bến đá nhỏ kín gió ban ngày: bậc đá chạy chéo từ góc trên trái xuống giữa, lan can sơn đỏ cam; thước nước trắng vạch đen dựng ở hai phần ba bề ngang; bên phải là hốc đá có cửa gỗ', 'c-khodau': 'Tranh ngang 10:7. Trong kho đá tối, một luồng đèn pin; góc dưới trái có manh chiếu, đài bán dẫn và vỉ thuốc; thùng phuy có chữ phấn trên nắp ở ba phần tư bề ngang, cạnh cánh cửa gỗ bên phải',
 'v-ao4': 'Áo mưa trắng số 4 kiểu cũ, khuy cài lệch một nấc, nách trái rách', 'v-tay': 'Lòng bàn tay phải xòe ra, một vệt sơn đỏ cam', 'v-ao2': 'Áo mưa trắng số 2, vai phải dính vài vệt máu nhạt, gấu lấm bùn', 'v-ao3': 'Áo mưa trắng số 3, cận cảnh cổ tay phải có vệt sơn đỏ cam dài', 'v-ao5': 'Áo mưa trắng số 5, khuỷu và bụng lấm tấm gỉ sắt', 'v-ao6': 'Áo mưa trắng số 6, gấu trái rách, bùn tới gối', 'v-okhoa': 'Ổ khóa đồng lớn, vết đập chạy từ thân sang càng khóa', 'v-baocat': 'Kệ gỗ sáu ngăn, năm bao cát, ngăn cuối trống', 'v-tayquay': 'Tay quay sắt hình chữ Z, đầu vuông, sạch bóng', 'v-lancan': 'Lan can sắt vướng sợi bố, vết hằn dây trên trụ', 'v-rongroc': 'Ròng rọc sắt kẹt mẩu cước xanh', 'v-lodinh': 'Vách gỗ có vạch 7 và 8, hai lỗ đinh mới, chốt gỗ buộc cước xanh', 'v-phim1': 'Hai tấm ảnh đêm giống hệt nhau, bóng áo trắng trên ban công hải đăng', 'v-lancanson': 'Lan can sơn đỏ cam, một vết bàn tay, một vết vải quệt', 'v-thuocnuoc': 'Thước nước trắng vạch đen, chùm máu khô tỏa từ vạch 1,30', 'v-phanthung': 'Nắp thùng phuy viết phấn: V 13,3 K 114,2 c10', 'v-chonap': 'Manh chiếu, đài bán dẫn, vỉ thuốc, đầu lọc trong kho tối', 'v-ao1': 'Áo mưa trắng số 1 mắc trong lưới, thanh tre xỏ tay áo, bao bố trong bụng', 'v-hopcompa': 'Hộp com-pa bọc nhung mở nắp, có dòng khắc tay', 'v-phim2': 'Hai tấm ảnh: ba người mặc áo mưa trước giá áo, và vệt đèn tàu qua phao', 'v-thithe': 'Hình vẽ y khoa phía sau đầu người, một ô vuông đánh dấu 32 mm', 'v-chia': 'Chìa khóa đồng cũ buộc thẻ nhôm THÁP 1', 'v-giaao': 'Giá gỗ sáu móc, bốn áo mưa trắng số 2, 3, 5, 6', 'v-bangphan': 'Bảng đen viết phấn: V 13,2 K 114,6 c10' };
module.exports = { board, latePrompts, scenes, chapters, questions, alibis, accuse, hints, truth, ending };
