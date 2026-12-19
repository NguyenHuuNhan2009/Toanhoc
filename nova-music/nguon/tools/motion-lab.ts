/* NOVA · Motion Lab — đo độ mượt của Smooth Beat Engine.

   Bản nhạc chạy qua OfflineAudioContext với AnalyserNode giống hệt ứng dụng. Cứ mỗi 1/60 giây
   âm thanh, quá trình dựng tạm dừng để gọi đúng mã phân tích + lớp chuyển động của ứng dụng
   (đồng hồ giả lập) → kết quả lặp lại được trên mọi máy.

   So sánh hai chuỗi tín hiệu điều khiển cảnh 3D:
     TRƯỚC — công thức cũ: bass gần như thô × độ nhạy, beat nhảy bậc rồi tắt mũ, 4 sóng hình chuông
     SAU   — lớp chuyển động: đường bao attack/release + lò xo, ADSR, lan truyền, sóng đuôi dài

   Mở: npm run dev → http://localhost:5173/tools/motion-lab.html (cần python3 scripts/make-test-tracks.py trước) */

import { audioEngine } from '../src/audio/AudioEngine';
import { frame, setAnalysisClock, setAnalysisState, setSensitivity, SPEC_BANDS, updateAnalysis } from '../src/audio/analysis';
import { configureMotion, HISTORY_RATE, motion, updateMotion, WAVE_SLOTS } from '../src/audio/motion';
import { MOTION_PRESETS, type MotionPresetId } from '../src/store/settings';

const FPS = 60;
const DT = 1 / FPS;
const BASS_SENS = 0.55;
const BEAT_INT = 1;
const gain = 0.5 + BASS_SENS * 1.3;
/** điểm chuyển mạnh → nhẹ của bản "transition" (giây) */
const CUTS: Record<string, number> = { transition: 10 };

const params = new URLSearchParams(location.search);
const trackSel = document.getElementById('track') as HTMLSelectElement;
const presetSel = document.getElementById('preset') as HTMLSelectElement;
const statusEl = document.getElementById('status')!;
const out = document.getElementById('out')!;
const track = params.get('track') ?? 'transition';
let ran = false;
const presetId = (params.get('preset') ?? 'balanced') as MotionPresetId;
trackSel.value = track;
presetSel.value = presetId;
document.getElementById('run')!.addEventListener('click', () => {
    location.search = `?track=${trackSel.value}&preset=${presetSel.value}`;
});

/** cách chia thời gian cho lớp chuyển động (kiểm tra độc lập tốc độ khung hình):
 *  60 = mỗi 1/60 s · 30 = mỗi 1/30 s · 180 = ba bước 1/180 s · jitter = chia ngẫu nhiên 1–4 bước lệch nhau */
const pace = params.get('pace') ?? '60';
const lab: { done: boolean; error?: string; metrics?: unknown; track: string; preset: string; series?: { lift: number[]; pulse: number[] } } = {
    done: false,
    track,
    preset: presetId
};
(window as unknown as { __lab: typeof lab }).__lab = lab;

/* ---------------- công thức tín hiệu ---------------- */

const bandIndex = (d: number) => Math.pow(Math.min(1, d / 75), 0.7) * 0.9 * (SPEC_BANDS - 1);
function specAt(arr: Float32Array, d: number) {
    const x = bandIndex(d);
    const i = Math.floor(x);
    const f = x - i;
    return arr[i] * (1 - f) + arr[Math.min(SPEC_BANDS - 1, i + 1)] * f;
}

/** sóng cũ: chuông đối xứng, biên độ đầy đủ ngay khung đầu, 4 ô ghi đè vòng */
const oldWaves = { t: [-100, -100, -100, -100], a: [0, 0, 0, 0], slot: 0 };
function rippleOld(t: number, d: number) {
    let h = 0;
    for (let i = 0; i < 4; i++) {
        const age = t - oldWaves.t[i];
        if (age < 0 || age > 6) continue;
        const x = (d - age * 17) / (2 + age * 0.9);
        h += oldWaves.a[i] * Math.exp(-x * x) * Math.exp(-age * 0.65);
    }
    return h;
}

