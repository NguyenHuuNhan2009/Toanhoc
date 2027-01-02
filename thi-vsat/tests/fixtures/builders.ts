// Sinh file kiểm thử có đáp án đã biết trước (nội dung tự soạn).
import PDFDocument from 'pdfkit';
import { createCanvas } from '@napi-rs/canvas';
import {
    AlignmentType,
    Document,
    ImageRun,
    LevelFormat,
    Math as OMath,
    MathFraction,
    MathIntegral,
    MathRadical,
    MathRun,
    MathSuperScript,
    Packer,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun
} from 'docx';

const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

/** Đồ thị parabol y = x^2 - 2x (đỉnh (1; -1)) dùng làm hình minh hoạ */
export function makeFigurePng(): Buffer {
    const W = 360;
    const H = 260;
    const c = createCanvas(W, H);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    const ox = 120;
    const oy = 170;
    const s = 40; // 1 đơn vị = 40px
    g.strokeStyle = '#333';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(10, oy);
    g.lineTo(W - 10, oy);
    g.moveTo(ox, H - 10);
    g.lineTo(ox, 10);
    g.stroke();
    g.fillStyle = '#333';
    g.font = '15px DejaVu Sans';
    g.fillText('x', W - 22, oy - 8);
    g.fillText('y', ox + 8, 22);
    g.fillText('O', ox - 16, oy + 18);
    for (let k = -2; k <= 5; k++) {
        if (k === 0) continue;
        g.beginPath();
        g.moveTo(ox + k * s, oy - 4);
        g.lineTo(ox + k * s, oy + 4);
        g.stroke();
    }
    g.fillText('1', ox + s - 4, oy + 18);
    g.fillText('2', ox + 2 * s - 4, oy + 18);
    g.fillText('-1', ox - 26, oy + s + 5);
    g.strokeStyle = '#1d4ed8';
    g.lineWidth = 2.5;
    g.beginPath();
    for (let px = -1.2; px <= 3.2; px += 0.02) {
        const py = px * px - 2 * px;
        const X = ox + px * s;
        const Y = oy - py * s;
        if (px === -1.2) g.moveTo(X, Y);
        else g.lineTo(X, Y);
    }
    g.stroke();
    g.setLineDash([4, 4]);
    g.strokeStyle = '#888';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(ox + s, oy);
    g.lineTo(ox + s, oy + s);
    g.lineTo(ox, oy + s);
    g.stroke();
    return c.toBuffer('image/png');
}

