# Lời dẫn + mốc thời gian cho VIDEO 9:16 "Bắc cầu qua sông" (Câu 6 · Skill Toán Thực Tế – Hàm số và Vecto).
# Ước lượng theo nhịp đọc Vbee ~4 âm tiết/giây.
#   python3 kichban.py
# Sinh ra:
#   timeline-video.js            mốc từng cảnh, từng câu cho trang dựng hình (video.html)
#   ../loi-dan-video-tts.txt     lời dẫn dán thẳng vào Vbee (chữ cái Latin đã viết lại theo cách đọc)
#   ../moc-thoi-gian-video.txt   mốc đặt từng đoạn lời, từng câu
#   ../cay-cau-video.srt         phụ đề (số viết bằng chữ số)
import json, math, os, re

RATE = 4.0       # âm tiết/giây (Vbee ~3,9–4,1)
GAP = 0.4        # nghỉ giữa hai cảnh
LEAD = 0.15      # hình của cảnh mới vào trước lời 0,15 s
FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
UP = os.path.join(HERE, '..')

# Mỗi cụm: (mốc, lời đọc, phụ đề hiển thị[, nghỉ thêm sau cụm (s)])
VIDEO = dict(start=0.6, extra={'sach': 0.5, 'de': 0.3, 'song': 0.2, 'b1': 0.6, 'casio': 0.3, 'kq': 0.2, 'web': 0.3},
  hold={'hook': 6.4, 'chon': 5.2}, out_lead=0.5, out_hold=3.0, scenes=[
  # mở đầu: flycam bay sát mặt sông lúc bình minh → nhìn từ trên xuống, hai bờ sáng lên thành đồ thị
  ('hook', 'TOÁN THỰC TẾ', 'Bắc cầu qua sông', [
    ('a', 'Con sông này chính là đồ thị của một hàm số bậc ba!', 'Con sông này chính là đồ thị của một hàm số bậc ba!', 0.5),
    ('b', 'Bắc cầu chỗ nào thì ngắn nhất?', 'Bắc cầu chỗ nào thì ngắn nhất?'),
  ]),
  # giới thiệu sách: cuốn sách 3D xoay vào khung, các ý trên bìa
  ('sach', 'GIỚI THIỆU SÁCH', 'Skill Toán Thực Tế', [
    ('ten', 'Bài toán hôm nay lấy từ cuốn Skill Toán Thực Tế, Hàm số và Vecto,', 'Bài toán lấy từ cuốn “Skill Toán Thực Tế – Hàm số và Vecto”,'),
    ('tg', 'của tác giả Lê Văn Chiến, tức Anh Shiper Toán, Nhà xuất bản Dân Trí.', 'tác giả Lê Văn Chiến (Anh Shiper Toán), NXB Dân Trí.'),
    ('ky', 'Sách rèn kỹ năng giải toán thực tế, có lời giải chi tiết.', 'Rèn kỹ năng giải toán thực tế · lời giải chi tiết.'),
    ('cau', 'Mình chọn câu sáu: bắc cầu qua sông.', 'Hôm nay: Câu 6 — bắc cầu qua sông.'),
  ]),
  # đề bài: ảnh trang sách, tô sáng từng ý → phóng to hình vẽ → vẽ lại đúng tỉ lệ → thành con sông 3D
  ('de', 'ĐỀ BÀI', 'Câu 6', [
    ('v', 'Hai mảnh vườn S một, S hai nằm cạnh một con sông, mỗi đơn vị mười mét.', 'Hai mảnh vườn S₁, S₂ cạnh một con sông (đơn vị 10 m).'),
    ('bo', 'Hai bờ là đồ thị y bằng f x và y bằng f x cộng hai, f bậc ba.', 'Hai bờ sông: y = f(x) và y = f(x) + 2, f là hàm bậc ba.'),
    ('B', 'B a mười là cực đại của bờ trên, AB song song Ox.', 'B(a; 10) là cực đại của y = f(x) + 2, AB ∥ Ox.'),
    ('hoi', 'Tính độ dài ngắn nhất của cây cầu nối hai vườn.', 'Tính độ dài ngắn nhất của cây cầu nối hai vườn.'),
    ('ve', 'Vẽ lại đúng tỉ lệ, đồ thị hóa thành một con sông thật!', 'Vẽ lại đúng tỉ lệ: đồ thị hóa thành một con sông thật!', 1.5),
  ]),
  # câu chuyện: anh Shiper chạy xe xuống bờ sông; cầu thẳng hướng bắc–nam luôn 20 m, cầu chéo ngắn hơn nhiều
  ('song', 'THỰC TẾ', 'Hai vườn, một con sông', [
    ('vuon', 'Bờ bắc: vườn rau S một. Bờ nam: vườn cây S hai.', 'Bờ bắc: vườn rau S₁ · bờ nam: vườn cây ăn trái S₂.'),
    ('ship', 'Anh Shiper cần bắc một cây cầu gỗ qua sông.', 'Anh Shiper cần bắc một cây cầu gỗ qua sông.', 0.5),
    ('doc', 'Bắc thẳng hướng bắc nam thì chỗ nào cũng dài đúng hai mươi mét.', 'Bắc thẳng hướng bắc – nam: chỗ nào cũng dài đúng 20 m.', 0.4),
    ('xien', 'Nhưng sông chảy xiên: bắc chéo ngắn hơn nhiều. Ngắn nhất là bao nhiêu?', 'Sông chảy xiên: bắc chéo ngắn hơn nhiều. Ngắn nhất là bao nhiêu?'),
  ]),
  ('chon', 'BẠN CHỌN?', 'Cầu ngắn nhất dài bao nhiêu?', [
    ('abc', 'Hai mươi mét, ba phẩy hai chín, ba phẩy ba hai, hay ba phẩy bốn mốt mét?', 'A. 20 m · B. 3,29 m · C. 3,32 m · D. 3,41 m?'),
    ('cmt', 'Bình luận đáp án của bạn rồi xem lời giải!', 'Bình luận đáp án của bạn rồi xem lời giải!'),
  ]),
  # lời giải: 4 bước + Casio
  ('b1', 'BƯỚC 1', 'Tìm hàm số f(x)', [
    ('kep', 'Bước một: bờ dưới tiếp xúc Ox tại O, cắt Ox tại x bằng ba,', 'Bước 1: bờ dưới tiếp xúc Ox tại O, cắt Ox tại x = 3'),
    ('dang', 'nên f x bằng k nhân x bình, nhân x trừ ba.', '→ f(x) = k·x²(x − 3).'),
    ('dh', 'Đạo hàm bằng không tại x bằng không và hai; B bên phải O nên a bằng hai.', 'f′(x) = 3kx(x − 2) = 0 ⇔ x = 0, x = 2 → a = 2.'),
    ('k', 'g của hai bằng mười, nên k bằng trừ hai.', 'g(2) = −4k + 2 = 10 → k = −2.'),
    ('f', 'Vậy f x bằng trừ hai x mũ ba cộng sáu x bình.', 'f(x) = −2x³ + 6x².'),
  ]),
  ('b2', 'BƯỚC 2', 'Tâm đối xứng K', [
    ('uon', 'Bước hai: đạo hàm cấp hai bằng không tại x bằng một, cho hai điểm uốn I và J.', 'Bước 2: f″(x) = 0 ⇔ x = 1 → điểm uốn I(1; 4), J(1; 6).'),
    ('K', 'Trung điểm K một năm là tâm đối xứng của cả con sông:', 'Trung điểm K(1; 5) là tâm đối xứng của cả con sông:'),
    ('xoay', 'xoay một trăm tám mươi độ quanh K, hai bờ đổi chỗ cho nhau, trùng khít!', 'xoay 180° quanh K: hai bờ đổi chỗ cho nhau, trùng khít!', 0.6),
  ]),
  ('b3', 'BƯỚC 3', 'Cầu ngắn nhất đi qua K', [
    ('vg', 'Bước ba: cầu ngắn nhất phải vuông góc với cả hai bờ,', 'Bước 3: cầu ngắn nhất vuông góc với cả hai bờ,'),
    ('ss', 'nên tiếp tuyến tại P và Q song song: f phẩy p bằng f phẩy q.', '→ tiếp tuyến tại P, Q song song: f′(p) = f′(q)'),
    ('pt', 'Suy ra p trừ q, nhân p cộng q trừ hai, bằng không.', '⇔ (p − q)(p + q − 2) = 0.'),
    ('pq', 'p bằng q là cầu thẳng đứng, hai mươi mét.', 'p = q: cầu thẳng đứng, 20 m.'),
    ('K', 'Còn p cộng q bằng hai: trung điểm cây cầu chính là K!', 'p + q = 2: trung điểm cây cầu chính là K!'),
  ]),
  ('b4', 'BƯỚC 4', 'Tìm giá trị nhỏ nhất', [
    ('2kp', 'Bước bốn: PQ bằng hai lần KP. Gọi P có hoành độ một cộng t,', 'Bước 4: PQ = 2·KP. Gọi P(1 + t; 4 + 6t − 2t³),'),
    ('h', 'thì KP bình bằng t bình cộng bình phương của hai t mũ ba trừ sáu t cộng một.', 'thì KP² = t² + (2t³ − 6t + 1)².'),
    ('keo', 'Dời chân cầu dọc bờ: độ dài giảm dần, chạm đáy, rồi tăng lại.', 'Dời chân cầu P: độ dài giảm dần, chạm đáy, rồi tăng lại.', 0.6),
  ]),
  ('casio', 'BẤM MÁY', 'Casio chế độ Bảng', [
    ('menu', 'Bấm máy: MENU tám, nhập hai mươi nhân căn KP bình, ra mét.', 'MENU 8 (Bảng): f(X) = 20√(X² + (2X³ − 6X + 1)²)'),
    ('rng', 'Cho X từ không phẩy một đến không phẩy hai lăm, bước không phẩy không không năm.', 'Bắt đầu 0,1 · Kết thúc 0,25 · Bước 0,005'),
    ('min', 'Nhỏ nhất tại không phẩy một sáu lăm: xấp xỉ ba phẩy ba hai mét.', 'Nhỏ nhất tại X = 0,165: ≈ 3,32 m.'),
  ]),
  ('kq', 'KẾT QUẢ', 'Cây cầu ngắn nhất', [
    ('L', 'Cây cầu ngắn nhất dài xấp xỉ ba phẩy ba hai mét,', 'Cây cầu ngắn nhất ≈ 3,32 m,'),
    ('vg', 'vuông góc với cả hai bờ, trung điểm đúng tại K.', 'vuông góc với cả hai bờ, trung điểm đúng tại K.'),
    ('C', 'Đáp án C!', 'Đáp án C!', 3.4),
  ]),
  ('bay', 'CẢNH GIÁC', 'Ba cái bẫy', [
    ('b0', 'Cảnh giác ba cái bẫy.', 'Cảnh giác 3 cái bẫy.'),
    ('b20', 'Hai mươi mét: cầu thẳng đứng, xiên so với dòng sông!', '20 m: cầu thẳng đứng — xiên so với dòng sông!', 0.3),
    ('b329', 'Ba phẩy hai chín: coi hai bờ là hai tiếp tuyến song song, bờ thật cong ra xa!', '3,29 m: coi bờ là 2 tiếp tuyến song song — bờ thật cong ra xa!', 0.3),
    ('b341', 'Ba phẩy bốn mốt: chân cầu ngay tại điểm uốn, chưa ngắn nhất!', '3,41 m: chân cầu ngay tại điểm uốn I — chưa phải ngắn nhất!'),
  ]),
  # giới thiệu trang web: màn hình thật của trang mô phỏng (ảnh chụp bằng chup-web.js) trong khung điện thoại
  ('web', 'GIỚI THIỆU WEB', 'Mô phỏng 3D tương tác', [
    ('mo', 'Muốn tự tay bắc cầu? Mở trang mô phỏng ba đê trên điện thoại.', 'Muốn tự tay bắc cầu? Mở trang mô phỏng 3D trên điện thoại.'),
    ('keo', 'Kéo chân cầu P: độ dài cầu đổi theo từng chút.', 'Kéo chân cầu P: độ dài cầu đổi theo từng chút.'),
    ('xoay', 'Bấm xoay một trăm tám mươi độ: thấy ngay tâm K.', 'Bấm “Xoay 180°”: thấy ngay tâm đối xứng K.'),
    ('xay', 'Bấm xây cầu: anh Shiper chạy xe qua sông.', 'Bấm “Xây cầu”: anh Shiper chạy xe qua sông.', 0.4),
    ('buoc', 'Có cả lời giải từng bước, Casio và các bẫy.', 'Lời giải từng bước · Casio · Bẫy hay gặp.'),
  ]),
], outro=[
  ('url', 'Gõ địa chỉ trên màn hình để mở trang mô phỏng.', 'Gõ địa chỉ trên màn hình để mở trang mô phỏng.'),
  ('cmt', 'Bạn chọn đúng chưa? Bình luận nhé!', 'Bạn chọn đúng chưa? Bình luận nhé!'),
])

