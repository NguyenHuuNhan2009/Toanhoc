/* SMOOTH BEAT ENGINE — lớp trung gian giữa phân tích âm thanh và thế giới 3D.

   Không vật thể 3D nào đọc giá trị âm thanh thô. Mọi tín hiệu đi qua chuỗi:

     giá trị thô ─► lọc thông thấp ─► đường bao attack/release ─► lò xo giảm chấn ─► hình ảnh
                     (bỏ răng cưa)      (lên nhanh, xuống chậm)    (quán tính, đàn hồi)

   - Mỗi kênh có hằng số riêng: bass lên nhanh / hồi mềm, mid cân bằng, treble linh hoạt nhưng
     không nhấp nháy, năng lượng tổng biến đổi chậm.
   - Beat là một đường bao ATTACK → SUSTAIN → RELEASE: lên theo đường cong S trong vài chục ms
     (không nhảy bậc), giữ theo năng lượng bass còn lại, rồi nhả dần theo hàm mũ.
   - Lịch sử chuyển động (512 mẫu, 120 Hz) được đưa lên GPU: khối cách tâm d giây lặp lại
     chuyển động của tâm sau d / tốc độ lan truyền → sóng lan qua các khối lân cận,
     không khối nào đổi chiều cao cùng lúc một cách máy móc.
   - Sóng năng lượng (vòng) xuất hiện khi bass mạnh, có pha lên mềm và tắt dần theo khoảng cách.
   - Camera: rung rất nhẹ khi bass mạnh (có "mỏi" để không rung liên tục), zoom nhẹ theo beat.

   Tích phân theo deltaTime với bước con ≤ 1/240 s. Mỗi bước con dùng đúng mẫu âm thanh của thời điểm
   đó (nhật ký mẫu có dấu thời gian) và beat được kích hoạt đúng lúc nó xảy ra, kể cả giữa khung hình
   → chuyển động gần như giống hệt nhau ở 30, 60 hay 144 khung/giây.
   Không cấp phát bộ nhớ trong vòng lặp. */

import { DataUtils } from 'three';
import { clamp } from '../lib/format';
import { ticker } from '../lib/ticker';
import { analysisNow, frame, RAW_LOG, rawLog, SPEC_BANDS } from './analysis';

/* ---------------- cấu hình ---------------- */

export interface MotionConfig {
    /** tốc độ attack 0..1 (cao → phản ứng nhanh hơn) */
    attack: number;
    /** tốc độ release 0..1 (cao → hạ xuống nhanh hơn) */
    release: number;
    /** độ mượt 0..1 (cao → lọc mạnh hơn, các khối lệch pha nhiều hơn) */
    smoothness: number;
    /** biên độ bass lên địa hình ×0..2 */
    bassIntensity: number;
    /** độ nhạy bass ở đầu vào 0..1 */
    bassSensitivity: number;
    /** cường độ beat ×0..2 */
    beatIntensity: number;
    /** tốc độ lan sóng ×0.3..2 */
    waveSpeed: number;
    /** độ đàn hồi của khối 0..1 (0 = không vọt lố) */
    elasticity: number;
    /** phản ứng camera ×0..1.5 */
    cameraResponse: number;
    /** phản ứng ánh sáng ×0..2 */
    glowResponse: number;
}

const cfg: MotionConfig = {
    attack: 0.6,
    release: 0.4,
    smoothness: 0.6,
    bassIntensity: 1,
    bassSensitivity: 0.55,
    beatIntensity: 1,
    waveSpeed: 1,
    elasticity: 0.35,
    cameraResponse: 0.7,
    glowResponse: 1
};

export function configureMotion(next: Partial<MotionConfig>) {
    Object.assign(cfg, next);
}
export const motionConfig: Readonly<MotionConfig> = cfg;

/** hệ số nhân thời gian attack: 0 → ×4,8 (chậm), 0,6 → ×1, 1 → ×0,35 (rất nhanh) */
const attackScale = () => Math.exp((0.6 - cfg.attack) * 2.6);
/** hệ số nhân thời gian release: 0 → ×2,6 (rất chậm), 0,4 → ×1, 1 → ×0,24 */
const releaseScale = () => Math.exp((0.4 - cfg.release) * 2.4);
/** độ cứng lò xo theo độ mượt: mượt hơn → lò xo mềm hơn */
const smoothFreq = () => 1.35 - cfg.smoothness * 0.7;
/** hệ số giảm chấn: 1 = không vọt lố; đàn hồi cao → vọt lố nhẹ rồi lắng lại */
const damping = () => 1 - cfg.elasticity * 0.62;

