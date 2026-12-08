# Lời dẫn + mốc thời gian cho CẢ HAI phần video Câu 20 (ước lượng theo nhịp đọc Vbee ~4 âm tiết/giây).
#   python3 kichban.py
# Sinh ra:
#   timeline-mo-dau.js, timeline-loi-giai.js       mốc từng cảnh, từng câu cho trang dựng hình (mo-dau.html, loi-giai.html)
#   ../loi-dan-mo-dau-tts.txt, ../loi-dan-loi-giai-tts.txt, ../loi-dan-video-day-du-tts.txt   (dán thẳng vào Vbee)
#   ../moc-thoi-gian-*.txt                         mốc đặt từng đoạn lời
#   ../cau20-mo-dau.srt, ../cau20-loi-giai.srt, ../cau20-video-day-du.srt   phụ đề (số viết bằng chữ số)
import json, math, os, re

RATE = 4.0       # âm tiết/giây (Vbee ~3,9–4,1)
GAP = 0.4        # nghỉ giữa hai cảnh
LEAD = 0.15      # hình của cảnh mới vào trước lời 0,15 s
FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
UP = os.path.join(HERE, '..')

# Mỗi cụm: (mốc, lời đọc, phụ đề hiển thị[, nghỉ thêm sau cụm (s)])
# ------------------------------------------------------------------ ĐOẠN MỞ ĐẦU (mo-dau)
MO_DAU = dict(start=0.2, extra={}, hold={'hook': 3.2, 'chon': 4.1}, out_lead=0.0, out_hold=1.9, scenes=[
  ('hook', 'HỎI NHANH', 'Leo luôn hay đi vòng?', [
    ('q', 'Giao hàng lên lưng núi cát: leo luôn, hay đi vòng?', 'Giao hàng lên lưng núi cát: leo luôn, hay đi vòng?'),
  ]),
  ('dua', 'CUỘC ĐUA', 'Hai cách quen thuộc', [
    ('go', 'Xuất phát!', 'Xuất phát!'),
    ('v', 'Đi nền năm mét một giây, leo cát chỉ hai.', 'Đi nền: 5 m/s. Leo cát: chỉ 2 m/s.', 1.5),
    ('r1', 'Leo luôn: ba mốt phẩy hai giây.', 'Leo luôn: 31,2 giây.'),
    ('r2', 'Đi vòng: ba mốt phẩy ba.', 'Đi vòng: 31,3 giây.'),
    ('hoa', 'Gần như hòa!', 'Gần như hòa!'),
  ]),
  ('vang', 'NHƯNG…', 'Có đường nhanh hơn!', [
    ('but', 'Nhưng có đường nhanh hơn cả hai!', 'Nhưng có đường nhanh hơn cả hai!', 2.3),
    ('q2', 'Rẽ ở đâu? Hết mấy giây?', 'Rẽ lên ở đâu? Hết mấy giây?'),
  ]),
  ('chon', 'BẠN CHỌN?', 'Đường vàng hết mấy giây?', [
    ('abc', 'Hai tư phẩy sáu, hai chín phẩy một, hay ba mươi phẩy sáu?', '24,6 · 29,1 hay 30,6 giây?'),
  ]),
], outro=[
  ('qr', 'Quét mã để tự tay chọn đường trên mô phỏng ba đê.', 'Quét mã để tự tay chọn đường trên mô phỏng 3D.'),
  ('next', 'Lời giải ngay sau đây!', 'Lời giải ngay sau đây!'),
])