# Lời dán vào máy đọc (Vbee): viết lại chữ cái Latin và từ mượn theo cách đọc của thầy cô (mốc thời gian vẫn tính từ lời gốc)
SAY = [(r'\bSkill\b', 'xờ kiu'), (r'\bVecto\b', 'véc tơ'), (r'\bShiper\b', 'síp pơ'), (r'\bCasio\b', 'ca si ô'), (r'\bMENU\b', 'mê nu'),
       (r'\bOxy\b', 'ô xi'), (r'\bOx\b', 'ô ích'), (r'\bOy\b', 'ô y'), (r'\bAB\b', 'a bê'), (r'\bPQ\b', 'pê quy'), (r'\bKP\b', 'ca pê'),
       (r'\bS một\b', 'ét một'), (r'\bS hai\b', 'ét hai'), (r'\bB a mười\b', 'điểm bê, tọa độ a, mười,'), (r'\bK một năm\b', 'ca, tọa độ một, năm,'),
       (r'\bf phẩy\b', 'ép phẩy'), (r'\bf x\b', 'ép ích'), (r'\bf là\b', 'ép là'), (r'\bg của\b', 'gờ của'),
       (r'\bB\b', 'bê'), (r'\bC\b', 'xê'), (r'\bK\b', 'ca'), (r'\bP\b', 'pê'), (r'\bQ\b', 'quy'), (r'\bI\b', 'i'), (r'\bJ\b', 'gi'),
       (r'\bO\b', 'ô'), (r'\bX\b', 'ích'), (r'\bx\b', 'ích'), (r'\bf\b', 'ép'), (r'\bk\b', 'ca'), (r'\bp\b', 'pê'), (r'\bq\b', 'quy'), (r'\bt\b', 'tê'), (r'\ba\b', 'a')]
