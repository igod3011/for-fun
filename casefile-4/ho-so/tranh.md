# DANH SÁCH TRANH VỤ 4 (LỘ ĐẦU MỐI)

Sinh ra từ `src/` bằng `node ho-so/xuat-tranh.js`, đừng sửa tay. Tổng: 39 tranh (mỗi tờ chân dung 4 vẻ mặt tính là một).

## Phong cách chung

Drawn as SVG in code, one hand for the whole set. Few flat colours, clear dark outlines of uneven width, two tones of shadow, no gradients except window and torch light, no texture photos. Dry northern winter 1999. No readable text anywhere: writing is wavy strokes, numbers are not drawn. All faces are invented.

| Name | Hex | For |
|---|---|---|
| Mực | #26302f | outlines, darkest shadow |
| Tường vàng | #d9b56a | house walls |
| Vôi | #ece3cf | paper, cups, light walls |
| Rêu | #5f7259 | doors, steel cabinet, khaki |
| Lam khói | #7f97a3 | sky, cement in shadow |
| Đêm | #2f4252 | night, stairwell |
| Gạch | #a5533b | brick, rust, red scarf |
| Tím mực | #5b4a86 | ONLY the ink at the teacher's home |
| Xanh đen | #1f3b57 | ONLY the ink of the job and the letter |
| Đèn | #f0c76b | lamp, coal fire |

## Thứ tự làm và lúc được hiện

**1. `bia` (cover, 1600 × 1067).** The roof at night, dry clear sky with a bright, nearly full moon. A water tank ledge with a thermos flask, two white cups side by side, a torch and a sheet of paper under the flask. Nobody in the picture. Lower left third calm and dark for the title.

**2. `bando` (map, 1500 × 1000).** The four-storey block seen from the front and slightly above, cut open so that every named room is a lit window. Roof on top. East end at the RIGHT, west end at the LEFT. Small shop built against the right end, yard behind, gate at lower right, a road to the old factory at lower left. No lettering. Places in percent:

| id | nơi | x | y |
|---|---|---|---|
| sansau | Sân sau | 66 | 38 |
| santhuong | Sân thượng | 44 | 14 |
| p401 | Phòng 401, nhà thầy Nhã | 70 | 24 |
| cong | Cổng và phòng bảo vệ | 84 | 68 |
| phongdoc | Phòng đọc cũ của nhà máy | 14 | 82 |
| p408 | Phòng 408, nhà cô Thoa | 24 | 24 |
| tiemvang | Tiệm vàng Kim Phượng | 82 | 46 |
| phongsh | Phòng sinh hoạt | 26 | 56 |
| p208 | Phòng 208, nhà ông Lộc | 26 | 42 |

**3. Cảnh** (1500 × 1000). Every hotspot object must be visible and apart from the others.

### `c-sansau` · chương 1
Back yard between a four-storey yellow apartment block (left) and a brick boundary wall. Low sun of a dry winter morning. Chalk circle on the cement at the foot of the wall, laundry lines, a small bicycle shed with a sheet of paper pinned to its post, back door of the ground-floor flat, rows of windows above.

- (32, 78) Hình vẽ phấn dưới chân tường
- (80, 46) Tờ giấy dán ở nhà để xe
- (14, 56) Cửa sau phòng 101
- (56, 30) Dãy cửa sổ phía trên

### `c-santhuong` · chương 1
Flat cement roof, low parapet (70 cm, knee high). In the middle a square cement water tank with a wide ledge and a small tin roof; on the ledge a small thermos flask, ONE white cup, a torch. A valve on the pipe. Rusty iron door at the far left, another iron door with a bent bolt at the far right, pigeon loft front left. Winter town roofs behind.

- (48, 52) Gờ bể nước
- (86, 40) Cửa Đông
- (13, 36) Cửa Tây
- (62, 80) Lan can
- (30, 70) Chuồng chim bồ câu
- (13, 58) Mặt ngoài cửa Tây · chỉ bấm được sau `ch3`, vật vẫn có trong tranh

### `c-p401` · chương 1
One-room flat of a poor teacher. Bed against the wall with a wooden chest half under it (front left), writing desk by the window (centre right), small shelf beside the window with a page-a-day desk calendar on it, desk drawer, tall bookcase with a chess board on top (right), old brick chimney breast at the far right edge, a sheet of paper pinned next to the door (far left), small altar with the photo of a woman.

