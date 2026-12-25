# Ghi chú của người dựng vụ 4 (LỘ ĐẦU MỐI). Tranh đã ghép vào trang, bấm thử hết. Dưới đây là chỗ CHỮ và TRANH chưa khớp.
Tôi đặt dấu bấm theo tranh thật trong ho-so/src/dat.js, không ai phải sửa tọa độ. Ai sửa xong thì ghi "xong" cạnh dòng đó.

## A. HỌA SĨ (sai lô-gic, cần vẽ lại)
A1. `v-phongloc`: đôi găng đang nằm trên bếp than NGOÀI hành lang (thấy qua cửa mở). Truyện dựa vào việc găng ở HẲN TRONG phòng 208 ("Đồ để ngoài hành lang thì ai chạm vào cũng được"). Xin dời găng vào trong phòng: phơi trên bậu cửa sổ hoặc trên nóc tủ. Bếp và xô thì vẫn ở ngoài.
A2. `c-tiemvang`: thiếu cửa có rèm ra buồng trong (chỗ em Mận). Có thể thay cái ghế bên phải.
A3. `c-p408`: thiếu quyển hẹn thử áo. Một quyển sổ nhỏ mở trên bàn hoặc treo trên tường là đủ.
A4. `v-taythoa` (đang tên v-cothoa): dưới khăn cần lộ một hàng phím tròn; khăn trong truyện là khăn HOA (thẻ, cảnh p408 và tranh này phải cùng một khăn).
A5. `v-maychu`: chữ g phải cụt đuôi, đó là đầu mối. Trong tranh chữ g còn đủ đuôi.
A6. `v-bancuoi` (bìa sách vải xanh, viền vàng) chưa có; hiện có `v-goibia` là gói quà.
A7. `v-banviet`: trên bàn có quyển lịch chữ tím. Trong chữ thì lịch ở kệ cạnh cửa sổ và tới chương 2 mới để ý. Bỏ quyển lịch khỏi bàn, hoặc người thiết kế đổi chữ (xem B).

## B. NGƯỜI THIẾT KẾ (chữ tả không đúng tranh, đề nghị)
quansat.js
- banviet.phich: tranh là tấm lót cói có vết tròn, không phải vòng ẩm trên gỗ → l 'Vết tròn trên tấm lót', t 'Tấm lót cói bị lún một vòng tròn, to bằng đáy phích. Không có cái phích nào ở đây.', in 'Giữa bàn, phía trong'
- banviet.muc: lọ mực ĐẬY nắp, bút nằm bên cạnh → 'Lọ mực màu tím. Cây bút sắt nằm bên cạnh, ngòi cũng dính mực tím.'; in 'Phía trong, bên phải'
- banviet.phieu: chặn giấy bằng thủy tinh → 'dằn dưới cái chặn giấy thủy tinh'; in 'Bên phải, phía ngoài'
- banviet.kinh: không có miếng vải lau → 'Kính lão gập gọng, để sang một bên.'; in 'Bên trái, phía ngoài'
- banviet.plain lọ hoa: tranh là hoa cúc vàng → 'Ba bông cúc vàng cắm trong lọ. Hoa còn tươi.'; khay: in 'Bên trái bàn, phía trong'; vo: in 'Giữa bàn'
- taythoa: cô NGỒI sau bàn, hai bàn tay ÚP trên mặt bàn. alt/t: 'đứng' → 'ngồi'. tay.t 'Lòng bàn tay sạch' → 'Mu bàn tay sạch' (và lời đáp bep: 'Ở đây chỉ lem hai đầu ngón.').
- taythoa.kim: tranh là cái gối ghim đỏ trước ngực → l 'Gối ghim', t 'Cái gối ghim đỏ gài trước ngực, cắm mấy cái kim.'; phan: viên phấn ở góc bàn bên trái, không cạnh kéo.
- taythoa.in: may 'Trên bàn, bên trái', than 'Trên bàn, bên phải', tay 'Bàn tay bên trái tranh'
- cuatay: mang in 'Góc trên bên phải', t 'Mạng nhện giăng ở góc khung cửa. Một nửa đã rách, đúng phía khe cửa.'; bui in 'Bậc thềm, bên phải'; khoen in 'Phía trên cái khóa' (khoen bắt vào khung cửa). Có thêm cái then gỉ ở giữa cửa, nên có lời đáp thường.
- phongloc: gang in theo chỗ họa sĩ dời; phieu 'Bên phải mặt bàn', to 'Giữa mặt bàn, cạnh bàn cờ', bao 'Kệ thấp sát tường', dai 'Trên nóc tủ'.
world.js
- sansau 2: lịch trực nằm trong khung bảng tin trên tường, bên trái, không ở nhà để xe → l 'Tờ giấy trên bảng tin', t 'Một tờ lịch phân công, dán trong khung gỗ.'
- sansau 3: tranh không có cửa sau, chỉ có cửa sổ → l 'Cửa sổ phòng 101'. sansau 1: tranh là hình người vẽ phấn, có dây chăng → l 'Hình vẽ phấn dưới chân tường' (cả câu dẫn 'một vòng phấn').
- p401: bàn cờ nằm trên cái bàn thấp cạnh tủ sách, không trên nóc tủ → 'Xem bàn cờ cạnh tủ'. Tờ giấy đi chợ nằm trong khung ở tường bên phải → l 'Tờ giấy ghim trên tường'. Lịch bàn đứng trên bàn viết, cạnh lọ mực → l 'Quyển lịch trên bàn viết' (nếu giữ như tranh).
- p408: tranh có một ma nơ canh và một sào treo áo, không phải ba ma nơ canh. phongsh: tường không dán đầy thông báo, chỉ có khẩu hiệu, loa và bảng chìa khóa.
- santhuong: chuồng chim sát bể nước, phía Đông. Chữ không nói chỗ nên không sao.
- (đề nghị) accuse.needs không có 'alibi': người chơi buộc tội được mà chưa xét Bảng giờ. Nếu cố ý thì thôi.
