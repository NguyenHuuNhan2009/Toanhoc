# Lời dẫn Câu 10 + mốc thời gian ước lượng (nhịp đọc Vbee ~4 âm tiết/giây, các đoạn nối liền nhau).
# Sinh: timeline.js (cho trang dựng hình), loi-dan-tts.txt (toàn bộ lời dẫn, một file, không mốc thời gian),
#       moc-thoi-gian.txt (tham khảo), cau10-video-doc.srt
import math, json, re

RATE = 4.0              # âm tiết/giây (Vbee ~3,9–4,1)
GAP = 0.4               # nghỉ giữa hai đoạn lời: lời dẫn nối liền, không ngắt quãng lâu
LEAD = 0.15             # hình của cảnh mới vào trước lời 0,15 s
EXTRA = {'vi_sao': 0.5, 'outro': 0.4}   # nghỉ thêm chút xíu: sau đáp án, trước thẻ kết
OUT_LEAD = 0.5          # thẻ kết (trang web mới + QR) hiện trước lời 0,5 s
OUT_HOLD = 1.8          # giữ mã QR thêm sau câu cuối để kịp quét
FPS = 30

# (mã cảnh, tiêu đề hiện trên màn hình, lời dẫn có mốc {tên}, —, —)  hai số cuối không còn dùng
SCENES = [
  ('de_bai', 'Câu 10 · Toán thực tế',
   '{title}Câu mười, Toán thực tế. {abc}Tam giác A B C cân tại A, {ab}cạnh bên bằng một nghìn, {phi}góc ở đỉnh là phi, '
   'với tang phi bằng trừ ba phần tư. {i}Bánh trước có tâm I, bán kính một trăm, {m}tiếp xúc cạnh A B tại M. '
   '{j}Bánh sau có tâm J, bán kính một trăm tám mươi, {n}tiếp xúc cạnh A C tại N. {ij}Hai tâm luôn cách nhau bảy trăm, '
   '{out}và cả hai bánh nằm phía ngoài tam giác. {ask}Hỏi: khoảng cách từ đỉnh A đến đường thẳng I J nhỏ nhất bằng bao nhiêu?',
   0.5, 1.4),
  ('thu_nghiem', 'Thử nghiệm: đo khoảng cách d',
   '{go}Trước khi giải, thử cho xe chạy qua đỉnh và đo khoảng cách d. {m1}Bánh trước vừa lên đỉnh: d khoảng tám mươi tám. '
   '{m2}Thân xe nằm ngang: d chỉ còn ba mươi mốt. {m3}Bánh sau lên tới đỉnh: d vọt lên một trăm ba mươi bảy. '
   '{guess}Vậy xe sát đỉnh nhất lúc nằm ngang? {sai}Sai rồi! {more}Có một khoảnh khắc còn sát hơn nữa, '
   '{math}và muốn tìm chính xác, ta phải dùng Toán.',
   0.5, 1.2),
  ('he_truc', 'Bước 1 · Đặt hệ trục',
   '{s}Bước một: đặt hệ trục. {axes}Lấy A làm gốc tọa độ, trục tung là trục đối xứng của tam giác. '
   '{cos}Góc phi tù, tang phi bằng trừ ba phần tư, nên cô sin phi bằng trừ bốn phần năm. '
   '{half}Theo công thức nửa góc, tang bình của phi phần hai bằng một trừ cô sin phi, chia cho một cộng cô sin phi, bằng chín. '
   '{tan3}Suy ra tang phi phần hai bằng ba. {beta}Vậy mỗi sườn dốc nghiêng với phương ngang một góc bê ta, '
   'có tang bê ta bằng một phần ba. {eqs}Phương trình hai sườn: A B là x trừ ba y bằng không, {eqs2}A C là x cộng ba y bằng không.',
   0.6, 1.2),
  ('tam_banh', 'Bước 2 · Tâm bánh chạy trên đường thẳng',
   '{s}Bước hai: để ý tâm bánh xe. {i100}Bánh trước luôn tiếp xúc A B, nên tâm I luôn cách A B đúng một trăm. '
   '{l1}Vậy I chạy trên một đường thẳng song song với A B, về phía ngoài tam giác: x trừ ba y cộng một trăm căn mười bằng không. '
   '{l2}Tương tự, J chạy trên đường thẳng song song với A C, cách một trăm tám mươi: x cộng ba y trừ một trăm tám mươi căn mười bằng không. '
   '{k}Hai đường này cắt nhau tại điểm K, {kco}tọa độ bốn mươi căn mười, và một trăm bốn mươi căn mười phần ba.',
   0.6, 1.2),
  ('thang', 'Bước 3 · Cái thang trượt',
   '{s}Bước ba: lúc này chiếc máy cày chỉ còn là đoạn I J dài bảy trăm, {ladder}hai đầu trượt trên hai đường thẳng cố định, '
   'giống hệt một cái thang trượt. {theta}Gọi tê ta là góc nghiêng của I J so với phương ngang. '
   '{angK}Trong tam giác K I J, góc K bằng phi, {angI}góc I bằng bê ta trừ tê ta, {angJ}góc J bằng bê ta cộng tê ta. '
   '{sine}Theo định lý sin, {ki}K I bằng ba nghìn năm trăm phần ba nhân xin của bê ta cộng tê ta, '
   '{kj}còn K J bằng ba nghìn năm trăm phần ba nhân xin của bê ta trừ tê ta. {one}Chỉ cần biết góc tê ta là biết hết vị trí chiếc xe.',
   0.6, 1.2),
  ('khoang_cach', 'Bước 4 · Công thức khoảng cách',
   '{s}Bước bốn: tính khoảng cách. {delta}Kẻ đường thẳng đen ta qua K, song song với I J. '
   '{split}Khoảng cách từ A đến I J bằng khoảng cách từ A đến đen ta, trừ đi chiều cao h của tam giác K I J. '
   '{dad}Khoảng cách từ A đến đen ta bằng một trăm bốn mươi căn mười phần ba nhân cô sin tê ta, trừ bốn mươi căn mười nhân xin tê ta. '
   '{h}Chiều cao h bằng K I nhân xin góc I, rút gọn còn ba trăm năm mươi phần ba, trừ ba nghìn năm trăm phần ba nhân xin bình tê ta. '
   '{final}Ghép lại, d là hàm số của đúng một biến tê ta.',
   0.6, 1.6),
  ('dieu_kien', 'Miền giá trị của θ',
   '{cond}Điều kiện M thuộc đoạn A B và N thuộc đoạn A C {lo}cho tê ta chạy từ khoảng trừ mười phẩy hai độ, lúc bánh trước ở đỉnh, '
   '{hi}đến khoảng hai mươi hai độ, lúc bánh sau ở đỉnh.',
   0.6, 1.4),
  ('casio', 'Bước 5 · Tìm giá trị nhỏ nhất',
   '{s}Bước năm: tìm giá trị nhỏ nhất. {graph}Đồ thị của d đi xuống rồi đi lên, điểm thấp nhất nằm giữa không và mười độ. '
   '{table}Bấm máy ở chế độ độ, vào chế độ bảng, nhập hàm d, {range1}cho X chạy từ không đến mười, bước nhảy một: '
   '{at3}nhỏ nhất tại X bằng ba. {refine}Thu hẹp X từ hai đến bốn, bước nhảy không phẩy một, '
   '{res}ta được d nhỏ nhất xấp xỉ hai mươi bảy phẩy hai lăm, tại tê ta bằng ba phẩy ba độ. '
   '{ans}Làm tròn đến hàng đơn vị: đáp án là hai mươi bảy.',
   0.6, 2.0),
  ('vi_sao', 'Vì sao không phải lúc nằm ngang?',
   '{why}Vì sao không phải lúc nằm ngang? {flat}Lúc nằm ngang, tam giác K I J cao nhất. '
   '{tilt}Nhưng nghiêng thêm một chút, khoảng cách từ A đến đen ta giảm nhanh hơn chiều cao h, nên d còn giảm tiếp, '
   '{bal}đến khoảng ba phẩy ba độ mới cân bằng.',
   0.6, 1.8),
  ('y_nghia', 'Ý nghĩa thực tế',
   '{real}Ý nghĩa thực tế: nếu gầm xe thấp hơn đường nối tâm hai bánh không quá hai mươi bảy, {pass}máy cày sẽ vượt đỉnh an toàn. '
   '{q}Câu hỏi cho bạn: đổi bánh to lên trước thì xe sát đỉnh hơn hay xa hơn? {cmt}Bình luận dự đoán của bạn nhé!',
   0.6, 1.8),
]
HOOK = [  # lời mở đầu, đọc liền: câu 2 có mốc {rw} = lúc hiện "Tua lại xem nào!"
  'Máy cày này vượt được đỉnh dốc, hay sẽ cạ gầm?',
  'Lỗi tài xế, hay lỗi Toán? {rw}Tua lại xem nào!',
]
OUTRO = ('{web}Muốn tự tay kéo tham số và xem mô phỏng Toán 3D trực quan? '
         '{qr}Quét mã QR trên màn hình để vào trang web của Hữu Nhân nhé! '
         '{follow}Theo dõi kênh để xem thêm nhiều mẹo giải Toán hay.')

