# Câu 6 · Bắc cầu qua sông: kịch bản video (sách → con sông → lời giải → trang web 3D)

> **Đề (Câu 6, sách *Skill Toán Thực Tế – Hàm Số và Vecto*):** Anh Shiper Toán có mảnh vườn S₁ và S₂ được đặt trong hệ trục tọa độ Oxy như hình vẽ bên dưới, đơn vị trên mỗi trục là 10 m và nằm cạnh bên một con sông được tạo thành bởi đồ thị của hai hàm số y = f(x) và y = f(x) + 2. Biết rằng hàm số y = f(x) là hàm số bậc ba; B(a; 10) là một điểm cực đại của hàm số y = f(x) + 2 và AB song song với trục hoành. Anh Shiper muốn xây một cây cầu để nối hai mảnh vườn này. Tính độ dài ngắn nhất của cây cầu (kết quả làm tròn đến hàng phần trăm).

**Sách:** *Skill Toán Thực Tế – Hàm Số và Vecto*, tác giả **Lê Văn Chiến (Anh Shiper Toán)**, **NXB Dân Trí**. Video chỉ nêu những gì in trên bìa: “Rèn kỹ năng giải toán thực tế”, “Nhiều dạng bài tập có lời giải chi tiết”, “Ứng dụng trong học tập và cuộc sống”. Góc trên bên phải video ghi “Nguồn đề: Anh Shiper Toán” suốt video.

**Đáp án: PQ<sub>min</sub> ≈ 0,33167 đơn vị ≈ 3,3167 m → 3,32 m.** Sách hỏi trả lời ngắn; bốn lựa chọn A 20 m · B 3,29 m · **C 3,32 m** · D 3,41 m là cách đặt câu đố của video (ba phương án sai là ba bẫy thật), không phải của sách.

| Sản phẩm | Tệp |
| --- | --- |
| **Video 9:16 có giọng đọc** (giọng Vbee kèm nhạc nền của bạn, hiệu ứng của video; dùng bản này để đăng) | `cay-cau-video-long-tieng.mp4` |
| Video 9:16 chưa có giọng (1080×1920, 30 khung/giây, 3:09,6; nhạc nền + hiệu ứng) | `cay-cau-video.mp4` |
| Trang mô phỏng 3D tương tác (cuối video giới thiệu trang này, **không dùng mã QR**: hiện địa chỉ để gõ) | `index.html` → https://nguyenhuunhan2009.github.io/Toanhoc/cay-cau/ |
| Lời dẫn cho Vbee (một khối liền mạch, chữ Latin đã viết lại theo cách đọc) | `loi-dan-video-tts.txt` |
| Lời đọc từng câu kèm mốc bắt đầu và chỗ trống (để căn giọng từng câu) | `loi-dan-tung-cau.txt` |
| Mốc thời gian từng câu / phụ đề | `moc-thoi-gian-video.txt`, `cay-cau-video.srt` |
| Nhạc nền và hiệu ứng tách riêng (để tự trộn với giọng đọc) | `am-thanh/nhac-nen.m4a`, `am-thanh/hieu-ung.m4a` |
| Ảnh bìa video / ảnh xem trước trang | `cay-cau-poster.jpg`, `cay-cau-mo-phong.jpg` |
| Mã dựng video (dựng lại khi đổi lời, đổi mốc) | `nguon/` (xem `nguon/README.md`) |

---

## 1. Lời giải

**Bước 1 · Tìm f.** Bờ dưới y = f(x) tiếp xúc Ox tại O (nghiệm kép x = 0) và cắt Ox tại x = 3, nên **f(x) = k·x²(x − 3)** (sách gọi hệ số là a; video gọi k cho khỏi trùng với a trong B(a; 10)). Bờ trên g(x) = f(x) + 2.
f′(x) = 3kx² − 6kx = 3kx(x − 2) = 0 ⇔ x = 0 hoặc x = 2. B là cực đại của bờ trên và nằm bên phải O nên **a = 2**; g(2) = −4k + 2 = 10 ⇒ **k = −2**, **f(x) = −2x³ + 6x²**.

