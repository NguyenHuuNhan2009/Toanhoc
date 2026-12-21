// Quỹ tích xác định bằng ĐỊNH LÝ / PHƯƠNG TRÌNH (không phải lấy mẫu).
// Mỗi điều kiện cho ra hình dạng chính xác, phương trình trong Oxyz và định lý làm căn cứ.

import { fmtNum } from '../geometry-core/exact';
import { lineSphere, makePlane, planePlane, planeSphere, signedDistPlane, scaleOf } from '../geometry-core/primitives';
import type { Computed, Id, LineVal, LocusCond, LocusShape, NumExpr, PlaneVal } from '../geometry-core/types';
import { add, addScaled, anyPerp, cross, dist, dot, len, lerp, mid, norm, scale, sub, type V3 } from '../geometry-core/vec3';
import { planeEquationLatex } from '../measurements/measure';

interface Getters {
    point: (id: Id) => V3;
    plane: (id: Id) => PlaneVal;
    line: (id: Id) => LineVal;
    num: (e: NumExpr) => number;
}

const n4 = (x: number) => fmtNum(x, 4);
const P3 = (p: V3) => `(${n4(p[0])}; ${n4(p[1])}; ${n4(p[2])})`;
const sq = (c: number, v: string) => {
    if (Math.abs(c) < 1e-12) return v + '^2';
    return `(${v} ${c > 0 ? '-' : '+'} ${n4(Math.abs(c))})^2`;
};
const sphereEq = (c: V3, r: number) => `${sq(c[0], 'x')} + ${sq(c[1], 'y')} + ${sq(c[2], 'z')} = ${n4(r * r)}`;

function loc(shape: LocusShape, name: string, equation: string, theorem: string): Computed {
    return { k: 'locus', shape, name, equation, theorem, sampled: false };
}
const empty = (why: string): Computed => loc({ type: 'empty' }, 'Quỹ tích rỗng', '—', why);

/** Giao một mặt cầu với mặt phẳng (quỹ tích trong mặt phẳng) */
function sphereInPlane(c: V3, r: number, P: PlaneVal, what: string): Computed {
    const s = planeSphere(P, c, r);
    if ('err' in s) return empty(`Trong mặt phẳng đã chọn không có điểm nào thỏa mãn (${what} không cắt mặt phẳng)`);
    if (s.r < 1e-9) return loc({ type: 'polyline', pts: [s.c] }, 'Một điểm', `M ${P3(s.c)}`, 'Mặt phẳng tiếp xúc mặt cầu: quỹ tích chỉ gồm một điểm');
    return loc({ type: 'circle', c: s.c, n: s.n, r: s.r }, `Đường tròn tâm ${P3(s.c)}, bán kính ${n4(s.r)}`, `Giao của ${what} với mặt phẳng`, '');
}

