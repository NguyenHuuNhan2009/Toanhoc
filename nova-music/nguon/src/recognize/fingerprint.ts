/* Vân tay âm thanh Chromaprint — đúng thuật toán mà AcoustID dùng (bản C gốc biên dịch sang WebAssembly).
   Chạy hoàn toàn trên máy: file nhạc không rời khỏi trình duyệt, chỉ chuỗi vân tay (vài KB) được gửi đi khi tra cứu.
   Mô-đun này chỉ được tải khi người dùng bấm "Dò bài" (≈150 KB). */

import createChromaprint from '@unimusic/chromaprint/dist/chromaprint.js';
import wasmUrl from '@unimusic/chromaprint/dist/chromaprint.wasm?url';

/** Chromaprint làm việc ở 11 025 Hz, một kênh: giải mã thẳng về dạng đó để khỏi lấy mẫu lại lần nữa */
const SR = 11025;
/** giống fpcalc: lấy 120 giây đầu */
const MAX_SECONDS = 120;
const ALGORITHM_DEFAULT = 1;
const CHUNK = 65536;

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
}

/** Giải mã tối đa 120 giây đầu về 11 025 Hz mono.
 *  MP3 dài: thử chỉ đọc phần đầu file (đỡ tốn bộ nhớ trên điện thoại), lỗi thì đọc cả file. */
async function decodeHead(blob: Blob, duration: number | undefined, mp3: boolean): Promise<Float32Array> {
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
    const secs = Math.min(MAX_SECONDS, buf.duration);
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(secs * SR)), SR);
    const src = off.createBufferSource();
    src.buffer = buf;
    src.connect(off.destination); // trộn các kênh về một kênh
    src.start();
    const out = await off.startRendering();
    return out.getChannelData(0);
}

export async function fingerprintBlob(blob: Blob, opts: { duration?: number; mp3?: boolean } = {}): Promise<Fingerprint> {
    const [mod, pcm] = await Promise.all([load(), decodeHead(blob, opts.duration, !!opts.mp3)]);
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
        return { fingerprint, raw, decoded: pcm.length / SR };
    } finally {
        mod._free(buf);
        mod._free(out);
        mod._chromaprint_free(ctx);
    }
}
