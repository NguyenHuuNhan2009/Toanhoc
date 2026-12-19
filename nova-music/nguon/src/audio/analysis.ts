/* Phân tích âm thanh mỗi khung hình:
   - phổ 128 dải theo thang log (30 Hz → 16 kHz), dạng sóng 128 mẫu
   - năng lượng bass / low-mid / mid / treble, độ lớn tổng (RMS)
   - phát hiện beat bằng spectral flux (ưu tiên dải trầm) + ngưỡng thích nghi (trung bình + k·độ lệch chuẩn)
   - "bass hit" cho sóng xung kích, ước lượng BPM
   Với YouTube/Spotify (trình duyệt không cho đọc âm thanh trong iframe) mọi giá trị âm thanh = 0:
   thế giới 3D chỉ chuyển động chậm theo trạng thái phát (camera), KHÔNG tạo phổ hay beat giả.
   Muốn phản ứng thật với nguồn nhúng: bật micro.

   Lớp này chỉ ĐO. Giá trị thô (raw, rawSpec) và sự kiện beat được lớp chuyển động (motion.ts)
   làm mượt bằng đường bao attack/release + lò xo giảm chấn trước khi chạm tới bất kỳ vật thể 3D nào. */

import { audioEngine } from './AudioEngine';
import { clamp, damp } from '../lib/format';
import { ticker } from '../lib/ticker';
import type { AnalysisSource } from '../types';

export const SPEC_BANDS = 128;
export const WAVE_SAMPLES = 128;

export interface AudioFrame {
    source: AnalysisSource;
    /** đang phân tích âm thanh thật (file hoặc micro) */
    live: boolean;
    playing: boolean;
    level: number;
    bass: number;
    lowMid: number;
    mid: number;
    treble: number;
    /** đường bao nhịp: bật lên khi có beat rồi tắt dần (0..1) */
    beat: number;
    beatCount: number;
    beatStrength: number;
    /** đường bao bass mạnh (sóng xung kích) */
    bassHit: number;
    bassHitCount: number;
    /** thời điểm (ms, đồng hồ phân tích) phát hiện beat / bass mạnh gần nhất */
    beatAtMs: number;
    bassHitAtMs: number;
    bpm: number | null;
    spectrum: Float32Array;
    waveform: Float32Array;
    /** giá trị thô của hàm phát hiện beat và ngưỡng (để hiển thị trong phần cài đặt) */
    onset: number;
    threshold: number;
}

export const frame: AudioFrame = {
    source: 'idle',
    live: false,
    playing: false,
    level: 0,
    bass: 0,
    lowMid: 0,
    mid: 0,
    treble: 0,
    beat: 0,
    beatCount: 0,
    beatStrength: 0,
    bassHit: 0,
    bassHitCount: 0,
    beatAtMs: 0,
    bassHitAtMs: 0,
    bpm: null,
    spectrum: new Float32Array(SPEC_BANDS),
    waveform: new Float32Array(WAVE_SAMPLES),
    onset: 0,
    threshold: 0
};

/* ---------- cấu hình từ ngoài ---------- */
let sensitivity = 0.55;
let wantedSource: AnalysisSource = 'idle';
let isPlaying = false;
/** đồng hồ (ms) — thay được trong công cụ đo để chạy phân tích theo thời gian giả lập */
let clock = () => performance.now();
let samplerAllowed = false;

export function setSensitivity(v: number) {
    sensitivity = clamp(v);
}
export function setAnalysisState(source: AnalysisSource, playing: boolean) {
    if (source !== wantedSource) resetDetector();
    wantedSource = source;
    isPlaying = playing;
}

/* ---------- bộ đệm ---------- */
let bytes: Uint8Array<ArrayBuffer> | null = null;
let prev: Float32Array | null = null;
let timeData: Float32Array<ArrayBuffer> | null = null;
let bandLo: Int32Array | null = null;
let bandHi: Int32Array | null = null;
let bassBins: [number, number] = [1, 6];
let fullBins: [number, number] = [6, 400];
let lastRate = 0;
const rawSpec = new Float32Array(SPEC_BANDS);

