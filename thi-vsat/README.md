# Thi thử VSAT Toán trên máy tính (CBT)

Hệ thống thi thử môn Toán mô phỏng phòng thi trên máy tính (computer-based test): quản trị viên tải đề lên
(PDF, ảnh, Word, TXT, JSON), hệ thống tự nhận diện câu hỏi và đáp án, quản trị viên kiểm tra – sửa – xác nhận rồi xuất bản;
thí sinh làm bài với đồng hồ do máy chủ tính giờ, bài được lưu tự động và **chấm điểm ở máy chủ**.

> Giao diện thiết kế theo bản mô tả yêu cầu. Trang tham khảo trong yêu cầu không truy cập được từ môi trường phát triển
> (lỗi phân giải tên miền), nên không có chi tiết nào được sao chép hay suy đoán từ trang đó. Logo, màu sắc và tên gọi là riêng của dự án.

## Tính năng chính

**Quản trị viên**

- Tải đề: một file đề, hoặc file đề + file đáp án (+ file lời giải). Kéo thả, xem tên/dung lượng/loại file, thanh tiến trình, huỷ và tải lại.
  Máy chủ kiểm tra loại file theo nội dung thật (không chỉ theo đuôi file) và giới hạn dung lượng.
- Nhận diện tự động (chạy nền, có nhật ký từng bước):
  - PDF có chữ: đọc chữ theo dòng, cắt ảnh minh hoạ từ trang; PDF scan và ảnh (PNG/JPG/WEBP): OCR tiếng Việt chạy ngay trên máy chủ (không gửi dữ liệu ra ngoài).
  - DOCX: giữ công thức Word (OMML) dưới dạng LaTeX, giữ hình ảnh và bảng; DOC (Word 97–2003): chỉ đọc được văn bản.
  - TXT, JSON (định dạng `vsat-cbt/1` bên dưới).
  - Tách câu hỏi (kể cả đề chia phần, mỗi phần đánh số lại từ Câu 1), phương án A–D, mệnh đề Đúng/Sai a–d, cột ghép hợp, câu trả lời ngắn.
  - Đọc đáp án từ phần "ĐÁP ÁN" cuối đề, bảng đáp án, file đáp án riêng hoặc file lời giải; tách lời giải theo từng câu; đọc điểm từng câu nếu đề ghi.
  - Mỗi câu có danh sách cảnh báo (thiếu đáp án, thiếu phương án, OCR có thể sai, chưa có điểm…). **Không bao giờ tự giải bài hay đoán đáp án**: câu nào không tìm thấy đáp án thì để trống và báo thiếu.
- Trình soạn đề: sửa nội dung (có thanh chèn LaTeX và xem trước KaTeX), thêm/xoá/đổi thứ tự câu, chèn ảnh hoặc cắt ảnh từ trang gốc,
  nhập đáp án và quy tắc chấm (nhiều đáp án chấp nhận, so sánh theo giá trị số, sai số, điểm từng phần), đặt điểm hàng loạt theo phần/dạng câu.
- Chỉ xuất bản được khi **mọi câu đã có đáp án, có điểm và đã được quản trị viên xác nhận**. Sửa đáp án sau khi xác nhận sẽ tự huỷ xác nhận.
- Phiên bản đề: mỗi lần xuất bản tạo một phiên bản cố định; bài đã nộp luôn được chấm và xem lại theo đúng phiên bản đã làm.
- Ngân hàng đề: tìm kiếm, lọc theo trạng thái, xem trước như thí sinh, nhân bản, ẩn/hiện, lưu trữ, xoá (không xoá được đề đã có bài làm).
- Kết quả: danh sách bài làm, chi tiết từng câu, số lần rời khỏi trang thi, xuất CSV. Quản lý người dùng, nhật ký thao tác, trang thông tin hệ thống.

**Thí sinh**

- Ngân hàng đề đã xuất bản → trang hướng dẫn (thời gian, cấu trúc đề, quy định) → bấm **BẮT ĐẦU LÀM BÀI** thì máy chủ mới tạo lượt thi và bắt đầu tính giờ.
- Phòng thi: thanh đầu (tên đề, trạng thái "ĐANG LÀM BÀI", đồng hồ HH:MM:SS, nút NỘP BÀI), bảng câu hỏi bên phải
  (xám = chưa làm, xanh = đã làm, cam = đánh dấu xem lại, xanh đậm = câu đang xem), nút CÂU TRƯỚC / ĐÁNH DẤU XEM LẠI / CÂU TIẾP THEO, phím ← →.
