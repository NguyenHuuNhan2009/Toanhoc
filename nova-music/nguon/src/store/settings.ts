import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CameraMode, ModeId, Quality, RepeatMode } from '../types';

export interface Settings {
    mode: ModeId;
    favoriteMode: ModeId | null;
    paletteId: string;

    /* ---- bảng điều khiển nâng cao (mọi thay đổi áp dụng trực tiếp lên không gian 3D) ---- */
    /** số hạt, tính theo phần của mức tối đa cho thiết bị (0.05 … 1) */
    particleAmount: number;
    /** mật độ voxel (0.3 … 1.6) so với mức chuẩn của thiết bị */
    voxelDensity: number;
    terrainHeight: number; // 0.3 … 2
    bassSensitivity: number; // 0 … 1
    beatIntensity: number; // 0 … 2
    glowIntensity: number; // 0 … 2
    fogDensity: number; // 0.2 … 2.5
    cameraSpeed: number; // 0 … 2
    bloomIntensity: number; // 0 … 2.5

    cameraMode: CameraMode;
    autoRotate: boolean;
    quality: Quality;
    rememberFiles: boolean;

    volume: number;
    muted: boolean;
    shuffle: boolean;
    repeat: RepeatMode;
}

interface SettingsStore extends Settings {
    set: (patch: Partial<Settings>) => void;
    resetVisual: () => void;
}

export const visualDefaults = {
    particleAmount: 0.45,
    voxelDensity: 1,
    terrainHeight: 1,
    bassSensitivity: 0.55,
    beatIntensity: 1,
    glowIntensity: 1,
    fogDensity: 1,
    cameraSpeed: 1,
    bloomIntensity: 1
} satisfies Partial<Settings>;

const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const defaults: Settings = {
    mode: 'voxel',
    favoriteMode: null,
    paletteId: 'nova',
    ...visualDefaults,
    cameraSpeed: reducedMotion ? 0.35 : 1,
    cameraMode: 'cinematic',
    autoRotate: true,
    quality: 'auto',
    rememberFiles: true,
    volume: 0.8,
    muted: false,
    shuffle: false,
    repeat: 'all'
};

export const useSettings = create<SettingsStore>()(
    persist(
        (set) => ({
            ...defaults,
            set: (patch) => set(patch),
            resetVisual: () => set({ ...visualDefaults })
        }),
        {
            name: 'nova.settings.v2',
            version: 2,
            partialize: ({ set: _s, resetVisual: _r, ...rest }) => rest
        }
    )
);

// mở ứng dụng ở chế độ yêu thích nếu có
{
    const s = useSettings.getState();
    if (s.favoriteMode && s.favoriteMode !== s.mode) s.set({ mode: s.favoriteMode });
}
