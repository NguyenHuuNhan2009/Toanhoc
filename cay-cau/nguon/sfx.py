# Tổng hợp hiệu ứng âm thanh + nhạc nền cho VIDEO Câu 6 · Bắc cầu qua sông (KHÔNG có giọng đọc: lồng giọng Vbee sau).
# python3 sfx.py events-video.json <thời_lượng_s> mix.wav nhac.wav hieuung.wav
# Mốc thời gian: events-video.json (render.js info xuất từ video.js) + timeline-video.js (mốc từng cảnh),
# nên tiếng khớp hình tuyệt đối. Bộ công cụ tổng hợp âm chép từ cau20/nguon/sfx-loi-giai.py; thêm tiếng nước sông,
# xe máy, gõ ván cầu, bút dạ quang, lật giấy, gõ phím địa chỉ.
import sys, json, wave, os
import numpy as np

SR = 44100
EVP, DUR = sys.argv[1], float(sys.argv[2])
OUT_MIX, OUT_MUS, OUT_SFX = sys.argv[3:6]
N = int(round(SR * DUR))
rng = np.random.default_rng(606)
SFX = np.zeros((N, 2))
MUS = np.zeros((N, 2))
J = json.load(open(EVP))
EV = J['EV']
OUT0 = J['INFO']['OUT0']
_tl = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'timeline-video.js'), encoding='utf-8').read()
TL = json.loads(_tl[_tl.index('{'):_tl.rindex('}') + 1])
SC = {s['id']: s for s in TL['scenes']}
P = {k: SC[k]['t0'] for k in SC}
CUE = {k: SC[k]['cues'] for k in SC}
VE = CUE['de']['ve']          # đề bài hóa thành con sông 3D (≈ +1,1 s)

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


# ---------------------------------------------------------------- âm thanh từng loại
def s_tick():
    t = tt(.12); f = 1750 * rng.uniform(.94, 1.06)
    return norm(.8 * np.sin(2 * np.pi * f * t) * np.exp(-t / .022) + .45 * fftfilt(noise(len(t)), lo=2500) * np.exp(-t / .005))


def s_row():
    t = tt(.06)
    return norm(np.sin(2 * np.pi * 3100 * t) * np.exp(-t / .011) + .3 * fftfilt(noise(len(t)), lo=4000) * np.exp(-t / .004))


POPF = [523.25, 587.33, 659.25, 783.99, 880.0]


def s_pop(n):
    t = tt(.35); f = POPF[n % 5]
    fr = f * (.55 + .45 * (1 - np.exp(-t / .012)))
    x = osc(fr) * ad(t, .003, .09) + .25 * osc(2 * fr) * ad(t, .002, .05)
    x += .25 * fftfilt(noise(len(t)), lo=3000) * np.exp(-t / .004)
    return norm(x)


SHF = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02, 3135.96]


def s_shimmer(k=7, spread=.3):
    t = tt(1.5); L = np.zeros(len(t)); R = np.zeros(len(t))
    for _ in range(k):
        f = rng.choice(SHF); o = rng.uniform(0, spread); a = (rng.uniform(-.8, .8) + 1) * np.pi / 4
        tl = np.clip(t - o, 0, None)
        x = np.sin(2 * np.pi * f * tl) * ad(tl, .004, .33) * (t >= o)
        L += x * np.cos(a); R += x * np.sin(a)
    br = fftfilt(noise(len(t)), lo=5000) * ad(t, .12, .22) * .12
    st = np.stack([L + br, R + br], 1)
    return st / np.abs(st).max()


def s_whoosh(d=.6, f0=260, f1=2600, pan0=-.6, pan1=.6, peak=.42):
    t = tt(d); p = t / d
    fc = f0 * (f1 / f0) ** np.sin(np.pi * np.clip(p / (2 * peak), 0, .5) + np.pi * np.clip((p - peak) / (2 * (1 - peak)), 0, .5))
    env = np.where(p < peak, (p / peak) ** 1.6, ((1 - p) / (1 - peak)) ** 1.4)
    x = norm(tvbp(noise(len(t)), fc, .55) * env)
    return stereo(x, pan0 + (pan1 - pan0) * p)