- Bốn dạng câu: trắc nghiệm một đáp án, Đúng/Sai từng mệnh đề, ghép hợp, trả lời ngắn.
- Lưu tự động từng thay đổi; tải lại trang hay đổi máy vẫn khôi phục đúng bài làm và thời gian còn lại.
  Mất mạng: thay đổi được giữ tạm trên trình duyệt và hiện rõ "chưa đồng bộ", tự gửi lại khi có mạng.
- Nhắc khi còn 15 phút và 5 phút; hết giờ tự nộp (máy chủ cũng tự nộp nếu thí sinh đã đóng trình duyệt).
- Hộp xác nhận nộp bài có số câu đã làm / chưa làm / đánh dấu. Nộp nhiều lần (bấm đúp, mạng chập chờn) vẫn chỉ tạo một kết quả.
- Trang kết quả: điểm, số câu đúng/sai/bỏ trống, thời gian làm, bảng từng câu; xem lại bài, đáp án và lời giải tuỳ cấu hình của đề; làm lại nếu đề cho phép.
- Giao diện co giãn: máy tính (bảng câu hỏi cố định bên phải), máy tính bảng (ngăn kéo), điện thoại (bảng trượt từ dưới lên).

## Bảo mật đáp án

- Đáp án, quy tắc chấm và lời giải được lưu ở bảng riêng, **không có trong mã giao diện, HTML, API công khai hay localStorage**.
  Khi làm bài, API chỉ trả về nội dung câu hỏi; đáp án đúng/lời giải chỉ trả về ở trang xem lại sau khi nộp và chỉ khi đề cho phép.
- Chấm điểm hoàn toàn ở máy chủ, theo đúng phiên bản đề của lượt thi; thời hạn làm bài do máy chủ quyết định (thay đổi gửi sau hạn bị từ chối).
- Mật khẩu băm bằng scrypt; phiên đăng nhập bằng cookie HttpOnly + SameSite; chống CSRF (kiểm tra Origin và header riêng); giới hạn số lần đăng nhập sai.
- File tải lên được kiểm tra loại theo nội dung và lưu trong cơ sở dữ liệu (không ghi thành file trên ổ đĩa máy chủ); ảnh được chuẩn hoá lại.
- Nhật ký thao tác quản trị (tải đề, sửa đáp án, xác nhận, xuất bản, xoá…).
- Việc ghi nhận rời khỏi trang thi chỉ mang tính tham khảo: trình duyệt không cho phép giám sát tuyệt đối, hệ thống không tuyên bố điều đó.

## Công nghệ

- Giao diện: React 19 + TypeScript, Vite, Tailwind CSS 4, Framer Motion, Lucide, KaTeX.
- Máy chủ: Node.js ≥ 22.18 (chạy TypeScript trực tiếp, không cần bước biên dịch), Express 5.
- Cơ sở dữ liệu: SQLite có sẵn trong Node (`node:sqlite`, mặc định, không cần cài gì) hoặc PostgreSQL (đặt `DATABASE_URL`).
- Nhận diện: pdf.js, @napi-rs/canvas, tesseract.js (dữ liệu tiếng Việt + tiếng Anh cài qua npm, chạy ngoại tuyến), bộ đọc DOCX/OMML tự viết, word-extractor.

## Cài đặt và chạy

```bash
cd thi-vsat
npm install

# Tạo tài khoản quản trị (mật khẩu được hỏi khi chạy, không hiện ra màn hình)
npm run create-admin -- quantri --name "Quản trị viên"

# (Tuỳ chọn) nạp đề mẫu minh hoạ đủ 4 dạng câu để thử ngay luồng thi
npm run seed:demo -- --admin quantri

# Chạy chế độ phát triển: API (cổng 3100, tự khởi động lại) + giao diện Vite (cổng 5173)
npm run dev
# mở http://localhost:5173
```

Chạy như môi trường thật:

```bash
npm run build                    # dựng giao diện vào dist/client
NODE_ENV=production npm start    # một tiến trình phục vụ cả API và giao diện, mặc định cổng 3100
```

Thí sinh tự đăng ký tài khoản ở trang "Đăng ký" (tắt bằng `REGISTRATION_OPEN=false`; khi đó quản trị viên tạo tài khoản trong trang Người dùng).

