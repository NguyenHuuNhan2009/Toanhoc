// Thiết diện của khối tròn xoay với mặt phẳng.
// Trường hợp tính CHÍNH XÁC: cầu (đường tròn), trụ ⟂ trục (tròn), trụ ∥ trục (chữ nhật),
// trụ xiên không chạm đáy (elip), nón ⟂ trục (tròn), nón qua đỉnh (tam giác).
// Các trường hợp còn lại: biên được LẤY MẪU (ghi rõ là gần đúng); tên đường conic vẫn xác định
// chính xác bằng cách so sánh góc giữa mặt phẳng và trục với nửa góc ở đỉnh.

import { circlePoint, signedDistPlane } from '../geometry-core/primitives';
import { orientOutward, sectionConvex } from '../geometry-core/polyhedron';
import type { PlaneVal, PolyhedronData, RoundData, SectionVal } from '../geometry-core/types';
import { add, addScaled, cross, dot, len, norm, planeBasis, scale, sub, type V3 } from '../geometry-core/vec3';

const f = (x: number) => (Math.round(x * 1000) / 1000).toString().replace('.', ',');

/** Xấp xỉ khối tròn xoay bằng đa diện lồi mịn (để lấy mẫu thiết diện). */
export function roundToPoly(R: RoundData, segs = 256): PolyhedronData {
    const [e1, e2] = planeBasis(R.axis);
    const ring = (center: V3, r: number): V3[] => Array.from({ length: segs }, (_, i) => add(center, add(scale(e1, r * Math.cos((2 * Math.PI * i) / segs)), scale(e2, r * Math.sin((2 * Math.PI * i) / segs)))));
    if (R.shape === 'sphere' || R.shape === 'hemisphere') {
        const pts: V3[] = [];
        const faces: number[][] = [];
        const seg = 96;
        const rings = R.shape === 'sphere' ? 48 : 24;
        const lats: number[] = [];
        if (R.shape === 'sphere') for (let j = 1; j < rings; j++) lats.push(-Math.PI / 2 + (Math.PI * j) / rings);
        else for (let j = 0; j < rings; j++) lats.push((Math.PI / 2) * (j / rings));
        const ringsIdx = lats.map((lat) => {
            const rr = R.r0 * Math.cos(lat);
            const zc = addScaled(R.c, R.axis, R.r0 * Math.sin(lat));
            return Array.from({ length: seg }, (_, i) => {
                const t = (2 * Math.PI * i) / seg;
                pts.push(add(zc, add(scale(e1, rr * Math.cos(t)), scale(e2, rr * Math.sin(t)))));
                return pts.length - 1;
            });
        });
        const ti = pts.length;
        pts.push(addScaled(R.c, R.axis, R.r0));
        if (R.shape === 'sphere') {
            const bi = pts.length;
            pts.push(addScaled(R.c, R.axis, -R.r0));
            const r0 = ringsIdx[0];
            for (let i = 0; i < seg; i++) faces.push([r0[(i + 1) % seg], r0[i], bi]);
        } else faces.push([...ringsIdx[0]].reverse());
        for (let j = 0; j + 1 < ringsIdx.length; j++)
            for (let i = 0; i < seg; i++) faces.push([ringsIdx[j][i], ringsIdx[j][(i + 1) % seg], ringsIdx[j + 1][(i + 1) % seg], ringsIdx[j + 1][i]]);
        const last = ringsIdx[ringsIdx.length - 1];
        for (let i = 0; i < seg; i++) faces.push([last[i], last[(i + 1) % seg], ti]);
        return orientOutward({ pts, faces });
    }
    const c0 = R.c,
        c1 = addScaled(R.c, R.axis, R.h);
    const bottom = ring(c0, R.r0);
    if (R.shape === 'cone') {
        const pts = [...bottom, c1];
        const faces = [[...Array(segs).keys()].reverse(), ...Array.from({ length: segs }, (_, i) => [i, (i + 1) % segs, segs])];
        return orientOutward({ pts, faces });
    }
    const top = ring(c1, R.shape === 'frustum' ? R.r1 : R.r0);
    const pts = [...bottom, ...top];
    const faces = [[...Array(segs).keys()].reverse(), [...Array(segs).keys()].map((i) => i + segs), ...Array.from({ length: segs }, (_, i) => [i, (i + 1) % segs, segs + ((i + 1) % segs), segs + i])];
    return orientOutward({ pts, faces });
}

