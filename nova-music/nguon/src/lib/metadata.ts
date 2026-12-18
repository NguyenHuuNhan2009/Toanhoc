/* Đọc thông tin bài hát ngay trên máy: ID3v2 (2.2/2.3/2.4) + ID3v1 cho MP3,
   Vorbis comment cho OGG/Opus/FLAC (kèm ảnh bìa FLAC), RIFF INFO cho WAV.
   Không cần thư viện ngoài, không gửi file đi đâu. */

export interface TagInfo {
    title?: string;
    artist?: string;
    album?: string;
    picture?: { mime: string; data: Uint8Array };
}

const MAX_TAG_BYTES = 24 * 1024 * 1024;

const latin1 = new TextDecoder('iso-8859-1');
const utf8 = new TextDecoder('utf-8');
const utf16le = new TextDecoder('utf-16le');
const utf16be = new TextDecoder('utf-16be');

const clean = (s: string | undefined) =>
    s
        ?.replace(/\u0000+/g, ' / ')
        .replace(/^[\s/]+|[\s/]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim() || undefined;

async function readSlice(file: Blob, start: number, end: number): Promise<Uint8Array> {
    const buf = await file.slice(start, end).arrayBuffer();
    return new Uint8Array(buf);
}

const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
const syncsafe = (b: Uint8Array, o: number) =>
    ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
const be32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const be24 = (b: Uint8Array, o: number) => (b[o] << 16) | (b[o + 1] << 8) | b[o + 2];
const le32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

function removeUnsync(b: Uint8Array): Uint8Array {
    const out = new Uint8Array(b.length);
    let j = 0;
    for (let i = 0; i < b.length; i++) {
        out[j++] = b[i];
        if (b[i] === 0xff && b[i + 1] === 0x00) i++;
    }
    return out.subarray(0, j);
}

function decodeText(enc: number, b: Uint8Array): string {
    if (!b.length) return '';
    switch (enc) {
        case 1: {
            // UTF-16 có BOM
            if (b[0] === 0xfe && b[1] === 0xff) return utf16be.decode(b.subarray(2));
            if (b[0] === 0xff && b[1] === 0xfe) return utf16le.decode(b.subarray(2));
            return utf16le.decode(b);
        }
        case 2:
            return utf16be.decode(b);
        case 3:
            return utf8.decode(b);
        default: {
            // Nhiều file Việt cũ ghi UTF-8 nhưng khai báo Latin-1: thử UTF-8 trước nếu hợp lệ
            try {
                return new TextDecoder('utf-8', { fatal: true }).decode(b);
            } catch {
                return latin1.decode(b);
            }
        }
    }
}

/** Vị trí kết thúc chuỗi (null terminator) theo kiểu mã hoá */
function findTerminator(b: Uint8Array, from: number, enc: number): number {
    if (enc === 1 || enc === 2) {
        for (let i = from; i + 1 < b.length; i += 2) if (b[i] === 0 && b[i + 1] === 0) return i;
        return b.length;
    }
    const i = b.indexOf(0, from);
    return i < 0 ? b.length : i;
}

function sniffImage(data: Uint8Array, hint: string): string {
    if (data[0] === 0xff && data[1] === 0xd8) return 'image/jpeg';
    if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) return 'image/png';
    if (ascii(data, 0, 4) === 'RIFF' && ascii(data, 8, 4) === 'WEBP') return 'image/webp';
    if (ascii(data, 0, 3) === 'GIF') return 'image/gif';
    const h = hint.toLowerCase();
    if (h.includes('png')) return 'image/png';
    return 'image/jpeg';
}