function setupBins(sampleRate: number, binCount: number) {
    const hzPerBin = sampleRate / 2 / binCount;
    bandLo = new Int32Array(SPEC_BANDS);
    bandHi = new Int32Array(SPEC_BANDS);
    const fMin = 30;
    const fMax = Math.min(16000, sampleRate / 2 - hzPerBin);
    for (let b = 0; b < SPEC_BANDS; b++) {
        const f0 = fMin * Math.pow(fMax / fMin, b / SPEC_BANDS);
        const f1 = fMin * Math.pow(fMax / fMin, (b + 1) / SPEC_BANDS);
        const lo = Math.max(1, Math.floor(f0 / hzPerBin));
        const hi = Math.max(lo + 1, Math.ceil(f1 / hzPerBin));
        bandLo[b] = Math.min(lo, binCount - 1);
        bandHi[b] = Math.min(hi, binCount);
    }
    const bin = (f: number) => Math.max(1, Math.min(binCount - 1, Math.round(f / hzPerBin)));
    bassBins = [bin(35), bin(160) + 1];
    fullBins = [bin(160), bin(9000)];
    lastRate = sampleRate;
}

/* ---------- trạng thái bộ phát hiện beat ---------- */
let odfMean = 0;
let odfVar = 0;
let lastBeatAt = -10;
let lastBassHitAt = -10;
let prevOdf = 0;
let analysisClock = 0;
let bassSlow = 0;
const beatTimes: number[] = [];

/** bỏ qua phát hiện beat tới thời điểm này (giây, theo analysisClock) */
let holdUntil = 0;
let primePrev = true;

function resetDetector() {
    odfMean = 0;
    odfVar = 0;
    prevOdf = 0;
    bassSlow = 0;
    beatTimes.length = 0;
    frame.bpm = null;
    holdOff(0.3);
}

function holdOff(sec: number) {
    holdUntil = Math.max(holdUntil, analysisClock + sec);
    primePrev = true;
}

/** Âm thanh bị ngắt quãng (tua, đổi bài, nạp lại): phổ nhảy đột ngột không phải là beat.
 *  Bỏ qua bộ phát hiện trong chốc lát để không bắn ra sóng năng lượng giả. */
export function notifyDiscontinuity() {
    holdOff(0.25);
}

function estimateBpm() {
    if (beatTimes.length < 9) return null;
    const iv: number[] = [];
    for (let i = 1; i < beatTimes.length; i++) {
        const d = beatTimes[i] - beatTimes[i - 1];
        if (d > 0.24 && d < 1.6) iv.push(d);
    }
    if (iv.length < 8) return null;
    iv.sort((a, b) => a - b);
    const med = iv[iv.length >> 1];
    // độ ổn định: phần lớn khoảng cách nằm gần trung vị (hoặc bội của nó)
    // chu kỳ = trung bình các khoảng cách đã quy về một nhịp (chính xác hơn trung vị đơn thuần)
    let sum = 0;
    let close = 0;
    for (const d of iv) {
        const r = d / med;
        const n = Math.max(1, Math.round(r));
        if (Math.abs(r - n) < 0.12) {
            sum += d / n;
            close++;
        }
    }
    if (close / iv.length < 0.7) return null;
    let bpm = 60 / (sum / close);
    while (bpm < 75) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    return Math.round(bpm);
}

/** Đường bao tấn công nhanh / nhả chậm (độc lập tốc độ khung hình) */
function env(cur: number, target: number, dt: number, attack: number, release: number) {
    return cur + (target - cur) * damp(dt, target > cur ? attack : release);
}