- (58, 50) Bàn viết
- (28, 84) Rương gỗ gầm giường
- (82, 32) Tủ sách
- (60, 74) Ngăn kéo bàn
- (94, 60) Tường đầu hồi
- (44, 36) Quyển lịch trên kệ con cạnh cửa sổ · chỉ bấm được sau `ch2`, vật vẫn có trong tranh
- (10, 40) Tờ giấy ghim cạnh cửa · chỉ bấm được sau `ch2`, vật vẫn có trong tranh

### `c-cong` · chương 2
Iron double gate, tiny gatekeeper room with a table and drawer, wooden wall unit with many small letter boxes (left), telephone on a shelf (right), the road to the old factory chimney seen through the gate.

- (24, 44) Dãy ô thư
- (62, 66) Ngăn bàn chú Sửu
- (80, 40) Điện thoại
- (44, 28) Đường ra nhà máy cũ

### `c-phongdoc` · chương 2
Abandoned reading room, empty dusty shelves. In the middle one clean table with a lamp, a stack of white paper, an ink bottle; a printed sheet glued to the table corner; a drawer; one chair. On the dusty floor a clean path from the door to the table.

- (50, 56) Mặt bàn
- (74, 42) Tờ giấy dán góc bàn
- (40, 78) Ngăn kéo
- (14, 40) Kệ sách trống

### `c-p408` · chương 2
Dressmaker room: silk hung along the left wall, a cloth cupboard at the left, cutting table in the middle, three dress forms with unfinished áo dài, on the right a square object under a flowered cloth, a small appointment book on a shelf upper left. No person in the scene picture.

- (50, 46) Cô Thoa
- (80, 60) Vật phủ khăn hoa · chỉ bấm được sau `taythoa`, vật vẫn có trong tranh
- (18, 56) Tủ vải · chỉ bấm được sau `thoa2`, vật vẫn có trong tranh
- (34, 28) Quyển hẹn thử áo · chỉ bấm được sau `ch3`, vật vẫn có trong tranh

### `c-tiemvang` · chương 3
Small jewellery shop: glass counter with rings, a very large wall calendar hung rather low (left), plaster dust on the floor below it, a curtained door to the back room at the right, a hanging lamp.

- (30, 38) Tấm lịch to trên tường
- (62, 62) Tủ kính
- (86, 48) Cửa ra buồng trong

### `c-phongsh` · chương 3
Meeting room: long table with one ledger on it, wooden chairs, green steel cabinet with a big padlock (left), newspaper rack and bookcase (right), blank notices on the wall.

- (50, 62) Cuốn sổ trên bàn dài
- (18, 42) Tủ sắt của nhà máy
- (80, 36) Giá báo và tủ sách

### `c-p208` · chương 4
Very tidy single room seen from the corridor door: a coal-slag bucket stands in the corridor (front left), inside a table with a Chinese chess board, a radio on a cupboard, a newspaper rack, a framed photo of two young men in front of a window (upper right).

- (48, 54) Trong phòng · chỉ bấm được sau `phieunhap`, vật vẫn có trong tranh
- (14, 72) Xô xỉ ngoài hành lang
- (82, 30) Tấm ảnh trên tường

## 4. Tranh quan sát (vẽ thật chính xác)

x, y = centre in percent of width and height, r = radius in percent of the width. Each detail must fill at least half of its circle and be the only odd thing there.

### `v-banviet` · Bàn viết của thầy Nhã
Writing desk by a window seen from above at an angle, cool morning light. Wide.

- (11, 50, r 6) **Vòng tròn ố nước**: Trên mặt gỗ có một vòng ố nước, to bằng đáy phích. Không có cái phích nào ở đây.
- (29, 62, r 8) **Khay chén**: Trên khay có bốn cái chén. Khăn lót khay hằn sáu vòng tròn, hai vòng để trống.
- (50, 42, r 5) **Lọ mực tím**: Lọ mực màu tím, mở nắp. Bút sắt cắm bên cạnh, ngòi cũng tím.
- (69, 46, r 7) **Chồng vở kẻ ô**: Vở học trò, giấy mỏng, trang nào cũng kẻ ô vuông.
- (50, 74, r 6) **Mẩu giấy dưới cái chặn giấy**: Tờ biên nhận của hiệu đóng sách, dằn dưới hòn cuội.
- (70, 77, r 6) **Kính lão gập lại**: Kính lão gập gọng, đặt trên miếng vải lau.
- (90, 40, r 7) **Lọ hoa**: Mấy cành đào còn nụ. Cánh chưa rụng cái nào.

