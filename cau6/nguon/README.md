# Câu 6 · Cốc parabol & chiếc nón nhỏ nhất — mã dựng video (mở đầu + lời giải)

Đoạn mở đầu 9:16 (1080×1920, 30 khung/giây, 19,2 s) được vẽ bằng **Three.js** (cảnh 3D: bàn gỗ, nắng xuyên rèm, cốc thủy tinh, nón giấy kraft) và **canvas 2D** (chữ, thẻ, đồ thị, ba lựa chọn, thẻ mã QR). Mỗi khung tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `mo-dau.html`, `mo-dau.js` | Trang dựng hình. Mốc thời gian ở `T`, lời dẫn ở `LINES`, camera ở `CAM_HOOK` / `CAM_MATH`. `window.render(t)` vẽ khung ở giây `t`. |
| `render.js` | Chụp khung bằng Chromium (Playwright, có WebGL; không có GPU thì dùng SwiftShader) và đẩy thẳng vào ffmpeg. |
| `sfx.py` | Tổng hợp hiệu ứng âm thanh + nhạc nền (không có giọng đọc), mốc lấy từ `events.json`. |
| `kichban.py` | Xuất `loi-dan-mo-dau-tts.txt` (dán vào Vbee), `moc-thoi-gian-mo-dau.txt`, `cau6-mo-dau.srt`. |
| `loi-giai.html`, `loi-giai.js` | Trang dựng **video lời giải** (2:12,8): cùng cảnh 3D, thêm mặt cắt 2D, thẻ công thức MathJax, bảng biến thiên, Casio, ba cái bẫy, **đoạn giới thiệu trang web** (màn hình thật trong khung điện thoại) và **thẻ mã QR ở cuối**. Mốc lấy từ `timeline-loi-giai.js`. |
| `chup-web.js` | Chụp **trang mô phỏng thật** (`../index.html`) ở khổ điện thoại 390 px cho đoạn giới thiệu web: kéo điểm tiếp xúc, chạm đồ thị V(a), nón cao 10 cm bị thủng, đổi cốc (9/8), các thẻ lời giải. Ra `web/*.jpg` + `web-data.js` (vị trí ngón tay, vùng cuộn). Cần mạng vì trang nạp three.js, KaTeX, phông chữ từ CDN. |
| `kichban-loi-giai.py` | Lời dẫn video lời giải → `timeline-loi-giai.js` (mốc từng câu, nhịp ≈ 4 âm tiết/giây) + `loi-dan-loi-giai-tts.txt`, `moc-thoi-gian-loi-giai.txt`, `cau6-loi-giai.srt` và ba tệp tương ứng cho bản đầy đủ (mở đầu + lời giải), cùng `../TTS-VBEE.txt` (tất cả trong một file: cách dùng, phần 1 + phần 2 để dán Vbee, mốc từng câu). |
| `sfx-loi-giai.py` | Hiệu ứng âm thanh + nhạc nền cho video lời giải (mốc từ `events-loi-giai.json`). |
| `qrdata.js`, `taoqr.py` | Ma trận mã QR dẫn tới https://nguyenhuunhan2009.github.io/Toanhoc/cau6/ (mức sửa lỗi H). Đổi địa chỉ: `python3 taoqr.py <địa_chỉ>` (cần `pip install segno`). |

## Dựng lại

```bash
npm install                       # three 0.160 + phông Be Vietnam Pro, Playfair Display, JetBrains Mono
# 1) mốc thời gian, lời dẫn, phụ đề
node render.js info events.json
python3 kichban.py events.json ..
# 2) dựng hình: 4 đoạn chạy song song (tổng 576 khung = 19,2 s)
node render.js chunk part1.mp4 0 144 30 &
node render.js chunk part2.mp4 144 288 30 &
node render.js chunk part3.mp4 288 432 30 &
node render.js chunk part4.mp4 432 576 30 & wait
# 3) âm thanh
python3 sfx.py events.json 19.2 mix.wav nhac.wav hieuung.wav
# 4) nối và ghép tiếng
printf "file 'part1.mp4'\nfile 'part2.mp4'\nfile 'part3.mp4'\nfile 'part4.mp4'\n" > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy main.mp4
ffmpeg -i main.mp4 -i mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -t 19.2 ../cau6-mo-dau.mp4
```

