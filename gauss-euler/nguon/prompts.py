# Gauss vs Euler · NGUỒN DUY NHẤT của mọi prompt (bước 1 và 2 của quy trình).
# python3 prompts.py   → ../prompt/*.txt (dán thẳng vào công cụ AI) + tam/prompts.json (cho trang sao chép nhanh)
#                        + điền các mục giữa dấu <!-- …:BAT-DAU --> / <!-- …:KET-THUC --> trong ../KICH-BAN.md
# Prompt viết bằng tiếng Anh vì các mô hình tạo ảnh/video hiểu tiếng Anh tốt nhất; ghi chú bằng tiếng Việt.
# Khối {GAUSS}, {EULER}, {STYLE}… được thay bằng mô tả khóa cố định, để mọi lượt tạo dùng ĐÚNG một bộ chữ.
import json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TL = json.load(open(os.path.join(HERE, 'timeline.json'), encoding='utf-8'))

K = {
    'STYLE': ('premium Japanese anime feature film, hand-drawn 2D cel animation, crisp clean line art, cel shading with soft painted '
              'gradients, detailed hand-painted backgrounds, vivid saturated colours, expressive faces, cinematic composition, 16:9'),
    'WORLD': ('sunny classical European coastal world: bright blue sky with large white cumulus clouds, turquoise sea, white limestone '
              'cliffs, white marble balustrades and ancient columns'),
    'GAUSS': ('GAUSS: a mature European scholar in his early 50s (never young), short slightly wavy grey-brown hair with silver streaks, high forehead, '
              'sharp angular face, deep-set intelligent pale-blue eyes, clean-shaven, calm and cool expression; long dark navy-blue '
              '19th-century frock coat with fine silver geometric embroidery on the lapels and cuffs, light shirt, white cravat, dark '
              'trousers, black boots; adult proportions, same height as Euler'),
    'EULER': ('EULER: an elderly European scholar in his late 60s (never young), silver-white 18th-century wig-style hair reaching the shoulders and '
              'tied neatly at the nape with a black ribbon, wise, kind but sharp face with fine wrinkles, clean-shaven, bright confident '
              'eyes; dark-brown 18th-century coat with very subtle gold trim, brown waistcoat with small gold buttons, white shirt with a '
              'lace jabot, brown breeches, white stockings, buckled shoes; elegant posture'),
    'G': 'Gauss (navy frock coat with silver embroidery, short grey-brown hair, clean-shaven)',
    'E': 'Euler (dark-brown 18th-century coat with gold trim, silver-white hair tied back with a black ribbon, clean-shaven)',
    'NOTEXT': 'no text, no letters, no numbers, no equations anywhere in the image',
    'NEG': ('low quality, low resolution, blurry faces, inconsistent character design, changing costumes, changing hairstyles, '
            'incorrect historical appearance, incorrect character proportions, distorted anatomy, extra fingers, missing fingers, fused '
            'fingers, broken hands, duplicated characters, swapped characters, floating feet, foot sliding, robotic movement, unnatural '
            'body mechanics, stiff animation, frozen facial expression, excessive camera shake, random zoom, sudden teleportation, '
            'flickering textures, morphing, inconsistent lighting, flat 2D geometry, beard, long beard, moustache, young-looking Gauss, '
            'young-looking Euler, meaningless symbols, incorrect equations, unreadable text, random text, letters, numbers, subtitles, '
            'watermark, TikTok logo, creator username, signature, excessive motion blur, plastic 3D cartoon appearance, photorealistic '
            'live-action appearance, childish animation, gore, blood, graphic injury'),
}


def fill(s):
    for k, v in K.items():
        s = s.replace('{' + k + '}', v)
    return re.sub(r'\s+', ' ', s).strip()


