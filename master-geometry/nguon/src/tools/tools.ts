// Công cụ dựng hình: mỗi công cụ là chuỗi bước chọn đối tượng (có kiểm tra loại) + phép dựng thật.
// Không có công cụ "giả": mọi công cụ ở đây đều tạo đối tượng có định nghĩa trong Geometry Engine.

import { addExtrude, DocDraft } from '../geometry-core/doc';
import { evaluate } from '../geometry-core/expr';
import type { Computed, ComputedMap, Def, GeoObject, Id, Kind, MeasureKind } from '../geometry-core/types';
import { pointInConvex } from '../geometry-core/polyhedron';
import { cross, dot, len, norm, sub, type V3 } from '../geometry-core/vec3';

export type Accept = 'point' | 'lineLike' | 'segment' | 'planeLike' | 'vector' | 'polygon' | 'solid' | 'polySolid' | 'sphere' | 'circle' | 'any' | 'pointLinePlane' | 'linePlane' | 'lineVector' | 'pointLine' | 'path' | 'centered' | 'measurable' | 'equation';

export interface ToolCtx {
    computed: ComputedMap;
    /** điểm 3D dưới con trỏ (nếu có) */
    hit?: V3 | null;
}

export interface AskSpec {
    key: string;
    label: string;
    def: string;
    hint?: string;
}

export interface ToolSpec {
    id: string;
    group: ToolGroup;
    label: string;
    icon: string;
    hint: string;
    steps?: { accept: Accept; prompt: string }[];
    multi?: { accept: Accept; min: number; prompt: string };
    ask?: AskSpec[];
    /** trả về id đối tượng mới, hoặc chuỗi lỗi */
    run?: (dr: DocDraft, refs: Id[], vals: Record<string, string>, ctx: ToolCtx) => Id[] | string;
    status?: 'beta';
    key?: string;
}

export type ToolGroup = 'select' | 'point' | 'line' | 'plane' | 'vector' | 'round' | 'solid' | 'measure' | 'check';

/** short: chữ dưới biểu tượng ở thanh công cụ */
export const GROUPS: { key: ToolGroup; label: string; short: string; icon: string }[] = [
    { key: 'select', label: 'Chọn & kéo', short: 'Chọn', icon: 'mouse-pointer-2' },
    { key: 'point', label: 'Điểm', short: 'Điểm', icon: 'circle-dot' },
    { key: 'line', label: 'Đường thẳng', short: 'Đường', icon: 'slash' },
    { key: 'plane', label: 'Mặt phẳng', short: 'Mặt', icon: 'square-dashed' },
    { key: 'vector', label: 'Vectơ', short: 'Vectơ', icon: 'move-up-right' },
    { key: 'round', label: 'Đường tròn & mặt cầu', short: 'Tròn', icon: 'circle' },
    { key: 'solid', label: 'Đa giác, khối & thiết diện', short: 'Khối', icon: 'box' },
    { key: 'measure', label: 'Đo đạc', short: 'Đo', icon: 'ruler' },
    { key: 'check', label: 'Kiểm tra quan hệ', short: 'Quan hệ', icon: 'list-checks' }
];

export function category(c: Computed | undefined): string {
    return c ? c.k : 'undef';
}

export function accepts(a: Accept, o: GeoObject | undefined, c: Computed | undefined): boolean {
    if (!o || !c || c.k === 'undef') return false;
    const isLine = c.k === 'line' || (c.k === 'locus' && c.shape.type === 'line');
    const isPlane = c.k === 'plane' || c.k === 'polygon' || (c.k === 'section' && c.pts.length >= 3) || (c.k === 'locus' && c.shape.type === 'plane');
    switch (a) {
        case 'point':
            return c.k === 'point';
        case 'lineLike':
            return isLine;
        case 'segment':
            return c.k === 'line' && c.kind === 'segment';
        case 'planeLike':
            return isPlane;
        case 'vector':
            return c.k === 'vector';
        case 'lineVector':
            return isLine || c.k === 'vector';
        case 'polygon':
            return c.k === 'polygon' || (c.k === 'section' && c.pts.length >= 3);
        case 'solid':
            return c.k === 'solid';
        case 'polySolid':
            return c.k === 'solid' && !!c.poly;
        case 'sphere':
            return c.k === 'sphere' || (c.k === 'solid' && !!c.round && c.round.shape === 'sphere');
        case 'circle':
            return c.k === 'circle';
        case 'pointLinePlane':
            return c.k === 'point' || isLine || isPlane || c.k === 'sphere' || c.k === 'solid' || c.k === 'vector';
        case 'linePlane':
            return isLine || isPlane;
        case 'pointLine':
            return c.k === 'point' || isLine || isPlane;
        case 'path':
            return isLine || c.k === 'circle' || c.k === 'polygon' || c.k === 'section' || c.k === 'curve' || c.k === 'locus';
        case 'centered':
            return c.k === 'circle' || c.k === 'sphere' || c.k === 'polygon' || c.k === 'section' || (c.k === 'solid' && !!c.poly);
        case 'measurable':
            return c.k === 'solid' || c.k === 'polygon' || c.k === 'section' || c.k === 'circle' || c.k === 'sphere' || (c.k === 'line' && c.kind === 'segment');
        case 'equation':
            return c.k === 'point' || isLine || isPlane || c.k === 'sphere';
        case 'any':
            return c.k !== 'measure' && c.k !== 'param' && c.k !== 'note';
    }
}

