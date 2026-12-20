/* Đáp tuyến tần số của bộ EQ, tính đúng theo công thức BiquadFilterNode trong đặc tả Web Audio.
   Tính bằng JS thay vì getFrequencyResponse() để đường cong hiện ngay cả khi chưa phát nhạc
   (AudioContext chỉ được tạo sau lần nhấn đầu tiên) và không trễ theo các đoạn chuyển mức. */

import { EQ_BANDS } from './AudioEngine';

const FS = 48000;

interface Coef {
    b0: number;
    b1: number;
    b2: number;
    a0: number;
    a1: number;
    a2: number;
}

function coefficients(type: BiquadFilterType, f0: number, gainDb: number, q: number): Coef {
    const A = Math.pow(10, gainDb / 40);
    const w0 = (2 * Math.PI * f0) / FS;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    if (type === 'peaking') {
        const alpha = sin / (2 * q);
        return { b0: 1 + alpha * A, b1: -2 * cos, b2: 1 - alpha * A, a0: 1 + alpha / A, a1: -2 * cos, a2: 1 - alpha / A };
    }
    // shelf với độ dốc S = 1 (mặc định của Web Audio)
    const alpha = (sin / 2) * Math.SQRT2;
    const k = 2 * alpha * Math.sqrt(A);
    if (type === 'lowshelf') {
        return {
            b0: A * (A + 1 - (A - 1) * cos + k),
            b1: 2 * A * (A - 1 - (A + 1) * cos),
            b2: A * (A + 1 - (A - 1) * cos - k),
            a0: A + 1 + (A - 1) * cos + k,
            a1: -2 * (A - 1 + (A + 1) * cos),
            a2: A + 1 + (A - 1) * cos - k
        };
    }
    return {
        b0: A * (A + 1 + (A - 1) * cos + k),
        b1: -2 * A * (A - 1 + (A + 1) * cos),
        b2: A * (A + 1 + (A - 1) * cos - k),
        a0: A + 1 - (A - 1) * cos + k,
        a1: 2 * (A - 1 - (A + 1) * cos),
        a2: A + 1 - (A - 1) * cos - k
    };
}

/** |H(e^jw)| tính bằng dB */
function magnitudeDb(c: Coef, f: number): number {
    const w = (2 * Math.PI * f) / FS;
    const c1 = Math.cos(w);
    const s1 = Math.sin(w);
    const c2 = Math.cos(2 * w);
    const s2 = Math.sin(2 * w);
    const nr = c.b0 + c.b1 * c1 + c.b2 * c2;
    const ni = -(c.b1 * s1 + c.b2 * s2);
    const dr = c.a0 + c.a1 * c1 + c.a2 * c2;
    const di = -(c.a1 * s1 + c.a2 * s2);
    return 10 * Math.log10((nr * nr + ni * ni) / Math.max(1e-12, dr * dr + di * di));
}

/** Tần số rải đều theo thang log từ 20 Hz tới 20 kHz */
export function logFrequencies(n: number): number[] {
    return Array.from({ length: n }, (_, i) => 20 * Math.pow(1000, i / (n - 1)));
}

/** Tổng đáp tuyến (dB) của 5 dải EQ tại từng tần số */
export function eqCurve(gains: number[], freqs: number[]): number[] {
    const coefs = EQ_BANDS.map((b, i) => coefficients(b.type, b.freq, gains[i] ?? 0, b.q ?? 1));
    return freqs.map((f) => coefs.reduce((sum, c) => sum + magnitudeDb(c, f), 0));
}
