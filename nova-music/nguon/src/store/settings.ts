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

    /* ---- Smooth Beat Engine ---- */
    beatSensitivity: number; // 0 … 1: ngưỡng phát hiện beat
    attackSpeed: number; // 0 … 1
    releaseSpeed: number; // 0 … 1
    motionSmoothness: number; // 0 … 1
    bassIntensity: number; // 0 … 2: độ nâng địa hình theo bass
    waveSpeed: number; // 0.3 … 2: tốc độ lan sóng
    voxelElasticity: number; // 0 … 1
    cameraResponse: number; // 0 … 1.5
    glowResponse: number; // 0 … 2

    cameraMode: CameraMode;
    autoRotate: boolean;
    quality: Quality;
    rememberFiles: boolean;

    volume: number;
    muted: boolean;
    shuffle: boolean;
    repeat: RepeatMode;

    /* ---- âm thanh ---- */
    eqOn: boolean;
    /** mức tăng/giảm 5 dải 60 Hz · 250 Hz · 1 kHz · 4 kHz · 12 kHz (dB, ±12) */
    eqGains: number[];
    /** thời gian chuyển bài mượt khi hết bài (giây, 0 = tắt) */
    crossfade: number;

    /* ---- đạo diễn tự động: đổi không gian & góc camera theo đoạn nhạc ---- */
    autoDirector: boolean;

    /* ---- quay video ---- */
    recAspect: RecAspect;
    /** độ dài tối đa (giây, 0 = tự dừng) */
    recLength: number;
    recOverlay: boolean;

    /* ---- dò bài ---- */
    /** khoá ứng dụng AcoustID người dùng tự nhập (lưu trên máy này) */
    acoustidKey: string;
}

export type RecAspect = 'screen' | '16:9' | '9:16' | '1:1';

/* ---------------- preset EQ ---------------- */

export type EqPresetId = 'flat' | 'bass' | 'vocal' | 'edm' | 'warm';
export const EQ_PRESETS: Record<EqPresetId, { name: string; hint: string; gains: number[] }> = {
    flat: { name: 'Phẳng', hint: 'Giữ nguyên âm thanh gốc', gains: [0, 0, 0, 0, 0] },
    bass: { name: 'Tăng bass', hint: 'Bass dày, chắc — địa hình 3D nâng cao hơn theo', gains: [7, 4, 0, 0, 1] },
    vocal: { name: 'Giọng hát', hint: 'Giọng ca rõ và gần hơn, bớt ù tiếng trầm', gains: [-2, -1, 3, 4, 1] },
    edm: { name: 'EDM', hint: 'Bass mạnh, hi-hat sáng, giảm dải giữa', gains: [6, 2, -2, 2, 5] },
    warm: { name: 'Ấm', hint: 'Ấm và dịu tai, hợp lo-fi, acoustic, nghe lâu', gains: [3, 3, 0, -2, -5] }
};

export function matchEqPreset(gains: number[]): EqPresetId | null {
    for (const id of Object.keys(EQ_PRESETS) as EqPresetId[]) {
        if (EQ_PRESETS[id].gains.every((g, i) => Math.abs(g - (gains[i] ?? 0)) < 0.05)) return id;
    }
    return null;
}

interface SettingsStore extends Settings {
    set: (patch: Partial<Settings>) => void;
    resetVisual: () => void;
    applyMotionPreset: (id: MotionPresetId) => void;
}

/* ---------------- preset chuyển động ---------------- */

export type MotionKey =
    | 'beatSensitivity'
    | 'attackSpeed'
    | 'releaseSpeed'
    | 'motionSmoothness'
    | 'bassIntensity'
    | 'waveSpeed'
    | 'voxelElasticity'
    | 'cameraResponse'
    | 'glowResponse';
export type MotionSettings = Pick<Settings, MotionKey>;
export type MotionPresetId = 'soft' | 'balanced' | 'dynamic' | 'extreme';

