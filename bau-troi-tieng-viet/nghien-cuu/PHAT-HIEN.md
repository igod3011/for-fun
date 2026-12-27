# Những điều bản đồ cho thấy

Mọi con số dưới đây do `phan_tich.py` tính ra và nằm trong `data/phathien.js` (tên khối ghi trong ngoặc). "Chưa ra đời" chỉ có nghĩa là **không có trong danh sách nào chúng tôi dùng**, không phải là chưa ai từng nói.

## Mười hai phát hiện

**1. Gần một nửa tiếng Việt vẫn còn bỏ trống.** Luật ghép âm cho phép 15.168 tiếng. 5.605 tiếng đang dùng, 2.718 tiếng hiếm, 6.845 tiếng (45%) chưa thấy ở đâu.
Kiểm tra lại: bỏ ba danh sách nhiều lỗi gõ thì 51%; chỉ tin từ điển và Kiều thì 54%. Con số tùy vào luật và danh sách, nên hãy nói "khoảng một nửa". (`chuaRaDoi`)

**2. 128 tiếng là đủ nửa lời ăn tiếng nói.** Trong kho báo chí và phụ đề phim, 128 tiếng hay gặp nhất chiếm một nửa số lượt; 922 tiếng chiếm 90%.
Kiểm tra lại bằng wordfreq: 160 và 985. Chuyện ít từ gánh phần lớn lời nói là quy luật quen thuộc ở mọi ngôn ngữ; phần của chúng tôi chỉ là phép đếm. (`phuSong`)

**3. "Tên" không có anh em.** Tền, tển, tễn, tến, tện đều không có trong danh sách nào. Trong 75 tiếng cô đơn kiểu này, "tên" được dùng nhiều nhất, rồi đến gửi, rượu, siêu, mềm. Ngược lại, 102 nhà có đủ sáu thanh, như ba bà bả bã bá bạ.
Kiểm tra lại: tám danh sách và Kiều đều không có năm tiếng kia. (`coDon`, `giaDinh`)

**4. "Khuya" thức một mình.** Trong các tiếng đang dùng, chỉ mình "khuya" mang vần uya. Từ điển còn vài tiếng hiếm: luya, tuya, xuya, đuya. "Khuỷu" cũng một mình với vần uyu, bên cạnh khuỵu, nguỷu, quýu hiếm gặp. (`vanItTu`)

**5. Dấu ngã là dấu vắng nhất.** Trong những nhà chỉ thiếu một thanh để đủ sáu, gần một nửa thiếu đúng dấu ngã (102 trên 206). 70% số ô dấu ngã còn trống, so với 27% ở thanh ngang.
Kiểm tra lại theo lượt dùng: dấu ngã chiếm 5,1%, thấp nhất trong sáu thanh. (`giaDinh`, `chuaRaDoi`, `lucBat`)

**6. Chữ r không chịu tròn môi.** Ta có hoa, loan, khoe, tuy, nhưng không có tiếng đang dùng nào kiểu roa, roan, ruy. Nếu các âm ghép tự do thì phải có chừng 27; trong 5.000 lần mô phỏng, lần ít nhất vẫn ra 10. Chữ n cũng gần như vậy, chỉ có "noãn".
Kiểm tra lại bằng tỉ lệ thô: các phụ âm khác (trừ c/q) lấp được 11,5% ô loại này, r lấp 0%. Roa (cu-roa) và ruy (ruy băng) có trong danh sách nhưng là từ mượn, ít gặp. (`khoangTrong.r_oa`, `roa`)

**7. Môi không thích khép hai lần.** Tiếng mở đầu bằng b, m, ph, v mà khép bằng m, p chỉ có 90, trong khi mô hình chờ 139 (mô phỏng thấp nhất 111). Rõ nhất là v: 10 so với 30.
Kiểm tra lại bằng tỉ lệ thô: 22% so với 34% ở các phụ âm khác. Hiện tượng hai âm giống nhau tránh nhau đã được biết ở nhiều ngôn ngữ. (`khoangTrong.moi_moi`)

