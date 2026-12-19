export function formatTime(sec: number | undefined | null): string {
    if (sec == null || !Number.isFinite(sec) || sec < 0) return '--:--';
    const s = Math.floor(sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
    return (h > 0 ? h + ':' : '') + mm + ':' + String(r).padStart(2, '0');
}

export function formatTotal(sec: number): string {
    if (!sec) return '0 phút';
    const m = Math.round(sec / 60);
    if (m < 60) return m + ' phút';
    const h = Math.floor(m / 60);
    return h + ' giờ ' + (m % 60) + ' phút';
}

export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
    const mb = bytes / (1024 * 1024);
    if (mb < 1) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    if (mb < 1024) return mb.toFixed(mb < 10 ? 1 : 0).replace('.', ',') + ' MB';
    return (mb / 1024).toFixed(2).replace('.', ',') + ' GB';
}

let counter = 0;
export function uid(prefix = 't'): string {
    counter = (counter + 1) % 1e6;
    return prefix + Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 7);
}

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Hệ số nội suy không phụ thuộc tốc độ khung hình: 1 - e^(-dt/tau) */
export const damp = (dt: number, tau: number) => 1 - Math.exp(-dt / Math.max(1e-4, tau));

/** So sánh tên file kiểu "tự nhiên": 2 - abc < 10 - abc */
export const naturalCompare = (a: string, b: string) =>
    a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
