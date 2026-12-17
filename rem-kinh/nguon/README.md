# Rèm kính ô tô — mã dựng video 9:16

Một video 9:16 (1080×1920, 30 khung/giây, 3:16,0): **clip gốc → chậm dần rồi dừng hình, máy quay đẩy vào ô kính sau → khoang xe 3D như thật nở ra từ ô kính (không chớp sáng) → lời giải từng bước → giới thiệu trang mô phỏng 3D** (cuối video hiện địa chỉ trang, không dùng mã QR). 11 giây đầu là clip gốc của @hoctoan_ngochuyenlb (TikTok), giữ nguyên tiếng; phần còn lại vẽ bằng **Three.js** (khoang xe: ghế da, ốp gỗ, đèn viền, ô kính sau hình parabol, rèm lưới điện, nắng chiều, cảnh đường quê trôi ngoài cửa) và **canvas 2D** (chữ, thẻ công thức MathJax, thẻ đề, đồ thị v–t, Casio, ba cái bẫy, điện thoại). Mỗi khung tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `../xe-3d.js` | **Thế giới 3D dùng chung** cho trang mô phỏng và video: khoang xe, cửa sau có ô kính parabol (cạnh đáy 120 cm, cao 40 cm), tấm rèm điện có mép luôn song song cạnh đáy, nút rèm, nắng và bụi trong tia nắng, cảnh ngoài đường; lớp toán (viền kính, trục, tô phần che / phần hở, nhãn) và phần toán: `vOf`, `hOf`, `tOfH`, `areaAbove`, `fracOf`, `T_HALF` (≈ 1,6504 s), `H_HALF` (≈ 14,80 cm), ba thời điểm bẫy. Đổi tọa độ bài toán (cm) sang tọa độ 3D bằng `G3`. |
| `kichban.py` | **Lời dẫn** (sửa câu chữ ở đầu tệp) → `timeline-video.js` (mốc từng cảnh, từng câu; nhịp ≈ 4 âm tiết/giây, lời bắt đầu ở giây 13,6 sau clip gốc) + `../loi-dan-video-tts.txt` (dán vào Vbee), `../loi-dan-tung-cau.txt`, `../loi-dan-vbee.srt` (phụ đề lời đọc cho chế độ lồng tiếng theo phụ đề của Vbee), `../moc-thoi-gian-video.txt`, `../rem-kinh-video.srt`. Cách đọc chữ Latin (Casio → ca si ô, MENU → mê nu, parabol → pa ra bôn…) ở bảng `SAY`; sửa bảng này không làm đổi mốc hình. |
| `video.html`, `video.js` | Video: clip gốc kèm phụ đề lời thoại → chậm dần rồi dừng ở khung 312, viền vàng ô kính sau, máy quay đẩy vào ô kính, khoang xe 3D (dựng từ đúng góc máy của clip) nở ra từ ô kính, viền vàng biến thành cung parabol; bấm nút, rèm chạy nhanh rồi chậm dần (bảng THỜI GIAN · TỐC ĐỘ RÈM · ĐÃ CHE KÍNH), tua lại, dừng đúng 50%, tua nhanh tới 4 s (87,5% · SAI!); thẻ đề (ảnh từ clip gốc, tô dạ quang), câu đố A/B/C/D, 4 bước, Casio, kết quả, ba bẫy, **giới thiệu web** (ảnh chụp thật trong khung điện thoại), cuối video. `window.render(t)` vẽ khung ở giây `t`; `window.prepare(t)` nạp trước ảnh của clip gốc. Máy quay ở `CAMK`, chuyển động rèm theo cảnh ở `simT`, thao tác trên điện thoại ở `WT`, tiếng ở cuối tệp (`ev(...)`). |
| `ve2d.js` | Bộ vẽ 2D: chữ, thẻ kính, thẻ công thức (MathJax → SVG → ảnh), viên nhãn, dấu đóng, lấp lánh, logo + tên tác giả, dòng “Nguồn đề & video gốc: @hoctoan_ngochuyenlb”. |
| `clip/` | `video-goc.mp4` (clip gốc, 11,8 s), `the-de.png` (thẻ đề lấy từ clip gốc, đã khử nhiễu bằng trung vị nhiều khung), `logo.png` (logo tác giả). |
| `tach-clip.sh` | Tách clip gốc thành ảnh 1080×1920 `clip/khung/0000.jpg…` (ảnh số i ↔ giây i/30) cho đoạn mở đầu. `dung-video.sh` tự gọi khi chưa có. |
| `render.js` | Chụp khung bằng Chromium (Playwright, có WebGL; không có GPU thì dùng SwiftShader) và đẩy thẳng vào ffmpeg: `info` (sự kiện âm thanh + mốc), `shots` (ảnh PNG ở vài thời điểm), `chunk` (một đoạn video). |
| `may-chu.js` | Máy chủ tĩnh nhỏ ở gốc repo + chuyển three.js, KaTeX, phông chữ về `node_modules` (chụp trang không cần mạng). |
| `chup-web.js` | Chụp **trang mô phỏng thật** (`../index.html?q=0`) ở khổ điện thoại 390 px cho đoạn giới thiệu web: đầu trang, kéo thanh thời gian 0 → 1,65 s (dấu “ĐÚNG MỘT NỬA!”), mở bảng “Góc nhìn” → “Nhìn thẳng kính”, cuộn tới lời giải, thẻ Casio và Bẫy. Ra `web/*.jpg` + `web-data.js` (vị trí ngón tay, chú thích từng khung, vùng cuộn). |
| `chup-anh.js` | Ảnh xem trước của trang (`../rem-kinh-mo-phong.jpg`, 1280×800) từ chế độ `../index.html?anh`. |
| `sfx.py` | Tổng hợp tiếng (không có giọng đọc) bằng numpy: **tiếng gốc của clip** (0 → 10,96 s), gió nhẹ hạ dần khi clip chậm lại, gió lướt êm vào ngay khi tiếng gốc tắt rồi dâng dần kèm hợp âm ấm khi khoang 3D nở ra (không “bùm”), ù khoang xe đang chạy (vào rất chậm từ 10,4 s dưới cuối clip làm cầu nối tiếng, rồi suốt các cảnh 3D), tiếng bấm nút, **mô-tơ rèm có cao độ theo đúng tốc độ v(t)** đang thấy trong hình, tua lại, tiếng dừng, giấy, bút dạ, nét vẽ, phím Casio, đóng dấu; nhạc 96 BPM lên dần từ giữa lúc khoang 3D nở ra, đổi mức theo cảnh. Mốc lấy từ `events-video.json`. |
| `chen-giong.py` | Chèn file giọng Vbee đã khớp mốc (dài đúng 3:16,0, lời bắt đầu ở giây 13,6) vào video, không nén lại hình: `python3 chen-giong.py giong.mp3` → `../rem-kinh-video-long-tieng.mp4`. Tiếng gốc của clip luôn được giữ; file giọng có sẵn nhạc nền thì nhạc của video tắt dần; hiệu ứng tự nhỏ đi khi có tiếng nói. |
| `dung-video.sh` | Dựng tất cả: chia khung theo độ nặng (khung có cảnh 3D chậm hơn nhiều), dựng song song, trộn tiếng, nén, tách nhạc / hiệu ứng, ảnh bìa. |

