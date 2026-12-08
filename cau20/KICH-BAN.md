# Câu 20 · Shipper lên núi cát: kịch bản video, mở đầu, lời giải và mã QR

> Đề: Một ngọn núi cát hình nón đỉnh S, chiều cao h = 40 m, bán kính đáy R = 30 m. Anh shipper đứng tại A trên đường tròn đáy, cần giao hàng tới B nằm trên đường sinh SC đối diện với SA, SB = 25 m. Anh đi bộ trên nền phẳng dọc theo đường tròn đáy với vận tốc v₁ = 5 m/s tới điểm M, rồi leo thẳng trên mặt núi từ M tới B với vận tốc v₂ = 2 m/s. Thời gian ngắn nhất để giao hàng là bao nhiêu giây (làm tròn đến hàng phần chục)?

**Nguồn đề: Anh Shiper Toán.** Cả hai video đều ghi “Nguồn đề: Anh Shiper Toán” ở góc trên bên phải, hiện suốt video (kể cả lúc hiện mã QR); trang mô phỏng ghi ngay dưới phần giới thiệu.

**Đáp án: T<sub>min</sub> ≈ 29,1 giây (B).**

| Sản phẩm | Tệp |
| --- | --- |
| **Video đầy đủ 9:16** = mở đầu + lời giải (2:51,2, có hiệu ứng âm thanh + nhạc nền, chưa có giọng đọc) | `cau20-video-day-du-v2.mp4` |
| Đoạn mở đầu video 9:16 (29,3 s: cuộc đua trên núi cát, câu đố 3 lựa chọn, mã QR “nhá hàng” ở cuối) | `cau20-mo-dau-v2.mp4` |
| Video lời giải 9:16 (2:21,9: 5 bước, kết quả, Casio, 3 bẫy, góc rẽ β, **giới thiệu trang web**, **mã QR ở cuối**), xem mục 6 | `cau20-loi-giai-v2.mp4` |
| Trang mô phỏng 3D (mã QR dẫn tới trang này): núi cát giữa rừng (thông, vân sam, cây lá rộng, cỏ ven bìa rừng) có cò trắng, diều hâu, chim sẻ bay; tắt/bật ở lớp hình “Rừng cây & đàn chim”. Hai video dùng đúng khu rừng này, đoạn giới thiệu web trong video là ảnh chụp trang có rừng | `index.html` → https://nguyenhuunhan2009.github.io/Toanhoc/cau20/ |
| Mã QR riêng (đặt vào CapCut, slide, phiếu bài tập…) | `qr-cau20.png` |
| Lời dẫn cho Vbee (một khối liền mạch) / mốc thời gian / phụ đề, bản đầy đủ | `loi-dan-video-day-du-tts.txt`, `moc-thoi-gian-video-day-du.txt`, `cau20-video-day-du.srt` |
| … riêng đoạn mở đầu | `loi-dan-mo-dau-tts.txt`, `moc-thoi-gian-mo-dau.txt`, `cau20-mo-dau.srt` |
| … riêng video lời giải | `loi-dan-loi-giai-tts.txt`, `moc-thoi-gian-loi-giai.txt`, `cau20-loi-giai.srt` |
| Nhạc nền và hiệu ứng tách riêng (để tự trộn với giọng đọc) | `am-thanh/nhac-nen.m4a`, `am-thanh/hieu-ung.m4a` (mở đầu); `am-thanh/nhac-nen-loi-giai.m4a`, `am-thanh/hieu-ung-loi-giai.m4a` (lời giải) |
| Ảnh bìa video / ảnh xem trước trang | `cau20-poster.jpg`, `cau20-mo-phong.jpg` |
| Mã dựng video (dựng lại khi đổi lời, đổi mốc) | `nguon/` (xem `nguon/README.md`) |

---

## 1. Lời giải