def s_ding(f0):
    t = tt(1.8)
    x = sum(a * np.sin(2 * np.pi * f0 * m * t) * ad(t, .002, dc) for m, a, dc in
            [(1, 1, .9), (2.0, .35, .45), (2.76, .22, .3), (5.4, .1, .15), (8.93, .05, .08)])
    return norm(x)


def s_hmm():
    t = tt(1.1)
    f = np.where(t < .3, 329.63, 440 * (1 + .035 * np.clip((t - .6) / .35, 0, 1)))
    f = f * (1 + .006 * np.sin(2 * np.pi * 5.5 * t))
    tri = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * np.cumsum(f) / SR))
    env = np.where(t < .3, ad(t, .03, .14), ad(np.clip(t - .32, 0, None), .04, .28) * (t >= .32))
    return norm(fftfilt(tri * env, hi=1800))


def s_buzz():
    t = tt(.7)
    x = sum(np.sin(2 * np.pi * k * 98 * t) / k for k in range(1, 16, 2)) + .7 * sum(np.sin(2 * np.pi * k * 147 * t) / k for k in range(1, 12, 2))
    x = fftfilt(x, hi=2000) * fade(t, .55, .01, .07) * (.75 + .25 * np.sin(2 * np.pi * 32 * t))
    thump = osc(60 + 70 * np.exp(-t / .03)) * np.exp(-t / .16)
    return norm(.55 * norm(x) + .8 * thump)


def s_riser(d):
    t = tt(d + .05); p = np.clip(t / d, 0, 1)
    x = norm(tvbp(noise(len(t)), 350 * (7000 / 350) ** p, .5)) * p ** 2.2
    x += .35 * osc(170 * 4 ** p) * p ** 2.6
    return norm(x * fade(t, d + .05, .05, .06))


def s_engine(d, base=33.0, rev=0.0, putt=.45):
    """Tiếng máy cày phành phạch (d giây)."""
    t = tt(d)
    f0 = base + rev * np.clip(t / max(d, 1e-3), 0, 1)
    ph = 2 * np.pi * np.cumsum(np.broadcast_to(f0, t.shape)) / SR
    eng = sum(np.sin(k * ph + rng.uniform(0, 6.28)) / k ** .9 for k in range(1, 14))
    eng *= fftfilt(((1 - putt) + putt * (np.sin(ph * .5) > 0)).astype(float), hi=60)
    eng += .35 * fftfilt(noise(len(t)), hi=220)
    return norm(fftfilt(eng, hi=700))


def s_drive(d, loud=0):
    t = tt(d)
    e = s_engine(d, 31 if not loud else 30, 4)
    roll = norm(fftfilt(noise(len(t)), lo=500, hi=1800)) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 3.1 * t)))
    x = .85 * e + .12 * roll
    return norm(x) * fade(t, d, .18 if not loud else .45, .25 if not loud else .9)


def s_sweep(d):
    t = tt(d); p = t / d
    f = 520 * 1.5 ** p * (1 + .004 * np.sin(2 * np.pi * 5 * t))
    x = osc(f) + .25 * osc(2 * f) + .5 * norm(tvbp(noise(len(t)), 4 * f, .25))
    return norm(x * fade(t, d, .3, .45))


def s_slide(d):
    t = tt(d); p = t / d
    x = tvbp(noise(len(t)), 650 + 750 * p, .4) * np.sin(np.pi * p) ** .8 * (.8 + .2 * np.sin(2 * np.pi * 9 * t))
    return norm(x)


def s_key():
    t = tt(.09)
    x = fftfilt(noise(len(t)), lo=1200, hi=7000) * np.exp(-t / .006) + .6 * np.sin(2 * np.pi * 2300 * t) * np.exp(-t / .012) \
        + .35 * np.sin(2 * np.pi * 170 * t) * np.exp(-t / .02)
    return norm(x)


