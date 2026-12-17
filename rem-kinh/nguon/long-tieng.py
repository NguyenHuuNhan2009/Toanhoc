# Lồng tiếng video Rèm kính: giọng Vbee (dán nguyên khối loi-dan-video-tts.txt) + hai bản nhạc + hiệu ứng.
#   python3 long-tieng.py <giọng.mp3> <nhạc-1.mp3> <nhạc-2.mp3> [ra.mp4] [--bo=a-b,c-d]
#   --bo: cắt bỏ các đoạn (giây, tính trong file giọng) — vd. câu quảng cáo "Vbee.vn, giải pháp Text to Speech hàng đầu
#   Việt Nam" mà Vbee bản miễn phí chèn vào giữa bài (file giọng hiện tại: --bo=68.16-71.43,142.16-145.43).
# - Giọng: tách thành từng câu theo chỗ ngắt (im lặng), khớp 40 câu với phụ đề ../loi-dan-vbee.srt bằng quy hoạch động
#   (độ dài câu ~ số chữ, cuối câu phải có chỗ ngắt dài), rồi đặt MỖI CÂU ĐÚNG LÚC CẢNH CỦA NÓ HIỆN. Câu dài hơn chỗ trống:
#   rút ngắn chỗ ngắt trong câu, đọc nhanh lên tối đa 12 % (không đổi cao độ), còn thiếu thì lùi câu sau một chút.
# - Nhạc nền tổng hợp cũ bỏ hẳn. Nhạc 1 vào đúng phách mạnh ở cú "bùm" vào khoang xe 3D (12,6 s); nhạc 2 vào êm lúc
#   nhạc 1 hết, đoạn "drop" của nhạc 2 rơi đúng lúc vào cảnh bấm Casio; cuối video nhạc 1 trở lại rồi tắt dần.
#   Nhạc tự hạ khi có lời (sidechain), dâng lên ở chỗ nghỉ giữa các đoạn.
# - Hiệu ứng + tiếng gốc của clip mở đầu: ../am-thanh/hieu-ung.m4a (dung-video.sh sinh ra).
import sys, os, re, json, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); UP = os.path.join(HERE, '..')
SR = 44100
J = json.load(open(os.path.join(HERE, 'events-video.json')))
SC = {s[0]: s[1] for s in J['INFO']['scenes']}
T_END = J['INFO']['T_END']
BOOM = next(e['t'] for e in J['EV'] if e['type'] == 'boom')
P_CA = SC['casio']


def rd(path, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, '<f4').astype(np.float64)
    return x.reshape(-1, ch) if ch > 1 else x


def cues_srt(p):
    f = lambda s: int(s[:2]) * 3600 + int(s[3:5]) * 60 + float(s[6:].replace(',', '.'))
    out = []
    for b in open(p, encoding='utf-8').read().strip().split('\n\n'):
        L = b.split('\n'); a, c = L[1].split(' --> '); out.append((f(a), f(c), ' '.join(L[2:])))
    return out


def gaps_of(v, thr_db=-45, min_len=.18):
    blk = int(.01 * SR); n = len(v) // blk
    db = 20 * np.log10(np.sqrt((v[:n * blk].reshape(n, blk) ** 2).mean(1)) + 1e-9); sil = db < thr_db
    g = []; i = 0
    while i < n:
        if sil[i]:
            j = i
            while j < n and sil[j]: j += 1
            if (j - i) * .01 >= min_len: g.append((i * .01, j * .01))
            i = j
        else: i += 1
    return g, sil


def align(v, cues):
    """Mỗi câu phụ đề ↔ một dãy khúc nói liền nhau của file giọng."""
    g, _ = gaps_of(v); VEND = len(v) / SR
    st = [g[0][1] if g and g[0][0] < .02 else 0.0] + [b for a, b in g if a >= .02]
    en = [a for a, b in g if a >= .02] + [VEND]
    gl = [b - a for a, b in g if a >= .02]
    C, K = len(cues), len(st)
    ch = np.array([len(c[2]) for c in cues], float); rate = sum(e - s for s, e in zip(st, en)) / ch.sum()
    need = lambda s: .4 if s.strip()[-1] in '.?!…' else .2 if s.strip()[-1] in ',:;' else .15
    INF = 1e18; dp = np.full((C + 1, K + 1), INF); bk = np.zeros((C + 1, K + 1), int); dp[0][0] = 0
    for i in range(1, C + 1):
        nd = need(cues[i - 1][2])
        for k in range(i, K + 1):
            if i == C and k != K: continue
            for j in range(i - 1, k):
                if dp[i - 1][j] >= INF: continue
                ex = ch[i - 1] * rate; c = ((en[k - 1] - st[j] - ex) / max(ex, 1)) ** 2 * 10
                if k < K and gl[k - 1] < nd: c += (nd - gl[k - 1]) * 20
                if dp[i - 1][j] + c < dp[i][k]: dp[i][k] = dp[i - 1][j] + c; bk[i][k] = j
    seg = []; k = K
    for i in range(C, 0, -1):
        j = bk[i][k]; seg.append((st[j], en[k - 1])); k = j
    return seg[::-1]


