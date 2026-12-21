import { DocDraft, addTemplateSolid } from '../src/geometry-core/doc';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { emptyDoc, type Computed, type GeoDoc, type Id } from '../src/geometry-core/types';
import type { V3 } from '../src/geometry-core/vec3';

export function build(fn: (d: DocDraft) => void): { doc: GeoDoc; c: Record<Id, Computed>; id: (name: string) => Id } {
    const dr = new DocDraft(emptyDoc());
    fn(dr);
    const doc = dr.done();
    const { computed } = evaluateDoc(doc);
    const id = (name: string) => {
        const f = doc.order.find((i) => doc.objects[i].name === name);
        if (!f) throw new Error(`không có ${name}`);
        return f;
    };
    return { doc, c: computed, id };
}

export function template(key: string, params: Record<string, number> = {}) {
    let solid = '';
    const r = build((d) => {
        solid = addTemplateSolid(d, key, params).solid;
    });
    return { ...r, solid };
}

export function pt(c: Record<Id, Computed>, id: Id): V3 {
    const v = c[id];
    if (!v || v.k !== 'point') throw new Error(`${id} không phải điểm: ${JSON.stringify(v)}`);
    return v.p;
}
