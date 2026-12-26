// Trích xuất PDF: lớp văn bản (giữ thứ tự dòng, nhận chỉ số trên/dưới), ảnh minh hoạ nhúng trong trang
// (cắt theo đúng vị trí và chèn vào đúng chỗ trong luồng văn bản để gắn với câu hỏi tương ứng),
// và OCR cho trang scan (trang gần như không có lớp văn bản).
import path from 'node:path';
import { createRequire } from 'node:module';
import { createCanvas, type Canvas } from '@napi-rs/canvas';
import type { ExtractedDoc, ExtractedImage, ProgressFn, SourceLine } from './types.ts';
import { ocrLinesToSource, type OcrService } from './ocr.ts';
import { newId } from '../lib/util.ts';

const require = createRequire(import.meta.url);
const PDFJS_DIR = path.dirname(require.resolve('pdfjs-dist/package.json'));

const MATH_CHARS = /[√∫∑∏≤≥≠±∓∞π∈∉⊂⊃⊆∪∩→⇔⇒∀∃∆Δαβγδεθλμσφωℝ°′″⊥∥∠≈≡]/;
const PUA = /[\uE000-\uF8FF]/;

interface TItem {
    str: string;
    x: number;
    y: number;
    w: number;
    h: number;
}

type Pdfjs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
let pdfjsPromise: Promise<Pdfjs> | null = null;
const loadPdfjs = () => (pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs'));

/** Ghép các mẩu văn bản thành dòng theo toạ độ; nhận chỉ số trên (mũ) và dưới. */
export function buildLines(items: TItem[]): { y: number; text: string; mathRisk: boolean }[] {
    const sorted = items.filter((i) => i.str.length > 0).sort((a, b) => b.y - a.y || a.x - b.x);
    const groups: TItem[][] = [];
    for (const it of sorted) {
        const g = groups[groups.length - 1];
        if (g) {
            const ref = g.reduce((m, x) => (x.h > m.h ? x : m), g[0]);
            const tol = 0.5 * Math.max(ref.h, it.h, 1);
            if (Math.abs(it.y - ref.y) <= tol) {
                g.push(it);
                continue;
            }
        }
        groups.push([it]);
    }
    const out: { y: number; text: string; mathRisk: boolean }[] = [];
    for (const g of groups) {
        const textItems = g.filter((i) => i.str.trim());
        if (!textItems.length) continue;
        // đường chân chữ chính = mẩu có cỡ chữ lớn nhất, dài nhất
        const base = textItems.reduce((m, x) => (x.h > m.h + 0.1 || (Math.abs(x.h - m.h) <= 0.1 && x.str.length > m.str.length) ? x : m), textItems[0]);
        const items2 = g.slice().sort((a, b) => a.x - b.x);
        let text = '';
        let prevEnd: number | null = null;
        let risk = false;
        for (const it of items2) {
            if (!it.str.trim()) {
                if (text && !text.endsWith(' ')) text += ' ';
                prevEnd = it.x + it.w;
                continue;
            }
            const small = it.h < base.h * 0.85;
            let piece = it.str;
            if (small && it.y - base.y > base.h * 0.18) {
                piece = `$^{${piece.trim()}}$`;
                risk = true;
            } else if (small && base.y - it.y > base.h * 0.08) {
                piece = `$_{${piece.trim()}}$`;
                risk = true;
            }
            if (prevEnd !== null && it.x - prevEnd > base.h * 0.22 && text && !text.endsWith(' ')) text += ' ';
            text += piece;
            prevEnd = it.x + it.w;
        }
        text = text.replace(/\s+/g, ' ').trim();
        if (!text) continue;
        if (MATH_CHARS.test(text) || PUA.test(text)) risk = true;
        out.push({ y: base.y, text, mathRisk: risk });
    }
    return out;
}

type Matrix = number[];
function mul(m1: Matrix, m2: Matrix): Matrix {
    return [
        m1[0] * m2[0] + m1[2] * m2[1],
        m1[1] * m2[0] + m1[3] * m2[1],
        m1[0] * m2[2] + m1[2] * m2[3],
        m1[1] * m2[2] + m1[3] * m2[3],
        m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
        m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
    ];
}

/** Tìm vị trí (toạ độ PDF) các ảnh raster được vẽ trên trang */
async function findImageBoxes(pdfjs: Pdfjs, page: Awaited<ReturnType<Awaited<ReturnType<Pdfjs['getDocument']>['promise']>['getPage']>>) {
    const ops = await page.getOperatorList();
    const OPS = pdfjs.OPS as Record<string, number>;
    let ctm: Matrix = [1, 0, 0, 1, 0, 0];
    const stack: Matrix[] = [];
    const boxes: { x0: number; y0: number; x1: number; y1: number }[] = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i];
        const args = ops.argsArray[i] as unknown[];
        if (fn === OPS.save) stack.push(ctm.slice());
        else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
        else if (fn === OPS.transform) ctm = mul(ctm, args as number[]);
        else if (fn === OPS.paintFormXObjectBegin) {
            stack.push(ctm.slice());
            const m = args?.[0] as number[] | null;
            if (Array.isArray(m) && m.length === 6) ctm = mul(ctm, m);
        } else if (fn === OPS.paintFormXObjectEnd) ctm = stack.pop() ?? ctm;
        else if (fn === OPS.paintImageXObject || fn === OPS.paintInlineImageXObject || fn === OPS.paintImageMaskXObject) {
            const pts = [
                [0, 0],
                [1, 0],
                [0, 1],
                [1, 1]
            ].map(([x, y]) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]]);
            const xs = pts.map((p) => p[0]);
            const ys = pts.map((p) => p[1]);
            boxes.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
        }
    }
    return boxes;
}

