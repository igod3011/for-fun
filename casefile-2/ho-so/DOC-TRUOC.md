# Đọc trước

Thư mục `ho-so/` chứa **toàn bộ lời giải** của vụ án: bản thiết kế, mã nguồn nội dung, kịch bản kiểm tra.

Nếu bạn định chơi, đừng mở bất kỳ tệp nào trong đây. Trò chơi chạy được mà không cần thư mục này.

Người sửa trò chơi cần Node (và Playwright nếu muốn chạy bài chơi tự động):

```
node ho-so/build.js    đóng gói nội dung vào js/data.js
node ho-so/check.js    liệt kê mọi giả thuyết từ dữ liệu đã đóng gói, chứng minh chỉ còn một lời giải
node ho-so/play.js     tự chơi hết ván ở ba cỡ màn hình, chụp ảnh màn hình
node ho-so/edge.js     thử bàn phím, chặn lưu, thiếu ảnh, tương phản màu
```
