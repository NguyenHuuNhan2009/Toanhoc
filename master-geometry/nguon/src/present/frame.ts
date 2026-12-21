// Một khung hình của trình chiếu: lấy cảnh đầy đủ (của các đối tượng đã có mặt) rồi
// vẽ dần cạnh, bật điểm, làm hiện mặt và chồng lớp tô sáng theo thời gian trong cảnh.

import { newell } from '../geometry-core/primitives';
import { add, len, norm, scale, sub, type V3 } from '../geometry-core/vec3';
import type { SceneModel } from '../renderer-2d/scene';
import type { BeatKind, Highlight, Shot } from './script';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const easeOutBack = (x: number) => {
    const c1 = 1.70158,
        c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

export type Progress = (kind: BeatKind, id: string) => number;

/** tiến độ hiện của từng (kiểu, đối tượng) tại thời điểm t của cảnh k */
export function progressAt(shots: Shot[], k: number, t: number): Progress {
    const cur = new Map<string, number>();
    for (const b of shots[k]?.beats ?? []) {
        const p = b.t1 > b.t0 ? clamp01((t - b.t0) / (b.t1 - b.t0)) : t >= b.t0 ? 1 : 0;
        for (const id of b.ids) {
            const key = `${b.kind}|${id}`;
            cur.set(key, Math.max(cur.get(key) ?? 0, p));
        }
    }
    const future = new Set<string>();
    for (let i = k + 1; i < shots.length; i++) for (const b of shots[i].beats) for (const id of b.ids) future.add(`${b.kind}|${id}`);
    return (kind, id) => {
        const key = `${kind}|${id}`;
        const c = cur.get(key);
        if (c != null) return c;
        return future.has(key) ? 0 : 1;
    };
}

/** cắt đường gấp khúc theo tỉ lệ độ dài p */
export function partialPolyline(pts: V3[], p: number): V3[] {
    if (p >= 1 || pts.length < 2) return pts;
    const seg: number[] = [];
    let total = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const l = len(sub(pts[i + 1], pts[i]));
        seg.push(l);
        total += l;
    }
    let want = total * p;
    const out: V3[] = [pts[0]];
    for (let i = 0; i < seg.length; i++) {
        if (want >= seg[i]) {
            out.push(pts[i + 1]);
            want -= seg[i];
        } else {
            if (seg[i] > 0) out.push(add(pts[i], scale(sub(pts[i + 1], pts[i]), want / seg[i])));
            break;
        }
    }
    return out;
}

const baseId = (id: string) => (id.includes(':') && !id.startsWith('axis:') ? id.slice(0, id.indexOf(':')) : id);

export interface FrameOpts {
    /** màu tô sáng */
    accent: string;
    /** màu tô mặt phẳng được nhấn (dịu hơn accent để không làm bẩn màu mặt khối) */
    plane?: string;
    /** cỡ ký hiệu góc vuông */
    markSize: number;
}

export function applyFrame(scene: SceneModel, prog: Progress, highlights: Highlight[], t: number, o: FrameOpts): SceneModel {
    // chỉ khối đã hiện (quá nửa) mới che nét: ở bước dựng đáy chưa có mặt nào nên cạnh đáy chưa bị vẽ nét đứt
    const occ = scene.occ.filter((oc) => prog('fade', baseId(oc.id)) >= 0.5);
    const S: SceneModel = { ...scene, occ, faces: [], rounds: [], spheres: [], surfaces: [], lines: [], points: [], texts: [], marks: [] };
    for (const l of scene.lines) {
        const p = easeInOut(prog('draw', baseId(l.id)));
        if (p <= 0.001) continue;
        if (p >= 0.999) S.lines.push(l);
        else S.lines.push({ ...l, pts: partialPolyline(l.closed ? [...l.pts, l.pts[0]] : l.pts, p), closed: false });
    }
    for (const pt of scene.points) {
        const p = prog('pop', baseId(pt.id));
        if (p <= 0.001) continue;
        S.points.push(p >= 0.999 ? pt : { ...pt, size: pt.size * Math.max(0.05, easeOutBack(p)), label: pt.label && p > 0.6 });
    }
    for (const f of scene.faces) {
        const p = prog('fade', baseId(f.id));
        if (p <= 0.001) continue;
        S.faces.push(p >= 0.999 ? f : { ...f, opacity: f.opacity * p });
    }
    for (const r of scene.rounds) {
        const p = prog('fade', r.id);
        if (p > 0.001) S.rounds.push(p >= 0.999 ? r : { ...r, opacity: r.opacity * p });
    }
    for (const s of scene.spheres) {
        const p = prog('fade', s.id);
        if (p > 0.001) S.spheres.push(p >= 0.999 ? s : { ...s, opacity: s.opacity * p });
    }
    for (const s of scene.surfaces) {
        const p = prog('fade', s.id);
        if (p > 0.001) S.surfaces.push(p >= 0.999 ? s : { ...s, opacity: s.opacity * p });
    }
    for (const x of scene.texts) {
        const p = x.role === 'measure' ? prog('label', baseId(x.id)) : prog('draw', baseId(x.id));
        if (p >= 0.5) S.texts.push(x);
    }
    for (const m of scene.marks) {
        if (prog('draw', baseId(m.id)) >= 0.999) S.marks.push(m);
    }

    // lớp tô sáng
    for (const h of highlights) {
        const p = clamp01((t - h.t0) / 0.6);
        if (p <= 0) continue;
        if (h.type === 'seg') S.lines.push({ id: 'present:hl', pts: partialPolyline([h.a, h.b], easeInOut(p)), color: o.accent, width: 3.4, role: 'measure' });
        else if (h.type === 'poly') S.faces.push({ id: 'present:hl', pts: h.pts, n: norm(newell(h.pts)), color: o.plane ?? o.accent, opacity: 0.24 * p, role: 'section' });
        else if (h.type === 'right' && p >= 0.6) S.marks.push({ id: 'present:hl', type: 'right', at: h.at, u: h.u, v: h.v, color: o.accent, size: o.markSize });
    }
    return S;
}