/** sóng mới: giống hệt GLSL trong glsl.ts */
function rippleNew(t: number, d: number, speed: number, rise: number, elastic: number) {
    let h = 0;
    for (let i = 0; i < WAVE_SLOTS; i++) {
        const age = t - motion.waveT[i];
        if (age < 0 || age > 7) continue;
        const x = d - age * speed;
        const lead = Math.max(1.8 + age * 0.9, speed * 0.12);
        const tail = Math.max(3.5 + age * 2.6, speed * 0.2);
        const u = x / lead;
        const s = lead + (tail - lead) * (0.5 - (0.5 * u) / Math.sqrt(1 + u * u));
        let w = Math.exp(-(x * x) / (s * s));
        const q = (x + tail * 1.25) / (tail * 0.55);
        w -= elastic * 0.4 * Math.exp(-q * q);
        const r = Math.min(1, Math.max(0, age / rise));
        const fade = (r * r * r * (r * (r * 6 - 15) + 10) * Math.exp(-age * 0.7)) / (1 + d * 0.012);
        h += motion.waveA[i] * w * fade;
    }
    return h / (1 + Math.abs(h) * 0.3);
}

/* ---------------- số liệu ---------------- */

function pct(arr: number[], p: number) {
    const s = [...arr].sort((a, b) => a - b);
    return s.length ? s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))] : 0;
}

interface Smooth {
    range: number;
    jumpMax: number;
    jerkP99: number;
    jerkMax: number;
    dropMax: number;
}

/** độ mượt: bước nhảy lớn nhất / gia tốc (sai phân bậc 2) theo tỉ lệ biên độ của chính tín hiệu */
function smoothness(y: number[]): Smooth {
    const range = pct(y.map(Math.abs), 0.99) || 1e-6;
    const jumps: number[] = [];
    const jerk: number[] = [];
    let drop = 0;
    for (let n = 2; n < y.length; n++) {
        jumps.push(Math.abs(y[n] - y[n - 1]));
        jerk.push(Math.abs(y[n] - 2 * y[n - 1] + y[n - 2]));
        drop = Math.max(drop, y[n - 1] - y[n]);
    }
    return {
        range,
        jumpMax: Math.max(...jumps) / range,
        jerkP99: pct(jerk, 0.99) / range,
        jerkMax: Math.max(...jerk) / range,
        dropMax: drop / range
    };
}

/** thời gian từ sự kiện beat tới khi tín hiệu đạt 90% đỉnh cục bộ (ms); cửa sổ dừng ở beat kế tiếp */
function attackLatency(y: number[], events: number[]) {
    const lat: number[] = [];
    events.forEach((k, j) => {
        const base = y[Math.max(0, k - 1)];
        const end = Math.min(y.length, k + Math.round(0.3 * FPS), events[j + 1] ?? Infinity);
        let peak = base;
        for (let n = k; n < end; n++) peak = Math.max(peak, y[n]);
        const rise = peak - base;
        if (rise < 0.05) return;
        for (let n = k; n < end; n++) {
            if (y[n] >= base + rise * 0.9) {
                lat.push(((n - k) * 1000) / FPS);
                break;
            }
        }
    });
    return { median: pct(lat, 0.5), max: lat.length ? Math.max(...lat) : 0, n: lat.length };
}

/** sau điểm chuyển mạnh → nhẹ: bao lâu để đi được 50% / 90% quãng đường từ mức đoạn mạnh xuống mức của đoạn nhẹ,
 *  và cú rơi lớn nhất trong một khung (theo tỉ lệ quãng đường đó) */
function release(y: number[], cut: number) {
    const k = Math.round(cut * FPS);
    const mean = (a: number, b: number) => {
        let s = 0;
        for (let n = a; n < b; n++) s += y[n];
        return s / Math.max(1, b - a);
    };
    const pre = mean(Math.round((cut - 2) * FPS), k);
    const post = mean(Math.round((cut + 3) * FPS), Math.round((cut + 6) * FPS));
    const span = Math.max(1e-6, pre - post);
    let t50 = NaN;
    let t10 = NaN;
    let maxDrop = 0;
    for (let n = k; n < Math.min(y.length, k + 4 * FPS); n++) {
        const v = (y[n] - post) / span;
        if (isNaN(t50) && v < 0.5) t50 = (n - k) / FPS;
        if (isNaN(t10) && v < 0.1) t10 = (n - k) / FPS;
        maxDrop = Math.max(maxDrop, (y[n - 1] - y[n]) / span);
    }
    return { pre, post, t50, t10, maxDrop };
}

