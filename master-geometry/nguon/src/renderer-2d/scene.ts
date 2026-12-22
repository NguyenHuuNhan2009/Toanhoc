// Mô hình cảnh (độc lập camera): chuyển tài liệu + giá trị tính được thành các phần tử vẽ trong không gian.
// Dùng chung cho lớp WebGL (mặt, khối tròn xoay), lớp SVG (nét, điểm, nhãn), ảnh xem trước và xuất SVG.

import { answerHidden } from '../problems/exercise';
import { COLORS } from '../geometry-core/doc';
import { recognize, fmtApprox, numWithUnit, withUnit } from '../geometry-core/exact';
import { templateHue } from '../solids/catalog';
import { planNet, netAt } from '../solids/net';
import { conicPoint } from '../geometry-core/evaluate';
import { bbox } from '../geometry-core/polyhedron';
import { newell, projectPointPlane } from '../geometry-core/primitives';
import type { Computed, ComputedMap, GeoDoc, Id, LocusShape, MeasureKind, PlaneVal, PolyhedronData, RevolveData, RoundData } from '../geometry-core/types';
import { add, addScaled, centroid, cross, dot, len, norm, planeBasis, rotateAround, scale, sub, type V3 } from '../geometry-core/vec3';
import { edges as polyEdges } from '../geometry-core/polyhedron';

export type DisplayMode = 'sgk' | 'glass' | 'solid' | 'wire';
export type HiddenStyle = 'dash' | 'hide' | 'solid';

export interface DisplayOpts {
    mode: DisplayMode;
    hidden: HiddenStyle;
    axes: boolean;
    grid: boolean;
    labels: boolean;
    measures: boolean;
    dark: boolean;
    /** chỉ hiện các bước dựng đầu tiên (Inspector từng bước) */
    stepLimit?: number;
    /** màu tô ép buộc (ảnh xem trước thư viện) */
    tint?: string | null;
    /** ảnh xem trước: không vẽ chấm đỉnh */
    thumb?: boolean;
}

export const DEFAULT_DISPLAY: DisplayOpts = { mode: 'glass', hidden: 'dash', axes: false, grid: true, labels: true, measures: true, dark: false };

export interface Palette {
    ink: string;
    inkSoft: string;
    paper: string;
    aux: string;
    axis: string;
    grid: string;
    label: string;
    select: string;
    hover: string;
    measure: string;
}

export function palette(dark: boolean, mode: DisplayMode): Palette {
    if (dark)
        return {
            ink: mode === 'sgk' ? '#eef2fa' : '#dfe7f5',
            inkSoft: '#9fb0cc',
            paper: '#172038',
            aux: '#b9adff',
            axis: '#8fa3c4',
            grid: '#2a3650',
            label: '#f1f5fd',
            select: '#ffb547',
            hover: '#7fd8be',
            measure: '#cabffc'
        };
    return {
        ink: mode === 'sgk' ? '#14161c' : '#1f2a44',
        inkSoft: '#5d6b86',
        paper: '#ffffff',
        aux: '#6c5ce0',
        axis: '#5a6884',
        grid: '#dde4ef',
        label: '#101522',
        select: '#e8890c',
        hover: '#16a37f',
        measure: '#6c5ce0'
    };
}

/** ánh xạ màu mặc định theo giao diện sáng/tối */
export function resolveColor(c: string | undefined, role: 'line' | 'point' | 'fill', pal: Palette, mode: DisplayMode): string {
    if (!c) return role === 'fill' ? '#8fb8de' : pal.ink;
    if (c === COLORS.line || c === COLORS.point) return pal.ink;
    if (c === COLORS.aux || c === COLORS.measure) return pal.aux;
    if (mode === 'sgk' && role !== 'fill' && (c === COLORS.circle || c === COLORS.vector)) return c;
    return c;
}

// ------------------------------------------------------------------ phần tử cảnh

export interface SFace {
    id: Id;
    pts: V3[];
    n: V3;
    color: string;
    opacity: number;
    role: 'solid' | 'plane' | 'polygon' | 'section' | 'net';
    selected?: boolean;
}
export interface SRound {
    id: Id;
    data: RoundData;
    color: string;
    opacity: number;
    selected?: boolean;
}
export interface SSphere {
    id: Id;
    c: V3;
    r: number;
    color: string;
    opacity: number;
    role: 'sphere' | 'locus';
    selected?: boolean;
}
export type SSurface =
    | { id: Id; kind: 'cylinder'; p: V3; d: V3; r: number; h0: number; h1: number; color: string; opacity: number }
    | { id: Id; kind: 'spheroid' | 'hyperboloid'; c: V3; axis: V3; a: number; b: number; color: string; opacity: number }
    | { id: Id; kind: 'revolve'; data: RevolveData; color: string; opacity: number; selected?: boolean };

