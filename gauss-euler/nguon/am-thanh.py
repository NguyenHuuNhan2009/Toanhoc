# Gauss vs Euler · tổng hợp NHẠC NỀN + HIỆU ỨNG ÂM THANH (48,5 s) bằng numpy, không dùng mẫu âm có bản quyền.
# python3 am-thanh.py [thư_mục_ra]   → nhac-nen.wav, hieu-ung.wav, am-thanh-tron.wav
# Mốc lấy từ timeline.json (beats của từng shot + quay_cham), nên đổi mốc ở đó là tiếng tự khớp lại.
# Nhịp 120 BPM (1 phách = 0,5 s, 1 ô nhịp = 2 s). Diễn tiến cảm xúc theo mục 9 của master prompt:
#   0–6 piano + gió + chim · 6–11 bass vào · 11–17 trống + violin tăng nhịp · 17–24 trầm mạnh (bàn tay)
#   24–31 xoay vòng điện tử + bass impact · 31–38 dàn nhạc lên cao trào · 38–44 dàn nhạc + hợp xướng
#   44–48,5 chỉ còn piano và gió. Ba đoạn quay chậm: nhạc bị bóp trầm (nghe như dưới nước) rồi bật lại.
# Bộ lọc fftfilt / tvbp và các hàm tt, ad, fade, put… cùng kiểu với cau20/nguon/sfx.py.
import sys, json, wave, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else HERE
TL = json.load(open(os.path.join(HERE, 'timeline.json'), encoding='utf-8'))
SR = 44100
DUR = TL['thoi_luong']
N = int(round(SR * DUR))
rng = np.random.default_rng(1777)          # năm sinh Gauss
MUS = np.zeros((N, 2))
SFX = np.zeros((N, 2))
AMB = np.zeros((N, 2))                     # nền môi trường (gió, biển, chim, lá) — gộp vào hiệu ứng khi xuất
B = {}                                     # B['3.song'] = 13.9 …
for s in TL['shots']:
    for b in s['beats']:
        B[f"{s['id']}.{b['k']}"] = b['t']
SLOW = [(q['t0'], q['t1']) for q in TL['quay_cham']]
BEAT = .5
BAR = 2.0


# ---------------------------------------------------------------- công cụ
def fftfilt(x, lo=None, hi=None, order=2):
    """Lọc pha-0 bằng FFT (thông cao lo / thông thấp hi)."""
    n = len(x)
    M = 1 << int(np.ceil(np.log2(n + 4096)))
    X = np.fft.rfft(x, M)
    f = np.fft.rfftfreq(M, 1 / SR)
    H = np.ones_like(f)
    if hi is not None:
        H /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo is not None:
        H /= np.sqrt(1 + (lo / np.maximum(f, 1e-6)) ** (2 * order))
    return np.fft.irfft(X * H, M)[:n]