**Bước 1 · Đường sinh và điểm B.** l = SA = √(SO² + OA²) = √(40² + 30²) = **50 m**. SB = 25 = l/2 nên **B là trung điểm của SC** (C là điểm đối diện A trên đường tròn đáy).

**Bước 2 · Trải phẳng mặt nón.** Cắt dọc đường sinh SA rồi trải phẳng: được hình quạt bán kính l = 50, dài cung 2πR = 60π, góc ở tâm (R/l)·360° = (30/50)·360° = **216°**. C nằm chính giữa cung nên **∠ASC = 108° = 3π/5**. Trên hình quạt, đường leo ngắn nhất từ M tới B là **đoạn thẳng MB**.

**Bước 3 · Đặt ẩn.** Gọi γ = ∠MSB trên hình quạt, 0 ≤ γ ≤ 3π/5.
- Quãng đi bộ (cung AM của đáy, cũng là cung AM trên hình quạt): AM = l·∠ASM = **50(3π/5 − γ)**.
- Quãng leo (định lí côsin trong tam giác SMB với SM = 50, SB = 25): MB² = 50² + 25² − 2·50·25·cos γ ⇒ **MB = 25√(5 − 4cos γ)**.

**Bước 4 · Hàm thời gian.**

  T(γ) = AM/5 + MB/2 = 6π − 10γ + (25/2)√(5 − 4cos γ),  0 ≤ γ ≤ 3π/5

Hai đầu mút chính là hai cách quen thuộc: γ = 3π/5 (leo luôn từ A) cho T ≈ 31,22 s; γ = 0 (đi vòng tới C rồi leo) cho T ≈ 31,35 s.

**Bước 5 · Đạo hàm.**

  T′(γ) = −10 + 25 sin γ / √(5 − 4cos γ) = 0 ⇔ 5 sin γ = 2√(5 − 4cos γ)
  ⇒ 25(1 − cos²γ) = 4(5 − 4cos γ) ⇔ 25cos²γ − 16cos γ − 5 = 0 ⇔ cos γ = (8 ± 3√21)/25

- γ₀ = arccos((8 + 3√21)/25) ≈ 0,5158 rad (≈ 29,55°): T′ đổi dấu − → + nên đây là **đáy**, T(γ₀) ≈ **29,1047 s**.
- γ₁ = arccos((8 − 3√21)/25) ≈ 1,8028 rad: T′ đổi dấu + → −, là **đỉnh** (T ≈ 31,23 s).

Bảng biến thiên trên [0; 3π/5]: T giảm từ 31,35 xuống 29,10 (tại γ₀), tăng lên 31,23 (tại γ₁), rồi giảm nhẹ về 31,22. Vậy **T<sub>min</sub> = T(γ₀) ≈ 29,1 s**.

**Kết quả cụ thể:** đi bộ AM ≈ 68,46 m hết 13,69 s; leo MB ≈ 30,83 m hết 15,41 s; tổng ≈ 29,10 s. Trên đáy núi, điểm rẽ M cách C một góc ∠COM = γ₀·l/R ≈ 49,25°.

**Casio (fx-580VN X):** SHIFT MENU → 2 (Angle Unit) → 2 (**Radian**). MENU 8 (Bảng), f(x) = 6π − 10x + (25/2)√(5 − 4cos x), Bắt đầu 0, Kết thúc 1,8, Bước 0,1 → nhỏ nhất tại x = 0,5: f ≈ 29,10606 ≈ 29,1.

### Ba cái bẫy (ba lựa chọn ở đoạn mở đầu, bẫy thứ ba ở lời giải)

