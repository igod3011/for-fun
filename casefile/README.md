# Đêm cuối của ngọn đèn

Trò chơi trinh thám tiếng Việt cho một người, chơi trong trình duyệt trên điện thoại và máy tính. Bốn chương, khoảng 90 đến 120 phút cho lần đầu. Tệp này không tiết lộ gì về vụ án.

## Chơi

Mở `index.html` bằng Chrome, Edge, Firefox hoặc Safari. Không cần cài gì, không cần mạng.

Trò chơi tự lưu sau mỗi thao tác, trong chính trình duyệt đang dùng. Đổi trình duyệt, đổi máy hoặc xóa dữ liệu duyệt web thì ván chơi không theo sang. Nếu trình duyệt chặn lưu, trò chơi vẫn chạy và sẽ báo cho bạn.

Trên máy tính, phím 1 đến 5 mở năm mục chính, Tab và Enter bấm các nút, Esc đóng cửa sổ.

## Đừng mở

Thư mục `ho-so-kin/` chứa toàn bộ lời giải. Trò chơi không cần nó để chạy.

## Đưa lên mạng

Đây là trang tĩnh. Chỉ cần tải lên năm thứ: `index.html`, `css/`, `js/`, `fonts/`, `images/`. Bỏ `ho-so-kin/` ra để người chơi khác không tình cờ thấy lời giải.

- **Netlify Drop**: chép năm thứ trên vào một thư mục rồi kéo thả thư mục đó vào app.netlify.com/drop.
- **Cloudflare Pages, Vercel, GitHub Pages**: chọn loại trang tĩnh, không có lệnh build, thư mục gốc là thư mục chứa `index.html`.
- **Máy chủ riêng**: chép vào thư mục web của Nginx hoặc Apache.

## Thay tranh

1. Tạo tranh theo `HUONG-DAN-ANH.md`.
2. Bỏ tệp vào `images/`, đặt tên theo mã tranh, ví dụ `canh-05.jpg`.
3. Thêm tên tệp vào danh sách trong `images/danh-sach.js`:

```js
window.ANH_THAY = [
  "canh-05.jpg",
  "nguoi-01.png",
];
```

Thay bao nhiêu tranh cũng được. Tệp thiếu hoặc sai tên thì trò chơi dùng lại tranh vẽ sẵn.

## Dành cho người sửa trò chơi (có lời giải)

Cần Node. Bài chơi tự động cần thêm Playwright.

```
node ho-so-kin/build.js    đóng gói nội dung vào js/data.js
node ho-so-kin/check.js    kiểm logic trên dữ liệu đã đóng gói
node ho-so-kin/play.js     tự chơi hết ván ở ba cỡ màn hình
node ho-so-kin/edge.js     thử bàn phím, chặn lưu, thiếu ảnh, tương phản
```

Phông chữ Alegreya, Alegreya Sans và Patrick Hand dùng theo giấy phép OFL, kèm trong `fonts/`.