# ------------------------------------------------------------------ VIDEO LỜI GIẢI (loi-giai)
LOI_GIAI = dict(start=1.5, extra={'casio': 0.5, 'web': 0.3}, hold={}, out_lead=0.5, out_hold=3.0, scenes=[
  ('dl', 'BƯỚC 1', 'Đường sinh và điểm B', [
    ('s', 'Bước một: tính đường sinh.', 'Bước 1: tính đường sinh.'),
    ('l', 'Đường sinh bằng căn bốn mươi bình cộng ba mươi bình, bằng năm mươi mét.', 'l = √(40² + 30²) = 50 m.'),
    ('b', 'SB bằng hai lăm, đúng nửa đường sinh: B là trung điểm của SC,', 'SB = 25 = l/2 → B là trung điểm SC,'),
    ('c', 'với C là điểm đối diện A.', 'với C là điểm đối diện A.'),
  ]),
  ('trai', 'BƯỚC 2', 'Trải phẳng mặt nón', [
    ('cut', 'Bước hai: cắt dọc đường sinh SA, rồi trải phẳng mặt núi.', 'Bước 2: cắt dọc đường sinh SA, trải phẳng mặt núi.', 0.5),
    ('quat', 'Ta được hình quạt bán kính năm mươi, góc ở tâm ba mươi chia năm mươi nhân ba trăm sáu mươi độ, bằng hai trăm mười sáu độ.', 'Hình quạt bán kính 50, góc ở tâm (30/50)·360° = 216°.'),
    ('asc', 'C nằm chính giữa, nên góc ASC bằng một trăm lẻ tám độ.', 'C nằm chính giữa → ∠ASC = 108°.'),
    ('thang', 'Đường leo ngắn nhất trên sườn núi chính là đoạn thẳng trên hình quạt.', 'Đường leo ngắn nhất trên sườn núi = đoạn thẳng trên hình quạt.'),
  ]),
  ('an', 'BƯỚC 3', 'Đặt ẩn γ', [
    ('g', 'Bước ba: gọi gamma là góc MSB trên hình quạt.', 'Bước 3: gọi γ = ∠MSB trên hình quạt.'),
    ('walk', 'Quãng đi bộ là cung AM, bằng năm mươi nhân hiệu ba pi phần năm trừ gamma.', 'Đi bộ: cung AM = 50(3π/5 − γ).'),
    ('climb', 'Quãng leo MB, theo định lí cô-sin, bằng hai lăm nhân căn của năm trừ bốn cô-sin gamma.', 'Leo: MB = 25√(5 − 4cos γ) (định lí côsin).'),
  ]),
  ('ham', 'BƯỚC 4', 'Hàm thời gian', [
    ('T', 'Bước bốn: thời gian bằng quãng đường chia vận tốc.', 'Bước 4: thời gian = quãng đường : vận tốc.'),
    ('Tf', 'T bằng sáu pi trừ mười gamma, cộng hai lăm phần hai căn năm trừ bốn cô-sin gamma.', 'T(γ) = 6π − 10γ + (25/2)·√(5 − 4cos γ).'),
    ('ends', 'Hai đầu mút là hai cách quen thuộc, đều hơn ba mươi mốt giây.', 'Hai đầu mút là hai cách quen thuộc: đều hơn 31 giây.'),
    ('dip', 'Ở giữa có một chỗ trũng!', 'Ở giữa có một chỗ trũng!'),
  ]),
  ('dh', 'BƯỚC 5', 'Đạo hàm tìm đáy', [
    ('d', 'Bước năm: cho đạo hàm bằng không.', 'Bước 5: cho T′(γ) = 0.'),
    ('eq', 'Bình phương hai vế, được phương trình bậc hai theo cô-sin gamma.', 'Bình phương hai vế → phương trình bậc hai theo cos γ.'),
    ('nghiem', 'Hai nghiệm: cô-sin gamma bằng tám cộng trừ ba căn hai mốt, chia hai lăm.', 'cos γ = (8 ± 3√21)/25.'),
    ('bbt', 'Bảng biến thiên: gamma xấp xỉ không phẩy năm hai là đáy, nghiệm còn lại là đỉnh.', 'BBT: γ ≈ 0,52 là đáy, nghiệm còn lại là đỉnh.'),
  ]),
  ('kq', 'KẾT QUẢ', 'Đường nhanh nhất', [
    ('walk', 'Đi bộ sáu mươi tám phẩy năm mét, hết mười ba phẩy bảy giây.', 'Đi bộ 68,5 m → 13,7 giây.'),
    ('climb', 'Leo ba mươi phẩy tám mét, hết mười lăm phẩy bốn giây.', 'Leo 30,8 m → 15,4 giây.'),
    ('T', 'Tổng cộng xấp xỉ hai mươi chín phẩy một giây.', 'Tổng: T ≈ 29,1 giây.'),
    ('B', 'Đáp án B!', 'Đáp án B!'),
  ]),
  ('casio', 'KIỂM TRA', 'Bấm Casio', [
    ('rad', 'Kiểm tra bằng Casio, nhớ chuyển sang radian.', 'Casio: nhớ chuyển sang Radian!'),
    ('tbl', 'MENU tám, nhập hàm T theo x.', 'MENU 8 (Bảng), nhập hàm T theo x.'),
    ('rng', 'Cho x từ không đến một phẩy tám, bước không phẩy một.', 'Bắt đầu 0, kết thúc 1,8, bước 0,1.'),
    ('min', 'Nhỏ nhất tại x bằng không phẩy năm: hai mươi chín phẩy một.', 'Nhỏ nhất tại x = 0,5: ≈ 29,1.'),
  ]),
  ('bay', 'CẢNH GIÁC', 'Đừng mắc bẫy', [
    ('b0', 'Cảnh giác ba cái bẫy.', 'Cảnh giác 3 cái bẫy.'),
    ('b1', 'Hai tư phẩy sáu: đi thẳng xuyên núi, phải đào hầm!', '24,6: đi thẳng xuyên núi — phải đào hầm!'),
    ('b2', 'Ba mươi phẩy sáu: quên đổi góc khi trải phẳng.', '30,6: quên đổi góc khi trải phẳng.'),
    ('b3', 'Ba mươi mốt phẩy hai: chọn nhầm nghiệm, rơi vào đỉnh.', '31,2: chọn nhầm nghiệm — rơi vào đỉnh.'),
  ]),
  ('snell', 'BẤT NGỜ', 'Góc rẽ của tia sáng', [
    ('wow', 'Điều bất ngờ:', 'Điều bất ngờ:'),
    ('cos', 'tại điểm rẽ, cô-sin góc rẽ đúng bằng tỉ số hai vận tốc, hai phần năm,', 'tại điểm rẽ, cos β = v₂ : v₁ = 2/5,'),
    ('anh', 'y hệt định luật khúc xạ ánh sáng!', 'y hệt định luật khúc xạ ánh sáng!'),
    ('moi', 'Núi to hay nhỏ, B ở đâu, góc rẽ vẫn vậy.', 'Núi to hay nhỏ, B ở đâu: góc rẽ vẫn vậy.'),
  ]),
  # giới thiệu trang web: màn hình thật của trang mô phỏng (ảnh chụp bằng chup-web.js) trong khung điện thoại
  ('web', 'GIỚI THIỆU WEB', 'Mô phỏng 3D tương tác', [
    ('mo', 'Muốn tự thử? Mở trang mô phỏng ba đê ngay trên điện thoại.', 'Muốn tự thử? Mở trang mô phỏng 3D trên điện thoại.'),
    ('keo', 'Kéo điểm rẽ M: thời gian chạy theo từng chút.', 'Kéo điểm rẽ M: thời gian chạy theo từng chút.'),
    ('trai', 'Bấm trải phẳng: ngọn núi mở ra thành hình quạt.', 'Bấm “Trải phẳng”: núi mở ra thành hình quạt.'),
    ('dua', 'Bấm đua: ba shipper cùng xuất phát, xem ai về trước.', 'Bấm “Đua 3 shipper”: xem ai về trước.'),
    ('buoc', 'Có cả lời giải từng bước, Casio và các bẫy hay gặp.', 'Có cả lời giải từng bước, Casio và các bẫy hay gặp.'),
  ]),
], outro=[
  ('qr', 'Quét mã QR để mở ngay trang này.', 'Quét mã QR: mở ngay trang này.'),
  ('cmt', 'Bạn chọn đúng chưa? Bình luận nhé!', 'Bạn chọn đúng chưa? Bình luận nhé!'),
])

