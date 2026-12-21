# MASTER GEOMETRY 3D

**Không chỉ nhìn hình — hãy tương tác với hình.**
*Every solid. Every relation. Every dimension.*

Phòng dựng hình học không gian cho học sinh THPT: mở một hình trong thư viện, xoay, kéo đỉnh, dựng thêm điểm, đường, mặt,
thiết diện, rồi tính góc, khoảng cách, diện tích, thể tích kèm **lời giải từng bước**, giá trị đúng (căn, phân số, π) và giá trị gần đúng.

Bản chạy sẵn: <https://nguyenhuunhan2009.github.io/Toanhoc/master-geometry/>

## Chạy dự án

Yêu cầu: Node.js 20 trở lên.

```bash
cd master-geometry/nguon
npm install
npm run dev          # mở http://localhost:5173
```

| Lệnh                   | Việc làm                                                                 |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run dev`          | Máy chủ phát triển (tự tải lại khi sửa mã)                               |
| `npm run typecheck`    | Kiểm tra kiểu TypeScript                                                 |
| `npm test`             | Chạy bộ kiểm thử Vitest (lõi hình học, phép đo, đọc đề, định dạng)       |
| `npm run build`        | Kiểm tra kiểu + kiểm thử + đóng gói vào `dist/`                          |
| `npm run preview`      | Xem thử bản đóng gói                                                     |
| `npm run publish-site` | Đóng gói rồi chép `dist/` ra `master-geometry/` để GitHub Pages phục vụ |

Bản dựng dùng đường dẫn tương đối (`base: './'`) nên chạy được trên mọi máy chủ tĩnh. Ảnh chia sẻ
(`public/og-master-geometry.jpg`, 1200×630, chụp từ chính ứng dụng) được khai báo bằng địa chỉ tuyệt đối trong `index.html`
vì mạng xã hội không đọc đường dẫn tương đối: đổi tên miền thì sửa các thẻ `og:` ở đó.

## Tính năng

**Thư viện hình (màn hình đầu tiên)**

- 35 hình mẫu chia 7 nhóm: tứ diện, hình chóp, lăng trụ, hình hộp, đa diện đều & ghép, tròn xoay, tọa độ Oxyz.
  Hình xem trước được vẽ bằng chính lõi hình học theo kiểu SGK (nét khuất đứt, tên đỉnh in nghiêng), không phải ảnh vẽ tay.
- Tìm kiếm theo tên, thẻ, hoặc dán nguyên đề bài vào ô tìm kiếm để dựng tự động. Trên điện thoại thẻ xếp 2 cột.

**Nhập đề bài tiếng Việt → dựng hình**

- Bộ đọc đề chạy hoàn toàn trên máy (không gửi đề đi đâu): nhận dạng loại khối, đáy, cạnh, chân đường cao, các giả thiết
  vuông góc / bằng nhau, và các câu hỏi góc, khoảng cách, thể tích, diện tích.
- Hiển thị những gì đọc được và những gì **không** đọc được trước khi dựng; không tự bịa giả thiết. Dữ kiện minh họa (nếu cần) được ghi rõ.
- AI hỗ trợ ngôn ngữ: **Chưa triển khai** — cần một máy chủ giữ khoá API, trang tĩnh không nhúng khoá vào giao diện.

**Smart Builder** — trình dựng 6 bước: chọn loại khối → đáy → đỉnh/chiều cao → ràng buộc → đơn vị → xem lại, có hình xem trước trực tiếp.

**Phòng dựng 3D**

- Xoay / thu phóng / kéo khung nhìn, các hướng nhìn chuẩn (trước, cạnh, trên, nhìn dọc Ox/Oy/Oz), phối cảnh hoặc song song.
- 4 kiểu hiển thị: **SGK** (đen trắng, nét khuất đứt), Kính, Đặc, Khung. Giao diện sáng và tối.
- Kéo đỉnh mà vẫn giữ ràng buộc (ví dụ kéo S thì SA vẫn vuông góc với đáy).
- Hơn 40 phép dựng: trung điểm, điểm chia tỉ số, trọng tâm, trực tâm, tâm ngoại/nội tiếp, hình chiếu, giao điểm,
  đường song song / vuông góc, đoạn vuông góc chung, giao tuyến, mặt phẳng (qua 3 điểm, chứa đường, song song, vuông góc,
  trung trực, phân giác, theo phương trình), vectơ, đường tròn, mặt cầu (ngoại tiếp, nội tiếp, giao với mặt phẳng)…
  Điểm mới được đặt tên theo quy ước SGK (trung điểm M, N…, trọng tâm G, hình chiếu H, K…).
- **Thiết diện qua 3 điểm** (tự tìm khối chứa ba điểm), nhận dạng hình thiết diện (tam giác đều, hình thoi, hình thang cân…) và tính diện tích.
- **Phép đo** có công thức, các bước tính, dữ kiện đã dùng: khoảng cách (điểm–đường, điểm–mặt, hai đường chéo nhau…),
  góc (hai đường, đường–mặt, hai mặt, nhị diện), độ dài, diện tích, diện tích xung quanh/toàn phần, thể tích, bán kính.
- **Kiểm tra quan hệ** (song song, vuông góc, đồng phẳng, thẳng hàng…) với mức độ chắc chắn: theo dữ kiện hay chỉ theo số đo.
- **Quỹ tích**: vết của một điểm khi điểm khác chạy, hoặc quỹ tích theo điều kiện: cách đều hai điểm / hai mặt phẳng, cách một điểm hay một đường một khoảng không đổi, tổng hoặc hiệu khoảng cách tới hai điểm (elip, hypebol, elipsoit).
- **Trải phẳng** (hình khai triển) có hoạt ảnh mở dần.
- **Phòng tọa độ Oxyz** và **trục tọa độ tuỳ chọn** (đặt gốc, chọn hướng trục, xem tọa độ mọi điểm và phương trình mặt phẳng).
- Bảng **Inspector**: mọi kết quả tính, kèm giá trị đúng và gần đúng.

**Trình chiếu lời giải** (nút *Trình chiếu* trên thanh trên cùng)

- Hình tự dựng lại từng bước như giáo viên vẽ trên bảng: đáy hiện trước, rồi đỉnh, cạnh bên, các điểm dựng thêm;
  giả thiết của bước đang dựng được tô sáng trên hình (đoạn vuông góc, kí hiệu góc vuông, mặt phẳng liên quan).
- Mỗi câu hỏi có một cảnh riêng: công thức, các bước tính hiện dần, rồi khung kết quả; cảnh cuối tổng kết mọi đáp số.
- Tạm dừng / tua bằng thanh tiến độ, tốc độ 0,75×–2×, tự xoay chậm, toàn màn hình; phím `Space`, `←` `→`, `F`, `Esc`.
- Dùng được trên điện thoại (hình ở trên, thẻ lời giải ở dưới) và ở giao diện tối.

**Chia sẻ bằng liên kết hoặc mã QR**

- Toàn bộ hình (đề bài, đối tượng, phép đo) được nén ngay trong liên kết `#/s/…`: không tải lên máy chủ nào.
- Mã QR phóng to toàn màn hình để chiếu lên bảng cho cả lớp quét; người mở có bản riêng để xoay, kéo, đo tiếp.
- Liên kết hỏng hoặc bị cắt được báo lỗi rõ ràng, không mở hình sai.

