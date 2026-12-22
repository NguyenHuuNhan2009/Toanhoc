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

**Trang đầu**

- Một ô để dán đề hoặc gõ tên hình, bên cạnh là hình chóp bằng kính màu xoay được (vẽ bằng chính lõi hình học: nét khuất, góc
  45°, cạnh a√2 đều là số đo thật). Kéo để xoay, bấm *Mở hình này* để vào phòng dựng.
- Bốn ví dụ dựng sẵn (thiết diện, mặt cầu ngoại tiếp, Oxyz…) và mục *Dự án của tôi* có hình thu nhỏ của từng bài đang làm.

**Thư viện hình** (ngay trên trang đầu)

- 35 hình mẫu chia 7 nhóm: tứ diện, hình chóp, lăng trụ, hình hộp, đa diện đều & ghép, tròn xoay, tọa độ Oxyz.
  Hình xem trước được vẽ bằng chính lõi hình học theo kiểu SGK (nét khuất đứt, tên đỉnh in nghiêng), không phải ảnh vẽ tay;
  mỗi nhóm một màu kính, rê chuột lên thẻ thì hình tự xoay.
- Tìm kiếm theo tên, thẻ, hoặc dán nguyên đề bài vào ô tìm kiếm để dựng tự động. Trên điện thoại thẻ xếp 2 cột.

**Bài VD–VDC & chế độ Thử sức** (mục *Bài VD–VDC* ở màn hình đầu)

- 17 mô hình hình học không gian hay gặp trong đề thi THPT ở mức vận dụng (VD) và vận dụng cao (VDC): mặt bên vuông góc
  đáy, cạnh bên bằng nhau, lăng trụ xiên, tứ diện vuông, tứ diện đều, thiết diện lục giác của hình lập phương, tỉ số thể tích,
  mặt cầu ngoại tiếp… Lọc theo mức độ và chủ đề (khoảng cách, góc, thể tích, mặt cầu, thiết diện & tỉ số).
- Hình được dựng bằng phép dựng thật của lõi (trung điểm, giao điểm, hình chiếu, đường song song…); câu hỏi là các phép đo
  có lời giải từng bước. Đáp số của mọi câu được kiểm thử với giá trị tính tay (`tests/bank.test.ts`).
- **Thử sức**: đáp số và nét dựng của lời giải được ẩn. Học sinh nhập đáp số — hiểu căn, phân số, số thập phân dấu phẩy,
  đơn vị `a`, `a²`, `a³`, góc theo độ hoặc radian, `tan φ = …`, `cos φ = …`, cả LaTeX `\dfrac{a\sqrt{3}}{2}` — và được chấm ngay:
  đúng, gần đúng (làm tròn chưa đủ, góc lệch dưới 1°), sai, hoặc *chưa đọc được* (không chấm bừa).
- Nút **Mấu chốt** hiện ý chính của lời giải; **Xem lời giải** mở đáp số, hình dựng phụ và lời giải từng bước;
  hoàn thành bài thì xem lại bằng **Trình chiếu**. Tiến độ, số lần thử được lưu cùng dự án; *Làm lại* để giải lại từ đầu.
- Báo cáo in ra của bài chưa giải để trống đáp số — dùng như phiếu bài tập.
- Thẻ bài ở trang đầu được đánh dấu **Đã giải**, *Đang làm x/y* hoặc *Đã xem lời giải*; đầu mục có thanh tiến độ theo mức
  VD/VDC và bộ lọc *Chưa giải*. Bấm thẻ bài đang làm dở (*Làm tiếp*) thì mở lại đúng lần làm đó; bài đã giải xong (*Làm lại*)
  thì bắt đầu lại từ đầu. Kết quả chỉ lưu trên máy này (localStorage), không cần tài khoản.

**Nhập đề bài tiếng Việt → dựng hình**

