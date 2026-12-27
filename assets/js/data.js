/* =====================================================================
   NỘI DUNG CÓ THỂ CHỈNH SỬA
   ---------------------------------------------------------------------
   Sửa file này để thay đổi Kỹ năng, Dự án và kênh Liên hệ mà không
   cần đụng vào giao diện. Mọi giá trị là văn bản thường.
   ===================================================================== */

export const site = {
    name: 'Nguyễn Hữu Nhân',
    url: 'https://nguyenhuunhan2009.github.io/Toanhoc/',
    shareText: 'Portfolio của Nguyễn Hữu Nhân — Think logically. Create beautifully.'
};

/* Kỹ năng & công nghệ: là những lĩnh vực đang quan tâm và phát triển.
   Không ghi phần trăm hay cấp độ thành thạo.
   icon: code | layers | braces | pen | box | sigma */
export const skills = [
    { name: 'HTML', icon: 'code', text: 'Cấu trúc ngữ nghĩa — nền móng của mọi trang web.' },
    { name: 'CSS', icon: 'layers', text: 'Bố cục, typography, chuyển động và chiều sâu thị giác.' },
    { name: 'JavaScript', icon: 'braces', text: 'Logic tương tác, biến giao diện tĩnh thành trải nghiệm sống.' },
    { name: 'UI/UX Design', icon: 'pen', text: 'Thiết kế giao diện rõ ràng, dễ dùng và có cảm xúc.' },
    { name: '3D Web Design', icon: 'box', text: 'Không gian 3D trên web với WebGL và Three.js.' },
    { name: 'Mathematics & Logical Thinking', icon: 'sigma', text: 'Toán học và tư duy logic — cách nhìn có cấu trúc cho mọi vấn đề.' }
];

/* Dự án.
   - Các dự án có "href" là trang thật nằm ngay trong kho mã của website này.
   - Mục có sample: true là VỊ TRÍ MẪU: thay bằng dự án thật của bạn
     (điền title, description, image, href, tags và xoá dòng sample: true).
   links: các liên kết phụ (tuỳ chọn). */
