/* Một thẻ <audio> duy nhất + Web Audio graph tồn tại suốt vòng đời ứng dụng.
   Đổi chế độ visualizer hay đổi giao diện không bao giờ chạm vào đường âm thanh.

       <audio> ─► MediaElementSource ─┬─► AnalyserNode   (phân tích, trước âm lượng)
                                      └─► GainNode ─► loa
       micro   ─► MediaStreamSource ───► AnalyserNode   (tuỳ chọn, không ra loa)          */

type Ctx = AudioContext;

class AudioEngine {
    readonly el: HTMLAudioElement;
    ctx: Ctx | null = null;
    analyser: AnalyserNode | null = null;
    private gain: GainNode | null = null;
    private elementSource: MediaElementAudioSourceNode | null = null;
    private micSource: MediaStreamAudioSourceNode | null = null;
    private micStream: MediaStream | null = null;
    private volume = 0.8;
    private muted = false;

    constructor() {
        this.el = document.createElement('audio');
        this.el.preload = 'auto';
        this.el.setAttribute('playsinline', '');
        this.el.crossOrigin = 'anonymous';
    }

    /** Tạo AudioContext (phải gọi trong thao tác của người dùng: nhấn Phát, chọn file…) */
    ensureContext(): Ctx | null {
        if (this.ctx) return this.ctx;
        const AC: typeof AudioContext | undefined =
            window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        try {
            const ctx = new AC({ latencyHint: 'interactive' });
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 2048;
            analyser.smoothingTimeConstant = 0.45;
            analyser.minDecibels = -90;
            analyser.maxDecibels = -16;
            const gain = ctx.createGain();
            gain.connect(ctx.destination);
            const src = ctx.createMediaElementSource(this.el);
            src.connect(analyser);
            src.connect(gain);
            this.ctx = ctx;
            this.analyser = analyser;
            this.gain = gain;
            this.elementSource = src;
            this.el.volume = 1;
            this.applyVolume(true);
            return ctx;
        } catch (err) {
            console.warn('[NOVA] Web Audio không khả dụng, vẫn phát nhạc nhưng không phân tích:', err);
            return null;
        }
    }

    async resume() {
        const ctx = this.ensureContext();
        if (ctx && ctx.state !== 'running') {
            try {
                await ctx.resume();
            } catch {
                /* trình duyệt chưa cho phép: lần nhấn sau sẽ thử lại */
            }
        }
    }

    setVolume(v: number, muted: boolean) {
        this.volume = v;
        this.muted = muted;
        this.applyVolume();
    }

    private applyVolume(immediate = false) {
        const target = this.muted ? 0 : this.volume * this.volume; // cong bình phương: nghe tự nhiên hơn
        if (this.gain && this.ctx) {
            const g = this.gain.gain;
            if (immediate) g.value = target;
            else {
                g.cancelScheduledValues(this.ctx.currentTime);
                g.setTargetAtTime(target, this.ctx.currentTime, 0.015);
            }
        } else {
            this.el.volume = target;
            this.el.muted = this.muted;
        }
    }

    get micActive() {
        return !!this.micStream;
    }

    /** Cho visualizer “nghe” qua micro (dùng khi phát YouTube/Spotify). Âm thanh micro không phát ra loa. */
    async enableMic(): Promise<void> {
        const ctx = this.ensureContext();
        if (!ctx || !this.analyser) throw new Error('Trình duyệt không hỗ trợ Web Audio.');
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Trình duyệt không hỗ trợ micro (cần HTTPS).');
        await this.resume();
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        });
        this.disableMic();
        this.micStream = stream;
        this.micSource = ctx.createMediaStreamSource(stream);
        try {
            this.elementSource?.disconnect(this.analyser);
        } catch {
            /* chưa nối */
        }
        this.micSource.connect(this.analyser);
        stream.getAudioTracks()[0]?.addEventListener('ended', () => this.disableMic());
    }

    disableMic() {
        if (!this.micStream) return;
        this.micStream.getTracks().forEach((t) => t.stop());
        try {
            this.micSource?.disconnect();
        } catch {
            /* bỏ qua */
        }
        this.micSource = null;
        this.micStream = null;
        if (this.elementSource && this.analyser) {
            try {
                this.elementSource.connect(this.analyser);
            } catch {
                /* bỏ qua */
            }
        }
        this.onMicChange?.(false);
    }

    onMicChange?: (on: boolean) => void;
}

export const audioEngine = new AudioEngine();
