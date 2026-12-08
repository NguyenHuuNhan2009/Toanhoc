# Câu 20 · Shipper lên núi cát — mã dựng video (mở đầu + lời giải)

Hai video 9:16 (1080×1920, 30 khung/giây): **đoạn mở đầu** 29,3 s và **video lời giải** 2:21,9. Hình vẽ bằng **Three.js** (núi cát hình nón trải phẳng được giữa bãi trống trong rừng lúc hoàng hôn, đàn chim bay, các shipper chạy và leo, bụi cát) và **canvas 2D** (chữ, thẻ công thức MathJax, đồ thị T(γ), bảng biến thiên, Casio, ba cái bẫy, mã QR). Mỗi khung tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `../nui-cat-3d.js` | **Thế giới 3D dùng chung** cho trang mô phỏng và cả hai video: núi cát (tham số trải phẳng `k`: 0 = núi, 1 = hình quạt 216°), nền cát, bầu trời, đụn cát xa, nhân vật shipper (dáng đứng, đi, leo, mừng), bụi cát, nét dày Line2 có quầng sáng (dùng bộ đệm stencil để quầng không cộng dồn thành màu trắng), rừng cây và đàn chim `addForest` (trang mô phỏng và hai video cùng gọi; ở video, độ tan của cây chắn tầm nhìn tính từ đường máy quay ±0,4 s quanh `t` nên không phụ thuộc khung trước), và phần toán: `timeOf`, `Tof`, `G0`, `G1`, `bestG`, `dev3` (điểm trên mặt nón ↔ hình quạt). |
| `mo-dau.html`, `mo-dau.js` | Đoạn mở đầu: câu hỏi “leo luôn hay đi vòng?”, cuộc đua hai shipper (tua nhanh, quay chậm sát vạch đích, gần như hòa), đường vàng nhanh hơn cả hai, ba lựa chọn, thẻ mã QR. `window.render(t)` vẽ khung ở giây `t`. |
| `loi-giai.html`, `loi-giai.js` | Video lời giải: 5 bước (đường sinh → trải phẳng → đặt γ → hàm T(γ) và đồ thị → đạo hàm, bảng biến thiên), kết quả (shipper chạy đường tối ưu, đồng hồ 29,1 s), Casio, ba bẫy, góc rẽ β (cos β = 2/5, khúc xạ ánh sáng), **đoạn giới thiệu trang web** (ảnh chụp thật trong khung điện thoại) và **mã QR ở cuối**. Máy quay ở `CAM_A`, `CAM_B`, `CAM_C`; tiếng ở cuối tệp (`ev(...)`). |
| `ve2d.js` | Bộ vẽ 2D dùng chung cho hai video: chữ, thẻ kính, thẻ công thức (MathJax → SVG → ảnh), viên nhãn, dấu đóng, lấp lánh, mã QR, dòng “Nguồn đề: Anh Shiper Toán” (`CREDIT`). |
| `kichban.py` | Lời dẫn của **cả hai phần** (sửa câu chữ ở đầu tệp) → `timeline-mo-dau.js`, `timeline-loi-giai.js` (mốc từng câu, nhịp ≈ 4 âm tiết/giây) + `../loi-dan-*-tts.txt` (dán vào Vbee), `../moc-thoi-gian-*.txt`, `../cau20-*.srt`, kể cả bản đầy đủ. |
| `render.js` | Chụp khung bằng Chromium (Playwright, có WebGL; không có GPU thì dùng SwiftShader) và đẩy thẳng vào ffmpeg. `PAGE=loi-giai.html` để dựng video lời giải. |
| `sfx.py`, `sfx-loi-giai.py` | Tổng hợp hiệu ứng âm thanh + nhạc nền (không có giọng đọc) bằng numpy: còi xuất phát, bước chân tua nhanh, quay chậm, nhịp tim, chuông về đích, tích tắc, gió lùa qua rừng, nhịp 120 BPM (mở đầu); tiếng kéo cắt giấy, nét vẽ, phím Casio, đóng dấu, nhạc 90 BPM đổi mức theo cảnh (lời giải); chim rừng hót khẽ (`chim_rung`, cả hai). Mốc lấy từ `events-*.json`. |
| `long-tieng.py` | **Lồng giọng đọc (TTS).** `cau`: ghi `../loi-dan-tung-cau.txt` (từng câu, mốc bắt đầu, chỗ trống; chữ cái viết lại cho máy đọc: SB → ét bê, MENU → mê nu, x → ích). `doc ["Tên giọng"]`: đọc từng câu bằng VieNeu-TTS (`pip install vieneu`, mô hình tiếng Việt mã nguồn mở Apache-2.0, chạy trên CPU) vào `giong/`. `ghep`: đặt từng câu đúng mốc hình (câu dài hơn chỗ trống thì đọc nhanh lên tối đa ×1,22), nhạc nền tự nhỏ khoảng 8 dB khi có giọng, trộn với hiệu ứng, ghép vào video (không nén lại hình) → `../cau20-*-long-tieng.mp4`, `../am-thanh/giong-doc.m4a`, phụ đề theo giọng thật. Dùng giọng Vbee: lưu từng câu thành `giong/md-00.wav`, `giong/lg-00.wav`… theo thứ tự trong `loi-dan-tung-cau.txt` rồi chạy `ghep`. |
| `chup-web.js` | Chụp **trang mô phỏng thật** (`../index.html`) ở khổ điện thoại 390 px cho đoạn giới thiệu web: đầu trang, kéo điểm rẽ M, bấm “Trải phẳng”, bấm “Đua 3 shipper”, các thẻ lời giải. Ra `web/*.jpg` + `web-data.js` (vị trí ngón tay, giá trị T của từng khung, vùng cuộn). Cần mạng (three.js, KaTeX, phông chữ từ CDN). |
| `chup-anh.js` | Ảnh xem trước của trang (`../cau20-mo-phong.jpg`, 1280×800) từ chế độ chụp `index.html?anh`. |
| `qrdata.js`, `taoqr.py` | Ma trận mã QR dẫn tới https://nguyenhuunhan2009.github.io/Toanhoc/cau20/ (mức sửa lỗi H). Đổi địa chỉ: `python3 taoqr.py <địa_chỉ>` (cần `pip install segno`). |

