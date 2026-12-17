# Tổng hợp hiệu ứng âm thanh + nhạc nền cho VIDEO Rèm kính ô tô (KHÔNG có giọng đọc: lồng giọng Vbee sau).
# python3 sfx.py events-video.json <thời_lượng_s> mix.wav nhac.wav hieuung.wav
# Mốc thời gian: events-video.json (render.js info xuất từ video.js) + timeline-video.js (mốc từng cảnh),
# nên tiếng khớp hình tuyệt đối. Bộ công cụ tổng hợp âm chép từ cay-cau/nguon/sfx.py; thêm TIẾNG GỐC của clip mở đầu
# (clip/video-goc.mp4), tiếng mô-tơ rèm (cao độ theo đúng tốc độ rèm v(t) trong hình), tiếng tua lại, tiếng khoang xe
# đang chạy, tiếng bấm nút, tiếng "đóng băng" khung hình và cú phóng vào mô phỏng 3D.
import sys, json, wave, os, subprocess
import numpy as np

SR = 44100
EVP, DUR = sys.argv[1], float(sys.argv[2])
OUT_MIX, OUT_MUS, OUT_SFX = sys.argv[3:6]
HERE = os.path.dirname(os.path.abspath(__file__))
N = int(round(SR * DUR))
rng = np.random.default_rng(717)
SFX = np.zeros((N, 2))
MUS = np.zeros((N, 2))
J = json.load(open(EVP))
EV = J['EV']
OUT0 = J['INFO']['OUT0']
CL = J['INFO']['CL']           # mốc của clip gốc: chậm dần rồi dừng, đẩy máy, khoang 3D nở ra từ ô kính, nhạc vào
_tl = open(os.path.join(HERE, 'timeline-video.js'), encoding='utf-8').read()
TL = json.loads(_tl[_tl.index('{'):_tl.rindex('}') + 1])
SC = {s['id']: s for s in TL['scenes']}
P = {k: SC[k]['t0'] for k in SC}
CUE = {k: SC[k]['cues'] for k in SC}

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