/* ---------------- dải lò xo ---------------- */

/** n kênh: lọc thông thấp → đường bao attack/release → lò xo giảm chấn bất đối xứng */
class SpringBank {
    readonly x: Float32Array; // đầu ra
    readonly v: Float32Array; // vận tốc
    private lp: Float32Array; // sau lọc thông thấp
    private e: Float32Array; // sau đường bao
    // hệ số tính một lần mỗi khung (bước con cố định trong khung)
    private kLp = 1;
    private kA = 1;
    private kR = 1;
    private w2Up = 0;
    private dUp = 0;
    private w2Down = 0;
    private dDown = 0;

    constructor(
        readonly n: number,
        /** hằng số thời gian attack / release gốc (giây) */
        private tauA: number,
        private tauR: number,
        /** tần số riêng của lò xo (Hz) */
        private freq: number,
        /** lọc thông thấp thêm ở đầu vào (giây) */
        private tauLp: number
    ) {
        this.x = new Float32Array(n);
        this.v = new Float32Array(n);
        this.lp = new Float32Array(n);
        this.e = new Float32Array(n);
    }

    prepare(h: number) {
        const as = attackScale();
        const rs = releaseScale();
        this.kLp = 1 - Math.exp(-h / Math.max(1e-4, this.tauLp * (0.4 + cfg.smoothness * 1.4)));
        this.kA = 1 - Math.exp(-h / (this.tauA * as));
        this.kR = 1 - Math.exp(-h / (this.tauR * rs));
        const f = this.freq * smoothFreq();
        const z = damping();
        // lò xo lên cứng hơn khi attack nhanh, xuống mềm hơn khi release chậm
        const wUp = 2 * Math.PI * f * Math.min(2.2, Math.pow(as, -0.5));
        const wDown = 2 * Math.PI * f * Math.min(2.2, Math.pow(rs, -0.5));
        this.w2Up = wUp * wUp;
        this.dUp = 2 * z * wUp;
        this.w2Down = wDown * wDown;
        this.dDown = 2 * z * wDown;
    }

    /** một bước con; `input` là mảng (n giá trị) hoặc null = im lặng */
    step(input: ArrayLike<number> | null, h: number, scalar = 0) {
        const { x, v, lp, e } = this;
        for (let i = 0; i < this.n; i++) {
            const u = input ? input[i] : scalar;
            lp[i] += (u - lp[i]) * this.kLp;
            e[i] += (lp[i] - e[i]) * (lp[i] > e[i] ? this.kA : this.kR);
            const up = e[i] > x[i];
            const acc = (up ? this.w2Up : this.w2Down) * (e[i] - x[i]) - (up ? this.dUp : this.dDown) * v[i];
            v[i] += acc * h;
            x[i] += v[i] * h;
        }
    }

    /** giá trị đường bao (trước lò xo) — để đo đạc */
    envelope(i = 0) {
        return this.e[i];
    }
}

/** Lò xo đơn: làm mượt một tín hiệu đã có hình dạng (đường bao beat, zoom camera…) */
class Spring {
    x = 0;
    v = 0;
    step(target: number, h: number, freq: number, zeta: number) {
        const w = 2 * Math.PI * freq;
        this.v += (w * w * (target - this.x) - 2 * zeta * w * this.v) * h;
        this.x += this.v * h;
    }
}

/* ---------------- đường bao beat ATTACK → SUSTAIN → RELEASE ---------------- */

export type BeatPhase = 'idle' | 'attack' | 'sustain' | 'release';

class BeatEnvelope {
    phase: BeatPhase = 'idle';
    /** đường bao trước lò xo */
    shape = 0;
    private from = 0;
    private peak = 0;
    private t = 0;
    private holdRef = 0;
    private decayDone = false;
    private age = 0;
    readonly out = new Spring();

    trigger(amp: number, bassNow: number) {
        this.from = this.shape;
        this.peak = Math.max(amp, this.shape);
        this.t = 0;
        this.holdRef = Math.max(0.05, bassNow);
        this.decayDone = false;
        this.age = 0;
        this.phase = 'attack';
    }

