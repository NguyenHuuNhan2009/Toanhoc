// Kiểm thử bộ nhận diện câu hỏi / đáp án trên nhiều cách trình bày đề khác nhau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractQuestions, splitChoices, draftToOptions, draftToContent } from '../server/parsing/extract-questions.ts';
import { matchEntries, parseAnswerLines } from '../server/parsing/extract-answers.ts';
import { interpretAnswer, isAnswerHeading } from '../server/parsing/patterns.ts';
import { ommlToLatex } from '../server/parsing/omml.ts';
import { parseXml, find } from '../server/parsing/xml.ts';
import { extractTxt } from '../server/parsing/simple.ts';
import { parseContent, collectMediaIds } from '../shared/content.ts';
import type { SourceLine } from '../server/parsing/types.ts';

const L = (text: string): SourceLine[] => text.split('\n').filter((t) => t.trim()).map((t) => ({ text: t.trim(), origin: 'txt', table: t.trim().startsWith('|') }));

test('tách phương án trên một dòng, nhiều dòng, OCR dính chữ; không tách nhầm trong câu', () => {
    assert.deepEqual(splitChoices('A. 2   B. 3   C. 4   D. 5', 'A')!.map((c) => c.content), ['2', '3', '4', '5']);
    assert.deepEqual(splitChoices('A.1 B.2 C.3 D. 4', 'A')!.map((c) => c.key), ['A', 'B', 'C', 'D']);
    assert.deepEqual(splitChoices('C. $x=1$  D. $x = 2$', 'C')!.map((c) => c.content), ['$x=1$', '$x = 2$']);
    assert.equal(splitChoices('Cho tam giác ABC vuông tại A. Biết AB = 3', 'A'), null);
    assert.deepEqual(splitChoices('A. tam giác ABC. Không thuộc B. 2', 'A')!.length, 2);
    assert.equal(splitChoices('B. 3', 'A'), null);
});

test('đề nhiều phần, số câu đánh lại, đáp án theo phần; lời giải ghi kèm và "Chọn"', () => {
    const ex = extractQuestions(
        L(`ĐỀ THI THỬ MÔN TOÁN
Thời gian làm bài: 90 phút
PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn. Mỗi câu 0,25 điểm.
Câu 1. Một cộng một bằng
A. 1  B. 2  C. 3  D. 4
Lời giải: 1 + 1 = 2. Chọn B.
Câu 2: Hai nhân hai bằng
A. 4
B. 5
C. 6
D. 8
PHẦN II. Câu trắc nghiệm đúng sai.
Câu 1. Cho số 6.
a) 6 là số chẵn.
b) 6 chia hết cho 4.
PHẦN III. Câu trắc nghiệm trả lời ngắn.
Câu 1. Tính 7 x 8.
BẢNG ĐÁP ÁN
PHẦN I
| Câu | 1 | 2 |
| Đáp án | B | A |
PHẦN II
Câu 1: a) Đúng b) Sai
PHẦN III
Câu 1: 56`)
    );
    assert.equal(ex.questions.length, 4);
    assert.deepEqual(ex.questions.map((q) => q.type), ['single_choice', 'single_choice', 'true_false', 'short_answer']);
    assert.deepEqual(ex.questions.map((q) => q.sectionIndex), [0, 0, 1, 2]);
    assert.equal(ex.questions[0].score, 0.25);
    assert.equal(ex.questions[0].solutionAnswer, 'B');
    assert.equal(ex.meta.durationSeconds, 5400);
    assert.ok(ex.sections[0].title.startsWith('PHẦN I. Câu trắc nghiệm nhiều phương án'));
    const ap = parseAnswerLines(ex.answerLines);
    const m = matchEntries(ap.entries, ex.questions.map((q) => ({ sectionIndex: q.sectionIndex, number: q.number })), ex.sections.length);
    assert.equal(m.ambiguous, false);
    const byQ = new Map<number, string>();
    m.index.forEach((qi, i) => byQ.set(qi, ap.entries[i].raw));
    assert.equal(byQ.get(0), 'B');
    assert.equal(byQ.get(1), 'A');
    assert.deepEqual(interpretAnswer('true_false', draftToOptions(ex.questions[2]), byQ.get(2)!), { value: { values: { a: true, b: false } } });
    assert.deepEqual(interpretAnswer('short_answer', draftToOptions(ex.questions[3]), byQ.get(3)!), { value: { text: '56' }, accepted: [] });
});

test('bảng đáp án dạng "Câu 1: A" không có tiêu đề vẫn được nhận là phần đáp án', () => {
    const ex = extractQuestions(L(`Câu 1. Hỏi một\nA. x B. y C. z D. t\nCâu 2. Hỏi hai\nA. x B. y C. z D. t\nCâu 1: C\nCâu 2: A`));
    assert.equal(ex.questions.length, 2);
    assert.equal(ex.answerLines.length, 2);
    const ap = parseAnswerLines(ex.answerLines);
    assert.deepEqual(ap.entries.map((e) => [e.number, e.raw]), [[1, 'C'], [2, 'A']]);
});

