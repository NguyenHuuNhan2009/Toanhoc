# Lời dẫn VIDEO LỜI GIẢI Câu 6 + mốc thời gian (ước lượng theo nhịp đọc Vbee ~4 âm tiết/giây).
#   python3 kichban-loi-giai.py
# Sinh ra:
#   timeline-loi-giai.js            mốc từng cảnh, từng câu cho trang dựng hình (loi-giai.html)
#   ../loi-dan-loi-giai-tts.txt     toàn bộ lời dẫn phần lời giải, một file, không mốc → dán thẳng vào Vbee
#   ../moc-thoi-gian-loi-giai.txt   mốc đặt từng đoạn lời
#   ../cau6-loi-giai.srt            phụ đề (số viết bằng chữ số)
#   ../TTS-VBEE.txt                 tất cả trong một file: cách dùng, phần 1 (mở đầu) + phần 2 (lời giải) để dán Vbee, mốc từng câu
#   và bản ghép cả video (mở đầu 0:00 → lời giải): ../loi-dan-video-day-du-tts.txt,
#   ../moc-thoi-gian-video-day-du.txt, ../cau6-video-day-du.srt
import json, math, os, re

RATE = 4.0       # âm tiết/giây (Vbee ~3,9–4,1)
GAP = 0.4        # nghỉ giữa hai cảnh: lời dẫn nối liền
LEAD = 0.15      # hình của cảnh mới vào trước lời 0,15 s
START = 1.5      # câu đầu tiên bắt đầu ở 1,5 s (thẻ "Lời giải" mở từ nền đen)
EXTRA = {'casio': 0.6, 'web': 0.3, 'outro': 0.4}   # nghỉ thêm: sau "Đáp án B!", trước đoạn web, trước thẻ QR
OUT_LEAD = 0.5   # thẻ QR hiện trước lời 0,5 s
OUT_HOLD = 3.0   # giữ mã QR thêm sau câu cuối để kịp chụp màn hình
FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
UP = os.path.join(HERE, '..')