- Bộ đọc đề chạy hoàn toàn trên máy (không gửi đề đi đâu), hiểu cả đề chép từ PDF hoặc viết bằng LaTeX. Đọc được:
  hình chóp, chóp cụt, lăng trụ đứng / xiên, hình hộp, tứ diện (đều, vuông, theo các cạnh), nón, trụ, nón cụt, mặt cầu (kể cả
  góc ở đỉnh, dây cung, thiết diện qua trục và không qua trục, tam giác quay quanh cạnh góc vuông) và bài tọa độ Oxyz; đáy là tam giác, hình vuông, chữ nhật, thoi, bình hành, thang, đa giác đều; tên đỉnh tuỳ ý (S.MNPQ, ABCD.EFGH).
- Mọi dữ kiện số (độ dài, góc, khoảng cách, thể tích, vuông góc, chân đường cao, mặt bên vuông góc đáy…) được đưa vào một hệ
  phương trình; bộ giải tìm hình thoả **tất cả** dữ kiện cùng lúc rồi kiểm tra lại từng cái. Dữ kiện mâu thuẫn thì chỉ ra câu nào.
- Đề chưa cho đủ số liệu thì vẽ hình minh họa và ghi rõ từng số tự chọn; đáp số nào phụ thuộc số tự chọn cũng được ghi chú.
  Phần không đọc được hiện ở mục *Chưa dùng*, không bị bỏ qua lặng lẽ.
- Câu hỏi: góc (cả côsin, sin, tang, góc nhị diện), khoảng cách, thể tích, tỉ số thể tích, diện tích, bán kính mặt cầu, độ dài,
  thiết diện, phương trình mặt phẳng; đáp số làm tròn đúng số chữ số mà đề yêu cầu.
- **Đề mệnh đề đúng/sai** (và câu “khẳng định nào đúng”): từng mệnh đề được kiểm tra trên hình rồi kết luận Đúng / Sai, mệnh đề
  sai kèm giá trị đúng; “xấp xỉ”, “gần bằng”, “≈” được chấm theo số chữ số làm tròn. **Đề chứng minh**: mỗi ý được kiểm tra bằng
  tọa độ và ghi rõ là bài làm vẫn cần lập luận. Kết luận có trong Inspector, báo cáo, trình chiếu và video.
- Hộp thoại đọc đề **tô màu ngay trên đề**: dữ kiện đã dùng, câu hỏi, chỗ chưa đọc được; bên cạnh là hình xem trước xoay được,
  danh sách dữ kiện, mục sửa số đo trước khi dựng và các đề mẫu để thử.
- Chưa đọc được: mặt phẳng chia khối thành hai phần (thể tích từng phần), mặt cầu và đường thẳng cho bằng phương trình trong
  Oxyz, bài tìm giá trị lớn nhất / nhỏ nhất, tam giác quay quanh cạnh huyền.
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
  góc (hai đường, đường–mặt, hai mặt, nhị diện), độ dài, diện tích, diện tích xung quanh/toàn phần, thể tích, tỉ số thể tích,
  bán kính, phương trình mặt phẳng / đường thẳng / mặt cầu và tọa độ điểm.
- Thể tích khối con (S.AMN, S.AMKN, MBCD…) được giải bằng **tỉ số thể tích** với đúng tên điểm trên hình:
  V(S.AMN)/V(S.ABC) = SA/SA · SM/SB · SN/SC; đáy tứ giác thì chia đôi theo đường chéo.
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

**Tải video trình chiếu** (nút *Tải video* trong trình chiếu)

- Dựng toàn bộ trình chiếu thành tệp video để gửi qua Zalo, Facebook hoặc chèn vào bài giảng: khổ ngang 16:9 (máy chiếu,
  YouTube) hoặc dọc 9:16 (TikTok, Reels, điện thoại), HD 720p hoặc Full HD 1080p, 30 khung hình/giây, không có tiếng.
