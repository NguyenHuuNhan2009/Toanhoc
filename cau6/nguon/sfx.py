# Tổng hợp hiệu ứng âm thanh + nhạc nền nhẹ cho ĐOẠN MỞ ĐẦU Câu 6 (KHÔNG có giọng đọc).
# python3 sfx.py events.json <thời_lượng_s> mix.wav nhac.wav hieuung.wav
# Mốc thời gian lấy từ events.json (do render.js xuất từ mo-dau.js) nên khớp hình tuyệt đối.
# Bộ công cụ tổng hợp âm (lọc, sóng, tiếng tích, bóp, vút…) chép từ cau10/nguon/sfx.py.
import sys, json, wave
import numpy as np

SR = 44100
EVP, DUR = sys.argv[1], float(sys.argv[2])
OUT_MIX, OUT_MUS, OUT_SFX = sys.argv[3:6]
N = int(round(SR * DUR))
rng = np.random.default_rng(6)
SFX = np.zeros((N, 2))
MUS = np.zeros((N, 2))
J = json.load(open(EVP))
EV = J['EV']
T = J['INFO']['T']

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



# ---------------------------------------------------------------- âm thanh riêng cho Câu 6
def s_rip():
    """Giấy kraft rách toạc: chuỗi tiếng xé lạo xạo, mạnh dần rồi tắt."""
    t = tt(.7); x = np.zeros(len(t))
    r = np.random.default_rng(12); tc = 0.0
    while tc < .5:
        tl = t - tc; m = tl >= 0
        burst = fftfilt(noise(len(t)), lo=900 + r.uniform(0, 1500), hi=7000) * np.exp(-np.clip(tl, 0, None) / r.uniform(.006, .02)) * m
        x += burst * r.uniform(.4, 1) * (1 - tc / .6)
        tc += r.uniform(.006, .03)
    body = fftfilt(noise(len(t)), lo=300, hi=2600) * ad(t, .01, .16)
    return norm(norm(x) + .5 * norm(body))


def s_glass():
    """Tiếng 'tinh' của thủy tinh khi chọc qua giấy."""
    t = tt(1.4)
    x = sum(a * np.sin(2 * np.pi * f * t) * ad(t, .001, dc) for f, a, dc in [(3150, 1, .35), (4410, .6, .22), (6280, .35, .14), (8100, .2, .08)])
    return norm(x)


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


# ---------------------------------------------------------------- sự kiện
for e in EV:
    t0, ty = e['t'], e['type']
    if ty == 'key':
        put(t0, s_key(), .07, rng.uniform(-.3, .3))
    elif ty == 'pop':
        put(t0, s_pop(e.get('n', 0)), .22, (e.get('n', 1) - 1) * .3)
    elif ty == 'descend':
        d = e['d']
        put(t0, s_whoosh(d, 900, 260, .2, -.1, .55), .09)
        tb = .25
        while tb < d - .05:                                  # nhịp tim nhanh dần
            put(t0 + tb, s_heart(), .34)
            tb += .62 - .28 * tb / d
    elif ty == 'slam':
        put(t0, s_whoosh(.3, 2600, 300, 0, 0, .35), .32)
    elif ty == 'rip':
        put(t0, s_rip(), .55)
        put(t0 + .01, s_glass(), .22, .2)
        put(t0, s_dun(42.0, 1.4), .55)
        put(t0, fftfilt(noise(int(.08 * SR)), hi=2500) * np.exp(-np.arange(int(.08 * SR)) / SR / .02), .45)
    elif ty == 'stamp':
        put(t0, s_dun(55.0, 1.2), .42)
        put(t0, s_buzz(), .16)
        tl = tt(T['rw0'] - t0)
        put(t0 + .15, np.sin(2 * np.pi * 3600 * tl) * fade(tl, len(tl) / SR, .25, .15), .018)   # ù tai
    elif ty == 'rewind':
        put(t0, s_tape(e['d']), .30)
    elif ty == 'flash':
        put(t0, s_shimmer(8, .3), .22)
        put(t0, s_whoosh(.5, 3000, 600, -.4, .4), .14)
    elif ty == 'morph':
        put(t0, s_sweep(e['d']), .10)
        put(t0, s_whoosh(e['d'], 300, 1800), .10)
    elif ty == 'card':
        put(t0, s_whoosh(.35, 500, 2600, .3, -.3), .10)
    elif ty == 'count':
        d, n = e['d'], 11
        for i in range(n):
            put(t0 + d * (1 - (1 - i / n) ** 1.6), s_row(), .10)
        put(t0 + d, s_ding(1318.51), .14)
    elif ty == 'title':
        put(t0, s_dun(65.41, 1.4), .30)
        put(t0 + .05, s_shimmer(6, .25), .12)
    elif ty == 'sweep':
        put(t0, s_slide(e['d']), .07)
    elif ty == 'hmm':
        put(t0, s_hmm(), .16)
    elif ty == 'tick':
        put(t0, s_tick(), .14)
    elif ty == 'riser':
        put(t0, s_riser(e['d']), .22)
    elif ty == 'chime':
        put(t0, s_chime(), .30)
        put(t0 + .1, s_shimmer(9, .45), .16)
    elif ty == 'scan':
        put(t0, s_scan(e['d']), .10)
    elif ty == 'beep':
        put(t0, s_beep(), .18)
    elif ty == 'arrow':
        put(t0, s_pop(2), .14)