## Dựng lại

```bash
npm install                 # three 0.160, katex, mathjax 3, phông Be Vietnam Pro, Playfair Display, JetBrains Mono (cần ffmpeg)
python3 kichban.py          # 1) lời dẫn → mốc thời gian, lời dẫn Vbee, phụ đề
bash tach-clip.sh           # 2) ảnh từng khung của clip gốc (≈ 60 MB, không đưa vào kho mã)
node chup-web.js            # 3) ảnh màn hình trang mô phỏng cho đoạn giới thiệu web (≈ 3 phút không GPU)
bash dung-video.sh          # 4) video + nhạc nền + hiệu ứng + ảnh bìa (≈ 40 phút không GPU, 4 tiến trình)
node chup-anh.js            # 5) ảnh xem trước của trang
```

`dung-video.sh` ra `../rem-kinh-video.mp4`, `../am-thanh/nhac-nen.m4a`, `../am-thanh/hieu-ung.m4a`, `../rem-kinh-poster.jpg` (khung giây 20,2: rèm dừng đúng nửa kính, “Sau bao nhiêu giây rèm che ĐÚNG MỘT NỬA ô kính?”). Máy ít nhân thì chạy `J=2 bash dung-video.sh`.

Xem nhanh vài khung: `node render.js shots anh 5,11,12.8,15.5,20.2,22.4,30,47,60,78,95,118,137,147.6,155,177,192` (ảnh PNG vào `anh/`).

Đổi lời dẫn hoặc nhịp: sửa câu trong `kichban.py` (mỗi câu có một mốc mà `video.js` bám theo), chạy lại từ bước 1; thời lượng mới ở `timeline-video.js` (`end`).

### Đoạn mở đầu: từ clip gốc vào khoang xe 3D (0:00 → 0:13)

Mốc ở `CL` trong `video.js` (không có chớp sáng nào): clip chạy kèm phụ đề lời thoại, từ giây 10,0 **chậm dần đều** (trộn hai khung kề nhau) rồi dừng ở khung 312 lúc 10,8 s, hơi nhạt màu; viền vàng vẽ dần quanh ô kính sau đúng như trong clip, viên “Ô KÍNH SAU”. Máy quay **đẩy vào ô kính** theo một đường cong trơn (11,2 → 14,25 s). Máy ảo 3D `MATCH` đặt đúng góc máy của clip (dò bằng ảnh mặt nạ: phần kính thấy được của mô hình trùng ô kính trong clip, IoU 0,88), cú đẩy là phép cắt khung `setViewOffset` dùng chung cho clip và hình 3D, nên hai lớp khớp nhau khi hòa: khoang xe 3D **nở ra từ giữa ô kính** (mặt nạ tròn mép mềm) rồi lan khắp khung từ 12,0 tới 13,25 s, viền vàng biến dần từ ô kính thật thành cung parabol rồi tắt; sau đó máy ảo trôi tiếp về ghế sau (`HOOK_A`), tới nơi với vận tốc 0 (“VÀO MÔ PHỎNG 3D”). Tiếng gốc của clip chạy hết câu “Rồi dừng lại, thật là êm!” (10,96 s).

### Đoạn giới thiệu web (2:51,6 → 3:07,8) và cuối video

Điện thoại đặt giữa khung hình trên nền khoang xe làm mờ. Màn hình là ảnh chụp thật của trang, vẽ đúng tỉ lệ (1 px CSS = 1,5 px video), thêm thanh trạng thái, thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/rem-kinh`, vòng tròn ngón tay (chạm, kéo, vuốt cuộn) và chú thích dưới máy. Mốc từng thao tác ở `WT` trong `video.js`, bám theo các câu `mo, keo, thang, buoc` của cảnh `web` trong `kichban.py`. Cuối video không có mã QR (người xem đang xem trên chính điện thoại): địa chỉ trang được gõ từng chữ, chữ to, đứng yên vài giây để chụp màn hình.

Sửa giao diện trang (`../index.html`) hoặc `../xe-3d.js` thì chạy lại `node chup-web.js` rồi dựng lại; `web/`, `web-data.js`, `clip/khung/` là tệp sinh ra, không đưa vào kho mã.
