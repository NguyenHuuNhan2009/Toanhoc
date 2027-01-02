import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';
import { cx } from '../lib/format.ts';

type Kind = 'success' | 'error' | 'info' | 'warning';
interface ToastItem {
    id: number;
    kind: Kind;
    text: string;
}
const Ctx = createContext<(text: string, kind?: Kind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<ToastItem[]>([]);
    const push = useCallback((text: string, kind: Kind = 'success') => {
        const id = Date.now() + Math.random();
        setItems((x) => [...x.slice(-3), { id, kind, text }]);
        setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500);
    }, []);
    return (
        <Ctx.Provider value={push}>
            {children}
            <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
                <AnimatePresence>
                    {items.map((t) => {
                        const Icon = { success: CheckCircle2, error: XCircle, info: Info, warning: AlertTriangle }[t.kind];
                        return (
                            <motion.div
                                key={t.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className={cx(
                                    'pointer-events-auto flex items-start gap-2.5 rounded-md border bg-white px-3.5 py-2.5 text-sm shadow-pop',
                                    t.kind === 'error' ? 'border-red-200' : t.kind === 'warning' ? 'border-amber-200' : 'border-slate-200'
                                )}
                            >
                                <Icon className={cx('mt-0.5 size-4 shrink-0', { success: 'text-emerald-600', error: 'text-red-600', info: 'text-brand-600', warning: 'text-amber-600' }[t.kind])} />
                                <span className="text-slate-700">{t.text}</span>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </Ctx.Provider>
    );
}

export const useToast = () => useContext(Ctx);
