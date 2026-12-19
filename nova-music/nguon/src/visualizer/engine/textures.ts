import * as THREE from 'three';
import { SPEC_BANDS, WAVE_SAMPLES } from '../../audio/analysis';

/** Bảng nhiễu fbm lát liền (tileable), 4 kênh khác nhau — dùng cho địa hình, sóng biển, núi pha lê.
 *  Tính một lần trên CPU, shader chỉ việc lấy mẫu (rẻ hơn nhiều so với nhiễu tính trực tiếp). */
export function createNoiseTexture(size = 256): THREE.DataTexture {
    let seed = 1337;
    const rand = () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const data = new Uint8Array(size * size * 4);
    const acc = new Float32Array(size * size);
    const configs = [
        { base: 4, oct: 5, ridged: false },
        { base: 8, oct: 4, ridged: false },
        { base: 4, oct: 5, ridged: true },
        { base: 2, oct: 4, ridged: false }
    ];
    configs.forEach((cfg, ch) => {
        acc.fill(0);
        let amp = 1;
        let total = 0;
        for (let o = 0; o < cfg.oct; o++) {
            const period = cfg.base << o;
            const lattice = new Float32Array(period * period);
            for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
            const cell = size / period;
            for (let y = 0; y < size; y++) {
                const gy = y / cell;
                const y0 = Math.floor(gy);
                let fy = gy - y0;
                fy = fy * fy * (3 - 2 * fy);
                const r0 = (y0 % period) * period;
                const r1 = ((y0 + 1) % period) * period;
                for (let x = 0; x < size; x++) {
                    const gx = x / cell;
                    const x0 = Math.floor(gx);
                    let fx = gx - x0;
                    fx = fx * fx * (3 - 2 * fx);
                    const c0 = x0 % period;
                    const c1 = (x0 + 1) % period;
                    const a = lattice[r0 + c0] + (lattice[r0 + c1] - lattice[r0 + c0]) * fx;
                    const b = lattice[r1 + c0] + (lattice[r1 + c1] - lattice[r1 + c0]) * fx;
                    let v = a + (b - a) * fy;
                    if (cfg.ridged) v = 1 - Math.abs(v * 2 - 1);
                    acc[y * size + x] += v * amp;
                }
            }
            total += amp;
            amp *= 0.5;
        }
        // kéo giãn về 0..1
        let min = Infinity;
        let max = -Infinity;
        for (let i = 0; i < acc.length; i++) {
            const v = acc[i] / total;
            if (v < min) min = v;
            if (v > max) max = v;
        }
        for (let i = 0; i < acc.length; i++) data[i * 4 + ch] = Math.round(((acc[i] / total - min) / (max - min)) * 255);
    });
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
}

/** Kết cấu 128×2: hàng 0 = phổ, hàng 1 = dạng sóng. Cập nhật mỗi khung hình (256 byte). */
export class AudioTexture {
    readonly texture: THREE.DataTexture;
    private data: Uint8Array;

    constructor() {
        this.data = new Uint8Array(SPEC_BANDS * 2);
        this.texture = new THREE.DataTexture(this.data, SPEC_BANDS, 2, THREE.RedFormat, THREE.UnsignedByteType);
        this.texture.magFilter = THREE.LinearFilter;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.generateMipmaps = false;
        this.texture.needsUpdate = true;
    }

    /** `spectrum`: phổ đã qua lò xo của lớp chuyển động (không phải phổ thô) */
    update(spectrum: Float32Array, waveform: Float32Array) {
        const d = this.data;
        for (let i = 0; i < SPEC_BANDS; i++) d[i] = Math.max(0, Math.min(255, spectrum[i] * 255)) | 0;
        const scale = SPEC_BANDS / WAVE_SAMPLES;
        for (let i = 0; i < SPEC_BANDS; i++) {
            const w = waveform[Math.floor(i / scale)] ?? 0;
            d[SPEC_BANDS + i] = Math.max(0, Math.min(255, (w * 0.5 + 0.5) * 255)) | 0;
        }
        this.texture.needsUpdate = true;
    }

    dispose() {
        this.texture.dispose();
    }
}

/** Lịch sử chuyển động (RGBA half-float, 1 hàng, lặp vòng theo trục u).
 *  Dùng chung bộ nhớ với lớp chuyển động: mỗi khung chỉ cần báo cập nhật (4 KB). */
export class HistoryTexture {
    readonly texture: THREE.DataTexture;

    constructor(data: Uint16Array, width: number) {
        this.texture = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat, THREE.HalfFloatType);
        this.texture.wrapS = THREE.RepeatWrapping;
        this.texture.wrapT = THREE.ClampToEdgeWrapping;
        this.texture.magFilter = THREE.LinearFilter;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.generateMipmaps = false;
        this.texture.needsUpdate = true;
    }

    update() {
        this.texture.needsUpdate = true;
    }

    dispose() {
        this.texture.dispose();
    }
}
