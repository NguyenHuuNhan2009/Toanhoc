import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

export function Slider({
    label,
    hint,
    value,
    min,
    max,
    step = 0.01,
    format,
    onChange,
    disabled
}: {
    label: string;
    hint?: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    format?: (v: number) => string;
    onChange: (v: number) => void;
    disabled?: boolean;
}) {
    const pct = ((value - min) / (max - min)) * 100;
    return (
        <label className={`block ${disabled ? 'opacity-40' : ''}`}>
            <span className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-white/85">
                    {label}
                    {hint && <span className="ml-2 text-[10px] uppercase tracking-[0.14em] text-white/30">{hint}</span>}
                </span>
                <span className="font-medium tabular-nums text-neon">{format ? format(value) : value.toFixed(2)}</span>
            </span>
            <input
                type="range"
                className="nova-range mt-1"
                min={min}
                max={max}
                step={step}
                value={value}
                disabled={disabled}
                style={{ ['--p' as string]: pct + '%' }}
                onChange={(e) => onChange(Number(e.target.value))}
            />
        </label>
    );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className="focus-ring flex w-full items-center justify-between gap-4 rounded-xl py-1.5 text-left"
        >
            <span className="text-[13px] text-white/85">
                {label}
                {hint && <span className="mt-0.5 block text-[11.5px] leading-snug text-white/40">{hint}</span>}
            </span>
            <span
                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-[rgb(var(--a)/0.85)]' : 'bg-white/15'}`}
            >
                <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`}
                />
            </span>
        </button>
    );
}

export function Segmented<T extends string>({
    value,
    options,
    onChange,
    label,
    columns
}: {
    value: T;
    options: { value: T; label: string }[];
    onChange: (v: T) => void;
    label: string;
    /** số cột (mặc định: mỗi lựa chọn một cột trên một hàng) */
    columns?: number;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="grid gap-1 rounded-xl bg-black/30 p-1"
            style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
        >
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={o.value === value}
                    onClick={() => onChange(o.value)}
                    className={`focus-ring rounded-lg px-2 py-1.5 text-[12px] transition-colors ${
                        o.value === value ? 'bg-[rgb(var(--a)/0.16)] text-white shadow-[inset_0_0_0_1px_rgb(var(--a)/0.35)]' : 'text-white/55 hover:text-white'
                    }`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="space-y-3.5">
            <h3 className="font-display text-[10px] tracking-[0.32em] text-white/40">{title}</h3>
            {children}
        </section>
    );
}

/** Ngăn kéo trượt từ cạnh màn hình (trên điện thoại thành tấm trượt từ dưới lên) */
export function Drawer({
    open,
    side,
    title,
    subtitle,
    onClose,
    children,
    actions,
    width = 380
}: {
    open: boolean;
    side: 'left' | 'right';
    title: string;
    subtitle?: ReactNode;
    onClose: () => void;
    children: ReactNode;
    actions?: ReactNode;
    width?: number;
}) {
    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose]);
    const mobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const hidden = mobile ? { y: '100%', x: 0 } : { x: side === 'left' ? -width - 40 : width + 40, y: 0 };
    return (
        <AnimatePresence>
            {open && (
                <motion.aside
                    role="dialog"
                    aria-label={title}
                    initial={hidden}
                    animate={{ x: 0, y: 0 }}
                    exit={hidden}
                    transition={{ type: 'spring', stiffness: 320, damping: 34 }}
                    className={`glass-strong nova-opaque fixed z-40 flex flex-col overflow-hidden max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[82dvh] max-sm:rounded-t-3xl sm:top-4 sm:bottom-4 sm:rounded-3xl ${
                        side === 'left' ? 'sm:left-4' : 'sm:right-4'
                    }`}
                    style={mobile ? undefined : { width }}
                >
                    <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
                        <div>
                            <h2 className="font-display text-[13px] tracking-[0.28em] text-white">{title}</h2>
                            {subtitle && <div className="mt-1 text-[12px] text-white/45">{subtitle}</div>}
                        </div>
                        <div className="flex items-center gap-1">
                            {actions}
                            <button className="icon-btn" onClick={onClose} aria-label="Đóng">
                                <X size={18} />
                            </button>
                        </div>
                    </header>
                    <div className="nova-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-6">{children}</div>
                </motion.aside>
            )}
        </AnimatePresence>
    );
}

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
    return (
        <span className="group relative inline-flex">
            {children}
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/85 px-2 py-1 text-[11px] text-white/85 opacity-0 transition-opacity delay-300 group-hover:opacity-100 max-sm:hidden">
                {text}
            </span>
        </span>
    );
}
