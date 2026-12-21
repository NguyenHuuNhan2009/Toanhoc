// Trạng thái ứng dụng (Zustand): tài liệu hình học + lịch sử hoàn tác, lựa chọn, công cụ,
// camera, cài đặt hiển thị, giao diện.

import { create } from 'zustand';
import { evaluateDoc } from '../geometry-core/evaluate';
import { setTolerance } from '../geometry-core/tolerance';
import { emptyDoc, type ComputedMap, type GeoDoc, type Id } from '../geometry-core/types';
import { DEFAULT_CAMERA, type CameraState } from '../renderer-2d/camera';
import { DEFAULT_DISPLAY, type DisplayOpts } from '../renderer-2d/scene';
import type { Quality } from '../renderer-3d/threeLayer';

export type Screen = 'home' | 'studio' | 'builder' | 'report';
export type RightTab = 'props' | 'objects' | 'inspector' | 'coords' | 'axis' | 'locus' | 'problem';

export interface Toast {
    id: number;
    text: string;
    kind: 'info' | 'ok' | 'warn' | 'error';
}

export interface AskField {
    key: string;
    label: string;
    def: string;
    hint?: string;
}

export interface PendingAsk {
    title: string;
    fields: AskField[];
    onOk: (values: Record<string, string>) => void;
}

export interface ConfirmReq {
    title: string;
    text: string;
    ok: string;
    danger?: boolean;
    onOk: () => void;
}

interface HistoryEntry {
    doc: GeoDoc;
    label: string;
}

export interface AppState {
    screen: Screen;
    doc: GeoDoc;
    computed: ComputedMap;
    cycle: Id[];
    past: HistoryEntry[];
    future: HistoryEntry[];
    lastKey: string | null;
    lastLabel: string;
    projectId: string | null;
    saveState: 'idle' | 'dirty' | 'saving' | 'saved' | 'error';
    selection: Id[];
    hover: Id | null;
    tool: string;
    picks: Id[];
    ask: PendingAsk | null;
    confirm: ConfirmReq | null;
    cam: CameraState;
    /** yêu cầu căn khung (tăng số để kích hoạt) */
    fitTick: number;
    display: DisplayOpts;
    theme: 'light' | 'dark';
    quality: Quality;
    rightTab: RightTab;
    rightOpen: boolean;
    commandOpen: boolean;
    helpOpen: boolean;
    exportOpen: boolean;
    /** trình chiếu lời giải toàn màn hình */
    presentOpen: boolean;
    /** hộp chia sẻ liên kết + mã QR */
    shareOpen: boolean;
    toasts: Toast[];
    relationResult: { a: Id; b: Id } | null;
    animating: Id | null;
    webgl: boolean;

    go(s: Screen): void;
    commit(doc: GeoDoc, label: string, coalesce?: string): void;
    load(doc: GeoDoc, projectId: string | null): void;
    undo(): void;
    redo(): void;
    select(ids: Id[], additive?: boolean): void;
    setHover(id: Id | null): void;
    setTool(t: string): void;
    setPicks(p: Id[]): void;
    setCam(c: Partial<CameraState>): void;
    requestFit(): void;
    setDisplay(d: Partial<DisplayOpts>): void;
    setTheme(t: 'light' | 'dark'): void;
    setQuality(q: Quality): void;
    setRightTab(t: RightTab): void;
    set(p: Partial<AppState>): void;
    toast(text: string, kind?: Toast['kind']): void;
    dismissToast(id: number): void;
}

const MAX_HISTORY = 200;
let toastId = 1;

function evalAll(doc: GeoDoc) {
    setTolerance(doc.settings.tolerance);
    const r = evaluateDoc(doc);
    return { computed: r.computed, cycle: r.cycle };
}

function loadPrefs(): Partial<Pick<AppState, 'theme' | 'quality' | 'display'>> {
    try {
        const raw = localStorage.getItem('mg3d:prefs');
        if (!raw) return {};
        const p = JSON.parse(raw);
        return { theme: p.theme === 'dark' ? 'dark' : 'light', quality: ['low', 'medium', 'high'].includes(p.quality) ? p.quality : 'high', display: { ...DEFAULT_DISPLAY, ...(p.display ?? {}) } };
    } catch {
        return {};
    }
}

function savePrefs(s: AppState) {
    try {
        localStorage.setItem('mg3d:prefs', JSON.stringify({ theme: s.theme, quality: s.quality, display: { mode: s.display.mode, hidden: s.display.hidden, axes: s.display.axes, grid: s.display.grid, labels: s.display.labels, measures: s.display.measures } }));
    } catch {
        /* bỏ qua */
    }
}

