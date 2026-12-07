# Câu 6 · Cốc parabol & chiếc nón nhỏ nhất: kịch bản video, mở đầu và mã QR

> Đề: Một chiếc cốc có thiết diện qua trục là parabol, cao h = 10 cm, miệng cốc là hình tròn bán kính R = 4 cm. Úp ngược cốc rồi chụp lên nó một hình nón tròn xoay. Thể tích nhỏ nhất của hình nón úp vừa khít chiếc cốc là bao nhiêu cm³ (làm tròn đến hàng đơn vị)?

**Đáp án: V<sub>min</sub> = 90π ≈ 282,74 → 283 cm³.**

| Sản phẩm | Tệp |
| --- | --- |
| Đoạn mở đầu video 9:16 (19,2 s, có hiệu ứng âm thanh + nhạc nền, chưa có giọng đọc) | `cau6-mo-dau.mp4` |
| Trang mô phỏng 3D (mã QR dẫn tới trang này) | `index.html` → https://nguyenhuunhan2009.github.io/Toanhoc/cau6/ |
| Mã QR riêng (đặt vào CapCut, slide, phiếu bài tập…) | `qr-cau6.png` |
| Lời dẫn cho Vbee (một khối liền mạch) / mốc thời gian / phụ đề | `loi-dan-mo-dau-tts.txt`, `moc-thoi-gian-mo-dau.txt`, `cau6-mo-dau.srt` |
| Nhạc nền và hiệu ứng tách riêng (để tự trộn với giọng đọc) | `am-thanh/nhac-nen.m4a`, `am-thanh/hieu-ung.m4a` |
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

**Gợi ý dựng phần lời giải (60–75 s):** quay màn hình trang mô phỏng ở chế độ ẩn giao diện (`…/cau6/?anh`) hoặc bấm các thẻ “Bước 1 → Bẫy” để có sẵn từng cảnh: *Mặt cắt qua trục* cho bước 1–3, *đồ thị V(a)* cho bước 4–5, *Cận cảnh chỗ tiếp xúc* cho bước 6, nút *Nón cao 10 cm* để nhắc lại cú thủng, thẻ *Casio* cho phần bấm máy.

---

## 5. Gói đăng TikTok

**Tiêu đề (chọn 1):**
1. Úp nón cao 10 cm lên cốc cao 10 cm… THỦNG! Vậy nón nào mới vừa? 🧐
2. 262, 283 hay 284? Bài Toán thực tế 90% bạn chọn sai
3. Chiếc nón nhỏ nhất luôn bằng đúng 9/8 cái cốc — bạn tin không?

**Caption:** Cốc parabol cao 10 cm, miệng bán kính 4 cm. Tìm hình nón nhỏ nhất úp vừa khít. Quét mã QR trong video để tự tay kéo nón trên mô phỏng 3D, rồi bình luận đáp án của bạn trước khi xem lời giải 👇

**Hashtag:** #toanthucte #toan12 #onthithpt #giaitoan #hinhnon #parabol #daoham #meogiaitoan #hoccungtiktok #LearnOnTikTok