# (mã cảnh, dòng nhỏ, tiêu đề, [(mốc, lời đọc, phụ đề hiển thị), ...])
SCENES = [
  ('cat', 'BƯỚC 1', 'Cắt dọc qua trục', [
    ('s', 'Bước một: cắt dọc qua trục.', 'Bước 1: cắt dọc qua trục.'),
    ('sec', 'Cốc thành parabol, nón thành tam giác cân.', 'Cốc thành parabol, nón thành tam giác cân.'),
    ('axes', 'Đặt gốc O ở tâm miệng cốc.', 'Đặt gốc O ở tâm miệng cốc.'),
    ('eq', 'Parabol có đỉnh cao mười, cắt mặt bàn tại cộng trừ bốn,', 'Parabol có đỉnh cao 10, cắt mặt bàn tại x = ±4,'),
    ('eq2', 'nên y bằng mười trừ năm phần tám x bình.', 'nên y = 10 − 5x²/8.'),
  ]),
  ('khit', 'BƯỚC 2', 'Vừa khít là gì?', [
    ('q', 'Vừa khít nghĩa là gì?', 'Vừa khít nghĩa là gì?'),
    ('bad', 'Nếu cạnh nón cắt parabol, đỉnh cốc chọc thủng nón.', 'Nếu cạnh nón cắt parabol, đỉnh cốc chọc thủng nón.'),
    ('tan', 'Vậy cạnh nón phải tiếp xúc parabol tại một điểm M, hoành độ a.', 'Vậy cạnh nón phải tiếp xúc parabol tại điểm M, hoành độ a.'),
    ('k', 'Hệ số góc tiếp tuyến là đạo hàm tại a: trừ năm a phần tư.', 'Hệ số góc tiếp tuyến: y′(a) = −5a/4.'),
  ]),
  ('hr', 'BƯỚC 3', 'Chiều cao H, bán kính r', [
    ('line', 'Viết phương trình tiếp tuyến tại M.', 'Viết phương trình tiếp tuyến tại M.'),
    ('H', 'Cho x bằng không: chiều cao H bằng mười cộng năm phần tám a bình.', 'Cho x = 0: H = 10 + 5a²/8.'),
    ('r', 'Cho y bằng không: bán kính đáy r bằng tổng a bình cộng mười sáu, chia hai a.', 'Cho y = 0: r = (a² + 16)/(2a).'),
  ]),
  ('the_tich', 'BƯỚC 4', 'Thể tích theo a', [
    ('v', 'Thể tích nón: một phần ba pi r bình H,', 'Thể tích nón: V = ⅓πr²H'),
    ('va', 'gọn lại là năm pi nhân lập phương của a bình cộng mười sáu, chia chín mươi sáu a bình.', '= 5π(a² + 16)³/(96a²).'),
    ('sw', 'a nhỏ thì nón bè, a lớn thì nón cao: V giảm rồi lại tăng.', 'a nhỏ: nón bè. a lớn: nón cao. V giảm rồi lại tăng.'),
  ]),
  ('dao_ham', 'BƯỚC 5', 'Đạo hàm tìm đáy', [
    ('u', 'Đặt u bằng a bình, xét f bằng lập phương của u cộng mười sáu, chia u.', 'Đặt u = a², xét f(u) = (u + 16)³/u.'),
    ('d', 'Đạo hàm bằng bình phương của u cộng mười sáu, nhân hai u trừ mười sáu, chia u bình.', 'f′(u) = (u + 16)²(2u − 16)/u².'),
    ('z', 'Bằng không khi u bằng tám, tức a bằng hai căn hai.', 'f′(u) = 0 ⇔ u = 8 ⇔ a = 2√2.'),
    ('bbt', 'Bảng biến thiên: giảm rồi tăng, đây chính là đáy.', 'Bảng biến thiên: giảm rồi tăng → đây là đáy.'),
  ]),
  ('ket_qua', 'KẾT QUẢ', 'Nón nhỏ nhất', [
    ('H', 'Khi đó nón cao mười lăm,', 'Khi đó H = 15 cm,'),
    ('r', 'bán kính đáy ba căn hai,', 'r = 3√2 cm,'),
    ('V', 'thể tích bằng chín mươi pi,', 'V = 90π'),
    ('num', 'xấp xỉ hai trăm tám mươi hai phẩy bảy bốn.', '≈ 282,74 cm³.'),
    ('ans', 'Làm tròn: hai trăm tám mươi ba xăng ti mét khối.', 'Làm tròn: 283 cm³.'),
    ('B', 'Đáp án B!', 'Đáp án B!'),
  ]),
  ('casio', 'KIỂM TRA', 'Bấm Casio', [
    ('tbl', 'Kiểm tra bằng Casio: MENU tám, nhập hàm V.', 'Casio: MENU 8 (Bảng), nhập hàm V.'),
    ('rng', 'Cho X từ một đến bốn, bước không phẩy hai lăm.', 'Bắt đầu 1, kết thúc 4, bước 0,25.'),
    ('min', 'Nhỏ nhất tại hai phẩy bảy lăm, cỡ hai trăm tám mươi ba.', 'Nhỏ nhất tại X = 2,75: ≈ 283.'),
    ('x3', 'Còn X bằng ba cho hai trăm tám mươi tư: chính là bẫy!', 'X = 3 cho 284: chính là bẫy!'),
  ]),
  ('bay', 'CẢNH GIÁC', 'Đừng mắc bẫy', [
    ('b0', 'Thêm hai bẫy nữa.', 'Thêm hai bẫy nữa.'),
    ('b1', 'Nón cao bằng cốc cho hai trăm sáu mươi hai, nhưng bị thủng.', 'Nón cao bằng cốc: 262 — nhưng bị thủng.'),
    ('b3', 'Cho đáy nón bằng miệng cốc thì ra ba trăm ba mươi lăm, quá to.', 'Đáy nón = miệng cốc: 335 — quá to.'),
  ]),
  ('bi_mat', 'BẤT NGỜ', 'Đúng với mọi cốc parabol', [
    ('wow', 'Điều bất ngờ:', 'Điều bất ngờ:'),
    ('half', 'nón luôn chạm cốc ở đúng nửa chiều cao,', 'nón luôn chạm cốc ở đúng nửa chiều cao,'),
    ('h15', 'cao gấp rưỡi cốc,', 'cao gấp rưỡi cốc,'),
    ('ty', 'và thể tích bằng chín phần tám thể tích cốc, với mọi cốc parabol!', 'và V = 9/8 thể tích cốc — với mọi cốc parabol!'),
  ]),
  # giới thiệu trang web: quay màn hình thật của trang mô phỏng (ảnh chụp bằng chup-web.js) trong khung điện thoại
  ('web', 'GIỚI THIỆU WEB', 'Mô phỏng 3D tương tác', [
    ('mo', 'Chưa tin? Mở trang web mô phỏng ba đê, tự tay kiểm chứng.', 'Chưa tin? Mở trang web mô phỏng 3D, tự tay kiểm chứng.'),
    ('keo', 'Kéo điểm tiếp xúc: nón bè ra, cao lên, thể tích chạy theo từng chút.', 'Kéo điểm tiếp xúc: nón bè ra, cao lên, thể tích chạy theo.'),
    ('dt', 'Chạm vào đồ thị V theo a để nhảy tới đáy: chín mươi pi.', 'Chạm đồ thị V(a) để nhảy tới đáy: 90π.'),
    ('thung', 'Thử úp nón cao mười xăng ti mét: thủng ngay!', 'Thử nón cao 10 cm: thủng ngay!'),
    ('coc', 'Đổi sang chiếc cốc khác, tỉ số vẫn là chín phần tám.', 'Đổi sang cốc khác: tỉ số vẫn là 9/8.'),
    ('buoc', 'Có cả lời giải từng bước, cách bấm Casio và các bẫy hay gặp.', 'Có cả lời giải từng bước, bấm Casio và các bẫy hay gặp.'),
  ]),
]
OUTRO = [
  ('qr', 'Quét mã QR để mở ngay trang này trên điện thoại.', 'Quét mã QR: mở ngay trang này trên điện thoại.'),
  ('cmt', 'Bạn chọn đúng chưa? Bình luận nhé!', 'Bạn chọn đúng chưa? Bình luận nhé!'),
]