def s_fanfare():
    t = tt(3.4); x = np.zeros(len(t))
    notes = [523.25, 659.25, 783.99, 1046.5]
    for i, f in enumerate(notes):
        o = i * .075; tl = np.clip(t - o, 0, None)
        x += (t >= o) * (np.sin(2 * np.pi * f * tl) + .3 * np.sin(4 * np.pi * f * tl) + .1 * np.sin(6 * np.pi * f * tl)) * ad(tl, .004, .45)
    o = .32; tl = np.clip(t - o, 0, None)
    ch = sum(np.sin(2 * np.pi * f * dt * tl) for f in notes + [1318.51] for dt in (.998, 1.002))
    x += .45 * (t >= o) * ch * np.clip(tl / .06, 0, 1) * np.exp(-tl / 1.05)
    x += 1.2 * osc(65.41 * (1 + np.exp(-t / .05))) * np.exp(-t / .55)
    x = norm(x)
    sh = s_shimmer(9, .45)
    st = stereo(x, 0)
    st[int(.3 * SR):int(.3 * SR) + len(sh)] += .35 * sh[:len(st) - int(.3 * SR)]
    return st / np.abs(st).max()


def s_draw(d):
    t = tt(d)
    jit = fftfilt(noise(len(t)), hi=12)
    jit = .55 + .45 * np.tanh(3 * jit / jit.std())
    x = fftfilt(noise(len(t)), lo=2400, hi=6500) * jit * fade(t, d, .05, .12)
    x += .25 * norm(osc(300 + 420 * t / d)) * fade(t, d, .2, .3)
    return norm(x)


def s_chime():
    t = tt(2.2); x = np.zeros(len(t))
    for o, f in [(0, 783.99), (.12, 1046.5), (.24, 1567.98)]:
        tl = np.clip(t - o, 0, None)
        x += (t >= o) * sum(a * np.sin(2 * np.pi * f * m * tl) * ad(tl, .002, dc) for m, a, dc in [(1, 1, .8), (2, .35, .4), (3, .15, .25)])
    x = norm(x) + .8 * osc(80 + 60 * np.exp(-t / .03)) * np.exp(-t / .2)
    return norm(x)


def s_scan(d, up=True):
    t = tt(d + .1); p = np.clip(t / d, 0, 1)
    if not up:
        p = 1 - p
    f = 180 + 520 * p
    x = (osc(f) + .3 * osc(2 * f)) * (.6 + .4 * np.sin(2 * np.pi * 22 * t)) * fade(t, d + .1, .08, .14)
    x += .12 * osc(2400 + 300 * np.sin(2 * np.pi * 3 * t)) * fade(t, d + .1, .1, .15)
    return norm(x)


def s_dun(f=55.0, d=1.2):
    t = tt(d)
    x = sum(a * np.sin(2 * np.pi * f * k * t) for k, a in [(1, 1), (2, .5), (3, .25), (4, .12)]) * ad(t, .005, .45)
    return norm(fftfilt(x, hi=900))


def s_beep():
    """Tiếng 'bíp-bíp' nhẹ khi quét mã QR xong."""
    t = tt(.42); x = np.zeros(len(t))
    for o, f in [(0, 1567.98), (.11, 2093.0)]:
        tl = np.clip(t - o, 0, None)
        x += (t >= o) * (np.sin(2 * np.pi * f * tl) + .2 * np.sin(4 * np.pi * f * tl)) * ad(tl, .003, .07)
    return norm(x)


def s_space(d):
    """Nền 'không gian' rất nhẹ cho thẻ kết: gió sao lấp lánh + âm trầm ấm."""
    t = tt(d); p = t / d
    air = tvbp(noise(len(t)), 900 * 2.2 ** np.sin(np.pi * p), .9)
    low = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) for f in (87.31, 87.31 * 1.003, 130.81))
    return norm(.6 * norm(air) + .5 * norm(low)) * fade(t, d, 1.2, 2.5)