# ---------------------------------------------------------------- BƯỚC 1 · ảnh tham chiếu
REF = [
    dict(id='R1', ten='Hai nhân vật đứng cạnh nhau (ảnh tham chiếu CHÍNH)', ti_le='16:9',
         p='Character reference sheet for an anime film. Two characters standing side by side, full body, front view, neutral relaxed '
           'standing pose, arms at their sides, same height and same scale, about one metre apart, plain light-grey studio background, '
           'even soft lighting. On the LEFT: {GAUSS}. On the RIGHT: {EULER}. Both faces, hands and every costume detail clearly visible. '
           'Clean model-sheet layout. {STYLE}. {NOTEXT}.',
         ghi='Tạo 4–8 bản, chọn bản đẹp nhất làm "ảnh gốc". Mọi lượt tạo sau đều đính kèm ảnh này. Kiểm: Gauss TRÁI, Euler PHẢI, không râu, đúng màu áo.'),
    dict(id='R2', ten='Gauss · xoay 4 góc + biểu cảm', ti_le='16:9',
         p='Character turnaround model sheet of {GAUSS}. Top row: front view, three-quarter view, side profile, back view, full body, '
           'same scale, plain light-grey background. Bottom row: head close-ups with expressions: calm, slight frown while thinking, '
           'intense focus with a faint pale-blue glow in the eyes, a small respectful nod. {STYLE}. {NOTEXT}.',
         ghi='Đính kèm R1 làm ảnh tham chiếu nhân vật. Dùng cho các cú cận mặt Gauss (1B, 3A, 7A) và cú quay lưng (4B).'),
    dict(id='R3', ten='Euler · xoay 4 góc + biểu cảm', ti_le='16:9',
         p='Character turnaround model sheet of {EULER}. Top row: front view, three-quarter view, side profile, back view (showing the '
           'hair tied with a black ribbon), full body, same scale, plain light-grey background. Bottom row: head close-ups with '
           'expressions: calm, gentle smile, confident half-smile, intense focus with a gold-violet glow in the eyes. {STYLE}. {NOTEXT}.',
         ghi='Đính kèm R1. Dùng cho 1C, 3C (mắt), 4C (qua vai), 7B.'),
    dict(id='R4', ten='Bàn tay (ưu tiên cao: hay lỗi ngón)', ti_le='16:9',
         p='Hand pose reference sheet for anime animation, plain light-grey background, anatomically correct hands with exactly five '
           'fingers each. Row 1, Gauss\'s right hand (white shirt cuff, navy sleeve with silver embroidery): open palm facing up; hand '
           'raised high; precise controlling gesture with the wrist turned. Row 2, Euler\'s right hand (brown sleeve with gold trim, lace '
           'cuff, older skin): index finger pointing; one finger raised upward; wrist rotating in a small circle. {STYLE}. {NOTEXT}.',
         ghi='Đính kèm khi tạo khung đầu 1A, 2B, 3B, 7B và mọi cú có cận bàn tay.'),
    dict(id='R5', ten='Bàn tay pha lê khổng lồ (thiết kế VFX)', ti_le='16:9',
         p='VFX design sheet: a giant translucent crystal hand made of interlocking blue-silver crystal facets, glowing blue geometric '
           'lines and small crystal cells inside, light refracting on every knuckle, anatomically correct with exactly five fingers. '
           'Shown three times: open palm facing forward, half-closed, closed fist. Anime cel-shaded VFX style, dark slate-grey '
           'background. {NOTEXT}.',
         ghi='Đính kèm ở 4B, 4C, 5A, 5B, 5C, 7C để bàn tay giống nhau mọi cảnh. Giữ màu xanh lam–bạc của Gauss.'),
    dict(id='R6', ten='Khu A · vườn táo (không nhân vật)', ti_le='16:9',
         p='Anime background art, no characters: a large old apple tree with a wide green canopy and detailed bark standing on a white '
           'stone garden terrace, one bright red apple hanging alone in the centre at head height, sunlight filtering through the leaves '
           'with dappled shadows, a white marble balustrade behind the tree overlooking a turquoise sea, classical white villa arches at '
           'the right edge, {WORLD}. {STYLE}. {NOTEXT}.',
         ghi='Thêm bản hoàng hôn cho Shot 8: thêm "golden-hour sunset, warm orange light over the sea" vào cuối prompt.'),
    dict(id='R7', ten='Khu B · sân đá ven biển', ti_le='16:9',
         p='Anime background art, no characters: a wide open white stone seaside terrace that continues from the apple garden toward the '
           'sea, rows of ancient white columns on both sides, a low white balustrade at the far edge, turquoise ocean with gentle waves '
           'behind, white cliffs along the distant coastline, {WORLD}. {STYLE}. {NOTEXT}.',
         ghi='Cùng kiến trúc với R6 (đính kèm R6 khi tạo) để hai khu thuộc một thế giới.'),
    dict(id='R8', ten='Khu C · vách đá hai mỏm', ti_le='16:9',
         p='Anime background art, no characters: the top of a tall layered white limestone cliff below the villa, split into two rocky '
           'outcrops that face each other across a gap above the turquoise sea, visible geological strata, sunlit crevices, sea spray '
           'far below, wide open sky with room for giant structures, the horizon far away, {WORLD}. {STYLE}. {NOTEXT}.',
         ghi='Mỏm TRÁI là chỗ của Gauss, mỏm PHẢI là của Euler, đúng như lúc mở đầu.'),
]

