# Lời dẫn + mốc thời gian cho VIDEO 9:16 "Rèm kính ô tô: bao nhiêu giây thì che đúng nửa kính?"
# Đề: video "học toán" của @hoctoan_ngochuyenlb (TikTok). 11 giây đầu video là CLIP GỐC (giữ tiếng gốc: mẹ nhờ bé Bon
# bấm nút rèm, cô giáo tả rèm chạy nhanh rồi chậm dần) → máy quay phóng vào ô kính sau → khoang xe 3D. Lời dẫn bắt đầu sau đó.
# Ước lượng theo nhịp đọc Vbee ~4 âm tiết/giây.
#   python3 kichban.py
# Sinh ra:
#   timeline-video.js            mốc từng cảnh, từng câu cho trang dựng hình (video.html)
#   ../loi-dan-video-tts.txt     lời dẫn dán thẳng vào Vbee (chữ cái Latin đã viết lại theo cách đọc)
#   ../loi-dan-tung-cau.txt      từng câu kèm mốc, để kéo cho khớp trong CapCut
#   ../moc-thoi-gian-video.txt   mốc đặt từng đoạn lời, từng câu
#   ../rem-kinh-video.srt        phụ đề (số viết bằng chữ số)
#   ../loi-dan-vbee.srt          phụ đề LỜI ĐỌC cho chế độ lồng tiếng theo phụ đề của Vbee (mỗi câu một khung giờ)
import json, math, os, re

RATE = 4.0       # âm tiết/giây (Vbee ~3,9–4,1)
GAP = 0.4        # nghỉ giữa hai cảnh
LEAD = 0.15      # hình của cảnh mới vào trước lời 0,15 s
FPS = 30
CLIP_END = 11.0  # hết clip gốc (tiếng gốc tới 10,96 s) — lời dẫn vào sau khi máy quay phóng vào khoang xe 3D
HERE = os.path.dirname(os.path.abspath(__file__))
UP = os.path.join(HERE, '..')

