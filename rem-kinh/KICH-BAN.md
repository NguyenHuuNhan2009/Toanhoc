# Rèm kính ô tô: kịch bản video (clip gốc → khoang xe 3D → lời giải → trang web 3D)

> **Đề (thẻ “BÀI TOÁN” trong video gốc của @hoctoan_ngochuyenlb, TikTok):** Trong mặt phẳng kính, coi kính sau là hình phẳng giới hạn bởi cạnh đáy dài 120 cm và một cung parabol có đỉnh cách cạnh đáy 40 cm, trục đối xứng vuông góc với cạnh đáy. Rèm kéo từ cạnh đáy lên, mép trên của rèm luôn song song với cạnh đáy và chuyển động với vận tốc v(t) = 10 − 1,25t (cm/s), t ∈ [0; 8], trong đó t (giây) là thời gian tính từ lúc bấm nút. Tại t = 8 thì rèm vừa chạm đỉnh kính và dừng lại (tham khảo hình vẽ).
> Hỏi sau bao nhiêu giây kể từ lúc bấm nút thì rèm che được đúng một nửa diện tích kính (kết quả làm tròn đến hàng phần trăm)?

**Nguồn:** đề và video gốc của **@hoctoan_ngochuyenlb** (TikTok). 11 giây đầu video là clip gốc, giữ nguyên tiếng (mẹ nhờ bé Bon bấm nút rèm, cô giáo chỉ cho các bạn thấy rèm chạy nhanh rồi chậm dần); suốt video góc trên bên phải ghi “Nguồn đề & video gốc: @hoctoan_ngochuyenlb”, cuối video ghi lại một lần nữa. Góc trên bên trái là logo và tên **Nguyễn Hữu Nhân** (lời giải, mô phỏng, video).

**Đáp án: t = 8(1 − 1/∛2) ≈ 1,6504 s → 1,65 s.** Lúc đó mép rèm cao h = 40 − 40/∛4 ≈ 14,80 cm, v ≈ 7,94 cm/s, phần đã che = phần còn hở = 1600 cm². Bốn lựa chọn A 1,48 s · **B 1,65 s** · C 2,34 s · D 4,00 s là cách đặt câu đố của video (ba phương án sai là ba bẫy thật).

| Sản phẩm | Tệp |
| --- | --- |
| Video 9:16 chưa có giọng (1080×1920, 30 khung/giây, 3:16,0; tiếng gốc của clip + nhạc nền + hiệu ứng) | `rem-kinh-video.mp4` |
| Trang mô phỏng 3D tương tác (cuối video giới thiệu trang này, **không dùng mã QR**: hiện địa chỉ để gõ) | `index.html` → https://nguyenhuunhan2009.github.io/Toanhoc/rem-kinh/ |
| Lời dẫn cho Vbee (một khối liền mạch, chữ Latin đã viết lại theo cách đọc) | `loi-dan-video-tts.txt` |
| Lời đọc từng câu kèm mốc bắt đầu và chỗ trống (để căn giọng từng câu) | `loi-dan-tung-cau.txt` |
| Phụ đề **lời đọc** cho Vbee (lồng tiếng theo phụ đề: mỗi câu một khung giờ khớp hình, chữ đã viết lại theo cách đọc) | `loi-dan-vbee.srt` |
| Mốc thời gian từng câu / phụ đề | `moc-thoi-gian-video.txt`, `rem-kinh-video.srt` |
| Nhạc nền và hiệu ứng tách riêng (để tự trộn với giọng đọc; tiếng gốc của clip nằm trong phần hiệu ứng) | `am-thanh/nhac-nen.m4a`, `am-thanh/hieu-ung.m4a` |
| Ảnh bìa video / ảnh xem trước trang | `rem-kinh-poster.jpg`, `rem-kinh-mo-phong.jpg` |
| Mã dựng video (dựng lại khi đổi lời, đổi mốc) | `nguon/` (xem `nguon/README.md`) |

---

## 1. Lời giải

**Bước 1 · Độ cao mép rèm.** Mép rèm luôn song song cạnh đáy nên vị trí tấm rèm chỉ cần một số: độ cao h(t) (cm) của mép rèm. Quãng đường là tích phân của vận tốc:
  h(t) = ∫₀ᵗ (10 − 1,25s) ds = **10t − 0,625t²**.
Kiểm tra: h(8) = 80 − 40 = 40 cm (chạm đỉnh kính) và v(8) = 0 — rèm **dừng thật êm**, đúng như clip.