export const projects = [
    {
        title: 'Thi thử V-SAT Toán',
        kind: 'Phòng thi trực tuyến',
        description: 'Chọn đề 01, 02, 07, 17, 18 hoặc 19 trong kho để luyện 25 câu Toán trong 90 phút. Đánh dấu câu làm dở, nộp bài và xem lời giải từng câu. Bạn cũng có thể tải đề riêng lên.',
        image: 'thi-thu-vsat/xem-truoc.svg',
        imageAlt: 'Phiếu thi thử V-SAT Toán với câu Đúng/Sai còn hai ý chưa trả lời',
        href: 'thi-thu-vsat/',
        links: [
            { label: 'Kho đề thi', href: 'thi-thu-vsat/?kho=1' },
            { label: 'Làm đề 07', href: 'thi-thu-vsat/?de=07' }
        ],
        tags: ['V-SAT', 'Toán THPT', 'KaTeX']
    },
    {
        title: 'Câu 2 — |g(x)| nghịch biến trên (1; 2)',
        kind: 'Mô phỏng Toán học 3D',
        description: 'Mặt cong g(x, m), dải K = (1; 2) và lời giải trực quan cho bài toán tìm tham số m — kèm video giảng giải dạng dọc 9:16.',
        image: 'cau2/cau2-poster.jpg',
        imageAlt: 'Ảnh xem trước mô phỏng 3D Câu 2',
        href: 'cau2/',
        links: [{ label: 'Xem video', href: 'cau2/cau2-video-doc.mp4' }],
        tags: ['Three.js', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'Câu 10 — Máy cày vượt đỉnh dốc',
        kind: 'Mô phỏng Toán học 3D',
        description: 'Lái máy cày qua đỉnh dốc, đổi bánh xe và độ dốc, xem khoảng cách từ đỉnh A đến đường nối tâm hai bánh — nhỏ nhất ≈ 27,25. Kèm đồ thị, lời giải từng bước và video 9:16.',
        image: 'cau10/cau10-mo-phong.jpg',
        imageAlt: 'Ảnh xem trước mô phỏng 3D Câu 10: máy cày vàng kim đang vượt đỉnh dốc, khoảng cách d = 27,25',
        href: 'cau10/',
        links: [{ label: 'Xem video', href: 'cau10/cau10-video-doc.mp4' }],
        tags: ['Three.js', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'Câu 6 — Cốc parabol & chiếc nón nhỏ nhất',
        kind: 'Mô phỏng Toán học 3D',
        description: 'Úp nón cao bằng cốc thì thủng! Kéo điểm tiếp xúc hoặc tự chọn nón để tìm hình nón nhỏ nhất úp vừa khít cốc parabol — 90π ≈ 283 cm³. Kèm đồ thị V(a), Casio, ba cái bẫy và video giải 9:16 có mã QR.',
        image: 'cau6/cau6-mo-phong.jpg',
        imageAlt: 'Ảnh xem trước mô phỏng 3D Câu 6: cốc thủy tinh parabol úp ngược bên trong hình nón vàng kim, vòng tiếp xúc phát sáng',
        href: 'cau6/',
        links: [{ label: 'Xem video', href: 'cau6/cau6-video-day-du.mp4' }],
        tags: ['Three.js', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'Câu 20 — Shipper lên núi cát',
        kind: 'Mô phỏng Toán học 3D',
        description: 'Leo luôn hay đi vòng? Núi cát giữa rừng, có đàn chim bay: kéo điểm rẽ M, trải phẳng núi hình nón thành hình quạt 216° và cho 3 shipper đua để tìm đường nhanh nhất lên B — ≈ 29,1 giây. Kèm đồ thị T(γ), Casio, ba cái bẫy và video giải 9:16 có mã QR.',
        image: 'cau20/cau20-mo-phong.jpg',
        imageAlt: 'Ảnh xem trước mô phỏng 3D Câu 20: núi cát hình nón giữa bãi trống trong rừng thông lúc hoàng hôn, đàn cò trắng bay, đường đi bộ xanh quanh chân núi từ A đến M và đường leo vàng từ M lên lá cờ B, T = 29,10 giây',
        href: 'cau20/',
        links: [{ label: 'Xem video', href: 'cau20/cau20-video-day-du-v2.mp4' }],
        tags: ['Three.js', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'Cây cầu qua sông — Đồ thị hàm bậc ba thành con sông thật',
        kind: 'Mô phỏng Toán học 3D',
        description: 'Câu 6 sách Skill Toán Thực Tế – Hàm Số và Vecto: hai bờ sông là y = f(x) và y = f(x) + 2. Kéo chân cầu dọc bờ, xoay con sông 180° quanh tâm đối xứng K, xây cầu cho shipper chạy qua — cầu ngắn nhất ≈ 3,32 m. Kèm đồ thị độ dài cầu, Casio, ba cái bẫy (20 m, 3,29 m, 3,41 m) và video giải 9:16 mở đầu bằng giới thiệu sách.',
        image: 'cay-cau/cay-cau-mo-phong.jpg',
        imageAlt: 'Ảnh xem trước mô phỏng 3D cây cầu qua sông: con sông uốn theo đồ thị hàm bậc ba giữa vườn rau và vườn cây ăn trái, cây cầu gỗ ngắn nhất đi qua tâm đối xứng K, anh Shiper chạy xe máy qua cầu, PQ = 3,32 m',
        href: 'cay-cau/',
        links: [{ label: 'Xem video', href: 'cay-cau/cay-cau-video-long-tieng.mp4' }],
        tags: ['Three.js', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'Rèm kính ô tô — Từ clip thật vào khoang xe 3D',
        kind: 'Mô phỏng Toán học 3D',
        description: 'Đề từ clip TikTok của @hoctoan_ngochuyenlb: kính sau là cung parabol cao 40 cm trên cạnh đáy 120 cm, rèm điện chạy v(t) = 10 − 1,25t rồi dừng êm ở giây thứ 8. Bấm nút rèm trong khoang xe 3D, kéo thời gian, tô phần che và phần hở — che đúng nửa kính sau ≈ 1,65 s. Kèm lời giải tích phân, Casio, ba cái bẫy (1,48 s, 2,34 s, 4 s) và video 9:16 mở đầu từ clip gốc rồi phóng vào mô phỏng.',
        image: 'rem-kinh/rem-kinh-mo-phong.jpg',
        imageAlt: 'Ảnh xem trước mô phỏng 3D rèm kính ô tô: nhìn từ ghế sau, ô kính sau hình parabol có trục tọa độ, tấm rèm lưới che phần dưới tô vàng “đã che 1600 cm²”, phần trên tô xanh “còn hở 1600 cm²”, mép rèm h = 14,80 cm, bảng t = 1,65 s',
        href: 'rem-kinh/',
        links: [{ label: 'Xem video', href: 'rem-kinh/rem-kinh-video.mp4' }],
        tags: ['Three.js', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'SiliconCore Lab — Vi mạch bán dẫn tương tác',
        kind: 'Trực quan hóa công nghệ bán dẫn',
        description: 'Bản đồ nhân chip SoC có lớp kim loại EDA và bản đồ nhiệt, mô phỏng cắt wafer 300 mm tính yield (Poisson/Murphy) và giá mỗi chip, tiến trình 28 nm → CFET, từ cát đến chip và chiplet — kèm chế độ Tổng quan/Kỹ sư.',
        image: 'siliconcore/siliconcore-mo-phong.jpg',
        imageAlt: 'Ảnh xem trước SiliconCore Lab: tấm wafer 300 mm với lưới die và xung tín hiệu, tiêu đề và thanh thông số',
        href: 'siliconcore/',
        tags: ['SVG', 'Canvas', 'Tailwind CSS']
    },
    {
        title: 'Thanh Xuân Của Chúng Ta — Kỷ yếu 12A3',
        kind: 'Trang kỷ yếu lớp tương tác',
        description: 'Kỷ yếu 12A3 (2024–2027): đếm ngược, bản đồ sao 3D cho 45 bạn và thầy chủ nhiệm, album ảnh theo từng năm, thước phim, hộp thời gian, lưu bút và bảng vinh danh — kèm nhạc nền và chế độ quản trị.',
        image: 'ky-yeu-12a3/ky-yeu-12a3-xem-truoc.jpg',
        imageAlt: 'Ảnh xem trước kỷ yếu 12A3: tiêu đề "Thanh xuân của chúng ta" trên nền trời xanh, cành phượng đỏ và khung ảnh polaroid "Mùa hè chúng ta từng có"',
        href: 'ky-yeu-12a3/',
        tags: ['Three.js', 'Tailwind CSS', 'Supabase']
    },
    {
        title: 'NOVA MUSIC — Immersive 3D Audio Universe',
        kind: 'Ứng dụng nghe nhạc 3D phản ứng theo âm thanh',
        description: 'Thả một bản nhạc vào thế giới voxel: hàng chục nghìn khối lập phương và hàng trăm nghìn hạt sáng nâng lên theo bass, lấp lánh theo treble và lan sóng theo từng nhịp beat phân tích thật bằng Web Audio. 6 không gian 3D chuyển cảnh morphing trên GPU, phát MP3/WAV/OGG ngay trên trình duyệt, nhúng YouTube và Spotify chính thức.',
        image: 'nova-music/nova-music-xem-truoc.jpg',
        imageAlt: 'Ảnh xem trước NOVA MUSIC: thành phố voxel neon xanh cyan phát sáng quanh một lõi năng lượng, thanh phát nhạc kính mờ ở dưới đang phát bài "Neon Horizon"',
        href: 'nova-music/',
        tags: ['Three.js', 'Web Audio', 'React']
    },
    {
        title: 'MASTER GEOMETRY 3D',
        kind: 'Phòng dựng hình không gian THPT',
        description: 'Không chỉ nhìn hình — hãy tương tác với hình. 35 hình mẫu kiểu SGK và 17 bài VD–VDC có chế độ Thử sức: tự nhập đáp số, được chấm ngay, xem mấu chốt và lời giải từng bước. Dán đề tiếng Việt để dựng tự động, kéo đỉnh vẫn giữ ràng buộc, thiết diện, quỹ tích, trải phẳng; tải trình chiếu lời giải thành video MP4.',
        image: 'master-geometry/master-geometry-xem-truoc.jpg',
        imageAlt: 'Ảnh xem trước MASTER GEOMETRY 3D: phòng dựng với hình chóp S.ABCD bằng kính xanh, SA vuông góc đáy, góc giữa SC và (ABCD) bằng 45°; bảng Lời giải bên phải hiện kết quả, công thức và các bước tính',
        href: 'master-geometry/',
        tags: ['Three.js', 'React', 'KaTeX', 'Toán THPT']
    },
    {
        title: 'Phòng Toán học 3D',
        kind: 'Công cụ học Toán trên web',
        description: 'Bề mặt 3D y = |x⁴ − 4x² + m| theo (x, m), đồ thị 2D, giả lập Casio và trắc nghiệm — tất cả chạy ngay trong trình duyệt.',
        image: 'assets/img/project-math-lab.jpg',
        imageAlt: 'Ảnh chụp màn hình Phòng Toán học 3D',
        href: 'cyber-midnight.html#/toan-hoc',
        tags: ['WebGL', 'Đồ thị', 'Casio']
    },
    {
        title: 'Cyber Midnight',
        kind: 'Phiên bản trước của trang cá nhân',
        description: 'Con mắt cyber 3D cử động theo con trỏ, nhạc DJ chill và các liên kết mạng xã hội — phong cách neon nửa đêm.',
        image: 'assets/img/project-cyber-midnight.jpg',
        imageAlt: 'Ảnh chụp màn hình trang Cyber Midnight',
        href: 'cyber-midnight.html',
        tags: ['Three.js', 'Tailwind CSS', 'PWA']
    }
];

/* Liên hệ — chỉ hiển thị kênh có "href".
   primary: id của kênh dùng cho nút liên hệ lớn. Để trống email nếu chưa muốn công khai. */
export const contact = {
    primary: 'facebook',
    channels: [
        { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/share/154gX7mSNge/' },
        { id: 'tiktok', label: 'TikTok', handle: '@mathisthebest100', href: 'https://www.tiktok.com/@mathisthebest100' },
        { id: 'zalo', label: 'Zalo', href: 'https://zalo.me/nguyenhuunhan' },
        { id: 'github', label: 'GitHub', href: 'https://github.com/NguyenHuuNhan2009' },
        { id: 'email', label: 'Email', href: '' } // ví dụ: 'mailto:ten@vidu.com'
    ]
};

/* Năm khối đa diện đều (khối Platon) — dùng cho phần "Năm khối hoàn hảo".
   V: số đỉnh (Đ), E: số cạnh (C), F: số mặt (M), k: số mặt chung tại mỗi đỉnh. */
export const solids = [
    { key: 'tetra', name: 'Tứ diện đều', face: 'tam giác đều', V: 4, E: 6, F: 4, k: 3, dual: 'chính nó (tứ diện đều)' },
    { key: 'cube', name: 'Lập phương', face: 'hình vuông', V: 8, E: 12, F: 6, k: 3, dual: 'bát diện đều' },
    { key: 'octa', name: 'Bát diện đều', face: 'tam giác đều', V: 6, E: 12, F: 8, k: 4, dual: 'lập phương' },
    { key: 'dodeca', name: 'Thập nhị diện đều', face: 'ngũ giác đều', V: 20, E: 30, F: 12, k: 3, dual: 'nhị thập diện đều' },
    { key: 'icosa', name: 'Nhị thập diện đều', face: 'tam giác đều', V: 12, E: 30, F: 20, k: 5, dual: 'thập nhị diện đều' }
];
