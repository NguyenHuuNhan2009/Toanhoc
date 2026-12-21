// Chia sẻ bằng liên kết: cả dự án được nén (deflate) và đặt sau dấu # của địa chỉ.
// Phần sau dấu # không được trình duyệt gửi lên máy chủ — hình đi thẳng từ người gửi tới người nhận.

import type { GeoDoc } from '../geometry-core/types';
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

/** mã chia sẻ: "z" + deflate-raw base64url, hoặc "j" + JSON base64url khi trình duyệt không nén được */
export async function encodeShare(doc: GeoDoc): Promise<string> {
    const raw = new TextEncoder().encode(compactJSON(doc));
    if (canDeflate()) {
        try {
            return 'z' + toB64url(await pipe(raw, new CompressionStream('deflate-raw' as CompressionFormat)));
        } catch {
            /* rơi xuống dạng không nén */
        }
    }
    return 'j' + toB64url(raw);
}

export async function decodeShare(token: string): Promise<GeoDoc | { error: string }> {
    try {
        const kind = token[0];
        const bytes = fromB64url(token.slice(1));
        let text: string;
        if (kind === 'z') {
            if (!canDeflate()) return { error: 'Trình duyệt này quá cũ để mở liên kết chia sẻ — hãy cập nhật trình duyệt' };
            text = new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw' as CompressionFormat)));
        } else if (kind === 'j') text = new TextDecoder().decode(bytes);
        else return { error: 'Liên kết chia sẻ không đúng định dạng' };
        return parseDoc(text);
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