async function parseID3v2(file: Blob, info: TagInfo): Promise<boolean> {
    const head = await readSlice(file, 0, 10);
    if (head.length < 10 || ascii(head, 0, 3) !== 'ID3') return false;
    const major = head[3];
    const flags = head[5];
    const size = syncsafe(head, 6);
    if (major < 2 || major > 4 || size <= 0) return false;

    let tag = await readSlice(file, 10, 10 + Math.min(size, MAX_TAG_BYTES));
    if (flags & 0x80 && major < 4) tag = removeUnsync(tag);

    let pos = 0;
    if (flags & 0x40 && major >= 3) {
        // bỏ qua extended header
        pos = major === 4 ? syncsafe(tag, 0) : be32(tag, 0) + 4;
    }

    const idLen = major === 2 ? 3 : 4;
    const headLen = major === 2 ? 6 : 10;
    let bestPic: { type: number; mime: string; data: Uint8Array } | null = null;

    while (pos + headLen <= tag.length) {
        const id = ascii(tag, pos, idLen);
        if (!/^[A-Z0-9]{3,4}$/.test(id)) break; // padding
        let fsize = major === 2 ? be24(tag, pos + 3) : major === 4 ? syncsafe(tag, pos + 4) : be32(tag, pos + 4);
        const fflags = major >= 3 ? (tag[pos + 8] << 8) | tag[pos + 9] : 0;
        const start = pos + headLen;
        pos = start + fsize;
        if (fsize <= 0 || start + fsize > tag.length) {
            if (fsize <= 0) continue;
            fsize = tag.length - start;
        }
        let body = tag.subarray(start, start + fsize);

        if (major === 4) {
            if (fflags & 0x000c) continue; // nén / mã hoá: bỏ qua
            if (fflags & 0x0001) body = body.subarray(4); // data length indicator
            if (fflags & 0x0002) body = removeUnsync(body);
        } else if (major === 3 && fflags & 0x00c0) {
            continue; // nén / mã hoá
        }

        const textKey: Record<string, keyof TagInfo> = {
            TIT2: 'title',
            TT2: 'title',
            TPE1: 'artist',
            TP1: 'artist',
            TALB: 'album',
            TAL: 'album'
        };
        if (textKey[id]) {
            const key = textKey[id];
            const value = clean(decodeText(body[0], body.subarray(1)));
            if (value && !info[key]) (info as Record<string, unknown>)[key] = value;
            continue;
        }
        if ((id === 'TPE2' || id === 'TP2') && !info.artist) {
            info.artist = clean(decodeText(body[0], body.subarray(1)));
            continue;
        }
        if (id === 'APIC' || id === 'PIC') {
            const enc = body[0];
            let p = 1;
            let mime: string;
            if (id === 'PIC') {
                mime = 'image/' + ascii(body, 1, 3).toLowerCase().replace('jpg', 'jpeg');
                p = 4;
            } else {
                const end = body.indexOf(0, 1);
                if (end < 0) continue;
                mime = latin1.decode(body.subarray(1, end));
                p = end + 1;
            }
            const type = body[p];
            p += 1;
            const descEnd = findTerminator(body, p, enc);
            p = descEnd + (enc === 1 || enc === 2 ? 2 : 1);
            const data = body.subarray(p);
            if (data.length < 64) continue;
            // ưu tiên ảnh bìa trước (type 3), sau đó ảnh đầu tiên
            if (!bestPic || (type === 3 && bestPic.type !== 3)) {
                bestPic = { type, mime: sniffImage(data, mime), data };
            }
        }
    }
    if (bestPic) info.picture = { mime: bestPic.mime, data: bestPic.data.slice() };
    return true;
}

async function parseID3v1(file: Blob, info: TagInfo) {
    if (file.size < 128) return;
    const b = await readSlice(file, file.size - 128, file.size);
    if (ascii(b, 0, 3) !== 'TAG') return;
    const field = (o: number, n: number) => {
        const raw = b.subarray(o, o + n);
        const end = raw.indexOf(0);
        return clean(decodeText(0, end < 0 ? raw : raw.subarray(0, end)));
    };
    info.title ||= field(3, 30);
    info.artist ||= field(33, 30);
    info.album ||= field(63, 30);
}

function applyVorbisComments(b: Uint8Array, o: number, info: TagInfo, end = b.length) {
    if (o + 8 > end) return;
    const vendorLen = le32(b, o);
    o += 4 + vendorLen;
    if (o + 4 > end) return;
    const count = le32(b, o);
    o += 4;
    for (let i = 0; i < count && o + 4 <= end; i++) {
        const len = le32(b, o);
        o += 4;
        if (o + len > end) break;
        const s = utf8.decode(b.subarray(o, o + len));
        o += len;
        const eq = s.indexOf('=');
        if (eq < 0) continue;
        const k = s.slice(0, eq).toUpperCase();
        const v = clean(s.slice(eq + 1));
        if (!v) continue;
        if (k === 'TITLE') info.title ||= v;
        else if (k === 'ARTIST') info.artist ||= v;
        else if (k === 'ALBUMARTIST') info.artist ||= v;
        else if (k === 'ALBUM') info.album ||= v;
    }
}

async function parseFlac(file: Blob, info: TagInfo): Promise<boolean> {
    const b = await readSlice(file, 0, Math.min(file.size, 4 * 1024 * 1024));
    if (ascii(b, 0, 4) !== 'fLaC') return false;
    let o = 4;
    for (let guard = 0; guard < 64 && o + 4 <= b.length; guard++) {
        const last = b[o] & 0x80;
        const type = b[o] & 0x7f;
        const len = be24(b, o + 1);
        const start = o + 4;
        if (start + len > b.length) break;
        if (type === 4) applyVorbisComments(b, start, info, start + len);
        if (type === 6 && !info.picture) {
            let p = start + 4; // picture type
            const mimeLen = be32(b, p);
            p += 4;
            const mime = latin1.decode(b.subarray(p, p + mimeLen));
            p += mimeLen;
            const descLen = be32(b, p);
            p += 4 + descLen + 16;
            const dataLen = be32(b, p);
            p += 4;
            const data = b.subarray(p, p + dataLen);
            if (data.length > 64) info.picture = { mime: sniffImage(data, mime), data: data.slice() };
        }
        o = start + len;
        if (last) break;
    }
    return true;
}