# ---------------------------------------------------------------- BƯỚC 2 · từng cú máy
# dau: prompt ẢNH khung đầu (None = dùng khung cuối cú trước) · cuoi: prompt ảnh khung cuối (tùy chọn) · vid: prompt VIDEO
P = {
    '1A': dict(dinh='R6, R1, R4',
        dau='Anime film frame. Close view inside the lush green canopy of a large apple tree against a bright blue sky with white clouds, '
            'sunbeams streaming through the leaves, a single red apple visible at the bottom of the frame. No people. {STYLE}. {NOTEXT}.',
        cuoi='Anime film frame, wide two-shot in the apple garden at midday: {G} stands on the LEFT and {E} stands on the RIGHT, facing '
             'each other three metres apart, the large apple tree between and behind them, a single red apple hanging between them at '
             'head height; Gauss holds his right hand forward, palm up; Euler points his index finger at the apple; white balustrade and '
             'turquoise sea behind. {STYLE}. {NOTEXT}.',
        vid='Slow, smooth crane-down shot. The camera starts inside the sunlit canopy, leaves swaying in a light breeze, dappled light '
            'flickering. It glides down past the branches to a bright red apple, then continues down and back to reveal {G} on the left '
            'and {E} on the right. As they come into view, Gauss slowly raises his right hand, palm up; Euler lifts his arm and points at '
            'the apple. A calm, silent moment; gentle wind moves their coats and the leaves. No cuts.',
        meo='Dùng chế độ Khung đầu + Khung cuối (Start/End frame). Nếu nhân vật hiện ra bị méo, tách làm hai: tạo riêng đoạn lá → táo, rồi đoạn hai người.'),
    '1B': dict(dinh='R2, R1',
        dau='Anime film frame, close-up portrait of {GAUSS}, three-quarter view facing right, framed from the shoulders up, the apple '
            'garden softly out of focus behind him (green leaves, blue sky), eyes looking off-screen right toward the apple, calm '
            'expression. {STYLE}. {NOTEXT}.',
        vid='Very slow push-in on Gauss\'s face. He narrows his eyes slightly and his brows draw together into a subtle frown as he studies '
            'the apple. One natural blink, slight breathing movement, a few strands of hair stir in the breeze. Nothing else moves.',
        meo='Chỉ dùng khoảng 1 giây: tạo 5 giây rồi chọn đoạn biểu cảm đẹp nhất bằng "vao" trong cat-canh.json.'),
    '1C': dict(dinh='R3, R1',
        dau='Anime film frame, close-up portrait of {EULER}, three-quarter view facing left, framed from the shoulders up, the red apple '
            'hanging softly blurred at the top-left of the frame, apple leaves and blue sky behind. {STYLE}. {NOTEXT}.',
        vid='Slow push-in. Euler\'s mouth curves into a small, confident smile and his eyes flick up toward the apple. In the soft-focus '
            'background the apple begins to sway gently on its stem. The breeze moves his hair ribbon.',
        meo='Kiểm tra kỹ: không được mọc râu, tóc vẫn buộc nơ đen.'),
    '2A': dict(dinh='R6, R1',
        dau='Anime film frame, medium-wide frontal symmetrical shot in the apple garden: {G} on the LEFT and {E} on the RIGHT facing each '
            'other, the red apple hanging on its branch between them, the apple tree behind, white balustrade and sea. {STYLE}. {NOTEXT}.',
        vid='The red apple detaches from its stem and floats slowly down to hover in mid-air between them at chest height, turning gently. '
            'A glowing blue-silver ring with fine coordinate grid lines draws itself on the stone floor around Gauss\'s feet; a moment '
            'later a golden circle with a violet inner ring draws itself around Euler\'s feet. Both men glance down at the rings, then '
            'back at each other. Their coats ripple in a rising wind. Steady camera, slight push-in. The rings contain no text or numbers.',
        meo='Vòng tọa độ (xanh) và vòng tròn (vàng) là hình học đơn giản, AI vẽ được, không cần lớp phủ.'),
    '2B': dict(dinh='R1, R4, khung cuối 2A',
        dau='Anime film frame, side-angle shot at chest height: {G} on the LEFT facing right and {E} on the RIGHT facing left, the red '
            'apple floating exactly between them, a glowing blue ring on the floor under Gauss and a golden ring under Euler, the apple '
            'tree canopy at the top of the frame, sea behind. {STYLE}. {NOTEXT}.',
        vid='Both men thrust their right hands forward at the same moment (anticipation: shoulders draw back first, then the arm '
            'extends). A beam of blue-silver energy streams from Gauss\'s palm and a beam of gold-violet energy from Euler\'s fingertip; '
            'they meet directly beneath the apple and collide in one bright point. A ring-shaped shockwave of light bursts outward, '
            'leaves are torn from the tree and swirl upward, coats whip back. One light camera shake at the moment of impact. Normal '
            'speed.',
        meo='Để TỐC ĐỘ THƯỜNG: đoạn quay chậm 9,2–9,9 s do dung-phim.py làm (hoặc đường cong tốc độ trong CapCut). Lớp P6 (nhỏ) phủ lên chỗ va chạm.'),
    '3A': dict(dinh='R2, R7, R1',
        dau='Anime film frame, medium shot from a slightly low angle: {G} at the edge of the apple tree\'s shade, about to step onto the '
            'bright white stone terrace, columns and turquoise sea behind him, his face calm and focused. {STYLE}. {NOTEXT}.',
        vid='Gauss takes one deliberate step forward onto the white stone (weight shifts naturally, coat swings and settles), then raises '
            'his right hand high above his head. Behind him a field of translucent blue geometry appears: wireframe spheres, cubes, '
            'octahedra and icosahedra orbiting his body in an orderly ring. Then he brings his hand down in one sharp, precise motion. '
            'His eyes glow pale blue. Slow push-in, low angle.',
        meo='Lớp P1 (đường cong phân phối chuẩn → mặt Gauss → đợt sóng) phủ từ 12,2 s. Nếu AI đã vẽ trường hình học đẹp, giảm "manh" của P1 xuống 0,6.'),
    '3B': dict(dinh='khung cuối 3A (KHUNG ĐẦU)', dau=None,
        vid='Continuing from the previous frame: the camera tracks right, following a smooth bell-shaped wave of blue geometric light '
            'racing from Gauss toward {E} across the terrace. At the last moment Euler leans gracefully aside, his long brown coat flaring; '
            'he smiles slightly, then rotates his right wrist in a small circle: a gold-violet ring of light forms around his hand and '
            'the blue wave is deflected sideways, sliding past him and dispersing. Fluid motion, no teleporting.',
        meo='Cú NỐI: lấy khung cuối 3A bằng `python3 dung-phim.py khung-cuoi 3A`, dùng nguyên ảnh đó làm Start frame. Lớp P2 (vòng số phức) phủ ở 15,3 s.'),
    '3C': dict(dinh='R3',
        dau='Anime film frame, extreme close-up of {EULER}\'s left eye: fine wrinkles, a white eyebrow, bright warm iris, detailed '
            'eyelashes, soft rim light. {STYLE}. {NOTEXT}.',
        vid='Gold and violet light kindles inside the iris and swirls in a slow ring; a tiny specular glint passes across the eye. The '
            'eyelid narrows very slightly. Static camera.',
        meo='Cú ngắn 0,8 s: tạo 5 s, lấy đoạn ánh sáng bùng lên.'),
    '4A': dict(dinh='R7, R1, R2',
        dau='Anime film frame, wide establishing shot of the white stone seaside terrace with ancient white columns on both sides, '
            'turquoise sea and sky behind: {G} stands alone at the centre of the terrace, small in frame; {E} stands far to the right, '
            'facing him. {STYLE}. {NOTEXT}.',
        vid='Gauss slowly raises his right arm toward the sky. The light dims slightly as a vast shadow falls across the terrace and the '
            'sky above darkens a little, as if something enormous is forming overhead. The wind picks up; clouds drift. Locked camera '
            'with a very slight push-in.',
        meo='Giữ Euler ở mép PHẢI khung.'),
    '4B': dict(dinh='R5, R2, khung cuối 4A',
        dau='Anime film frame, low-angle shot looking up past {G}, seen from behind in the lower-left foreground with his right arm '
            'raised, toward a vast sky above the sea; faint blue crystal light beginning to gather high in the air. {STYLE}. {NOTEXT}.',
        vid='A colossal translucent crystal hand assembles in the sky above Gauss, tens of times larger than him: first the wrist '
            'crystallises out of the air, then the palm spreads open, then the five fingers grow and extend one by one, each joint '
            'snapping into place with interlocking blue-silver facets and glowing blue geometric lines inside. Light refracts across the '
            'knuckles; the sea below reflects silver-blue light. Gauss turns his wrist and the giant hand mirrors the motion exactly. The '
            'camera slowly tilts up to show its enormous scale.',
        meo='CẢNH KHÔNG ĐƯỢC RÚT NGẮN. Tạo 8–10 s, giữ 3,6 s đẹp nhất. Đính kèm R5 để bàn tay đúng thiết kế, đếm đủ 5 ngón.'),
    '4C': dict(dinh='R3, R5, R7',
        dau='Anime film frame, over-the-shoulder shot from behind {EULER} (right foreground, back three-quarter view, the black ribbon in '
            'his hair visible), looking across the terrace at the giant translucent blue-silver crystal hand hovering in the sky. '
            '{STYLE}. {NOTEXT}.',
        vid='The giant crystal hand advances slowly toward Euler, its shadow sweeping over the stone floor. Euler tilts his head up to look '
            'at it, completely calm; his coat flutters in the displaced wind.',
        meo='Euler vẫn ở bên PHẢI khung.'),
    '5A': dict(dinh='R3, R5, R7',
        dau='Anime film frame, full shot of {E} at the centre of the white terrace, facing the camera, the giant crystal hand looming '
            'above-left in the background. {STYLE}. {NOTEXT}.',
        vid='Euler spreads both arms out to the sides. A soft golden and violet glow spreads flat across the floor beneath his feet, like '
            'a luminous disc. Several thin gold-violet rings begin to rotate around him at different angles. He leans into a graceful '
            'spiral movement, his feet lifting off the ground as he glides along a curved orbit. The glow contains no text or numbers.',
        meo='Mặt phẳng phức có trục, đường tròn đơn vị và công thức e^(iθ) = cos θ + i sin θ do lớp P2 phủ lên (24,6 s), nên ở đây chỉ xin ánh sáng nền dưới chân.'),
    '5B': dict(dinh='R5, R3, khung cuối 5A',
        dau='Anime film frame, medium-wide shot: the giant translucent crystal hand reaching down around {E}, who is gliding in a curved '
            'path in mid-air, gold-violet rings around him, terrace and sea below. {STYLE}. {NOTEXT}.',
        vid='The giant crystal hand snaps shut around the place where Euler was, its fingers curling naturally joint by joint into a fist. '
            'But Euler has already slipped out along a spiral trajectory, gliding up and around the closing fingers. A huge golden ring '
            'of light flares behind the hand, and two energy rings, one gold and one violet, twist around each other. Normal speed.',
        meo='Quay chậm 26,4–27,2 s làm ở hậu kỳ. Lớp P4 (xoắn ốc Euler) phủ từ 25,6 s.'),
    '5C': dict(dinh='khung cuối 5B (KHUNG ĐẦU)', dau=None,
        vid='Continuing from the previous frame: Euler lands lightly on top of the closed crystal fist and stands there. The camera orbits '
            '180 degrees around him. He points down; a gold-violet beam pierces straight down through the crystal. Glowing cracks race '
            'across the crystal surface, then the whole hand breaks apart into thousands of drifting blue light particles. No injury.',
        meo='Sau khi bay vòng 180°, Euler tạm ở bên kia khung: chấp nhận được vì cảnh chỉ có một người. Shot 6 đưa hai người về đúng TRÁI/PHẢI.'),
    '6A': dict(dinh='R8, R1',
        dau='Anime film frame, top-down aerial view high above the turquoise sea: two white limestone rocky outcrops facing each other '
            'across a gap of water, a tiny navy-coated figure on the LEFT outcrop and a tiny brown-coated figure on the RIGHT outcrop, '
            'waves and foam far below. {STYLE}. {NOTEXT}.',
        cuoi='Anime film frame, side view of the cliffs: {G} standing on the LEFT outcrop and {E} on the RIGHT outcrop, facing each other '
             'across the gap above the sea, both raising their hands, wide sky above. {STYLE}. {NOTEXT}.',
        vid='The camera descends from directly overhead and tilts forward into a side view, revealing Gauss on the left outcrop and Euler '
            'on the right outcrop, facing each other across the gap. Gauss raises both hands and translucent blue-silver geometric '
            'structures (spheres, polyhedra, intersecting planes) begin to assemble in the air on his side. Strong sea wind.',
        meo='Đổi khu (B → C): tạo mới từ R8 + R1, không nối từ 5C. Lớp P3 (miền hình học) phủ từ 32,6 s.'),
    '6B': dict(dinh='khung cuối 6A (KHUNG ĐẦU)', dau=None,
        vid='Continuing from the previous frame: Euler opens his arms and a gigantic golden spiral unfurls behind him, its coils rotating '
            'in different directions in layered depth. The two domains expand and overlap above the sea: blue-silver spheres travel along '
            'gold-violet orbits. The camera orbits slowly around the battlefield; a few crystal blocks fly past very close to the lens. '
            'The sea below mirrors both colours. Strong wind, sea spray.',
        meo='Cú dài 4,6 s: tạo 8–10 s. Giữ Gauss bên TRÁI, Euler bên PHẢI dù camera bay vòng (bay ít hơn 90°).'),
    '7A': dict(dinh='R2, R8',
        dau='Anime film frame, medium low-angle shot of {G} standing on the left cliff outcrop, sky and sea behind him, faint blue-silver '
            'light gathering around his hands. {STYLE}. {NOTEXT}.',
        vid='Gauss draws energy inward, arms angled down and out, eyes glowing intense pale blue; behind him an enormous geodesic sphere '
            'of blue-silver light lines assembles. His coat and hair are blown back by the rising energy.',
        meo='Lớp P3 (quả cầu trắc địa) có thể phủ thêm từ 38,2 s.'),
    '7B': dict(dinh='R3, R8',
        dau='Anime film frame, medium shot of {E} standing on the right cliff outcrop, sky and sea behind him, a warm golden glow rising '
            'behind his back. {STYLE}. {NOTEXT}.',
        vid='Euler raises one index finger toward the sky and smiles calmly. Behind him a vast warm golden and violet glow brightens in '
            'the sky, pulsing gently. His hair ribbon and coat flutter. The glow contains no text, letters or symbols.',
        meo='Vòng vàng, năm ký hiệu e, i, π, 1, 0 và đẳng thức e^(iπ) + 1 = 0 do lớp P5 phủ (39,6 s). Đừng để AI vẽ chữ: sẽ ra ký hiệu sai.'),
    '7C': dict(dinh='R5, R1, R8',
        dau='Anime film frame, extreme wide shot of the two cliff outcrops above the sea: {G} small on the LEFT, {E} small on the RIGHT, '
            'a giant blue-silver crystal hand forming beside Gauss and a giant golden spiral forming beside Euler, huge sky. {STYLE}. {NOTEXT}.',
        vid='Gauss sends the giant crystal hand forward one last time from the left; Euler sends an infinite golden spiral from the right. '
            'Both powers rush toward the centre above the sea. The camera swings to a frontal view as they collide at the centre: a single '
            'white point of light, then a huge blue-and-gold explosion of light spreading across the sky. The camera shakes with the '
            'shockwave, then settles. No injury. Normal speed.',
        meo='Quay chậm 42,3–43,0 s ở hậu kỳ. Lớp P6 (va chạm) phủ từ 42,9 s.'),
    '8A': dict(dinh='R6 (bản hoàng hôn), R1',
        dau='Anime film frame, golden-hour wide shot of the apple garden at sunset: {G} on the LEFT and {E} on the RIGHT standing face to '
            'face, unharmed, costumes intact and identical to the reference, the apple tree between them, warm orange sunlight over the '
            'sea, a few fading sparkles of light in the air. {STYLE}. {NOTEXT}.',
        vid='The last sparkles of light fade away. The camera slowly pushes in. Euler smiles softly; Gauss looks at him and gives a small, '
            'respectful nod. Gentle breeze, leaves swaying, warm sunset light.',
        meo='Ánh hoàng hôn là chủ ý (trận đấu kéo dài tới chiều). Kiểm tra trang phục giống hệt R1.'),
    '8B': dict(dinh='khung cuối 8A (KHUNG ĐẦU)', dau=None,
        vid='Continuing from the previous frame: a single red apple hangs on its branch between them, catching the sunset light. The '
            'camera slowly pulls back to a wide, beautiful final composition: two small figures, the apple tree, the sea glowing orange '
            'under the setting sun. Hold the final frame. Nothing else moves except leaves and waves.',
        meo='Khung kết: không thêm chữ.'),
}