    step(h: number, bassNow: number) {
        const as = attackScale();
        const rs = releaseScale();
        this.age += h;
        if (this.phase === 'attack') {
            // lên theo đường cong S: vận tốc bằng 0 ở hai đầu → nhanh nhưng không giật
            const A = clamp(0.045 * as, 0.016, 0.2);
            this.t += h;
            const u = Math.min(1, this.t / A);
            this.shape = this.from + (this.peak - this.from) * u * u * (3 - 2 * u);
            if (u >= 1) this.phase = 'sustain';
        } else if (this.phase !== 'idle') {
            // SUSTAIN: giữ một phần đỉnh chừng nào bass còn duy trì, mờ dần rất chậm như một nốt ngân
            // (không đứng yên thành một đường phẳng); RELEASE: nhả dần theo hàm mũ
            const ratio = clamp(bassNow / this.holdRef);
            const sustain = this.peak * 0.5 * ratio * Math.exp(-this.age / (2.4 * rs));
            let tau: number;
            if (this.shape > sustain) {
                if (!this.decayDone && this.shape > this.peak * 0.52) tau = 0.13 * Math.sqrt(rs);
                else {
                    this.decayDone = true;
                    tau = 0.42 * rs;
                }
            } else tau = 0.12; // bass mạnh lên lại trong lúc giữ: nâng nhẹ, không bật
            this.shape += (sustain - this.shape) * (1 - Math.exp(-h / tau));
            this.phase = this.decayDone && (ratio < 0.6 || this.shape < this.peak * 0.3) ? 'release' : 'sustain';
            if (this.shape < 0.004 && this.out.x < 0.004) {
                this.phase = 'idle';
                this.shape = 0;
            }
        }
        // lò xo đầu ra: làm tròn góc giữa các pha (liên tục cả vị trí lẫn vận tốc)
        this.out.step(this.shape, h, 9 * Math.min(1.8, Math.pow(as, -0.35)), 0.92 - cfg.elasticity * 0.25);
    }
}

/** Đường bao va chạm (bass mạnh) cho camera: lên mềm, nhả nhanh, có "mỏi" khi bass dồn dập */
class ImpactEnvelope {
    value = 0;
    private from = 0;
    private peak = 0;
    private t = 1;
    private fatigue = 0;

    trigger(strength: number) {
        const amp = strength * (1 - this.fatigue);
        this.fatigue = Math.min(0.78, this.fatigue + 0.3 * strength);
        if (amp <= this.value) return;
        this.from = this.value;
        this.peak = amp;
        this.t = 0;
    }

    step(h: number) {
        const A = 0.05;
        if (this.t < A) {
            this.t += h;
            const u = Math.min(1, this.t / A);
            this.value = this.from + (this.peak - this.from) * u * u * (3 - 2 * u);
        } else this.value *= Math.exp(-h / (0.3 * Math.sqrt(releaseScale())));
        // hồi phục dần: sau một quãng nghỉ, cú bass tiếp theo lại rung rõ
        this.fatigue *= Math.exp(-h / 2.2);
    }
}

/* ---------------- trạng thái đầu ra ---------------- */

export const HISTORY = 512;
export const HISTORY_RATE = 120; // mẫu mỗi giây
export const WAVE_SLOTS = 8;

export interface MotionState {
    /** bass đã làm mượt (0..~1) */
    bass: number;
    mid: number;
    treble: number;
    /** năng lượng tổng, biến đổi chậm */
    energy: number;
    /** độ nâng địa hình do bass (đã nhân độ nhạy & cường độ, bão hoà mềm) */
    lift: number;
    /** đường bao beat sau lò xo */
    pulse: number;
    phase: BeatPhase;
    /** ánh sáng: beat + bass, nhân phản ứng ánh sáng */
    glow: number;
    /** lõi năng lượng (0..1.5) */
    core: number;
    /** va chạm bass (camera) */
    impact: number;
    /** zoom camera về tâm (0..1) */
    zoom: number;
    /** độ rung camera hiện tại (đơn vị thế giới) */
    shakeX: number;
    shakeY: number;
    shakeZ: number;
    /** phổ 128 dải đã qua lò xo */
    spectrum: Float32Array;
    /** lịch sử RGBA half-float: r = nâng, g = ánh sáng, b = treble, a = năng lượng */
    history: Uint16Array;
    /** chỉ số mẫu mới nhất và phần lẻ thời gian tới mẫu kế tiếp (0..1) */
    historyHead: number;
    historyFrac: number;
    /** sóng năng lượng: thời điểm sinh và biên độ (theo đồng hồ ticker) */
    waveT: Float32Array;
    waveA: Float32Array;
    waveCount: number;
    lastWaveStrength: number;
    beatCount: number;
    lastBeatStrength: number;
    /** tốc độ lan truyền (đơn vị thế giới / giây) */
    propSpeed: number;
}

