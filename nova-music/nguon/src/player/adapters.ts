import { audioEngine } from '../audio/AudioEngine';
import { clamp } from '../lib/format';
import { idb } from '../lib/idb';
import { loadYouTubeApi, YT_ERRORS, type YTPlayer } from '../lib/youtube';
import { loadSpotifyApi, spotifyEmbedHeight, type SpotifyController } from '../lib/spotify';
import { createMount, getEmbedHost } from './embedHost';
import type { SourceKind, Track } from '../types';

export interface AdapterEvents {
    playing(token: number): void;
    paused(token: number): void;
    ended(token: number): void;
    error(token: number, message: string): void;
    blocked(token: number): void;
    duration(token: number, sec: number): void;
    buffering(token: number, on: boolean): void;
    meta(token: number, meta: { title?: string; artist?: string }): void;
    /** bài sắp hết (còn ≤ thời gian crossfade): bộ điều khiển có thể bắt đầu bài kế tiếp */
    nearEnd?(token: number): void;
}

export interface LoadOptions {
    autoplay: boolean;
    startAt?: number;
    token: number;
    /** chuyển bài mượt: thời gian bài cũ nhỏ dần / bài mới to dần (giây). 0 = chuyển ngay */
    fadeOut?: number;
    fadeIn?: number;
}

export interface Adapter {
    readonly kind: SourceKind;
    /** visualizer đọc được âm thanh thật hay không */
    readonly analyzable: boolean;
    readonly volumeControl: boolean;
    load(track: Track, opts: LoadOptions): Promise<void>;
    play(): Promise<void>;
    pause(): void;
    seek(sec: number): void;
    setVolume(v: number, muted: boolean): void;
    position(): number;
    duration(): number;
    unload(): void;
    /** điều hướng trong danh sách phát của chính trình phát nhúng (YouTube playlist) */
    next?(): boolean;
    prev?(): boolean;
}

export class NeedFileError extends Error {
    constructor() {
        super('File chưa có trên máy này');
    }
}

/** File người dùng thêm trong phiên này (tham chiếu tới file trên đĩa, không chép vào RAM) */
export const fileCache = new Map<string, Blob>();

export async function getBlob(id: string): Promise<Blob | null> {
    const mem = fileCache.get(id);
    if (mem) return mem;
    try {
        const rec = await idb.get(id);
        if (rec?.blob) {
            fileCache.set(id, rec.blob);
            return rec.blob;
        }
    } catch {
        /* IndexedDB lỗi */
    }
    return null;
}

/* ===================== File trên máy (MP3 / WAV / OGG…) ===================== */

const MEDIA_ERR: Record<number, string> = {
    1: 'Đã huỷ tải file.',
    2: 'Lỗi đọc file.',
    3: 'File bị hỏng hoặc không giải mã được.',
    4: 'Định dạng file không được hỗ trợ.'
};

export class LocalAdapter implements Adapter {
    readonly kind = 'file' as const;
    readonly analyzable = true;
    readonly volumeControl = true;
    private token = 0;
    private active = false;
    /** thời gian crossfade (giây) để báo "sắp hết bài"; 0 = tắt */
    crossfade = 0;
    private nearEndSent = -1;

    constructor(private ev: AdapterEvents) {
        // hai deck: chỉ sự kiện của deck đang phát mới được tính
        for (const el of audioEngine.elements) {
            const on = (type: string, fn: () => void) => el.addEventListener(type, () => this.active && el === audioEngine.el && fn());
            on('playing', () => {
                ev.buffering(this.token, false);
                ev.playing(this.token);
            });
            on('pause', () => !el.ended && ev.paused(this.token));
            on('ended', () => ev.ended(this.token));
            on('waiting', () => ev.buffering(this.token, true));
            on('canplay', () => ev.buffering(this.token, false));
            on('durationchange', () => Number.isFinite(el.duration) && ev.duration(this.token, el.duration));
            on('timeupdate', () => {
                const d = el.duration;
                // chỉ crossfade khi bài đủ dài; báo một lần cho mỗi lần nạp
                if (this.crossfade > 0 && this.nearEndSent !== this.token && Number.isFinite(d) && d > this.crossfade * 2 + 4 && d - el.currentTime <= this.crossfade) {
                    this.nearEndSent = this.token;
                    ev.nearEnd?.(this.token);
                }
            });
            on('error', () => {
                if (!el.getAttribute('src')) return;
                ev.error(this.token, MEDIA_ERR[el.error?.code ?? 0] ?? 'Không phát được file này.');
            });
        }
    }

