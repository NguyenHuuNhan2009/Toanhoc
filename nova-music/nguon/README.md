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

**Bộ chỉnh âm (EQ) & chuyển bài mượt** — mục *Âm thanh · EQ* trong bảng điều khiển

- 5 dải: 60 Hz (bass sâu), 250 Hz (bass ấm), 1 kHz (giọng hát), 4 kHz (độ rõ), 12 kHz (độ sáng), mỗi dải ±12 dB.
  Preset **Phẳng, Tăng bass, Giọng hát, EDM, Ấm**. Đường cong đáp tuyến được tính đúng công thức BiquadFilter của Web Audio.
- Tự hạ tổng một nửa mức tăng lớn nhất, kèm bộ giới hạn (limiter) để tăng bass mạnh cũng không vỡ tiếng.
  Bật / tắt EQ bằng cách chuyển dần giữa nhánh gốc và nhánh EQ, không có tiếng "bụp".
- Thế giới 3D phân tích âm thanh **sau** EQ: tăng bass thì địa hình cũng nâng cao hơn.
- **Chuyển bài mượt (crossfade)** 0–10 giây: hai bộ phát âm thanh chạy song song, bài cũ nhỏ dần trong khi bài mới to dần
  theo đường cong công suất đều. Bấm chuyển bài bằng tay thì chỉ chuyển nhanh (0,35 s), không bao giờ chồng tiếng.
- Chỉ áp dụng cho nhạc từ file: YouTube / Spotify phát trong khung nhúng nên trình duyệt không cho chỉnh.

**Điều khiển ngoài màn hình & cài như ứng dụng**

- **Media Session**: tên bài, nghệ sĩ, ảnh bìa trên màn hình khoá, thanh thông báo, đồng hồ, tai nghe Bluetooth;
  phát / dừng, bài trước / sau, tua ±10 giây, kéo thanh thời gian.
- **Cài như ứng dụng (PWA)**: `manifest.webmanifest` + service worker riêng (`public/sw.js`). Trên điện thoại: menu trình duyệt →
  *Thêm vào màn hình chính*; trên máy tính: biểu tượng cài đặt trên thanh địa chỉ. Đã mở một lần thì lần sau mất mạng vẫn mở được
  (file nhạc đã lưu vẫn phát). Ứng dụng đã cài trên máy tính có thể mở file nhạc bằng *Mở bằng… → NOVA MUSIC*.
- Service worker không bao giờ lưu file âm thanh / video vào bộ nhớ đệm và luôn lấy trang mới nhất khi có mạng.

**Tự đổi không gian theo nhạc (AUTO)** — nút **AUTO** cạnh 6 không gian, phím **A**, hoặc trong bảng điều khiển

- Nghe cấu trúc bài: so năng lượng ~1 giây gần nhất với mặt bằng ~10 giây, riêng dải trầm (kick + bass) và mật độ nhịp.
- **Drop** (năng lượng vọt lên và *duy trì*, có nhịp dày) → chuyển sang không gian mạnh (VOXEL / STORM / GRID / CRYSTAL)
  và **cắt góc máy trúng cú bass đầu tiên**. **Đoạn lắng** (năng lượng tụt hẳn hoặc mất tiếng trống) → không gian êm (OCEAN / GALAXY),
  máy lướt chậm. **Đoạn mới** (~32 nhịp theo BPM) → đổi góc máy mượt dọc quỹ đạo, không cắt ngang qua địa hình.
- Mỗi không gian giữ tối thiểu 8 giây (drop: 4 giây). Tự bấm chọn không gian thì chế độ tự động nhường quyền 45 giây.
  Đang dùng camera Quỹ đạo (tự kéo xoay) thì không đổi góc máy.
- Chỉ chạy khi phân tích âm thanh thật (file hoặc micro). Với YouTube / Spotify nút AUTO chờ, không đoán mò.

**Quay video để chia sẻ** — nút máy quay trên thanh trên cùng hoặc phím **V**

- Ghi thế giới 3D **kèm tiếng nhạc** thành file **MP4** (Chrome / Edge bản mới, Safari) hoặc **WebM** (Firefox).
- Khung **Màn hình, 16:9** (YouTube, Facebook), **9:16** (TikTok, Reels, Story), **1:1** (bài đăng). Trong lúc quay,
  không gian 3D được vẽ đúng khung đó ở 960–1920 px theo sức máy. Độ dài 15 / 30 / 60 giây hoặc tự dừng.
