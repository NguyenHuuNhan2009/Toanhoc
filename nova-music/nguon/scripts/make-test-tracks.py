#!/usr/bin/env python3
"""
Tạo bộ nhạc kiểm thử cho Smooth Beat Engine (tools/motion-lab.html).

Sáu đoạn nhạc ~20 giây tổng hợp hoàn toàn bằng numpy, đại diện cho các thể loại khác nhau:
  piano       — piano solo, không có trống, động lực nhẹ
  lofi        — lo-fi: kick mềm, snare dịu, hi-hat swing, hợp âm Rhodes, tiếng sột soạt
  pop         — pop: kick/snare đều, bass 8 nốt, pad hợp âm
  edm         — EDM 128 BPM: build-up 8 s rồi drop (kick mạnh, supersaw nén theo kick)
  heavybass   — bass nặng half-time 140 BPM: kick 808 dài, bass wobble
  transition  — đoạn drop EDM mạnh chuyển đột ngột sang piano nhẹ (kiểm tra RELEASE)

Không dùng mẫu âm thanh hay giai điệu của ai. File WAV ghi vào tools/audio/ (không đưa vào git).
Chạy: python3 scripts/make-test-tracks.py   (cần numpy)
"""
import os
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "tools", "audio")


def t_axis(dur):
    return np.arange(int(dur * SR)) / SR