export type LineRole = 'edge' | 'line' | 'aux' | 'axis' | 'vector' | 'measure' | 'curve' | 'plane' | 'silhouette' | 'section' | 'net' | 'locus' | 'grid';

export interface SLine {
    id: Id;
    pts: V3[];
    closed?: boolean;
    color: string;
    width: number;
    /** luôn nét đứt (do người dùng chọn) */
    dashed?: boolean;
    role: LineRole;
    arrow?: boolean;
    /** không kiểm tra che khuất */
    noOcc?: boolean;
    /** bỏ qua vật che là chính khối này (đường viền khối tròn xoay) */
    skipOcc?: Id;
    selected?: boolean;
    pickable?: boolean;
}
export interface SPoint {
    id: Id;
    p: V3;
    name: string;
    color: string;
    size: number;
    label: boolean;
    /** đẩy nhãn ra xa điểm này (tâm khối chứa đỉnh) */
    away?: V3;
    aux?: boolean;
    dot: boolean;
    selected?: boolean;
    draggable?: boolean;
}
export interface SText {
    id: Id;
    at: V3;
    text: string;
    color: string;
    role: 'measure' | 'plane' | 'axis' | 'locus' | 'note' | 'name';
    italic?: boolean;
}
export interface SMark {
    id: Id;
    type: 'right' | 'arc';
    at: V3;
    u: V3;
    v: V3;
    color: string;
    size: number;
}
export type Occluder =
    | { id: Id; type: 'poly'; faces: { pts: V3[]; n: V3; c: number; e1: V3; e2: V3; p2: [number, number][] }[]; min: V3; max: V3 }
    | { id: Id; type: 'round'; data: RoundData; min: V3; max: V3 }
    | { id: Id; type: 'revolve'; data: RevolveData; min: V3; max: V3 };

export interface SceneModel {
    faces: SFace[];
    rounds: SRound[];
    spheres: SSphere[];
    surfaces: SSurface[];
    lines: SLine[];
    points: SPoint[];
    texts: SText[];
    marks: SMark[];
    occ: Occluder[];
    bounds: { c: V3; R: number; min: V3; max: V3 };
    grid: { half: number; step: number } | null;
    pal: Palette;
}

// ------------------------------------------------------------------ tiện ích

const QUANTITY: Partial<Record<MeasureKind, string>> = { volume: 'V', area: 'S', surface: 'S', radius: 'R' };

export function fmtName(name: string): string {
    return name.replace(/'/g, '′');
}

/** số đo ghi trên hình: dạng chính xác nếu có (số gần đúng ghi ở bảng Lời giải), không thì số gần đúng kèm dấu ≈ */
export function measureValueText(c: Extract<Computed, { k: 'measure' }>, unitSymbol: string, decimals = 3): string {
    const r = c.result;
    if (!r.ok) return '—';
    if (r.dim === 0 && !r.pure) {
        const d = (r.value * 180) / Math.PI;
        const near = Math.round(d);
        return Math.abs(d - near) < 1e-7 ? `${near}°` : `≈ ${fmtApprox(d, 2, r.round)}°`;
    }
    const f = recognize(r.value, { allowPi: r.allowPi, mixed: true });
    if (f) {
        return withUnit(f, unitSymbol, r.dim).text;
    }
    return `≈ ${numWithUnit(fmtApprox(r.value, decimals, r.round), unitSymbol, r.dim)}`;
}

function sceneBounds(doc: GeoDoc, c: ComputedMap, ids: Id[]): { c: V3; R: number; min: V3; max: V3 } {
    const pts: V3[] = [];
    for (const id of ids) {
        const v = c[id];
        if (!v) continue;
        switch (v.k) {
            case 'point':
                pts.push(v.p);
                break;
            case 'solid':
                if (v.poly) pts.push(...v.poly.pts);
                if (v.round) pts.push(...roundExtents(v.round));
                if (v.revolve) pts.push(...revolveExtents(v.revolve));
                if (v.parts) for (const p of v.parts) pts.push(...p.pts);
                break;
            case 'polygon':
            case 'section':
            case 'curve':
                pts.push(...v.pts);
                break;
            case 'sphere':
                pts.push(addScaled(v.c, [1, 1, 1], v.r * 0.58), addScaled(v.c, [-1, -1, -1], v.r * 0.58));
                break;
            case 'circle':
                pts.push(addScaled(v.c, planeBasis(v.n)[0], v.r), addScaled(v.c, planeBasis(v.n)[0], -v.r), addScaled(v.c, planeBasis(v.n)[1], v.r), addScaled(v.c, planeBasis(v.n)[1], -v.r));
                break;
            case 'vector':
                pts.push(v.from, add(v.from, v.v));
                break;
            case 'line':
                if (v.kind === 'segment' && v.a && v.b) pts.push(v.a, v.b);
                break;
        }
    }
    void doc;
    if (!pts.length) return { c: [0, 0, 0], R: 3, min: [-3, -3, -3], max: [3, 3, 3] };
    const b = bbox(pts);
    return { c: b.center, R: Math.max(1, b.size / 2), min: b.min, max: b.max };
}

export function roundExtents(R: RoundData): V3[] {
    const [e1, e2] = planeBasis(R.axis);
    const out: V3[] = [];
    const ring = (c: V3, r: number) => {
        for (const [a, b] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1]
        ]) out.push(add(c, add(scale(e1, a * r), scale(e2, b * r))));
    };
    if (R.shape === 'sphere') {
        ring(R.c, R.r0);
        out.push(addScaled(R.c, R.axis, R.r0), addScaled(R.c, R.axis, -R.r0));
    } else if (R.shape === 'hemisphere') {
        ring(R.c, R.r0);
        out.push(addScaled(R.c, R.axis, R.r0));
    } else {
        ring(R.c, R.r0);
        const top = addScaled(R.c, R.axis, R.h);
        if (R.shape === 'cone') out.push(top);
        else ring(top, R.shape === 'tube' ? R.r0 : R.r1);
    }
    return out;
}

