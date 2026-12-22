// Diễn đạt lại những gì đã đọc được (điểm phụ, mặt phẳng, câu hỏi) để người dùng kiểm tra trước khi dựng hình.

import { lenText, withLengthUnit } from '../solids/bases';
import { defaults, paramLabel, paramOptions, TEMPLATES, type ParamSpec } from '../solids/templates';
import type { ParsedProblem, PConstruction, PFact, PQuestion, PRef, Trig } from './problem';

export const refText = (r: PRef): string => {
    switch (r.type) {
        case 'point':
        case 'solid':
        case 'named':
            return r.name;
        case 'line':
            return r.a + r.b;
        case 'plane':
            return `(${r.pts.join('')})`;
        case 'base':
            return 'mặt đáy';
    }
};

/** "2MN/3", "MN/2" */
const part = (k: number, seg: string) => lenText(k, 'x').replace('x', seg);

export function constructionText(c: PConstruction): string {
    switch (c.kind) {
        case 'midpoint':
            return `${c.name} là trung điểm của ${c.a}${c.b}`;
        case 'ratio':
            if (c.free) return `${c.name} di động trên ${c.a}${c.b} (kéo được trên hình)`;
            return c.k > 0 && c.k <= 1 ? `${c.name} thuộc ${c.a}${c.b}, ${c.a}${c.name} = ${part(c.k, c.a + c.b)}` : `${c.name} thuộc đường thẳng ${c.a}${c.b}, ${c.a}${c.name} = ${part(Math.abs(c.k), c.a + c.b)}`;
        case 'centroid':
            return `${c.name} là trọng tâm của ${c.pts.join('')}`;
        case 'triCenter':
            return `${c.name} là ${{ circum: 'tâm đường tròn ngoại tiếp', in: 'tâm đường tròn nội tiếp', ortho: 'trực tâm' }[c.which]} tam giác ${c.pts.join('')}`;
        case 'center':
            return `${c.name} là tâm của ${c.of || 'đáy'}`;
        case 'project':
            return `${c.name} là hình chiếu của ${c.p} lên ${refText(c.target)}`;
        case 'reflect':
            return `${c.name} đối xứng với ${c.p} qua ${refText(c.across)}`;
        case 'intersect':
            return `${c.name} là giao điểm của ${c.l1.join('')} và ${c.l2.join('')}`;
        case 'linePlane':
            return `${c.name} là giao điểm của ${c.l.join('')} với ${refText(c.plane)}`;
        case 'turn':
            return `${c.name} thuộc đường tròn đáy`;
        case 'lift':
            return `${c.name} là hình chiếu của ${c.p} lên mặt phẳng cắt`;
        case 'ring':
            return `${c.name} thuộc đường tròn giao tuyến của ${c.plane} và mặt cầu`;
        case 'shift':
            return `${c.name} sao cho ${c.p}${c.name} = ${c.from}${c.to} và ${c.p}${c.name} ∥ ${c.from}${c.to}`;
        case 'coords':
            return `${c.name}(${[c.x, c.y, c.z].map((x) => String(x).replace('.', ',')).join('; ')})`;
    }
}

const FN: Record<Trig, string> = { cos: 'Côsin', sin: 'Sin', tan: 'Tang', cot: 'Côtang' };
const goc = (fn: Trig | undefined, rest: string) => (fn ? `${FN[fn]} của góc ${rest}` : `Góc ${rest}`);

