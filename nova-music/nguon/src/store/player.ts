import { create } from 'zustand';
import type { PlayStatus, Track, TrackRuntime } from '../types';

const STORAGE_KEY = 'nova.playlist.v1';

export interface PlayerState {
    tracks: Track[];
    runtime: Record<string, TrackRuntime>;
    currentId: string | null;
    status: PlayStatus;
    /** thông điệp phụ khi đang tải ("Đang kết nối YouTube…") */
    loadingText: string | null;
    position: number;
    duration: number;
    buffering: boolean;
    micOn: boolean;
    /** đang khôi phục danh sách từ IndexedDB */
    restoring: boolean;
    /** đang đọc thông tin các file vừa thêm */
    importing: { done: number; total: number } | null;
}

export const usePlayer = create<PlayerState>(() => ({
    tracks: [],
    runtime: {},
    currentId: null,
    status: 'idle',
    loadingText: null,
    position: 0,
    duration: 0,
    buffering: false,
    micOn: false,
    restoring: true,
    importing: null
}));

export const setPlayer = (patch: Partial<PlayerState>) => usePlayer.setState(patch);

export function patchRuntime(id: string, patch: Partial<TrackRuntime>) {
    usePlayer.setState((s) => ({ runtime: { ...s.runtime, [id]: { ...s.runtime[id], ...patch } } }));
}

export function patchTrack(id: string, patch: Partial<Track>) {
    usePlayer.setState((s) => ({ tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
}

export const currentTrack = (s: PlayerState = usePlayer.getState()) =>
    s.currentId ? (s.tracks.find((t) => t.id === s.currentId) ?? null) : null;

/* ---------- lưu / khôi phục danh sách phát (LocalStorage) ---------- */

interface Saved {
    tracks: Track[];
    currentId: string | null;
    position: number;
}

export function loadSavedPlaylist(): Saved {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { tracks: [], currentId: null, position: 0 };
        const j = JSON.parse(raw) as Partial<Saved>;
        const tracks = Array.isArray(j.tracks)
            ? j.tracks.filter((t): t is Track => !!t && typeof t.id === 'string' && typeof t.kind === 'string')
            : [];
        return {
            tracks,
            currentId: tracks.some((t) => t.id === j.currentId) ? (j.currentId ?? null) : null,
            position: typeof j.position === 'number' ? j.position : 0
        };
    } catch {
        return { tracks: [], currentId: null, position: 0 };
    }
}

let saveTimer = 0;
export function savePlaylistSoon() {
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(savePlaylistNow, 300);
}

export function savePlaylistNow() {
    const s = usePlayer.getState();
    if (s.restoring) return;
    const data: Saved = { tracks: s.tracks, currentId: s.currentId, position: Math.floor(s.position) };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
        /* bộ nhớ đầy: bỏ qua */
    }
}
