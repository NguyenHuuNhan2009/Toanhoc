# Lồng giọng đọc (TTS) cho hai video Câu 20, khớp đúng mốc hình.
#   python3 long-tieng.py cau            → ../loi-dan-tung-cau.txt: từng câu + mốc + lời đọc đã chuẩn hoá cho máy đọc
#   <venv>/bin/python long-tieng.py doc ["Tên giọng"]
#                                        → giong/md-NN.wav, giong/lg-NN.wav bằng VieNeu-TTS (pip install vieneu, chạy trên CPU)
#   python3 long-tieng.py ghep           → đặt từng câu đúng mốc (câu dài hơn chỗ trống thì đọc nhanh lên, tối đa ×1,22),
#                                          nhạc nền tự nhỏ đi khi có giọng, trộn với hiệu ứng, ghép vào video (không nén lại hình):
#                                          ../cau20-mo-dau-long-tieng.mp4, ../cau20-loi-giai-long-tieng.mp4,
#                                          ../cau20-video-day-du-long-tieng.mp4, ../am-thanh/giong-doc*.m4a, phụ đề ../cau20-*.srt
# Cần trước: sfx.py / sfx-loi-giai.py đã sinh nhac-*.wav, sfx-*.wav; ../cau20-*-v2.mp4 (hình, chưa có giọng).
import sys, os, re, json, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); UP = os.path.join(HERE, '..')
SR = 44100
GIONG = os.environ.get('GIONG_DIR', os.path.join(HERE, 'giong'))

# ---------------------------------------------------------------- câu đọc + mốc (lấy từ kichban.py và timeline-*.js)
_src = open(os.path.join(HERE, 'kichban.py'), encoding='utf-8').read()
_ns = {'__file__': os.path.join(HERE, 'kichban.py')}; exec(_src[:_src.index("WORD = r'")], _ns)


def timeline(name):
    s = open(os.path.join(HERE, f'timeline-{name}.js'), encoding='utf-8').read()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])


# máy đọc hay đọc sai chữ cái Latin và từ viết tắt: viết lại theo cách đọc của thầy cô
SAY = [(r'\bMSB\b', 'em ét bê'), (r'\bASC\b', 'a ét xê'), (r'\bSB\b', 'ét bê'), (r'\bSC\b', 'ét xê'), (r'\bSA\b', 'ét a'),
       (r'\bAM\b', 'a em'), (r'\bMB\b', 'em bê'), (r'\bQR\b', 'kiu a'), (r'\bMENU\b', 'mê nu'), (r'\bradian\b', 'ra-đi-an'),
       (r'\bB\b', 'bê'), (r'\bC\b', 'xê'), (r'\bM\b', 'em'), (r'\bT\b', 'tê'), (r'\bA\b', 'a'), (r'\bx\b', 'ích')]


def for_tts(s):
    for a, b in SAY: s = re.sub(a, b, s)
    return s[:1].upper() + s[1:]


def lines(tag):
    P, name = (_ns['MO_DAU'], 'mo-dau') if tag == 'md' else (_ns['LOI_GIAI'], 'loi-giai')
    T = timeline(name)
    chunks = [c for sc in P['scenes'] for c in sc[3]] + list(P['outro'])
    assert len(chunks) == len(T['lines']), (tag, len(chunks), len(T['lines']))
    out = []
    for i, (c, (a, b, shown)) in enumerate(zip(chunks, T['lines'])):
        out.append(dict(id=f'{tag}-{i:02d}', cue=c[0], spoken=c[1], tts=for_tts(c[1]), shown=shown, t=a, d=b - a))
    for i, it in enumerate(out):                                     # chỗ trống của câu: tới đầu câu sau (hoặc hết video)
        it['slot'] = (out[i + 1]['t'] if i + 1 < len(out) else T['end'] - .4) - it['t']
    return out, T['end']


fmt = lambda x: f'{int(x // 60)}:{x % 60:04.1f}'.replace('.', ',')