/* ---------- lấy mẫu ----------
   Đọc FFT + phát hiện beat chạy ở ~66 Hz, tách khỏi tốc độ vẽ: khi GPU chỉ vẽ được 25-30 khung/giây
   thì nhịp vẫn được bắt chính xác (khung hình kế tiếp sẽ phản ứng theo). */
/** giá trị thô của lần lấy mẫu gần nhất (0..1) — chỉ lớp chuyển động đọc, không điều khiển trực tiếp vật thể nào */
export const raw = { bass: 0, lowMid: 0, mid: 0, treble: 0, level: 0 };
export { rawSpec };

/** Nhật ký 16 lần lấy mẫu gần nhất kèm thời điểm: lớp chuyển động dùng đúng giá trị của từng thời điểm
 *  trong khung hình (không bỏ sót mẫu khi máy chỉ vẽ 30 khung/giây) */
export const RAW_LOG = 16;
export const rawLog = {
    t: new Float64Array(RAW_LOG),
    bass: new Float32Array(RAW_LOG),
    mid: new Float32Array(RAW_LOG),
    lowMid: new Float32Array(RAW_LOG),
    treble: new Float32Array(RAW_LOG),
    level: new Float32Array(RAW_LOG),
    spec: new Float32Array(RAW_LOG * SPEC_BANDS),
    /** vị trí mẫu mới nhất, số mẫu đã ghi */
    head: -1,
    count: 0
};

/** đồng hồ của bộ phân tích (ms) */
export const analysisNow = () => clock();
let lastSampleMs = 0;
let sampler: ReturnType<typeof setInterval> | null = null;
const SAMPLE_MS = 15;

