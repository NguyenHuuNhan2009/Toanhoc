import type { ModeId } from '../../types';

export interface ModeInfo {
    id: ModeId;
    index: number;
    name: string;
    /** nhãn ngắn trên thanh chọn chế độ */
    short: string;
    tagline: string;
}

export const MODES: ModeInfo[] = [
    { id: 'voxel', index: 0, name: 'VOXEL WORLD', short: 'VOXEL', tagline: 'Thành phố khối lập phương vô tận' },
    { id: 'ocean', index: 1, name: 'DIGITAL OCEAN', short: 'OCEAN', tagline: 'Đại dương sóng năng lượng' },
    { id: 'storm', index: 2, name: 'PARTICLE STORM', short: 'STORM', tagline: 'Cơn bão hàng triệu điểm sáng' },
    { id: 'grid', index: 3, name: 'CYBER GRID', short: 'GRID', tagline: 'Không gian lưới điện tử' },
    { id: 'galaxy', index: 4, name: 'GALAXY FIELD', short: 'GALAXY', tagline: 'Thiên hà và bụi vũ trụ' },
    { id: 'crystal', index: 5, name: 'CRYSTAL MOUNTAIN', short: 'CRYSTAL', tagline: 'Những ngọn núi pha lê phát sáng' }
];

export const modeIndex = (id: ModeId) => MODES.find((m) => m.id === id)?.index ?? 0;

/** Thông số không gian theo từng chế độ; được nội suy mượt khi morph */
export interface ModeParams {
    fog: number; // hệ số sương mù
    floor: number; // độ hiện của mặt sàn
    grid: number; // độ sáng lưới sàn
    pulses: number; // đường năng lượng chạy trên sàn
    ceil: number; // trần lưới (Cyber Grid)
    stars: number;
    nebula: number;
    coreY: number;
    coreSize: number;
    coreLight: number;
    pillar: number; // cột sáng thể tích
    camDist: number;
    camHeight: number;
    targetY: number;
    flyHeight: number;
    flyRadius: number;
}

export const MODE_PARAMS: Record<ModeId, ModeParams> = {
    voxel: { fog: 1, floor: 1, grid: 0.22, pulses: 0.9, ceil: 0, stars: 0.15, nebula: 0, coreY: 7, coreSize: 1, coreLight: 1, pillar: 1, camDist: 40, camHeight: 15, targetY: 3, flyHeight: 15, flyRadius: 24 },
    ocean: { fog: 0.9, floor: 0, grid: 0, pulses: 0, ceil: 0, stars: 0.35, nebula: 0.15, coreY: 8, coreSize: 0.8, coreLight: 1.1, pillar: 0.7, camDist: 36, camHeight: 10, targetY: 3, flyHeight: 6, flyRadius: 22 },
    storm: { fog: 0.6, floor: 1, grid: 0.55, pulses: 0.45, ceil: 0, stars: 0.3, nebula: 0.1, coreY: 4, coreSize: 0.75, coreLight: 0.9, pillar: 0.45, camDist: 64, camHeight: 20, targetY: 14, flyHeight: 9, flyRadius: 34 },
    grid: { fog: 0.85, floor: 1, grid: 1, pulses: 1, ceil: 1, stars: 0, nebula: 0, coreY: 6, coreSize: 0.9, coreLight: 1, pillar: 0.8, camDist: 34, camHeight: 8, targetY: 4, flyHeight: 3, flyRadius: 20 },
    galaxy: { fog: 0.22, floor: 0, grid: 0, pulses: 0, ceil: 0, stars: 1, nebula: 1, coreY: 6, coreSize: 1.35, coreLight: 1.2, pillar: 0.12, camDist: 58, camHeight: 28, targetY: 6, flyHeight: 9, flyRadius: 30 },
    crystal: { fog: 0.75, floor: 0.55, grid: 0.12, pulses: 0.3, ceil: 0, stars: 0.6, nebula: 0.3, coreY: 7, coreSize: 0.9, coreLight: 1.15, pillar: 0.8, camDist: 46, camHeight: 15, targetY: 6, flyHeight: 14, flyRadius: 30 },
};

export function lerpParams(a: ModeParams, b: ModeParams, t: number, out: ModeParams): ModeParams {
    for (const k of Object.keys(a) as (keyof ModeParams)[]) out[k] = a[k] + (b[k] - a[k]) * t;
    return out;
}
