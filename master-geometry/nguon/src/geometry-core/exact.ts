// Nhận dạng dạng chính xác của một số thực tính bằng độ chính xác kép.
// Các dạng: số nguyên, phân số p/q, (p/q)·√n, (a + b√n)/c, và mỗi dạng nhân π.
// Đây là NHẬN DẠNG từ giá trị số (sai số tương đối < 1e-9), không phải tính toán ký hiệu.
// Với dữ kiện nguyên/căn đơn giản của bài THPT, kết quả thường đúng là dạng này.

export interface ExactForm {
    latex: string;
    text: string;
    /** sai số tuyệt đối giữa dạng chính xác và giá trị số */
    err: number;
}

const REL = 1e-9;

function gcd(a: number, b: number): number {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) [a, b] = [b, a % b];
    return a;
}

/** Phân số liên tục: xấp xỉ hữu tỉ tốt nhất với mẫu ≤ maxDen. */
export function rationalApprox(x: number, maxDen: number): [number, number] | null {
    if (!Number.isFinite(x)) return null;
    const sign = x < 0 ? -1 : 1;
    let v = Math.abs(x);
    let h0 = 0,
        h1 = 1,
        k0 = 1,
        k1 = 0;
    for (let i = 0; i < 40; i++) {
        const a = Math.floor(v);
        const h2 = a * h1 + h0,
            k2 = a * k1 + k0;
        if (k2 > maxDen) break;
        h0 = h1;
        h1 = h2;
        k0 = k1;
        k1 = k2;
        const f = v - a;
        if (f < 1e-15) break;
        v = 1 / f;
        if (!Number.isFinite(v)) break;
    }
    if (k1 === 0) return null;
    return [sign * h1, k1];
}

function asRational(x: number, maxDen = 1000): [number, number] | null {
    const r = rationalApprox(x, maxDen);
    if (!r) return null;
    const [p, q] = r;
    if (Math.abs(p / q - x) <= REL * Math.max(1, Math.abs(x))) return [p, q];
    return null;
}

/** k√m với m không chính phương: tách thừa số chính phương của n. */
export function simplifySqrt(n: number): [number, number] {
    let k = 1,
        m = n;
    for (let f = 2; f * f <= m; f++) {
        while (m % (f * f) === 0) {
            m /= f * f;
            k *= f;
        }
    }
    return [k, m];
}

function fracLatex(num: string, den: number, neg: boolean): string {
    const s = den === 1 ? num : `\\dfrac{${num}}{${den}}`;
    return (neg ? '-' : '') + s;
}
function fracText(num: string, den: number, neg: boolean): string {
    const s = den === 1 ? num : `${num.includes('+') || num.includes('−') ? `(${num})` : num}/${den}`;
    return (neg ? '−' : '') + s;
}

/** p√m/q  (m = 1 → p/q) */
function formatRadical(p: number, m: number, q: number, suffixLatex = '', suffixText = ''): ExactForm {
    const neg = p < 0;
    const pa = Math.abs(p);
    const g = gcd(pa, q);
    const P = pa / g,
        Q = q / g;
    let numL: string, numT: string;
    if (m === 1) {
        numL = `${P}${suffixLatex}`;
        numT = `${P}${suffixText}`;
        if (suffixLatex && P === 1) {
            numL = suffixLatex;
            numT = suffixText;
        }
    } else {
        numL = `${P === 1 ? '' : P}\\sqrt{${m}}${suffixLatex}`;
        numT = `${P === 1 ? '' : P}√${m}${suffixText}`;
    }
    return { latex: fracLatex(numL, Q, neg), text: fracText(numT, Q, neg), err: 0 };
}

function tryRadical(x: number, suffixL = '', suffixT = ''): ExactForm | null {
    if (Math.abs(x) < 1e-14) return { latex: '0', text: '0', err: Math.abs(x) };
    // số hữu tỉ
    const r = asRational(x, 1000);
    if (r) return { ...formatRadical(r[0], 1, r[1], suffixL, suffixT), err: Math.abs(r[0] / r[1] - x) };
    // x² hữu tỉ → x = √(p/q) = √(pq)/q
    const sq = asRational(x * x, 20000);
    if (sq) {
        const [p, q] = sq;
        if (p > 0 && p * q < 5e6) {
            const [k, m] = simplifySqrt(p * q);
            const val = (k * Math.sqrt(m)) / q;
            if (Math.abs(val - Math.abs(x)) <= REL * Math.max(1, Math.abs(x)) && m <= 100000) {
                const f = formatRadical(Math.sign(x) * k, m, q, suffixL, suffixT);
                return { ...f, err: Math.abs(Math.sign(x) * val - x) };
            }
        }
    }
    return null;
}

const SQUAREFREE: number[] = [];
for (let n = 2; n <= 60; n++) {
    const [k] = simplifySqrt(n);
    if (k === 1) SQUAREFREE.push(n);
}

