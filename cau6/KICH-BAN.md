# Câu 6 · Cốc parabol & chiếc nón nhỏ nhất: kịch bản video, mở đầu, lời giải và mã QR

> Đề: Một chiếc cốc có thiết diện qua trục là parabol, cao h = 10 cm, miệng cốc là hình tròn bán kính R = 4 cm. Úp ngược cốc rồi chụp lên nó một hình nón tròn xoay. Thể tích nhỏ nhất của hình nón úp vừa khít chiếc cốc là bao nhiêu cm³ (làm tròn đến hàng đơn vị)?

**Nguồn đề: Anh Shipper Toán.** Cả hai video đều ghi “Nguồn đề: Anh Shipper Toán” ở góc trên bên phải, hiện suốt video (kể cả lúc hiện mã QR); trang mô phỏng ghi ngay dưới phần giới thiệu.

**Đáp án: V<sub>min</sub> = 90π ≈ 282,74 → 283 cm³.**

| Sản phẩm | Tệp |
| --- | --- |
| **Video đầy đủ 9:16** = mở đầu + lời giải (2:32,0, có hiệu ứng âm thanh + nhạc nền, chưa có giọng đọc) | `cau6-video-day-du.mp4` |
| Đoạn mở đầu video 9:16 (19,2 s, mã QR “nhá hàng” ở cuối đoạn) | `cau6-mo-dau.mp4` |
| Video lời giải 9:16 (2:12,8, **giới thiệu trang web** rồi **mã QR ở cuối video**), xem mục 6 | `cau6-loi-giai.mp4` |
| Trang mô phỏng 3D (mã QR dẫn tới trang này) | `index.html` → https://nguyenhuunhan2009.github.io/Toanhoc/cau6/ |
| Mã QR riêng (đặt vào CapCut, slide, phiếu bài tập…) | `qr-cau6.png` |
| **Lời dẫn TTS cho Vbee — tất cả trong một file:** cách dùng, phần 1 (mở đầu, đặt ở 0:00,1), phần 2 (lời giải, đặt ở 0:20,7), mốc từng câu | `TTS-VBEE.txt` |
| Lời dẫn cho Vbee (một khối liền mạch) / mốc thời gian / phụ đề, bản đầy đủ | `loi-dan-video-day-du-tts.txt`, `moc-thoi-gian-video-day-du.txt`, `cau6-video-day-du.srt` |
| … riêng đoạn mở đầu | `loi-dan-mo-dau-tts.txt`, `moc-thoi-gian-mo-dau.txt`, `cau6-mo-dau.srt` |
| … riêng video lời giải | `loi-dan-loi-giai-tts.txt`, `moc-thoi-gian-loi-giai.txt`, `cau6-loi-giai.srt` |
| Nhạc nền và hiệu ứng tách riêng (để tự trộn với giọng đọc) | `am-thanh/nhac-nen.m4a`, `am-thanh/hieu-ung.m4a` (mở đầu); `am-thanh/nhac-nen-loi-giai.m4a`, `am-thanh/hieu-ung-loi-giai.m4a` (lời giải) |
| Mã dựng video (dựng lại khi đổi lời, đổi mốc) | `nguon/` (xem `nguon/README.md`) |

---

## 1. Lời giải (dùng cho phần sau đoạn mở đầu)

**Bước 1 · Đặt hệ trục.** Cắt cốc và nón bằng mặt phẳng chứa trục. Chọn O là tâm miệng cốc, Oy là trục. Parabol có đỉnh I(0; 10), đi qua A(4; 0):

  (P): y = −(5/8)x² + 10

**Bước 2 · Đường sinh là tiếp tuyến.** Nón úp vừa khít thì đường sinh SB chạm (P) tại M(a; −(5/8)a² + 10), với 0 < a ≤ 4. Tiếp tuyến tại M:

  y = −(5a/4)·x + (5/8)a² + 10

