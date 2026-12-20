/* Vân tay âm thanh Chromaprint — đúng thuật toán mà AcoustID dùng (bản C gốc biên dịch sang WebAssembly).
   Chạy hoàn toàn trên máy: file nhạc không rời khỏi trình duyệt. Gửi đi khi tra cứu: chuỗi vân tay (vài KB) cho AcoustID,
   và — chỉ khi AcoustID không nhận ra — một đoạn 15 giây (WAV 16 kHz một kênh, ~480 KB) cho AudD.
   Mô-đun này chỉ được tải khi người dùng bấm "Dò bài" (≈150 KB). */

import createChromaprint from '@unimusic/chromaprint/dist/chromaprint.js';
import wasmUrl from '@unimusic/chromaprint/dist/chromaprint.wasm?url';

/** Chromaprint làm việc ở 11 025 Hz, một kênh: giải mã thẳng về dạng đó để khỏi lấy mẫu lại lần nữa */
const SR = 11025;
/** giống fpcalc: lấy 120 giây đầu */
const MAX_SECONDS = 120;
const ALGORITHM_DEFAULT = 1;
const CHUNK = 65536;
/** đoạn gửi AudD: đủ dài để nhận ra (kiểu Shazam), đủ ngắn để tải lên nhanh trên điện thoại */
const CLIP_SECONDS = 15;
const CLIP_RATE = 16000;
/** lấy đoạn ở khoảng 30% bài: thường đã qua phần dạo đầu, vào lời / điệp khúc */
const CLIP_AT = 0.3;

interface ChromaprintModule {
    HEAP16: Int16Array;
    HEAP32: Int32Array;
    _malloc(n: number): number;
    _free(p: number): void;
    _chromaprint_new(algorithm: number): number;
    _chromaprint_free(ctx: number): void;
    _chromaprint_start(ctx: number, rate: number, channels: number): number;
    _chromaprint_feed(ctx: number, data: number, size: number): number;
    _chromaprint_finish(ctx: number): number;
    _chromaprint_get_fingerprint(ctx: number, out: number): number;
    _chromaprint_get_raw_fingerprint(ctx: number, out: number, size: number): number;
    UTF8ToString(ptr: number): string;
}

let modP: Promise<ChromaprintModule> | null = null;
function load(): Promise<ChromaprintModule> {
    modP ??= (createChromaprint as unknown as (o: object) => Promise<ChromaprintModule>)({
        locateFile: (p: string) => (p.endsWith('.wasm') ? wasmUrl : p)
    }).catch((err) => {
        modP = null;
        throw err;
    });
    return modP;
}

export interface Fingerprint {
    /** vân tay nén (base64) để gửi AcoustID */
    fingerprint: string;
    /** vân tay thô (mỗi phần tử 32 bit ≈ 0,124 s) — dùng để kiểm tra */
    raw: Int32Array;
    /** thời lượng phần âm thanh đã đọc (giây) */
    decoded: number;
    /** đoạn 15 giây (WAV) để dò bằng AudD khi AcoustID không nhận ra */
    clip: Blob;
    /** đoạn đó bắt đầu ở giây thứ mấy của bài */
    clipStart: number;
}

/** Giải mã phần đầu bài (tối đa ~2 phút).
 *  MP3 dài: thử chỉ đọc phần đầu file (đỡ tốn bộ nhớ trên điện thoại), lỗi thì đọc cả file. */
async function decodeHead(blob: Blob, duration: number | undefined, mp3: boolean): Promise<AudioBuffer> {
    const decodeAll = async (b: Blob) => {
        const ctx = new OfflineAudioContext(1, 1, 44100);
        return ctx.decodeAudioData(await b.arrayBuffer());
    };
    let buf: AudioBuffer | null = null;
    if (mp3 && duration && duration > MAX_SECONDS + 15) {
        const bytes = Math.ceil((blob.size * (MAX_SECONDS + 8)) / duration) + 256 * 1024;
        if (bytes < blob.size) {
            try {
                const head = await decodeAll(blob.slice(0, bytes));
                if (head.duration >= Math.min(MAX_SECONDS, duration) - 6) buf = head;
            } catch {
                /* đọc cả file bên dưới */
            }
        }
    }
    buf ??= await decodeAll(blob);
    return buf;
}