### Biến môi trường

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `PORT`, `HOST` | `3100`, `0.0.0.0` | Cổng và địa chỉ lắng nghe |
| `DATA_DIR` | `./data` | Thư mục dữ liệu (CSDL SQLite, dữ liệu OCR) |
| `DATABASE_URL` | – | Đặt để dùng PostgreSQL, ví dụ `postgres://user:pass@host:5432/vsat` |
| `SQLITE_PATH` | `DATA_DIR/vsat.db` | Đường dẫn file SQLite |
| `NODE_ENV` | `development` | `production` khi chạy thật |
| `COOKIE_SECURE` | `true` khi production | Cookie chỉ gửi qua HTTPS. Đặt `false` nếu chạy HTTP trong mạng nội bộ (truy cập bằng IP) |
| `TRUST_PROXY` | `false` | Đặt `true` khi chạy sau reverse proxy (nginx, Caddy…) |
| `SESSION_TTL_HOURS` | `12` | Thời hạn phiên đăng nhập |
| `UPLOAD_MAX_MB` / `IMAGE_MAX_MB` | `25` / `8` | Dung lượng tối đa file đề / ảnh chèn |
| `REGISTRATION_OPEN` | `true` | Cho phép thí sinh tự đăng ký |
| `OCR_ENABLED`, `OCR_LANGS` | `true`, `vie+eng` | Bật/tắt OCR và ngôn ngữ OCR |
| `OCR_IDLE_SECONDS` | `60` | Giải phóng bộ OCR khỏi RAM sau bấy nhiêu giây không dùng |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | – | Nếu đặt, tạo tài khoản quản trị này khi khởi động (chỉ khi hệ thống chưa có quản trị viên nào) |
| `ADMIN_RESET_PASSWORD` | `false` | Đặt `true` để đặt lại mật khẩu của `ADMIN_USERNAME` thành `ADMIN_PASSWORD` khi khởi động (dùng khi quên mật khẩu); tắt lại sau khi đăng nhập |
| `SWEEP_INTERVAL_MS` | `15000` | Chu kỳ tự nộp các bài đã hết giờ |

Node 22 có thể đọc file biến môi trường: `node --env-file=.env --disable-warning=ExperimentalWarning server/index.ts`.

## Triển khai

Hệ thống cần một máy chủ Node.js chạy liên tục (có cơ sở dữ liệu và chấm điểm phía máy chủ), nên **không chạy được trên GitHub Pages**
(GitHub Pages chỉ phục vụ file tĩnh). Có thể dùng VPS, Render, Railway, Fly.io… hoặc Docker:

```bash
cd thi-vsat
docker build -t thi-vsat .
docker run -d --name thi-vsat -p 3100:3100 -v thi-vsat-data:/data \
  -e ADMIN_USERNAME=quantri -e ADMIN_PASSWORD='đổi-mật-khẩu-này' thi-vsat
```

- Dữ liệu nằm trong volume `/data` (SQLite). Muốn dùng PostgreSQL thì thêm `-e DATABASE_URL=...`.
  Khi dùng PostgreSQL, mọi dữ liệu (đề, ảnh, file gốc, bài làm) nằm trong CSDL nên máy chủ không cần ổ đĩa lâu dài.
- Chạy sau HTTPS (khuyến nghị) thì thêm `-e TRUST_PROXY=true`; chạy HTTP trong mạng nội bộ thì thêm `-e COOKIE_SECURE=false`.
- `--build-arg WITH_LIBREOFFICE=1`: cài LibreOffice để chuyển công thức MathType (ảnh WMF/EMF trong file Word) sang ảnh PNG.
- Docker Hub giới hạn lượt tải: `--build-arg NODE_IMAGE=<ảnh node 22 từ registry khác>`.

## Triển khai lên Render

Repo đã có sẵn file [`render.yaml`](../render.yaml) (Blueprint) ở thư mục gốc: tạo một dịch vụ web Node.js `thi-vsat`
và một CSDL PostgreSQL `thi-vsat-db`, cùng ở khu vực Singapore (gần Việt Nam nhất), gói miễn phí.

### Cách 1 — Blueprint (khuyên dùng)