def tvbp(x, fc, bw=.5):
    """Lọc dải thông có tần số giữa thay đổi theo thời gian (fc: mảng theo mẫu), bw tính bằng quãng tám."""
    n = len(x); W = 1024; hop = 256
    win = np.hanning(W)
    xp = np.concatenate([np.zeros(W), x, np.zeros(2 * W)])
    y = np.zeros_like(xp); nm = np.zeros_like(xp)
    lf = np.log2(np.maximum(np.fft.rfftfreq(W, 1 / SR), 1))
    for s in range(0, n + W, hop):
        c = fc[int(np.clip(s - W // 2, 0, n - 1))]
        H = np.exp(-.5 * ((lf - np.log2(c)) / bw) ** 2)
        y[s:s + W] += np.fft.irfft(np.fft.rfft(xp[s:s + W] * win) * H, W) * win
        nm[s:s + W] += win ** 2
    return (y / np.maximum(nm, 1e-3))[W:W + n]


def formant(x, peaks):
    """Lọc cộng hưởng tĩnh (giọng hát): peaks = [(tần số, độ rộng quãng tám, biên độ)]."""
    n = len(x)
    M = 1 << int(np.ceil(np.log2(n + 4096)))
    f = np.maximum(np.fft.rfftfreq(M, 1 / SR), 1)
    lf = np.log2(f)
    H = sum(a * np.exp(-.5 * ((lf - np.log2(fc)) / bw) ** 2) for fc, bw, a in peaks)
    return np.fft.irfft(np.fft.rfft(x, M) * H, M)[:n]


def tt(d):
    return np.arange(int(d * SR)) / SR


def noise(n):
    return rng.standard_normal(n)


def osc(fr):
    return np.sin(2 * np.pi * np.cumsum(fr) / SR)


def ad(t, a, d):
    return np.where(t < a, t / a, np.exp(-(t - a) / d))


def fade(t, d, fi, fo):
    return np.clip(t / fi, 0, 1) * np.clip((d - t) / fo, 0, 1)


def norm(x):
    m = np.abs(x).max()
    return x / m if m > 0 else x


def stereo(x, pan):
    if x.ndim == 2:
        return x
    a = (np.clip(pan, -1, 1) + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * np.sqrt(2)


def put(t0, x, gain=1.0, pan=0.0, buf=None):
    buf = SFX if buf is None else buf
    st = stereo(x, pan) * gain
    nf = min(len(st) // 4, int(.012 * SR))
    if nf > 1:
        st = st.copy(); st[-nf:] *= np.linspace(1, 0, nf)[:, None]
    i0 = int(round(t0 * SR))
    if i0 < 0:
        st = st[-i0:]; i0 = 0
    i1 = min(N, i0 + len(st))
    if i1 > i0:
        buf[i0:i1] += st[:i1 - i0]


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def saw(f, t, vib=0.0, vr=5.2, det=0.0, ph0=None):
    """Sóng răng cưa cộng hài (không răng cưa giả), có rung (vib: tỉ lệ) và lệch cao độ (det: cent)."""
    f = f * 2 ** (det / 1200)
    fr = f * (1 + vib * np.sin(2 * np.pi * vr * t + rng.uniform(0, 6.28)))
    ph = 2 * np.pi * np.cumsum(fr) / SR + (rng.uniform(0, 6.28) if ph0 is None else ph0)
    nh = int(max(1, min(48, 11000 / f)))
    return sum(np.sin(k * ph) / k for k in range(1, nh + 1)) * .6


def env_adsr(t, d, a, r):
    """Mở a giây, giữ tới d, nhả r giây (t chạy tới d + r)."""
    return np.clip(t / a, 0, 1) * np.where(t < d, 1, np.clip(1 - (t - d) / r, 0, 1))


def reverb(st, dur=2.2, pre=.02, damp=4500, seed=3):
    """Vang: chập với nhiễu suy giảm hàm mũ (hai kênh lệch nhau) qua FFT."""
    g = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros_like(st)
    for c in range(2):
        ir = g.standard_normal(n) * np.exp(-t / (dur / 6.9))
        ir = fftfilt(ir, hi=damp) * (t > pre)
        ir /= np.sqrt((ir ** 2).sum())
        M = 1 << int(np.ceil(np.log2(len(st) + n)))
        out[:, c] = np.fft.irfft(np.fft.rfft(st[:, c], M) * np.fft.rfft(ir, M), M)[:len(st)]
    return out


def env_at(points, n=N):
    """Đường bao theo mốc [(t, giá trị), …] nội suy tuyến tính trên toàn bộ thời lượng."""
    ts, vs = zip(*points)
    return np.interp(np.arange(n) / SR, ts, vs)


# ---------------------------------------------------------------- nhạc cụ
def piano(m, d=1.6, vel=.7):
    f = mtof(m); t = tt(d + .35); Bc = .00035
    x = np.zeros(len(t))
    for k in range(1, 11):
        fk = f * k * np.sqrt(1 + Bc * k * k)
        if fk > 12000:
            break
        dc = (2.8 if m < 60 else 1.9) / (1 + .45 * k)
        x += (vel ** (.3 * k)) / k ** 1.15 * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * ad(t, .002, dc)
    x += .05 * vel * fftfilt(noise(len(t)), lo=800, hi=5000) * np.exp(-t / .006)
    return x * np.clip((d + .35 - t) / .35, 0, 1) * .55


def pad(ms, d, a=.6, r=.9, bright=2200, voices=5, vib=.004):
    t = tt(d + r); x = np.zeros((len(t), 2))
    for m in ms:
        for v in range(voices):
            dt = (v - (voices - 1) / 2) * 7
            s = saw(mtof(m), t, vib=vib, det=dt)
            pan = (v / max(1, voices - 1)) * 1.6 - .8
            x += stereo(s, pan) / voices
    for c in range(2):
        x[:, c] = fftfilt(x[:, c], hi=bright)
    return x * env_adsr(t, d, a, r)[:, None] / max(1, len(ms)) ** .5


def stacc(m, d=.16, vel=1.0):
    t = tt(d + .12)
    x = sum(saw(mtof(m), t, det=c) for c in (-9, 0, 8)) / 3
    x = fftfilt(x, lo=380, hi=3800)
    return x * ad(t, .008, .07) * vel


def brass(ms, d, a=.12, r=.5, bright=2600):
    t = tt(d + r); out = np.zeros(len(t))
    for m in ms:
        s = sum(saw(mtof(m), t, vib=.003, det=c) for c in (-6, 5)) / 2
        dark, lit = fftfilt(s, hi=550), fftfilt(s, hi=bright)
        e = np.clip(t / (a * 2.2), 0, 1) ** .7
        out += dark * (1 - e) + lit * e
    return out * env_adsr(t, d, a, r) / max(1, len(ms)) ** .5


VOW = {'a': [(800, .12, 1), (1150, .12, .55), (2900, .1, .25), (3900, .1, .12)],
       'o': [(450, .12, 1), (800, .12, .5), (2830, .1, .15), (3800, .1, .08)]}


def choir(ms, d, vow='a', a=.5, r=1.2):
    t = tt(d + r); out = np.zeros((len(t), 2))
    for m in ms:
        for v in range(4):
            s = saw(mtof(m), t, vib=.006, vr=4.6 + v * .3, det=(v - 1.5) * 9)
            s = formant(s, VOW[vow])
            out += stereo(s, v / 3 * 1.4 - .7) / 4
    return out * env_adsr(t, d, a, r)[:, None] / max(1, len(ms)) ** .5


def taiko(f0=95, d=.7, hard=1.0):
    t = tt(d)
    fr = f0 * (.6 + .4 * np.exp(-t / .05))
    x = osc(fr) * np.exp(-t / (.22 * d / .7)) + .3 * osc(fr * 1.6) * np.exp(-t / .08)
    x += hard * .35 * fftfilt(noise(len(t)), hi=1600) * np.exp(-t / .02)
    return norm(x)


def timpani(m, d=1.6):
    f = mtof(m); t = tt(d)
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / dc) for r, a, dc in
            [(1, 1, .9), (1.5, .5, .55), (1.99, .35, .4), (2.44, .2, .25)])
    x += .4 * fftfilt(noise(len(t)), hi=900) * np.exp(-t / .03)
    return norm(x)


def snare_roll(d, crescendo=True):
    t = tt(d); hits = np.zeros(len(t))
    k = 0; tk = 0.0
    while tk < d:
        i = int(tk * SR)
        if i < len(t):
            hits[i] = (.3 + .7 * (tk / d if crescendo else 1)) * rng.uniform(.8, 1)
        k += 1; tk = k * .0625
    body = np.convolve(hits, fftfilt(noise(int(.09 * SR)), lo=1200, hi=7000) * np.exp(-tt(.09) / .025), 'same')
    return norm(body)


def sub_boom(d=2.2, f0=72, f1=27):
    t = tt(d)
    fr = f1 + (f0 - f1) * np.exp(-t / .18)
    x = np.tanh(1.6 * osc(fr) * np.exp(-t / (d / 3.2)))
    x += .45 * fftfilt(noise(len(t)), hi=380) * np.exp(-t / .09)
    return norm(x)


def arp_note(m, d=.11, cutoff=2400):
    t = tt(d + .05)
    sq = np.sign(np.sin(2 * np.pi * mtof(m) * t)) * .5 + saw(mtof(m) * 1.003, t) * .5
    return fftfilt(sq, hi=cutoff) * ad(t, .004, .07)


def shelf(x, fc, db, high=True):
    """Kệ EQ mềm: tăng/giảm db (dB) phía trên (high) hoặc dưới fc."""
    n = len(x)
    M = 1 << int(np.ceil(np.log2(n + 4096)))
    f = np.maximum(np.fft.rfftfreq(M, 1 / SR), 1)
    r = (f / fc) ** 2 if high else (fc / f) ** 2
    H = 10 ** (db / 20 * r / (1 + r))
    return np.fft.irfft(np.fft.rfft(x, M) * H, M)[:n]


def s_crash(d=2.6):
    t = tt(d)
    x = fftfilt(noise(len(t)), lo=3500) * np.exp(-t / (d / 3.5))
    x += .5 * sum(np.sin(2 * np.pi * rng.uniform(3000, 9500) * t + rng.uniform(0, 6.28)) * np.exp(-t / rng.uniform(.3, 1.1)) for _ in range(24)) / 6
    return norm(x * ad(t, .002, 10))


def s_hat(open_=False):
    t = tt(.25 if open_ else .06)
    return norm(fftfilt(noise(len(t)), lo=7000) * np.exp(-t / (.08 if open_ else .014)))


def s_cym_swell(d=1.0):
    t = tt(d); p = t / d
    return norm(fftfilt(noise(len(t)), lo=3000) * p ** 2.5 * fade(t, d, .05, .015))


# ---------------------------------------------------------------- hiệu ứng
def s_whoosh(d=.6, f0=260, f1=2600, pan0=-.6, pan1=.6, peak=.42):
    t = tt(d); p = t / d
    fc = f0 * (f1 / f0) ** np.sin(np.pi * np.clip(p / (2 * peak), 0, .5) + np.pi * np.clip((p - peak) / (2 * (1 - peak)), 0, .5))
    env = np.where(p < peak, (p / peak) ** 1.6, ((1 - p) / (1 - peak)) ** 1.4)
    x = norm(tvbp(noise(len(t)), fc, .55) * env)
    return stereo(x, pan0 + (pan1 - pan0) * p)


def s_riser(d, f0=300, f1=6500):
    t = tt(d + .05); p = np.clip(t / d, 0, 1)
    x = norm(tvbp(noise(len(t)), f0 * (f1 / f0) ** p, .5)) * p ** 2.2
    x += .35 * osc(160 * 4 ** p) * p ** 2.6
    return norm(x * fade(t, d + .05, .05, .06))


def s_reverse_swell(d):
    t = tt(d); p = t / d
    x = fftfilt(noise(len(t)), lo=900, hi=9000) * p ** 3
    x += .5 * np.sin(2 * np.pi * 220 * t * (1 + p)) * p ** 4
    return norm(x * fade(t, d, .05, .02))


CRY = [1, 2.76, 5.40, 8.93]


def s_crystal(f=2093, d=1.0, bright=1.0):
    t = tt(d)
    x = sum(a * np.sin(2 * np.pi * f * r * t + rng.uniform(0, 6.28)) * np.exp(-t / (dc * d)) for r, a, dc in
            zip(CRY, [1, .5 * bright, .28 * bright, .14 * bright], [.5, .28, .16, .09]))
    x += .25 * fftfilt(noise(len(t)), lo=5000) * np.exp(-t / .004)
    return norm(x)


def s_crystal_form(d=1.2, f0=900, f1=3600, k=22, pan=0.0):
    """Tinh thể kết lại: nhiều hạt trong vắt cao dần."""
    out = np.zeros((int((d + .6) * SR), 2))
    for j in range(k):
        o = d * (j / k) ** .8 + rng.uniform(0, .03)
        f = f0 * (f1 / f0) ** (j / k) * rng.uniform(.97, 1.03)
        g = s_crystal(f, .5, .6) * (.4 + .6 * j / k)
        i0 = int(o * SR); seg = stereo(g, pan + rng.uniform(-.5, .5))
        out[i0:i0 + len(seg)] += seg[:len(out) - i0]
    return out / np.abs(out).max()


def s_grind(d=1.2, f=55):
    """Khối pha lê khổng lồ chuyển động: gầm trầm + rạn lạo xạo."""
    t = tt(d)
    x = np.tanh(2 * (osc(f * (1 + .08 * np.sin(2 * np.pi * 1.3 * t))) + .5 * osc(f * 1.51)))
    grit = fftfilt(noise(len(t)), lo=1800, hi=6000) * (np.abs(fftfilt(noise(len(t)), hi=18)) > 1.2)
    return norm((fftfilt(x, hi=500) + .25 * grit) * fade(t, d, .15, .4))


def s_crack(d=.9):
    t = tt(d); x = np.zeros(len(t))
    for j in range(14):
        o = int(rng.uniform(0, .35) * SR)
        g = fftfilt(noise(int(.03 * SR)), lo=2500) * np.exp(-tt(.03) / .006)
        x[o:o + len(g)] += g[:len(x) - o] * rng.uniform(.4, 1)
    ring = sum(np.sin(2 * np.pi * f * t) * np.exp(-t / .35) for f in (3150, 4420, 5830)) * .15
    return norm(x + ring)


def s_shatter(d=1.6, pan=0.0):
    out = np.zeros((int((d + .5) * SR), 2))
    for j in range(60):
        o = d * rng.uniform(0, 1) ** 1.8
        f = rng.uniform(2500, 8000) * (1 - .4 * o / d)
        g = s_crystal(f, .35, .8) * (1 - o / d) ** 1.5
        i0 = int(o * SR); seg = stereo(g, pan + rng.uniform(-.9, .9))
        out[i0:i0 + len(seg)] += seg[:len(out) - i0]
    t = np.arange(len(out)) / SR
    sh = fftfilt(noise(len(out)), lo=4000) * np.exp(-t / .5) * .2
    out += sh[:, None]
    return out / np.abs(out).max()


def s_ring_hum(d=1.6, f=110, rot=1.2, bright=1.0):
    """Vòng năng lượng quay: hai âm lệch nhau + nhiễu dải hẹp, quay vòng trái ↔ phải."""
    t = tt(d)
    x = osc(np.full(len(t), f)) + .7 * osc(np.full(len(t), f * 1.007)) + .4 * osc(np.full(len(t), f * 2.01))
    x += bright * .3 * tvbp(noise(len(t)), 1400 * 2 ** np.sin(2 * np.pi * rot * t), .3)
    x = norm(x) * fade(t, d, .25, .5)
    pan = np.sin(2 * np.pi * rot * t) * .8
    return stereo(x, pan)


def s_bell(f=440, d=3.0, metal=1.0):
    t = tt(d)
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / (dc * d)) for r, a, dc in
            [(1, 1, .45), (2.0, .6, .3), (2.4, .45 * metal, .22), (3.0, .3, .18), (4.2, .2 * metal, .12), (5.4, .12, .08)])
    return norm(x * ad(t, .003, 10))


def s_zap(d=.7, f0=3200, f1=180):
    t = tt(d); p = t / d
    fr = f0 * (f1 / f0) ** p
    x = osc(fr * (1 + .3 * np.sin(2 * np.pi * 70 * t))) * (1 - p) ** 1.2
    x += .4 * fftfilt(noise(len(t)), lo=2000) * np.exp(-t / .08)
    return norm(x)


def s_explosion(d=4.0):
    t = tt(d)
    body = fftfilt(noise(len(t)), hi=900) * np.exp(-t / .9)
    crack = fftfilt(noise(len(t)), lo=1500, hi=9000) * np.exp(-t / .25)
    x = .9 * norm(body) + .45 * norm(crack) + .9 * np.concatenate([sub_boom(3.0, 80, 24), np.zeros(max(0, len(t) - int(3.0 * SR)))])[:len(t)]
    return norm(x * fade(t, d, .004, 1.2))


def s_heart():
    t = tt(.5)
    return norm(osc(52 + 30 * np.exp(-t / .03)) * np.exp(-t / .09))


def s_chime_note(m, d=2.2):
    t = tt(d)
    f = mtof(m)
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / dc) for r, a, dc in [(1, 1, 1.4), (2, .4, .7), (3, .2, .4), (4.07, .12, .25)])
    return norm(x * ad(t, .002, 10))