## Dựng lại

```bash
npm install                       # three 0.160, mathjax 3, phông Be Vietnam Pro, Playfair Display, JetBrains Mono
# 1) lời dẫn → mốc thời gian, lời dẫn Vbee, phụ đề (cả hai phần)
python3 kichban.py
node chup-web.js                  # ảnh màn hình trang mô phỏng cho đoạn giới thiệu web (≈ 4 phút, cần mạng)
node render.js info events-mo-dau.json
PAGE=loi-giai.html node render.js info events-loi-giai.json
# 2) đoạn mở đầu: 879 khung (29,3 s), 4 đoạn song song
B=(0 220 440 660 879); for i in 1 2 3 4; do node render.js chunk md$i.mp4 ${B[i-1]} ${B[i]} 30 & done; wait
python3 sfx.py events-mo-dau.json 29.3 mix-md.wav nhac-md.wav sfx-md.wav
printf "file 'md1.mp4'\nfile 'md2.mp4'\nfile 'md3.mp4'\nfile 'md4.mp4'\n" > list-md.txt
ffmpeg -f concat -safe 0 -i list-md.txt -c copy main-md.mp4
ffmpeg -i main-md.mp4 -i mix-md.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -t 29.3 ../cau20-mo-dau-v2.mp4
# 3) video lời giải: 4258 khung (141,93 s); chia theo độ nặng (khung có cảnh 3D chậm hơn nhiều)
B=(0 712 1424 2480 4258); for i in 1 2 3 4; do PAGE=loi-giai.html node render.js chunk lg$i.mp4 ${B[i-1]} ${B[i]} 30 & done; wait
python3 sfx-loi-giai.py events-loi-giai.json 141.9333 mix-lg.wav nhac-lg.wav sfx-lg.wav
printf "file 'lg1.mp4'\nfile 'lg2.mp4'\nfile 'lg3.mp4'\nfile 'lg4.mp4'\n" > list-lg.txt
ffmpeg -f concat -safe 0 -i list-lg.txt -c copy main-lg.mp4
ffmpeg -i main-lg.mp4 -i mix-lg.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -t 141.9333 ../cau20-loi-giai-v2.mp4
# 4) bản đầy đủ, nén một lần từ hai bản trung gian (main-*.mp4 + mix-*.wav): mở đầu tối dần 0,3 s cuối rồi nối lời giải
ffmpeg -i main-md.mp4 -i mix-md.wav -i main-lg.mp4 -i mix-lg.wav -filter_complex \
  "[0:v]fade=t=out:st=29.0:d=0.3[v0];[1:a]afade=t=out:st=29.0:d=0.3[a0];[v0][a0][2:v][3:a]concat=n=2:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart ../cau20-video-day-du-v2.mp4
# 5) nhạc nền, hiệu ứng tách riêng; ảnh mã QR; ảnh xem trước trang
for p in "nhac-md nhac-nen" "sfx-md hieu-ung" "nhac-lg nhac-nen-loi-giai" "sfx-lg hieu-ung-loi-giai"; do set -- $p; ffmpeg -i $1.wav -c:a aac -b:a 160k ../am-thanh/$2.m4a; done
node render.js qrimg ../qr-cau20.png 600
node chup-anh.js
```