export function conditionLocus(cond: LocusCond, g: Getters): Computed {
    switch (cond.kind) {
        case 'fixedDistance': {
            const A = g.point(cond.a);
            const r = g.num(cond.r);
            if (!(r > 0)) return empty('Khoảng cách phải dương');
            if (cond.inPlane) {
                const res = sphereInPlane(A, r, g.plane(cond.inPlane), 'mặt cầu tâm A');
                if (res.k === 'locus') res.theorem = 'Tập hợp điểm cách A một khoảng r là mặt cầu S(A; r); trong mặt phẳng (P) là giao của S(A; r) với (P).';
                return res;
            }
            return loc({ type: 'sphere', c: A, r }, `Mặt cầu tâm A, bán kính ${n4(r)}`, sphereEq(A, r), 'Định nghĩa mặt cầu: tập hợp các điểm cách điểm cố định A một khoảng r không đổi.');
        }
        case 'equidistantPoints': {
            const A = g.point(cond.a),
                B = g.point(cond.b);
            if (dist(A, B) < 1e-12) return empty('A trùng B: mọi điểm đều thỏa mãn');
            const n = sub(B, A);
            const M = mid(A, B);
            const bis = makePlane(n, dot(n, M), M, [A, B]);
            if (cond.inPlane) {
                const P = g.plane(cond.inPlane);
                const r = planePlane(bis, P);
                if (r.rel === 'intersect') {
                    return loc(
                        { type: 'line', p: r.p, d: r.d },
                        'Đường trung trực của AB trong mặt phẳng đã chọn',
                        `Qua ${P3(r.p)}, chỉ phương ${P3(r.d)}`,
                        'MA = MB ⇔ M thuộc mặt phẳng trung trực của AB. Trong mặt phẳng (P), quỹ tích là giao tuyến của (P) với mặt phẳng trung trực — chính là đường trung trực của AB nếu A, B ∈ (P).'
                    );
                }
                if (r.rel === 'coincide') return loc({ type: 'plane', plane: P }, 'Toàn bộ mặt phẳng', planeEquationLatex(P), 'Mặt phẳng đã chọn trùng mặt phẳng trung trực của AB.');
                return empty('Mặt phẳng đã chọn song song với mặt phẳng trung trực của AB: không có điểm nào thỏa mãn');
            }
            return loc(
                { type: 'plane', plane: bis },
                'Mặt phẳng trung trực của AB',
                planeEquationLatex(bis),
                'MA = MB ⇔ MA² = MB² ⇔ (B − A)·M = (|B|² − |A|²)/2: mặt phẳng vuông góc AB tại trung điểm.'
            );
        }
        case 'equidistantPlanes': {
            const P = g.plane(cond.a),
                Q = g.plane(cond.b);
            const r = planePlane(P, Q);
            if (r.rel === 'coincide') return empty('Hai mặt phẳng trùng nhau: mọi điểm đều thỏa mãn');
            if (r.rel === 'parallel') {
                const sgn = dot(P.n, Q.n) > 0 ? 1 : -1;
                const mp = makePlane(P.n, (P.c + sgn * Q.c) / 2, lerp(P.o, Q.o, 0.5));
                return loc({ type: 'plane', plane: mp }, 'Mặt phẳng song song cách đều', planeEquationLatex(mp), 'Hai mặt phẳng song song: quỹ tích là mặt phẳng song song nằm chính giữa.');
            }
            const p1 = makePlane(add(P.n, Q.n), P.c + Q.c, r.p);
            const p2 = makePlane(sub(P.n, Q.n), P.c - Q.c, r.p);
            return loc({ type: 'planes', planes: [p1, p2] }, 'Hai mặt phẳng phân giác của các góc nhị diện', `${planeEquationLatex(p1)}\\ \\text{hoặc}\\ ${planeEquationLatex(p2)}`, '|d(M,(P))| = |d(M,(Q))| ⇔ (n₁·M − c₁) = ±(n₂·M − c₂) với pháp tuyến đơn vị.');
        }
        case 'distanceToLine': {
            const l = g.line(cond.line);
            const r = g.num(cond.r);
            if (!(r > 0)) return empty('Khoảng cách phải dương');
            return loc({ type: 'cylinder', p: l.p, d: norm(l.d), r }, `Mặt trụ trục ${'Δ'}, bán kính ${n4(r)}`, `d(M, Δ) = ${n4(r)}`, 'Tập hợp điểm cách đường thẳng Δ cố định một khoảng r là mặt trụ tròn xoay trục Δ, bán kính r.');
        }
        case 'sumDistances': {
            const A = g.point(cond.a),
                B = g.point(cond.b);
            const s = g.num(cond.s);
            const c = dist(A, B) / 2;
            const a = s / 2;
            if (a < c - 1e-12) return empty('MA + MB ≥ AB > tổng đã cho: không có điểm nào');
            if (Math.abs(a - c) <= 1e-12) return loc({ type: 'polyline', pts: [A, B] }, 'Đoạn thẳng AB', 'MA + MB = AB', 'Dấu bằng của bất đẳng thức tam giác: M thuộc đoạn AB.');
            const b = Math.sqrt(a * a - c * c);
            const C = mid(A, B);
            const u = c > 1e-12 ? norm(sub(B, A)) : [1, 0, 0] as V3;
            if (cond.inPlane) {
                const P = g.plane(cond.inPlane);
                const s3 = scaleOf(A, B);
                if (Math.abs(signedDistPlane(A, P)) > 1e-9 * s3 || Math.abs(signedDistPlane(B, P)) > 1e-9 * s3) return { k: 'undef', reason: 'Trong mặt phẳng: chỉ hỗ trợ khi A, B thuộc mặt phẳng đã chọn' };
                const v = norm(cross(P.n, u));
                return loc({ type: 'ellipse', c: C, u, v, a, b }, `Elip tiêu điểm A, B (a = ${n4(a)}, b = ${n4(b)})`, `\\dfrac{X^2}{${n4(a * a)}} + \\dfrac{Y^2}{${n4(b * b)}} = 1`, 'Định nghĩa elip: tổng khoảng cách tới hai tiêu điểm bằng 2a > AB. (X, Y là tọa độ trong hệ gắn với AB, gốc tại trung điểm.)');
            }
            return loc({ type: 'spheroid', c: C, axis: u, a, b }, `Mặt elipsoit tròn xoay tiêu điểm A, B`, `\\dfrac{X^2}{${n4(a * a)}} + \\dfrac{Y^2 + Z^2}{${n4(b * b)}} = 1`, 'Quay elip tiêu điểm A, B quanh trục AB.');
        }
        case 'diffDistances': {
            const A = g.point(cond.a),
                B = g.point(cond.b);
            const s = Math.abs(g.num(cond.s));
            const c = dist(A, B) / 2;
            const a = s / 2;
            if (a >= c - 1e-12) return empty('|MA − MB| ≤ AB: hiệu đã cho quá lớn (hoặc bằng AB: phần kéo dài của AB)');
            if (a < 1e-12) return conditionLocus({ kind: 'equidistantPoints', a: cond.a, b: cond.b, inPlane: cond.inPlane }, g);
            const b = Math.sqrt(c * c - a * a);
            const C = mid(A, B);
            const u = norm(sub(B, A));
            if (cond.inPlane) {
                const P = g.plane(cond.inPlane);
                const v = norm(cross(P.n, u));
                return loc({ type: 'hyperbola', c: C, u, v, a, b }, `Hypebol tiêu điểm A, B`, `\\dfrac{X^2}{${n4(a * a)}} - \\dfrac{Y^2}{${n4(b * b)}} = 1`, 'Định nghĩa hypebol: |MA − MB| = 2a < AB.');
            }
            return loc({ type: 'hyperboloid', c: C, axis: u, a, b }, 'Mặt hypeboloit hai tầng', `\\dfrac{X^2}{${n4(a * a)}} - \\dfrac{Y^2 + Z^2}{${n4(b * b)}} = 1`, 'Quay hypebol tiêu điểm A, B quanh trục AB.');
        }
        case 'ratioDistances': {
            const A = g.point(cond.a),
                B = g.point(cond.b);
            const k = g.num(cond.k);
            if (!(k > 0)) return empty('Tỉ số phải dương');
            if (Math.abs(k - 1) < 1e-12) return conditionLocus({ kind: 'equidistantPoints', a: cond.a, b: cond.b }, g);
            // MA = k MB ⇔ |M − A|² = k²|M − B|² → mặt cầu Apollonius
            const k2 = k * k;
            const C = scale(sub(scale(B, k2), A), 1 / (k2 - 1));
            const r = (k * dist(A, B)) / Math.abs(k2 - 1);
            return loc({ type: 'sphere', c: C, r }, `Mặt cầu Apollonius (k = ${n4(k)})`, sphereEq(C, r), 'MA = k·MB (k ≠ 1) ⇔ MA² − k²MB² = 0: phương trình mặt cầu.');
        }
        case 'rightAngle': {
            const A = g.point(cond.a),
                B = g.point(cond.b);
            const C = mid(A, B),
                r = dist(A, B) / 2;
            if (r < 1e-12) return empty('A trùng B');
            if (cond.inPlane) {
                const res = sphereInPlane(C, r, g.plane(cond.inPlane), 'mặt cầu đường kính AB');
                if (res.k === 'locus') res.theorem = 'Góc AMB vuông ⇔ M thuộc mặt cầu đường kính AB (trừ A, B); trong mặt phẳng: đường tròn đường kính AB.';
                return res;
            }
            return loc({ type: 'sphere', c: C, r }, 'Mặt cầu đường kính AB (bỏ A, B)', sphereEq(C, r), '\\overrightarrow{MA}·\\overrightarrow{MB} = 0 ⇔ |M − I|² = (AB/2)² với I là trung điểm AB.');
        }
    }
}