    async load(track: Track, { autoplay, startAt, token, fadeOut = 0, fadeIn = 0 }: LoadOptions) {
        this.token = token;
        this.active = true;
        let src: string;
        let objectUrl: string | null = null;
        if (track.demoUrl) {
            src = new URL(track.demoUrl, document.baseURI).href;
        } else {
            const blob = await getBlob(track.id);
            if (this.token !== token) return;
            if (!blob) throw new NeedFileError();
            src = objectUrl = URL.createObjectURL(blob);
        }
        // bài cũ còn đang phát → chuyển sang deck kia: bài cũ nhỏ dần, bài mới to dần
        let el = audioEngine.el;
        if (fadeOut > 0 && audioEngine.ctx && audioEngine.activePlaying) el = audioEngine.switchDeck(fadeOut, fadeIn);
        else audioEngine.cutFades();
        el.src = src;
        audioEngine.setActiveUrl(objectUrl);
        if (startAt && startAt > 0) {
            el.addEventListener(
                'loadedmetadata',
                () => {
                    if (this.token === token && Number.isFinite(el.duration)) el.currentTime = Math.min(startAt, el.duration - 1);
                },
                { once: true }
            );
        }
        if (autoplay) await this.play();
    }

    async play() {
        const el = audioEngine.el;
        if (!el.getAttribute('src')) return;
        const token = this.token;
        await audioEngine.resume();
        try {
            await el.play();
        } catch (err) {
            const name = (err as DOMException)?.name;
            if (name === 'AbortError') return; // bị thay bằng lần tải mới: bình thường khi chuyển bài nhanh
            if (name === 'NotAllowedError') this.ev.blocked(token);
            else if (name === 'NotSupportedError') this.ev.error(token, 'Định dạng file không được hỗ trợ.');
        }
    }

    pause() {
        audioEngine.el.pause();
        audioEngine.cutFades();
    }

    seek(sec: number) {
        const el = audioEngine.el;
        audioEngine.cutFades();
        if (Number.isFinite(el.duration)) el.currentTime = clamp(sec, 0, Math.max(0, el.duration - 0.05));
    }

    setVolume(v: number, muted: boolean) {
        audioEngine.setVolume(v, muted);
    }

    position() {
        return audioEngine.el.currentTime || 0;
    }

    duration() {
        const d = audioEngine.el.duration;
        return Number.isFinite(d) ? d : 0;
    }

    unload() {
        this.active = false;
        audioEngine.stopAll();
    }
}

/* ===================== YouTube (IFrame Player API chính thức) ===================== */

export class YouTubeAdapter implements Adapter {
    readonly kind = 'youtube' as const;
    readonly analyzable = false;
    readonly volumeControl = true;
    private player: YTPlayer | null = null;
    private token = 0;
    private poll = 0;
    private lastTime = 0;
    private lastAt = 0;
    private isPlaying = false;
    private isPlaylist = false;
    private volume = 80;
    private muted = false;

    constructor(private ev: AdapterEvents) {}