# Mỗi cụm: (mốc, lời đọc, phụ đề hiển thị[, nghỉ thêm sau cụm (s)])
VIDEO = dict(start=13.6, extra={'de': 0.3, 'b1': 0.5, 'b3': 0.2, 'b4': 0.2, 'casio': 0.3, 'kq': 0.2, 'bay': 0.2, 'web': 0.3},
  hold={'hook': 22.6, 'chon': 5.6}, out_lead=0.5, out_hold=3.0, scenes=[
  # 0–11 s: clip gốc → phóng vào ô kính → khoang xe 3D; bấm nút, rèm lên, đồng hồ chạy, dừng ở giây 1,65
  ('hook', 'TOÁN THỰC TẾ', 'Rèm kính ô tô', [
    ('a', 'Rèm chạy nhanh rồi chậm dần, còn ô kính thì hẹp dần lên đỉnh.', 'Rèm chạy nhanh rồi chậm dần, ô kính hẹp dần lên đỉnh.'),
    ('b', 'Sau bao nhiêu giây thì rèm che đúng một nửa ô kính?', 'Sau bao nhiêu giây rèm che ĐÚNG MỘT NỬA ô kính?', 0.5),
    ('c', 'Bốn giây ư? Sai xa rồi!', '4 giây? Sai xa rồi!'),
  ]),
  # đề bài: ảnh thẻ đề trong clip, tô sáng từng ý → ô kính 3D nhìn thẳng, viền vàng, số đo
  ('de', 'ĐỀ BÀI', 'Rèm kính sau', [
    ('day', 'Kính sau có cạnh đáy một trăm hai mươi xăng ti mét,', 'Kính sau: cạnh đáy 120 cm,'),
    ('cung', 'mép trên là cung parabol có đỉnh cách cạnh đáy bốn mươi xăng ti mét.', 'mép trên là cung parabol, đỉnh cách cạnh đáy 40 cm.'),
    ('v', 'Rèm kéo từ cạnh đáy lên, mép rèm luôn song song cạnh đáy, với vận tốc v bằng mười trừ một phẩy hai lăm t.', 'Rèm kéo từ đáy lên, mép rèm ∥ cạnh đáy: v(t) = 10 − 1,25t (cm/s).'),
    ('t8', 'Đến giây thứ tám, rèm vừa chạm đỉnh kính thì dừng.', 'Giây thứ 8: rèm vừa chạm đỉnh kính thì dừng.'),
    ('hoi', 'Hỏi sau bao nhiêu giây rèm che đúng một nửa diện tích kính?', 'Sau bao nhiêu giây rèm che đúng một nửa diện tích kính?', 1.0),
  ]),
  ('chon', 'BẠN CHỌN?', 'Che đúng nửa kính sau…', [
    ('abc', 'Một phẩy bốn tám, một phẩy sáu lăm, hai phẩy ba tư, hay bốn giây?', 'A. 1,48 s · B. 1,65 s · C. 2,34 s · D. 4,00 s?'),
    ('cmt', 'Bình luận đáp án của bạn rồi xem lời giải!', 'Bình luận đáp án của bạn rồi xem lời giải!'),
  ]),
  # lời giải: 4 bước + Casio
  ('b1', 'BƯỚC 1', 'Độ cao mép rèm', [
    ('mep', 'Bước một: mép rèm luôn song song cạnh đáy, nên chỉ cần biết độ cao h của mép rèm.', 'Bước 1: mép rèm ∥ cạnh đáy → chỉ cần độ cao h(t).'),
    ('tp', 'Quãng đường là tích phân của vận tốc: h bằng mười t trừ không phẩy sáu hai lăm t bình.', 'Quãng đường = tích phân vận tốc: h(t) = 10t − 0,625t².'),
    ('kt', 'Kiểm tra: h của tám bằng bốn mươi, đúng lúc chạm đỉnh, và vận tốc về không: rèm dừng thật êm.', 'h(8) = 40 cm, v(8) = 0: chạm đỉnh, dừng thật êm.', 0.4),
  ]),
  ('b2', 'BƯỚC 2', 'Diện tích ô kính', [
    ('truc', 'Bước hai: đặt gốc O ở giữa cạnh đáy, trục Oy là trục đối xứng.', 'Bước 2: gốc O giữa cạnh đáy, Oy là trục đối xứng.'),
    ('pt', 'Cung parabol có phương trình y bằng bốn mươi trừ x bình chia chín mươi.', 'Cung parabol: y = 40 − x²/90.'),
    ('S', 'Tích phân từ âm sáu mươi đến sáu mươi: diện tích kính bằng ba nghìn hai trăm xăng ti mét vuông.', 'S = ∫ từ −60 đến 60 = 3200 cm².'),
    ('nua', 'Một nửa là một nghìn sáu trăm.', 'Một nửa: 1600 cm².', 0.3),
  ]),
  ('b3', 'BƯỚC 3', 'Phần kính còn hở', [
    ('con', 'Bước ba, mẹo hay: phần kính còn hở phía trên rèm vẫn là một parabol con, cùng đỉnh, cao bốn mươi trừ h.', 'Bước 3: phần còn hở là một parabol con — cùng đỉnh, cao 40 − h.'),
    ('tp2', 'Tích phân lần hai: diện tích còn hở bằng ba nghìn hai trăm nhân, bốn mươi trừ h chia bốn mươi, mũ ba phần hai.', 'Tích phân lần 2: S_hở = 3200·((40 − h)/40)^(3/2).'),
    ('thay', 'Mà bốn mươi trừ h bằng không phẩy sáu hai lăm nhân bình phương của tám trừ t,', 'Mà 40 − h = 0,625(8 − t)²'),
    ('gon', 'nên phần còn hở gọn đẹp: ba nghìn hai trăm nhân, một trừ t phần tám, mũ ba.', '→ S_hở(t) = 3200(1 − t/8)³.', 0.3),
  ]),
  ('b4', 'BƯỚC 4', 'Che đúng một nửa', [
    ('pt', 'Bước bốn: che đúng nửa thì phần còn hở bằng một nghìn sáu trăm,', 'Bước 4: che đúng nửa ⇔ S_hở = 1600'),
    ('can', 'tức là một trừ t phần tám, mũ ba, bằng một phần hai. Vậy t bằng tám nhân, một trừ một chia căn bậc ba của hai,', '⇔ (1 − t/8)³ = 1/2 ⇔ t = 8(1 − 1/∛2)'),
    ('kq', 'xấp xỉ một phẩy sáu lăm giây!', 't ≈ 1,65 s!', 0.6),
    ('h', 'Lúc đó mép rèm mới cao mười bốn phẩy tám xăng ti mét, chưa tới bốn mươi phần trăm chiều cao, mà đã che đúng nửa kính.', 'Rèm mới cao 14,80 cm (≈ 37% chiều cao) mà đã che đúng nửa kính.'),
  ]),
  ('casio', 'BẤM MÁY', 'Casio fx-580VN X', [
    ('nhap', 'Bấm máy: MENU một, nhập mười X trừ không phẩy sáu hai lăm X bình, bằng bốn mươi trừ bốn mươi chia căn bậc ba của bốn.', 'MENU 1: 10X − 0,625X² = 40 − 40 ÷ ∛4'),
    ('solve', 'SHIFT CALC, cho X bằng không: được một phẩy sáu năm không.', 'SHIFT CALC (SOLVE), X = 0 → X = 1,650395…'),
    ('loai', 'Còn nghiệm mười bốn phẩy ba lăm thì loại, vì t chỉ từ không đến tám.', 'Nghiệm 14,35 loại vì t ∈ [0; 8].'),
  ]),
  ('kq', 'KẾT QUẢ', 'Che đúng nửa kính', [
    ('t', 'Vậy sau xấp xỉ một phẩy sáu lăm giây, rèm che đúng một nửa ô kính.', 'Sau ≈ 1,65 s, rèm che đúng một nửa ô kính.'),
    ('B', 'Đáp án B!', 'Đáp án B!', 2.6),
  ]),
  ('bay', 'CẢNH GIÁC', 'Ba cái bẫy', [
    ('b0', 'Cảnh giác ba cái bẫy.', 'Cảnh giác 3 cái bẫy.'),
    ('b4', 'Bốn giây, nửa thời gian: lúc đó rèm đã che tới tám mươi bảy phẩy năm phần trăm!', '4 s — nửa thời gian: đã che tới 87,5%!', 0.4),
    ('b234', 'Hai phẩy ba tư, rèm lên nửa chiều cao: nhưng nửa dưới kính rộng hơn, đã che sáu mươi tư phẩy sáu phần trăm.', '2,34 s — nửa chiều cao: nửa dưới rộng hơn, đã che 64,6%.', 0.4),
    ('b148', 'Một phẩy bốn tám, coi rèm chạy đều mười xăng ti mét mỗi giây: rèm chậm dần nên mới che bốn mươi lăm phẩy chín phần trăm.', '1,48 s — coi rèm chạy đều: mới che 45,9%.'),
  ]),
  # giới thiệu trang web: màn hình thật của trang mô phỏng (ảnh chụp bằng chup-web.js) trong khung điện thoại
  ('web', 'GIỚI THIỆU WEB', 'Mô phỏng 3D tương tác', [
    ('mo', 'Muốn tự tay bấm nút rèm? Mở trang mô phỏng ba đê ngay trên điện thoại.', 'Tự tay bấm nút rèm: mở trang mô phỏng 3D trên điện thoại.'),
    ('keo', 'Kéo thanh thời gian: rèm lên xuống, phần trăm che đổi theo từng chút.', 'Kéo thanh thời gian: rèm lên xuống, % che đổi theo.'),
    ('thang', 'Nhìn thẳng ô kính: phần đã che và phần còn hở được tô màu, kèm số đo.', 'Nhìn thẳng ô kính: phần đã che, phần còn hở tô màu.', 0.4),
    ('buoc', 'Có cả lời giải từng bước, Casio và các bẫy.', 'Lời giải từng bước · Casio · Bẫy hay gặp.'),
  ]),
], outro=[
  ('url', 'Gõ địa chỉ trên màn hình để mở trang mô phỏng.', 'Gõ địa chỉ trên màn hình để mở trang mô phỏng.'),
  ('cmt', 'Bạn chọn đúng chưa? Bình luận nhé!', 'Bạn chọn đúng chưa? Bình luận nhé!'),
])