const prefs = typeof localStorage !== 'undefined' ? loadPrefs() : {};
const initialDoc = emptyDoc();

export const useApp = create<AppState>((set, get) => ({
    screen: 'home',
    doc: initialDoc,
    ...evalAll(initialDoc),
    past: [],
    future: [],
    lastKey: null,
    lastLabel: '',
    projectId: null,
    saveState: 'idle',
    selection: [],
    hover: null,
    tool: 'select',
    picks: [],
    ask: null,
    confirm: null,
    cam: { ...DEFAULT_CAMERA },
    fitTick: 0,
    display: { ...DEFAULT_DISPLAY, ...(prefs.display ?? {}) },
    theme: prefs.theme ?? 'light',
    quality: prefs.quality ?? 'high',
    rightTab: 'props',
    rightOpen: true,
    commandOpen: false,
    helpOpen: false,
    exportOpen: false,
    presentOpen: false,
    shareOpen: false,
    toasts: [],
    relationResult: null,
    animating: null,
    webgl: true,

    go(s) {
        set({ screen: s });
        const hash = s === 'home' ? '#/' : `#/${s}`;
        if (typeof location !== 'undefined' && location.hash !== hash) history.pushState(null, '', hash);
    },
    commit(doc, label, coalesce) {
        const st = get();
        const ev = evalAll(doc);
        const coalesced = !!coalesce && st.lastKey === coalesce;
        const past = coalesced ? st.past : [...st.past, { doc: st.doc, label }].slice(-MAX_HISTORY);
        // loại bỏ lựa chọn trỏ tới đối tượng đã xoá
        const selection = st.selection.filter((id) => doc.objects[id]);
        set({ doc, ...ev, past, future: [], lastKey: coalesce ?? null, lastLabel: label, saveState: 'dirty', selection, picks: st.picks.filter((id) => doc.objects[id]) });
    },
    load(doc, projectId) {
        set({ doc, ...evalAll(doc), past: [], future: [], lastKey: null, projectId, saveState: projectId ? 'saved' : 'idle', selection: [], picks: [], tool: 'select', hover: null, relationResult: null });
    },
    undo() {
        const st = get();
        const prev = st.past[st.past.length - 1];
        if (!prev) return;
        set({ doc: prev.doc, ...evalAll(prev.doc), past: st.past.slice(0, -1), future: [{ doc: st.doc, label: prev.label }, ...st.future], lastKey: null, saveState: 'dirty', selection: st.selection.filter((id) => prev.doc.objects[id]) });
        get().toast(`Hoàn tác: ${prev.label}`, 'info');
    },
    redo() {
        const st = get();
        const next = st.future[0];
        if (!next) return;
        set({ doc: next.doc, ...evalAll(next.doc), past: [...st.past, { doc: st.doc, label: next.label }], future: st.future.slice(1), lastKey: null, saveState: 'dirty' });
        get().toast(`Làm lại: ${next.label}`, 'info');
    },
    select(ids, additive) {
        const cur = get().selection;
        if (additive) {
            const s = new Set(cur);
            for (const id of ids) s.has(id) ? s.delete(id) : s.add(id);
            set({ selection: [...s] });
        } else set({ selection: ids });
    },
    setHover(id) {
        if (get().hover !== id) set({ hover: id });
    },
    setTool(t) {
        set({ tool: t, picks: [], ask: null });
    },
    setPicks(p) {
        set({ picks: p });
    },
    setCam(c) {
        set({ cam: { ...get().cam, ...c } });
    },
    requestFit() {
        set({ fitTick: get().fitTick + 1 });
    },
    setDisplay(d) {
        set({ display: { ...get().display, ...d } });
        savePrefs(get());
    },
    setTheme(t) {
        set({ theme: t });
        savePrefs(get());
    },
    setQuality(q) {
        set({ quality: q });
        savePrefs(get());
    },
    setRightTab(t) {
        set({ rightTab: t, rightOpen: true });
    },
    set(p) {
        set(p);
    },
    toast(text, kind = 'info') {
        const id = toastId++;
        set({ toasts: [...get().toasts.slice(-3), { id, text, kind }] });
        setTimeout(() => get().dismissToast(id), kind === 'error' || kind === 'warn' ? 5200 : 2800);
    },
    dismissToast(id) {
        set({ toasts: get().toasts.filter((t) => t.id !== id) });
    }
}));

export const getApp = () => useApp.getState();