**Bước 2 · Diện tích ô kính.** Gốc O ở trung điểm cạnh đáy, Oy là trục đối xứng. Cung parabol đỉnh (0; 40), qua (±60; 0): **y = 40 − x²/90**.
  S = ∫₋₆₀⁶⁰ (40 − x²/90) dx = **3200 cm²** (khớp S = ⅔·120·40). Một nửa kính là **1600 cm²**.

**Bước 3 · Phần kính còn hở là một “parabol con”.** Khi mép rèm ở độ cao h, phần kính phía trên rèm vẫn là một hình parabol cùng đỉnh, cao 40 − h, nửa bề ngang a = √(90(40 − h)) (cao × k thì rộng × √k, diện tích × k^{3/2}):
  S<sub>hở</sub> = ∫₋ₐᵃ (40 − h − x²/90) dx = ⁴⁄₃·a·(40 − h) = **3200·((40 − h)/40)^{3/2}**.
Mà 40 − h(t) = 40 − 10t + 0,625t² = **0,625(8 − t)²**, nên (40 − h)/40 = (1 − t/8)² và
  **S<sub>hở</sub>(t) = 3200(1 − t/8)³**.

**Bước 4 · Che đúng nửa.**
  3200(1 − t/8)³ = 1600 ⇔ (1 − t/8)³ = ½ ⇔ **t = 8(1 − 1/∛2) ≈ 1,6504 s ≈ 1,65 s**.
Mép rèm lúc đó mới cao 14,80 cm — **chưa tới 37% chiều cao** — mà đã che đúng nửa kính: phần dưới ô kính rộng nhất, lại được rèm quét qua lúc còn chạy nhanh.

**Casio (fx-580VN X), SOLVE:** MENU 1, nhập **10X − 0,625X² = 40 − 40 ÷ ∛4** (dấu = là ALPHA CALC), SHIFT CALC, cho X = 0 → **X = 1,650395792** (L − R = 0). Cho máy dò từ X = 10 thì ra X ≈ 14,34960421 — **loại**, vì t ∈ [0; 8]. (Cách 2, MENU 8 Bảng: f(X) = 3200(1 − X ÷ 8)³ là phần còn hở, 1,6 → 1,7 bước 0,01: f đi qua 1600 giữa 1,65 (1600,3) và 1,66 (1592,8), sát 1,65 hơn.)

### Ba cái bẫy (ba phương án sai của câu đố)

| Đáp án | Từ đâu ra | Vì sao sai / đúng |
| --- | --- | --- |
| A. 1,48 s | Coi rèm chạy đều 10 cm/s: 14,80 ÷ 10 | Rèm **chậm dần**, lúc 1,48 s mới che **45,9%** |
| **B. 1,65 s** | (1 − t/8)³ = ½ | **Đúng** |
| C. 2,34 s | Rèm lên nửa chiều cao: h = 20 ⇔ t = 8 − 4√2 | Nửa dưới ô kính **rộng hơn** nửa trên: đã che 1 − (½)^{3/2} ≈ **64,6%** |
| D. 4,00 s | “Nửa thời gian thì che nửa kính” | Rèm đi nhanh lúc đầu (4 s đầu đã lên 30 cm): đã che 1 − (½)³ = **87,5%** |

---

## 2. Tư duy mở đầu

**Người xem:** học sinh 12 ôn thi, đã biết tích phân nhưng ít khi thấy nó “sống” trong một chuyện thật.
**Nỗi đau:** chia đôi thời gian (4 s), chia đôi chiều cao (2,34 s), quên rằng vận tốc giảm dần (1,48 s).
**Điều bất ngờ:** clip thật trên TikTok — một cái rèm ô tô ai cũng từng thấy — chứa đúng một bài tích phân hai lớp; và rèm mới lên chưa tới 37% chiều cao đã che xong nửa kính.

| Góc hook | Câu hook |
| --- | --- |
| 1. Từ clip thật | Cô giáo trong clip: “Rèm của xe lúc đầu chạy rất nhanh, càng lên cao thì càng chậm dần… rồi dừng lại, thật là êm!” |
| 2. Phóng vào thế giới 3D | Khung hình dừng, máy quay lao vào ô kính sau, hóa thành khoang xe 3D như thật |
| 3. Thử thách trực tiếp | “Sau bao nhiêu giây thì rèm che ĐÚNG MỘT NỬA ô kính?” (rèm dừng đúng 50%, đồng hồ bị che “?,??”) |
| 4. Bẫy sai lầm | “Bốn giây ư? Sai xa rồi!” (tua nhanh tới 4 s: đã che 87,5%, dấu SAI!) |

