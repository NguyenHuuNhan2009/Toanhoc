# Tổng hợp hiệu ứng âm thanh + nhạc nền cho ĐOẠN MỞ ĐẦU Câu 20 (KHÔNG có giọng đọc: lồng giọng Vbee sau).
# python3 sfx.py events-mo-dau.json <thời_lượng_s> mix.wav nhac.wav hieuung.wav
# Mốc thời gian: events-mo-dau.json (render.js xuất từ mo-dau.js) + timeline-mo-dau.js, nên tiếng khớp hình tuyệt đối.
# Bộ công cụ tổng hợp âm (lọc, sóng, tiếng tích, bóp, vút…) chép từ cau6/nguon/sfx.py; thêm: còi xuất phát,
# bước chân tua nhanh, quay chậm, chuông về đích, đồng hồ đếm, gió lùa qua rừng, chim hót.
import sys, json, wave, os
import numpy as np

SR = 44100
EVP, DUR = sys.argv[1], float(sys.argv[2])
OUT_MIX, OUT_MUS, OUT_SFX = sys.argv[3:6]
N = int(round(SR * DUR))
rng = np.random.default_rng(20)
SFX = np.zeros((N, 2))
MUS = np.zeros((N, 2))
J = json.load(open(EVP))
EV, INFO = J['EV'], J['INFO']
ARR, R1, R2, SLOW1, OUT0 = INFO['ARR'], INFO['R1'], INFO['R2'], INFO['SLOW1'], INFO['OUT0']
_tl = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'timeline-mo-dau.js'), encoding='utf-8').read()
TL = json.loads(_tl[_tl.index('{'):_tl.rindex('}') + 1])
SC = {s['id']: s for s in TL['scenes']}
P_DUA, P_VANG, P_CHON = SC['dua']['t0'], SC['vang']['t0'], SC['chon']['t0']
BUT = SC['vang']['cues']['but']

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



def s_heart():
    """Nhịp tim trầm (lub-dub)."""
    t = tt(.5); x = np.zeros(len(t))
    for o, a in [(0, 1), (.16, .7)]:
        tl = np.clip(t - o, 0, None)
        x += a * (t >= o) * osc(48 + 40 * np.exp(-tl / .03)) * np.exp(-tl / .09)
    return norm(fftfilt(x, hi=300))


def s_tape(d):
    """Tua băng ngược: rít + lướt cao độ."""
    t = tt(d); p = t / d
    fw = (300 + 1700 * np.sin(np.pi * p) ** .7) * (1 + .08 * np.sin(2 * np.pi * 31 * t))
    x = (osc(fw) + .45 * osc(fw * 2.01) + .2 * osc(fw * 3.03)) * (.55 + .45 * np.sin(2 * np.pi * 17 * t) ** 2)
    x = .55 * norm(x) + .6 * norm(fftfilt(noise(len(t)), lo=2500)) * (.5 + .5 * np.sin(np.pi * p))
    return norm(x * fade(t, d, .04, .08))


# ---------------------------------------------------------------- âm thanh riêng cho Câu 20
def s_whistle():
    """Còi xuất phát: hai tiếng rung nhanh."""
    d = .62; t = tt(d); x = np.zeros(len(t))
    for o, L in [(0, .16), (.22, .38)]:
        tl = t - o; m = (tl >= 0) & (tl < L)
        f = 2900 + 170 * np.sin(2 * np.pi * 31 * np.clip(tl, 0, None))
        x += m * (osc(f) + .3 * osc(2 * f)) * np.clip(tl / .01, 0, 1) * np.clip((L - tl) / .03, 0, 1)
    x += .25 * fftfilt(noise(len(t)), lo=2200, hi=6500) * (np.abs(x) > .05)
    return norm(x)


def s_step():
    """Một bước chân lún cát."""
    t = tt(.09)
    return norm(fftfilt(noise(len(t)), lo=350, hi=3600) * np.exp(-t / .018) + .5 * osc(np.full(len(t), 90.0)) * np.exp(-t / .03))


def s_slowmo():
    """Băng chậm lại: cao độ tụt xuống + tiếng trầm."""
    d = .9; t = tt(d); p = t / d
    f = 1200 * (1 - p) ** 2 + 90
    x = norm(osc(f) + .4 * osc(2.01 * f)) * (1 - p) ** .6 + .7 * norm(fftfilt(noise(len(t)), hi=900)) * np.exp(-t / .25)
    return norm(x * fade(t, d, .01, .1))


