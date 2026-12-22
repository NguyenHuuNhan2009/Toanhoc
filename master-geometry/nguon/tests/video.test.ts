import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { buildScript, timeline } from '../src/present/script';
import { cardHtml, revealAt, revealKey, summaryItems } from '../src/video/card';

const PROBLEM = 'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a√2. Tính góc giữa SC và (ABCD) và khoảng cách từ A đến (SBD). Tính thể tích khối chóp.';

function setup() {
    const { doc } = buildProblem(parseProblem(PROBLEM));
    const { computed } = evaluateDoc(doc);
    const shots = buildScript(doc, computed);
    return { doc, computed, shots, unit: doc.settings.unitSymbol };
}

describe('thẻ lời giải trong video', () => {
    it('hiện từng phần đúng nhịp trình chiếu: giả thiết lần lượt, rồi công thức, từng bước, kết quả', () => {
        const { computed, shots, unit } = setup();
        const q = shots.find((s) => s.measure && s.stepAt?.length && s.resultAt != null)!;
        expect(q).toBeTruthy();
        const at = (t: number) => cardHtml(q, revealAt(q, t, 0), computed, unit);
        expect(at(0.2)).not.toContain('v-formula');
        expect(at(1)).toContain('v-formula');
        expect(at(q.stepAt![0] - 0.01)).not.toContain('v-step');
        expect((at(q.stepAt![0] + 0.01).match(/class="v-step"/g) ?? []).length).toBe(1);
        expect(at(q.resultAt! - 0.01)).not.toContain('v-answer');
        expect(at(q.resultAt! + 0.01)).toContain('v-answer');
        // trạng thái chỉ đổi ở các mốc: cùng khóa thì cùng nội dung
        expect(revealKey(q, revealAt(q, 1.0, 0))).toBe(revealKey(q, revealAt(q, 1.05, 0)));

        const facts = shots.find((s) => (s.lines?.length ?? 0) >= 2)!;
        const n = (t: number) => (cardHtml(facts, revealAt(facts, t, 0), computed, unit).match(/<li>/g) ?? []).length;
        expect(n(0.3)).toBe(0);
        expect(n(0.6)).toBe(1);
        expect(n(1.2)).toBe(2);
    });

    it('mệnh đề đúng/sai: kết luận hiện sau lời giải, tổng kết có đủ Đúng/Sai', () => {
        const { doc } = buildProblem(parseProblem('Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA ⊥ (ABCD), SA = a√2. Xét tính đúng sai:\na) BC ⊥ (SAB).\nb) Góc giữa SC và (ABCD) bằng 60°.'));
        const { computed } = evaluateDoc(doc);
        const shots = buildScript(doc, computed);
        const b = shots.find((s) => s.kicker === 'Mệnh đề b')!;
        const at = (t: number) => cardHtml(b, revealAt(b, t, 0), computed, 'a');
        expect(at(b.verdictAt! - 0.01)).not.toContain('v-verdict');
        expect(at(b.verdictAt! + 0.01)).toContain('Sai');
        const sum = shots[shots.length - 1];
        const html = cardHtml(sum, revealAt(sum, sum.dur, summaryItems(sum, computed, 'a').length), computed, 'a');
        expect((html.match(/class="v-goal"/g) ?? []).length).toBe(2);
        expect(html).toMatch(/Đúng[^]*Sai/);
    });

    it('cảnh tổng kết liệt kê đủ đáp số, không có nút bấm của trình chiếu', () => {
        const { computed, shots, unit } = setup();
        const sum = shots[shots.length - 1];
        const items = summaryItems(sum, computed, unit);
        expect(items.length).toBe(3);
        const html = cardHtml(sum, revealAt(sum, sum.dur, items.length), computed, unit);
        expect((html.match(/class="v-sum"/g) ?? []).length).toBe(3);
        expect(html).toContain('MASTER GEOMETRY 3D');
        expect(html).not.toMatch(/<button/);
        expect(timeline(shots).total).toBeGreaterThan(20);
    });
});