WORD = r'[\wÀ-ỹ]+'
def syl(s):  # "3D", "QR" đọc thành 2 âm tiết
    return sum(2 if re.fullmatch(r'\d+[A-Za-z]+|[A-Z]{2,}', w) else 1 for w in re.findall(WORD, s))
def weight(s):  # trọng số thời gian: âm tiết + chút cho dấu câu
    return syl(s) + 0.6 * len(re.findall(r'[.?!]', s)) + 0.25 * len(re.findall(r'[,:]', s))
def dur(s):
    return syl(s) / RATE

def layout(text, t0):
    """Trả về (văn bản sạch, mốc {tên: giây}, thời điểm kết thúc, các cụm phụ đề)."""
    parts = re.split(r'\{(\w+)\}', text)
    clean = ''.join(parts[0::2]).strip()
    total_w, total_d = weight(clean), dur(clean)
    cues, acc = {}, 0.0
    for i, p in enumerate(parts):
        if i % 2: cues[p] = round(t0 + total_d * acc / total_w, 3)
        else: acc += weight(p)
    chunks = []
    for sent in re.findall(r'[^.?!]+[.?!]?', clean):
        sent = sent.strip()
        if not sent: continue
        if syl(sent) > 14:
            bits, cur = re.split(r'(?<=[,:])\s+', sent), ''
            for b in bits:
                if cur and syl(cur + ' ' + b) > 14: chunks.append(cur); cur = b
                else: cur = (cur + ' ' + b).strip()
            if cur: chunks.append(cur)
        else: chunks.append(sent)
    subs, acc = [], 0.0
    for c in chunks:
        a = t0 + total_d * acc / total_w; acc += weight(c) + 0.25
        subs.append([a, t0 + total_d * min(acc, total_w) / total_w, c])
    return clean, cues, t0 + total_d, subs