def clip_text(c):
    p = P[c['id']]
    d = c['t1'] - c['t0']
    gen = '5 s' if d <= 4.0 else '8 s hoặc 10 s'
    lines = [f'=== {c["id"]} · Shot {c["shot"]} {c["ten"]} · {c["t0"]:.1f}–{c["t1"]:.1f} s (dùng {d:.1f} s) ===',
             f'Máy quay: {c["may"]}', f'Bắt đầu: {"NỐI — khung đầu = khung cuối cú trước" if c["vao"] == "NOI" else "CẮT/MỞ — tạo ảnh khung đầu mới"}',
             f'Đính kèm ảnh tham chiếu: {p["dinh"]}', f'Độ dài nên tạo: {gen} · tỉ lệ 16:9 · tắt tiếng của công cụ AI', '']
    if p.get('dau'):
        lines += ['[ẢNH KHUNG ĐẦU — dán vào công cụ tạo ảnh]', fill(p['dau']), '']
    if p.get('cuoi'):
        lines += ['[ẢNH KHUNG CUỐI — tùy chọn, cho chế độ Start + End frame]', fill(p['cuoi']), '']
    lines += ['[PROMPT VIDEO — dán vào công cụ tạo video, kèm ảnh khung đầu]', fill(p['vid'] + ' {STYLE}. {NOTEXT}.'), '',
              '[NEGATIVE PROMPT]', K['NEG'], '', f'Mẹo: {p["meo"]}', '']
    return '\n'.join(lines)


