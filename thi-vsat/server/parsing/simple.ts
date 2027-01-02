// Trích xuất TXT, DOC (Word 97-2003) và ảnh (PNG/JPG/WEBP qua OCR).
import { createRequire } from 'node:module';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import type { ExtractedDoc, SourceLine } from './types.ts';
import { ocrLinesToSource, type OcrService } from './ocr.ts';

const require = createRequire(import.meta.url);

export function decodeText(buf: Buffer): string {
    if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2).toString('utf16le');
    if (buf[0] === 0xfe && buf[1] === 0xff) {
        const swapped = Buffer.from(buf.subarray(2));
        swapped.swap16();
        return swapped.toString('utf16le');
    }
    let s = buf.toString('utf8');
    if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
    return s;
}

export function extractTxt(buf: Buffer): ExtractedDoc {
    const text = decodeText(buf).replace(/\r\n?/g, '\n');
    const lines: SourceLine[] = [];
    let inDisplay = false;
    let buffer = '';
    for (const raw of text.split('\n')) {
        // giữ nguyên khối $$ ... $$ nhiều dòng thành một dòng
        const l = raw.replace(/\t/g, '  ').trimEnd();
        const count = (l.match(/\$\$/g) || []).length;
        if (inDisplay) {
            buffer += ' ' + l.trim();
            if (count % 2 === 1) {
                inDisplay = false;
                lines.push({ text: buffer.trim(), origin: 'txt' });
                buffer = '';
            }
            continue;
        }
        if (count % 2 === 1) {
            inDisplay = true;
            buffer = l.trim();
            continue;
        }
        if (l.trim()) lines.push({ text: l.trim(), origin: 'txt', table: l.trim().startsWith('|') });
    }
    if (buffer.trim()) lines.push({ text: buffer.trim(), origin: 'txt' });
    return { lines, images: [], pages: [], warnings: [], ocrPages: 0 };
}

export async function extractDoc(buf: Buffer): Promise<ExtractedDoc> {
    const WordExtractor = require('word-extractor');
    const extractor = new WordExtractor();
    const d = await extractor.extract(buf);
    const body: string = d.getBody() || '';
    const lines: SourceLine[] = body
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((l) => l.replace(/\t/g, '  ').trim())
        .filter(Boolean)
        .map((text) => ({ text: text.replace(/\$/g, '\\$'), origin: 'doc' as const, mathRisk: true }));
    return {
        lines,
        images: [],
        pages: [],
        warnings: [
            'File .doc (Word 97-2003) chỉ đọc được văn bản thuần: công thức (MathType/Equation) và hình ảnh không đọc được. Nên lưu lại thành .docx rồi tải lên để giữ công thức.'
        ],
        ocrPages: 0
    };
}

export async function extractImage(buf: Buffer, ocr: OcrService | null): Promise<ExtractedDoc> {
    const img = await loadImage(buf);
    // phóng to ảnh nhỏ để OCR chính xác hơn
    const scale = img.width < 1600 ? Math.min(3, 1600 / img.width) : 1;
    const c = createCanvas(Math.round(img.width * scale), Math.round(img.height * scale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const page = { page: 1, png: c.toBuffer('image/jpeg', 90), width: c.width, height: c.height };
    if (!ocr?.enabled)
        return { lines: [], images: [], pages: [page], warnings: ['OCR đang tắt: không đọc được chữ trong ảnh, cần nhập nội dung thủ công.'], ocrPages: 0 };
    const r = await ocr.recognize(c.toBuffer('image/png'));
    return {
        lines: ocrLinesToSource(r.lines, 1),
        images: [],
        pages: [page],
        warnings: r.lines.length ? [] : ['OCR không nhận được chữ nào trong ảnh.'],
        ocrPages: 1
    };
}