function circleSection(c: V3, n: V3, r: number, label: string): SectionVal {
    const pts = Array.from({ length: 128 }, (_, i) => circlePoint(c, n, r, (2 * Math.PI * i) / 128));
    return {
        k: 'section',
        pts,
        status: 'ok',
        message: `Thiết diện là ${label} bán kính ${f(r)}`,
        curve: { kind: 'circle', exact: true, name: `Đường tròn bán kính ${f(r)}`, area: Math.PI * r * r }
    };
}

function sampled(R: RoundData, P: PlaneVal, name: string): SectionVal {
    const poly = roundToPoly(R, 512);
    const s = sectionConvex(poly, P);
    if (s.pts.length < 3) return { k: 'section', pts: s.pts, status: s.status === 'ok' ? 'edge' : s.status, message: s.message };
    let area = 0;
    const o = s.pts[0];
    for (let i = 1; i + 1 < s.pts.length; i++) area += len(cross(sub(s.pts[i], o), sub(s.pts[i + 1], o))) / 2;
    return {
        k: 'section',
        pts: s.pts,
        status: 'ok',
        message: `Thiết diện: ${name}. Biên được lấy mẫu (512 đoạn) nên diện tích ≈ ${f(area)} là giá trị GẦN ĐÚNG`,
        curve: { kind: 'sampled', exact: false, name, area }
    };
}

