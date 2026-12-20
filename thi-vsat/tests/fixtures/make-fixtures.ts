// npm run fixtures — sinh lại:
//   tests/fixtures/de-mau-minh-hoa.json   đề mẫu minh hoạ (tự soạn) dùng cho "npm run seed:demo" và kiểm thử
//   tests/fixtures/generated/*            các file PDF/DOCX/ảnh/TXT để thử tính năng tải đề bằng tay
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeDocx, makeFigurePng, makeQuestionPng, makeScanPdf, makeTextPdf, TXT_ANSWERS, TXT_EXAM } from './builders.ts';

const here = path.dirname(fileURLToPath(import.meta.url));

export function demoExamJson() {
    const fig = `data:image/png;base64,${makeFigurePng().toString('base64')}`;
    const tiers = { mode: 'tiers', tiers: [0, 0.1, 0.25, 0.5, 1] };
    return {
        format: 'vsat-cbt/1',
        exam: {
            title: 'Đề mẫu minh hoạ — Thi thử Toán trên máy tính',
            subject: 'Toán',
            examCode: 'MH-01',
            description: 'Đề tự soạn để minh hoạ và kiểm thử hệ thống (không phải đề chính thức). Gồm đủ 4 dạng câu: trắc nghiệm, Đúng/Sai, ghép hợp, trả lời ngắn.',
            durationMinutes: 30,
            settings: {
                instructions:
                    'Đề gồm 13 câu, thang điểm 10.\n- Câu 1–6: chọn một phương án đúng (0,5 điểm/câu).\n- Câu 7–8: chọn Đúng hoặc Sai cho từng ý; điểm theo số ý đúng: 1 ý 0,1; 2 ý 0,25; 3 ý 0,5; 4 ý 1 điểm.\n- Câu 9: ghép hợp, điểm chia đều theo số cặp ghép đúng (1 điểm).\n- Câu 10–13: điền kết quả (1 điểm/câu). Số thập phân dùng dấu phẩy, ví dụ 0,5.',
                allowReviewAnswers: true,
                allowViewCorrect: true,
                allowViewExplanation: true,
                allowRetake: true,
                maxAttempts: 0,
                rounding: { decimals: 2, mode: 'half_up' }
            }
        },
        media: { 'do-thi': fig },
        questions: [
            {
                number: 1, section: 'Phần I. Trắc nghiệm nhiều phương án', type: 'single_choice', score: 0.5,
                content: 'Đạo hàm của hàm số $y = x^3 - 3x^2 + 2$ là',
                choices: [
                    { key: 'A', content: '$y\' = 3x^2 - 6x$' },
                    { key: 'B', content: '$y\' = 3x^2 - 3x$' },
                    { key: 'C', content: '$y\' = x^2 - 6x$' },
                    { key: 'D', content: '$y\' = 3x^2 - 6x + 2$' }
                ],
                answer: 'A', explanation: '$y\' = 3x^2 - 6x$ (đạo hàm của hằng số bằng 0).'
            },
            {
                number: 2, section: 'Phần I. Trắc nghiệm nhiều phương án', type: 'single_choice', score: 0.5,
                content: 'Tích phân $\\displaystyle\\int_0^1 2x\\,dx$ bằng',
                choices: [{ key: 'A', content: '$2$' }, { key: 'B', content: '$1$' }, { key: 'C', content: '$\\dfrac{1}{2}$' }, { key: 'D', content: '$0$' }],
                answer: 'B', explanation: '$\\displaystyle\\int_0^1 2x\\,dx = \\left. x^2 \\right|_0^1 = 1$.'
            },
            {
                number: 3, section: 'Phần I. Trắc nghiệm nhiều phương án', type: 'single_choice', score: 0.5,
                content: 'Giá trị của $\\log_2 8$ bằng',
                choices: [{ key: 'A', content: '$2$' }, { key: 'B', content: '$4$' }, { key: 'C', content: '$3$' }, { key: 'D', content: '$8$' }],
                answer: 'C', explanation: '$8 = 2^3$ nên $\\log_2 8 = 3$.'
            },
            {
                number: 4, section: 'Phần I. Trắc nghiệm nhiều phương án', type: 'single_choice', score: 0.5,
                content: 'Nghiệm của phương trình $2^{x-1} = 4$ là',
                choices: [{ key: 'A', content: '$x = 1$' }, { key: 'B', content: '$x = 2$' }, { key: 'C', content: '$x = 4$' }, { key: 'D', content: '$x = 3$' }],
                answer: 'D', explanation: '$2^{x-1} = 2^2 \\Leftrightarrow x - 1 = 2 \\Leftrightarrow x = 3$.'
            },
            {
                number: 5, section: 'Phần I. Trắc nghiệm nhiều phương án', type: 'single_choice', score: 0.5,
                content: 'Giới hạn $\\displaystyle\\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2}$ bằng',
                choices: [{ key: 'A', content: '$0$' }, { key: 'B', content: '$2$' }, { key: 'C', content: '$4$' }, { key: 'D', content: 'Không tồn tại' }],
                answer: 'C', explanation: '$\\dfrac{x^2-4}{x-2} = x + 2 \\to 4$ khi $x \\to 2$.'
            },
            {
                number: 6, section: 'Phần I. Trắc nghiệm nhiều phương án', type: 'single_choice', score: 0.5,
                content: 'Cho hàm số $y = f(x)$ có đồ thị như hình bên. Hàm số đạt cực tiểu tại\n\n![Đồ thị hàm số](media:do-thi)',
                choices: [{ key: 'A', content: '$x = -1$' }, { key: 'B', content: '$x = 0$' }, { key: 'C', content: '$x = 1$' }, { key: 'D', content: '$x = 2$' }],
                answer: 'C', explanation: 'Đồ thị có điểm thấp nhất (đỉnh parabol) tại $(1; -1)$ nên hàm số đạt cực tiểu tại $x = 1$.'
            },
            {
                number: 7, section: 'Phần II. Trắc nghiệm Đúng/Sai', type: 'true_false', score: 1, partialCredit: tiers,
                content: 'Cho hàm số $f(x) = x^3 - 3x$.',
                statements: [
                    { key: 'a', content: "$f'(x) = 3x^2 - 3$." },
                    { key: 'b', content: 'Hàm số đồng biến trên khoảng $(-1; 1)$.' },
                    { key: 'c', content: 'Hàm số đạt cực đại tại $x = -1$.' },
                    { key: 'd', content: 'Giá trị nhỏ nhất của $f(x)$ trên đoạn $[0; 2]$ bằng $-2$.' }
                ],
                answer: { a: true, b: false, c: true, d: true },
                explanation: "$f'(x) = 3x^2 - 3$; $f'(x) < 0$ trên $(-1;1)$ nên hàm số nghịch biến ở đó; $f'$ đổi dấu từ dương sang âm tại $x=-1$ nên đạt cực đại; trên $[0;2]$: $f(0)=0$, $f(1)=-2$, $f(2)=2$ nên giá trị nhỏ nhất là $-2$."
            },
            {
                number: 8, section: 'Phần II. Trắc nghiệm Đúng/Sai', type: 'true_false', score: 1, partialCredit: tiers,
                content: 'Trong không gian $Oxyz$, cho $\\vec{a} = (1; 2; 2)$ và $\\vec{b} = (2; -1; 0)$.',
                statements: [
                    { key: 'a', content: '$|\\vec{a}| = 3$.' },
                    { key: 'b', content: '$\\vec{a} \\cdot \\vec{b} = 0$.' },
                    { key: 'c', content: '$\\vec{a} + \\vec{b} = (3; 1; 3)$.' },
                    { key: 'd', content: 'Hai vectơ $\\vec{a}$ và $\\vec{b}$ cùng phương.' }
                ],
                answer: 'ĐĐSS',
                explanation: '$|\\vec a| = \\sqrt{1+4+4} = 3$; $\\vec a\\cdot\\vec b = 2 - 2 + 0 = 0$; $\\vec a + \\vec b = (3; 1; 2)$; hai vectơ vuông góc nên không cùng phương.'
            },
            {
                number: 9, section: 'Phần III. Ghép hợp', type: 'matching', score: 1, partialCredit: { mode: 'proportional' },
                content: 'Ghép mỗi hàm số ở cột A với đạo hàm của nó ở cột B.',
                leftTitle: 'Hàm số', rightTitle: 'Đạo hàm',
                left: [{ key: '1', content: '$y = \\sin x$' }, { key: '2', content: '$y = e^{2x}$' }, { key: '3', content: '$y = \\ln x$' }],
                right: [{ key: 'a', content: "$y' = \\dfrac{1}{x}$" }, { key: 'b', content: "$y' = \\cos x$" }, { key: 'c', content: "$y' = 2e^{2x}$" }, { key: 'd', content: "$y' = -\\cos x$" }],
                answer: '1-b, 2-c, 3-a',
                explanation: "$(\\sin x)' = \\cos x$; $(e^{2x})' = 2e^{2x}$; $(\\ln x)' = \\dfrac1x$."
            },
            {
                number: 10, section: 'Phần IV. Trả lời ngắn', type: 'short_answer', score: 1,
                content: 'Cho cấp số cộng $(u_n)$ có $u_1 = 2$ và công sai $d = 3$. Tính $u_{10}$.',
                inputHint: 'Nhập một số nguyên.', answer: '29', explanation: '$u_{10} = u_1 + 9d = 2 + 27 = 29$.'
            },
            {
                number: 11, section: 'Phần IV. Trả lời ngắn', type: 'short_answer', score: 1,
                content: 'Tính diện tích hình phẳng giới hạn bởi đồ thị $y = x^2$, trục hoành và hai đường thẳng $x = 0$, $x = 3$.',
                inputHint: 'Nhập một số.', answer: '9', explanation: '$S = \\displaystyle\\int_0^3 x^2\\,dx = \\left.\\frac{x^3}{3}\\right|_0^3 = 9$.'
            },
            {
                number: 12, section: 'Phần IV. Trả lời ngắn', type: 'short_answer', score: 1,
                content: 'Một hộp có 4 viên bi đỏ và 6 viên bi xanh. Lấy ngẫu nhiên 2 viên. Tính xác suất để lấy được 2 viên cùng màu (làm tròn đến hàng phần trăm).',
                inputHint: 'Làm tròn đến hàng phần trăm, dùng dấu phẩy. Ví dụ: 0,25', answer: '0,47',
                explanation: '$P = \\dfrac{C_4^2 + C_6^2}{C_{10}^2} = \\dfrac{6 + 15}{45} = \\dfrac{7}{15} \\approx 0{,}47$.'
            },
            {
                number: 13, section: 'Phần IV. Trả lời ngắn', type: 'short_answer', score: 1,
                content: 'Trong không gian $Oxyz$, tính khoảng cách từ điểm $M(1; 2; 3)$ đến mặt phẳng $(P): 2x - y + 2z - 3 = 0$.',
                inputHint: 'Nhập một số.', answer: '1',
                explanation: '$d = \\dfrac{|2 - 2 + 6 - 3|}{\\sqrt{4 + 1 + 4}} = \\dfrac{3}{3} = 1$.'
            }
        ]
    };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
    fs.writeFileSync(path.join(here, 'de-mau-minh-hoa.json'), JSON.stringify(demoExamJson(), null, 2) + '\n');
    const out = path.join(here, 'generated');
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, 'de-pdf-co-chu.pdf'), await makeTextPdf());
    fs.writeFileSync(path.join(out, 'de-pdf-scan.pdf'), await makeScanPdf());
    fs.writeFileSync(path.join(out, 'de-word.docx'), await makeDocx());
    fs.writeFileSync(path.join(out, 'cau-hoi-anh.png'), makeQuestionPng());
    fs.writeFileSync(path.join(out, 'de-tach-dap-an.txt'), TXT_EXAM);
    fs.writeFileSync(path.join(out, 'dap-an-rieng.txt'), TXT_ANSWERS);
    console.log('Đã sinh tests/fixtures/de-mau-minh-hoa.json và tests/fixtures/generated/*');
}