**Bước 3 · Chiều cao và bán kính đáy.** Cho x = 0 rồi y = 0:

  H = (5/8)a² + 10 = 5(a² + 16)/8,  r = (a² + 16)/(2a)

**Bước 4 · Hàm thể tích.**

  V(a) = (1/3)πr²H = (5π/96)·(a² + 16)³/a²,  0 < a ≤ 4

**Bước 5 · Đạo hàm.** Đặt u = a² ∈ (0; 16], f(u) = (u + 16)³/u:

  f′(u) = (u + 16)²(2u − 16)/u² = 0 ⇔ u = 8 ⇔ a = 2√2

f′ < 0 trên (0; 8) và f′ > 0 trên (8; 16], nên f nhỏ nhất tại u = 8: f(8) = 24³/8 = 1728.

**Bước 6 · Kết luận.** V<sub>min</sub> = (5π/96)·1728 = 90π ≈ 282,74 → **283 cm³**. Khi đó H = 15 cm, r = 3√2 ≈ 4,24 cm.

**Casio (MENU 8, chế độ Bảng):** f(X) = 5π(X² + 16)³ ÷ (96X²), Bắt đầu 1, Kết thúc 4, Bước 0,25 → nhỏ nhất ở X = 2,75 (283,04). Thu hẹp 2,7 → 3, bước 0,02 → min ≈ 282,74 tại X ≈ 2,83.

### Ba cái bẫy (dùng làm ba lựa chọn A/B/C ở đoạn mở đầu)

| Lựa chọn | Từ đâu ra | Vì sao sai / đúng |
| --- | --- | --- |
| A. 262 | Nón cao bằng cốc: H = 10, r = 5 → V ≈ 261,8 | Đỉnh cốc chọc thủng nón (cốc nằm ngoài nón từ độ cao 3,6 cm trở lên) |
| B. 283 | a = 2√2 | **Đúng** |
| C. 284 | Thử a nguyên: a = 3 → V ≈ 284,07 | Cực tiểu ở a = 2√2 ≈ 2,83, không phải 3 |

Bẫy thứ tư (khi giảng): cho đáy nón bằng miệng cốc (r = 4) thì buộc a = 4, H = 20, V ≈ 335,1, vẫn chưa nhỏ nhất.

### Ba điều bất ngờ để chốt video

1. Nón nhỏ nhất **cao gấp rưỡi cốc**: H = 15 = 1,5h.
2. Nón chạm cốc **đúng ở nửa chiều cao**: y<sub>M</sub> = 5 = h/2.
3. V<sub>min</sub> = 90π, còn khối cốc (khối parabol) = ½πR²h = 80π, tức **nón nhỏ nhất bằng đúng 9/8 cốc**, và tỉ số 9/8 đúng với **mọi** cốc parabol (thẻ “Đổi chiếc cốc khác” trên trang mô phỏng chứng minh trực quan).

---

## 2. Mở đầu “cực hay và thực tế”: tư duy trước khi dựng

**Người xem:** học sinh 12 ôn thi, gặp bài thực tế đọc dài, khó hình dung.
**Nỗi đau:** không biết vì sao lại là tiếp tuyến, hay bấm máy ra 284 rồi mất điểm vì làm tròn.
**Điều bất ngờ:** nón cao bằng cốc thì **thủng**; nón nhỏ nhất cao **gấp rưỡi**, chạm ở **nửa chiều cao**, bằng **9/8** cốc.

### 6 góc câu hỏi hook (đọc trong 2–3 giây)

| Góc | Câu hook |
| --- | --- |
| 1. Đối lập công sức | “Bấm máy ra 284, giải tay ra 283. Ai đúng?” |
| 2. Bẫy sai lầm | “Đáp án 284 nằm ngay trong đề, và nó sai!” |
| 3. Nghịch lý / phản trực giác | “Cốc cao 10 cm, úp nón cao 10 cm lên… vừa khít không?” |
| 4. Thử thách trực tiếp | “Đoán nhanh: 262, 283 hay 284?” |
| 5. Tình huống thực tế | “Làm nắp giấy chụp ly kem: tốn ít giấy nhất thì nón cao bao nhiêu?” |
| 6. Bí mật rút gọn | “Mọi cốc parabol đều có một con số thần kỳ: 9/8.” |