def s_bell(f0):
    """Chuông về đích."""
    t = tt(1.6)
    x = sum(a * np.sin(2 * np.pi * f0 * k * t) * ad(t, .002, dc) for k, a, dc in [(1, 1, .5), (2.76, .45, .25), (5.4, .2, .12), (.5, .3, .7)])
    return norm(x)


def s_tock(hi):
    """Tích-tắc của đồng hồ."""
    t = tt(.06); f = 2600 if hi else 1900
    return norm(np.sin(2 * np.pi * f * t) * np.exp(-t / .008) + .4 * fftfilt(noise(len(t)), lo=3000) * np.exp(-t / .004))


def wind(d, seed):
    """Gió: tiếng xào xạc dày mỏng theo cơn."""
    r = np.random.default_rng(seed); n = int(d * SR); t = np.arange(n) / SR
    base = fftfilt(r.standard_normal(n), lo=180, hi=1400)
    gust = .55 + .45 * np.sin(2 * np.pi * (.07 * t + .3 * np.sin(2 * np.pi * .023 * t)))
    hiss = fftfilt(r.standard_normal(n), lo=2500, hi=7000) * (.3 + .7 * gust ** 3)
    return norm(norm(base) * gust + .35 * norm(hiss))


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


# ---------------------------------------------------------------- sự kiện
for e in EV:
    t0, ty, d = e['t'], e['type'], e.get('d', .6)
    if ty == 'open':                                         # nền đen mở ra sa mạc
        put(t0, s_riser(1.2), .08)
    elif ty == 'title':
        put(t0, s_dun(65.41, 1.4), .26)
        put(t0 + .05, s_shimmer(6, .25), .10)
    elif ty == 'whoosh':
        put(t0, s_whoosh(max(d, .3), 300, 2400), .11)
    elif ty == 'pop':
        put(t0, s_pop(e.get('n', 0)), .20, (e.get('n', 1) - 1) * .3)
    elif ty == 'draw':
        put(t0, s_draw(d), .06)
    elif ty == 'whistle':
        put(t0, s_whistle(), .20, .1)
    elif ty == 'ff':                                         # tua nhanh: bước chân dồn dập của hai shipper
        k = 0; tc = 0.0
        while tc < d - .05:
            put(t0 + tc, s_step(), .05 * (.7 + .3 * (k % 3 == 0)), -.5 if k % 2 else .5)
            k += 1; tc += .085 + .02 * rng.random()
        put(t0, s_sweep(d), .025)
    elif ty == 'slow':                                       # quay chậm sát vạch đích
        put(t0, s_slowmo(), .22)
    elif ty == 'heart':
        put(t0, s_heart(), .32)
    elif ty == 'finish':                                     # về đích
        put(t0, s_bell(1046.5 * e.get('f', 1)), .14, .2 if e.get('f', 1) < .9 else -.2)
        put(t0, s_pop(2), .10)
    elif ty == 'ding':
        put(t0, s_ding(1318.51 * e.get('f', 1)), .12)
    elif ty == 'stamp':                                      # "Gần như hòa!"
        put(t0, s_dun(55.0, 1.2), .34)
        put(t0, s_buzz(), .12)
    elif ty == 'rewind':
        put(t0, s_tape(R2 - t0 - .05), .26)
    elif ty == 'fanfare':
        put(t0, s_fanfare(), .24)
        put(t0 + .05, s_shimmer(9, .4), .12)
    elif ty == 'hmm':
        put(t0, s_hmm(), .15)
    elif ty == 'clock':                                      # chọn đáp án: đồng hồ tích tắc
        k = 0
        while k * .5 < d:
            put(t0 + k * .5, s_tock(k % 2 == 0), .10, .15 if k % 2 else -.15); k += 1
    elif ty == 'card':
        put(t0, s_whoosh(.35, 500, 2600, .3, -.3), .09)
    elif ty == 'scan':
        put(t0, s_scan(1.25), .09)
    elif ty == 'chime':
        put(t0, s_chime(), .26)
        put(t0 + .1, s_shimmer(9, .45), .14)

# ---------------------------------------------------------------- nhạc nền
tm = np.arange(N) / SR
def env(points):
    ts, vs = zip(*points)
    return np.interp(tm, ts, vs)
def addm(buf, t0, x):
    i0 = int(round(t0 * SR)); i1 = min(N, i0 + len(x))
    if i1 > i0: buf[i0:i1] += x[:i1 - i0]
