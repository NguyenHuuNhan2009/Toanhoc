import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error' | 'warn';

export interface Toast {
    id: number;
    kind: ToastKind;
    title: string;
    text?: string;
}

interface ToastStore {
    toasts: Toast[];
    push: (t: Omit<Toast, 'id'>, ms?: number) => number;
    dismiss: (id: number) => void;
}

let seq = 0;

export const useToasts = create<ToastStore>((set, get) => ({
    toasts: [],
    push: (t, ms = 4200) => {
        // gộp thông báo trùng lặp liên tiếp
        const dup = get().toasts.find((x) => x.title === t.title && x.text === t.text);
        if (dup) return dup.id;
        const id = ++seq;
        set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }));
        if (ms > 0) setTimeout(() => get().dismiss(id), ms);
        return id;
    },
    dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }))
}));

export const toast = {
    info: (title: string, text?: string, ms?: number) => useToasts.getState().push({ kind: 'info', title, text }, ms),
    success: (title: string, text?: string, ms?: number) => useToasts.getState().push({ kind: 'success', title, text }, ms),
    warn: (title: string, text?: string, ms?: number) => useToasts.getState().push({ kind: 'warn', title, text }, ms ?? 6000),
    error: (title: string, text?: string, ms?: number) => useToasts.getState().push({ kind: 'error', title, text }, ms ?? 6500)
};