**8. Kh gần như chỉ đi với giọng cao.** Không kể vần tắc, 88% tiếng bắt đầu bằng kh mang thanh ngang, hỏi hoặc sắc. Dấu ngã chỉ có hai tiếng: khẽ và khiễng.
Kiểm tra lại theo lượt dùng: 99,8%. Đây là dấu vết đã được biết của thời thanh điệu mới hình thành (Haudricourt, 1954); chúng tôi chỉ đếm lại. (`phuAmVaThanh`)

**9. Từ láy đi cùng một bậc giọng.** Hai tiếng cùng phụ âm đầu, khác vần thì 77% cùng bậc (ngang, hỏi, sắc hoặc huyền, ngã, nặng). Cặp khác phụ âm đầu chỉ 54%; xáo trộn 5.000 lần, cao nhất cũng 54%.
Kiểm tra lại với Viet22K: 79%. Quy tắc này sách ngữ pháp đã nói. Nhóm "cùng phụ âm đầu" lẫn một số từ ghép, như cấp cứu. (`lay`)

**10. Vần âp mở đầu những thứ chập chờn.** Bập bùng, lấp lánh, nhấp nhô, gập ghềnh, phập phồng. Vần âp đứng đầu từ láy nhiều gấp 4 lần so với từ ghép thường. Trong 124 vần đem thử, đây là vần lệch rõ nhất, còn đứng vững sau khi hiệu chỉnh cho việc thử nhiều lần.
Kiểm tra lại với Viet22K: gấp 3,8 lần. Phép thử chỉ chứng minh vần âp hay mở đầu từ láy; nghĩa "chập chờn" là do người đọc nhận ra, giới nghiên cứu cũng đã nói tới. (`lay`)

**11. 1.627 câu tám, không một câu lạc thanh.** Ở mọi câu tám, chữ 2, 6, 8 đều bằng, chữ 4 đều trắc, và chữ 6 với chữ 8 luôn một ngang một huyền. Chỉ 29 câu phá luật, tất cả là câu sáu, và cả 29 đều ngắt đôi 3/3: "Mai cốt cách, tuyết tinh thần", "Khi tựa gối khi cúi đầu".
Kiểm tra lại: ở những chữ được tự do, Kiều dùng 51,7% thanh trắc, sát với tiếng Việt ngày nay (53,0%; wordfreq 55,2%). Luật thơ thì cổ điển; phép đếm là của chúng tôi, trên văn bản này. Nhịp 3/3 do chúng tôi đọc từng câu, không phải máy nhận. (`lucBat`)

**12. Kiều không có chữ "nếu", cũng không có chữ "bị".** Cả "đúng" và "hiểu" cũng không. Truyện dùng 2.364 tiếng khác nhau trong 22.778 lượt; 182 tiếng chiếm nửa truyện. Một mẫu tiếng Việt ngày nay dài bằng thế chỉ có khoảng 2.120 đến 2.190 tiếng.
Kiểm tra lại trên hai bản gốc chưa sửa: cả bốn chữ đều 0 lần. Bản Kiều khác có thể khác. Danh sách tiếng vắng mặt do máy lập còn lẫn tiếng khác cách đọc: “toàn” vắng nhưng truyện có “tuyền” (vẹn tuyền, câu 599, 2545), nên trang đã bỏ. Mẫu ngày nay là bốc ngẫu nhiên từ bảng tần số, không phải một tác phẩm. (`kieuVon`)

## Hai câu thơ đáng dừng lại

- **Câu 2667, "Hết nạn ấy đến nạn kia"**: câu duy nhất trong 3.254 câu chỉ có một thanh bằng. Nó cũng phá luật ở chữ thứ 2. (`tracNhat`)
- **Câu 2522, "Ai lay chẳng chuyển ai rung chẳng dời"**, tả Từ Hải chết đứng: giai điệu ít lên xuống nhất trong 1.627 câu tám. Với một thang cao độ khác nó đứng thứ 32, vẫn trong 2% phẳng nhất. Có thể chỉ là tình cờ; chúng tôi không biết Nguyễn Du có chủ ý hay không. (`duNao`)

## Điều đã tìm mà không thấy

- **Thơ không gắt lên theo cốt truyện.** Tỉ lệ thanh trắc ở các chữ tự do có lên xuống, nhưng xáo trộn thứ tự câu cũng cho biên độ như thế trong 25% số lần. Hai câu liền nhau gần như không liên quan (hệ số 0,014). (`cotTruyen`)
- "Câu du dương nhất" không có đáp án chắc: đổi thang cao độ là đổi câu đứng đầu. Đừng nêu như một kết quả.