function sample(nowMs = clock()): boolean {
    const an = audioEngine.analyser;
    const ctx = audioEngine.ctx;
    if (!an || !ctx) return false;
    const binCount = an.frequencyBinCount;
    if (!bytes || bytes.length !== binCount) {
        bytes = new Uint8Array(binCount);
        prev = new Float32Array(binCount);
        timeData = new Float32Array(an.fftSize);
    }
    if (ctx.sampleRate !== lastRate || !bandLo) setupBins(ctx.sampleRate, binCount);

    const hop = lastSampleMs ? Math.min(0.25, (nowMs - lastSampleMs) / 1000) : SAMPLE_MS / 1000;
    lastSampleMs = nowMs;
    an.getByteFrequencyData(bytes);
    an.getFloatTimeDomainData(timeData!);
    const d = bytes;
    const p = prev!;
    const td = timeData!;

    // --- phổ log 128 dải + bù nghiêng tần cao ---
    for (let b = 0; b < SPEC_BANDS; b++) {
        const lo = bandLo![b];
        const hi = bandHi![b];
        let sum = 0;
        let max = 0;
        for (let i = lo; i < hi; i++) {
            const v = d[i];
            sum += v;
            if (v > max) max = v;
        }
        const avg = sum / (hi - lo);
        const v = (avg * 0.5 + max * 0.5) / 255;
        const tilt = 1 + (b / SPEC_BANDS) * 0.55;
        rawSpec[b] = clamp((v * tilt - 0.12) / 0.82);
    }

    // --- dạng sóng & RMS ---
    let rms = 0;
    const stride = td.length / WAVE_SAMPLES;
    for (let i = 0; i < td.length; i++) rms += td[i] * td[i];
    rms = Math.sqrt(rms / td.length);
    for (let i = 0; i < WAVE_SAMPLES; i++) frame.waveform[i] = td[Math.floor(i * stride)];

    // --- năng lượng các dải ---
    const range = (s: number, e: number) => {
        let sum = 0;
        for (let i = s; i < e; i++) sum += rawSpec[i];
        return sum / (e - s);
    };
    // dải log: 0..34 ≈ 30-160 Hz, 34..61 ≈ 160-600 Hz, 61..94 ≈ 0,6-3 kHz, 94..128 ≈ 3-16 kHz
    raw.bass = range(0, 34);
    raw.lowMid = range(34, 61);
    raw.mid = range(61, 94);
    raw.treble = range(94, 128);
    raw.level = clamp(rms * 3.4);
    {
        const L = rawLog;
        const i = (L.head + 1) % RAW_LOG;
        L.head = i;
        L.count++;
        L.t[i] = nowMs;
        L.bass[i] = raw.bass;
        L.mid[i] = raw.mid;
        L.lowMid[i] = raw.lowMid;
        L.treble[i] = raw.treble;
        L.level[i] = raw.level;
        L.spec.set(rawSpec, i * SPEC_BANDS);
    }

    // --- phát hiện beat: spectral flux (dải trầm + toàn dải) với ngưỡng thích nghi ---
    analysisClock += hop;
    let fluxBass = 0;
    for (let i = bassBins[0]; i < bassBins[1]; i++) {
        const diff = d[i] / 255 - p[i];
        if (diff > 0) fluxBass += diff;
    }
    fluxBass /= bassBins[1] - bassBins[0];
    let fluxFull = 0;
    for (let i = fullBins[0]; i < fullBins[1]; i++) {
        const diff = d[i] / 255 - p[i];
        if (diff > 0) fluxFull += diff;
    }
    fluxFull /= fullBins[1] - fullBins[0];
    for (let i = 0; i < d.length; i++) p[i] = d[i] / 255;
    // ngay sau khi tua / đổi bài: bộ đệm so sánh vừa được nạp lại, flux chưa có nghĩa
    if (primePrev) {
        primePrev = false;
        fluxBass = 0;
        fluxFull = 0;
    }

    // chuẩn hoá theo bước thời gian (60 Hz làm chuẩn)
    const norm = clamp(0.0167 / Math.max(0.008, hop), 0.5, 1.6);
    const odf = (fluxBass * 1.0 + fluxFull * 0.7) * norm;
    const a = damp(hop, 1.1);
    odfMean += (odf - odfMean) * a;
    odfVar += ((odf - odfMean) * (odf - odfMean) - odfVar) * a;
    const std = Math.sqrt(Math.max(0, odfVar));

    const k = 2.5 - sensitivity * 1.7; // độ nhạy cao → ngưỡng thấp
    const floor = 0.028 - sensitivity * 0.018;
    const threshold = odfMean + k * std + floor * 0.35;
    const refractory = 0.3 - sensitivity * 0.14;
    frame.onset = odf;
    frame.threshold = threshold;

    const now = analysisClock;
    const rising = odf >= prevOdf;
    prevOdf = odf;
    bassSlow += (raw.bass - bassSlow) * damp(hop, 0.8);

    if (now >= holdUntil && odf > threshold && odf > floor && rising && now - lastBeatAt > refractory && raw.level > 0.035) {
        lastBeatAt = now;
        const strength = clamp(((odf - odfMean) / (std * 4 + 1e-4)) * 0.65 + raw.bass * 0.45);
        frame.beatCount++;
        frame.beatStrength = strength;
        frame.beatAtMs = nowMs;
        // nhạc nhẹ → nhịp đập dịu; nhạc mạnh → bùng sáng đầy đủ
        frame.beat = Math.max(frame.beat, (0.55 + 0.45 * strength) * clamp(0.3 + raw.level * 0.95));
        beatTimes.push(now);
        if (beatTimes.length > 24) beatTimes.shift();
        frame.bpm = estimateBpm();

        const bassShare = fluxBass / (fluxBass + fluxFull * 0.7 + 1e-5);
        if (bassShare > 0.42 && raw.bass > 0.28 && raw.bass >= bassSlow * 0.95 && now - lastBassHitAt > 0.24) {
            lastBassHitAt = now;
            frame.bassHitCount++;
            frame.bassHitAtMs = nowMs;
            frame.bassHit = Math.max(frame.bassHit, 0.5 + 0.5 * strength);
        }
    }
    return true;
}