- Tuỳ chọn chèn tên bài, nghệ sĩ, ảnh bìa và chữ NOVA lên video. Giao diện điều khiển không lọt vào video.
- Tiếng lấy từ nhạc đang phát (sau EQ, trước nút âm lượng). **Không bao giờ ghi micro.** YouTube / Spotify không cho lấy âm thanh
  từ khung nhúng nên video chỉ có hình, và ứng dụng nói rõ điều đó trước khi quay.
- Quay xong: xem lại, **Tải xuống**, hoặc **Chia sẻ** thẳng vào TikTok / Zalo / Facebook trên điện thoại. Video nằm trong bộ nhớ
  trình duyệt, không tải lên đâu cả.

**Dò bài (tên bài & nghệ sĩ từ file nhạc)** — nút kính lúp cạnh tên bài trên thanh phát hoặc trong danh sách phát

Hai kho, dùng lần lượt:

1. **AcoustID / MusicBrainz** (miễn phí, cơ sở dữ liệu mở): tạo **vân tay âm thanh Chromaprint** từ 2 phút đầu ngay trên máy
   (bản C gốc biên dịch WebAssembly, gói `@unimusic/chromaprint`, chỉ tải khi bấm, ~150 KB) rồi tra AcoustID → tên bài, nghệ sĩ,
   album, ảnh bìa (Cover Art Archive). Chỉ gửi vân tay (một chuỗi mã ngắn) và thời lượng.
2. **AudD** (kho thương mại hơn 160 triệu bài, kiểu Shazam, có nhạc Việt): chỉ khi AcoustID không ra tên bài, hoặc khi bạn bấm
   *Không đúng bài? Dò lại bằng kho AudD*. Gửi **một đoạn 15 giây** (WAV 16 kHz một kênh, ~480 KB, lấy ở khoảng 30% bài) — không phải
   cả bài. Kết quả kèm ảnh bìa Apple Music / Spotify và link nghe bài gốc.