function revolveExtents(Rv: RevolveData): V3[] {
    const out: V3[] = [];
    for (const p of Rv.profile) for (let k = 0; k < 8; k++) out.push(rotateAround(p, Rv.axisP, Rv.axisD, (Rv.angle * k) / 8));
    return out;
}

function circlePts(c: V3, n: V3, r: number, N = 96, a0 = 0, a1 = Math.PI * 2): V3[] {
    const [e1, e2] = planeBasis(n);
    const out: V3[] = [];
    const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-9;
    const cnt = full ? N : Math.max(8, Math.ceil((N * Math.abs(a1 - a0)) / (Math.PI * 2)) + 1);
    for (let i = 0; i < cnt; i++) {
        const t = a0 + ((a1 - a0) * i) / (full ? N : cnt - 1);
        out.push(add(c, add(scale(e1, r * Math.cos(t)), scale(e2, r * Math.sin(t)))));
    }
    return out;
}

/** Miếng mặt phẳng hiển thị (hình chữ nhật trong cơ sở e1, e2 của mặt phẳng) */
export function planePatch(P: PlaneVal, bounds: { c: V3; R: number; min: V3; max: V3 }): V3[] {
    const o = projectPointPlane(bounds.c, P);
    const coords = (p: V3): [number, number] => {
        const q = sub(p, o);
        return [dot(q, P.e1), dot(q, P.e2)];
    };
    let u0 = Infinity,
        u1 = -Infinity,
        v0 = Infinity,
        v1 = -Infinity;
    const src: V3[] = [];
    if (P.pts && P.pts.length >= 2) src.push(...P.pts);
    else {
        const { min, max } = bounds;
        for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) src.push([x, y, z]);
    }
    for (const p of src) {
        const [u, v] = coords(projectPointPlane(p, P));
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v);
        v1 = Math.max(v1, v);
    }
    const mu = Math.max((u1 - u0) * 0.22, bounds.R * 0.18),
        mv = Math.max((v1 - v0) * 0.22, bounds.R * 0.18);
    u0 -= mu;
    u1 += mu;
    v0 -= mv;
    v1 += mv;
    const at = (u: number, v: number) => add(o, add(scale(P.e1, u), scale(P.e2, v)));
    return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
}

function lineClip(p: V3, d: V3, kind: 'line' | 'ray', bounds: { c: V3; R: number }): [V3, V3] {
    const dn = norm(d);
    const R = bounds.R * 1.7;
    // giao với mặt cầu bao
    const q = sub(p, bounds.c);
    const b = dot(q, dn),
        cc = dot(q, q) - R * R;
    let disc = b * b - cc;
    if (disc < 0) disc = 0;
    const s = Math.sqrt(disc);
    let t0 = -b - s,
        t1 = -b + s;
    if (t1 - t0 < bounds.R * 0.5) {
        t0 = -bounds.R;
        t1 = bounds.R;
    }
    if (kind === 'ray') {
        t0 = 0;
        t1 = Math.max(t1, bounds.R);
    }
    return [addScaled(p, dn, t0), addScaled(p, dn, t1)];
}

function polyOccluder(id: Id, P: PolyhedronData): Occluder {
    const faces = P.faces.map((f) => {
        const pts = f.map((i) => P.pts[i]);
        const n = norm(newell(pts));
        const c = dot(n, pts[0]);
        const [e1, e2] = planeBasis(n);
        const p2 = pts.map((p) => [dot(p, e1), dot(p, e2)] as [number, number]);
        return { pts, n, c, e1, e2, p2 };
    });
    const b = bbox(P.pts);
    return { id, type: 'poly', faces, min: b.min, max: b.max };
}