- Video được dựng ngay trong trình duyệt bằng WebCodecs (thư viện Mediabunny ghép thành MP4 H.264, hoặc WebM khi trình duyệt
  không mã hoá được H.264), nhanh hơn thời gian thực và không tải lên máy chủ nào. Trình duyệt không có WebCodecs thì quay theo
  thời gian thực bằng MediaRecorder.
- Mỗi khung hình được vẽ lại trên Canvas: hình theo kiểu SGK, thẻ lời giải (cả công thức KaTeX), tên bài và thanh tiến độ theo cảnh.
- Có hình xem trước, ước lượng thời lượng và dung lượng, nút huỷ giữa chừng, xem lại, tải xuống hoặc chia sẻ thẳng tệp trên điện thoại.

**Chia sẻ bằng liên kết hoặc mã QR**

- Toàn bộ hình (đề bài, đối tượng, phép đo) nằm ngay trong liên kết `#/s/…`: không tải lên máy chủ nào.
- Liên kết ngắn: thay vì chứa cả hình, liên kết chỉ ghi hình gốc (hình mẫu trong thư viện, bài VD–VDC hoặc đề bài) và phần
  đã đổi so với nó; ứng dụng dựng lại hình gốc rồi áp phần đổi. Liên kết của một hình mẫu hay một bài VD–VDC chỉ khoảng
  120–130 kí tự, bài đã làm dở khoảng 200 (trước đây 700–2700) nên mã QR thưa, dễ quét từ cuối lớp. Hình không có gốc vẫn dùng
  liên kết nén đầy đủ.
- Liên kết mang dấu kiểm tra của hình gốc: nếu bản ứng dụng khác đi khiến hình gốc không còn như lúc tạo liên kết, ứng dụng
  báo rõ để người gửi tạo liên kết mới, không mở ra hình sai.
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
  video/           xuất video trình chiếu: vẽ khung hình trên Canvas, mã hoá WebCodecs / MediaRecorder
  problems/        ngân hàng bài VD–VDC, chấm đáp số, tiến độ luyện tập
  tools/           các công cụ dựng hình
  ui/              giao diện React
tests/             kiểm thử Vitest (527 bài, trong đó 363 đề bài tiếng Việt có đáp số tính tay)
```

Công nghệ: React 19, TypeScript, Vite, Three.js, Zustand, KaTeX, Tailwind CSS 4, IndexedDB, WebCodecs + Mediabunny, Vitest.

## Giới hạn hiện tại

- Bộ đọc đề dùng luật nên chỉ hiểu các dạng đề thường gặp; đề lạ cần dựng bằng Smart Builder hoặc công cụ. Các dạng chưa đọc
  được ghi ở mục *Nhập đề bài tiếng Việt* bên trên.
- Thiết diện tổng quát chỉ hỗ trợ khối lồi; khối tròn xoay hỗ trợ cắt bởi mặt phẳng.
- Các bước tính trên tọa độ dùng a = 1; kết quả cuối ghi kèm đơn vị a.
- Video trình chiếu không có tiếng. Trình duyệt cũ chưa có WebCodecs thì video được quay theo thời gian thực
  (mất bằng thời lượng video và phải để thẻ trình duyệt mở trong lúc quay).
- Tiến độ luyện tập chỉ lưu trên trình duyệt đang dùng; đổi máy hoặc xoá dữ liệu trang thì mất đánh dấu.

## Giấy phép bên thứ ba

Thư viện ghép tệp video [Mediabunny](https://github.com/Vanilagy/mediabunny) dùng giấy phép
[MPL-2.0](https://mozilla.org/MPL/2.0/); mã nguồn của nó có ở kho trên và trên npm (`mediabunny`). Ứng dụng dùng nguyên bản,
không sửa đổi. Các thư viện còn lại (React, Three.js, Zustand, KaTeX, lucide, qrcode-generator…) dùng giấy phép MIT hoặc ISC;
phông chữ Be Vietnam Pro dùng giấy phép SIL OFL 1.1.