**Top 2 đã chọn:**
- **Góc 3** làm câu mở (0–3 s): ngắn, ai cũng đoán “vừa”, và hình ảnh nón **bị chọc thủng** trả lời ngay bằng thị giác, cực khó lướt qua.
- **Góc 4** làm câu chốt (12–14,6 s): biến ba bẫy thành ba lựa chọn A/B/C, kéo người xem bình luận trước khi xem lời giải.

### Bảng phân cảnh đoạn mở đầu (đã dựng thành `cau6-mo-dau.mp4`)

| Thời gian | Hình | Chữ trên màn hình | Lời dẫn (Vbee) | Âm thanh |
| --- | --- | --- | --- | --- |
| 0:00 – 3:20 | Bàn gỗ thật, nắng xiên qua rèm (giống ảnh chụp đề). Cốc thủy tinh parabol úp ngược; nón giấy kraft từ từ hạ xuống, máy quay đẩy vào. Hai thước đo “10 cm” hiện bên cốc và bên nón | Gõ chữ: “Cốc cao 10 cm. / Úp nón cao 10 cm lên…” → bật mạnh **“vừa khít không?”** (vàng kim) | Cốc cao mười phân, úp nón cao mười phân lên, vừa khít không? | Tiếng gõ phím, nhịp tim nhanh dần, nền trầm hồi hộp |
| 3:20 – 4:55 | Nón dập xuống, đỉnh cốc **xé toạc giấy**: mép giấy bật ra, mảnh vụn bay, phần cốc lòi ra phát sáng đỏ, khung hình rung. Đóng băng, ngả màu | Bong bóng truyện tranh **RẮC!** → dấu đỏ **THỦNG!** + “Nón cao bằng cốc → thủng ngay!” | Rắc! Thủng luôn! | Xé giấy + “tinh” thủy tinh + BÙM, ù tai |
| 4:55 – 5:15 | Tua ngược kiểu băng VHS: mảnh giấy bay ngược về, nón bay lên | ◀◀ TUA LẠI | — | Tiếng tua băng |
| 5:15 – 7:40 | Chớp sáng, nón chuyển sang chế độ “x-quang” (trong suốt, đường sinh vàng kim, vòng tiếp xúc phát sáng), hạ xuống thành **nón bè** | THỬ LẠI · Nón khác thì sao? Thẻ: NÓN BÈ · **V ≈ 804 cm³** · PHÍ QUÁ! | Nón bè: tám trăm lẻ bốn, phí quá! | Vút + bộ đếm số + ding |
| 7:40 – 9:35 | Nón vươn thành **nón cao**, đáy bằng miệng cốc | Thẻ: NÓN CAO · ĐÁY = MIỆNG CỐC · **V ≈ 335 cm³** · VẪN TO | Nón cao: ba trăm ba mươi lăm. | Vút + bộ đếm |
| 9:35 – 12:20 | Nón co giãn liên tục rồi dừng ở nón đẹp nhất, vòng tiếp xúc nhấp nháy. Đồ thị V(a) tự vẽ, chấm chạy xuống đáy, hiện dấu “?” | **Nón NHỎ NHẤT** úp vừa khít là bao nhiêu? · V = ??? | Vậy nón nhỏ nhất úp vừa khít là bao nhiêu? | Trống nhẹ + “hmm?” |
| 12:20 – 14:75 | Ba thẻ bật lần lượt theo lời đọc | **A 262 · B 283 · C 284** · “Chọn trước, bình luận đáp án ↓” | Hai sáu hai, hai tám ba, hay hai tám tư? | Ba tiếng “pop” |
| 14:75 – 19:20 | Cảnh 3D mờ dần; thẻ kính trượt lên với **mã QR** (mắt định vị viền vàng, biểu tượng cốc + nón ở giữa), tia quét chạy qua mã, khung góc nhấp nháy | MÔ PHỎNG 3D · CÂU 6 · **Tự tay úp nón** *trước khi xem lời giải* · đường dẫn · 3 nhãn “Kéo nón / Xem V đổi ngay / Tìm nón nhỏ nhất” · **Lời giải ngay sau đây ↓** · “Mẹo: chụp màn hình để quét sau” | Quét mã để tự tay úp nón trên mô phỏng ba đê. Lời giải ngay sau đây! | Riser → chuông, tiếng quét, “bíp” |

