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
cau10/                     Mô phỏng 3D Câu 10 (máy cày vượt đỉnh dốc) và video giải, lời dẫn cho Vbee, nhạc nền + hiệu ứng tách riêng, mã QR trang web, mã dựng video
cau6/                      Mô phỏng 3D Câu 6 (cốc parabol & chiếc nón nhỏ nhất) và video giải 9:16 (mở đầu, lời giải có giới thiệu trang web, mã QR cuối video), kịch bản KICH-BAN.md, lời dẫn Vbee, nhạc nền + hiệu ứng tách riêng, mã dựng video
cau20/                     Mô phỏng 3D Câu 20 (shipper lên núi cát: đi vòng chân núi rồi leo, trải phẳng hình nón) và video giải 9:16 (mở đầu cuộc đua, lời giải có giới thiệu trang web, mã QR cuối video), kịch bản KICH-BAN.md, lời dẫn Vbee, phụ đề, nhạc nền + hiệu ứng tách riêng, mã dựng video
cay-cau/                   Mô phỏng 3D Câu 6 sách Skill Toán Thực Tế (cây cầu ngắn nhất qua con sông là đồ thị hàm bậc ba, tâm đối xứng K) và video giải 9:16 (giới thiệu sách, con sông thật, lời giải, Casio, ba bẫy, giới thiệu trang web, không mã QR), kịch bản KICH-BAN.md, lời dẫn Vbee, phụ đề, nhạc nền + hiệu ứng tách riêng, mã dựng video
rem-kinh/                  Mô phỏng 3D bài toán rèm kính ô tô (ô kính sau hình parabol, rèm điện chạy chậm dần, tích phân hai lần: che đúng nửa kính sau ≈ 1,65 s) và video giải 9:16 mở đầu từ clip gốc của @hoctoan_ngochuyenlb rồi phóng vào khoang xe 3D (lời giải, Casio, ba bẫy, giới thiệu trang web, không mã QR), kịch bản KICH-BAN.md, lời dẫn Vbee, phụ đề, nhạc nền + hiệu ứng tách riêng, mã dựng video
cau2/                      Mô phỏng 3D Câu 2 và video
siliconcore/               SiliconCore Lab: trang khám phá vi mạch bán dẫn tương tác (một file HTML: Tailwind CDN + SVG/Canvas), ảnh xem trước
ky-yeu-12a3/               Thanh Xuân Của Chúng Ta — kỷ yếu lớp 12A3 (một file HTML: Tailwind CDN + Three.js, dữ liệu Supabase), ảnh xem trước
thi-vsat/                  Hệ thống thi thử VSAT Toán trên máy tính (CBT): tải đề PDF/ảnh/Word/TXT/JSON, nhận diện câu hỏi và đáp án, phòng thi tính giờ ở máy chủ, chấm điểm tự động (React + Node.js; cần máy chủ Node, không chạy trên GitHub Pages — xem thi-vsat/README.md)
nova-music/                NOVA MUSIC — nghe nhạc trong thế giới voxel 3D phản ứng theo âm thanh (bản dựng sẵn), ảnh xem trước; mã nguồn React + TypeScript + Three.js trong nova-music/nguon/ (xem README ở đó)
master-geometry/           MASTER GEOMETRY 3D — phòng dựng hình không gian THPT: thư viện hình, dán đề dựng hình, thiết diện, quỹ tích, lời giải từng bước (bản dựng sẵn), ảnh xem trước; mã nguồn React + TypeScript + Three.js trong master-geometry/nguon/ (xem README ở đó)
render.yaml                Cấu hình triển khai thi-vsat lên Render (Blueprint)
sw.js, manifest.webmanifest  Cài trang như ứng dụng (PWA)
```

Không cần build: mở trực tiếp bằng GitHub Pages hoặc bất kỳ máy chủ tĩnh nào.
Riêng `thi-vsat/` là ứng dụng có máy chủ (cơ sở dữ liệu, chấm điểm phía máy chủ): chạy bằng Node.js hoặc Docker theo hướng dẫn trong `thi-vsat/README.md`.
Riêng NOVA MUSIC và MASTER GEOMETRY 3D đã được dựng sẵn vào `nova-music/` và `master-geometry/`; khi sửa mã nguồn trong thư mục `nguon/` của chúng thì chạy `npm install && npm run publish-site` ở thư mục đó để dựng lại.

## Chạy thử trên máy

```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

## Chỉnh sửa nhanh

- **Thêm / sửa dự án, kỹ năng, kênh liên hệ:** chỉ cần sửa `assets/js/data.js`.
  - Mục có `sample: true` là vị trí mẫu: thay bằng dự án thật rồi xoá dòng đó.
  - Kênh liên hệ có `href` để trống sẽ tự ẩn (ví dụ email).
- **Màu sắc, phông chữ, khoảng cách:** sửa các biến ở đầu `assets/css/style.css` (`:root` cho giao diện tối, `:root[data-theme='light']` cho giao diện sáng).
- **Hệ vành đai 3D:** trong `assets/js/orbital.js`
  - `RINGS`: bán kính, độ dày, màu, góc nghiêng, tốc độ của từng vòng.
  - `STAGES`: vị trí, góc nhìn và độ mờ của cả hệ ở từng khu vực khi cuộn.
  - `THEMES`: bảng màu 3D cho giao diện tối / sáng.
  - `SKY`: màu ánh sáng theo từng buổi trong ngày (đồng hồ quỹ đạo).
- **Vẽ bằng vòng tròn (Fourier):** thêm hình mẫu trong `SHAPES` ở `assets/js/fourier.js` (đường SVG đơn giản M/L/C/Z hoặc dãy điểm), rồi thêm nút `data-shape` tương ứng trong `index.html`.
- **Xem thử đồng hồ quỹ đạo ở giờ khác:** thêm `?gio=05:40` vào cuối địa chỉ trang (ví dụ `…/Toanhoc/?gio=18:10` để xem hoàng hôn).

## Trải nghiệm & hiệu năng

- Responsive cho máy tính, máy tính bảng, điện thoại; hỗ trợ cảm ứng.
- Điện thoại / máy yếu: tự giảm số hạt, bỏ bloom, giới hạn độ phân giải; tự hạ chất lượng nếu khung hình chậm.
- Tôn trọng cài đặt **giảm chuyển động** của hệ điều hành (hệ 3D đứng yên, không có con trỏ tuỳ biến, nội dung hiện ngay).
- Không có WebGL: tự chuyển sang quỹ đạo vẽ bằng SVG.
- Tạm dừng vẽ 3D khi chuyển sang tab khác.
