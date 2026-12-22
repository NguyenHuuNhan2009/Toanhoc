// Đọc và chấm đáp số học sinh tự nhập trong chế độ "Thử sức".
// Hiểu được: căn (√, sqrt, căn, \sqrt{}), phân số (/ hoặc \frac{}{}), số thập phân dùng dấu phẩy hay chấm,
// lũy thừa (^, ², ³), π, đơn vị độ dài (a, a², a³…), góc theo độ (45°, 40,9) hoặc radian (π/4),
// và với góc: "tan φ = √3/2", "cos = 2√7/7", "sin φ = …", arctan(…)…
// Không đoán bừa: biểu thức không đọc được thì báo "chưa đọc được", không chấm sai.

export interface AnswerSpec {
    /** giá trị đúng (đơn vị = 1; góc tính bằng radian) */
    value: number;
    /** 0: góc (hoặc số không đơn vị nếu pure), 1: độ dài, 2: diện tích, 3: thể tích */
    dim: 0 | 1 | 2 | 3;
    /** số không đơn vị, không phải góc: tỉ số thể tích */
    pure?: boolean;
    /** kí hiệu đơn vị, ví dụ 'a' ('' nếu đề cho số cụ thể) */
    unit: string;
}

export type VerdictStatus = 'correct' | 'close' | 'wrong' | 'invalid' | 'empty';

export interface Verdict {
    status: VerdictStatus;
    message: string;
    /** ghi chú thêm khi đúng (ví dụ quên ghi đơn vị) */
    note?: string;
}

/** c · u^p với u là kí hiệu đơn vị */
interface Q {
    c: number;
    p: number;
}

interface Flags {
    decimal: boolean;
    pi: boolean;
    arc: boolean;
    /** số chữ số thập phân nhiều nhất học sinh đã gõ */
    places: number;
}

type Tok = { t: 'num'; v: number; places: number } | { t: 'unit' } | { t: 'pi' } | { t: 'sqrt' } | { t: 'fn'; f: 'arcsin' | 'arccos' | 'arctan' } | { t: 'op'; v: string };

const WORDS: [string, Tok][] = [
    ['arcsin', { t: 'fn', f: 'arcsin' }],
    ['arccos', { t: 'fn', f: 'arccos' }],
    ['arctan', { t: 'fn', f: 'arctan' }],
    ['sqrt', { t: 'sqrt' }],
    ['căn', { t: 'sqrt' }],
    ['can', { t: 'sqrt' }],
    ['pi', { t: 'pi' }]
];

class ParseError extends Error {}

/** chuẩn hóa: LaTeX → kí hiệu thường, chữ thường, bỏ khoảng trắng */
function normalize(s: string): string {
    let x = s.trim();
    // \frac{A}{B} (có thể lồng nhau) → (A)/(B)
    for (let guard = 0; guard < 20 && /\\[dt]?frac/.test(x); guard++) {
        const i = x.search(/\\[dt]?frac/);
        const j = x.indexOf('{', i);
        const a = matchBrace(x, j);
        if (j < 0 || a < 0 || x[a + 1] !== '{') break;
        const b = matchBrace(x, a + 1);
        if (b < 0) break;
        x = `${x.slice(0, i)}((${x.slice(j + 1, a)})/(${x.slice(a + 2, b)}))${x.slice(b + 1)}`;
    }
    x = x
        .replace(/\\sqrt/g, '√')
        .replace(/\\pi/g, 'π')
        .replace(/\\cdot|\\times|[×·⋅]/g, '*')
        .replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°')
        .replace(/\\(left|right|,|;|!|quad|varphi|phi|alpha)/g, (_m, w) => (w === 'varphi' || w === 'phi' ? 'φ' : w === 'alpha' ? 'α' : ''))
        .replace(/\\(?=[a-z])/gi, '')
        .replace(/[{[]/g, '(')
        .replace(/[}\]]/g, ')')
        .replace(/²/g, '^2')
        .replace(/³/g, '^3')
        .replace(/[−–—]/g, '-')
        .replace(/:/g, '/')
        .replace(/\s+/g, '')
        .toLowerCase();
    return x;
}

function matchBrace(s: string, open: number): number {
    if (s[open] !== '{') return -1;
    let depth = 0;
    for (let i = open; i < s.length; i++) {
        if (s[i] === '{') depth++;
        else if (s[i] === '}' && --depth === 0) return i;
    }
    return -1;
}

