# GAUSS VS EULER · Kịch bản sản xuất

Phim hoạt hình anime 48,5 giây: Gauss (hình học, xanh lam–bạc) đấu với Euler (số phức, vàng kim–tím) trong một thế giới ven biển cổ điển. Làm theo đúng 5 bước của quy trình đề xuất.

| Bước | Việc | Trạng thái |
|---|---|---|
| 1 | Tạo ảnh tham chiếu nhân vật và bối cảnh | **Bạn làm** trong công cụ tạo ảnh AI. Prompt có sẵn: `prompt/00-tham-chieu.txt` |
| 2 | Tạo 8 phân cảnh (21 cú máy) | **Bạn làm** trong công cụ tạo video AI. Prompt có sẵn: `prompt/1A.txt` … `prompt/8B.txt` |
| 3 | Nối chuyển động | Công cụ có sẵn: `python3 nguon/dung-phim.py khung-cuoi …` và `ghep` |
| 4 | Dựng âm thanh | **Xong**: `am-thanh/` (nhạc, hiệu ứng, bản trộn, khớp từng mốc) |
| 5 | Kiểm tra cuối | Danh sách kiểm tra ở cuối tệp này + `python3 nguon/dung-phim.py kiem-tra` |

Ngoài ra đã làm sẵn hai thứ mà công cụ AI hay làm hỏng:

- **Lớp toán** (`lop-toan/P1…P6`): các công thức đúng, sắc nét, trên nền đen, phủ lên video bằng chế độ hòa trộn *Màn hình* (Screen). AI tạo video thường vẽ sai ký hiệu, nên mọi công thức trong phim đều lấy từ lớp này.
- **Bản dựng thô** (`ban-dung-tho.mp4`): phim 48,5 giây vẽ phác bằng hình khối, có nhạc, lớp toán và nhãn cú máy. Dùng để canh nhịp và để giữ chỗ cho cú máy chưa tạo.

## Các tệp

| Tệp | Là gì |
|---|---|
| `ban-dung-tho.mp4` | Bản dựng thô 1280×720, đủ 48,5 s, có tiếng. Xem trước để nắm nhịp từng cú. |
| `prompt/00-tham-chieu.txt` | 8 prompt ảnh tham chiếu R1–R8 (bước 1) |
| `prompt/1A.txt` … `prompt/8B.txt` | Mỗi cú máy một tệp: ảnh khung đầu, prompt video, negative prompt, mẹo (bước 2) |
| `prompt/tat-ca.txt` | Tất cả prompt trong một tệp |
| `am-thanh/am-thanh-tron.m4a` | Âm thanh hoàn chỉnh 48,5 s (nhạc + hiệu ứng + môi trường) |
| `am-thanh/nhac-nen.m4a`, `am-thanh/hieu-ung.m4a` | Hai lớp riêng, để tự cân lại nếu muốn |
| `lop-toan/P1…P6 *.mp4` | 6 lớp hiệu ứng toán 1920×1080, 24 khung/giây, nền đen |
| `canh/` | Nơi đặt clip AI của bạn: `canh/1A.mp4` … `canh/8B.mp4` |
| `nguon/` | Mã nguồn: mốc thời gian, prompt, âm thanh, lớp toán, bản dựng thô, công cụ ghép. Cách dựng lại: `nguon/README.md` |

**Mốc thời gian chung:** `nguon/timeline.json`. Prompt, âm thanh, bản dựng thô và công cụ ghép đều đọc tệp này, nên các phần luôn khớp nhau.

## Khóa nhân vật (dùng cho mọi lượt tạo)

| | Gauss | Euler |
|---|---|---|
| Vị trí | **Bên trái** | **Bên phải** |
| Tuổi | Trưởng thành, khoảng 50 (không làm trẻ) | Lớn tuổi, khoảng 65–70 (không làm trẻ) |
| Tóc | Ngắn, nâu xám pha bạc, hơi gợn sóng | Tóc giả trắng dài ngang vai, buộc nơ đen sau gáy |
| Râu | Không râu | Không râu |
| Trang phục | Áo khoác dài xanh đen, viền hoa văn hình học bạc, khăn cổ trắng | Áo khoác nâu sẫm viền vàng rất nhẹ, gile, sơ mi trắng cổ ren |
| Năng lượng, mắt | Xanh lam – bạc, mắt sáng xanh nhạt | Vàng kim – tím, mắt sáng vàng tím |
| Sức mạnh | Sóng Gauss, hình học pha lê, **bàn tay pha lê khổng lồ**, miền hình học vô hạn | Xoay phức, công thức Euler, **xoắn ốc vô hạn**, đồng nhất thức Euler |
| Cách chuyển động | Ít động tác, chính xác, dứt khoát | Uyển chuyển, xoay vòng, khó đoán |

Trong mọi prompt, mô tả này được viết **đúng một bộ chữ cố định** (xem `nguon/prompts.py`, các khóa `GAUSS`, `EULER`, `STYLE`). Đừng diễn đạt lại theo cách khác giữa các lượt tạo: mô hình sẽ hiểu đó là nhân vật khác.

---

## Bước 1 · Ảnh tham chiếu

Tạo 8 ảnh sau **trước khi** tạo bất kỳ video nào. R1 là quan trọng nhất: tạo 4–8 bản, chọn một bản đúng khóa nhân vật nhất, rồi đính kèm R1 vào mọi lượt tạo sau.

Cách đính kèm tùy công cụ: *character reference*, *ingredients*, *elements*, *image prompt*, *reference image*… Ví dụ: Midjourney `--oref`/`--cref`; Kling *Elements*; Veo *Ingredients to video*; Runway *References*; Gemini, ChatGPT hoặc Flux Kontext: tải ảnh lên rồi viết "keep these exact characters".

<!-- THAM-CHIEU:BAT-DAU -->

**R1 · Hai nhân vật đứng cạnh nhau (ảnh tham chiếu CHÍNH)** (tỉ lệ 16:9)