| Đáp án | Từ đâu ra | Vì sao sai / đúng |
| --- | --- | --- |
| A. 24,6 | Đi thẳng A → B: AB = √2425 ≈ 49,24 m, chia 2 m/s | Đoạn AB **xuyên lòng núi**: phải đào hầm! |
| B. 29,1 | γ₀ ≈ 0,5158 | **Đúng** |
| C. 30,6 | Đặt góc φ = ∠COM ở đáy rồi dùng luôn φ làm góc trên hình quạt | **Quên đổi góc**: trên hình quạt γ = (R/l)·φ = (3/5)φ |
| (31,2) | Chọn nghiệm cos γ = (8 − 3√21)/25, hoặc chọn “leo luôn” | Nghiệm đó là **đỉnh** (≈ 31,23 s); leo luôn ≈ 31,22 s |

### Điều bất ngờ để chốt video

Tại điểm rẽ tối ưu, góc β giữa hướng đang đi (tiếp tuyến của cung) và đường leo MB thỏa **cos β = v₂/v₁ = 2/5**, tức β ≈ 66,4°. Đây đúng là dạng của **định luật khúc xạ ánh sáng** (nguyên lí Fermat: ánh sáng đi theo đường nhanh nhất). Vì điều kiện này chỉ phụ thuộc hai vận tốc, núi to hay nhỏ, B cao hay thấp thì góc rẽ vẫn là 66,4°, **miễn là điểm rẽ tốt nhất nằm giữa A và C** (nếu B quá gần đỉnh, khoảng SB ≤ 21 m, thì leo luôn từ A là nhanh nhất). Trên trang mô phỏng, khi kéo M tới đúng chỗ nhanh nhất, nhãn β hiện 66,4°.

---

## 2. Mở đầu “thực tế leo núi”: tư duy trước khi dựng

**Người xem:** học sinh 12 ôn thi, gặp bài toán thực tế dài, khó hình dung mặt nón trải phẳng.
**Nỗi đau:** không biết vì sao phải trải phẳng, quên đổi góc, chọn nhầm nghiệm.
**Điều bất ngờ:** leo luôn và đi vòng **gần như hòa** (31,2 s và 31,3 s), nhưng một đường “rẽ giữa chừng” nhanh hơn cả hai gần 2 giây.

### 6 góc câu hỏi hook (đọc trong 2–3 giây)

| Góc | Câu hook |
| --- | --- |
| 1. Đối lập | “Leo thẳng cho nhanh, hay đi vòng cho dễ?” |
| 2. Bẫy sai lầm | “Đáp án 24,6 giây nằm ngay trong đề… và nó bắt bạn đào hầm xuyên núi!” |
| 3. Nghịch lý | “Đi vòng xa gần gấp đôi mà về gần như cùng lúc với leo thẳng?” |
| 4. Thử thách trực tiếp | “24,6, 29,1 hay 30,6 giây?” |
| 5. Tình huống thực tế | “Giao hàng lên lưng núi cát: leo luôn, hay đi vòng?” |
| 6. Bí mật rút gọn | “Góc rẽ tốt nhất luôn có côsin bằng 2/5, y như tia sáng khúc xạ.” |

**Top 2 đã chọn:**
- **Góc 5 (gộp góc 1)** làm câu mở (0–3 s): ai cũng có sẵn câu trả lời theo cảm tính, và cuộc đua trả lời ngay bằng hình.
- **Góc 4** làm câu chốt (19–22,4 s): ba bẫy thành ba lựa chọn, kéo người xem bình luận trước khi xem lời giải.

### Bảng phân cảnh đoạn mở đầu (đã dựng thành `cau20-mo-dau-v2.mp4`)

