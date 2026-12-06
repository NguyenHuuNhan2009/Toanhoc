# Tổng hợp hiệu ứng âm thanh + nhạc nền nhẹ cho video Câu 10 (KHÔNG có giọng đọc).
# python3 sfx.py events.json <thời_lượng_s> mix.wav nhac.wav hieuung.wav
# Mốc thời gian lấy từ events.json (do render.js xuất từ scenes.js) nên khớp hình tuyệt đối.
import sys, json, wave
import numpy as np

SR = 44100
EVP, DUR = sys.argv[1], float(sys.argv[2])
OUT_MIX, OUT_MUS, OUT_SFX = sys.argv[3:6]
N = int(round(SR * DUR))
rng = np.random.default_rng(10)
SFX = np.zeros((N, 2))
MUS = np.zeros((N, 2))
J = json.load(open(EVP))
EV = J['EV']
T_MAIN = J['INFO']['T_END']
HK = J['INFO']['HOOK']   # mốc đoạn mở đầu (do kichban.py tính theo lời dẫn)
T_HIT, T_FRZ, T_RW0, T_RW1, T_SC0, T_SC1 = (HK[k] for k in ('T_HIT', 'T_FRZ', 'T_RW0', 'T_RW1', 'T_SC0', 'T_SC1'))
T_TXT2, T_PILL = HK['T_TXT2'], HK['T_PILL']
OUT0 = J['INFO']['OUT0']   # bắt đầu thẻ kết
SCN = {s['id']: s for s in J['TL']['scenes']}
YN0 = SCN['y_nghia']['t0']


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


