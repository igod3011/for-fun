// SPOILERS. Statements (who = speaker) and the player's own conclusions. Same format as cards.js.
const M = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };

const cards = [
// ---------------- bà Sáu
{ id: 'sau1', k: 'loi', n: 'Bà Sáu: đêm qua bà làm gì', who: 'sau',
  h: `<p>“Tui ngủ sớm. Nửa đêm mưa rào rồi cúp điện, nóng quá, tui dậy. Ông Kỳ cũng dậy, con Lụa cũng dậy. Ba người ngồi ngoài bàn nước uống trà tới lúc có điện lại.”</p>
<p>“Rồi tui vô nằm. Ba giờ tui lên ca lò với thằng Tám. Tui đi theo hiên, trời tối thui, lo soi đèn dưới chân, có ngó ra sân phơi đâu.”</p>
<p>“Năm giờ hết ca tui về, nằm chưa ấm chỗ thì nghe con Thắm la.”</p>`,
  y: 'Bà Sáu, chị Lụa và ông Kỳ ngồi chung bàn nước suốt lúc mất điện. Ba giờ sáng bà đi theo hiên nên không thấy cái giàn đổ.',
  f: [{ t: 'present', who: 'sau', at: 'nhatren', a: M('01:12'), b: M('01:25'), ref: { a: ['cutEnd', 'tramdien', 'a'], b: ['cutEnd', 'tramdien', 'b'] }, q: 'Ba người ngồi ngoài bàn nước uống trà' },
      { t: 'present', who: 'ky', at: 'nhatren', a: M('01:12'), b: M('01:25'), ref: { a: ['cutEnd', 'tramdien', 'a'], b: ['cutEnd', 'tramdien', 'b'] }, q: 'Ông Kỳ cũng dậy' },
      { t: 'present', who: 'lua', at: 'nhatren', a: M('01:12'), b: M('01:25'), ref: { a: ['cutEnd', 'tramdien', 'a'], b: ['cutEnd', 'tramdien', 'b'] }, q: 'con Lụa cũng dậy' }] },

{ id: 'sau2', k: 'loi', n: 'Bà Sáu: tiếng chó', who: 'sau',
  h: `<p>“Con vện buộc sau bếp. Khách lạ vô là nó sủa tới sáng.”</p>
<p>“Đêm qua hồi cúp điện nó sủa mấy tiếng rồi nín. Lần nào cúp điện nó cũng vậy.”</p>
<p>“Người nhà đi ngang thì nó ngóc đầu lên rồi nằm xuống.”</p>`,
  y: 'Con chó chỉ sủa mấy tiếng rồi nín. Đêm đó không có người lạ đi qua sân.',
  f: [{ t: 'noStranger', q: 'Khách lạ vô là nó sủa tới sáng' }] },

{ id: 'sau3', k: 'loi', n: 'Bà Sáu: hai cái chìa tủ khuôn', who: 'sau',
  h: `<p>“Tủ khuôn có hai chìa thôi, cán bộ. Chồng tui hồi còn sống đặt thợ làm đúng hai cái.”</p>
<p>“Một cái chú Bảy giữ, vì chú là thợ cả. Một cái thằng Chương giữ, vì nó coi kho. Nó móc chung chùm chìa kho, đeo bên hông suốt ngày, ngủ cũng để dưới gối. Sáng nay nó vẫn đeo.”</p>
<p>“Tui là chủ mà tui cũng không có chìa.”</p>`,
  y: 'Cả xưởng chỉ có hai chìa mở tủ khuôn: một của ông Bảy, một của anh Chương.', key: 1,
  f: [{ t: 'keys', who: ['bay', 'chuong'], q: 'Tủ khuôn có hai chìa thôi' }] },

{ id: 'sau4', k: 'loi', n: 'Bà Sáu: lúc nghe la buổi sáng', who: 'sau',
  h: `<p>“Con Thắm la một tiếng, tui lật đật ra tới thềm thì thằng Chương từ trong nhà chạy vượt qua tui.”</p>
<p>“Nó chạy chân đất. Tui nhớ, vì tui còn la nó: ngoài sân có mảnh gốm, không mang dép là đứt chân. Đôi dép của nó nằm ngay thềm, tui vịn cột bước qua.”</p>
<p>“Nó đứng ngoài sân tới lúc chú Mẫn tới mới vô.”</p>`,
  y: 'Sáng hôm ấy anh Chương chạy ra sân chân đất, dép để lại ở thềm. Vậy đôi dép không thể in dấu trong buồng khuôn vào buổi sáng.', key: 1,
  f: [{ t: 'barefootMorning', who: 'chuong', q: 'Nó chạy chân đất' },
      { t: 'offDutyAt', who: 'chuong', at: M('05:35'), ref: { at: ['foundAt', 'khamnghiem', 'at'] }, q: 'thằng Chương từ trong nhà chạy vượt qua tui' },
      { t: 'offDutyAt', who: 'sau', at: M('05:35'), ref: { at: ['foundAt', 'khamnghiem', 'at'] }, q: 'tui lật đật ra tới thềm' }] },

{ id: 'sau5', k: 'loi', n: 'Bà Sáu: món nợ', who: 'sau',
  h: `<p>“Năm ngoái lò nứt bầu sau, phải phá ra xây lại. Tui vay một trăm tám mươi triệu. Hạn ba mươi tháng tám năm nay.”</p>
<p>“Tui không nói với chú Bảy. Chú mà biết thì chú bán đất của chú để đắp vô, tui không chịu được chuyện đó.”</p>
<p>“Mấy lần trả thì thằng Chương lo. Nó nói nó xoay được. Tui không hỏi nó xoay ở đâu.”</p>`,
  y: 'Tiền trả nợ do anh Chương lo. Bà Sáu biết đó không phải tiền của xưởng, nhưng bà không hỏi.',
  f: [] },

{ id: 'sau6', k: 'loi', n: 'Bà Sáu: tờ giấy trong ngăn kéo', who: 'sau',
  h: `<p>“Tháng năm tui có thấy một tờ biên nhận trong ngăn kéo nó. Ông Kỳ viết, nói là nhận mấy món gốm, đưa trước bốn chục triệu. Tui đọc xong tui để lại chỗ cũ.”</p>
<p>“Tui nghĩ chắc nó bán hàng chợ cho người ta. Tui nghĩ vậy cho yên.”</p>
<p>“Cán bộ hỏi sao tui không hỏi nó hả? Tháng tám là tới hạn nợ. Tui sợ hỏi ra rồi thì không còn tiền mà trả.”</p>`,
  y: 'Bà đã thấy tờ biên nhận từ tháng năm mà coi như không biết.',
  f: [] },

// ---------------- anh Chương
{ id: 'chuong1', k: 'loi', n: 'Anh Chương: ca lò một giờ tới ba giờ', who: 'chuong',
  h: `<p>“Một giờ tui ra nhận ca. Thằng Nghĩa ngồi với tui. Hai anh em ngồi ở miệng lò tới ba giờ, không đi đâu hết.”</p>
<p>“Mưa thì mưa, lò có mái. Cúp điện thì quạt tắt, tui ghi vô sổ. Hai chục phút bỏ củi một lần, tui ghi hết, cán bộ coi sổ thì biết.”</p>
<p>“Ba giờ chú Tám với má tui ra thay, tui vô nhà ngủ. Nghe chị Thắm la tui mới dậy.”</p>`,
  y: 'Lời khai đầu tiên của anh Chương: suốt ca anh ở miệng lò, có Út Nghĩa ngồi cùng.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'lo', a: M('01:00'), b: M('03:00'), q: 'ngồi ở miệng lò tới ba giờ', q2: ['Một giờ tui ra nhận ca'] },
      { t: 'offDutyAt', who: 'chuong', at: M('05:35'), ref: { at: ['foundAt', 'khamnghiem', 'at'] }, q: 'tui vô nhà ngủ. Nghe chị Thắm la tui mới dậy' }] },

