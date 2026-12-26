// Định dạng nội dung câu hỏi (dùng chung cho máy chủ và giao diện):
//   - Văn bản thường, xuống dòng giữ nguyên.
//   - Công thức: $...$ (trong dòng), $$...$$ (riêng một khối); cũng nhận \( \) và \[ \].
//   - Ảnh: ![mô tả](media:ID)
//   - Bảng: các dòng liên tiếp bắt đầu bằng "|", ví dụ "| x | 1 | 2 |"; dòng "|---|---|" ngăn hàng tiêu đề.
//   - **chữ đậm**
//   - \$ để viết ký tự đô-la.

export type Inline =
    | { t: 'text'; v: string }
    | { t: 'bold'; v: Inline[] }
    | { t: 'math'; v: string }
    | { t: 'image'; id: string; alt: string }
    | { t: 'br' };

export type Block =
    | { t: 'para'; v: Inline[] }
    | { t: 'display'; v: string }
    | { t: 'image'; id: string; alt: string }
    | { t: 'table'; header: Inline[][] | null; rows: Inline[][][] };

const IMAGE_RE = /!\[([^\]\n]*)\]\(media:([A-Za-z0-9_-]{6,64})\)/g;

export function collectMediaIds(src: string): string[] {
    const ids = new Set<string>();
    for (const m of (src || '').matchAll(IMAGE_RE)) ids.add(m[2]);
    return [...ids];
}

/** Tách công thức hiển thị riêng khối ($$...$$, \[...\]) ra khỏi văn bản */
function splitDisplay(src: string): { kind: 'text' | 'display'; v: string }[] {
    const out: { kind: 'text' | 'display'; v: string }[] = [];
    let i = 0;
    let buf = '';
    while (i < src.length) {
        if (src[i] === '\\' && src[i + 1] === '$') {
            buf += '\\$';
            i += 2;
            continue;
        }
        const open = src.startsWith('$$', i) ? '$$' : src.startsWith('\\[', i) ? '\\[' : null;
        if (open) {
            const close = open === '$$' ? '$$' : '\\]';
            const end = src.indexOf(close, i + 2);
            if (end > i + 2) {
                if (buf) out.push({ kind: 'text', v: buf });
                buf = '';
                out.push({ kind: 'display', v: src.slice(i + 2, end).trim() });
                i = end + 2;
                continue;
            }
        }
        buf += src[i];
        i++;
    }
    if (buf) out.push({ kind: 'text', v: buf });
    return out;
}

export function parseInline(src: string): Inline[] {
    const out: Inline[] = [];
    let buf = '';
    const flush = () => {
        if (buf) out.push({ t: 'text', v: buf });
        buf = '';
    };
    let i = 0;
    while (i < src.length) {
        const ch = src[i];
        if (ch === '\\' && src[i + 1] === '$') {
            buf += '$';
            i += 2;
            continue;
        }
        if (ch === '\n') {
            flush();
            out.push({ t: 'br' });
            i++;
            continue;
        }
        if (ch === '$' || (ch === '\\' && src[i + 1] === '(')) {
            const isParen = ch === '\\';
            const start = i + (isParen ? 2 : 1);
            let end = -1;
            for (let j = start; j < src.length; j++) {
                if (src[j] === '\n' && src[j + 1] === '\n') break;
                if (isParen ? src.startsWith('\\)', j) : src[j] === '$' && src[j - 1] !== '\\') {
                    end = j;
                    break;
                }
            }
            if (end > start) {
                flush();
                out.push({ t: 'math', v: src.slice(start, end) });
                i = end + (isParen ? 2 : 1);
                continue;
            }
        }
        if (ch === '!' && src[i + 1] === '[') {
            IMAGE_RE.lastIndex = i;
            const m = IMAGE_RE.exec(src);
            if (m && m.index === i) {
                flush();
                out.push({ t: 'image', alt: m[1], id: m[2] });
                i += m[0].length;
                continue;
            }
        }
        if (ch === '*' && src[i + 1] === '*') {
            const end = src.indexOf('**', i + 2);
            if (end > i + 2 && !src.slice(i + 2, end).includes('\n\n')) {
                flush();
                out.push({ t: 'bold', v: parseInline(src.slice(i + 2, end)) });
                i = end + 2;
                continue;
            }
        }
        buf += ch;
        i++;
    }
    flush();
    return out;
}

function splitRow(line: string): string[] {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    // tách theo "|" nhưng không tách bên trong công thức $...$
    const cells: string[] = [];
    let cur = '';
    let inMath = false;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '$' && s[i - 1] !== '\\') inMath = !inMath;
        if (c === '|' && !inMath) {
            cells.push(cur.trim());
            cur = '';
        } else cur += c;
    }
    cells.push(cur.trim());
    return cells;
}

const IMAGE_LINE_RE = /^!\[([^\]\n]*)\]\(media:([A-Za-z0-9_-]{6,64})\)$/;
const SEP_RE = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

export function parseContent(src: string): Block[] {
    const blocks: Block[] = [];
    for (const part of splitDisplay((src || '').replace(/\r\n?/g, '\n'))) {
        if (part.kind === 'display') {
            blocks.push({ t: 'display', v: part.v });
            continue;
        }
        const lines = part.v.split('\n');
        let para: string[] = [];
        const flushPara = () => {
            const text = para.join('\n').replace(/^\n+|\n+$/g, '');
            para = [];
            if (!text.trim()) return;
            // ảnh đứng riêng một đoạn: hiển thị thành khối
            const only = text.trim().match(/^!\[([^\]\n]*)\]\(media:([A-Za-z0-9_-]{6,64})\)$/);
            if (only) blocks.push({ t: 'image', alt: only[1], id: only[2] });
            else blocks.push({ t: 'para', v: parseInline(text) });
        };
        let i = 0;
        while (i < lines.length) {
            const line = lines[i];
            if (line.trim().startsWith('|') && line.trim().length > 1) {
                const tableLines: string[] = [];
                while (i < lines.length && lines[i].trim().startsWith('|')) {
                    tableLines.push(lines[i]);
                    i++;
                }
                flushPara();
                let header: Inline[][] | null = null;
                const rows: Inline[][][] = [];
                tableLines.forEach((tl, idx) => {
                    if (SEP_RE.test(tl.trim())) return;
                    const cells = splitRow(tl).map(parseInline);
                    if (idx === 0 && tableLines[1] && SEP_RE.test(tableLines[1].trim())) header = cells;
                    else rows.push(cells);
                });
                blocks.push({ t: 'table', header, rows });
                continue;
            }
            if (!line.trim()) {
                flushPara();
            } else if (IMAGE_LINE_RE.test(line.trim())) {
                // ảnh đứng riêng một dòng: luôn hiển thị thành khối (kể cả khi không có dòng trống phân cách)
                flushPara();
                const m = line.trim().match(IMAGE_LINE_RE)!;
                blocks.push({ t: 'image', alt: m[1], id: m[2] });
            } else para.push(line);
            i++;
        }
        flushPara();
    }
    return blocks;
}

/** Văn bản thuần để tìm kiếm / xem nhanh */
export function contentToPlain(src: string, max = 140): string {
    const s = (src || '')
        .replace(IMAGE_RE, '[hình]')
        .replace(/\$\$?([^$]*)\$\$?/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