def place(buf, sig, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    n = min(len(sig), len(buf) - i)
    buf[i : i + n] += sig[:n]


def onepole_lp(x, fc):
    """lọc thông thấp một cực; fc có thể là mảng (biến thiên theo thời gian)"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def hp(x, fc):
    return x - onepole_lp(x, fc)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


# ---------------- nhạc cụ ----------------


def piano_note(f, dur, vel):
    t = t_axis(dur)
    sig = np.zeros_like(t)
    for k in range(1, 8):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)  # độ không hài hoà của dây đàn
        if fk > SR / 2.2:
            break
        decay = 1.6 / (1 + 0.45 * k) * (1.2 - 0.5 * vel)
        sig += np.sin(2 * np.pi * fk * t + rng.uniform(0, 6.28)) * np.exp(-t / decay) / k**1.1
    atk = np.minimum(1, t / 0.004)
    hammer = rng.standard_normal(len(t)) * np.exp(-t / 0.006) * 0.08
    return (sig * atk + hammer) * vel


def kick(dur=0.45, f0=150, f1=45, decay=0.28, click=0.4):
    t = t_axis(dur)
    f = f1 + (f0 - f1) * np.exp(-t / 0.045)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / decay)
    cl = rng.standard_normal(len(t)) * np.exp(-t / 0.003) * click
    return body + cl


def snare(dur=0.25, tone=190, decay=0.12, level=1.0):
    t = t_axis(dur)
    noise = hp(rng.standard_normal(len(t)), 900) * np.exp(-t / decay)
    body = np.sin(2 * np.pi * tone * t) * np.exp(-t / 0.05)
    return (noise * 0.7 + body * 0.5) * level


def hat(dur=0.06, level=0.3):
    t = t_axis(dur)
    return hp(rng.standard_normal(len(t)), 7000) * np.exp(-t / 0.018) * level


def saw(f, t):
    return 2 * ((f * t) % 1.0) - 1


def supersaw(f, t, n=5):
    s = np.zeros_like(t)
    for i in range(n):
        d = 1 + (i - (n - 1) / 2) * 0.006
        s += saw(f * d, t + rng.uniform(0, 1))
    return s / n


# ---------------- các đoạn nhạc ----------------


def make_piano(dur=20.0, bpm=72):
    buf = np.zeros(int(dur * SR))
    beat = 60 / bpm
    prog = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]]
    t = 0.0
    bar = 0
    while t < dur - 1:
        ch = prog[bar % 4]
        place(buf, piano_note(midi(ch[0] - 12), 3.5, 0.55), t)
        for i, n in enumerate([ch[1], ch[2], ch[3], ch[2], ch[1], ch[2], ch[3], ch[2] + 12]):
            vel = 0.32 + 0.18 * (i % 4 == 0) + rng.uniform(-0.05, 0.05)
            place(buf, piano_note(midi(n), 2.5, vel), t + i * beat / 2)
        t += 4 * beat
        bar += 1
    return buf


def make_lofi(dur=20.0, bpm=82):
    buf = np.zeros(int(dur * SR))
    beat = 60 / bpm
    sw = beat / 2 * 0.16  # swing
    chords = [[62, 65, 69, 72], [60, 64, 67, 71], [57, 60, 64, 67], [55, 59, 62, 65]]
    tt = t_axis(dur)
    pad = np.zeros_like(tt)
    nbars = int(dur / (4 * beat)) + 1
    for b in range(nbars):
        t0 = b * 4 * beat
        for n in chords[b % 4]:
            seg = (tt >= t0) & (tt < t0 + 4 * beat)
            loc = tt[seg] - t0
            pad[seg] += np.sin(2 * np.pi * midi(n) * tt[seg]) * (1 - np.exp(-loc / 0.02)) * np.exp(-loc / 3.0) * 0.12
        for q in range(4):
            tq = t0 + q * beat
            if q in (0, 2) or (q == 3 and b % 2):
                place(buf, kick(0.4, 110, 48, 0.22, 0.08) * 0.75, tq + (0.5 * beat if q == 3 else 0))
            if q in (1, 3):
                place(buf, snare(0.3, 180, 0.09, 0.4), tq + 0.01)
            for e in range(2):
                place(buf, hat(0.05, 0.12 + 0.05 * (e == 0)), tq + e * beat / 2 + (sw if e else 0))
    pad *= 1 + 0.15 * np.sin(2 * np.pi * 4.5 * tt)
    buf += pad
    crackle = (rng.random(len(buf)) < 0.0006) * rng.standard_normal(len(buf)) * 0.25
    buf += hp(crackle, 2000) + rng.standard_normal(len(buf)) * 0.004
    return onepole_lp(buf, 5200)


def make_pop(dur=20.0, bpm=112):
    buf = np.zeros(int(dur * SR))
    beat = 60 / bpm
    roots = [45, 41, 36, 43]
    chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
    tt = t_axis(dur)
    bass = np.zeros_like(tt)
    pad = np.zeros_like(tt)
    nbars = int(dur / (4 * beat)) + 1
    for b in range(nbars):
        t0 = b * 4 * beat
        for q in range(4):
            tq = t0 + q * beat
            if q in (0, 2):
                place(buf, kick(0.45, 140, 48, 0.24, 0.25) * 0.9, tq)
            if q in (1, 3):
                place(buf, snare(0.3, 200, 0.13, 0.75), tq)
            place(buf, hat(0.05, 0.22), tq)
            place(buf, hat(0.04, 0.14), tq + beat / 2)
        for e in range(8):
            ts = t0 + e * beat / 2
            seg = (tt >= ts) & (tt < ts + beat / 2 * 0.9)
            loc = tt[seg] - ts
            bass[seg] += saw(midi(roots[b % 4]), tt[seg]) * np.exp(-loc / 0.18) * 0.35
        for n in chords[b % 4]:
            seg = (tt >= t0) & (tt < t0 + 4 * beat)
            loc = tt[seg] - t0
            pad[seg] += saw(midi(n), tt[seg]) * np.minimum(1, loc / 0.08) * 0.06
    buf += onepole_lp(bass, 700) * 1.4 + onepole_lp(pad, 2200)
    return buf


def make_edm(dur=20.0, bpm=128, build=8.0):
    buf = np.zeros(int(dur * SR))
    beat = 60 / bpm
    tt = t_axis(dur)
    prog = np.clip(tt / max(build, 1e-3), 0, 1)
    # build-up: riser nhiễu + trống snare dồn dập + pad lọc mở dần
    riser = rng.standard_normal(len(tt)) * prog**2 * (tt < build) * 0.18
    buf += onepole_lp(riser, 400 + 9000 * prog**2)
    t = 0.0
    step = beat
    while t < build - 0.05:
        place(buf, snare(0.18, 220, 0.07, 0.25 + 0.5 * t / build), t)
        if t > build * 0.5:
            step = beat / 2
        if t > build * 0.8:
            step = beat / 4
        t += step
    chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]]
    pads = np.zeros_like(tt)
    bar = 4 * beat
    for b in range(int(dur / bar) + 1):
        t0 = b * bar
        for n in chords[b % 4]:
            seg = (tt >= t0) & (tt < t0 + bar)
            pads[seg] += supersaw(midi(n), tt[seg]) * 0.09
    # drop: kick 4/4, nén theo kick (sidechain), sub bass phách lẻ, hi-hat phách lẻ
    duck = np.ones_like(tt)
    t = build
    while t < dur:
        place(buf, kick(0.5, 160, 44, 0.3, 0.5) * 1.15, t)
        i0 = int(t * SR)
        n = int(beat * SR)
        env = 1 - 0.85 * np.exp(-np.arange(n) / SR / 0.12)
        duck[i0 : i0 + n] = env[: max(0, min(n, len(duck) - i0))]
        place(buf, hat(0.07, 0.3), t + beat / 2)
        seg = (tt >= t + beat / 2) & (tt < t + beat)
        loc = tt[seg] - (t + beat / 2)
        buf[seg] += np.sin(2 * np.pi * 55 * tt[seg]) * np.exp(-loc / 0.2) * 0.45
        t += beat
    pre = onepole_lp(pads, 300 + 4000 * prog**3) * (tt < build) * 0.7
    post = onepole_lp(pads, 6000) * duck * (tt >= build)
    buf += pre + post
    return buf


def make_heavybass(dur=20.0, bpm=140):
    buf = np.zeros(int(dur * SR))
    beat = 60 / bpm
    tt = t_axis(dur)
    bar = 4 * beat
    for b in range(int(dur / bar) + 1):
        t0 = b * bar
        place(buf, kick(1.0, 120, 42, 0.7, 0.3) * 1.2, t0)  # 808 dài
        if b % 2:
            place(buf, kick(0.9, 120, 42, 0.6, 0.3) * 1.0, t0 + 2.5 * beat)
        place(buf, snare(0.4, 180, 0.16, 0.9), t0 + 2 * beat)
        for e in range(8):
            place(buf, hat(0.04, 0.1), t0 + e * beat / 2)
    # bass wobble: saw 55 Hz qua bộ lọc có LFO 1/8 nốt
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * tt / (beat / 2))
    gate = ((tt % bar) > beat * 0.5) & ((tt % bar) < bar - beat * 0.25)
    wob = onepole_lp(saw(55, tt) + saw(55.3, tt) * 0.6, 80 + 1600 * lfo**2) * gate * 0.75
    buf += wob
    return buf


def make_transition(dur=20.0, cut=10.0):
    loud = make_edm(cut + 0.2, build=0.0)[: int(cut * SR)]
    # cắt dứt khoát trong 30 ms rồi chuyển sang piano nhẹ
    fade = np.ones(len(loud))
    n = int(0.03 * SR)
    fade[-n:] = np.linspace(1, 0, n)
    loud *= fade
    soft = make_piano(dur - cut)
    return np.concatenate([norm_rms(loud, -11), norm_rms(soft, -21)])


def norm_rms(x, db):
    rms = np.sqrt(np.mean(x**2)) + 1e-9
    return x * (10 ** (db / 20) / rms)


def write(name, x, rms_db=None):
    if rms_db is not None:
        x = norm_rms(x, rms_db)
    peak = np.max(np.abs(x))
    if peak > 0.97:
        x = np.tanh(x / peak * 1.4) / np.tanh(1.4) * 0.97  # giới hạn mềm, giữ độ lớn tương đối
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".wav")
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("→", os.path.relpath(path), f"{len(x) / SR:.1f}s")


if __name__ == "__main__":
    write("piano", make_piano(), -21)
    write("lofi", make_lofi(), -17)
    write("pop", make_pop(), -14)
    write("edm", make_edm(), -11)
    write("heavybass", make_heavybass(), -11)
    write("transition", make_transition())
