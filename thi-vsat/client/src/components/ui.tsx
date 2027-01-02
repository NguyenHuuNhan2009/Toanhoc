import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import { cx } from '../lib/format.ts';

export function Spinner({ className, label }: { className?: string; label?: string }) {
    return (
        <span className={cx('inline-flex items-center gap-2 text-slate-500', className)} role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {label && <span className="text-sm">{label}</span>}
        </span>
    );
}

export function PageLoading({ label = 'Đang tải…' }: { label?: string }) {
    return (
        <div className="flex min-h-[40vh] items-center justify-center">
            <Spinner label={label} />
        </div>
    );
}

export function Alert({ kind = 'info', title, children, className }: { kind?: 'info' | 'success' | 'warning' | 'error'; title?: ReactNode; children?: ReactNode; className?: string }) {
    const styles = {
        info: 'border-brand-200 bg-brand-50 text-navy-800',
        success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
        warning: 'border-amber-200 bg-amber-50 text-amber-900',
        error: 'border-red-200 bg-red-50 text-red-900'
    }[kind];
    const Icon = { info: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle }[kind];
    return (
        <div className={cx('flex gap-3 rounded-md border px-3.5 py-3 text-sm', styles, className)} role={kind === 'error' ? 'alert' : undefined}>
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
                {title && <div className="font-semibold">{title}</div>}
                {children && <div className={cx(title ? 'mt-0.5' : '', 'leading-relaxed')}>{children}</div>}
            </div>
        </div>
    );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
    return (
        <Alert kind="error" title="Không tải được dữ liệu">
            <p>{message}</p>
            {onRetry && (
                <button className="btn-secondary btn-sm mt-2" onClick={onRetry}>
                    Thử lại
                </button>
            )}
        </Alert>
    );
}

export function Modal({
    open,
    onClose,
    title,
    children,
    footer,
    size = 'md',
    dismissible = true
}: {
    open: boolean;
    onClose: () => void;
    title: ReactNode;
    children: ReactNode;
    footer?: ReactNode;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    dismissible?: boolean;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const prev = document.activeElement as HTMLElement | null;
        const t = setTimeout(() => {
            const el = ref.current?.querySelector<HTMLElement>('[data-autofocus]') ?? ref.current?.querySelector<HTMLElement>('button, input, textarea, select');
            el?.focus();
        }, 30);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && dismissible) onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            clearTimeout(t);
            document.removeEventListener('keydown', onKey);
            prev?.focus?.();
        };
    }, [open, dismissible, onClose]);
    const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
    return (
        <AnimatePresence>
            {open && (
                <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
                    <div className="absolute inset-0 bg-navy-950/45" onClick={dismissible ? onClose : undefined} aria-hidden />
                    <motion.div
                        ref={ref}
                        role="dialog"
                        aria-modal="true"
                        className={cx('relative flex max-h-[92vh] w-full flex-col rounded-t-xl bg-white shadow-pop sm:rounded-xl', width)}
                        initial={{ y: 16, opacity: 0.6 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 10, opacity: 0 }}
                        transition={{ duration: 0.15 }}
                    >
                        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5">
                            <h2 className="text-base font-semibold text-navy-900">{title}</h2>
                            {dismissible && (
                                <button className="rounded p-1 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Đóng">
                                    <X className="size-5" />
                                </button>
                            )}
                        </div>
                        <div className="overflow-y-auto px-5 py-4">{children}</div>
                        {footer && <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-5 py-3 max-sm:[&>*]:w-full sm:flex-row sm:flex-wrap sm:justify-end">{footer}</div>}
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            {icon && <div className="mb-3 text-slate-400">{icon}</div>}
            <div className="font-medium text-slate-700">{title}</div>
            {children && <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>}
        </div>
    );
}

export function Stat({ label, value, hint, tone = 'default' }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'default' | 'good' | 'bad' | 'warn' | 'brand' }) {
    const color = { default: 'text-navy-900', good: 'text-emerald-700', bad: 'text-red-700', warn: 'text-flag-600', brand: 'text-brand-700' }[tone];
    return (
        <div className="card px-4 py-3">
            <div className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</div>
            <div className={cx('mt-1 text-2xl font-semibold tabular-nums', color)}>{value}</div>
            {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
        </div>
    );
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode; disabled?: boolean }) {
    return (
        <label className={cx('flex items-start gap-3', disabled ? 'opacity-60' : 'cursor-pointer')}>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={cx('relative mt-0.5 inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors', checked ? 'border-brand-600 bg-brand-600' : 'border-slate-300 bg-slate-200')}
            >
                <span className={cx('absolute top-0.5 size-3.5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-4' : 'translate-x-0.5')} />
            </button>
            <span className="text-sm">
                <span className="font-medium text-slate-700">{label}</span>
                {hint && <span className="block text-xs text-slate-500">{hint}</span>}
            </span>
        </label>
    );
}
