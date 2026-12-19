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
Riêng ảnh xem trước khi gửi link qua Zalo / Facebook (`public/og-nova-music.jpg`, 1200×630, chụp từ chính cảnh 3D của ứng dụng)
được khai báo bằng địa chỉ tuyệt đối trong `index.html`, vì các mạng xã hội không đọc đường dẫn tương đối: đổi tên miền thì sửa các thẻ `og:` ở đó.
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

**Smooth Beat Engine (lớp chuyển động trung gian — `src/audio/motion.ts`)**

Không vật thể 3D nào đọc giá trị âm thanh thô. Mọi tín hiệu đi qua chuỗi
*lọc thông thấp → đường bao attack/release → lò xo giảm chấn* rồi mới tới shader:

- **Từng kênh một kiểu**: bass lên nhanh, hồi mềm; mid cân bằng; treble linh hoạt nhưng được lọc để hi-hat dồn dập
  không làm nhấp nháy; năng lượng tổng biến đổi chậm.
- **Beat = ATTACK → SUSTAIN → RELEASE**. Attack lên theo đường cong S trong khoảng 50 ms (không nhảy bậc).
  Sustain giữ một phần đỉnh chừng nào bass còn duy trì và mờ dần như một nốt ngân. Release nhả theo hàm mũ.
  Một lò xo cuối cùng làm liền cả vị trí lẫn vận tốc giữa các pha, nên hiệu ứng không bao giờ tắt đột ngột.
- **Vật lý voxel**: lịch sử chuyển động của tâm (512 mẫu, 120 Hz) được đưa lên GPU dưới dạng texture.
  Khối cách tâm `d` lặp lại chuyển động đó sau `d / tốc độ lan`, cộng thêm độ lệch pha riêng của từng khối.
  Nhờ vậy chuyển động lan dần qua các khối lân cận như sóng biển, có quán tính và đàn hồi nhẹ.
  Khối gần tâm phản ứng mạnh, khối xa nhẹ dần, không khối nào đổi độ cao cùng lúc một cách máy móc.
- **Sóng năng lượng**: mỗi cú bass mạnh sinh một vòng sóng từ tâm (8 ô sóng, sóng yếu nhất bị thay trước).
  Mặt sóng không đối xứng và có pha lên mềm, kèm một đường sáng cyan chạy dọc mặt đất và hạt phát tán theo vòng.
  Sóng tắt dần theo thời gian và khoảng cách. Nhạc nhẹ cho sóng dịu, nhạc mạnh cho sóng đầy đủ.
- **Camera**: zoom nhẹ về tâm theo beat và rung rất nhẹ khi bass mạnh, bằng vài sóng sin tần số thấp chứ không dùng nhiễu ngẫu nhiên.
  Có cơ chế "mỏi" để bass dồn dập không làm camera rung liên tục. Nhạc nhẹ thì camera lướt chậm.
- **Độc lập tốc độ khung hình**: tích phân theo deltaTime với bước con ≤ 1/240 s. Mỗi bước con dùng đúng mẫu âm thanh
  của thời điểm đó (nhật ký mẫu có dấu thời gian), và beat được kích hoạt đúng lúc nó xảy ra, kể cả giữa khung hình.
  Không cấp phát bộ nhớ trong vòng lặp vẽ.
- Khi tua hoặc đổi bài, bộ phát hiện beat tạm nghỉ chốc lát, để cú nhảy phổ do ngắt quãng không tạo ra sóng giả.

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

Mục **Chuyển động · Smooth Beat** có 4 preset và 9 thanh trượt. Kéo bất kỳ thanh nào thì preset chuyển thành "Tuỳ chỉnh".
Đồng hồ nhịp bên dưới hiển thị đường bao beat và pha A / S / R đang chạy.

| Preset       | Dành cho                                              |
| ------------ | ----------------------------------------------------- |
| **SOFT**     | Piano, lo-fi, thư giãn: lên mềm, hạ rất chậm, ít rung |
| **BALANCED** | Mặc định, cân bằng, tự nhiên                          |
| **DYNAMIC**  | Pop, EDM: phản ứng rõ, năng lượng mạnh                |
| **EXTREME**  | EDM, bass nặng: hiệu ứng mạnh nhất                    |