def squeeze(x, maxgap=.22):
    """Rút các chỗ ngắt dài trong một câu về maxgap giây."""
    _, sil = gaps_of(x, min_len=.01); blk = int(.01 * SR); keep = np.ones(len(x), bool); i = 0; n = len(sil)
    while i < n:
        if sil[i]:
            j = i
            while j < n and sil[j]: j += 1
            if (j - i) * .01 > maxgap:
                a, b = int((i * .01 + maxgap / 2) * SR), int((j * .01 - maxgap / 2) * SR); keep[a:b] = False
            i = j
        else: i += 1
    return x[keep]


def tempo(x, f):
    if abs(f - 1) < .005: return x
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={f:.4f}',
                          '-f', 'f32le', '-'], input=x.astype('<f4').tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64)


def place_voice(v, cues, N):
    seg = align(v, cues); out = np.zeros(N); prev = -1; rep = []
    for i, ((s, e), (a, b, txt)) in enumerate(zip(seg, cues)):
        x = squeeze(v[int(s * SR):int(e * SR)])
        nxt = cues[i + 1][0] if i + 1 < len(cues) else T_END - .4
        t0 = max(a - .12, prev + .2); room = nxt - t0 - .15
        f = min(1.12, max(1.0, len(x) / SR / max(room, .1))); x = tempo(x, f)
        x *= np.clip(np.arange(len(x)) / (.004 * SR), 0, 1) * np.clip((len(x) - np.arange(len(x))) / (.01 * SR), 0, 1)
        i0 = int(t0 * SR); i1 = min(N, i0 + len(x)); out[i0:i1] += x[:i1 - i0]; prev = t0 + len(x) / SR
        rep.append((i, a, t0, f, txt))
    return out, rep


def speech_env(m, att=.04, rel=.55):
    w = 1024; n = len(m) // w; out = np.zeros(len(m))
    fr = m[:n * w].reshape(n, w); e = np.sqrt((fr ** 2).mean(1)); g = np.clip((20 * np.log10(e + 1e-9) + 50) / 20, 0, 1)
    a, r = np.exp(-w / (att * SR)), np.exp(-w / (rel * SR)); y = 0.0; gs = np.empty(n)
    for i, v in enumerate(g): c = a if v > y else r; y = c * y + (1 - c) * v; gs[i] = y
    out[:n * w] = np.repeat(gs, w); out[n * w:] = gs[-1] if n else 0
    return out


def onset_at(x, t_lo, t_hi):
    """Chỗ tiếng to vọt lên đầu tiên trong [t_lo, t_hi] (vd. 'drop' của nhạc)."""
    m = x.mean(1); blk = int(.01 * SR); seg = m[int(t_lo * SR):int(t_hi * SR)]; n = len(seg) // blk
    db = 20 * np.log10(np.sqrt((seg[:n * blk].reshape(n, blk) ** 2).mean(1)) + 1e-9)
    d = np.convolve(db, np.ones(5) / 5, 'same'); i = int(np.argmax(np.diff(d)))
    return t_lo + (i + 1) * .01


def beat_phase(x, bpm_lo, bpm_hi):
    hop = 512; m = x.mean(1); n = len(m) // hop
    S = np.abs(np.fft.rfft(m[:n * hop].reshape(n, hop) * np.hanning(hop), axis=1))
    fl = np.r_[0, np.maximum(np.diff(np.log(S + 1e-6), axis=0), 0).sum(1)]; fr = SR / hop; best = (-1, 0, 0)
    for bpm in np.arange(bpm_lo, bpm_hi, .02):
        p = 60 / bpm * fr
        for ph in np.arange(0, p, .5):
            s = fl[(ph + np.arange(0, (len(fl) - ph) / p) * p).astype(int)].mean()
            if s > best[0]: best = (s, bpm, ph / fr)
    return best[1], best[2]


def lay(dst, x, at, a=0.0, b=None, fi=.02, fo=.02):
    """Đặt đoạn x[a:b] (giây) vào dst từ giây 'at', có lên/xuống dần."""
    b = len(x) / SR if b is None else b; y = x[int(a * SR):int(b * SR)].copy(); n = len(y); t = np.arange(n) / SR
    y *= (np.clip(t / max(fi, 1e-3), 0, 1) * np.clip((n / SR - t) / max(fo, 1e-3), 0, 1))[:, None]
    i0 = int(at * SR); i1 = min(len(dst), i0 + n); dst[i0:i1] += y[:i1 - i0]