```text
Character reference sheet for an anime film. Two characters standing side by side, full body, front view, neutral relaxed standing pose, arms at their sides, same height and same scale, about one metre apart, plain light-grey studio background, even soft lighting. On the LEFT: GAUSS: a mature European scholar in his early 50s (never young), short slightly wavy grey-brown hair with silver streaks, high forehead, sharp angular face, deep-set intelligent pale-blue eyes, clean-shaven, calm and cool expression; long dark navy-blue 19th-century frock coat with fine silver geometric embroidery on the lapels and cuffs, light shirt, white cravat, dark trousers, black boots; adult proportions, same height as Euler. On the RIGHT: EULER: an elderly European scholar in his late 60s (never young), silver-white 18th-century wig-style hair reaching the shoulders and tied neatly at the nape with a black ribbon, wise, kind but sharp face with fine wrinkles, clean-shaven, bright confident eyes; dark-brown 18th-century coat with very subtle gold trim, brown waistcoat with small gold buttons, white shirt with a lace jabot, brown breeches, white stockings, buckled shoes; elegant posture. Both faces, hands and every costume detail clearly visible. Clean model-sheet layout. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Tạo 4–8 bản, chọn bản đẹp nhất làm "ảnh gốc". Mọi lượt tạo sau đều đính kèm ảnh này. Kiểm: Gauss TRÁI, Euler PHẢI, không râu, đúng màu áo.

**R2 · Gauss · xoay 4 góc + biểu cảm** (tỉ lệ 16:9)

```text
Character turnaround model sheet of GAUSS: a mature European scholar in his early 50s (never young), short slightly wavy grey-brown hair with silver streaks, high forehead, sharp angular face, deep-set intelligent pale-blue eyes, clean-shaven, calm and cool expression; long dark navy-blue 19th-century frock coat with fine silver geometric embroidery on the lapels and cuffs, light shirt, white cravat, dark trousers, black boots; adult proportions, same height as Euler. Top row: front view, three-quarter view, side profile, back view, full body, same scale, plain light-grey background. Bottom row: head close-ups with expressions: calm, slight frown while thinking, intense focus with a faint pale-blue glow in the eyes, a small respectful nod. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Đính kèm R1 làm ảnh tham chiếu nhân vật. Dùng cho các cú cận mặt Gauss (1B, 3A, 7A) và cú quay lưng (4B).

**R3 · Euler · xoay 4 góc + biểu cảm** (tỉ lệ 16:9)

```text
Character turnaround model sheet of EULER: an elderly European scholar in his late 60s (never young), silver-white 18th-century wig-style hair reaching the shoulders and tied neatly at the nape with a black ribbon, wise, kind but sharp face with fine wrinkles, clean-shaven, bright confident eyes; dark-brown 18th-century coat with very subtle gold trim, brown waistcoat with small gold buttons, white shirt with a lace jabot, brown breeches, white stockings, buckled shoes; elegant posture. Top row: front view, three-quarter view, side profile, back view (showing the hair tied with a black ribbon), full body, same scale, plain light-grey background. Bottom row: head close-ups with expressions: calm, gentle smile, confident half-smile, intense focus with a gold-violet glow in the eyes. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Đính kèm R1. Dùng cho 1C, 3C (mắt), 4C (qua vai), 7B.

**R4 · Bàn tay (ưu tiên cao: hay lỗi ngón)** (tỉ lệ 16:9)

```text
Hand pose reference sheet for anime animation, plain light-grey background, anatomically correct hands with exactly five fingers each. Row 1, Gauss's right hand (white shirt cuff, navy sleeve with silver embroidery): open palm facing up; hand raised high; precise controlling gesture with the wrist turned. Row 2, Euler's right hand (brown sleeve with gold trim, lace cuff, older skin): index finger pointing; one finger raised upward; wrist rotating in a small circle. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Đính kèm khi tạo khung đầu 1A, 2B, 3B, 7B và mọi cú có cận bàn tay.

**R5 · Bàn tay pha lê khổng lồ (thiết kế VFX)** (tỉ lệ 16:9)

```text
VFX design sheet: a giant translucent crystal hand made of interlocking blue-silver crystal facets, glowing blue geometric lines and small crystal cells inside, light refracting on every knuckle, anatomically correct with exactly five fingers. Shown three times: open palm facing forward, half-closed, closed fist. Anime cel-shaded VFX style, dark slate-grey background. no text, no letters, no numbers, no equations anywhere in the image.
```

Đính kèm ở 4B, 4C, 5A, 5B, 5C, 7C để bàn tay giống nhau mọi cảnh. Giữ màu xanh lam–bạc của Gauss.

**R6 · Khu A · vườn táo (không nhân vật)** (tỉ lệ 16:9)

```text
Anime background art, no characters: a large old apple tree with a wide green canopy and detailed bark standing on a white stone garden terrace, one bright red apple hanging alone in the centre at head height, sunlight filtering through the leaves with dappled shadows, a white marble balustrade behind the tree overlooking a turquoise sea, classical white villa arches at the right edge, sunny classical European coastal world: bright blue sky with large white cumulus clouds, turquoise sea, white limestone cliffs, white marble balustrades and ancient columns. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Thêm bản hoàng hôn cho Shot 8: thêm "golden-hour sunset, warm orange light over the sea" vào cuối prompt.

**R7 · Khu B · sân đá ven biển** (tỉ lệ 16:9)

```text
Anime background art, no characters: a wide open white stone seaside terrace that continues from the apple garden toward the sea, rows of ancient white columns on both sides, a low white balustrade at the far edge, turquoise ocean with gentle waves behind, white cliffs along the distant coastline, sunny classical European coastal world: bright blue sky with large white cumulus clouds, turquoise sea, white limestone cliffs, white marble balustrades and ancient columns. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Cùng kiến trúc với R6 (đính kèm R6 khi tạo) để hai khu thuộc một thế giới.

**R8 · Khu C · vách đá hai mỏm** (tỉ lệ 16:9)

```text
Anime background art, no characters: the top of a tall layered white limestone cliff below the villa, split into two rocky outcrops that face each other across a gap above the turquoise sea, visible geological strata, sunlit crevices, sea spray far below, wide open sky with room for giant structures, the horizon far away, sunny classical European coastal world: bright blue sky with large white cumulus clouds, turquoise sea, white limestone cliffs, white marble balustrades and ancient columns. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
```

Mỏm TRÁI là chỗ của Gauss, mỏm PHẢI là của Euler, đúng như lúc mở đầu.


<!-- THAM-CHIEU:KET-THUC -->

**Kiểm tra R1 trước khi dùng:** Gauss bên trái, Euler bên phải; cả hai không râu; tóc Gauss ngắn, tóc Euler trắng buộc sau gáy; áo xanh đen và áo nâu; mỗi bàn tay 5 ngón; không có chữ hay hình mờ.

---

## Bước 2 · 8 phân cảnh = 21 cú máy

Video mẫu cắt cảnh khoảng 2 giây một lần, còn công cụ AI chỉ tạo tốt đoạn 5–10 giây với **một** chuyển động rõ ràng. Vì vậy 8 phân cảnh được chia thành 21 cú máy ngắn, mỗi cú một ý.

**Quy tắc chung khi tạo:**

