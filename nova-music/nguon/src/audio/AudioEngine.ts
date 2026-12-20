/* Web Audio graph tồn tại suốt vòng đời ứng dụng.
   Đổi chế độ visualizer hay đổi giao diện không bao giờ chạm vào đường âm thanh.

     deck A <audio> ─► MediaElementSource ─► gain A ─┐
     deck B <audio> ─► MediaElementSource ─► gain B ─┴─► bus ─┬─► khô ─────────────────────────────┬─► post ─┬─► AnalyserNode
                                                              └─► EQ 5 dải ─► preamp ─► limiter ─► ướt ┘         ├─► ghi video (chỉ khi đang quay)
                                                                                                                └─► âm lượng ─► loa
     micro ─► MediaStreamSource ─► AnalyserNode   (chỉ để phân tích: không ra loa, không bao giờ ghi lại)

   - Hai deck để chuyển bài mượt (crossfade): bài cũ nhỏ dần trong khi bài mới to dần (đường cong công suất đều).
   - EQ bật/tắt bằng cách chuyển dần giữa nhánh khô và nhánh ướt (không có tiếng "bụp").
   - Visualizer phân tích SAU EQ: tăng bass thì địa hình cũng nâng cao hơn. */

type Ctx = AudioContext;

export interface EqBand {
    freq: number;
    type: BiquadFilterType;
    q?: number;
    label: string;
    hint: string;
}

export const EQ_BANDS: EqBand[] = [
    { freq: 60, type: 'lowshelf', label: '60 Hz', hint: 'Bass sâu' },
    { freq: 250, type: 'peaking', q: 1.1, label: '250 Hz', hint: 'Bass ấm' },
    { freq: 1000, type: 'peaking', q: 1.1, label: '1 kHz', hint: 'Giọng hát' },
    { freq: 4000, type: 'peaking', q: 1.1, label: '4 kHz', hint: 'Độ rõ' },
    { freq: 12000, type: 'highshelf', label: '12 kHz', hint: 'Độ sáng' }
];
export const EQ_MAX_DB = 12;

interface Deck {
    el: HTMLAudioElement;
    gain: GainNode | null;
    /** object URL của file đang nạp (thu hồi khi deck được dọn) */
    url: string | null;
    /** hẹn giờ dừng deck sau khi nhỏ dần xong */
    timer: number;
}

/** đường cong công suất đều (tổng năng lượng hai bài gần như không đổi trong lúc chuyển) */
function curve(up: boolean, from = up ? 0 : 1, n = 64) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        c[i] = up ? from + (1 - from) * Math.sin((t * Math.PI) / 2) : from * Math.cos((t * Math.PI) / 2);
    }
    return c;
}

function makeAudio() {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.crossOrigin = 'anonymous';
    return el;
}

class AudioEngine {
    ctx: Ctx | null = null;
    analyser: AnalyserNode | null = null;
    private decks: [Deck, Deck];
    private activeIdx = 0;
    private master: GainNode | null = null;
    private post: GainNode | null = null;
    private dry: GainNode | null = null;
    private wet: GainNode | null = null;
    private preamp: GainNode | null = null;
    private filters: BiquadFilterNode[] = [];
    private recordDest: MediaStreamAudioDestinationNode | null = null;
    private micSource: MediaStreamAudioSourceNode | null = null;
    private micStream: MediaStream | null = null;
    private volume = 0.8;
    private muted = false;
    private eqOn = false;
    private eqGains = EQ_BANDS.map(() => 0);

    constructor() {
        this.decks = [makeAudio(), makeAudio()].map((el) => ({ el, gain: null, url: null, timer: 0 })) as [Deck, Deck];
    }

    /** thẻ <audio> của deck đang phát */
    get el(): HTMLAudioElement {
        return this.decks[this.activeIdx].el;
    }