Thanh trượt: độ nhạy beat, tốc độ lên (attack), tốc độ hạ (release), độ mượt chuyển động, cường độ bass,
tốc độ lan sóng, độ đàn hồi voxel, phản ứng camera, phản ứng ánh sáng.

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
  audio/        AudioEngine (một <audio> → AnalyserNode → Gain), analysis (chỉ đo: phổ, beat, BPM),
                motion (Smooth Beat Engine: đường bao, lò xo, lịch sử lan truyền, sóng, camera)
  player/       controller (danh sách phát, chuyển bài an toàn bằng token), adapters (File / YouTube / Spotify), embedHost
  lib/          đọc thẻ nhạc, kiểm tra file, IndexedDB, phân tích link YouTube / Spotify, bảng màu, ticker (một vòng requestAnimationFrame)
  store/        zustand: cài đặt (lưu LocalStorage), trạng thái phát, thông báo
  visualizer/   VisualizerCanvas + engine/ (Engine, Voxels, Particles, Bursts, Core, Ground, Sky, CameraRig, GLSL dùng chung)
  components/   giao diện kính mờ: TopBar, PlayerBar, PlaylistPanel, ControlPanel, SourcePanel, EmbedDock…
scripts/        publish.mjs (chép bản dựng), make-demo.py (tạo bản nhạc thử), make-test-tracks.py (nhạc kiểm thử)
tools/          motion-lab (công cụ đo độ mượt, chỉ dùng khi phát triển, không nằm trong bản dựng)
```

## Đo độ mượt (motion lab)

```bash
python3 scripts/make-test-tracks.py     # cần numpy; tạo tools/audio/*.wav (không đưa vào git)
npm run dev
# mở http://localhost:5173/tools/motion-lab.html?track=transition&preset=balanced
```

Các bản kiểm thử đều được tổng hợp bằng code: `piano`, `lofi`, `pop`, `edm` (8 giây dồn lên rồi drop), `heavybass`,
và `transition` (drop EDM 10 giây rồi chuyển hẳn sang piano). Ngoài ra có thể dùng `demo` (bản nhạc thử).
Công cụ cho từng bản chạy qua đúng bộ phân tích và lớp chuyển động của ứng dụng bằng `OfflineAudioContext`, theo
đồng hồ giả lập 60 khung/giây. Kết quả so sánh công thức cũ (giá trị thô điều khiển trực tiếp) với Smooth Beat Engine:
độ giật (jerk), độ trễ attack, thời gian release từ đoạn mạnh sang đoạn nhẹ, và độ rung camera.
Thêm `&pace=30`, `&pace=180` hoặc `&pace=jitter` để kiểm tra độ độc lập với tốc độ khung hình.

Kết quả với preset BALANCED, đo ở khối trung tâm. Độ giật p99 càng nhỏ càng mượt:

| Bản nhạc   | Độ giật p99 (cũ → mới) | Độ giật lớn nhất (cũ → mới) |
| ---------- | ---------------------- | --------------------------- |
| piano      | 0,060 → 0,016          | 0,266 → 0,024               |
| lofi       | 0,175 → 0,020          | 0,361 → 0,030               |
| pop        | 0,080 → 0,014          | 0,147 → 0,021               |
| edm        | 0,087 → 0,010          | 0,156 → 0,013               |
| heavybass  | 0,026 → 0,011          | 0,100 → 0,026               |
| transition | 0,029 → 0,010          | 0,198 → 0,025               |

- **Attack**: trước đây nhảy bậc tức thì; nay đạt 90% đỉnh sau khoảng 50 ms (SOFT 83 ms, EXTREME 33 ms).
- **Từ drop sang piano** (`transition`): về được nửa đường trong 0,38 s (trước 0,13 s), về 90% trong 0,68 s (trước 0,28 s).
  Bước hạ lớn nhất trong một khung hình giảm từ 6,3% xuống 2,7% biên độ.
- **Tốc độ khung hình**: so với 60 khung/giây, chạy ở 30, 180 khung/giây hoặc nhịp khung không đều chỉ lệch tối đa 1,6% (độ nâng)
  và 3,5% (đường bao beat), tính theo biên độ p99 của tín hiệu; số beat giống hệt nhau.

## Trình duyệt

Cần WebGL 2: Chrome, Edge, Firefox, Safari 15+ bản mới. Nếu tắt tăng tốc phần cứng, NOVA tự chuyển sang cấu hình nhẹ nhất và báo cho bạn.
iPhone không hỗ trợ API toàn màn hình nên nút này được ẩn; dùng "Thêm vào Màn hình chính" để có trải nghiệm tràn màn hình.