# Lời dán vào máy đọc (Vbee): viết lại chữ cái Latin và từ viết tắt theo cách đọc của thầy cô (mốc thời gian vẫn tính từ lời gốc)
SAY = [(r'\bMSB\b', 'em ét bê'), (r'\bASC\b', 'a ét xê'), (r'\bSB\b', 'ét bê'), (r'\bSC\b', 'ét xê'), (r'\bSA\b', 'ét a'),
       (r'\bAM\b', 'a em'), (r'\bMB\b', 'em bê'), (r'\bQR\b', 'kiu a'), (r'\bMENU\b', 'mê nu'), (r'\bradian\b', 'ra-đi-an'),
       (r'\bB\b', 'bê'), (r'\bC\b', 'xê'), (r'\bM\b', 'em'), (r'\bT\b', 'tê'), (r'\bA\b', 'a'), (r'\bx\b', 'ích')]
def for_tts(s):
    for a, b in SAY: s = re.sub(a, b, s)
    return re.sub(r'(^|[.!?]\s+)([a-zà-ỹ])', lambda m: m.group(1) + m.group(2).upper(), s)

WORD = r'[\wÀ-ỹ]+'
MULTI = {'casio': 3, 'radian': 3, 'shipper': 2, 'gamma': 2, 'menu': 2}
LETTERS = {'SB': 2, 'SC': 2, 'SA': 2, 'AM': 2, 'MB': 2, 'MSB': 3, 'ASC': 3, 'QR': 2}
def syl(s):
    n = 0
    for w in re.findall(WORD, s):
        if w in LETTERS: n += LETTERS[w]
        elif w.lower() in MULTI: n += MULTI[w.lower()]
        elif re.fullmatch(r'[A-Z]{2,}', w): n += len(w)
        else: n += 1
    return n
