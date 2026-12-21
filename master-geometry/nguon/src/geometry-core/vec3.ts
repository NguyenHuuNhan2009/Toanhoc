// Vectơ 3 chiều dạng bộ ba số [x, y, z] — đơn giản, tuần tự hoá JSON được, không cấp phát lớp.
// Quy ước toán học: trục Oz hướng lên.

export type V3 = [number, number, number];

export const v3 = (x = 0, y = 0, z = 0): V3 => [x, y, z];
export const ZERO: V3 = [0, 0, 0];
export const EX: V3 = [1, 0, 0];
export const EY: V3 = [0, 1, 0];
export const EZ: V3 = [0, 0, 1];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const neg = (a: V3): V3 => [-a[0], -a[1], -a[2]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
];
export const len2 = (a: V3): number => dot(a, a);
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const dist = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dist2 = (a: V3, b: V3): number => len2(sub(a, b));
export const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mid = (a: V3, b: V3): V3 => lerp(a, b, 0.5);
export const addScaled = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Tích hỗn tạp [a, b, c] = (a × b) · c */
export const triple = (a: V3, b: V3, c: V3): number => dot(cross(a, b), c);

export function norm(a: V3): V3 {
    const l = len(a);
    return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0];
}

export function centroid(pts: V3[]): V3 {
    const c: V3 = [0, 0, 0];
    if (!pts.length) return c;
    for (const p of pts) {
        c[0] += p[0];
        c[1] += p[1];
        c[2] += p[2];
    }
    return [c[0] / pts.length, c[1] / pts.length, c[2] / pts.length];
}

/** Một vectơ đơn vị vuông góc với n (ổn định số học). */
export function anyPerp(n: V3): V3 {
    const a = Math.abs(n[0]),
        b = Math.abs(n[1]),
        c = Math.abs(n[2]);
    const t: V3 = a <= b && a <= c ? EX : b <= c ? EY : EZ;
    return norm(cross(n, t));
}

/** Cơ sở trực chuẩn (e1, e2) của mặt phẳng có pháp tuyến n, ưu tiên e1 nằm ngang. */
export function planeBasis(n: V3): [V3, V3] {
    const nn = norm(n);
    let e1 = cross(EZ, nn);
    if (len(e1) < 1e-9) e1 = [1, 0, 0];
    e1 = norm(e1);
    const e2 = norm(cross(nn, e1));
    return [e1, e2];
}

/** Quay điểm p quanh trục đi qua o, phương k (đơn vị), góc theta (rad) — công thức Rodrigues. */
export function rotateAround(p: V3, o: V3, k: V3, theta: number): V3 {
    const v = sub(p, o);
    const c = Math.cos(theta),
        s = Math.sin(theta);
    const kv = cross(k, v);
    const kd = dot(k, v) * (1 - c);
    return [o[0] + v[0] * c + kv[0] * s + k[0] * kd, o[1] + v[1] * c + kv[1] * s + k[1] * kd, o[2] + v[2] * c + kv[2] * s + k[2] * kd];
}

/** Góc có hướng từ a tới b quanh trục k (đơn vị), trong (−π, π]. */
export function signedAngle(a: V3, b: V3, k: V3): number {
    return Math.atan2(dot(cross(a, b), k), dot(a, b));
}

/** Góc giữa hai vectơ, trong [0, π]. Dùng atan2 cho độ chính xác cao ở góc nhỏ/gần π. */
export function angleBetween(a: V3, b: V3): number {
    return Math.atan2(len(cross(a, b)), dot(a, b));
}

export const isFiniteV = (a: V3): boolean => Number.isFinite(a[0]) && Number.isFinite(a[1]) && Number.isFinite(a[2]);

export const fmtV = (a: V3, d = 3): string => `(${a.map((x) => +x.toFixed(d)).join('; ')})`;
