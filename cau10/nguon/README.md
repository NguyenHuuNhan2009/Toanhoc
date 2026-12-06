# Câu 10 · Máy cày vượt đỉnh dốc — mã dựng video

Video được vẽ bằng canvas (1080×1920, 30 khung/giây). Mỗi khung được tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `kichban.py` | Lời dẫn từng cảnh và mốc thời gian. Ước lượng theo nhịp đọc Vbee khoảng 4 âm tiết/giây, các đoạn nối liền nhau, chỉ nghỉ 0,4 s giữa hai đoạn. Sinh ra `timeline.js`, `loi-dan-tts.txt` (toàn bộ lời dẫn trong một file, không có mốc thời gian), `moc-thoi-gian.txt` và `cau10-video-doc.srt`. |
| `video.html`, `lib.js`, `scenes.js` | Trang dựng hình: thư viện vẽ (máy cày, công thức MathJax, thẻ, chú thích) và toàn bộ các cảnh. |
| `outro.js` | Thẻ kết theo phong cách trang web mới: nền sao, quả cầu với các vành đai bạc và vàng, tên "Nguyễn Hữu *Nhân*", khẩu hiệu "Think logically. *Create beautifully.*", mã QR có biểu tượng quỹ đạo ở giữa, nút "Theo dõi kênh". |
| `qrdata.js`, `taoqr.py` | Ma trận mã QR dẫn tới https://nguyenhuunhan2009.github.io/Toanhoc/ (phiên bản 5, mức sửa lỗi H). Đổi địa chỉ: `python3 taoqr.py <địa_chỉ>` (cần `pip install segno`). |
| `assets.js` | Ảnh đại diện nhúng sẵn (base64) cho huy hiệu kênh. |
| `render.js` | Chụp khung bằng Chromium (Playwright) và đẩy thẳng vào ffmpeg. |
| `sfx.py` | Tổng hợp hiệu ứng âm thanh và nhạc nền nhẹ (không có giọng đọc). Mốc sự kiện lấy từ trang dựng hình. |
| `nums.py` | Kiểm tra số liệu: bảng Casio, giá trị nhỏ nhất, miền của θ. |

## Dựng lại (ví dụ khi đã có giọng đọc thật)

```bash
npm install                      # mathjax + phông Be Vietnam Pro, Playfair Display, JetBrains Mono
# 1) sửa nhịp đọc / lời dẫn trong kichban.py rồi:
python3 kichban.py
# 2) xuất danh sách sự kiện âm thanh, dựng hình (4 đoạn chạy song song; tổng 7198 khung = 239,9333 s)
node render.js info events.json
node render.js chunk part1.mp4 0 1800 30 &
node render.js chunk part2.mp4 1800 3600 30 &
node render.js chunk part3.mp4 3600 5400 30 &
node render.js chunk part4.mp4 5400 7198 30 & wait
# 3) âm thanh
python3 sfx.py events.json 239.9333 mix.wav nhac.wav hieuung.wav
# 4) nối các đoạn và ghép âm thanh (thẻ kết đã vẽ sẵn trong canvas)
printf "file 'part1.mp4'\nfile 'part2.mp4'\nfile 'part3.mp4'\nfile 'part4.mp4'\n" > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy main.mp4
ffmpeg -i main.mp4 -i mix.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -movflags +faststart -t 239.9333 cau10-video-doc.mp4
```

Nếu đổi lời dẫn làm thời lượng thay đổi, số khung cuối là `T_END × 30` (xem `node render.js info`).

Xem nhanh một khung: `node render.js shots anh 12.5,98,239.9` (ảnh PNG vào thư mục `anh/`).
Xuất riêng ảnh mã QR: `node render.js qrimg qr.png 1200`.