def for_tts(s):
    for a, b in SAY: s = re.sub(a, b, s)
    return re.sub(r'(^|[.!?]\s+)([a-zà-ỹ])', lambda m: m.group(1) + m.group(2).upper(), s)

WORD = r'[\wÀ-ỹ]+'
MULTI = {'casio': 3, 'skill': 2, 'vecto': 2, 'shiper': 2, 'menu': 2}
LETTERS = {'Oxy': 2, 'Ox': 2, 'Oy': 2, 'AB': 2, 'PQ': 2, 'KP': 2}
def syl(s):
    n = 0
    for w in re.findall(WORD, s):
        if w in LETTERS: n += LETTERS[w]
        elif w.lower() in MULTI: n += MULTI[w.lower()]
        elif re.fullmatch(r'[A-Z]{2,}', w): n += len(w)
        else: n += 1
    return n

def layout(chunks, n0):
    """Mỗi cụm là một dòng phụ đề; mốc {tên} rơi vào đầu cụm. Cụm có phần tử thứ 4 = nghỉ thêm sau cụm."""
    cues, subs, t = {}, [], n0
    for ch in chunks:
        cue, spoken, shown = ch[:3]; pause = ch[3] if len(ch) > 3 else 0
        d = (syl(spoken) + 0.6 * len(re.findall(r'[.?!]', spoken)) * 0.5 + 0.25 * len(re.findall(r'[,:;]', spoken)) * 0.5) / RATE
        cues[cue] = round(t, 3)
        subs.append([round(t, 3), round(t + d, 3), shown])
        t += d + pause
    return ' '.join(c[1] for c in chunks), cues, round(t, 3), subs

