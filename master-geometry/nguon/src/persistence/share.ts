// Chia sẻ bằng liên kết: dự án được nén (deflate) và đặt sau dấu # của địa chỉ.
// Phần sau dấu # không được trình duyệt gửi lên máy chủ — hình đi thẳng từ người gửi tới người nhận.
// Hai dạng: "z" = cả dự án; "b" = hình gốc (hình trong thư viện, mẫu, bài VD–VDC, đề bài) + phần khác — ngắn hơn nhiều lần,
// mã QR thưa, dễ quét.
// Luôn chọn dạng ngắn nhất mà giải mã lại ra đúng dự án.

import type { GeoDoc } from '../geometry-core/types';
import { applyDiff, baseCandidates, baseHash, buildBase, canon, diffDoc, rounded, type BaseRef, type Packed } from './basediff';
import { parseDoc } from './serialize';

export const SHARE_PREFIX = '#/s/';

function toB64url(bytes: Uint8Array): string {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Uint8Array {
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
    const out = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
    const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream as unknown as TransformStream<Uint8Array, Uint8Array>));
    return new Uint8Array(await res.arrayBuffer());
}

const canDeflate = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

/** JSON gọn: số thực giữ 12 chữ số có nghĩa, bỏ tên camera tạm */
export function compactJSON(doc: GeoDoc): string {
    return JSON.stringify(doc, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(12)) : v));
}

async function deflate(text: string): Promise<Uint8Array | null> {
    if (!canDeflate()) return null;
    try {
        return await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw' as CompressionFormat));
    } catch {
        return null;
    }
}

async function inflate(bytes: Uint8Array): Promise<string> {
    return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw' as CompressionFormat)));
}

type ProblemBuilder = (text: string, params: Record<string, number> | null) => GeoDoc;

/** bộ đọc đề chỉ nạp khi liên kết dựa trên một đề bài */
async function problemBuilder(): Promise<ProblemBuilder> {
    const [{ parseProblem }, { buildProblem }] = await Promise.all([import('../natural-language/parser'), import('../natural-language/build')]);
    return (text, params) => {
        const P = parseProblem(text);
        return buildProblem(params ? { ...P, params } : P).doc;
    };
}

/** mã chia sẻ dạng ngắn "b" cho một hình gốc, hoặc null nếu không dựng lại đúng được */
export async function encodeWithBase(doc: GeoDoc, ref: BaseRef): Promise<string | null> {
    const target = rounded(doc);
    const raw = buildBase(ref, ref[0] === 'p' ? await problemBuilder() : undefined);
    if (!raw) return null;
    const base = rounded(raw);
    const packed = diffDoc(base, target, ref);
    const text = JSON.stringify(packed);
    // giải mã thử: phải ra đúng dự án
    if (canon(applyDiff(base, JSON.parse(text))) !== canon(target)) return null;
    const z = await deflate(text);
    return z ? 'b' + toB64url(z) : null;
}

/** mã chia sẻ chứa cả dự án: "z" (nén) hoặc "j" (JSON khi trình duyệt không nén được) */
export async function encodeFull(doc: GeoDoc): Promise<string> {
    const json = compactJSON(doc);
    const z = await deflate(json);
    return z ? 'z' + toB64url(z) : 'j' + toB64url(new TextEncoder().encode(json));
}

/** mã chia sẻ: dạng ngắn nhất trong "b" (hình gốc + phần khác), "z" (cả dự án nén) và "j" (JSON khi không nén được) */
export async function encodeShare(doc: GeoDoc): Promise<string> {
    let best = await encodeFull(doc);
    for (const ref of baseCandidates(doc)) {
        try {
            const t = await encodeWithBase(doc, ref);
            if (t && t.length < best.length) best = t;
        } catch {
            /* hình gốc không dựng được: bỏ qua */
        }
    }
    return best;
}

export async function decodeShare(token: string): Promise<GeoDoc | { error: string }> {
    try {
        const kind = token[0];
        const bytes = fromB64url(token.slice(1));
        let text: string;
        if (kind === 'z' || kind === 'b') {
            if (!canDeflate()) return { error: 'Trình duyệt này quá cũ để mở liên kết chia sẻ — hãy cập nhật trình duyệt' };
            text = await inflate(bytes);
        } else if (kind === 'j') text = new TextDecoder().decode(bytes);
        else return { error: 'Liên kết chia sẻ không đúng định dạng' };
        if (kind !== 'b') return parseDoc(text);
        const d = JSON.parse(text) as Packed;
        if (!d || !Array.isArray(d.b) || typeof d.b[1] !== 'string' || typeof d.h !== 'string') return { error: 'Liên kết chia sẻ không đúng định dạng' };
        const raw = buildBase(d.b, d.b[0] === 'p' ? await problemBuilder() : undefined);
        if (!raw) return { error: 'Liên kết dùng một hình mẫu hoặc bài không có trong phiên bản này của ứng dụng' };
        const base = rounded(raw);
        if (baseHash(base) !== d.h) return { error: 'Liên kết được tạo bằng phiên bản cũ của ứng dụng nên không dựng lại đúng hình — nhờ người gửi tạo liên kết mới' };
        return parseDoc(JSON.stringify(applyDiff(base, d)));
    } catch {
        return { error: 'Liên kết chia sẻ bị hỏng hoặc bị cắt mất một phần' };
    }
}

export function shareUrl(token: string, base = location.href.split('#')[0]): string {
    return `${base}${SHARE_PREFIX}${token}`;
}

/** mã chia sẻ trong địa chỉ hiện tại (nếu có) */
export function shareTokenFromHash(hash = location.hash): string | null {
    return hash.startsWith(SHARE_PREFIX) ? hash.slice(SHARE_PREFIX.length) : null;
}