### Vì sao mở đầu này “thực tế” và giữ chân được

- **Đồ vật thật, ánh sáng thật:** bàn gỗ, nắng xuyên rèm (đúng không khí ảnh chụp đề), cốc thủy tinh khúc xạ, nón giấy kraft có sợi giấy và viền vàng. Người xem nhận ra ngay đây là tình huống có thể làm ở nhà.
- **Trả lời bằng hình trước khi giải thích:** câu “vừa khít không?” được đáp bằng cú **thủng**; tò mò chuyển thành câu hỏi lớn hơn: vậy nón nào mới vừa?
- **Số liệu là bẫy thật của đề:** 262 (nón thủng), 284 (thử a = 3) đều là đáp án học sinh hay chọn, nên ba lựa chọn tạo tranh luận tự nhiên trong bình luận.
- **Mã QR đặt đúng lúc tò mò nhất:** ngay sau câu đố, trước lời giải. Người xem có lý do để quét (tự kéo nón, đoán đáp án) và chụp màn hình lại.

### Muốn thêm cảnh quay thật (tuỳ chọn, rất ấn tượng)

1. Lấy một ly thủy tinh dáng tròn đáy (ly kem, ly rượu vang bỏ chân…) và cuộn một nón giấy kraft cao bằng ly.
2. Quay điện thoại góc thấp ngang mặt bàn, cạnh cửa sổ có rèm để có vệt nắng; bật **slow-motion 120–240 fps**.
3. Ấn nón xuống cho đỉnh ly xé thủng giấy (khoét sẵn đường rạch mờ bên trong để rách đẹp).
4. Trong CapCut: đặt 1–2 giây cảnh thật trước, cắt khớp đúng khung “RẮC!” (giây 3,20) sang bản 3D. Giữ nguyên âm thanh xé giấy của cảnh thật nếu có.

---

## 3. Mã QR cuối đoạn mở đầu: quy tắc để quét được và ấn tượng

- Mã dẫn tới **https://nguyenhuunhan2009.github.io/Toanhoc/cau6/**, mức sửa lỗi **H (~30 %)**, phiên bản 6 (41×41), nên vẫn quét được dù giữa mã có biểu tượng.
- Đã thử giải mã khung hình video bằng ZXing (thư viện giống trình quét của điện thoại) ở cỡ 100 %, 50 %, 25 % và 12 %: **đều đọc đúng**.
- Mã chiếm **khoảng 1/2 chiều ngang** màn hình, nền ngà sáng trên thẻ tối (tương phản cao), có vùng trống quanh mã, đứng yên **≥ 4 giây**.
- Ba mắt định vị giữ **lõi đen**, chỉ viền vàng mảnh (lõi vàng nhạt làm máy quét không nhận ra; đã thử và sửa).
- Tia quét + khung góc nhấp nháy để kéo mắt; dòng “Mẹo: chụp màn hình để quét sau” cho người xem đang dùng chính điện thoại đó.
- **Lưu ý:** trang `cau6/` chỉ chạy trên GitHub Pages sau khi nhánh này được gộp vào nhánh chính. Mở trang lần đầu sẽ tự **diễn cảnh** đúng như video (nón cao 10 cm rơi, thủng, rồi tìm nón nhỏ nhất).
- Đổi địa chỉ: `cd nguon && python3 taoqr.py <địa_chỉ_mới>` rồi dựng lại video và ảnh QR.

