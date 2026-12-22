// Mã hóa video ngay trong trình duyệt, không tải lên máy chủ nào.
// Ưu tiên WebCodecs (dựng từng khung hình nhanh hơn thời gian thực): H.264 trong MP4 — mở được trên mọi
// điện thoại, Zalo, Facebook; không có H.264 thì VP9/AV1 trong WebM. Trình duyệt không có WebCodecs thì
// quay màn hình canvas theo thời gian thực bằng MediaRecorder.

import type { VideoComposer } from './compose';

export interface VideoFile {
    blob: Blob;
    ext: 'mp4' | 'webm';
    /** cách mã hóa đã dùng (để báo cho người dùng) */
    how: 'webcodecs' | 'recorder';
}

export interface EncodeOpts {
    fps: number;
    signal: AbortSignal;
    onProgress: (done: number) => void;
}

export function videoSupport(): 'webcodecs' | 'recorder' | null {
    if (typeof window === 'undefined') return null;
    if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') return 'webcodecs';
    if (typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype) return 'recorder';
    return null;
}

const aborted = () => new DOMException('Đã huỷ', 'AbortError');

/** tốc độ bit trần (dùng khi trình duyệt không mã hóa theo chất lượng cố định được) */
function bitrateFor(h: number) {
    return h >= 1080 ? 3_000_000 : 1_600_000;
}

/** chất lượng cố định (như CRF): khung hình đứng yên gần như không tốn dung lượng; chữ vẫn nét */
const QUANTIZER: Record<string, number> = { avc: 25, vp9: 34, av1: 34, vp8: 20 };
const TEST_Q = () => (globalThis as { __mgVideoQ?: number }).__mgVideoQ;

async function withWebCodecs(comp: VideoComposer, o: EncodeOpts): Promise<VideoFile | null> {
    const mb = await import('./mux');
    const w = comp.width,
        h = comp.height;
    const short = Math.min(w, h);
    const bitrate = bitrateFor(short);
    const codec = await mb.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1', 'vp8'], { width: w, height: h, quality: new mb.Quality({ bitrate }) });
    if (!codec) return null;
    const mp4 = codec === 'avc';
    const output = new mb.Output({ format: mp4 ? new mb.Mp4OutputFormat({ fastStart: 'in-memory' }) : new mb.WebMOutputFormat(), target: new mb.BufferTarget() });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext('2d', { alpha: false })!;
    const q = TEST_Q() ?? QUANTIZER[codec];
    const source = new mb.CanvasSource(canvas, { codec, quality: new mb.Quality(q != null ? { quantizer: q, bitrate, bitrateMode: 'variable' } : { bitrate, bitrateMode: 'variable' }), keyFrameInterval: 4 });
    output.addVideoTrack(source, { frameRate: o.fps });
    await output.start();
    const n = Math.ceil(comp.duration * o.fps);
    try {
        for (let i = 0; i < n; i++) {
            if (o.signal.aborted) throw aborted();
            comp.draw(g, i / o.fps);
            await source.add(i / o.fps, 1 / o.fps);
            o.onProgress((i + 1) / n);
        }
        await output.finalize();
    } catch (e) {
        if (output.state !== 'finalized' && output.state !== 'canceled') await output.cancel().catch(() => undefined);
        throw e;
    }
    const buf = output.target.buffer;
    if (!buf) throw new Error('Không ghi được tệp video');
    return { blob: new Blob([buf], { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', how: 'webcodecs' };
}

/** dự phòng: phát lại theo thời gian thực và ghi canvas bằng MediaRecorder */
async function withRecorder(comp: VideoComposer, o: EncodeOpts): Promise<VideoFile> {
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mime = types.find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) throw new Error('Trình duyệt này chưa ghi được video');
    const canvas = document.createElement('canvas');
    canvas.width = comp.width;
    canvas.height = comp.height;
    // một số trình duyệt chỉ ghi canvas đang nằm trong trang
    Object.assign(canvas.style, { position: 'fixed', left: '-100000px', top: '0', width: '1px', height: '1px' });
    document.body.appendChild(canvas);
    const g = canvas.getContext('2d', { alpha: false })!;
    comp.draw(g, 0);
    const stream = canvas.captureStream(o.fps);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrateFor(Math.min(comp.width, comp.height)) });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((res) => (rec.onstop = () => res()));
    try {
        rec.start(1000);
        const t0 = performance.now();
        await new Promise<void>((resolve, reject) => {
            const tick = () => {
                if (o.signal.aborted) return reject(aborted());
                const T = (performance.now() - t0) / 1000;
                comp.draw(g, Math.min(T, comp.duration));
                o.onProgress(Math.min(1, T / comp.duration));
                if (T >= comp.duration) resolve();
                else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        });
    } finally {
        if (rec.state !== 'inactive') rec.stop();
        await stopped;
        stream.getTracks().forEach((t) => t.stop());
        canvas.remove();
    }
    if (o.signal.aborted) throw aborted();
    const mp4 = mime.startsWith('video/mp4');
    return { blob: new Blob(chunks, { type: mp4 ? 'video/mp4' : 'video/webm' }), ext: mp4 ? 'mp4' : 'webm', how: 'recorder' };
}

export async function encodeVideo(comp: VideoComposer, o: EncodeOpts): Promise<VideoFile> {
    if (videoSupport() === 'webcodecs') {
        const r = await withWebCodecs(comp, o);
        if (r) return r;
    }
    if (typeof MediaRecorder !== 'undefined') return withRecorder(comp, o);
    throw new Error('Trình duyệt này chưa hỗ trợ xuất video — hãy dùng Chrome, Edge hoặc Safari bản mới');
}
