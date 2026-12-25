// SPOILERS. Statements. who = speaker. Same card format as cards.js, times and counts from model.js.
// true: 0 = a lie, 1 = the truth, 2 = true but leaves something out.  f: facts for the solver, q quotes the card word for word.
const M = require('./model').M;
const L = (id, ch, who, n, h, y, o = {}) => ({ id, ch, pl: who, who, k: 'loi', n, h: h.trim().split(/\n+/).map(p => `<p>${p}</p>`).join('\n'), y, ...o });

const cards = [
// ================= CHƯƠNG 1
L('loc1', 1, 'loc', 'Ông Lộc: tối qua ở nhà', `
“Tối qua tôi ở nhà từ chập tối, không đi đâu. Tôi đun ấm nước, bật đài, bày bàn cờ ra xếp mấy thế một mình.”
“Đang nghe đài thì có tiếng bà Tý kêu ngoài sân sau. Tôi khoác áo đi xuống, mất chừng hai phút. Tới nơi thì ông Nhã nằm đấy rồi.”
“Tôi cầm tay ông ấy. Tay vẫn còn ấm, đồng chí ạ. Tôi cứ gọi mãi.”`,
  'Nói dối. Ông rời phòng lúc 21 giờ 22, để đèn và đài lại. Chỉ có đoạn ông khóc dưới sân là thật.',
  { true: 0, f: [{ t: 'claimHome', who: 'loc', q: 'Tối qua tôi ở nhà từ chập tối, không đi đâu' }] }),

L('loc2', 1, 'loc', 'Ông Lộc: thầy Nhã dạo này', `
“Dạo này ông Nhã ít cười. Đánh cờ thì cầm nhầm quân. Ông ấy hay lo tiền: lương hưu một tháng 300.000, tháng nào cũng mua thuốc ho, lại còn lo cho thằng Dũng.”
“Chuyện đi chép sách thì tôi chỉ nghe ông ấy kể. Ai thuê, chép sách gì, tôi không biết. Tôi còn mừng, vì ông ấy có thêm đồng ra đồng vào.”
“Bạn già với nhau mà tôi không hỏi cho kỹ. Lỗi ấy là của tôi.”`,
  'Nói dối. Chính ông thuê thầy Nhã chép sách. Ông tả thầy buồn để mọi người dễ tin là thầy tự tử.',
  { true: 0, f: [{ t: 'denyNovel', who: 'loc', q: 'Ai thuê, chép sách gì, tôi không biết' }] }),

L('loc3', 1, 'loc', 'Ông Lộc: năm năm không lên sân thượng', `
“Sân thượng thì năm năm nay tôi không lên. Đầu gối tôi hỏng từ mùa đông năm 1994, leo bậc nào biết bậc ấy.”
“Hồi trước, tối mùa hè, tôi với ông Nhã hay ngồi trên ấy hóng gió. Giờ muốn đánh cờ thì ông ấy xuống phòng tôi, hoặc tôi lên phòng ông ấy, đi thong thả là tới.”`,
  'Nói dối. Tối 28/1 ông ở trên sân thượng từ 21 giờ 24 tới 21 giờ 45.',
  { true: 0, f: [{ t: 'denyRoof', who: 'loc', q: 'năm năm nay tôi không lên' }] }),

L('dung1', 1, 'dung', 'Anh Dũng: chạy xe cả tối', `
“Tối qua em chạy xe. Em đi từ 19 giờ 20, khách vẫy đâu thì chở đấy. Xe ôm ai mà nhớ mặt từng người.”
“22 giờ 50 em về tới cổng thì thấy cả khu đứng dưới sân. Em chen vào. Em nhìn thấy đôi dép của chú trước.”`,
  'Nói dối đoạn giữa. Anh ngồi ở một quán phố Ga từ 19 giờ 31 tới 22 giờ 40.',
  { true: 0, f: [{ t: 'claimRide', who: 'dung', q: 'Tối qua em chạy xe' }] }),

L('dung2', 1, 'dung', 'Anh Dũng: em giục chú nhận việc', `
“Hôm 9/1 chú đưa em xem cái thư mời. Chú bảo việc gì mà trả hậu thế, chắc người ta gửi nhầm. Em bảo nhầm thì kệ người ta, chú cứ nhận đi.”
“Thế là tối nào chú cũng đi, 21 giờ mới xong. Được mấy hôm thì chú về cứ tủm tỉm một mình. Em hỏi, chú không nói.”
“Chính em giục đấy. Muốn ghi thì ghi vào.”`,
  'Đúng hết. Anh giục chú vì nhà đang túng, không vì lý do nào khác.',
  { true: 1, f: [{ t: 'urged', who: 'dung', q: 'Chính em giục đấy' }] }),

L('phuong1', 1, 'phuong', 'Bà Phượng: ngồi tính sổ', `
“Tối qua chị ở trong tiệm tính sổ, có mỗi chị với con bé giúp việc. Cuối năm người ta mua nhẫn cưới nhiều, sổ sách cứ ngập lên tận cổ, em ạ.”
“Nghe ngoài sân kêu thì chị chạy ra. Khổ thân thầy Nhã, hiền như đất.”`,
  'Bà ở trong tiệm thật, nhưng không tính sổ, và trong tiệm còn một người nữa.',
  { true: 2, f: [{ t: 'claimShop', who: 'phuong', q: 'Tối qua chị ở trong tiệm tính sổ' }] }),

L('suu1', 1, 'suu', 'Chú Sửu: ngồi ở cổng cả tối', `
“Tối qua tôi ngồi ở cổng, từ chập tối tới lúc xảy ra chuyện.”
“Thằng Dũng dắt xe đi lúc 19 giờ 20. Thầy giáo đi chép sách về lúc 21 giờ 12, chào tôi rồi lên nhà. Người lạ thì không có ai. Khách may áo của cô Thoa thì tối nào chẳng có, tôi quen mặt cả.”
Chú thở dài. “Có thế thôi, các đồng chí ạ.”`,
  'Nói dối. Từ 21 giờ 18 tới 21 giờ 55 cổng không có ai trông. Hai cái giờ chú kể thì đúng.',
  { true: 0, f: [{ t: 'claimGate', who: 'suu', q: 'Tối qua tôi ngồi ở cổng, từ chập tối tới lúc xảy ra chuyện' }, { t: 'teacherBack', at: M('21:12'), q: '21 giờ 12' }, { t: 'left', who: 'dung', at: M('19:20'), q: '19 giờ 20' }] }),

L('suu2', 1, 'suu', 'Chú Sửu: uống chè với thầy', `
“Tôi nuôi chim bồ câu trên sân thượng. Tối thứ Năm thầy giáo trực bể nước, tôi hay lên uống với thầy chén chè, đợi nước đầy thì cùng xuống.”
“Tối qua thì tôi không lên.” Chú nhìn xuống cái mũ cối đặt trên đùi. “Trời lạnh, tôi ngại.”`,
  'Chú không lên thật, nhưng không phải vì trời lạnh.',
  { true: 2, f: [{ t: 'usualTea', who: 'suu', q: 'Tối qua thì tôi không lên' }] }),

L('thoa1', 1, 'thoa', 'Cô Thoa: không nghe thấy gì', `
“Dạ, tối qua em có khách thử áo cưới. Em ghim áo cho người ta tới gần 22 giờ. Em không nghe thấy gì đâu ạ. Em xin lỗi.”
“Việc thầy Nhã đi chép sách thì em cũng… em không biết gì hết. Em chỉ may thôi.”`,
  'Có khách thử áo là thật. Hai câu “không” thì đều không thật.',
  { true: 0, f: [{ t: 'denyHeard', who: 'thoa', q: 'Em không nghe thấy gì đâu ạ' }] }),

// ================= CHƯƠNG 2
L('suu3', 2, 'suu', 'Chú Sửu: cho thuê phòng đọc', `
“Phòng đọc cũ của nhà máy bỏ không, chìa thì tôi giữ. Hôm 5/1 có cái phong bì nhét dưới cửa phòng bảo vệ, trong có 100.000 đồng. Người ta dặn sao tôi làm vậy. Tôi chưa gặp người ấy lần nào.”
“Tối qua tôi đi lấy tiền tháng sau. 21 giờ 18 tôi rời cổng, 21 giờ 30 tới phòng đọc. Lấy xong tôi ra hàng ngô nướng cạnh nhà máy ngồi một lúc. 21 giờ 55 tôi mới về tới cổng.”
“Ba mươi bảy phút không có ai trông cổng. Đúng lúc ấy thì thầy giáo rơi.” Chú vò cái mũ. “Tôi nói dối vì sợ mất việc. Tôi có mỗi việc này.”`,
  'Đúng hết. Người thuê phòng cố ý kéo chú đi khỏi cổng.',
  { true: 1, key: 1, f: [{ t: 'gateEmpty', a: M('21:18'), b: M('21:55'), q: 'Ba mươi bảy phút không có ai trông cổng' }, { t: 'claimAt', who: 'suu', at: 'PD', from: M('21:30'), q: '21 giờ 30 tới phòng đọc' }] }),

L('thoa2', 2, 'thoa', 'Cô Thoa: người thuê đánh máy', `
“Dạ, em có nhận đánh máy thêm. Hôm 3/1 ai đó nhét một phong bì dày qua khe cửa: bản nháp viết toàn chữ in hoa, với tiền công. Người ta dặn đánh xong thì bỏ hết vào ô thư 304, cả bản nháp nữa, và đừng kể với ai.”
“Em đánh cuốn truyện, rồi đánh cả thư mời gửi thầy với tờ dặn người chép. Nên em biết thầy là người chép. Em tưởng có nhà sách thật. Em còn mừng cho thầy.”
“Người ấy là ai thì em không biết. Sáng nay em ngồi đánh nốt tờ đơn cho người ngoài chợ, đánh cho khỏi nghĩ, nghe gõ cửa là em phủ khăn lại. Em định nói rồi, mà… thôi, em xin lỗi.”`,
  'Đúng, nhưng cô còn giấu một chuyện: cô đã nhận ra lá thư.',
  { true: 2, f: [{ t: 'typist', q: 'Em đánh cuốn truyện, rồi đánh cả thư mời gửi thầy với tờ dặn người chép' }, { t: 'hiredAt', q: 'Hôm 3/1' }, { t: 'dropBoxUse', q: 'bỏ hết vào ô thư 304' }] }),

L('thoa3', 2, 'thoa', 'Cô Thoa: em thuộc lá thư ấy', `
“Đêm qua anh Hưng đứng dưới sân đọc to lá thư. Anh ấy đọc câu đầu là em biết câu sau. Em ngồi đánh từng chữ một mà.”
“Đấy là lá thư của ông thủ quỹ trong truyện. Em muốn nói với mọi người mà miệng em cứng lại. Em sợ người ta bảo em với người kia bày ra cùng nhau.”
“Lúc đánh đoạn ấy em còn khen người viết khéo. Em xin lỗi. Em xin lỗi thầy.”`,
  'Đúng hết. Cô im vì sợ bị coi là đồng lõa.',
  { true: 1, key: 1, f: [{ t: 'knewLetter', q: 'Đấy là lá thư của ông thủ quỹ trong truyện' }] }),

// ================= CHƯƠNG 3
L('dung3', 3, 'dung', 'Anh Dũng: đánh bạc ở phố Ga', `
“Ừ thì em đánh bạc. 19 giờ 30 em ngồi vào, 21 giờ 40 công an phường Ga ập tới. Lúc chú em rơi thì em đang đứng úp mặt vào tường, đợi tới lượt khai tên. Người ta giữ xe, em phải đi bộ về.”
“Chú vừa cho em 50.000, dặn đừng chạy xe khuya. Em cầm đúng tờ ấy đi đánh. Nói ra thì em còn mặt mũi nào.”
“Còn cái rương thì em không đụng tới. Em không biết gì về cái rương hết.”`,
  'Chuyện đánh bạc là thật. Câu cuối về cái rương là nói dối.',
  { true: 2, f: [{ t: 'claimAt', who: 'dung', at: 'GA', from: M('19:30'), q: '19 giờ 30 em ngồi vào' }, { t: 'denyTrunk', who: 'dung', q: 'Em không biết gì về cái rương hết' }] }),

L('dung4', 3, 'dung', 'Anh Dũng: hai gói giấy báo', `
“Tối 26/1, chú đi chép sách, em mở rương. Em nợ người ta hai triệu, họ dọa lấy xe. Em xé một góc gói, định rút mấy tờ rồi dán lại. Bên trong toàn giấy báo. Gói kia em lách ngón tay vào mép, cũng sờ thấy giấy báo.”
“Em tưởng chú tiêu hết rồi, cắt báo bọc vào để che mắt bà con. Em cất lại, khóa rương. Đêm qua hai gói biến đi đâu thì em không biết. Em im vì… ít ra đừng ai biết chú em ngồi cắt giấy báo.”
“Muốn vào phòng này thì phải có chìa. Có ba cái: chú một, em một, một cái gửi bác Lộc từ Tết năm ngoái để bác tưới cây hộ.”`,
  'Đúng hết. Hai gói là giấy báo từ trước khi thầy chết, và thầy không biết.',
  { true: 1, key: 1, f: [{ t: 'packetsFake', d: '26/1/1999', q: 'Bên trong toàn giấy báo' }, { t: 'keys401', who: ['nha', 'dung', 'loc'], q: 'Có ba cái: chú một, em một, một cái gửi bác Lộc' }] }),

L('loc4', 3, 'loc', 'Ông Lộc: hai gói tiền', `
“Tôi đi thu từng hộ, ai nộp tôi đánh dấu người ấy. Thu đủ thì tôi mang sang tiệm cô Phượng đổi ra tờ 50.000 cho gọn. Cô ấy gói, đóng dấu tiệm. Tôi ký ngang mép giấy, xách về đưa ông Nhã. Hai đợt đều như thế.”
“Tôi có bảo ông ấy mở ra đếm lại. Ông ấy cười: ‘Ông đếm rồi thì tôi đếm làm gì.’”
Ông Lộc tháo kính ra lau. “Người ta tin nhau thì nó thế, đồng chí ạ.”`,
  'Nói dối. Tiền không hề vào hai gói. Câu nói của thầy Nhã thì đúng là thầy đã nói.',
  { true: 0, f: [{ t: 'claimWrapped', who: 'loc', by: 'phuong', q: 'Cô ấy gói, đóng dấu tiệm' }] }),

L('phuong2', 3, 'phuong', 'Bà Phượng: đổi tiền và gói hộ', `
“Đúng rồi, chị đổi tiền chẵn cho ban mua nhà, hai lần, mỗi lần 90 triệu. Chị gói, chị đóng dấu tiệm. Hàng xóm với nhau, chị có lấy đồng nào đâu.”
“Tiền ra khỏi cửa tiệm là đủ. Ai giữ thì hỏi người ấy, em nhé.”`,
  'Nói dối. Bà không đổi tiền, cũng không gói gói nào. Bà nói theo lời ông Lộc dặn.',
  { true: 0, f: [{ t: 'claimWrapped', who: 'phuong', by: 'phuong', q: 'Chị gói, chị đóng dấu tiệm' }] }),

L('phuong3', 3, 'phuong', 'Bà Phượng: chỗ giấu vàng', `
“Tôi thuê ông Cửu đục đấy. Tường của tôi, tôi đục.”
Rồi bà hạ giọng. “Chị giấu vàng, em ạ. Để trong két thì trộm nó khiêng cả két. Tối qua ông ấy làm từ 20 giờ 30, chị đứng soi đèn cho tới lúc ngoài sân kêu. Chị không khai, vì cả khu biết chỗ thì còn giấu gì nữa.”`,
  'Chỗ giấu vàng là thật, giờ giấc cũng thật. Nhưng người bà sợ không phải là trộm.',
  { true: 2, key: 1, f: [{ t: 'claimAt', who: 'phuong', at: 'TV', from: M('20:30'), q: 'chị đứng soi đèn cho tới lúc ngoài sân kêu' }] }),

L('suu4', 3, 'suu', 'Chú Sửu: thầy dặn khỏi lên', `
“21 giờ 12 thầy giáo qua cổng, thầy có dặn tôi: ‘Tối nay chú khỏi lên, tôi có khách.’ Thầy không nói khách nào, tôi cũng không hỏi.”
“Tôi không dám kể. Kể ra thì các đồng chí hỏi ngay ai đã qua cổng. Mà từ 21 giờ 18 tôi có ngồi ở cổng đâu mà biết.”
Chú thở dài, lần này dài hơn. “Biết thế tôi cứ lên.”`,
  'Đúng. Thầy Nhã có hẹn người lên uống chè.',
  { true: 1, key: 1, f: [{ t: 'guest', at: M('21:12'), q: 'Tối nay chú khỏi lên, tôi có khách' }] }),

L('suu5', 3, 'suu', 'Chú Sửu: thầy biết ai thuê mình', `
“Tối thứ Năm 14/1, ngồi trên sân thượng, tôi hỏi thầy chép cho ai mà người ta trả hậu thế. Thầy bảo: ‘Tôi biết ai thuê tôi rồi. Người ta không muốn nói thì tôi giả vờ không biết.’”
“Tôi hỏi tên, thầy lắc đầu, cứ cười. Tôi ít khi thấy thầy giáo vui như thế.”`,
  'Thầy nhận ra người thuê mình từ tối 13/1. Thầy tưởng đó là một việc tốt.',
  { true: 1, key: 1, f: [{ t: 'knewHirer', at: '14/1/1999', q: 'Tôi biết ai thuê tôi rồi' }] }),

L('thoa4', 3, 'thoa', 'Cô Thoa: bước chân trên cầu thang Tây', `
“Bà khách kể đúng đấy ạ. Nghe tiếng huỵch xong thì có tiếng khóa sắt lách cách, rồi có tiếng chân đi xuống cầu thang Tây, sát ngay tường nhà em.”
“Em không mở cửa ra xem. Tay em đang ghim áo trên người khách, hành lang lại tối. Em bảo chắc hàng xóm. Mà… trên tầng bốn còn có sân thượng thôi. Làm gì có hàng xóm nào ở trên ấy.”
“Em không kể, vì em sợ người ấy biết là em nghe thấy.”`,
  'Đúng hết. Cô nghe hung thủ khóa cửa Tây và đi xuống.',
  { true: 1, key: 1, f: [{ t: 'stepsWest', at: M('21:45'), q: 'có tiếng chân đi xuống cầu thang Tây' }] }),

// ================= CHƯƠNG 4
L('loc5', 4, 'loc', 'Ông Lộc: chắc tôi ngủ gật', `
“Thế thì chắc tôi ngủ gật. Tối tôi uống viên thuốc khớp, uống vào là mắt díp lại. Đài kêu ngay bên tai, con bé gõ cửa tôi không nghe được.”
“Lúc bà Tý kêu tôi mới choàng dậy. Sáng nay các đồng chí hỏi, tôi ngượng nên không kể đoạn ngủ. Già rồi, ngồi đâu gật đấy.”`,
  'Nói dối. Lúc em Mận gõ cửa, ông đang ngồi uống chè trên sân thượng.',
  { true: 0, f: [{ t: 'claimAsleep', who: 'loc', q: 'Thế thì chắc tôi ngủ gật' }] }),

L('loc6', 4, 'loc', 'Ông Lộc: Tiến Vũ là tôi', `
“Tiến Vũ là tôi đấy. Tên tôi đảo lại.” Ông Lộc cười ngượng. “Năm 1979 tôi viết một truyện ngắn, nội san in cho mấy trang. Cả tổ trêu tôi mất một tháng, tôi không dám viết nữa.”
“Bản thảo tôi bỏ ở kho sợi. Nhà máy giải thể thì giấy má người ta đem bán cân. Ai nhặt được rồi viết tiếp thành cả cuốn thì tôi chịu. Cuốn truyện ông Nhã chép, tôi không dính gì tới.”`,
  'Bút danh và truyện năm 1979 là thật. Phần sau là nói dối: chính ông viết nốt cuốn truyện tháng 12/1998.',
  { true: 2, f: [{ t: 'penName', who: 'loc', q: 'Tiến Vũ là tôi đấy' }, { t: 'denyNovel', who: 'loc', q: 'Cuốn truyện ông Nhã chép, tôi không dính gì tới' }] }),

L('phuong4', 4, 'phuong', 'Bà Phượng: tôi không gói gói nào', `
“Tôi không gói gói nào hết. Hồi tháng 10 ông Lộc xin tôi hai tờ giấy gói có dấu tiệm. Ông ấy dặn ai hỏi thì bảo tôi đổi tiền chẵn và gói hộ. Còn tiền thì ông ấy gửi cả vào dây họ của tôi, mỗi lần 87 triệu. Tôi biết là tiền của ai, mà tôi không hỏi.”
“Ngày 8/12 họ vỡ, mất hết. Đêm qua người ta bảo thầy Nhã tiêu tiền, tôi biết là sai. Nhưng khai ra thì người đi tù là tôi. Còn vì sao thầy chết thì tôi không biết, tôi thề.”
“Lúc 21 giờ 32 tôi sai con Mận đem lên cho ông ấy tờ giấy khất nợ với 2 triệu, xin ông ấy đừng làm ầm lên trước Tết. Phòng không ai mở cửa.”`,
  'Đúng hết. Bà im vì sợ tội của mình. Ông Lộc cũng tin là bà sẽ im.',
  { true: 1, key: 1, f: [{ t: 'noWrap', who: 'phuong', q: 'Tôi không gói gói nào hết' }, { t: 'huiFrom', who: 'loc', each: 87, q: 'ông ấy gửi cả vào dây họ của tôi, mỗi lần 87 triệu' }] }),
];
module.exports = { cards };
