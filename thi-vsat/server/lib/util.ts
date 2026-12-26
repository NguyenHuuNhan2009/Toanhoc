import crypto from 'node:crypto';

export class HttpError extends Error {
    status: number;
    code: string;
    details?: unknown;
    constructor(status: number, code: string, message: string, details?: unknown) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

export const badRequest = (message: string, details?: unknown) => new HttpError(400, 'BAD_REQUEST', message, details);
export const notFound = (message = 'Không tìm thấy dữ liệu') => new HttpError(404, 'NOT_FOUND', message);
export const forbidden = (message = 'Bạn không có quyền thực hiện thao tác này') => new HttpError(403, 'FORBIDDEN', message);
export const conflict = (code: string, message: string, details?: unknown) => new HttpError(409, code, message, details);

export const newId = () => crypto.randomUUID();

export function parseJson<T>(s: unknown, fallback: T): T {
    if (typeof s !== 'string' || !s) return fallback;
    try {
        return JSON.parse(s) as T;
    } catch {
        return fallback;
    }
}

export const sha256 = (buf: Buffer | string) => crypto.createHash('sha256').update(buf).digest('hex');

/** Làm tròn điểm theo quy tắc của đề (tính trên số nguyên để tránh sai số dấu phẩy động) */
export function roundScore(value: number, decimals: number, mode: 'half_up' | 'floor' | 'ceil' | 'none'): number {
    if (mode === 'none') return Math.round(value * 1e6) / 1e6;
    const f = Math.pow(10, Math.max(0, Math.min(6, decimals)));
    const scaled = Math.round(value * f * 1e6) / 1e6; // khử nhiễu dấu phẩy động trước khi làm tròn
    const r = mode === 'floor' ? Math.floor(scaled) : mode === 'ceil' ? Math.ceil(scaled) : Math.round(scaled + 1e-9);
    return r / f;
}

/** Cộng điểm chính xác tới 1e-6 */
export function sumScores(values: number[]): number {
    return Math.round(values.reduce((a, b) => a + Math.round(b * 1e6), 0)) / 1e6;
}
