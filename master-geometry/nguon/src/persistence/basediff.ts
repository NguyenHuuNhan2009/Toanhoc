// Liên kết chia sẻ ngắn: thay vì gửi cả dự án, chỉ gửi "hình gốc" (mẫu + tham số, bài trong ngân hàng, hoặc đề bài)
// và phần khác so với hình gốc đó. Người nhận dựng lại hình gốc ngay trên máy (cùng lõi hình học) rồi áp phần khác.
// Mã băm của hình gốc đi kèm: nếu phiên bản ứng dụng sau này dựng hình gốc khác đi, liên kết báo lỗi chứ không mở sai hình.

import { addTemplateSolid, defaultStyle, DocDraft } from '../geometry-core/doc';
import { emptyDoc, type GeoDoc, type GeoObject } from '../geometry-core/types';
import { bankById, buildBankDoc } from '../problems/bank';
import { CATALOG } from '../solids/catalog';
import { defaults, TEMPLATES } from '../solids/templates';

/** hình gốc: ['c', hình trong thư viện] · ['t', mẫu, tham số khác mặc định] · ['b', mã bài VD–VDC] · ['p', đề bài, tham số mẫu] */
export type BaseRef = ['c', string] | ['t', string, Record<string, number>] | ['b', string] | ['p', string, Record<string, number> | null];

/** phần khác so với hình gốc (khóa một chữ cho gọn) */
export interface Packed {
    b: BaseRef;
    /** mã băm của hình gốc */
    h: string;
    n?: string;
    /** đối tượng: 0 = xóa, {"~": trường đổi, "-": trường bỏ} = sửa, còn lại = đối tượng mới
     *  (đối tượng mới không ghi kiểu nét nếu là kiểu mặc định, không ghi "visible" nếu đang hiện) */
    o?: Record<string, unknown>;
    r?: string[];
    x?: number;
    f?: unknown;
    s?: Record<string, unknown>;
    p?: string | null;
    /** bài Thử sức: null = bỏ, {"~", "-"} = sửa so với bài gốc, còn lại = cả bài */
    e?: unknown;
    c?: unknown;
}

/** làm tròn số thực tới 12 chữ số có nghĩa (như liên kết đầy đủ), bỏ trường undefined */
export function rounded<T>(x: T): T {
    return JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toPrecision(12)) : v)));
}

/** JSON với khóa sắp xếp: hai giá trị bằng nhau ⇔ chuỗi bằng nhau */
export function canon(x: unknown): string {
    if (x === undefined) return 'null';
    if (x === null || typeof x !== 'object') return JSON.stringify(x);
    if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`;
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o)
        .filter((k) => o[k] !== undefined)
        .sort()
        .map((k) => `${JSON.stringify(k)}:${canon(o[k])}`)
        .join(',')}}`;
}

/** băm FNV-1a 32 bit, viết hệ 36 */
export function hash36(s: string): string {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
}

/** số tới 8 chữ số có nghĩa: nghiệm số trên hai trình duyệt có thể lệch nhau ở chữ số cuối */
const coarse = (x: unknown): unknown => JSON.parse(JSON.stringify(x, (_k, v) => (typeof v === 'number' && !Number.isInteger(v) ? (Math.abs(v) < 1e-9 ? 0 : Number(v.toPrecision(8))) : v)) ?? 'null');

/**
 * Dấu vân tay phần hình học của hình gốc: phép dựng, tên, thứ tự, đơn vị. Phiên bản sau dựng khác đi thì liên kết cũ
 * báo lỗi chứ không mở sai hình; chỉ đổi câu chữ, màu nét hay thêm tham số mới (giá trị mặc định) thì vẫn mở được.
 */
export function baseHash(base: GeoDoc): string {
    const core = base.order.map((id) => {
        const { kind, name, def } = base.objects[id];
        return [id, kind, name, def.type === 'template' ? { ...def, params: changedParams(def.key, def.params) } : def];
    });
    return hash36(canon(coarse([core, base.nextId, base.settings.unitSymbol, base.settings.mode])));
}