    async load(track: Track, { autoplay, startAt, token }: LoadOptions) {
        this.token = token;
        this.isPlaying = false;
        this.lastTime = startAt ?? track.ytStart ?? 0;
        this.lastAt = performance.now();
        let YT;
        try {
            YT = await loadYouTubeApi();
        } catch {
            throw new Error('Không tải được trình phát YouTube. Kiểm tra kết nối mạng hoặc tiện ích chặn quảng cáo.');
        }
        if (this.token !== token) return;
        const host = await getEmbedHost('youtube');
        if (this.token !== token) return;

        this.isPlaylist = !track.ytId && !!track.ytList;
        const start = Math.floor(startAt ?? track.ytStart ?? 0);

        if (!this.player) {
            const mount = createMount(host);
            await new Promise<void>((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('Trình phát YouTube phản hồi quá lâu.')), 20000);
                const vars: Record<string, string | number> = {
                    playsinline: 1,
                    rel: 0,
                    autoplay: autoplay ? 1 : 0,
                    enablejsapi: 1,
                    origin: location.origin,
                    iv_load_policy: 3
                };
                if (start) vars.start = start;
                if (this.isPlaylist) {
                    vars.listType = 'playlist';
                    vars.list = track.ytList!;
                }
                this.player = new YT.Player(mount, {
                    host: 'https://www.youtube-nocookie.com',
                    width: '100%',
                    height: '100%',
                    videoId: this.isPlaylist ? undefined : track.ytId,
                    playerVars: vars,
                    events: {
                        onReady: () => {
                            clearTimeout(timer);
                            resolve();
                        },
                        onStateChange: (e) => this.onState(e.data),
                        onError: (e) => {
                            clearTimeout(timer);
                            this.ev.error(this.token, YT_ERRORS[e.data] ?? `YouTube báo lỗi (mã ${e.data}).`);
                            resolve();
                        }
                    }
                });
            });
            if (this.token !== token) return;
            this.applyVolume();
            if (autoplay) (this.player as YTPlayer | null)?.playVideo();
        } else {
            const p = this.player;
            if (this.isPlaylist) {
                const opts = { list: track.ytList!, listType: 'playlist' as const };
                if (autoplay) p.loadPlaylist(opts);
                else p.cuePlaylist(opts);
            } else if (autoplay) p.loadVideoById({ videoId: track.ytId!, startSeconds: start });
            else p.cueVideoById({ videoId: track.ytId!, startSeconds: start });
            this.applyVolume();
        }
        this.startPoll();
    }

    private onState(state: number) {
        const t = this.token;
        const p = this.player;
        if (!p) return;
        switch (state) {
            case 1: // PLAYING
                this.isPlaying = true;
                this.sync();
                this.ev.buffering(t, false);
                this.ev.playing(t);
                this.emitMeta();
                break;
            case 2: // PAUSED
                this.isPlaying = false;
                this.sync();
                this.ev.paused(t);
                break;
            case 3: // BUFFERING
                this.ev.buffering(t, true);
                break;
            case 0: {
                // ENDED: trong playlist YouTube tự chuyển video kế tiếp, chỉ báo hết khi là video cuối
                this.isPlaying = false;
                const list = p.getPlaylist?.();
                if (this.isPlaylist && list && p.getPlaylistIndex() < list.length - 1) return;
                this.ev.ended(t);
                break;
            }
            case 5: // CUED
                this.sync();
                this.emitMeta();
                this.ev.paused(t);
                break;
        }
    }

    private emitMeta() {
        const d = this.player?.getVideoData?.();
        if (d?.title) this.ev.meta(this.token, { title: d.title, artist: d.author || undefined });
        const dur = this.player?.getDuration?.() ?? 0;
        if (dur > 0) this.ev.duration(this.token, dur);
    }

    private sync() {
        const p = this.player;
        if (!p?.getCurrentTime) return;
        this.lastTime = p.getCurrentTime() || 0;
        this.lastAt = performance.now();
    }

    private startPoll() {
        clearInterval(this.poll);
        this.poll = window.setInterval(() => {
            this.sync();
            const d = this.player?.getDuration?.() ?? 0;
            if (d > 0) this.ev.duration(this.token, d);
        }, 500);
    }

    async play() {
        this.player?.playVideo();
    }
    pause() {
        this.player?.pauseVideo();
    }
    seek(sec: number) {
        this.player?.seekTo(Math.max(0, sec), true);
        this.lastTime = sec;
        this.lastAt = performance.now();
    }
    setVolume(v: number, muted: boolean) {
        this.volume = Math.round(v * 100);
        this.muted = muted;
        this.applyVolume();
    }
    private applyVolume() {
        const p = this.player;
        if (!p?.setVolume) return;
        p.setVolume(this.volume);
        if (this.muted) p.mute();
        else p.unMute();
    }
    position() {
        return this.lastTime + (this.isPlaying ? (performance.now() - this.lastAt) / 1000 : 0);
    }
    duration() {
        return this.player?.getDuration?.() || 0;
    }
    next() {
        if (!this.isPlaylist || !this.player) return false;
        const list = this.player.getPlaylist?.();
        if (!list || this.player.getPlaylistIndex() >= list.length - 1) return false;
        this.player.nextVideo();
        return true;
    }
    prev() {
        if (!this.isPlaylist || !this.player || this.player.getPlaylistIndex() <= 0) return false;
        this.player.previousVideo();
        return true;
    }
    unload() {
        clearInterval(this.poll);
        this.isPlaying = false;
        try {
            this.player?.destroy();
        } catch {
            /* bỏ qua */
        }
        this.player = null;
        getEmbedHost('youtube', 0)
            .then((h) => h.replaceChildren())
            .catch(() => undefined);
    }
}

