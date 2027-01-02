import { cx } from '../lib/format.ts';

/** Biểu trưng riêng của hệ thống (chữ V cách điệu + chấm xanh) */
export function LogoMark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 32 32" className={cx('size-8 shrink-0', className)} aria-hidden>
            <rect width="32" height="32" rx="7" fill="#0f2a4a" />
            <path d="M8 9.5h3.6l4.4 10.2 4.4-10.2H24L17.7 23h-3.4z" fill="#fff" />
            <circle cx="24.5" cy="22.5" r="2.5" fill="#3b82f6" />
        </svg>
    );
}

export function Logo({ compact }: { compact?: boolean }) {
    return (
        <span className="flex items-center gap-2.5">
            <LogoMark />
            {!compact && (
                <span className="leading-tight">
                    <span className="block text-[15px] font-bold tracking-tight text-navy-900">VSAT Toán</span>
                    <span className="block text-[11px] font-medium text-slate-500">Thi thử trên máy tính</span>
                </span>
            )}
        </span>
    );
}