def ref_text(r):
    return '\n'.join([f'=== {r["id"]} · {r["ten"]} · tỉ lệ {r["ti_le"]} ===', fill(r['p']), '', '[NEGATIVE PROMPT]', K['NEG'], '',
                      f'Ghi chú: {r["ghi"]}', ''])


def md_refs():
    out = []
    for r in REF:
        out.append(f'**{r["id"]} · {r["ten"]}** (tỉ lệ {r["ti_le"]})\n\n```text\n{fill(r["p"])}\n```\n\n{r["ghi"]}\n')
    return '\n'.join(out)


def md_table(clips):
    rows = ['| Cú | Giây | Dài | Bắt đầu | Máy quay | Lớp toán phủ |', '|---|---|---|---|---|---|']
    for c in clips:
        ov = [f'{o["lop"]} {o["t0"]:.1f}–{o["t1"]:.1f}' for o in TL['lop_toan'] if o['t0'] < c['t1'] and o['t1'] > c['t0']]
        sl = [f'quay chậm {q["t0"]:.1f}–{q["t1"]:.1f}' for q in TL['quay_cham'] if q['t0'] < c['t1'] and q['t1'] > c['t0']]
        vao = {'NOI': 'NỐI', 'CAT': 'CẮT', 'MOI': 'MỞ'}[c['vao']]
        rows.append(f'| {c["id"]} | {c["t0"]:.1f}–{c["t1"]:.1f} | {c["t1"] - c["t0"]:.1f} s | {vao} | {c["may"]} | '
                    f'{", ".join(ov + sl) or "—"} |')
    return '\n'.join(rows)