def crickets(d, seed):
    r = np.random.default_rng(seed); t = tt(d); x = np.zeros(len(t))
    tc = r.uniform(0, .5)
    while tc < d - .3:
        for k in range(3):
            o = tc + k * .045; tl = t - o
            x += np.sin(2 * np.pi * 4450 * tl) * np.exp(-np.clip(tl, 0, None) / .012) * (tl >= 0) * (np.abs(np.sin(2 * np.pi * 180 * tl)) ** 2)
        tc += r.uniform(.7, 1.3)
    return norm(x) * fade(t, d, .4, .5)



def chim_rung(d, seed):
    """Chim rừng lúc chiều (stereo): chíp chíp ngắn, huýt trượt nốt, láy rung, xa gần và đổi bên trái phải."""
    r = np.random.default_rng(seed); n = int(round(d * SR)); out = np.zeros((n, 2))
    tc = r.uniform(.3, 1.2)
    while tc < d - .8:
        kind = r.choice(3, p=[.45, .35, .2]); pan = r.uniform(-.8, .8); g = r.uniform(.3, 1.0)
        if kind == 0:                                        # chíp chíp: 2–5 tiếng ngắn trượt xuống
            f0, k, gap, du = r.uniform(3600, 5200), r.integers(2, 6), r.uniform(.09, .15), r.uniform(.035, .06)
            notes = [(tc + i * gap, du, f0 * r.uniform(.97, 1.03), -.28) for i in range(k)]
        elif kind == 1:                                      # huýt: 2–3 nốt dài trượt lên / xuống
            f0, k = r.uniform(2100, 3300), r.integers(2, 4)
            notes, o = [], tc
            for i in range(k):
                du = r.uniform(.12, .22); notes.append((o, du, f0 * r.uniform(.85, 1.25), r.choice([-.3, .35, .5]))); o += du + r.uniform(.05, .12)
        else:                                                # láy rung: 8–14 nhịp rất nhanh
            f0, k = r.uniform(4800, 6300), r.integers(8, 15)
            notes = [(tc + i * .034, .024, f0 * (1 - .012 * i), -.18) for i in range(k)]
        for t0, du, f, sl in notes:
            m = int(du * SR); tl = np.arange(m) / SR
            ph = 2 * np.pi * np.cumsum(f * (1 + sl * tl / du)) / SR
            x = (np.sin(ph) + .18 * np.sin(2 * ph)) * np.sin(np.pi * tl / du) ** 2 * g
            i0 = int(t0 * SR); i1 = min(n, i0 + m)
            if i1 > i0:
                out[i0:i1, 0] += x[:i1 - i0] * np.sqrt((1 - pan) / 2); out[i0:i1, 1] += x[:i1 - i0] * np.sqrt((1 + pan) / 2)
        tc += r.uniform(1.1, 3.0)
    out[:, 0] = fftfilt(out[:, 0], lo=1500, hi=8000); out[:, 1] = fftfilt(out[:, 1], lo=1500, hi=8000)
    return out / max(np.abs(out).max(), 1e-9)




# ---------------------------------------------------------------- âm thanh riêng cho Câu 6 (bắc cầu)
def s_plank(n):
    """Một tấm ván gỗ đặt xuống: cộc gỗ + tiếng bịch trầm."""
    t = tt(.5); f = [182, 214, 166, 240, 197][n % 5] * rng.uniform(.96, 1.04)
    knock = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / dc) for m, a, dc in [(1, 1, .09), (2.32, .5, .05), (3.91, .25, .03), (5.6, .1, .02)])
    click = fftfilt(noise(len(t)), lo=1500, hi=6500) * np.exp(-t / .004)
    thump = osc(68 + 45 * np.exp(-t / .02)) * np.exp(-t / .08)
    return norm(knock + .45 * click + .7 * thump)