1. Đưa mã lên nhánh sẽ triển khai (ví dụ gộp PR vào `main`).
2. Đăng nhập [Render](https://render.com) bằng tài khoản GitHub và cho Render quyền truy cập repo này.
3. Trên Render chọn **New → Blueprint**, chọn repo và nhánh. Render đọc `render.yaml` và liệt kê 2 tài nguyên.
4. Render hỏi hai giá trị (không lưu trong mã nguồn):
   - `ADMIN_USERNAME`: 3–32 ký tự, chữ thường không dấu, số, `.` `_` `-` (ví dụ `quantri`);
   - `ADMIN_PASSWORD`: ít nhất 8 ký tự, nên dài và khó đoán.
5. Bấm **Apply** (hoặc **Deploy Blueprint**) và chờ dựng xong (vài phút). Nhật ký có dòng
   `Đã tạo tài khoản quản trị "…"` là thành công.
6. Mở địa chỉ Render cấp (dạng `https://thi-vsat….onrender.com`), vào `/dang-nhap` bằng tài khoản quản trị.
7. Muốn thử ngay: tải file [`tests/fixtures/de-mau-minh-hoa.json`](tests/fixtures/de-mau-minh-hoa.json) về máy, vào
   **Tải đề lên** → chọn file → mở đề vừa nhập → **Xác nhận các câu không có cảnh báo** → **Xuất bản**.

Sau lần chạy đầu, `ADMIN_USERNAME`/`ADMIN_PASSWORD` không còn tác dụng (chỉ dùng khi chưa có quản trị viên).
Quên mật khẩu: trong mục **Environment** của dịch vụ, đặt `ADMIN_PASSWORD` mới và thêm `ADMIN_RESET_PASSWORD=true`,
lưu (Render khởi động lại), đăng nhập, rồi xoá `ADMIN_RESET_PASSWORD`.

### Cách 2 — Tạo thủ công trên giao diện Render

1. **New → Postgres**: Region `Singapore`, gói Free. Tạo xong, sao chép **Internal Database URL**.
2. **New → Web Service**: chọn repo, nhánh, Region `Singapore` (trùng với CSDL) và điền:

   | Mục | Giá trị |
   | --- | --- |
   | Root Directory | `thi-vsat` |
   | Language / Runtime | `Node` |
   | Build Command | `npm ci --include=dev && npm run build` |
   | Start Command | `npm start` |
   | Health Check Path (Advanced) | `/api/health` |

3. Biến môi trường: `NODE_VERSION=22`, `NODE_ENV=production`, `TRUST_PROXY=true`,
   `DATABASE_URL=<Internal Database URL>`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`.

`--include=dev` là bắt buộc: khi `NODE_ENV=production`, npm bỏ qua `devDependencies` (Vite, Tailwind…) và bước dựng giao diện sẽ lỗi.
`TRUST_PROXY=true` để máy chủ thấy đúng IP người dùng sau proxy của Render (dùng cho giới hạn đăng nhập sai và nhật ký).

### Lưu ý về gói miễn phí của Render

- **Ngủ khi không có truy cập** (khoảng 15 phút): lượt truy cập sau đó phải chờ khoảng một phút để khởi động lại.
  Thời hạn làm bài do máy chủ giữ nên không bị sai; nếu máy chủ đang khởi động, bài làm được giữ tạm trên trình duyệt và tự gửi lại.
  Trước buổi thi đông người nên mở trang trước vài phút.
- **Ổ đĩa tạm thời**: mọi thứ cần giữ đều nằm trong PostgreSQL, nên khởi động lại không mất dữ liệu.
- **PostgreSQL miễn phí** giới hạn 1 GB, **hết hạn sau 30 ngày** (thêm 14 ngày để nâng cấp, sau đó bị xoá cùng dữ liệu) và không có sao lưu.
  Dùng thật thì nâng CSDL lên gói trả phí trước khi hết hạn, hoặc đặt `DATABASE_URL` trỏ tới một dịch vụ PostgreSQL khác
  (thêm `?sslmode=require` nếu nhà cung cấp yêu cầu SSL). File đề gốc (tối đa 25 MB mỗi file) cũng tính vào dung lượng CSDL.
- **RAM nhỏ**: đo thực tế, máy chủ dùng khoảng 130 MB khi rảnh và khoảng 390 MB lúc OCR một đề scan nhỏ
  (bộ OCR tự giải phóng sau 60 giây không dùng). Đề scan nhiều trang có thể vượt RAM của gói miễn phí làm dịch vụ khởi động lại;
  nếu thường xuyên nhập đề scan, chọn gói có RAM lớn hơn.
- Bản dựng Node của Render không có LibreOffice, nên công thức MathType (ảnh WMF/EMF) trong file Word sẽ được đánh dấu để nhập lại bằng LaTeX.
- Thay đổi chỉ nằm ngoài thư mục `thi-vsat/` (ví dụ trang portfolio) không làm Render dựng lại dịch vụ.

## Định dạng file

### Đề dạng văn bản (PDF có chữ, DOCX, TXT)

Nhận diện tốt nhất khi đề trình bày như đề thi thông thường:

```text
PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.
Câu 1. Đạo hàm của hàm số $y = x^3$ là
A. $3x^2$   B. $x^2$   C. $3x$   D. $x$
PHẦN II. Câu trắc nghiệm đúng sai.
Câu 1. Cho cấp số nhân $(u_n)$ có $u_1 = 1$ và công bội $q = 2$.
a) $u_2 = 2$.   b) $u_3 = 4$.   c) $u_4 = 6$.   d) Tổng ba số hạng đầu bằng 8.
PHẦN III. Câu trắc nghiệm trả lời ngắn.
Câu 1. Tính $\int_0^1 2f(x)\,dx$ biết $\int_0^1 f(x)\,dx = 3$.