/** lấy [start, start + secs] của buf, trộn về một kênh ở tần số rate */
async function render(buf: AudioBuffer, start: number, secs: number, rate: number): Promise<Float32Array> {
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(secs * rate)), rate);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.connect(off.destination); // trộn các kênh về một kênh
    src.start(0, start, secs);
    const out = await off.startRendering();
    return out.getChannelData(0);
}

/** WAV PCM 16 bit một kênh */
function wav(pcm: Float32Array, rate: number): Blob {
    const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
    const str = (o: number, t: string) => [...t].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF');
    out.setUint32(4, 36 + pcm.length * 2, true);
    str(8, 'WAVE');
    str(12, 'fmt ');
    out.setUint32(16, 16, true);
    out.setUint16(20, 1, true); // PCM
    out.setUint16(22, 1, true); // một kênh
    out.setUint32(24, rate, true);
    out.setUint32(28, rate * 2, true);
    out.setUint16(32, 2, true);
    out.setUint16(34, 16, true);
    str(36, 'data');
    out.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) {
        const v = pcm[i];
        out.setInt16(44 + i * 2, v >= 1 ? 32767 : v <= -1 ? -32768 : (v * 32767) | 0, true);
    }
    return new Blob([out.buffer], { type: 'audio/wav' });
}

export async function fingerprintBlob(blob: Blob, opts: { duration?: number; mp3?: boolean } = {}): Promise<Fingerprint> {
    const [mod, audio] = await Promise.all([load(), decodeHead(blob, opts.duration, !!opts.mp3)]);
    const clipLen = Math.min(CLIP_SECONDS, audio.duration);
    const clipStart = Math.max(0, Math.min((opts.duration ?? audio.duration) * CLIP_AT, audio.duration - clipLen));
    const [pcm, clipPcm] = await Promise.all([render(audio, 0, Math.min(MAX_SECONDS, audio.duration), SR), render(audio, clipStart, clipLen, CLIP_RATE)]);
    const clip = wav(clipPcm, CLIP_RATE);
    if (pcm.length < SR * 3) throw new Error('Đoạn nhạc quá ngắn để dò (cần ít nhất vài giây)');
    const ctx = mod._chromaprint_new(ALGORITHM_DEFAULT);
    if (!ctx) throw new Error('Không khởi tạo được Chromaprint');
    const buf = mod._malloc(CHUNK * 2);
    const out = mod._malloc(8);
    try {
        if (!mod._chromaprint_start(ctx, SR, 1)) throw new Error('Chromaprint không bắt đầu được');
        for (let i = 0; i < pcm.length; i += CHUNK) {
            const n = Math.min(CHUNK, pcm.length - i);
            const heap = mod.HEAP16; // lấy lại mỗi vòng: bộ nhớ WASM có thể được nới ra
            const base = buf >> 1;
            for (let k = 0; k < n; k++) {
                const v = pcm[i + k];
                heap[base + k] = v >= 1 ? 32767 : v <= -1 ? -32768 : (v * 32767) | 0;
            }
            if (!mod._chromaprint_feed(ctx, buf, n)) throw new Error('Chromaprint lỗi khi đọc âm thanh');
        }
        if (!mod._chromaprint_finish(ctx)) throw new Error('Chromaprint không hoàn tất được');

        if (!mod._chromaprint_get_fingerprint(ctx, out)) throw new Error('Không tạo được vân tay');
        const strPtr = mod.HEAP32[out >> 2];
        const fingerprint = mod.UTF8ToString(strPtr);
        mod._free(strPtr);

        let raw = new Int32Array(0);
        if (mod._chromaprint_get_raw_fingerprint(ctx, out, out + 4)) {
            const p = mod.HEAP32[out >> 2];
            const size = mod.HEAP32[(out + 4) >> 2];
            raw = mod.HEAP32.slice(p >> 2, (p >> 2) + size);
            mod._free(p);
        }
        if (!fingerprint) throw new Error('Vân tay rỗng');
        return { fingerprint, raw, decoded: pcm.length / SR, clip, clipStart };
    } finally {
        mod._free(buf);
        mod._free(out);
        mod._chromaprint_free(ctx);
    }
}