1. Tỉ lệ **16:9**, độ phân giải cao nhất có thể (1080p). Tạo dài hơn cần một chút: cú ≤ 4 s thì tạo 5 s, cú dài hơn thì tạo 8–10 s, rồi chọn đoạn đẹp nhất.
2. **Tắt tiếng** của công cụ AI, hoặc bỏ tiếng khi ghép: âm thanh đã làm sẵn và khớp từng mốc.
3. Luôn đính kèm **R1** (nhân vật) cộng các ảnh ghi ở dòng "Đính kèm" của mỗi cú.
4. Cú **CẮT/MỞ**: tạo ảnh khung đầu từ prompt *Ảnh khung đầu* (kèm R1), duyệt ảnh, rồi mới dùng ảnh đó tạo video. Rẻ và nhanh hơn nhiều so với tạo video rồi bỏ.
5. Cú **NỐI**: không tạo ảnh mới. Dùng khung cuối của cú trước làm khung đầu (xem bước 3).
6. **Không xin AI vẽ chữ hay công thức.** Mọi ký hiệu toán đến từ lớp toán. Prompt đã có sẵn câu "no text…".
7. **Để tốc độ thường** ở 2B, 5B, 7C. Ba đoạn quay chậm (9,2–9,9 s; 26,4–27,2 s; 42,3–43,0 s) do công cụ ghép làm, để quay chậm chỉ xuất hiện đúng ba chỗ như kịch bản.
8. Lưu clip vào `canh/` với tên đúng mã cú: `canh/4B.mp4`, … (đuôi .mp4, .mov, .webm đều được).

<!-- BANG:BAT-DAU -->

| Cú | Giây | Dài | Bắt đầu | Máy quay | Lớp toán phủ |
|---|---|---|---|---|---|
| 1A | 0.0–3.6 | 3.6 s | MỞ | Establishing → tilt xuống tán lá → quả táo → hai người hai bên | — |
| 1B | 3.6–4.6 | 1.0 s | CẮT | Close-up Gauss, push-in rất chậm | — |
| 1C | 4.6–6.0 | 1.4 s | CẮT | Close-up Euler, quả táo đung đưa ở mép trên khung | — |
| 2A | 6.0–7.9 | 1.9 s | CẮT | Trung cảnh chính diện, quả táo lơ lửng, hai vòng sáng dưới chân | — |
| 2B | 7.9–11.0 | 3.1 s | CẮT | Góc ngang (profile), va chạm dưới quả táo, quay chậm 9,2–9,9 s làm ở hậu kỳ | P6 9.2–10.4, quay chậm 9.2–9.9 |
| 3A | 11.0–13.9 | 2.9 s | CẮT | Trung cảnh góc hơi thấp, Gauss bước ra khỏi bóng cây lên sân đá | P1 12.2–15.2 |
| 3B | 13.9–16.2 | 2.3 s | NỐI | Tracking theo đợt sóng tới Euler (nối tiếp liền 3A) | P1 12.2–15.2, P2 15.3–16.2 |
| 3C | 16.2–17.0 | 0.8 s | CẮT | Cận cảnh mắt Euler | — |
| 4A | 17.0–19.2 | 2.2 s | CẮT | Toàn cảnh sân đá ven biển, Gauss ở giữa | — |
| 4B | 19.2–22.8 | 3.6 s | CẮT | Góc thấp nhìn lên, bàn tay pha lê hình thành (KHÔNG rút ngắn) | — |
| 4C | 22.8–24.0 | 1.2 s | CẮT | Qua vai Euler, bàn tay khổng lồ tiến tới, Euler ngẩng nhìn | — |
| 5A | 24.0–26.4 | 2.4 s | CẮT | Toàn thân Euler, mặt phẳng phức dưới chân | P2 24.6–26.4, P4 25.6–29.6 |
| 5B | 26.4–28.6 | 2.2 s | CẮT | Bàn tay khép lại (quay chậm), Euler thoát theo quỹ đạo xoắn | P4 25.6–29.6, quay chậm 26.4–27.2 |
| 5C | 28.6–31.0 | 2.4 s | NỐI | Euler trên lòng bàn tay, camera bay vòng 180° | P4 25.6–29.6 |
| 6A | 31.0–33.4 | 2.4 s | MỞ | Từ trên cao nhìn xuống biển, hạ dần lộ hai mỏm đá | P3 32.6–38.0 |
| 6B | 33.4–38.0 | 4.6 s | NỐI | Orbit quanh chiến trường, khối hình học bay qua ống kính | P3 32.6–38.0, P4 33.5–38.0 |
| 7A | 38.0–39.4 | 1.4 s | CẮT | Trung cảnh góc thấp Gauss, quả cầu khổng lồ sau lưng | P3 38.2–39.4 |
| 7B | 39.4–41.4 | 2.0 s | CẮT | Trung cảnh Euler, Euler's Identity phát sáng phía sau | P5 39.6–42.6 |
| 7C | 41.4–44.0 | 2.6 s | CẮT | Siêu rộng → chính diện, quay chậm 42,3–43,0 s, va chạm | P5 39.6–42.6, P6 42.9–44.4, quay chậm 42.3–43.0 |
| 8A | 44.0–46.8 | 2.8 s | CẮT | Ánh sáng tan, push-in vào vườn táo lúc hoàng hôn | P6 42.9–44.4 |
| 8B | 46.8–48.5 | 1.7 s | NỐI | Quả táo giữa hai người, camera lùi xa, khung kết | — |

<!-- BANG:KET-THUC -->

### Prompt từng cú máy

Cùng nội dung với `prompt/<mã>.txt`. Negative prompt chung ở cuối mục này.

<!-- PROMPT:BAT-DAU -->

### Shot 1 · The Apple of Destiny — Quả táo định mệnh (0.0–6.0 s, khu A)

**1A** · 0.0–3.6 s (3.6 s) · Establishing → tilt xuống tán lá → quả táo → hai người hai bên · **MỞ**: tạo khung đầu mới · đính kèm: R6, R1, R4

- Ảnh khung đầu:
  ```text
  Anime film frame. Close view inside the lush green canopy of a large apple tree against a bright blue sky with white clouds, sunbeams streaming through the leaves, a single red apple visible at the bottom of the frame. No people. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Ảnh khung cuối (tùy chọn):
  ```text
  Anime film frame, wide two-shot in the apple garden at midday: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) stands on the LEFT and Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) stands on the RIGHT, facing each other three metres apart, the large apple tree between and behind them, a single red apple hanging between them at head height; Gauss holds his right hand forward, palm up; Euler points his index finger at the apple; white balustrade and turquoise sea behind. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Slow, smooth crane-down shot. The camera starts inside the sunlit canopy, leaves swaying in a light breeze, dappled light flickering. It glides down past the branches to a bright red apple, then continues down and back to reveal Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) on the left and Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) on the right. As they come into view, Gauss slowly raises his right hand, palm up; Euler lifts his arm and points at the apple. A calm, silent moment; gentle wind moves their coats and the leaves. No cuts. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Dùng chế độ Khung đầu + Khung cuối (Start/End frame). Nếu nhân vật hiện ra bị méo, tách làm hai: tạo riêng đoạn lá → táo, rồi đoạn hai người.