def s_scooter(d, soft=0):
    """Xe máy chạy chậm: tiếng nổ 4 kỳ đều, ga nhẹ lên rồi xuống, tiếng lốp lăn trên đường đất."""
    t = tt(d); p = t / max(d, 1e-3)
    f0 = 36 + 9 * np.sin(np.pi * np.clip(p * 1.3, 0, 1)) + .8 * np.sin(2 * np.pi * .7 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    eng = sum(np.sin(k * ph + rng.uniform(0, 6.28)) / k ** .8 for k in range(1, 18))
    eng *= fftfilt((.55 + .45 * (np.sin(ph * .5) > 0)).astype(float), hi=90)
    eng = fftfilt(eng, lo=40, hi=1400)
    whine = .12 * osc(f0 * 7.5) * (.6 + .4 * np.sin(2 * np.pi * 2 * t))
    roll = norm(fftfilt(noise(len(t)), lo=300, hi=1600)) * .25
    x = norm(norm(eng) + whine + roll)
    return x * fade(t, d, .35 if not soft else .2, .6 if not soft else .3)


def s_marker(d):
    """Bút dạ quang miết trên giấy."""
    t = tt(d)
    fc = 2900 + 700 * np.sin(2 * np.pi * 1.6 * t) + 300 * np.sin(2 * np.pi * 5.3 * t)
    x = tvbp(noise(len(t)), fc, .3) * (.72 + .28 * np.sin(2 * np.pi * 8 * t) ** 2)
    sq = .08 * osc(1750 + 120 * np.sin(2 * np.pi * 3 * t)) * (.5 + .5 * np.sin(2 * np.pi * .9 * t))
    return norm(x + sq) * fade(t, d, .05, .12)


def s_paper():
    """Trang giấy trượt vào khung: sột soạt + gió nhẹ."""
    t = tt(.9); x = np.zeros(len(t)); r = np.random.default_rng(8); tc = .03
    while tc < .6:
        tl = t - tc; m = tl >= 0
        x += fftfilt(noise(len(t)), lo=1200 + r.uniform(0, 1800), hi=7500) * np.exp(-np.clip(tl, 0, None) / r.uniform(.008, .03)) * m * r.uniform(.3, 1)
        tc += r.uniform(.02, .07)
    w = s_whoosh(.8, 220, 1500, -.4, .4)
    st = stereo(norm(x) * fade(t, .9, .02, .3), 0) * .7
    st[:len(w)] += .6 * w[:len(st)]
    return st / np.abs(st).max()


def s_type():
    """Một phím bấm (gõ địa chỉ trang)."""
    t = tt(.07)
    x = fftfilt(noise(len(t)), lo=1800, hi=8000) * np.exp(-t / .005) + .4 * np.sin(2 * np.pi * rng.uniform(1900, 2600) * t) * np.exp(-t / .008)
    return norm(x)


def river(d, seed):
    """Nước sông chảy êm (stereo): tiếng rì rào + những tiếng ọc nhỏ."""
    r = np.random.default_rng(seed); n = int(round(d * SR)); out = np.zeros((n, 2))
    for ch in range(2):
        base = fftfilt(r.standard_normal(n), lo=180, hi=2400)
        mod = fftfilt(r.standard_normal(n), hi=1.2); mod = .65 + .35 * np.tanh(2 * mod / max(mod.std(), 1e-9))
        out[:, ch] = norm(base) * mod
    tc = r.uniform(0, .2); tb = np.arange(int(.09 * SR)) / SR
    while tc < d - .2:                                        # tiếng ọc: sin ngắn trượt lên
        f = r.uniform(380, 1100); pan = r.uniform(-.9, .9)
        x = np.sin(2 * np.pi * np.cumsum(f * (1 + 2.2 * tb / .09)) / SR) * np.sin(np.pi * tb / .09) ** 2 * r.uniform(.2, .6)
        i0 = int(tc * SR); i1 = min(n, i0 + len(x))
        out[i0:i1, 0] += x[:i1 - i0] * np.sqrt((1 - pan) / 2) * 1.5; out[i0:i1, 1] += x[:i1 - i0] * np.sqrt((1 + pan) / 2) * 1.5
        tc += r.exponential(.12)
    return out / np.abs(out).max()


# ---------------------------------------------------------------- sự kiện
for e in EV:
    t0, ty, d = e['t'], e['type'], e.get('d', .6)
    if ty == 'open':                                         # mở đầu: flycam lướt mặt sông
        put(t0, s_riser(d), .06)
        put(t0, s_whoosh(1.6, 200, 1400, -.7, .7), .07)
    elif ty == 'title':
        put(t0, s_dun(65.41, 1.4), .24)
        put(t0 + .05, s_shimmer(6, .25), .09)
    elif ty == 'stampsoft':
        put(t0, s_dun(73.42, 1.1), .2)
    elif ty == 'whoosh':
        put(t0, s_whoosh(max(d, .3), 300, 2400), .11)
    elif ty == 'flash':
        put(t0, s_shimmer(8, .3), .18)
        put(t0, s_whoosh(.5, 3000, 600, -.4, .4), .1)
    elif ty == 'draw':
        put(t0, s_draw(d), .055)
    elif ty == 'pop':
        put(t0, s_pop(e.get('n', 0)), .19, (e.get('n', 1) - 1) * .25 - .3)
    elif ty == 'card':
        put(t0, s_whoosh(.35, 500, 2600, .3, -.3), .09)
    elif ty == 'row':
        put(t0, s_row(), .09)
    elif ty == 'ding':
        put(t0, s_ding(e.get('f', 1318.51)), .11)
    elif ty == 'tick':
        put(t0, s_tick(), .11)
    elif ty == 'stamp':
        put(t0, s_dun(55.0, 1.2), .34)
        put(t0, s_buzz(), .12)
    elif ty == 'buzz':
        put(t0, s_buzz(), .1)
    elif ty == 'sweep':                                      # xoay 180° quanh K
        put(t0, s_sweep(d), .07)
        put(t0, s_slide(d), .05)
    elif ty == 'slide':
        put(t0, s_slide(d), .08)
        put(t0, s_sweep(d), .035)
    elif ty == 'morph':
        put(t0, s_sweep(d), .08)
        put(t0, s_whoosh(d, 300, 1800), .09)
    elif ty == 'fanfare':
        put(t0, s_fanfare(), .22)
    elif ty == 'chime':
        put(t0, s_chime(), .24)
        put(t0 + .1, s_shimmer(9, .45), .12)
    elif ty == 'key':
        put(t0, s_key(), .07, rng.uniform(-.3, .3))
    elif ty == 'type':
        put(t0, s_type(), .05, rng.uniform(-.25, .25))
    elif ty == 'scroll':
        for i in range(10):
            put(t0 + d * i / 10, s_row(), .045)
    elif ty == 'shimmer':
        put(t0, s_shimmer(9, .45), .12)
    elif ty == 'riser':
        put(t0, s_riser(d), .18)
    elif ty == 'beep':
        put(t0, s_beep(), .14)
    elif ty == 'paper':
        put(t0, s_paper(), .12)
    elif ty == 'marker':
        put(t0, s_marker(d), .05, .15)
    elif ty == 'plank':
        put(t0, s_plank(e.get('n', 0)), .17 if not e.get('soft') else .06, rng.uniform(-.3, .3))
    elif ty == 'engine':
        put(t0, s_scooter(d, e.get('soft', 0)), .1 if not e.get('soft') else .035, .1)

# ---------------------------------------------------------------- nhạc nền
# Buổi sáng bên sông: 92 BPM (C – G – Am – F). Mở đầu chỉ có tiếng nước, chim và một lớp đệm êm;
# nhạc vào cùng phần giới thiệu sách, nhịp chắc dần qua bốn bước giải, đậm nhất ở KẾT QUẢ, lắng xuống ở BẪY,
# tươi lại khi GIỚI THIỆU WEB, rồi nhường chỗ cho hợp âm sáng của phần kết.
tm = np.arange(N) / SR
def env(points):
    ts, vs = zip(*points)
    return np.interp(tm, ts, vs)
def addm(buf, t0, x):
    i0 = int(round(t0 * SR)); i1 = min(N, i0 + len(x))
    if i1 > i0: buf[i0:i1] += x[:i1 - i0]
BEAT = 60 / 92; B0 = P['sach'] - .2; B1 = OUT0
CH = [(48, [64, 67, 72]), (55, [67, 71, 74]), (57, [69, 72, 76]), (53, [65, 69, 72])]
tp = tt(.6); arp = np.zeros(N); bass = np.zeros(N); kick = np.zeros(N); hat = np.zeros(N); pad = np.zeros(N)
b = 0; tb0 = B0
while tb0 < B1 + 4 * BEAT:
    root, notes = CH[b % 4]
    for i in range(8):
        ts = tb0 + i * BEAT / 2
        f = mtof(notes[[0, 1, 2, 1, 0, 2, 1, 2][i]] + 12)
        addm(arp, ts, (np.sin(2 * np.pi * f * tp) + .3 * np.sin(4 * np.pi * f * tp) * np.exp(-tp / .06)) * ad(tp, .003, .2) * (1 if i % 2 == 0 else .7))
    fb = mtof(root - 12); tbb = tt(4 * BEAT)
    addm(bass, tb0, (np.sin(2 * np.pi * fb * tbb) + .25 * np.sin(4 * np.pi * fb * tbb)) * ad(tbb, .02, 1.4) * fade(tbb, 4 * BEAT, .01, .2))
    addm(pad, tb0, sum(np.sin(2 * np.pi * mtof(m) * dt * tbb + rng.uniform(0, 6.28)) for m in [root - 12] + notes for dt in (.997, 1.003))
         * fade(tbb, 4 * BEAT, .35, .45))
    for o in (0, 2 * BEAT):
        tk = tt(.4); addm(kick, tb0 + o, osc(50 + 70 * np.exp(-tk / .035)) * np.exp(-tk / .18))
    for i in range(8):
        sh = fftfilt(noise(int(.06 * SR)), lo=6500) * np.exp(-np.arange(int(.06 * SR)) / SR / .02)
        addm(hat, tb0 + i * BEAT / 2, .25 * sh / np.abs(sh).max() * (1.3 if i % 2 else .7))
    b += 1; tb0 += 4 * BEAT
X = 1.2
def lv(*pairs):
    """Mức theo cảnh: lv(('sach', .6), ('de', .5), …) → đường bao chuyển mềm ở đầu mỗi cảnh."""
    pts = [(0, 0), (B0, 0)]
    for k, v in pairs:
        t = P[k] if k in P else (B1 if k == 'outro' else float(k))
        pts += [(t, pts[-1][1]), (t + X, v)]
    pts += [(B1 + .8, 0), (DUR, 0)]
    return env(sorted(pts, key=lambda q: q[0]))
g_arp = lv(('sach', .65), ('de', .5), ('song', .7), ('chon', .45), ('b1', .75), ('casio', .7), ('kq', 1), ('bay', .5), ('web', .75), ('outro', .75))
g_bass = lv(('sach', .6), ('de', .7), ('song', .85), ('chon', .65), ('b1', .9), ('kq', 1), ('bay', .8), ('web', .85), ('outro', .85))
g_kick = lv(('sach', 0), ('song', .45), ('chon', 0), ('b1', .55), ('casio', .5), ('kq', 1), ('bay', .3), ('web', .5), ('outro', .5))
g_hat = lv(('sach', 0), ('song', .35), ('chon', .6), ('b1', .45), ('casio', .6), ('kq', 1), ('bay', 0), ('web', .55), ('outro', .55))
g_pad = lv(('sach', .45), ('de', .3), ('song', .2), ('b1', 0), ('kq', 1), ('bay', 0), ('web', .35), ('outro', .35))
mB = (.5 * norm(arp) * g_arp + .55 * norm(fftfilt(bass, hi=400)) * g_bass + .32 * norm(kick) * g_kick + .14 * norm(hat) * g_hat
      + .22 * norm(fftfilt(pad, hi=1400)) * g_pad)
MUS[:, 0] += .18 * mB; MUS[:, 1] += .18 * mB
# mở đầu (flycam): một lớp đệm C – Am êm, phồng dần rồi nhường cho nhạc
tH = tt(P['sach'] + .8)
hp = sum(np.sin(2 * np.pi * mtof(m) * dt * tH + rng.uniform(0, 6.28)) for m in (48, 55, 64, 67, 72) for dt in (.996, 1.004))
hp = norm(fftfilt(hp, hi=1300)) * np.clip(tH / 2.5, 0, 1) * np.clip((len(tH) / SR - tH) / 1.2, 0, 1)
put(0, hp, .07, buf=MUS)
# BẪY: nền trầm căng nhẹ
tD = tt(P['web'] + X - P['bay'])
drone = sum(np.sin(2 * np.pi * f * tD + rng.uniform(0, 6.28)) for f in (55.0, 55.3, 82.41))
put(P['bay'], norm(fftfilt(drone, hi=420)) * fade(tD, len(tD) / SR, 1.2, 1.4), .07, buf=MUS)
# phần kết: hợp âm sáng, lấp lánh rồi tắt dần
tC = tt(DUR - OUT0)
qp = sum(np.sin(2 * np.pi * mtof(m) * dt * tC + rng.uniform(0, 6.28)) for m in (48, 55, 62, 64, 67, 71) for dt in (.997, 1.003))
qp = norm(fftfilt(qp, hi=1600)) * np.clip(tC / .6, 0, 1) * np.clip((len(tC) / SR - tC) / 1.8, 0, 1)
put(OUT0, qp, .13, buf=MUS)
# tiếng sông + chim sáng sớm: rõ khi thấy con sông 3D, khẽ khi là cảnh 2D trên nền mờ
R0 = VE + 1.1
g_w = env([(0, 1), (P['sach'] - .3, 1), (P['sach'] + .5, .12), (R0, .12), (R0 + 1, .7), (P['song'], .7), (P['song'] + 1, 1), (P['chon'], 1),
           (P['chon'] + 1, .55), (P['casio'], .55), (P['casio'] + .8, .12), (P['kq'], .12), (P['kq'] + .8, 1.1), (P['bay'], 1.1),
           (P['bay'] + 1, .5), (P['web'], .5), (P['web'] + .8, .1), (OUT0, .1), (OUT0 + 1, 0), (DUR, 0)])
MUS += .06 * river(DUR, 61) * g_w[:, None]
MUS += .045 * chim_rung(DUR, 26) * g_w[:, None]
fi = np.clip(tm / .35, 0, 1)[:, None]
SFX *= fi; MUS *= fi


# ---------------------------------------------------------------- xuất
def wr(path, x):
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


def limit(x, ceil=.93):
    pk = np.abs(x).max()
    if pk <= ceil:
        return x
    k = 1.4
    return np.tanh(k * x / pk) / np.tanh(k) * ceil


mix = limit(SFX + MUS)
wr(OUT_MIX, mix); wr(OUT_MUS, limit(MUS)); wr(OUT_SFX, limit(SFX))
db = lambda v: 20 * np.log10(max(v, 1e-9))
print('đỉnh SFX %.1f dBFS | đỉnh nhạc %.1f dBFS | đỉnh trộn %.1f dBFS | %.2f s' % (db(np.abs(SFX).max()), db(np.abs(MUS).max()), db(np.abs(mix).max()), DUR))