function setSampler(on: boolean) {
    if (on && !sampler) {
        sampler = setInterval(() => {
            // khung hình vừa tự lấy mẫu thì bỏ qua
            if (clock() - lastSampleMs >= SAMPLE_MS - 2) sample();
        }, SAMPLE_MS);
    } else if (!on && sampler) {
        clearInterval(sampler);
        sampler = null;
        lastSampleMs = 0;
    }
}

/** Mỗi khung hình: lấy mẫu nếu cần rồi làm mượt các giá trị hiển thị */
function analyseLive(dt: number) {
    if (clock() - lastSampleMs >= SAMPLE_MS - 2 && !sample()) return false;
    if (!bytes) return false;
    frame.bass = env(frame.bass, raw.bass, dt, 0.025, 0.16);
    frame.lowMid = env(frame.lowMid, raw.lowMid, dt, 0.03, 0.2);
    frame.mid = env(frame.mid, raw.mid, dt, 0.03, 0.22);
    frame.treble = env(frame.treble, raw.treble, dt, 0.02, 0.18);
    frame.level = env(frame.level, raw.level, dt, 0.03, 0.3);
    for (let b = 0; b < SPEC_BANDS; b++) {
        frame.spectrum[b] = env(frame.spectrum[b], rawSpec[b], dt, 0.02, 0.16);
    }
    return true;
}

/** Không có âm thanh để đọc (chưa phát, tạm dừng, hoặc YouTube/Spotify trong iframe):
 *  mọi giá trị âm thanh nhả dần về 0 — không tạo phổ hay beat giả. */
function releaseToSilence(dt: number) {
    frame.level = env(frame.level, 0, dt, 0.2, 0.45);
    frame.bass = env(frame.bass, 0, dt, 0.2, 0.45);
    frame.lowMid = env(frame.lowMid, 0, dt, 0.2, 0.45);
    frame.mid = env(frame.mid, 0, dt, 0.2, 0.45);
    frame.treble = env(frame.treble, 0, dt, 0.2, 0.45);
    for (let b = 0; b < SPEC_BANDS; b++) frame.spectrum[b] = env(frame.spectrum[b], 0, dt, 0.2, 0.45);
    for (let i = 0; i < WAVE_SAMPLES; i++) frame.waveform[i] *= 0.85;
    frame.onset = 0;
    frame.threshold = 0;
}

/** Gọi đầu mỗi khung hình (ticker order -100) */
export function updateAnalysis(dt: number) {
    let source = wantedSource;
    if ((source === 'live' || source === 'mic') && !audioEngine.analyser) source = isPlaying ? 'ambient' : 'idle';
    frame.source = source;
    frame.playing = isPlaying;
    frame.live = source === 'live' || source === 'mic';
    setSampler(samplerAllowed && frame.live && !document.hidden);

    if (!(frame.live && analyseLive(dt))) releaseToSilence(dt);

    // đèn báo nhịp (giao diện): tắt dần theo thời gian thực, không phụ thuộc fps
    frame.beat *= Math.exp(-dt / 0.2);
    frame.bassHit *= Math.exp(-dt / 0.35);
}

let started = false;
/** Bắt đầu phân tích: chạy đầu mỗi khung hình (trước lớp chuyển động, engine 3D và giao diện)
 *  và bật bộ lấy mẫu ~66 Hz tách khỏi tốc độ vẽ */
export function startAnalysis() {
    if (started) return;
    started = true;
    samplerAllowed = true;
    ticker.add(updateAnalysis, -100);
    document.addEventListener('visibilitychange', () => document.hidden && setSampler(false));
}

/** Chỉ dùng cho công cụ đo (tools/motion-lab): chạy phân tích theo đồng hồ giả lập */
export function setAnalysisClock(fn: () => number) {
    clock = fn;
    lastSampleMs = 0;
}