**Đã chọn:** cả bốn, nối liền trong 23 giây đầu: clip thật giữ người xem quen mặt, cú phóng vào 3D tạo bất ngờ, câu hỏi + bẫy 4 giây giữ người xem ở lại xem lời giải; câu đố A/B/C/D đặt ngay sau đề để kéo bình luận.

---

## 3. Bảng phân cảnh (đã dựng thành `rem-kinh-video.mp4`, 3:16,0)

Từ giây 12,6 đều là hình dựng bằng máy (Three.js + canvas 2D), mỗi mốc hình khớp từng câu lời dẫn (nhịp Vbee ≈ 4 âm tiết/giây). Màu: phần rèm đã che vàng cam, phần kính còn hở xanh trời, viền kính vàng nhạt, vận tốc tím nhạt, bẫy đỏ cam, đúng xanh lá.

| Thời gian | Cảnh | Hình và chữ | Âm thanh |
| --- | --- | --- | --- |
| 0:00 – 0:10,4 | **Clip gốc** | Clip của @hoctoan_ngochuyenlb nguyên vẹn, phụ đề lời thoại (“Bon ơi, nắng chói, con bấm nút rèm cho mẹ!” · “Vâng ạ!” · “Đấy, các em nhìn cái rèm này” · “Rèm của xe lúc đầu chạy rất nhanh / và càng lên cao thì càng chậm dần” · “Rồi dừng lại, thật là êm!”), viên “VIDEO GỐC · TIẾNG GỐC” | Tiếng gốc của clip |
| 0:10,4 – 0:12,9 | **Dừng hình → phóng vào kính** | Khung hình dừng (nảy nhẹ, nhạt màu), viền vàng vẽ dần quanh ô kính sau + viên “Ô KÍNH SAU”; máy quay phóng vào ô kính (nhòe theo hướng phóng), chớp sáng → hòa vào khoang xe 3D, máy quay sát ô kính rồi lùi về ghế sau | Màn trập, gió hút dâng lên, chớp, **bùm** — nhạc vào |
| 0:12,9 – 0:23,0 | **Mở đầu 3D** | “VÀO MÔ PHỎNG 3D”. Ngón tay bấm nút rèm trên cửa, rèm lưới chạy lên **nhanh rồi chậm dần** (mũi tên v, bảng THỜI GIAN · TỐC ĐỘ RÈM · ĐÃ CHE KÍNH), chữ “Rèm chạy NHANH rồi CHẬM DẦN · ô kính hẹp dần lên đỉnh”; tua lại; “Sau bao nhiêu giây rèm che **ĐÚNG MỘT NỬA** ô kính?” — rèm dừng đúng 50% (đồng hồ che “?,??”, hai viên “còn hở 50% / đã che 50%”); “**4 giây?** nửa thời gian thì che nửa kính?” → tua nhanh tới 4 s: **87,5%**, dấu **SAI!** | Tiếng bấm nút, mô-tơ rèm (cao độ theo tốc độ), tua lại, tiếng dừng, ù khoang xe, đóng dấu |
| 0:23,0 – 0:44,3 | **Đề bài** | Thẻ đề lấy từ clip gốc, bút dạ quang tô từng ý đúng lúc đọc; nhìn thẳng ô kính: cạnh đáy vẽ dần + “120 cm”, cung parabol vẽ dần + “40 cm”; bấm nút, rèm chạy với bảng t · h · v, mũi tên v; “t = 8 s · chạm đỉnh, dừng”; cả ô kính sáng lên, “che ½ diện tích: t = ?”; thẻ tóm tắt ba dòng | Giấy, bút dạ, nét vẽ, mô-tơ rèm, ding |
| 0:44,3 – 0:51,7 | **Bạn chọn?** | Bốn thẻ bật theo lời đọc: **A 1,48 s · B 1,65 s · C 2,34 s · D 4,00 s**, viên “BÌNH LUẬN” | Bốn tiếng pop |
| 0:51,7 – 1:07,9 | **Bước 1 · Độ cao mép rèm** | Rèm chạy, dấu song song mép rèm ∥ cạnh đáy, mũi tên h; đồ thị v–t: diện tích dưới đường thẳng = quãng đường (= h, chạy theo); thẻ h(t) = ∫v = 10t − 0,625t²; h(8) = 40, v(8) = 0 | Mô-tơ rèm, nét vẽ, ding |
| 1:07,9 – 1:24,5 | **Bước 2 · Diện tích ô kính** | Rèm hạ; trục Ox, Oy vẽ dần, nhãn −60, 60, (0; 40), y = 40 − x²/90; **S = 3200 cm²**, **½S = 1600 cm²** | Nét vẽ, lấp lánh, ding |
| 1:24,5 – 1:47,5 | **Bước 3 · Phần kính còn hở** | Phần hở tô xanh, nhãn “40 − h”; một parabol con co giãn trượt khớp (chip “cao × k, rộng × √k ⇒ S × k^{3/2}”); viên S<sub>hở</sub> chạy số khi rèm lên xuống; thẻ S<sub>hở</sub> = 3200((40 − h)/40)^{3/2} = 3200(1 − t/8)³ | Biến hình, mô-tơ rèm, ding |
| 1:47,5 – 2:08,0 | **Bước 4 · Che đúng nửa** | (1 − t/8)³ = ½ ⇔ t = 8(1 − 1/∛2); rèm chạy tới đúng 1,65 s, hai viên diện tích cùng về **1600 cm²** và chuyển xanh, dấu **ĐÚNG MỘT NỬA!**; vạch “≈ 37%” chiều cao | Mô-tơ rèm, đóng dấu, lấp lánh |
| 2:08,0 – 2:23,0 | **Casio fx-580VN X** | Màn hình MENU → 1: Calculate, gõ từng phím 10X − 0.625X² = 40 − 40/∛4, SHIFT CALC (Solve for X), X = 0 → **1.650395792**, L − R = 0; dò từ X = 10 → 14.34960421 gạch đỏ “loại: t ∉ [0; 8]” | Tiếng phím, ding, buzz |
| 2:23,0 – 2:31,1 | **Kết quả** | Góc ghế sau, bấm nút, rèm dừng ở 1,65 s; “Sau **≈ 1,65 giây** rèm che đúng một nửa ô kính”; hai viên 1600 cm²; **ĐÁP ÁN B** | Mô-tơ rèm, chuông, kèn |
| 2:31,1 – 2:51,6 | **Ba cái bẫy** | Mỗi bẫy rèm chạy tới đúng thời điểm đó, vạch xanh “đúng: 14,80 cm” để so: **4 s → 87,5%**, **2,34 s → 64,6%**, **1,48 s → 45,9%**, mỗi thẻ một dấu **≠ 50%** | Mô-tơ rèm, đóng dấu, rung khung |
| 2:51,6 – 3:07,8 | **Giới thiệu web** | Điện thoại giữa khung, màn hình là **ảnh chụp thật của trang** (thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/rem-kinh`). Ngón tay: vuốt xuống khung 3D → ① kéo thanh thời gian 0 → 1,65 s (chú thích t, % che chạy theo), trang đóng dấu “ĐÚNG MỘT NỬA!” → ② mở “Góc nhìn”, bấm “Nhìn thẳng kính” → ③ cuộn tới lời giải từng bước, chạm thẻ Casio, Bẫy | Vút, tiếng chạm, trượt, ding |
| 3:07,8 – 3:16,0 | **Cuối video (không mã QR)** | Thẻ kính “Tự tay bấm nút rèm *ngay trên điện thoại*”, ảnh trang trong khung trình duyệt, **địa chỉ gõ từng chữ** (`nguyenhuunhan2009.github.io` / `/Toanhoc/rem-kinh`), ba nhãn “Bấm nút rèm · Kéo thời gian · Tô phần che”, “Đáp án: t ≈ 1,65 s (B)”, “Bạn chọn đúng chưa? Bình luận ↓”, dòng “Đề + video gốc: @hoctoan_ngochuyenlb (TikTok)” | Tiếng gõ phím, riser → chuông |

### Vì sao không dùng mã QR

Người xem đang xem video **trên chính điện thoại**, không quét được mã trên màn hình của mình. Cuối video vì vậy hiện **địa chỉ ngắn, chữ to, gõ từng chữ** cùng ảnh trang thật, đủ lâu để chụp màn hình; khi đăng thì dán thêm đường dẫn vào phần mô tả / bình luận ghim.

---

## 4. Lồng giọng đọc (Vbee)

1. Dán nguyên `loi-dan-video-tts.txt` vào Vbee (một khối, tốc độ 1,0), xuất **một** file giọng.
2. CapCut: đặt `rem-kinh-video.mp4`, kéo file giọng vào, **đầu giọng ở 0:13,6** (lúc khoang xe 3D hiện chữ “Rèm chạy nhanh rồi chậm dần…”). 11 giây đầu là clip gốc, đã có tiếng gốc: đừng đặt giọng đè lên. Nếu giọng nhanh hoặc chậm hơn, tách giọng theo đoạn trong `moc-thoi-gian-video.txt` (mỗi cảnh một mốc) và kéo từng đoạn về đúng mốc; muốn khớp từng câu thì dùng `loi-dan-tung-cau.txt`.
   Vbee giới hạn số ký tự mỗi lần chuyển thì cắt theo dòng trống: mỗi đoạn là một cảnh, mốc đầu đoạn ở `moc-thoi-gian-video.txt`.
3. Phụ đề: Chữ → Nhập phụ đề → `rem-kinh-video.srt` (clip gốc đã có phụ đề lời thoại vẽ sẵn trong hình).

**Cách nhanh hơn (nếu Vbee của bạn có lồng tiếng từ file phụ đề .srt):** tải lên `loi-dan-vbee.srt` thay cho bước 1–2. File này có 40 câu, chữ đã viết theo cách đọc (khác `rem-kinh-video.srt` là phụ đề để hiển thị, có ký hiệu toán), mỗi câu nằm trong khung giờ từ mốc của nó tới ngay trước câu sau, nên giọng xuất ra đã khớp hình từ giây 0 (13,6 giây đầu im lặng). Đặt file giọng ở 0:00 trong CapCut, hoặc chạy `python3 nguon/chen-giong.py giong.mp3`.
4. Âm thanh trong video đã chừa chỗ cho giọng. Muốn tự trộn lại: tắt tiếng gốc, dùng `am-thanh/nhac-nen.m4a` và `am-thanh/hieu-ung.m4a` (tiếng gốc của clip nằm trong `hieu-ung.m4a`).
   Hoặc để máy trộn: một file giọng dài đúng 3:16,0 (13,6 giây đầu im lặng) → `python3 nguon/chen-giong.py giong.mp3` → `rem-kinh-video-long-tieng.mp4`.

**Đã làm: `rem-kinh-video-long-tieng.mp4`** — giọng Vbee dán nguyên khối (3:01) + hai bản nhạc người dùng gửi, bỏ nhạc nền tổng hợp: `python3 nguon/long-tieng.py giong.mp3 nhac-1.mp3 nhac-2.mp3 --bo=68.16-71.43,142.16-145.43` (`--bo` cắt hai câu quảng cáo “Vbee.vn, giải pháp Text to Speech hàng đầu Việt Nam” mà Vbee miễn phí chèn vào file giọng). Máy tách giọng thành 40 câu theo chỗ ngắt, đặt mỗi câu đúng lúc cảnh của nó hiện (câu dài thì rút chỗ ngắt, đọc nhanh tối đa 12 %; mốc từng câu ghi ở `nguon/long-tieng-moc.txt`). Nhạc 1 vào đúng phách mạnh ở cú “bùm” vào khoang 3D (12,6 s), nhạc 2 nối êm lúc nhạc 1 hết và “drop” đúng lúc vào cảnh Casio (2:08), cuối video nhạc 1 trở lại rồi tắt dần; nhạc tự hạ khi có lời.

---

## 5. Gói đăng TikTok / Reels / Shorts

**Tiêu đề (chọn 1):**
1. Rèm ô tô chạy nhanh rồi chậm dần: bao nhiêu giây thì che nửa kính? 🚗
2. 4 giây là SAI! Bài tích phân rèm kính ô tô nhiều bạn chọn nhầm
3. Từ clip thật vào khoang xe 3D: rèm che nửa kính sau 1,65 giây

**Caption:** Kính sau cạnh đáy 120 cm, mép trên là cung parabol cao 40 cm. Rèm điện chạy với v(t) = 10 − 1,25t (cm/s), giây thứ 8 chạm đỉnh thì dừng. Sau bao nhiêu giây rèm che đúng nửa kính? Bình luận đáp án của bạn 👇 Tự tay bấm nút rèm, kéo thời gian, xem phần che trên mô phỏng 3D: nguyenhuunhan2009.github.io/Toanhoc/rem-kinh
🎬 Đề + video gốc: @hoctoan_ngochuyenlb

**Hashtag:** #toanthucte #toan12 #tichphan #ungdungtichphan #onthithpt #giaitoan #meogiaitoan #hoccungtiktok #LearnOnTikTok
