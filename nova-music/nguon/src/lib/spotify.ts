/* Nhận diện link Spotify và nạp Spotify iFrame API chính thức (Spotify Embed).
   Không vượt qua xác thực: người chưa đăng nhập Spotify chỉ nghe được đoạn xem trước. */

import type { SpotifyType } from '../types';

export type SpotifyLink = { ok: true; type: SpotifyType; id: string; uri: string; url: string } | { ok: false; error: string };

const TYPES: SpotifyType[] = ['track', 'album', 'playlist', 'episode', 'show', 'artist'];
const ID = /^[A-Za-z0-9]{22}$/;

export const SPOTIFY_TYPE_LABEL: Record<SpotifyType, string> = {
    track: 'Bài hát',
    album: 'Album',
    playlist: 'Playlist',
    episode: 'Tập podcast',
    show: 'Podcast',
    artist: 'Nghệ sĩ'
};

export function parseSpotifyUrl(input: string): SpotifyLink {
    let raw = input.trim();
    if (!raw) return { ok: false, error: 'Hãy dán link Spotify.' };

    // spotify:track:ID
    const uriMatch = raw.match(/^spotify:([a-z]+):([A-Za-z0-9]+)$/i);
    if (uriMatch) {
        const type = uriMatch[1].toLowerCase() as SpotifyType;
        const id = uriMatch[2];
        if (!TYPES.includes(type)) return { ok: false, error: `Spotify "${type}" chưa được hỗ trợ.` };
        if (!ID.test(id)) return { ok: false, error: 'Mã Spotify không hợp lệ (cần 22 ký tự).' };
        return { ok: true, type, id, uri: `spotify:${type}:${id}`, url: `https://open.spotify.com/${type}/${id}` };
    }

    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    let u: URL;
    try {
        u = new URL(raw);
    } catch {
        return { ok: false, error: 'Link không đúng định dạng.' };
    }
    const host = u.hostname.toLowerCase();
    if (host === 'spotify.link' || host.endsWith('.app.link') || host === 'spoti.fi') {
        return {
            ok: false,
            error: 'Link rút gọn chưa hỗ trợ: hãy mở link trong trình duyệt rồi sao chép địa chỉ đầy đủ open.spotify.com/…'
        };
    }
    if (host !== 'open.spotify.com' && host !== 'play.spotify.com') {
        return { ok: false, error: 'Đây không phải link Spotify (open.spotify.com).' };
    }
    const parts = u.pathname.split('/').filter(Boolean).filter((p) => !/^intl-[a-z-]+$/i.test(p) && p !== 'embed');
    const type = parts[0]?.toLowerCase() as SpotifyType | undefined;
    const id = parts[1];
    if (!type || !TYPES.includes(type)) {
        return { ok: false, error: 'Chỉ hỗ trợ link bài hát, album, playlist, podcast hoặc nghệ sĩ Spotify.' };
    }
    if (!id || !ID.test(id)) return { ok: false, error: 'Mã Spotify trong link không hợp lệ.' };
    return { ok: true, type, id, uri: `spotify:${type}:${id}`, url: `https://open.spotify.com/${type}/${id}` };
}

/** Chiều cao khung nhúng chính thức theo loại nội dung */
export const spotifyEmbedHeight = (type: SpotifyType) => (type === 'track' || type === 'episode' ? 152 : 352);

/* ---------- Kiểu tối thiểu của Spotify iFrame API ---------- */
export interface SpotifyPlaybackUpdate {
    isPaused: boolean;
    isBuffering: boolean;
    duration: number; // ms
    position: number; // ms
}

export interface SpotifyController {
    loadUri(uri: string, preferVideo?: boolean, startAt?: number): void;
    play(): void;
    resume(): void;
    pause(): void;
    togglePlay(): void;
    seek(seconds: number): void;
    destroy(): void;
    addListener(event: 'ready', cb: () => void): void;
    addListener(event: 'playback_update', cb: (e: { data: SpotifyPlaybackUpdate }) => void): void;
    addListener(event: string, cb: (e: { data: unknown }) => void): void;
    removeListener?(event: string, cb?: unknown): void;
}

export interface SpotifyIFrameAPI {
    createController(
        el: HTMLElement,
        opts: { uri: string; width?: string | number; height?: string | number; theme?: string },
        cb: (c: SpotifyController) => void
    ): void;
}

declare global {
    interface Window {
        onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
    }
}

let apiPromise: Promise<SpotifyIFrameAPI> | null = null;

export function loadSpotifyApi(timeoutMs = 15000): Promise<SpotifyIFrameAPI> {
    if (apiPromise) return apiPromise;
    apiPromise = new Promise<SpotifyIFrameAPI>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
        window.onSpotifyIframeApiReady = (api) => {
            clearTimeout(timer);
            resolve(api);
        };
        const s = document.createElement('script');
        s.src = 'https://open.spotify.com/embed/iframe-api/v1';
        s.async = true;
        s.onerror = () => {
            clearTimeout(timer);
            reject(new Error('network'));
        };
        document.head.appendChild(s);
    }).catch((err) => {
        apiPromise = null;
        document.querySelectorAll('script[src*="open.spotify.com/embed/iframe-api"]').forEach((n) => n.remove());
        throw err;
    });
    return apiPromise;
}

/** Tên & ảnh bìa qua oEmbed công khai của Spotify; lỗi (mạng, CORS) thì bỏ qua */
export async function fetchSpotifyInfo(url: string): Promise<{ title?: string; thumb?: string } | null> {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 6000);
        const res = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(url), { signal: ctrl.signal });
        clearTimeout(t);
        if (!res.ok) return null;
        const j = (await res.json()) as { title?: string; thumbnail_url?: string };
        return { title: j.title, thumb: j.thumbnail_url };
    } catch {
        return null;
    }
}