def build(P):
    tl = {'scenes': [], 'lines': []}; paras = []; n1 = None
    for idx, (sid, kicker, title, chunks) in enumerate(P['scenes']):
        n0 = P['start'] if idx == 0 else n1 + GAP + P['extra'].get(sid, 0)
        t0 = 0.0 if idx == 0 else round(n0 - LEAD, 3)
        if idx:
            prev = tl['scenes'][-1]
            if prev['id'] in P['hold']:                       # giữ cảnh trước đủ lâu
                need = prev['t0'] + P['hold'][prev['id']]
                if t0 < need: n0 += need - t0; t0 = round(need, 3)
            prev['t1'] = t0
        clean, cues, n1, subs = layout(chunks, n0)
        tl['scenes'].append({'id': sid, 'kicker': kicker, 'title': title, 't0': t0, 't1': None, 'n0': round(n0, 3), 'n1': n1, 'cues': cues})
        tl['lines'] += subs
        paras.append((f'{kicker} · {title}', n0, n1, clean))
    n0 = n1 + GAP + (0.4 if P['out_lead'] else 0)
    prev = tl['scenes'][-1]
    if prev['id'] in P['hold'] and n0 < prev['t0'] + P['hold'][prev['id']]: n0 = prev['t0'] + P['hold'][prev['id']]
    OUT0 = round(n0 - P['out_lead'], 3)
    prev['t1'] = OUT0
    clean, cues, n1, subs = layout(P['outro'], n0)
    T_END = math.ceil((n1 + P['out_hold']) * FPS) / FPS
    tl['outro'] = {'t0': OUT0, 't1': round(T_END, 4), 'n0': round(n0, 3), 'n1': n1, 'cues': cues}
    tl['lines'] += subs
    paras.append(('Kết · địa chỉ trang mô phỏng 3D', n0, n1, clean))
    tl['end'] = round(T_END, 4)
    return tl, paras