# Lời dán vào máy đọc (Vbee): viết lại chữ cái Latin và từ mượn theo cách đọc của thầy cô (mốc thời gian vẫn tính từ lời gốc)
SAY = [(r'\bCasio\b', 'ca si ô'), (r'\bMENU\b', 'mê nu'), (r'\bSHIFT\b', 'síp'), (r'\bCALC\b', 'can'), (r'\bparabol\b', 'pa ra bôn'),
       (r'\bOy\b', 'ô y'), (r'\bO\b', 'ô'), (r'\bX\b', 'ích'), (r'\bx\b', 'ích'), (r'\bh\b', 'hát'), (r'\bt\b', 'tê'), (r'\bv\b', 'vê'),
       (r'\bB\b', 'bê')]
def for_tts(s):
    for a, b in SAY: s = re.sub(a, b, s)
    return re.sub(r'(^|[.!?]\s+)([a-zà-ỹ])', lambda m: m.group(1) + m.group(2).upper(), s)

WORD = r'[\wÀ-ỹ]+'
MULTI = {'casio': 3, 'parabol': 3, 'menu': 2, 'shift': 1, 'calc': 1}
LETTERS = {'Oy': 2}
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
HEAD = ('0:00 → 0:11 là clip gốc (giữ nguyên tiếng gốc), lời dẫn bắt đầu ở mốc đầu tiên bên dưới.\n'
        'Các đoạn đọc nối liền nhau, chỉ nghỉ khoảng 0,4 giây giữa hai đoạn (chỗ có hình chuyển động dài thì nghỉ lâu hơn, đã ghi mốc).\n'
        'Cách đơn giản nhất: dán cả file lời dẫn vào Vbee thành MỘT file giọng, đặt đầu giọng đúng mốc của đoạn đầu tiên.\n'
        'Nếu giọng nhanh/chậm hơn một chút, tách và kéo từng câu trong CapCut cho khớp mốc bên dưới.\n\n')