**Lưu & xuất**

- Hoàn tác / làm lại, tự lưu vào IndexedDB, mở lại phiên làm việc khi tải lại trang, nhiều thẻ dự án.
- Xuất PNG, SVG, tệp dự án JSON (mở lại được), **báo cáo lời giải** in ra PDF từ trình duyệt.
- Bảng lệnh `Ctrl K`, phím tắt cho công cụ, bảng điều khiển dạng ngăn kéo dưới đáy trên điện thoại.
- Có thể cài như ứng dụng (PWA); các phần đã mở một lần vẫn dùng được khi mất mạng.

## Cấu trúc mã

```
src/
  geometry-core/   lõi: vectơ, đối tượng & phụ thuộc, tính toán, nhận dạng giá trị đúng, đa diện lồi
  solids/          mẫu khối có tham số, thư viện hình, hình khai triển
  measurements/    phép đo + lời giải từng bước
  relations/       kiểm tra quan hệ và mức độ chắc chắn
  sections/        thiết diện khối tròn xoay, nhận dạng đa giác thiết diện
  locus/           quỹ tích theo điều kiện
  natural-language/ đọc đề tiếng Việt và dựng hình từ đề
  renderer-3d/     lớp WebGL (Three.js): mặt khối, ánh sáng
  renderer-2d/     lớp SVG: cạnh thấy/khuất, nhãn, kí hiệu góc vuông, xuất SVG
  store/           trạng thái (Zustand), hoàn tác, tự lưu
  persistence/     IndexedDB, đọc/ghi tệp dự án, liên kết chia sẻ
  present/         trình chiếu lời giải: kịch bản cảnh, khung hình theo thời gian
  tools/           các công cụ dựng hình
  ui/              giao diện React
tests/             kiểm thử Vitest
```

Công nghệ: React 19, TypeScript, Vite, Three.js, Zustand, KaTeX, Tailwind CSS 4, IndexedDB, Vitest.

## Giới hạn hiện tại

- Bộ đọc đề dùng luật, chỉ hiểu các dạng đề thường gặp; đề lạ cần dựng bằng Smart Builder hoặc công cụ.
- Thiết diện tổng quát chỉ hỗ trợ khối lồi; khối tròn xoay hỗ trợ cắt bởi mặt phẳng.
- Các bước tính trên tọa độ dùng a = 1; kết quả cuối ghi kèm đơn vị a.