**1B** · 3.6–4.6 s (1.0 s) · Close-up Gauss, push-in rất chậm · **CẮT**: tạo khung đầu mới · đính kèm: R2, R1

- Ảnh khung đầu:
  ```text
  Anime film frame, close-up portrait of GAUSS: a mature European scholar in his early 50s (never young), short slightly wavy grey-brown hair with silver streaks, high forehead, sharp angular face, deep-set intelligent pale-blue eyes, clean-shaven, calm and cool expression; long dark navy-blue 19th-century frock coat with fine silver geometric embroidery on the lapels and cuffs, light shirt, white cravat, dark trousers, black boots; adult proportions, same height as Euler, three-quarter view facing right, framed from the shoulders up, the apple garden softly out of focus behind him (green leaves, blue sky), eyes looking off-screen right toward the apple, calm expression. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Very slow push-in on Gauss's face. He narrows his eyes slightly and his brows draw together into a subtle frown as he studies the apple. One natural blink, slight breathing movement, a few strands of hair stir in the breeze. Nothing else moves. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Chỉ dùng khoảng 1 giây: tạo 5 giây rồi chọn đoạn biểu cảm đẹp nhất bằng "vao" trong cat-canh.json.

**1C** · 4.6–6.0 s (1.4 s) · Close-up Euler, quả táo đung đưa ở mép trên khung · **CẮT**: tạo khung đầu mới · đính kèm: R3, R1

- Ảnh khung đầu:
  ```text
  Anime film frame, close-up portrait of EULER: an elderly European scholar in his late 60s (never young), silver-white 18th-century wig-style hair reaching the shoulders and tied neatly at the nape with a black ribbon, wise, kind but sharp face with fine wrinkles, clean-shaven, bright confident eyes; dark-brown 18th-century coat with very subtle gold trim, brown waistcoat with small gold buttons, white shirt with a lace jabot, brown breeches, white stockings, buckled shoes; elegant posture, three-quarter view facing left, framed from the shoulders up, the red apple hanging softly blurred at the top-left of the frame, apple leaves and blue sky behind. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Slow push-in. Euler's mouth curves into a small, confident smile and his eyes flick up toward the apple. In the soft-focus background the apple begins to sway gently on its stem. The breeze moves his hair ribbon. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Kiểm tra kỹ: không được mọc râu, tóc vẫn buộc nơ đen.

### Shot 2 · The First Challenge — Thử thách đầu tiên (6.0–11.0 s, khu A)

**2A** · 6.0–7.9 s (1.9 s) · Trung cảnh chính diện, quả táo lơ lửng, hai vòng sáng dưới chân · **CẮT**: tạo khung đầu mới · đính kèm: R6, R1

- Ảnh khung đầu:
  ```text
  Anime film frame, medium-wide frontal symmetrical shot in the apple garden: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) on the LEFT and Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) on the RIGHT facing each other, the red apple hanging on its branch between them, the apple tree behind, white balustrade and sea. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  The red apple detaches from its stem and floats slowly down to hover in mid-air between them at chest height, turning gently. A glowing blue-silver ring with fine coordinate grid lines draws itself on the stone floor around Gauss's feet; a moment later a golden circle with a violet inner ring draws itself around Euler's feet. Both men glance down at the rings, then back at each other. Their coats ripple in a rising wind. Steady camera, slight push-in. The rings contain no text or numbers. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Vòng tọa độ (xanh) và vòng tròn (vàng) là hình học đơn giản, AI vẽ được, không cần lớp phủ.

**2B** · 7.9–11.0 s (3.1 s) · Góc ngang (profile), va chạm dưới quả táo, quay chậm 9,2–9,9 s làm ở hậu kỳ · **CẮT**: tạo khung đầu mới · đính kèm: R1, R4, khung cuối 2A

- Ảnh khung đầu:
  ```text
  Anime film frame, side-angle shot at chest height: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) on the LEFT facing right and Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) on the RIGHT facing left, the red apple floating exactly between them, a glowing blue ring on the floor under Gauss and a golden ring under Euler, the apple tree canopy at the top of the frame, sea behind. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Both men thrust their right hands forward at the same moment (anticipation: shoulders draw back first, then the arm extends). A beam of blue-silver energy streams from Gauss's palm and a beam of gold-violet energy from Euler's fingertip; they meet directly beneath the apple and collide in one bright point. A ring-shaped shockwave of light bursts outward, leaves are torn from the tree and swirl upward, coats whip back. One light camera shake at the moment of impact. Normal speed. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Để TỐC ĐỘ THƯỜNG: đoạn quay chậm 9,2–9,9 s do dung-phim.py làm (hoặc đường cong tốc độ trong CapCut). Lớp P6 (nhỏ) phủ lên chỗ va chạm.

### Shot 3 · Gauss Strikes First — Gauss ra đòn trước (11.0–17.0 s, khu A→B)

**3A** · 11.0–13.9 s (2.9 s) · Trung cảnh góc hơi thấp, Gauss bước ra khỏi bóng cây lên sân đá · **CẮT**: tạo khung đầu mới · đính kèm: R2, R7, R1

- Ảnh khung đầu:
  ```text
  Anime film frame, medium shot from a slightly low angle: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) at the edge of the apple tree's shade, about to step onto the bright white stone terrace, columns and turquoise sea behind him, his face calm and focused. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Gauss takes one deliberate step forward onto the white stone (weight shifts naturally, coat swings and settles), then raises his right hand high above his head. Behind him a field of translucent blue geometry appears: wireframe spheres, cubes, octahedra and icosahedra orbiting his body in an orderly ring. Then he brings his hand down in one sharp, precise motion. His eyes glow pale blue. Slow push-in, low angle. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Lớp P1 (đường cong phân phối chuẩn → mặt Gauss → đợt sóng) phủ từ 12,2 s. Nếu AI đã vẽ trường hình học đẹp, giảm "manh" của P1 xuống 0,6.

**3B** · 13.9–16.2 s (2.3 s) · Tracking theo đợt sóng tới Euler (nối tiếp liền 3A) · **NỐI**: khung đầu = khung cuối cú trước · đính kèm: khung cuối 3A (KHUNG ĐẦU)

- Prompt video:
  ```text
  Continuing from the previous frame: the camera tracks right, following a smooth bell-shaped wave of blue geometric light racing from Gauss toward Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) across the terrace. At the last moment Euler leans gracefully aside, his long brown coat flaring; he smiles slightly, then rotates his right wrist in a small circle: a gold-violet ring of light forms around his hand and the blue wave is deflected sideways, sliding past him and dispersing. Fluid motion, no teleporting. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Cú NỐI: lấy khung cuối 3A bằng `python3 dung-phim.py khung-cuoi 3A`, dùng nguyên ảnh đó làm Start frame. Lớp P2 (vòng số phức) phủ ở 15,3 s.