const N = (dr: DocDraft, id: Id) => dr.doc.objects[id]?.name ?? '?';

function num(s: string): number | string {
    const t = s.trim();
    if (!t) return 0;
    const n = Number(t.replace(',', '.'));
    if (Number.isFinite(n)) return n;
    evaluate(t, {}); // ném lỗi nếu cú pháp sai (biến tham số được kiểm tra khi tính)
    return t;
}
function numScope(s: string, dr: DocDraft): number | string {
    const t = s.trim();
    const n = Number(t.replace(',', '.'));
    if (Number.isFinite(n)) return n;
    const scope: Record<string, number> = {};
    for (const id of dr.doc.order) {
        const o = dr.doc.objects[id];
        if (o?.def.type === 'param') scope[o.name] = o.def.value;
    }
    evaluate(t, scope);
    return t;
}

/** Tên quen dùng trong sách: trung điểm M, N…; hình chiếu H, K…; giao điểm I, J…; trọng tâm G. */
const CONVENTIONAL: Record<string, string[]> = {
    midpoint: ['M', 'N', 'P', 'Q', 'E', 'F'],
    centroid: ['G', 'G′'],
    circumcenter: ['O', 'I'],
    incenter: ['I', 'J'],
    orthocenter: ['H'],
    project: ['H', 'K', 'L'],
    reflect: [],
    intersect: ['I', 'J', 'K'],
    intersect3: ['I', 'J'],
    centerOf: ['O', 'I']
};
const conventionalName = (dr: DocDraft, id: string) => CONVENTIONAL[id]?.map((n) => n.replace('′', "'")).find((n) => !dr.used.has(n));

const pointTool = (id: string, label: string, icon: string, hint: string, steps: ToolSpec['steps'], def: (refs: Id[], dr: DocDraft) => Def, kind: Kind = 'point'): ToolSpec => ({
    id,
    group: 'point',
    label,
    icon,
    hint,
    steps,
    run: (dr, refs) => [dr.add(kind, def(refs, dr), kind === 'point' ? { name: conventionalName(dr, id) } : {})]
});

const measureTool = (id: string, what: MeasureKind, label: string, icon: string, hint: string, steps: ToolSpec['steps']): ToolSpec => ({
    id,
    group: 'measure',
    label,
    icon,
    hint,
    steps,
    run: (dr, refs) => [dr.add('measure', { type: 'measure', what, refs }, { name: measureName(dr, what, refs) })]
});

export function measureName(dr: DocDraft, what: MeasureKind, refs: Id[], opts?: Record<string, unknown>): string {
    const n = refs.map((r) => N(dr, r));
    switch (what) {
        case 'distance':
            return `d(${n.join(', ')})`;
        case 'angle':
            return `(${n.join(', ')})`;
        case 'angle3':
            return `∠${n.join('')}`;
        case 'dihedral':
            return `[${n[2]}, ${n[0]}${n[1]}, ${n[3]}]`;
        case 'length':
            return n[0];
        case 'area':
            return `S(${n[0].replace(/^Thiết diện\s*/, '') || n[0]})`;
        case 'volume':
            return `V(${n[0]})`;
        case 'surface':
            return `${opts?.which === 'lateral' ? 'Sxq' : 'Stp'}(${n[0]})`;
        case 'radius':
            return `R(${n[0]})`;
        case 'ratio':
            return `V(${n[0]})/V(${n[1]})`;
        case 'equation':
            return `pt ${n[0]}`;
    }
}

