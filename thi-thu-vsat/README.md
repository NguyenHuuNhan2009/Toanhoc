# ThiThử

[Mở phòng thi V-SAT Toán](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/) · [Xem các dự án khác](https://nguyenhuunhan2009.github.io/Toanhoc/#projects)

Bản GitHub Pages nhúng phông chữ trực tiếp trong CSS. Để sử dụng ngoại tuyến, tải thư mục này về máy và giữ nguyên cấu trúc tệp.

## Mở trang thi

Mở `index.html` bằng Chrome hoặc Edge. Nếu nhận được gói ZIP, hãy giải nén trước và giữ các thư mục con ở cạnh tệp này. Trang dùng phông chữ, công thức toán và bộ đọc tài liệu có sẵn trong thư mục `assets`. Bạn không cần cài Node.js.

Phiên bản một tệp `ThiThu.html` có thể mở độc lập. Hãy dùng cùng một phiên bản, cùng trình duyệt và cùng vị trí tệp để dễ tìm lại đề và bài đã lưu. Trình duyệt có thể tách dữ liệu giữa những địa chỉ hoặc tệp HTML khác nhau.

## Đề luyện V-SAT môn Toán số 07

Vào **Kho đề thi** và mở **Đề số 07**, hoặc [mở thẳng đề 07 trên web](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=07). Trang mở đề mà chưa bắt đầu tính giờ. Đề số 1 và đề số 07 có tiến độ riêng.

Nguồn đề là **PEDA EDU**. Bản tương tác có 25 câu trong 90 phút, gồm 9 câu Đúng/Sai, 6 câu trắc nghiệm, 5 câu ghép cột và 5 câu trả lời ngắn. Phần IV được đánh số tiếp từ 21 đến 25. Đề gốc không kèm đáp án. ThiThử tự biên soạn đáp án và lời giải tham khảo, chấm theo thang điểm luyện tập. Câu 17 có 3 ý, mỗi ý đúng được 2 điểm.

Chọn **Xem hiệu đính** dưới tên đề để xem những chỗ đã làm rõ ở câu 2, 11, 14, 16, 17, 19 và 25. Bảng số liệu và hình minh họa được dựng lại. Kho công khai không chứa bản PDF gốc.

## Làm bài

- Chọn **Bắt đầu làm bài** hoặc trả lời câu đầu tiên để tính giờ. Xem trước đề, chuyển câu và đánh dấu không làm đồng hồ chạy.
- Phần **Đúng / Sai** có hai ô chọn cho từng mệnh đề. Chọn lại để bỏ chọn. Phần **Trắc nghiệm** chọn một phương án A–D.
- Phần **Ghép cột** có danh sách chữ cái cho từng dòng ở cột I. Đối chiếu nội dung cột II rồi chọn chữ tương ứng. Với đề PDF hãy đối chiếu trực tiếp trong trang PDF.
- Phần **Trả lời ngắn** nhận số âm, số nguyên hoặc số thập phân. Hai cách ghi `2,5` và `2.50` được chấm như nhau.
- Chuyển câu bằng bảng số, phím mũi tên trái và phải, hoặc nút **Câu trước** và **Câu tiếp**. Mỗi thẻ dạng câu hỏi dẫn đến câu đầu của phần tương ứng.
- Câu **Chưa làm hết** tự hiện nền vàng cam và dấu chấm than khi bạn mới trả lời một số ý hoặc nhập số chưa hợp lệ. Các dòng còn thiếu cũng được tô màu. Điền đủ thì dấu này tự mất và ô số câu chuyển sang màu xanh. Câu chưa trả lời ý nào có nền trắng.
- Chọn **câu chưa làm hết** bên dưới bảng số để đến ý còn thiếu tiếp theo. Trên điện thoại, số trên nút mở bảng câu hỏi cho biết còn bao nhiêu câu làm dở. Nút **Đánh dấu** riêng của bạn tạo góc vàng trên ô số câu và được giữ đến khi bạn tự bỏ cờ.
- Bấm **Nộp bài** để xem danh sách câu còn thiếu ý. Chọn từng câu để quay lại làm tiếp hoặc xác nhận nộp. Bài đang làm được lưu tự động. Đồng hồ vẫn chạy khi đóng trang. Nếu thời gian đã hết, bài sẽ được nộp lúc mở lại.
- Vào **Lịch sử thi** để xem lại đáp án hoặc bắt đầu lượt mới. Tối đa 100 lượt gần nhất được giữ trên trình duyệt này.

## Thêm đề

### PDF, kể cả bản quét

Chọn **Tải đề lên**, chọn PDF, chỉnh tên và thời lượng. Tệp gốc sẽ hiện bên cạnh phiếu trả lời trên màn hình rộng và phía trên phiếu trả lời trên điện thoại. Trình xem có chuyển trang, phóng to và thu nhỏ. Dùng **Xem toàn bộ đề** để mở khung đọc lớn.

Nếu có đáp án, nhập một dòng cho mỗi câu theo tệp `mau/Dap-an-cho-PDF.txt`. Đánh số liên tiếp từ 1. Ví dụ dưới đây tạo phiếu có đủ bốn dạng câu hỏi.

```text
1. Đ S Đ S
2. B
3. A C B D
4. 2,5
```

Nếu chưa có đáp án, chọn **Làm bài trước, thêm đáp án sau**. Nhập số câu của từng phần, số ý mỗi câu và số phương án ghép cột cho phù hợp với đề. Chế độ này dành cho đề có thứ tự Đúng / Sai, Trắc nghiệm, Ghép cột, Trả lời ngắn. Để số câu bằng 0 nếu đề không có phần đó. Chọn **Thêm đáp án** ở màn hình kết quả hoặc trong **Kho đề thi** để chấm các lượt đã lưu. Ứng dụng không tự suy đoán đáp án từ bản quét.

### Word, TXT và JSON

- Với DOCX và TXT, sử dụng bố cục như tệp `mau/De-mau.txt`. Mỗi phần có tiêu đề dạng `Câu 1 [Đúng/Sai]`. Điền đáp án ở dòng `Đáp án:` cuối mỗi câu. Dòng lời giải có thể bỏ qua.
- Với Word, nội dung phải là văn bản, mỗi ý hoặc phương án trên một dòng. Công thức gõ dưới dạng LaTeX giữa hai dấu `$`. Nếu đề có ảnh, bảng hoặc phương trình Word, nên dùng bản PDF để giữ bố cục gốc.
- Tệp `mau/De-mau.json` minh họa cấu trúc dữ liệu bốn dạng câu hỏi. Trường `context` là đoạn ngữ liệu chung. Có thể thêm ảnh PNG, JPEG hoặc WebP dạng data URL base64 trong trường `image` của từng câu.

## Chấm điểm và lưu dữ liệu

Đề mẫu Toán có 25 câu tự soạn, thời gian 90 phút. Điểm luyện tập được chia đều trên thang 150. Câu nhiều ý được tính theo tỉ lệ ý đúng. Với đề mẫu, mỗi câu 6 điểm và mỗi ý trong câu 4 ý được 1,5 điểm. Đây là quy ước của bản luyện tập. Bạn có thể sửa hàm `score` trong `engine.js` nếu có thang điểm riêng.

Đề tải lên nằm trong IndexedDB. Tiến độ, tên hiển thị và lịch sử nằm trong bộ nhớ cục bộ của trình duyệt. Hãy giữ bản gốc của đề và đáp án. Xóa dữ liệu trang, dùng chế độ riêng tư hoặc chuyển thiết bị có thể làm mất quyền truy cập dữ liệu đã lưu. Không có đồng bộ, tài khoản trực tuyến hay máy chủ nhận tệp. Mã và đáp án có thể được xem trên thiết bị nên bản này phù hợp cho tự luyện.

## Cấu trúc mã nguồn

- `index.html` và `style.css` điều khiển bố cục, màu và kích thước màn hình.
- `app.js` xử lý phòng thi, tiến độ, nộp bài, lịch sử và nhập tệp.
- `engine.js` kiểm tra dữ liệu và chấm bài. `data.js` chứa đề tự soạn ban đầu.
- `de-07.js` chứa các câu hỏi, đáp án và lời giải tham khảo của đề 07. `figures.js` vẽ các hình minh họa. Trường `table` của một câu hỏi chứa các hàng dữ liệu với hàng tiêu đề ở đầu.
- `pdf-key.js` tạo phiếu trả lời. `pdf-view.js` và `pdf-view.css` hiển thị PDF.
- Thư mục `assets` chứa Be Vietnam Pro, biểu tượng Lucide, KaTeX, PDF.js, Mammoth, các tệp giấy phép và minh họa SVG.

### Đóng gói sau khi sửa mã nguồn

Nếu phát triển tiếp, mở dòng lệnh trong thư mục chứa `index.html`. Dùng Node.js để chạy các kiểm thử và tạo lại bản một tệp. Không cần cài gói bổ sung.

```text
node --test tests/test-engine.cjs tests/test-pdf.cjs tests/test-07.cjs
node build.cjs
```

Lệnh đóng gói ghi `ThiThu.html` ở thư mục cha và tạo lại các tệp mẫu trong `mau`. Nó chỉ đóng gói dữ liệu trong mã nguồn. Lịch sử, tên và tài liệu riêng đã tải lên trong trình duyệt không được đưa vào bản phát hành.

