# Câu 6 · Cốc parabol & chiếc nón nhỏ nhất — mã dựng đoạn mở đầu video

Đoạn mở đầu 9:16 (1080×1920, 30 khung/giây, 19,2 s) được vẽ bằng **Three.js** (cảnh 3D: bàn gỗ, nắng xuyên rèm, cốc thủy tinh, nón giấy kraft) và **canvas 2D** (chữ, thẻ, đồ thị, ba lựa chọn, thẻ mã QR). Mỗi khung tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `mo-dau.html`, `mo-dau.js` | Trang dựng hình. Mốc thời gian ở `T`, lời dẫn ở `LINES`, camera ở `CAM_HOOK` / `CAM_MATH`. `window.render(t)` vẽ khung ở giây `t`. |
| `render.js` | Chụp khung bằng Chromium (Playwright, có WebGL; không có GPU thì dùng SwiftShader) và đẩy thẳng vào ffmpeg. |
| `sfx.py` | Tổng hợp hiệu ứng âm thanh + nhạc nền (không có giọng đọc), mốc lấy từ `events.json`. |
| `kichban.py` | Xuất `loi-dan-mo-dau-tts.txt` (dán vào Vbee), `moc-thoi-gian-mo-dau.txt`, `cau6-mo-dau.srt`. |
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

Xem nhanh vài khung: `node render.js shots anh 1.6,3.4,6.6,17` (ảnh PNG vào thư mục `anh/`).
Ảnh mã QR riêng: `node render.js qrimg ../qr-cau6.png 600` (cỡ khoảng 600 px quét tốt nhất; ảnh quá to với ô mã lớn có thể làm vài trình quét khó đọc).

Đổi lời dẫn hoặc nhịp: sửa `LINES` và các mốc trong `T` (mo-dau.js) cho khớp, rồi chạy lại từ bước 1. Nếu đổi `T.end`, số khung cuối là `T.end × 30`.
