// Trợ lý nhập đề (luật, KHÔNG dùng AI): đọc đề bài tiếng Việt → dữ kiện có cấu trúc → tham số của khối.
// Nguyên tắc: chỉ dùng những gì đề nêu; dữ kiện thiếu được đánh dấu "minh họa" và hiển thị rõ để sửa;
// dữ kiện không đọc được, hoặc mâu thuẫn với phần còn lại, được liệt kê riêng chứ không đoán.

import { assemble, consFacts, type Assembled, type ReadFact } from './assemble';
import { detectSolid, readStatement } from './facts';
import type { FactStatus, ParsedProblem } from './problem';
import { namesOf, needs, orderCons } from './solve';
import { normalizeStatement, skeleton } from './text';
import { constructionText } from './words';

export { lengthValue, strip } from './text';
export type { FactStatus, ParsedProblem, PConstruction, PFact, PMark, PPlaneDef, PProof, PQuestion, PRef } from './problem';

const num = (s: string) => Number(s.replace(',', '.'));

export function parseProblem(raw: string): ParsedProblem {
    const S = normalizeStatement(raw);
    const T = skeleton(S);
    const P: ParsedProblem = { raw, template: null, params: {}, title: 'Bài toán', unit: '', facts: [], constructions: [], questions: [], planes: [], planeDefs: [], proofs: [], warnings: [], recognized: false };
    const facts: ReadFact[] = [];
    const done: [number, number][] = [];

    // ---------------- tọa độ Oxyz: A(1; 2; 3), (P): x + 2y - z + 3 = 0
    const N = '\\s*(-?\\s?\\d+(?:[.,]\\d+)?)\\s*';
    for (const m of T.matchAll(new RegExp(`([A-Z](?:'{1,2}|\\d)?)\\s*\\(${N}[;,]${N}[;,]${N}\\)`, 'g'))) {
        const name = m[1];
        done.push([m.index, m.index + m[0].length]);
        if (P.constructions.some((c) => c.name === name)) continue;
        const [x, y, z] = [m[2], m[3], m[4]].map((s) => num(s.replace(/\s/g, '')));
        P.constructions.push({ kind: 'coords', name, x, y, z });
        facts.push({ at: m.index, text: `${name}(${m[2].replace(/\s/g, '')}; ${m[3].replace(/\s/g, '')}; ${m[4].replace(/\s/g, '')})`, status: 'used' });
    }
    const hasCoords = P.constructions.length > 0;
    for (const m of T.matchAll(/\(([A-Z]|[αβγ])\)\s*:\s*([-+0-9xyz.,\s]+)=\s*0(?![.,]?\d)/g)) {
        const eq = planeCoeffs(m[2]);
        if (!eq) continue;
        done.push([m.index, m.index + m[0].length]);
        P.planes.push({ name: `(${m[1]})`, eq });
        facts.push({ at: m.index, text: `Mặt phẳng (${m[1]}): ${m[2].trim()} = 0`, status: 'used' });
    }

    if (hasCoords) {
        const at = new Set(P.constructions.map((c) => c.name));
        for (const m of T.matchAll(/(?:hinh chop|khoi chop|tu dien|tam giac|tu giac|hinh binh hanh|hinh hop|hinh lap phuong|hinh vuong|hinh thoi|hinh chu nhat|lang tru|(?:ba|bon|hai|cac) diem) ((?:[A-Z](?:'{1,2}|\d)?){3,8}|[A-Z](?:'{1,2}|\d)?(?:, ?[A-Z](?:'{1,2}|\d)?)+)(?:\.[A-Z']+)? (?:voi|co|biet)(?![a-z])/g))
            if (namesOf(m[1]).every((n) => at.has(n))) done.push([m.index, m.index + m[0].length]);
    }
    const solid = hasCoords ? null : detectSolid(T);
    const st = readStatement(S, T, solid, done);
    P.questions = st.questions;
    P.proofs = st.proofs;
    P.planeDefs = st.planeDefs;
    P.read = { text: S, marks: st.marks };
    if (st.faces.length) P.faces = st.faces;
    if (st.circles.length) P.circles = st.circles;
    if (st.usesA) P.unit = 'a';

    if (hasCoords) {
        P.title = 'Bài toán tọa độ Oxyz';
        P.recognized = true;
        const known = P.constructions.map((c) => c.name);
        const { ok, left } = orderCons(known, st.cons.map((c) => c.c), known);
        P.constructions.push(...ok);
        for (const c of left) P.warnings.push(`Chưa dựng được điểm ${c.name}: thiếu ${needs(c, known).filter((n) => !P.constructions.some((x) => x.name === n)).join(', ') || 'dữ kiện'}`);
        facts.push(...consFacts(st.cons));
        for (const it of st.items) facts.push({ at: it.at, text: it.text, status: 'unsupported', note: 'Chưa dùng: hình đã được xác định bởi tọa độ' });
    } else if (solid) {
        let r: Assembled | null = null;
        try {
            r = assemble(solid, st);
        } catch {
            P.warnings.push(`Đọc được ${solid.title.toLowerCase()} nhưng các dữ kiện không ghép lại thành một hình. Hãy xem lại đề.`);
        }
        if (r) {
            P.recognized = true;
            P.title = r.title;
            P.template = r.template;
            P.params = r.params;
            P.solved = r.params;
            P.labels = r.labels;
            if (Object.keys(r.names).length) P.names = r.names;
            P.constructions = r.constructions;
            P.unit = r.unit;
            P.warnings.push(...r.warnings);
            if (r.alt) P.alt = r.alt;
            facts.push(...r.facts);
        }
    } else {
        P.warnings.push('Chưa nhận dạng được loại hình. Hãy chọn hình trong thư viện hoặc viết rõ hơn (ví dụ: "hình chóp tứ giác đều S.ABCD cạnh đáy a, chiều cao 2a").');
    }
    for (const d of st.planeDefs) if (d.text) facts.push({ at: S.indexOf(d.text), text: d.text, status: 'used' });
    for (const c of P.constructions) if (st.given.includes(c.name)) facts.push({ at: Infinity, text: `${constructionText(c)} (đề không đặt tên điểm này)`, status: 'info' });
    // dữ kiện của đề theo thứ tự đọc; phần suy ra và minh họa đứng sau
    const order = (s: FactStatus) => (s === 'derived' ? 1 : s === 'illustrative' ? 2 : 0);
    facts.sort((a, b) => order(a.status) - order(b.status) || a.at - b.at);
    P.facts = facts.map(({ text, status, note, param }) => ({ text: capital(text), status, ...(note ? { note } : {}), ...(param ? { param } : {}) }));
    if (P.recognized) for (const u of st.unread) P.facts.push({ text: capital(u), status: 'unsupported', note: 'Chưa đọc được phần này' });
    return P;
}

const capital = (s: string) => (/^[a-zà-ỹđ]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);

function planeCoeffs(s: string): [number, number, number, number] | null {
    const src = s.replace(/\s+/g, '').replace(/,/g, '.');
    const c: Record<string, number> = { x: 0, y: 0, z: 0, '': 0 };
    let any = false;
    for (const m of src.matchAll(/([+-]?)(\d*(?:\.\d+)?)([xyz]?)/g)) {
        if (!m[0] || (m[2] === '' && m[3] === '')) continue;
        c[m[3]] += (m[1] === '-' ? -1 : 1) * (m[2] === '' ? 1 : Number(m[2]));
        any = true;
    }
    if (!any || (c.x === 0 && c.y === 0 && c.z === 0)) return null;
    return [c.x, c.y, c.z, c['']];
}