export const TOOLS: ToolSpec[] = [
    // ---------------------------------------------------------------- chọn
    { id: 'select', group: 'select', label: 'Chọn / kéo điểm', icon: 'mouse-pointer-2', hint: 'Nhấn để chọn; kéo điểm tự do để di chuyển (Shift: theo phương đứng); kéo nền để xoay.', key: 'V' },
    // ---------------------------------------------------------------- điểm
    {
        id: 'point',
        group: 'point',
        label: 'Điểm',
        icon: 'circle-dot',
        hint: 'Nhấn vào nền: điểm tự do trên mặt Oxy. Nhấn lên đường/mặt phẳng/đa giác/mặt cầu: điểm thuộc đối tượng đó.',
        key: 'P'
    },
    pointTool('midpoint', 'Trung điểm', 'git-commit-horizontal', 'Chọn hai điểm (hoặc một đoạn thẳng).', [
        { accept: 'point', prompt: 'Chọn điểm thứ nhất' },
        { accept: 'point', prompt: 'Chọn điểm thứ hai' }
    ], (r) => ({ type: 'midpoint', a: r[0], b: r[1] })),
    {
        id: 'ratio',
        group: 'point',
        label: 'Điểm chia theo tỉ số',
        icon: 'split',
        hint: 'Chọn A, B rồi nhập k: điểm M với AM = k·AB (vectơ).',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm đầu A' },
            { accept: 'point', prompt: 'Chọn điểm cuối B' }
        ],
        ask: [{ key: 'k', label: 'Tỉ số k (AM = k·AB)', def: '1/3', hint: 'Có thể dùng biểu thức, ví dụ 2/3 hoặc tham số t' }],
        run: (dr, r, v) => [dr.add('point', { type: 'ratio', a: r[0], b: r[1], k: numScope(v.k, dr) })]
    },
    pointTool('centroid', 'Trọng tâm tam giác', 'triangle', 'Chọn ba đỉnh tam giác.', [
        { accept: 'point', prompt: 'Chọn đỉnh thứ nhất' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ hai' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ ba' }
    ], (r) => ({ type: 'centroid', pts: r })),
    pointTool('circumcenter', 'Tâm đường tròn ngoại tiếp', 'circle-dot', 'Chọn ba đỉnh tam giác.', [
        { accept: 'point', prompt: 'Chọn đỉnh thứ nhất' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ hai' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ ba' }
    ], (r) => ({ type: 'triCenter', which: 'circum', a: r[0], b: r[1], c: r[2] })),
    pointTool('incenter', 'Tâm đường tròn nội tiếp', 'circle-dot-dashed', 'Chọn ba đỉnh tam giác.', [
        { accept: 'point', prompt: 'Chọn đỉnh thứ nhất' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ hai' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ ba' }
    ], (r) => ({ type: 'triCenter', which: 'in', a: r[0], b: r[1], c: r[2] })),
    pointTool('orthocenter', 'Trực tâm', 'crosshair', 'Chọn ba đỉnh tam giác.', [
        { accept: 'point', prompt: 'Chọn đỉnh thứ nhất' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ hai' },
        { accept: 'point', prompt: 'Chọn đỉnh thứ ba' }
    ], (r) => ({ type: 'triCenter', which: 'ortho', a: r[0], b: r[1], c: r[2] })),
    pointTool('project', 'Hình chiếu vuông góc', 'arrow-down-to-line', 'Chọn điểm rồi chọn đường thẳng hoặc mặt phẳng.', [
        { accept: 'point', prompt: 'Chọn điểm cần chiếu' },
        { accept: 'linePlane', prompt: 'Chọn đường thẳng hoặc mặt phẳng' }
    ], (r) => ({ type: 'project', p: r[0], target: r[1] })),
    pointTool('reflect', 'Điểm đối xứng', 'flip-horizontal-2', 'Chọn điểm rồi chọn tâm/trục/mặt đối xứng.', [
        { accept: 'point', prompt: 'Chọn điểm' },
        { accept: 'pointLine', prompt: 'Chọn điểm, đường thẳng hoặc mặt phẳng đối xứng' }
    ], (r) => ({ type: 'reflect', p: r[0], across: r[1] })),
    pointTool('intersect', 'Giao điểm', 'x', 'Chọn hai đối tượng: đường–đường, đường–mặt phẳng, đường–mặt cầu, đường–đường tròn.', [
        { accept: 'pointLinePlane', prompt: 'Chọn đối tượng thứ nhất' },
        { accept: 'pointLinePlane', prompt: 'Chọn đối tượng thứ hai' }
    ], (r) => ({ type: 'intersect', a: r[0], b: r[1] })),
    pointTool('intersect3', 'Giao của ba mặt phẳng', 'combine', 'Chọn ba mặt phẳng.', [
        { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ nhất' },
        { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ hai' },
        { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ ba' }
    ], (r) => ({ type: 'intersect3', a: r[0], b: r[1], c: r[2] })),
    pointTool('centerOf', 'Tâm của hình', 'locate-fixed', 'Chọn đường tròn, mặt cầu, đa giác hoặc khối đa diện.', [{ accept: 'centered', prompt: 'Chọn hình' }], (r) => ({ type: 'centerOf', obj: r[0] })),
    {
        id: 'coordPoint',
        group: 'point',
        label: 'Điểm theo tọa độ',
        icon: 'map-pin',
        hint: 'Nhập tọa độ (có thể dùng biểu thức theo tham số).',
        ask: [
            { key: 'x', label: 'x', def: '1' },
            { key: 'y', label: 'y', def: '1' },
            { key: 'z', label: 'z', def: '1' }
        ],
        run: (dr, _r, v) => [dr.add('point', { type: 'coords', x: numScope(v.x, dr), y: numScope(v.y, dr), z: numScope(v.z, dr) })]
    },
    // ---------------------------------------------------------------- đường
    {
        id: 'segment',
        group: 'line',
        label: 'Đoạn thẳng',
        icon: 'minus',
        hint: 'Chọn hai điểm.',
        key: 'S',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm đầu' },
            { accept: 'point', prompt: 'Chọn điểm cuối' }
        ],
        run: (dr, r) => {
            if (r[0] === r[1]) return 'Hai điểm phải khác nhau';
            const ex = dr.segmentBetween(r[0], r[1]);
            if (ex) {
                dr.set(ex, { visible: true });
                return [ex];
            }
            return [dr.segment(r[0], r[1])];
        }
    },
    {
        id: 'line',
        group: 'line',
        label: 'Đường thẳng qua 2 điểm',
        icon: 'slash',
        hint: 'Chọn hai điểm.',
        key: 'L',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm thứ nhất' },
            { accept: 'point', prompt: 'Chọn điểm thứ hai' }
        ],
        run: (dr, r) => [dr.add('line', { type: 'through', a: r[0], b: r[1] }, { name: `${N(dr, r[0])}${N(dr, r[1])}` })]
    },
    {
        id: 'ray',
        group: 'line',
        label: 'Tia',
        icon: 'move-right',
        hint: 'Chọn gốc rồi một điểm trên tia.',
        steps: [
            { accept: 'point', prompt: 'Chọn gốc tia' },
            { accept: 'point', prompt: 'Chọn điểm trên tia' }
        ],
        run: (dr, r) => [dr.add('ray', { type: 'through', a: r[0], b: r[1] }, { name: `${N(dr, r[0])}${N(dr, r[1])}` })]
    },
    {
        id: 'parallel',
        group: 'line',
        label: 'Đường song song',
        icon: 'equal',
        hint: 'Chọn điểm rồi chọn đường thẳng/vectơ chuẩn.',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm mà đường thẳng đi qua' },
            { accept: 'lineVector', prompt: 'Chọn đường thẳng (hoặc vectơ) song song' }
        ],
        run: (dr, r) => [dr.add('line', { type: 'parallel', p: r[0], ref: r[1] })]
    },
    {
        id: 'perpendicular',
        group: 'line',
        label: 'Đường vuông góc',
        icon: 'square-dashed-bottom',
        hint: 'Chọn điểm rồi chọn đường thẳng (đường vuông góc cắt) hoặc mặt phẳng (đường ⟂ mặt phẳng).',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm' },
            { accept: 'linePlane', prompt: 'Chọn đường thẳng hoặc mặt phẳng' }
        ],
        run: (dr, r) => [dr.add('line', { type: 'perpendicular', p: r[0], ref: r[1] })]
    },
    ...(['median', 'altitude', 'bisector'] as const).map(
        (which): ToolSpec => ({
            id: which,
            group: 'line',
            label: which === 'median' ? 'Đường trung tuyến' : which === 'altitude' ? 'Đường cao tam giác' : 'Đường phân giác',
            icon: which === 'median' ? 'git-fork' : which === 'altitude' ? 'arrow-down-to-line' : 'divide',
            hint: 'Chọn đỉnh xuất phát, rồi hai đỉnh còn lại của tam giác.',
            steps: [
                { accept: 'point', prompt: 'Chọn đỉnh xuất phát' },
                { accept: 'point', prompt: 'Chọn đỉnh thứ hai' },
                { accept: 'point', prompt: 'Chọn đỉnh thứ ba' }
            ],
            run: (dr, r) => [dr.add('segment', { type: 'triLine', which, a: r[0], b: r[1], c: r[2] })]
        })
    ),
    {
        id: 'commonPerp',
        group: 'line',
        label: 'Đoạn vuông góc chung',
        icon: 'between-horizontal-start',
        hint: 'Chọn hai đường thẳng chéo nhau.',
        steps: [
            { accept: 'lineLike', prompt: 'Chọn đường thẳng thứ nhất' },
            { accept: 'lineLike', prompt: 'Chọn đường thẳng thứ hai' }
        ],
        run: (dr, r) => [dr.add('segment', { type: 'commonPerp', a: r[0], b: r[1] }, { style: { color: '#7c6ce0' } })]
    },
    {
        id: 'planeInter',
        group: 'line',
        label: 'Giao tuyến hai mặt phẳng',
        icon: 'split',
        hint: 'Chọn hai mặt phẳng.',
        steps: [
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ nhất' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ hai' }
        ],
        run: (dr, r) => [dr.add('line', { type: 'planeInter', a: r[0], b: r[1] })]
    },
    {
        id: 'projectLine',
        group: 'line',
        label: 'Hình chiếu đường lên mặt',
        icon: 'arrow-down-to-line',
        hint: 'Chọn đường thẳng rồi chọn mặt phẳng.',
        steps: [
            { accept: 'lineLike', prompt: 'Chọn đường thẳng' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng' }
        ],
        run: (dr, r) => [dr.add('line', { type: 'projectLine', line: r[0], plane: r[1] }, { style: { dashed: true } })]
    },
    // ---------------------------------------------------------------- mặt phẳng
    {
        id: 'plane3',
        group: 'plane',
        label: 'Mặt phẳng qua 3 điểm',
        icon: 'triangle',
        hint: 'Chọn ba điểm không thẳng hàng.',
        key: 'M',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm thứ nhất' },
            { accept: 'point', prompt: 'Chọn điểm thứ hai' },
            { accept: 'point', prompt: 'Chọn điểm thứ ba' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'plane3', a: r[0], b: r[1], c: r[2] }, { name: `(${r.map((x) => N(dr, x)).join('')})` })]
    },
    {
        id: 'planeLinePoint',
        group: 'plane',
        label: 'Mặt phẳng chứa đường và điểm',
        icon: 'square-dashed',
        hint: 'Chọn đường thẳng rồi chọn một điểm ngoài đường.',
        steps: [
            { accept: 'lineLike', prompt: 'Chọn đường thẳng' },
            { accept: 'point', prompt: 'Chọn điểm' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'planeLinePoint', line: r[0], p: r[1] })]
    },
    {
        id: 'plane2Lines',
        group: 'plane',
        label: 'Mặt phẳng chứa hai đường',
        icon: 'square-dashed',
        hint: 'Chọn hai đường thẳng cắt nhau hoặc song song.',
        steps: [
            { accept: 'lineLike', prompt: 'Chọn đường thẳng thứ nhất' },
            { accept: 'lineLike', prompt: 'Chọn đường thẳng thứ hai' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'plane2Lines', a: r[0], b: r[1] })]
    },
    {
        id: 'planeParallel',
        group: 'plane',
        label: 'Mặt phẳng song song',
        icon: 'layers',
        hint: 'Chọn điểm rồi chọn mặt phẳng chuẩn.',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng song song' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'planeParallel', p: r[0], ref: r[1] })]
    },
    {
        id: 'planePerpLine',
        group: 'plane',
        label: 'Mặt phẳng ⟂ đường thẳng',
        icon: 'square-dashed-bottom',
        hint: 'Chọn điểm rồi chọn đường thẳng.',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm' },
            { accept: 'lineVector', prompt: 'Chọn đường thẳng (pháp tuyến)' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'planePerpLine', p: r[0], line: r[1] })]
    },
    {
        id: 'planePerpPlane',
        group: 'plane',
        label: 'Mặt phẳng chứa đường, ⟂ mặt',
        icon: 'square-dashed-bottom',
        hint: 'Chọn đường thẳng rồi chọn mặt phẳng.',
        steps: [
            { accept: 'lineLike', prompt: 'Chọn đường thẳng' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'planePerpPlane', line: r[0], plane: r[1] })]
    },
    {
        id: 'bisectorPlane',
        group: 'plane',
        label: 'Mặt phẳng trung trực',
        icon: 'flip-horizontal-2',
        hint: 'Chọn hai đầu mút của đoạn thẳng.',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm thứ nhất' },
            { accept: 'point', prompt: 'Chọn điểm thứ hai' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'bisectorPlane', a: r[0], b: r[1] })]
    },
    {
        id: 'dihedralBisector',
        group: 'plane',
        label: 'Mặt phẳng phân giác',
        icon: 'divide',
        hint: 'Chọn hai mặt phẳng cắt nhau.',
        steps: [
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ nhất' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng thứ hai' }
        ],
        run: (dr, r) => [dr.add('plane', { type: 'dihedralBisector', a: r[0], b: r[1], which: 0 })]
    },
    {
        id: 'planeEq',
        group: 'plane',
        label: 'Mặt phẳng theo phương trình',
        icon: 'square-function',
        hint: 'ax + by + cz + d = 0',
        ask: [
            { key: 'a', label: 'a', def: '1' },
            { key: 'b', label: 'b', def: '1' },
            { key: 'c', label: 'c', def: '1' },
            { key: 'd', label: 'd', def: '-3' }
        ],
        run: (dr, _r, v) => [dr.add('plane', { type: 'planeEq', a: numScope(v.a, dr), b: numScope(v.b, dr), c: numScope(v.c, dr), d: numScope(v.d, dr) })]
    },
    // ---------------------------------------------------------------- vectơ
    {
        id: 'vec2',
        group: 'vector',
        label: 'Vectơ qua hai điểm',
        icon: 'move-up-right',
        hint: 'Chọn điểm đầu rồi điểm cuối.',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm đầu' },
            { accept: 'point', prompt: 'Chọn điểm cuối' }
        ],
        run: (dr, r) => [dr.add('vector', { type: 'vec2', a: r[0], b: r[1] }, { name: `${N(dr, r[0])}${N(dr, r[1])}` })]
    },
    ...(['add', 'sub', 'cross'] as const).map(
        (op): ToolSpec => ({
            id: `vec-${op}`,
            group: 'vector',
            label: op === 'add' ? 'Tổng hai vectơ' : op === 'sub' ? 'Hiệu hai vectơ' : 'Tích có hướng',
            icon: op === 'add' ? 'plus' : op === 'sub' ? 'minus' : 'x',
            hint: 'Chọn hai vectơ (gốc đặt tại gốc của vectơ thứ nhất).',
            steps: [
                { accept: 'vector', prompt: 'Chọn vectơ thứ nhất' },
                { accept: 'vector', prompt: 'Chọn vectơ thứ hai' }
            ],
            run: (dr, r) => [dr.add('vector', { type: 'vecOp', op, u: r[0], v: r[1] }, { style: { color: op === 'cross' ? '#16a37f' : '#e0719a' } })]
        })
    ),
    {
        id: 'vec-scale',
        group: 'vector',
        label: 'Nhân vectơ với số',
        icon: 'scale-3d',
        hint: 'Chọn vectơ rồi nhập k.',
        steps: [{ accept: 'vector', prompt: 'Chọn vectơ' }],
        ask: [{ key: 'k', label: 'Số k', def: '2' }],
        run: (dr, r, v) => [dr.add('vector', { type: 'vecOp', op: 'scale', u: r[0], k: numScope(v.k, dr) })]
    },
    {
        id: 'vecCoords',
        group: 'vector',
        label: 'Vectơ theo tọa độ',
        icon: 'move-3d',
        hint: 'Nhập tọa độ vectơ (gốc tại O).',
        ask: [
            { key: 'x', label: 'x', def: '1' },
            { key: 'y', label: 'y', def: '2' },
            { key: 'z', label: 'z', def: '2' }
        ],
        run: (dr, _r, v) => [dr.add('vector', { type: 'vecCoords', v: [numScope(v.x, dr), numScope(v.y, dr), numScope(v.z, dr)] })]
    },
    // ---------------------------------------------------------------- tròn
    {
        id: 'circle3',
        group: 'round',
        label: 'Đường tròn qua 3 điểm',
        icon: 'circle',
        hint: 'Chọn ba điểm không thẳng hàng.',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm thứ nhất' },
            { accept: 'point', prompt: 'Chọn điểm thứ hai' },
            { accept: 'point', prompt: 'Chọn điểm thứ ba' }
        ],
        run: (dr, r) => [dr.add('circle', { type: 'circle3', a: r[0], b: r[1], c: r[2] })]
    },
    {
        id: 'inCircle',
        group: 'round',
        label: 'Đường tròn nội tiếp tam giác',
        icon: 'circle-dot-dashed',
        hint: 'Chọn ba đỉnh tam giác.',
        steps: [
            { accept: 'point', prompt: 'Chọn đỉnh thứ nhất' },
            { accept: 'point', prompt: 'Chọn đỉnh thứ hai' },
            { accept: 'point', prompt: 'Chọn đỉnh thứ ba' }
        ],
        run: (dr, r) => [dr.add('circle', { type: 'triCircle', which: 'in', a: r[0], b: r[1], c: r[2] })]
    },
    {
        id: 'sphereCP',
        group: 'round',
        label: 'Mặt cầu tâm qua điểm',
        icon: 'globe',
        hint: 'Chọn tâm rồi một điểm thuộc mặt cầu.',
        steps: [
            { accept: 'point', prompt: 'Chọn tâm' },
            { accept: 'point', prompt: 'Chọn điểm trên mặt cầu' }
        ],
        run: (dr, r) => [dr.add('sphere', { type: 'sphereCP', center: r[0], p: r[1] })]
    },
    {
        id: 'sphereCR',
        group: 'round',
        label: 'Mặt cầu tâm, bán kính',
        icon: 'globe',
        hint: 'Chọn tâm rồi nhập bán kính.',
        steps: [{ accept: 'point', prompt: 'Chọn tâm' }],
        ask: [{ key: 'r', label: 'Bán kính R', def: '2' }],
        run: (dr, r, v) => [dr.add('sphere', { type: 'sphereCR', center: r[0], r: numScope(v.r, dr) })]
    },
    {
        id: 'circumsphere',
        group: 'round',
        label: 'Mặt cầu ngoại tiếp',
        icon: 'globe-2',
        hint: 'Chọn khối đa diện (mặt cầu qua mọi đỉnh), hoặc 4 điểm không đồng phẳng.',
        multi: { accept: 'any', min: 1, prompt: 'Chọn khối hoặc lần lượt 4 điểm; Enter để xong' },
        run: (dr, r, _v, ctx) => {
            const c = ctx.computed[r[0]];
            if (r.length === 1 && c?.k === 'solid' && c.poly) {
                const verts = dr.doc.order.filter((id) => {
                    const d = dr.doc.objects[id]?.def;
                    return d?.type === 'vertex' && d.of === r[0];
                });
                const pts = verts.length >= 4 ? verts : [];
                if (pts.length < 4) return 'Khối không có đủ đỉnh được đặt tên';
                return [dr.add('sphere', { type: 'circumsphere', pts }, { name: `(S)` })];
            }
            if (r.length === 4 && r.every((id) => ctx.computed[id]?.k === 'point')) return [dr.add('sphere', { type: 'circumsphere', pts: r })];
            return 'Cần một khối đa diện hoặc đúng 4 điểm';
        }
    },
    {
        id: 'insphere',
        group: 'round',
        label: 'Mặt cầu nội tiếp tứ diện',
        icon: 'circle-dot',
        hint: 'Chọn tứ diện (hoặc khối có mặt cầu nội tiếp: được kiểm tra bằng tọa độ).',
        steps: [{ accept: 'polySolid', prompt: 'Chọn khối' }],
        run: (dr, r) => [dr.add('sphere', { type: 'insphere', solid: r[0] })]
    },
    {
        id: 'spherePlane',
        group: 'round',
        label: 'Giao mặt cầu – mặt phẳng',
        icon: 'ellipse',
        hint: 'Chọn mặt cầu rồi mặt phẳng.',
        steps: [
            { accept: 'sphere', prompt: 'Chọn mặt cầu' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng' }
        ],
        run: (dr, r) => [dr.add('circle', { type: 'spherePlane', sphere: r[0], plane: r[1] })]
    },
    // ---------------------------------------------------------------- đa giác, khối
    {
        id: 'polygon',
        group: 'solid',
        label: 'Đa giác',
        icon: 'vector-polygon',
        hint: 'Chọn lần lượt các đỉnh; nhấn lại đỉnh đầu hoặc Enter để kết thúc.',
        multi: { accept: 'point', min: 3, prompt: 'Chọn đỉnh tiếp theo (Enter: xong)' },
        run: (dr, r) => [dr.add('polygon', { type: 'polygon', pts: r }, { name: r.map((x) => N(dr, x)).join('') })]
    },
    {
        id: 'section3',
        group: 'solid',
        label: 'Thiết diện qua 3 điểm',
        icon: 'scissors',
        hint: 'Chọn ba điểm (đỉnh, trung điểm, điểm trên cạnh…). Khối bị cắt là khối chứa cả ba điểm, tìm tự động.',
        key: 'T',
        steps: [
            { accept: 'point', prompt: 'Chọn điểm thứ nhất của mặt cắt' },
            { accept: 'point', prompt: 'Chọn điểm thứ hai' },
            { accept: 'point', prompt: 'Chọn điểm thứ ba' }
        ],
        run: (dr, r, _v, ctx) => {
            const P = r.map((id) => ctx.computed[id]).map((c) => (c?.k === 'point' ? c.p : null));
            if (P.some((p) => !p)) return 'Có điểm chưa xác định';
            const [p0, p1, p2] = P as V3[];
            const scale = Math.max(len(sub(p1, p0)), len(sub(p2, p0)), 1e-9);
            if (len(cross(sub(p1, p0), sub(p2, p0))) < 1e-9 * scale * scale) return 'Ba điểm thẳng hàng — không xác định mặt phẳng';
            const solid = dr.doc.order.find((id) => {
                const o = dr.doc.objects[id];
                const c = ctx.computed[id];
                return o?.kind === 'solid' && o.visible && c?.k === 'solid' && c.poly && (P as V3[]).every((p) => pointInConvex(c.poly!, p) !== 'outside');
            });
            if (!solid) return 'Không có khối đa diện nào chứa cả ba điểm — dùng công cụ "Thiết diện" (chọn khối rồi mặt phẳng)';
            const nm = `(${r.map((x) => N(dr, x)).join('')})`;
            const plane = dr.add('plane', { type: 'plane3', a: r[0], b: r[1], c: r[2] }, { name: nm, visible: false, aux: true });
            return [dr.add('section', { type: 'section', solid, plane }, { name: `Thiết diện ${nm}` })];
        }
    },
    {
        id: 'section',
        group: 'solid',
        label: 'Thiết diện (khối + mặt phẳng)',
        icon: 'scissors-line-dashed',
        hint: 'Chọn khối rồi chọn mặt phẳng cắt có sẵn. Thiết diện là đa giác giao, được sắp thứ tự đúng.',
        steps: [
            { accept: 'solid', prompt: 'Chọn khối' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng cắt' }
        ],
        run: (dr, r) => [dr.add('section', { type: 'section', solid: r[0], plane: r[1] })]
    },
    {
        id: 'clip',
        group: 'solid',
        label: 'Cắt khối, giữ một phần',
        icon: 'scissors-line-dashed',
        hint: 'Chọn khối đa diện và mặt phẳng; giữ phần phía pháp tuyến.',
        steps: [
            { accept: 'polySolid', prompt: 'Chọn khối' },
            { accept: 'planeLike', prompt: 'Chọn mặt phẳng cắt' }
        ],
        run: (dr, r) => {
            dr.set(r[0], { style: { opacity: 0.06 } });
            const a = dr.add('solid', { type: 'clip', solid: r[0], plane: r[1], side: 1 }, { style: { color: '#7fd3b4' } });
            const b = dr.add('solid', { type: 'clip', solid: r[0], plane: r[1], side: -1 }, { style: { color: '#e58fb0' } });
            return [a, b];
        }
    },
    {
        id: 'pyramidOn',
        group: 'solid',
        label: 'Hình chóp từ đáy và đỉnh',
        icon: 'pyramid',
        hint: 'Chọn đa giác đáy rồi chọn đỉnh.',
        steps: [
            { accept: 'polygon', prompt: 'Chọn đa giác đáy' },
            { accept: 'point', prompt: 'Chọn đỉnh' }
        ],
        run: (dr, r) => [dr.add('solid', { type: 'pyramidOn', base: r[0], apex: r[1] }, { name: `${N(dr, r[1])}.${N(dr, r[0])}` })]
    },
    {
        id: 'extrudeNormal',
        group: 'solid',
        label: 'Lăng trụ đứng từ đa giác',
        icon: 'box',
        hint: 'Chọn đa giác rồi nhập chiều cao (kéo theo pháp tuyến).',
        steps: [{ accept: 'polygon', prompt: 'Chọn đa giác đáy' }],
        ask: [{ key: 'h', label: 'Chiều cao', def: '3' }],
        run: (dr, r, v, ctx) => {
            const c = ctx.computed[r[0]];
            if (!c || (c.k !== 'polygon' && c.k !== 'section')) return 'Cần đa giác';
            const pts = c.pts;
            const n = norm(cross3(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
            const up = n[2] < 0 ? ([-n[0], -n[1], -n[2]] as V3) : n;
            void dot;
            return [addExtrude(dr, r[0], up, numScope(v.h, dr), 1)];
        }
    },
    {
        id: 'hull',
        group: 'solid',
        label: 'Khối bao lồi',
        icon: 'gem',
        hint: 'Chọn ít nhất 4 điểm không đồng phẳng; Enter để kết thúc.',
        multi: { accept: 'point', min: 4, prompt: 'Chọn điểm tiếp theo (Enter: xong)' },
        run: (dr, r) => [dr.add('solid', { type: 'hull', pts: r }, { name: `Bao lồi ${r.map((x) => N(dr, x)).join('')}` })]
    },
    // ---------------------------------------------------------------- đo đạc
    measureTool('m-distance', 'distance', 'Khoảng cách', 'ruler', 'Hai đối tượng bất kỳ: điểm, đường, mặt phẳng, mặt cầu, khối. Chéo nhau: dựng đoạn vuông góc chung.', [
        { accept: 'pointLinePlane', prompt: 'Chọn đối tượng thứ nhất' },
        { accept: 'pointLinePlane', prompt: 'Chọn đối tượng thứ hai' }
    ]),
    measureTool('m-angle', 'angle', 'Góc giữa hai đối tượng', 'triangle-right', 'Đường–đường, đường–mặt phẳng (dựng hình chiếu), mặt–mặt (dựng hai đường vuông góc giao tuyến), vectơ–vectơ.', [
        { accept: 'any', prompt: 'Chọn đối tượng thứ nhất' },
        { accept: 'any', prompt: 'Chọn đối tượng thứ hai' }
    ]),
    measureTool('m-angle3', 'angle3', 'Góc ABC (3 điểm)', 'chevron-left', 'Chọn A, đỉnh góc B, rồi C.', [
        { accept: 'point', prompt: 'Chọn điểm A' },
        { accept: 'point', prompt: 'Chọn đỉnh góc B' },
        { accept: 'point', prompt: 'Chọn điểm C' }
    ]),
    measureTool('m-dihedral', 'dihedral', 'Góc nhị diện', 'book-open', 'Chọn hai điểm của cạnh, rồi một điểm trên mỗi mặt.', [
        { accept: 'point', prompt: 'Chọn điểm thứ nhất của cạnh' },
        { accept: 'point', prompt: 'Chọn điểm thứ hai của cạnh' },
        { accept: 'point', prompt: 'Chọn một điểm trên mặt thứ nhất' },
        { accept: 'point', prompt: 'Chọn một điểm trên mặt thứ hai' }
    ]),
    measureTool('m-length', 'length', 'Độ dài đoạn', 'ruler-dimension-line', 'Chọn đoạn thẳng.', [{ accept: 'segment', prompt: 'Chọn đoạn thẳng' }]),
    measureTool('m-area', 'area', 'Diện tích', 'land-plot', 'Chọn đa giác, thiết diện, đường tròn hoặc mặt cầu.', [{ accept: 'measurable', prompt: 'Chọn hình' }]),
    measureTool('m-volume', 'volume', 'Thể tích khối', 'package', 'Chọn khối: công thức theo cấu trúc (chóp ⅓Sh, lăng trụ Sh, …).', [{ accept: 'solid', prompt: 'Chọn khối' }]),
    measureTool('m-ratio', 'ratio', 'Tỉ số thể tích', 'divide', 'Chọn hai khối: tính thể tích khối thứ nhất chia cho thể tích khối thứ hai.', [
        { accept: 'solid', prompt: 'Chọn khối thứ nhất' },
        { accept: 'solid', prompt: 'Chọn khối thứ hai' }
    ]),
    measureTool('m-equation', 'equation', 'Phương trình, tọa độ', 'square-function', 'Chọn điểm, đường thẳng, mặt phẳng hoặc mặt cầu: viết tọa độ hoặc phương trình trong hệ Oxyz.', [{ accept: 'equation', prompt: 'Chọn đối tượng' }]),
    measureTool('m-surface', 'surface', 'Diện tích xung quanh / toàn phần', 'layers-3', 'Chọn khối.', [{ accept: 'solid', prompt: 'Chọn khối' }]),
    measureTool('m-radius', 'radius', 'Bán kính mặt cầu ngoại tiếp', 'radius', 'Chọn khối đa diện; được kiểm tra mọi đỉnh cùng cách tâm.', [{ accept: 'polySolid', prompt: 'Chọn khối' }]),
    // ---------------------------------------------------------------- kiểm tra
    { id: 'relation', group: 'check', label: 'Quan hệ giữa hai đối tượng', icon: 'list-checks', hint: 'Chọn hai đối tượng: song song, vuông góc, cắt nhau, chéo nhau, thuộc… kèm mức độ chắc chắn.', steps: [
        { accept: 'any', prompt: 'Chọn đối tượng thứ nhất' },
        { accept: 'any', prompt: 'Chọn đối tượng thứ hai' }
    ] }
];

function cross3(a: V3, b: V3): V3 {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export const TOOL_BY_ID: Record<string, ToolSpec> = Object.fromEntries(TOOLS.map((t) => [t.id, t]));
export { num as parseNum };