/* ---------------- chạy ---------------- */

async function loadBuffer(): Promise<{ data: ArrayBuffer; name: string }> {
    const fileInput = document.getElementById('file') as HTMLInputElement;
    const f = fileInput.files?.[0];
    if (f) return { data: await f.arrayBuffer(), name: f.name };
    const url = track === 'demo' ? '../demo/nova-demo.mp3' : `./audio/${track}.wav`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Không tải được ${url} — hãy chạy: python3 scripts/make-test-tracks.py`);
    return { data: await res.arrayBuffer(), name: trackSel.selectedOptions[0]?.text ?? track };
}

async function run() {
    if (ran) {
        statusEl.textContent = 'Mỗi lần đo cần trang mới (bộ phân tích có trạng thái). Tải lại trang không kèm tham số rồi chọn file.';
        return;
    }
    ran = true;
    const preset = MOTION_PRESETS[presetId].values;
    const { data, name } = await loadBuffer();
    const SR = 44100;
    const buffer = await new OfflineAudioContext(1, 1, SR).decodeAudioData(data);
    const ctx = new OfflineAudioContext(1, buffer.length, SR);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    // cùng thông số với AudioEngine
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    an.smoothingTimeConstant = 0.45;
    an.minDecibels = -90;
    an.maxDecibels = -16;
    src.connect(an);
    an.connect(ctx.destination);
    audioEngine.ctx = ctx as unknown as AudioContext;
    audioEngine.analyser = an;

    let simMs = 0;
    setAnalysisClock(() => simMs);
    setSensitivity(preset.beatSensitivity);
    setAnalysisState('live', true);
    configureMotion({
        attack: preset.attackSpeed,
        release: preset.releaseSpeed,
        smoothness: preset.motionSmoothness,
        bassIntensity: preset.bassIntensity,
        bassSensitivity: BASS_SENS,
        beatIntensity: BEAT_INT,
        waveSpeed: preset.waveSpeed,
        elasticity: preset.voxelElasticity,
        cameraResponse: preset.cameraResponse,
        glowResponse: preset.glowResponse
    });
    const speed = 24 * preset.waveSpeed;
    const rise = 0.14 + (1 - preset.attackSpeed) * 0.14;
    const jitter = 0.5 * (0.03 + preset.motionSmoothness * 0.09);

    const S = {
        t: [] as number[],
        // trước
        oLift: [] as number[],
        oPulse: [] as number[],
        oCore: [] as number[],
        oRip4: [] as number[],
        oRip20: [] as number[],
        oSp4: [] as number[],
        oSp20: [] as number[],
        // sau
        nLift: [] as number[],
        nPulse: [] as number[],
        nCore: [] as number[],
        nRip4: [] as number[],
        nRip20: [] as number[],
        nSp4: [] as number[],
        nSp20: [] as number[],
        shake: [] as number[],
        zoom: [] as number[],
        phase: [] as string[]
    };
    const beatFrames: number[] = [];
    let lastBeat = frame.beatCount;
    let lastHit = frame.bassHitCount;
    let waves = 0;

    const frames = Math.floor(buffer.duration * FPS) - 1;
    let motionT = 0;
    let seed = 12345;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const advanceMotion = (t: number, i: number) => {
        if (pace === '30' && i % 2) return; // 30 khung/giây: chỉ cập nhật ở khung chẵn
        const dt = t - motionT;
        if (pace === '180')
            for (let k = 1; k <= 3; k++) {
                const tk = motionT + (dt * k) / 3;
                updateMotion(dt / 3, tk, tk * 1000);
            }
        else if (pace === 'jitter') {
            // nhịp khung hình không đều: chia khoảng thời gian thành 1–4 đoạn dài ngắn ngẫu nhiên
            const n = 1 + Math.floor(rnd() * 4);
            const w: number[] = [];
            for (let k = 0; k < n; k++) w.push(0.2 + rnd());
            const sum = w.reduce((a, b) => a + b, 0);
            let acc = motionT;
            for (const x of w) {
                acc += (dt * x) / sum;
                updateMotion((dt * x) / sum, acc, acc * 1000);
            }
        } else updateMotion(dt, t);
        motionT = t;
    };
    const step = (i: number) => {
        const t = i * DT;
        simMs = t * 1000;
        updateAnalysis(DT);
        advanceMotion(t, i);
        if (frame.beatCount !== lastBeat) {
            lastBeat = frame.beatCount;
            beatFrames.push(S.t.length);
        }
        if (frame.bassHitCount !== lastHit) {
            lastHit = frame.bassHitCount;
            waves++;
            oldWaves.t[oldWaves.slot] = t;
            oldWaves.a[oldWaves.slot] = (0.55 + 0.6 * frame.beatStrength) * BEAT_INT * (0.6 + BASS_SENS * 0.8);
            oldWaves.slot = (oldWaves.slot + 1) % 4;
        }
        S.t.push(t);
        S.oLift.push(Math.min(1.6, frame.bass * gain));
        S.oPulse.push(frame.beat * BEAT_INT);
        S.oCore.push(0.5 + frame.level * 0.7 + frame.bass * gain * 0.85 + frame.beat * 0.75 * BEAT_INT);
        S.oRip4.push(rippleOld(t, 4));
        S.oRip20.push(rippleOld(t, 20));
        S.oSp4.push(specAt(frame.spectrum, 4));
        S.oSp20.push(specAt(frame.spectrum, 20));
        S.nLift.push(motion.lift);
        S.nPulse.push(motion.pulse);
        S.nCore.push(0.5 + (motion.energy * 0.7 + motion.lift * 0.6) * preset.glowResponse + motion.glow * 0.8);
        S.nRip4.push(rippleNew(t, 4, speed, rise, preset.voxelElasticity));
        S.nRip20.push(rippleNew(t, 20, speed, rise, preset.voxelElasticity));
        S.nSp4.push(specAt(motion.spectrum, 4));
        S.nSp20.push(specAt(motion.spectrum, 20));
        S.shake.push(Math.hypot(motion.shakeX, motion.shakeY, motion.shakeZ));
        S.zoom.push(motion.zoom);
        S.phase.push(motion.phase);
    };
    for (let i = 1; i <= frames; i++) {
        ctx.suspend(i / FPS).then(() => {
            step(i);
            ctx.resume();
        });
    }
    statusEl.textContent = `Đang dựng ${name} (${buffer.duration.toFixed(1)} s) qua bộ phân tích…`;
    src.start(0);
    await ctx.startRendering();

    // lift trễ theo khoảng cách (giống histAt trên GPU: trễ d/tốc độ + 1 mẫu + lệch pha trung bình)
    const delayed = (d: number) =>
        S.nLift.map((_, n) => {
            const x = n - (d / speed + 1 / HISTORY_RATE + jitter) * FPS;
            if (x <= 0) return 0;
            const i = Math.floor(x);
            const f = x - i;
            return S.nLift[i] * (1 - f) + (S.nLift[i + 1] ?? S.nLift[i]) * f;
        });
    // độ cao khối voxel (Voxel World, phần do âm thanh): phổ + bass + sóng năng lượng
    const amp = 2.4 + 4.0 * 0.5;
    const oldH = (d: number, sp: number[], rip: number[]) => S.oLift.map((l, n) => amp * sp[n] + 7 * l * Math.exp((-d * d) / 300) + 3.4 * rip[n]);
    const lift4 = delayed(4);
    const lift20 = delayed(20);
    const H = {
        old4: oldH(4, S.oSp4, S.oRip4),
        old20: oldH(20, S.oSp20, S.oRip20),
        new4: lift4.map((l, n) => amp * S.nSp4[n] + 7 * l * Math.exp(-16 / 380) + 3.4 * S.nRip4[n]),
        new20: lift20.map((l, n) => amp * S.nSp20[n] + 7 * l * Math.exp(-400 / 380) + 3.4 * S.nRip20[n])
    };

    const cut = CUTS[track];
    const metrics = {
        track,
        preset: presetId,
        duration: buffer.duration,
        beats: frame.beatCount,
        bassHits: waves,
        bpm: frame.bpm,
        center: { before: smoothness(H.old4), after: smoothness(H.new4) },
        ring20: { before: smoothness(H.old20), after: smoothness(H.new20) },
        pulse: { before: smoothness(S.oPulse), after: smoothness(S.nPulse) },
        core: { before: smoothness(S.oCore), after: smoothness(S.nCore) },
        attack: { before: attackLatency(S.oPulse, beatFrames), after: attackLatency(S.nPulse, beatFrames) },
        release: cut ? { before: release(H.old4, cut), after: release(H.new4, cut) } : null,
        camera: { shakeMax: Math.max(...S.shake), shakeP90: pct(S.shake, 0.9), zoomMax: Math.max(...S.zoom) },
        // độ sáng trung bình: nâng cấp không được làm cảnh sáng hơn / tối hơn so với trước
        means: {
            pulseBefore: S.oPulse.reduce((a, b) => a + b, 0) / S.oPulse.length,
            pulseAfter: S.nPulse.reduce((a, b) => a + b, 0) / S.nPulse.length,
            coreBefore: S.oCore.reduce((a, b) => a + b, 0) / S.oCore.length,
            coreAfter: S.nCore.reduce((a, b) => a + b, 0) / S.nCore.length
        },
        // thành phần của độ cao khối ở tâm (để tìm nguồn gây giật)
        parts: {
            lift: smoothness(lift4.map((l) => 7 * l * Math.exp(-16 / 380))),
            spec: smoothness(S.nSp4.map((v) => amp * v)),
            rip: smoothness(S.nRip4.map((v) => 3.4 * v)),
            oldLift: smoothness(S.oLift.map((l) => 7 * l * Math.exp(-16 / 300))),
            oldSpec: smoothness(S.oSp4.map((v) => amp * v)),
            oldRip: smoothness(S.oRip4.map((v) => 3.4 * v))
        },
        phases: (['attack', 'sustain', 'release', 'idle'] as const).map((p) => [p, S.phase.filter((x) => x === p).length / S.phase.length])
    };
    lab.metrics = metrics;
    lab.series = { lift: S.nLift, pulse: S.nPulse };
    render(name, metrics, S.t, H, S.oPulse, S.nPulse, cut);
    statusEl.textContent = `Xong: ${name} · preset ${MOTION_PRESETS[presetId].name} · ${frame.beatCount} beat, ${waves} sóng năng lượng${frame.bpm ? ', ' + frame.bpm + ' BPM' : ''}`;
    lab.done = true;
}

/* ---------------- hiển thị ---------------- */

const f2 = (v: number) => (Number.isFinite(v) ? v.toFixed(3) : '—');
const ms = (v: number) => (Number.isFinite(v) ? Math.round(v) + ' ms' : '—');
const sec = (v: number) => (Number.isFinite(v) ? v.toFixed(2) + ' s' : 'chưa tới');

type M = ReturnType<typeof smoothness>;

function row(label: string, a: M, b: M) {
    const cell = (x: number, y: number) => `<td>${f2(x)}</td><td class="good">${f2(y)}</td>`;
    return `<tr><td>${label}</td>${cell(a.jumpMax, b.jumpMax)}${cell(a.jerkP99, b.jerkP99)}${cell(a.dropMax, b.dropMax)}</tr>`;
}

function render(
    name: string,
    m: {
        center: { before: M; after: M };
        ring20: { before: M; after: M };
        pulse: { before: M; after: M };
        core: { before: M; after: M };
        attack: { before: { median: number }; after: { median: number; max: number } };
        release: { before: ReturnType<typeof release>; after: ReturnType<typeof release> } | null;
        camera: { shakeMax: number; zoomMax: number };
    },
    t: number[],
    H: { old4: number[]; old20: number[]; new4: number[]; new20: number[] },
    oPulse: number[],
    nPulse: number[],
    cut: number | undefined
) {
    out.innerHTML = `
    <table>
      <thead>
        <tr><th>Tín hiệu (${name})</th><th>Bước nhảy lớn nhất · trước</th><th>sau</th><th>Gia tốc p99 · trước</th><th>sau</th><th>Cú rơi lớn nhất · trước</th><th>sau</th></tr>
      </thead>
      <tbody>
        ${row('Khối voxel ở tâm', m.center.before, m.center.after)}
        ${row('Khối cách tâm 20', m.ring20.before, m.ring20.after)}
        ${row('Đường bao beat', m.pulse.before, m.pulse.after)}
        ${row('Ánh sáng lõi', m.core.before, m.core.after)}
      </tbody>
    </table>
    <table>
      <thead><tr><th>Phản ứng</th><th>trước</th><th>sau</th></tr></thead>
      <tbody>
        <tr><td>Beat đạt 90% đỉnh (trung vị)</td><td>${ms(m.attack.before.median)}</td><td class="good">${ms(m.attack.after.median)} (tối đa ${ms(m.attack.after.max)})</td></tr>
        ${
            m.release
                ? `<tr><td>Sau đoạn mạnh: đi hết 50% quãng xuống</td><td>${sec(m.release.before.t50)}</td><td class="good">${sec(m.release.after.t50)}</td></tr>
                   <tr><td>Sau đoạn mạnh: đi hết 90% quãng xuống</td><td>${sec(m.release.before.t10)}</td><td class="good">${sec(m.release.after.t10)}</td></tr>
                   <tr><td>Cú rơi lớn nhất trong 1 khung (so với quãng xuống)</td><td>${(m.release.before.maxDrop * 100).toFixed(1)}%</td><td class="good">${(m.release.after.maxDrop * 100).toFixed(1)}%</td></tr>`
                : ''
        }
        <tr><td>Rung camera tối đa · zoom tối đa</td><td>—</td><td class="good">${m.camera.shakeMax.toFixed(3)} đơn vị · ${m.camera.zoomMax.toFixed(2)}</td></tr>
      </tbody>
    </table>
    <p style="color:var(--text-secondary);font-size:12px;margin-top:-14px">Bước nhảy, gia tốc và cú rơi tính trên mỗi khung 1/60 s, chia cho biên độ p99 của chính tín hiệu đó — càng nhỏ càng mượt.</p>`;
    chart('Độ cao khối voxel ở tâm', 'Phần do âm thanh điều khiển (phổ + bass + sóng năng lượng), Voxel World', t, H.old4, H.new4, cut);
    chart('Khối cách tâm 20 đơn vị', 'Sau nâng cấp: nhận chuyển động của tâm muộn hơn (lan truyền) và sóng đuôi dài', t, H.old20, H.new20, cut);
    chart('Đường bao beat', 'Trước: nhảy bậc rồi tắt mũ · Sau: ATTACK đường cong S → SUSTAIN → RELEASE', t, oPulse, nPulse, cut);
}

function chart(title: string, sub: string, t: number[], before: number[], after: number[], cut?: number) {
    const W = 1040;
    const PH = 170; // chiều cao vùng vẽ
    const AX = 26; // dải nhãn trục x
    const L = 38;
    const R = 10;
    const max = Math.max(1e-3, ...before, ...after) * 1.05;
    const tMax = t[t.length - 1] || 1;
    const x = (v: number) => L + (v / tMax) * (W - L - R);
    const y = (v: number) => 8 + (1 - v / max) * PH;
    // giảm mẫu để đường vẽ nhẹ (giữ đỉnh: lấy max mỗi nhóm điểm ảnh)
    const path = (arr: number[]) => {
        const per = Math.max(1, Math.floor(arr.length / (W - L - R)));
        let d = '';
        for (let i = 0; i < arr.length; i += per) {
            let v = arr[i];
            for (let k = 1; k < per && i + k < arr.length; k++) v = Math.max(v, arr[i + k]);
            d += (d ? 'L' : 'M') + x(t[i]).toFixed(1) + ' ' + y(v).toFixed(1);
        }
        return d;
    };
    const ticks = niceTicks(max);
    const grid = ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${L - 6}" y="${y(v) + 4}" fill="var(--text-secondary)" font-size="11" text-anchor="end">${v}</text>`).join('');
    const xt: string[] = [];
    for (let s = 0; s <= tMax; s += tMax > 30 ? 10 : 2) xt.push(`<text x="${x(s)}" y="${PH + 8 + 18}" fill="var(--text-secondary)" font-size="11" text-anchor="middle">${s} s</text>`);
    const cutLine =
        cut != null
            ? `<line x1="${x(cut)}" x2="${x(cut)}" y1="8" y2="${PH + 8}" stroke="var(--text-secondary)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${x(cut) + 6}" y="20" fill="var(--text-secondary)" font-size="11">chuyển sang đoạn nhẹ · ${cut} s</text>`
            : '';
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h2>${title}</h2><div class="sub">${sub}</div>
      <div class="legend"><span><i style="background:var(--series-2)"></i>Trước nâng cấp</span><span><i style="background:var(--series-1)"></i>Sau nâng cấp</span></div>
      <svg viewBox="0 0 ${W} ${PH + 8 + AX}" role="img" aria-label="${title}">
        ${grid}${xt.join('')}${cutLine}
        <path d="${path(before)}" fill="none" stroke="var(--series-2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity="0.9"/>
        <path d="${path(after)}" fill="none" stroke="var(--series-1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        <line class="cross" y1="8" y2="${PH + 8}" stroke="var(--text-secondary)" stroke-width="1" visibility="hidden"/>
        <rect x="${L}" y="0" width="${W - L - R}" height="${PH + 8}" fill="transparent"/>
      </svg>
      <div class="tip"></div>
      <details><summary>Xem dạng bảng</summary>${table(t, before, after)}</details>`;
    out.appendChild(card);
    // con trỏ dọc + chú thích giá trị
    const svg = card.querySelector('svg')!;
    const cross = card.querySelector('.cross') as SVGLineElement;
    const tip = card.querySelector('.tip') as HTMLDivElement;
    svg.addEventListener('pointermove', (e) => {
        const r = svg.getBoundingClientRect();
        const vx = ((e.clientX - r.left) / r.width) * W;
        const tv = Math.max(0, Math.min(tMax, ((vx - L) / (W - L - R)) * tMax));
        const n = Math.min(t.length - 1, Math.round(tv * FPS));
        cross.setAttribute('x1', String(x(t[n])));
        cross.setAttribute('x2', String(x(t[n])));
        cross.setAttribute('visibility', 'visible');
        tip.style.display = 'block';
        tip.innerHTML = `<b>${t[n].toFixed(2)} s</b><br><i style="background:var(--series-2)"></i>Trước ${before[n].toFixed(2)}<br><i style="background:var(--series-1)"></i>Sau ${after[n].toFixed(2)}`;
        const px = ((x(t[n]) / W) * r.width) | 0;
        tip.style.left = Math.min(r.width - 140, px + 28) + 'px';
        tip.style.top = '70px';
    });
    svg.addEventListener('pointerleave', () => {
        cross.setAttribute('visibility', 'hidden');
        tip.style.display = 'none';
    });
}

function niceTicks(max: number) {
    const raw = max / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw) ?? raw;
    const out: number[] = [];
    for (let v = 0; v <= max + 1e-9; v += step) out.push(+v.toFixed(3));
    return out;
}

function table(t: number[], a: number[], b: number[]) {
    let rows = '';
    for (let n = 0; n < t.length; n += Math.round(FPS / 4)) rows += `<tr><td>${t[n].toFixed(2)}</td><td>${a[n].toFixed(3)}</td><td>${b[n].toFixed(3)}</td></tr>`;
    return `<table><thead><tr><th>Thời điểm (s)</th><th>Trước</th><th>Sau</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const start = () =>
    run().catch((err) => {
        console.error(err);
        lab.error = String(err?.message ?? err);
        lab.done = true;
        statusEl.textContent = 'Lỗi: ' + lab.error;
    });
(document.getElementById('file') as HTMLInputElement).addEventListener('change', start);
if (params.has('track')) start();
else statusEl.textContent = 'Chọn bản nhạc và preset rồi bấm Chạy, hoặc chọn một file nhạc trên máy.';
