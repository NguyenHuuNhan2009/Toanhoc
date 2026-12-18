#!/usr/bin/env python3
"""
Tạo bản nhạc thử "Neon Horizon" cho NOVA MUSIC.

Toàn bộ âm thanh được tổng hợp từ đầu bằng numpy (kick, clap, hi-hat, bass, pad, arp, lead,
riser) — không dùng mẫu âm thanh hay giai điệu của ai, nên được tự do kèm theo dự án.
Cấu trúc 32 ô nhịp ở 122 BPM có intro → build → drop → breakdown nhẹ → build → drop → outro
để thể hiện đủ các trạng thái của thế giới 3D (bass mạnh, beat dày, đoạn nhẹ…).

Chạy:  python3 scripts/make-demo.py  (cần numpy, Pillow và ffmpeg có libmp3lame)
Kết quả: public/demo/nova-demo.mp3 và public/demo/nova-demo-cover.jpg
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

SR = 44100
BPM = 122
BEAT = 60 / BPM
BAR = 4 * BEAT
NBARS = 32
DUR = NBARS * BAR + 2.5
N = int(DUR * SR)
rng = np.random.default_rng(2026)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, '..', 'public', 'demo')


# ---------------------------------------------------------------- tiện ích
def tt(n):
    return np.arange(n) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def resp_lp(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def resp_hp(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


def fft_filter(x, resp):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * resp(f), len(x))


def sweep_lowpass(x, cutoff_at, frame=4096):
    """Lọc thông thấp có tần số cắt thay đổi theo thời gian (STFT, Hann 50%)."""
    hop = frame // 2
    win = np.hanning(frame + 1)[:-1]
    pad = np.concatenate([np.zeros(frame), x, np.zeros(frame)])
    out = np.zeros_like(pad)
    f = np.fft.rfftfreq(frame, 1 / SR)
    for start in range(0, len(pad) - frame, hop):
        tc = max(0.0, (start + frame / 2 - frame) / SR)
        g = 1 / np.sqrt(1 + (f / max(40.0, cutoff_at(tc))) ** 4)
        out[start:start + frame] += np.fft.irfft(np.fft.rfft(pad[start:start + frame] * win) * g, frame)
    return out[frame:frame + len(x)]


def polyblep(p, dt):
    out = np.zeros_like(p)
    m = p < dt
    x = p[m] / dt[m]
    out[m] = x + x - x * x - 1
    m = p > 1 - dt
    x = (p[m] - 1) / dt[m]
    out[m] = x * x + x + x + 1
    return out


def saw(freq, n, phase0=0.0):
    f = np.full(n, freq) if np.isscalar(freq) else freq
    dt = f / SR
    p = (phase0 + np.cumsum(dt)) % 1.0
    return 2 * p - 1 - polyblep(p, dt)


def square(freq, n):
    f = np.full(n, freq)
    dt = f / SR
    p = np.cumsum(dt) % 1.0
    q = (p + 0.5) % 1.0
    return (2 * p - 1 - polyblep(p, dt)) - (2 * q - 1 - polyblep(q, dt))


def env_adsr(n, a=0.005, d=0.1, s=0.6, r=0.1):
    t = tt(n)
    total = n / SR
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = np.clip((total - t) / r, 0, 1)
    return e * rel


def bar_t(b, beat=0.0):
    return b * BAR + beat * BEAT


class Bus:
    def __init__(self):
        self.L = np.zeros(N)
        self.R = np.zeros(N)

    def add(self, sig, t0, gain=1.0, pan=0.0):
        i = int(round(t0 * SR))
        if i >= N:
            return
        j = min(N, i + len(sig))
        s = sig[: j - i] * gain
        self.L[i:j] += s * np.sqrt(0.5 * (1 - pan))
        self.R[i:j] += s * np.sqrt(0.5 * (1 + pan))

    def stereo_add(self, l, r, t0, gain=1.0):
        i = int(round(t0 * SR))
        j = min(N, i + len(l))
        self.L[i:j] += l[: j - i] * gain
        self.R[i:j] += r[: j - i] * gain


# ---------------------------------------------------------------- nhạc cụ
def kick():
    n = int(0.5 * SR)
    t = tt(n)
    f = 47 + (155 - 47) * np.exp(-t / 0.042)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.32)
    click = fft_filter(rng.standard_normal(n) * np.exp(-t / 0.004), resp_hp(1800)) * 0.35
    return np.tanh(1.7 * (body + click)) * 0.85


def clap():
    n = int(0.45 * SR)
    t = tt(n)
    e = np.zeros(n)
    for k, off in enumerate((0.0, 0.011, 0.023)):
        tk = np.clip(t - off, 0, None)
        e += (t >= off) * np.exp(-tk / 0.009) * (0.8 if k < 2 else 1.0)
    e += (t >= 0.023) * np.exp(-np.clip(t - 0.023, 0, None) / 0.13) * 0.55
    noise = fft_filter(rng.standard_normal(n), lambda f: resp_hp(900)(f) * resp_lp(6500)(f))
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.4
    return (noise * e + tone) * 0.55


def hat(open_=False):
    n = int((0.35 if open_ else 0.08) * SR)
    t = tt(n)
    noise = fft_filter(rng.standard_normal(n), resp_hp(7500, 3))
    return noise * np.exp(-t / (0.11 if open_ else 0.022)) * (0.5 if open_ else 0.36)


def pluck(m, length, bright=1.0):
    n = int(length * SR)
    t = tt(n)
    x = 0.6 * square(midi(m), n) + 0.4 * saw(midi(m) * 1.003, n)
    fc = 900 + 5200 * bright * np.exp(-t / 0.09)
    # tần số cắt giảm dần trong mỗi nốt (pluck): lọc từng khúc ngắn
    out = np.zeros(n)
    seg = 512
    f = np.fft.rfftfreq(seg * 2, 1 / SR)
    win = np.hanning(seg * 2 + 1)[:-1]
    xp = np.concatenate([np.zeros(seg), x, np.zeros(seg * 2)])
    op = np.zeros_like(xp)
    for s in range(0, len(xp) - 2 * seg, seg):
        c = fc[min(n - 1, max(0, s - seg // 2))]
        op[s:s + 2 * seg] += np.fft.irfft(np.fft.rfft(xp[s:s + 2 * seg] * win) * resp_lp(c)(f), 2 * seg)
    out = op[seg:seg + n]
    return out * env_adsr(n, a=0.002, d=0.16, s=0.12, r=0.04) * 0.5


# ---------------------------------------------------------------- hoà âm (A thứ: Am – F – C – G)
CHORDS = [
    dict(root=33, pad=[57, 60, 64, 69], arp=[69, 72, 76, 81]),  # Am
    dict(root=29, pad=[53, 57, 60, 65], arp=[65, 69, 72, 77]),  # F
    dict(root=36, pad=[55, 60, 64, 67], arp=[67, 72, 76, 79]),  # C
    dict(root=31, pad=[55, 59, 62, 67], arp=[67, 71, 74, 79]),  # G
]
ARP_PATTERN = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 3, 1, 2]
# giai điệu lead (bước 8 phần, nốt midi, độ dài theo 8 phần) cho 4 ô nhịp
LEAD = [
    (0, 76, 2), (3, 74, 1), (4, 76, 2), (6, 81, 2),
    (8, 81, 2), (10, 79, 1), (11, 76, 2), (14, 72, 1), (15, 74, 1),
    (16, 76, 3), (19, 79, 2), (21, 76, 1), (22, 74, 1), (23, 72, 1),
    (24, 74, 3), (27, 71, 2), (29, 74, 1), (30, 79, 2),
]

INTRO, BUILD_A, DROP_A, BREAK, BUILD_B, DROP_B, OUTRO = (0, 4), (4, 8), (8, 16), (16, 20), (20, 24), (24, 30), (30, 32)


def in_(b, sec):
    return sec[0] <= b < sec[1]


def main():
    drums, bass, pad, arp, fx, lead = Bus(), Bus(), Bus(), Bus(), Bus(), Bus()
    K, C, HC, HO = kick(), clap(), hat(False), hat(True)
    kicks = []

    for b in range(NBARS):
        ch = CHORDS[b % 4]
        # ---- kick
        if in_(b, BUILD_A) or in_(b, DROP_A) or in_(b, DROP_B) or in_(b, OUTRO) or (in_(b, BUILD_B) and b >= 21):
            beats = range(4)
            if b == 20 or (in_(b, BUILD_A) and b < 5):
                beats = (0, 2)
            for q in beats:
                t0 = bar_t(b, q)
                g = 1.0 if not in_(b, OUTRO) else (0.9 if b == 30 else 0.6)
                drums.add(K, t0, g)
                kicks.append(t0)
        # ---- clap
        if in_(b, DROP_A) or in_(b, DROP_B) or b in (6, 22):
            for q in (1, 3):
                drums.add(C, bar_t(b, q), 0.9, 0.05)
        if b in (7, 23):  # trống dồn trước drop
            steps = [i * 0.5 for i in range(4)] + [2 + i * 0.25 for i in range(8)]
            for k, s in enumerate(steps):
                drums.add(C, bar_t(b, s), 0.35 + 0.65 * k / len(steps), 0.1 * (-1) ** k)
        # ---- hi-hat
        if b >= 2 and not in_(b, BREAK) and b < 31:
            for s in range(16):
                gain = (0.55 if s % 2 else 0.85) * (0.5 if b < 4 else 1.0)
                drums.add(HC, bar_t(b, s / 4), gain, 0.35)
        if in_(b, DROP_A) or in_(b, DROP_B):
            for q in range(4):
                drums.add(HO, bar_t(b, q + 0.5), 0.9, -0.25)
        # ---- bass: sub giữ nốt gốc + stab nghịch phách
        if in_(b, BUILD_A) or in_(b, DROP_A) or in_(b, DROP_B) or b == 30 or b >= 22 and in_(b, BUILD_B):
            n = int(BAR * SR)
            t = tt(n)
            sub = np.sin(2 * np.pi * midi(ch['root']) * t) * env_adsr(n, a=0.01, d=0.5, s=0.85, r=0.05)
            bass.add(sub, bar_t(b), 0.36 if not in_(b, BUILD_A) else 0.24)
            if not in_(b, BUILD_A) or b >= 6:
                for q in range(4):
                    m = ch['root'] + 12
                    n2 = int(0.2 * SR)
                    st = fft_filter(saw(midi(m), n2) + 0.5 * saw(midi(m) * 1.007, n2), resp_lp(520 if in_(b, DROP_A) or in_(b, DROP_B) else 320))
                    bass.add(st * env_adsr(n2, a=0.003, d=0.08, s=0.5, r=0.04), bar_t(b, q + 0.5), 0.5)
        # ---- pad: hợp âm 4 nốt, mỗi nốt 2 dao động lệch tông, trải trái phải
        n = int((BAR + 0.45) * SR)
        env = env_adsr(n, a=0.12 if b % 4 == 0 else 0.04, d=1.2, s=0.85, r=0.45)
        l = np.zeros(n)
        r = np.zeros(n)
        for k, m in enumerate(ch['pad']):
            f0 = midi(m)
            l += saw(f0 * 2 ** (-7 / 1200), n, phase0=0.13 * k) + 0.6 * saw(f0 * 2 ** (5 / 1200), n, 0.37 * k)
            r += saw(f0 * 2 ** (7 / 1200), n, phase0=0.71 * k) + 0.6 * saw(f0 * 2 ** (-4 / 1200), n, 0.53 * k)
        pad.stereo_add(l * env * 0.11, r * env * 0.11, bar_t(b))
        # ---- arp 16 phần
        if b >= 2 and b < 31:
            for s in range(16):
                m = ch['arp'][ARP_PATTERN[s]]
                if in_(b, BREAK) and s % 2:
                    continue
                bright = 0.35 if b < 4 else (0.6 if in_(b, BREAK) else 1.0)
                arp.add(pluck(m, 0.22, bright), bar_t(b, s / 4), 0.95 if not in_(b, INTRO) else 0.5, 0.3 * np.sin(s * 1.3))
        # ---- lead ở drop thứ hai
        if in_(b, DROP_B):
            for step, m, ln in LEAD:
                bb = step // 8
                if bb != b % 4:
                    continue
                n3 = int((ln * BEAT / 2 + 0.05) * SR)
                t3 = tt(n3)
                vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t3) * np.clip(t3 / 0.15 - 0.5, 0, 1)
                x = saw(midi(m) * vib, n3) + 0.7 * saw(midi(m) * 1.004 * vib, n3) + 0.4 * square(midi(m - 12), n3)
                x = fft_filter(x, resp_lp(3200))
                lead.add(x * env_adsr(n3, a=0.01, d=0.2, s=0.7, r=0.06), bar_t(b, (step % 8) / 2), 0.17)

    # ---- riser + crash
    for sec in (BUILD_A, BUILD_B):
        t0, t1 = bar_t(sec[1] - 2), bar_t(sec[1])
        n = int((t1 - t0) * SR)
        t = tt(n)
        k = t / (t1 - t0)
        noise = sweep_lowpass(rng.standard_normal(n), lambda tc: 300 + 11000 * (tc / (t1 - t0)) ** 2)
        tone = np.sin(2 * np.pi * np.cumsum(220 + 660 * k ** 2) / SR) * 0.15
        fx.add((noise * 0.35 + tone) * k ** 1.8, t0, 0.6)
    for b in (DROP_A[0], DROP_B[0]):
        n = int(2.6 * SR)
        t = tt(n)
        crash = fft_filter(rng.standard_normal(n), resp_hp(3500)) * np.exp(-t / 0.7) * 0.3
        boom = np.sin(2 * np.pi * np.cumsum(30 + 70 * np.exp(-t / 0.25)) / SR) * np.exp(-t / 0.9) * 0.55
        fx.add(crash, bar_t(b), 0.8, -0.2)
        crash2 = fft_filter(rng.standard_normal(n), resp_hp(3500)) * np.exp(-t / 0.7) * 0.3
        fx.add(crash2, bar_t(b) + 0.01, 0.7, 0.25)
        bass.add(boom, bar_t(b), 0.8)

    # ---- sidechain theo kick (bơm nhịp)
    sc = np.ones(N)
    for t0 in kicks:
        i = int(t0 * SR)
        n = min(N - i, int(0.42 * SR))
        t = tt(n)
        sc[i:i + n] = np.minimum(sc[i:i + n], 1 - 0.78 * np.exp(-t / 0.1) * np.clip(t / 0.004, 0, 1) - 0.0)
    # tiếng kick tự nó không bị duck
    for bus, depth in ((bass, 1.0), (pad, 0.85), (arp, 0.5), (lead, 0.35)):
        g = 1 - depth * (1 - sc)
        bus.L *= g
        bus.R *= g

    # ---- lọc quét cho pad và arp theo từng phần
    def pad_cut(tc):
        b = tc / BAR
        if b < 4:
            return 520 + 1300 * (b / 4) ** 1.5
        if b < 8:
            return 1750 + 900 * (b - 4) / 4
        if b < 16:
            return 2500
        if b < 20:
            x = (b - 16) / 4
            return 2300 - 1600 * np.sin(np.pi * x) ** 0.7
        if b < 24:
            return 1200 + 2400 * ((b - 20) / 4) ** 1.4
        if b < 30:
            return 2900
        return max(300, 2900 - 2600 * (b - 30) / 2.4)

    for bus in (pad,):
        bus.L = sweep_lowpass(bus.L, pad_cut)
        bus.R = sweep_lowpass(bus.R, pad_cut)

    # ---- delay ping-pong 3/8 cho arp
    d = int(0.75 * BEAT * SR)
    al, ar = arp.L.copy(), arp.R.copy()
    for k in range(1, 6):
        g = 0.42 ** k
        sh = d * k
        src = ar if k % 2 else al
        dst = arp.L if k % 2 else arp.R
        dst[sh:] += src[:-sh] * g
    arp.L = fft_filter(arp.L, resp_hp(250))
    arp.R = fft_filter(arp.R, resp_hp(250))

    # ---- hồi âm (đáp ứng xung tổng hợp) cho pad, arp, lead, clap
    def reverb(x, seed, length=2.6, decay=0.85):
        n = int(length * SR)
        t = tt(n)
        ir = np.random.default_rng(seed).standard_normal(n) * np.exp(-t / decay)
        ir = fft_filter(ir, lambda f: resp_lp(5000)(f) * resp_hp(200)(f))
        ir /= np.sqrt(np.sum(ir ** 2))
        size = 1 << int(np.ceil(np.log2(len(x) + n)))
        return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]

    send_l = pad.L * 0.35 + arp.L * 0.5 + lead.L * 0.45 + drums.L * 0.08
    send_r = pad.R * 0.35 + arp.R * 0.5 + lead.R * 0.45 + drums.R * 0.08
    rev_l, rev_r = reverb(send_l, 1), reverb(send_r, 2)

    L = drums.L + bass.L + pad.L + arp.L + fx.L + lead.L + rev_l * 0.5
    R = drums.R + bass.R + pad.R + arp.R + fx.R + lead.R + rev_r * 0.5
    L = fft_filter(L, resp_hp(24))
    R = fft_filter(R, resp_hp(24))

    # ---- master: nén mềm, chuẩn hoá -1 dBFS, fade cuối
    peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
    L, R = L / peak * 1.25, R / peak * 1.25
    L, R = np.tanh(L), np.tanh(R)
    peak = max(np.max(np.abs(L)), np.max(np.abs(R)))
    g = 10 ** (-1 / 20) / peak
    L, R = L * g, R * g
    fade = np.clip((DUR - tt(N)) / 2.2, 0, 1) ** 1.5
    fade_in = np.clip(tt(N) / 0.05, 0, 1)
    L, R = L * fade * fade_in, R * fade * fade_in

    os.makedirs(OUT_DIR, exist_ok=True)
    pcm = (np.stack([L, R], axis=1) * 32767).astype('<i2')
    cover = os.path.join(OUT_DIR, 'nova-demo-cover.jpg')
    make_cover(cover)
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, 'demo.wav')
        with wave.open(wav, 'wb') as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        mp3 = os.path.join(OUT_DIR, 'nova-demo.mp3')
        subprocess.run(
            [
                'ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-i', cover,
                '-map', '0:a', '-map', '1:v', '-c:a', 'libmp3lame', '-b:a', '160k', '-c:v', 'copy',
                '-id3v2_version', '3', '-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)',
                '-metadata', 'title=Neon Horizon', '-metadata', 'artist=NOVA Lab', '-metadata', 'album=NOVA Music Demo',
                '-metadata', 'date=2026', '-metadata', 'genre=Electronic', mp3,
            ],
            check=True,
        )
    print('Đã tạo', os.path.relpath(mp3), f'({os.path.getsize(mp3) / 1e6:.2f} MB, {DUR:.1f}s, {BPM} BPM)')


def make_cover(path, size=600):
    """Ảnh bìa: địa hình voxel đẳng cự phát sáng quanh một lõi năng lượng."""
    from PIL import Image, ImageDraw, ImageFilter

    img = Image.new('RGB', (size, size), (2, 8, 11))
    glow = Image.new('RGB', (size, size), (0, 0, 0))
    dg = ImageDraw.Draw(glow)
    cx, cy = size / 2, size * 0.47
    for r in range(220, 0, -4):
        a = (1 - r / 220) ** 2.2
        dg.ellipse([cx - r * 1.3, cy - r * 0.8, cx + r * 1.3, cy + r * 0.8], fill=(int(10 + 30 * a), int(40 + 180 * a), int(50 + 200 * a)))
    img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(30)), 0.9)
    d = ImageDraw.Draw(img)
    s = 17
    gr = np.random.default_rng(5)
    cells = []
    for gx in range(-13, 14):
        for gy in range(-13, 14):
            dist = np.hypot(gx, gy)
            if dist < 2.2:
                continue
            h = (0.6 + gr.random() * 2.2) * (1 + 3.5 * np.exp(-((dist - 4.5) ** 2) / 6)) * s * 0.55
            cells.append((gx + gy, gx, gy, h, dist))
    cells.sort()
    for _, gx, gy, h, dist in cells:
        x = cx + (gx - gy) * s
        y = cy + 40 + (gx + gy) * s * 0.5
        if not (-40 < x < size + 40 and -40 < y < size + 80):
            continue
        fog = min(1.0, dist / 15)
        e = np.exp(-dist / 6)
        top = [(x, y - h - s * 0.5), (x + s, y - h), (x, y - h + s * 0.5), (x - s, y - h)]
        left = [(x - s, y - h), (x, y - h + s * 0.5), (x, y + s * 0.5), (x - s, y)]
        right = [(x + s, y - h), (x, y - h + s * 0.5), (x, y + s * 0.5), (x + s, y)]

        def mix(c, k):
            fogc = (3, 16, 20)
            return tuple(int(c[i] * (1 - fog * 0.8) + fogc[i] * fog * 0.8) for i in range(3))

        d.polygon(left, fill=mix((6, 30 + int(60 * e), 40 + int(70 * e)), 0))
        d.polygon(right, fill=mix((4, 18 + int(30 * e), 30 + int(40 * e)), 0))
        d.polygon(top, fill=mix((20 + int(60 * e), 120 + int(130 * e), 140 + int(115 * e)), 0), outline=mix((120, 255, 255), 0))
        if gr.random() < 0.08:
            d.line([top[0], top[1], top[2], top[3], top[0]], fill=mix((255, 60, 220), 0), width=1)
    bloom = img.filter(ImageFilter.GaussianBlur(6))
    img = Image.blend(img, bloom, 0.35)
    core = Image.new('L', (size, size), 0)
    ImageDraw.Draw(core).ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=255)
    core = core.filter(ImageFilter.GaussianBlur(14))
    white = Image.new('RGB', (size, size), (210, 255, 255))
    img = Image.composite(white, img, core)
    img.save(path, quality=86, optimize=True, progressive=True)


if __name__ == '__main__':
    sys.exit(main())