**Bước 2 · Tâm đối xứng K.** f″(x) = −12x + 12 = 0 ⇔ x = 1: điểm uốn **I(1; 4)** của bờ dưới, **J(1; 6)** của bờ trên, trung điểm **K(1; 5)**. Vì f(1 + u) = 4 + 6u − 2u³ nên
  f(1 + u) + g(1 − u) = (4 + 6u − 2u³) + (6 − 6u + 2u³) = 10,
tức điểm (1 + u; f(1 + u)) của bờ dưới đối xứng qua K với điểm (1 − u; g(1 − u)) của bờ trên: **xoay con sông 180° quanh K, hai bờ đổi chỗ, trùng khít**.

**Bước 3 · Cầu ngắn nhất đi qua K.** Gọi P(p; f(p)) trên bờ dưới, Q(q; g(q)) trên bờ trên. Cầu PQ ngắn nhất phải **vuông góc với cả hai bờ**, nên tiếp tuyến tại P, Q song song:
  f′(p) = f′(q) ⇔ −6p² + 12p = −6q² + 12q ⇔ **(p − q)(p + q − 2) = 0**.
- p = q: cầu thẳng đứng, luôn dài 2 đơn vị = 20 m (chỉ vuông góc bờ ở hai khúc x = 0, x = 2, nơi sông rộng nhất).
- **p + q = 2:** trung điểm PQ có hoành độ 1, tung độ [f(p) + f(2 − p) + 2]/2 = (8 + 2)/2 = 5 — chính là **K**.

**Bước 4 · Tìm giá trị nhỏ nhất.** PQ = 2·KP với P trên bờ dưới. Đặt P(1 + t; 4 + 6t − 2t³):
  KP² = h(t) = t² + (2t³ − 6t + 1)²,  h′(t) = 0 ⇔ 12t⁵ − 48t³ + 6t² + 37t − 6 = 0 ⇒ t ≈ 0,16346,
KP ≈ 0,165837 ⇒ **PQ<sub>min</sub> = 2·KP ≈ 0,331673 đơn vị ≈ 3,3167 m ≈ 3,32 m**.
Chân cầu: P(1,163; 4,972), Q(0,837; 5,028). Cầu chạy gần như hướng đông – tây, còn lòng sông quanh K chảy gần như bắc – nam (hệ số góc 6), nên cầu thẳng bắc – nam rất “xiên”.

**Casio (fx-580VN X), chế độ Bảng:** MENU 8, nhập thẳng độ dài cầu theo mét **f(X) = 20√(X² + (2X³ − 6X + 1)²)**, Bắt đầu 0,1 · Kết thúc 0,25 · Bước 0,005 → nhỏ nhất tại **X = 0,165: 3,321771 ≈ 3,32**. (Trang mô phỏng thu hẹp thêm: 0,16 → 0,17 bước 0,001 cho 3,3172 tại X = 0,163; vẫn làm tròn 3,32. Bước 0,01 thì bảng chỉ thấy 3,342 tại 0,16 — bước quá thưa dễ làm tròn sai.)

### Ba cái bẫy (ba phương án sai của câu đố)

| Đáp án | Từ đâu ra | Vì sao sai / đúng |
| --- | --- | --- |
| A. 20 m | Lấy hiệu g(x) − f(x) = 2 rồi nhân 10 | Đó là cầu **thẳng đứng** (bắc – nam): **xiên** so với dòng sông |
| B. 3,29 m | Coi hai bờ là hai tiếp tuyến song song tại I, J (hệ số góc 6): d = 2/√37 ≈ 0,3288 | Bờ thật **cong ra xa** tiếp tuyến, cầu thật dài hơn |
| **C. 3,32 m** | t ≈ 0,16346, PQ = 2·KP | **Đúng** |
| D. 3,41 m | Đặt chân cầu ngay tại điểm uốn I rồi tìm cầu ngắn nhất từ I | Chân cầu ở I **chưa phải ngắn nhất** (P tối ưu lệch khỏi I khoảng 1,6 m) |