| Thời gian | Hình | Chữ trên màn hình | Lời dẫn (Vbee) | Âm thanh |
| --- | --- | --- | --- | --- |
| 0:00 – 0:03,3 | Bãi trống giữa rừng lúc hoàng hôn, ngọn núi cát hình nón (cát gợn sóng, rừng thông và cây lá rộng quanh bãi, cò trắng, diều hâu bay). Anh shipper đứng ở A, cờ đỏ cắm ở B lưng chừng sườn bên kia. Hai đường hiện dần: leo luôn (đỏ cam) và đi vòng (xanh) | **Leo luôn hay đi vòng?** | Giao hàng lên lưng núi cát: leo luôn, hay đi vòng? | Gió lùa qua rừng, chim hót xa, nền trầm căng dần |
| 0:03,3 – 0:12,7 | Còi xuất phát, hai shipper (áo đỏ cam, áo xanh) cùng chạy; tua nhanh, bụi cát bốc lên sau bước leo. Sát vạch đích: huy hiệu **QUAY CHẬM ×0,4**, nhịp tim. Hai đồng hồ đếm thời gian thật | Đi nền 5 m/s · Leo cát 2 m/s · LEO LUÔN **31,2** · ĐI VÒNG **31,3** · dấu **GẦN NHƯ HÒA!** | Xuất phát! Đi nền năm mét một giây, leo cát chỉ hai. Leo luôn: ba mốt phẩy hai giây. Đi vòng: ba mốt phẩy ba. Gần như hòa! | Còi, bước chân tua nhanh, quay chậm, nhịp tim, chuông về đích, đóng dấu; nhịp nhạc 120 BPM |
| 0:12,7 – 0:18,9 | Tua ngược; đường vàng (đi bộ một đoạn rồi rẽ lên) xuất phát cùng hai “bóng mờ” của cuộc đua trước và về đích trước cả hai. Điểm rẽ M nhấp nháy | **Có đường nhanh hơn!** · ĐƯỜNG VÀNG **??,?** giây · về trước cả hai! · “rẽ lên ở đâu?” | Nhưng có đường nhanh hơn cả hai! Rẽ ở đâu? Hết mấy giây? | Tua băng, còi, kèn chiến thắng, “hmm?” |
| 0:19 – 0:23 | Ba thẻ bật lần lượt theo lời đọc, đồng hồ tích tắc | **A 24,6 · B 29,1 · C 30,6** | Hai tư phẩy sáu, hai chín phẩy một, hay ba mươi phẩy sáu? | Ba tiếng “pop”, tích tắc |
| 0:23 – 0:29,3 | Thẻ kính trượt lên với **mã QR** (mắt định vị lõi đen viền vàng, biểu tượng núi ở giữa), tia quét chạy qua mã, khung góc nhấp nháy | MÔ PHỎNG 3D · CÂU 20 · tự tay chọn đường · đường dẫn · **Lời giải ngay sau đây ↓** · “Mẹo: chụp màn hình để quét sau” | Quét mã để tự tay chọn đường trên mô phỏng ba đê. Lời giải ngay sau đây! | Vút, tiếng quét, chuông |

### Vì sao mở đầu này “thực tế” và giữ chân được

- **Một cuộc đua thật trên núi cát:** người xem thấy ngay hai lựa chọn của chính mình chạy đua, đồng hồ đếm thời gian thật (đúng vận tốc 5 m/s và 2 m/s, chỉ tua nhanh hình).
- **Kết quả phản trực giác:** đi vòng xa hơn nhiều mà gần như hòa với leo thẳng; rồi một đường thứ ba thắng cả hai. Tò mò chuyển thành câu hỏi: rẽ ở đâu?
- **Ba lựa chọn là ba bẫy thật:** 24,6 (xuyên núi), 30,6 (quên đổi góc) đều là đáp án học sinh hay ra.
- **Mã QR đặt đúng lúc tò mò nhất:** ngay sau câu đố, trước lời giải; trên trang có thể tự kéo điểm rẽ và cho ba shipper đua.

### Muốn thêm cảnh quay thật (tuỳ chọn)

Quay 1–2 giây cảnh leo đồi cát hoặc bãi cát (người leo chậm, lún chân, cát trôi) bằng slow-motion, đặt trước giây 0:03,5 rồi cắt khớp tiếng còi xuất phát sang bản 3D.

---

## 3. Mã QR: quy tắc để quét được và ấn tượng