tl = {'scenes': [], 'hook': []}
paras, srt = [], []
# ---- mở đầu: hai câu đọc liền, hình (va chạm, đóng băng, tua lại, quét X-quang) bám theo lời
n1 = None
for i, s in enumerate(HOOK):
    n0 = 0.15 if i == 0 else n1 + GAP
    clean, cues, n1, subs = layout(s, n0)
    tl['hook'].append({'t0': round(n0, 3), 't1': round(n1, 3), 'text': clean, 'cues': cues})
    paras.append(('Mở đầu (KÉT! Tua lại)', n0, n1, clean)); srt += subs
T_HIT, T_FRZ = 3.00, 3.25
T_PILL = tl['hook'][1]['cues']['rw']
T_RW0 = round(T_PILL + 0.30, 3); T_RW1 = round(T_RW0 + 0.80, 3)
T_SC0 = round(T_RW1 + 0.05, 3); T_SC1 = round(T_SC0 + 0.80, 3)
tl['hookT'] = {'T_HIT': T_HIT, 'T_FRZ': T_FRZ, 'T_TXT2': tl['hook'][1]['t0'], 'T_PILL': T_PILL,
               'T_RW0': T_RW0, 'T_RW1': T_RW1, 'T_SC0': T_SC0, 'T_SC1': T_SC1}