def s_bird():
    d = rng.uniform(.08, .16); t = tt(d)
    f0 = rng.uniform(2800, 4200)
    fr = f0 * (1 + .35 * np.sin(2 * np.pi * rng.uniform(18, 34) * t)) * (1 + rng.uniform(-.3, .3) * t / d)
    return osc(fr) * np.sin(np.pi * t / d) ** 2


# ---------------------------------------------------------------- MÔI TRƯỜNG (gió, biển, chim, lá)
def ambience():
    n = N; t = np.arange(n) / SR
    # gió: nhiễu thông thấp, nhấp nhô chậm; mạnh lên ở vách đá (31–44), dịu ở cuối
    wind = np.stack([fftfilt(noise(n), lo=120, hi=700), fftfilt(noise(n), lo=120, hi=700)], 1)
    gust = .55 + .45 * np.sin(2 * np.pi * t / 5.3) * np.sin(2 * np.pi * t / 2.1 + 1)
    lvl = env_at([(0, .55), (6, .5), (11, .35), (31, .35), (31.5, 1.0), (38, .9), (44, .55), (48.5, .45)])
    AMB[:] += wind / np.abs(wind).max() * (gust * lvl)[:, None] * .16
    # sóng biển: nhiễu thông thấp, mỗi con sóng ~5,5 s, lệch hai kênh
    for c, ph in ((0, 0), (1, 1.7)):
        sw = fftfilt(noise(n), lo=150, hi=1100)
        e = (np.sin(2 * np.pi * t / 5.6 + ph) * .5 + .5) ** 2.2 * .8 + .2
        AMB[:, c] += norm(sw) * e * env_at([(0, .1), (17, .14), (31, .22), (44, .12), (48.5, .12)])
    # lá rung (vườn táo): dải 3–7 kHz lấm tấm
    lv = fftfilt(noise(n), lo=2800, hi=7500) * np.abs(fftfilt(noise(n), hi=6)) ** 1.5
    AMB[:] += stereo(norm(lv), .3) * env_at([(0, .05), (11, .04), (12, 0), (44, 0), (44.6, .04), (48.5, .05)])[:, None]
    # chim hót: 0–6 s và 44,6–48,5 s
    for t0, t1, k in ((0.2, 5.8, 9), (45.0, 48.2, 5)):
        for _ in range(k):
            tb = rng.uniform(t0, t1); pan = rng.uniform(-.8, .8)
            for j in range(rng.integers(2, 5)):
                put(tb + j * rng.uniform(.1, .17), s_bird(), .05, pan, AMB)


