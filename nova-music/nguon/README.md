# NOVA MUSIC — Immersive 3D Audio Universe

Ứng dụng nghe nhạc biến cả màn hình thành một **thế giới 3D phản ứng với âm nhạc theo thời gian thực**:
hàng chục nghìn khối voxel (InstancedMesh) và tới 1,5 triệu hạt sáng được dựng trực tiếp bằng WebGL 2,
nâng lên theo bass, lấp lánh theo treble và lan sóng theo từng nhịp beat được phân tích thật từ file nhạc.

Bản chạy sẵn: <https://nguyenhuunhan2009.github.io/Toanhoc/nova-music/>

## Chạy dự án

Yêu cầu: Node.js 20 trở lên.

```bash
cd nova-music/nguon
npm install
npm run dev          # mở http://localhost:5173
```

| Lệnh                   | Việc làm                                                                    |
| ---------------------- | --------------------------------------------------------------------------- |
| `npm run dev`          | Máy chủ phát triển (tự tải lại khi sửa mã)                                  |
| `npm run typecheck`    | Kiểm tra kiểu TypeScript                                                    |
| `npm run build`        | Kiểm tra kiểu + đóng gói vào `dist/`                                        |
| `npm run preview`      | Xem thử bản đóng gói                                                         |
| `npm run publish-site` | Đóng gói rồi chép `dist/` ra `nova-music/` để GitHub Pages phục vụ          |

Bản dựng dùng đường dẫn tương đối (`base: './'`), nên đặt thư mục ở bất kỳ đâu trên một máy chủ tĩnh đều chạy.
Không có máy chủ riêng: nhạc của bạn chỉ phát trong trình duyệt, không được tải lên đâu cả.

Bản nhạc thử `public/demo/nova-demo.mp3` ("Neon Horizon", 122 BPM) được tổng hợp hoàn toàn bằng
`scripts/make-demo.py` (numpy + ffmpeg), không dùng mẫu âm thanh của ai. Tạo lại: `python3 scripts/make-demo.py`.

## Tính năng

**Nguồn nhạc**

- **File trên máy**: MP3, WAV, OGG/Opus, FLAC, M4A/AAC, WEBM. Kéo thả vào bất cứ đâu, chọn nhiều file hoặc cả thư mục.
  Đọc thẻ ID3v2/ID3v1, Vorbis comment, FLAC, RIFF INFO: tên bài, nghệ sĩ, album, ảnh bìa. File giả hoặc hỏng bị loại kèm lý do.
- **YouTube**: nhận link `youtube.com/watch`, `youtu.be`, `shorts`, `embed`, `live`, playlist, mốc thời gian `t=`.
  Phát bằng **YouTube IFrame Player API** chính thức (tên miền youtube-nocookie), khung phát luôn hiển thị.
- **Spotify**: link bài hát, album, playlist, podcast, nghệ sĩ (`open.spotify.com`, `intl-xx`, `spotify:` URI) qua **Spotify Embed / iFrame API** chính thức.
  Chưa đăng nhập Spotify thì Spotify chỉ cho nghe đoạn 30 giây.
- Danh sách phát lưu trong LocalStorage; file nhạc được ghi nhớ trong IndexedDB của trình duyệt (có thể tắt / xoá trong bảng điều khiển).

**Phân tích âm thanh (Web Audio API + AnalyserNode)**

- Phổ 128 dải theo thang log (30 Hz–16 kHz), dạng sóng, năng lượng bass / mid / treble / tổng.
- Phát hiện beat bằng *spectral flux* ưu tiên dải trầm với ngưỡng thích nghi (trung bình + k·độ lệch chuẩn),
  lấy mẫu ~66 lần/giây tách khỏi tốc độ vẽ; ước lượng BPM; nhận diện cú bass mạnh để tạo sóng xung kích.
- **YouTube / Spotify chạy trong iframe nên trình duyệt không cho đọc âm thanh**. NOVA không giả lập phổ:
  khi đó thế giới 3D chỉ chuyển động nền nhẹ theo trạng thái phát. Muốn phản ứng thật, bật **micro**
  (âm thanh micro chỉ được phân tích tại chỗ, không ghi lại).