**3C** · 16.2–17.0 s (0.8 s) · Cận cảnh mắt Euler · **CẮT**: tạo khung đầu mới · đính kèm: R3

- Ảnh khung đầu:
  ```text
  Anime film frame, extreme close-up of EULER: an elderly European scholar in his late 60s (never young), silver-white 18th-century wig-style hair reaching the shoulders and tied neatly at the nape with a black ribbon, wise, kind but sharp face with fine wrinkles, clean-shaven, bright confident eyes; dark-brown 18th-century coat with very subtle gold trim, brown waistcoat with small gold buttons, white shirt with a lace jabot, brown breeches, white stockings, buckled shoes; elegant posture's left eye: fine wrinkles, a white eyebrow, bright warm iris, detailed eyelashes, soft rim light. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Gold and violet light kindles inside the iris and swirls in a slow ring; a tiny specular glint passes across the eye. The eyelid narrows very slightly. Static camera. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Cú ngắn 0,8 s: tạo 5 s, lấy đoạn ánh sáng bùng lên.

### Shot 4 · The Giant Hand Awakens — Bàn tay khổng lồ thức tỉnh (17.0–24.0 s, khu B)

**4A** · 17.0–19.2 s (2.2 s) · Toàn cảnh sân đá ven biển, Gauss ở giữa · **CẮT**: tạo khung đầu mới · đính kèm: R7, R1, R2

- Ảnh khung đầu:
  ```text
  Anime film frame, wide establishing shot of the white stone seaside terrace with ancient white columns on both sides, turquoise sea and sky behind: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) stands alone at the centre of the terrace, small in frame; Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) stands far to the right, facing him. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Gauss slowly raises his right arm toward the sky. The light dims slightly as a vast shadow falls across the terrace and the sky above darkens a little, as if something enormous is forming overhead. The wind picks up; clouds drift. Locked camera with a very slight push-in. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Giữ Euler ở mép PHẢI khung.

**4B** · 19.2–22.8 s (3.6 s) · Góc thấp nhìn lên, bàn tay pha lê hình thành (KHÔNG rút ngắn) · **CẮT**: tạo khung đầu mới · đính kèm: R5, R2, khung cuối 4A

- Ảnh khung đầu:
  ```text
  Anime film frame, low-angle shot looking up past Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven), seen from behind in the lower-left foreground with his right arm raised, toward a vast sky above the sea; faint blue crystal light beginning to gather high in the air. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  A colossal translucent crystal hand assembles in the sky above Gauss, tens of times larger than him: first the wrist crystallises out of the air, then the palm spreads open, then the five fingers grow and extend one by one, each joint snapping into place with interlocking blue-silver facets and glowing blue geometric lines inside. Light refracts across the knuckles; the sea below reflects silver-blue light. Gauss turns his wrist and the giant hand mirrors the motion exactly. The camera slowly tilts up to show its enormous scale. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: CẢNH KHÔNG ĐƯỢC RÚT NGẮN. Tạo 8–10 s, giữ 3,6 s đẹp nhất. Đính kèm R5 để bàn tay đúng thiết kế, đếm đủ 5 ngón.

**4C** · 22.8–24.0 s (1.2 s) · Qua vai Euler, bàn tay khổng lồ tiến tới, Euler ngẩng nhìn · **CẮT**: tạo khung đầu mới · đính kèm: R3, R5, R7

- Ảnh khung đầu:
  ```text
  Anime film frame, over-the-shoulder shot from behind EULER: an elderly European scholar in his late 60s (never young), silver-white 18th-century wig-style hair reaching the shoulders and tied neatly at the nape with a black ribbon, wise, kind but sharp face with fine wrinkles, clean-shaven, bright confident eyes; dark-brown 18th-century coat with very subtle gold trim, brown waistcoat with small gold buttons, white shirt with a lace jabot, brown breeches, white stockings, buckled shoes; elegant posture (right foreground, back three-quarter view, the black ribbon in his hair visible), looking across the terrace at the giant translucent blue-silver crystal hand hovering in the sky. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  The giant crystal hand advances slowly toward Euler, its shadow sweeping over the stone floor. Euler tilts his head up to look at it, completely calm; his coat flutters in the displaced wind. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Euler vẫn ở bên PHẢI khung.

### Shot 5 · Euler Breaks the Geometry — Euler phá vỡ hình học (24.0–31.0 s, khu B)

**5A** · 24.0–26.4 s (2.4 s) · Toàn thân Euler, mặt phẳng phức dưới chân · **CẮT**: tạo khung đầu mới · đính kèm: R3, R5, R7

- Ảnh khung đầu:
  ```text
  Anime film frame, full shot of Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) at the centre of the white terrace, facing the camera, the giant crystal hand looming above-left in the background. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Euler spreads both arms out to the sides. A soft golden and violet glow spreads flat across the floor beneath his feet, like a luminous disc. Several thin gold-violet rings begin to rotate around him at different angles. He leans into a graceful spiral movement, his feet lifting off the ground as he glides along a curved orbit. The glow contains no text or numbers. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Mặt phẳng phức có trục, đường tròn đơn vị và công thức e^(iθ) = cos θ + i sin θ do lớp P2 phủ lên (24,6 s), nên ở đây chỉ xin ánh sáng nền dưới chân.

**5B** · 26.4–28.6 s (2.2 s) · Bàn tay khép lại (quay chậm), Euler thoát theo quỹ đạo xoắn · **CẮT**: tạo khung đầu mới · đính kèm: R5, R3, khung cuối 5A

- Ảnh khung đầu:
  ```text
  Anime film frame, medium-wide shot: the giant translucent crystal hand reaching down around Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven), who is gliding in a curved path in mid-air, gold-violet rings around him, terrace and sea below. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  The giant crystal hand snaps shut around the place where Euler was, its fingers curling naturally joint by joint into a fist. But Euler has already slipped out along a spiral trajectory, gliding up and around the closing fingers. A huge golden ring of light flares behind the hand, and two energy rings, one gold and one violet, twist around each other. Normal speed. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Quay chậm 26,4–27,2 s làm ở hậu kỳ. Lớp P4 (xoắn ốc Euler) phủ từ 25,6 s.

**5C** · 28.6–31.0 s (2.4 s) · Euler trên lòng bàn tay, camera bay vòng 180° · **NỐI**: khung đầu = khung cuối cú trước · đính kèm: khung cuối 5B (KHUNG ĐẦU)