function shade(hex: string, k: number): string {
    const m = hex.replace('#', '');
    const n = parseInt(m.length === 3 ? m.replace(/(.)/g, '$1$1') : m, 16);
    let r = (n >> 16) & 255,
        g = (n >> 8) & 255,
        b = n & 255;
    const f = (x: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? x + (255 - x) * k : x * (1 + k))));
    r = f(r);
    g = f(g);
    b = f(b);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
export { shade };

// ------------------------------------------------------------------ dựng cảnh

export function buildScene(doc: GeoDoc, computed: ComputedMap, opts: DisplayOpts, selection: Set<Id> = new Set()): SceneModel {
    const pal = palette(opts.dark, opts.mode);
    const order = opts.stepLimit != null ? doc.order.slice(0, opts.stepLimit) : doc.order;
    const shown = order.filter((id) => doc.objects[id]?.visible && computed[id] && computed[id].k !== 'undef');
    const bounds = sceneBounds(doc, computed, shown);
    const S: SceneModel = { faces: [], rounds: [], spheres: [], surfaces: [], lines: [], points: [], texts: [], marks: [], occ: [], bounds, grid: null, pal };
    const sgk = opts.mode === 'sgk';
    const wire = opts.mode === 'wire';
    const faceOpacity = (o: number | undefined, role: SFace['role']) => {
        if (wire) return 0;
        if (opts.mode === 'solid') return role === 'plane' ? 0.35 : role === 'section' ? 0.9 : 0.94;
        if (sgk) return role === 'section' ? 0.45 : role === 'plane' ? 0.12 : opts.tint ? 0.28 : 0.05;
        return o ?? 0.22;
    };
    const sel = (id: Id) => selection.has(id);

    // khối đang khai triển: ẩn đỉnh/cạnh thành viên
    const unfolding = new Set<Id>();
    for (const id of shown) {
        const o = doc.objects[id];
        const v = computed[id];
        if (o.kind === 'solid' && v.k === 'solid' && v.poly && (o.style.unfold ?? 0) > 0.001) unfolding.add(id);
    }

    // tâm khối cho vị trí nhãn
    const solidCenter = new Map<Id, V3>();
    for (const id of shown) {
        const v = computed[id];
        if (v.k === 'solid') {
            if (v.poly) solidCenter.set(id, centroid(v.poly.pts));
            else if (v.round) solidCenter.set(id, v.round.shape === 'sphere' ? v.round.c : addScaled(v.round.c, v.round.axis, v.round.h / 2));
        } else if (v.k === 'polygon') solidCenter.set(id, centroid(v.pts));
    }

    for (const id of shown) {
        const o = doc.objects[id];
        const v = computed[id];
        if (o.group && unfolding.has(o.group)) continue;
        const st = o.style;
        const lineColor = resolveColor(st.color, 'line', pal, opts.mode);
        switch (v.k) {
            case 'point': {
                const away = o.group ? solidCenter.get(o.group) : undefined;
                const isVertex = o.def.type === 'vertex';
                S.points.push({
                    id,
                    p: v.p,
                    name: o.name,
                    color: resolveColor(st.color, 'point', pal, opts.mode),
                    size: st.size ?? (isVertex ? 3.2 : 4),
                    label: opts.labels && st.label !== false,
                    away,
                    aux: o.aux,
                    dot: !(opts.thumb && isVertex) && !(sgk && isVertex && !sel(id)),
                    selected: sel(id),
                    draggable: ['free', 'coords', 'onPath', 'ratio', 'vertex', 'onSurface'].includes(o.def.type)
                });
                break;
            }
            case 'line': {
                let a: V3, b: V3;
                if (v.kind === 'segment' && v.a && v.b) [a, b] = [v.a, v.b];
                else [a, b] = lineClip(v.p, v.d, v.kind === 'ray' ? 'ray' : 'line', bounds);
                const role: LineRole = o.group && doc.objects[o.group]?.kind === 'solid' ? (st.color === COLORS.aux ? 'aux' : 'edge') : st.color === COLORS.aux ? 'aux' : 'line';
                S.lines.push({ id, pts: [a, b], color: lineColor, width: st.width ?? (role === 'edge' ? 1.7 : 1.5), dashed: st.dashed, role, selected: sel(id), pickable: true });
                if (st.label && o.name) S.texts.push({ id, at: addScaled(b, sub(b, a), 0.04), text: o.name, color: lineColor, role: 'name', italic: true });
                break;
            }
            case 'vector': {
                const b = add(v.from, v.v);
                S.lines.push({ id, pts: [v.from, b], color: st.color ?? COLORS.vector, width: st.width ?? 2.2, role: 'vector', arrow: true, selected: sel(id), pickable: true, noOcc: true });
                if (opts.labels && st.label !== false) S.texts.push({ id, at: add(v.from, scale(v.v, 0.55)), text: `→${o.name}`, color: st.color ?? COLORS.vector, role: 'name', italic: true });
                break;
            }
            case 'plane': {
                const patch = planePatch(v, bounds);
                const color = st.color ?? COLORS.plane;
                S.faces.push({ id, pts: patch, n: v.n, color, opacity: faceOpacity(st.opacity, 'plane'), role: 'plane', selected: sel(id) });
                S.lines.push({ id, pts: patch, closed: true, color: shade(color, -0.35), width: 1, role: 'plane', selected: sel(id), pickable: true });
                if (opts.labels && st.label !== false) S.texts.push({ id, at: addScaled(patch[2], sub(patch[1], patch[2]), 0.12), text: o.name, color: shade(color, -0.45), role: 'plane', italic: true });
                break;
            }
            case 'polygon': {
                const color = st.color ?? COLORS.polygon;
                if (st.fill !== false) S.faces.push({ id, pts: v.pts, n: v.n, color, opacity: faceOpacity(st.opacity ?? 0.35, 'polygon'), role: 'polygon', selected: sel(id) });
                // cạnh của đa giác: chỉ vẽ nếu không có đoạn thẳng riêng (đa giác dựng từ điểm có sẵn)
                if (o.def.type === 'shape2d' || o.def.type === 'polygon') S.lines.push({ id, pts: v.pts, closed: true, color: o.def.type === 'shape2d' ? lineColor : shade(color, -0.4), width: o.def.type === 'shape2d' ? 1.7 : 1.1, role: 'edge', selected: sel(id), pickable: true });
                break;
            }
            case 'section': {
                if (v.pts.length >= 3) {
                    const color = st.color ?? COLORS.section;
                    S.faces.push({ id, pts: v.pts, n: norm(newell(v.pts)), color, opacity: faceOpacity(st.opacity ?? 0.55, 'section'), role: 'section', selected: sel(id) });
                    S.lines.push({ id, pts: v.pts, closed: !v.curve || v.curve.kind !== 'sampled' || true, color: shade(color, -0.5), width: 2, role: 'section', selected: sel(id), pickable: true });
                } else if (v.pts.length === 2) S.lines.push({ id, pts: v.pts, color: st.color ?? COLORS.section, width: 2.4, role: 'section', selected: sel(id), pickable: true });
                break;
            }
            case 'circle': {
                S.lines.push({ id, pts: circlePts(v.c, v.n, v.r), closed: true, color: st.color ?? COLORS.circle, width: st.width ?? 1.8, role: 'curve', dashed: st.dashed, selected: sel(id), pickable: true });
                break;
            }
            case 'sphere': {
                const color = st.color ?? COLORS.sphere;
                S.spheres.push({ id, c: v.c, r: v.r, color, opacity: wire ? 0 : faceOpacity(st.opacity ?? 0.18, 'polygon'), role: 'sphere', selected: sel(id) });
                // đường viền & xích đạo được tính theo góc nhìn (lớp SVG); ở đây thêm xích đạo
                S.lines.push({ id, pts: circlePts(v.c, [0, 0, 1], v.r), closed: true, color: shade(color, -0.45), width: 1, role: 'curve', noOcc: false, skipOcc: undefined, selected: sel(id), pickable: true });
                break;
            }
            case 'curve': {
                S.lines.push({ id, pts: v.pts, color: st.color ?? COLORS.locus, width: st.width ?? 2, role: 'curve', selected: sel(id), pickable: true });
                break;
            }
            case 'solid': {
                const own = st.color && st.color !== COLORS.solid ? st.color : undefined;
                const color = opts.tint || own || (o.def.type === 'template' && templateHue(o.def.key)) || COLORS.solid;
                if (v.poly) {
                    const unf = st.unfold ?? 0;
                    if (unf > 0.001) {
                        const plan = planNet(v.poly);
                        const facesPts = netAt(plan, unf);
                        facesPts.forEach((pts) => {
                            S.faces.push({ id, pts, n: norm(newell(pts)), color, opacity: Math.max(0.35, faceOpacity(st.opacity, 'solid')), role: 'net', selected: sel(id) });
                            S.lines.push({ id, pts, closed: true, color: pal.ink, width: 1.5, role: 'net', noOcc: true, selected: sel(id), pickable: true });
                        });
                    } else {
                        for (const f of v.poly.faces) {
                            const pts = f.map((i) => v.poly!.pts[i]);
                            S.faces.push({ id, pts, n: norm(newell(pts)), color, opacity: faceOpacity(st.opacity, 'solid'), role: 'solid', selected: sel(id) });
                        }
                        // khối không có đoạn thẳng cạnh riêng (bao lồi, cắt, ghép…): vẽ cạnh từ đa diện
                        const hasEdges = doc.order.some((x) => doc.objects[x]?.group === id && doc.objects[x].kind === 'segment');
                        if (!hasEdges) for (const [a, b] of polyEdges(v.poly)) S.lines.push({ id, pts: [v.poly.pts[a], v.poly.pts[b]], color: pal.ink, width: 1.6, role: 'edge', selected: sel(id), pickable: true });
                        S.occ.push(polyOccluder(id, v.poly));
                    }
                }
                if (v.parts && !v.poly) {
                    for (const part of v.parts) {
                        for (const f of part.faces) {
                            const pts = f.map((i) => part.pts[i]);
                            S.faces.push({ id, pts, n: norm(newell(pts)), color, opacity: faceOpacity(st.opacity, 'solid'), role: 'solid', selected: sel(id) });
                        }
                        for (const [a, b] of polyEdges(part)) S.lines.push({ id, pts: [part.pts[a], part.pts[b]], color: pal.ink, width: 1.6, role: 'edge', selected: sel(id), pickable: true });
                        S.occ.push(polyOccluder(id, part));
                    }
                }
                if (v.round) {
                    S.rounds.push({ id, data: v.round, color, opacity: wire ? 0 : faceOpacity(st.opacity, 'solid'), selected: sel(id) });
                    S.occ.push({ id, type: 'round', data: v.round, ...bbMinMax(roundExtents(v.round)) });
                    addRoundRims(S, id, v.round, pal.ink, sel(id));
                }
                if (v.revolve) {
                    S.surfaces.push({ id, kind: 'revolve', data: v.revolve, color, opacity: wire ? 0 : faceOpacity(st.opacity, 'solid'), selected: sel(id) });
                    addRevolveLines(S, id, v.revolve, pal.ink, sel(id));
                    if (Math.abs(v.revolve.angle - Math.PI * 2) < 1e-9 && v.revolve.volume != null) S.occ.push({ id, type: 'revolve', data: v.revolve, ...bbMinMax(revolveExtents(v.revolve)) });
                }
                break;
            }
            case 'locus': {
                addLocus(S, id, v.shape, st.color ?? COLORS.locus, st.opacity ?? 0.22, wire, sel(id), bounds);
                if (opts.labels) {
                    const at = locusAnchor(v.shape);
                    if (at) S.texts.push({ id, at, text: o.name, color: shade(st.color ?? COLORS.locus, -0.3), role: 'locus' });
                }
                break;
            }
            case 'measure': {
                // chế độ Thử sức: chưa giải thì không lộ đáp số hay nét dựng của lời giải
                if (!opts.measures || !v.result.ok || answerHidden(doc, id)) break;
                const r = v.result;
                const mc = pal.measure;
                for (const s of r.aux.segments) S.lines.push({ id, pts: [s.a, s.b], color: mc, width: 1.4, dashed: s.dashed, role: 'measure', selected: sel(id) });
                for (const p of r.aux.points) S.points.push({ id: `${id}:${p.label ?? ''}`, p: p.p, name: p.label ?? '', color: mc, size: 3.4, label: !!p.label && opts.labels, aux: true, dot: true });
                const sz = bounds.R * 0.07;
                for (const m of r.aux.rightAngles) S.marks.push({ id, type: 'right', at: m.at, u: m.u, v: m.v, color: mc, size: sz });
                for (const m of r.aux.arcs) S.marks.push({ id, type: 'arc', at: m.at, u: m.u, v: m.v, color: mc, size: sz * 2.4 });
                if (r.anchor && !r.tex && st.label !== false) {
                    // số đo góc nằm trong góc, sát cung như khi viết tay; không có cung thì ở điểm neo
                    const arc = r.dim === 0 ? r.aux.arcs[0] : undefined;
                    const mid = arc ? add(norm(arc.u), norm(arc.v)) : null;
                    const at = arc && mid && Math.hypot(...mid) > 0.2 ? add(arc.at, scale(norm(mid), sz * 3.7)) : r.anchor;
                    // độ dài nằm cạnh đoạn của nó nên chỉ ghi số; thể tích, diện tích, bán kính cần nói rõ là gì
                    const what = o.def.type === 'measure' ? QUANTITY[o.def.what] : undefined;
                    const val = measureValueText(v, doc.settings.unitSymbol, doc.settings.decimals);
                    S.texts.push({ id, at, text: what ? `${what} ${val.startsWith('≈') ? '' : '= '}${val}` : val, color: mc, role: 'measure' });
                }
                break;
            }
            case 'note': {
                if (v.at) S.texts.push({ id, at: v.at, text: v.text, color: pal.inkSoft, role: 'note' });
                break;
            }
            default:
                break;
        }
    }

    // trục tọa độ
    if (opts.axes) {
        const ext = Math.max(3, Math.abs(bounds.max[0]), Math.abs(bounds.max[1]), Math.abs(bounds.max[2]), Math.abs(bounds.min[0]) * 0.6, Math.abs(bounds.min[1]) * 0.6) * 1.25;
        const axes: [V3, string][] = [
            [[1, 0, 0], 'x'],
            [[0, 1, 0], 'y'],
            [[0, 0, 1], 'z']
        ];
        for (const [d, nm] of axes) {
            S.lines.push({ id: `axis:${nm}`, pts: [scale(d, -ext * 0.18), scale(d, ext)], color: pal.axis, width: 1.3, role: 'axis', arrow: true });
            S.texts.push({ id: `axis:${nm}`, at: scale(d, ext * 1.07), text: nm, color: pal.axis, role: 'axis', italic: true });
        }
        if (!shown.some((id) => doc.objects[id].name === 'O' && computed[id].k === 'point' && len((computed[id] as { p: V3 }).p) < 1e-9))
            S.texts.push({ id: 'axis:O', at: [0, 0, 0], text: 'O', color: pal.axis, role: 'axis', italic: true });
    }
    if (opts.grid) {
        const ext = Math.max(4, Math.abs(bounds.min[0]), Math.abs(bounds.max[0]), Math.abs(bounds.min[1]), Math.abs(bounds.max[1])) * 1.35;
        const step = ext > 24 ? 4 : ext > 12 ? 2 : 1;
        S.grid = { half: Math.ceil(ext / step) * step, step };
    }
    return S;
}