# ---------------------------------------------------------------- 1) đoạn mở đầu (0 → T_SC1)
HD = 8.4
th = tt(HD)
hk = np.zeros(len(th))
f0 = np.where(th < T_HIT, 31 + 5 * th / T_HIT, 36 + 24 * np.clip((th - T_HIT) / .18, 0, 1))
ph = 2 * np.pi * np.cumsum(f0) / SR
eng = sum(np.sin(k * ph + rng.uniform(0, 6.28)) / k ** .9 for k in range(1, 14))
eng *= fftfilt((.55 + .45 * (np.sin(ph * .5) > 0)).astype(float), hi=60)
eng += .35 * fftfilt(noise(len(th)), hi=220)
eng = fftfilt(eng, hi=700)
x_ = th - T_HIT
sq_f = 2700 + 380 * np.sin(2 * np.pi * 27 * x_) + 500 * np.clip(x_, 0, None)
scr = .55 * (osc(sq_f) + .5 * osc(sq_f * 1.48) + .3 * osc(sq_f * 2.13)) + .9 * fftfilt(noise(len(th)), lo=1500)
scr *= np.clip((th - T_HIT) / .005, 0, 1) * np.clip((T_FRZ + .03 - th) / .02, 0, 1) * (.6 + .4 * np.abs(np.sin(2 * np.pi * 13 * x_)))
clank = sum(a * np.sin(2 * np.pi * f * x_) for f, a in [(420, .5), (1130, .35), (2380, .25), (3720, .15)]) * ad(np.clip(x_, 0, None), .002, .16) * (x_ >= 0)
drive_mix = .30 * eng * np.clip(th / .03, 0, 1) * np.clip((T_FRZ - th) / .008, 0, 1) + .22 * scr + .35 * clank
hk += drive_mix
# đóng băng: BÙM + ù tai
x_ = th - T_FRZ
fb = 38 + 70 * np.exp(-np.clip(x_, 0, None) * 10)
hk += .9 * np.sin(2 * np.pi * np.cumsum(np.where(x_ >= 0, fb, 0)) / SR) * ad(np.clip(x_, 0, None), .004, .55) * (x_ >= 0)
hk += .45 * fftfilt(noise(len(th)), hi=3000) * ad(np.clip(x_, 0, None), .001, .07) * (x_ >= 0)
hk += .022 * np.sin(2 * np.pi * 3600 * th) * np.clip((th - T_FRZ - .15) / .25, 0, 1) * np.clip((T_RW0 - th) / .15, 0, 1)
# tua lại: tiếng xe phát ngược, nhanh dần + rít băng từ
seg = drive_mix[int(.10 * SR):int(T_FRZ * SR)][::-1]
m = (th >= T_RW0) & (th < T_RW1)
idx = np.linspace(0, len(seg) - 1, m.sum()) ** 1.0
rev = np.zeros(len(th)); rev[m] = np.interp(idx, np.arange(len(seg)), seg)
w_rw = np.clip((th - T_RW0) / .04, 0, 1) * np.clip((T_RW1 - th) / .08, 0, 1)
hk += .8 * rev * w_rw
pr = np.clip((th - T_RW0) / (T_RW1 - T_RW0), 0, 1)
fw = (380 + 1500 * np.sin(np.pi * pr) ** .7) * (1 + .07 * np.sin(2 * np.pi * 29 * th))
rw = (osc(fw) + .45 * osc(fw * 2.01) + .25 * osc(fw * 3.03)) * (.55 + .45 * np.sin(2 * np.pi * 16 * th) ** 2)
hk += .10 * (.5 * rw + .8 * fftfilt(noise(len(th)), lo=2500)) * np.clip((th - T_RW0) / .05, 0, 1) * np.clip((T_RW1 - th) / .08, 0, 1)
# chớp chuyển cảnh + quét X-quang
x_ = th - T_RW1
hk += .18 * (fftfilt(noise(len(th)), lo=4000) + .5 * osc(2000 + 2000 * np.clip(x_ / .15, 0, 1))) * ad(np.clip(x_, 0, None), .005, .15) * (x_ >= 0)
hkst = stereo(hk, 0)
sc = s_scan(T_SC1 - T_SC0)
hkst[int(T_SC0 * SR):int(T_SC0 * SR) + len(sc)] += stereo(sc * .11, 0)[:len(hkst) - int(T_SC0 * SR)]
put(0, hkst / np.abs(hkst).max(), .80)
# gõ chữ hai dòng câu hỏi
l1, l2 = 'Máy cày này vượt được đỉnh dốc,', 'hay sẽ cạ gầm?'
for line, a0, a1 in [(l1, .12, 1.85), (l2, 1.95, 2.75)]:
    for k in range(1, len(line) + 1):
        tk = a0 + (a1 - a0) * k / len(line) - .5 * (a1 - a0) / len(line)
        g = .05 if line[k - 1] == ' ' else .085
        put(tk, s_tick(), g, rng.uniform(-.35, .35))
# "Lỗi tài xế… hay lỗi Toán?" + "Tua lại xem nào!"
put(T_TXT2, s_dun(55.0), .30)
put(T_TXT2, s_whoosh(.45, 400, 3000, .3, -.3), .10)
put(T_PILL, s_pop(4), .20, .1)
# tiếng dế đêm (cảnh màu)
put(0, crickets(T_FRZ + .1, 3), .022, -.5)
put(.4, crickets(T_FRZ - .3, 4), .018, .55)