- Prompt video:
  ```text
  Continuing from the previous frame: Euler lands lightly on top of the closed crystal fist and stands there. The camera orbits 180 degrees around him. He points down; a gold-violet beam pierces straight down through the crystal. Glowing cracks race across the crystal surface, then the whole hand breaks apart into thousands of drifting blue light particles. No injury. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Sau khi bay vòng 180°, Euler tạm ở bên kia khung: chấp nhận được vì cảnh chỉ có một người. Shot 6 đưa hai người về đúng TRÁI/PHẢI.

### Shot 6 · Battle Above the Ocean — Trận chiến trên đại dương (31.0–38.0 s, khu C)

**6A** · 31.0–33.4 s (2.4 s) · Từ trên cao nhìn xuống biển, hạ dần lộ hai mỏm đá · **MỞ**: tạo khung đầu mới · đính kèm: R8, R1

- Ảnh khung đầu:
  ```text
  Anime film frame, top-down aerial view high above the turquoise sea: two white limestone rocky outcrops facing each other across a gap of water, a tiny navy-coated figure on the LEFT outcrop and a tiny brown-coated figure on the RIGHT outcrop, waves and foam far below. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Ảnh khung cuối (tùy chọn):
  ```text
  Anime film frame, side view of the cliffs: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) standing on the LEFT outcrop and Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) on the RIGHT outcrop, facing each other across the gap above the sea, both raising their hands, wide sky above. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  The camera descends from directly overhead and tilts forward into a side view, revealing Gauss on the left outcrop and Euler on the right outcrop, facing each other across the gap. Gauss raises both hands and translucent blue-silver geometric structures (spheres, polyhedra, intersecting planes) begin to assemble in the air on his side. Strong sea wind. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Đổi khu (B → C): tạo mới từ R8 + R1, không nối từ 5C. Lớp P3 (miền hình học) phủ từ 32,6 s.

**6B** · 33.4–38.0 s (4.6 s) · Orbit quanh chiến trường, khối hình học bay qua ống kính · **NỐI**: khung đầu = khung cuối cú trước · đính kèm: khung cuối 6A (KHUNG ĐẦU)

- Prompt video:
  ```text
  Continuing from the previous frame: Euler opens his arms and a gigantic golden spiral unfurls behind him, its coils rotating in different directions in layered depth. The two domains expand and overlap above the sea: blue-silver spheres travel along gold-violet orbits. The camera orbits slowly around the battlefield; a few crystal blocks fly past very close to the lens. The sea below mirrors both colours. Strong wind, sea spray. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Cú dài 4,6 s: tạo 8–10 s. Giữ Gauss bên TRÁI, Euler bên PHẢI dù camera bay vòng (bay ít hơn 90°).

### Shot 7 · The Ultimate Collision — Va chạm tối thượng (38.0–44.0 s, khu C)

**7A** · 38.0–39.4 s (1.4 s) · Trung cảnh góc thấp Gauss, quả cầu khổng lồ sau lưng · **CẮT**: tạo khung đầu mới · đính kèm: R2, R8

- Ảnh khung đầu:
  ```text
  Anime film frame, medium low-angle shot of Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) standing on the left cliff outcrop, sky and sea behind him, faint blue-silver light gathering around his hands. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Gauss draws energy inward, arms angled down and out, eyes glowing intense pale blue; behind him an enormous geodesic sphere of blue-silver light lines assembles. His coat and hair are blown back by the rising energy. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Lớp P3 (quả cầu trắc địa) có thể phủ thêm từ 38,2 s.

**7B** · 39.4–41.4 s (2.0 s) · Trung cảnh Euler, Euler's Identity phát sáng phía sau · **CẮT**: tạo khung đầu mới · đính kèm: R3, R8

- Ảnh khung đầu:
  ```text
  Anime film frame, medium shot of Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) standing on the right cliff outcrop, sky and sea behind him, a warm golden glow rising behind his back. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Euler raises one index finger toward the sky and smiles calmly. Behind him a vast warm golden and violet glow brightens in the sky, pulsing gently. His hair ribbon and coat flutter. The glow contains no text, letters or symbols. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Vòng vàng, năm ký hiệu e, i, π, 1, 0 và đẳng thức e^(iπ) + 1 = 0 do lớp P5 phủ (39,6 s). Đừng để AI vẽ chữ: sẽ ra ký hiệu sai.

**7C** · 41.4–44.0 s (2.6 s) · Siêu rộng → chính diện, quay chậm 42,3–43,0 s, va chạm · **CẮT**: tạo khung đầu mới · đính kèm: R5, R1, R8