# ---------------------------------------------------------------- nhạc nền
tm = np.arange(N) / SR
# A) hồi hộp trước cú rơi: nền trầm phồng dần
tA = tt(T['hit'])
drone = sum(np.sin(2 * np.pi * f * tA + rng.uniform(0, 6.28)) for f in (55.0, 55.3, 82.41, 110.0))
drone = norm(fftfilt(drone, hi=500)) * np.clip(tA / 1.2, 0, 1) ** 1.5 * np.clip((T['hit'] - tA) / .05, 0, 1)
put(0, drone, .16, buf=MUS)
# B) nhịp nhẹ khi phân tích (100 BPM, Am – F – C – G)
BEAT = .6; B0 = T['rw1'] + .1; B1 = T['qr0']
CH = [(57, [69, 72, 76]), (53, [65, 69, 72]), (48, [64, 67, 72]), (55, [67, 71, 74])]
tp = tt(.5); arp = np.zeros(N); bass = np.zeros(N); drum = np.zeros(N)
def addm(buf, t0, x):
    i0 = int(round(t0 * SR)); i1 = min(N, i0 + len(x))
    if i1 > i0: buf[i0:i1] += x[:i1 - i0]
b = 0; tb0 = B0
while tb0 < B1:
    root, notes = CH[b % 4]
    for i in range(8):
        ts = tb0 + i * BEAT / 2
        if ts >= B1: break
        f = mtof(notes[[0, 1, 2, 1, 0, 2, 1, 2][i]] + 12)
        addm(arp, ts, (np.sin(2 * np.pi * f * tp) + .3 * np.sin(4 * np.pi * f * tp) * np.exp(-tp / .06)) * ad(tp, .003, .16) * (1 if i % 2 == 0 else .7))
    fb = mtof(root - 12); tbb = tt(4 * BEAT)
    addm(bass, tb0, (np.sin(2 * np.pi * fb * tbb) + .25 * np.sin(4 * np.pi * fb * tbb)) * ad(tbb, .02, 1.2) * fade(tbb, 4 * BEAT, .01, .2))
    for o in (0, 2 * BEAT):
        tk = tt(.4); addm(drum, tb0 + o, osc(50 + 70 * np.exp(-tk / .035)) * np.exp(-tk / .18))
    for i in range(8):
        sh = fftfilt(noise(int(.06 * SR)), lo=6500) * np.exp(-np.arange(int(.06 * SR)) / SR / .02)
        addm(drum, tb0 + i * BEAT / 2, .25 * sh / np.abs(sh).max() * (1.3 if i % 2 else .7))
    b += 1; tb0 += 4 * BEAT
envB = np.clip((tm - B0) / .8, 0, 1) * np.clip((B1 + .3 - tm) / .6, 0, 1)
mB = (.5 * norm(arp) + .55 * norm(fftfilt(bass, hi=400)) + .35 * norm(drum)) * envB
MUS[:, 0] += .17 * mB; MUS[:, 1] += .17 * mB
# C) thẻ QR: hợp âm sáng, lấp lánh rồi tắt dần
tC = tt(DUR - T['qr0'])
pad = sum(np.sin(2 * np.pi * mtof(m) * dt * tC + rng.uniform(0, 6.28)) for m in (48, 55, 64, 67, 71) for dt in (.997, 1.003))
pad = norm(fftfilt(pad, hi=1600)) * np.clip(tC / .6, 0, 1) * np.clip((len(tC) / SR - tC) / 1.6, 0, 1)
put(T["qr0"], pad, .14, buf=MUS)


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