# ---------------------------------------------------------------- 1) danh sách câu
def cmd_cau():
    with open(os.path.join(UP, 'loi-dan-tung-cau.txt'), 'w', encoding='utf-8') as f:
        f.write('CÂU 20 · LỜI ĐỌC TỪNG CÂU (đã viết lại chữ cái cho máy đọc: SB → ét bê, MENU → mê nu, x → ích ...)\n'
                'Mỗi dòng: [mốc bắt đầu trong video · chỗ trống tối đa] lời đọc. Đặt từng câu đúng mốc là khớp hình.\n\n')
        for tag, title in (('md', 'ĐOẠN MỞ ĐẦU (cau20-mo-dau)'), ('lg', 'VIDEO LỜI GIẢI (cau20-loi-giai)')):
            L, end = lines(tag)
            f.write(f'— {title}, dài {fmt(end)} —\n')
            for it in L: f.write(f'[{fmt(it["t"])} · {it["slot"]:.1f} s] {it["tts"]}\n')
            f.write('\n')
    print('đã ghi ../loi-dan-tung-cau.txt')


# ---------------------------------------------------------------- 2) đọc bằng VieNeu-TTS
def cmd_doc(voice=None):
    from vieneu import Vieneu
    os.makedirs(GIONG, exist_ok=True)
    tts = Vieneu()
    if voice is None:
        for lab, vid in tts.list_preset_voices(): print('  giọng:', lab, '|', vid)
    for tag in ('md', 'lg'):
        for it in lines(tag)[0]:
            kw = {'voice': voice} if voice else {}
            audio = tts.infer(it['tts'], **kw)
            tts.save(audio, os.path.join(GIONG, it['id'] + '.wav'))
            print(it['id'], it['tts'])
    tts.close() if hasattr(tts, 'close') else None


# ---------------------------------------------------------------- 3) ghép
def load(path, tempo=1.0):
    """Đọc wav bất kì → mono 44,1 kHz float, cắt lặng hai đầu, co giãn nhịp nếu cần (ffmpeg atempo giữ cao độ)."""
    trim = ('silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,areverse,'
            'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.06,areverse')
    af = trim + (f',atempo={tempo:.4f}' if abs(tempo - 1) > 1e-3 else '')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', af, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64)


def rd_wav(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64).reshape(-1, 2)


def wr_wav(path, x):
    x = np.clip(x, -1, 1); x = x if x.ndim == 2 else x[:, None].repeat(2, 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', path],
                   input=x.astype('<f4').tobytes(), check=True)


def env_follow(x, att=.04, rel=.35):
    """Đường bao giọng 0…1 (RMS 30 ms → cổng mềm −46…−32 dB → lên nhanh, xuống chậm)."""
    w = int(.03 * SR); p = np.convolve(x * x, np.ones(w) / w, 'same')
    db = 10 * np.log10(p + 1e-12); g = np.clip((db + 46) / 14, 0, 1); g = g * g * (3 - 2 * g)
    a, r = np.exp(-1 / (att * SR)), np.exp(-1 / (rel * SR)); out = np.empty_like(g); y = 0.0
    for i in range(0, len(g), 64):                                   # theo khối 64 mẫu cho nhanh
        v = g[i:i + 64].max(); c = a if v > y else r; y = c ** 64 * y + (1 - c ** 64) * v; out[i:i + 64] = y
    return out


def limit(x, ceil=.93):
    pk = np.abs(x).max()
    if pk <= ceil: return x
    return np.tanh(1.4 * x / pk) / np.tanh(1.4) * ceil


def build_voice(tag):
    L, end = lines(tag); N = int(round(end * SR)); v = np.zeros(N); subs = []; prev_end = 0.0; notes = []
    for it in L:
        p = os.path.join(GIONG, it['id'] + '.wav')
        y = load(p); dur = len(y) / SR
        room = it['slot'] - .08
        tempo = 1.0
        if dur > room:                                               # câu dài hơn chỗ trống: đọc nhanh lên (tối đa ×1,22)
            tempo = min(dur / room, 1.22); y = load(p, tempo); dur = len(y) / SR
        t0 = max(it['t'], prev_end + .06)                            # không chồng lên câu trước
        rms = np.sqrt(np.mean(y[np.abs(y) > .02] ** 2)) if np.any(np.abs(y) > .02) else 1
        y = y * (.16 / rms)                                          # mọi câu cùng độ to
        i0 = int(round(t0 * SR)); i1 = min(N, i0 + len(y)); v[i0:i1] += y[:i1 - i0]
        prev_end = t0 + dur; subs.append((t0, prev_end, it['shown']))
        if tempo > 1.001 or t0 > it['t'] + .01: notes.append(f'{it["id"]}: nhanh ×{tempo:.2f}, lệch {t0 - it["t"]:+.2f} s')
    return v, subs, end, notes