function tokenize(s: string, unit: string): Tok[] {
    const out: Tok[] = [];
    let i = 0;
    while (i < s.length) {
        const ch = s[i];
        if (/[0-9.,]/.test(ch)) {
            let j = i;
            while (j < s.length && /[0-9.,]/.test(s[j])) j++;
            const raw = s.slice(i, j).replace(',', '.');
            if (!/^(\d+\.?\d*|\.\d+)$/.test(raw)) throw new ParseError(`Số "${s.slice(i, j)}" không hợp lệ`);
            const dot = raw.indexOf('.');
            out.push({ t: 'num', v: parseFloat(raw), places: dot < 0 ? 0 : raw.length - dot - 1 });
            i = j;
            continue;
        }
        if ('+-*/^()'.includes(ch)) {
            out.push({ t: 'op', v: ch });
            i++;
            continue;
        }
        if (ch === '√') {
            out.push({ t: 'sqrt' });
            i++;
            continue;
        }
        if (ch === 'π') {
            out.push({ t: 'pi' });
            i++;
            continue;
        }
        const w = WORDS.find(([k]) => s.startsWith(k, i));
        if (w) {
            out.push(w[1]);
            i += w[0].length;
            continue;
        }
        if (unit && s.startsWith(unit, i)) {
            out.push({ t: 'unit' });
            i += unit.length;
            continue;
        }
        throw new ParseError(`Chưa hiểu kí hiệu "${ch}"`);
    }
    return out;
}

class Parser {
    i = 0;
    flags: Flags = { decimal: false, pi: false, arc: false, places: 0 };
    constructor(private toks: Tok[]) {}
    peek(): Tok | undefined {
        return this.toks[this.i];
    }
    isOp(v: string): boolean {
        const t = this.peek();
        return !!t && t.t === 'op' && t.v === v;
    }
    eat(v: string) {
        if (!this.isOp(v)) throw new ParseError(v === ')' ? 'Thiếu dấu ")"' : `Thiếu "${v}"`);
        this.i++;
    }
    parse(): Q {
        if (!this.toks.length) throw new ParseError('Chưa có đáp số');
        const q = this.expr();
        if (this.i < this.toks.length) throw new ParseError('Biểu thức thừa kí tự ở cuối');
        return q;
    }
    expr(): Q {
        let q = this.term();
        while (this.isOp('+') || this.isOp('-')) {
            const sign = this.isOp('+') ? 1 : -1;
            this.i++;
            q = addQ(q, this.term(), sign);
        }
        return q;
    }
    startsAtom(): boolean {
        const t = this.peek();
        return !!t && (t.t === 'num' || t.t === 'unit' || t.t === 'pi' || t.t === 'sqrt' || t.t === 'fn' || (t.t === 'op' && t.v === '('));
    }
    term(): Q {
        let q = this.unary();
        for (;;) {
            if (this.isOp('*')) {
                this.i++;
                q = mulQ(q, this.unary());
            } else if (this.isOp('/')) {
                this.i++;
                const d = this.unary();
                if (Math.abs(d.c) < 1e-300) throw new ParseError('Chia cho 0');
                q = { c: q.c / d.c, p: q.p - d.p };
            } else if (this.startsAtom()) q = mulQ(q, this.power());
            else return q;
        }
    }
    unary(): Q {
        if (this.isOp('-')) {
            this.i++;
            const q = this.unary();
            return { c: -q.c, p: q.p };
        }
        if (this.isOp('+')) {
            this.i++;
            return this.unary();
        }
        return this.power();
    }
    power(): Q {
        const base = this.atom();
        if (this.isOp('^')) {
            this.i++;
            const e = this.unary();
            if (Math.abs(e.p) > 1e-9) throw new ParseError('Số mũ không được chứa đơn vị');
            if (base.c < 0 && !Number.isInteger(e.c)) throw new ParseError('Lũy thừa của số âm');
            return { c: base.c ** e.c, p: base.p * e.c };
        }
        return base;
    }
    atom(): Q {
        const t = this.peek();
        if (!t) throw new ParseError('Biểu thức bị thiếu ở cuối');
        this.i++;
        switch (t.t) {
            case 'num':
                if (t.places > 0 || !Number.isInteger(t.v)) this.flags.decimal = true;
                this.flags.places = Math.max(this.flags.places, t.places);
                return { c: t.v, p: 0 };
            case 'unit':
                return { c: 1, p: 1 };
            case 'pi':
                this.flags.pi = true;
                return { c: Math.PI, p: 0 };
            case 'sqrt': {
                // √ áp dụng cho số / nhóm ngoặc ngay sau nó: a√10/5 = a·√(10)/5
                const q = this.atom();
                if (q.c < 0) throw new ParseError('Căn của số âm');
                return { c: Math.sqrt(q.c), p: q.p / 2 };
            }
            case 'fn': {
                this.eat('(');
                const q = this.expr();
                this.eat(')');
                if (Math.abs(q.p) > 1e-9) throw new ParseError('Hàm lượng giác không nhận đơn vị độ dài');
                this.flags.arc = true;
                const x = q.c;
                if (t.f !== 'arctan' && Math.abs(x) > 1 + 1e-12) throw new ParseError(`${t.f} chỉ nhận giá trị trong [−1; 1]`);
                const c = Math.max(-1, Math.min(1, x));
                return { c: t.f === 'arcsin' ? Math.asin(c) : t.f === 'arccos' ? Math.acos(c) : Math.atan(x), p: 0 };
            }
            case 'op':
                if (t.v === '(') {
                    const q = this.expr();
                    this.eat(')');
                    return q;
                }
                throw new ParseError(`Dấu "${t.v}" đặt sai chỗ`);
        }
    }
}