/** phần sửa của b so với a: {"~": trường đổi, "-": trường bỏ} */
function patchOf(a: Record<string, unknown>, b: Record<string, unknown>): { '~': Record<string, unknown>; '-'?: string[] } {
    const patch: Record<string, unknown> = {};
    const gone: string[] = [];
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (b[k] === undefined) {
            if (a[k] !== undefined) gone.push(k);
        } else if (canon(a[k]) !== canon(b[k])) patch[k] = b[k];
    }
    return gone.length ? { '~': patch, '-': gone } : { '~': patch };
}

function applyPatch(cur: Record<string, unknown>, v: { '~': Record<string, unknown>; '-'?: string[] }) {
    Object.assign(cur, v['~']);
    for (const k of v['-'] ?? []) delete cur[k];
}

const isPatch = (v: unknown): v is { '~': Record<string, unknown>; '-'?: string[] } => !!v && typeof v === 'object' && '~' in v;

type ProblemBuilder = (text: string, params: Record<string, number> | null) => GeoDoc;

/** dựng hình gốc; đề bài cần bộ đọc đề (nạp riêng khi cần) */
export function buildBase(ref: BaseRef, problem?: ProblemBuilder): GeoDoc | null {
    const template = (title: string, key: string, params: Record<string, number>) => {
        if (!TEMPLATES[key] || !params || typeof params !== 'object') return null;
        const dr = new DocDraft(emptyDoc(title));
        try {
            addTemplateSolid(dr, key, params);
        } catch {
            return null;
        }
        return dr.done();
    };
    if (ref[0] === 'c') {
        // dựng y như khi mở hình từ thư viện
        const e = CATALOG.find((c) => c.id === ref[1]);
        return e ? template(e.title, e.template, e.params) : null;
    }
    if (ref[0] === 't') return template('', ref[1], ref[2]);
    if (ref[0] === 'b') {
        const item = bankById(ref[1]);
        return item ? buildBankDoc(item, true) : null;
    }
    if (ref[0] === 'p') return problem ? problem(ref[1], ref[2]) : null;
    return null;
}

/** khối mẫu đầu tiên của dự án (nếu có) */
function firstTemplate(doc: GeoDoc): { key: string; params: Record<string, number> } | null {
    for (const id of doc.order) {
        const o = doc.objects[id];
        if (o?.kind === 'solid' && o.def.type === 'template') return { key: o.def.key, params: o.def.params };
    }
    return null;
}

/** chỉ giữ tham số khác giá trị mặc định của mẫu (người nhận tự điền phần còn lại) */
function changedParams(key: string, params: Record<string, number>): Record<string, number> {
    const T = TEMPLATES[key];
    if (!T) return params;
    const d = defaults(T);
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(params)) if (d[k] !== v) out[k] = v;
    return out;
}

/** các hình gốc có thể dùng cho dự án này (bộ mã hóa thử hết rồi chọn liên kết ngắn nhất) */
export function baseCandidates(doc: GeoDoc): BaseRef[] {
    const out: BaseRef[] = [];
    if (doc.exercise && bankById(doc.exercise.id)) out.push(['b', doc.exercise.id]);
    const t = firstTemplate(doc);
    if (doc.problem && !doc.exercise) {
        out.push(['p', doc.problem, null]);
        if (t) out.push(['p', doc.problem, t.params]);
    }
    if (t) {
        for (const e of CATALOG) if (e.template === t.key) out.push(['c', e.id]);
        out.push(['t', t.key, changedParams(t.key, t.params)]);
    }
    return out;
}

/** thứ tự id: có trong thứ tự dựng trước, rồi các đối tượng còn lại */
function idsInOrder(doc: GeoDoc): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const id of [...doc.order, ...Object.keys(doc.objects)])
        if (doc.objects[id] && !seen.has(id)) {
            seen.add(id);
            out.push(id);
        }
    return out;
}

