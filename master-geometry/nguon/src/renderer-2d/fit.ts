// Căn khung: chọn tâm nhìn và khoảng cách để hình vừa khít khung ảnh.

import { add, addScaled, scale, type V3 } from '../geometry-core/vec3';
import { makeView, type CameraState } from './camera';
import { roundExtents, type SceneModel } from './scene';

export function scenePointsForFit(scene: SceneModel, includeAxes = true): V3[] {
    const pts: V3[] = [];
    for (const f of scene.faces) if (f.role !== 'plane') pts.push(...f.pts);
    for (const l of scene.lines) {
        if (l.role === 'line' || l.role === 'plane' || l.role === 'grid') continue;
        if (l.role === 'axis' && !includeAxes) continue;
        pts.push(...l.pts);
    }
    for (const p of scene.points) pts.push(p.p);
    for (const r of scene.rounds) pts.push(...roundExtents(r.data));
    for (const s of scene.spheres) for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as V3[]) pts.push(addScaled(s.c, d, s.r));
    if (!pts.length) pts.push(scene.bounds.min, scene.bounds.max);
    return pts;
}

/** phần khung nhìn bị các bảng nổi che: hình được căn vào phần còn thấy */
export interface Insets {
    left: number;
    right: number;
    top: number;
    bottom: number;
}
export const NO_INSETS: Insets = { left: 0, right: 0, top: 0, bottom: 0 };

export function fitToPoints(cam: CameraState, pts: V3[], w: number, h: number, pad = 0.1, inset: Insets = NO_INSETS): CameraState {
    const wv = Math.max(w * 0.25, w - inset.left - inset.right),
        hv = Math.max(h * 0.25, h - inset.top - inset.bottom);
    let c: CameraState = { ...cam };
    // tâm: trung bình hộp bao
    const min: V3 = [Infinity, Infinity, Infinity],
        max: V3 = [-Infinity, -Infinity, -Infinity];
    for (const p of pts)
        for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], p[i]);
            max[i] = Math.max(max[i], p[i]);
        }
    c.target = scale(add(min, max), 0.5);
    for (let iter = 0; iter < 3; iter++) {
        const v = makeView(c, w, h);
        let x0 = Infinity,
            x1 = -Infinity,
            y0 = Infinity,
            y1 = -Infinity;
        for (const p of pts) {
            const [x, y] = v.project(p);
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
        }
        const bw = Math.max(1, x1 - x0),
            bh = Math.max(1, y1 - y0);
        const k = Math.max(bw / (wv * (1 - 2 * pad)), bh / (hv * (1 - 2 * pad)));
        // dời tâm theo phương ngang/dọc màn hình
        const cx = (x0 + x1) / 2 - (inset.left + wv / 2),
            cy = (y0 + y1) / 2 - (inset.top + hv / 2);
        const unit = c.ortho ? v.s : v.focal / c.dist;
        c = { ...c, target: add(c.target, add(scale(v.r, cx / unit), scale(v.u, -cy / unit))), dist: c.dist * k };
    }
    return c;
}
