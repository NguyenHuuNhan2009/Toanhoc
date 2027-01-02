// Gọi API máy chủ. Mọi yêu cầu thay đổi dữ liệu gửi kèm header chống CSRF mà máy chủ bắt buộc.
export class ApiError extends Error {
    status: number;
    code: string;
    details: unknown;
    constructor(status: number, code: string, message: string, details?: unknown) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }
    /** Lỗi mạng (không tới được máy chủ) */
    get isNetwork() {
        return this.status === 0;
    }
}

export const CSRF_HEADERS = { 'x-requested-with': 'vsat-cbt' };

export async function api<T = unknown>(
    method: string,
    url: string,
    body?: unknown,
    opts: { signal?: AbortSignal; headers?: Record<string, string>; keepalive?: boolean } = {}
): Promise<T> {
    const headers: Record<string, string> = { ...CSRF_HEADERS, ...opts.headers };
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
        headers['content-type'] = 'application/json';
        payload = JSON.stringify(body);
    }
    let res: Response;
    try {
        res = await fetch(url, { method, headers, body: payload, credentials: 'same-origin', signal: opts.signal, keepalive: opts.keepalive, cache: 'no-store' });
    } catch (e) {
        if ((e as Error)?.name === 'AbortError') throw e;
        throw new ApiError(0, 'NETWORK', 'Không kết nối được tới máy chủ. Kiểm tra mạng và thử lại.');
    }
    const text = await res.text();
    let data: unknown = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = text;
        }
    }
    if (!res.ok) {
        const err = (data as { error?: { code?: string; message?: string; details?: unknown } })?.error;
        throw new ApiError(res.status, err?.code ?? `HTTP_${res.status}`, err?.message ?? `Lỗi máy chủ (${res.status}).`, err?.details);
    }
    return data as T;
}

export const get = <T>(url: string, signal?: AbortSignal) => api<T>('GET', url, undefined, { signal });
export const post = <T>(url: string, body?: unknown, headers?: Record<string, string>) => api<T>('POST', url, body ?? {}, { headers });
export const put = <T>(url: string, body?: unknown) => api<T>('PUT', url, body ?? {});
export const patch = <T>(url: string, body?: unknown) => api<T>('PATCH', url, body ?? {});
export const del = <T>(url: string) => api<T>('DELETE', url);

export function errorMessage(e: unknown): string {
    if (e instanceof ApiError) return e.message;
    if (e instanceof Error) return e.message;
    return 'Đã có lỗi xảy ra.';
}

export function mediaUrl(id: string) {
    return `/api/media/${encodeURIComponent(id)}`;
}