# gió lùa qua rừng + chim hót xa gần suốt phần ngoài trời
wd = wind(DUR, 7)
g_w = env([(0, 0), (.4, .9), (OUT0, .9), (OUT0 + 1.0, .35), (DUR, .35)])
MUS[:, 0] += .034 * wd * g_w; MUS[:, 1] += .034 * np.roll(wd, 900) * g_w
MUS += .05 * chim_rung(DUR, 11) * g_w[:, None]
# A) câu hỏi mở đầu: nền trầm căng dần tới tiếng còi
tA = tt(R1 + .4)
drone = sum(np.sin(2 * np.pi * f * tA + rng.uniform(0, 6.28)) for f in (41.2, 41.45, 61.74, 82.41))
drone = norm(fftfilt(drone, hi=480)) * np.clip(tA / 1.0, 0, 1) ** 1.4 * np.clip((R1 + .4 - tA) / .4, 0, 1)
put(0, drone, .10, buf=MUS)
# B) cuộc đua: nhịp 120 BPM (Em – C – G – D)
BEAT = .5; B0 = R1; B1 = OUT0 + .5
CH = [(52, [64, 67, 71]), (48, [64, 67, 72]), (55, [62, 67, 71]), (50, [62, 66, 69])]
tp = tt(.4); arp = np.zeros(N); bass = np.zeros(N); kick = np.zeros(N); hat = np.zeros(N)
b = 0; tb0 = B0
while tb0 < B1:
    root, notes = CH[b % 4]
    for i in range(8):
        ts = tb0 + i * BEAT / 2
        f = mtof(notes[[0, 2, 1, 2, 0, 2, 1, 2][i]] + 12)
        addm(arp, ts, (np.sin(2 * np.pi * f * tp) + .3 * np.sin(4 * np.pi * f * tp) * np.exp(-tp / .05)) * ad(tp, .003, .12) * (1 if i % 2 == 0 else .65))
    fb = mtof(root - 12)
    for i in range(8):                                     # bass móc nhịp
        tb = tt(BEAT / 2)
        addm(bass, tb0 + i * BEAT / 2, (np.sin(2 * np.pi * fb * tb) + .3 * np.sin(4 * np.pi * fb * tb)) * ad(tb, .005, .16) * (1 if i % 2 == 0 else .55))
    for o in range(4):
        tk = tt(.35); addm(kick, tb0 + o * BEAT, osc(48 + 75 * np.exp(-tk / .03)) * np.exp(-tk / .16))
    for i in range(8):
        sh = fftfilt(noise(int(.05 * SR)), lo=7000) * np.exp(-np.arange(int(.05 * SR)) / SR / .015)
        addm(hat, tb0 + i * BEAT / 2 + BEAT / 4, .25 * sh / np.abs(sh).max())
    b += 1; tb0 += 4 * BEAT
groove = .45 * norm(arp) + .6 * norm(fftfilt(bass, hi=420)) + .42 * norm(kick) + .16 * norm(hat)
dull = norm(fftfilt(groove, hi=380))                      # bản "nghe qua tường" lúc quay chậm
V1 = ARR['vong1'] + .25
g_g = env([(0, 0), (B0, 0), (B0 + .3, 1), (SLOW1, 1), (SLOW1 + .3, 0), (V1, 0), (V1 + .3, .75), (BUT, .75), (BUT + .12, 0),
           (R2, 0), (R2 + .2, 1), (ARR['vang'], 1), (ARR['vang'] + .6, .7), (P_CHON, .7), (P_CHON + .6, .45), (OUT0, .45), (OUT0 + .5, 0), (DUR, 0)])
g_d = env([(0, 0), (SLOW1, 0), (SLOW1 + .3, .55), (V1, .55), (V1 + .3, 0), (DUR, 0)])
mB = .9 * groove * g_g + .9 * dull * g_d
MUS[:, 0] += .17 * mB; MUS[:, 1] += .17 * mB
# C) thẻ mã QR: hợp âm sáng, lấp lánh rồi tắt dần
tC = tt(DUR - OUT0)
pad = sum(np.sin(2 * np.pi * mtof(m) * dt * tC + rng.uniform(0, 6.28)) for m in (52, 59, 64, 67, 71) for dt in (.997, 1.003))
pad = norm(fftfilt(pad, hi=1600)) * np.clip(tC / .6, 0, 1) * np.clip((len(tC) / SR - tC) / 1.6, 0, 1)
put(OUT0, pad, .14, buf=MUS)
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