- Mã dẫn tới **https://nguyenhuunhan2009.github.io/Toanhoc/cau20/**, mức sửa lỗi **H (~30 %)**, phiên bản 6 (41×41), nên vẫn quét được dù giữa mã có biểu tượng núi.
- Đã giải mã khung hình video bằng ZXing (thư viện giống trình quét của điện thoại) ở cỡ 100 %, 50 % và 30 % (cả khung hình 1080×1920 thu nhỏ): **đều đọc đúng**. `qr-cau20.png` (600 px) cũng đọc đúng ở 100 %, 50 %, 30 %.
- Mã chiếm khoảng 1/2 chiều ngang màn hình, nền ngà sáng trên thẻ tối, có vùng trống quanh mã, đứng yên ≥ 5 giây ở cả hai video.
- **Lưu ý:** trang `cau20/` chỉ chạy trên GitHub Pages sau khi nhánh này được gộp vào nhánh chính. Mở trang lần đầu sẽ tự **diễn cảnh** (kéo điểm rẽ tới chỗ nhanh nhất).
- Đổi địa chỉ: `cd nguon && python3 taoqr.py <địa_chỉ_mới>` rồi dựng lại video và ảnh QR.

---

## 4. Chuỗi câu hỏi dẫn dắt cho phần lời giải

| Thời điểm | Câu hỏi giữ nhịp | Dẫn vào |
| --- | --- | --- |
| Khoá dữ kiện | “B ở đâu trên sườn núi?” | l = 50, SB = l/2 → B là trung điểm SC |
| Chuyển bước | “Leo trên mặt cong thì đường nào ngắn nhất?” | Trải phẳng → đoạn thẳng trên hình quạt |
| Gài bẫy (open loop) | “Hai đầu mút đều hơn 31 giây… ở giữa có chỗ trũng!” | Đạo hàm, phương trình bậc hai theo cos γ |
| Chốt bất ngờ | “Góc rẽ có côsin đúng bằng 2/5, như tia sáng khúc xạ!” | Fermat, trang mô phỏng (nhãn β) |
| Kích thích bình luận (cuối) | “Bạn chọn đúng chưa? Bình luận nhé!” | Mã QR |

---

## 5. Gói đăng TikTok

**Tiêu đề (chọn 1):**
1. Shipper lên núi cát: leo thẳng hay đi vòng? Cả hai đều THUA 😮
2. 24,6 · 29,1 hay 30,6 giây? Bài Toán thực tế 90% bạn chọn sai
3. Góc rẽ nhanh nhất có cos = 2/5, y như tia sáng khúc xạ!

**Caption:** Núi cát hình nón cao 40 m, bán kính 30 m. Shipper đi nền 5 m/s, leo cát 2 m/s. Rẽ lên ở đâu để giao hàng nhanh nhất? Quét mã QR trong video để tự tay kéo điểm rẽ và cho 3 shipper đua trên mô phỏng 3D, rồi bình luận đáp án của bạn 👇
📌 Nguồn đề: Anh Shiper Toán (nếu kênh có tài khoản TikTok, gắn thẻ @ khi đăng)

**Hashtag:** #toanthucte #toan12 #onthithpt #giaitoan #hinhnon #daoham #matnon #meogiaitoan #hoccungtiktok #LearnOnTikTok

---

## 6. Video lời giải (đã dựng thành `cau20-loi-giai-v2.mp4`) — giới thiệu web + mã QR ở cuối video

Cùng phong cách với đoạn mở đầu (núi cát giữa rừng lúc hoàng hôn, chữ ngà, nhấn vàng kim; **đi bộ = xanh trời, leo = vàng** như trang mô phỏng). 1080×1920, 30 khung/giây, 2:21,9. Mọi mốc hình khớp từng câu lời dẫn (nhịp Vbee ≈ 4 âm tiết/giây). Công thức dựng bằng MathJax (chuẩn LaTeX: phân số đứng, căn, chỉ số dưới).