export const motion: MotionState = {
    bass: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    lift: 0,
    pulse: 0,
    phase: 'idle',
    glow: 0,
    core: 0,
    impact: 0,
    zoom: 0,
    shakeX: 0,
    shakeY: 0,
    shakeZ: 0,
    spectrum: new Float32Array(SPEC_BANDS),
    history: new Uint16Array(HISTORY * 4),
    historyHead: 0,
    historyFrac: 0,
    waveT: new Float32Array(WAVE_SLOTS).fill(-100),
    waveA: new Float32Array(WAVE_SLOTS),
    waveCount: 0,
    lastWaveStrength: 0,
    beatCount: 0,
    lastBeatStrength: 0,
    propSpeed: 24
};

// kênh: (attack, release, tần số lò xo, lọc thông thấp)
const bassCh = new SpringBank(1, 0.028, 0.34, 4.2, 0.008);
const midCh = new SpringBank(1, 0.06, 0.4, 3.0, 0.02);
const trebleCh = new SpringBank(1, 0.035, 0.26, 4.0, 0.045); // lọc mạnh: hi-hat dồn dập không nhấp nháy
const energyCh = new SpringBank(1, 0.09, 0.65, 1.7, 0.03);
const coreCh = new SpringBank(1, 0.035, 0.42, 3.2, 0.01);
const specCh = new SpringBank(SPEC_BANDS, 0.03, 0.28, 4.0, 0.012);
const beatEnv = new BeatEnvelope();
const impactEnv = new ImpactEnvelope();
const zoomSpring = new Spring();
const camSpeed = new Spring();
const one = new Float32Array(1);
/** mỗi ô của nhật ký mẫu một khung nhìn phổ dựng sẵn (không cấp phát trong vòng lặp) */
const specViews = Array.from({ length: RAW_LOG }, (_, i) => rawLog.spec.subarray(i * SPEC_BANDS, (i + 1) * SPEC_BANDS));
/** mẫu âm thanh đang dùng: số thứ tự trong nhật ký (0 = chưa có) */
let cur = 0;
const slotOf = (c: number) => (c - 1) % RAW_LOG;

let simTime = 0;
let nextSampleAt = 0;
let lastBeatCount = -1;
let lastBassHitCount = -1;
let shakePhase = 0;
// giá trị đầu ra của bước con trước (để nội suy mẫu lịch sử đúng thời điểm)
const prevOut = new Float32Array(4);
const curOut = new Float32Array(4);

function writeHistory(r: number, g: number, b: number, a: number) {
    const head = (motion.historyHead + 1) % HISTORY;
    const o = head * 4;
    const H = motion.history;
    H[o] = DataUtils.toHalfFloat(r);
    H[o + 1] = DataUtils.toHalfFloat(g);
    H[o + 2] = DataUtils.toHalfFloat(b);
    H[o + 3] = DataUtils.toHalfFloat(a);
    motion.historyHead = head;
}

/** bão hoà mềm: tuyến tính khi nhỏ, tiệm cận `max` khi lớn (liên tục cả đạo hàm) */
const soft = (v: number, max: number) => max * Math.tanh(v / max);