function cropCanvas(src: Canvas, x: number, y: number, w: number, h: number): Buffer {
    const c = createCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    return c.toBuffer('image/png');
}

export async function extractPdf(
    buf: Buffer,
    opts: { ocr: OcrService | null; onProgress?: ProgressFn; maxPages?: number; renderPages?: boolean }
): Promise<ExtractedDoc> {
    const pdfjs = await loadPdfjs();
    const task = pdfjs.getDocument({
        data: new Uint8Array(buf),
        standardFontDataUrl: path.join(PDFJS_DIR, 'standard_fonts') + path.sep,
        cMapUrl: path.join(PDFJS_DIR, 'cmaps') + path.sep,
        cMapPacked: true,
        wasmUrl: path.join(PDFJS_DIR, 'wasm') + path.sep,
        disableFontFace: true,
        useSystemFonts: false,
        verbosity: 0
    });
    const doc = await task.promise;
    const maxPages = opts.maxPages ?? 60;
    const total = Math.min(doc.numPages, maxPages);
    const result: ExtractedDoc = { lines: [], images: [], pages: [], warnings: [], ocrPages: 0 };
    if (doc.numPages > maxPages) result.warnings.push(`PDF có ${doc.numPages} trang, chỉ đọc ${maxPages} trang đầu.`);
    let figureCount = 0;

    for (let p = 1; p <= total; p++) {
        opts.onProgress?.((p - 1) / total, `Đọc trang ${p}/${total}`);
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        const items: TItem[] = [];
        for (const it of tc.items as { str?: string; transform?: number[]; width?: number; height?: number }[]) {
            if (typeof it.str !== 'string' || !it.transform) continue;
            const [, b, c, d, e, f] = it.transform;
            const h = Math.hypot(c, d) || Math.abs(b) || it.height || 10;
            items.push({ str: it.str, x: e, y: f, w: it.width ?? 0, h });
        }
        const charCount = items.reduce((n, i) => n + i.str.replace(/\s/g, '').length, 0);
        const scale = 2;
        const viewport = page.getViewport({ scale });
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas: canvas as never, canvasContext: ctx as never, viewport }).promise;
        if (opts.renderPages !== false)
            result.pages.push({ page: p, png: canvas.toBuffer('image/jpeg', 88), width: canvas.width, height: canvas.height });

        const pageLines: { y: number; line: SourceLine }[] = [];
        if (charCount < 25) {
            // trang scan: OCR
            if (opts.ocr?.enabled) {
                opts.onProgress?.((p - 0.5) / total, `OCR trang ${p}/${total}`);
                const vp3 = page.getViewport({ scale: 3 });
                const c3 = createCanvas(Math.ceil(vp3.width), Math.ceil(vp3.height));
                const x3 = c3.getContext('2d');
                x3.fillStyle = '#fff';
                x3.fillRect(0, 0, c3.width, c3.height);
                await page.render({ canvas: c3 as never, canvasContext: x3 as never, viewport: vp3 }).promise;
                const r = await opts.ocr.recognize(c3.toBuffer('image/png'));
                result.ocrPages++;
                ocrLinesToSource(r.lines, p).forEach((l, i) => pageLines.push({ y: -i, line: l }));
                if (!r.lines.length) result.warnings.push(`Trang ${p}: OCR không nhận được chữ nào.`);
            } else {
                result.warnings.push(`Trang ${p} không có lớp văn bản (PDF scan) nhưng OCR đang tắt: cần nhập nội dung thủ công.`);
            }
        } else {
            for (const l of buildLines(items)) pageLines.push({ y: l.y, line: { text: l.text, page: p, origin: 'pdf', mathRisk: l.mathRisk } });
            // ảnh minh hoạ: cắt theo vị trí và chèn vào luồng văn bản
            const pw = page.view[2] - page.view[0];
            const ph = page.view[3] - page.view[1];
            for (const box of await findImageBoxes(pdfjs, page)) {
                const bw = box.x1 - box.x0;
                const bh = box.y1 - box.y0;
                if (bw < 24 || bh < 24) continue; // biểu tượng nhỏ, đường kẻ
                if (bw > pw * 0.9 && bh > ph * 0.9) continue; // ảnh nền phủ cả trang
                const [vx0, vy0] = viewport.convertToViewportPoint(box.x0, box.y0) as number[];
                const [vx1, vy1] = viewport.convertToViewportPoint(box.x1, box.y1) as number[];
                const x = Math.max(0, Math.min(vx0, vx1) - 4);
                const y = Math.max(0, Math.min(vy0, vy1) - 4);
                const w = Math.min(canvas.width - x, Math.abs(vx1 - vx0) + 8);
                const h = Math.min(canvas.height - y, Math.abs(vy1 - vy0) + 8);
                const img: ExtractedImage = { tempId: newId(), data: cropCanvas(canvas, x, y, w, h), mime: 'image/png', width: Math.round(w), height: Math.round(h) };
                result.images.push(img);
                figureCount++;
                pageLines.push({ y: box.y1 + 0.01, line: { text: `![Hình trang ${p}](media:${img.tempId})`, page: p, origin: 'pdf' } });
            }
        }
        pageLines.sort((a, b) => b.y - a.y);
        result.lines.push(...pageLines.map((x) => x.line));
        page.cleanup();
    }
    await task.destroy();
    if (figureCount) result.warnings.push(`Đã cắt ${figureCount} hình ảnh nhúng trong PDF và gắn vào câu hỏi gần nhất — kiểm tra lại vị trí.`);
    result.warnings.push('PDF: hình vẽ dạng nét vector (đồ thị, hình học) không tự cắt được — dùng công cụ "Cắt ảnh từ trang nguồn" trong trình soạn câu hỏi.');
    return result;
}