### `v-taythoa` · Cô Thoa bên bàn cắt vải
Miss Thoa, 38, slim, hair in a bun, green wool cardigan, standing behind a low cutting table, three-quarter figure. Upright 2:3. Right hand raised so that the finger tips face the viewer.

- (40, 58, r 8) **Đầu ngón tay lem đen**: Đầu ngón trỏ và ngón giữa lem một lớp đen xanh, khô, in cả vân tay. Lòng bàn tay sạch.
- (50, 32, r 7) **Thước dây**: Thước dây vắt qua cổ, hai đầu dài bằng nhau.
- (70, 40, r 6) **Hàng kim gài**: Năm cái kim gài thẳng hàng trên ve áo.
- (80, 60, r 10) **Vật vuông phủ khăn**: Một vật vuông, thấp, phủ khăn hoa. Mép khăn hở ra một hàng phím tròn.
- (22, 78, r 8) **Tờ giấy đen dưới tập vải**: Dưới tập vải lụa thò ra mép một tờ giấy mỏng, một mặt đen bóng.
- (58, 82, r 6) **Viên phấn may**: Viên phấn may màu trắng, để cạnh cái kéo. Mặt phấn phủ bụi.

### `v-cuatay` · Cửa Tây, nhìn từ cầu thang
Rusty brown iron door at the top of a dark staircase, lit by a torch from the front, padlock on the right, hinges on the left. Wide.

- (28, 14, r 8) **Mạng nhện rách**: Mạng nhện giăng từ cánh cửa sang tường. Nó rách một đường thẳng, đúng khe cửa.
- (48, 34, r 6) **Tờ giấy dán cũ**: Tờ thông báo cũ đã bạc màu, bong một góc.
- (66, 54, r 7) **Dầu quanh lỗ khóa**: Quanh lỗ khóa có một vệt dầu ướt, chảy xuống một giọt. Thân khóa gỉ nâu nhưng không có vết xước.
- (82, 50, r 6) **Khoen gắn khóa**: Khoen sắt bắt chặt vào tường, không cong, không xước.
- (25, 62, r 6) **Bản lề có vệt sáng**: Lớp gỉ trên bản lề bong ra, để lộ một vệt sắt sáng.
- (50, 87, r 9) **Vệt quét trên bụi**: Bụi trên thềm bị quét thành một vệt cong, từ mép cửa mở ra.

### `v-phongloc` · Phòng 208
Tidy room of an old bachelor, stove rail at the left, table with a chess board in the middle, cupboard with radio behind, newspaper rack at the right. Wide.

- (13, 40, r 7) **Đôi găng tay len**: Găng len xám phơi trên thành bếp, còn ẩm. Hai đầu ngón bên phải có vệt nâu, sờ còn nhờn.
- (34, 60, r 7) **Cuốn phiếu xuất kho**: Cuốn phiếu 100 tờ, bìa in số 004401 tới 004500. Bên trong còn bốn tờ, từ số 004497.
- (54, 72, r 6) **Mấy tờ ghi ván cờ**: Tám tờ ghi cờ hồi tháng 11, số 004401 tới 004408. Tập ở nhà thầy Nhã là tám tờ kế tiếp, tới 004416.
- (62, 36, r 6) **Cái đài**: Đài bán dẫn, núm âm lượng vặn to.
- (84, 58, r 8) **Chồng báo hụt một đoạn**: Báo xếp theo ngày. Tới tháng 7/1998 thì hụt một đoạn dài, rồi mới có tiếp.
- (52, 52, r 5) **Bàn cờ tướng**: Ván cờ đang dở. Bên đỏ sắp thua.

## 5. Chân dung

800 × 1000 each, four moods per person: 1 calm, 2 wary, 3 arguing, 4 broken. Same face, clothes, crop and light.

- `p-loc` Vũ Tiến Lộc: 66, medium build, short salt-and-pepper hair, square kind face, reading glasses on a cord, dark blue padded jacket buttoned to the neck. No gloves in the picture (hands not shown).
- `p-dung` Đàm Việt Dũng: 26, tall, thin, hair down to the neck, worn black windbreaker, tired eyes.
- `p-phuong` Phùng Thị Phượng: 54, stout, permed hair with sunglasses pushed up, plum red cardigan, jade bracelet.
- `p-suu` Ngô Văn Sửu: 58, small, dark skin, pith helmet, old green army jacket, bunch of keys.
- `p-thoa` Trịnh Thu Thoa: 38, slim, hair in a bun, green cardigan, tape measure round the neck.
- `p-khue` Tạ Minh Khuê: 45, ear-length hair, moss green khaki coat, dark red scarf, small magnifying glass on a cord.
- `p-nha` Đàm Quang Nhã: 67, thin, white hair combed back, round black glasses, brown sweater, grey scarf. One calm picture is enough (victim, alive).