WORD = r'[\wÀ-ỹ]+'
MULTI = {'parabol': 3, 'casio': 3}
def syl(s):  # "QR", "MENU" đọc thành 2 âm tiết; "parabol", "Casio" 3 âm tiết
    n = 0
    for w in re.findall(WORD, s):
        if w.lower() in MULTI: n += MULTI[w.lower()]
        elif re.fullmatch(r'[A-Z]{2,}', w): n += 2
        else: n += 1
    return n
def weight(s):  # trọng số thời gian trong một đoạn: âm tiết + chút cho dấu câu
    return syl(s) + 0.6 * len(re.findall(r'[.?!]', s)) + 0.25 * len(re.findall(r'[,:]', s))

def layout(chunks, n0):
    """Mỗi cụm lời là một dòng phụ đề; mốc {tên} rơi vào đầu cụm. Trả về (lời sạch, mốc, lúc hết lời, phụ đề)."""
    clean = ' '.join(c[1] for c in chunks)
    total_w = sum(weight(c[1]) for c in chunks)
    D = syl(clean) / RATE
    cues, subs, says, acc = {}, [], [], 0.0
    for cue, spoken, shown in chunks:
        a = n0 + D * acc / total_w
        acc += weight(spoken)
        b = n0 + D * acc / total_w
        cues[cue] = round(a, 3)
        subs.append([round(a, 3), round(b, 3), shown])
        says.append([round(a, 3), round(b, 3), spoken])
    return clean, cues, round(n0 + D, 3), subs, says

tl = {'scenes': [], 'lines': []}
paras = []      # (tiêu đề, n0, n1, lời sạch)
say_blocks = [] # (tiêu đề, [[a, b, lời đọc của từng câu], ...]) → mốc từng câu trong TTS-VBEE.txt
n1 = None
for idx, (sid, kicker, title, chunks) in enumerate(SCENES):
    n0 = START if idx == 0 else n1 + GAP + EXTRA.get(sid, 0)
    t0 = 0.0 if idx == 0 else round(n0 - LEAD, 3)
    if idx: tl['scenes'][-1]['t1'] = t0
    clean, cues, n1, subs, says = layout(chunks, n0)
    say_blocks.append((f'{kicker} · {title}', says))
    tl['scenes'].append({'id': sid, 'kicker': kicker, 'title': title, 't0': t0, 't1': None, 'n0': round(n0, 3), 'n1': n1, 'cues': cues})
    tl['lines'] += subs
    paras.append((f'{kicker} · {title}', n0, n1, clean))