# ---------------------------------------------------------------- 2) hiệu ứng theo sự kiện
DINGF = [1046.5, 1174.66, 1318.51, 1567.98, 1318.51, 1567.98, 2093.0]
nd = 0
for e in EV:
    t0, ty = e['t'], e['type']
    if ty == 'hook':
        continue
    if ty == 'tick':
        put(t0, s_tick(), .10, rng.uniform(-.25, .25))
    elif ty == 'row':
        put(t0, s_row(), .045, .2)
    elif ty == 'pop':
        put(t0, s_pop(e.get('n', 0)), .17, -.3 + .15 * (e.get('n', 0) % 5))
    elif ty == 'shimmer':
        put(t0 - .02, s_shimmer(), .11)
    elif ty == 'whoosh':
        put(t0 - .18, s_whoosh(), .20)
    elif ty == 'swoosh':
        put(t0 - .1, s_whoosh(.4, 500, 4000, .5, -.5, .35), .16)
    elif ty == 'ding':
        put(t0, s_ding(DINGF[nd % len(DINGF)]), .12, .15); nd += 1
    elif ty == 'hmm':
        put(t0, s_hmm(), .15)
    elif ty == 'buzz':
        put(t0, s_buzz(), .22)
    elif ty == 'riser':
        put(t0, s_riser(e['d']), .13)
    elif ty == 'drive':
        if e.get('loud'):
            put(t0, s_drive(e['d'], 1), .17)
        else:
            put(t0, s_drive(e['d']), .085)
    elif ty == 'sweep':
        put(t0, s_sweep(e['d']), .045)
    elif ty == 'slide':
        put(t0, s_slide(e['d']), .07)
    elif ty == 'keys':
        for k in range(e['n']):
            put(t0 + k * .17 + rng.uniform(-.015, .015), s_key(), .13, .1)
    elif ty == 'fanfare':
        put(t0 - .02, s_fanfare(), .24)
    elif ty == 'draw':
        put(t0, s_draw(e['d']), .05)
    elif ty == 'chime':
        put(t0, s_chime(), .22)
    elif ty == 'outro':
        put(t0 - .5, s_whoosh(.8, 200, 2400, -.4, .4), .13)
        put(t0 + .1, s_dun(87.31, 1.6), .12)
        put(t0 + .2, s_shimmer(9, .55), .08)
        put(t0 + .3, s_space(DUR - t0 - .3), .035)
    elif ty == 'qrscan':
        put(t0, s_scan(e['d']), .045)
        put(t0 + e['d'] - .02, s_beep(), .07, .1)
    else:
        print('bỏ qua sự kiện lạ:', ty)
# chuyển cảnh X-quang ngược vào phần ý nghĩa thực tế + tiếng dế đêm (tắt dần khi sang thẻ kết)
put(YN0, s_scan(.9, up=False), .09)
put(YN0 + .3, crickets(OUT0 + .6 - YN0 - .3, 5), .02, -.5)
put(YN0 + .8, crickets(OUT0 + .6 - YN0 - .8, 6), .016, .55)

# ---------------------------------------------------------------- 3) nhạc nền nhẹ (lo-fi, Am–F–C–G, 84 BPM)
BPM = 84.0; BEAT = 60 / BPM; BAR = 4 * BEAT
M0 = T_SC1
CH = [  # (gốc bass, nốt pad, nốt rải)
    (45, [57, 60, 64, 67], [69, 72, 76, 79]),
    (41, [53, 57, 60, 64], [65, 69, 72, 76]),
    (48, [55, 60, 64, 67], [67, 72, 76, 79]),
    (43, [55, 59, 62, 69], [67, 71, 74, 81]),
]
PAT = [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 0, 2, 3, 1]]
nbar = int(np.ceil((DUR - M0) / BAR)) + 1
pad = np.zeros(N); bass = np.zeros(N); arpL = np.zeros(N); arpR = np.zeros(N); drum = np.zeros(N)


