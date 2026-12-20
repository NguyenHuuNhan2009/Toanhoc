/* Quay video thế giới 3D kèm tiếng nhạc để chia sẻ (TikTok, Facebook, Zalo…).

   Hình: mỗi khung, ngay sau khi engine vẽ xong (cùng một vòng rAF), khung WebGL được chép sang một
   canvas 2D cỡ cố định, vẽ thêm tên bài / NOVA nếu bật, rồi canvas đó được ghi bằng captureStream().
   Tiếng: nhánh "post" của AudioEngine — nhạc từ file sau EQ, trước âm lượng (vặn nhỏ loa không làm
   nhỏ video). KHÔNG BAO GIỜ có micro: micro chỉ nối vào bộ phân tích.
   YouTube / Spotify phát trong khung nhúng: trình duyệt không cho lấy âm thanh → video chỉ có hình.

   Không có gì được tải lên đâu cả: video nằm trong bộ nhớ trình duyệt cho tới khi bạn tải xuống / chia sẻ. */

import { create } from 'zustand';
import { audioEngine } from '../audio/AudioEngine';
import { ticker } from '../lib/ticker';
import { player } from '../player/controller';
import { usePlayer } from '../store/player';
import type { RecAspect } from '../store/settings';
import { toast } from '../store/toasts';
import { engineRef } from '../visualizer/VisualizerCanvas';
import type { Engine } from '../visualizer/engine/Engine';

export interface RecResult {
    url: string;
    blob: Blob;
    mime: string;
    ext: 'mp4' | 'webm';
    seconds: number;
    width: number;
    height: number;
    /** có tiếng nhạc thật (đã phát nhạc từ file trong lúc quay) */
    audio: boolean;
    name: string;
}

interface RecStore {
    state: 'idle' | 'recording' | 'saving';
    elapsed: number;
    limit: number;
    width: number;
    height: number;
    result: RecResult | null;
}

export const useRecorder = create<RecStore>(() => ({ state: 'idle', elapsed: 0, limit: 0, width: 0, height: 0, result: null }));

export const ASPECTS: Record<RecAspect, { label: string; hint: string }> = {
    screen: { label: 'Màn hình', hint: 'Đúng khung đang xem' },
    '16:9': { label: '16:9', hint: 'YouTube, Facebook, máy tính' },
    '9:16': { label: '9:16', hint: 'TikTok, Reels, Story' },
    '1:1': { label: '1:1', hint: 'Bài đăng Facebook, Zalo' }
};

const MIMES: { mime: string; ext: 'mp4' | 'webm' }[] = [
    { mime: 'video/mp4;codecs=avc1.640028,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1,mp4a', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' }
];

export function recorderSupported(): boolean {
    return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
}

/** định dạng sẽ dùng (MP4 nếu trình duyệt ghi được — hợp TikTok / Zalo hơn WebM) */
export function recordFormat(): { mime: string; ext: 'mp4' | 'webm' } | null {
    if (!recorderSupported()) return null;
    return MIMES.find((m) => MediaRecorder.isTypeSupported(m.mime)) ?? null;
}

function aspectValue(a: RecAspect): number {
    if (a === '16:9') return 16 / 9;
    if (a === '9:16') return 9 / 16;
    if (a === '1:1') return 1;
    return Math.max(0.4, Math.min(2.5, window.innerWidth / Math.max(1, window.innerHeight)));
}

const safeName = (s: string) =>
    s
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80);

function stamp(d = new Date()) {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

/** cắt chữ cho vừa bề ngang, thêm dấu … */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
    if (ctx.measureText(text).width <= max) return text;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (ctx.measureText(text.slice(0, mid) + '…').width <= max) lo = mid;
        else hi = mid - 1;
    }
    return text.slice(0, lo).trimEnd() + '…';
}

class Recorder {
    private rec: MediaRecorder | null = null;
    private canvas: HTMLCanvasElement | null = null;
    private ctx: CanvasRenderingContext2D | null = null;
    private stream: MediaStream | null = null;
    private chunks: Blob[] = [];
    private stopTick: (() => void) | null = null;
    private engine: Engine | null = null;
    private startMs = 0;
    private lastUi = 0;
    private lastRender = -1;
    private overlay = false;
    private heardMusic = false;
    private format: { mime: string; ext: 'mp4' | 'webm' } | null = null;
    private info = { title: '', artist: '', cover: null as HTMLImageElement | null, key: '' };