def mix(tag):
    v, subs, end, notes = build_voice(tag)
    mus = rd_wav(os.path.join(HERE, f'nhac-{tag}.wav')); sfx = rd_wav(os.path.join(HERE, f'sfx-{tag}.wav'))
    N = len(v); mus = mus[:N]; sfx = sfx[:N]
    g = env_follow(v)[:, None]
    out = v[:, None] * .78 + sfx * (1 - .35 * g) + mus * 1.15 * (1 - .62 * g)   # nhạc nhỏ ~ −8 dB khi có giọng
    return limit(out), v, subs, end, notes


def srt(path, subs, off=0.0):
    t = lambda x: (lambda ms: f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}')(int(round((x + off) * 1000)))
    with open(path, 'w', encoding='utf-8') as f:
        for i, (a, b, s) in enumerate(subs, 1): f.write(f'{i}\n{t(a)} --> {t(b)}\n{s}\n\n')


def cmd_ghep(out_dir=UP):
    res = {}
    for tag, name in (('md', 'mo-dau'), ('lg', 'loi-giai')):
        m, v, subs, end, notes = mix(tag)
        wr_wav(os.path.join(HERE, f'mix-{tag}-giong.wav'), m); wr_wav(os.path.join(HERE, f'giong-{tag}.wav'), v)
        res[tag] = (m, v, subs, end)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(UP, f'cau20-{name}-v2.mp4'), '-i', os.path.join(HERE, f'mix-{tag}-giong.wav'),
                        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', f'{end:.4f}',
                        os.path.join(out_dir, f'cau20-{name}-long-tieng.mp4')], check=True)
        srt(os.path.join(out_dir, f'cau20-{name}.srt'), subs)
        print(name, f'{len(subs)} câu', '·', '; '.join(notes) if notes else 'mọi câu vừa chỗ, đúng mốc')
    # bản đầy đủ: tiếng mở đầu tối dần 0,3 s cuối (như hình), nối tiếng lời giải
    mA, vA, sA, eA = res['md']; mB, vB, sB, eB = res['lg']
    fade = np.clip((eA - np.arange(len(mA)) / SR) / .3, 0, 1)[:, None]
    full = np.concatenate([mA * fade, mB]); wr_wav(os.path.join(HERE, 'mix-dd-giong.wav'), full)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(UP, 'cau20-video-day-du-v2.mp4'), '-i', os.path.join(HERE, 'mix-dd-giong.wav'),
                    '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest',
                    os.path.join(out_dir, 'cau20-video-day-du-long-tieng.mp4')], check=True)
    srt(os.path.join(out_dir, 'cau20-video-day-du.srt'), sA + [(a + eA, b + eA, s) for a, b, s in sB])
    gd = np.concatenate([vA * fade[:, 0], vB]); wr_wav(os.path.join(HERE, 'giong-dd.wav'), gd)
    os.makedirs(os.path.join(out_dir, 'am-thanh'), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(HERE, 'giong-dd.wav'), '-ac', '1', '-c:a', 'aac', '-b:a', '128k',
                    os.path.join(out_dir, 'am-thanh', 'giong-doc.m4a')], check=True)
    print('xong: 3 video lồng tiếng, phụ đề theo giọng thật, am-thanh/giong-doc.m4a')


if __name__ == '__main__':
    c = sys.argv[1] if len(sys.argv) > 1 else 'cau'
    if c == 'cau': cmd_cau()
    elif c == 'doc': cmd_doc(sys.argv[2] if len(sys.argv) > 2 else None)
    elif c == 'ghep': cmd_ghep(sys.argv[2] if len(sys.argv) > 2 else UP)