tl, paras = build(VIDEO)
with open(os.path.join(HERE, 'timeline-video.js'), 'w', encoding='utf-8') as f:
    f.write('// Sinh tự động bởi kichban.py — đừng sửa tay.\nwindow.TL = ' + json.dumps(tl, ensure_ascii=False, indent=1) + ';\n')
with open(os.path.join(UP, 'loi-dan-video-tts.txt'), 'w', encoding='utf-8') as f:
    f.write('\n\n'.join(for_tts(p[3]) for p in paras) + '\n')
with open(os.path.join(UP, 'moc-thoi-gian-video.txt'), 'w', encoding='utf-8') as f:
    f.write('RÈM KÍNH Ô TÔ (rem-kinh-video.mp4) — mốc đặt lời dẫn (nhịp đọc Vbee ~4 âm tiết/giây)\n' + HEAD)
    for title, a, b, s in paras: f.write(f'[{fmt(a)} → {fmt(b)}] {title}\n{for_tts(s)}\n\n')
    f.write('Mốc từng câu:\n')
    for a, b, s in tl['lines']: f.write(f'  [{fmt(a)}] {s}\n')
    f.write(f'\nTổng thời lượng: {fmt(tl["end"])}\n')
write_srt(os.path.join(UP, 'rem-kinh-video.srt'), tl['lines'])
# từng câu cho Vbee: mốc bắt đầu + chỗ trống tới câu sau (đặt từng câu đúng mốc hình nếu giọng nhanh/chậm khác nhịp)
chunks = [c for sc in VIDEO['scenes'] for c in sc[3]] + list(VIDEO['outro'])
assert len(chunks) == len(tl['lines'])
per, cont = [], False                                     # từng câu: (mốc đầu, mốc câu sau, lời đọc)
for i, (c, (a, b, shown)) in enumerate(zip(chunks, tl['lines'])):
    nxt = tl['lines'][i + 1][0] if i + 1 < len(tl['lines']) else tl['end'] - .4
    say = for_tts(c[1]); say = say[0].lower() + say[1:] if cont else say   # câu đang nói dở (cụm trước không hết bằng . ! ?) → chữ thường
    per.append((a, b, nxt, say))
    cont = not re.search(r'[.!?]\s*$', c[1])
with open(os.path.join(UP, 'loi-dan-tung-cau.txt'), 'w', encoding='utf-8') as f:
    f.write('RÈM KÍNH Ô TÔ — LỜI ĐỌC TỪNG CÂU cho Vbee (chữ cái đã viết lại theo cách đọc)\n'
            'Mỗi dòng: [mốc bắt đầu trong video · chỗ trống tới câu sau] lời đọc.\n'
            'Dùng khi giọng Vbee nhanh/chậm hơn nhịp video: tách giọng theo câu trong CapCut, kéo đầu mỗi câu về đúng mốc.\n\n')
    for a, b, nxt, say in per: f.write(f'[{fmt(a)} · {nxt - a:.1f} s] '.replace('.', ',') + say + '\n')
# lồng tiếng theo phụ đề (Vbee): mỗi câu đọc trong khung từ mốc của nó tới trước mốc câu sau 0,1 s → giọng rơi đúng mốc hình
write_srt(os.path.join(UP, 'loi-dan-vbee.srt'), [(a, round(max(b, nxt - .1), 3), say) for a, b, nxt, say in per])

print(f'== video: tổng {fmt(tl["end"])} ({tl["end"]:.4f} s, {round(tl["end"] * FPS)} khung) | âm tiết', sum(syl(p[3]) for p in paras))
for sc in tl['scenes']:
    print(f"  {sc['id']:6s} {fmt(sc['t0'])} → {fmt(sc['t1'])} ({sc['t1'] - sc['t0']:4.1f}s)  lời {sc['n0']:6.2f}–{sc['n1']:6.2f} ", sc['cues'])
print('  outro ', fmt(tl['outro']['t0']), '→', fmt(tl['end']), tl['outro']['cues'])