# ---------------------------------------------------------------- NHẠC
CH = {
    'Dmaj9': [50, 57, 66, 69, 73, 76], 'Gmaj7': [50, 59, 66, 67, 71, 74], 'Dmaj7': [50, 57, 61, 66, 69],
    'Dm': [62, 65, 69], 'Bb': [58, 62, 65], 'F': [60, 65, 69], 'C': [60, 64, 67], 'Gm': [62, 67, 70], 'A': [61, 64, 69],
    'Asus': [62, 64, 69],
}
ROOT = {'Dm': 38, 'Bb': 34, 'F': 41, 'C': 36, 'Gm': 43, 'A': 33, 'Asus': 33, 'Dmaj9': 38, 'Gmaj7': 43, 'Dmaj7': 38}
# hòa âm theo ô nhịp (thời điểm bắt đầu, hợp âm)
PROG = [(0, 'Dmaj9'), (2, 'Gmaj7'), (4, 'Dmaj9'), (6, 'Dm'), (8, 'Bb'), (10, 'Dm'),
        (11, 'Dm'), (13, 'Bb'), (15, 'F'), (16, 'C'),
        (17, 'Dm'), (19, 'Gm'), (21, 'Bb'), (23, 'A'),
        (24, 'Dm'), (26, 'Bb'), (28, 'F'), (30, 'C'),
        (31, 'Dm'), (33, 'Bb'), (35, 'F'), (37, 'C'),
        (38, 'Dm'), (40, 'Bb'), (42, 'Asus'), (43.3, 'Dm'),
        (44, 'Dmaj7'), (46, 'Gmaj7'), (47.5, 'Dmaj9')]