test('các kiểu bảng đáp án: gọn, hai hàng số/chữ, nhiều câu một dòng, Đúng/Sai dạng bảng', () => {
    const a = parseAnswerLines(L('1.A 2-B 3:C 4D'));
    assert.deepEqual(a.entries.map((e) => e.raw), ['A', 'B', 'C', 'D']);
    const b = parseAnswerLines(L('1 2 3 4 5\nA B C D A'));
    assert.deepEqual(b.entries.map((e) => `${e.number}${e.raw}`), ['1A', '2B', '3C', '4D', '5A']);
    const c = parseAnswerLines(L('Câu 1: A   Câu 2: D   Câu 3: B'));
    assert.deepEqual(c.entries.map((e) => e.raw), ['A', 'D', 'B']);
    const d = parseAnswerLines(L('| Câu | Lệnh hỏi | Đáp án |\n| 1 | a) | Đ |\n| | b) | S |\n| | c) | S |\n| | d) | Đ |'));
    assert.equal(d.entries.length, 1);
    assert.deepEqual(interpretAnswer('true_false', { kind: 'true_false', statements: ['a', 'b', 'c', 'd'].map((key) => ({ key, content: key })) }, d.entries[0].raw), {
        value: { values: { a: true, b: false, c: false, d: true } }
    });
    const e = parseAnswerLines(L('1. ĐSĐS\n2. SSĐĐ'));
    assert.deepEqual(e.entries.map((x) => x.raw.replace(/\s/g, '')), ['ĐSĐS', 'SSĐĐ']);
    const dup = parseAnswerLines(L('Câu 1: A\nCâu 1: B'));
    assert.equal(dup.duplicates.length, 1);
});

test('diễn giải đáp án: không đoán khi không chắc', () => {
    const mc = { kind: 'single_choice' as const, choices: ['A', 'B', 'C', 'D'].map((key) => ({ key, content: key })) };
    assert.ok('error' in interpretAnswer('single_choice', mc, 'E'));
    assert.ok('error' in interpretAnswer('single_choice', mc, 'A hoặc B'));
    assert.deepEqual(interpretAnswer('single_choice', mc, 'Chọn C.'), { value: { choice: 'C' } });
    const tf = { kind: 'true_false' as const, statements: ['a', 'b', 'c', 'd'].map((key) => ({ key, content: key })) };
    assert.ok('error' in interpretAnswer('true_false', tf, 'ĐSĐ'));
    assert.deepEqual(interpretAnswer('true_false', tf, 'Đ - S - Đ - S'), { value: { values: { a: true, b: false, c: true, d: false } } });
    const sa = { kind: 'short_answer' as const, inputHint: '', maxLength: 20 };
    assert.deepEqual(interpretAnswer('short_answer', sa, '0,5 hoặc 1/2'), { value: { text: '0,5' }, accepted: ['1/2'] });
});

test('nhận tiêu đề phần đáp án, không nhầm với "Đáp án: A" của một câu', () => {
    assert.ok(isAnswerHeading('ĐÁP ÁN'));
    assert.ok(isAnswerHeading('BẢNG ĐÁP ÁN'));
    assert.ok(isAnswerHeading('Đáp án'));
    assert.ok(isAnswerHeading('ĐÁP ÁN VÀ LỜI GIẢI CHI TIẾT'));
    assert.ok(isAnswerHeading('HƯỚNG DẪN GIẢI CHI TIẾT'));
    assert.ok(!isAnswerHeading('Đáp án: A'));
    assert.ok(!isAnswerHeading('ĐÁP ÁN C'));
    assert.ok(!isAnswerHeading('Hướng dẫn giải'));
});

test('câu hỏi có số không liên tục bị gắn cờ; câu không thấy phương án vẫn giữ đủ chữ', () => {
    const ex = extractQuestions(L('Câu 1. Một\nA. 1 B. 2 C. 3 D. 4\nCâu 3. Ba\nA. 1 B. 2 C. 3 D. 4\nCâu 4. Bốn câu tự luận\na) ý một'));
    assert.ok(ex.questions[1].notes.some((n) => n.code === 'number_issue'));
    const q4 = ex.questions[2];
    assert.equal(q4.type, 'short_answer');
    assert.ok(draftToContent(q4).includes('a) ý một'));
});