## Số phụ, dùng được

- Nếu đọc tr như ch, s như x, r và gi như d, ưu như iu, ươu như iêu, 5.632 tiếng còn 5.133 âm khác nhau. (`haNoi`)
- 3.253 cặp vần trong Kiều đều là vần bằng; 1.940 cặp (60%) khớp hẳn, còn lại là vần thông. (`gieoVan`)
- 5 câu sáu có đủ sáu thanh, ví dụ câu 1193 "Tẻ vui cũng một kiếp người". (`sauThanh`)
- Tiếng chưa có nhưng nghe như đã có, theo mô hình: bâm, cại, đấp, cợ, cừng, hần. Mô hình phân biệt đúng 85% cặp có/chưa có. (`moHinh.dangLeDaCo`)

## Sửa sau khi soát lại

- “Nhừa” (giọng nhừa nhựa) là tiếng thật mà danh sách bỏ sót, nên “nhựa” không được kể là tiếng một mình.
- Tiếng mời người đọc đặt nghĩa không lấy từ `moHinh.dangLeDaCo` nữa: danh sách ấy lẫn nhiều từ địa phương (lước, cại, tẹ, đải). Trang dùng danh sách chọn tay trong `page.js`.
- Thứ hạng của họ như “nguyễn” không đáng tin, vì kho chữ gộp tên riêng.

## Cách làm

- **Luật ghép âm**: `luat.py`, mỗi luật kèm lý do. Một ngôi sao là một âm: lý/lí, quít/quýt là một; tr/ch, s/x, r/d/gi tách riêng theo chính tả. "Quốc" tách khỏi "cuốc" cũng theo chính tả.
- **Vần nào được tính**: vần có ít nhất một tiếng trong từ điển soạn tay (154 vần). Vần chỉ có từ mượn hoặc biến thể (oong, ooc, uyn, uâc, uơi, ưn, ưm), phụ âm p và các tiếng như boa, voan chỉ giữ những tiếng có trong từ điển, không nhân ra. Chúng tạo 46 ngôi sao ngoài 15.168.
- **Các danh sách không độc lập**: bảng 6.674 âm tiết, hunspell và Viet22K gần như nằm trọn trong Viet74K, coi như một gốc. Bảng 7.184 xếp theo tần số, có vẻ gom từ văn bản và lẫn lỗi gõ (cõ, giửa). Bảng 7.884 trộn từ mượn (cácbon, cacxtơ) và mẩu gõ. Tiếng chỉ có ở hai bảng này được xếp là "hiếm", không phải "đang dùng".
- **Đang dùng** = có trong từ điển soạn tay và gặp trong kho văn bản, hoặc có trong Kiều.
- **Kiều**: hai bản số hóa, nhiều khả năng chung gốc vì cùng dính liền câu 129 và 130, nên đối chiếu chéo không mạnh. Một bản thiếu 93 câu (308 đến 400), đoạn này chỉ dựa vào bản kia và luật vần. Một khổ bốn câu in lặp đã bỏ. Hai bản khác nhau 7 câu; các lựa chọn và lỗi in đã sửa nằm trong `kieu_sua.py`. Lỗi in tạo ra một tiếng có thật có thể vẫn còn.
- **Mô hình so sánh**: xác suất một tiếng "sống" tính riêng từ phụ âm, vần và thanh (hồi quy logistic). Chỗ nào thực tế lệch xa mô hình thì mới là khoảng trống đáng nói.

## Chạy lại

Cần Python có `numpy` và `wordfreq`, hunspell-vi ở `/usr/share/hunspell`, và biến `TROI_TAI` trỏ tới thư mục nguồn.

    python tao_am.py && python tao_kieu.py && python phan_tich.py

Nguồn: danh sách từ của Hồ Ngọc Đức (qua duyet/vietnamese-wordlist, GPL), vietnameselanguage/syllable, tabidots/vn-freqs (Leipzig Corpora và OpenSubtitles 2016), wordfreq, hunspell-vi, hai bản Kiều từ 1ec5/hunspell-vi và duyet/truyenkieu-word2vec.