def chord_at(t):
    c = PROG[0][1]
    for t0, name in PROG:
        if t >= t0 - 1e-6:
            c = name
    return c


def music():
    # --- 0–6: piano rải hợp âm (móc đơn nhẹ), nghỉ ở khoảnh khắc im lặng 3,2–3,6
    pat = [0, 1, 2, 3, 4, 5, 4, 2]
    for i in range(24):
        tb = i * .25
        if B['1.lang'] - .05 <= tb < B['1.cu-gauss']:
            continue
        notes = CH[chord_at(tb)]
        m = notes[pat[i % 8] % len(notes)] + (12 if i % 8 in (4, 5) else 0)
        put(tb, piano(m, 1.4, .45 + .1 * (i % 4 == 0)), .5, (m - 66) / 30, MUS)
    put(B['1.lang'], piano(81, 2.4, .35), .32, .2, MUS)                 # một nốt treo trong im lặng
    put(3.0, pad([62, 69, 74], 3.0, a=1.2, r=1.2, bright=1500), .08, 0, MUS)
    # --- 6–11: bass vào (Rê trầm), dây trầm hồi hộp, piano quãng tám trầm mỗi ô nhịp
    put(6.0, pad([38, 45], 5.0, a=.8, r=.6, bright=500, voices=3), .32, 0, MUS)
    for t0, name, d in ((6, 'Dm', 2), (8, 'Bb', 2), (10, 'Dm', 1)):
        put(t0, pad(CH[name], d, a=.5, r=.5, bright=1400), .13, 0, MUS)
        put(t0, piano(ROOT[name], 1.9, .7) + piano(ROOT[name] + 12, 1.9, .6), .35, -.1, MUS)
    put(B['2.day-tay'], s_riser(B['2.va-cham'] - B['2.day-tay'], 300, 4000), .2, 0, MUS)
    for i in range(int((11 - B['2.tang-nhip']) / .125)):              # móc kép tăng nhịp
        tb = B['2.tang-nhip'] + i * .125
        put(tb, stacc(62 + (12 if i % 4 == 0 else 0), .1, .5 + .5 * i / 8), .12, -.3, MUS)
    # --- 11–17: trống taiko + violin móc kép
    tpat = [1, 0, 0, .6, 0, 0, .8, 0, 1, 0, .5, 0, .8, 0, .6, .4]      # móc kép trong một ô nhịp
    for i in range(int(6 / .125)):
        tb = 11 + i * .125; a = tpat[i % 16]
        if a:
            put(tb, taiko(92 if i % 8 == 0 else 120, .6), .3 * a, -.15 + .3 * (i % 2), MUS)
    for i in range(int(6 / .125)):
        tb = 11 + i * .125; ch = CH[chord_at(tb)]
        m = [ch[0], ch[1], ch[2], ch[0] + 12][i % 4]
        put(tb, stacc(m + 12, .1, .8 + .2 * (i % 4 == 0)), .1, .35, MUS)
    for t0, name, d in ((11, 'Dm', 2), (13, 'Bb', 2), (15, 'F', 1), (16, 'C', 1)):
        put(t0, pad(CH[name], d, a=.15, r=.3, bright=2600), .14, 0, MUS)
        put(t0, pad([ROOT[name]], d, a=.05, r=.2, bright=400, voices=2), .3, 0, MUS)
    # --- 17–24: bàn tay khổng lồ, nửa nhịp, kèn đồng trầm + hợp xướng thấp + timpani cuộn
    for t0, name, d in ((17, 'Dm', 2), (19, 'Gm', 2), (21, 'Bb', 2), (23, 'A', 1)):
        r = ROOT[name]
        put(t0, brass([r, r + 7, r + 12], d, a=.35, r=.4, bright=1500), .34, 0, MUS)
        put(t0, pad([r - 12], d, a=.1, r=.3, bright=200, voices=2), .45, 0, MUS)
        put(t0, timpani(r + 12, 1.8), .35, -.2, MUS)
    put(B['4.co-tay'], choir([50, 57, 62], 24 - B['4.co-tay'], 'o', a=1.6, r=.6), .3, 0, MUS)
    put(20.0, snare_roll(3.0), .07, .2, MUS)
    put(23.0, timpani(45, 1.0), .5, 0, MUS); put(23.5, timpani(45, 1.0), .55, 0, MUS)
    # --- 24–31: vòng xoay điện tử: arpeggio móc kép quay trái ↔ phải + bass impact mỗi ô nhịp
    s0, s1 = SLOW[1]
    for i in range(int(7 / .125)):
        tb = 24 + i * .125
        if s0 <= tb < s1:
            continue
        ch = CH[chord_at(tb)]
        m = (ch + [x + 12 for x in ch])[[0, 1, 2, 3, 4, 5, 4, 2][i % 8]]
        cut = 1200 + 2600 * (.5 + .5 * np.sin(2 * np.pi * (tb - 24) / 4))
        put(tb, arp_note(m + 12, .1, cut), .11, np.sin(2 * np.pi * (tb - 24) / 2.0) * .85, MUS)
    for tb in (24, 26, s1, 28, 30):
        put(tb, sub_boom(1.8, 70, 28), .42, 0, MUS)
        put(tb, taiko(70, .8), .3, 0, MUS)
    for i in range(int(7 / .5)):
        tb = 24 + i * .5
        if not (s0 <= tb < s1) and i % 2:
            put(tb, taiko(160, .3, .6), .14, .3, MUS)
    for t0, name, d in ((24, 'Dm', 2), (26, 'Bb', 2), (28, 'F', 2), (30, 'C', 1)):
        put(t0, pad(CH[name], d, a=.2, r=.4, bright=1800), .1, 0, MUS)
        put(t0, pad([ROOT[name]], d, a=.05, r=.2, bright=300, voices=2), .36, 0, MUS)
    put(s0, choir([50, 57], s1 - s0 + .3, 'o', a=.2, r=.5), .25, 0, MUS)
    # --- 31–38: dàn nhạc lên cao trào: dây móc kép, kèn mỗi ô nhịp, trống dày dần, hợp xướng từ 35
    for i in range(int(7 / .125)):
        tb = 31 + i * .125; ch = CH[chord_at(tb)]
        m = [ch[0], ch[2], ch[1], ch[2]][i % 4]
        put(tb, stacc(m, .1, .7 + .3 * (i % 4 == 0)), .13 + .05 * (tb - 31) / 7, -.35, MUS)
        put(tb, stacc(m + 12, .1, .6), .08 + .04 * (tb - 31) / 7, .35, MUS)
    for t0, name, d in ((31, 'Dm', 2), (33, 'Bb', 2), (35, 'F', 2), (37, 'C', 1)):
        r = ROOT[name]
        put(t0, brass([r + 12] + CH[name][:2], d, a=.12, r=.3, bright=2400), .28 + .04 * (t0 - 31) / 2, 0, MUS)
        put(t0, pad([r], d, a=.05, r=.2, bright=300, voices=2), .38, 0, MUS)
        put(t0, timpani(r + 12, 1.5), .4, 0, MUS)
    for i in range(int(7 / .25)):
        tb = 31 + i * .25
        put(tb, taiko(100 if i % 4 == 0 else 135, .45), (.12 + .2 * (tb - 31) / 7) * (1.3 if i % 4 == 0 else .8), (-.3, .3)[i % 2], MUS)
    put(35.0, choir([62, 69, 74], 3.0, 'a', a=1.2, r=.3), .26, 0, MUS)
    put(36.0, snare_roll(2.0), .1, 0, MUS)
    put(B['6.tang'] - 1.0, s_riser(38 - B['6.tang'] + 1.0, 250, 7000), .22, 0, MUS)
    # --- 38–44: dàn nhạc đầy + hợp xướng + bass mạnh; quay chậm 42,3–43,0; nổ 43,3
    q0, q1 = SLOW[2]
    for t0, name, d in ((38, 'Dm', 2), (40, 'Bb', 2), (42, 'Asus', q0 - 42)):
        r = ROOT[name]
        put(t0, brass([r + 12, r + 19] + CH[name], d, a=.08, r=.25, bright=3000), .36, 0, MUS)
        put(t0, choir(CH[name] + [CH[name][0] + 12], d, 'a', a=.15, r=.3), .3, 0, MUS)
        put(t0, pad([r, r - 12], d, a=.03, r=.2, bright=300, voices=2), .45, 0, MUS)
        put(t0, sub_boom(1.6, 75, 30), .4, 0, MUS)
    for i in range(int((q0 - 38) / .125)):
        tb = 38 + i * .125; ch = CH[chord_at(tb)]
        put(tb, stacc([ch[0], ch[2], ch[1], ch[2]][i % 4] + 12, .1), .16, (-.4, .4)[i % 2], MUS)
        if i % 2 == 0:
            put(tb, taiko(105 if i % 8 == 0 else 140, .45), .3 if i % 8 == 0 else .16, (-.3, .3)[i % 4 == 0], MUS)
    put(q0, choir([57, 64, 69, 74], q1 - q0 + .2, 'o', a=.08, r=.3), .4, 0, MUS)   # treo trong quay chậm
    put(q0, s_reverse_swell(q1 - q0), .3, 0, MUS)
    tn = B['7.no']
    put(tn, brass([38, 50, 57, 62, 65, 69], 1.0, a=.02, r=.6, bright=3200), .5, 0, MUS)
    put(tn, choir([62, 65, 69, 74], 1.0, 'a', a=.03, r=1.0), .42, 0, MUS)
    put(tn, timpani(38, 2.0), .6, 0, MUS)
    # --- chũm chọe: đập ở đầu mỗi phần, cuộn ngược trước khi vào phần mới; hi-hat ở phần điện tử và cao trào
    for tb, g in ((11.0, .16), (17.0, .2), (24.0, .2), (31.0, .22), (38.0, .26), (B['7.no'], .34)):
        put(tb, s_crash(3.0 if tb > 40 else 2.4), g, (-.3, .3)[int(tb) % 2], MUS)
    for tb in (17.0, 24.0, 31.0, 38.0):
        put(tb - .9, s_cym_swell(.9), .14, 0, MUS)
    for i in range(int(7 / .125)):
        tb = 24 + i * .125
        if not (SLOW[1][0] <= tb < SLOW[1][1]):
            put(tb, s_hat(i % 8 == 6), (.05, .025, .04, .025)[i % 4], .45, MUS)
    for i in range(int((SLOW[2][0] - 31) / .25)):
        tb = 31 + i * .25
        put(tb, s_hat(i % 4 == 2), .03 + .03 * (tb - 31) / 11, -.4, MUS)
    # --- 44–48,5: chỉ còn piano Rê trưởng
    for i, (tb, m, v) in enumerate([(44.2, 50, .5), (44.45, 57, .4), (44.7, 61, .4), (44.95, 66, .45), (45.2, 69, .45),
                                    (45.95, 73, .35), (46.0, 43, .45), (46.25, 59, .38), (46.5, 66, .4), (46.75, 71, .4),
                                    (47.0, 78, .3), (47.5, 50, .45), (47.62, 57, .38), (47.74, 66, .4), (47.86, 69, .4),
                                    (47.98, 76, .36)]):
        put(tb, piano(m, 2.6 if tb > 47.4 else 2.0, v), .45, (m - 64) / 30, MUS)
    put(44.0, pad([62, 66, 69, 74], 4.5, a=1.0, r=.5, bright=1300), .07, 0, MUS)


