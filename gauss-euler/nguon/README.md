# Gauss vs Euler · mã nguồn

Mọi thứ trong `gauss-euler/` (prompt, âm thanh, lớp toán, bản dựng thô, ghép phim) được tạo từ thư mục này và đều đọc chung **một** tệp mốc thời gian, `timeline.json`. Sửa mốc ở đó rồi dựng lại thì mọi phần vẫn khớp nhau.

## Cần cài

- `python3` (có `numpy`; `Pillow` thì tùy chọn, dùng cho tờ kiểm tra) và `ffmpeg`.
- `node` 18 trở lên, cùng Playwright và Chromium: `npm i -g playwright && npx playwright install chromium`. Chỉ cần khi dựng lại lớp toán hoặc bản dựng thô.
- `npm install` trong thư mục này (three, mathjax, phông chữ).

Chỉ ghép phim từ clip AI thì **chỉ cần python3 + ffmpeg**: không cần node.

## Dựng lại tất cả

```bash
npm install
bash dung-tat-ca.sh          # prompt → âm thanh → 6 lớp toán → bản dựng thô có tiếng (~10–15 phút, CPU)
```

## Từng phần

| Lệnh | Ra |
|---|---|
| `python3 prompts.py` | `../prompt/*.txt` và các mục prompt trong `../KICH-BAN.md` |
| `python3 am-thanh.py tam` | `tam/nhac-nen.wav`, `tam/hieu-ung.wav`, `tam/am-thanh-tron.wav` (rồi `ffmpeg … -c:a aac -b:a 192k` ra `../am-thanh/*.m4a`) |
| `node render.js plate P5 ../lop-toan/P5-euler-dong-nhat.mp4` | Một lớp toán, 1920×1080, 24 khung/giây, nền đen |
| `node render.js guide tam/g.mp4 0 1164` | Bản dựng thô (hình), từ khung 0 tới khung 1164 |
| `node render.js shots tam/anh guide 9.2,26.4,43.3` | Ảnh PNG ở các giây đã cho (chế độ `guide` hoặc `P1`…`P6`), để xem nhanh |
| `python3 dung-phim.py danh-sach / khung-cuoi / ghep / kiem-tra` | Ghép phim từ clip AI trong `../canh/` (xem `../KICH-BAN.md`, bước 3) |

## Các tệp

| Tệp | Làm gì |
|---|---|
| `timeline.json` | 8 shot, 21 cú máy (NỐI/CẮT/MỞ), mốc từng nhịp, 3 đoạn quay chậm, lịch phủ lớp toán và vị trí của từng lớp |
| `prompts.py` | Nguồn duy nhất của mọi prompt. Mô tả nhân vật khóa cố định ở `K` (GAUSS, EULER, STYLE, NEG), 8 ảnh tham chiếu ở `REF`, 21 cú máy ở `P` |
| `am-thanh.py` | Tổng hợp nhạc và hiệu ứng bằng numpy (không dùng mẫu âm thanh nào). Hiệu ứng đặt theo `B['shot.nhịp']`; độ lớn nhạc theo đường `CURVE`; các đoạn quay chậm được lọc trầm |
| `vfx.js` | 6 lớp toán bằng Three.js. Công thức dựng bằng MathJax (TeX → SVG → texture) nên ký hiệu luôn đúng; phát sáng bằng UnrealBloom |
| `previz.js` | Bản dựng thô 2D: nhân vật hình khối, bối cảnh, bàn tay pha lê, nhãn cú máy và mốc thời gian; ghép các lớp toán theo `lop_toan` |
| `lop-toan.html`, `lop-toan.js` | Trang chạy trong Chromium: `?mode=plate&id=P1` hoặc `?mode=guide` |
| `render.js` | Chụp từng khung bằng Playwright, đẩy vào ffmpeg |
| `dung-phim.py` | Ghép phim: cắt, đổi tốc độ, quay chậm, chuẩn hóa 1080p 24 khung/giây, phủ lớp toán (Screen), gắn âm thanh, lấy khung cuối, tờ kiểm tra |
| `dung-tat-ca.sh` | Chạy tất cả theo thứ tự |

`tam/`, `anh/`, `node_modules/` và `*.wav` không đưa lên git.

## Đổi một mốc thời gian

Ví dụ muốn bàn tay khổng lồ dài thêm:

1. Sửa `t0`/`t1` của các cú 4B, 4C và các nhịp `4.*` trong `timeline.json`. Tổng phải vẫn bằng `thoi_luong`, hoặc sửa luôn `thoi_luong`.
2. Sửa `CURVE` và `PROG` trong `am-thanh.py` nếu ranh giới đoạn nhạc thay đổi.
3. `bash dung-tat-ca.sh`, rồi `python3 dung-phim.py ghep` nếu đã có clip AI.
