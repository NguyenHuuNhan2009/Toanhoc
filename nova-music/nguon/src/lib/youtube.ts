/* Nhận diện link YouTube và nạp YouTube IFrame Player API chính thức.
   Ứng dụng chỉ nhúng trình phát của YouTube, không tải xuống hay trích âm thanh. */

export type YouTubeLink =
    | { ok: true; kind: 'video'; id: string; list?: string; start?: number; url: string }
    | { ok: true; kind: 'playlist'; list: string; url: string }
    | { ok: false; error: string };

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const LIST_ID = /^[A-Za-z0-9_-]{10,64}$/;
const HOSTS = /(^|\.)((youtube\.com)|(youtube-nocookie\.com)|(youtu\.be))$/i;

function parseStart(t: string | null): number | undefined {
    if (!t) return undefined;
    if (/^\d+$/.test(t)) return Number(t);
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (!m) return undefined;
    const v = Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
    return v > 0 ? v : undefined;
}

export function parseYouTubeUrl(input: string): YouTubeLink {
    let raw = input.trim();
    if (!raw) return { ok: false, error: 'Hãy dán link YouTube.' };
    if (VIDEO_ID.test(raw)) raw = 'https://youtu.be/' + raw;
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;

    let u: URL;
    try {
        u = new URL(raw);
    } catch {
        return { ok: false, error: 'Link không đúng định dạng.' };
    }
    if (!HOSTS.test(u.hostname)) {
        return { ok: false, error: 'Đây không phải link YouTube (youtube.com hoặc youtu.be).' };
    }

    const list = u.searchParams.get('list') ?? undefined;
    const start = parseStart(u.searchParams.get('t') ?? u.searchParams.get('start'));
    const parts = u.pathname.split('/').filter(Boolean);
    let id: string | undefined;

    if (/youtu\.be$/i.test(u.hostname)) id = parts[0];
    else if (parts[0] === 'watch') id = u.searchParams.get('v') ?? undefined;
    else if (['shorts', 'embed', 'live', 'v', 'e'].includes(parts[0])) id = parts[1];
    else if (parts[0] === 'playlist') {
        if (list && LIST_ID.test(list)) return { ok: true, kind: 'playlist', list, url: u.toString() };
        return { ok: false, error: 'Link danh sách phát YouTube thiếu mã "list".' };
    } else if (!parts.length && u.searchParams.get('v')) id = u.searchParams.get('v') ?? undefined;

    if (id && VIDEO_ID.test(id)) {
        return {
            ok: true,
            kind: 'video',
            id,
            list: list && LIST_ID.test(list) && !list.startsWith('RD') ? list : undefined,
            start,
            url: u.toString()
        };
    }
    if (id) return { ok: false, error: 'Mã video YouTube không hợp lệ (cần 11 ký tự).' };
    if (list && LIST_ID.test(list)) return { ok: true, kind: 'playlist', list, url: u.toString() };
    return { ok: false, error: 'Không tìm thấy mã video trong link YouTube này.' };
}

export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/* ---------- Kiểu tối thiểu của YouTube IFrame API ---------- */
export interface YTPlayer {
    playVideo(): void;
    pauseVideo(): void;
    stopVideo(): void;
    seekTo(sec: number, allowSeekAhead: boolean): void;
    loadVideoById(opts: { videoId: string; startSeconds?: number }): void;
    cueVideoById(opts: { videoId: string; startSeconds?: number }): void;
    loadPlaylist(opts: { list: string; listType: 'playlist'; index?: number; startSeconds?: number }): void;
    cuePlaylist(opts: { list: string; listType: 'playlist'; index?: number }): void;
    nextVideo(): void;
    previousVideo(): void;
    getPlaylist(): string[] | null;
    getPlaylistIndex(): number;
    setVolume(v: number): void;
    mute(): void;
    unMute(): void;
    getCurrentTime(): number;
    getDuration(): number;
    getPlayerState(): number;
    getVideoData?(): { video_id?: string; title?: string; author?: string };
    getIframe(): HTMLIFrameElement;
    destroy(): void;
}

interface YTNamespace {
    Player: new (
        el: HTMLElement,
        opts: {
            host?: string;
            width?: string | number;
            height?: string | number;
            videoId?: string;
            playerVars?: Record<string, string | number>;
            events?: Record<string, (e: { data: number; target: YTPlayer }) => void>;
        }
    ) => YTPlayer;
    PlayerState: { ENDED: 0; PLAYING: 1; PAUSED: 2; BUFFERING: 3; CUED: 5; UNSTARTED: -1 };
}

declare global {
    interface Window {
        YT?: YTNamespace;
        onYouTubeIframeAPIReady?: () => void;
    }
}

let apiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeApi(timeoutMs = 15000): Promise<YTNamespace> {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise<YTNamespace>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            prev?.();
            clearTimeout(timer);
            if (window.YT?.Player) resolve(window.YT);
            else reject(new Error('YT không sẵn sàng'));
        };
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        s.onerror = () => {
            clearTimeout(timer);
            reject(new Error('network'));
        };
        document.head.appendChild(s);
    }).catch((err) => {
        apiPromise = null;
        document.querySelectorAll('script[src*="youtube.com/iframe_api"]').forEach((n) => n.remove());
        throw err;
    });
    return apiPromise;
}

export const YT_ERRORS: Record<number, string> = {
    2: 'Link YouTube không hợp lệ.',
    5: 'Trình phát YouTube gặp lỗi HTML5.',
    100: 'Video không tồn tại, đã bị xoá hoặc đang để riêng tư.',
    101: 'Chủ video không cho phép phát nhúng trên trang khác.',
    150: 'Chủ video không cho phép phát nhúng trên trang khác.',
    153: 'YouTube từ chối phát nhúng video này.'
};

/** Lấy tên & kênh qua oEmbed công khai của YouTube (nếu trình duyệt cho phép), lỗi thì bỏ qua */
export async function fetchYouTubeInfo(url: string): Promise<{ title?: string; author?: string } | null> {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url), {
            signal: ctrl.signal
        });
        clearTimeout(t);
        if (!res.ok) return null;
        const j = (await res.json()) as { title?: string; author_name?: string };
        return { title: j.title, author: j.author_name };
    } catch {
        return null;
    }
}
