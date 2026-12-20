// OCRService: nhận dạng chữ trong ảnh / PDF scan bằng Tesseract (tesseract.js, chạy ngay trên máy chủ, không cần mạng).
// Dữ liệu ngôn ngữ (tiếng Việt + tiếng Anh) lấy từ gói npm @tesseract.js-data/*, chép vào DATA_DIR/tessdata khi cần.
// Giới hạn thật: Tesseract đọc chữ tốt nhưng KHÔNG đọc được công thức Toán (phân số, căn, mũ...) thành LaTeX.
// Vì vậy mọi dòng có dấu hiệu công thức đều bị đánh dấu "cần kiểm tra" để quản trị viên sửa tay.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { SourceLine } from './types.ts';

const require = createRequire(import.meta.url);

export interface OcrLine {
    text: string;
    confidence: number;
}

export interface OcrStatus {
    enabled: boolean;
    engine: string;
    languages: string[];
    ready: boolean;
    missingLanguages: string[];
    note: string;
}

type Worker = {
    recognize: (img: Buffer, opts?: object, out?: object) => Promise<{ data: { text: string; confidence: number; blocks: OcrBlock[] | null } }>;
    terminate: () => Promise<unknown>;
};
type OcrBlock = { paragraphs: { lines: { text: string; confidence: number }[] }[] };

/** Giải phóng bộ nhận dạng (vài trăm MB RAM) sau khoảng thời gian không dùng; nạp lại khi cần */
const IDLE_MS = Math.max(5000, Number(process.env.OCR_IDLE_SECONDS || 60) * 1000);

export class OcrService {
    private worker: Promise<Worker> | null = null;
    private queue: Promise<unknown> = Promise.resolve();
    private pending = 0;
    private idleTimer: ReturnType<typeof setTimeout> | null = null;
    private readonly tessDir: string;
    private readonly langs: string[];
    readonly enabled: boolean;

    constructor(dataDir: string, langs: string[], enabled: boolean) {
        this.tessDir = path.join(dataDir, 'tessdata');
        this.langs = langs;
        this.enabled = enabled;
    }

    private langSource(lang: string): string | null {
        try {
            const pkgDir = path.dirname(require.resolve(`@tesseract.js-data/${lang}/package.json`));
            const file = path.join(pkgDir, '4.0.0_best_int', `${lang}.traineddata.gz`);
            return fs.existsSync(file) ? file : null;
        } catch {
            return null;
        }
    }

    private prepareLangs(): string[] {
        fs.mkdirSync(this.tessDir, { recursive: true });
        const missing: string[] = [];
        for (const l of this.langs) {
            const dest = path.join(this.tessDir, `${l}.traineddata.gz`);
            if (fs.existsSync(dest)) continue;
            const src = this.langSource(l);
            if (src) fs.copyFileSync(src, dest);
            else missing.push(l);
        }
        return missing;
    }

    status(): OcrStatus {
        const missing = this.langs.filter((l) => !fs.existsSync(path.join(this.tessDir, `${l}.traineddata.gz`)) && !this.langSource(l));
        return {
            enabled: this.enabled,
            engine: 'Tesseract (tesseract.js) — chạy trên máy chủ',
            languages: this.langs,
            ready: this.enabled && missing.length === 0,
            missingLanguages: missing,
            note: 'OCR đọc được chữ in rõ nét. Công thức Toán trong ảnh/PDF scan không được chuyển thành LaTeX: hệ thống đánh dấu để quản trị viên nhập lại.'
        };
    }

    private async getWorker(): Promise<Worker> {
        if (!this.worker) {
            this.worker = (async () => {
                const missing = this.prepareLangs();
                if (missing.length) throw new Error(`Thiếu dữ liệu OCR cho ngôn ngữ: ${missing.join(', ')}. Chạy "npm install" để cài @tesseract.js-data/${missing[0]}.`);
                const { createWorker, OEM } = await import('tesseract.js');
                const w = await createWorker(this.langs, OEM.LSTM_ONLY, { langPath: this.tessDir, cacheMethod: 'none', gzip: true });
                return w as unknown as Worker;
            })();
            this.worker.catch(() => (this.worker = null));
        }
        return this.worker;
    }

    /** Nhận dạng một ảnh (PNG/JPEG). Các lần gọi được xếp hàng tuần tự để không quá tải máy chủ. */
    async recognize(image: Buffer): Promise<{ lines: OcrLine[]; confidence: number }> {
        if (!this.enabled) throw new Error('OCR đang tắt (OCR_ENABLED=false).');
        const run = async () => {
            const w = await this.getWorker();
            const r = await w.recognize(image, {}, { text: true, blocks: true });
            const lines: OcrLine[] = [];
            for (const b of r.data.blocks ?? [])
                for (const p of b.paragraphs) for (const l of p.lines) if (l.text.trim()) lines.push({ text: l.text.replace(/\n$/, ''), confidence: l.confidence });
            if (!lines.length && r.data.text.trim())
                r.data.text
                    .split('\n')
                    .filter((t) => t.trim())
                    .forEach((t) => lines.push({ text: t, confidence: r.data.confidence }));
            return { lines, confidence: r.data.confidence };
        };
        this.pending++;
        if (this.idleTimer) clearTimeout(this.idleTimer);
        this.idleTimer = null;
        const p = this.queue.then(run, run).finally(() => {
            if (--this.pending > 0) return;
            this.idleTimer = setTimeout(() => {
                this.idleTimer = null;
                if (this.pending === 0) void this.close();
            }, IDLE_MS);
            this.idleTimer.unref();
        });
        this.queue = p.catch(() => undefined);
        return p;
    }

    async close() {
        if (this.idleTimer) clearTimeout(this.idleTimer);
        this.idleTimer = null;
        if (this.worker) {
            const w = await this.worker.catch(() => null);
            this.worker = null;
            await w?.terminate();
        }
    }
}

export const OCR_LOW_CONFIDENCE = 75;

export function ocrLinesToSource(lines: OcrLine[], page: number): SourceLine[] {
    return lines.map((l) => ({
        text: cleanOcrText(l.text),
        page,
        origin: 'ocr' as const,
        confidence: Math.round(l.confidence),
        uncertain: l.confidence < OCR_LOW_CONFIDENCE,
        // OCR không đọc được phân số, căn, số mũ: dòng có dấu hiệu công thức cần kiểm tra
        mathRisk: /[=<>≤≥√∫^/]|\b[a-z]\s?\d\b|\d[a-z]\b|\(\s*[a-z]\s*\)/i.test(l.text)
    }));
}

/** Sửa vài lỗi OCR phổ biến không làm thay đổi nghĩa */
function cleanOcrText(s: string): string {
    return s
        .replace(/[\u2014\u2013]/g, '-')
        .replace(/\s+/g, ' ')
        .replace(/^(C[âa]u)\s*(\d+)\s*[,;]\s*/i, '$1 $2. ')
        .trim();
}