/** phần khác của doc so với base (cả hai đã làm tròn) */
export function diffDoc(base: GeoDoc, doc: GeoDoc, ref: BaseRef): Packed {
    const out: Packed = { b: ref, h: baseHash(base) };
    if (doc.name !== base.name) out.n = doc.name;
    const o: Record<string, unknown> = {};
    const fresh: string[] = [];
    for (const id of idsInOrder(doc)) {
        const b = doc.objects[id] as unknown as Record<string, unknown>;
        const a = base.objects[id] as unknown as Record<string, unknown> | undefined;
        if (!a) {
            const { id: _drop, ...rest } = b;
            void _drop;
            if (canon(rest.style) === canon(defaultStyle(rest.kind as GeoObject['kind']))) delete rest.style;
            if (rest.visible === true) delete rest.visible;
            o[id] = rest;
            fresh.push(id);
            continue;
        }
        if (canon(a) !== canon(b)) o[id] = patchOf(a, b);
    }
    for (const id of Object.keys(base.objects)) if (!doc.objects[id]) o[id] = 0;
    if (Object.keys(o).length) out.o = o;
    const expected = [...base.order.filter((id) => doc.objects[id]), ...fresh];
    if (canon(expected) !== canon(doc.order)) out.r = doc.order;
    if (doc.nextId !== base.nextId) out.x = doc.nextId;
    if (canon(doc.facts) !== canon(base.facts)) out.f = doc.facts;
    const s: Record<string, unknown> = {};
    for (const k of Object.keys(doc.settings) as (keyof GeoDoc['settings'])[]) if (canon(doc.settings[k]) !== canon(base.settings[k])) s[k] = doc.settings[k];
    if (Object.keys(s).length) out.s = s;
    if ((doc.problem ?? null) !== (base.problem ?? null)) out.p = doc.problem ?? null;
    if (canon(doc.exercise ?? null) !== canon(base.exercise ?? null))
        out.e = doc.exercise && base.exercise ? patchOf(base.exercise as unknown as Record<string, unknown>, doc.exercise as unknown as Record<string, unknown>) : (doc.exercise ?? null);
    if (canon(doc.camera ?? null) !== canon(base.camera ?? null)) out.c = doc.camera ?? null;
    return out;
}

/** áp phần khác lên hình gốc (đã làm tròn) */
export function applyDiff(base: GeoDoc, d: Packed): GeoDoc {
    const doc: GeoDoc = JSON.parse(JSON.stringify(base));
    if (typeof d.n === 'string') doc.name = d.n;
    const fresh: string[] = [];
    for (const [id, v] of Object.entries(d.o ?? {})) {
        if (v === 0) {
            delete doc.objects[id];
            continue;
        }
        if (!v || typeof v !== 'object') throw new Error('Phần khác không hợp lệ');
        if (isPatch(v)) {
            const cur = doc.objects[id] as unknown as Record<string, unknown> | undefined;
            if (!cur) throw new Error('Phần khác trỏ tới đối tượng không có trong hình gốc');
            applyPatch(cur, v);
            continue;
        }
        if (!base.objects[id]) fresh.push(id);
        const n = v as Partial<GeoObject>;
        doc.objects[id] = { ...n, style: n.style ?? defaultStyle(n.kind as GeoObject['kind']), visible: n.visible ?? true, id } as GeoObject;
    }
    doc.order = Array.isArray(d.r) ? d.r : [...base.order.filter((id) => doc.objects[id]), ...fresh];
    if (typeof d.x === 'number') doc.nextId = d.x;
    if (d.f !== undefined) doc.facts = d.f as GeoDoc['facts'];
    if (d.s) doc.settings = { ...doc.settings, ...(d.s as Partial<GeoDoc['settings']>) };
    if ('p' in d) {
        if (d.p == null) delete doc.problem;
        else doc.problem = d.p;
    }
    if ('e' in d) {
        if (d.e == null) delete doc.exercise;
        else if (isPatch(d.e)) {
            if (!doc.exercise) throw new Error('Phần khác trỏ tới bài không có trong hình gốc');
            applyPatch(doc.exercise as unknown as Record<string, unknown>, d.e);
        } else doc.exercise = d.e as GeoDoc['exercise'];
    }
    if ('c' in d) {
        if (d.c == null) delete doc.camera;
        else doc.camera = d.c as GeoDoc['camera'];
    }
    return doc;
}