test('OMML (công thức Word) -> LaTeX: phân số, căn, mũ, tích phân, hệ phương trình, vector', () => {
    const t = (inner: string) => ommlToLatex(find(parseXml(`<w><m:oMath>${inner}</m:oMath></w>`)[0], 'm:oMath')!);
    const r = (s: string) => `<m:r><m:t>${s}</m:t></m:r>`;
    assert.equal(t(`<m:f><m:num>${r('1')}</m:num><m:den>${r('2')}</m:den></m:f>`), '\\frac{1}{2}');
    assert.equal(t(`<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${r('x')}</m:e></m:rad>`), '\\sqrt{x}');
    assert.equal(t(`<m:rad><m:deg>${r('3')}</m:deg><m:e>${r('x')}</m:e></m:rad>`), '\\sqrt[3]{x}');
    assert.equal(t(`<m:sSup><m:e>${r('x')}</m:e><m:sup>${r('2')}</m:sup></m:sSup>`), 'x^{2}');
    assert.equal(t(`<m:nary><m:naryPr><m:chr m:val="∫"/></m:naryPr><m:sub>${r('0')}</m:sub><m:sup>${r('1')}</m:sup><m:e>${r('f(x)dx')}</m:e></m:nary>`), '\\int_{0}^{1} f(x)dx');
    assert.equal(
        t(`<m:d><m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr><m:e><m:eqArr><m:e>${r('x+y=1')}</m:e><m:e>${r('x-y=3')}</m:e></m:eqArr></m:e></m:d>`),
        '\\begin{cases} x+y=1 \\\\ x-y=3 \\end{cases}'
    );
    assert.equal(t(`<m:acc><m:accPr><m:chr m:val="⃗"/></m:accPr><m:e>${r('AB')}</m:e></m:acc>`), '\\overrightarrow{AB}');
    assert.equal(t(`${r('x∈ℝ, x≥0')}`), 'x\\in \\mathbb{R}, x\\ge 0');
    assert.equal(t(`<m:func><m:fName><m:limLow><m:e>${r('lim')}</m:e><m:lim>${r('x→0')}</m:lim></m:limLow></m:fName><m:e>${r('x')}</m:e></m:func>`), '\\lim_{x\\rightarrow 0} x');
});

test('TXT giữ khối $$...$$ nhiều dòng; nội dung: công thức, ảnh, bảng', () => {
    const d = extractTxt(Buffer.from('Câu 1. Tính\n$$\\int_0^1\nx\\,dx$$\nA. 1 B. 2'));
    assert.equal(d.lines[1].text, '$$\\int_0^1 x\\,dx$$');
    const blocks = parseContent('Cho $x^2$ và\n\n$$\\frac12$$\n\n![hình](media:abcdef12)\n\n| x | 1 |\n|---|---|\n| y | 2 |');
    assert.deepEqual(blocks.map((b) => b.t), ['para', 'display', 'image', 'table']);
    assert.deepEqual(collectMediaIds('a ![](media:abcdef12) b ![x](media:zzzzzz99)'), ['abcdef12', 'zzzzzz99']);
});

test('mệnh đề a) b) c) d) trên cùng một dòng; đáp án viết ngay sau tiêu đề phần (ví dụ trong README)', () => {
    const ex = extractQuestions(
        L(`PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.
Câu 1 (0,25 điểm). Đạo hàm của hàm số $y = x^3$ là
A. $3x^2$   B. $x^2$   C. $3x$   D. $x$
PHẦN II. Câu trắc nghiệm đúng sai.
Câu 1. Cho cấp số nhân $(u_n)$ có $u_1 = 1$ và công bội $q = 2$.
a) $u_2 = 2$.   b) $u_3 = 4$.   c) $u_4 = 6$.   d) Tổng ba số hạng đầu bằng 8.
PHẦN III. Câu trắc nghiệm trả lời ngắn.
Câu 1. Tính $\\int_0^1 2f(x)\\,dx$ biết $\\int_0^1 f(x)\\,dx = 3$.
ĐÁP ÁN
PHẦN I: 1.A
PHẦN II: Câu 1: a) Đ  b) Đ  c) S  d) S
PHẦN III: Câu 1: 6 hoặc 6,0`)
    );
    assert.equal(ex.questions.length, 3);
    assert.equal(ex.questions[0].score, 0.25);
    assert.deepEqual(ex.questions[1].lettered.map((s) => s.content), ['$u_2 = 2$.', '$u_3 = 4$.', '$u_4 = 6$.', 'Tổng ba số hạng đầu bằng 8.']);
    const ap = parseAnswerLines(ex.answerLines);
    assert.deepEqual(
        ap.entries.map((e) => [e.sectionIdx, e.number, e.raw.replace(/\s+/g, ' ')]),
        [
            [0, 1, 'A'],
            [1, 1, 'a) Đ b) Đ c) S d) S'],
            [2, 1, '6 hoặc 6,0']
        ]
    );
    // không tách nhầm khi chữ thường có dấu chấm nằm giữa câu, hay ký hiệu khác kiểu
    const one = extractQuestions(L('Câu 1. Cho hai số a và b.\na) Với mọi số thực b. Ta có a + b = b + a.\nb) Sai.'));
    assert.deepEqual(one.questions[0].lettered.map((s) => s.key), ['a', 'b']);
    assert.equal(one.questions[0].lettered[0].content, 'Với mọi số thực b. Ta có a + b = b + a.');
});