---

## 4. Chuỗi câu hỏi dẫn dắt cho phần lời giải (sau mã QR)

| Thời điểm | Câu hỏi giữ nhịp | Dẫn vào |
| --- | --- | --- |
| Khoá dữ kiện | “Nón ‘vừa khít’ nghĩa là chạm cốc ở đâu, chạm thế nào?” | Đường sinh **tiếp xúc** parabol → tiếp tuyến |
| Chuyển bước | “Chỉ một con số a mà quyết định cả chiều cao lẫn bán kính đáy?” | H(a), r(a) → V(a) |
| Gài bẫy (open loop) | “Thử a = 3 ra 284… nhưng khoan, đáp án lại không phải 284!” | Đạo hàm, u = a², a = 2√2 |
| Kích thích bình luận (cuối) | “Nón nhỏ nhất luôn bằng đúng 9/8 cái cốc. Đổi cốc to nhỏ thế nào cũng vậy — bạn tin không? Bình luận nhé!” | Thẻ “Đổi chiếc cốc khác” trên trang mô phỏng |

**Phần lời giải đã dựng thành `cau6-loi-giai.mp4` (xem mục 6).** Các câu hỏi trên đã nằm sẵn trong lời dẫn: “Vừa khít nghĩa là gì?” (Bước 2), “a nhỏ thì nón bè, a lớn thì nón cao” (Bước 4), bẫy 284 ở cảnh Casio, câu 9/8 và lời mời bình luận ở cuối.

**Muốn tự dựng thêm cảnh quay màn hình (tuỳ chọn):** quay màn hình trang mô phỏng ở chế độ ẩn giao diện (`…/cau6/?anh`) hoặc bấm các thẻ “Bước 1 → Bẫy” để có sẵn từng cảnh: *Mặt cắt qua trục* cho bước 1–3, *đồ thị V(a)* cho bước 4–5, *Cận cảnh chỗ tiếp xúc* cho bước 6, nút *Nón cao 10 cm* để nhắc lại cú thủng, thẻ *Casio* cho phần bấm máy.

---

## 5. Gói đăng TikTok

**Tiêu đề (chọn 1):**
1. Úp nón cao 10 cm lên cốc cao 10 cm… THỦNG! Vậy nón nào mới vừa? 🧐
2. 262, 283 hay 284? Bài Toán thực tế 90% bạn chọn sai
3. Chiếc nón nhỏ nhất luôn bằng đúng 9/8 cái cốc — bạn tin không?

**Caption:** Cốc parabol cao 10 cm, miệng bán kính 4 cm. Tìm hình nón nhỏ nhất úp vừa khít. Quét mã QR trong video để tự tay kéo nón trên mô phỏng 3D, rồi bình luận đáp án của bạn trước khi xem lời giải 👇
📌 Nguồn đề: Anh Shipper Toán (nếu kênh có tài khoản TikTok, gắn thẻ @ khi đăng)

**Hashtag:** #toanthucte #toan12 #onthithpt #giaitoan #hinhnon #parabol #daoham #meogiaitoan #hoccungtiktok #LearnOnTikTok

---

## 6. Video lời giải (đã dựng thành `cau6-loi-giai.mp4`) — giới thiệu web + mã QR ở cuối video

Cùng phong cách với đoạn mở đầu (nền tối, chữ vàng kim, parabol hồng, bàn gỗ, cốc thủy tinh, nón x-quang). 1080×1920, 30 khung/giây, 2:12,8. Mọi mốc hình khớp từng câu lời dẫn (nhịp Vbee ≈ 4 âm tiết/giây). Công thức dựng bằng MathJax (chuẩn LaTeX: phân số đứng, chỉ số dưới).