function addQ(a: Q, b: Q, sign: number): Q {
    if (Math.abs(b.c) < 1e-300) return a;
    if (Math.abs(a.c) < 1e-300) return { c: sign * b.c, p: b.p };
    if (Math.abs(a.p - b.p) > 1e-9) throw new ParseError('Không cộng được hai đại lượng khác đơn vị (ví dụ a với a²)');
    return { c: a.c + sign * b.c, p: a.p };
}

function mulQ(a: Q, b: Q): Q {
    return { c: a.c * b.c, p: a.p + b.p };
}

/** Đọc một biểu thức số (có thể có đơn vị) — trả về null nếu không đọc được. Dùng cho kiểm thử và gợi ý. */
export function parseExpr(input: string, unit = 'a'): { value: number; power: number; flags: Flags } | null {
    try {
        const p = new Parser(tokenize(normalize(input), unit.toLowerCase()));
        const q = p.parse();
        return { value: q.c, power: q.p, flags: p.flags };
    } catch {
        return null;
    }
}

const isAngle = (spec: AnswerSpec) => spec.dim === 0 && !spec.pure;

const TRIG_RE = /^(sin|cos|tan|tg|cot|cotg)\(?(φ|α|x|phi|alpha)?\)?=/;

/** Chấm một đáp số. */
export function checkAnswer(input: string, spec: AnswerSpec): Verdict {
    const raw = input.trim();
    if (!raw) return { status: 'empty', message: 'Nhập đáp số trước khi kiểm tra' };
    let s = normalize(raw);
    const unit = spec.unit.toLowerCase();

    // góc: "tan φ = √3/2", "cos = …"
    let fn: 'sin' | 'cos' | 'tan' | 'cot' | null = null;
    const m = TRIG_RE.exec(s);
    if (m) {
        if (!isAngle(spec)) return { status: 'invalid', message: spec.pure ? 'Câu này hỏi một tỉ số, không phải góc' : 'Câu này hỏi độ dài / diện tích / thể tích, không phải góc' };
        fn = m[1] === 'tg' ? 'tan' : m[1] === 'cotg' ? 'cot' : (m[1] as 'sin' | 'cos' | 'tan' | 'cot');
        s = s.slice(m[0].length);
    } else if (s.includes('=')) {
        // "d = a√10/5", "V=…": lấy vế phải
        s = s.slice(s.lastIndexOf('=') + 1);
    }

    let deg = false,
        rad = false;
    const dm = /(°|độ|do|deg)$/.exec(s);
    if (dm) {
        deg = true;
        s = s.slice(0, -dm[0].length);
    } else if (s.endsWith('rad')) {
        rad = true;
        s = s.slice(0, -3);
    }

    let parsed: { q: Q; flags: Flags };
    try {
        const p = new Parser(tokenize(s, spec.dim === 0 ? '' : unit));
        parsed = { q: p.parse(), flags: p.flags };
    } catch (e) {
        const why = e instanceof ParseError ? e.message : 'Biểu thức không hợp lệ';
        return { status: 'invalid', message: `Chưa đọc được đáp số: ${why}` };
    }
    const { q, flags } = parsed;
    if (!Number.isFinite(q.c)) return { status: 'invalid', message: 'Chưa đọc được đáp số: giá trị không xác định' };

    if (isAngle(spec)) {
        if (fn) {
            const phi = spec.value;
            const target = fn === 'sin' ? Math.sin(phi) : fn === 'cos' ? Math.cos(phi) : fn === 'tan' ? Math.tan(phi) : 1 / Math.tan(phi);
            if (!Number.isFinite(target)) return { status: 'wrong', message: `Góc này bằng 90°, ${fn} φ không xác định` };
            return grade(q.c, target, flags, `${fn} φ`);
        }
        const isRad = rad || ((flags.pi || flags.arc) && !deg);
        if (isRad) return grade(q.c, spec.value, flags, 'số đo (radian)');
        const d = (spec.value * 180) / Math.PI;
        const v = q.c;
        const exact = Math.abs(d - Math.round(d)) < 1e-7;
        if (Math.abs(v - d) < 1e-6 * Math.max(1, d)) return { status: 'correct', message: 'Chính xác!' };
        // góc không tròn độ: chấp nhận số đo làm tròn theo đúng số chữ số đã gõ (tối thiểu 0,1°)
        const tol = exact ? 1e-6 : Math.max(0.5 * 10 ** -Math.max(flags.places, 1), 1e-6) + 1e-9;
        if (!exact && flags.places >= 1 && Math.abs(v - d) <= tol) return { status: 'correct', message: 'Đúng (số đo làm tròn)', note: 'Góc này không tròn độ — có thể ghi chính xác bằng tan φ hoặc cos φ' };
        if (Math.abs(v - d) <= 1) return { status: 'close', message: exact ? 'Gần đúng, nhưng góc này tròn độ — kiểm tra lại phép tính' : 'Gần đúng — góc không tròn độ: nhập đến 0,1° (ví dụ 40,9°) hoặc tan φ = …' };
        return { status: 'wrong', message: 'Chưa đúng' };
    }

    // độ dài / diện tích / thể tích
    let note: string | undefined;
    if (unit && Math.abs(q.p - spec.dim) > 1e-9) {
        if (Math.abs(q.p) < 1e-9) note = `Nhớ ghi đơn vị: ${spec.dim === 1 ? unit : `${unit}${spec.dim === 2 ? '²' : '³'}`}`;
        else return { status: 'wrong', message: `Sai đơn vị: đáp số phải có ${spec.dim === 1 ? unit : `${unit}${spec.dim === 2 ? '²' : '³'}`}${spec.dim === 1 ? ' (độ dài)' : spec.dim === 2 ? ' (diện tích)' : ' (thể tích)'}` };
    }
    const v = grade(q.c, spec.value, flags, '');
    return v.status === 'correct' && note ? { ...v, note } : v;
}