function bbMinMax(pts: V3[]): { min: V3; max: V3 } {
    const b = bbox(pts);
    return { min: b.min, max: b.max };
}

function addRoundRims(S: SceneModel, id: Id, R: RoundData, ink: string, selected: boolean) {
    const top = addScaled(R.c, R.axis, R.h);
    const L = (pts: V3[]) => S.lines.push({ id, pts, closed: true, color: ink, width: 1.6, role: 'edge', selected, pickable: true });
    switch (R.shape) {
        case 'cylinder':
            L(circlePts(R.c, R.axis, R.r0));
            L(circlePts(top, R.axis, R.r0));
            break;
        case 'frustum':
            L(circlePts(R.c, R.axis, R.r0));
            L(circlePts(top, R.axis, R.r1));
            break;
        case 'cone':
            L(circlePts(R.c, R.axis, R.r0));
            break;
        case 'tube':
            L(circlePts(R.c, R.axis, R.r0));
            L(circlePts(top, R.axis, R.r0));
            L(circlePts(R.c, R.axis, R.r1));
            L(circlePts(top, R.axis, R.r1));
            break;
        case 'sphere':
            S.lines.push({ id, pts: circlePts(R.c, R.axis, R.r0), closed: true, color: ink, width: 1.2, role: 'curve', selected, pickable: true });
            break;
        case 'hemisphere':
            L(circlePts(R.c, R.axis, R.r0));
            break;
    }
}

