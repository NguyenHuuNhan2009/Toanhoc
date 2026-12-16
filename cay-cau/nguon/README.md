# Câu 6 · Bắc cầu qua sông — mã dựng video 9:16

Một video 9:16 (1080×1920, 30 khung/giây, 3:09,6): **giới thiệu sách → con sông thật → lời giải từng bước → giới thiệu trang mô phỏng 3D** (cuối video hiện địa chỉ trang, không dùng mã QR). Hình vẽ bằng **Three.js** (con sông giữa hai mảnh vườn, núi đá vôi, sương sớm, anh Shiper chạy xe, cây cầu gỗ lắp từng tấm) và **canvas 2D** (chữ, thẻ công thức MathJax, ảnh trang sách, đồ thị, Casio, ba cái bẫy, điện thoại). Mỗi khung tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `../song-3d.js` | **Thế giới 3D dùng chung** cho trang mô phỏng và video: lòng sông theo đúng hai đồ thị y = f(x), y = f(x) + 2 (1 đơn vị = 10 m, Ox hướng đông, Oy hướng bắc), mặt nước, hai vườn, hàng rào, cây cối, núi đá vôi, đàn chim, cây cầu (`makeBridge`, lắp từng tấm ván), anh Shiper và xe máy (`makeRider`), nét sáng `fatLine`, và phần toán: `f`, `g`, `fp`, `bridgeFromP`, `T_OPT`, `P_OPT`, `Q_OPT`, `L_OPT_M` (≈ 3,3167 m). |
| `kichban.py` | **Lời dẫn** (sửa câu chữ ở đầu tệp) → `timeline-video.js` (mốc từng cảnh, từng câu; nhịp ≈ 4 âm tiết/giây) + `../loi-dan-video-tts.txt` (dán vào Vbee), `../loi-dan-tung-cau.txt` (từng câu + mốc), `../moc-thoi-gian-video.txt`, `../cay-cau-video.srt`. Cách đọc chữ cái (S₁ → ét một, K → ca, MENU → mê nu…) ở bảng `SAY`; sửa bảng này không làm đổi mốc hình. |
| `video.html`, `video.js` | Video: mở đầu (flycam trên sông → hai bờ thành đồ thị → cầu trượt dọc sông), sách 3D, ảnh trang đề (bút dạ quang, phóng to hình, vẽ lại đúng tỉ lệ thành con sông), anh Shiper, câu đố A/B/C/D, 4 bước, Casio, kết quả (lắp cầu, xe chạy qua), ba bẫy, **giới thiệu web** (ảnh chụp thật trong khung điện thoại), cuối video (địa chỉ gõ từng chữ). `window.render(t)` vẽ khung ở giây `t`. Máy quay ở `CAMK`, thao tác trên điện thoại ở `WT`, tiếng ở cuối tệp (`ev(...)`). |
| `ve2d.js` | Bộ vẽ 2D: chữ, thẻ kính, thẻ công thức (MathJax → SVG → ảnh), viên nhãn, dấu đóng, lấp lánh, dòng “Nguồn đề: Anh Shiper Toán”. |
| `sach/` | Ảnh chụp bìa sách và trang đề Câu 6 (dùng ở cảnh giới thiệu sách và cảnh đề bài). |
| `render.js` | Chụp khung bằng Chromium (Playwright, có WebGL; không có GPU thì dùng SwiftShader) và đẩy thẳng vào ffmpeg. |
| `chup-web.js` | Chụp **trang mô phỏng thật** (`../index.html?q=0`) ở khổ điện thoại 390 px cho đoạn giới thiệu web: đầu trang, kéo chân cầu P, bấm “Xoay 180°”, bấm “Xây cầu”, cuộn tới lời giải, thẻ Casio và Bẫy. Ra `web/*.jpg` + `web-data.js` (vị trí ngón tay, độ dài cầu của từng khung, vùng cuộn). three.js và KaTeX lấy từ `node_modules` (không cần CDN). |
| `sfx.py` | Tổng hợp hiệu ứng + nhạc nền (không có giọng đọc) bằng numpy: tiếng sông và chim (chỉ khi có cảnh 3D), mở sách, giấy, bút dạ, nét vẽ, xe máy, ván gỗ, phím Casio, đóng dấu, tiếng chạm, gõ phím; nhạc 92 BPM đổi mức theo cảnh. Mốc lấy từ `events-video.json`. |
| `chen-giong.py` | Chèn file giọng Vbee đã khớp mốc (dài đúng 3:09,6) vào video, không nén lại hình: `python3 chen-giong.py giong.mp3` → `../cay-cau-video-long-tieng.mp4`. File giọng có sẵn nhạc nền thì nhạc của video chỉ giữ ở đoạn mở đầu rồi tắt dần; hiệu ứng tự nhỏ đi khi có tiếng nói. |
| `dung-video.sh` | Dựng tất cả: chia khung theo độ nặng (khung có cảnh 3D chậm hơn nhiều), dựng song song, trộn tiếng, nén, tách nhạc / hiệu ứng, ảnh bìa. |

## Dựng lại

```bash
npm install                 # three 0.160, katex, mathjax 3, phông Be Vietnam Pro, Playfair Display, JetBrains Mono
python3 kichban.py          # 1) lời dẫn → mốc thời gian, lời dẫn Vbee, phụ đề
node chup-web.js            # 2) ảnh màn hình trang mô phỏng cho đoạn giới thiệu web (≈ 15 phút không GPU)
bash dung-video.sh          # 3) video + nhạc nền + hiệu ứng + ảnh bìa (≈ 1–2 giờ không GPU, 4 tiến trình)
```

`dung-video.sh` ra `../cay-cau-video.mp4`, `../am-thanh/nhac-nen.m4a`, `../am-thanh/hieu-ung.m4a`, `../cay-cau-poster.jpg`. Máy ít nhân thì chạy `J=2 bash dung-video.sh`.

Xem nhanh vài khung: `node render.js shots anh 2.4,30,50,77,92,101,124,136,148,156,170,185` (ảnh PNG vào `anh/`).

Đổi lời dẫn hoặc nhịp: sửa câu trong `kichban.py` (mỗi câu có một mốc mà `video.js` bám theo), chạy lại từ bước 1; thời lượng mới ở `timeline-video.js` (`end`).

Ảnh xem trước của trang (`../cay-cau-mo-phong.jpg`, 1280×800) chụp từ chế độ `../index.html?anh`.

### Đoạn giới thiệu web (2:45,4 → 3:01,3) và cuối video

Điện thoại đặt giữa khung hình trên nền con sông làm mờ. Màn hình là ảnh chụp thật của trang, vẽ đúng tỉ lệ (1 px CSS = 1,5 px video), thêm thanh trạng thái, thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/cay-cau`, vòng tròn ngón tay (chạm, kéo, vuốt cuộn) và chú thích dưới máy. Mốc từng thao tác ở `WT` trong `video.js`, bám theo các câu `mo, keo, xoay, xay, buoc` của cảnh `web` trong `kichban.py`. Cuối video không có mã QR (người xem đang xem trên chính điện thoại): địa chỉ trang được gõ từng chữ, chữ to, đứng yên vài giây để chụp màn hình.

Sửa giao diện trang (`../index.html`) hoặc `../song-3d.js` thì chạy lại `node chup-web.js` rồi dựng lại; `web/` và `web-data.js` là tệp sinh ra, không đưa vào kho mã.
