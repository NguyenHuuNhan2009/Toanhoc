// Mệnh đề đúng/sai và điều cần chứng minh của đề: kết luận bằng tọa độ trên hình, kèm lý do.
// Mệnh đề sai thì nêu giá trị đúng (dạng chính xác khi nhận dạng được) để người học biết sai ở đâu.

import { lineLine, makePlane } from '../geometry-core/primitives';
import { isZero } from '../geometry-core/tolerance';
import type { ComputedMap, Fact, FactRel, GeoDoc, GeoObject, Id } from '../geometry-core/types';
import { angleBetween, cross, dist, dot, len, norm, sub, type V3 } from '../geometry-core/vec3';
import { answerLatex, valueLatex } from '../ui/format';
import { checkFact, findPoint } from './relations';

/** ghi chú cho đáp số tính từ số liệu minh họa (đề không cho đủ) */
export const UNSURE = 'đáp số phụ thuộc số liệu minh họa';
export const isUnsure = (o: GeoObject | undefined) => !!o?.caption?.includes(UNSURE);

export type Tone = 'ok' | 'err' | 'warn' | '';

export interface Goal {
    fact: Fact;
    claim: boolean;
    /** nhãn mệnh đề: a, b, c, d ('' nếu là điều cần chứng minh) */
    label: string;
    /** nội dung, không kèm nhãn */
    text: string;
    verdict: 'true' | 'false' | 'near' | 'none';
    /** Đúng, Sai, … */
    word: string;
    tone: Tone;
    icon: string;
    /** lý do (chữ xen $công thức$), rỗng nếu không cần nói thêm */
    why: string;
    /** các phép đo dùng để xét */
    measures: Id[];
}

/** các phép đo mà một quan hệ dựa vào */
export function relMeasures(rel: FactRel | undefined): Id[] {
    if (!rel) return [];
    if (rel.rel === 'value') return [rel.id];
    if (rel.rel === 'sameValue') return [rel.a, rel.b];
    if (rel.rel === 'all' || rel.rel === 'any') return rel.of.flatMap(relMeasures);
    return [];
}

const PROOF = 'Cần chứng minh: ';

export function listGoals(doc: GeoDoc, computed: ComputedMap): Goal[] {
    return doc.facts.filter((f) => f.goal).map((f) => viewGoal(doc, computed, f));
}

function viewGoal(doc: GeoDoc, computed: ComputedMap, fact: Fact): Goal {
    const claim = fact.goal === 'claim';
    const m = claim ? /^(\S{1,3})\)\s*/.exec(fact.text) : null;
    const text = m ? fact.text.slice(m[0].length) : fact.text.startsWith(PROOF) ? fact.text.slice(PROOF.length) : fact.text;
    const { status } = checkFact(doc, computed, fact);
    const base = { fact, claim, label: m ? m[1] : '', text: text[0].toUpperCase() + text.slice(1), measures: relMeasures(fact.check) };
    // đề không cho đủ số liệu: con số nêu ra chỉ đúng với hình đang vẽ
    const sample = doc.facts.some((f) => f.source === 'problem' && f.text.startsWith('Minh họa'));
    const why = () => {
        const s = explain(doc, computed, fact.check!, fact);
        return s && sample && /\d/.test(s) ? `trên hình đang vẽ, ${s}` : s;
    };
    switch (status) {
        case 'ok':
            // số làm tròn: nêu giá trị đúng để thấy vì sao làm tròn ra như vậy
            return { ...base, verdict: 'true', word: claim ? 'Đúng' : 'Đúng trên hình', tone: 'ok', icon: 'circle-check', why: fact.check?.rel === 'value' && fact.check.tol !== undefined ? why() : '' };
        case 'near':
            return { ...base, verdict: 'near', word: 'Gần đúng', tone: 'warn', icon: 'triangle-alert', why: why() };
        case 'broken':
            return { ...base, verdict: 'false', word: claim ? 'Sai' : 'Không đúng trên hình', tone: 'err', icon: 'circle-x', why: why() };
        case 'missing':
            return { ...base, verdict: 'none', word: 'Chưa xét được', tone: '', icon: 'circle-help', why: 'hình không còn đủ điểm hoặc phép đo để kiểm tra' };
        default:
            return { ...base, verdict: 'none', word: 'Chưa xét được', tone: '', icon: 'circle-help', why: 'bộ đọc đề chưa có cách kiểm tra điều này' };
    }
}

