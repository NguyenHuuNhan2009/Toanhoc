/* Tra cứu vân tay trên AcoustID (cơ sở dữ liệu mở, nối với MusicBrainz).
   Chỉ gửi: khoá ứng dụng, thời lượng bài, chuỗi vân tay. Không gửi file nhạc hay tên file. */

const API = 'https://api.acoustid.org/v2/lookup';
const META = 'recordings releasegroups compress';

export interface Match {
    /** kho nhận ra bài: AcoustID (vân tay) hay AudD (đoạn 15 giây) */
    source: 'acoustid' | 'audd';
    /** độ khớp vân tay 0..1 (chỉ AcoustID có) */
    score?: number;
    recordingId: string;
    title: string;
    artist: string;
    album?: string;
    year?: number;
    releaseGroupId?: string;
    /** ảnh bìa có sẵn (AudD: Apple Music / Spotify) */
    cover?: string;
    /** trang bài hát (AudD: lis.tn) */
    link?: string;
}

export class AcoustIdError extends Error {
    constructor(
        message: string,
        readonly kind: 'key' | 'network' | 'server' | 'limit'
    ) {
        super(message);
    }
}

interface RawArtist {
    name: string;
    joinphrase?: string;
}
interface RawReleaseGroup {
    id: string;
    title?: string;
    type?: string;
    secondarytypes?: string[];
}
interface RawRecording {
    id: string;
    title?: string;
    artists?: RawArtist[];
    releasegroups?: RawReleaseGroup[];
}
interface RawResponse {
    status: 'ok' | 'error';
    error?: { code: number; message: string };
    results?: { id: string; score: number; recordings?: RawRecording[] }[];
}

/** build-time: khoá của chủ trang (VITE_ACOUSTID_KEY) → khách vào trang không cần tự nhập */
export const BUILT_IN_KEY: string = (import.meta.env.VITE_ACOUSTID_KEY as string | undefined)?.trim() ?? '';

function jsonp(url: string): Promise<RawResponse> {
    return new Promise((resolve, reject) => {
        const cb = `__novaAcoustId${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
        const s = document.createElement('script');
        const w = window as unknown as Record<string, unknown>;
        const done = () => {
            clearTimeout(timer);
            delete w[cb];
            s.remove();
        };
        const timer = setTimeout(() => {
            done();
            reject(new AcoustIdError('AcoustID không phản hồi', 'network'));
        }, 20000);
        w[cb] = (data: RawResponse) => {
            done();
            resolve(data);
        };
        s.onerror = () => {
            done();
            reject(new AcoustIdError('Không kết nối được AcoustID', 'network'));
        };
        s.src = `${url}&format=jsonp&jsoncallback=${cb}`;
        document.head.appendChild(s);
    });
}

async function request(params: URLSearchParams): Promise<RawResponse> {
    // POST dạng form (không cần preflight); trình duyệt chặn CORS → JSONP (AcoustID hỗ trợ sẵn)
    try {
        const res = await fetch(API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params.toString() + '&format=json'
        });
        if (res.status === 429 || res.status === 503) throw new AcoustIdError('AcoustID đang quá tải, thử lại sau ít phút', 'limit');
        return (await res.json()) as RawResponse;
    } catch (err) {
        if (err instanceof AcoustIdError) throw err;
        return jsonp(`${API}?${params.toString()}`);
    }
}

function artistName(list?: RawArtist[]) {
    if (!list?.length) return '';
    return list.map((a, i) => a.name + (i < list.length - 1 ? (a.joinphrase ?? ', ') : '')).join('');
}

/** album ưu tiên: Album / Single / EP gốc (không phải tuyển tập, nhạc phim, bản live…) */
function pickGroup(groups?: RawReleaseGroup[]) {
    if (!groups?.length) return undefined;
    const rank = (g: RawReleaseGroup) => {
        let r = g.type === 'Album' ? 0 : g.type === 'Single' || g.type === 'EP' ? 1 : 2;
        if (g.secondarytypes?.length) r += 3;
        return r;
    };
    return [...groups].sort((a, b) => rank(a) - rank(b))[0];
}

export async function lookup(fingerprint: string, duration: number, key: string): Promise<Match[]> {
    const params = new URLSearchParams({ client: key, duration: String(Math.round(duration)), fingerprint, meta: META });
    const data = await request(params);
    if (data.status !== 'ok') {
        const code = data.error?.code;
        if (code === 4) throw new AcoustIdError('Khoá AcoustID không hợp lệ', 'key');
        if (code === 14) throw new AcoustIdError('Gửi quá nhiều yêu cầu, thử lại sau ít giây', 'limit');
        throw new AcoustIdError(data.error?.message ? `AcoustID: ${data.error.message}` : 'AcoustID trả về lỗi', 'server');
    }
    const out: Match[] = [];
    const seen = new Set<string>();
    for (const r of data.results ?? []) {
        for (const rec of r.recordings ?? []) {
            if (!rec.title) continue;
            const artist = artistName(rec.artists);
            const k = (rec.title + '|' + artist).toLowerCase();
            if (seen.has(k)) continue;
            seen.add(k);
            const g = pickGroup(rec.releasegroups);
            out.push({ source: 'acoustid', score: r.score, recordingId: rec.id, title: rec.title, artist, album: g?.title, releaseGroupId: g?.id });
        }
    }
    // khớp cao trước; cùng độ khớp thì bản có album trước
    out.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || Number(!!b.album) - Number(!!a.album));
    return out.slice(0, 6);
}

export const coverFor = (releaseGroupId?: string) => (releaseGroupId ? `https://coverartarchive.org/release-group/${releaseGroupId}/front-250` : undefined);