def cut(v, ranges):
    keep = np.ones(len(v), bool)
    for a, b in ranges: keep[int(a * SR):int(b * SR)] = False
    return v[keep]


def main(vp, m1p, m2p, out, bo=()):
    sfx = rd(os.path.join(UP, 'am-thanh', 'hieu-ung.m4a')); N = int(round(T_END * SR)); sfx = np.pad(sfx, ((0, max(0, N - len(sfx))), (0, 0)))[:N]
    cues = cues_srt(os.path.join(UP, 'loi-dan-vbee.srt'))
    v = rd(vp, 1); v = cut(v, bo); v /= np.abs(v).max()
    voc, rep = place_voice(v, cues, N)
    late = [(i, t0 - a) for i, a, t0, f, _ in rep if t0 - a > .05]; fast = [(i, f) for i, a, t0, f, _ in rep if f > 1.005]
    m1, m2 = rd(m1p), rd(m2p)
    for m in (m1, m2): m /= np.sqrt((m ** 2).mean()) / .3        # cùng độ to (RMS ≈ −10,5 dBFS)
    bpm1, ph1 = beat_phase(m1[:int(20 * SR)], 112, 122)
    drop = onset_at(m2, 55, 70)
    mus = np.zeros((N, 2)); L1, L2 = len(m1) / SR, len(m2) / SR
    a1 = BOOM - ph1                                              # phách đầu của nhạc 1 rơi đúng cú "bùm"
    a2 = P_CA - drop                                             # "drop" của nhạc 2 rơi đúng lúc vào cảnh Casio
    lay(mus, m1, a1, 0, min(L1, a2 + 2.2 - a1), fi=.03, fo=2.2)
    lay(mus, m2, a2, 0, L2, fi=1.5, fo=2.5)
    a3 = a2 + L2 - 2.5; o3 = L1 - (T_END + .3 - a3)              # cuối video: nhạc 1 trở lại, hết bài đúng lúc hết video
    lay(mus, m1, a3, max(0, o3), L1, fi=2.5, fo=1.8)
    t = np.arange(N) / SR
    fade_end = np.clip((T_END - t) / 1.8, 0, 1)[:, None]
    g = speech_env(voc)[:, None]
    # mức nhạc: lúc có lời hạ sâu (giọng đè rõ lên lời hát của nhạc), chỗ nghỉ dâng lên; cú "bùm" mở màn to hơn chút
    lvl = 10 ** (np.interp(g[:, 0], [0, 1], [-9.0, -21.0]) / 20)[:, None]
    punch = 1 + .5 * np.clip(1 - np.abs(t - (BOOM + .5)) / 1.0, 0, 1)[:, None]
    mix = np.stack([voc, voc], 1) * 1.0 + sfx * 1.0 * (1 - .35 * g) + mus * lvl * punch * fade_end
    pk = np.abs(mix).max(); mix = np.tanh(1.2 * mix / pk) / np.tanh(1.2) * .93 if pk > .93 else mix
    tmp = os.path.join(HERE, 'mix-long-tieng.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', tmp],
                   input=mix.astype('<f4').tobytes(), check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(UP, 'rem-kinh-video.mp4'), '-i', tmp, '-map', '0:v', '-map', '1:a',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out], check=True)
    print(f'nhạc 1: {bpm1:.1f} BPM, vào {a1:.2f} s (phách đầu {BOOM:.2f} s) | nhạc 2 vào {a2:.2f} s, drop {drop:.2f} s → {P_CA:.2f} s | '
          f'nhạc 1 trở lại {a3:.2f} s (từ giây {max(0, o3):.2f} của bài)')
    print('câu đọc nhanh hơn:', ', '.join(f'{i}×{f:.2f}' for i, f in fast) or 'không')
    print('câu lùi so với hình:', ', '.join(f'{i}+{d:.2f}s' for i, d in late) or 'không')
    print(f'đỉnh trộn {20 * np.log10(np.abs(mix).max()):.1f} dBFS → {out}')
    with open(os.path.join(HERE, 'long-tieng-moc.txt'), 'w', encoding='utf-8') as fo:
        for i, a, t0, f, txt in rep: fo.write(f'{i + 1:2d}  hình {a:7.2f}  giọng {t0:7.2f}  ×{f:.2f}  {txt}\n')


if __name__ == '__main__':
    ar = [a for a in sys.argv[1:] if not a.startswith('--bo=')]
    bo = [tuple(map(float, r.split('-'))) for a in sys.argv[1:] if a.startswith('--bo=') for r in a[5:].split(',') if r]
    main(*ar[:3], ar[3] if len(ar) > 3 else os.path.join(UP, 'rem-kinh-video-long-tieng.mp4'), bo)