/** thực tế trên hình ra sao, khi quan hệ `rel` không đúng */
function explain(doc: GeoDoc, computed: ComputedMap, rel: FactRel, fact: Fact): string {
    const unit = doc.settings.unitSymbol;
    const at = (n: string) => findPoint(doc, computed, n);
    /** "bằng 60°", "≈ 54,74°" (giá trị không có dạng gọn đã mở đầu bằng dấu ≈) */
    const equals = (v: number, dim: 0 | 1 | 2 | 3) => {
        const s = valueLatex(v, dim, unit);
        return s.startsWith('\\approx') ? `$${s}$` : `bằng $${s}$`;
    };
    const is = (name: string, v: number, dim: 0 | 1 | 2 | 3) => {
        const s = valueLatex(v, dim, unit);
        return `$${name} ${s.startsWith('\\approx') ? '' : '= '}${s}$`;
    };
    const seg = ([a, b]: [string, string]): string => {
        const [p, q] = [at(a), at(b)];
        return p && q ? is(a + b, dist(p, q), 1) : '';
    };
    const line = ([a, b]: [string, string]) => {
        const [p, q] = [at(a), at(b)];
        return p && q ? { p, d: sub(q, p) } : null;
    };
    const plane = (three: string[]) => {
        const [a, b, c] = three.map(at);
        if (!a || !b || !c) return null;
        const n = cross(sub(b, a), sub(c, a));
        return len(n) > 0 ? makePlane(n, dot(n, a), a) : null;
    };
    const join = (list: string[]) => [...new Set(list.filter(Boolean))].slice(0, 4).join(', ');
    const measured = (id: Id) => {
        const c = computed[id];
        return c?.k === 'measure' && c.result.ok ? answerLatex(c.result, unit) : null;
    };
    switch (rel.rel) {
        case 'all': {
            const bad = rel.of.find((r) => ['broken', 'near'].includes(checkFact(doc, computed, { ...fact, check: r }).status));
            return bad ? explain(doc, computed, bad, fact) : '';
        }
        case 'any':
            return join(rel.of.map((r) => explain(doc, computed, r, fact)));
        case 'value': {
            const v = measured(rel.id);
            return v ? `tính được $${v}$` : '';
        }
        case 'sameValue': {
            const [a, b] = [measured(rel.a), measured(rel.b)];
            return a && b ? `một bên $${a}$, bên kia $${b}$` : '';
        }
        case 'samePoint': {
            const [p, c] = [at(rel.p), computed[rel.q]];
            return p && c?.k === 'point' ? `khoảng cách từ điểm đó đến $${rel.p}$ ${equals(dist(p, c.p), 1)}` : '';
        }
        case 'equalLen':
            return join(rel.segs.map(seg));
        case 'len':
            return join([seg(rel.seg)]);
        case 'ratio':
            return join([seg(rel.a), seg(rel.b)]);
        case 'midpoint': {
            const [m, a, b] = [at(rel.m), at(rel.a), at(rel.b)];
            if (!m || !a || !b) return '';
            if (!isZero(dist(m, a) + dist(m, b) - dist(a, b), dist(a, b))) return `$${rel.m}$ không nằm trên đoạn $${rel.a}${rel.b}$`;
            return join([seg([rel.m, rel.a]), seg([rel.m, rel.b])]);
        }
        case 'angle': {
            const [a, o, b] = rel.pts.map(at);
            return a && o && b ? is(`\\widehat{${rel.pts.join('')}}`, angleBetween(sub(a, o), sub(b, o)), 0) : '';
        }
        case 'perp': {
            const [x, y] = [line(rel.a), line(rel.b)];
            return x && y ? `góc giữa $${rel.a.join('')}$ và $${rel.b.join('')}$ ${equals(acute(x.d, y.d), 0)}` : '';
        }
        case 'parallel': {
            const [x, y] = [line(rel.a), line(rel.b)];
            if (!x || !y) return '';
            const how = lineLine(x, y).rel;
            return `$${rel.a.join('')}$ và $${rel.b.join('')}$ ${how === 'skew' ? 'chéo nhau' : how === 'coincide' ? 'trùng nhau' : how === 'intersect' ? 'cắt nhau' : 'song song'}`;
        }
        case 'perpLinePlane':
        case 'parallelLinePlane': {
            const [l, p] = [line(rel.line), plane(rel.plane)];
            if (!l || !p) return '';
            const name = `$${rel.line.join('')}$`;
            const s = Math.abs(dot(norm(l.d), p.n));
            if (isZero(s)) return isZero(dot(l.p, p.n) - p.c, len(l.p)) ? `${name} nằm trong mặt phẳng đó` : `${name} song song với mặt phẳng đó`;
            return `góc giữa ${name} và mặt phẳng đó ${equals(Math.PI / 2 - acute(l.d, p.n), 0)}`;
        }
        case 'perpPlanes':
        case 'parallelPlanes': {
            const [p, q] = [plane(rel.a), plane(rel.b)];
            if (!p || !q) return '';
            return rel.rel === 'parallelPlanes' && isZero(len(cross(p.n, q.n))) ? 'hai mặt phẳng trùng nhau' : `góc giữa hai mặt phẳng ${equals(acute(p.n, q.n), 0)}`;
        }
        case 'coplanar':
            return `các điểm $${rel.pts.join(', ')}$ không đồng phẳng`;
        case 'info':
            return '';
    }
}

/** góc giữa hai phương (0–90°) */
const acute = (u: V3, v: V3) => Math.atan2(len(cross(u, v)), Math.abs(dot(u, v)));