- Chỉ gửi khi bạn bấm. File gốc không bị sửa, chỉ tên hiển thị trong NOVA thay đổi; ảnh bìa có sẵn trong file luôn được ưu tiên.
- Khoá / mã của chủ trang nằm trong `.env` và được dựng vào trang (bắt buộc với trang tĩnh không có máy chủ riêng):
  - `VITE_ACOUSTID_KEY` — khoá ứng dụng AcoustID miễn phí: <https://acoustid.org/new-application>. Bản dựng không có khoá sẽ hỏi
    khoá ở lần dò đầu tiên; khoá người dùng tự nhập luôn được ưu tiên.
  - `VITE_AUDD_TOKEN` — mã API AudD: <https://dashboard.audd.io>. **300 lượt đầu miễn phí, dùng trong 14 ngày** kể từ khi đăng ký;
    sau đó cần gói trả phí (khoảng 2–5 USD / 1000 lượt, xem <https://audd.io/pricing/>). Mã nằm công khai trong mã trang nên ai cũng
    có thể lấy dùng. Hết lượt / hết hạn thì ứng dụng báo rõ và vẫn dò bằng AcoustID. Không có mã thì bỏ qua bước AudD.
- Thử nhanh trên máy: `VITE_AUDD_TOKEN=test npm run dev` (mã `test` của AudD: tối đa 10 lượt / ngày, chỉ để thử).

## Phím tắt

| Phím            | Việc làm                         |
| --------------- | -------------------------------- |
| Space           | Phát / tạm dừng                  |
| ← / →           | Tua 5 giây                       |
| Shift + ← / →   | Bài trước / bài sau              |
| ↑ / ↓           | Âm lượng                         |
| M               | Tắt tiếng                        |
| 1 – 6           | Đổi không gian 3D                |
| A               | Tự đổi không gian theo nhạc      |
| C               | Đổi chế độ camera                |
| V               | Bắt đầu / dừng quay video        |
| H (hoặc nhấp đúp) | Ẩn / hiện toàn bộ giao diện    |
| F               | Toàn màn hình                    |
| L / P           | Danh sách phát / bảng điều khiển |
| Ctrl + V        | Dán link YouTube / Spotify       |

Thêm `?debug` vào địa chỉ để có `window.__nova` (dữ liệu phân tích, bộ phát, engine) trong DevTools.

## Cấu trúc mã nguồn

```
src/
  audio/        AudioEngine (2 deck <audio> để crossfade → EQ 5 dải + limiter → AnalyserNode / loa / nhánh ghi video),
                eqCurve (đáp tuyến EQ), analysis (chỉ đo: phổ, beat, BPM),
                motion (Smooth Beat Engine: đường bao, lò xo, lịch sử lan truyền, sóng, camera)
  recorder/     quay video (canvas 2D + captureStream + MediaRecorder, chèn tên bài)
  recognize/    dò bài: fingerprint (Chromaprint WASM, tải khi cần), acoustid (tra cứu, JSONP dự phòng)
  player/       controller (danh sách phát, chuyển bài an toàn bằng token), adapters (File / YouTube / Spotify), embedHost
  lib/          đọc thẻ nhạc, kiểm tra file, IndexedDB, phân tích link YouTube / Spotify, bảng màu, ticker (một vòng requestAnimationFrame)
  store/        zustand: cài đặt (lưu LocalStorage), trạng thái phát, thông báo
  visualizer/   VisualizerCanvas, director (tự đổi không gian theo nhạc)
                + engine/ (Engine, Voxels, Particles, Bursts, Core, Ground, Sky, CameraRig, GLSL dùng chung)
  components/   giao diện kính mờ: TopBar, PlayerBar, PlaylistPanel, ControlPanel, EqSection, Recorder, Recognize, SourcePanel, EmbedDock…
public/         manifest.webmanifest, sw.js (cài như ứng dụng), icons/, demo/, og-nova-music.jpg
scripts/        publish.mjs (chép bản dựng), make-demo.py (tạo bản nhạc thử), make-test-tracks.py (nhạc kiểm thử)
tools/          motion-lab (đo độ mượt), director-lab (kiểm tra tự đổi không gian) — chỉ dùng khi phát triển, không nằm trong bản dựng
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

## Kiểm tra tự đổi không gian (director lab)

```bash
python3 scripts/make-test-tracks.py
npm run dev
# mở http://localhost:5173/tools/director-lab.html?track=edm   (hoặc chọn một file nhạc bất kỳ)
```

Chạy bản nhạc qua đúng bộ phân tích + đạo diễn tự động của ứng dụng bằng `OfflineAudioContext` ở 60 khung/giây giả lập,
rồi liệt kê các sự kiện DROP / LẮNG / ĐOẠN MỚI kèm giây trong bài. Kết quả hiện tại:

| Bản nhạc                         | Sự kiện                                          |
| -------------------------------- | ------------------------------------------------ |
| edm (drop thật ở giây 8)         | drop 8,5 s                                       |
| transition (piano từ giây 10)    | lắng 13,6 s                                      |
| piano, lo-fi                     | không có (không báo nhầm)                        |
| pop, heavybass                   | chỉ đổi góc máy theo đoạn (15–17 s)              |
| bản nhạc thử Neon Horizon        | drop 8,9 s · lắng 34,9 s · drop 43,3 s           |

## Trình duyệt

Cần WebGL 2: Chrome, Edge, Firefox, Safari 15+ bản mới. Nếu tắt tăng tốc phần cứng, NOVA tự chuyển sang cấu hình nhẹ nhất và báo cho bạn.
iPhone không hỗ trợ API toàn màn hình nên nút này được ẩn; dùng "Thêm vào Màn hình chính" để có trải nghiệm tràn màn hình.
Trên điện thoại, nút toàn màn hình nằm trong menu camera để thanh trên cùng đủ chỗ.
Quay video cần `MediaRecorder` + `canvas.captureStream` (Chrome, Edge, Firefox, Safari 14.1+); MP4 hay WebM tuỳ trình duyệt.
Trên iPhone, Safari có thể tạm dừng âm thanh Web Audio khi tắt màn hình lâu; điều khiển từ màn hình khoá vẫn hoạt động khi trang còn chạy.