# ---------------------------------------------------------------- HIỆU ỨNG
def effects():
    # Shot 1
    put(B['1.tao'], s_chime_note(93, 1.6), .05, .1)
    put(B['1.tay'], s_whoosh(.5, 400, 1800, -.4, -.2), .05)
    put(B['1.dung-dua'], s_chime_note(88, 1.2), .04, .05)
    # Shot 2
    put(B['2.bay'] - .1, s_riser(.8, 600, 3000) * .6, .12, 0)
    put(B['2.bay'], s_crystal_form(.6, 1200, 2600, 10), .08)
    put(B['2.vong-gauss'], s_crystal(1568, 1.4), .2, -.5); put(B['2.vong-gauss'], s_ring_hum(1.4, 98, .5, .5), .12, -.5)
    put(B['2.vong-euler'], s_bell(587.3, 2.0, .6), .16, .5); put(B['2.vong-euler'], s_ring_hum(1.4, 147, .7, .7), .1, .5)
    put(B['2.day-tay'] - .25, s_whoosh(.5, 300, 2200, -.6, 0), .25); put(B['2.day-tay'] - .25, s_whoosh(.5, 300, 2200, .6, 0), .25)
    put(B['2.luong'], s_zap(.5, 2600, 400), .15, -.4); put(B['2.luong'], s_zap(.5, 2000, 300), .15, .4)
    put(B['2.va-cham'], sub_boom(1.5, 80, 30), .55); put(B['2.va-cham'], s_crack(.5), .15)
    put(B['2.va-cham'] + .25, s_heart(), .35)
    put(B['2.song'], s_whoosh(1.1, 200, 4500, -.9, .9, .25), .35)
    put(B['2.song'], fftfilt(noise(int(1.2 * SR)), lo=2500, hi=8000) * ad(tt(1.2), .05, .35), .06, .4)   # lá bay
    # Shot 3
    put(B['3.buoc'], taiko(60, .5, .2), .2, -.3)
    put(B['3.gio-tay'], s_whoosh(.45, 350, 2400, -.5, -.3), .2)
    put(B['3.truong'], s_crystal_form(1.2, 700, 3400, 18, -.4), .22)
    put(B['3.truong'], s_ring_hum(1.4, 82.4, .9, .6), .12, -.3)
    put(B['3.ha-tay'], s_whoosh(.35, 600, 3000, -.3, 0), .25)
    put(B['3.song'], sub_boom(1.2, 90, 40), .4, -.2); put(B['3.song'], s_whoosh(.9, 180, 3600, -.8, .8, .3), .45)
    put(B['3.ne'], s_whoosh(.4, 900, 3500, .4, .7), .2)
    put(B['3.xoay-co-tay'], s_ring_hum(1.0, 196, 1.6, 1.0), .2, .4)
    put(B['3.vong-phuc'], s_bell(784, 1.8, .7), .16, .4)
    put(B['3.chuyen-huong'], s_zap(.6, 1800, 600), .22, -.2); put(B['3.chuyen-huong'], s_whoosh(.6, 1500, 400, .2, -.9), .3)
    put(B['3.mat'], s_crystal(2637, 1.2), .16, .2)
    # Shot 4
    put(B['4.nang-tay'], s_riser(1.0, 120, 900), .15, 0)
    put(B['4.bong'], sub_boom(3.5, 45, 22), .5); put(B['4.bong'], fftfilt(noise(int(3 * SR)), hi=160) * fade(tt(3), 3, .8, 1.5), .22)
    put(B['4.co-tay'], s_grind(.9, 41), .4); put(B['4.co-tay'], s_crystal_form(.7, 500, 1400, 10), .22)
    put(B['4.long-tay'], s_grind(.8, 49), .38); put(B['4.long-tay'], s_crystal_form(.7, 700, 1900, 12), .22)
    for j in range(5):
        put(B['4.ngon'] + j * .2, s_crystal(1046.5 * 2 ** (j * 2 / 12), .9), .2, -.4 + j * .2)
        put(B['4.ngon'] + j * .2, s_grind(.4, 55 + j * 4), .18)
    put(B['4.phan-chieu'], s_crystal_form(.8, 2000, 6000, 14), .14)
    put(B['4.dieu-khien'], s_whoosh(.8, 120, 900, -.3, .3), .35); put(B['4.dieu-khien'], s_grind(.8, 46), .3)
    put(B['4.tien'], s_grind(1.2, 38), .45); put(B['4.tien'], sub_boom(1.4, 55, 26), .35)
    # Shot 5
    put(B['5.dang-tay'], s_whoosh(.5, 500, 2500, .2, .6), .18)
    put(B['5.mat-phang'], s_riser(.5, 500, 4000), .15, .3); put(B['5.mat-phang'], s_bell(587.3, 2.4, .5), .14, .3)
    put(B['5.vong-xoay'], s_ring_hum(2.2, 147, 1.4, 1.0), .22)
    put(B['5.nghieng'], s_whoosh(.8, 300, 3000, .6, -.6), .28)
    s0, s1 = SLOW[1]
    put(B['5.khep'], s_grind(s1 - s0 + .5, 30), .55); put(B['5.khep'], sub_boom(2.0, 50, 20), .45)
    put(B['5.khep'] + .3, s_heart(), .3)
    put(B['5.thoat'], s_whoosh(.5, 500, 4000, -.4, .8), .38)
    put(B['5.vong-lon'], s_bell(293.7, 3.0, 1.0), .3)
    put(B['5.xoan'], s_ring_hum(1.2, 220, 2.4, 1.0), .22)
    put(B['5.tren-tay'], s_crystal(3136, 1.0), .14, .3)
    put(B['5.orbit'], s_whoosh(1.3, 250, 2800, -.95, .95, .5), .32)
    put(B['5.xuyen'], s_zap(.8, 3500, 220), .38); put(B['5.xuyen'], sub_boom(1.2, 85, 35), .3)
    put(B['5.nut'], s_crack(.9), .38)
    put(B['5.tan'], s_shatter(1.2), .3)
    # Shot 6
    put(B['6.tren-cao'], s_whoosh(1.6, 150, 1200, 0, 0, .6), .2)
    put(B['6.trieu-hoi'], s_crystal_form(1.4, 600, 3800, 26, -.6), .25); put(B['6.trieu-hoi'], s_ring_hum(2.0, 73.4, .6, .5), .14, -.6)
    put(B['6.xoan-oc'], s_ring_hum(2.4, 220, 1.0, 1.0), .2, .6); put(B['6.xoan-oc'], s_riser(.9, 400, 5000), .16, .6)
    put(B['6.chong'], s_ring_hum(2.4, 55, .4, .3), .3)
    put(B['6.orbit'], s_whoosh(1.4, 200, 2500, .9, -.9, .5), .28)
    for j, pn in enumerate((-.9, .4, .95)):
        put(B['6.bay-qua'] + j * .28, s_whoosh(.35, 300, 3500, pn, -pn, .5), .32)
    put(B['6.phan-chieu'], s_crystal_form(.8, 1500, 5000, 12), .12)
    # Shot 7
    put(B['7.tap-trung'], s_riser(1.2, 90, 1500), .25, -.4)
    put(B['7.qua-cau'], s_grind(1.0, 36), .35, -.4); put(B['7.qua-cau'], s_crystal_form(.9, 400, 2400, 16, -.4), .2)
    put(B['7.ngon-tay'], s_crystal(2349, .8), .14, .4)
    for j, k in enumerate(('e', 'i', 'pi', 'mot', 'khong')):                  # năm ký hiệu: ngũ cung Rê
        put(B['7.' + k], s_bell(mtof([74, 76, 78, 81, 83][j]), 1.8, .5), .2, -.5 + .25 * j)
    put(B['7.dang-thuc'], s_bell(293.7, 3.0, 1.0), .3); put(B['7.dang-thuc'], s_bell(440, 3.0, .8), .2)
    put(B['7.ban-tay'], s_grind(.8, 40), .38, -.5); put(B['7.ban-tay'], s_crystal_form(.6, 600, 2000, 12, -.5), .2)
    put(B['7.xoan-vo-han'], s_ring_hum(.9, 233, 2.0, 1.0), .24, .5)
    put(B['7.lao'], s_whoosh(.6, 200, 3000, -.9, -.05), .4); put(B['7.lao'], s_whoosh(.6, 220, 3200, .9, .05), .4)
    q0, q1 = SLOW[2]
    put(q0 + .2, s_heart(), .35); put(q0 + .55, s_heart(), .3)
    put(B['7.va-cham'] - .02, s_crystal(4186, .9), .3)
    put(B['7.va-cham'], sub_boom(.6, 120, 50), .35)
    put(B['7.no'], s_explosion(4.2), .8)
    put(B['7.no'] + .05, s_whoosh(1.6, 150, 3000, -.95, .95, .2), .3)
    put(B['7.no'] + .2, s_shatter(1.6), .14)
    # Shot 8
    put(B['8.cuoi'], s_chime_note(86, 1.5), .03, .3)
    put(B['8.tao'], s_chime_note(93, 2.0), .045, 0)