function pdfToBuffer(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
    return new Promise((resolve) => {
        const doc = new PDFDocument({ size: 'A4', margin: 56 });
        const chunks: Buffer[] = [];
        doc.on('data', (c: Buffer) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        build(doc);
        doc.end();
    });
}

/** PDF có lớp văn bản, định dạng 3 phần (số câu đánh lại từ 1 mỗi phần), bảng đáp án ở cuối, có 1 hình nhúng */
export const TEXT_PDF_KEY = {
    mc: ['A', 'C', 'B', 'D'],
    tf: [
        { a: true, b: false, c: true, d: false },
        { a: true, b: true, c: false, d: false }
    ],
    short: ['2,5', '12']
};

export function makeTextPdf(): Promise<Buffer> {
    const fig = makeFigurePng();
    return pdfToBuffer((d) => {
        d.font(FONT_BOLD).fontSize(14).text('ĐỀ THI THỬ V-SAT MÔN TOÁN — ĐỀ KIỂM THỬ', { align: 'center' });
        d.font(FONT).fontSize(11).text('Thời gian làm bài: 90 phút', { align: 'center' });
        d.text('Mã đề: KT01', { align: 'center' });
        d.moveDown();
        d.font(FONT_BOLD).text('PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn. Thí sinh trả lời từ câu 1 đến câu 4. Mỗi câu hỏi thí sinh chỉ chọn một phương án. (Mỗi câu 0,25 điểm)');
        d.font(FONT);
        d.text('Câu 1. Đạo hàm của hàm số y = x³ là');
        d.text('A. 3x²          B. x²          C. 3x          D. x');
        d.text('Câu 2. Giá trị của log₂ 8 bằng');
        d.text('A. 2          B. 4          C. 3          D. 8');
        d.text('Câu 3. Cho hàm số có đồ thị như hình vẽ. Hàm số đạt cực tiểu tại');
        d.image(fig, { width: 180 });
        d.text('A. x = 0          B. x = 1');
        d.text('C. x = 2          D. x = -1');
        d.text('Câu 4. Nghiệm của phương trình 2x - 6 = 0 là');
        d.text('A. x = 1          B. x = 2          C. x = 6          D. x = 3');
        d.moveDown();
        d.font(FONT_BOLD).text('PHẦN II. Câu trắc nghiệm đúng sai. Thí sinh trả lời từ câu 1 đến câu 2. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.');
        d.font(FONT);
        d.text('Câu 1. Cho hàm số f(x) = x² - 4x + 3.');
        d.text('a) f(1) = 0.');
        d.text('b) Hàm số đồng biến trên khoảng (0; 2).');
        d.text('c) Đồ thị hàm số cắt trục tung tại điểm có tung độ bằng 3.');
        d.text('d) Giá trị nhỏ nhất của hàm số bằng 1.');
        d.text('Câu 2. Cho cấp số nhân (uₙ) có u₁ = 1 và công bội q = 2.');
        d.text('a) u₂ = 2.');
        d.text('b) u₃ = 4.');
        d.text('c) u₄ = 6.');
        d.text('d) Tổng ba số hạng đầu bằng 8.');
        d.moveDown();
        d.font(FONT_BOLD).text('PHẦN III. Câu trắc nghiệm trả lời ngắn. Thí sinh trả lời từ câu 1 đến câu 2.');
        d.font(FONT);
        d.text('Câu 1. Tìm x biết 2x = 5.');
        d.text('Câu 2. Có bao nhiêu cách xếp 3 bạn ngồi vào một hàng ghế có 3 chỗ, nhân với 2?');
        d.addPage();
        d.font(FONT_BOLD).text('ĐÁP ÁN', { align: 'center' });
        d.font(FONT);
        d.text('PHẦN I');
        d.text('1.A    2.C    3.B    4.D');
        d.text('PHẦN II');
        d.text('Câu 1: a) Đ  b) S  c) Đ  d) S');
        d.text('Câu 2: a) Đ  b) Đ  c) S  d) S');
        d.text('PHẦN III');
        d.text('Câu 1: 2,5');
        d.text('Câu 2: 12');
    });
}

function renderLinesPng(lines: string[], width = 1400, fontPx = 30): Buffer {
    const lh = Math.round(fontPx * 1.6);
    const c = createCanvas(width, 80 + lines.length * lh);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#111';
    g.font = `${fontPx}px DejaVu Sans`;
    lines.forEach((l, i) => g.fillText(l, 50, 60 + i * lh));
    return c.toBuffer('image/png');
}

/** Nội dung dùng cho PDF scan và ảnh: OCR phải đọc ra 2 câu trắc nghiệm */
export const SCAN_LINES = [
    'Câu 1. Thủ đô của nước ta là thành phố nào?',
    'A. Huế        B. Hà Nội        C. Đà Nẵng        D. Cần Thơ',
    'Câu 2. Một tuần có bao nhiêu ngày?',
    'A. Năm        B. Sáu        C. Tám        D. Bảy'
];
export const SCAN_KEY = ['B', 'D'];

export function makeQuestionPng(): Buffer {
    return renderLinesPng(SCAN_LINES);
}

export function makeScanPdf(): Promise<Buffer> {
    const img = renderLinesPng([...SCAN_LINES, '', 'ĐÁP ÁN', '1.B    2.D'], 1600, 34);
    return pdfToBuffer((d) => {
        d.image(img, 30, 40, { width: 535 });
    });
}

/** DOCX: đánh số tự động của Word cho phương án, công thức Word (OMML), ảnh trong câu, lời giải ghi kèm, bảng đáp án */
export const DOCX_KEY = { q1: 'B', q2: 'C', q3: 'A', q4: { '1': 'b', '2': 'a', '3': 'c' }, q5: '0,5' };

export function makeDocx(): Promise<Buffer> {
    const fig = makeFigurePng();
    const P = (children: (TextRun | OMath | ImageRun)[], opts: Record<string, unknown> = {}) => new Paragraph({ children, ...opts });
    const T = (t: string, bold = false) => new TextRun({ text: t, bold });
    const opt = (instance: number, children: (TextRun | OMath)[]) => new Paragraph({ children, numbering: { reference: 'phuong-an', level: 0, instance } });
    const cell = (t: string) => new TableCell({ children: [new Paragraph(t)] });
    const doc = new Document({
        numbering: {
            config: [
                { reference: 'phuong-an', levels: [{ level: 0, format: LevelFormat.UPPER_LETTER, text: '%1.', alignment: AlignmentType.LEFT, start: 1 }] }
            ]
        },
        sections: [
            {
                children: [
                    P([T('ĐỀ KIỂM THỬ NHẬN DIỆN DOCX — MÔN TOÁN', true)]),
                    P([T('Thời gian làm bài: 45 phút')]),
                    P([T('Câu 1 (0,5 điểm). ', true), T('Giá trị của '), new OMath({ children: [new MathFraction({ numerator: [new MathRun('1')], denominator: [new MathRun('2')] }), new MathRun('+'), new MathFraction({ numerator: [new MathRun('1')], denominator: [new MathRun('2')] })] }), T(' bằng')]),
                    opt(1, [T('0')]),
                    opt(1, [T('1')]),
                    opt(1, [T('2')]),
                    opt(1, [new OMath({ children: [new MathRadical({ children: [new MathRun('2')] })] })]),
                    P([T('Lời giải: '), new OMath({ children: [new MathFraction({ numerator: [new MathRun('1')], denominator: [new MathRun('2')] }), new MathRun('+'), new MathFraction({ numerator: [new MathRun('1')], denominator: [new MathRun('2')] }), new MathRun('=1')] }), T('. Chọn B.')]),
                    P([T('Câu 2 (0,5 điểm). ', true), T('Tính '), new OMath({ children: [new MathIntegral({ children: [new MathRun('2x dx')], subScript: [new MathRun('0')], superScript: [new MathRun('2')] })] })]),
                    opt(2, [T('2')]),
                    opt(2, [T('8')]),
                    opt(2, [T('4')]),
                    opt(2, [T('6')]),
                    P([T('Câu 3 (0,5 điểm). ', true), T('Đồ thị dưới đây là của hàm số nào?')]),
                    P([new ImageRun({ type: 'png', data: fig, transformation: { width: 240, height: 173 } })]),
                    opt(3, [new OMath({ children: [new MathRun('y='), new MathSuperScript({ children: [new MathRun('x')], superScript: [new MathRun('2')] }), new MathRun('-2x')] })]),
                    opt(3, [new OMath({ children: [new MathRun('y='), new MathSuperScript({ children: [new MathRun('x')], superScript: [new MathRun('2')] }), new MathRun('+2x')] })]),
                    opt(3, [new OMath({ children: [new MathRun('y=-'), new MathSuperScript({ children: [new MathRun('x')], superScript: [new MathRun('2')] }), new MathRun('+2x')] })]),
                    opt(3, [new OMath({ children: [new MathRun('y='), new MathSuperScript({ children: [new MathRun('x')], superScript: [new MathRun('3')] })] })]),
                    P([T('Câu 4 (1 điểm). ', true), T('Ghép mỗi hàm số ở cột A với đạo hàm tương ứng ở cột B.')]),
                    P([T('1. y = sin x')]),
                    P([T('2. y = cos x')]),
                    P([T('3. y = '), new OMath({ children: [new MathSuperScript({ children: [new MathRun('e')], superScript: [new MathRun('x')] })] })]),
                    P([T('a. y\' = -sin x')]),
                    P([T('b. y\' = cos x')]),
                    P([T('c. y\' = '), new OMath({ children: [new MathSuperScript({ children: [new MathRun('e')], superScript: [new MathRun('x')] })] })]),
                    P([T('Câu 5 (1 điểm). ', true), T('Điền đáp án: tính giá trị của '), new OMath({ children: [new MathFraction({ numerator: [new MathRun('1')], denominator: [new MathRun('2')] })] }), T(' dưới dạng số thập phân.')]),
                    P([T('BẢNG ĐÁP ÁN', true)]),
                    new Table({
                        rows: [
                            new TableRow({ children: ['Câu', '1', '2', '3', '4', '5'].map(cell) }),
                            new TableRow({ children: ['Đáp án', 'B', 'C', 'A', '1-b, 2-a, 3-c', '0,5'].map(cell) })
                        ]
                    })
                ]
            }
        ]
    });
    return Packer.toBuffer(doc);
}

/** File đề TXT không có đáp án + file đáp án riêng */
export const TXT_EXAM = `ĐỀ LUYỆN TẬP — FILE TÁCH ĐÁP ÁN
Thời gian làm bài: 30 phút
Câu 1. Số nào là số nguyên tố?
A. 4   B. 6   C. 7   D. 9
Câu 2. Giá trị của $\\sqrt{16}$ là
A. 2   B. 4   C. 8   D. 16
Câu 3. Tập nghiệm của bất phương trình $x - 1 > 0$ là
A. $(1; +\\infty)$
B. $(-\\infty; 1)$
C. $[1; +\\infty)$
D. $\\mathbb{R}$
Câu 4. Cho $\\int_0^1 f(x)\\,dx = 3$. Tính $\\int_0^1 2f(x)\\,dx$.
Câu 5. Câu này không có trong file đáp án.
A. 1   B. 2   C. 3   D. 4
`;
export const TXT_ANSWERS = `ĐÁP ÁN
1.C  2.B  3.A
Câu 4: 6
`;
