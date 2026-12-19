import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { useToasts, type ToastKind } from '../store/toasts';

const ICON: Record<ToastKind, typeof Info> = { info: Info, success: CircleCheck, warn: TriangleAlert, error: CircleAlert };
const TONE: Record<ToastKind, string> = {
    info: 'text-[rgb(var(--a))]',
    success: 'text-[rgb(var(--a))]',
    warn: 'text-amber-300',
    error: 'text-rose-400'
};

export function Toasts() {
    const toasts = useToasts((s) => s.toasts);
    const dismiss = useToasts((s) => s.dismiss);
    return (
        <div
            className="pointer-events-none fixed inset-x-0 top-[max(4.5rem,calc(env(safe-area-inset-top)+4rem))] z-[70] flex flex-col items-center gap-2 px-4 sm:items-end sm:px-6"
            aria-live="polite"
            role="status"
        >
            <AnimatePresence initial={false}>
                {toasts.map((t) => {
                    const Icon = ICON[t.kind];
                    return (
                        <motion.div
                            key={t.id}
                            layout
                            initial={{ opacity: 0, y: -10, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
                            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                            className="glass-strong nova-opaque pointer-events-auto flex w-full max-w-[360px] items-start gap-3 rounded-2xl px-4 py-3"
                            role={t.kind === 'error' ? 'alert' : undefined}
                        >
                            <Icon size={17} className={`mt-0.5 shrink-0 ${TONE[t.kind]}`} />
                            <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-medium text-white">{t.title}</p>
                                {t.text && <p className="mt-0.5 text-[12px] leading-snug text-white/55">{t.text}</p>}
                            </div>
                            <button className="-mr-1 shrink-0 rounded-md p-0.5 text-white/40 hover:text-white" aria-label="Đóng thông báo" onClick={() => dismiss(t.id)}>
                                <X size={14} />
                            </button>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
}