# ---------------------------------------------------------------- trộn
def slowmo_filter(buf, amount=1.0):
    """Trong các đoạn quay chậm: lọc thấp dần (nghe như dưới nước) rồi trả lại."""
    lp = np.stack([fftfilt(buf[:, c], hi=420) for c in range(2)], 1)
    pts = [(0, 0)]
    for a, b in SLOW:
        pts += [(a - .05, 0), (a + .12, amount), (b - .1, amount), (b + .08, 0)]
    pts.append((DUR, 0))
    w = env_at(pts)[:, None]
    return buf * (1 - w) + lp * w * 1.15


# Đường cảm xúc của nhạc (dB tương đối, mục 9 của master prompt). ride() kéo mức nhạc bám theo đường này
# (đo độ lớn trung bình ~1 s, nên nhấn phách bên trong vẫn giữ nguyên).
CURVE = [(0, -27), (5.8, -26), (6.2, -23), (10.4, -21), (11.0, -19), (16.8, -17.5), (17.2, -16), (23.8, -15),
         (24.2, -14.5), (30.8, -14), (31.2, -14), (37.8, -11), (38.2, -10), (42.2, -9), (42.4, -12), (43.0, -12),
         (43.3, -7), (44.0, -12), (44.6, -24), (48.5, -27)]