/** `s` = ô nhật ký của mẫu âm thanh phủ bước con này, -1 = im lặng */
function substep(h: number, s: number) {
    const gain = 0.5 + cfg.bassSensitivity * 1.3;
    const L = rawLog;
    const on = s >= 0;
    one[0] = on ? L.bass[s] : 0;
    bassCh.step(one, h);
    one[0] = on ? L.mid[s] * 0.65 + L.lowMid[s] * 0.35 : 0;
    midCh.step(one, h);
    one[0] = on ? L.treble[s] : 0;
    trebleCh.step(one, h);
    one[0] = on ? L.level[s] : 0;
    energyCh.step(one, h);
    specCh.step(on ? specViews[s] : null, h);

    const bassEnv = bassCh.envelope();
    beatEnv.step(h, bassEnv);
    impactEnv.step(h);

    const bass = Math.max(0, bassCh.x[0]);
    const pulse = Math.max(0, beatEnv.out.x) * cfg.beatIntensity;
    // lõi năng lượng: bão hoà mềm (vẫn còn khoảng để "thở" theo beat khi nhạc mạnh liên tục)
    one[0] = soft(bass * gain * 0.55 + pulse * 0.5 + Math.max(0, energyCh.x[0]) * 0.3, 1.5);
    coreCh.step(one, h);

    // camera: zoom theo beat (lò xo chậm, không vọt lố); tốc độ theo năng lượng
    zoomSpring.step(Math.min(1.2, pulse * 0.75 + impactEnv.value * 0.35), h, 1.6, 1);
    camSpeed.step(Math.max(0, energyCh.x[0]), h, 0.35, 1);

    // lịch sử chuyển động cho lan truyền trên GPU
    curOut[0] = soft(bass * gain * cfg.bassIntensity, 1.8);
    curOut[1] = (pulse * 0.8 + bass * 0.35) * cfg.glowResponse;
    curOut[2] = Math.max(0, trebleCh.x[0]);
    curOut[3] = Math.max(0, energyCh.x[0]);
    const t0 = simTime;
    simTime += h;
    while (nextSampleAt <= simTime) {
        const k = h > 0 ? clamp((nextSampleAt - t0) / h) : 1;
        writeHistory(
            prevOut[0] + (curOut[0] - prevOut[0]) * k,
            prevOut[1] + (curOut[1] - prevOut[1]) * k,
            prevOut[2] + (curOut[2] - prevOut[2]) * k,
            prevOut[3] + (curOut[3] - prevOut[3]) * k
        );
        nextSampleAt += 1 / HISTORY_RATE;
    }
    prevOut.set(curOut);
}

function spawnWave(time: number, strength: number, loud: number) {
    // chọn ô có sóng yếu nhất hiện tại → sóng cũ không bao giờ bị cắt ngang khi còn rõ
    let slot = 0;
    let weakest = Infinity;
    for (let i = 0; i < WAVE_SLOTS; i++) {
        const age = time - motion.waveT[i];
        const e = age < 0 || age > 7 ? 0 : motion.waveA[i] * Math.exp(-age * 0.7);
        if (e < weakest) {
            weakest = e;
            slot = i;
        }
    }
    motion.waveT[slot] = time;
    // nhạc nhẹ (piano, acoustic) → sóng dịu; nhạc mạnh → sóng đầy đủ
    motion.waveA[slot] = (0.5 + 0.6 * strength) * loud * cfg.bassIntensity * (0.6 + cfg.bassSensitivity * 0.8) * (0.7 + 0.3 * cfg.beatIntensity);
    motion.waveCount++;
    motion.lastWaveStrength = strength;
}

function fireBeat(level: number) {
    const s = frame.beatStrength;
    // nhạc nhẹ → nhịp đập dịu; nhạc mạnh → bùng sáng đầy đủ
    const amp = (0.55 + 0.45 * s) * clamp(0.3 + level * 0.95);
    beatEnv.trigger(amp, bassCh.envelope());
    motion.beatCount++;
    motion.lastBeatStrength = s;
}

function fireBassHit(level: number, time: number) {
    const s = frame.beatStrength;
    // camera chỉ rung khi nhạc thật sự mạnh: gần như không rung với piano / lo-fi nhỏ
    impactEnv.trigger((0.45 + 0.55 * s) * clamp(level * 1.25 - 0.15));
    spawnWave(time, s, clamp(0.15 + level * 0.95));
}

/** Gọi mỗi khung hình sau phân tích (ticker order -90). `time` = đồng hồ ticker (giống uTime của shader),
 *  `nowMs` = đồng hồ của bộ phân tích ở cuối khung hình. */
