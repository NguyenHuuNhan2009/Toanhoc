export function fmtScore(n: number | null | undefined, digits = 2): string {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    return n.toLocaleString('vi-VN', { maximumFractionDigits: digits });
}

/** HH:MM:SS */
export function fmtClock(ms: number): string {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return [h, m, sec].map((v) => String(v).padStart(2, '0')).join(':');
}

export function fmtDuration(seconds: number): string {
    const s = Math.max(0, Math.round(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h) return `${h} giờ ${m} phút`;
    if (m) return sec ? `${m} phút ${sec} giây` : `${m} phút`;
    return `${sec} giây`;
}

export function fmtMinutes(seconds: number): string {
    if (!seconds) return 'Chưa đặt';
    const m = Math.round(seconds / 60);
    return m >= 60 && m % 60 === 0 ? `${m / 60} giờ` : `${m} phút`;
}

const dtf = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export function fmtDateTime(ts: number | null | undefined): string {
    if (!ts) return '—';
    return dtf.format(new Date(ts));
}

export function fmtBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} KB`;
    return `${(n / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
}

export function fmtPercent(part: number, total: number): string {
    if (!total) return '0%';
    return `${Math.round((part / total) * 100)}%`;
}

export function cx(...parts: (string | false | null | undefined)[]): string {
    return parts.filter(Boolean).join(' ');
}