/* ===================== Spotify (Spotify Embed / iFrame API chính thức) ===================== */

export class SpotifyAdapter implements Adapter {
    readonly kind = 'spotify' as const;
    readonly analyzable = false;
    readonly volumeControl = false;
    private ctrl: SpotifyController | null = null;
    private token = 0;
    private started = false;
    private isPlaying = false;
    private pos = 0;
    private dur = 0;
    private at = 0;
    private autoEnd = false;
    private wasNearEnd = false;

    constructor(private ev: AdapterEvents) {}

    async load(track: Track, { autoplay, token }: LoadOptions) {
        this.token = token;
        this.started = false;
        this.isPlaying = false;
        this.pos = 0;
        this.dur = 0;
        this.wasNearEnd = false;
        this.autoEnd = track.spType === 'track' || track.spType === 'episode';
        const uri = `spotify:${track.spType}:${track.spId}`;
        let api;
        try {
            api = await loadSpotifyApi();
        } catch {
            throw new Error('Không tải được Spotify Embed. Kiểm tra kết nối mạng hoặc tiện ích chặn nội dung.');
        }
        if (this.token !== token) return;
        const host = await getEmbedHost('spotify');
        if (this.token !== token) return;
        host.style.height = spotifyEmbedHeight(track.spType ?? 'track') + 'px';

        if (!this.ctrl) {
            const mount = createMount(host);
            await new Promise<void>((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('Spotify Embed phản hồi quá lâu.')), 20000);
                api.createController(mount, { uri, width: '100%', height: '100%' }, (c) => {
                    this.ctrl = c;
                    c.addListener('ready', () => {
                        clearTimeout(timer);
                        resolve();
                    });
                    c.addListener('playback_update', (e) => this.onUpdate(e.data));
                });
            });
            if (this.token !== token) return;
        } else {
            this.ctrl.loadUri(uri);
        }
        this.ev.paused(token);
        if (autoplay) await this.play();
    }

    private onUpdate(d: { isPaused: boolean; isBuffering: boolean; duration: number; position: number }) {
        const t = this.token;
        this.pos = (d.position || 0) / 1000;
        this.dur = (d.duration || 0) / 1000;
        this.at = performance.now();
        if (this.dur > 0) this.ev.duration(t, this.dur);
        this.ev.buffering(t, d.isBuffering);
        const playingNow = !d.isPaused && !d.isBuffering;
        if (this.dur > 0 && this.pos >= this.dur - 1.2) this.wasNearEnd = true;
        if (playingNow && !this.isPlaying) {
            this.isPlaying = true;
            this.started = true;
            this.ev.playing(t);
        } else if (d.isPaused && this.isPlaying) {
            this.isPlaying = false;
            // hết bài: Spotify dừng ở cuối hoặc quay về 0 ngay sau khi chạm cuối
            if (this.autoEnd && this.wasNearEnd && (this.pos === 0 || this.pos >= this.dur - 1.2)) {
                this.wasNearEnd = false;
                this.ev.ended(t);
            } else this.ev.paused(t);
        }
        if (this.pos < this.dur - 3) this.wasNearEnd = false;
    }

    async play() {
        if (!this.ctrl) return;
        if (this.started) this.ctrl.resume();
        else this.ctrl.play();
    }
    pause() {
        this.ctrl?.pause();
    }
    seek(sec: number) {
        this.ctrl?.seek(Math.max(0, sec));
        this.pos = sec;
        this.at = performance.now();
    }
    setVolume() {
        /* Spotify Embed không cho chỉnh âm lượng qua API */
    }
    position() {
        return this.pos + (this.isPlaying ? (performance.now() - this.at) / 1000 : 0);
    }
    duration() {
        return this.dur;
    }
    unload() {
        this.isPlaying = false;
        try {
            this.ctrl?.destroy();
        } catch {
            /* bỏ qua */
        }
        this.ctrl = null;
        getEmbedHost('spotify', 0)
            .then((h) => h.replaceChildren())
            .catch(() => undefined);
    }
}
