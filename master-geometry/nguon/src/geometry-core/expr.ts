// Bộ phân tích biểu thức số an toàn (không dùng eval).
// Hỗ trợ: + − × ÷ ^, dấu trừ một ngôi, ngoặc, nhân ngầm (2a, 3pi, 2(x+1), 2sqrt(3)),
// căn √3 / √(x+1), hằng số pi π e, hàm sqrt cbrt sin cos tan asin acos atan abs exp ln log min max,
// sind/cosd/tand (đối số theo độ), biến (tham số) do người dùng đặt.

export type Expr =
    | { t: 'num'; v: number }
    | { t: 'var'; name: string }
    | { t: 'neg'; a: Expr }
    | { t: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Expr; b: Expr }
    | { t: 'call'; fn: string; args: Expr[] };

const FUNCS: Record<string, (...a: number[]) => number> = {
    sqrt: Math.sqrt,
    can: Math.sqrt,
    cbrt: Math.cbrt,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    arcsin: Math.asin,
    arccos: Math.acos,
    arctan: Math.atan,
    sind: (x) => Math.sin((x * Math.PI) / 180),
    cosd: (x) => Math.cos((x * Math.PI) / 180),
    tand: (x) => Math.tan((x * Math.PI) / 180),
    abs: Math.abs,
    exp: Math.exp,
    ln: Math.log,
    log: Math.log10,
    min: Math.min,
    max: Math.max,
    floor: Math.floor,
    round: Math.round
};

const CONSTS: Record<string, number> = { pi: Math.PI, 'π': Math.PI, e: Math.E };

type Tok = { k: 'num'; v: number } | { k: 'id'; v: string } | { k: 'op'; v: string };

export class ExprError extends Error {}

function tokenize(src: string): Tok[] {
    const s = src
        .replace(/[×·∙⋅]/g, '*')
        .replace(/[÷:]/g, '/')
        .replace(/[−–]/g, '-')
        .replace(/²/g, '^2')
        .replace(/³/g, '^3');
    const out: Tok[] = [];
    let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) {
            i++;
            continue;
        }
        if (/[0-9.]/.test(c)) {
            let j = i;
            while (j < s.length && /[0-9.]/.test(s[j])) j++;
            // phần mũ khoa học 1e-3
            if (s[j] === 'e' && /[-+0-9]/.test(s[j + 1] ?? '') && /[0-9]/.test(s[j + 1] === '-' || s[j + 1] === '+' ? (s[j + 2] ?? '') : s[j + 1])) {
                j += 2;
                while (j < s.length && /[0-9]/.test(s[j])) j++;
            }
            const v = Number(s.slice(i, j));
            if (!Number.isFinite(v)) throw new ExprError(`Số không hợp lệ: "${s.slice(i, j)}"`);
            out.push({ k: 'num', v });
            i = j;
            continue;
        }
        if (/[A-Za-z_π\u00C0-\u1EF9]/.test(c)) {
            let j = i;
            while (j < s.length && /[A-Za-z0-9_'π\u00C0-\u1EF9]/.test(s[j])) j++;
            out.push({ k: 'id', v: s.slice(i, j) });
            i = j;
            continue;
        }
        if ('+-*/^(),√'.includes(c)) {
            out.push({ k: 'op', v: c });
            i++;
            continue;
        }
        throw new ExprError(`Ký tự không hợp lệ: "${c}"`);
    }
    return out;
}

/** Tách định danh liền nhau kiểu "pi2"? Không: chỉ tách số + chữ (đã làm ở tokenizer). */

