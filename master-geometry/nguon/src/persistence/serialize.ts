// Xuất / nhập dự án dạng JSON: lưu cấu trúc đối tượng, định nghĩa (tọa độ, ràng buộc, tham số),
// nhãn, màu sắc, trạng thái hiển thị, dữ kiện và cài đặt — không chỉ lưu ảnh.

import { topoSort } from '../geometry-core/graph';
import { DEFAULT_SETTINGS, type GeoDoc, type GeoObject, type Kind } from '../geometry-core/types';

export const FILE_KIND = 'master-geometry-3d';

export const KINDS: Kind[] = ['param', 'point', 'segment', 'line', 'ray', 'vector', 'plane', 'polygon', 'circle', 'sphere', 'solid', 'curve', 'section', 'locus', 'measure', 'note'];

const DEF_TYPES = new Set([
    'param', 'free', 'coords', 'vertex', 'midpoint', 'ratio', 'centroid', 'triCenter', 'onPath', 'onSurface', 'project', 'reflect', 'intersect', 'intersect3', 'translate', 'rotate', 'centerOf',
    'through', 'parallel', 'perpendicular', 'commonPerp', 'planeInter', 'lineCoords', 'triLine', 'projectLine', 'vec2', 'vecCoords', 'vecOp',
    'plane3', 'planeLinePoint', 'plane2Lines', 'planeParallel', 'planePerpLine', 'planePerpPlane', 'bisectorPlane', 'dihedralBisector', 'planeEq', 'axisPlane',
    'polygon', 'shape2d', 'circle3', 'circleCNR', 'triCircle', 'spherePlane', 'sphereCR', 'sphereCP', 'circumsphere', 'insphere',
    'template', 'polyhedron', 'hull', 'extrude', 'pyramidOn', 'revolve', 'clip', 'compose', 'curveParam', 'section', 'locusTrace', 'locusCond', 'measure', 'note'
]);

export function serializeDoc(doc: GeoDoc): string {
    return JSON.stringify({ kind: FILE_KIND, savedAt: new Date().toISOString(), doc }, null, 2);
}

export function parseDoc(text: string): GeoDoc | { error: string } {
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch {
        return { error: 'Tệp không phải JSON hợp lệ' };
    }
    const r = raw as { kind?: string; doc?: unknown };
    const d = (r && r.kind === FILE_KIND ? r.doc : raw) as Partial<GeoDoc> | undefined;
    if (!d || typeof d !== 'object') return { error: 'Thiếu dữ liệu dự án' };
    if (d.version !== 1) return { error: `Phiên bản dự án không hỗ trợ: ${String(d.version)}` };
    if (!d.objects || typeof d.objects !== 'object' || !Array.isArray(d.order)) return { error: 'Cấu trúc đối tượng không hợp lệ' };
    for (const [id, o] of Object.entries(d.objects as Record<string, GeoObject>)) {
        if (!o || o.id !== id) return { error: `Đối tượng ${id} không hợp lệ` };
        if (!KINDS.includes(o.kind)) return { error: `Loại đối tượng không hỗ trợ: ${String(o.kind)}` };
        if (!o.def || !DEF_TYPES.has(o.def.type)) return { error: `Phép dựng không hỗ trợ: ${String(o.def?.type)}` };
        if (typeof o.name !== 'string') return { error: `Đối tượng ${id} thiếu tên` };
    }
    const doc: GeoDoc = {
        version: 1,
        name: typeof d.name === 'string' ? d.name : 'Dự án',
        objects: d.objects as Record<string, GeoObject>,
        order: (d.order as string[]).filter((id) => (d.objects as Record<string, unknown>)[id]),
        nextId: typeof d.nextId === 'number' ? d.nextId : Object.keys(d.objects).length + 1,
        facts: Array.isArray(d.facts) ? d.facts : [],
        settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
        problem: d.problem,
        camera: d.camera
    };
    const ex = d.exercise;
    if (ex && typeof ex === 'object' && typeof ex.id === 'string' && (ex.level === 'VD' || ex.level === 'VDC')) {
        const ids = (xs: unknown) => (Array.isArray(xs) ? xs.filter((x): x is string => typeof x === 'string' && !!doc.objects[x]) : []);
        doc.exercise = {
            id: ex.id,
            level: ex.level,
            topics: Array.isArray(ex.topics) ? ex.topics.filter((t) => typeof t === 'string') : [],
            hint: typeof ex.hint === 'string' ? ex.hint : '',
            questions: ids(ex.questions).length ? ids(ex.questions) : ids(ex.hidden),
            hidden: ids(ex.hidden),
            solved: ids(ex.solved),
            tries: ex.tries && typeof ex.tries === 'object' ? Object.fromEntries(Object.entries(ex.tries).filter(([k, v]) => doc.objects[k] && typeof v === 'number')) : {},
            hintOpen: !!ex.hintOpen
        };
    }
    // đảm bảo nextId lớn hơn mọi id số
    for (const id of doc.order) {
        const m = id.match(/^o(\d+)$/);
        if (m) doc.nextId = Math.max(doc.nextId, Number(m[1]) + 1);
    }
    const { cycle } = topoSort(doc);
    if (cycle.length) return { error: `Dự án có chu trình phụ thuộc (${cycle.length} đối tượng): không thể mở` };
    return doc;
}