/** (a + b√n)/c với hệ số nhỏ */
function tryMixed(x: number): ExactForm | null {
    for (const n of SQUAREFREE) {
        const s = Math.sqrt(n);
        for (let c = 1; c <= 12; c++) {
            for (let b = -12; b <= 12; b++) {
                if (b === 0) continue;
                const a = c * x - b * s;
                const ar = Math.round(a);
                if (ar === 0) continue;
                if (Math.abs(a - ar) <= REL * Math.max(1, Math.abs(c * x)) * 4) {
                    let A = ar,
                        B = b,
                        C = c;
                    const g = gcd(gcd(Math.abs(A), Math.abs(B)), C);
                    A /= g;
                    B /= g;
                    C /= g;
                    const bAbs = Math.abs(B);
                    const bL = `${bAbs === 1 ? '' : bAbs}\\sqrt{${n}}`;
                    const bT = `${bAbs === 1 ? '' : bAbs}√${n}`;
                    const sign = B < 0 ? '-' : '+';
                    const signT = B < 0 ? '−' : '+';
                    const numL = `${A} ${sign} ${bL}`;
                    const numT = `${A} ${signT} ${bT}`;
                    return {
                        latex: C === 1 ? numL : `\\dfrac{${numL}}{${C}}`,
                        text: C === 1 ? numT : `(${numT})/${C}`,
                        err: Math.abs((A + B * s) / C - x)
                    };
                }
            }
        }
    }
    return null;
}

/**
 * Nhận dạng dạng chính xác. allowPi: thử thêm dạng k·π (thể tích/diện tích mặt tròn xoay).
 * Trả về null nếu không tìm được dạng gọn.
 */
export function recognize(x: number, opts: { allowPi?: boolean; mixed?: boolean } = {}): ExactForm | null {
    if (!Number.isFinite(x)) return null;
    const direct = tryRadical(x);
    if (direct) return direct;
    if (opts.allowPi) {
        const p = tryRadical(x / Math.PI, '\\pi', 'π');
        if (p) return { ...p, err: p.err * Math.PI };
    }
    if (opts.mixed !== false) {
        const m = tryMixed(x);
        if (m) return m;
    }
    return null;
}

/** Định dạng số gần đúng kiểu Việt Nam (dấu phẩy thập phân). */
export function fmtNum(x: number, digits = 4): string {
    if (!Number.isFinite(x)) return '—';
    if (Math.abs(x) < 0.5 * Math.pow(10, -digits)) x = 0;
    let s = x.toFixed(digits);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s.replace('.', ',').replace('-', '−');
}

/** số gần đúng: tối đa `digits` chữ số thập phân; đề yêu cầu làm tròn (round) thì đúng số chữ số đó, kể cả số 0 ở cuối */
export function fmtApprox(x: number, digits: number, round?: number): string {
    if (round === undefined || !Number.isFinite(x)) return fmtNum(x, digits);
    // nhích một chút để 1,005 làm tròn thành 1,01 dù máy lưu là 1,00499…
    const y = x * (1 + 1e-12);
    const s = round >= 0 ? y.toFixed(round) : String(Math.round(y * 10 ** round) * 10 ** -round);
    return s.replace('.', ',').replace('-', '−');
}

/** đơn vị chữ (a, x…) viết liền với số; cm, dm, m là đơn vị đo, viết sau một khoảng cách */
export const isLetterUnit = (sym: string) => sym.length === 1 && sym !== 'm';

/** "a", "a^2", "\text{cm}^3" */
export function unitLatex(sym: string, dim: number): string {
    const s = isLetterUnit(sym) ? sym : `\\text{${sym}}`;
    return dim === 1 ? s : `${s}^${dim}`;
}

/** "a", "a²", "cm³" */
export const unitText = (sym: string, dim: number) => (dim === 1 ? sym : `${sym}${dim === 2 ? '²' : dim === 3 ? '³' : '^' + dim}`);

/** số gần đúng kèm đơn vị: "0,632a", "4,5 cm²" */
export const numWithUnit = (x: string, sym: string, dim: number) => (!sym || dim === 0 ? x : `${x}${isLetterUnit(sym) ? '' : ' '}${unitText(sym, dim)}`);

/** Gắn đơn vị ký hiệu a^dim vào dạng chính xác: "√3/2" + a → "\frac{\sqrt3}{2}a". */
export function withUnit(form: ExactForm, sym: string, dim: number): ExactForm {
    if (!sym || dim === 0 || form.latex === '0') return form;
    const pw = unitLatex(sym, dim);
    const pwT = unitText(sym, dim);
    if (!isLetterUnit(sym)) return { ...form, latex: `${form.latex}\\,${pw}`, text: `${form.text} ${pwT}` };
    if (form.latex === '1') return { ...form, latex: pw, text: pwT };
    if (form.latex === '-1') return { ...form, latex: '-' + pw, text: '−' + pwT };
    return { ...form, latex: `${form.latex}\\,${pw}`, text: joinUnit(form.text, pwT) };
}

/** Ghi đơn vị kiểu SGK: √10/5 → a√10/5, 3/2 → 3a/2, π/3 → πa³/3, (1 + √2)/2 → (1 + √2)a/2. */
function joinUnit(t: string, u: string): string {
    const m = /^(−?)(\d*)(π?)(√\d+)?(π?)(?:\/(\d+))?$/.exec(t);
    if (m) {
        const [, sg, k, pi1, rad, pi2, q] = m;
        return `${sg}${k === '1' ? '' : k}${pi1}${pi2}${u}${rad ?? ''}${q ? '/' + q : ''}`;
    }
    const f = /^(−?\(.*\))\/(\d+)$/.exec(t);
    if (f) return `${f[1]}${u}/${f[2]}`;
    return /[+−]/.test(t.slice(1)) ? `(${t})${u}` : `${t}${u}`;
}
