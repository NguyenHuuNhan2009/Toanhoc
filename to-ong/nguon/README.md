# Tổ ong lục giác — mã dựng video 9:16

Dự án tạo từ skill **kutzergast** (`.claude/skills/kutzergast`), chuyển sang khung dọc 1080×1920 với phông Be Vietnam Pro.
Kịch bản, phân cảnh và nguồn số liệu ở `../KICH-BAN.md`.

| Tệp | Vai trò |
|---|---|
| `kichban.cjs` | **Lời dẫn và mọi mốc thời gian.** Sinh `loi.js` (mốc câu, chữ, cảnh, hiệu ứng), `production.json` (nhịp nhạc, hiệu ứng), `../loi-dan-tts.txt`, `../moc-thoi-gian.txt`, `../to-ong.srt`. `--giong voice.wav` đo lại mốc từ giọng thật. |
| `episode.js` | Toàn bộ hình của phim: tổ ong 3D (máy quay phối cảnh, lòng ô, mật, nắp sáp), chú ong, ô sáp nhìn từ trên xuống, 11 cảnh. |
| `fonts.js` | Be Vietnam Pro (SIL OFL) đóng gói sẵn, sinh bởi `phong.cjs`. |
| `mix.cjs` | Trộn giọng + nhạc tổng hợp + hiệu ứng → `production.wav`. `--nhap`: chưa có giọng thì ra `nhap.wav` (chỉ nhạc và hiệu ứng). |
| `render.cjs` | Dựng bằng Chromium + FFmpeg: `check`, `frames`, `proof` (540×960), `render` (1080×1920). |
| `Studio.html` | Mở trực tiếp để xem, tua từng khung, thử tiếng. |
| `main.js`, `room.js`, `world.js`, `end.js`, `eclipse.js`, `timeline.js`… | Bộ dựng gốc của skill và các phim mẫu (phim mẫu vẽ cho khung ngang, chỉ để tham khảo). |

```bash
npm ci --ignore-scripts
node kichban.cjs && node mix.cjs --nhap
node render.cjs frames custom 2 17 34 48      # ảnh tĩnh vào out/
node render.cjs render custom --audio nhap.wav --name to-ong-nhap --replace
```

Máy không tự tìm thấy Chrome thì đặt `CHROME=/đường/dẫn/chrome`.