export function roundSection(R: RoundData, P: PlaneVal): SectionVal {
    const n = P.n;
    const ax = norm(R.axis);
    const cosT = Math.abs(dot(n, ax));
    const empty: SectionVal = { k: 'section', pts: [], status: 'empty', message: 'Mặt phẳng không cắt khối' };
    if (R.shape === 'sphere' || R.shape === 'hemisphere') {
        const d = signedDistPlane(R.c, P);
        if (Math.abs(d) > R.r0 + 1e-12) return empty;
        if (Math.abs(Math.abs(d) - R.r0) <= 1e-9) return { k: 'section', pts: [addScaled(R.c, n, -d)], status: 'vertex', message: 'Mặt phẳng tiếp xúc mặt cầu: thiết diện suy biến thành một điểm' };
        if (R.shape === 'sphere') return circleSection(addScaled(R.c, n, -d), n, Math.sqrt(R.r0 * R.r0 - d * d), 'hình tròn');
        // bán cầu: chỉ chính xác khi mặt phẳng song song đáy
        if (cosT > 1 - 1e-12) {
            const z = dot(sub(addScaled(R.c, n, -d), R.c), ax);
            if (z < -1e-12 || z > R.r0) return empty;
            return circleSection(addScaled(R.c, ax, z), ax, Math.sqrt(R.r0 * R.r0 - z * z), 'hình tròn');
        }
        return sampled(R, P, 'một phần hình tròn giới hạn bởi dây cung trên mặt đáy');
    }
    // điểm giao của mặt phẳng với trục (nếu có)
    const c0 = R.c;
    const axisT = Math.abs(dot(n, ax)) > 1e-12 ? (P.c - dot(n, c0)) / dot(n, ax) : NaN;
    if (cosT > 1 - 1e-12) {
        // mặt phẳng vuông góc với trục
        if (!(axisT >= -1e-12 && axisT <= R.h + 1e-12)) return empty;
        const center = addScaled(c0, ax, axisT);
        if (R.shape === 'cylinder') return circleSection(center, ax, R.r0, 'hình tròn');
        if (R.shape === 'tube') {
            const pts = Array.from({ length: 128 }, (_, i) => circlePoint(center, ax, R.r0, (2 * Math.PI * i) / 128));
            return { k: 'section', pts, status: 'ok', message: `Thiết diện là hình vành khăn R = ${f(R.r0)}, r = ${f(R.r1)}`, curve: { kind: 'circle', exact: true, name: 'Hình vành khăn', area: Math.PI * (R.r0 ** 2 - R.r1 ** 2) } };
        }
        const r = R.shape === 'cone' ? R.r0 * (1 - axisT / R.h) : R.r0 + ((R.r1 - R.r0) * axisT) / R.h;
        if (r <= 1e-12) return { k: 'section', pts: [addScaled(c0, ax, R.h)], status: 'vertex', message: 'Mặt phẳng đi qua đỉnh nón và vuông góc trục: thiết diện là một điểm' };
        return circleSection(center, ax, r, 'hình tròn');
    }
    if (cosT < 1e-12) {
        // mặt phẳng song song với trục
        const d = Math.abs(signedDistPlane(c0, P));
        if (R.shape === 'cylinder' || R.shape === 'tube') {
            if (d >= R.r0) return d - R.r0 <= 1e-9 ? { k: 'section', pts: [], status: 'edge', message: 'Mặt phẳng tiếp xúc mặt trụ theo một đường sinh' } : empty;
            const w = 2 * Math.sqrt(R.r0 * R.r0 - d * d);
            const foot = addScaled(c0, n, -signedDistPlane(c0, P));
            const u = norm(cross(n, ax));
            const pts = [addScaled(foot, u, -w / 2), addScaled(foot, u, w / 2), addScaled(addScaled(foot, u, w / 2), ax, R.h), addScaled(addScaled(foot, u, -w / 2), ax, R.h)];
            if (R.shape === 'tube' && d < R.r1) return { k: 'section', pts, status: 'ok', message: 'Thiết diện gồm hai hình chữ nhật (ống trụ bị cắt dọc)', curve: { kind: 'rect', exact: true, name: 'Hai hình chữ nhật', area: (w - 2 * Math.sqrt(R.r1 * R.r1 - d * d)) * R.h } };
            return { k: 'section', pts, status: 'ok', message: `Thiết diện là hình chữ nhật ${f(w)} × ${f(R.h)}`, curve: { kind: 'rect', exact: true, name: `Hình chữ nhật ${f(w)} × ${f(R.h)}`, area: w * R.h } };
        }
        if (R.shape === 'cone' && d <= 1e-12) {
            // qua trục ⇒ qua đỉnh: tam giác cân
            const u = norm(cross(n, ax));
            const S = addScaled(c0, ax, R.h);
            const pts = [addScaled(c0, u, -R.r0), addScaled(c0, u, R.r0), S];
            return { k: 'section', pts, status: 'ok', message: `Thiết diện qua trục là tam giác cân đáy ${f(2 * R.r0)}, cao ${f(R.h)}`, curve: { kind: 'triangle', exact: true, name: 'Tam giác cân (thiết diện qua trục)', area: R.r0 * R.h } };
        }
    }
    if (R.shape === 'tube') return { k: 'section', pts: [], status: 'empty', message: 'Thiết diện xiên của ống trụ: chưa triển khai (chỉ hỗ trợ cắt vuông góc hoặc song song trục)' };
    if (R.shape === 'cylinder') {
        // elip chính xác nếu không chạm hai đáy
        const tanT = Math.sqrt(1 - cosT * cosT) / cosT;
        if (axisT - R.r0 * tanT >= -1e-12 && axisT + R.r0 * tanT <= R.h + 1e-12) {
            const a = R.r0 / cosT,
                b = R.r0;
            const center = addScaled(c0, ax, axisT);
            const v = norm(cross(n, ax)); // trục nhỏ
            const u = norm(cross(v, n)); // trục lớn
            const pts = Array.from({ length: 160 }, (_, i) => {
                const t = (2 * Math.PI * i) / 160;
                return add(center, add(scale(u, a * Math.cos(t)), scale(v, b * Math.sin(t))));
            });
            return { k: 'section', pts, status: 'ok', message: `Thiết diện là elip, bán trục lớn ${f(a)}, bán trục nhỏ ${f(b)}`, curve: { kind: 'ellipse', exact: true, name: `Elip a = ${f(a)}, b = ${f(b)}`, area: Math.PI * a * b } };
        }
        return sampled(R, P, 'một phần elip giới hạn bởi dây cung trên mặt đáy');
    }
    // nón / nón cụt: xác định loại conic
    const r0 = R.r0,
        rTop = R.shape === 'cone' ? 0 : R.r1;
    const alpha = Math.atan((r0 - rTop) / R.h); // nửa góc ở đỉnh
    const phi = Math.asin(Math.min(1, cosT)); // góc giữa trục và mặt phẳng
    let name: string;
    if (Math.abs(phi - alpha) < 1e-9) name = 'một phần parabol (mặt phẳng song song một đường sinh)';
    else if (phi > alpha) name = 'elip (hoặc phần elip nếu chạm đáy)';
    else name = 'một phần hypebol (mặt phẳng cắt cả hai “nửa” mặt nón kéo dài)';
    return sampled(R, P, name);
}