export function questionText(q: PQuestion, solid: string): string {
    /** "khối chóp S.ABCD", "hình chóp S.ABCD" */
    const bare = solid.replace(/^(?:hình|khối|mặt) /i, '');
    const block = `khối ${bare[0].toLowerCase()}${bare.slice(1)}`;
    const shape = solid[0].toLowerCase() + solid.slice(1);
    switch (q.kind) {
        case 'distance': {
            const [a, b] = [refText(q.a), refText(q.b)];
            return q.a.type === 'point' ? `Khoảng cách từ ${a} đến ${b}` : `Khoảng cách giữa ${a} và ${b}`;
        }
        case 'angle':
            return goc(q.fn, `giữa ${refText(q.a)} và ${refText(q.b)}`);
        case 'angle3':
            return goc(q.fn, q.pts.join(''));
        case 'dihedral':
            return goc(q.fn, `nhị diện [${q.p}, ${q.edge.join('')}, ${q.q}]`);
        case 'volume':
            return `Thể tích ${q.of ? `khối ${refText(q.of)}` : block}`;
        case 'ratio': {
            const name = (r: PRef | null) => (r ? `khối ${refText(r)}` : block);
            return `Tỉ số thể tích của ${name(q.a)} và ${name(q.b)}`;
        }
        case 'surface':
            return /cầu/.test(shape) ? `Diện tích ${shape}` : `Diện tích ${q.which === 'lateral' ? 'xung quanh' : 'toàn phần'} ${shape}`;
        case 'area':
            return `Diện tích ${q.pts.length === 3 ? 'tam giác ' : ''}${q.pts.join('')}`;
        case 'length':
            return `Độ dài ${q.a}${q.b}`;
        case 'height':
            return `Chiều cao ${shape}`;
        case 'section':
            return `Thiết diện cắt bởi ${refText(q.plane)}${q.what === 'area' ? ' và diện tích' : ''}`;
        case 'sphere':
            return `${{ radius: 'Bán kính', area: 'Diện tích', volume: 'Thể tích' }[q.what]} mặt cầu ${q.which === 'in' ? 'nội tiếp' : 'ngoại tiếp'} ${q.of ? refText(q.of) : shape}`;
        case 'planeEq':
            return `Phương trình mặt phẳng ${refText(q.plane)}`;
    }
}

export const questionIcon = (q: PQuestion): string => {
    switch (q.kind) {
        case 'angle':
        case 'angle3':
        case 'dihedral':
            return 'triangle-right';
        case 'volume':
            return 'box';
        case 'ratio':
            return 'divide';
        case 'surface':
        case 'area':
            return 'square-dashed-bottom';
        case 'section':
            return 'scissors';
        case 'sphere':
            return 'globe';
        case 'planeEq':
            return 'square-function';
        default:
            return 'ruler';
    }
};

/** tham số khối mà người dùng đã đổi so với bộ đọc đề (chỉ những tham số đang có tác dụng) */
export function editedParams(P: ParsedProblem): ParamSpec[] {
    const T = P.template ? TEMPLATES[P.template] : null;
    if (!T || !P.solved || P.params === P.solved) return [];
    const d = defaults(T);
    const [now, was] = [{ ...d, ...P.params }, { ...d, ...P.solved }];
    return T.params.filter((s) => Math.abs(now[s.key] - was[s.key]) > 1e-9 * Math.max(1, Math.abs(was[s.key])) && (!s.show || s.show(now)));
}

/** dữ kiện để hiển thị: khi người dùng chỉnh tham số, số liệu đã chỉnh thay cho các dòng suy ra và minh họa của khối */
export function shownFacts(P: ParsedProblem): PFact[] {
    const edited = editedParams(P);
    if (!edited.length) return P.facts;
    const now = { ...defaults(TEMPLATES[P.template!]), ...P.params };
    const value = (s: ParamSpec) => {
        const v = now[s.key];
        if (s.kind === 'choice') return `: ${paramOptions(s, now, P.labels).find((o) => o.value === v)?.label ?? v}`;
        if (s.kind === 'deg') return ` = ${lenText(v, '')}°`;
        return ` = ${s.kind === 'int' ? v : withLengthUnit(P.unit, () => lenText(v))}`;
    };
    return [...P.facts.filter((f) => !f.param), ...edited.map((s): PFact => ({ text: `Bạn đã chỉnh: ${paramLabel(s, now, P.labels)}${value(s)}`, status: 'info', param: true }))];
}
