/* Dò bài bằng AudD (kho nhạc thương mại hơn 160 triệu bài, kiểu Shazam) — dùng khi AcoustID không nhận ra.
   Chỉ gửi khi người dùng bấm "Dò bài": mã API của trang và một đoạn 15 giây (không phải cả bài).
   Tài liệu: https://docs.audd.io — POST multipart lên https://api.audd.io/, máy chủ cho phép gọi thẳng từ trình duyệt (CORS). */

import type { Match } from './acoustid';

const API = 'https://api.audd.io/';

/** build-time: mã AudD của chủ trang (VITE_AUDD_TOKEN). Không có mã → bỏ qua bước AudD. */
export const AUDD_TOKEN: string = (import.meta.env.VITE_AUDD_TOKEN as string | undefined)?.trim() ?? '';

export class AudDError extends Error {
    constructor(
        message: string,
        readonly code?: number
    ) {
        super(message);
    }
}

interface RawImage {
    url: string;
    width?: number;
}
interface RawResult {
    artist?: string;
    title?: string;
    album?: string;
    release_date?: string;
    timecode?: string;
    song_link?: string;
    apple_music?: { artwork?: { url?: string } };
    spotify?: { album?: { images?: RawImage[] } };
}
interface RawResponse {
    status: 'success' | 'error';
    result?: RawResult | RawResult[] | null;
    error?: { error_code?: number; error_message?: string };
}

/** ảnh bìa ~300 px: Apple Music (mẫu {w}x{h}) trước, rồi Spotify */
function coverOf(r: RawResult): string | undefined {
    const apple = r.apple_music?.artwork?.url;
    if (apple) return apple.replace('{w}', '300').replace('{h}', '300');
    const imgs = r.spotify?.album?.images;
    if (imgs?.length) return [...imgs].sort((a, b) => Math.abs((a.width ?? 0) - 300) - Math.abs((b.width ?? 0) - 300))[0].url;
    return undefined;
}

export async function recognizeClip(clip: Blob, token: string): Promise<Match | null> {
    const form = new FormData();
    form.append('api_token', token);
    form.append('return', 'apple_music,spotify');
    form.append('market', 'vn');
    form.append('file', clip, 'nova-clip.wav');

    let res: Response;
    try {
        res = await fetch(API, { method: 'POST', body: form });
    } catch {
        throw new AudDError('Không kết nối được AudD — kiểm tra mạng rồi thử lại.');
    }
    let data: RawResponse;
    try {
        data = (await res.json()) as RawResponse;
    } catch {
        throw new AudDError(`AudD trả về lỗi (${res.status}), thử lại sau ít phút.`);
    }
    if (data.status !== 'success') {
        const code = data.error?.error_code;
        // 900: mã sai, hoặc hết hạn dùng thử / hết gói; 901: hết lượt khi không có mã
        if (code === 900 || code === 901) throw new AudDError('Kho AudD của trang đã hết lượt dò hoặc hết hạn — báo chủ trang gia hạn mã AudD.', code);
        if (code === 300 || code === 500) throw new AudDError('AudD không đọc được đoạn nhạc này.', code);
        throw new AudDError(`AudD: ${data.error?.error_message ?? 'lỗi không rõ'}`, code);
    }
    const r = Array.isArray(data.result) ? data.result[0] : data.result;
    if (!r?.title) return null;
    const year = Number.parseInt(r.release_date ?? '', 10);
    return {
        source: 'audd',
        recordingId: `audd:${r.artist ?? ''}:${r.title}`,
        title: r.title,
        artist: r.artist ?? '',
        album: r.album || undefined,
        year: Number.isFinite(year) ? year : undefined,
        cover: coverOf(r),
        link: r.song_link || undefined
    };
}