| Thời gian | Cảnh | Hình | Âm thanh |
| --- | --- | --- | --- |
| 0:00 – 0:13 | **Bước 1 · Cắt dọc qua trục** | Thẻ “Lời giải” mở từ nền đen. Mặt phẳng cắt dâng từ mặt bàn qua trục cốc và nón, máy quay xoay về chính diện rồi chuyển liền sang mặt cắt 2D: parabol (cốc), tam giác cân (nón), hệ trục với gốc O ở tâm miệng cốc, đỉnh I(0; 10), A(4; 0). Thẻ: y = 10 − kx² → k = 5/8 → **(P): y = 10 − (5/8)x²** | Vút, nét vẽ, pop, ding |
| 0:13 – 0:26 | **Bước 2 · Vừa khít là gì?** | Nón cao 10 (đỏ) cắt (P) tại (±3,2; 3,6), phần cốc lòi ra nhấp nháy đỏ, dấu **THỦNG!** + rung khung. Tam giác vàng vẽ lại từ điểm tiếp xúc M(a; 10 − 5a²/8). Thẻ: tiếp xúc, **y′(a) = −5a/4** | Đóng dấu, rung, nét vẽ |
| 0:26 – 0:36 | **Bước 3 · H và r** | Tiếp tuyến kéo dài (nét đứt), thước H tới đỉnh S, thước r tới B, nhãn “ví dụ a = 2: H = 12,5; r = 5”. Thẻ: **H = 5(a² + 16)/8**, **r = (a² + 16)/(2a)** | Nét vẽ, pop |
| 0:36 – 0:48 | **Bước 4 · V theo a** | Thẻ V = ⅓πr²H → **V(a) = 5π(a² + 16)³/(96a²)**. Kéo a: 2 → 1,5 (nón bè) → 4 (nón cao) → 2,55; tam giác co giãn theo, đồ thị V(a) sáng dần theo chấm, nhãn “đáy ở đâu?” | Trượt, “hmm?” |
| 0:48 – 1:03 | **Bước 5 · Đạo hàm** | u = a², f(u) = (u + 16)³/u, f′(u) = (u + 16)²(2u − 16)/u², f′ = 0 ⇔ u = 8 ⇔ **a = 2√2**; bảng biến thiên +∞ ↘ **1728** ↗ 2048 | Ding, tick |
| 1:03 – 1:14 | **Kết quả** (3D) | Trở lại bàn gỗ: nón co về đúng nón nhỏ nhất, thước **H = 15**, **r = 3√2**, vòng “chạm ở y = 5”. V<sub>min</sub> = 90π ≈ 282,74 → huy hiệu **283 cm³** + **ĐÁP ÁN B ✓**, tia lấp lánh | Bộ đếm số, kèn, chuông |
| 1:14 – 1:27 | **Kiểm tra bằng Casio** | Máy fx-580VN X: MENU 8, nhập f(X), Start 1 · End 4 · Step 0,25; bảng cuộn tới X = 2,75 (283,0397, tô đậm), hàng X = 3 (284,0705) viền đỏ + dấu **BẪY!** | Tiếng phím, cuộn bảng, đóng dấu |
| 1:27 – 1:35 | **Đừng mắc bẫy** | Ba thẻ: 284 (thử a = 3), 262 (nón cao bằng cốc → thủng), 335 (đáy nón = miệng cốc → quá to); mỗi số bị gạch đỏ, đóng dấu, có hình nhỏ minh hoạ | Đóng dấu + rung |
| 1:35 – 1:44 | **Bất ngờ** (3D) | Thước h, h/2, H = 1,5h; đường nét đứt ở nửa chiều cao; thẻ **V nón = 9/8 × V cốc** (90π = 9/8·80π) với mọi R, h | Lấp lánh nhẹ |
| 1:44 – 2:04 | **Giới thiệu web** · Mô phỏng 3D tương tác | Phông nền **vẫn là căn phòng bàn gỗ** (làm mờ), không dùng nền vũ trụ. Điện thoại trượt lên giữa khung, màn hình là **ảnh chụp thật của trang** với thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/cau6`. Vòng tròn ngón tay thao tác theo lời dẫn: vuốt từ đầu trang xuống khung 3D → ① kéo điểm tiếp xúc a (nón bè ra, cao lên; chú thích hiện **V chạy theo**) → ② chạm đáy đồ thị V(a), a lướt tới 2√2, nhãn “Nhỏ nhất!” sáng lên → ③ bấm “Nón cao 10 cm”, cuộn lên: nón đỏ, dấu **THỦNG NÓN!** + máy rung → ④ kéo chiều cao cốc 10 → 14, ô “tỉ số vẫn là **9/8**” sáng lên → ⑤ chạm các thẻ Bước 5 · Casio · Bẫy | Vút, tiếng chạm, trượt, ding, đóng dấu, lấp lánh; nhạc nền tươi lại |
| 2:04 – 2:12 | **MÃ QR cuối video** | Điện thoại rút lên; thẻ kính trượt lên: MÔ PHỎNG 3D · CÂU 6 · “Mở trang này · *ngay trên điện thoại*”, mã QR (cùng kiểu với đoạn mở đầu), tia quét, khung góc nhấp nháy, đường dẫn, 3 nhãn “Kéo điểm tiếp xúc / Đồ thị V(a) / Thử 3 cái bẫy”, “Đáp án: V<sub>min</sub> = 90π ≈ 283 cm³”, “Bạn chọn đúng chưa? *Bình luận* ↓”, “Mẹo: chụp màn hình để quét sau” | Riser → chuông, tiếng quét, “bíp” |

**Đoạn giới thiệu web:** ảnh màn hình chụp từ chính trang mô phỏng (khổ điện thoại 390 px) bằng `nguon/chup-web.js`, nên mọi con số trên máy là số thật của trang. Khung 3D trên trang đã bỏ lớp chấm sao nền: nền tối trơn, không còn kiểu vũ trụ.

**Mã QR cuối video:** cùng đường dẫn với đoạn mở đầu (`https://nguyenhuunhan2009.github.io/Toanhoc/cau6/`), đứng yên hơn 8 giây (2:04,5 → 2:12,8). Đã giải mã bằng ZXing ở các khung 2:05,5, 2:08, 2:12,5 và khung cuối (bản đầy đủ: 2:24,7, 2:27,2, 2:31,7 và khung cuối), ở cỡ gốc, một nửa và một phần tư: đều đọc đúng.