/** Kiểm tra lại điều kiện tại một số điểm của quỹ tích (đối chiếu số học). */
export function verifyLocus(cond: LocusCond, shape: LocusShape, g: Getters, samples = 24): { maxErr: number; tested: number } {
    const pts: V3[] = [];
    if (shape.type === 'sphere') {
        for (let i = 0; i < samples; i++) {
            const th = Math.acos(1 - (2 * (i + 0.5)) / samples),
                ph = i * 2.39996;
            pts.push(addScaled(shape.c, [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)], shape.r));
        }
    } else if (shape.type === 'circle') {
        const e1 = anyPerp(shape.n),
            e2 = cross(shape.n, e1);
        for (let i = 0; i < samples; i++) {
            const t = (2 * Math.PI * i) / samples;
            pts.push(add(shape.c, add(scale(e1, shape.r * Math.cos(t)), scale(e2, shape.r * Math.sin(t)))));
        }
    } else if (shape.type === 'line') {
        for (let i = 0; i < samples; i++) pts.push(addScaled(shape.p, norm(shape.d), (i - samples / 2) * 0.7));
    } else if (shape.type === 'plane') {
        for (let i = 0; i < samples; i++) pts.push(add(shape.plane.o, add(scale(shape.plane.e1, Math.cos(i) * i * 0.3), scale(shape.plane.e2, Math.sin(i * 1.7) * i * 0.3))));
    } else if (shape.type === 'ellipse' || shape.type === 'hyperbola') {
        for (let i = 0; i < samples; i++) {
            const t = i / samples;
            if (shape.type === 'ellipse') {
                const th = 2 * Math.PI * t;
                pts.push(add(shape.c, add(scale(shape.u, shape.a * Math.cos(th)), scale(shape.v, shape.b * Math.sin(th)))));
            } else {
                const tt = (t - 0.5) * 3;
                pts.push(add(shape.c, add(scale(shape.u, shape.a * Math.cosh(tt)), scale(shape.v, shape.b * Math.sinh(tt)))));
            }
        }
    } else if (shape.type === 'cylinder') {
        const e1 = anyPerp(shape.d),
            e2 = cross(shape.d, e1);
        for (let i = 0; i < samples; i++) pts.push(add(addScaled(shape.p, shape.d, i * 0.4 - 4), add(scale(e1, shape.r * Math.cos(i)), scale(e2, shape.r * Math.sin(i)))));
    }
    let maxErr = 0;
    for (const M of pts) {
        let err = 0;
        switch (cond.kind) {
            case 'fixedDistance':
                err = Math.abs(dist(M, g.point(cond.a)) - g.num(cond.r));
                break;
            case 'equidistantPoints':
                err = Math.abs(dist(M, g.point(cond.a)) - dist(M, g.point(cond.b)));
                break;
            case 'sumDistances':
                err = Math.abs(dist(M, g.point(cond.a)) + dist(M, g.point(cond.b)) - g.num(cond.s));
                break;
            case 'diffDistances':
                err = Math.abs(Math.abs(dist(M, g.point(cond.a)) - dist(M, g.point(cond.b))) - Math.abs(g.num(cond.s)));
                break;
            case 'ratioDistances':
                err = Math.abs(dist(M, g.point(cond.a)) - g.num(cond.k) * dist(M, g.point(cond.b)));
                break;
            case 'rightAngle': {
                const u = sub(g.point(cond.a), M),
                    v = sub(g.point(cond.b), M);
                err = len(u) > 1e-9 && len(v) > 1e-9 ? Math.abs(dot(u, v)) / (len(u) * len(v)) : 0;
                break;
            }
            case 'distanceToLine': {
                const l = g.line(cond.line);
                err = Math.abs(len(cross(sub(M, l.p), l.d)) / len(l.d) - g.num(cond.r));
                break;
            }
            case 'equidistantPlanes':
                err = Math.abs(Math.abs(signedDistPlane(M, g.plane(cond.a))) - Math.abs(signedDistPlane(M, g.plane(cond.b))));
                break;
        }
        maxErr = Math.max(maxErr, err);
    }
    return { maxErr, tested: pts.length };
}

export const LOCUS_LABELS: Record<LocusCond['kind'], string> = {
    fixedDistance: 'MA = r (khoảng cách tới điểm cố định không đổi)',
    equidistantPoints: 'MA = MB (cách đều hai điểm)',
    equidistantPlanes: 'Cách đều hai mặt phẳng',
    distanceToLine: 'Khoảng cách tới đường thẳng không đổi',
    sumDistances: 'MA + MB = 2a (tổng khoảng cách)',
    diffDistances: '|MA − MB| = 2a (hiệu khoảng cách)',
    ratioDistances: 'MA = k·MB (tỉ số khoảng cách)',
    rightAngle: 'Góc AMB vuông'
};

export { lineSphere };
