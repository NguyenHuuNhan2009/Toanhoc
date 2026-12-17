# Chèn giọng đọc (Vbee, đã khớp mốc theo phụ đề) vào video, không nén lại hình.
#   python3 chen-giong.py <giọng.mp3|wav> [ra.mp4]
# File giọng dài đúng bằng video (3:16,0), đặt từ giây 0: 13,6 giây đầu để trống (clip gốc 0 → 11 s giữ nguyên
# tiếng của nó, rồi cú phóng vào khoang xe 3D), lời dẫn bắt đầu ở giây 13,6 (xem ../moc-thoi-gian-video.txt).
# Nếu file có sẵn nhạc nền thì nhạc của video chỉ giữ ở đoạn mở đầu (trước khi nhạc trong file giọng vào) rồi tắt dần,
# để hai bản nhạc không chồng nhau. Tiếng gốc của clip nằm trong hieuung.wav nên luôn được giữ.
# Hiệu ứng (hieuung.wav) nhỏ đi ~3 dB khi có tiếng nói; cả bài qua bộ giới hạn đỉnh.
# Cần trước: dung-video.sh đã sinh nhac.wav, hieuung.wav và ../rem-kinh-video.mp4.
import sys, os, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); UP = os.path.join(HERE, '..')
SR = 44100


def rd(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64).reshape(-1, 2)


def speech_env(x, att=.03, rel=.4):
    """Đường bao tiếng nói 0…1 từ dải 1–5 kHz (nhạc nền trầm không kích), lên nhanh, xuống chậm."""
    m = x.mean(1); w = 2048; n = len(m) // w; out = np.zeros(len(m))
    fr = m[:n * w].reshape(n, w) * np.hanning(w); S = np.abs(np.fft.rfft(fr, axis=1)) ** 2; f = np.fft.rfftfreq(w, 1 / SR)
    db = 10 * np.log10(S[:, (f > 1000) & (f < 5000)].sum(1) + 1e-12)
    g = np.clip((db - np.percentile(db, 30)) / 12, 0, 1)
    a, r = np.exp(-w / (att * SR)), np.exp(-w / (rel * SR)); y = 0.0; gs = np.empty(n)
    for i, v in enumerate(g): c = a if v > y else r; y = c * y + (1 - c) * v; gs[i] = y
    out[:n * w] = np.repeat(gs, w); out[n * w:] = gs[-1] if n else 0
    return out


def limit(x, ceil=.93):
    pk = np.abs(x).max()
    return x if pk <= ceil else np.tanh(1.3 * x / pk) / np.tanh(1.3) * ceil


def main(src, out):
    voc = rd(src); mus = rd(os.path.join(HERE, 'nhac.wav')); sfx = rd(os.path.join(HERE, 'hieuung.wav'))
    N = len(sfx); voc = np.pad(voc, ((0, max(0, N - len(voc))), (0, 0)))[:N]; mus = mus[:N]
    voc *= .89 / max(1e-9, np.abs(voc).max())                   # file giọng bị chạm trần: hạ về −1 dB đỉnh
    # nhạc nền trong file giọng vào từ đâu: khúc dài ≥ 0,4 s mà file giọng im hẳn (<−60 dB) cuối cùng trước giây 15
    # (lời dẫn bắt đầu ở giây 13,6)
    blk = int(.05 * SR); rms = np.sqrt((voc[:N // blk * blk].mean(1).reshape(-1, blk) ** 2).mean(1))
    silent = rms < 1e-3; t_in = 0.0
    for i in range(min(len(silent), int(15 / .05))):
        if silent[i] and silent[i:i + 8].all(): t_in = (i + 8) * .05
    t = np.arange(N) / SR
    keep = np.clip((t_in + .3 - t) / .8, 0, 1)[:, None]          # nhạc video tắt dần quanh lúc nhạc trong file vào
    g = speech_env(voc)[:, None]
    mix = voc * 1.0 + sfx * 1.15 * (1 - .3 * g) + mus * 1.25 * keep * (1 - .55 * g)
    mix = limit(mix)
    tmp = os.path.join(HERE, 'mix-giong.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', tmp],
                   input=mix.astype('<f4').tobytes(), check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(UP, 'rem-kinh-video.mp4'), '-i', tmp, '-map', '0:v', '-map', '1:a',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', out], check=True)
    print(f'nhạc trong file giọng vào lúc ≈ {t_in:.2f} s · đỉnh trộn {20 * np.log10(np.abs(mix).max()):.1f} dBFS → {out}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(UP, 'rem-kinh-video-long-tieng.mp4'))