def md_section(clips):
    out = []
    for s in TL['shots']:
        out.append(f'### Shot {s["id"]} · {s["ten"]} — {s["ten_vi"]} ({s["t0"]:.1f}–{s["t1"]:.1f} s, khu {s["khu"]})\n')
        for c in [k for k in clips if k['shot'] == s['id']]:
            p = P[c['id']]
            d = c['t1'] - c['t0']
            vao = {'NOI': '**NỐI**: khung đầu = khung cuối cú trước', 'CAT': '**CẮT**: tạo khung đầu mới', 'MOI': '**MỞ**: tạo khung đầu mới'}[c['vao']]
            out.append(f'**{c["id"]}** · {c["t0"]:.1f}–{c["t1"]:.1f} s ({d:.1f} s) · {c["may"]} · {vao} · đính kèm: {p["dinh"]}\n')
            if p.get('dau'):
                out.append(f'- Ảnh khung đầu:\n  ```text\n  {fill(p["dau"])}\n  ```')
            if p.get('cuoi'):
                out.append(f'- Ảnh khung cuối (tùy chọn):\n  ```text\n  {fill(p["cuoi"])}\n  ```')
            out.append(f'- Prompt video:\n  ```text\n  {fill(p["vid"] + " {STYLE}. {NOTEXT}.")}\n  ```')
            out.append(f'- Mẹo: {p["meo"]}\n')
    return '\n'.join(out)