function addRevolveLines(S: SceneModel, id: Id, Rv: RevolveData, ink: string, selected: boolean) {
    const full = Math.abs(Rv.angle - Math.PI * 2) < 1e-9;
    const meridians = full ? [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2] : [0, Rv.angle];
    for (const a of meridians) {
        const pts = Rv.profile.map((p) => rotateAround(p, Rv.axisP, Rv.axisD, a));
        S.lines.push({ id, pts, closed: Rv.closed, color: ink, width: a === 0 || !full ? 1.6 : 0.9, role: a === 0 || !full ? 'edge' : 'curve', selected, pickable: true });
    }
    // vòng tròn vẽ bởi các đỉnh của biên dạng
    for (const p of Rv.profile) {
        const foot = addScaled(Rv.axisP, Rv.axisD, dot(sub(p, Rv.axisP), Rv.axisD));
        const r = len(sub(p, foot));
        if (r < 1e-9) continue;
        const e1 = norm(sub(p, foot));
        const e2 = cross(Rv.axisD, e1);
        const N = Math.max(8, Math.ceil((96 * Rv.angle) / (Math.PI * 2)));
        const pts: V3[] = [];
        for (let i = 0; i <= N; i++) {
            const t = (Rv.angle * i) / N;
            pts.push(add(foot, add(scale(e1, r * Math.cos(t)), scale(e2, r * Math.sin(t)))));
        }
        S.lines.push({ id, pts, closed: full, color: ink, width: 1.1, role: 'curve', selected, pickable: true });
    }
}