# ---------------------------------------------------------------- âm thanh riêng cho bài Rèm kính
def clip_audio(d):
    """Tiếng gốc của clip (lời mẹ, bé Bon, cô giáo) từ clip/video-goc.mp4, 0 → d giây, tắt dần ở cuối."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, 'clip', 'video-goc.mp4'), '-t', f'{d + .05:.3f}',
                          '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype='<f4').reshape(-1, 2).astype(float)[:int(d * SR)]
    t = np.arange(len(x)) / SR
    x *= np.clip((d - t) / .35, 0, 1)[:, None] * np.clip(t / .02, 0, 1)[:, None]
    return x / max(np.abs(x).max(), 1e-9)


def s_click():
    """Nút rèm trên cửa: bấm xuống (tách) rồi nhả (tách nhỏ hơn)."""
    t = tt(.2); x = np.zeros(len(t))
    for o, g in [(0, 1), (.075, .45)]:
        tl = np.clip(t - o, 0, None); m = t >= o
        x += g * m * (fftfilt(noise(len(t)), lo=1800, hi=9000) * np.exp(-tl / .0028) + .55 * np.sin(2 * np.pi * 3300 * tl) * np.exp(-tl / .005))
    x += .45 * osc(190 + 90 * np.exp(-t / .01)) * np.exp(-t / .03)
    return norm(x)


def s_motor(d, v0, v1, ff=0, down=0):
    """Mô-tơ rèm điện: tiếng rè êm, cao độ và độ lớn theo tốc độ rèm (v0 → v1 cm/s); ff = tua nhanh, down = hạ rèm."""
    t = tt(d); p = t / max(d, 1e-3)
    v = v0 + (v1 - v0) * p
    k = np.clip(v / 10, 0, 1.8)
    f = (92 + 88 * k) * (1.75 if ff else 1) * (.93 if down else 1)
    ph = 2 * np.pi * np.cumsum(f) / SR
    hum = sum(np.sin(m * ph + rng.uniform(0, 6.28)) / m ** 1.15 for m in range(1, 10))
    whine = .3 * np.sin(4.5 * ph) * (.65 + .35 * np.sin(2 * np.pi * 7 * t))
    brush = .22 * norm(tvbp(noise(len(t)), 1900 + 1500 * np.clip(k, 0, 1.2), .6))
    x = norm(fftfilt(hum, hi=1500)) + whine + brush
    amp = .3 + .7 * np.clip(k, 0, 1)
    return norm(x) * amp * fade(t, d, .04, .09)


def s_stop():
    """Rèm chạm mốc / dừng: tiếng 'tộc' cơ khí nhẹ."""
    t = tt(.4)
    x = osc(78 + 40 * np.exp(-t / .015)) * np.exp(-t / .09) + .35 * fftfilt(noise(len(t)), lo=900, hi=5000) * np.exp(-t / .006)
    return norm(x)


def s_rewind(d):
    """Tua lại kiểu băng từ: tiếng rít cao dần, rung nhanh."""
    t = tt(d); p = t / d
    f = 260 * 6 ** p
    ph = np.cumsum(f) / SR
    saw = 2 * (ph % 1) - 1
    x = fftfilt(saw, hi=5000) * (.55 + .45 * np.sin(2 * np.pi * 26 * t))
    x += .6 * norm(tvbp(noise(len(t)), 1400 + 3200 * p, .5))
    return norm(x) * fade(t, d, .03, .08)


def s_freeze():
    """Khung hình đóng băng: tiếng màn trập + hơi gió hạ giọng."""
    t = tt(1.0); x = np.zeros(len(t))
    for o, g in [(0, 1), (.055, .7)]:
        tl = np.clip(t - o, 0, None)
        x += g * (t >= o) * fftfilt(noise(len(t)), lo=1500, hi=8000) * np.exp(-tl / .004)
    x += .5 * osc(140 + 60 * np.exp(-t / .02)) * np.exp(-t / .05)
    w = s_whoosh(.7, 1600, 300, .2, -.2, .25)
    st = stereo(norm(x), 0)
    st[:len(w)] += .45 * w
    return st / np.abs(st).max()


def s_zoom(d):
    """Phóng vào ô kính: gió hút + âm dâng."""
    w = s_whoosh(d, 140, 3400, -.25, .25, .85)
    r = stereo(s_riser(d), 0)
    n = min(len(w), len(r))
    st = .7 * w[:n] + .5 * r[:n]
    return st / np.abs(st).max()


def s_glide(d, pk=.5):
    """Đẩy máy vào ô kính, khoang xe 3D nở ra: gió lướt êm dâng tới giữa cú hòa rồi lặng dần, kèm hợp âm ấm nở chậm (không 'bùm')."""
    t = tt(d); p = t / d
    w = s_whoosh(d, 170, 2100, -.25, .25, pk)
    up = np.clip((p - .15) / max(pk - .15, 1e-3), 0, 1) ** 1.6
    down = np.exp(-np.clip(t - pk * d, 0, None) / .8)
    chord = sum(a * np.sin(2 * np.pi * f * dt * t + rng.uniform(0, 6.28)) for f, a in [(146.83, 1), (220.0, .7), (293.66, .5), (369.99, .3)] for dt in (.997, 1.003))
    pad = norm(fftfilt(chord, hi=1100)) * up * down * fade(t, d, .02, .4)
    # lớp gió nền vào ngay từ đầu (lên trong .35 s): tiếng không bị hẫng giữa lúc tiếng gốc của clip tắt và lúc gió lướt dâng lên
    air = norm(fftfilt(noise(len(t)), lo=250, hi=1500)) * fade(t, d, .35, .3) * np.where(p < pk, 1, ((1 - p) / (1 - pk)) ** 1.4)
    st = .75 * w + .4 * stereo(pad, 0) + .24 * stereo(air, 0)
    return st / np.abs(st).max()


def s_boom():
    """Cú 'bùm' điện ảnh khi lao vào khoang xe 3D."""
    t = tt(2.8)
    sub = osc(36 + 54 * np.exp(-t / .07)) * np.exp(-t / .95)
    body = norm(fftfilt(noise(len(t)), hi=320)) * np.exp(-t / .22)
    crack = norm(fftfilt(noise(len(t)), lo=1800)) * np.exp(-t / .018)
    tail = norm(fftfilt(noise(len(t)), lo=200, hi=1200)) * ad(t, .05, .6) * .25
    return norm(sub + .45 * body + .22 * crack + tail)


def cabin(d, seed, fi=.5):
    """Trong khoang xe đang chạy (stereo): ù trầm của đường, lốp lăn, gió rít khẽ, thỉnh thoảng bánh xe qua khe nối.
    fi: thời gian lên dần — ở đoạn mở đầu, tiếng khoang xe vào sớm và rất chậm dưới cuối clip gốc làm cầu nối tiếng sang 3D."""
    r = np.random.default_rng(seed); n = int(round(d * SR)); out = np.zeros((n, 2)); t = np.arange(n) / SR
    mod = fftfilt(r.standard_normal(n), hi=.6); mod = .75 + .25 * np.tanh(2 * mod / max(mod.std(), 1e-9))
    for ch in range(2):
        rumble = norm(fftfilt(r.standard_normal(n), lo=22, hi=130))
        roar = norm(fftfilt(r.standard_normal(n), lo=240, hi=950))
        wind = norm(fftfilt(r.standard_normal(n), lo=1300, hi=4200))
        out[:, ch] = .85 * rumble + .3 * roar * mod + .06 * wind
    tc = r.uniform(1, 3); tb = np.arange(int(.25 * SR)) / SR
    while tc < d - .5:                                       # khe nối mặt đường: bánh trước rồi bánh sau
        for o, g in [(0, 1), (.36, .8)]:
            x = (np.sin(2 * np.pi * (62 + 30 * np.exp(-tb / .02)) * tb) * np.exp(-tb / .06)) * g * r.uniform(.6, 1)
            i0 = int((tc + o) * SR); i1 = min(n, i0 + len(x))
            if i1 > i0:
                out[i0:i1] += 1.3 * x[:i1 - i0, None]
        tc += r.uniform(2.2, 5.5)
    out /= np.abs(out).max()
    return out * fade(t, d, fi, .9)[:, None]


# ---------------------------------------------------------------- sự kiện
for e in EV:
    t0, ty, d = e['t'], e['type'], e.get('d', .6)
    if ty == 'clip':
        put(t0, clip_audio(d), .46)
    elif ty == 'freeze':
        put(t0, s_freeze(), .16)
    elif ty == 'zoom':
        put(t0, s_zoom(d), .13)
    elif ty == 'settle':
        put(t0, s_whoosh(d, 1500, 280, .15, -.15, .3), .055)
    elif ty == 'glide':
        put(t0, s_glide(d, e.get('pk', .5)), .14)
    elif ty == 'boom':
        put(t0, s_boom(), .34)
    elif ty == 'cabin':
        put(t0, cabin(d, int(t0 * 10), e.get('fi', .5)), .05)
    elif ty == 'click':
        put(t0, s_click(), .16, .25)
    elif ty == 'motor':
        put(t0, s_motor(d, e['v0'], e['v1'], e.get('ff', 0), e.get('down', 0)), .085 if not e.get('ff') else .1, .3)
    elif ty == 'stop':
        put(t0, s_stop(), .13, .3)
    elif ty == 'rewind':
        put(t0, s_rewind(d), .07)
    elif ty == 'title':
        put(t0, s_dun(65.41, 1.4), .22)
        put(t0 + .05, s_shimmer(6, .25), .08)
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
    elif ty == 'sweep':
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
    else:
        print('CHÚ Ý: chưa có tiếng cho sự kiện', ty)

# ---------------------------------------------------------------- nhạc nền
# 96 BPM (D – A – Bm – G). Clip gốc giữ nguyên tiếng của nó; nhạc lên dần (1,6 s) từ giữa lúc khoang xe 3D nở ra từ ô kính,
# sôi nổi ở phần mở đầu, lắng khi đọc đề và chọn đáp án, chắc dần qua bốn bước giải, đậm nhất ở KẾT QUẢ,
# chùng xuống ở BẪY, tươi lại khi GIỚI THIỆU WEB, rồi nhường chỗ cho hợp âm sáng của phần kết.
tm = np.arange(N) / SR
def env(points):
    ts, vs = zip(*points)
    return np.interp(tm, ts, vs)
def addm(buf, t0, x):
    i0 = int(round(t0 * SR)); i1 = min(N, i0 + len(x))
    if i1 > i0: buf[i0:i1] += x[:i1 - i0]
BEAT = 60 / 96; B0 = CL['mu']; B1 = OUT0
CH = [(50, [66, 69, 74]), (45, [64, 69, 73]), (47, [66, 71, 74]), (43, [67, 71, 74])]
tp = tt(.6); arp = np.zeros(N); bass = np.zeros(N); kick = np.zeros(N); hat = np.zeros(N); pad = np.zeros(N)
b = 0; tb0 = B0
while tb0 < B1 + 4 * BEAT:
    root, notes = CH[b % 4]
    for i in range(8):
        ts = tb0 + i * BEAT / 2
        f = mtof(notes[[0, 1, 2, 1, 0, 2, 1, 2][i]])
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
    """Mức theo cảnh: lv(('hook', .6), ('de', .5), …) → đường bao chuyển mềm ở đầu mỗi cảnh; cảnh 'hook' lên dần từ B0."""
    pts = [(0, 0), (B0 - .01, 0)]
    for k, v in pairs:
        t = B0 - .01 if k == 'hook' else P[k] if k in P else (B1 if k == 'outro' else float(k))
        pts += [(t, pts[-1][1]), (t + (1.6 if k == 'hook' else X), v)]
    pts += [(B1 + .8, 0), (DUR, 0)]
    return env(sorted(pts, key=lambda q: q[0]))
g_arp = lv(('hook', .6), ('de', .45), ('chon', .4), ('b1', .7), ('casio', .65), ('kq', 1), ('bay', .5), ('web', .75), ('outro', .75))
g_bass = lv(('hook', .85), ('de', .65), ('chon', .6), ('b1', .85), ('kq', 1), ('bay', .8), ('web', .85), ('outro', .85))
g_kick = lv(('hook', .6), ('de', 0), ('chon', 0), ('b1', .5), ('casio', .45), ('kq', 1), ('bay', .3), ('web', .5), ('outro', .5))
g_hat = lv(('hook', .5), ('de', .3), ('chon', .55), ('b1', .45), ('casio', .6), ('kq', 1), ('bay', 0), ('web', .55), ('outro', .55))
g_pad = lv(('hook', .35), ('de', .35), ('chon', .3), ('b1', 0), ('kq', 1), ('bay', 0), ('web', .35), ('outro', .35))
mB = (.5 * norm(arp) * g_arp + .55 * norm(fftfilt(bass, hi=400)) * g_bass + .32 * norm(kick) * g_kick + .14 * norm(hat) * g_hat
      + .22 * norm(fftfilt(pad, hi=1400)) * g_pad)
MUS[:, 0] += .18 * mB; MUS[:, 1] += .18 * mB
# BẪY: nền trầm căng nhẹ
tD = tt(P['web'] + X - P['bay'])
drone = sum(np.sin(2 * np.pi * f * tD + rng.uniform(0, 6.28)) for f in (73.42, 73.7, 110.0))
put(P['bay'], norm(fftfilt(drone, hi=420)) * fade(tD, len(tD) / SR, 1.2, 1.4), .07, buf=MUS)
# phần kết: hợp âm sáng, lấp lánh rồi tắt dần
tC = tt(DUR - OUT0)
qp = sum(np.sin(2 * np.pi * mtof(m) * dt * tC + rng.uniform(0, 6.28)) for m in (50, 57, 64, 66, 69, 73) for dt in (.997, 1.003))
qp = norm(fftfilt(qp, hi=1600)) * np.clip(tC / .6, 0, 1) * np.clip((len(tC) / SR - tC) / 1.8, 0, 1)
put(OUT0, qp, .13, buf=MUS)
fi = np.clip(tm / .02, 0, 1)[:, None]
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
