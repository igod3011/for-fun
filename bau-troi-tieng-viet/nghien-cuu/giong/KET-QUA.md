# Giọng nói: đo được gì, còn dở ở đâu

`voice.js` tự tạo âm thanh bằng công thức: một nguồn rung như dây thanh (mô hình LF), chạy qua các cộng hưởng của vòm họng (tổng hợp formant kiểu Klatt), thêm tiếng xì cho phụ âm xát. Không dùng bản ghi âm nào. Người làm không nghe được, nên mọi kết luận dưới đây dựa vào phép đo; chưa có người Việt nào nghe thử và chấm.

## Máy nhận dạng tiếng nói nghe ra bao nhiêu

Trọng tài là Whisper small (chạy ngoại tuyến), tự chép lại lời. Tỉ lệ sai càng thấp càng tốt. Cột espeak là giọng tiếng Việt của espeak-ng, chỉ để so sánh.

| Bộ câu | Giọng này: sai ký tự / sai tiếng | espeak-ng |
|---|---|---|
| 20 câu thường ngày, viết sau khi chỉnh xong | 12% / 25% | 45% / 75% |
| 20 câu Kiều (đọc) | 24% / 50% | 70% / 105% |

- Bộ câu dùng để chỉnh và để chọn thông số (cau1 đến cau6) không tính vào bảng.
- Mỗi bộ chỉ có 20 câu, nên con số có thể xê dịch vài điểm. Whisper cũng đoán theo ngữ cảnh, và ta chỉnh thông số theo chính Whisper, nên tai người có thể cho kết quả khác.
- Một vòng chỉnh từng làm điểm trên câu đã chỉnh tăng mạnh, nhưng câu lạ có bộ lại kém đi. Vòng đó đã bị tỉa: chỉ giữ thông số nào giúp cả câu lạ.

## Từng âm riêng lẻ: khó hơn nhiều

Cho máy chọn trong nhóm các tiếng gần giống nhau ("từ này là ma / mà / mả..."), đã trừ thiên vị của máy:

- Tất cả: đúng 122/205 (60%), espeak-ng 110/205 (54%).
- Sáu thanh: đúng 13/36. Đoán bừa là 6/36. Trong lần thử 60 tiếng, giọng này đúng 24, espeak-ng đúng 15. Trọng tài này yếu về thanh điệu khi tiếng đứng một mình, nên thanh được kiểm bằng cao độ ở mục dưới.
- Hay lẫn: ơ với ô, ư với u, a với ă trước n; kh với x và ph; th với t; ng với m trước ô; b với v; cuối -ng với -n.

## Thanh điệu, đo lại bằng Praat

Đơn vị nửa cung so với giọng gốc 172 Hz, tại 5 / 25 / 50 / 75 / 95% của vần (trung vị 6 vần):

| Thanh | Cao độ | Dài | Chất giọng |
|---|---|---|---|
| ngang | +0,8 +0,4 +0,2 −0,4 −0,6 | 320 ms | đều |
| huyền | −3,5 −4,8 −5,8 −6,8 −7,1 | 326 ms | hơi thở nhẹ |
| hỏi | −2,2 −4,9 −8,3 −9,7 −5,9 | 339 ms | hơi khàn ở đáy |
| ngã | −0,1 −1,6 (gãy) +4,3 +6,5 | 333 ms | trung bình 1 chỗ ngắt giọng |
| sắc | −0,3 −0,8 +0,9 +4,0 +6,2 | 307 ms | căng dần |
| nặng | −2,1 −3,2 −4,7 rồi khàn, tắt | 211 ms | nghẹt ở cuối |

Hình dáng này theo mô tả chung về giọng Bắc. Mạng ở đây không mở được các bài báo có bảng số, nên **chưa đối chiếu được với số liệu công bố**; đích cao độ và formant lấy từ hiểu biết chung, rồi chỉnh theo trọng tài.

## Nguyên âm và độ sạch

- F1, F2, F3 đo được lệch đích trung vị 3,5%, 1,4%, 1,9% (9 nguyên âm đơn).
- Dựng thử toàn bộ 15.214 âm tiết và 3.254 câu Kiều, cả đọc lẫn hát: 22.632 lần, không lần nào hỏng số, câm, vỡ tiếng hay lụp bụp ở đầu và cuối. Đỉnh cao nhất 0,87.
- Độ to giữa 222 âm tiết: lệch chuẩn 0,7 dB.
- Tốc độ: khoảng 1 ms mỗi âm tiết; nửa câu hay một câu Kiều 3 đến 5 ms, câu đầu tiên lâu hơn.

## Còn giống máy ở đâu

- Nhịp câu theo công thức, chưa có trọng âm theo nghĩa. Nhấn nhá giống nhau ở mọi câu.
- Tiếng đứng riêng có thể nghe nhầm giữa các cặp nêu trên.
- Hơi thở, chuyển giọng và phụ âm bật còn đơn giản.
- Hát: mỗi thanh chọn một nốt trong thang năm âm theo luật tự đặt. Đây không phải làn điệu ngâm Kiều có thật.

## Chạy lại

    node kiem-tra.js                       # dựng mọi âm tiết và mọi câu Kiều
    python do.py THU_MUC_TAM               # cao độ, formant, độ to (cần praat-parselmouth, scipy)
    node ket.js r7 < cau/cau7.txt          # câu -> wav (thêm --hat để hát)
    WHISPER_CT2=... NF=3000 python cham.py r7 cau/cau7.txt -v

`cham.py`, `chon.py`, `bien.py`, `chinh.py` cần faster-whisper và mô hình Whisper small dạng CTranslate2 (gói npm `@skillninja/shortmovie-telop-model-p0` đến `p3`, ghép bốn phần). Mô hình không nằm trong trang. `do-loa.html` mở trong trình duyệt để đo mức âm sau vang và nén.
