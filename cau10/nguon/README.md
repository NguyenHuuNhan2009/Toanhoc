# Câu 10 · Máy cày vượt đỉnh dốc — mã dựng video

Video được vẽ bằng canvas (1080×1920, 30 khung/giây), mỗi khung tính đúng theo thời điểm `t`, nên dựng lại bao nhiêu lần cũng ra y hệt.

| Tệp | Vai trò |
| --- | --- |
| `kichban.py` | Lời dẫn từng cảnh và mốc thời gian (ước lượng nhịp đọc Vbee ~3,9 âm tiết/giây). Sinh `timeline.js`, `loi-dan-vbee.txt`, `loi-dan-vbee-doan-ket.txt`, `moc-thoi-gian.txt`, `cau10-video-doc.srt` |
| `video.html`, `lib.js`, `scenes.js` | Trang dựng hình: thư viện vẽ (máy cày, công thức MathJax, thẻ, chú thích) và toàn bộ các cảnh |
| `assets.js` | Ảnh đại diện nhúng sẵn (base64) cho huy hiệu kênh |
| `render.js` | Chụp khung bằng Chromium (Playwright) và đẩy thẳng vào ffmpeg |
| `sfx.py` | Tổng hợp hiệu ứng âm thanh + nhạc nền nhẹ, khớp mốc sự kiện lấy từ trang dựng hình (không có giọng đọc) |
| `nums.py` | Kiểm tra số liệu: bảng Casio, giá trị nhỏ nhất, miền của θ |

## Dựng lại (khi đã có giọng đọc thật)

```bash
npm install                      # mathjax + phông Be Vietnam Pro, JetBrains Mono
# 1) sửa nhịp đọc / thời lượng từng cảnh trong kichban.py rồi:
python3 kichban.py
# 2) xuất danh sách sự kiện âm thanh và dựng hình (4 đoạn chạy song song)
node render.js info events.json
node render.js chunk part1.mp4 0 1880 30 &
node render.js chunk part2.mp4 1880 3760 30 &
node render.js chunk part3.mp4 3760 5640 30 &
node render.js chunk part4.mp4 5640 7519 30 & wait
# 3) âm thanh (tổng = phần canvas − 0,5 s hoà hình + 11,1333 s thẻ kết)
python3 sfx.py events.json 261.2667 mix.wav nhac.wav hieuung.wav
# 4) nối các đoạn, hoà 0,5 s sang thẻ kết (cắt từ video Câu 2 từ 3:56,4), ghép âm thanh
printf "file 'part1.mp4'\nfile 'part2.mp4'\nfile 'part3.mp4'\nfile 'part4.mp4'\n" > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy main.mp4
ffmpeg -i main.mp4 -ss 236.4 -i ../../cau2/cau2-video-doc.mp4 -i mix.wav \
  -filter_complex "[1:v]trim=0:11.1333,setpts=PTS-STARTPTS,fps=30,setsar=1,format=yuv420p,settb=AVTB[o];[0:v]fps=30,setsar=1,format=yuv420p,settb=AVTB[m];[m][o]xfade=transition=fade:duration=0.5:offset=250.1333[v]" \
  -map "[v]" -map 2:a -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -t 261.2667 cau10-video-doc.mp4
```

Xem nhanh một khung: `node render.js shots anh 12.5,98,215.4` (ảnh PNG vào thư mục `anh/`).