function grade(x: number, target: number, flags: Flags, what: string): Verdict {
    const err = Math.abs(x - target);
    const scale = Math.max(Math.abs(target), 1e-12);
    if (err <= 1e-6 * Math.max(1, scale)) return { status: 'correct', message: 'Chính xác!' };
    if (flags.decimal) {
        // chấp nhận làm tròn theo số chữ số đã gõ (ít nhất 2 chữ số thập phân hoặc sai số tương đối ≤ 0,5%)
        const tol = Math.max(0.5 * 10 ** -Math.max(flags.places, 2), 0.005 * scale) + 1e-9;
        if (err <= tol) return { status: 'correct', message: 'Đúng (giá trị gần đúng)', note: 'Nên ghi thêm dạng chính xác (căn, phân số)' };
        // làm tròn đúng nhưng quá thô (ví dụ 0,6 cho 0,632…)
        if (err <= 0.5 * 10 ** -flags.places + 1e-9) return { status: 'close', message: 'Gần đúng — cần làm tròn đến 2 chữ số thập phân hoặc ghi dạng chính xác' };
    }
    if (err <= 0.03 * scale) return { status: 'close', message: flags.decimal ? 'Gần đúng — làm tròn chưa đủ chính xác, thử ghi dạng chính xác' : `Gần đúng nhưng chưa khớp${what ? ` ${what}` : ''} — kiểm tra lại phép tính` };
    return { status: 'wrong', message: 'Chưa đúng' };
}

/** Gợi ý cách nhập cho từng loại câu hỏi. */
export function inputHint(spec: AnswerSpec): string {
    const u = spec.unit;
    if (spec.pure) return 'Ví dụ: 1/3, 0,25';
    if (spec.dim === 0) {
        const d = (spec.value * 180) / Math.PI;
        return Math.abs(d - Math.round(d)) < 1e-7 ? 'Ví dụ: 45°, π/4' : 'Ví dụ: tan φ = √3/2, cos φ = 2/7 hoặc 40,9°';
    }
    if (!u) return 'Ví dụ: 3√2/4, 2/3, 0,47';
    if (spec.dim === 1) return `Ví dụ: ${u}√10/5, ${u}/2, 0,63${u}`;
    if (spec.dim === 2) return `Ví dụ: ${u}²√3/4, 3${u}²/2`;
    return `Ví dụ: ${u}³√2/3, ${u}³/6`;
}
