// Bộ công cụ dựng một bài toán trong ngân hàng VD–VDC: mọi điểm, đường, mặt đều là phép dựng thật của lõi hình học
// (trung điểm, giao điểm, hình chiếu, đường song song…), không đặt tọa độ "cho đẹp".

import { addTemplateSolid, COLORS, DocDraft } from '../geometry-core/doc';
import { emptyDoc, type GeoDoc, type Id, type MeasureKind } from '../geometry-core/types';
import { measureName } from '../tools/tools';

const AUX = { color: COLORS.aux };

export class Kit {
    readonly dr: DocDraft;
    solid: Id | null = null;
    /** tên các đỉnh đáy của khối chính (để gọi "mặt đáy") */
    base: string[] = [];
    readonly measures: Id[] = [];
    private planes = new Map<string, Id>();

    constructor(title: string, statement: string, unit = 'a') {
        this.dr = new DocDraft(emptyDoc(title));
        this.dr.doc.settings.unitSymbol = unit;
        this.dr.doc.problem = statement;
    }

    /** khối chính theo mẫu có tham số (đơn vị a = 1) */
    template(key: string, params: Record<string, number>): Id {
        const r = addTemplateSolid(this.dr, key, params);
        this.solid = r.solid;
        const labels = Object.keys(r.vertices);
        if (key === 'pyramid') this.base = labels.filter((l) => l !== 'S' && l !== 'O' && l !== 'H');
        else if (key === 'prism' || key === 'cube' || key === 'cuboid') this.base = labels.filter((l) => !l.includes("'")).slice(0, labels.length / 2);
        else if (key.startsWith('tetra')) this.base = labels.slice(0, 3);
        return r.solid;
    }

    /** điểm theo tên (báo lỗi ngay nếu bài viết sai tên) */
    P(name: string): Id {
        const id = this.dr.byName(name);
        if (!id || this.dr.doc.objects[id].kind !== 'point') throw new Error(`Bài toán gọi điểm ${name} chưa có trong hình`);
        return id;
    }

    /** đoạn thẳng AB: dùng cạnh có sẵn, nếu chưa có thì vẽ thêm (màu phụ, nét đứt nếu dashed) */
    line(ab: string, o: { dashed?: boolean; color?: string; aux?: boolean } = {}): Id {
        const [a, b] = split2(ab);
        const A = this.P(a),
            B = this.P(b);
        return this.dr.segmentBetween(A, B) ?? this.dr.segment(A, B, { aux: o.aux, style: { color: o.color ?? COLORS.aux, dashed: o.dashed } });
    }

    /** mặt phẳng qua ba điểm, ví dụ plane('SCD'); 'base' = mặt đáy */
    plane(names: string, visible = false): Id {
        const ns = names === 'base' ? this.base.slice(0, 3) : (names.match(/[A-Z]'?\d?/g) ?? []);
        if (ns.length < 3) throw new Error(`Mặt phẳng ${names} cần ba điểm`);
        const key = [...ns].sort().join(',');
        const hit = this.planes.get(key);
        if (hit) return hit;
        const label = names === 'base' ? `(${this.base.join('')})` : `(${ns.join('')})`;
        // mẫu khối có thể đã tạo sẵn mặt phẳng cùng tên (ví dụ (ABC) để tìm tâm đáy): dùng lại, tránh tên "(ABC1)"
        const same = this.dr.byName(label);
        if (same && this.dr.doc.objects[same].kind === 'plane') {
            this.planes.set(key, same);
            return same;
        }
        const id = this.dr.add('plane', { type: 'plane3', a: this.P(ns[0]), b: this.P(ns[1]), c: this.P(ns[2]) }, { name: label, visible, aux: !visible });
        this.planes.set(key, id);
        return id;
    }

    midpoint(name: string, ab: string): Id {
        const [a, b] = split2(ab);
        return this.dr.add('point', { type: 'midpoint', a: this.P(a), b: this.P(b) }, { name, style: AUX });
    }

    /** giao điểm hai đường */
    intersect(name: string, l1: Id, l2: Id): Id {
        return this.dr.add('point', { type: 'intersect', a: l1, b: l2 }, { name, style: AUX });
    }

    /** đường thẳng qua điểm p song song với đường ref (vẽ mờ) */
    parallel(p: string, ref: Id): Id {
        return this.dr.add('line', { type: 'parallel', p: this.P(p), ref }, { style: { ...AUX, dashed: true } });
    }

    /** đa giác thiết diện của khối chính với mặt phẳng */
    section(plane: Id): Id {
        if (!this.solid) throw new Error('Chưa có khối chính');
        return this.dr.add('section', { type: 'section', solid: this.solid, plane }, { name: `Thiết diện ${this.dr.doc.objects[plane].name}` });
    }

    /** khối con là bao lồi của các điểm có tên, ví dụ hull('S.AB\'MD\'') */
    hull(name: string): Id {
        const ns = name.replace('.', '').match(/[A-Z]'?\d?/g) ?? [];
        return this.dr.add('solid', { type: 'hull', pts: ns.map((n) => this.P(n)) }, { name, style: { color: '#c7b8f5', opacity: 0.35 } });
    }

    /** câu hỏi của bài = một phép đo có lời giải từng bước */
    ask(what: MeasureKind, refs: Id[], caption: string, opts?: Record<string, unknown>): Id {
        const id = this.dr.add('measure', { type: 'measure', what, refs, ...(opts ? { opts } : {}) }, { name: measureName(this.dr, what, refs), caption });
        this.measures.push(id);
        return id;
    }

    /** giả thiết của đề (hiện ở tab Đề bài) hoặc điều suy ra được */
    given(text: string, derived = false) {
        this.dr.doc.facts.push({ text: derived ? `Suy ra: ${text}` : text, source: 'problem' });
    }

    done(): GeoDoc {
        return this.dr.done();
    }
}

function split2(ab: string): [string, string] {
    const ns = ab.match(/[A-Z]'?\d?/g) ?? [];
    if (ns.length !== 2) throw new Error(`Đoạn thẳng ${ab} cần hai điểm`);
    return [ns[0], ns[1]];
}
