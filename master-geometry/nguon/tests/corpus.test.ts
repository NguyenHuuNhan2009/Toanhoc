import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { shownFacts } from '../src/natural-language/words';
import { checkFact } from '../src/relations/relations';
import { CORPUS, type CorpusItem } from './corpus';
import { EXAMS, STATEMENTS, VARIED } from './corpus-more';
import { ROUND } from './corpus-round';

const deg = (x: number) => (x * 180) / Math.PI;

/** đọc đề, dựng hình rồi so mọi đáp số, mọi dữ kiện và mọi mệnh đề với điều mong đợi */
function run(c: CorpusItem) {
    const P = parseProblem(c.text);
    const B = buildProblem(P);
    const { computed } = evaluateDoc(B.doc);
    const got = B.doc.order.flatMap((id) => {
        if (B.doc.objects[id].kind !== 'measure') return [];
        const v = computed[id];
        if (v?.k !== 'measure' || !v.result.ok) return [NaN];
        return [v.result.dim === 0 && !v.result.pure ? deg(v.result.value) : v.result.value];
    });
    const status = (f: (typeof B.goals)[number]) => (f.check ? checkFact(B.doc, computed, f).status : 'missing');
    return {
        got,
        // dữ kiện chưa dùng tới, hoặc tự đặt số khi đề đã cho đủ
        odd: shownFacts(P).filter((f) => f.status === 'unsupported' || (f.status === 'illustrative' && !c.free)).map((f) => `[${f.status}] ${f.text}`),
        notes: [...P.warnings, ...B.notes],
        proofs: B.goals.filter((f) => f.goal === 'proof').map(status),
        claims: B.goals.filter((f) => f.goal === 'claim').map((f) => ({ ok: 'Đ', broken: 'S' })[status(f) as 'ok' | 'broken'] ?? '?').join('')
    };
}

describe.each([
    ['các dạng cơ bản', CORPUS],
    ['nhiều cách viết', VARIED],
    ['mệnh đề, chứng minh, tỉ số, phương trình', STATEMENTS],
    ['theo dạng đề thi', EXAMS],
    ['khối tròn xoay, thiết diện', ROUND]
])('Đọc đề — %s', (_, items) => {
    it.each(items.map((c) => [c.id, c] as const))('%s', (_id, c) => {
        const r = run(c);
        expect(r.odd, c.text).toEqual([]);
        expect(r.notes, c.text).toEqual([]);
        expect(r.got.length, c.text).toBe(c.want.length);
        r.got.forEach((g, i) => expect(Math.abs(g - c.want[i]), `${c.text}\ncâu ${i + 1}: cần ${c.want[i]}, được ${g}`).toBeLessThan(1e-6 * Math.max(1, Math.abs(c.want[i]))));
        expect(r.proofs, c.text).toEqual(Array(c.proofs ?? 0).fill('ok'));
        expect(r.claims, c.text).toBe(c.claims ?? '');
    });
});