export function updateMotion(dt: number, time: number, nowMs = analysisNow()) {
    const live = frame.live;
    const L = rawLog;

    if (lastBeatCount < 0) {
        lastBeatCount = frame.beatCount;
        lastBassHitCount = frame.bassHitCount;
    }
    // sự kiện mới từ bộ phát hiện: kích hoạt ở đúng bước con chứa mẫu phát hiện ra nó
    let beatPending = frame.beatCount !== lastBeatCount && live;
    let hitPending = frame.bassHitCount !== lastBassHitCount && live;
    lastBeatCount = frame.beatCount;
    lastBassHitCount = frame.bassHitCount;
    // mẫu quá cũ đã bị nhật ký ghi đè (tab vừa quay lại…): bỏ qua
    if (L.count - cur >= RAW_LOG) cur = L.count - RAW_LOG + 1;

    // tích phân với bước con đều nhau ≤ 1/240 s
    const n = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / n;
    const hMs = h * 1000;
    const startMs = nowMs - dt * 1000;
    bassCh.prepare(h);
    midCh.prepare(h);
    trebleCh.prepare(h);
    energyCh.prepare(h);
    coreCh.prepare(h);
    specCh.prepare(h);
    for (let i = 0; i < n; i++) {
        // mỗi mẫu phủ khoảng thời gian từ mẫu trước tới chính nó: bước con dùng mẫu đầu tiên
        // có thời điểm ≥ cuối bước con (hoặc mẫu mới nhất nếu chưa có mẫu nào muộn hơn)
        const end = startMs + (i + 1) * hMs;
        while (cur < L.count && (cur === 0 || L.t[slotOf(cur)] < end - 0.01)) cur++;
        const s = live && cur > 0 ? slotOf(cur) : -1;
        if (s >= 0 || i === n - 1) {
            const at = s >= 0 ? L.t[s] : Infinity;
            const level = s >= 0 ? L.level[s] : 0;
            const last = i === n - 1;
            if (beatPending && (at >= frame.beatAtMs - 0.01 || last)) {
                beatPending = false;
                fireBeat(level);
            }
            if (hitPending && (at >= frame.bassHitAtMs - 0.01 || last)) {
                hitPending = false;
                fireBassHit(level, time - dt + i * h);
            }
        }
        substep(h, s);
    }

    const gain = 0.5 + cfg.bassSensitivity * 1.3;
    motion.bass = Math.max(0, bassCh.x[0]);
    motion.mid = Math.max(0, midCh.x[0]);
    motion.treble = Math.max(0, trebleCh.x[0]);
    motion.energy = Math.max(0, energyCh.x[0]);
    motion.lift = curOut[0];
    motion.pulse = Math.max(0, beatEnv.out.x) * cfg.beatIntensity;
    motion.phase = beatEnv.phase;
    motion.glow = curOut[1];
    motion.core = Math.max(0, coreCh.x[0]);
    motion.impact = impactEnv.value;
    motion.zoom = Math.max(0, zoomSpring.x) * cfg.cameraResponse;
    const sp = motion.spectrum;
    for (let b = 0; b < SPEC_BANDS; b++) sp[b] = Math.max(0, specCh.x[b]);
    motion.historyFrac = clamp((simTime - (nextSampleAt - 1 / HISTORY_RATE)) * HISTORY_RATE);
    motion.propSpeed = 24 * cfg.waveSpeed;

    // rung camera: vài sóng sin tần số thấp lệch pha (mượt, không phải nhiễu ngẫu nhiên),
    // biên độ theo đường bao va chạm × phản ứng camera
    shakePhase += dt;
    const amp = impactEnv.value * cfg.cameraResponse * (0.16 + Math.min(1, motion.bass * gain) * 0.08);
    const t = shakePhase * Math.PI * 2;
    motion.shakeX = amp * (Math.sin(t * 5.3 + 1.1) * 0.6 + Math.sin(t * 8.9 + 0.3) * 0.4);
    motion.shakeY = amp * (Math.sin(t * 6.7 + 2.4) * 0.55 + Math.sin(t * 9.7 + 4.0) * 0.45) * 0.8;
    motion.shakeZ = amp * (Math.sin(t * 4.9 + 0.7) * 0.6 + Math.sin(t * 7.9 + 5.1) * 0.4);
}

/** tốc độ camera theo năng lượng nhạc, đã làm mượt rất chậm (0..1) */
export function cameraEnergy() {
    return Math.max(0, camSpeed.x);
}

let started = false;
export function startMotion() {
    if (started) return;
    started = true;
    ticker.add(updateMotion, -90);
}
