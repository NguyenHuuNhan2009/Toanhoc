/* Kiểm tra file trước khi thêm vào danh sách: đuôi file, kiểu MIME,
   chữ ký nhị phân (magic bytes) và khả năng phát của trình duyệt. */

export interface FileCheck {
    ok: boolean;
    format?: string;
    mime?: string;
    reason?: string;
}

const EXT: Record<string, { format: string; mime: string }> = {
    mp3: { format: 'MP3', mime: 'audio/mpeg' },
    wav: { format: 'WAV', mime: 'audio/wav' },
    wave: { format: 'WAV', mime: 'audio/wav' },
    ogg: { format: 'OGG', mime: 'audio/ogg' },
    oga: { format: 'OGG', mime: 'audio/ogg' },
    opus: { format: 'OPUS', mime: 'audio/ogg; codecs=opus' },
    flac: { format: 'FLAC', mime: 'audio/flac' },
    m4a: { format: 'M4A', mime: 'audio/mp4' },
    aac: { format: 'AAC', mime: 'audio/aac' },
    webm: { format: 'WEBM', mime: 'audio/webm' }
};

export const ACCEPT = 'audio/*,.mp3,.wav,.ogg,.oga,.opus,.flac,.m4a,.aac,.webm';

function ext(name: string) {
    const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
    return m ? m[1] : '';
}

function sniff(b: Uint8Array): string | null {
    const s = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
    if (s(0, 3) === 'ID3') return 'MP3';
    if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
        // khung MPEG hoặc ADTS (AAC)
        return (b[1] & 0x06) === 0 ? 'AAC' : 'MP3';
    }
    if (s(0, 4) === 'RIFF' && s(8, 4) === 'WAVE') return 'WAV';
    if (s(0, 4) === 'OggS') return 'OGG';
    if (s(0, 4) === 'fLaC') return 'FLAC';
    if (s(4, 4) === 'ftyp') return 'M4A';
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'WEBM';
    return null;
}

let probe: HTMLAudioElement | null = null;
function canPlay(mime: string) {
    probe ??= document.createElement('audio');
    return probe.canPlayType(mime) !== '';
}

export async function checkAudioFile(file: File): Promise<FileCheck> {
    if (file.size === 0) return { ok: false, reason: 'file rỗng' };
    const e = ext(file.name);
    const byExt = EXT[e];
    const looksAudio = file.type.startsWith('audio/') || file.type === 'video/ogg' || file.type === 'video/webm' || !!byExt;
    if (!looksAudio) return { ok: false, reason: 'không phải file âm thanh' };

    let head: Uint8Array;
    try {
        head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    } catch {
        return { ok: false, reason: 'không đọc được file' };
    }
    const sniffed = sniff(head);
    // MP3 không có thẻ ID3 đôi khi mở đầu bằng vài byte rác: quét thêm một đoạn ngắn tìm khung MPEG
    let format = sniffed;
    if (!format && (e === 'mp3' || file.type === 'audio/mpeg')) {
        const more = new Uint8Array(await file.slice(0, 8192).arrayBuffer());
        for (let i = 0; i < more.length - 1; i++) {
            if (more[i] === 0xff && (more[i + 1] & 0xe0) === 0xe0) {
                format = 'MP3';
                break;
            }
        }
    }
    if (!format) return { ok: false, reason: 'dữ liệu không phải âm thanh hợp lệ' };

    const mime = Object.values(EXT).find((x) => x.format === format)?.mime ?? file.type;
    if (!canPlay(mime) && !(file.type && canPlay(file.type))) {
        return { ok: false, reason: `trình duyệt này chưa phát được ${format}` };
    }
    return { ok: true, format, mime: file.type || mime };
}

/** Đọc thời lượng bằng một thẻ audio tạm (chỉ nạp phần đầu file) */
export function probeDuration(blob: Blob, timeoutMs = 8000): Promise<number | undefined> {
    return new Promise((resolve) => {
        const a = document.createElement('audio');
        const url = URL.createObjectURL(blob);
        let done = false;
        const finish = (v?: number) => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            a.removeAttribute('src');
            a.load();
            URL.revokeObjectURL(url);
            resolve(v && Number.isFinite(v) ? v : undefined);
        };
        const timer = setTimeout(() => finish(), timeoutMs);
        a.preload = 'metadata';
        a.onloadedmetadata = () => {
            if (Number.isFinite(a.duration)) finish(a.duration);
            else {
                // một số MP3 VBR báo Infinity: nhảy tới cuối để trình duyệt tính lại
                a.ondurationchange = () => Number.isFinite(a.duration) && finish(a.duration);
                a.currentTime = 1e7;
            }
        };
        a.onerror = () => finish();
        a.src = url;
    });
}
