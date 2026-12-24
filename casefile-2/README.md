# Đêm thứ ba của lò

Trò chơi trinh thám tiếng Việt cho một người, chơi bằng trình duyệt trên điện thoại hoặc máy tính. Bốn chương,
khoảng 70 đến 110 phút cho lần chơi đầu. Tệp này không tiết lộ gì về vụ án.

Một lò gốm bên sông, mẻ lửa đốt ba ngày ba đêm. Sáng ngày thứ ba, người thợ cả nằm chết ngoài sân phơi. Bạn là
cán bộ huyện xuống nhận vụ việc. Bạn đi coi hiện trường, hỏi từng người, đối chiếu lời khai với vật chứng, rồi
tự mình kết luận. Không có câu nào trong trò chơi tự nói cho bạn biết ai là thủ phạm.

## Chơi

Mở `index.html` bằng Chrome, Edge, Firefox hoặc Safari. Không cần cài gì, không cần mạng.

Trò chơi tự lưu sau mỗi thao tác, ngay trong trình duyệt đang dùng. Đổi trình duyệt, đổi máy hoặc xóa dữ liệu
duyệt web thì ván chơi không theo sang. Nếu trình duyệt chặn lưu trữ, trò chơi vẫn chạy và sẽ báo cho bạn ngay
ở màn hình đầu.

Trên máy tính, phím 1 đến 5 mở năm mục chính, Tab và Enter bấm các nút, Esc đóng cửa sổ đang mở.

Kẹt ở đâu thì vào mục **Chú Mẫn**. Chú gợi ý ba mức cho đúng việc bạn đang mắc: chỉ hướng, nói rõ hơn, nói
thẳng. Mỗi mức là một lần bấm, không bấm thì không hiện.

## Đừng mở

Thư mục `ho-so/` chứa toàn bộ lời giải, kể cả hồ sơ thiết kế. Trò chơi không cần nó để chạy. Có chơi xong rồi
hãy mở.

## Đưa lên mạng

Đây là trang tĩnh. Chỉ cần tải lên năm thứ: `index.html`, `css/`, `js/`, `fonts/`, `images/`. Bỏ `ho-so/` lại,
đừng tải lên, để người chơi khác không tình cờ thấy lời giải.

- **Netlify Drop**: chép năm thứ trên vào một thư mục rỗng rồi kéo thả thư mục đó vào app.netlify.com/drop.
- **Cloudflare Pages, Vercel, GitHub Pages**: chọn loại trang tĩnh, không có lệnh build, thư mục gốc là thư mục
  chứa `index.html`.
- **Máy chủ riêng**: chép vào thư mục web của Nginx hoặc Apache.

## Thay tranh

Toàn bộ tranh trong trò chơi do mã tự vẽ, nên mở ra là có tranh ngay. Muốn thay bằng ảnh của bạn:

1. Tạo ảnh theo `HUONG-DAN-ANH.md` (tệp đó có sẵn lời nhắc cho Gemini và không tiết lộ vụ án).
2. Bỏ tệp vào `images/`, đặt tên theo đúng mã tranh, ví dụ `canh-05.jpg`.
3. Thêm tên tệp vào danh sách trong `images/danh-sach.js`:

```js
window.ANH_THAY = [
  "canh-05.jpg",
  "nguoi-01-1.png",
];
```

Thay bao nhiêu tranh cũng được. Tệp thiếu hoặc sai tên thì trò chơi tự dùng lại tranh vẽ sẵn.

## Dành cho người sửa trò chơi (có lời giải)

Cần Node. Hai bài chơi tự động cần thêm Playwright.

```
node ho-so/build.js    đóng gói nội dung vào js/data.js
node ho-so/check.js    kiểm logic, dòng thời gian, mạch động cơ và cú pháp tranh
node ho-so/play.js     tự chơi hết một ván, kể cả các nhánh sai
node ho-so/edge.js     thử bàn phím, chặn lưu, bản lưu hỏng, thiếu ảnh, giảm chuyển động
node ho-so/shots.js    xuất từng bức tranh ra PNG để xem
```

Phông chữ Bitter, Be Vietnam Pro và Shantell Sans dùng theo giấy phép OFL, kèm trong `fonts/`.

Vụ án, con người, cái làng và cái lò trong trò chơi này đều do người viết nghĩ ra. Không dựa trên vụ án có
thật nào, cũng không lấy gì từ tác phẩm của người khác.