{ id: 'chuong2', k: 'loi', n: 'Anh Chương: buồng khuôn', who: 'chuong',
  h: `<p>“Buồng khuôn hả? Chiều qua tui có vô, dẫn ông Kỳ coi khuôn một lát. Tối thì không.”</p>
<p>“Cái xô thì tui trộn hồi chiều, tính đổ khuôn mà bận việc khác rồi quên.”</p>`,
  y: 'Anh khai chỉ vào buồng khuôn buổi chiều, và khai xô thạch cao trộn từ chiều.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'khong-buongkhuon', q: 'Tối thì không' }] },

{ id: 'chuong3', k: 'loi', n: 'Anh Chương: chuyện sau bếp với chú Bảy', who: 'chuong',
  h: `<p>“Tám giờ rưỡi tối chú Bảy có kêu tui ra sau bếp thiệt.”</p>
<p>“Chú chê men mẻ này. Chú nói tui pha tro trấu nhiều quá, ra lò nó đục. Chú với tui cãi nhau chuyện men cả chục năm nay rồi.”</p>
<p>“Chú Bảy thương tui lắm. Hồi nhỏ chú dắt tui đi coi lò.”</p>`,
  y: 'Anh nói cuộc nói chuyện tối đó chỉ là chuyện men.',
  f: [{ t: 'claim', who: 'chuong', at: 'chuyen-men', q: 'Chú chê men mẻ này' }] },

{ id: 'chuong4', k: 'loi', n: 'Anh Chương: tiền trả nợ', who: 'chuong',
  h: `<p>“Má tui vay tiền sửa lò, chuyện đó cán bộ biết rồi.”</p>
<p>“Tiền trả hả? Tui gom hàng dạt bán cho lái, mỗi chuyến cũng được mấy triệu. Tui còn đi phụ người ta xây lò ở xã khác nữa.”</p>
<p>“Bốn mươi lăm triệu trong nửa năm thì tui làm quần quật chớ sao.”</p>`,
  y: 'Anh nói tiền trả nợ là tiền bán hàng dạt và tiền công, trong khi sổ xưởng ghi hàng dạt mỗi tháng chỉ một, hai triệu.',
  f: [{ t: 'claim', who: 'chuong', at: 'tien-hang-dat', q: 'Tui gom hàng dạt bán cho lái' }] },

{ id: 'chuong5', k: 'loi', n: 'Anh Chương: khuôn số 9', who: 'chuong',
  h: `<p>“Khuôn tô hoa dây. Tui đúc năm 2005, theo cái tô cũ của ông nội tui.”</p>
<p>“Khuôn đó hư lâu rồi, nứt. Nứt thì bỏ, tui quăng hồi đầu năm.”</p>
<p>“Chú Bảy tiếc cái khuôn đó lắm.”</p>`,
  y: 'Anh khai khuôn số 9 bị nứt và anh đã vứt từ đầu năm.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'mold9-bo', q: 'tui quăng hồi đầu năm' }] },

{ id: 'chuong6', k: 'loi', n: 'Anh Chương: khai lại về ca lò', who: 'chuong',
  h: `<p>“Ừ. Thằng Nghĩa ngủ. Tui biểu nó ngủ, tội nó, nó làm hai ca liền.”</p>
<p>“Tui ngồi coi lò một mình tới ba giờ. Tui giấu chuyện nó ngủ là để má tui khỏi đuổi nó.”</p>
<p>“Chứ tui có đi đâu đâu.”</p>`,
  y: 'Khai lần hai: anh nhận là Nghĩa ngủ. Vậy không còn ai làm chứng cho anh, nhưng anh vẫn nói không rời miệng lò.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'lo', a: M('01:00'), b: M('03:00'), ref: { a: ['shift', 'bangca', 'a', 'chuong'] }, q: 'Tui ngồi coi lò một mình tới ba giờ' }] },

{ id: 'chuong7', k: 'loi', n: 'Anh Chương: “sáng nay tui có vô buồng khuôn”', who: 'chuong',
  h: `<p>“Dép tui thì đúng là dép tui.”</p>
<p>“Mà sáng nay nghe la, tui chạy khắp xưởng. Tui có vô buồng khuôn ngó một cái. Giẫm nhằm chỗ đó thì cũng thường.”</p>`,
  y: 'Khai lần hai về buồng khuôn: anh nhận dấu dép là của mình, nhưng nói mình giẫm vào đó sáng nay.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'buongkhuon-sang', q: 'sáng nay nghe la, tui chạy khắp xưởng' }] },

{ id: 'chuong8', k: 'loi', n: 'Anh Chương: “tui có xài khuôn đó”', who: 'chuong',
  h: `<p>“Thì tui có xài khuôn đó. Xài làm tô bán chợ.”</p>
<p>“Khuôn trong tủ nhà tui, tui xài mắc gì phải xin phép ai.”</p>
<p>Bạn nhắc anh câu hồi nãy, rằng anh đã quăng cái khuôn từ đầu năm. “Tui nhớ lộn,” anh nói.</p>`,
  y: 'Anh đổi lời: khuôn số 9 chưa hề bị vứt, anh vẫn dùng nó.', key: 1,
  f: [{ t: 'claim', who: 'chuong', at: 'to-ban-cho', q: 'Xài làm tô bán chợ' }] },

{ id: 'chuong9', k: 'loi', n: 'Anh Chương: “tui vay nóng bạn bè”', who: 'chuong',
  h: `<p>“Tui vay nóng của bạn bè. Vay rồi trả, trả rồi vay.”</p>
<p>“Cán bộ muốn tên ai thì tui ghi ra.”</p>
<p>Bạn đẩy tờ giấy với cây bút qua. Tờ giấy vẫn trắng.</p>`,
  y: 'Lời giải thích thứ hai về bốn mươi lăm triệu. Anh không đưa ra được cái tên nào.',
  f: [{ t: 'claim', who: 'chuong', at: 'vay-ban', q: 'Tui vay nóng của bạn bè' }] },

// ---------------- chú Tám
{ id: 'tam1', k: 'loi', n: 'Chú Tám: đêm qua', who: 'tam',
  h: `<p>“Tui trực từ bảy giờ tối tới một giờ khuya. Một giờ giao ca cho thằng Chương rồi tui về nhà ngủ một lèo tới gần ba giờ, vợ tui biết.”</p>
<p>“Ba giờ tui lên lại. Trời tối thui, tui cứ nhắm ánh lửa lò mà đi, có thấy gì ngoài sân đâu. Tới nơi thì lửa yếu nhách.”</p>`,
  y: 'Chú Tám khai ngủ ở nhà suốt từ một giờ tới gần ba giờ, chỉ có vợ chú làm chứng.',
  f: [{ t: 'claim', who: 'tam', at: 'ngo', a: M('01:00'), b: M('02:50'), q: 'tui về nhà ngủ một lèo tới gần ba giờ', q2: ['Một giờ giao ca cho thằng Chương'] }] },

{ id: 'tam2', k: 'loi', n: 'Chú Tám nói về cái lò', who: 'tam',
  h: `<p>“Lò củi như con trâu, cán bộ. Cho ăn đều thì nó kéo đều. Bỏ đói một chặp là nó tụt, mà tụt rồi kéo lên lại mệt lắm.”</p>
<p>“Quạt thổi chỉ phụ thôi. Cúp điện mười mấy phút thì thổi tay bằng ống tre, không sao. Đêm đầu cũng cúp mà lửa có tụt đâu.”</p>
<p>“Côn số 7 bầu sau tới ba giờ còn đứng thẳng là chuyện lạ. Muốn vậy thì trong lò phải <b>hết củi cỡ bốn chục phút</b>.”</p>`,
  y: 'Người đốt lò hai chục năm nói: côn 7 chưa ngã nghĩa là trong lò hết củi chừng bốn mươi phút. Cúp điện không gây ra chuyện đó.', key: 1,
  f: [{ t: 'expertGap', mins: 40, q: 'hết củi cỡ bốn chục phút' }] },

{ id: 'tam5', k: 'loi', n: 'Chú Tám: ba dòng sổ, bốn bó củi', who: 'tam',
  h: `<p>“Ba dòng là sáu bó. Mà mình đếm chỉ dư có bốn. Vậy là lúc quay lại, nó quăng vô một lượt hai bó cho lửa lên.”</p>
<p>“Đợt củi một giờ cháy chừng hai chục phút là hết. Từ một giờ hai chục tới khoảng hai giờ, trong lò không có cây củi mới nào. Đúng bốn chục phút.”</p>`,
  y: 'Người trực lỡ ba đợt củi, tức sáu bó. Lúc quay lại anh ta đốt dồn hai bó, nên chỉ dư bốn.', key: 1,
  f: [{ t: 'bundleSum', forged: 6, burnt: 2, spare: 4, q: 'Ba dòng là sáu bó. Mà mình đếm chỉ dư có bốn', q2: ['quăng vô một lượt hai bó'] }] },

{ id: 'tam3', k: 'loi', n: 'Chú Tám nói thật', who: 'tam',
  h: `<p>“Thôi tui khai. Mười một giờ bốn mươi tui bỏ lò mười lăm phút, chạy về làm hai ly với ông anh vợ. Thằng Nghĩa trực một mình. Tui lạy cán bộ đừng nói bà Sáu, bả đuổi tui thiệt đó.”</p>
<p>“Rồi <b>một giờ hai chục</b> tui có chạy qua bà Mười xin điếu thuốc. Bả ngồi quạt ngoài hè vì cúp điện. Tui ngồi với bả tới tạnh mưa.”</p>
<p>“Tui giấu, vì khai ra thì lòi cái vụ rượu.”</p>`,
  y: 'Chú Tám nói dối để giấu chuyện uống rượu, bỏ lò mười lăm phút. Từ 1 giờ 20 tới lúc tạnh mưa chú ngồi với bà Mười.', key: 1,
  f: [{ t: 'present', who: 'tam', at: 'ngo', a: M('01:20'), b: M('01:35'), ref: { b: ['rain', 'muadem', 'b'] }, q: 'Tui ngồi với bả tới tạnh mưa', q2: ['<b>một giờ hai chục</b> tui có chạy qua bà Mười'] }] },

{ id: 'tam4', k: 'loi', n: 'Chú Tám: cách ghi sổ lò', who: 'tam',
  h: `<p>“Ghi liền chớ, cán bộ. Bỏ củi xong, đóng cửa lò, quay qua ghi. Tay còn nóng, chữ xấu là phải.”</p>
<p>“Bởi vậy sổ lò trang nào cũng lem nhem. Đẹp là chuyện lạ.”</p>`,
  y: 'Thợ lò ghi sổ ngay sau mỗi đợt củi, nên chữ phải nguệch ngoạc.',
  f: [] },

// ---------------- chị Năm Thắm
{ id: 'tham1', k: 'loi', n: 'Chị Thắm: buổi sáng', who: 'tham',
  h: `<p>“Năm giờ rưỡi tui ra sân phơi trở hàng, như mọi bữa. Trời mới hửng sáng. Tui thấy cái giàn thứ ba đổ.”</p>
<p>“Lại gần thấy bàn chân chú Bảy thò ra. Tui la rồi không nhớ gì nữa.”</p>
<p>“Tui có đụng vô người chú không hả? Không. Tui đứng xa cả thước.”</p>`,
  y: 'Chị Thắm tìm thấy ông Bảy lúc 5 giờ 35 và không chạm vào chỗ đó.',
  f: [{ t: 'offDutyAt', who: 'tham', at: M('05:35'), ref: { at: ['foundAt', 'khamnghiem', 'at'] }, q: 'Năm giờ rưỡi tui ra sân phơi trở hàng' }] },

{ id: 'tham2', k: 'loi', n: 'Chị Thắm: chuyện nghe sau bếp', who: 'tham',
  h: `<p>“Tám giờ rưỡi tối tui đi ngang sau bếp, nghe chú Bảy với anh Hai nói chuyện.”</p>
<p>“Nghe được hai câu thôi. Chú Bảy nói: <b>khuôn số chín</b>. Rồi chú nói: <b>sáng mai tao đem lên huyện</b>.”</p>
<p>“Chú nói không lớn. Mà nghe nặng lắm.”</p>`,
  y: 'Tối đó ông Bảy nói với anh Chương về khuôn số 9 và chuyện sáng mai lên huyện.', key: 1,
  f: [{ t: 'overheard', q: 'sáng mai tao đem lên huyện' }] },

{ id: 'tham3', k: 'loi', n: 'Chị Thắm: bao thạch cao', who: 'tham',
  h: `<p>“Tám giờ tối, rảnh giữa hai đợt củi, tui chạy vô buồng khuôn lấy men xanh. Tui nhớ rõ, vì tui phải lách qua hai cái bao thạch cao dựng trong góc.”</p>
<p>“Bao mới <b>còn nguyên</b>, chưa rạch. Trong xô cũng không có gì hết.”</p>
<p>“Sáng nay vô thì bao rạch rồi, bột đổ cả ra ngoài.”</p>`,
  y: 'Tám giờ tối bao thạch cao mới vẫn còn nguyên. Vết thạch cao trắng nào cũng có sau lúc đó.', key: 1,
  f: [{ t: 'sackSealed', at: M('20:00'), q: 'Bao mới <b>còn nguyên</b>', q2: ['Tám giờ tối'] }] },

{ id: 'tham4', k: 'loi', n: 'Chị Thắm: người đẩy xe rùa', who: 'tham',
  h: `<p>“Tui thức lúc mưa tạnh được một lát. Đồng hồ trong lán chỉ <b>hai giờ kém mười</b>. Tui đứng ở cửa lán.”</p>
<p>“Tui thấy một người mặc áo mưa ni-lông đẩy xe rùa đi ngang sân phơi, đi chậm, coi bộ nặng lắm. Tui tưởng chú Bảy chở đất, vì chú hay làm đêm. Người đó trùm mũ áo mưa, tui không thấy mặt.”</p>
<p>“Rồi tui nghe cái <b>rầm</b>. Tui không dám ra coi. Tui đang cầm hai cái tô hàng dạt, tính bỏ vô giỏ đem bán. Tô nứt chân, ngoài chợ được mười lăm ngàn một cái. Tui sợ người ta bắt gặp, tui chui vô trùm mền tới sáng.”</p>
<p>“Phải chi hồi đó tui ra coi.”</p>`,
  y: 'Gần hai giờ sáng có người mặc áo mưa đẩy xe rùa qua sân, rồi kéo đổ cái giàn. Chị Thắm giấu chuyện này vì lúc đó chị đang lấy hàng dạt của xưởng.', key: 1,
  f: [{ t: 'sawBarrow', at: M('01:50'), q: 'đẩy xe rùa đi ngang sân phơi', q2: ['Đồng hồ trong lán chỉ <b>hai giờ kém mười</b>'] },
      { t: 'heardRack', q: 'tui nghe cái <b>rầm</b>' },
      { t: 'present', who: 'tham', at: 'sanphoi', a: M('01:50'), b: M('01:50'), q: '<b>hai giờ kém mười</b>. Tui đứng ở cửa lán' }] },

{ id: 'tham5', k: 'loi', n: 'Chị Thắm: đêm qua ngủ trong lán', who: 'tham',
  h: `<p>“Mười một giờ hết ca là tui về lán ngủ. Mẻ lò nào tui cũng ngủ lại đây, nhà tui ở xa.”</p>
<p>“Mưa thì tui dậy kéo bạt che bốn cái giàn, xong tui ngủ tiếp.”</p>
<p>“Tui không nghe gì, không thấy gì hết.”</p>`,
  y: 'Chị khai ngủ suốt đêm trong lán và không thấy gì.',
  f: [{ t: 'claim', who: 'tham', at: 'sanphoi', q: 'tui ngủ tiếp' }] },

{ id: 'tham6', k: 'loi', n: 'Chị Thắm: đôi giày của ông Kỳ', who: 'tham',
  h: `<p>“Hồi bốn giờ rưỡi chiều, anh Hai dẫn ổng vô buồng khuôn. Ổng giẫm ngay <b>đống bột đổ cạnh cửa</b>. Ổng chửi quá trời, phủi hoài không sạch.”</p>
<p>“Đống đó là bột bao cũ, đổ ra từ năm ngoái, vàng khè.”</p>`,
  y: 'Thạch cao trên giày ông Kỳ dính từ buổi chiều, từ đống bột cũ cạnh cửa buồng khuôn.',
  f: [{ t: 'oldPowderAfternoon', who: 'ky', q: 'đống bột đổ cạnh cửa' }] },

// ---------------- Út Nghĩa
{ id: 'nghia1', k: 'loi', n: 'Nghĩa: lời khai đầu', who: 'nghia',
  h: `<p>“Dạ, một giờ tới ba giờ con ngồi với anh Hai ở miệng lò. Hai anh em ngồi suốt.”</p>
<p>“Bỏ củi hả? Dạ, anh Hai bỏ. Con ngồi coi.”</p>
<p>“Ba giờ con về nhà ngoại ngủ, năm giờ con lên ca lại với chú Tám.”</p>`,
  y: 'Nghĩa khai giống hệt anh Chương, gần như từng chữ.',
  f: [{ t: 'claim', who: 'nghia', at: 'lo', a: M('01:00'), b: M('03:00'), q: 'một giờ tới ba giờ con ngồi với anh Hai ở miệng lò' }] },

{ id: 'nghia2', k: 'loi', n: 'Nghĩa: cái võng', who: 'nghia',
  h: `<p>“Con ngủ. <b>Một giờ mười</b> con chui vô võng trong kho củi, ngủ tới hai giờ rưỡi mới dậy. Anh Hai biểu con: mày chợp mắt đi, tao coi lò cho.”</p>
<p>“Trước đó một chút, chừng <b>một giờ năm</b>, mưa vừa đổ xuống, con thấy chú Bảy cầm đèn pin ra miệng lò ngó lửa. Rồi chú quay lại phía buồng khuôn. Chú không nói gì hết.”</p>
<p>“Lúc nằm trong võng con có nghe tiếng bánh xe lọc cọc sau kho. Con tưởng chú Bảy chở đất nên con ngủ tiếp.”</p>
<p>“Con sợ bà Sáu đuổi. Má con mướn nhà, tiền nhà là anh Hai cho. Con xin lỗi.”</p>`,
  y: 'Một giờ năm, ông Bảy còn sống và đang đi về phía buồng khuôn. Một giờ mười Nghĩa đi ngủ, nên từ đó không ai làm chứng cho người trông lò nữa.', key: 1,
  f: [{ t: 'asleep', who: 'nghia', a: M('01:10'), b: M('02:30'), at: 'khocui', q: '<b>Một giờ mười</b> con chui vô võng trong kho củi, ngủ tới hai giờ rưỡi' },
      { t: 'victimAlive', at: M('01:05'), from: 'lo', q: 'chừng <b>một giờ năm</b>, mưa vừa đổ xuống, con thấy chú Bảy cầm đèn pin ra miệng lò' },
      { t: 'heardBarrow', q: 'tiếng bánh xe lọc cọc sau kho' },
      { t: 'present', who: 'chuong', at: 'lo', a: M('01:00'), b: M('01:10'), ref: { a: ['shift', 'bangca', 'a', 'chuong'] }, q: 'Anh Hai biểu con: mày chợp mắt đi, tao coi lò cho', q2: ['<b>Một giờ mười</b> con chui vô võng'] }] },

{ id: 'nghia3', k: 'loi', n: 'Nghĩa: ai dặn khai như vậy', who: 'nghia',
  h: `<p>“Sáng nay, lúc còn đứng ngoài sân, anh Hai nói nhỏ với con: cứ nói hai anh em ngồi với nhau suốt ca, đừng nói mày ngủ, nói ra là mất việc.”</p>
<p>“Con tưởng ảnh thương con.”</p>`,
  y: 'Chính anh Chương dặn Nghĩa khai sai, ngay buổi sáng tìm thấy ông Bảy.', key: 1,
  f: [{ t: 'coached', who: 'chuong', q: 'cứ nói hai anh em ngồi với nhau suốt ca' }] },

{ id: 'nghia4', k: 'loi', n: 'Nghĩa: đôi dép lúc một giờ mười', who: 'nghia',
  h: `<p>“Dạ, dép rọ. Ảnh có một đôi đó thôi, đi tới đâu là nghe lẹp xẹp tới đó.”</p>
<p>“Lúc chui vô võng, con nhìn ra còn thấy ảnh đứng ở miệng lò, <b>chân mang đôi đó</b>. Lửa sáng mà, thấy rõ lắm.”</p>`,
  y: 'Lúc 1 giờ 10 chính anh Chương đang mang đôi dép rọ ấy. Vậy không phải người khác lấy đôi dép ấy mà mang.', key: 1,
  f: [{ t: 'woreSandals', who: 'chuong', at: M('01:10'), ref: { at: ['asleep', 'nghia2', 'a'] }, q: 'chân mang đôi đó' }] },

// ---------------- ông Kỳ
{ id: 'ky1', k: 'loi', n: 'Ông Kỳ: xuống đây làm gì', who: 'ky',
  h: `<p>“Tôi buôn đồ xưa hai mươi năm. Còn ở Bến Chùa thì tôi lấy hàng mới, chậu với hũ, mỗi tháng một chuyến ghe.”</p>
<p>“Chuyến này tôi lấy hai thùng. Đóng sẵn từ chiều, định sáng nay chở đi. Xảy ra chuyện đau lòng quá, tôi ở lại tới khi nào cán bộ cho về.”</p>`,
  y: 'Ông Kỳ chỉ nhận là mua hàng chợ của xưởng.',
  f: [{ t: 'claim', who: 'ky', at: 'chi-hang-cho', q: 'tôi lấy hàng mới, chậu với hũ' }] },

{ id: 'ky2', k: 'loi', n: 'Ông Kỳ: chuyện cuốn sách ảnh', who: 'ky',
  h: `<p>“Bảy giờ rưỡi tối ông Lạc ra hiên hỏi tôi về cuốn sách ảnh của tôi. Ông hỏi cái tô trang 44 tôi mua ở đâu.”</p>
<p>“Tôi nói tôi mua của một người ở Rạch Giá, giấy tờ đàng hoàng. Ông Lạc nói một câu rồi bỏ vào nhà.”</p>
<p>“Câu gì à? Ông nói: ‘Ông với tôi cùng biết nó ở đâu ra.’ Tôi nghĩ ông già rồi, nói lẫn.”</p>`,
  y: 'Ông Bảy nói thẳng với ông Kỳ là cả hai đều biết cái tô ấy ở đâu ra.',
  f: [{ t: 'claim', who: 'ky', at: 'mua-rach-gia', q: 'tôi mua của một người ở Rạch Giá' }] },

{ id: 'ky3', k: 'loi', n: 'Ông Kỳ: lúc cúp điện', who: 'ky',
  h: `<p>“Mất điện thì tối thui, tôi ra bàn nước. Bà Sáu đốt đèn dầu, cô Lụa pha trà rồi đốt khoanh nhang.”</p>
<p>“Ngồi tới khi đèn sáng lại. Tôi có nhìn đồng hồ: một giờ hai mươi lăm. Rồi tôi về buồng.”</p>
<p>“Tôi lạ chỗ, khó ngủ. Tôi nằm nghe cô Lụa lục đục soạn đồ ngoài bàn nước tới gần hai giờ mới thiếp đi.”</p>`,
  y: 'Lời ông Kỳ khớp với bà Sáu và chị Lụa về lúc mất điện. Ông còn nghe chị Lụa ngồi ngoài bàn nước tới gần hai giờ.',
  f: [{ t: 'present', who: 'lua', at: 'nhatren', a: M('01:12'), b: M('01:50'), ref: { a: ['cutEnd', 'tramdien', 'a'] }, q: 'Tôi nằm nghe cô Lụa lục đục soạn đồ ngoài bàn nước tới gần hai giờ' }] },

{ id: 'ky4', k: 'loi', n: 'Ông Kỳ nói thật', who: 'ky',
  h: `<p>“Tôi biết. Từ món thứ hai tôi đã biết nó là đồ mới. Người trong nghề cầm lên tay là biết.”</p>
<p>“Nhưng cán bộ nghe cho rõ: tôi không đặt anh ta làm giả. Anh ta đem tới, tôi mua. Tôi bán lại cho người sưu tầm, họ thích thì họ mua.”</p>
<p>Ông ngừng. “Cuốn sách ảnh in tên tôi. Cái tô trang 44 là món tôi đắc ý nhất. Tôi trả anh ta hai mươi triệu. Trước tết tôi lấy thêm một món nữa.”</p>`,
  y: 'Ông Kỳ biết mình đang bán đồ mới, và ông đã in một món vào sách ảnh như hiện vật quý.',
  f: [] },

// ---------------- chị Lụa
{ id: 'lua1', k: 'loi', n: 'Chị Lụa: cha chị mấy tháng nay', who: 'lua',
  h: `<p>“Mấy tháng nay cha tui ghi chép hoài. Hỏi thì nói chuyện nghề.”</p>
<p>“Tối qua cha kêu tui lên buồng, đưa tui một cái phong bì. Cha nói: con cầm, chừng nào cha biểu thì đưa.”</p>
<p>Chị nắm chặt vạt áo. “Giờ cha tui chết rồi, ai biểu tui nữa.”</p>`,
  y: 'Tối 20/7 ông Bảy giao cho con gái một cái phong bì và dặn chờ ông bảo mới đưa.',
  f: [] },

{ id: 'lua2', k: 'loi', n: 'Chị Lụa: đêm qua', who: 'lua',
  h: `<p>“Cúp điện thì ba người ngồi uống trà. Tui đốt khoanh nhang muỗi vì quạt không chạy.”</p>
<p>“Có điện lại thì bác Sáu với ông Kỳ vô nằm. Tui ngồi lại soạn hàng để sáng đi chợ, <b>tới hai giờ mười</b> mới dụi nhang vô ngủ với bác Sáu.”</p>
`,
  y: 'Chị Lụa ngồi một mình ở bàn nước, từ lúc có điện lại tới 2 giờ 10.',
  f: [{ t: 'atTable', q: '<b>tới hai giờ mười</b> mới dụi nhang' }] },

{ id: 'lua4', k: 'loi', n: 'Chị Lụa: hai cái cửa buồng', who: 'lua',
  h: `<p>“Hai cái buồng đều mở cửa ra chỗ tui ngồi. Từ lúc có điện lại tới <b>hai giờ mười</b>, không ai đi ra hết.”</p>
<p>“Bác Sáu nằm xuống là ngủ liền. Ông Kỳ thì trở mình hoài, gần hai giờ mới nghe ngáy.”</p>`,
  y: 'Bà Sáu và ông Kỳ muốn ra ngoài thì phải đi ngang mặt chị Lụa. Tới 2 giờ 10 không ai đi ra.', key: 1,
  f: [{ t: 'present', who: 'ky', at: 'nhatren', a: M('01:25'), b: M('02:10'), ref: { a: ['cutEnd', 'tramdien', 'b'] }, q: 'Từ lúc có điện lại tới <b>hai giờ mười</b>, không ai đi ra hết' },
      { t: 'present', who: 'sau', at: 'nhatren', a: M('01:25'), b: M('02:10'), ref: { a: ['cutEnd', 'tramdien', 'b'] }, q: 'Từ lúc có điện lại tới <b>hai giờ mười</b>, không ai đi ra hết' }] },

{ id: 'lua3', k: 'loi', n: 'Chị Lụa đưa phong bì', who: 'lua',
  h: `<p>Chị đi vào buồng, lục dưới chiếu, cầm ra một cái phong bì giấy nâu đã nhàu.</p>
<p>“Tui giữ vì tui sợ. Cha tui mà tố người trong nhà thì họ hàng nhìn tui ra sao. Mà xưởng đóng cửa thì chú Tám, chị Thắm, thằng Nghĩa lấy gì ăn.”</p>
<p>“Cha nói trong thư còn một câu cha chưa viết được. Giờ cha tui chết vì cái phong bì này.” Chị đặt nó xuống bàn. “Cán bộ mở đi.”</p>`,
  y: 'Chị Lụa giao cái phong bì khi hiểu rằng giữ nó lại chỉ che cho người đã hại cha chị.',
  f: [] },

// ---------------- suy luận
{ id: 's1', k: 'suy', n: 'Giàn phơi không giết ông Bảy', h: `<p>Ván giàn phơi mép tròn, dính đất sét, không ván nào có máu hay tóc. Vết thương sau gáy thì thẳng cạnh, dài 5 cm, trong vết có bột xi măng. Trên giàn phơi không có xi măng.</p><p>Hai chân giàn gãy bật ra phía lối đi: giàn bị kéo đổ, chứ không tự sụm.</p>`, y: 'Bỏ được chuyện tai nạn ngay trong buổi sáng đầu tiên.' },
{ id: 's2', k: 'suy', n: 'Ông Bảy được chở tới bằng xe rùa', h: `<p>Dép ông Bảy không dính một hạt cát nào. Cát dưới đầu ông cũng không thấm máu.</p><p>Trên sân có một vệt bánh xe, đi vào thì sâu, đi ra thì nông, nằm đè lên mặt cát mà mưa đã đập phẳng.</p><p>Vậy ông được chở ra đây bằng chiếc xe một bánh của xưởng, sau khi mưa tạnh.</p>`, y: 'Sân phơi chỉ là nơi người ta đặt ông xuống.' },
{ id: 's3', k: 'suy', n: 'Ông Bảy chết trong buồng khuôn', h: `<p>Thạch cao trắng đông cứng trên lưng áo ông, in hàng vạch cách nhau 2 cm. Cả xưởng chỉ có nắp rãnh trong buồng khuôn có hàng vạch như vậy.</p><p>Khe mép bể lọc đất có một sợi tóc bạc và vệt sẫm đã khô. Mép bể nẹp sắt, cạnh thẳng, dính xi măng, khớp với vết thương sau gáy.</p>`, y: 'Chỗ ông chết là buồng khuôn, chứ không phải sân phơi.', key: 1 },
{ id: 's4', k: 'suy', n: 'Ông Bảy chết trong khoảng 1 giờ 12 tới 1 giờ 30', h: `<p>1 giờ 05 ông còn sống, từ miệng lò đi về phía buồng khuôn. Hai phút đi bộ, năm phút xếp bốn cái khuôn vào thùng: sớm nhất là 1 giờ 12.</p><p>2 giờ kém 10, xe rùa chở ông qua sân. Trước đó ông phải nằm ngửa yên một chỗ ít nhất hai mươi phút cho thạch cao kịp cứng trên lưng: muộn nhất là 1 giờ 30.</p>`, y: 'Hai mốc giờ ấy đều có người chứng kiến. Ở giữa là mười ba phút cả xóm mất điện.' },
{ id: 's5', k: 'suy', n: 'Ông Bảy vào buồng khuôn để lấy khuôn ra', h: `<p>Ngăn số 9 trống. Ba cái khuôn khác xếp nhầm ngăn, đặt lệch khỏi vệt bụi cũ.</p><p>Trong kho củi có một thùng gỗ giấu sau đống đất, lót rơm, còn vụn khuôn, và có cây đèn pin khắc tên ông Bảy. Nẹp đáy thùng rộng 3 cm, đúng bằng vệt bầm trên hai cẳng tay ông.</p>`, y: 'Ông Bảy đang ôm thùng khuôn bằng cả hai tay nên ngã mà không chống tay được.', key: 1 },
{ id: 's6', k: 'suy', n: 'Người khóa tủ khuôn là người giữ chìa thứ hai', h: `<p>Ba cái khuôn xếp nhầm đều dính thạch cao mới, nên lúc xô thạch cao đổ thì tủ còn đang mở. Sau đó có người khóa tủ lại.</p><p>Chìa của ông Bảy nằm trong túi quần, miệng túi bị thạch cao bịt cứng. Ba cái khuôn thì dính thạch cao từ tay người xếp, còn cái chìa sạch trơn: người ấy không hề đụng tới nó.</p><p>Cả xưởng chỉ có hai chìa. Chìa còn lại do anh Hai Chương giữ.</p>`, y: 'Sau khi ông Bảy ngã, có người khóa tủ khuôn bằng chìa thứ hai.', key: 1 },
{ id: 's7', k: 'suy', n: 'Lò lỡ ba đợt củi trong ca của anh Chương', h: `<p>Sổ ghi đốt 76 bó, đếm lại dư 4 bó. Côn số 7 ở bầu sau tới ba giờ sáng còn đứng.</p><p>Ba dòng 01:20, 01:40 và 02:00 đều do anh Chương ký, đều nằm trong ca của anh. Ba đợt ấy là sáu bó. Chỉ dư bốn, vì lúc quay lại anh đốt dồn hai bó.</p><p>Đêm đầu cũng cúp điện mà lửa không tụt. Lửa tụt là vì không ai bỏ củi.</p>`, y: 'Sau đợt củi một giờ, lò bị bỏ tới khoảng hai giờ. Người trực lúc đó là anh Chương.', key: 1 },
{ id: 's8', k: 'suy', n: 'Dấu dép trong buồng khuôn là dép anh Chương', h: `<p>Dấu in trên nền là dép rọ cao su cỡ 42, đế trái có miếng vá vuông.</p><p>Trong nhà có đúng hai đôi cỡ 42. Đế dép chú Tám khâu bằng dây kẽm. Đế dép anh Chương vá bằng miếng ruột xe cắt vuông.</p><p>Dấu chỉ in được lúc lớp thạch cao còn ướt, tức là ngay sau khi nền bị xối nước trong đêm. Cùng lớp ấy còn in vệt dép ông Bảy bị kéo lê, nên người mang đôi dép vá vuông có mặt đúng lúc dời xác.</p>`, y: 'Anh Chương đứng trong buồng khuôn ngay sau khi nền vừa bị xối nước.', key: 1 },
{ id: 's9', k: 'suy', n: 'Cái tô “thế kỷ XVII” ra từ khuôn số 9', h: `<p>Mặt khuôn số 9 có vết nứt đã trám, chỗ trám lõm xuống, nên tô nào làm từ khuôn này trong lòng cũng nổi một đường gân.</p><p>Cái tô ở trang 44 cuốn sách ảnh, ghi là đồ thế kỷ XVII, có đúng đường gân ấy. Mấy cái tô mới tìm được trong xưởng cũng vậy.</p>`, y: 'Món đồ cổ quý trong sách ảnh thật ra làm ở Bến Chùa, từ cái khuôn bị vỡ đêm đó.', key: 1 },
{ id: 's10', k: 'suy', n: 'Người làm đồ giả là anh Chương', h: `<p>Khuôn số 9 được mượn mười một lần trong hai năm, lần nào cũng ký H.C.</p><p>Ông Kỳ viết biên nhận: nhận sáu món gốm của anh T.H.C, đưa trước bốn mươi triệu. Từ đầu năm tới nay, Trần Hữu Chương ba lần đem tiền mặt đi trả nợ, mà không phải tiền của xưởng.</p>`, y: 'Sổ khuôn, biên nhận và biên lai trả nợ đều chỉ về một người.', key: 1 },
];

module.exports = { cards };
