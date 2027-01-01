# LifeHub Mobile

Ứng dụng mobile all-in-one để:
- tạo lịch cá nhân,
- thiết lập nhắc nhở,
- lưu ghi chú/ghi nhớ,
- quản lý chi tiêu,
- quản lý công việc.

## Chạy dự án

```bash
npm install
npm run start
```

Sau đó mở bằng Expo Go hoặc Android/iOS simulator.

## Phố (`pho/`)

Nhật ký một câu, hiện thành con phố Hà Nội 3D: mỗi ngày một căn nhà, mỗi câu một tầng.
Mở `pho/index.html` qua một web server tĩnh bất kỳ; thêm `#mau` để xem phố mẫu.
Kiểm tra: `cd pho && node --test test/*.test.js`. Thiết kế module: `pho/dev/CONTRACT.md`.

## Ghế cửa sổ (`tau/`)

Hẹn giờ tập trung là một chuyến tàu Bắc Nam: làm bao lâu, tàu chạy bấy lâu, ngoài cửa sổ là cảnh từng vùng theo km.
Mở `tau/index.html` qua một web server tĩnh. Kiểm tra: `cd tau && node --test test/*.test.js`. Thiết kế module: `tau/dev/CONTRACT.md`.

## Hồng Kông 5N4Đ (`hk/`)

Kế hoạch đi Hồng Kông trên sa bàn 3D đồ chơi. Khảo sát ở `hk/research/`, dựng dữ liệu bằng `node hk/dev/build-data.js`, kiểm tra bằng `cd hk && node --test test/*.test.js`.

## Bàn ghim (`ghim/`)

Dán kịch bản hoặc .srt kèm giọng đọc, ra phim bảng điều tra 3D, xuất MP4. Mở `ghim/index.html` qua một web server tĩnh bằng Chrome. Kiểm tra: `cd ghim && node --test test/*.test.js`. Thiết kế module: `ghim/dev/CONTRACT.md`.

## Nhà có Tết (`tet/`)

Sổ chuẩn bị Tết Đinh Mùi trên một ngôi nhà búp bê 3D: xong việc nào, nhà đổi thật việc đó. Mở `tet/index.html` qua một web server tĩnh. Kiểm tra: `cd tet && node --test test/*.test.js`. Dữ liệu dựng từ `tet/research/tet.json` bằng `node dev/build-data.js`.

## Cưa bill (`cua/`)

Chia tiền bữa nhậu trên một bàn vỉa hè 3D: gõ món hoặc đọc ảnh hoá đơn, chọn người ăn, ra mã VietQR cho từng người. Mở `cua/index.html` qua một web server tĩnh. Kiểm tra: `cd cua && node --test test/*.test.js`. Phép chia, đọc chữ và VietQR nằm trong `cua/js/split.js`.

## Tổ trưởng phá án (`an/`)

Mỗi ngày một vụ suy luận năm phút trong khu tập thể B7. Máy ra đề (`an/js/logic.js`) bảo đảm đúng một đáp án và giải được không cần đoán. Mở `an/index.html` qua một web server tĩnh. Kiểm tra: `cd an && node --test test/*.test.js`.

## Lò ảnh bìa (`bia/`)

Từ tiêu đề video ra ảnh bìa 3D kiểu phim: 41 đồ vật, 14 kiểu ẩn dụ, ánh sáng cộng dồn nhiều lượt, chữ luồn sau đồ vật, thử trên bảng tin, xuất JPG. Mở `bia/index.html` qua một web server tĩnh. Kiểm tra: `cd bia && node --test test/*.test.js`.

## Bảy giờ ăn cơm (`com/`)

Ghép bữa tối từ đồ sẵn có, xếp các bước của mọi món cho một người nấu sao cho nóng cùng lúc, rồi dẫn từng việc trong căn bếp bằng nỉ. Bộ xếp việc: `com/js/plan.js`; công thức: `com/data/mon.json` (dựng lại bằng `node dev/build-mon.js`). Mở `com/index.html` qua một web server tĩnh. Kiểm tra: `cd com && node --test test/*.test.js`.