---

## 2. Tư duy mở đầu

**Người xem:** học sinh 12 ôn thi, gặp bài toán thực tế có đồ thị, dễ “đọc số” mà không hình dung được.
**Nỗi đau:** lấy luôn hiệu hai hàm (20 m), xấp xỉ bờ bằng đường thẳng (3,29 m), không biết vì sao cầu ngắn nhất đi qua K.
**Điều bất ngờ:** hình vẽ trong sách vẽ đúng tỉ lệ chính là **một con sông thật** rộng 20 m theo hướng bắc – nam, nhưng chỗ uốn lại chỉ rộng hơn 3 m, và con sông có **tâm đối xứng**: xoay 180° quanh K thì hai bờ trùng khít.

| Góc hook | Câu hook |
| --- | --- |
| 1. Bất ngờ hình ảnh | “Con sông này chính là đồ thị của một hàm số bậc ba!” |
| 2. Thử thách trực tiếp | “Bắc cầu chỗ nào thì ngắn nhất?” |
| 3. Bẫy sai lầm | “Hai bờ cách nhau đúng 2 đơn vị… nhưng cầu ngắn nhất đâu phải 20 m!” |
| 4. Bốn lựa chọn | “20 m, 3,29 m, 3,32 m hay 3,41 m?” |

**Đã chọn:** góc 1 + 2 làm câu mở (0–7 s, hình con sông thật hóa thành đồ thị, cây cầu trượt dọc sông, số đo nhảy liên tục), góc 4 làm câu đố trước lời giải (kéo người xem bình luận).

---

## 3. Bảng phân cảnh (đã dựng thành `cay-cau-video.mp4`, 3:09,6)

Đều là hình dựng bằng máy (Three.js + canvas 2D), mỗi mốc hình khớp từng câu lời dẫn (nhịp Vbee ≈ 4 âm tiết/giây). Màu: bờ dưới y = f(x) xanh trời, bờ trên y = f(x) + 2 tím nhạt, cây cầu vàng, bẫy đỏ cam, K vàng nhạt.