def addm(buf, t0, x):
    nf = min(len(x) // 4, int(.012 * SR))
    x = x.copy(); x[-nf:] *= np.linspace(1, 0, nf)
    i0 = int(round(t0 * SR))
    if i0 >= N:
        return
    i1 = min(N, i0 + len(x)); buf[i0:i1] += x[:i1 - i0]


tp = tt(BAR + 1.3)
tb = tt(BAR)
tpl = tt(.9)
tk_ = tt(.4)
tsh = tt(.08)
for b in range(nbar):
    tb0 = M0 + b * BAR
    root, pn, an = CH[b % 4]
    envp = np.clip(tp / .9, 0, 1) * np.clip((BAR + 1.2 - tp) / 1.1, 0, 1)
    for mn in pn:
        f = mtof(mn)
        v = sum(np.sin(2 * np.pi * f * k * dt * tp + rng.uniform(0, 6.28)) / k for k in range(1, 9) for dt in (.9965, 1.0035))
        addm(pad, tb0, v * envp)
    fbs = mtof(root)
    for o in (0, 2 * BEAT):
        vb = (np.sin(2 * np.pi * fbs * tb) + .25 * np.sin(4 * np.pi * fbs * tb)) * ad(tb, .02, .9) * (tb < 2 * BEAT + .05)
        addm(bass, tb0 + o, vb)
    pat = PAT[(b // 8) % 2]
    for i in range(8):
        f = mtof(an[pat[i]])
        vel = (1.0 if i == 0 else .75 if i % 2 == 0 else .6) * rng.uniform(.9, 1.05)
        v = (np.sin(2 * np.pi * f * tpl) + .35 * np.sin(4 * np.pi * f * tpl) * np.exp(-tpl / .08) + .08 * np.sin(6 * np.pi * f * tpl)) * ad(tpl, .004, .30) * vel
        ts = tb0 + i * BEAT / 2
        addm(arpL, ts, v * .9); addm(arpR, ts, v * .6)
        addm(arpR, ts + .75 * BEAT, v * .28); addm(arpL, ts + 1.5 * BEAT, v * .12)
    tend = DUR - M0 - 4 * BAR
    if 2 <= b and b * BAR < tend:
        for o in (0, 2 * BEAT):
            kk = osc(50 + 70 * np.exp(-tk_ / .035)) * np.exp(-tk_ / .2)
            addm(drum, tb0 + o, kk)
        for o in (BEAT, 3 * BEAT):
            rim = fftfilt(noise(int(.12 * SR)), lo=1800, hi=4500) * np.exp(-np.arange(int(.12 * SR)) / SR / .035)
            addm(drum, tb0 + o, .55 * rim / np.abs(rim).max())
        for i in range(8):
            sh = fftfilt(noise(len(tsh)), lo=6500) * ad(tsh, .002, .022)
            addm(drum, tb0 + i * BEAT / 2, sh / np.abs(sh).max() * (.35 if i % 2 else .2))
pad = fftfilt(pad, hi=1100)
bass = fftfilt(bass, hi=400)
tm = np.arange(N) / SR
menv = np.clip((tm - M0) / 1.4, 0, 1) * np.clip((DUR - tm) / 3.5, 0, 1)
mus = np.zeros((N, 2))
mus[:, 0] = .55 * pad / np.abs(pad).max() + .55 * bass / np.abs(bass).max() + .38 * arpL / np.abs(arpL).max() + .30 * drum / np.abs(drum).max()
mus[:, 1] = .55 * pad / np.abs(pad).max() + .55 * bass / np.abs(bass).max() + .38 * arpR / np.abs(arpL).max() + .30 * drum / np.abs(drum).max()
mus *= menv[:, None]
sel = (tm > M0 + 3) & (tm < DUR - 5)
rms = np.sqrt(np.mean(mus[sel] ** 2))
MUS[:] = mus * (10 ** (-29 / 20) / rms)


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
    y = np.tanh(k * x / pk) / np.tanh(k) * ceil
    return y


mix = limit(SFX + MUS)
wr(OUT_MIX, mix); wr(OUT_MUS, limit(MUS)); wr(OUT_SFX, limit(SFX))
db = lambda v: 20 * np.log10(max(v, 1e-9))
print('đỉnh SFX %.1f dBFS | RMS nhạc %.1f dBFS | đỉnh trộn %.1f dBFS | %.2f s' % (
    db(np.abs(SFX).max()), db(np.sqrt(np.mean(MUS[sel] ** 2))), db(np.abs(mix).max()), DUR))