tl['hookEnd'] = T_SC1
assert tl['hook'][0]['t1'] < T_HIT + 0.3 and tl['hook'][1]['t0'] > T_FRZ
# ---- các cảnh giải: đoạn sau nối ngay đoạn trước (nghỉ GAP)
for idx, (sid, title, text, _, _) in enumerate(SCENES):
    n0 = n1 + GAP + EXTRA.get(sid, 0)
    t0 = T_SC1 if idx == 0 else n0 - LEAD
    if idx: tl['scenes'][-1]['t1'] = round(t0, 3)
    clean, cues, n1, subs = layout(text, n0)
    tl['scenes'].append({'id': sid, 'title': title, 't0': round(t0, 3), 't1': None, 'n0': round(n0, 3), 'n1': round(n1, 3), 'cues': cues})
    paras.append((title, n0, n1, clean)); srt += subs
# ---- thẻ kết: trang web mới + mã QR (vẽ trong canvas)
n0 = n1 + GAP + EXTRA['outro']
OUT0 = round(n0 - OUT_LEAD, 3)
tl['scenes'][-1]['t1'] = OUT0
clean, cues, n1, subs = layout(OUTRO, n0)
T_END = math.ceil((n1 + OUT_HOLD) * FPS) / FPS
tl['outro'] = {'t0': OUT0, 't1': round(T_END, 4), 'n0': round(n0, 3), 'n1': round(n1, 3), 'cues': cues}
paras.append(('Kết: trang web + mã QR', n0, n1, clean)); srt += subs
tl['end'] = round(T_END, 4)

fmt = lambda x: f'{int(x // 60)}:{x % 60:04.1f}'.replace('.', ',')
def srt_t(x):
    ms = int(round(x * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
open('timeline.js', 'w', encoding='utf-8').write('window.TL = ' + json.dumps(tl, ensure_ascii=False, indent=1) + ';\n')
# toàn bộ lời dẫn từ câu mở đầu đến lời kết trong MỘT file, chỉ có chữ để dán thẳng vào Vbee
open('loi-dan-tts.txt', 'w', encoding='utf-8').write('\n\n'.join(p[3] for p in paras) + '\n')
with open('moc-thoi-gian.txt', 'w', encoding='utf-8') as f:
    f.write('CÂU 10 · MÁY CÀY VƯỢT ĐỈNH DỐC — mốc đặt lời dẫn (ước lượng theo nhịp đọc Vbee ~4 âm tiết/giây)\n')
    f.write('Các đoạn đọc nối liền nhau, chỉ nghỉ khoảng 0,4 giây giữa hai đoạn.\n')
    f.write('Cách đơn giản nhất: dán cả file loi-dan-tts.txt vào Vbee thành MỘT file giọng, đặt ở 0:00,15.\n')
    f.write('Nếu giọng nhanh/chậm hơn một chút, kéo giãn/thu ngắn đoạn đó trong CapCut cho khớp mốc bên dưới.\n\n')
    for title, a, b, s in paras:
        f.write(f'[{fmt(a)} → {fmt(b)}] {title}\n{s}\n\n')
    f.write(f'Tổng thời lượng video: {fmt(T_END)}\n')
with open('cau10-video-doc.srt', 'w', encoding='utf-8') as f:
    for i, (a, b, s) in enumerate(srt, 1):
        f.write(f'{i}\n{srt_t(a)} --> {srt_t(b)}\n{s}\n\n')
print('hook', tl['hookT'])
print('outro', fmt(OUT0), '→', fmt(T_END), '| total', fmt(T_END), f'({T_END:.2f}s)', '| syllables', sum(syl(p[3]) for p in paras))
for sc in tl['scenes']:
    print(f"{sc['id']:12s} {fmt(sc['t0'])} → {fmt(sc['t1'])} ({sc['t1'] - sc['t0']:.1f}s)  lời {sc['n0']:.2f}–{sc['n1']:.2f}")
