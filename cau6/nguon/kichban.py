# Xuất lời dẫn đoạn mở đầu từ events.json (do render.js xuất, mốc lấy từ LINES trong mo-dau.js):
#   python3 kichban.py events.json <thư_mục_ra>
# → loi-dan-mo-dau-tts.txt (dán thẳng vào Vbee), moc-thoi-gian-mo-dau.txt, cau6-mo-dau.srt
import sys, json, os

J = json.load(open(sys.argv[1]))
OUT = sys.argv[2] if len(sys.argv) > 2 else '.'
LINES = J['INFO']['LINES']
END = J['INFO']['T_END']
TAGS = ['Hỏi + nón rơi xuống', 'RẮC! Thủng', 'Nón bè', 'Nón cao', 'Câu hỏi chốt', 'Ba lựa chọn', 'Mã QR → lời giải']
SUB = ['Cốc cao 10 cm, úp nón cao 10 cm lên — vừa khít không?', 'RẮC! Thủng luôn!', 'Nón bè: 804 cm³ — phí quá!', 'Nón cao: 335 cm³.',
       'Vậy nón NHỎ NHẤT úp vừa khít là bao nhiêu?', '262, 283 hay 284 cm³?', 'Quét mã QR để tự tay úp nón trên mô phỏng 3D. Lời giải ngay sau đây!']  # phụ đề hiển thị (số viết bằng chữ số)


def ts(t, sep=','):
    m, s = divmod(t, 60)
    return '%d:%04.1f' % (m, s) if sep == 'mm' else '00:%02d:%02d%s%03d' % (int(m), int(s), sep, round((s - int(s)) * 1000))


with open(os.path.join(OUT, 'loi-dan-mo-dau-tts.txt'), 'w', encoding='utf-8') as f:
    f.write('\n\n'.join(l[2] for l in LINES) + '\n')
with open(os.path.join(OUT, 'moc-thoi-gian-mo-dau.txt'), 'w', encoding='utf-8') as f:
    f.write('CÂU 6 · ĐOẠN MỞ ĐẦU — mốc đặt lời dẫn (nhịp đọc Vbee khoảng 4 âm tiết/giây)\n')
    f.write('Dán cả file loi-dan-mo-dau-tts.txt vào Vbee thành MỘT file giọng, đặt ở 0:00,1.\n')
    f.write('Nếu giọng nhanh/chậm hơn, kéo giãn từng đoạn trong CapCut cho khớp mốc bên dưới.\n\n')
    for (a, b, s), tag in zip(LINES, TAGS):
        f.write('[%s → %s] %s\n%s\n\n' % (ts(a, 'mm').replace('.', ','), ts(b, 'mm').replace('.', ','), tag, s))
    f.write('Tổng thời lượng đoạn mở đầu: %s\n' % ts(END, 'mm').replace('.', ','))
with open(os.path.join(OUT, 'cau6-mo-dau.srt'), 'w', encoding='utf-8') as f:
    for i, ((a, b, s), sub) in enumerate(zip(LINES, SUB), 1):
        f.write('%d\n%s --> %s\n%s\n\n' % (i, ts(a), ts(b), sub))
print('đã ghi lời dẫn, mốc thời gian, phụ đề vào', OUT)