    async start(opts: { aspect: RecAspect; length: number; overlay: boolean }) {
        if (useRecorder.getState().state !== 'idle') return;
        const engine = engineRef.current;
        if (!engine) {
            toast.error('Không quay được video', 'Trình duyệt này không vẽ được thế giới 3D (WebGL).');
            return;
        }
        const format = recordFormat();
        if (!format) {
            toast.error('Trình duyệt chưa hỗ trợ quay video', 'Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới.');
            return;
        }
        const st = engine.stats;
        const longSide = st.software ? 960 : st.tier === 'high' ? 1920 : st.tier === 'medium' ? 1280 : 960;
        const size = engine.setRecordFormat({ aspect: aspectValue(opts.aspect), longSide })!;
        this.engine = engine;
        this.format = format;
        this.overlay = opts.overlay;

        const canvas = document.createElement('canvas');
        canvas.width = size.width;
        canvas.height = size.height;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) {
            engine.setRecordFormat(null);
            toast.error('Không quay được video', 'Không tạo được khung vẽ.');
            return;
        }
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, size.width, size.height);
        this.canvas = canvas;
        this.ctx = ctx;
        if (opts.overlay) {
            await Promise.all([document.fonts.load('600 40px "Be Vietnam Pro"'), document.fonts.load('700 26px Orbitron')]).catch(() => undefined);
        }

        // tiếng nhạc: chỉ nhạc từ file (sau EQ). Chưa có AudioContext (chưa phát file nào) → video chỉ có hình.
        const video = canvas.captureStream(30);
        const audio = audioEngine.recordStream();
        const tracks = [...video.getVideoTracks(), ...(audio?.getAudioTracks() ?? [])];
        this.stream = new MediaStream(tracks);
        const bits = longSide >= 1920 ? 10_000_000 : longSide >= 1280 ? 6_000_000 : 3_500_000;
        let rec: MediaRecorder;
        try {
            rec = new MediaRecorder(this.stream, { mimeType: format.mime, videoBitsPerSecond: bits, audioBitsPerSecond: 192_000 });
        } catch (err) {
            console.warn('[NOVA] MediaRecorder:', err);
            this.cleanup();
            toast.error('Không quay được video', 'Trình duyệt từ chối định dạng video.');
            return;
        }
        this.chunks = [];
        rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
        rec.onstop = () => this.finish();
        rec.onerror = () => {
            toast.error('Quay video bị gián đoạn');
            this.stop();
        };
        this.rec = rec;
        this.heardMusic = false;
        this.lastRender = -1;
        this.info.key = '';
        rec.start(1000);
        this.startMs = performance.now();
        useRecorder.setState({ state: 'recording', elapsed: 0, limit: opts.length, width: size.width, height: size.height });
        // chép khung ngay sau khi engine vẽ (engine: thứ tự 0) và trước giao diện
        this.stopTick = ticker.add(this.draw, 5);

        // đang dừng ở một bài nhạc từ file → phát luôn cho video có tiếng
        const p = usePlayer.getState();
        const cur = p.tracks.find((t) => t.id === p.currentId);
        if (cur?.kind === 'file' && p.status === 'paused') player.toggle();
    }

    stop() {
        if (useRecorder.getState().state !== 'recording') return;
        useRecorder.setState({ state: 'saving' });
        this.stopTick?.();
        this.stopTick = null;
        this.engine?.setRecordFormat(null);
        if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
        else this.finish();
    }

    /** bỏ kết quả vừa quay (giải phóng bộ nhớ) */
    discard() {
        const r = useRecorder.getState().result;
        if (r) URL.revokeObjectURL(r.url);
        useRecorder.setState({ result: null });
    }

    private finish() {
        const fmt = this.format;
        const seconds = (performance.now() - this.startMs) / 1000;
        const blob = new Blob(this.chunks, { type: fmt?.mime.split(';')[0] ?? 'video/webm' });
        this.chunks = [];
        const { width, height } = useRecorder.getState();
        this.cleanup();
        if (!blob.size || !fmt) {
            useRecorder.setState({ state: 'idle' });
            toast.error('Không có dữ liệu video', 'Hãy thử quay lại lâu hơn một chút.');
            return;
        }
        const title = this.info.title || 'NOVA MUSIC';
        const name = `NOVA - ${safeName(title)} - ${stamp()}.${fmt.ext}`;
        this.discard();
        useRecorder.setState({
            state: 'idle',
            result: { url: URL.createObjectURL(blob), blob, mime: blob.type, ext: fmt.ext, seconds, width, height, audio: this.heardMusic, name }
        });
    }

    private cleanup() {
        this.stream?.getVideoTracks().forEach((t) => t.stop());
        this.stream = null;
        audioEngine.releaseRecordStream();
        this.rec = null;
        this.canvas = null;
        this.ctx = null;
        this.engine = null;
    }

    private draw = () => {
        const ctx = this.ctx;
        const canvas = this.canvas;
        const engine = this.engine;
        if (!ctx || !canvas || !engine) return;
        if (engineRef.current !== engine) {
            // engine được dựng lại (đổi chất lượng / mất ngữ cảnh WebGL) → kết thúc đoạn đã quay
            toast.info('Đã dừng quay', 'Không gian 3D vừa được dựng lại.');
            this.stop();
            return;
        }
        // chỉ chép khung engine vừa vẽ xong trong vòng rAF này (bộ đệm WebGL không được giữ qua khung)
        if (engine.renderCount !== this.lastRender) {
            this.lastRender = engine.renderCount;
            ctx.drawImage(engine.domElement, 0, 0, canvas.width, canvas.height);
            if (this.overlay) this.drawOverlay(ctx, canvas.width, canvas.height);
        }
        const p = usePlayer.getState();
        const cur = p.tracks.find((t) => t.id === p.currentId);
        if (cur?.kind === 'file' && p.status === 'playing') this.heardMusic = true;

        const now = performance.now();
        const elapsed = (now - this.startMs) / 1000;
        const { limit } = useRecorder.getState();
        if (limit > 0 && elapsed >= limit) {
            useRecorder.setState({ elapsed: limit });
            this.stop();
            return;
        }
        if (now - this.lastUi > 200) {
            this.lastUi = now;
            useRecorder.setState({ elapsed });
        }
    };

    private refreshInfo() {
        const p = usePlayer.getState();
        const cur = p.tracks.find((t) => t.id === p.currentId);
        const cover = cur ? p.runtime[cur.id]?.coverUrl : undefined;
        const key = `${cur?.id}|${cur?.title}|${cur?.artist}|${cover}`;
        if (key === this.info.key) return;
        this.info.key = key;
        this.info.title = cur?.title ?? '';
        this.info.artist = cur?.artist ?? '';
        this.info.cover = null;
        // chỉ ảnh bìa nằm sẵn trên máy (blob:/data:): ảnh từ máy chủ khác sẽ "làm bẩn" canvas và hỏng video
        if (cover && /^(blob|data):/.test(cover)) {
            const img = new Image();
            img.onload = () => {
                if (this.info.key === key) this.info.cover = img;
            };
            img.src = cover;
        }
    }

    private drawOverlay(ctx: CanvasRenderingContext2D, W: number, H: number) {
        this.refreshInfo();
        const u = Math.min(W, H) / 1080;
        const m = Math.round(56 * u);

        // dải tối mềm ở đáy để chữ luôn đọc được trên cảnh sáng
        const g = ctx.createLinearGradient(0, H * 0.68, 0, H);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = g;
        ctx.fillRect(0, H * 0.68, W, H * 0.32);

        // NOVA MUSIC ở góc trên
        ctx.save();
        ctx.textBaseline = 'top';
        ctx.font = `700 ${Math.round(26 * u)}px Orbitron, sans-serif`;
        if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(11 * u)}px`;
        ctx.shadowColor = 'rgba(56, 232, 255, 0.85)';
        ctx.shadowBlur = 14 * u;
        ctx.fillStyle = '#ffffff';
        ctx.fillText('NOVA', m, m);
        const nw = ctx.measureText('NOVA').width;
        ctx.shadowBlur = 0;
        ctx.font = `500 ${Math.round(11 * u)}px Orbitron, sans-serif`;
        if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(5 * u)}px`;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillText('MUSIC', m + nw + 6 * u, m + 2 * u);
        ctx.restore();

        if (!this.info.title) return;
        // tên bài + nghệ sĩ (+ ảnh bìa) ở góc dưới
        ctx.save();
        const coverSize = Math.round(104 * u);
        let x = m;
        const bottom = H - m;
        if (this.info.cover) {
            const y = bottom - coverSize;
            const r = 14 * u;
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x, y, coverSize, coverSize, r);
            ctx.clip();
            const img = this.info.cover;
            const s = Math.min(img.naturalWidth, img.naturalHeight);
            ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, x, y, coverSize, coverSize);
            ctx.restore();
            ctx.strokeStyle = 'rgba(56, 232, 255, 0.45)';
            ctx.lineWidth = Math.max(1, 1.5 * u);
            ctx.beginPath();
            ctx.roundRect(x, y, coverSize, coverSize, r);
            ctx.stroke();
            x += coverSize + 24 * u;
        }
        const maxW = W - x - m;
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 10 * u;
        ctx.textBaseline = 'alphabetic';
        const hasArtist = !!this.info.artist;
        ctx.font = `600 ${Math.round(40 * u)}px "Be Vietnam Pro", sans-serif`;
        ctx.fillStyle = '#ffffff';
        const titleY = hasArtist ? bottom - 44 * u : bottom - 30 * u;
        ctx.fillText(fit(ctx, this.info.title, maxW), x, titleY);
        if (hasArtist) {
            ctx.font = `400 ${Math.round(28 * u)}px "Be Vietnam Pro", sans-serif`;
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.fillText(fit(ctx, this.info.artist, maxW), x, bottom - 4 * u);
        }
        ctx.restore();
    }
}

export const recorder = new Recorder();