## 6. Vật chứng (1200 × 800, one object in the middle, readable at 160 px)

- `v-phich` small old thermos flask with a cork and ONE small white handleless cup on a cement ledge. Thẻ `phich` “Phích chè và cái chén”, chỉ hiện khi tìm thấy thẻ này (chương 1).
- `v-khaychen` round tin tray, cloth with six pressed rings, FOUR white cups, two rings empty. Thẻ `khaychen` “Khay chén trên bàn thầy”, chỉ hiện khi tìm thấy thẻ này (chương 1).
- `v-muctim` bottle of violet ink, steel nib pen, stack of squared exercise books. Thẻ `muctim` “Lọ mực tím và chồng vở”, chỉ hiện khi tìm thấy thẻ này (chương 1).
- `v-ruong` open empty wooden chest, a key on a string. Thẻ `ruong` “Cái rương trống”, chỉ hiện khi tìm thấy thẻ này (chương 1).
- `v-maubao` a rectangle cut out of a newspaper lying exactly on an equally large banknote-like rectangle (plain, no portrait, no figures). Thẻ `maubao` “Mẩu giấy báo trong rương”, chỉ hiện khi tìm thấy thẻ này (chương 1).
- `v-vethan` sheet of white paper lit by a torch from the side, five written lines at the top as wavy strokes, an ink blot, below only faint pressed lines. Thẻ `vethan` “Vết hằn trên tờ 49”, chỉ hiện khi tìm thấy thẻ này (chương 2).
- `v-giaytrang` stack of thick white paper, bottle of blue-black ink, nib pen on blotting paper. Thẻ `giaytrang` “Xấp giấy và lọ mực ở phòng đọc”, chỉ hiện khi tìm thấy thẻ này (chương 2).
- `v-othu` wooden wall unit of letter boxes, dust in all but one. Thẻ `othu` “Ô thư số 304”, chỉ hiện khi tìm thấy thẻ này (chương 2).
- `v-maychu` old portable typewriter, flowered cloth folded back. Thẻ `maychu` “Máy chữ của cô Thoa”, chỉ hiện khi tìm thấy thẻ này (chương 2).
- `v-chenbe` one white cup on the bottom of a drained cement tank, a little water. Thẻ `chenbe` “Cái chén dưới đáy bể nước”, chỉ hiện khi tìm thấy thẻ này (chương 3).
- `v-bongden` bare light bulb in a stairwell with one clean finger patch in the dust. Thẻ `bongden` “Bóng đèn cầu thang Tây”, chỉ hiện khi tìm thấy thẻ này (chương 3).
- `v-hoctuong` shallow square hole in a brick wall behind a lifted calendar, a small iron box inside. Thẻ `hoctuong` “Hốc tường sau tấm lịch”, chỉ hiện khi tìm thấy thẻ này (chương 3).
- `v-cuonphieu` thick pad of forms, almost all sheets torn off, only stubs and four sheets left. Thẻ `cuonphieu` “Cuốn phiếu xuất kho dùng dở”, chỉ hiện khi tìm thấy thẻ này (chương 4).
- `v-gangtay` grey wool gloves, brown oily stain on thumb and forefinger of the right one. Thẻ `gangtay` “Đôi găng tay len”, chỉ hiện khi tìm thấy thẻ này (chương 4).
- `v-xoxi` metal bucket full of honeycomb coal slag, between it layers of burnt paper with straight edges. Thẻ `xoxi` “Xô xỉ than phòng 208”, chỉ hiện khi tìm thấy thẻ này (chương 4).
- `v-chiatay` one iron key blackened by fire on a newspaper. Thẻ `chiatay` “Cái chìa trong xô xỉ”, chỉ hiện khi tìm thấy thẻ này (chương 4).
- `v-bancuoi` cloth-bound book cover in dark blue with a gold frame (no letters), half unwrapped, on a long table, a folded note beside it. Chỉ hiện ở cuối màn đối chất.