if __name__ == '__main__':
    clips = [dict(c, shot=s['id'], ten=s['ten_vi']) for s in TL['shots'] for c in s['clips']]
    assert set(P) == {c['id'] for c in clips}, 'thiếu prompt cho cú máy'
    pd = os.path.join(ROOT, 'prompt'); os.makedirs(pd, exist_ok=True)
    head = ('GAUSS VS EULER · bộ prompt (sinh từ nguon/prompts.py — sửa ở đó rồi chạy lại)\n'
            'Mỗi khối === … === là một lượt tạo. Ảnh tham chiếu R1–R8 tạo TRƯỚC, rồi đính kèm theo dòng "Đính kèm".\n\n')
    with open(os.path.join(pd, '00-tham-chieu.txt'), 'w', encoding='utf-8') as f:
        f.write(head + '\n'.join(ref_text(r) for r in REF))
    for c in clips:
        with open(os.path.join(pd, f'{c["id"]}.txt'), 'w', encoding='utf-8') as f:
            f.write(head + clip_text(c))
    with open(os.path.join(pd, 'tat-ca.txt'), 'w', encoding='utf-8') as f:
        f.write(head + '##### BƯỚC 1 · ẢNH THAM CHIẾU #####\n\n' + '\n'.join(ref_text(r) for r in REF) +
                '\n##### BƯỚC 2 · 21 CÚ MÁY #####\n\n' + '\n'.join(clip_text(c) for c in clips))
    os.makedirs(os.path.join(HERE, 'tam'), exist_ok=True)
    json.dump({'K': K, 'REF': [dict(r, p=fill(r['p'])) for r in REF],
               'CLIPS': [dict(c, **{k: (fill(v + (' {STYLE}. {NOTEXT}.' if k == 'vid' else '')) if k in ('dau', 'cuoi', 'vid') and v else v)
                                    for k, v in P[c['id']].items()}) for c in clips]},
              open(os.path.join(HERE, 'tam', 'prompts.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    kb = os.path.join(ROOT, 'KICH-BAN.md')
    if os.path.exists(kb):
        s = open(kb, encoding='utf-8').read()
        for key, body in (('THAM-CHIEU', md_refs()), ('BANG', md_table(clips)), ('PROMPT', md_section(clips))):
            a, b = f'<!-- {key}:BAT-DAU -->', f'<!-- {key}:KET-THUC -->'
            if a in s and b in s:
                s = s[:s.index(a) + len(a)] + '\n\n' + body + '\n\n' + s[s.index(b):]
        open(kb, 'w', encoding='utf-8').write(s)
    print(f'xong: {len(REF)} ảnh tham chiếu, {len(clips)} cú máy → {pd}')
