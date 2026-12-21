// Sai số số học có kiểm soát.
// Phân biệt ba mức khi so sánh một đại lượng với 0:
//  - 'exact'     : trong sai số máy (≈ 1e-12 × thang đo) — xem như bằng tuyệt đối (do cấu hình/tính toán chính xác)
//  - 'tolerance' : trong dung sai người dùng cấu hình (mặc định 1e-9 × thang đo)
//  - 'near'      : chỉ gần đúng (≤ 1e-3 × thang đo) — thường do kéo tay; KHÔNG được kết luận là bằng
//  - 'no'        : khác 0

export const MACHINE_EPS = 1e-12;

export const tolerance = {
    /** dung sai tương đối người dùng chọn */
    eps: 1e-9,
    /** ngưỡng "gần đúng" để cảnh báo */
    near: 1e-3
};

export function setTolerance(eps: number) {
    if (Number.isFinite(eps) && eps > 0 && eps < 1e-2) tolerance.eps = eps;
}

export type ZeroClass = 'exact' | 'tolerance' | 'near' | 'no';

export function classifyZero(x: number, scale = 1): ZeroClass {
    const s = Math.max(1, Math.abs(scale));
    const a = Math.abs(x);
    if (a <= MACHINE_EPS * s * 64) return 'exact';
    if (a <= tolerance.eps * s) return 'tolerance';
    if (a <= tolerance.near * s) return 'near';
    return 'no';
}

/** Bằng 0 trong dung sai (exact hoặc tolerance). */
export const isZero = (x: number, scale = 1): boolean => {
    const c = classifyZero(x, scale);
    return c === 'exact' || c === 'tolerance';
};

export const approxEq = (a: number, b: number, scale?: number): boolean => isZero(a - b, scale ?? Math.max(Math.abs(a), Math.abs(b), 1));

export function zeroClassText(c: ZeroClass): string {
    switch (c) {
        case 'exact':
            return 'bằng trong sai số máy';
        case 'tolerance':
            return `bằng trong dung sai ${tolerance.eps.toExponential(0)}`;
        case 'near':
            return 'chỉ gần bằng (sai lệch nhỏ — có thể do kéo tay)';
        default:
            return 'khác';
    }
}
