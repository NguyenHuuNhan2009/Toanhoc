# Nguyễn Hữu Nhân — Portfolio

> Think logically. Create beautifully.

Website giới thiệu bản thân theo phong cách **Luxury Minimalism × Futuristic 3D**, với hệ vành đai vũ trụ 3D (Three.js) làm nhận diện.

Trang đang chạy: https://nguyenhuunhan2009.github.io/Toanhoc/

## Cấu trúc

```
index.html                 Khung trang: Hero, Giới thiệu, Sở thích, Kỹ năng, Dự án, Liên hệ
assets/css/style.css       Toàn bộ giao diện (màu, chữ, kính mờ, 3D bằng CSS, responsive)
assets/js/data.js          NỘI DUNG DỄ SỬA: kỹ năng, dự án, kênh liên hệ
assets/js/main.js          Tương tác: điều hướng, sáng/tối, reveal, parallax, thẻ nghiêng, nút từ tính, con trỏ
assets/js/orbital.js       Hệ vành đai vũ trụ 3D (Three.js)
assets/js/math3d.js        Mặt cong 3D trong sân chơi Toán + năm khối đa diện đều
assets/js/fourier.js       Vẽ mọi hình bằng vòng tròn (chuỗi Fourier), canvas 2D
assets/js/icons.js         Biểu tượng nét mảnh (kiểu Lucide), nhúng sẵn
assets/img/                Biểu tượng ứng dụng, ảnh xem trước dự án, ảnh chia sẻ (og)
cyber-midnight.html        Phiên bản trước của trang (giữ lại như một dự án)
cau2/                      Mô phỏng 3D Câu 2 và video
khao-sat/                  Dự án "Khảo sát hàm số": lời giải từng bước như SGK + đồ thị tương tác
  math.js                  Bộ máy Toán: đọc biểu thức, đạo hàm ký hiệu, nghiệm chính xác, giới hạn, bảng biến thiên
  app.js                   Giao diện: ô nhập, lời giải, bảng biến thiên, đồ thị canvas có tiếp tuyến
sw.js, manifest.webmanifest  Cài trang như ứng dụng (PWA)
```

Không cần build: mở trực tiếp bằng GitHub Pages hoặc bất kỳ máy chủ tĩnh nào.

## Chạy thử trên máy

```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

## Chỉnh sửa nhanh

- **Thêm / sửa dự án, kỹ năng, kênh liên hệ:** chỉ cần sửa `assets/js/data.js`.
  - Có thể thêm mục `sample: true` làm vị trí mẫu cho dự án sắp ra mắt (hiện chữ "Sắp ra mắt").
  - Kênh liên hệ có `href` để trống sẽ tự ẩn (ví dụ email).
- **Màu sắc, phông chữ, khoảng cách:** sửa các biến ở đầu `assets/css/style.css` (`:root` cho giao diện tối, `:root[data-theme='light']` cho giao diện sáng).
- **Hệ vành đai 3D:** trong `assets/js/orbital.js`
  - `RINGS`: bán kính, độ dày, màu, góc nghiêng, tốc độ của từng vòng.
  - `STAGES`: vị trí, góc nhìn và độ mờ của cả hệ ở từng khu vực khi cuộn.
  - `THEMES`: bảng màu 3D cho giao diện tối / sáng.
  - `SKY`: màu ánh sáng theo từng buổi trong ngày (đồng hồ quỹ đạo).
- **Vẽ bằng vòng tròn (Fourier):** thêm hình mẫu trong `SHAPES` ở `assets/js/fourier.js` (đường SVG đơn giản M/L/C/Z hoặc dãy điểm), rồi thêm nút `data-shape` tương ứng trong `index.html`.
- **Khảo sát hàm số:** mở sẵn một hàm bằng `khao-sat/?f=` + biểu thức (ví dụ `…/Toanhoc/khao-sat/?f=x^3-3x+1`); danh sách ví dụ ở `EXAMPLES` trong `khao-sat/app.js`.
- **Xem thử đồng hồ quỹ đạo ở giờ khác:** thêm `?gio=05:40` vào cuối địa chỉ trang (ví dụ `…/Toanhoc/?gio=18:10` để xem hoàng hôn).

## Trải nghiệm & hiệu năng

- Responsive cho máy tính, máy tính bảng, điện thoại; hỗ trợ cảm ứng.
- Điện thoại / máy yếu: tự giảm số hạt, bỏ bloom, giới hạn độ phân giải; tự hạ chất lượng nếu khung hình chậm.
- Tôn trọng cài đặt **giảm chuyển động** của hệ điều hành (hệ 3D đứng yên, không có con trỏ tuỳ biến, nội dung hiện ngay).
- Không có WebGL: tự chuyển sang quỹ đạo vẽ bằng SVG.
- Tạm dừng vẽ 3D khi chuyển sang tab khác.