fmt = lambda x: f'{int(x // 60)}:{x % 60:04.1f}'.replace('.', ',')
def srt_t(x):
    ms = int(round(x * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
def write_srt(path, items):
    with open(path, 'w', encoding='utf-8') as f:
        for i, (a, b, s) in enumerate(items, 1): f.write(f'{i}\n{srt_t(a)} --> {srt_t(b)}\n{s}\n\n')
HEAD = ('Các đoạn đọc nối liền nhau, chỉ nghỉ khoảng 0,4 giây giữa hai đoạn (chỗ có hình chuyển động dài thì nghỉ lâu hơn, đã ghi mốc).\n'
        'Cách đơn giản nhất: dán cả file lời dẫn vào Vbee thành MỘT file giọng, đặt đầu giọng đúng mốc của đoạn đầu tiên.\n'
        'Nếu giọng nhanh/chậm hơn một chút, tách và kéo từng câu trong CapCut cho khớp mốc bên dưới.\n\n')

tl, paras = build(VIDEO)
with open(os.path.join(HERE, 'timeline-video.js'), 'w', encoding='utf-8') as f:
    f.write('// Sinh tự động bởi kichban.py — đừng sửa tay.\nwindow.TL = ' + json.dumps(tl, ensure_ascii=False, indent=1) + ';\n')
with open(os.path.join(UP, 'loi-dan-video-tts.txt'), 'w', encoding='utf-8') as f:
    f.write('\n\n'.join(for_tts(p[3]) for p in paras) + '\n')
with open(os.path.join(UP, 'moc-thoi-gian-video.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 6 · BẮC CẦU QUA SÔNG (cay-cau-video.mp4) — mốc đặt lời dẫn (nhịp đọc Vbee ~4 âm tiết/giây)\n' + HEAD)
    for title, a, b, s in paras: f.write(f'[{fmt(a)} → {fmt(b)}] {title}\n{for_tts(s)}\n\n')
    f.write('Mốc từng câu:\n')
    for a, b, s in tl['lines']: f.write(f'  [{fmt(a)}] {s}\n')
    f.write(f'\nTổng thời lượng: {fmt(tl["end"])}\n')
write_srt(os.path.join(UP, 'cay-cau-video.srt'), tl['lines'])
# từng câu cho Vbee: mốc bắt đầu + chỗ trống tới câu sau (đặt từng câu đúng mốc hình nếu giọng nhanh/chậm khác nhịp)
chunks = [c for sc in VIDEO['scenes'] for c in sc[3]] + list(VIDEO['outro'])
assert len(chunks) == len(tl['lines'])
with open(os.path.join(UP, 'loi-dan-tung-cau.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 6 · BẮC CẦU QUA SÔNG — LỜI ĐỌC TỪNG CÂU cho Vbee (chữ cái đã viết lại theo cách đọc)\n'
            'Mỗi dòng: [mốc bắt đầu trong video · chỗ trống tới câu sau] lời đọc.\n'
            'Dùng khi giọng Vbee nhanh/chậm hơn nhịp video: tách giọng theo câu trong CapCut, kéo đầu mỗi câu về đúng mốc.\n\n')
    cont = False                                          # câu đang nói dở (cụm trước không kết thúc bằng . ! ?) → giữ chữ thường
    for i, (c, (a, b, shown)) in enumerate(zip(chunks, tl['lines'])):
        nxt = tl['lines'][i + 1][0] if i + 1 < len(tl['lines']) else tl['end'] - .4
        say = for_tts(c[1]); say = say[0].lower() + say[1:] if cont else say
        f.write(f'[{fmt(a)} · {nxt - a:.1f} s] '.replace('.', ',') + say + '\n')
        cont = not re.search(r'[.!?]\s*$', c[1])

print(f'== video: tổng {fmt(tl["end"])} ({tl["end"]:.4f} s, {round(tl["end"] * FPS)} khung) | âm tiết', sum(syl(p[3]) for p in paras))
for sc in tl['scenes']:
    print(f"  {sc['id']:6s} {fmt(sc['t0'])} → {fmt(sc['t1'])} ({sc['t1'] - sc['t0']:4.1f}s)  lời {sc['n0']:6.2f}–{sc['n1']:6.2f} ", sc['cues'])
print('  outro ', fmt(tl['outro']['t0']), '→', fmt(tl['end']), tl['outro']['cues'])
