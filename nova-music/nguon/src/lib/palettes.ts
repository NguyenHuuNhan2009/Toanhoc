export interface PalettePreset {
    id: string;
    name: string;
    /** A: ánh sáng chính · B: màu phụ · C: điểm nhấn */
    colors: [string, string, string];
    /** màu sương mù / chân trời */
    fog: string;
}

/* Tông chủ đạo: đen sâu, teal tối, cyan điện tử, xanh neon, magenta điểm nhấn */
export const PALETTES: PalettePreset[] = [
    { id: 'nova', name: 'Nova Teal', colors: ['#19f0ff', '#2a6bff', '#ff2bd6'], fog: '#04161a' },
    { id: 'abyss', name: 'Vực thẳm', colors: ['#00e5c7', '#1b4dff', '#8b5cf6'], fog: '#031214' },
    { id: 'ultra', name: 'Cực tím', colors: ['#7c5cff', '#2d8bff', '#ff3db8'], fog: '#0a0718' },
    { id: 'ice', name: 'Băng', colors: ['#bff8ff', '#4fa8ff', '#9d7bff'], fog: '#06121c' },
    { id: 'matrix', name: 'Ma trận', colors: ['#3dffa0', '#00b3a4', '#d6ff3d'], fog: '#03140d' },
    { id: 'solar', name: 'Mặt trời đỏ', colors: ['#ff7a2b', '#ff2b6b', '#ffd23d'], fog: '#160806' }
];

export const DEFAULT_PALETTE = PALETTES[0];

export const paletteById = (id: string) => PALETTES.find((p) => p.id === id) ?? DEFAULT_PALETTE;

export function hexToRgb(hex: string): [number, number, number] {
    const h = hex.replace('#', '');
    const v = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export const rgbString = (hex: string) => hexToRgb(hex).join(' ');
