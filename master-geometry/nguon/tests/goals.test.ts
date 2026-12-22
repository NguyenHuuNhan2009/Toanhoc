import { describe, expect, it } from 'vitest';
import { evaluateDoc } from '../src/geometry-core/evaluate';
import { fmtApprox } from '../src/geometry-core/exact';
import { buildProblem } from '../src/natural-language/build';
import { parseProblem } from '../src/natural-language/parser';
import { isUnsure, listGoals } from '../src/relations/goals';
import { answerLatex } from '../src/ui/format';

function read(text: string) {
    const P = parseProblem(text);
    const B = buildProblem(P);
    const { computed } = evaluateDoc(B.doc);
    const answers = B.answers.map((id) => {
        const c = id ? computed[id] : null;
        return c?.k === 'measure' ? answerLatex(c.result, P.unit) : null;
    });
    return { P, B, doc: B.doc, computed, goals: listGoals(B.doc, computed), answers };
}

const SQUARE = 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a, SA vuông góc với mặt phẳng (ABCD) và SA = a√2.';
const NUMBERS = 'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh 2, SA vuông góc với mặt phẳng (ABCD) và SA = 3.';

describe('mệnh đề đúng/sai', () => {
    it('chấm từng mệnh đề, mệnh đề sai kèm giá trị đúng', () => {
        const { goals } = read(`${SQUARE} Xét tính đúng sai của các mệnh đề sau:\na) BC ⊥ (SAB).\nb) Góc giữa SC và (ABCD) bằng 60°.\nc) Khoảng cách từ A đến (SBD) bằng a√10/5.\nd) Thể tích khối chóp S.ABCD bằng a³√2/3.`);
        expect(goals.map((g) => [g.label, g.word])).toEqual([['a', 'Đúng'], ['b', 'Sai'], ['c', 'Đúng'], ['d', 'Đúng']]);
        expect(goals[1].why).toBe('tính được $(SC, (ABCD)) = 45^\\circ$');
        expect(goals[0].why).toBe('');
        expect(goals.every((g) => g.claim)).toBe(true);
    });

    it('bốn phương án "khẳng định nào đúng" cũng được chấm; đề thiếu số liệu thì nói rõ là trên hình đang vẽ', () => {
        const { goals } = read('Cho hình chóp S.ABC có SA ⊥ (ABC) và đáy ABC là tam giác vuông tại B. Khẳng định nào sau đây đúng?\nA. BC ⊥ (SAB). B. BC ⊥ (SAC). C. AC ⊥ (SBC). D. AB ⊥ (SAC).');
        expect(goals.map((g) => g.word)).toEqual(['Đúng', 'Sai', 'Sai', 'Sai']);
        expect(goals[1].why).toMatch(/^trên hình đang vẽ, góc giữa/);
    });

    it('giá trị làm tròn: đúng khi làm tròn đúng, sai khi lệch, gần đúng khi đề viết "bằng"', () => {
        const { goals } = read(`${NUMBERS} Xét tính đúng sai của các mệnh đề sau:\na) SC ≈ 4,1.\nb) Góc giữa SC và (ABCD) gần bằng 47°.\nc) Độ dài SC khoảng 4,2.\nd) Độ dài SC bằng 4,12.`);
        expect(goals.map((g) => g.word)).toEqual(['Đúng', 'Đúng', 'Sai', 'Gần đúng']);
        expect(goals[0].why).toContain('\\sqrt{17}');
        const more = read(`${NUMBERS} Xét tính đúng sai của các mệnh đề sau:\na) Khoảng cách từ A đến (SBD) bằng 1,28 (làm tròn kết quả đến hàng phần trăm).\nb) Côsin góc giữa SC và (ABCD) xấp xỉ 0,69.\nc) Côsin góc giữa SC và (ABCD) xấp xỉ 0,68.`);
        expect(more.goals.map((g) => g.word)).toEqual(['Đúng', 'Đúng', 'Sai']);
    });
});

describe('điều cần chứng minh', () => {
    it('đọc riêng từng ý và kiểm tra trên hình, không dùng làm giả thiết', () => {
        const { P, goals } = read('Cho hình chóp S.ABC có đáy ABC là tam giác vuông tại B, SA vuông góc với đáy. Gọi H, K lần lượt là hình chiếu của A lên SB, SC.\na) Chứng minh BC ⊥ (SAB).\nb) Chứng minh SC ⊥ (AHK).');
        expect(goals.map((g) => [g.text, g.word, g.claim])).toEqual([
            ['BC ⊥ (SAB)', 'Đúng trên hình', false],
            ['SC ⊥ (AHK)', 'Đúng trên hình', false]
        ]);
        expect(P.facts.some((f) => f.status === 'used' && /BC ⊥|SC ⊥/.test(f.text))).toBe(false);
    });
    it('điều đề bảo chứng minh mà không đúng thì báo thẳng', () => {
        const { goals } = read(`${SQUARE} Chứng minh BC ⊥ (SAC).`);
        expect(goals.map((g) => g.word)).toEqual(['Không đúng trên hình']);
    });
});

describe('đáp số', () => {
    it('làm tròn đúng số chữ số đề yêu cầu, vẫn kèm dạng chính xác', () => {
        expect(read(`${NUMBERS} Tính khoảng cách từ A đến mặt phẳng (SBD) (làm tròn kết quả đến hàng phần trăm).`).answers).toEqual(['d(A, (SBD)) = \\dfrac{3\\sqrt{22}}{11} \\approx 1{,}28']);
        expect(read(`${NUMBERS} Tính góc giữa SC và mặt phẳng (ABCD), làm tròn đến hàng đơn vị của độ.`).answers).toEqual(['(SC, (ABCD)) \\approx 47^\\circ']);
        expect(fmtApprox(4.12310563, 4, 2)).toBe('4,12');
        expect(fmtApprox(4.12310563, 4)).toBe('4,1231');
    });
    it('hỏi côsin thì nêu côsin trước, số đo góc trong ngoặc', () => {
        expect(read(`${SQUARE} Tính côsin góc giữa SC và (ABCD).`).answers[0]).toBe('\\cos\\,(SC, (ABCD)) = \\dfrac{\\sqrt{2}}{2} \\approx 0{,}7071\\quad\\left(45^\\circ\\right)');
    });
    it('đáp số phụ thuộc số liệu minh họa thì có ghi chú; tỉ số thể tích thì không phụ thuộc', () => {
        const a = read('Cho hình chóp S.ABC. Gọi M là trung điểm của SA. Tính thể tích khối chóp S.MBC và tỉ số thể tích của khối chóp S.MBC và khối chóp S.ABC.');
        const [v, r] = a.B.answers.map((id) => a.doc.objects[id!]);
        expect(isUnsure(v)).toBe(true);
        expect(isUnsure(r)).toBe(false);
        expect(a.answers[1]).toContain('\\dfrac{1}{2}');
    });
    it('số liệu mâu thuẫn thì cảnh báo, không lặng lẽ chọn một số', () => {
        const { P } = read('Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy, SA = a, SC = 5a. Tính thể tích khối chóp.');
        expect(P.warnings.length + P.facts.filter((f) => f.status === 'unsupported').length).toBeGreaterThan(0);
    });
});