## Rạp thử (`rap/`)

Một trăm khán giả hoạt hình nghe kịch bản của bạn: câu hay thì lên màu, câu chán thì bỏ về. Mô hình khán giả nằm trong `rap/js/crowd.js`, dựng theo quy tắc biên tập chứ không phải số liệu người xem thật. Mở `rap/index.html` qua một web server tĩnh. Kiểm tra: `cd rap && node --test test/*.test.js`.

## Tiền như nước (`nuoc/`)

Dòng tiền cá nhân thành một cỗ máy nước: lương đổ vào bể, hoá đơn là các vòi, mục tiêu là những bình đang đầy. Tua 18 tháng, thử "nếu mất lương thì sao", mỗi tuần sửa một con số. Phần tính nằm trong `nuoc/js/flow.js`, chạy từng ngày một; đây là dự tính từ số người dùng nhập, không phải lời khuyên tài chính. Mở `nuoc/index.html` qua một web server tĩnh. Kiểm tra: `cd nuoc && node --test test/*.test.js`.

## Phim trường bỏ túi (`quay/`)

Dán kịch bản, ra từng cảnh quay dưới dạng mô hình 3D nhỏ: đặt người, đồ, điện thoại, chọn ống kính và thấy ngay khung hình. Cuối cùng có bảng phân cảnh dạng ảnh và thứ tự quay ít dời máy nhất. Phần hình học ống kính ở `quay/js/lens.js`, phần chia kịch bản ở `quay/js/plan.js`. Mở `quay/index.html` qua một web server tĩnh. Kiểm tra: `cd quay && node --test test/*.test.js`.

## Để đâu rồi? (`dau/`)

Tủ trăm ngăn sơn mài nhớ giùm đồ trong nhà: gõ "hộ chiếu ở ngăn kéo tủ giày" hoặc chụp một ngăn kéo, sau đó gõ tên đồ là đúng ngăn trượt ra. Nhớ cả ai mượn gì. Phần đọc câu và tìm đồ ở `dau/js/kho.js`. Mở `dau/index.html` qua một web server tĩnh. Kiểm tra: `cd dau && node --test test/*.test.js`.

## Kim chỉ đường (`kim/`)

Gõ lộ trình, cây kim thêu đường đi trên bản đồ vải, lưu thành video dọc hoặc ngang kèm nhạc tự soạn để mở đầu vlog. Lộ trình và nhịp phim ở `kim/js/duong.js`, đóng gói video ngay trên máy ở `kim/js/phim.js`, dữ liệu dựng bằng `kim/dev/build-data.js` (bờ biển Natural Earth; địa danh GeoNames, CC BY 4.0). Mở `kim/index.html` qua một web server tĩnh. Kiểm tra: `cd kim && node --test test/*.test.js`.

## Lô tô đêm nay (`loto/`)

Gánh lô tô hội chợ cho cả nhà dịp Tết: quay số trong lồng cầu, mỗi số có một câu hò lục bát tự viết, in vé A4 hoặc gửi ảnh vé, hô "Kinh!" thì nhập số vé để dò. 200 vé cố định nên in một lần dùng mãi. Trò chơi vui, không ăn tiền. Vé và cách quay ở `loto/js/loto.js`, câu hò ở `loto/js/ho.js`. Mở `loto/index.html` qua một web server tĩnh. Kiểm tra: `cd loto && node --test test/*.test.js`.

## Ly cuối (`ly/`)

Quán cà phê pixel cho biết hôm nay nên uống ly cuối lúc mấy giờ: chạm một cái mỗi lần uống, xem ước lượng caffeine còn trong người, sáng hôm sau chấm giấc ngủ để trang tự chỉnh. Mô hình đơn giản (hấp thu nhanh, giảm một nửa sau khoảng 5 giờ) ở `ly/js/cafe.js`; chỉ là ước lượng, không phải lời khuyên y tế. Mở `ly/index.html` qua một web server tĩnh. Kiểm tra: `cd ly && node --test test/*.test.js`.
