# ThiThử

[Mở phòng thi V-SAT Toán](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/) · [Xem các dự án khác](https://nguyenhuunhan2009.github.io/Toanhoc/#projects)

Bản GitHub Pages nhúng phông chữ trực tiếp trong CSS. Khi tải bản này về máy, học sinh vẫn cần kết nối mạng để kiểm tra mã.

## Video bài giảng

### Tự đăng video và quản lý thư viện

Dùng **bộ quản trị được cung cấp riêng**, giải nén rồi mở **Mo-Quan-Tri.cmd**. Bộ này không được phân phối trên trang web công khai hoặc trong kho nguồn `Toanhoc`. Cửa sổ này chạy chung tiện ích cấp mã, xem điểm và đăng video. Giữ tệp khóa JSON riêng đang có và đăng nhập như trước; gói quản trị không chứa khóa. Nếu đang mở bộ cũ, hoàn tất các thay đổi chờ đồng bộ rồi đóng CMD cũ trước khi mở bộ mới. Máy cần Node.js 22+ và Git đã đăng nhập tài khoản có quyền ghi kho này. Giữ cửa sổ ứng dụng mở và cho phép trình duyệt kết nối với máy này khi được hỏi.

Vào **Video bài giảng → Tải video lên**. Chọn MP4 (H.264) hoặc WebM dài tối đa 24 giờ, nhập tiêu đề, chuyên mục và mô tả nếu cần, xem trước rồi bấm **Đăng lên web**. Ứng dụng không đặt trần dung lượng mỗi video; tệp được gửi từng phần nhỏ và video lớn được lưu thành nhiều phần, giữ nguyên từng byte của bản gốc. Tiện ích lưu các phần đã nhận trên máy. Nếu kết nối gián đoạn, giữ thẻ hiện tại, chọn lại cùng tệp và giữ nguyên thông tin rồi đăng lại để tiếp tục; có thể mở lại CMD nếu tiện ích đã đóng. Cần đủ dung lượng đĩa để giữ bản tải lên và xử lý video.

Ứng dụng ghi video và danh sách bài giảng trong cùng một lần cập nhật GitHub. Khi thấy **GitHub đã lưu**, hãy đợi GitHub Pages cập nhật để học sinh thấy bài mới. Không cần sửa mã nguồn hay nhập token vào trình duyệt. Video, tiêu đề, mô tả và chuyên mục được xuất bản công khai. Thư viện hỗ trợ tìm kiếm có dấu hoặc không dấu và lọc theo chuyên mục.

Lần đầu mở ứng dụng, bộ xử lý FFmpeg được tải từ gói imageio-ffmpeg 0.8.2 trên PyPI và kiểm tra SHA-256 trước khi giải nén. Khi phù hợp, ứng dụng tạo thêm các bản 360p, 480p, 720p có chiều cao nhỏ hơn video gốc; bản phụ vượt 95 MiB sẽ được bỏ qua. Việc tạo bản phụ không thay đổi bản gốc. Giữ cửa sổ ứng dụng và thẻ web mở trong lúc xử lý. Học sinh chọn **Chất lượng** để đổi độ phân giải mà giữ vị trí xem, dùng nút lùi/tiến 10 giây hoặc phím mũi tên để tua, chọn tốc độ 0,5×–2×, chế độ rạp, toàn màn hình hoặc cửa sổ nhỏ khi trình duyệt hỗ trợ. Vị trí xem và lựa chọn phát được lưu riêng theo tài khoản.

GitHub không cung cấp dung lượng video vô hạn. Theo [giới hạn GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), toàn bộ website đã xuất bản tối đa 1 GB và băng thông có ngưỡng mềm 100 GB mỗi tháng. [Git thông thường trên GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) chặn tệp lớn hơn 100 MiB. Việc chia phần chỉ giúp lưu tệp gốc qua Git; tổng dung lượng website vẫn tính cả mọi phần video và các bản độ phân giải phụ. Với thư viện nhiều video hoặc nhiều người xem, cần chuyển nơi lưu video sang dịch vụ phù hợp hơn.

Mã tiện ích quản trị được giữ trong thư mục **private-admin** bên ngoài kho web. Nếu chỉ cần đăng video, dùng gói đăng video được cung cấp riêng và mở **Mo-Dang-Video.cmd**. Danh sách bài mới ở **videos/catalog.json** và được tải khi mở mục bài giảng. Chỉ tài khoản quản trị có thể ký yêu cầu đăng video; máy chủ cục bộ kiểm tra chữ ký và nội dung từng phần trước khi gửi. **video-stream-sw.js** phục vụ các đoạn byte của video lớn để trình phát có thể tua mà không tải toàn bộ tệp vào bộ nhớ.

Mở **Video bài giảng** trên thanh điều hướng để xem bài **Hàm hợp tham số m**. Video dài 26 phút 06 giây, có các mốc chương để chuyển nhanh đến từng ví dụ. Trình phát có điều khiển âm lượng, tốc độ phát và toàn màn hình theo trình duyệt. Trang chỉ tải thông tin video khi mở bài giảng và dừng phát khi chuyển sang mục khác.

Liên kết bài giảng là `?video=ham-hop-tham-so-m`. Tệp MP4 được phục vụ từ `videos/ham-hop-tham-so-m.mp4` trên GitHub Pages. Bản HTML một tệp cũng phát từ địa chỉ đã xuất bản nên cần mạng khi xem video. Cổng đăng nhập của trang vẫn được giữ nguyên, còn tệp video trên GitHub Pages có thể truy cập công khai bằng đường dẫn trực tiếp.

## Đăng nhập

[Học sinh vào kho đề](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?kho=1). Quản trị viên mở bộ quản trị riêng trên máy bằng `Mo-Quan-Tri.cmd`.

- Học sinh nhập đúng tên lúc được cấp mã, bao gồm dấu tiếng Việt. Mã mới có 12 ký tự theo dạng `XXXX-XXXX-XXXX`. Có thể gõ chữ thường, bỏ dấu gạch ngang, dán mã hoặc chọn tệp `.txt`. Mã dài đã cấp vẫn được chấp nhận đến khi hết hạn, bị hủy hoặc được cấp lại.
- Học sinh cần kết nối mạng để đăng nhập và kiểm tra quyền làm bài. Chỉ chọn **Giữ đăng nhập trong thẻ này** trên máy riêng. Bấm ảnh đại diện rồi chọn **Đăng xuất** khi đã xong.
- Quản trị viên chỉ chọn tệp khóa JSON trong gói quản trị riêng trên máy: trang cục bộ do `Mo-Quan-Tri.cmd` mở hoặc bản HTML quản trị dự phòng. Trang HTTPS công khai không nhận tệp khóa quản trị. Khóa được xử lý trong trình duyệt trên máy. Giữ một bản sao an toàn, không tải khóa lên GitHub và không gửi cho học sinh.

Phiên quản trị tự đăng xuất sau 30 phút không thao tác hoặc tối đa 8 giờ kể từ khi đăng nhập. Chọn lại tệp khóa để tiếp tục. Việc tải video tự động không kéo dài phiên; nếu phiên kết thúc trong lúc tải, đăng nhập lại và chọn cùng tệp để tiếp tục.

### Cấp và hủy mã

1. Trên máy quản trị đã thiết lập, mở `Mo-Quan-Tri.cmd` trong `Downloads\ThiThu-QuanTri`. Bộ quản trị mới mở chung tiện ích cấp mã, xem điểm và đăng video; giữ cửa sổ CMD mở khi lưu thay đổi. Đăng nhập quản trị trên trang vừa mở. Cho phép trình duyệt kết nối với máy này nếu được hỏi. Nhìn dòng **Tự động đồng bộ** ở phần **Cấp mã**. Nếu chưa thấy, bấm **Kết nối máy này**.
2. Điền tên và thời hạn 1, 7, 30, 90, 180 hoặc 365 ngày. Mặc định là 30 ngày. Bấm **Tạo mã học sinh**. Khi trang xác nhận đã đồng bộ, sao chép mã hoặc tải tệp `.txt`. Chỉ gửi tên, mã và liên kết phòng thi cho đúng người.
3. Trong **Danh sách đã cấp**, tìm theo tên. Chọn **Hủy mã**, kiểm tra lại tên rồi xác nhận. Đợi trạng thái **Đã hủy**. Học sinh dùng trang mới sẽ bị từ chối khi đăng nhập và phiên đang mở sẽ bị khóa ở lần kiểm tra tiếp theo. Bài lưu trên thiết bị vẫn được giữ.
4. Chọn **Cấp lại** để đổi sang mã ngắn mới và vô hiệu hóa mã cũ. Cùng tài khoản, thiết bị và trình duyệt sẽ mở được bài đã lưu. Khi hai học sinh trùng tên, dùng **Tạo mã riêng** để tách lịch sử. Đoạn định danh sau dấu · chỉ để quản trị viên phân biệt, học sinh không nhập phần này.
5. Khi thấy **Đã gửi, đang xác nhận…**, giữ thẻ **Cấp mã** mở. GitHub đã nhận thay đổi. Trang sẽ tự đối chiếu với phiên bản đã ký mới nhất, kể cả khi đường dẫn thông thường còn trả về bản cũ. Bạn không cần gửi lại. **Kiểm tra ngay** chỉ đọc danh sách. Nếu tải lại thẻ, đăng nhập lại bằng cùng khóa để tiếp tục kiểm tra. Khi trình duyệt cho phép, thẻ lưu bản chờ đã mã hóa đến khi xác nhận xong hoặc bạn chọn **Dừng chờ**. Dừng chờ không hoàn tác thay đổi đã lưu trên GitHub.
6. Dùng **Làm mới** để xem thay đổi từ máy khác. Danh sách mới được mã hóa và đồng bộ trên nhánh `vsat-codes`. Mã dài cấp trước đợt cập nhật này chỉ xuất hiện trên trình duyệt đã tạo hoặc khi khôi phục bản sao lưu `.vsat` cũ. Dùng **Sao lưu** để tải bản danh sách mã hóa. Khi **Khôi phục**, trạng thái đã đồng bộ có ưu tiên cao nhất và mã đã hủy sẽ không được mở lại.

### Cấp mã cho một lớp

Chọn **Cấp mã theo danh sách**. Dán một cột tên từ Excel hoặc nhập mỗi học sinh một dòng, tối đa 60 tên mới mỗi lượt. Có thể ghi tên lớp để lọc và tìm sau này. Chọn thời hạn chung rồi kiểm tra số tên mới và các dòng bị bỏ qua. Tên trùng, tên đã có trong danh sách, tên quá dài và dòng có nhiều cột sẽ không được cấp mã. Với hai học sinh khác nhau trùng tên, cấp riêng từng người và chọn **Tạo mã riêng** khi được hỏi.

Bấm **Tạo mã** để lưu cả nhóm trong một lần đồng bộ. Nếu đóng hộp thoại khi đang chuẩn bị danh sách, trang sẽ dừng trước khi gửi bản cập nhật. Sau khi gửi, trang sẽ tự kiểm tra kết quả cho cả nhóm. Khi các mã đã sẵn sàng, chọn **Liên kết gửi kèm** rồi **Sao chép lời mời** cho từng học sinh. Trang chỉ sao chép, bạn tự gửi riêng cho đúng người. Lời mời có tên, mã, thời hạn và liên kết đến kho hoặc một đề cụ thể. Đường dẫn không chứa tên hay mã, và việc chọn đề chỉ thay đổi trang mở đầu.

Tìm học sinh bằng tên có dấu hoặc không dấu. Lọc theo lớp, trạng thái hoặc sắp xếp theo hạn dùng. **Sắp hết** là các mã còn hiệu lực tối đa 7 ngày, cũng được tính trong **Còn hạn**. Chọn **Xem mã** rồi **Thêm lớp** hoặc **Đổi lớp** để sửa nhóm của mã ngắn mà vẫn giữ hạn dùng, mã và bài trên máy học sinh. Để trống tên lớp nếu cần bỏ nhóm. Khóa quản trị cũ và tiện ích đồng bộ hiện có vẫn dùng được.

### Trường hợp chưa kết nối tiện ích

Khi thấy **Đang chờ tiện ích đồng bộ**, hãy mở `Mo-Quan-Tri.cmd` rồi quay về đúng thẻ đang chờ. Trang sẽ tự kết nối và gửi thay đổi chưa từng gửi nếu danh sách vẫn khớp. Có thể chọn **Bỏ bản chờ** để hủy trước khi gửi hoặc **Chuyển sang thủ công** để tự lưu. Nếu bạn tải lại thẻ trước khi gửi, trang sẽ yêu cầu xác nhận lại để tránh gửi ngoài ý muốn.

Khi có **Chờ đồng bộ**, thay đổi chưa được xác nhận. Chọn **Hoàn tất đồng bộ** và kết nối tiện ích, hoặc làm theo hướng dẫn **Đồng bộ thủ công trên GitHub**. Cần tài khoản có quyền ghi kho Toanhoc. Chỉ thay nội dung tệp `registry.txt` trên nhánh `vsat-codes` bằng bản đã mã hóa rồi chọn **Commit changes**. Tránh sửa thủ công cùng lúc từ hai máy. Quay lại thẻ **Cấp mã** để trang tự kiểm tra. Bạn cũng có thể chọn **Kiểm tra đồng bộ**. Chờ trang hiện mã hoặc trạng thái **Đã hủy**. Đóng cửa sổ tiện ích sau khi quản trị xong. Học sinh không cần cài tiện ích và máy quản trị không cần bật trong lúc học sinh thi.

### Phạm vi bảo vệ

Trang chạy trên GitHub Pages. Trình duyệt kiểm tra chữ ký của danh sách trước khi mở mã và bộ đề. Tên, mã ngắn và khóa giải mã đề không được gửi dưới dạng rõ trong yêu cầu tra cứu. Bản cập nhật lưu trên GitHub gồm dữ liệu đã mã hóa, định danh ẩn danh và thông tin phiên bản đã ký. Lịch sử Git vẫn giữ các bản cũ. Điểm và bài làm chỉ lưu trên trình duyệt của người học.

Trang kiểm tra lại mã sau khoảng 30 giây và khi quay lại thẻ. Thời gian thực tế còn phụ thuộc kết nối, cập nhật của GitHub và việc trình duyệt tạm ngưng thẻ nền. Nếu không thể xác minh trong hai phút, phòng thi tạm khóa đến khi có mạng. Đồng hồ thi vẫn chạy. Hãy tải lại các thẻ mở từ trước đợt cập nhật để dùng phiên bản mới.

Đây là trang tự luyện, quyền truy cập được kiểm tra trên thiết bị và thời hạn phụ thuộc đồng hồ máy. Việc hủy mã không thu hồi được nội dung đã sao chép, các bản HTML cũ hoặc đề từng công khai trong lịch sử Git. Học sinh có thể chia sẻ mã cho người khác. Trang không có máy chủ giám sát thi.

## Mở trang thi

Mở `index.html` bằng Chrome hoặc Edge. Nếu nhận được gói ZIP, hãy giải nén trước và giữ các thư mục con ở cạnh tệp này. Trang dùng phông chữ, công thức toán và bộ đọc tài liệu có sẵn trong thư mục `assets`. Bạn không cần cài Node.js.

Phiên bản một tệp `ThiThu.html` có thể mở độc lập. Hãy dùng cùng một phiên bản, cùng trình duyệt và cùng vị trí tệp để dễ tìm lại đề và bài đã lưu. Trình duyệt có thể tách dữ liệu giữa những địa chỉ hoặc tệp HTML khác nhau.

## Kho đề V-SAT Toán

[Mở Kho đề thi](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?kho=1) để chọn đề hoặc tiếp tục bài đang làm. Kho có 10 đề với tổng cộng 249 câu. Mỗi đề có 90 phút và tiến độ riêng. Mở đề hoặc xem trước không làm chạy đồng hồ.

| Đề | Nguồn | Đáp án |
| --- | --- | --- |
| [01 · Lê Hoàng](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=lh01) | LE HOANG EDUCATION · ThS. Phạm Hoàng Điệp | Đã đối chiếu với bảng cuối đề |
| [02 · Lê Hoàng](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=lh02) | LE HOANG EDUCATION · ThS. Phạm Hoàng Điệp | Đã đối chiếu với bảng cuối đề |
| [07](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=07) | PEDA EDU | Tham khảo |
| [11](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=11) | Đề tham khảo Toán VSAT – 1 | Tham khảo |
| [17 · Hàm số](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=17) | VSAT Số EZ · Chương Hàm số | Tham khảo |
| [18](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=18) | Kiểm tra – Đề 2 | Tham khảo |
| [19](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=19) | VSAT – Đề 03 | Tham khảo |
| [31](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=31) / [1 · SCA](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=sca1) | PEDA EDU và SCA EDU · Cùng một đề, 24 câu | Đã đối chiếu với lời giải |
| [32](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=32) | Trung tâm Thành Công · Đề tham khảo số 1 | Đã đối chiếu với bảng đáp án và đồ thị |
| [Đề mẫu](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=01) | ThiThử | Tự soạn |

Đề 1 của SCA EDU và Đề 31 của PEDA EDU trùng nội dung và đều thiếu câu 20. Hai liên kết dùng chung tiến độ, giữ nguyên số 1–19 và 21–25. Điểm được chia đều trên 24 câu. Đề 11 có 5 câu trắc nghiệm và 6 câu ghép cột. Đề 32 đánh số liên tục từ 1 đến 25.

Số đề theo tên tệp người dùng cung cấp. Đề 11, 18 và 19 dùng thời lượng luyện tập 90 phút do bản in không ghi thời gian. Mở **Xem hiệu đính** bên dưới tên đề để đọc những giả thiết đã làm rõ và phương án đã chỉnh. Với đề 01, 02, 31 và 32, đáp án không khớp dữ kiện đã được tính lại. Các đề còn lại có lời giải tham khảo do ThiThử biên soạn. Hình và bảng được dựng lại, không kèm PDF gốc.

## Đề luyện V-SAT môn Toán số 07

Vào **Kho đề thi** và mở **Đề số 07**, hoặc [mở thẳng đề 07 trên web](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?de=07). Trang mở đề mà chưa bắt đầu tính giờ. Mỗi đề có tiến độ riêng.

Nguồn đề là **PEDA EDU**. Bản tương tác có 25 câu trong 90 phút, gồm 9 câu Đúng/Sai, 6 câu trắc nghiệm, 5 câu ghép cột và 5 câu trả lời ngắn. Phần IV được đánh số tiếp từ 21 đến 25. Đề gốc không kèm đáp án. ThiThử tự biên soạn đáp án và lời giải tham khảo, chấm theo thang điểm luyện tập. Câu 17 có 3 ý, mỗi ý đúng được 2 điểm.

Chọn **Xem hiệu đính** dưới tên đề để xem những chỗ đã làm rõ ở câu 2, 11, 14, 16, 17, 19 và 25. Bảng số liệu và hình minh họa được dựng lại. Trang không chứa bản PDF gốc.

## Làm bài

- Chọn **Bắt đầu làm bài** hoặc trả lời câu đầu tiên để tính giờ. Xem trước đề, chuyển câu và đánh dấu không làm đồng hồ chạy.
- Phần **Đúng / Sai** có hai ô chọn cho từng mệnh đề. Chọn lại để bỏ chọn. Phần **Trắc nghiệm** chọn một phương án A–D.
- Phần **Ghép cột** có danh sách chữ cái cho từng dòng ở cột I. Đối chiếu nội dung cột II rồi chọn chữ tương ứng. Với đề PDF hãy đối chiếu trực tiếp trong trang PDF.
- Phần **Trả lời ngắn** nhận số âm, số nguyên, số thập phân và phân số. Các cách ghi `2,5`, `2.50` và `5/2` được chấm như nhau. Nếu đề yêu cầu phân số chính xác, đừng làm tròn sang số thập phân.
- Ở đề 17, câu 21 nhận phân thức một biến `x`, có thể nhập `^` cho lũy thừa, `*` cho phép nhân và `/` cho phép chia. Nhớ đặt tử và mẫu trong ngoặc. Câu 24 nhận bất phương trình hoặc khoảng nghiệm, chẳng hạn `x>3` và `(3;+∞)`. Có thể thay `∞` bằng `oo`.
- Chuyển câu bằng bảng số, phím mũi tên trái và phải, hoặc nút **Câu trước** và **Câu tiếp**. Mỗi thẻ dạng câu hỏi dẫn đến câu đầu của phần tương ứng.
- Câu **Chưa làm hết** tự hiện nền vàng cam và dấu chấm than khi bạn mới trả lời một số ý hoặc nhập số chưa hợp lệ. Các dòng còn thiếu cũng được tô màu. Điền đủ thì dấu này tự mất và ô số câu chuyển sang màu xanh. Câu chưa trả lời ý nào có nền trắng.
- Chọn **câu chưa làm hết** bên dưới bảng số để đến ý còn thiếu tiếp theo. Trên điện thoại, số trên nút mở bảng câu hỏi cho biết còn bao nhiêu câu làm dở. Nút **Đánh dấu** riêng của bạn tạo góc vàng trên ô số câu và được giữ đến khi bạn tự bỏ cờ.
- Bấm **Nộp bài** để xem danh sách câu còn thiếu ý. Chọn từng câu để quay lại làm tiếp hoặc xác nhận nộp. Bài đang làm được lưu tự động. Đồng hồ vẫn chạy khi đóng trang. Nếu thời gian đã hết, bài sẽ được nộp lúc mở lại.
- Vào **Lịch sử thi** để xem lại đáp án hoặc bắt đầu lượt mới. Tối đa 100 lượt gần nhất được giữ trên trình duyệt này.

## Tìm đề và luyện tập

Tìm theo số đề, tên hoặc nguồn, có thể gõ không dấu. Bấm biểu tượng dấu trang để thêm vào **Yêu thích**. Chọn **Đang làm** để quay lại bài thi, câu làm dở hoặc lượt luyện đã lưu.

Chọn **Luyện tập** để lọc theo dạng, số câu và thứ tự. Dùng **Kiểm tra** sau khi trả lời, hoặc **Xem lời giải** rồi **Làm lại câu**. Sau khi nộp bài thi, bạn có thể luyện riêng câu sai, bỏ trống hoặc đã đánh dấu. Lượt luyện không làm thay đổi điểm đã nộp. Mỗi đề giữ một lượt luyện dở. Khi bắt đầu lượt mới, lượt luyện cũ của đề đó sẽ được thay thế. Đề PDF cần có đáp án trước khi luyện tập.

Trong **Lịch sử thi**, lọc từng đề để so sánh các lần làm. Điểm trung bình và cao nhất chỉ tính bài đã chấm. Chọn cột điểm để xem chi tiết lượt thi.

## Sổ câu sai

Mở [Sổ câu sai](https://nguyenhuunhan2009.github.io/Toanhoc/thi-thu-vsat/?so=1) từ **Kho đề thi**, **Lịch sử thi** hoặc màn hình kết quả. Sổ tổng hợp câu chưa đúng hết, câu làm dở và câu bỏ trống từ lần nộp đã chấm gần nhất của từng đề còn trong kho. Bộ lọc **Đánh dấu** chỉ hiện các câu cần ôn có cờ trong lần thi đó.

- Lọc theo đề hoặc theo một trong bốn dạng câu. Bấm số câu để xem bài đã nộp và lời giải. Chọn **Luyện câu này** để trả lời lại.
- Bấm **Luyện** trên thẻ đề để ôn các câu đang hiển thị. Chọn **Lưu và về sổ** khi muốn tạm dừng. Sổ có một lượt ôn riêng cho mỗi đề, tách khỏi lượt luyện thông thường.
- Trả lời đúng toàn bộ câu và bấm **Kiểm tra** để chuyển câu sang **Đã sửa đúng**. Xem lời giải chưa được tính là đã sửa. Ôn lại không đổi điểm thi. Khi nộp bài mới, sổ cập nhật theo bài đó. Nếu đang có lượt thi tính giờ thì đồng hồ vẫn chạy.
- Sổ và tiến độ ôn lưu theo tài khoản trên trình duyệt làm bài. Không gửi câu trả lời hoặc điểm lên danh sách mã của lớp.

## Thêm đề

PDF tối đa 100 MiB và 2.000 trang; DOCX, TXT và JSON tối đa 20 MiB mỗi tệp. Một đề có tối đa 500 câu, mỗi câu tối đa 100 ý. Hãy chia nhỏ tài liệu lớn hơn. Bộ đọc Word kiểm tra cấu trúc ZIP và giới hạn dữ liệu giải nén trước khi trích nội dung.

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

Đề tải lên nằm trong IndexedDB. Tiến độ, tên hiển thị và lịch sử nằm trong bộ nhớ cục bộ của trình duyệt. Hãy giữ bản gốc của đề và đáp án. Xóa dữ liệu trang, dùng chế độ riêng tư hoặc chuyển thiết bị có thể làm mất quyền truy cập dữ liệu đã lưu. Mỗi tài khoản học sinh có vùng lưu bài riêng. Người có quyền truy cập dữ liệu trình duyệt trên thiết bị dùng chung có thể đọc bài đã lưu.

## Cấu trúc mã nguồn

- `index.html` và `style.css` điều khiển bố cục, màu và kích thước màn hình.
- `app.js` xử lý phòng thi, tiến độ, nộp bài và nhập tệp. `study.js`, `catalog.js`, `notebook.js`, `practice.js` và `study.css` phụ trách kho đề, luyện tập và lịch sử.
- `login.js`, `admin.js`, `classroom.js`, `access.js`, `registry.js` và `login.css` quản lý đăng nhập và cấp mã. Thư viện jose dùng chữ ký ES256 và mã hóa A256GCM.
- `engine.js` kiểm tra dữ liệu và chấm bài. `data.js` chứa khóa xác minh công khai và đề mẫu đã mã hóa.
- Các tệp `de-XX.js` và `figures.js` chứa dữ liệu đã mã hóa của các đề và hình minh họa. Trường `table` chứa các hàng dữ liệu với hàng tiêu đề ở đầu. Câu ngắn trong JSON có thể đặt `format` là `expression` cho phân thức một biến hoặc `interval` cho nửa khoảng vô hạn.
- `pdf-key.js` tạo phiếu trả lời. `pdf-view.js` và `pdf-view.css` hiển thị PDF.
- `lesson.js`, `lesson-library.js` và `lesson.css` hiển thị thư viện, trình phát và biểu mẫu đăng video. `video-stream-sw.js` phát bản gốc được lưu thành nhiều phần. Các máy chủ và tiện ích đóng gói trong `private-admin` được giữ bên ngoài kho web và chỉ dùng trên máy quản trị.
- Thư mục `assets` chứa Be Vietnam Pro, biểu tượng Lucide, KaTeX, PDF.js, Mammoth, các tệp giấy phép và minh họa SVG.

### Đóng gói sau khi sửa mã nguồn

Nếu phát triển tiếp, mở dòng lệnh trong thư mục chứa `index.html`. Các lệnh bên dưới cần thư mục `private-admin` riêng ở cạnh kho `Toanhoc`; thư mục này không đi kèm bản nguồn công khai. Dùng Node.js để chạy các kiểm thử và tạo lại bản một tệp. Không cần cài gói bổ sung.

```text
node --test "tests/*.cjs"
node build.cjs
node ../../private-admin/build-admin.cjs
node ../../private-admin/build-public.cjs
```

Dùng Node.js 24 để chạy kiểm thử. Các kiểm thử cấp mã tự tạo khóa tạm. Lệnh `build.cjs` ghi hai bản học sinh `ThiThu.html`, `De-luyen-VSAT-07.html` ở thư mục cha và tạo lại các tệp mẫu trong `mau`. Bản quản trị dự phòng được ghi riêng vào `deliverables/ThiThu-QuanTri-du-phong.html` bên ngoài kho `Toanhoc`. Các bản đều yêu cầu đăng nhập. Lệnh này chỉ đóng gói dữ liệu trong mã nguồn. Lịch sử, tên và tài liệu riêng đã tải lên trong trình duyệt không được đưa vào bản phát hành.

Lệnh `../../private-admin/build-admin.cjs` tạo **ThiThu-QuanTri.zip**, **ThiThu-Dang-Video.zip**, bản kiểm tra và manifest chỉ trong thư mục `deliverables` bên ngoài kho `Toanhoc`. Gói quản trị không được chép trở lại thư mục web. Bộ đóng gói chỉ lấy các tệp đã chỉ định; không đọc hoặc sao chép khóa quản trị riêng. Có thể dùng `node ../../private-admin/build-admin.cjs --video-only` để chỉ tạo lại gói đăng video.

Lệnh `../../private-admin/build-public.cjs` tạo bản web trong `deliverables/public-release-*`. Chỉ triển khai các tệp trong thư mục `site/` của bản build đó. HTML, CSS và JavaScript đã gửi cho trình duyệt vẫn có thể xem được; tách tiện ích quản trị không thu hồi bản đã tải, không xóa lịch sử Git và không vô hiệu hóa khóa đã bị lộ.