export const MOTION_PRESETS: Record<MotionPresetId, { name: string; hint: string; values: MotionSettings }> = {
    soft: {
        name: 'SOFT',
        hint: 'Mềm mại, thư giãn — hợp piano, lo-fi, nhạc không lời',
        values: {
            beatSensitivity: 0.42,
            attackSpeed: 0.35,
            releaseSpeed: 0.2,
            motionSmoothness: 0.85,
            bassIntensity: 0.7,
            waveSpeed: 0.7,
            voxelElasticity: 0.15,
            cameraResponse: 0.3,
            glowResponse: 0.7
        }
    },
    balanced: {
        name: 'BALANCED',
        hint: 'Cân bằng, tự nhiên — hợp hầu hết thể loại',
        values: {
            beatSensitivity: 0.55,
            attackSpeed: 0.6,
            releaseSpeed: 0.4,
            motionSmoothness: 0.6,
            bassIntensity: 1,
            waveSpeed: 1,
            voxelElasticity: 0.35,
            cameraResponse: 0.7,
            glowResponse: 1
        }
    },
    dynamic: {
        name: 'DYNAMIC',
        hint: 'Năng lượng mạnh, phản ứng rõ — hợp pop, rock, hip-hop',
        values: {
            beatSensitivity: 0.64,
            attackSpeed: 0.78,
            releaseSpeed: 0.52,
            motionSmoothness: 0.42,
            bassIntensity: 1.3,
            waveSpeed: 1.25,
            voxelElasticity: 0.5,
            cameraResponse: 1,
            glowResponse: 1.3
        }
    },
    extreme: {
        name: 'EXTREME',
        hint: 'Hiệu ứng mạnh nhất — dành cho EDM, bass nặng',
        values: {
            beatSensitivity: 0.74,
            attackSpeed: 0.86,
            releaseSpeed: 0.62,
            motionSmoothness: 0.32,
            bassIntensity: 1.7,
            waveSpeed: 1.5,
            voxelElasticity: 0.5,
            cameraResponse: 1.35,
            glowResponse: 1.7
        }
    }
};

export const MOTION_KEYS = Object.keys(MOTION_PRESETS.balanced.values) as MotionKey[];

/** preset đang khớp với cài đặt hiện tại (null = tuỳ chỉnh) */
export function matchMotionPreset(s: MotionSettings): MotionPresetId | null {
    for (const id of Object.keys(MOTION_PRESETS) as MotionPresetId[]) {
        const v = MOTION_PRESETS[id].values;
        if (MOTION_KEYS.every((k) => Math.abs(v[k] - s[k]) < 0.005)) return id;
    }
    return null;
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
    bloomIntensity: 1,
    ...MOTION_PRESETS.balanced.values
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
    repeat: 'all',
    eqOn: false,
    eqGains: [0, 0, 0, 0, 0],
    crossfade: 3,
    autoDirector: false,
    recAspect: '16:9',
    recLength: 30,
    recOverlay: true,
    acoustidKey: ''
};

export const useSettings = create<SettingsStore>()(
    persist(
        (set) => ({
            ...defaults,
            set: (patch) => set(patch),
            resetVisual: () => set({ ...visualDefaults }),
            applyMotionPreset: (id) => set({ ...MOTION_PRESETS[id].values })
        }),
        {
            name: 'nova.settings.v2',
            version: 3,
            partialize: ({ set: _s, resetVisual: _r, applyMotionPreset: _a, ...rest }) => rest,
            // v2 → v3: thêm Smooth Beat Engine. Giữ nguyên mọi cài đặt cũ; độ nhạy beat lấy theo
            // "độ nhạy bass" cũ (trước đây một thanh trượt điều khiển cả hai).
            migrate: (persisted, version) => {
                const old = (persisted ?? {}) as Partial<Settings>;
                if (version < 3) {
                    return {
                        ...MOTION_PRESETS.balanced.values,
                        ...old,
                        beatSensitivity: old.bassSensitivity ?? MOTION_PRESETS.balanced.values.beatSensitivity
                    } as Settings;
                }
                return old as Settings;
            }
        }
    )
);

// mở ứng dụng ở chế độ yêu thích nếu có
{
    const s = useSettings.getState();
    if (s.favoriteMode && s.favoriteMode !== s.mode) s.set({ mode: s.favoriteMode });
}