Dòng “Nguồn đề: Anh Shipper Toán” ở góc trên bên phải: hàm `credit()` trong `mo-dau.js` và `loi-giai.js` (đổi tên nguồn ở đó rồi dựng lại).
Tên tác giả “Nguyễn Hữu Nhân” (góc trên bên trái và trên thẻ mã QR): hàm `brand()` ở cùng hai tệp, cả tên một kiểu chữ Be Vietnam Pro chữ đứng; trên thẻ mã QR tên tự căn giữa theo độ rộng đo được (`brandW()`).

Xem nhanh vài khung: `node render.js shots anh 1.6,3.4,6.6,17` (ảnh PNG vào thư mục `anh/`).
Ảnh mã QR riêng: `node render.js qrimg ../qr-cau6.png 600` (cỡ khoảng 600 px quét tốt nhất; ảnh quá to với ô mã lớn có thể làm vài trình quét khó đọc).

Đổi lời dẫn hoặc nhịp: sửa `LINES` và các mốc trong `T` (mo-dau.js) cho khớp, rồi chạy lại từ bước 1. Nếu đổi `T.end`, số khung cuối là `T.end × 30`.

## Dựng video lời giải và bản đầy đủ

```bash
npm install                       # thêm mathjax 3 (công thức)
# 1) lời dẫn → mốc thời gian, lời dẫn Vbee, phụ đề (sửa câu chữ ở đầu tệp này)
python3 kichban-loi-giai.py
node chup-web.js                  # chụp màn hình trang mô phỏng cho đoạn giới thiệu web (≈ 3 phút, cần mạng)
PAGE=loi-giai.html node render.js info events-loi-giai.json
# 2) dựng hình: 3985 khung (132,83 s), 4 đoạn song song; chia theo độ nặng (khung có cảnh 3D chậm hơn nhiều)
B=(0 1693 2236 3258 3985); for i in 1 2 3 4; do PAGE=loi-giai.html node render.js chunk lg$i.mp4 ${B[i-1]} ${B[i]} 30 & done; wait
# 3) âm thanh
python3 sfx-loi-giai.py events-loi-giai.json 132.8333 mix-lg.wav nhac-lg.wav sfx-lg.wav
# 4) nối hình, ghép tiếng
printf "file 'lg1.mp4'\nfile 'lg2.mp4'\nfile 'lg3.mp4'\nfile 'lg4.mp4'\n" > list-lg.txt
ffmpeg -f concat -safe 0 -i list-lg.txt -c copy main-lg.mp4
ffmpeg -i main-lg.mp4 -i mix-lg.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -t 132.8333 ../cau6-loi-giai.mp4
# 5) bản đầy đủ: mở đầu tối dần 0,3 s cuối rồi nối lời giải (lời giải tự sáng dần từ nền đen)
ffmpeg -i ../cau6-mo-dau.mp4 -i ../cau6-loi-giai.mp4 -filter_complex \
  "[0:v]fade=t=out:st=18.9:d=0.3[v0];[0:a]afade=t=out:st=18.9:d=0.3[a0];[v0][a0][1:v][1:a]concat=n=2:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart ../cau6-video-day-du.mp4
```

Xem nhanh: `PAGE=loi-giai.html node render.js shots anh 9,24,46,61,71,85,92,100,108,113,119,128`. Đổi lời dẫn: sửa `SCENES`/`OUTRO` trong `kichban-loi-giai.py` (mỗi câu có mốc `cue` mà `loi-giai.js` bám theo), chạy lại từ bước 1. Thời lượng mới in ra ở dòng `tổng …`; số khung = thời lượng × 30.

### Đoạn giới thiệu web (1:44 → 2:04 của video lời giải)

Điện thoại đặt giữa khung hình, **phông nền vẫn là căn phòng bàn gỗ mờ** như cả video (không dùng nền vũ trụ). Màn hình là ảnh chụp thật của trang, vẽ đúng tỉ lệ 1:1 (1 px CSS = 1,5 px video), thêm thanh trạng thái, thanh địa chỉ `nguyenhuunhan2009.github.io/Toanhoc/cau6`, vòng tròn ngón tay (chạm, kéo, vuốt cuộn) và chú thích đánh số dưới máy. Mốc từng thao tác ở `WT` trong `loi-giai.js`, bám theo các câu `mo, keo, dt, thung, coc, buoc` của cảnh `web` trong `kichban-loi-giai.py`.

Sửa giao diện trang (`../index.html`) thì chạy lại `node chup-web.js` rồi dựng lại; `web/` và `web-data.js` là tệp sinh ra, không đưa vào kho mã. Nền 3D phía sau đã làm mờ nên được dựng ở nửa độ phân giải (`glHalf`) cho nhanh.