### Lồng giọng đọc (Vbee) cho video lời giải

1. Dán nguyên `loi-dan-loi-giai-tts.txt` vào Vbee (một khối, tốc độ 1,0), xuất **một** file giọng.
2. CapCut: đặt `cau6-loi-giai.mp4`, kéo file giọng vào, **đầu giọng ở 0:01,5** (lúc hiện “Bước 1 / 5”). Nếu giọng nhanh hoặc chậm hơn, tách giọng theo đoạn trong `moc-thoi-gian-loi-giai.txt` và kéo từng đoạn về đúng mốc.
3. Phụ đề: Chữ → Nhập phụ đề → `cau6-loi-giai.srt`.
4. Âm thanh trong video đã để chừa chỗ cho giọng (nhạc nền khoảng −28 dB). Muốn tự trộn lại: tắt tiếng gốc, dùng `am-thanh/nhac-nen-loi-giai.m4a` và `am-thanh/hieu-ung-loi-giai.m4a`.

### Bản đầy đủ `cau6-video-day-du.mp4`

Mở đầu (0:00 → 0:19,2, mã QR “nhá hàng”) → tối dần → lời giải (0:19,2 → 2:32,0; **giới thiệu web** 2:03,3 → 2:23,8, **mã QR chốt ở cuối**). Lồng giọng bằng `loi-dan-video-day-du-tts.txt` (đầu giọng ở 0:00,1), mốc ở `moc-thoi-gian-video-day-du.txt`, phụ đề `cau6-video-day-du.srt`. Đăng TikTok/Reels dài 2 phút rưỡi vẫn ổn; muốn đăng hai video ngắn thì dùng riêng `cau6-mo-dau.mp4` và `cau6-loi-giai.mp4`.
