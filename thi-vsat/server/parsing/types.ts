export interface SourceLine {
    text: string;
    page?: number;
    origin: 'pdf' | 'ocr' | 'docx' | 'doc' | 'txt';
    /** độ tin cậy OCR (0–100) */
    confidence?: number;
    /** nội dung OCR có độ tin cậy thấp */
    uncertain?: boolean;
    /** dòng có thể đã mất định dạng công thức khi trích xuất (PDF/OCR) */
    mathRisk?: boolean;
    /** dòng thuộc bảng (bắt đầu bằng "|") */
    table?: boolean;
}

export interface ExtractedImage {
    tempId: string;
    data: Buffer;
    mime: string;
    width: number | null;
    height: number | null;
    /** ảnh định dạng trình duyệt không hiển thị được (WMF/EMF của MathType...) */
    unsupported?: string;
}

export interface PageImage {
    page: number;
    png: Buffer;
    width: number;
    height: number;
}

export interface ExtractedDoc {
    lines: SourceLine[];
    images: ExtractedImage[];
    pages: PageImage[];
    warnings: string[];
    ocrPages: number;
}

export type ProgressFn = (fraction: number, step: string) => void;