**Thế giới 3D (Three.js, GLSL)**

- 6 không gian: **VOXEL WORLD**, **DIGITAL OCEAN**, **PARTICLE STORM**, **CYBER GRID**, **GALAXY FIELD**, **CRYSTAL MOUNTAIN**.
  Chuyển cảnh bằng **morphing 3D trên GPU**: mỗi khối/hạt bay từ hình dạng cũ sang hình dạng mới, lan từ tâm ra ngoài; âm thanh không gián đoạn.
- Voxel: một `InstancedBufferGeometry` với các vòng **LOD** (ô càng xa càng lớn), viền neon, ánh sáng lõi năng lượng (khuếch tán + Blinn-Phong),
  phản chiếu bầu trời, cửa sổ sáng theo dải mid, sương mù 3D có tán xạ về phía lõi.
- Hạt: tới 1,5 triệu điểm, vị trí tính hoàn toàn trên GPU; hạt phát tán khi có beat; vòng sóng xung kích khi bass mạnh.
- Post-processing **Unreal Bloom**; tự giảm chất lượng (độ phân giải → số hạt → bloom) khi khung hình chậm;
  cấu hình nhẹ cho điện thoại và khi trình duyệt vẽ bằng CPU.
- Camera: **Điện ảnh** (tự lướt chậm), **Bay xuyên** (fly-through), **Toàn cảnh**, **Quỹ đạo** (OrbitControls, kéo để xoay, cuộn để zoom, tự xoay).
  Rê chuột làm camera nghiêng nhẹ và nâng các khối dưới con trỏ.

**Bảng điều khiển**: số hạt, mật độ voxel, độ cao địa hình, độ nhạy bass, cường độ beat, phát sáng, bloom, sương mù,
tốc độ camera, 6 bảng màu, chất lượng hình ảnh, chế độ yêu thích. Mọi thay đổi áp dụng ngay.

## Phím tắt

| Phím            | Việc làm                         |
| --------------- | -------------------------------- |
| Space           | Phát / tạm dừng                  |
| ← / →           | Tua 5 giây                       |
| Shift + ← / →   | Bài trước / bài sau              |
| ↑ / ↓           | Âm lượng                         |
| M               | Tắt tiếng                        |
| 1 – 6           | Đổi không gian 3D                |
| C               | Đổi chế độ camera                |
| H (hoặc nhấp đúp) | Ẩn / hiện toàn bộ giao diện    |
| F               | Toàn màn hình                    |
| L / P           | Danh sách phát / bảng điều khiển |
| Ctrl + V        | Dán link YouTube / Spotify       |

Thêm `?debug` vào địa chỉ để có `window.__nova` (dữ liệu phân tích, bộ phát, engine) trong DevTools.

## Cấu trúc mã nguồn

```
src/
  audio/        AudioEngine (một <audio> → AnalyserNode → Gain), analysis (phổ, beat, BPM)
  player/       controller (danh sách phát, chuyển bài an toàn bằng token), adapters (File / YouTube / Spotify), embedHost
  lib/          đọc thẻ nhạc, kiểm tra file, IndexedDB, phân tích link YouTube / Spotify, bảng màu, ticker (một vòng requestAnimationFrame)
  store/        zustand: cài đặt (lưu LocalStorage), trạng thái phát, thông báo
  visualizer/   VisualizerCanvas + engine/ (Engine, Voxels, Particles, Bursts, Core, Ground, Sky, CameraRig, GLSL dùng chung)
  components/   giao diện kính mờ: TopBar, PlayerBar, PlaylistPanel, ControlPanel, SourcePanel, EmbedDock…
scripts/        publish.mjs (chép bản dựng), make-demo.py (tạo bản nhạc thử)
```

## Trình duyệt

Cần WebGL 2: Chrome, Edge, Firefox, Safari 15+ bản mới. Nếu tắt tăng tốc phần cứng, NOVA tự chuyển sang cấu hình nhẹ nhất và báo cho bạn.
iPhone không hỗ trợ API toàn màn hình nên nút này được ẩn; dùng "Thêm vào Màn hình chính" để có trải nghiệm tràn màn hình.