n0 = n1 + GAP + EXTRA['outro']
OUT0 = round(n0 - OUT_LEAD, 3)
tl['scenes'][-1]['t1'] = OUT0
clean, cues, n1, subs, says = layout(OUTRO, n0)
say_blocks.append(('KẾT · Mã QR mô phỏng 3D', says))
T_END = math.ceil((n1 + OUT_HOLD) * FPS) / FPS
tl['outro'] = {'t0': OUT0, 't1': round(T_END, 4), 'n0': round(n0, 3), 'n1': n1, 'cues': cues}
tl['lines'] += subs
paras.append(('Kết · mã QR mô phỏng 3D', n0, n1, clean))
tl['end'] = round(T_END, 4)

# ---------------------------------------------------------------- xuất
fmt = lambda x: f'{int(x // 60)}:{x % 60:04.1f}'.replace('.', ',')
def srt_t(x):
    ms = int(round(x * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
def write_srt(path, items):
    with open(path, 'w', encoding='utf-8') as f:
        for i, (a, b, s) in enumerate(items, 1):
            f.write(f'{i}\n{srt_t(a)} --> {srt_t(b)}\n{s}\n\n')

with open(os.path.join(HERE, 'timeline-loi-giai.js'), 'w', encoding='utf-8') as f:
    f.write('// Sinh tự động bởi kichban-loi-giai.py — đừng sửa tay.\nwindow.TL = ' + json.dumps(tl, ensure_ascii=False, indent=1) + ';\n')
with open(os.path.join(UP, 'loi-dan-loi-giai-tts.txt'), 'w', encoding='utf-8') as f:
    f.write('\n\n'.join(p[3] for p in paras) + '\n')
HEAD = ('Các đoạn đọc nối liền nhau, chỉ nghỉ khoảng 0,4 giây giữa hai đoạn.\n'
        'Cách đơn giản nhất: dán cả file lời dẫn vào Vbee thành MỘT file giọng, đặt đầu giọng đúng mốc của đoạn đầu tiên.\n'
        'Nếu giọng nhanh/chậm hơn một chút, kéo giãn/thu ngắn từng đoạn trong CapCut cho khớp mốc bên dưới.\n\n')
with open(os.path.join(UP, 'moc-thoi-gian-loi-giai.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 6 · VIDEO LỜI GIẢI (cau6-loi-giai.mp4) — mốc đặt lời dẫn (nhịp đọc Vbee ~4 âm tiết/giây)\n' + HEAD)
    for title, a, b, s in paras:
        f.write(f'[{fmt(a)} → {fmt(b)}] {title}\n{s}\n\n')
    f.write(f'Tổng thời lượng: {fmt(T_END)} (mã QR từ {fmt(OUT0)} đến hết)\n')
write_srt(os.path.join(UP, 'cau6-loi-giai.srt'), tl['lines'])

# ---------------------------------------------------------------- bản ghép: mở đầu + lời giải
src = open(os.path.join(HERE, 'mo-dau.js'), encoding='utf-8').read()
OPEN_END = float(re.search(r'qr0:\s*[\d.]+,\s*end:\s*([\d.]+)', src).group(1))
OPEN_LINES = [(float(a), float(b), s) for a, b, s in re.findall(r"\[\s*([\d.]+),\s*([\d.]+),\s*'([^']*)'\s*\]", src.split('const LINES')[1].split('];')[0])]
open_srt = []
for blk in open(os.path.join(UP, 'cau6-mo-dau.srt'), encoding='utf-8').read().strip().split('\n\n'):
    _, tc, *txt = blk.split('\n')
    a, b = [sum(float(p.replace(',', '.')) * m for p, m in zip(x.strip().split(':'), (3600, 60, 1))) for x in tc.split('-->')]
    open_srt.append([a, b, '\n'.join(txt)])
with open(os.path.join(UP, 'loi-dan-video-day-du-tts.txt'), 'w', encoding='utf-8') as f:
    f.write('\n\n'.join([s for _, _, s in OPEN_LINES] + [p[3] for p in paras]) + '\n')
with open(os.path.join(UP, 'moc-thoi-gian-video-day-du.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 6 · VIDEO ĐẦY ĐỦ (cau6-video-day-du.mp4 = mở đầu + lời giải) — mốc đặt lời dẫn\n' + HEAD)
    f.write(f'— PHẦN MỞ ĐẦU (0:00,0 → {fmt(OPEN_END)}) —\n\n')
    for a, b, s in OPEN_LINES:
        f.write(f'[{fmt(a)} → {fmt(b)}]\n{s}\n\n')
    f.write(f'— PHẦN LỜI GIẢI (bắt đầu ở {fmt(OPEN_END)}) —\n\n')
    for title, a, b, s in paras:
        f.write(f'[{fmt(a + OPEN_END)} → {fmt(b + OPEN_END)}] {title}\n{s}\n\n')
    f.write(f'Tổng thời lượng: {fmt(OPEN_END + T_END)}\n')
write_srt(os.path.join(UP, 'cau6-video-day-du.srt'), open_srt + [[a + OPEN_END, b + OPEN_END, s] for a, b, s in tl['lines']])

# ---------------------------------------------------------------- tất cả trong một file cho Vbee
P1, P2 = OPEN_LINES[0][0], paras[0][1]          # mốc đặt giọng phần 1 (video đầy đủ) và phần 2 (video lời giải riêng)
with open(os.path.join(UP, 'TTS-VBEE.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 6 · LỜI DẪN TTS CHO VBEE — TẤT CẢ TRONG MỘT FILE\n')
    f.write(f'Video đầy đủ cau6-video-day-du.mp4 ({fmt(OPEN_END + T_END)}): mở đầu 0:00 → {fmt(OPEN_END)}, lời giải {fmt(OPEN_END)} → hết.\n\n')
    f.write('CÁCH DÙNG\n'
            '1. Copy PHẦN 1 (chỉ phần chữ nằm giữa hai dòng =====) dán vào Vbee, tạo file giọng 1.\n'
            '2. Copy PHẦN 2, làm tương tự để có file giọng 2. Để tốc độ đọc bình thường (khoảng 4 tiếng mỗi giây).\n'
            f'3. Mở CapCut, thêm cau6-video-day-du.mp4: đặt giọng 1 ở {fmt(P1)}, giọng 2 ở {fmt(P2 + OPEN_END)}.\n'
            f'   Chỉ dùng video lời giải cau6-loi-giai.mp4: đặt giọng 2 ở {fmt(P2)}.\n'
            '4. Giọng nhanh hoặc chậm hơn hình: tách giọng ở chỗ ngắt câu, kéo từng câu về đúng mốc ở mục MỐC TỪNG CÂU cuối file.\n'
            '5. Tài khoản Vbee miễn phí có thể chèn một câu quảng cáo vào giữa file giọng: cắt bỏ câu đó trước khi ghép.\n'
            '6. Phụ đề: nhập cau6-video-day-du.srt (video lời giải riêng: cau6-loi-giai.srt). Nhạc nền trong video đã để nhỏ, chừa chỗ cho giọng.\n\n')
    f.write(f'===== PHẦN 1 · MỞ ĐẦU — đặt ở {fmt(P1)} =====\n\n')
    f.write('\n\n'.join(s for _, _, s in OPEN_LINES) + '\n\n===== HẾT PHẦN 1 =====\n\n')
    f.write(f'===== PHẦN 2 · LỜI GIẢI — đặt ở {fmt(P2 + OPEN_END)} (video lời giải riêng: {fmt(P2)}) =====\n\n')
    f.write('\n\n'.join(p[3] for p in paras) + '\n\n===== HẾT PHẦN 2 =====\n\n')
    f.write('MỐC TỪNG CÂU (lúc câu bắt đầu đọc)\n\nPhần 1 · Mở đầu\n')
    for a, b, s in OPEN_LINES:
        f.write(f'  {fmt(a)}  {s}\n')
    f.write('\nPhần 2 · Lời giải — mốc trong video đầy đủ (trong ngoặc: video lời giải riêng)\n')
    for title, says in say_blocks:
        f.write(f'\n{title}\n')
        for a, b, s in says:
            f.write(f'  {fmt(a + OPEN_END)} ({fmt(a)})  {s}\n')
    f.write(f'\nTổng thời lượng: video đầy đủ {fmt(OPEN_END + T_END)} · video lời giải riêng {fmt(T_END)}\n')

print('tổng', fmt(T_END), f'({T_END:.4f} s, {round(T_END * FPS)} khung)', '| âm tiết', sum(syl(p[3]) for p in paras), '| mở đầu', OPEN_END, 's')
for sc in tl['scenes']:
    print(f"{sc['id']:9s} {fmt(sc['t0'])} → {fmt(sc['t1'])} ({sc['t1'] - sc['t0']:4.1f}s)  lời {sc['n0']:6.2f}–{sc['n1']:6.2f}  ", sc['cues'])
print('outro    ', fmt(OUT0), '→', fmt(T_END), tl['outro']['cues'])