CRF 23 giữ rõ vân cát, tán cây mà file vẫn nhẹ (vân cát, lá cây và máy quay luôn chuyển động nên rất tốn dung lượng; CRF 20 nặng gần gấp đôi). Tên tệp có đuôi `-v2` (bản có rừng) để trình phát không lấy bản cũ trong bộ nhớ đệm. Ảnh bìa `../cau20-poster.jpg` là khung “GẦN NHƯ HÒA!” của đoạn mở đầu: `ffmpeg -ss 12.3 -i main-md.mp4 -frames:v 1 -vf scale=720:1280:flags=lanczos -q:v 3 ../cau20-poster.jpg`.

Xem nhanh vài khung: `node render.js shots anh 2,7.6,17.6,21,25` (mở đầu) hoặc `PAGE=loi-giai.html node render.js shots anh 4,19,30,38,52,58.5,73.5,82,95,104,110,123,138` (ảnh PNG vào `anh/`).

Đổi lời dẫn hoặc nhịp: sửa câu trong `kichban.py` (mỗi câu có mốc mà `mo-dau.js` / `loi-giai.js` bám theo), chạy lại từ bước 1. Thời lượng mới in ra ở `timeline-*.js` (`end`); số khung = thời lượng × 30, chia lại `B=(...)` cho bốn đoạn.

### Đoạn giới thiệu web (1:58,4 → 2:14,2 của video lời giải)

Điện thoại đặt giữa khung hình trên nền núi cát làm mờ. Màn hình là ảnh chụp thật của trang, vẽ đúng tỉ lệ 1:1 (1 px CSS = 1,5 px video), thêm thanh trạng thái, thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/cau20`, vòng tròn ngón tay (chạm, kéo, vuốt cuộn) và chú thích đánh số dưới máy. Mốc từng thao tác ở `WT` trong `loi-giai.js`, bám theo các câu `mo, keo, trai, dua, buoc` của cảnh `web` trong `kichban.py`.

Sửa giao diện trang (`../index.html`) hoặc `../nui-cat-3d.js` thì chạy lại `node chup-web.js` rồi dựng lại; `web/` và `web-data.js` là tệp sinh ra, không đưa vào kho mã.

## Hiệu năng trang mô phỏng

Trang `../index.html` vẽ khoảng 4 760 cây, 31 con chim, bóng đổ và núi cát mỗi khung, nên có mấy lớp tiết kiệm (video không bị ảnh hưởng: khung dựng bằng module mới trùng khung video cũ):

- **Rừng** (`addForest` trong `../nui-cat-3d.js`): cây đứng yên vẽ bằng vật liệu không có `discard` (GPU được bỏ sớm điểm ảnh bị che); cây đang tan chuyển sang một lưới nhỏ riêng có dither. Chỉ cây trong bán kính `shadowR` quanh núi đổ bóng (máy tính 185 m, điện thoại 125 m), cây sâu hơn sẫm đi một chút cho đều màu. Cây sâu và rừng xa chia 8 múi quanh núi, múi ngoài khung máy quay bị bỏ qua cả cụm. Bóng cây không đung đưa nên bản đồ bóng chỉ vẽ lại khi núi trải, shipper di chuyển, đang đua (còn lại ~20 lần/giây cho lá cờ). Máy quay đứng yên thì không tính lại độ tan của cây. `setDetail(f)` giữ `f` phần cây (rải ngẫu nhiên nên rừng thưa đều).
- **Điện thoại**: vẽ tối đa 1,5× độ phân giải, tán lá và bụi 20 mặt (`detail: 0`), vân mặt đất / cát 512² thay vì 1024².
- **Tự hạ chất lượng** (`govern` trong trang): đo nhịp khung thật; nếu trong 1,5 s trung vị chậm hơn ~42 khung/giây thì hạ một bậc — 1: bớt độ phân giải · 2: thưa cây còn 60 %, bỏ cỏ · 3: tắt bóng đổ. Thêm `?q=0` … `?q=3` vào địa chỉ để ghim một bậc (không tự hạ, ví dụ `?q=0` luôn đẹp nhất). `SIM.quality()` cho biết bậc hiện tại, `SIM.setQuality(n)` để thử.
- **Giao diện**: số liệu và đồ thị cập nhật ~22 lần/giây khi đang kéo / diễn tự động; đường nét ghi đè vào bộ đệm sẵn có thay vì tạo hình học mới mỗi khung; nhãn và đồ thị dùng kích thước nhớ sẵn (không ép trình duyệt tính lại bố cục giữa khung); bảng nổi trên khung 3D bỏ làm mờ nền.
- Thêm `?debug` vào địa chỉ trang để bật kiểm lỗi shader của three.js (mặc định tắt vì bắt CPU chờ GPU biên dịch).