def ride(st, curve, win=1.0, smooth=.5):
    p = (st ** 2).mean(1)
    k = int(win * SR); ker = np.ones(k) / k
    rms = np.sqrt(np.convolve(p, ker, 'same') + 1e-10)
    g = 10 ** (env_at(curve) / 20) / rms
    g = np.clip(g, .02, 8)
    k2 = int(smooth * SR)
    g = np.convolve(np.pad(g, (k2, k2), mode='edge'), np.ones(k2) / k2, 'same')[k2:-k2]
    return st * g[:, None]


def write_wav(path, st, peak=.86):
    st = st / max(1e-9, np.abs(st).max()) * peak
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype('<i2').tobytes())


def master(st, drive=1.35):
    st = np.tanh(st * drive) / np.tanh(drive)
    for c in range(2):
        x = shelf(st[:, c], 3200, 4.0)                  # sáng hơn: bản tham khảo nhiều âm cao hơn
        x = shelf(x, 55, -2.0, high=False)              # bớt ù dưới 55 Hz
        st[:, c] = fftfilt(x, lo=28, hi=16500)
    return st


if __name__ == '__main__':
    ambience()
    music()
    effects()
    mus = MUS + .26 * reverb(MUS, 2.4, damp=5000, seed=5)
    mus = slowmo_filter(ride(mus, CURVE))
    sfx = SFX + .2 * reverb(SFX, 1.7, damp=6000, seed=9)
    sfx_all = sfx + AMB
    tail = env_at([(0, 1), (DUR - .6, 1), (DUR, 0)])[:, None]
    lead = env_at([(0, 0), (.25, 1), (DUR, 1)])[:, None]
    mus, sfx_all = mus * tail * lead, sfx_all * tail * lead
    m_rms, s_rms = np.sqrt((mus ** 2).mean()), np.sqrt((sfx_all ** 2).mean())
    mix = master(mus / m_rms * .1 + sfx_all / s_rms * .07)
    write_wav(os.path.join(OUT, 'nhac-nen.wav'), master(mus / np.abs(mus).max()))
    write_wav(os.path.join(OUT, 'hieu-ung.wav'), master(sfx_all / np.abs(sfx_all).max()))
    write_wav(os.path.join(OUT, 'am-thanh-tron.wav'), mix)
    print(f'xong: {DUR:.1f} s · nhạc RMS {m_rms:.4f} · hiệu ứng RMS {s_rms:.4f} → {OUT}')
