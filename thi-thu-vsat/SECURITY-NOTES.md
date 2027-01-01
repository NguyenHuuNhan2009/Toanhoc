# Gia cố bảo mật · bản 232

Các thay đổi được thực hiện trên mã nguồn và gói phát hành cục bộ. Cần đưa bản mới lên nơi lưu web và thay bộ quản trị đang dùng để áp dụng đầy đủ.

## Các lớp bảo vệ đã bổ sung

- **Phiên quản trị:** trang HTTPS công khai không nhận tệp khóa quản trị; chỉ gói quản trị riêng chạy trên máy hỗ trợ luồng chọn khóa. Phiên tự đăng xuất sau 30 phút không thao tác hoặc tối đa 8 giờ. Chỉ sự kiện thao tác thật trong thẻ đang hiện mới gia hạn thời gian chờ. Kiểm tra lại sau khi máy ngủ/thẻ trở lại; điều chỉnh đồng hồ lùi không kéo dài phiên. Module hết phiên phải tải thành công trước khi đăng nhập.
- **Nhập đề:** kiểm tra kích thước trước khi đọc toàn bộ tệp; DOCX/TXT/JSON tối đa 20 MiB, PDF tối đa 100 MiB và 2.000 trang. Giới hạn 500 câu, 100 ý/câu, bảng 200 hàng × 50 cột, 100.000 ký tự/trường và khoảng 2 triệu ký tự nội dung/đề. Giới hạn ảnh và dữ liệu Word giải nén để giảm nguy cơ cạn bộ nhớ.
- **Phản hồi mạng:** đọc JSON theo luồng và dừng khi vượt hạn mức; điểm tối đa 8 MiB/phản hồi, danh sách video 4 MiB/2.000 mục, phản hồi đăng video 64 KiB, kiểm tra kết nối 4 KiB. Giới hạn 100 trang điểm/lần đọc; bản gửi điểm chờ cũng được kiểm tra kích thước trước khi khôi phục.
- **Xử lý video trên máy:** chỉ cho FFmpeg đọc container MP4/WebM qua giao thức file và tắt external data references của MOV. Lỗi ổ đĩa/tệp tải lên trả về nhóm lỗi cố định, giữ đường dẫn máy ngoài phản hồi và tránh làm dừng tiện ích.
- **Trình duyệt:** CSP chặn trình xử lý script trong thuộc tính HTML, khung nhúng và manifest. Bản HTML một tệp tiếp tục dùng hash của nội dung script cuối cùng. Service worker kiểm tra cập nhật qua mạng và dùng giới hạn dữ liệu tương ứng.
- **Tệp riêng:** `.gitignore` bổ sung mẫu tên khóa quản trị, khóa riêng, bản sao lưu mã hóa và tệp môi trường. Tiện ích CMD, máy chủ quản trị và mã đóng gói được chuyển sang `private-admin` bên ngoài kho `Toanhoc`; các gói quản trị và bản HTML quản trị dự phòng chỉ được ghi vào `deliverables` riêng. Bản public không phân phối các gói này. Bộ đóng gói vẫn chỉ lấy các tệp đã chỉ định.

## Phạm vi

Đây vẫn là ứng dụng tự luyện có quyền truy cập được thực thi trong trình duyệt. Người đã nhận nội dung có thể lưu hoặc chia sẻ nội dung đó. Muốn kiểm soát truy cập tài liệu và thời hạn bằng máy chủ, cần có API xác thực và nơi lưu tài liệu riêng.

Mã máy chủ dịch vụ điểm không có trong thư mục làm việc nên chưa được kiểm toán trong lần này. Bản vá không xoay khóa, thay mã học sinh hoặc cập nhật mã đã xuất bản trên GitHub. Việc tách tiện ích quản trị không thu hồi các bản đã tải, không xóa chúng khỏi lịch sử Git và không vô hiệu hóa khóa đã bị lộ. Các bản cũ và bản sao lưu giữ nguyên hành vi cũ. Mã HTML/JavaScript được trình duyệt tải về vẫn có thể xem và lưu lại.

Kiểm thử được lưu trong `tests/`; từ thư mục web chạy `node --test "tests/*.cjs"`. Các kiểm thử tiện ích cần thư mục `private-admin` riêng ở cạnh kho `Toanhoc`. Sau đó chạy `node build.cjs`, `node ../../private-admin/build-admin.cjs` và `node ../../private-admin/build-public.cjs` để tạo lại HTML, gói quản trị riêng và bản web public. Bản quản trị dự phòng ở `deliverables/ThiThu-QuanTri-du-phong.html`; không đưa tệp này lên web. Kết quả kiểm chứng của đợt gia cố trước ở `deliverables/security-verification.json` trong thư mục làm việc ngoài kho web.