def weight(s):
    return syl(s) + 0.6 * len(re.findall(r'[.?!]', s)) + 0.25 * len(re.findall(r'[,:]', s))

def layout(chunks, n0):
    """Mỗi cụm là một dòng phụ đề; mốc {tên} rơi vào đầu cụm. Cụm có phần tử thứ 4 = nghỉ thêm sau cụm."""
    cues, subs, t = {}, [], n0
    for ch in chunks:
        cue, spoken, shown = ch[:3]; pause = ch[3] if len(ch) > 3 else 0
        d = (syl(spoken) + 0.6 * len(re.findall(r'[.?!]', spoken)) * 0.5 + 0.25 * len(re.findall(r'[,:]', spoken)) * 0.5) / RATE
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
    paras.append(('Kết · mã QR mô phỏng 3D', n0, n1, clean))
    tl['end'] = round(T_END, 4)
    return tl, paras

fmt = lambda x: f'{int(x // 60)}:{x % 60:04.1f}'.replace('.', ',')
def srt_t(x):
    ms = int(round(x * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
def write_srt(path, items):
    with open(path, 'w', encoding='utf-8') as f:
        for i, (a, b, s) in enumerate(items, 1): f.write(f'{i}\n{srt_t(a)} --> {srt_t(b)}\n{s}\n\n')
HEAD = ('Các đoạn đọc nối liền nhau, chỉ nghỉ khoảng 0,4 giây giữa hai đoạn (đoạn có cuộc đua thì nghỉ lâu hơn, đã ghi mốc).\n'
        'Cách đơn giản nhất: dán cả file lời dẫn vào Vbee thành MỘT file giọng, đặt đầu giọng đúng mốc của đoạn đầu tiên.\n'
        'Nếu giọng nhanh/chậm hơn một chút, tách và kéo từng câu trong CapCut cho khớp mốc bên dưới.\n\n')

def lines_txt(f, tl, off=0):
    for a, b, s in tl['lines']: f.write(f'  [{fmt(a + off)}] {s}\n')

out = {}
for name, P, var in (('mo-dau', MO_DAU, 'TL_MD'), ('loi-giai', LOI_GIAI, 'TL')):
    tl, paras = build(P); out[name] = (tl, paras)
    with open(os.path.join(HERE, f'timeline-{name}.js'), 'w', encoding='utf-8') as f:
        f.write('// Sinh tự động bởi kichban.py — đừng sửa tay.\nwindow.' + var + ' = ' + json.dumps(tl, ensure_ascii=False, indent=1) + ';\n')
    with open(os.path.join(UP, f'loi-dan-{name}-tts.txt'), 'w', encoding='utf-8') as f:
        f.write('\n\n'.join(for_tts(p[3]) for p in paras) + '\n')
    with open(os.path.join(UP, f'moc-thoi-gian-{name}.txt'), 'w', encoding='utf-8') as f:
        f.write(f'CÂU 20 · {"ĐOẠN MỞ ĐẦU" if name == "mo-dau" else "VIDEO LỜI GIẢI"} (cau20-{name}.mp4) — mốc đặt lời dẫn (nhịp đọc Vbee ~4 âm tiết/giây)\n' + HEAD)
        for title, a, b, s in paras: f.write(f'[{fmt(a)} → {fmt(b)}] {title}\n{for_tts(s)}\n\n')
        f.write('Mốc từng câu:\n'); lines_txt(f, tl)
        f.write(f'\nTổng thời lượng: {fmt(tl["end"])}\n')
    write_srt(os.path.join(UP, f'cau20-{name}.srt'), tl['lines'])

# bản đầy đủ = mở đầu + lời giải (nối thẳng, mở đầu tối dần 0,3 s cuối)
tlA, pA = out['mo-dau']; tlB, pB = out['loi-giai']; OFF = tlA['end']
with open(os.path.join(UP, 'loi-dan-video-day-du-tts.txt'), 'w', encoding='utf-8') as f:
    f.write('\n\n'.join([for_tts(p[3]) for p in pA] + [for_tts(p[3]) for p in pB]) + '\n')
with open(os.path.join(UP, 'moc-thoi-gian-video-day-du.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 20 · VIDEO ĐẦY ĐỦ (cau20-video-day-du.mp4 = mở đầu + lời giải) — mốc đặt lời dẫn\n' + HEAD)
    f.write(f'— PHẦN MỞ ĐẦU (0:00,0 → {fmt(OFF)}) —\n\n')
    for title, a, b, s in pA: f.write(f'[{fmt(a)} → {fmt(b)}] {title}\n{for_tts(s)}\n\n')
    f.write(f'— PHẦN LỜI GIẢI (bắt đầu ở {fmt(OFF)}) —\n\n')
    for title, a, b, s in pB: f.write(f'[{fmt(a + OFF)} → {fmt(b + OFF)}] {title}\n{for_tts(s)}\n\n')
    f.write(f'Tổng thời lượng: {fmt(OFF + tlB["end"])}\n')
write_srt(os.path.join(UP, 'cau20-video-day-du.srt'), tlA['lines'] + [[a + OFF, b + OFF, s] for a, b, s in tlB['lines']])

for name in out:
    tl, paras = out[name]
    print(f'== {name}: tổng {fmt(tl["end"])} ({tl["end"]:.4f} s, {round(tl["end"] * FPS)} khung) | âm tiết', sum(syl(p[3]) for p in paras))
    for sc in tl['scenes']:
        print(f"  {sc['id']:6s} {fmt(sc['t0'])} → {fmt(sc['t1'])} ({sc['t1'] - sc['t0']:4.1f}s)  lời {sc['n0']:6.2f}–{sc['n1']:6.2f} ", sc['cues'])
    print('  outro ', fmt(tl['outro']['t0']), '→', fmt(tl['end']), tl['outro']['cues'])
print('bản đầy đủ:', fmt(OFF + tlB['end']))