    /** cả hai thẻ <audio> (để gắn sự kiện một lần) */
    get elements(): HTMLAudioElement[] {
        return [this.decks[0].el, this.decks[1].el];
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

            const bus = ctx.createGain();
            const post = ctx.createGain();
            const master = ctx.createGain();
            post.connect(analyser);
            post.connect(master);
            master.connect(ctx.destination);

            // nhánh khô (không EQ) và nhánh ướt (EQ → bù âm lượng → chống vỡ tiếng)
            const dry = ctx.createGain();
            const wet = ctx.createGain();
            bus.connect(dry).connect(post);
            let node: AudioNode = bus;
            this.filters = EQ_BANDS.map((b) => {
                const f = ctx.createBiquadFilter();
                f.type = b.type;
                f.frequency.value = b.freq;
                if (b.q) f.Q.value = b.q;
                f.gain.value = 0;
                node.connect(f);
                node = f;
                return f;
            });
            const preamp = ctx.createGain();
            const limiter = ctx.createDynamicsCompressor();
            limiter.threshold.value = -1.5;
            limiter.knee.value = 1;
            limiter.ratio.value = 20;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.18;
            node.connect(preamp).connect(limiter).connect(wet).connect(post);

            for (const d of this.decks) {
                const g = ctx.createGain();
                ctx.createMediaElementSource(d.el).connect(g);
                g.connect(bus);
                g.gain.value = d === this.decks[this.activeIdx] ? 1 : 0;
                d.gain = g;
                d.el.volume = 1;
                d.el.muted = false;
            }
            this.ctx = ctx;
            this.analyser = analyser;
            this.post = post;
            this.master = master;
            this.dry = dry;
            this.wet = wet;
            this.preamp = preamp;
            this.applyVolume(true);
            this.applyEq(true);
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

    /* ---------------- deck & crossfade ---------------- */

    /** Ghi nhớ object URL của deck đang phát để thu hồi khi deck được dọn */
    setActiveUrl(url: string | null) {
        const d = this.decks[this.activeIdx];
        if (d.url && d.url !== url) URL.revokeObjectURL(d.url);
        d.url = url;
    }

    /** deck đang phát có thật sự đang phát ra tiếng không */
    get activePlaying() {
        const el = this.el;
        return !!el.getAttribute('src') && !el.paused && !el.ended;
    }

    /**
     * Chuyển sang deck còn lại. Deck cũ nhỏ dần trong `fadeOut` giây rồi dừng hẳn;
     * deck mới to dần trong `fadeIn` giây. Không có Web Audio → chuyển ngay.
     */
    switchDeck(fadeOut: number, fadeIn: number): HTMLAudioElement {
        const old = this.decks[this.activeIdx];
        this.activeIdx = 1 - this.activeIdx;
        const next = this.decks[this.activeIdx];
        // deck mới có thể đang nhỏ dần từ lần chuyển trước (bấm chuyển bài liên tục): dừng hẳn trước khi dùng lại
        this.stopDeck(next);
        const ctx = this.ctx;
        if (!ctx || !old.gain || !next.gain) {
            this.stopDeck(old);
            return next.el;
        }
        const now = ctx.currentTime;
        // deck cũ: từ mức hiện tại về 0
        const og = old.gain.gain;
        const from = Math.max(0, Math.min(1, og.value));
        og.cancelScheduledValues(now);
        og.setValueAtTime(from, now);
        if (fadeOut > 0.02 && from > 0.001) og.setValueCurveAtTime(curve(false, from), now + 0.005, fadeOut);
        else og.setValueAtTime(0, now);
        clearTimeout(old.timer);
        old.timer = window.setTimeout(() => this.stopDeck(old), (fadeOut + 0.08) * 1000);
        // deck mới: từ 0 lên 1
        const ng = next.gain.gain;
        ng.cancelScheduledValues(now);
        ng.setValueAtTime(0, now);
        if (fadeIn > 0.02) ng.setValueCurveAtTime(curve(true), now + 0.005, fadeIn);
        else ng.setValueAtTime(1, now + 0.005);
        return next.el;
    }

    /** Dừng deck đang nhỏ dần ngay lập tức (tạm dừng, tua, nạp lại) */
    cutFades() {
        const inactive = this.decks[1 - this.activeIdx];
        if (inactive.el.getAttribute('src')) this.stopDeck(inactive);
        const g = this.decks[this.activeIdx].gain;
        if (g && this.ctx) {
            const now = this.ctx.currentTime;
            g.gain.cancelScheduledValues(now);
            g.gain.setValueAtTime(1, now);
        }
    }

    private stopDeck(d: Deck) {
        clearTimeout(d.timer);
        d.timer = 0;
        const el = d.el;
        el.pause();
        if (el.getAttribute('src')) {
            el.removeAttribute('src');
            el.load();
        }
        if (d.url) URL.revokeObjectURL(d.url);
        d.url = null;
        if (d.gain && this.ctx) {
            const now = this.ctx.currentTime;
            d.gain.gain.cancelScheduledValues(now);
            d.gain.gain.setValueAtTime(d === this.decks[this.activeIdx] ? 1 : 0, now);
        }
    }

    /** Dọn cả hai deck (đổi sang YouTube/Spotify, xoá danh sách…) */
    stopAll() {
        this.stopDeck(this.decks[1 - this.activeIdx]);
        this.stopDeck(this.decks[this.activeIdx]);
    }

    /* ---------------- âm lượng ---------------- */

    setVolume(v: number, muted: boolean) {
        this.volume = v;
        this.muted = muted;
        this.applyVolume();
    }

    private applyVolume(immediate = false) {
        const target = this.muted ? 0 : this.volume * this.volume; // cong bình phương: nghe tự nhiên hơn
        if (this.master && this.ctx) {
            const g = this.master.gain;
            if (immediate) g.value = target;
            else {
                g.cancelScheduledValues(this.ctx.currentTime);
                g.setTargetAtTime(target, this.ctx.currentTime, 0.015);
            }
        } else {
            for (const d of this.decks) {
                d.el.volume = target;
                d.el.muted = this.muted;
            }
        }
    }

    /* ---------------- EQ ---------------- */

    /** bật/tắt EQ và mức tăng/giảm từng dải (dB, ±12) */
    setEq(on: boolean, gains: number[]) {
        this.eqOn = on;
        this.eqGains = EQ_BANDS.map((_, i) => Math.max(-EQ_MAX_DB, Math.min(EQ_MAX_DB, gains[i] ?? 0)));
        this.applyEq();
    }

    private applyEq(immediate = false) {
        const ctx = this.ctx;
        if (!ctx || !this.dry || !this.wet || !this.preamp) return;
        const now = ctx.currentTime;
        const tc = immediate ? 0.001 : 0.03;
        this.filters.forEach((f, i) => f.gain.setTargetAtTime(this.eqGains[i], now, tc));
        // bù âm lượng: tăng dải nào thì hạ tổng một nửa mức tăng lớn nhất; limiter lo phần đỉnh còn lại
        const boost = Math.max(0, ...this.eqGains);
        this.preamp.gain.setTargetAtTime(Math.pow(10, (-boost * 0.5) / 20), now, tc);
        this.dry.gain.setTargetAtTime(this.eqOn ? 0 : 1, now, tc);
        this.wet.gain.setTargetAtTime(this.eqOn ? 1 : 0, now, tc);
    }

    /* ---------------- ghi video ---------------- */

    /** Luồng âm thanh của nhạc đang phát (sau EQ, trước âm lượng) để ghép vào video. Không bao giờ chứa micro. */
    recordStream(): MediaStream | null {
        if (!this.ctx || !this.post) return null;
        if (!this.recordDest) {
            this.recordDest = this.ctx.createMediaStreamDestination();
            this.post.connect(this.recordDest);
        }
        return this.recordDest.stream;
    }

    releaseRecordStream() {
        if (!this.recordDest) return;
        try {
            this.post?.disconnect(this.recordDest);
        } catch {
            /* chưa nối */
        }
        this.recordDest = null;
    }

    /* ---------------- micro ---------------- */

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
            this.post?.disconnect(this.analyser);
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
        if (this.post && this.analyser) {
            try {
                this.post.connect(this.analyser);
            } catch {
                /* bỏ qua */
            }
        }
        this.onMicChange?.(false);
    }

    onMicChange?: (on: boolean) => void;
}

export const audioEngine = new AudioEngine();