ĐÁP ÁN
PHẦN I: 1.A
PHẦN II: Câu 1: a) Đ  b) Đ  c) S  d) S
PHẦN III: Câu 1: 6
```

- Công thức viết bằng `$...$` hoặc `$$...$$` (LaTeX) hoặc công thức Word (Insert → Equation) trong DOCX.
- Đáp án có thể nằm cuối đề (sau tiêu đề "ĐÁP ÁN"/"BẢNG ĐÁP ÁN"), trong bảng đáp án, hoặc ở file đáp án riêng (`1.C 2.B 3.A`, `Câu 4: 6`…).
- Ghép hợp: `1-b, 2-c, 3-a`. Trả lời ngắn có nhiều đáp án chấp nhận: ngăn cách bằng `;` hoặc `hoặc`.
- Điểm từng câu: ghi `(0,25 điểm)` sau số câu, hoặc đặt hàng loạt trong trình soạn đề.

Ảnh scan/PDF scan đi qua OCR: OCR đọc được chữ và số nhưng **không chuyển công thức toán thành LaTeX**, nên cần kiểm tra lại các câu có công thức
(các câu này được gắn cảnh báo "OCR có thể sai").

### JSON (`vsat-cbt/1`)

Cách nhập chính xác nhất (không cần đoán): ví dụ đầy đủ ở `tests/fixtures/de-mau-minh-hoa.json`.

```json
{
  "format": "vsat-cbt/1",
  "exam": {
    "title": "Tên đề", "subject": "Toán", "examCode": "MH-01", "durationMinutes": 90,
    "settings": {
      "instructions": "Hướng dẫn hiển thị trước khi thi",
      "allowReviewAnswers": true, "allowViewCorrect": true, "allowViewExplanation": true,
      "allowRetake": true, "maxAttempts": 0,
      "rounding": { "decimals": 2, "mode": "half_up" }
    }
  },
  "media": { "do-thi": "data:image/png;base64,..." },
  "questions": [
    { "number": 1, "section": "Phần I", "type": "single_choice", "score": 0.25,
      "content": "Đạo hàm của $y = x^3$ là\n\n![Đồ thị](media:do-thi)",
      "choices": [{ "key": "A", "content": "$3x^2$" }, { "key": "B", "content": "$x^2$" },
                  { "key": "C", "content": "$3x$" }, { "key": "D", "content": "$x$" }],
      "answer": "A", "explanation": "Lời giải (không bắt buộc)" },
    { "number": 2, "type": "true_false", "score": 1,
      "partialCredit": { "mode": "tiers", "tiers": [0, 0.1, 0.25, 0.5, 1] },
      "content": "Cho hàm số $f(x) = x^3 - 3x$.",
      "statements": [{ "key": "a", "content": "..." }, { "key": "b", "content": "..." }],
      "answer": { "a": true, "b": false } },
    { "number": 3, "type": "matching", "score": 1, "partialCredit": { "mode": "proportional" },
      "left": [{ "key": "1", "content": "..." }], "right": [{ "key": "a", "content": "..." }],
      "answer": "1-a" },
    { "number": 4, "type": "short_answer", "score": 0.5, "content": "...",
      "answer": "29", "acceptedAnswers": ["29,0"],
      "gradingRule": { "shortAnswer": { "numeric": true, "tolerance": 0, "decimalCommaEquivalent": true,
                                        "ignoreSpaces": true, "caseSensitive": false } } }
  ]
}
```

- `type`: `single_choice` | `true_false` | `matching` | `short_answer`.
- `partialCredit` (Đúng/Sai, ghép hợp): `none` (đúng hết mới có điểm), `proportional` (chia đều theo số ý đúng),
  `tiers` (`tiers[k]` = điểm khi đúng k ý, theo quy định của đề). Không ghi thì không chấm điểm từng phần.
- Điểm không được tự chia đều: câu không ghi `score` sẽ bị báo thiếu điểm cho tới khi quản trị viên đặt.
- Nhập từ JSON vẫn phải qua bước xác nhận đáp án trước khi xuất bản.

## Kiểm thử

```bash
npm run typecheck   # kiểm tra kiểu cho máy chủ, kiểm thử và giao diện
npm test            # 41 bài kiểm thử trên SQLite
npm run test:pg     # cùng bộ kiểm thử trên PostgreSQL (dùng TEST_DATABASE_URL, hoặc tự dựng cụm PostgreSQL tạm nếu có initdb)
npm run fixtures    # tạo lại các file đề mẫu dùng để kiểm thử (PDF có chữ, PDF scan, DOCX, TXT, PNG)
```

Các file đề kiểm thử đều tự soạn, có đáp án biết trước:

- `tests/import.test.ts` (10 bài): PDF có chữ, PDF scan qua OCR, DOCX có công thức/ảnh/ghép hợp/lời giải, TXT + file đáp án riêng, ảnh PNG,
  JSON, từ chối file sai loại/đổi đuôi/rỗng/quá dung lượng, chặn xuất bản khi chưa xác nhận, API công khai không lộ đáp án, phân quyền.
- `tests/exam-flow.test.ts` (15 bài): chỉ tính giờ sau khi bấm bắt đầu, bấm bắt đầu song song chỉ tạo một lượt, lưu/khôi phục mọi dạng câu,
  thứ tự lưu khi mạng chập chờn, quyền sở hữu bài làm, chấm điểm (đủ, từng phần, nhiều đáp án), nộp song song chỉ một kết quả, hết giờ,
  tự nộp nền, chính sách xem lại, giới hạn làm lại, phiên bản đề, CSRF, cookie, giới hạn đăng nhập.
- `tests/grading.test.ts`, `tests/parsing.test.ts`: kiểm thử đơn vị cho chấm điểm và nhận diện.
- `tests/admin-bootstrap.test.ts`: tạo quản trị viên từ biến môi trường và đặt lại mật khẩu bằng `ADMIN_RESET_PASSWORD`.

## Giới hạn hiện tại

- OCR (ảnh, PDF scan) không nhận diện công thức toán thành LaTeX; cần sửa tay trong trình soạn đề.
- Công thức MathType/Equation 3.0 trong Word là ảnh WMF/EMF: chỉ chuyển sang PNG được khi máy chủ có LibreOffice; nếu không, vị trí đó được đánh dấu để nhập lại bằng LaTeX.
- File `.doc` cũ chỉ đọc được văn bản (không có công thức, hình ảnh) — nên lưu lại thành `.docx`.
- Không dùng dịch vụ AI/OCR bên ngoài: mọi nhận diện chạy trên máy chủ, nên chất lượng phụ thuộc cách trình bày đề.
  Kết quả nhận diện luôn cần quản trị viên kiểm tra trước khi xuất bản.

## Cấu trúc thư mục

```text
server/            Máy chủ Express (app.ts: định tuyến API; index.ts: khởi động)
  db/              Lớp truy cập SQLite/PostgreSQL và lược đồ bảng
  services/        Đăng nhập, đề thi, lượt thi, chấm điểm, nhập đề, ảnh, nhật ký
  parsing/         Đọc PDF/DOCX/DOC/TXT/JSON, OCR, tách câu hỏi và đáp án
  cli/             Lệnh tạo quản trị viên, nạp đề mẫu
shared/            Kiểu dữ liệu và bộ đọc nội dung (văn bản + LaTeX + ảnh + bảng) dùng chung
client/            Giao diện React (trang thí sinh, phòng thi, trang quản trị)
tests/             Kiểm thử và bộ đề mẫu
scripts/           Chạy chế độ phát triển, chạy kiểm thử trên PostgreSQL
```