| Thời gian | Cảnh | Hình và chữ | Âm thanh |
| --- | --- | --- | --- |
| 0:00 – 0:07,0 | **Mở đầu** | Máy quay bay sát mặt sông lúc bình minh: sương sớm, núi đá vôi, hàng dừa, vườn rau bờ bắc, vườn cây ăn trái bờ nam. Chữ **“Con sông này chính là ĐỒ THỊ HÀM BẬC BA!”**. Máy quay vút lên nhìn thẳng từ trên: hai bờ sáng lên thành hai đồ thị (nhãn y = f(x), y = f(x) + 2), cây cầu vàng trượt dọc sông, viên “PQ = … m” nhảy số. **“Bắc cầu chỗ nào thì NGẮN NHẤT?”** | Tiếng sông, chim hót, nền trầm, vút, nét vẽ |
| 0:07,0 – 0:21,6 | **Giới thiệu sách** | Cuốn sách 3D (ảnh bìa thật) xoay vào khung trên nền con sông mờ; tên sách, tác giả Lê Văn Chiến (Anh Shiper Toán), NXB Dân Trí; ba ý ✓ in trên bìa; viên **CÂU 6 · BẮC CẦU QUA SÔNG** | Mở sách, pop, lấp lánh |
| 0:21,6 – 0:43,0 | **Đề bài** | Ảnh trang đề thật; bút dạ quang vàng tô từng ý đúng lúc đọc, bốn thẻ tóm tắt hiện dưới ảnh; khung vàng quanh hình vẽ → hình phóng to trong thẻ bo góc; hai đường cong vẽ đè khít lên hình của sách, ảnh mờ dần → **đồ thị vẽ lại đúng tỉ lệ** (“Vẽ đúng tỉ lệ · 1 đơn vị = 10 m”) → đồ thị khớp đúng lên con sông 3D | Giấy, bút dạ, nét vẽ, biến hình |
| 0:43,0 – 0:57,6 | **Hai vườn, một con sông** | Nhãn S₁ · vườn rau, S₂ · vườn cây ăn trái. Anh Shiper chạy xe máy chở thùng hàng xuống sát bờ (máy quay bám sau xe). Nhìn từ trên: cầu thẳng bắc – nam (nét đứt đỏ) trượt dọc sông, nhãn **20 m** không đổi, thẻ “g(x) − f(x) = 2 → luôn 20 m”; rồi cầu chéo vuông góc dòng sông: **“? m”**, “ngắn hơn nhiều!” | Tiếng xe máy, ding |
| 0:57,6 – 1:05,6 | **Bạn chọn?** | Bốn thẻ bật theo lời đọc: **A 20 m · B 3,29 m · C 3,32 m · D 3,41 m**, viên “BÌNH LUẬN: A, B, C hay D?” | Bốn tiếng pop, tích tắc |
| 1:05,6 – 1:24,0 | **Bước 1 · Tìm f(x)** | Nhìn từ trên: O tiếp xúc (nghiệm kép), x = 3; thẻ f(x) = kx²(x − 3); f′(x) = 3kx(x − 2) = 0; chú thích tại B “cực đại: f′(2) = 0 ⇒ a = 2”; g(2) = −4k + 2 = 10 ⇒ k = −2; **f(x) = −2x³ + 6x²** | Nét vẽ, pop, ding |
| 1:24,0 – 1:37,3 | **Bước 2 · Tâm đối xứng K** | Hai điểm uốn I(1; 4), J(1; 6), trung điểm K(1; 5) nhấp nháy; **con sông xoay 180° quanh K**, góc quay chạy theo, hai bờ đổi chỗ, dấu **TRÙNG KHÍT!**; thẻ f(1 + u) + g(1 − u) = 10 | Biến hình, chuông, đóng dấu |
| 1:37,3 – 1:54,2 | **Bước 3 · Cầu ngắn nhất đi qua K** | Góc nhìn 3D thấp cạnh sông: chân cầu P, Q, dấu góc vuông với hai bờ, hai tiếp tuyến song song; f′(p) = f′(q) ⇔ (p − q)(p + q − 2) = 0; p = q: cầu thẳng đứng **20 m ✗**; p + q = 2: trung điểm cầu là **K** | Nét vẽ, ding |
| 1:54,2 – 2:08,6 | **Bước 4 · Tìm giá trị nhỏ nhất** | PQ = 2·KP, P(1 + t; 4 + 6t − 2t³), KP² = t² + (2t³ − 6t + 1)²; chân cầu P dời dọc bờ (cầu đối xứng qua K đổi theo), đồ thị độ dài cầu L(t) tự vẽ: giảm dần, chạm đáy, tăng lại | Trượt, quét |
| 2:08,6 – 2:21,4 | **Casio chế độ Bảng** | Máy fx-580VN X: MENU → 8 (Bảng), gõ f(X) = 20√(X² + (2X³ − 6X + 1)²), Bắt đầu 0,1 · Kết thúc 0,25 · Bước 0,005; bảng cuộn tới X = 0,165 (**3,321771**, tô đậm) | Tiếng phím, cuộn bảng, ding |
| 2:21,4 – 2:31,9 | **Kết quả** | Cây cầu gỗ được lắp từng tấm, cận cảnh **≈ 3,32 m**, hai dấu góc vuông, trung điểm tại K; anh Shiper chạy xe qua cầu sang vườn S₂; **ĐÁP ÁN C ✓** | Tiếng ván gỗ, xe máy, kèn |
| 2:31,9 – 2:45,4 | **Ba cái bẫy** | 20 m (cầu thẳng đứng, dấu **XIÊN!**), 3,29 m (hai tiếp tuyến song song, dấu **BỜ CONG!**), 3,41 m (chân cầu tại I, dấu **CHƯA NGẮN NHẤT**); mỗi bẫy có hình minh hoạ trên con sông và thẻ giải thích | Đóng dấu, rung khung |
| 2:45,4 – 3:01,3 | **Giới thiệu web** | Điện thoại giữa khung, màn hình là **ảnh chụp thật của trang** (thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/cay-cau`). Ngón tay: vuốt xuống khung 3D → ① kéo chân cầu P (chú thích độ dài cầu chạy theo) → ② bấm “Xoay 180°” → ③ bấm “Xây cầu”: cầu lắp xong, xe chạy qua → ④ cuộn tới lời giải từng bước, chạm thẻ Casio, Bẫy | Vút, tiếng chạm, trượt, ding |
| 3:01,3 – 3:09,6 | **Cuối video (không mã QR)** | Thẻ kính “Tự tay bắc cầu *ngay trên điện thoại*”, ảnh trang trong khung trình duyệt, **địa chỉ được gõ từng chữ** (`nguyenhuunhan2009.github.io` / `/Toanhoc/cay-cau`), ba nhãn “Kéo chân cầu P · Xoay 180° · Xây cầu, chạy xe”, “Đáp án: PQ<sub>min</sub> ≈ 3,32 m (C)”, “Bạn chọn đúng chưa? Bình luận ↓” | Tiếng gõ phím, riser → chuông |

### Vì sao không dùng mã QR

Người xem đang xem video **trên chính điện thoại**, không quét được mã trên màn hình của mình. Cuối video vì vậy hiện **địa chỉ ngắn, chữ to, gõ từng chữ** cùng ảnh trang thật, đủ lâu để chụp màn hình; khi đăng thì dán thêm đường dẫn vào phần mô tả / bình luận ghim.

---

## 4. Lồng giọng đọc (Vbee)

1. Dán nguyên `loi-dan-video-tts.txt` vào Vbee (một khối, tốc độ 1,0), xuất **một** file giọng.
2. CapCut: đặt `cay-cau-video.mp4`, kéo file giọng vào, **đầu giọng ở 0:00,6** (lúc hiện chữ “Con sông này chính là…”). Nếu giọng nhanh hoặc chậm hơn, tách giọng theo đoạn trong `moc-thoi-gian-video.txt` (mỗi cảnh một mốc) và kéo từng đoạn về đúng mốc; muốn khớp từng câu thì dùng `loi-dan-tung-cau.txt` (mốc bắt đầu và chỗ trống của từng câu).
   Vbee giới hạn số ký tự mỗi lần chuyển thì cắt theo dòng trống: mỗi đoạn là một cảnh, mốc đầu đoạn ở `moc-thoi-gian-video.txt`.
3. Phụ đề: Chữ → Nhập phụ đề → `cay-cau-video.srt`.
4. Âm thanh trong video đã chừa chỗ cho giọng. Muốn tự trộn lại: tắt tiếng gốc, dùng `am-thanh/nhac-nen.m4a` và `am-thanh/hieu-ung.m4a`.

---

## 5. Gói đăng TikTok / Reels / Shorts

**Tiêu đề (chọn 1):**
1. Con sông này là đồ thị hàm bậc ba! Bắc cầu chỗ nào ngắn nhất? 🌉
2. 20 m, 3,29 m hay 3,32 m? Bài Toán thực tế nhiều bạn chọn sai
3. Xoay con sông 180° là ra ngay cây cầu ngắn nhất!

**Caption:** Hai mảnh vườn nằm hai bên một con sông, hai bờ là đồ thị y = f(x) và y = f(x) + 2 (f bậc ba). Cây cầu nối hai vườn ngắn nhất dài bao nhiêu mét? Bình luận đáp án của bạn 👇 Tự tay kéo chân cầu, xoay con sông và xây cầu trên mô phỏng 3D: nguyenhuunhan2009.github.io/Toanhoc/cay-cau
📚 Đề: Câu 6, sách “Skill Toán Thực Tế – Hàm Số và Vecto” · Tác giả Lê Văn Chiến (Anh Shiper Toán) · NXB Dân Trí

**Hashtag:** #toanthucte #toan12 #onthithpt #hamsobacba #daoham #tamdoixung #giaitoan #meogiaitoan #hoccungtiktok #LearnOnTikTok