async function parseOgg(file: Blob, info: TagInfo): Promise<boolean> {
    const b = await readSlice(file, 0, Math.min(file.size, 256 * 1024));
    if (ascii(b, 0, 4) !== 'OggS') return false;
    // Tìm gói comment: "\x03vorbis" hoặc "OpusTags"
    const find = (sig: number[]) => {
        outer: for (let i = 0; i < b.length - sig.length; i++) {
            for (let j = 0; j < sig.length; j++) if (b[i + j] !== sig[j]) continue outer;
            return i;
        }
        return -1;
    };
    const vorbis = find([3, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73]);
    if (vorbis >= 0) applyVorbisComments(b, vorbis + 7, info);
    else {
        const opus = find([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73]);
        if (opus >= 0) applyVorbisComments(b, opus + 8, info);
    }
    return true;
}

async function parseWav(file: Blob, info: TagInfo): Promise<boolean> {
    const head = await readSlice(file, 0, 12);
    if (ascii(head, 0, 4) !== 'RIFF' || ascii(head, 8, 4) !== 'WAVE') return false;
    let o = 12;
    for (let guard = 0; guard < 64 && o + 8 <= file.size; guard++) {
        const ch = await readSlice(file, o, o + 8);
        const id = ascii(ch, 0, 4);
        const len = le32(ch, 4);
        if (id === 'LIST') {
            const body = await readSlice(file, o + 8, o + 8 + Math.min(len, 64 * 1024));
            if (ascii(body, 0, 4) === 'INFO') {
                let p = 4;
                while (p + 8 <= body.length) {
                    const sid = ascii(body, p, 4);
                    const slen = le32(body, p + 4);
                    const val = clean(decodeText(0, body.subarray(p + 8, p + 8 + slen).filter((x) => x !== 0)));
                    if (sid === 'INAM') info.title ||= val;
                    if (sid === 'IART') info.artist ||= val;
                    if (sid === 'IPRD') info.album ||= val;
                    p += 8 + slen + (slen & 1);
                }
            }
        } else if (id === 'id3 ' || id === 'ID3 ') {
            const body = await readSlice(file, o + 8, o + 8 + Math.min(len, MAX_TAG_BYTES));
            await parseID3v2(new Blob([body.slice()]), info);
        }
        if (len <= 0 && id !== 'data') break;
        o += 8 + len + (len & 1);
    }
    return true;
}

/** Tách "Nghệ sĩ - Tên bài" từ tên file khi không có thẻ */
export function guessFromFileName(name: string): { title: string; artist?: string } {
    let base = name.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    base = base.replace(/^\d{1,3}[\s.\-_)]+(?=\S)/, ''); // bỏ số thứ tự "01 - "
    const m = base.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (m) return { artist: m[1].trim(), title: m[2].trim() };
    return { title: base || name };
}

export async function readTags(file: Blob): Promise<TagInfo> {
    const info: TagInfo = {};
    try {
        if (await parseID3v2(file, info)) {
            if (!info.title || !info.artist) await parseID3v1(file, info);
            return info;
        }
        if (await parseFlac(file, info)) return info;
        if (await parseOgg(file, info)) return info;
        if (await parseWav(file, info)) return info;
        await parseID3v1(file, info);
    } catch (err) {
        console.warn('[NOVA] Không đọc được thẻ thông tin:', err);
    }
    return info;
}

/** Thu nhỏ ảnh bìa về tối đa 512px để lưu & hiển thị nhẹ nhàng */
export async function shrinkCover(pic: { mime: string; data: Uint8Array }, max = 512): Promise<Blob | null> {
    const original = new Blob([pic.data.slice()], { type: pic.mime });
    try {
        const bmp = await createImageBitmap(original);
        const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
        if (scale >= 1 && original.size < 400 * 1024) {
            bmp.close();
            return original;
        }
        const w = Math.max(1, Math.round(bmp.width * scale));
        const h = Math.max(1, Math.round(bmp.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return original;
        ctx.drawImage(bmp, 0, 0, w, h);
        bmp.close();
        const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.88));
        return out ?? original;
    } catch {
        // ảnh hỏng: bỏ qua ảnh bìa
        return null;
    }
}