function addLocus(S: SceneModel, id: Id, sh: LocusShape, color: string, opacity: number, wire: boolean, selected: boolean, bounds: SceneModel['bounds']) {
    const L = (pts: V3[], closed = false) => S.lines.push({ id, pts, closed, color, width: 2.2, role: 'locus', selected, pickable: true, noOcc: false });
    switch (sh.type) {
        case 'polyline':
            L(sh.pts, sh.closed);
            break;
        case 'circle':
            L(circlePts(sh.c, sh.n, sh.r), true);
            break;
        case 'line': {
            const [a, b] = lineClip(sh.p, sh.d, 'line', bounds);
            L([a, b]);
            break;
        }
        case 'ellipse':
        case 'hyperbola': {
            if (sh.type === 'ellipse') {
                const pts: V3[] = [];
                for (let i = 0; i < 120; i++) pts.push(conicPoint(sh, (2 * Math.PI * i) / 120));
                L(pts, true);
            } else {
                const T = Math.acosh(Math.max(1.0001, (bounds.R * 1.6) / Math.max(sh.a, 1e-6)));
                for (const br of [1, -1]) {
                    const pts: V3[] = [];
                    for (let i = 0; i <= 80; i++) {
                        const t = -T + (2 * T * i) / 80;
                        pts.push(add(sh.c, add(scale(sh.u, br * sh.a * Math.cosh(t)), scale(sh.v, sh.b * Math.sinh(t)))));
                    }
                    L(pts);
                }
            }
            break;
        }
        case 'plane':
        case 'planes': {
            const planes = sh.type === 'plane' ? [sh.plane] : sh.planes;
            for (const P of planes) {
                const patch = planePatch(P, bounds);
                S.faces.push({ id, pts: patch, n: P.n, color, opacity: wire ? 0 : opacity, role: 'plane', selected });
                S.lines.push({ id, pts: patch, closed: true, color, width: 1.4, role: 'locus', selected, pickable: true });
            }
            break;
        }
        case 'sphere':
            S.spheres.push({ id, c: sh.c, r: sh.r, color, opacity: wire ? 0 : opacity, role: 'locus', selected });
            L(circlePts(sh.c, [0, 0, 1], sh.r), true);
            break;
        case 'cylinder': {
            const h = bounds.R * 1.4;
            S.surfaces.push({ id, kind: 'cylinder', p: sh.p, d: norm(sh.d), r: sh.r, h0: -h, h1: h, color, opacity: wire ? 0 : opacity });
            const d = norm(sh.d);
            const c0 = addScaled(sh.p, d, -h),
                c1 = addScaled(sh.p, d, h);
            L(circlePts(c0, d, sh.r), true);
            L(circlePts(c1, d, sh.r), true);
            const [e1, e2] = planeBasis(d);
            for (const k of [0, 1, 2, 3]) {
                const off = add(scale(e1, sh.r * Math.cos((k * Math.PI) / 2)), scale(e2, sh.r * Math.sin((k * Math.PI) / 2)));
                S.lines.push({ id, pts: [add(c0, off), add(c1, off)], color, width: 1, role: 'locus', selected });
            }
            break;
        }
        case 'spheroid':
        case 'hyperboloid': {
            S.surfaces.push({ id, kind: sh.type, c: sh.c, axis: sh.axis, a: sh.a, b: sh.b, color, opacity: wire ? 0 : opacity });
            if (sh.type === 'spheroid') {
                L(circlePts(sh.c, sh.axis, sh.b), true);
                const [e1] = planeBasis(sh.axis);
                const pts: V3[] = [];
                for (let i = 0; i < 120; i++) {
                    const t = (2 * Math.PI * i) / 120;
                    pts.push(add(sh.c, add(scale(sh.axis, sh.a * Math.cos(t)), scale(e1, sh.b * Math.sin(t)))));
                }
                L(pts, true);
            } else {
                L(circlePts(sh.c, sh.axis, sh.b), true);
            }
            break;
        }
        case 'empty':
            break;
    }
}

function locusAnchor(sh: LocusShape): V3 | null {
    switch (sh.type) {
        case 'polyline':
            return sh.pts[sh.pts.length - 1] ?? null;
        case 'circle':
            return addScaled(sh.c, planeBasis(sh.n)[0], sh.r);
        case 'sphere':
            return addScaled(sh.c, [0.6, 0.6, 0.5], sh.r);
        case 'line':
            return addScaled(sh.p, norm(sh.d), 1);
        case 'plane':
            return sh.plane.o;
        case 'ellipse':
            return addScaled(sh.c, sh.u, sh.a);
        default:
            return null;
    }
}