- Ảnh khung đầu:
  ```text
  Anime film frame, extreme wide shot of the two cliff outcrops above the sea: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) small on the LEFT, Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) small on the RIGHT, a giant blue-silver crystal hand forming beside Gauss and a giant golden spiral forming beside Euler, huge sky. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  Gauss sends the giant crystal hand forward one last time from the left; Euler sends an infinite golden spiral from the right. Both powers rush toward the centre above the sea. The camera swings to a frontal view as they collide at the centre: a single white point of light, then a huge blue-and-gold explosion of light spreading across the sky. The camera shakes with the shockwave, then settles. No injury. Normal speed. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Quay chậm 42,3–43,0 s ở hậu kỳ. Lớp P6 (va chạm) phủ từ 42,9 s.

### Shot 8 · Two Legends — Hai huyền thoại (44.0–48.5 s, khu A)

**8A** · 44.0–46.8 s (2.8 s) · Ánh sáng tan, push-in vào vườn táo lúc hoàng hôn · **CẮT**: tạo khung đầu mới · đính kèm: R6 (bản hoàng hôn), R1

- Ảnh khung đầu:
  ```text
  Anime film frame, golden-hour wide shot of the apple garden at sunset: Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven) on the LEFT and Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven) on the RIGHT standing face to face, unharmed, costumes intact and identical to the reference, the apple tree between them, warm orange sunlight over the sea, a few fading sparkles of light in the air. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Prompt video:
  ```text
  The last sparkles of light fade away. The camera slowly pushes in. Euler smiles softly; Gauss looks at him and gives a small, respectful nod. Gentle breeze, leaves swaying, warm sunset light. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Ánh hoàng hôn là chủ ý (trận đấu kéo dài tới chiều). Kiểm tra trang phục giống hệt R1.

**8B** · 46.8–48.5 s (1.7 s) · Quả táo giữa hai người, camera lùi xa, khung kết · **NỐI**: khung đầu = khung cuối cú trước · đính kèm: khung cuối 8A (KHUNG ĐẦU)

- Prompt video:
  ```text
  Continuing from the previous frame: a single red apple hangs on its branch between them, catching the sunset light. The camera slowly pulls back to a wide, beautiful final composition: two small figures, the apple tree, the sea glowing orange under the setting sun. Hold the final frame. Nothing else moves except leaves and waves. premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9. no text, no letters, no numbers, no equations anywhere in the image.
  ```
- Mẹo: Khung kết: không thêm chữ.


<!-- PROMPT:KET-THUC -->

**Negative prompt chung** (dán vào ô *negative prompt* nếu công cụ có; nếu không có ô đó thì bỏ qua, vì phần "no text…" đã nằm trong prompt):

```text
low quality, low resolution, blurry faces, inconsistent character design, changing costumes, changing hairstyles, incorrect historical appearance, incorrect character proportions, distorted anatomy, extra fingers, missing fingers, fused fingers, broken hands, duplicated characters, swapped characters, floating feet, foot sliding, robotic movement, unnatural body mechanics, stiff animation, frozen facial expression, excessive camera shake, random zoom, sudden teleportation, flickering textures, morphing, inconsistent lighting, flat 2D geometry, beard, long beard, moustache, young-looking Gauss, young-looking Euler, meaningless symbols, incorrect equations, unreadable text, random text, letters, numbers, subtitles, watermark, TikTok logo, creator username, signature, excessive motion blur, plastic 3D cartoon appearance, photorealistic live-action appearance, childish animation, gore, blood, graphic injury
```

### Lỗi thường gặp và cách sửa

| Lỗi | Cách sửa |
|---|---|
| Gauss và Euler đổi bên | Lật ngang clip: `"lat": true` trong `canh/cat-canh.json` (chỉ khi cảnh không có chữ hay vật bất đối xứng). Hoặc tạo lại, nhắc "Gauss on the LEFT". |
| Mọc râu, đổi màu áo, Gauss trông trẻ | Tạo lại, đính kèm R1 và R2/R3, giảm độ "sáng tạo" (creativity/guidance) nếu công cụ có. |
| Bàn tay sai ngón | Đính kèm R4/R5. Chọn đoạn tay ít lộ hoặc cắt ngắn bằng `"vao"`. |
| Nhân vật trôi, trượt chân | Tạo lại với chuyển động camera đơn giản hơn, hoặc rút ngắn đoạn dùng. |
| AI tự vẽ chữ, công thức lạ | Tạo lại. Nếu chữ nhỏ ở góc thì phủ lớp toán lên che, hoặc cắt khung. |
| Đầu clip hỏng (mấy khung đầu méo) | Bỏ phần đầu: `"vao": 0.5` trong `canh/cat-canh.json`. |
| Clip đã tự quay chậm | `"quay_cham": false` cho cú đó, để không làm chậm hai lần. |
| Clip quá ngắn | Công cụ ghép tự làm chậm cho vừa và báo trong `danh-sach`. Tốt hơn là tạo dài hơn. |

---

## Bước 3 · Nối chuyển động

Có hai kiểu nối giữa các cú (cột "Bắt đầu" trong bảng trên):

- **NỐI** (3B, 5C, 6B, 8B): chuyển động liền mạch, không cắt cảnh. Lấy **khung cuối** của cú trước làm **khung đầu** (Start frame / image-to-video) của cú sau. Vẫn đính kèm R1 để mặt không trôi dần.
- **CẮT / MỞ** (các cú còn lại): cắt sang góc máy mới, như video mẫu. **Không** dùng khung cuối làm khung đầu, vì như vậy mỗi lần nối nhân vật lại lệch thêm một chút. Hãy tạo khung đầu mới từ R1 + ảnh bối cảnh. Khung cuối cú trước chỉ dùng làm ảnh tham khảo ánh sáng và vị trí: ai đứng đâu, trời sáng hay tối, hướng gió.

Lấy khung cuối bằng công cụ (cần `python3` và `ffmpeg`):

```bash
cd nguon
python3 dung-phim.py danh-sach            # 21 cú: mốc, độ dài cần, đã có clip chưa, NỐI hay CẮT
python3 dung-phim.py khung-cuoi 3A        # khung cuối của đoạn 3A sẽ dùng trong phim → canh/khung-cuoi/3A.png
python3 dung-phim.py khung-cuoi tat-ca
python3 dung-phim.py ghep                 # ghép → gauss-vs-euler.mp4 (1080p, 24 khung/giây, 48,5 s, lớp toán + âm thanh)
python3 dung-phim.py kiem-tra             # tờ kiểm tra mọi chỗ nối → canh/kiem-tra.jpg
```

`khung-cuoi` lấy khung cuối **sau khi đã cắt** theo `canh/cat-canh.json`, tức đúng khung xuất hiện trong phim chứ không phải khung cuối của tệp gốc.

`ghep` làm những việc sau:

- Cắt mỗi clip đúng độ dài và đưa về 1920×1080, 24 khung/giây.
- Làm chậm 0,4× trong ba đoạn quay chậm.
- Phủ lớp toán đúng giây và đúng chỗ.
- Gắn âm thanh.
- Cú nào chưa có clip thì lấy tạm đoạn của bản dựng thô. Vì vậy bạn có thể ghép thử bất cứ lúc nào, kể cả khi mới có 3/21 cú.

Tinh chỉnh từng cú trong `canh/cat-canh.json` (tùy chọn):

```json
{ "1A": { "vao": 0.8 }, "4B": { "vao": 0.3, "toc_do": 0.9 }, "5B": { "quay_cham": false }, "7C": { "lat": true } }
```

**Dựng bằng CapCut thay vì công cụ ghép:** đặt các clip theo mốc trong bảng; tắt tiếng clip; thêm `am-thanh/am-thanh-tron.m4a` ở giây 0; làm chậm bằng *Tốc độ → Đường cong* ở ba đoạn quay chậm; thêm lớp toán theo bảng dưới.

### Lớp toán: phủ ở đâu

Mỗi lớp là video nền đen. Trong CapCut: thêm làm *lớp phủ* (overlay) phía trên video, chọn **Chế độ hòa trộn → Màn hình** (Screen), rồi chỉnh vị trí và cỡ. Màu đen biến mất, chỉ còn ánh sáng công thức. Công cụ ghép làm việc này tự động.

| Lớp | Giây trong phim | Nội dung | Vị trí gợi ý (tâm x, tâm y, cỡ) |
|---|---|---|---|
| P6 | 9,15–10,4 | Va chạm đầu tiên (bản nhỏ, độ mạnh 55%) | giữa, 60% |
| P1 | 12,2–15,2 | Đường cong phân phối chuẩn, công thức f(x), mặt Gauss 3D, đợt sóng | giữa, 100% |
| P2 | 15,3–16,2 | Vòng số phức quanh tay Euler (Euler bẻ sóng) | phải 66%, 55% |
| P2 | 24,6–26,4 | Mặt phẳng phức, đường tròn đơn vị, **e^(iθ) = cos θ + i sin θ** | giữa thấp, 100% |
| P4 | 25,6–29,6 | Xoắn ốc Euler (clothoid) và xoắn ốc logarit | giữa, 95% |
| P3 | 32,6–38,0 | Miền hình học: tọa độ, mặt phẳng, khối đa diện đều, quả cầu trắc địa | trái 40%, 100% |
| P4 | 33,5–38,0 | Xoắn ốc khổng lồ phía Euler | phải 70%, 85% |
| P3 | 38,2–39,4 | Quả cầu trắc địa sau lưng Gauss | trái 45%, 100% |
| P5 | 39,6–42,6 | e, i, π, 1, 0 rồi **e^(iπ) + 1 = 0**, hội tụ một điểm | giữa cao, 85% |
| P6 | 42,9–44,4 | Va chạm cuối: điểm trắng, sóng xung kích xanh bạc / vàng tím | giữa, 100% |

Giá trị chính xác nằm ở `lop_toan` trong `nguon/timeline.json`. Nếu khung hình clip AI khác (ví dụ Euler đứng lệch hơn), sửa `vi_tri` ở đó rồi ghép lại.

---

## Bước 4 · Âm thanh

Đã dựng xong, 48,5 s, khớp từng mốc của `timeline.json`. Nhạc ở giọng Rê, 120 nhịp/phút: piano, dây, kèn đồng, hợp xướng, trống taiko, timpani. Hiệu ứng tổng hợp gồm: pha lê, kính vỡ, chuông, sóng xung kích, vụ nổ, gió, sóng biển, chim, lá. Độ lớn được nâng dần từ đầu tới cao trào ở 43,3 s rồi lắng xuống.

Đo được: −16,2 LUFS, đỉnh −0,9 dBTP, không méo.

| Giây | Hình | Âm thanh |
|---|---|---|
| 0–6 | Vườn táo, hai người, im lặng ở 3,2 | Piano rải hợp âm Rê trưởng, chim, lá; một nốt treo trong khoảnh khắc im lặng |
| 6–9,2 | Táo bay, hai vòng dưới chân | Nhạc chuyển Rê thứ, bass vào; tiếng pha lê (Gauss, trái) và chuông (Euler, phải) |
| 9,2–9,9 | **Va chạm đầu tiên** (quay chậm) | Sub boom, tiếng nứt, nhịp tim, âm thanh bị lọc trầm như dưới nước |
| 9,9–11 | Sóng ánh sáng, lá bay | Whoosh quét trái sang phải; dây móc kép tăng nhịp |
| 11–17 | Gauss ra đòn, Euler né và bẻ sóng | Taiko và violin; pha lê hình thành; sub ở 13,9; chuông vòng phức 15,6 |
| 17–24 | **Bàn tay pha lê khổng lồ** | Kèn đồng trầm, hợp xướng, timpani; tiếng mài pha lê cho cổ tay, lòng bàn tay, 5 ngón (5 nốt lên dần) |
| 24–31 | Euler xoay, tay khép (quay chậm 26,4), bàn tay vỡ | Arpeggio quay trái phải; tiếng mài và nhịp tim khi tay khép; tia xuyên, nứt, vỡ |
| 31–38 | Vách đá, hai miền chồng lên nhau | Toàn dàn nhạc, gió biển mạnh; whoosh bay qua ống kính |
| 38–42,3 | Tuyệt kỹ: e, i, π, 1, 0 | 5 tiếng chuông ngũ cung cho 5 ký hiệu; hợp âm chuông khi đẳng thức hoàn chỉnh (41,2) |
| 42,3–43,0 | Lao vào nhau (quay chậm) | Nhịp tim, mọi thứ lọc trầm, hút hơi |
| **43,3** | **Vụ nổ** | Cao trào: vụ nổ, crash, whoosh toàn dải, kính vỡ |
| 44–48,5 | Hoàng hôn, gật đầu, táo | Nhạc hạ, piano Rê trưởng, chim và sóng biển |

Muốn đổi mốc: sửa `nguon/timeline.json` rồi chạy `python3 nguon/am-thanh.py`. Muốn tự cân lại: dùng hai lớp `nhac-nen` và `hieu-ung`.

---

## Bước 5 · Kiểm tra cuối

Chạy `python3 nguon/dung-phim.py kiem-tra`. Lệnh này tạo `canh/kiem-tra.jpg`: mỗi hàng là một chỗ nối, khung cuối cú trước đặt cạnh khung đầu cú sau, có ghi nguồn (AI hay bản thô). Xem tờ đó, rồi xem toàn phim ở tốc độ thường và một lần nữa từng khung ở các đoạn quay chậm.

**Khuôn mặt**
- [ ] Gauss: mặt sắc, trán cao, không râu, không trẻ. Euler: già dặn, không râu.
- [ ] Mắt nhìn đúng hướng (về phía đối thủ hoặc quả táo), không lác, không chớp méo.
- [ ] Mắt sáng đúng màu khi dùng sức mạnh: Gauss xanh nhạt, Euler vàng tím (3A, 3C, 7A).

**Trang phục và tóc**
- [ ] Gauss: áo xanh đen viền bạc, khăn cổ trắng, tóc ngắn nâu xám ở **mọi** cú.
- [ ] Euler: áo nâu sẫm viền vàng, tóc trắng buộc nơ đen ở **mọi** cú (kể cả cú quay lưng 4C).
- [ ] Không đổi trang phục sau trận đấu (8A, 8B).

**Tỉ lệ cơ thể và chuyển động**
- [ ] Hai người cao bằng nhau; người lớn, không biến dạng.
- [ ] Bàn tay 5 ngón ở các cú cận tay (1A, 2B, 3A, 3B, 4A, 7B). Bàn tay pha lê 5 ngón (4B, 5B, 7C).
- [ ] Không trượt chân, không dịch chuyển tức thời, không nhân đôi người.

**Công thức toán** (chỉ lấy từ lớp toán)
- [ ] e^(iθ) = cos θ + i sin θ đúng ở 24,6–26,4 s.
- [ ] e^(iπ) + 1 = 0 đúng ở 41,2–42,6 s; năm ký hiệu hiện theo thứ tự e, i, π, 1, 0.
- [ ] Không còn chữ, số hay ký hiệu lạ do AI vẽ trong clip.

**Chuyển cảnh và không gian**
- [ ] Gauss luôn bên trái, Euler bên phải ở mọi cú hai người (ngoại lệ chấp nhận: 5C sau khi camera bay vòng 180°).
- [ ] Các cú NỐI (3B, 5C, 6B, 8B) liền mạch, không giật hình.
- [ ] Ánh sáng hợp lý: trưa ở shot 1–5, vách đá shot 6–7, hoàng hôn shot 8.
- [ ] Quay chậm chỉ ở ba chỗ: 9,2–9,9; 26,4–27,2; 42,3–43,0.

**Khác**
- [ ] Không có hình mờ, logo, tên tài khoản (của công cụ AI hay của video mẫu), không có phụ đề lạ.
- [ ] Không máu, không thương tích.
- [ ] Khung kết (48,5 s) không có chữ.
- [ ] Âm thanh: tiếng va chạm khớp hình ở 9,2 và 43,0–43,3; bàn tay hình thành khớp tiếng mài ở 19,5–22,0.