| Thời gian | Cảnh | Hình | Âm thanh |
| --- | --- | --- | --- |
| 0:00 – 0:12,9 | **Bước 1 · Đường sinh và điểm B** | Thẻ “Lời giải” mở từ nền đen. Núi cát chính diện, nét x-quang: SO, OA, nửa sau đường tròn đáy (nét đứt), góc vuông ở O, nhãn h = 40, R = 30. Đường sinh SA sáng lên, nhãn l = ? → **l = 50**; SC sáng lên, vạch bằng nhau SB = BC = 25, “C đối diện A”. Thẻ: l = √(40² + 30²) = 50 m; SB = l/2 ⇒ B là trung điểm SC | Nét vẽ, pop, ding |
| 0:12,9 – 0:31,7 | **Bước 2 · Trải phẳng mặt nón** | Cây kéo chạy dọc SA, vết cắt đỏ; máy quay bay lên trên đỉnh trong lúc mặt núi **mở ra thành hình quạt** (A và A′ tách ra hai bên). Nhãn bán kính 50, cung 60π; cung góc ở tâm **216°**; C chính giữa nên hai góc **108°**. Đoạn thẳng MB (vàng) “ngắn nhất”, hai đường cong nét đứt “dài hơn” | Kéo cắt giấy, biến hình, chớp sáng, ding |
| 0:31,7 – 0:46,0 | **Bước 3 · Đặt ẩn γ** | Góc γ (hồng) tại S, M trượt qua lại trên cung; cung AM xanh với góc 3π/5 − γ; đoạn MB vàng, cạnh SM = 50, SB = 25. Thẻ: AM = 50(3π/5 − γ); định lí côsin → MB = 25√(5 − 4cos γ) | Nét vẽ, trượt, ding |
| 0:46,0 – 0:59,5 | **Bước 4 · Hàm thời gian** | Hình quạt cuộn lại thành núi. Thẻ T = AM/5 + MB/2 → **T(γ) = 6π − 10γ + (25/2)√(5 − 4cos γ)**. Đồ thị T(γ) tự vẽ khi M quét từ C tới A (đường trên núi đổi theo), hai đầu mút “leo luôn · 31,22”, “đi vòng · 31,35”, rồi M trượt về **chỗ trũng** · 29,10 | Quét, pop, “hmm?”, lấp lánh |
| 0:59,5 – 1:14,4 | **Bước 5 · Đạo hàm tìm đáy** | T′ = 0 → bình phương → **25cos²γ − 16cos γ − 5 = 0** → cos γ = (8 ± 3√21)/25, γ₀ ≈ 0,5158, γ₁ ≈ 1,8028; bảng biến thiên 31,35 ↘ **29,10** ↗ 31,23 ↘ 31,22 với nhãn “đáy · nhỏ nhất” và “đỉnh” | Ding, tick, pop |
| 1:14,4 – 1:25,4 | **Kết quả · Đường nhanh nhất** (3D) | Shipper chạy đúng đường tối ưu (tua nhanh), vệt xanh dọc chân núi tới M, vệt vàng leo lên B, bụi cát, cờ bay. Hai viên: Đi bộ 68,5 m → 13,7 giây; Leo 30,8 m → 15,4 giây. Đồng hồ thời gian thật dừng ở **≈ 29,1 giây** + **ĐÁP ÁN B ✓** | Kèn, chuông |
| 1:25,4 – 1:37,5 | **Kiểm tra bằng Casio** | Máy fx-580VN X: nhắc **Radian!** (SHIFT MENU 2 2, chỉ báo R nhấp nháy), MENU 8, nhập f(x), Start 0 · End 1,8 · Step 0,1; bảng cuộn tới x = 0,5 (29,10606, tô đậm) | Tiếng phím, cuộn bảng, ding |
| 1:37,5 – 1:47,6 | **Đừng mắc bẫy** | Ba thẻ: 24,6 (xuyên lòng núi, dấu **ĐÀO HẦM?**), 30,6 (quên đổi góc, dấu **SAI GÓC**), 31,2 (chọn nhầm nghiệm, dấu **ĐỈNH!**); mỗi số bị gạch đỏ, có hình minh hoạ nhỏ | Đóng dấu + rung khung |
| 1:47,6 – 1:58,4 | **Bất ngờ · Góc rẽ của tia sáng** (3D, nhìn từ trên) | Cận cảnh điểm rẽ M trên hình quạt: tiếp tuyến (hướng đang đi), cung góc **β**, thẻ cos β = v₂/v₁ = 2/5 ⇒ **β ≈ 66,4°**; thẻ khúc xạ ánh sáng sin i/v₁ = sin r/v₂ (nguyên lí Fermat). B dời trên SC, điểm rẽ dời theo, β vẫn 66,4° | Lấp lánh, trượt |
| 1:58,4 – 2:14,2 | **Giới thiệu web** · Mô phỏng 3D tương tác | Điện thoại trượt lên giữa khung, màn hình là **ảnh chụp thật của trang** (thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/cau20`). Ngón tay: vuốt từ đầu trang xuống khung 3D → ① kéo điểm rẽ M (chú thích **T** chạy theo, 30,83 → 29,10 s) → ② bấm “Trải phẳng”: núi mở thành quạt → ③ bấm “Đua 3 shipper” → ④ cuộn tới lời giải từng bước, chạm thẻ Casio, Bẫy | Vút, tiếng chạm, trượt, biến hình, ding |
| 2:14,2 – 2:21,9 | **MÃ QR cuối video** | Thẻ kính: MÔ PHỎNG 3D · CÂU 20 · “Mở trang này · *ngay trên điện thoại*”, mã QR, tia quét, khung góc nhấp nháy, đường dẫn, 3 nhãn “Kéo điểm rẽ M / Trải phẳng núi / Đua 3 shipper”, “Đáp án: T<sub>min</sub> ≈ 29,1 giây (B)”, “Bạn chọn đúng chưa? *Bình luận* ↓”, “Mẹo: chụp màn hình để quét sau” | Riser → chuông, tiếng quét, “bíp” |

### Lồng giọng đọc (Vbee) cho video lời giải

1. Dán nguyên `loi-dan-loi-giai-tts.txt` vào Vbee (một khối, tốc độ 1,0), xuất **một** file giọng.
2. CapCut: đặt `cau20-loi-giai-v2.mp4`, kéo file giọng vào, **đầu giọng ở 0:01,5** (lúc hiện “Bước 1 / 5”). Nếu giọng nhanh hoặc chậm hơn, tách giọng theo đoạn trong `moc-thoi-gian-loi-giai.txt` và kéo từng đoạn về đúng mốc.
3. Phụ đề: Chữ → Nhập phụ đề → `cau20-loi-giai.srt`.
4. Âm thanh trong video đã chừa chỗ cho giọng (nhạc nền khoảng −30 dB). Muốn tự trộn lại: tắt tiếng gốc, dùng `am-thanh/nhac-nen-loi-giai.m4a` và `am-thanh/hieu-ung-loi-giai.m4a`.

### Bản đầy đủ `cau20-video-day-du-v2.mp4`

Mở đầu (0:00 → 0:29,3, mã QR “nhá hàng”) → tối dần → lời giải (0:29,3 → 2:51,2; **giới thiệu web** 2:27,7 → 2:43,5, **mã QR chốt ở cuối**). Lồng giọng bằng `loi-dan-video-day-du-tts.txt` (đầu giọng ở 0:00,2), mốc ở `moc-thoi-gian-video-day-du.txt`, phụ đề `cau20-video-day-du.srt`. Muốn đăng hai video ngắn thì dùng riêng `cau20-mo-dau-v2.mp4` và `cau20-loi-giai-v2.mp4`.