export function parseExpr(src: string): Expr {
    const toks = tokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const isOp = (v: string) => peek()?.k === 'op' && peek()!.v === v;
    const eat = (v: string) => {
        if (!isOp(v)) throw new ExprError(`Thiếu "${v}"`);
        p++;
    };

    // ưu tiên: + -  <  * / (và nhân ngầm)  <  dấu trừ một ngôi  <  ^ (kết hợp phải)  <  nguyên tố
    function parseSum(): Expr {
        let a = parseProd();
        while (isOp('+') || isOp('-')) {
            const op = peek()!.v as '+' | '-';
            p++;
            a = { t: 'bin', op, a, b: parseProd() };
        }
        return a;
    }
    function startsAtom(): boolean {
        const t = peek();
        if (!t) return false;
        if (t.k === 'num' || t.k === 'id') return true;
        return t.k === 'op' && (t.v === '(' || t.v === '√');
    }
    function parseProd(): Expr {
        let a = parseUnary();
        for (;;) {
            if (isOp('*') || isOp('/')) {
                const op = peek()!.v as '*' | '/';
                p++;
                a = { t: 'bin', op, a, b: parseUnary() };
            } else if (startsAtom()) {
                a = { t: 'bin', op: '*', a, b: parsePow() };
            } else break;
        }
        return a;
    }
    function parseUnary(): Expr {
        if (isOp('-')) {
            p++;
            return { t: 'neg', a: parseUnary() };
        }
        if (isOp('+')) {
            p++;
            return parseUnary();
        }
        return parsePow();
    }
    function parsePow(): Expr {
        const base = parseAtom();
        if (isOp('^')) {
            p++;
            return { t: 'bin', op: '^', a: base, b: parseUnary() };
        }
        return base;
    }
    function parseAtom(): Expr {
        const t = peek();
        if (!t) throw new ExprError('Biểu thức bị thiếu');
        if (t.k === 'num') {
            p++;
            return { t: 'num', v: t.v };
        }
        if (t.k === 'op' && t.v === '(') {
            p++;
            const e = parseSum();
            eat(')');
            return e;
        }
        if (t.k === 'op' && t.v === '√') {
            p++;
            return { t: 'call', fn: 'sqrt', args: [parsePow()] };
        }
        if (t.k === 'id') {
            p++;
            const name = t.v;
            const lower = name.toLowerCase();
            if (isOp('(') && FUNCS[lower]) {
                p++;
                const args: Expr[] = [];
                if (!isOp(')')) {
                    args.push(parseSum());
                    while (isOp(',')) {
                        p++;
                        args.push(parseSum());
                    }
                }
                eat(')');
                return { t: 'call', fn: lower, args };
            }
            if (FUNCS[lower] && startsAtom()) {
                // sin x, sqrt 3
                return { t: 'call', fn: lower, args: [parsePow()] };
            }
            if (lower in CONSTS) return { t: 'num', v: CONSTS[lower] };
            return { t: 'var', name };
        }
        throw new ExprError(`Không mong đợi "${t.v}"`);
    }

    const e = parseSum();
    if (p < toks.length) throw new ExprError(`Thừa "${(toks[p] as { v: unknown }).v}"`);
    return e;
}

export function evalExpr(e: Expr, scope: Record<string, number> = {}): number {
    switch (e.t) {
        case 'num':
            return e.v;
        case 'var': {
            if (e.name in scope) return scope[e.name];
            throw new ExprError(`Chưa có tham số "${e.name}"`);
        }
        case 'neg':
            return -evalExpr(e.a, scope);
        case 'bin': {
            const a = evalExpr(e.a, scope),
                b = evalExpr(e.b, scope);
            switch (e.op) {
                case '+':
                    return a + b;
                case '-':
                    return a - b;
                case '*':
                    return a * b;
                case '/':
                    return a / b;
                case '^':
                    return Math.pow(a, b);
            }
            return NaN;
        }
        case 'call': {
            const f = FUNCS[e.fn];
            if (!f) throw new ExprError(`Không có hàm "${e.fn}"`);
            return f(...e.args.map((x) => evalExpr(x, scope)));
        }
    }
}

export function exprVars(e: Expr, out = new Set<string>()): Set<string> {
    switch (e.t) {
        case 'var':
            out.add(e.name);
            break;
        case 'neg':
            exprVars(e.a, out);
            break;
        case 'bin':
            exprVars(e.a, out);
            exprVars(e.b, out);
            break;
        case 'call':
            e.args.forEach((x) => exprVars(x, out));
            break;
    }
    return out;
}

const cache = new Map<string, Expr | ExprError>();
function compiled(src: string): Expr {
    let c = cache.get(src);
    if (!c) {
        try {
            c = parseExpr(src);
        } catch (err) {
            c = err instanceof ExprError ? err : new ExprError(String(err));
        }
        if (cache.size > 2000) cache.clear();
        cache.set(src, c);
    }
    if (c instanceof ExprError) throw c;
    return c;
}

/** Dấu phẩy thập phân kiểu Việt Nam (2,5) → 2.5, trừ khi có lời gọi hàm nhiều đối số. */
export function normalizeDecimal(src: string): string {
    const s = src.trim();
    return s.includes('(') ? s : s.replace(/(\d),(\d)/g, '$1.$2');
}

/** Tính giá trị biểu thức dạng chuỗi hoặc số. */
export function evaluate(src: string | number, scope: Record<string, number> = {}): number {
    if (typeof src === 'number') return src;
    const s = normalizeDecimal(src);
    if (s === '') throw new ExprError('Biểu thức rỗng');
    return evalExpr(compiled(s), scope);
}

/** Các biến (tham số) xuất hiện trong biểu thức; [] nếu biểu thức lỗi. */
export function variablesOf(src: string | number): string[] {
    if (typeof src === 'number') return [];
    try {
        return [...exprVars(compiled(normalizeDecimal(src)))];
    } catch {
        return [];
    }
}

export function tryEvaluate(src: string | number, scope: Record<string, number> = {}): number | null {
    try {
        const v = evaluate(src, scope);
        return Number.isFinite(v) ? v : null;
    } catch {
        return null;
    }
}
