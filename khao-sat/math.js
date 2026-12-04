/* =====================================================================
   Khảo sát hàm số — bộ máy Toán (không phụ thuộc giao diện)

   1. Đọc biểu thức người dùng gõ (x^3 - 3x + 1, (2x+1)/(x-1), x·e^x, √(4 − x²)…)
   2. Đa thức / phân thức hữu tỉ: tính CHÍNH XÁC bằng số hữu tỉ (BigInt) —
      nghiệm hữu tỉ, nghiệm dạng a + b√m, giá trị cực trị chính xác
   3. Hàm khác (mũ, logarit, lượng giác, căn…): đạo hàm bằng ký hiệu,
      cực trị / tiệm cận tìm bằng số rồi nhận dạng giá trị đẹp (π/4, 1/e, √2…)
   4. Trả về đúng các bước khảo sát như SGK Toán 12 + dữ liệu bảng biến thiên
   ===================================================================== */

const MINUS = '−';
const INF = '+∞';
const NINF = MINUS + '∞';

/* ---------------------------------------------------------------------
   Số hữu tỉ chính xác
   --------------------------------------------------------------------- */
const babs = (a) => (a < 0n ? -a : a);
function bgcd(a, b) {
    a = babs(a);
    b = babs(b);
    while (b) [a, b] = [b, a % b];
    return a;
}
const blcm = (a, b) => (a === 0n || b === 0n ? 0n : babs(a * b) / bgcd(a, b));

class Q {
    constructor(n, d = 1n) {
        if (d === 0n) throw new Error('chia cho 0');
        if (d < 0n) {
            n = -n;
            d = -d;
        }
        const g = bgcd(n, d);
        this.n = g > 1n ? n / g : n;
        this.d = g > 1n ? d / g : d;
    }
    static int(k) {
        return new Q(BigInt(k));
    }
    static parse(str) {
        const [i, f = ''] = str.split('.');
        return new Q(BigInt((i || '0') + f), 10n ** BigInt(f.length));
    }
    add(o) {
        return new Q(this.n * o.d + o.n * this.d, this.d * o.d);
    }
    sub(o) {
        return new Q(this.n * o.d - o.n * this.d, this.d * o.d);
    }
    mul(o) {
        return new Q(this.n * o.n, this.d * o.d);
    }
    div(o) {
        return new Q(this.n * o.d, this.d * o.n);
    }
    neg() {
        return new Q(-this.n, this.d);
    }
    get zero() {
        return this.n === 0n;
    }
    get sign() {
        return this.n > 0n ? 1 : this.n < 0n ? -1 : 0;
    }
    get isInt() {
        return this.d === 1n;
    }
    eq(o) {
        return this.n === o.n && this.d === o.d;
    }
    num() {
        return Number(this.n) / Number(this.d);
    }
    big() {
        return babs(this.n) > 10n ** 15n || this.d > 10n ** 15n;
    }
}
const ZERO = Q.int(0);
const ONE = Q.int(1);

const qs = (q) => (q.sign < 0 ? MINUS : '') + babs(q.n) + (q.isInt ? '' : '/' + q.d);

/* Số thập phân kiểu Việt Nam: dấu phẩy, dấu trừ thật */
export function dec(v, d = 3) {
    if (!isFinite(v)) return v > 0 ? INF : NINF;
    let s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    if (s === '-0') s = '0';
    return s.replace('-', MINUS).replace('.', ',');
}

/* ---------------------------------------------------------------------
   Số dạng a + b√m (a, b hữu tỉ) — nghiệm và giá trị chính xác
   --------------------------------------------------------------------- */
class S {
    constructor(a, b = ZERO, m = 1n) {
        if (m === 1n) {
            a = a.add(b);
            b = ZERO;
        }
        if (b.zero) m = 1n;
        this.a = a;
        this.b = b;
        this.m = m;
    }
    static q(a) {
        return new S(a);
    }
    mm(o) {
        return this.m !== 1n ? this.m : o.m;
    }
    add(o) {
        return new S(this.a.add(o.a), this.b.add(o.b), this.mm(o));
    }
    sub(o) {
        return new S(this.a.sub(o.a), this.b.sub(o.b), this.mm(o));
    }
    mul(o) {
        const m = this.mm(o);
        const M = new Q(m);
        return new S(this.a.mul(o.a).add(this.b.mul(o.b).mul(M)), this.a.mul(o.b).add(this.b.mul(o.a)), m);
    }
    div(o) {
        const M = new Q(o.m);
        const den = o.a.mul(o.a).sub(o.b.mul(o.b).mul(M));
        if (den.zero) throw new Error('chia cho 0');
        const conj = new S(o.a.div(den), o.b.neg().div(den), o.m);
        return this.mul(conj);
    }
    num() {
        return this.a.num() + this.b.num() * Math.sqrt(Number(this.m));
    }
    get big() {
        return this.a.big() || this.b.big();
    }
    str() {
        if (this.b.zero) return qs(this.a);
        const D = blcm(this.a.d, this.b.d);
        const A = this.a.n * (D / this.a.d);
        const B = this.b.n * (D / this.b.d);
        const Bs = (babs(B) === 1n ? '' : String(babs(B))) + '√' + this.m;
        const core = A === 0n ? (B < 0n ? MINUS : '') + Bs : String(A).replace('-', MINUS) + (B < 0n ? ' − ' : ' + ') + Bs;
        if (D === 1n) return core;
        if (A === 0n) return core + '/' + D;
        return '(' + core + ')/' + D;
    }
}

/* ---------------------------------------------------------------------
   Đa thức hệ số hữu tỉ (mảng, chỉ số = bậc)
   --------------------------------------------------------------------- */
function ptrim(p) {
    const a = p.slice();
    while (a.length && a[a.length - 1].zero) a.pop();
    return a;
}
const pdeg = (p) => p.length - 1;
function padd(a, b) {
    const r = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) r.push((a[i] || ZERO).add(b[i] || ZERO));
    return ptrim(r);
}
const pneg = (p) => p.map((c) => c.neg());
const psub = (a, b) => padd(a, pneg(b));
const pscale = (p, q) => ptrim(p.map((c) => c.mul(q)));
function pmul(a, b) {
    if (!a.length || !b.length) return [];
    const r = new Array(a.length + b.length - 1).fill(ZERO);
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) r[i + j] = r[i + j].add(a[i].mul(b[j]));
    return ptrim(r);
}
function pdivmod(a, b) {
    let r = ptrim(a);
    const q = [];
    const db = pdeg(b);
    const lb = b[db];
    while (r.length && pdeg(r) >= db) {
        const k = pdeg(r) - db;
        const c = r[pdeg(r)].div(lb);
        q[k] = c;
        const sub = new Array(k).fill(ZERO).concat(b.map((x) => x.mul(c)));
        r = psub(r, sub);
    }
    for (let i = 0; i < q.length; i++) if (!q[i]) q[i] = ZERO;
    return { q: ptrim(q), r };
}
const pderiv = (p) => ptrim(p.slice(1).map((c, i) => c.mul(Q.int(i + 1))));
function pgcd(a, b) {
    a = ptrim(a);
    b = ptrim(b);
    while (b.length) [a, b] = [b, pdivmod(a, b).r];
    if (!a.length) return [ONE];
    return a.map((c) => c.div(a[pdeg(a)]));
}
function pevalQ(p, x) {
    let r = ZERO;
    for (let i = pdeg(p); i >= 0; i--) r = r.mul(x).add(p[i]);
    return r;
}
function pevalS(p, s) {
    let r = S.q(ZERO);
    for (let i = pdeg(p); i >= 0; i--) r = r.mul(s).add(S.q(p[i]));
    return r;
}
function pevalN(p, x) {
    let r = 0;
    for (let i = pdeg(p); i >= 0; i--) r = r * x + p[i].num();
    return r;
}
function toInts(p) {
    let L = 1n;
    for (const c of p) L = blcm(L, c.d);
    let ints = p.map((c) => c.n * (L / c.d));
    let g = 0n;
    for (const v of ints) g = bgcd(g, v);
    if (g > 1n) ints = ints.map((v) => v / g);
    return ints;
}
const pbig = (p) => p.some((c) => c.big());

/* phân thức tối giản, hệ số nguyên, mẫu có hệ số cao nhất dương; mẫu hằng → đa thức */
function ratNorm(n, d) {
    n = ptrim(n);
    d = ptrim(d);
    if (!d.length) throw new Error('chia cho 0');
    if (!n.length) return { n: [], d: [ONE] };
    const g = pgcd(n, d);
    if (pdeg(g) > 0) {
        n = pdivmod(n, g).q;
        d = pdivmod(d, g).q;
    }
    if (pdeg(d) === 0) return { n: n.map((c) => c.div(d[0])), d: [ONE] };
    let L = 1n;
    for (const c of n.concat(d)) L = blcm(L, c.d);
    const ni = n.map((c) => c.n * (L / c.d));
    const di = d.map((c) => c.n * (L / c.d));
    let G = 0n;
    for (const v of ni.concat(di)) G = bgcd(G, v);
    if (di[di.length - 1] < 0n) G = -G;
    return { n: ni.map((v) => new Q(v, G)), d: di.map((v) => new Q(v, G)) };
}

/* ---------------------------------------------------------------------
   Nghiệm thực của đa thức: hữu tỉ → bậc 2 có căn → còn lại tìm bằng số
   --------------------------------------------------------------------- */
function divisors(nBig) {
    const n = Number(nBig);
    const out = [];
    for (let i = 1; i * i <= n; i++)
        if (n % i === 0) {
            out.push(BigInt(i));
            if (i * i !== n) out.push(BigInt(n / i));
        }
    return out;
}
function sqrtParts(nBig) {
    if (nBig <= 0n || nBig > 10n ** 12n) return null;
    let n = Number(nBig);
    let s = 1, m = 1;
    for (let p = 2; p * p <= n; p++) {
        let e = 0;
        while (n % p === 0) {
            n /= p;
            e++;
        }
        s *= p ** Math.floor(e / 2);
        if (e % 2) m *= p;
    }
    m *= n;
    return { s: BigInt(s), m: BigInt(m) };
}
function numRealRoots(c) {
    const n = c.length - 1;
    if (n < 1) return [];
    if (n === 1) return [-c[0] / c[1]];
    const f = (x) => {
        let r = 0;
        for (let i = n; i >= 0; i--) r = r * x + c[i];
        return r;
    };
    const B = 1 + Math.max(...c.slice(0, n).map((v) => Math.abs(v / c[n])));
    const crit = numRealRoots(c.slice(1).map((v, i) => v * (i + 1))).filter((x) => x > -B && x < B);
    const pts = [-B, ...crit, B];
    const scale = Math.max(...c.map(Math.abs));
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
        let a = pts[i], b = pts[i + 1];
        let fa = f(a), fb = f(b);
        if (fa === 0) out.push(a);
        if (fa * fb < 0) {
            for (let k = 0; k < 200 && b - a > 1e-15 * Math.max(1, Math.abs(a)); k++) {
                const m = (a + b) / 2, fm = f(m);
                if (fa * fm <= 0) {
                    b = m;
                    fb = fm;
                } else {
                    a = m;
                    fa = fm;
                }
            }
            out.push((a + b) / 2);
        }
    }
    for (const x of crit) if (Math.abs(f(x)) < 1e-11 * scale) out.push(x);
    out.sort((a, b) => a - b);
    return out.filter((x, i) => i === 0 || Math.abs(x - out[i - 1]) > 1e-9 * Math.max(1, Math.abs(x)));
}
function quadRoots(p) {
    const [c, b, a] = p;
    const D = b.mul(b).sub(Q.int(4).mul(a).mul(c));
    if (D.sign < 0) return [];
    const twoA = a.mul(Q.int(2));
    const A = b.neg().div(twoA);
    if (D.zero) return [S.q(A)];
    const parts = sqrtParts(D.n * D.d);
    if (!parts) {
        const sq = Math.sqrt(D.num()) / twoA.num();
        return [A.num() - sq, A.num() + sq].map((v) => ({ v, s: null }));
    }
    const k = new Q(parts.s, D.d).div(twoA);
    return [new S(A, k.neg(), parts.m), new S(A, k, parts.m)];
}
export function realRootsQ(p0) {
    let p = ptrim(p0);
    if (pdeg(p) < 1) return [];
    if (pbig(p)) return numRealRoots(p.map((c) => c.num())).map((v) => ({ v, s: null }));
    const g = pgcd(p, pderiv(p));
    if (pdeg(g) > 0) p = pdivmod(p, g).q;
    const out = [];
    if (p[0].zero) {
        out.push(S.q(ZERO));
        p = p.slice(1);
    }
    if (pdeg(p) >= 2) {
        const ints = toInts(p);
        const a0 = babs(ints[0]), an = babs(ints[ints.length - 1]);
        if (a0 > 0n && a0 <= 10n ** 8n && an <= 10n ** 8n) {
            const P = divisors(a0), Qd = divisors(an);
            outer: for (const pp of P)
                for (const qq of Qd)
                    for (const sg of [1n, -1n]) {
                        if (pdeg(p) < 2) break outer;
                        const c = new Q(sg * pp, qq);
                        if (pevalQ(p, c).zero) {
                            out.push(S.q(c));
                            p = pdivmod(p, [c.neg(), ONE]).q;
                        }
                    }
        }
    }
    const dg = pdeg(p);
    if (dg === 1) out.push(S.q(p[0].neg().div(p[1])));
    else if (dg === 2) out.push(...quadRoots(p));
    else if (dg >= 3) out.push(...numRealRoots(p.map((c) => c.num())).map((v) => ({ v, s: null })));
    const res = out.map((o) => (o instanceof S ? { v: o.num(), s: o.big ? null : o } : o));
    res.sort((a, b) => a.v - b.v);
    return res.filter((r, i) => i === 0 || Math.abs(r.v - res[i - 1].v) > 1e-12);
}

/* ---------------------------------------------------------------------
   Nhận dạng giá trị "đẹp" từ số thực (cho các hàm tính bằng số)
   --------------------------------------------------------------------- */
const SQFREE = [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30, 31, 33, 34, 35, 37, 38, 39, 41, 42, 43, 46, 47];
function frac(p, q, tail = '') {
    const sg = p < 0 ? MINUS : '';
    p = Math.abs(p);
    const head = (p === 1 && tail ? '' : String(p)) + tail;
    return sg + head + (q === 1 ? '' : '/' + q);
}
export function nice(v, tol0) {
    if (!isFinite(v)) return { text: v > 0 ? INF : NINF, exact: true };
    const tol = tol0 ?? 1e-9 * Math.max(1, Math.abs(v));
    const r = Math.round(v);
    if (Math.abs(v - r) < tol) return { text: dec(r, 0), exact: true };
    for (let q = 2; q <= 12; q++) {
        const p = Math.round(v * q);
        if (Math.abs(v - p / q) < tol) return { text: frac(p, q), exact: true };
    }
    for (const m of SQFREE) {
        const s = Math.sqrt(m);
        for (let q = 1; q <= 12; q++) {
            const p = Math.round((v * q) / s);
            if (p !== 0 && Math.abs(p) <= 40 && Math.abs(v - (p * s) / q) < tol) return { text: frac(p, q, '√' + m), exact: true };
        }
    }
    for (let q = 1; q <= 12; q++) {
        const p = Math.round((v * q) / Math.PI);
        if (p !== 0 && Math.abs(p) <= 48 && Math.abs(v - (p * Math.PI) / q) < tol) return { text: frac(p, q, 'π'), exact: true };
    }
    for (let q = 1; q <= 6; q++) {
        const p = Math.round((v * q) / Math.E);
        if (p !== 0 && Math.abs(p) <= 24 && Math.abs(v - (p * Math.E) / q) < tol) return { text: frac(p, q, 'e'), exact: true };
        const p2 = Math.round(v * q * Math.E);
        if (p2 !== 0 && Math.abs(p2) <= 24 && Math.abs(v - p2 / (q * Math.E)) < tol)
            return { text: (p2 < 0 ? MINUS : '') + Math.abs(p2) + '/' + (q === 1 ? 'e' : '(' + q + 'e)'), exact: true };
    }
    for (const k of [2, 3, -2, -3]) {
        const ek = Math.exp(k);
        for (const p of [1, -1, 2, -2, 4, -4]) if (Math.abs(v - p * ek) < tol) return { text: frac(p, 1, k > 0 ? 'e' + sup(String(k)) : 'e' + sup(MINUS + Math.abs(k))), exact: true };
    }
    for (let k = 2; k <= 10; k++) {
        const L = Math.log(k);
        for (const p of [1, -1, 2, -2, 3, -3]) {
            if (Math.abs(v - p * L) < tol) return { text: (p < 0 ? MINUS : '') + (Math.abs(p) === 1 ? '' : Math.abs(p)) + 'ln ' + k, exact: true };
        }
    }
    return { text: '≈ ' + dec(v), exact: false };
}

/* ---------------------------------------------------------------------
   Đọc biểu thức
   --------------------------------------------------------------------- */
const NAMES = ['arcsin', 'arccos', 'arctan', 'sqrt', 'cbrt', 'cotg', 'sin', 'cos', 'tan', 'cot', 'exp', 'abs', 'tg', 'ln', 'log', 'pi', 'x', 'e'];
const ALIAS = { tg: 'tan', cotg: 'cot' };
const FUNCS = new Set(['arcsin', 'arccos', 'arctan', 'sqrt', 'cbrt', 'sin', 'cos', 'tan', 'cot', 'exp', 'abs', 'ln', 'log']);
const SUPD = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
const SUBD = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };

export class ParseError extends Error {}

function normalize(src) {
    let s = String(src || '').trim();
    s = s.replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
    s = s.replace(/[−–—]/g, '-').replace(/[×·∙⋅∗]/g, '*').replace(/[÷:]/g, '/');
    s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => '^(' + [...m].map((c) => SUPD[c]).join('') + ')');
    s = s.replace(/[₀-₉]+/g, (m) => '_' + [...m].map((c) => SUBD[c]).join(''));
    s = s.replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt').replace(/π/g, 'pi');
    s = s.replace(/(\d),(\d)/g, '$1.$2');
    return s.toLowerCase();
}

function tokenize(s) {
    const out = [];
    let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (/\s/.test(c)) {
            i++;
            continue;
        }
        if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
            const m = s.slice(i).match(/^\d*\.?\d+/);
            out.push({ k: 'num', raw: m[0] });
            i += m[0].length;
            continue;
        }
        if (/[a-z]/.test(c)) {
            let run = s.slice(i).match(/^[a-z]+/)[0];
            i += run.length;
            while (run) {
                const nm = NAMES.find((n) => run.startsWith(n));
                if (!nm) throw new ParseError(`Chỉ dùng biến x — chưa hiểu ký hiệu “${run[0]}”.`);
                const name = ALIAS[nm] || nm;
                out.push({ k: 'name', v: name });
                run = run.slice(nm.length);
            }
            continue;
        }
        if (c === '_') {
            const m = s.slice(i + 1).match(/^\d*\.?\d+/);
            if (!m) throw new ParseError('Sau dấu _ cần cơ số, ví dụ log_2(x).');
            out.push({ k: 'sub', raw: m[0] });
            i += 1 + m[0].length;
            continue;
        }
        const map = { '[': '(', ']': ')', '{': '(', '}': ')' };
        if ('+-*/^()|'.includes(c) || map[c]) {
            out.push({ k: 'op', v: map[c] || c });
            i++;
            continue;
        }
        if (c === '.') {
            out.push({ k: 'op', v: '*' });
            i++;
            continue;
        }
        throw new ParseError(`Chưa hiểu ký hiệu “${c}”.`);
    }
    return out;
}

const X = { t: 'x' };
const numQ = (q) => ({ t: 'num', q, v: q.num() });
const numI = (k) => numQ(Q.int(k));
const mk = (t, a, b) => ({ t, a, b });
const fnN = (name, a, base) => ({ t: 'fn', name, a, base });
export const hasX = (n) => n.t === 'x' || (!!n.a && hasX(n.a)) || (!!n.b && hasX(n.b));

export function parse(src) {
    const toks = tokenize(normalize(src));
    if (!toks.length) throw new ParseError('Hãy nhập một hàm số, ví dụ x^3 − 3x + 1.');
    let p = 0;
    let absDepth = 0;
    const peek = () => toks[p];
    const isOp = (t, v) => t && t.k === 'op' && t.v === v;
    const startsFactor = (t) => t && (t.k === 'num' || t.k === 'name' || isOp(t, '(') || (isOp(t, '|') && absDepth === 0));

    function expr() {
        let a = term();
        while (isOp(peek(), '+') || isOp(peek(), '-')) {
            const o = toks[p++].v;
            a = mk(o === '+' ? 'add' : 'sub', a, term());
        }
        return a;
    }
    function term() {
        let a = unary();
        for (;;) {
            const t = peek();
            if (isOp(t, '*') || isOp(t, '/')) {
                p++;
                a = mk(t.v === '*' ? 'mul' : 'div', a, unary());
            } else if (startsFactor(t)) a = mk('mul', a, power());
            else break;
        }
        return a;
    }
    function unary() {
        if (isOp(peek(), '-')) {
            p++;
            return mk('neg', unary());
        }
        if (isOp(peek(), '+')) {
            p++;
            return unary();
        }
        return power();
    }
    function power() {
        const base = primary();
        if (isOp(peek(), '^')) {
            p++;
            return mk('pow', base, unary());
        }
        return base;
    }
    // đối số của hàm viết không ngoặc: sin 2x, sin x² — dừng ở tên hàm tiếp theo (sin x cos x)
    function bareArg() {
        let a = power();
        while (startsFactor(peek()) && !(peek().k === 'name' && FUNCS.has(peek().v)) && !isOp(peek(), '(')) a = mk('mul', a, power());
        return a;
    }
    function primary() {
        const t = toks[p++];
        if (!t) throw new ParseError('Biểu thức còn dang dở.');
        if (t.k === 'num') return { t: 'num', q: Q.parse(t.raw), v: Number(t.raw), raw: t.raw };
        if (t.k === 'name') {
            if (t.v === 'x') return X;
            if (t.v === 'pi') return { t: 'const', name: 'pi', v: Math.PI };
            if (t.v === 'e') return { t: 'const', name: 'e', v: Math.E };
            let base = null;
            if (t.v === 'log' && peek() && peek().k === 'sub') {
                const r = toks[p++].raw;
                base = { t: 'num', q: Q.parse(r), v: Number(r), raw: r };
                if (!(base.v > 0 && base.v !== 1)) throw new ParseError('Cơ số logarit phải dương và khác 1.');
            }
            let ex = null;
            if (isOp(peek(), '^') && t.v !== 'exp') {
                // sin^2 x
                p++;
                ex = unary();
            }
            let arg;
            if (isOp(peek(), '(')) {
                p++;
                arg = expr();
                if (!isOp(toks[p++], ')')) throw new ParseError('Thiếu dấu đóng ngoặc “)”.');
            } else {
                if (!startsFactor(peek())) throw new ParseError(`Hàm ${t.v} cần đối số, ví dụ ${t.v}(x).`);
                arg = bareArg();
            }
            let node = t.v === 'exp' ? mk('pow', { t: 'const', name: 'e', v: Math.E }, arg) : fnN(t.v, arg, base);
            if (ex) node = mk('pow', node, ex);
            return node;
        }
        if (isOp(t, '(')) {
            const a = expr();
            if (!isOp(toks[p++], ')')) throw new ParseError('Thiếu dấu đóng ngoặc “)”.');
            return a;
        }
        if (isOp(t, '|')) {
            absDepth++;
            const a = expr();
            absDepth--;
            if (!isOp(toks[p++], '|')) throw new ParseError('Thiếu dấu “|” đóng giá trị tuyệt đối.');
            return fnN('abs', a);
        }
        throw new ParseError(`Không mong đợi “${t.v || t.raw}” ở đây.`);
    }

    const ast = expr();
    if (p < toks.length) {
        const t = toks[p];
        throw new ParseError(isOp(t, ')') ? 'Thừa dấu đóng ngoặc “)”.' : `Không mong đợi “${t.v || t.raw}” ở đây.`);
    }
    return ast;
}

/* ---------------------------------------------------------------------
   Tính giá trị
   --------------------------------------------------------------------- */
function exactConst(n) {
    switch (n.t) {
        case 'num':
            return n.q;
        case 'neg': {
            const a = exactConst(n.a);
            return a && a.neg();
        }
        case 'add':
        case 'sub':
        case 'mul':
        case 'div': {
            const a = exactConst(n.a), b = exactConst(n.b);
            if (!a || !b) return null;
            if (n.t === 'div' && b.zero) return null;
            return n.t === 'add' ? a.add(b) : n.t === 'sub' ? a.sub(b) : n.t === 'mul' ? a.mul(b) : a.div(b);
        }
        case 'pow': {
            const a = exactConst(n.a), b = exactConst(n.b);
            if (!a || !b || !b.isInt || babs(b.n) > 30n) return null;
            let k = Number(b.n);
            if (k < 0 && a.zero) return null;
            let r = ONE;
            const base = k < 0 ? ONE.div(a) : a;
            k = Math.abs(k);
            while (k--) r = r.mul(base);
            return r;
        }
        default:
            return null;
    }
}

export function compile(n) {
    switch (n.t) {
        case 'num':
        case 'const': {
            const v = n.v;
            return () => v;
        }
        case 'x':
            return (x) => x;
        case 'neg': {
            const a = compile(n.a);
            return (x) => -a(x);
        }
        case 'add': {
            const a = compile(n.a), b = compile(n.b);
            return (x) => a(x) + b(x);
        }
        case 'sub': {
            const a = compile(n.a), b = compile(n.b);
            return (x) => a(x) - b(x);
        }
        case 'mul': {
            const a = compile(n.a), b = compile(n.b);
            return (x) => a(x) * b(x);
        }
        case 'div': {
            const a = compile(n.a), b = compile(n.b);
            return (x) => {
                const d = b(x);
                return d === 0 ? NaN : a(x) / d;
            };
        }
        case 'pow': {
            const a = compile(n.a), b = compile(n.b);
            if (!hasX(n.b)) {
                const e = b(0);
                const q = exactConst(n.b);
                if (Number.isInteger(e)) return (x) => (e < 0 && a(x) === 0 ? NaN : Math.pow(a(x), e));
                // lũy thừa hữu tỉ mẫu lẻ (x^(1/3)): lấy căn thực
                if (q && q.d % 2n === 1n) {
                    const pn = Number(q.n), d = Number(q.d);
                    return (x) => {
                        const v = a(x);
                        const r = Math.sign(v) * Math.pow(Math.abs(v), 1 / d);
                        return Math.pow(r, pn);
                    };
                }
                return (x) => Math.pow(a(x), e);
            }
            return (x) => Math.pow(a(x), b(x));
        }
        case 'fn': {
            const a = compile(n.a);
            const lnb = n.base ? Math.log(n.base.v) : Math.LN10;
            const F = {
                sin: Math.sin,
                cos: Math.cos,
                tan: (v) => (Math.abs(Math.cos(v)) < 1e-15 ? NaN : Math.tan(v)),
                cot: (v) => (Math.abs(Math.sin(v)) < 1e-15 ? NaN : 1 / Math.tan(v)),
                sqrt: Math.sqrt,
                cbrt: Math.cbrt,
                abs: Math.abs,
                ln: (v) => (v > 0 ? Math.log(v) : NaN),
                log: (v) => (v > 0 ? Math.log(v) / lnb : NaN),
                arcsin: Math.asin,
                arccos: Math.acos,
                arctan: Math.atan
            }[n.name];
            return (x) => F(a(x));
        }
    }
    throw new Error('nút lạ');
}

/* ---------------------------------------------------------------------
   Đa thức / phân thức từ cây biểu thức (nếu được)
   --------------------------------------------------------------------- */
function toRat(n, ex) {
    switch (n.t) {
        case 'num':
            return { n: ptrim([n.q]), d: [ONE] };
        case 'x':
            return { n: [ZERO, ONE], d: [ONE] };
        case 'const':
        case 'fn':
            return null;
        case 'neg': {
            const r = toRat(n.a, ex);
            return r && { n: pneg(r.n), d: r.d };
        }
        case 'add':
        case 'sub':
        case 'mul':
        case 'div': {
            const a = toRat(n.a, ex);
            if (!a) return null;
            const b = toRat(n.b, ex);
            if (!b) return null;
            let r;
            if (n.t === 'add') r = ratNorm(padd(pmul(a.n, b.d), pmul(b.n, a.d)), pmul(a.d, b.d));
            else if (n.t === 'sub') r = ratNorm(psub(pmul(a.n, b.d), pmul(b.n, a.d)), pmul(a.d, b.d));
            else if (n.t === 'mul') r = ratNorm(pmul(a.n, b.n), pmul(a.d, b.d));
            else {
                if (!b.n.length) throw new ParseError('Biểu thức có phép chia cho 0.');
                if (ex && pdeg(b.n) > 0) ex.push(b.n);
                r = ratNorm(pmul(a.n, b.d), pmul(a.d, b.n));
            }
            if (pdeg(r.n) > 16 || pdeg(r.d) > 16 || pbig(r.n) || pbig(r.d)) return null;
            return r;
        }
        case 'pow': {
            if (hasX(n.b)) return null;
            const e = exactConst(n.b);
            if (!e || !e.isInt || babs(e.n) > 16n) return null;
            const a = toRat(n.a, ex);
            if (!a) return null;
            let k = Number(e.n);
            if (k < 0) {
                if (!a.n.length) throw new ParseError('Biểu thức có phép chia cho 0.');
                if (ex && pdeg(a.n) > 0) ex.push(a.n);
            }
            let rn = [ONE], rd = [ONE];
            for (let i = 0; i < Math.abs(k); i++) {
                rn = pmul(rn, a.n);
                rd = pmul(rd, a.d);
            }
            const r = k < 0 ? ratNorm(rd, rn) : ratNorm(rn, rd);
            if (pdeg(r.n) > 16 || pdeg(r.d) > 16 || pbig(r.n) || pbig(r.d)) return null;
            return r;
        }
    }
    return null;
}

/* cây biểu thức gọn của đa thức: 3x² − 6x + 1 */
function polyAst(p) {
    p = ptrim(p);
    if (!p.length) return numI(0);
    let acc = null;
    for (let k = pdeg(p); k >= 0; k--) {
        const c = p[k];
        if (c.zero) continue;
        const xk = k === 0 ? null : k === 1 ? X : mk('pow', X, numI(k));
        const absC = c.sign < 0 ? c.neg() : c;
        let term;
        if (!xk) term = numQ(absC);
        else if (absC.eq(ONE)) term = xk;
        else if (!absC.isInt) term = mk('div', absC.n === 1n ? xk : mk('mul', numQ(new Q(absC.n)), xk), numQ(new Q(absC.d)));
        else term = mk('mul', numQ(absC), xk);
        if (!acc) acc = c.sign < 0 ? mk('neg', term) : term;
        else acc = mk(c.sign < 0 ? 'sub' : 'add', acc, term);
    }
    return acc;
}
function ratAst(r) {
    if (pdeg(r.d) === 0 && r.d[0].eq(ONE)) return polyAst(r.n);
    return mk('div', polyAst(r.n), polyAst(r.d));
}

/* ---------------------------------------------------------------------
   Đạo hàm bằng ký hiệu + rút gọn
   --------------------------------------------------------------------- */
const isNum = (n) => n.t === 'num';
const isE = (n) => n.t === 'const' && n.name === 'e';
const key = (n) => (n.t === 'num' ? 'n' + n.q.n + '/' + n.q.d : n.t === 'x' ? 'x' : n.t === 'const' ? n.name : n.t + (n.name || '') + (n.base ? n.base.v : '') + '(' + (n.a ? key(n.a) : '') + ',' + (n.b ? key(n.b) : '') + ')');
const same = (a, b) => key(a) === key(b);

function D(n) {
    switch (n.t) {
        case 'num':
        case 'const':
            return numI(0);
        case 'x':
            return numI(1);
        case 'neg':
            return mk('neg', D(n.a));
        case 'add':
        case 'sub':
            return mk(n.t, D(n.a), D(n.b));
        case 'mul':
            return mk('add', mk('mul', D(n.a), n.b), mk('mul', n.a, D(n.b)));
        case 'div':
            return mk('div', mk('sub', mk('mul', D(n.a), n.b), mk('mul', n.a, D(n.b))), mk('pow', n.b, numI(2)));
        case 'pow': {
            const ax = hasX(n.a), bx = hasX(n.b);
            if (!bx) return mk('mul', mk('mul', n.b, mk('pow', n.a, mk('sub', n.b, numI(1)))), D(n.a));
            if (!ax) return mk('mul', isE(n.a) ? n : mk('mul', n, fnN('ln', n.a)), D(n.b));
            return mk('mul', n, mk('add', mk('mul', D(n.b), fnN('ln', n.a)), mk('div', mk('mul', n.b, D(n.a)), n.a)));
        }
        case 'fn': {
            const u = n.a;
            let r;
            switch (n.name) {
                case 'sin':
                    r = fnN('cos', u);
                    break;
                case 'cos':
                    r = mk('neg', fnN('sin', u));
                    break;
                case 'tan':
                    r = mk('div', numI(1), mk('pow', fnN('cos', u), numI(2)));
                    break;
                case 'cot':
                    r = mk('neg', mk('div', numI(1), mk('pow', fnN('sin', u), numI(2))));
                    break;
                case 'ln':
                    r = mk('div', numI(1), u);
                    break;
                case 'log':
                    r = mk('div', numI(1), mk('mul', u, fnN('ln', n.base || numI(10))));
                    break;
                case 'sqrt':
                    r = mk('div', numI(1), mk('mul', numI(2), n));
                    break;
                case 'cbrt':
                    r = mk('div', numI(1), mk('mul', numI(3), fnN('cbrt', mk('pow', u, numI(2)))));
                    break;
                case 'abs':
                    r = mk('div', u, n);
                    break;
                case 'arcsin':
                    r = mk('div', numI(1), fnN('sqrt', mk('sub', numI(1), mk('pow', u, numI(2)))));
                    break;
                case 'arccos':
                    r = mk('neg', mk('div', numI(1), fnN('sqrt', mk('sub', numI(1), mk('pow', u, numI(2))))));
                    break;
                case 'arctan':
                    r = mk('div', numI(1), mk('add', numI(1), mk('pow', u, numI(2))));
                    break;
            }
            return mk('mul', r, D(u));
        }
    }
    throw new Error('nút lạ');
}

const pureRat = (n) =>
    n.t === 'x' || n.t === 'num' || (n.t !== 'fn' && n.t !== 'const' && (n.t !== 'pow' || (!hasX(n.b) && !!exactConst(n.b) && exactConst(n.b).isInt)) && pureRat(n.a) && (!n.b || pureRat(n.b)));

function ratTry(m) {
    if (hasX(m) && pureRat(m)) {
        try {
            const r = toRat(m, null);
            if (r) {
                // tử toàn hệ số âm: đưa dấu trừ ra ngoài (−2x/(x² − 1)²)
                if (pdeg(r.d) > 0 && r.n.length && r.n.every((c) => c.sign <= 0)) return mk('neg', mk('div', polyAst(pneg(r.n)), polyAst(r.d)));
                return ratAst(r);
            }
        } catch (e) {
            /* để nguyên */
        }
    }
    return null;
}

export function simplify(n) {
    if (n.t === 'num' || n.t === 'x' || n.t === 'const') return n;
    // đối số của hàm (sin, √, ln…) luôn là biểu thức người dùng gõ: giữ nguyên cách viết (√(4 − x²))
    if (n.t === 'fn') return rules(n);
    const m = { ...n, a: n.a ? simplify(n.a) : n.a, b: n.b ? simplify(n.b) : n.b };
    return ratTry(m) || rules(m);
}

/* tách tích thành danh sách thừa số (không kể hệ số) */
function factorsOf(n) {
    if (n.t === 'mul') return factorsOf(n.a).concat(factorsOf(n.b));
    return [n];
}
function prodOf(list) {
    if (!list.length) return numI(1);
    return list.reduce((acc, f) => mk('mul', acc, f));
}
/* u·A ± v·A → (u ± v)·A — ví dụ eˣ + x·eˣ = (x + 1)eˣ */
function factorOut(t, a, b) {
    const fa = factorsOf(a), fb = factorsOf(b);
    const common = fa.find((f) => hasX(f) && !pureRat(f) && fb.some((g) => same(f, g)));
    if (!common) return null;
    const drop = (list) => {
        const i = list.findIndex((g) => same(g, common));
        return list.filter((_, j) => j !== i);
    };
    const inner = simplify(mk(t, prodOf(drop(fa)), prodOf(drop(fb))));
    if (isNum(inner) && inner.q.zero) return numI(0);
    return rules(mk('mul', inner, common));
}

/* gộp tổng / hiệu: cùng mẫu, mẫu là căn, thừa số chung */
function combine(n) {
    const { t, a, b } = n;
    // p/q ± r/q → (p ± r)/q
    if (a.t === 'div' && b.t === 'div' && same(a.b, b.b)) return rules(mk('div', simplify(mk(t, a.a, b.a)), a.b));
    // √u ± p/√u → (u ± p)/√u
    if (b.t === 'div' && a.t === 'fn' && a.name === 'sqrt' && same(b.b, a)) return rules(mk('div', simplify(mk(t, a.a, b.a)), a));
    if (a.t === 'div' && b.t === 'fn' && b.name === 'sqrt' && same(a.b, b)) return rules(mk('div', simplify(mk(t, a.a, b.a)), b));
    return factorOut(t, a, b);
}

function rules(n) {
    const { a, b } = n;
    const z = (k) => isNum(k) && k.q.zero;
    const one = (k) => isNum(k) && k.q.eq(ONE);
    switch (n.t) {
        case 'neg':
            if (isNum(a)) return numQ(a.q.neg());
            if (a.t === 'neg') return a.a;
            return n;
        case 'add':
            if (z(a)) return b;
            if (z(b)) return a;
            if (isNum(a) && isNum(b)) return numQ(a.q.add(b.q));
            if (b.t === 'neg') return rules(mk('sub', a, b.a));
            if (a.t === 'neg') return rules(mk('sub', b, a.a));
            if (same(a, b)) return rules(mk('mul', numI(2), a));
            return combine(n) || n;
        case 'sub':
            if (z(b)) return a;
            if (z(a)) return rules(mk('neg', b));
            if (isNum(a) && isNum(b)) return numQ(a.q.sub(b.q));
            if (b.t === 'neg') return rules(mk('add', a, b.a));
            if (same(a, b)) return numI(0);
            return combine(n) || n;
        case 'mul': {
            if (z(a) || z(b)) return numI(0);
            const rt = ratTry(n);
            if (rt) return rt;
            if (one(a)) return b;
            if (one(b)) return a;
            if (isNum(a) && isNum(b)) return numQ(a.q.mul(b.q));
            if (isNum(b)) return rules(mk('mul', b, a));
            if (isNum(a) && a.q.eq(ONE.neg())) return rules(mk('neg', b));
            if (isNum(a) && a.q.sign < 0) return mk('neg', rules(mk('mul', numQ(a.q.neg()), b)));
            if (isNum(a) && b.t === 'mul' && isNum(b.a)) return rules(mk('mul', numQ(a.q.mul(b.a.q)), b.b));
            if (a.t === 'neg') return rules(mk('neg', rules(mk('mul', a.a, b))));
            if (b.t === 'neg') return rules(mk('neg', rules(mk('mul', a, b.a))));
            // thừa số đa thức đứng trước: 2x·e^(−x²), x·eˣ
            if (hasX(b) && pureRat(b) && !pureRat(a)) return rules(mk('mul', b, a));
            if (b.t === 'div' && one(b.a)) return rules(mk('div', a, b.b));
            if (a.t === 'div' && one(a.a)) return rules(mk('div', b, a.b));
            if (a.t === 'div' && isNum(b) === false && b.t !== 'div') return rules(mk('div', rules(mk('mul', a.a, b)), a.b));
            if (b.t === 'div') return rules(mk('div', rules(mk('mul', a, b.a)), b.b));
            if (same(a, b)) return mk('pow', a, numI(2));
            if (b.t === 'pow' && same(a, b.a) && isNum(b.b)) return mk('pow', a, numQ(b.b.q.add(ONE)));
            if (a.t === 'pow' && same(b, a.a) && isNum(a.b)) return mk('pow', b, numQ(a.b.q.add(ONE)));
            if (a.t === 'pow' && b.t === 'pow' && same(a.a, b.a) && isNum(a.b) && isNum(b.b)) return mk('pow', a.a, numQ(a.b.q.add(b.b.q)));
            return n;
        }
        case 'div':
            if (z(a)) return numI(0);
            if (one(b)) return a;
            if (isNum(a) && isNum(b) && !b.q.zero) return numQ(a.q.div(b.q));
            if (a.t === 'neg') return rules(mk('neg', rules(mk('div', a.a, b))));
            if (b.t === 'neg') return rules(mk('neg', rules(mk('div', a, b.a))));
            if (same(a, b)) return numI(1);
            if (a.t === 'div') return rules(mk('div', a.a, rules(mk('mul', a.b, b))));
            if (b.t === 'div') return rules(mk('div', rules(mk('mul', a, b.b)), b.a));
            if (a.t === 'mul' && isNum(a.a) && isNum(b) && !b.q.zero) return rules(mk('mul', numQ(a.a.q.div(b.q)), a.b));
            if (isNum(a) && b.t === 'mul' && isNum(b.a) && a.q.div(b.a.q).isInt) return rules(mk('div', numQ(a.q.div(b.a.q)), b.b));
            if (a.t === 'mul' && isNum(a.a) && b.t === 'mul' && isNum(b.a)) return rules(mk('mul', numQ(a.a.q.div(b.a.q)), rules(mk('div', a.b, b.b))));
            // (u·v)/u = v
            if (a.t === 'mul' && same(a.a, b)) return a.b;
            if (a.t === 'mul' && same(a.b, b)) return a.a;
            return n;
        case 'pow':
            if (z(b)) return numI(1);
            if (one(b)) return a;
            if (isNum(a) && isNum(b) && b.q.isInt && babs(b.q.n) <= 12n) {
                const v = exactConst(n);
                if (v) return numQ(v);
            }
            if (a.t === 'pow' && isNum(a.b) && isNum(b)) return mk('pow', a.a, numQ(a.b.q.mul(b.q)));
            return n;
        case 'fn':
            if (n.name === 'ln' && isE(a)) return numI(1);
            return n;
    }
    return n;
}

export function derivative(ast) {
    return simplify(D(ast));
}

/* ---------------------------------------------------------------------
   In biểu thức đẹp (html: chỉ số trên bằng <sup> khi cần; text: ký tự Unicode)
   --------------------------------------------------------------------- */
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', x: 'ˣ', '+': '⁺', [MINUS]: '⁻', '(': '⁽', ')': '⁾', n: 'ⁿ' };
function sup(s) {
    return [...s].map((c) => SUP[c] || c).join('');
}
const canSup = (s) => [...s].every((c) => SUP[c] && c !== ' ');
const SUBS = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '.': '.', ',': ',' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// đối số đơn giản: in không cần ngoặc (sin x, sin 2x, ln x)
const simpleArg = (n) => n.t === 'x' || (isNum(n) && n.q.isInt && n.q.sign > 0) || (n.t === 'mul' && isNum(n.a) && n.a.q.sign > 0 && (n.b.t === 'x' || (n.b.t === 'const' && n.b.name === 'pi'))) || (n.t === 'pow' && n.a.t === 'x' && isNum(n.b) && n.b.q.isInt && n.b.q.sign > 0);

export function show(n, mode = 'html') {
    const H = mode === 'html';
    const expo = (s, node) => {
        if (isNum(node) && node.q.isInt && node.q.sign > 0) return sup(String(node.q.n));
        if (canSup(s)) return sup(s);
        return H ? '<sup>' + s + '</sup>' : '^(' + s + ')';
    };
    function pr(n) {
        switch (n.t) {
            case 'num': {
                if (n.raw && n.raw.includes('.')) return { s: n.raw.replace('.', ','), p: 5 };
                const s = qs(n.q);
                return { s, p: n.q.sign < 0 ? 2 : n.q.isInt ? 5 : 3 };
            }
            case 'x':
                return { s: H ? '<i>x</i>' : 'x', p: 5 };
            case 'const':
                return { s: n.name === 'pi' ? 'π' : H ? '<i>e</i>' : 'e', p: 5 };
            case 'neg':
                return { s: MINUS + wrap(n.a, 3), p: 2 };
            case 'add':
                return { s: wrap(n.a, 1) + ' + ' + wrap(n.b, 2.5), p: 1 };
            case 'sub':
                return { s: wrap(n.a, 1) + ' ' + MINUS + ' ' + wrap(n.b, 2.5), p: 1 };
            case 'mul': {
                // hệ số phân số: 1/3·u → u/3, 2/3·u → 2u/3
                if (isNum(n.a) && !n.a.q.isInt && !n.a.raw) {
                    const top = n.a.q.n === 1n ? n.b : n.a.q.n === -1n ? mk('neg', n.b) : mk('mul', numQ(new Q(n.a.q.n)), n.b);
                    return pr(mk('div', top, numQ(new Q(n.a.q.d))));
                }
                const L = pr(n.a), R = pr(n.b);
                const ls = L.p < 3 ? '(' + L.s + ')' : L.s;
                const rs = R.p < 3.5 || (R.p === 3.2 && n.b.t === 'fn') ? (R.p < 3 ? '(' + R.s + ')' : R.s) : R.s;
                const rWrapped = R.p < 3;
                const leftIsNum = isNum(n.a) && n.a.q.sign > 0 && (n.a.q.isInt || !!n.a.raw);
                const glue = (leftIsNum && !isNum(n.b) && n.b.t !== 'neg') || rWrapped || (ls.endsWith(')') && !/^\d/.test(rs)) ? '' : '·';
                return { s: ls + glue + rs, p: 3 };
            }
            case 'div': {
                if (n.a.t === 'neg') return { s: MINUS + pr(mk('div', n.a.a, n.b)).s, p: 2 };
                if (H) {
                    const top = isNum(n.a) && n.a.q.sign < 0 ? qs(n.a.q.neg()) : pr(n.a).s;
                    const fr = `<span class="fr"><span class="fr-n">${top}</span><span class="fr-d">${pr(n.b).s}</span></span>`;
                    return isNum(n.a) && n.a.q.sign < 0 ? { s: MINUS + fr, p: 2 } : { s: fr, p: 4.5 };
                }
                const B = pr(n.b);
                const bs = B.p < 4 && !(B.p === 3.2 && n.b.t === 'pow') ? '(' + B.s + ')' : B.s;
                if (isNum(n.a) && n.a.q.sign < 0) return { s: MINUS + qs(n.a.q.neg()) + '/' + bs, p: 2 };
                const A = pr(n.a);
                const as = A.p < 3 || (n.a.t === 'fn' && A.bare) || n.a.t === 'mul' ? (n.a.t === 'mul' && A.p >= 3 && !A.bare ? A.s : '(' + A.s + ')') : A.s;
                return { s: as + '/' + bs, p: 3 };
            }
            case 'pow': {
                if (isE(n.a)) {
                    const e = pr(n.b);
                    return { s: (H ? '<i>e</i>' : 'e') + expo(e.s.replace(/<\/?i>/g, ''), n.b), p: 4 };
                }
                if (n.a.t === 'fn' && isNum(n.b) && n.b.q.isInt && n.b.q.sign > 0 && !['sqrt', 'cbrt', 'abs'].includes(n.a.name)) {
                    const f = pr(n.a);
                    const nm = f.name;
                    return { s: nm + sup(String(n.b.q.n)) + f.rest, p: 3.2 };
                }
                const A = pr(n.a);
                const base = A.p < 5 ? '(' + A.s + ')' : A.s;
                const e = pr(n.b);
                return { s: base + expo(e.s.replace(/<\/?i>/g, ''), n.b), p: 4 };
            }
            case 'fn': {
                const arg = pr(n.a);
                if (n.name === 'abs') return { s: '|' + arg.s + '|', p: 5 };
                if ((n.name === 'sqrt' || n.name === 'cbrt') && H) {
                    return { s: `<span class="sq">${n.name === 'sqrt' ? '√' : '∛'}<span class="sq-in">${arg.s}</span></span>`, p: 4.6 };
                }
                if (n.name === 'sqrt' || n.name === 'cbrt') {
                    const r = n.name === 'sqrt' ? '√' : '∛';
                    const atom = arg.p >= 5 && n.a.t !== 'num' ? arg.s : n.a.t === 'num' && !n.a.raw ? arg.s : '(' + arg.s + ')';
                    return { s: r + atom, p: 4 };
                }
                let name = n.name;
                if (name === 'log' && n.base) {
                    const b = n.base.raw || String(n.base.v);
                    name = H ? 'log<sub>' + esc(b.replace('.', ',')) + '</sub>' : 'log' + [...b].map((c) => SUBS[c] || c).join('');
                }
                const bare = simpleArg(n.a);
                const rest = bare ? ' ' + arg.s : '(' + arg.s + ')';
                return { s: name + rest, p: 3.2, bare, name, rest };
            }
        }
        return { s: '?', p: 5 };
    }
    function wrap(n, min) {
        const r = pr(n);
        return r.p < min ? '(' + r.s + ')' : r.s;
    }
    return pr(n).s;
}

/* ---------------------------------------------------------------------
   KHẢO SÁT
   --------------------------------------------------------------------- */
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const plain = (h) =>
    h
        .replace(/<sup>\+<\/sup>/g, '⁺')
        .replace(/<sup>−<\/sup>/g, '⁻')
        .replace(/<[^>]+>/g, '')
        .replace(/&gt;/g, '>')
        .replace(/&lt;/g, '<')
        .replace(/&amp;/g, '&');
const H = (html, text) => ({ html, text: text ?? plain(html) });
const eqv = (lhs, t) => (String(t).startsWith('≈ ') ? `${lhs} ≈ ${String(t).slice(2)}` : `${lhs} = ${t}`);
const lim = (to, val, fn = '<i>y</i>') => H(`<span class="lim">lim<sub>x→${to}</sub></span> ${eqv(fn, val)}`, plain(`lim(x→${to}) ${eqv(fn, val)}`));
const ivl = (a, b, la = '(', rb = ')') => `${la}${a}; ${b}${rb}`;

function signAt(df, x) {
    const v = df(x);
    if (!isFinite(v)) return null;
    if (Math.abs(v) < 1e-12) return '0';
    return v > 0 ? '+' : '−';
}

export function analyze(src) {
    const ast = parse(src);
    const f = compile(ast);
    const fx = H(show(ast, 'html'), show(ast, 'text'));
    if (!hasX(ast)) {
        const v = f(0);
        if (!isFinite(v)) throw new ParseError('Biểu thức không xác định.');
        return constantResult(ast, f, v, fx);
    }
    let rat = null;
    const ex = [];
    try {
        rat = toRat(ast, ex);
    } catch (e) {
        if (e instanceof ParseError) throw e;
        rat = null;
    }
    const res = rat ? analyzeRational(ast, f, rat, ex) : analyzeGeneral(ast, f);
    res.fx = fx;
    return res;
}

function constantResult(ast, f, v, fx) {
    const t = nice(v).text;
    return {
        kind: 'const',
        fx,
        f,
        df: () => 0,
        steps: [
            { title: 'Tập xác định', items: [H('<i>D</i> = ℝ', 'D = ℝ')] },
            { title: 'Nhận xét', items: [H(`Hàm hằng <i>y</i> = ${t}: đồ thị là đường thẳng song song (hoặc trùng) trục hoành.`, `Hàm hằng y = ${t}.`)] }
        ],
        table: null,
        marks: { extrema: [], ox: [], oy: { x: 0, y: v, text: `(0; ${t})` }, holes: [] },
        asym: { v: [], h: [{ y: v }], o: [] },
        view: { x0: -6, x1: 6, y0: v - 4, y1: v + 4 },
        approx: false
    };
}

/* ---- giá trị chính xác của phân thức tại một nghiệm ---- */
function ratValue(r, root) {
    if (root.s) {
        try {
            const v = pevalS(r.n, root.s).div(pevalS(r.d, root.s));
            if (!v.big) return { v: v.num(), text: v.str(), exact: true };
        } catch (e) {
            /* rơi xuống tính bằng số */
        }
    }
    const v = pevalN(r.n, root.v) / pevalN(r.d, root.v);
    const n = nice(v);
    return { v, text: n.text, exact: n.exact };
}
const rootText = (r) => (r.s ? r.s.str() : nice(r.v).text);

function analyzeRational(ast, f, rat, ex) {
    const isPoly = pdeg(rat.d) === 0;
    const R = rat;
    let approx = false;
    // ---- tập xác định ----
    const exRoots = [];
    for (const p of ex) for (const r of realRootsQ(p)) if (!exRoots.some((e) => near(e.v, r.v))) exRoots.push(r);
    exRoots.sort((a, b) => a.v - b.v);
    const poles = isPoly ? [] : realRootsQ(R.d);
    for (const p of poles) if (!exRoots.some((e) => near(e.v, p.v))) exRoots.push(p);
    exRoots.sort((a, b) => a.v - b.v);
    const holes = exRoots.filter((h) => !poles.some((p) => near(p.v, h.v)));
    const exTexts = exRoots.map(rootText);
    if (exRoots.some((r) => !r.s)) approx = true;
    const domainH = exRoots.length ? H(`<i>D</i> = ℝ \\ {${exTexts.join('; ')}}`, `D = ℝ \\ {${exTexts.join('; ')}}`) : H('<i>D</i> = ℝ', 'D = ℝ');

    // ---- đạo hàm ----
    let dn, dAst;
    if (isPoly) {
        dn = pderiv(R.n);
        dAst = polyAst(dn);
    } else {
        dn = psub(pmul(pderiv(R.n), R.d), pmul(R.n, pderiv(R.d)));
        const g = pgcd(dn, R.d);
        if (!dn.length) dAst = numI(0);
        else if (pdeg(g) > 0) dAst = ratAst(ratNorm(dn, pmul(R.d, R.d)));
        else {
            // giữ mẫu dạng bình phương: (x − 1)²; tử toàn hệ số âm thì đưa dấu trừ ra ngoài
            const den = mk('pow', polyAst(R.d), numI(2));
            dAst = dn.every((c) => c.sign <= 0) && pdeg(dn) > 0 ? mk('neg', mk('div', polyAst(pneg(dn)), den)) : mk('div', polyAst(dn), den);
        }
    }
    const dR = isPoly ? { n: dn, d: [ONE] } : { n: dn, d: pmul(R.d, R.d) };
    const df = (x) => pevalN(dR.n, x) / pevalN(dR.d, x);
    const crit = realRootsQ(dn).filter((c) => !exRoots.some((e) => near(e.v, c.v)));
    if (crit.some((c) => !c.s)) approx = true;

    // ---- các điểm đặc biệt theo thứ tự ----
    const pts = [];
    for (const c of crit) {
        const val = ratValue(R, c);
        if (!val.exact) approx = true;
        pts.push({ x: c.v, xText: rootText(c), kind: 'crit0', val: { text: val.text, v: val.v } });
    }
    const limSide = (r, side) => {
        const h = 1e-6 * Math.max(1, Math.abs(r));
        const v = f(r + side * h);
        return v > 0 ? INF : NINF;
    };
    for (const p of poles) {
        const L = limSide(p.v, -1), Rr = limSide(p.v, 1);
        pts.push({ x: p.v, xText: rootText(p), kind: 'break', l: { text: L, v: L === INF ? Infinity : -Infinity }, r: { text: Rr, v: Rr === INF ? Infinity : -Infinity } });
    }
    for (const h of holes) {
        const val = ratValue(R, h);
        pts.push({ x: h.v, xText: rootText(h), kind: 'break', hole: true, l: { text: val.text, v: val.v }, r: { text: val.text, v: val.v } });
    }
    pts.sort((a, b) => a.x - b.x);

    // ---- giới hạn ở vô cực ----
    const dN = pdeg(R.n), dD = pdeg(R.d);
    const lead = R.n[dN].div(R.d[dD]);
    const infAt = (side) => {
        if (dN < dD) return { text: '0', v: 0 };
        if (dN === dD) return { text: qs(lead), v: lead.num() };
        const sgn = lead.sign * ((dN - dD) % 2 === 1 ? side : 1);
        return sgn > 0 ? { text: INF, v: Infinity } : { text: NINF, v: -Infinity };
    };
    const limL = infAt(-1), limR = infAt(1);

    // ---- bảng biến thiên ----
    const table = buildTable([{ lo: { kind: 'inf', x: -Infinity, xText: NINF, val: limL }, hi: { kind: 'inf', x: Infinity, xText: INF, val: limR }, pts }], df);

    // ---- tiệm cận ----
    const asym = { v: poles.map((p) => ({ x: p.v, text: rootText(p) })), h: [], o: [] };
    const limItems = [];
    if (isPoly) {
        limItems.push(lim('−∞', limL.text), lim('+∞', limR.text));
        limItems.push(H(holes.length ? 'Đồ thị không có tiệm cận.' : 'Đồ thị hàm đa thức không có tiệm cận.'));
    } else {
        if (dN <= dD) {
            const L = limR.text;
            limItems.push(H(`${lim('±∞', L).html} ⇒ đường thẳng <i>y</i> = ${L} là <b>tiệm cận ngang</b>.`, `${lim('±∞', L).text} ⇒ y = ${L} là tiệm cận ngang.`));
            asym.h.push({ y: limR.v });
        } else if (dN === dD + 1) {
            const q = pdivmod(R.n, R.d).q;
            const qa = H(show(polyAst(q), 'html'), show(polyAst(q), 'text'));
            limItems.push(
                H(
                    `${lim('±∞', '0', '[<i>y</i> − ' + (q.filter((c) => !c.zero).length > 1 ? '(' + qa.html + ')' : qa.html) + ']').html} ⇒ đường thẳng <i>y</i> = ${qa.html} là <b>tiệm cận xiên</b>.`,
                    `lim(x→±∞) [y − ${q.filter((c) => !c.zero).length > 1 ? '(' + qa.text + ')' : qa.text}] = 0 ⇒ y = ${qa.text} là tiệm cận xiên.`
                )
            );
            asym.o.push({ a: q[1] ? q[1].num() : 0, b: q[0] ? q[0].num() : 0, text: qa });
            limItems.unshift(lim('−∞', limL.text), lim('+∞', limR.text));
        } else {
            limItems.push(lim('−∞', limL.text), lim('+∞', limR.text), H('Đồ thị không có tiệm cận ngang hay tiệm cận xiên.'));
        }
        for (const p of pts.filter((q) => q.kind === 'break' && !q.hole)) {
            limItems.push(
                H(
                    `${lim(p.xText + '<sup>−</sup>', p.l.text).html}; ${lim(p.xText + '<sup>+</sup>', p.r.text).html} ⇒ đường thẳng <i>x</i> = ${p.xText} là <b>tiệm cận đứng</b>.`,
                    `lim(x→${p.xText}⁻) y = ${p.l.text}; lim(x→${p.xText}⁺) y = ${p.r.text} ⇒ x = ${p.xText} là tiệm cận đứng.`
                )
            );
        }
    }

    // ---- giao điểm ----
    const oxRoots = realRootsQ(R.n).filter((r) => !exRoots.some((e) => near(e.v, r.v)));
    if (oxRoots.some((r) => !r.s)) approx = true;
    const ox = oxRoots.map((r) => ({ x: r.v, text: rootText(r) }));
    const zeroOk = !exRoots.some((e) => near(e.v, 0));
    const oy = zeroOk ? { x: 0, y: f(0), text: `(0; ${ratValue(R, { v: 0, s: S.q(ZERO) }).text})` } : null;

    const dAstH = H(show(dAst, 'html'), show(dAst, 'text'));
    return finish({
        kind: isPoly ? 'poly' : 'rational',
        f,
        df,
        domainH,
        domainExtra: holes.length
            ? [H(`Với <i>x</i> ≠ ${holes.map(rootText).join('; ')}: <i>y</i> = ${show(ratAst(R), 'html')} (rút gọn).`, `Với x ≠ ${holes.map(rootText).join('; ')}: y = ${show(ratAst(R), 'text')} (rút gọn).`)]
            : [],
        deriv: dAstH,
        table,
        limItems,
        asym,
        ox,
        oy,
        holes: holes.map((h) => ({ x: h.v, y: ratValue(R, h).v })),
        approx
    });
}

/* ---------------------------------------------------------------------
   Hàm bất kỳ: tìm bằng số trên một khoảng rộng, nhận dạng giá trị đẹp
   --------------------------------------------------------------------- */
function bisect(g, a, b, it = 80) {
    let ga = g(a);
    for (let i = 0; i < it; i++) {
        const m = (a + b) / 2, gm = g(m);
        if ((ga <= 0 && gm <= 0) || (ga > 0 && gm > 0)) {
            a = m;
            ga = gm;
        } else b = m;
    }
    return (a + b) / 2;
}
const snap = (x) => {
    const n = nice(x);
    return { x, text: n.text, exact: n.exact };
};

/* giới hạn từ dãy giá trị f tại các điểm tiến dần tới điểm cần xét (mỗi bước gần hơn 10 lần) */
function seqLimit(vs) {
    const n = vs.length;
    const last = vs[n - 1];
    if (!Number.isNaN(last) && !isFinite(last)) {
        const prev = vs[n - 2];
        return !Number.isNaN(prev) && Math.sign(prev) === Math.sign(last) ? { inf: Math.sign(last) } : null;
    }
    if (vs.slice(2).some((v) => !isFinite(v))) return null;
    // hội tụ: xét các điểm vừa phải để tránh sai số làm tròn khi quá xa / quá gần
    const a = vs[7], b = vs[6], c = vs[5];
    const sc = 1 + Math.abs(a);
    if (Math.abs(a - b) <= 1e-6 * sc && Math.abs(b - c) <= 1e-4 * sc) {
        let est = a;
        const d1 = b - c, d2 = a - b;
        if (d1 !== 0) {
            const r = d2 / d1;
            if (r > 0 && r < 0.9) est = a + (d2 * r) / (1 - r);
        }
        return { v: est };
    }
    // ra vô cực (kể cả rất chậm như ln x): các hiệu liên tiếp cùng dấu và không nhỏ dần nhanh
    const w = vs.slice(4);
    const ds = w.slice(1).map((v, i) => v - w[i]);
    const s = Math.sign(ds[0]);
    if (s !== 0 && ds.every((d) => Math.sign(d) === s) && Math.abs(ds[ds.length - 1]) >= 0.4 * Math.abs(ds[0])) return { inf: s };
    return null;
}
function limText(L) {
    if (!L) return null;
    if (L.inf) return { text: L.inf > 0 ? INF : NINF, v: L.inf * Infinity };
    const n = nice(L.v, 1e-7 * Math.max(1, Math.abs(L.v)));
    let v = L.v;
    if (n.exact) {
        const e = evalNice(n.text);
        if (isFinite(e) && Math.abs(e - L.v) < 1e-6 * Math.max(1, Math.abs(L.v))) v = e;
    }
    return { text: n.text, v, exact: n.exact };
}
function limitAt(f, b, side) {
    const sc = Math.max(1, Math.abs(b));
    const vs = [];
    for (let k = 2; k <= 12; k++) vs.push(f(b + side * 10 ** -k * sc));
    return limText(seqLimit(vs));
}
function limitInf(f, side) {
    const vs = [];
    for (let k = 2; k <= 12; k++) vs.push(f(side * 10 ** k));
    return limText(seqLimit(vs));
}

/* chu kỳ (nếu hàm tuần hoàn): thử các chu kỳ quen thuộc, lấy chu kỳ nhỏ nhất đúng */
function findPeriod(f) {
    const P = Math.PI;
    const cands = [P / 4, P / 3, (2 * P) / 5, P / 2, (2 * P) / 3, P, (4 * P) / 3, 2 * P, 3 * P, 4 * P, 6 * P];
    for (const T of cands) {
        let good = 0, bad = false;
        for (let i = 0; i < 24 && !bad; i++) {
            const x = -7.31 + 0.613 * i;
            const a = f(x), b = f(x + T), c = f(x - 2 * T);
            if (!isFinite(a) && !isFinite(b) && !isFinite(c)) continue;
            if (!isFinite(a) || !isFinite(b) || !isFinite(c)) {
                bad = true;
                break;
            }
            const tol = 1e-8 * (1 + Math.abs(a));
            if (Math.abs(a - b) > tol || Math.abs(a - c) > tol) bad = true;
            else good++;
        }
        if (!bad && good >= 12) {
            // hàm hằng không tính là tuần hoàn
            const vals = [0.37, 1.91, 2.83].map((x) => f(x)).filter(isFinite);
            if (vals.length && vals.every((v) => Math.abs(v - vals[0]) < 1e-12)) return null;
            return T;
        }
    }
    return null;
}

/* tìm cực đại của |f| trên [lo; hi] (để xác định chính xác vị trí tiệm cận đứng) */
function peakAt(f, lo, hi) {
    const g = (x) => {
        const v = Math.abs(f(x));
        return Number.isNaN(v) ? Infinity : v;
    };
    for (let i = 0; i < 120 && hi - lo > 1e-15 * Math.max(1, Math.abs(lo)); i++) {
        const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618;
        if (g(m1) >= g(m2)) hi = m2;
        else lo = m1;
    }
    return (lo + hi) / 2;
}
function isPole(f, m) {
    const s = Math.max(1, Math.abs(m));
    const nearV = Math.max(Math.abs(f(m - 1e-8 * s)), Math.abs(f(m + 1e-8 * s)));
    const farV = Math.max(Math.abs(f(m - 1e-4 * s)), Math.abs(f(m + 1e-4 * s)));
    return nearV === Infinity || nearV > 30 * farV;
}

/* lấy mẫu dày trên [A; B]: các khoảng xác định, tách tại tiệm cận đứng */
function study(f, A, B) {
    const N = 12000;
    const xs = new Float64Array(N + 1), fs = new Float64Array(N + 1);
    for (let i = 0; i <= N; i++) {
        xs[i] = A + ((B - A) * i) / N;
        fs[i] = f(xs[i]);
    }
    const ok = (i) => isFinite(fs[i]);
    const runs = [];
    let s = -1;
    for (let i = 0; i <= N; i++) {
        if (ok(i) && s < 0) s = i;
        if ((!ok(i) || i === N) && s >= 0) {
            runs.push([s, ok(i) ? i : i - 1]);
            s = -1;
        }
    }
    const ivs = [];
    let poles = 0;
    for (const [a, b] of runs) {
        let st = a, lp = null;
        for (let i = a + 1; i < b; i++) {
            const v = Math.abs(fs[i]);
            if (v < 25 || v < Math.abs(fs[i - 1]) || v < Math.abs(fs[i + 1])) continue;
            const m = peakAt(f, xs[i - 1], xs[i + 1]);
            if (!isPole(f, m)) continue;
            const cut = xs[i] < m ? i : i - 1;
            ivs.push({ a: st, b: cut, lp, rp: m });
            st = cut + 1;
            lp = m;
            poles++;
            i = st;
        }
        ivs.push({ a: st, b, lp, rp: null });
    }
    return { xs, fs, N, poles, ivs: ivs.filter((iv) => iv.b > iv.a) };
}

/* các điểm tới hạn: y' đổi dấu (tìm chính xác bằng chia đôi), y' không xác định,
   hoặc y' chạm 0 mà không đổi dấu (x³, x + sin x…) */
function findCrit(st, df) {
    const out = [];
    const touch = [];
    for (const { a, b } of st.ivs) {
        const ds = [];
        for (let i = a; i <= b; i++) ds.push(df(st.xs[i]));
        let prev = null, px = null;
        for (let i = a; i <= b; i++) {
            const x = st.xs[i];
            const d = ds[i - a];
            if (!isFinite(d)) {
                if (i > a && i < b) out.push({ x, u: true });
                prev = null;
                continue;
            }
            const sg = d > 0 ? 1 : d < 0 ? -1 : 0;
            if (sg === 0) {
                if (i > a && i < b && ds[i - a - 1] !== 0 && ds[i - a + 1] !== 0) out.push({ x, u: false });
            } else if (prev !== null && prev !== 0 && sg !== prev) {
                const c = bisect((t) => df(t), px, x, 90);
                const dc = df(c);
                out.push({ x: c, u: !(isFinite(dc) && Math.abs(dc) < 1e-5 * (1 + Math.abs(df(px)) + Math.abs(df(x)))) });
            } else if (i > a && i < b) {
                // cực tiểu cục bộ của |y'| sát 0 mà không đổi dấu
                const l = Math.abs(ds[i - a - 1]), r = Math.abs(ds[i - a + 1]), m0 = Math.abs(d);
                if (m0 <= l && m0 < r && isFinite(l) && isFinite(r) && l + r > 1e-9) {
                    let lo = st.xs[i - 1], hi = st.xs[i + 1];
                    for (let k = 0; k < 100; k++) {
                        const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618;
                        if (Math.abs(df(m1)) <= Math.abs(df(m2))) hi = m2;
                        else lo = m1;
                    }
                    const c = (lo + hi) / 2;
                    if (Math.abs(df(c)) < 1e-7 * (1 + l + r) && Math.abs(df(c)) < 1e-3 * (l + r)) touch.push({ x: c, u: false });
                }
            }
            prev = sg;
            px = x;
        }
    }
    const many = touch.length > 6;
    if (!many) out.push(...touch);
    out.sort((p, q) => p.x - q.x);
    const res = out.filter((p, i) => i === 0 || Math.abs(p.x - out[i - 1].x) > 1e-7);
    res.touchMany = many;
    return res;
}

/* tập xác định của hàm tuần hoàn dạng ℝ \ {a + kT} */
function periodicDomain(xsBreak) {
    if (!xsBreak.length) return null;
    const s = xsBreak.length > 1 ? xsBreak[1] - xsBreak[0] : null;
    if (!s || xsBreak.some((x, i) => i > 0 && Math.abs(x - xsBreak[i - 1] - s) > 1e-7)) return null;
    let b0 = xsBreak[0] % s;
    if (b0 < -1e-9) b0 += s;
    if (Math.abs(b0 - s) < 1e-9) b0 = 0;
    const st = nice(s), bt = nice(b0);
    if (!st.exact || !bt.exact) return null;
    const kS = st.text === 'π' ? 'kπ' : st.text === '2π' ? 'k2π' : /^π\/\d+$/.test(st.text) ? 'kπ/' + st.text.split('/')[1] : 'k·' + st.text;
    return (Math.abs(b0) < 1e-9 ? kS : bt.text + ' + ' + kS) + ', k ∈ ℤ';
}

function analyzeGeneral(ast, f) {
    const dAst = derivative(ast);
    const dfSym = compile(dAst);
    const df = (x) => {
        const v = dfSym(x);
        if (isFinite(v)) return v;
        // biểu thức đạo hàm không tính được (0/0 tại điểm gãy…): đạo hàm một phía bằng số
        const h = 1e-6 * Math.max(1, Math.abs(x));
        const f0 = f(x), fl = f(x - h), fr = f(x + h);
        if (!isFinite(f0) || !isFinite(fl) || !isFinite(fr)) return v;
        const dl = (f0 - fl) / h, dr = (fr - f0) / h;
        if (Math.abs(dl - dr) > 1e-3 * (1 + Math.abs(dl) + Math.abs(dr))) return NaN;
        const n = (dl + dr) / 2;
        return Math.abs(n) < 1e9 ? n : v;
    };

    // ---- chọn khoảng khảo sát ----
    let A = -40, B = 40, mode = 'wide';
    let st = study(f, A, B);
    let crit = findCrit(st, df);
    const period = findPeriod(f);
    if (period) {
        mode = 'periodic';
        [A, B] = period > 2 * Math.PI + 1e-9 ? [-period / 2, period / 2] : [-Math.PI, Math.PI];
    } else if (crit.length > 14 || st.poles > 8) {
        mode = 'osc';
        [A, B] = [-Math.PI, Math.PI];
    }
    if (mode !== 'wide') {
        st = study(f, A, B);
        crit = findCrit(st, df);
    }
    if (!st.ivs.length) throw new ParseError('Hàm số không xác định tại điểm nào trong khoảng đang xét.');
    const windowed = mode !== 'wide';

    // ---- đầu mút của từng khoảng xác định ----
    const g = (x) => (isFinite(f(x)) ? -1 : 1);
    const poleEnd = (p, side) => {
        const L = limitAt(f, p, -side);
        return { kind: 'end', closed: false, pole: true, x: p, xText: snap(p).text, val: L || { text: '?', v: NaN } };
    };
    const endAt = (i, side) => {
        // side = −1: đầu trái, +1: đầu phải
        const atEdge = (side < 0 && i === 0) || (side > 0 && i === st.N);
        if (atEdge && !windowed) {
            const L = limitInf(f, side);
            if (L) return { kind: 'inf', x: side * Infinity, xText: side < 0 ? NINF : INF, val: L };
        }
        let bnd, sb;
        if (atEdge) {
            bnd = side < 0 ? A : B;
            sb = snap(bnd);
        } else {
            const out = side < 0 ? st.xs[i - 1] : st.xs[i + 1];
            bnd = bisect(g, st.xs[i], out, 70);
            sb = snap(bnd);
            if (sb.exact) {
                const e = evalNice(sb.text);
                if (isFinite(e) && Math.abs(e - bnd) < 1e-7) bnd = e;
            }
        }
        const vAt = f(bnd);
        if (isFinite(vAt) && Math.abs(vAt) < 1e7) return { kind: 'end', closed: true, x: bnd, xText: sb.text, val: { text: nice(vAt).text, v: vAt } };
        const L = limitAt(f, bnd, -side);
        return { kind: 'end', closed: false, x: bnd, xText: sb.text, val: L || { text: '?', v: NaN } };
    };
    const parts = st.ivs.map((iv) => {
        const lo = iv.lp != null ? poleEnd(iv.lp, -1) : endAt(iv.a, -1);
        const hi = iv.rp != null ? poleEnd(iv.rp, 1) : endAt(iv.b, 1);
        const pts = crit
            .filter((c) => c.x > lo.x + 1e-9 && c.x < hi.x - 1e-9)
            .map((c) => {
                const v = f(c.x);
                return { x: c.x, xText: snap(c.x).text, kind: c.u ? 'critU' : 'crit0', val: { text: nice(v).text, v } };
            });
        return { lo, hi, pts };
    });
    // khoảng liền nhau ngăn bởi một điểm không xác định / tiệm cận đứng → cột "‖"
    const merged = [];
    for (const p of parts) {
        const prev = merged[merged.length - 1];
        if (prev && prev.hi.kind === 'end' && !prev.hi.closed && p.lo.kind === 'end' && !p.lo.closed && near(prev.hi.x, p.lo.x)) {
            prev.pts.push({ x: prev.hi.x, xText: prev.hi.xText, kind: 'break', l: prev.hi.val, r: p.lo.val });
            prev.pts.push(...p.pts);
            prev.hi = p.hi;
        } else merged.push({ lo: p.lo, hi: p.hi, pts: p.pts.slice() });
    }
    const table = buildTable(merged, df);
    const winText = `[${snap(A).text}; ${snap(B).text}]`;

    // ---- tập xác định ----
    const breaks = merged.flatMap((m) => m.pts.filter((p) => p.kind === 'break'));
    let domainH;
    const whole = merged.length === 1 && merged[0].lo.kind === 'inf' && merged[0].hi.kind === 'inf';
    if (whole) domainH = H(`<i>D</i> = ℝ${breaks.length ? ' \\ {' + breaks.map((p) => p.xText).join('; ') + '}' : ''}`);
    else if (mode === 'periodic' && merged.length === 1 && merged[0].lo.closed !== false && merged[0].hi.closed !== false && !breaks.length) domainH = H('<i>D</i> = ℝ');
    else if (mode === 'periodic') {
        const bx = [];
        if (!merged[0].lo.closed) bx.push(merged[0].lo.x);
        bx.push(...breaks.map((p) => p.x));
        if (!merged[merged.length - 1].hi.closed) bx.push(merged[merged.length - 1].hi.x);
        const pd = merged.length === 1 ? periodicDomain(bx) : null;
        domainH = pd ? H(`<i>D</i> = ℝ \\ {${pd}}`) : null;
    }
    if (!domainH) {
        const dText = merged
            .map((m) => {
                const la = m.lo.kind === 'inf' || !m.lo.closed ? '(' : '[';
                const rb = m.hi.kind === 'inf' || !m.hi.closed ? ')' : ']';
                const brk = m.pts.filter((p) => p.kind === 'break');
                return ivl(m.lo.xText, m.hi.xText, la, rb) + (brk.length ? ' \\ {' + brk.map((p) => p.xText).join('; ') + '}' : '');
            })
            .join(' ∪ ');
        domainH = H(`<i>D</i> = ${dText}` + (windowed ? ` (trên đoạn ${winText})` : ''));
    }

    // ---- giới hạn, tiệm cận ----
    const limItems = [];
    const asym = { v: [], h: [], o: [] };
    if (mode === 'periodic')
        limItems.push(H(`Hàm số tuần hoàn với chu kỳ <i>T</i> = ${snap(period).text} nên không có giới hạn khi <i>x</i> → ±∞; chỉ cần khảo sát trên đoạn ${winText}.`));
    if (mode === 'osc') limItems.push(H(`Hàm số dao động, có vô số cực trị — khảo sát trên đoạn ${winText}.`));
    const vLine = (x, xText, l, r) => {
        if (!asym.v.some((v) => near(v.x, x))) asym.v.push({ x, text: xText });
        const parts = [];
        if (l) parts.push(lim(xText + '<sup>−</sup>', l.text));
        if (r) parts.push(lim(xText + '<sup>+</sup>', r.text));
        limItems.push(H(`${parts.map((p) => p.html).join('; ')} ⇒ đường thẳng <i>x</i> = ${xText} là <b>tiệm cận đứng</b>.`, `${parts.map((p) => p.text).join('; ')} ⇒ x = ${xText} là tiệm cận đứng.`));
    };
    const isInf = (val) => val && /∞/.test(val.text);
    for (const m of merged) {
        for (const e of [m.lo, m.hi]) {
            const isLo = e === m.lo;
            if (e.kind === 'inf') {
                const to = e.x < 0 ? '−∞' : '+∞';
                limItems.push(lim(to, e.val.text));
                if (isFinite(e.val.v)) {
                    if (!asym.h.some((h) => near(h.y, e.val.v))) asym.h.push({ y: e.val.v });
                    limItems.push(H(`⇒ đường thẳng <i>y</i> = ${e.val.text} là <b>tiệm cận ngang</b> (khi <i>x</i> → ${to}).`));
                } else {
                    // tiệm cận xiên y = ax + b
                    const sd = e.x < 0 ? -1 : 1;
                    const x1 = 1e5 * sd, x2 = 1e6 * sd;
                    const a1 = f(x1) / x1, a2 = f(x2) / x2;
                    if (isFinite(a2) && Math.abs(a2 - a1) < 1e-4 * (1 + Math.abs(a2)) && Math.abs(a2) > 1e-6) {
                        const a = Math.round(a2 * 1e5) / 1e5;
                        const b1 = f(x1) - a * x1, b2 = f(x2) - a * x2;
                        if (Math.abs(b2 - b1) < 1e-3 * (1 + Math.abs(b2))) {
                            const b = Math.round(b2 * 1e4) / 1e4;
                            const na = nice(a), nb = nice(Math.abs(b));
                            if (na.exact && (nb.exact || Math.abs(b) < 1e-9)) {
                                const at = na.text === '1' ? '' : na.text === MINUS + '1' ? MINUS : na.text;
                                const tail = Math.abs(b) < 1e-9 ? '' : (b < 0 ? ' − ' : ' + ') + nb.text;
                                if (!asym.o.some((o) => near(o.a, a) && near(o.b, b))) {
                                    asym.o.push({ a, b, text: H(`${at}<i>x</i>${tail}`, `${at}x${tail}`) });
                                    limItems.push(H(`⇒ đường thẳng <i>y</i> = ${at}<i>x</i>${tail} là <b>tiệm cận xiên</b> (khi <i>x</i> → ${to}).`, `⇒ y = ${at}x${tail} là tiệm cận xiên.`));
                                }
                            }
                        }
                    }
                }
            } else if (!e.closed) {
                if (isInf(e.val)) vLine(e.x, e.xText, isLo ? null : e.val, isLo ? e.val : null);
                else if (!windowed || (e.x > A + 1e-9 && e.x < B - 1e-9)) limItems.push(lim(e.xText + (isLo ? '<sup>+</sup>' : '<sup>−</sup>'), e.val.text));
            }
        }
        for (const p of m.pts.filter((q) => q.kind === 'break')) {
            if (isInf(p.l) || isInf(p.r)) vLine(p.x, p.xText, p.l, p.r);
            else {
                const L1 = lim(p.xText + '<sup>−</sup>', p.l.text), L2 = lim(p.xText + '<sup>+</sup>', p.r.text);
                limItems.push(H(`${L1.html}; ${L2.html}`, `${L1.text}; ${L2.text}`));
            }
        }
    }
    if (!asym.v.length && !asym.h.length && !asym.o.length) limItems.push(H(windowed ? 'Đồ thị không có tiệm cận (trên đoạn đang xét).' : 'Đồ thị không có tiệm cận.'));

    // ---- giao điểm với trục hoành ----
    const ox = [];
    for (const m of merged) {
        const a = isFinite(m.lo.x) ? m.lo.x : A, b = isFinite(m.hi.x) ? m.hi.x : B;
        const n = 6000;
        let px = null, pv = null;
        for (let i = 0; i <= n; i++) {
            const x = a + ((b - a) * i) / n;
            const v = f(x);
            if (!isFinite(v)) {
                px = pv = null;
                continue;
            }
            if (v === 0) ox.push(x);
            else if (pv !== null && pv !== 0 && Math.sign(v) !== Math.sign(pv)) {
                const r = bisect(f, px, x, 90);
                if (Math.abs(f(r)) < 1e-6) ox.push(r);
            }
            px = x;
            pv = v;
        }
        for (const p of m.pts) if (p.kind !== 'break' && Math.abs(p.val.v) < 1e-10) ox.push(p.x);
        if (m.lo.kind === 'end' && m.lo.closed && Math.abs(m.lo.val.v) < 1e-10) ox.push(m.lo.x);
        if (m.hi.kind === 'end' && m.hi.closed && Math.abs(m.hi.val.v) < 1e-10) ox.push(m.hi.x);
    }
    ox.sort((p, q) => p - q);
    const oxU = ox.filter((x, i) => i === 0 || Math.abs(x - ox[i - 1]) > 1e-7).map((x) => ({ x, text: snap(x).text }));
    const y0 = f(0);
    const oy = isFinite(y0) ? { x: 0, y: y0, text: `(0; ${nice(y0).text})` } : null;

    return finish({
        kind: 'general',
        f,
        df,
        domainH,
        deriv: H(show(dAst, 'html'), show(dAst, 'text')),
        table,
        limItems,
        asym,
        ox: oxU.slice(0, 12),
        oxMany: oxU.length > 12,
        oy,
        holes: [],
        periodic: windowed,
        touchMany: crit.touchMany,
        window: windowed ? [A, B] : null
    });
}

/* đổi chữ giá trị đẹp ngược lại thành số (π/4, √2/2, 1/e, −3…) */
function evalNice(t) {
    try {
        const ast = parse(t.replace(/≈/g, '').replace(/ln /g, 'ln').trim());
        return compile(ast)(0);
    } catch (e) {
        return NaN;
    }
}

/* ---------------------------------------------------------------------
   Bảng biến thiên: cột (x, y', y) + đoạn giữa các cột (dấu y')
   --------------------------------------------------------------------- */
function buildTable(parts, df) {
    const cols = [];
    const segs = [];
    parts.forEach((part, k) => {
        if (k > 0) segs.push({ sign: 'gap' });
        const seq = [part.lo, ...part.pts, part.hi];
        seq.forEach((c, i) => {
            const col = { x: c.x, xText: c.xText, kind: c.kind, yp: '' };
            if (c.kind === 'crit0') {
                col.yp = '0';
                col.l = col.r = c.val;
            } else if (c.kind === 'critU') {
                col.yp = '‖';
                col.l = col.r = c.val;
            } else if (c.kind === 'break') {
                col.yp = '‖‖';
                col.l = c.l;
                col.r = c.r;
                col.hole = !!c.hole;
            } else if (i === 0) col.r = c.val;
            else col.l = c.val;
            if (c.kind === 'end') col.closed = c.closed;
            cols.push(col);
            if (i < seq.length - 1) {
                const a = c.x, b = seq[i + 1].x;
                let t;
                if (!isFinite(a) && !isFinite(b)) t = 0;
                else if (!isFinite(a)) t = b - 1 - Math.abs(b) * 0.5;
                else if (!isFinite(b)) t = a + 1 + Math.abs(a) * 0.5;
                else t = (a + b) / 2;
                let sg = signAt(df, t);
                if (sg === null) sg = signAt(df, a + (b - a) * 0.3) || signAt(df, a + (b - a) * 0.7) || '0';
                segs.push({ sign: sg });
            }
        });
    });
    return { cols, segs };
}

/* ---------------------------------------------------------------------
   Kết luận + các bước trình bày
   --------------------------------------------------------------------- */
function finish(r) {
    const { table } = r;
    const inc = [], dec = [], ext = [];
    // gộp các đoạn liên tiếp cùng dấu qua điểm y' = 0 không đổi dấu
    let cur = null;
    const flush = () => {
        if (cur && cur.sign === '+') inc.push(ivl(cur.a, cur.b));
        if (cur && cur.sign === '−') dec.push(ivl(cur.a, cur.b));
        cur = null;
    };
    table.segs.forEach((s, i) => {
        const L = table.cols[i], Rc = table.cols[i + 1];
        if (s.sign === 'gap') return flush();
        const contFromPrev = cur && cur.sign === s.sign && (L.kind === 'crit0' || L.kind === 'critU');
        if (contFromPrev) cur.b = Rc.xText;
        else {
            flush();
            cur = { sign: s.sign, a: L.xText, b: Rc.xText };
        }
        if (Rc.kind === 'break') flush();
    });
    flush();
    table.cols.forEach((c, i) => {
        if (c.kind !== 'crit0' && c.kind !== 'critU') return;
        const a = table.segs[i - 1], b = table.segs[i];
        if (!a || !b) return;
        if (a.sign === '+' && b.sign === '−') ext.push({ type: 'max', x: c.x, y: c.l.v, xText: c.xText, yText: c.l.text });
        if (a.sign === '−' && b.sign === '+') ext.push({ type: 'min', x: c.x, y: c.l.v, xText: c.xText, yText: c.l.text });
    });

    const zeros = table.cols.filter((c) => c.kind === 'crit0');
    const undefPts = table.cols.filter((c) => c.kind === 'critU');
    const derivItems = [H(`<i>y</i>′ = ${r.deriv.html}`, `y' = ${r.deriv.text}`)];
    if (zeros.length) {
        const xs = zeros.map((c) => eqv('<i>x</i>', c.xText));
        derivItems.push(H(`<i>y</i>′ = 0 ⇔ ${xs.join(' hoặc ')}${r.periodic ? ' (trên đoạn đang xét)' : ''}`));
    }
    if (undefPts.length) derivItems.push(H(`<i>y</i>′ không xác định tại ${undefPts.map((c) => `<i>x</i> = ${c.xText}`).join(', ')}`));
    if (!zeros.length && !undefPts.length) {
        const signs = [...new Set(table.segs.filter((s) => s.sign !== 'gap').map((s) => s.sign))];
        if (signs.length === 1 && signs[0] !== '0' && r.touchMany)
            derivItems.push(H(`<i>y</i>′ ${signs[0] === '+' ? '≥' : '≤'} 0, ∀<i>x</i> ∈ <i>D</i> (dấu bằng chỉ xảy ra tại các điểm rời rạc)`));
        else if (signs.length === 1 && signs[0] !== '0') derivItems.push(H(`<i>y</i>′ ${signs[0] === '+' ? '&gt;' : '&lt;'} 0, ∀<i>x</i> ∈ <i>D</i>`, `y' ${signs[0] === '+' ? '>' : '<'} 0, ∀x ∈ D`));
        else if (signs.length === 1) derivItems.push(H('<i>y</i>′ = 0, ∀<i>x</i> ∈ <i>D</i> (hàm hằng trên từng khoảng)'));
        else derivItems.push(H('<i>y</i>′ = 0 vô nghiệm.'));
    }

    const conc = [];
    if (inc.length) conc.push(H(`Hàm số <b>đồng biến</b> trên ${inc.length > 1 ? 'các khoảng ' : 'khoảng '}${inc.join(' và ')}.`));
    if (dec.length) conc.push(H(`Hàm số <b>nghịch biến</b> trên ${dec.length > 1 ? 'các khoảng ' : 'khoảng '}${dec.join(' và ')}.`));
    for (const e of ext) {
        if (e.type === 'max') conc.push(H(`Hàm số đạt <b>cực đại</b> tại ${eqv('<i>x</i>', e.xText)}, ${eqv('<i>y</i><sub>CĐ</sub>', e.yText)}.`, `Hàm số đạt cực đại tại ${eqv('x', e.xText)}, ${eqv('y(CĐ)', e.yText)}.`));
        else conc.push(H(`Hàm số đạt <b>cực tiểu</b> tại ${eqv('<i>x</i>', e.xText)}, ${eqv('<i>y</i><sub>CT</sub>', e.yText)}.`, `Hàm số đạt cực tiểu tại ${eqv('x', e.xText)}, ${eqv('y(CT)', e.yText)}.`));
    }
    if (!ext.length) conc.push(H('Hàm số không có cực trị' + (r.periodic ? ' trên đoạn đang xét.' : '.')));

    const graph = [];
    if (r.oy) graph.push(H(`Giao với trục <i>Oy</i>: ${r.oy.text}.`));
    else graph.push(H('Đồ thị không cắt trục <i>Oy</i> (<i>x</i> = 0 không thuộc tập xác định).'));
    if (r.ox.length) graph.push(H(`Giao với trục <i>Ox</i>: ${r.ox.map((o) => `(${o.text}; 0)`).join(', ')}${r.oxMany ? '…' : ''}${r.periodic ? ' (trên đoạn đang xét)' : ''}.`));
    else graph.push(H('Đồ thị không cắt trục <i>Ox</i>' + (r.periodic ? ' trên đoạn đang xét.' : '.')));
    if (r.holes.length) graph.push(H(`Đồ thị bị khuyết ${r.holes.length > 1 ? 'các điểm' : 'điểm'} tại ${table.cols.filter((c) => c.hole).map((c) => `<i>x</i> = ${c.xText}`).join(', ')}.`));

    r.steps = [
        { title: 'Tập xác định', items: [r.domainH, ...(r.domainExtra || [])] },
        { title: 'Đạo hàm', items: derivItems },
        { title: 'Giới hạn và tiệm cận', items: r.limItems },
        { title: 'Bảng biến thiên', items: [H('Xem bảng bên cạnh.')], table: true },
        { title: 'Kết luận', items: conc },
        { title: 'Đồ thị', items: graph }
    ];
    r.marks = { extrema: ext, ox: r.ox, oy: r.oy, holes: r.holes };
    r.view = suggestView(r);
    return r;
}

function suggestView(r) {
    // trục x: bao các điểm đặc biệt (cực trị, giao điểm, tiệm cận đứng, đầu mút)
    const xs = [0];
    for (const e of r.marks.extrema) xs.push(e.x);
    for (const o of r.ox) xs.push(o.x);
    for (const v of r.asym.v) xs.push(v.x);
    for (const c of r.table.cols) if (isFinite(c.x)) xs.push(c.x);
    let x0, x1;
    if (r.window) {
        x0 = r.window[0] - 0.4;
        x1 = r.window[1] + 0.4;
    } else {
        const lo = Math.min(...xs), hi = Math.max(...xs);
        const c = (lo + hi) / 2, half = Math.max(2, (hi - lo) / 2) * 1.45;
        x0 = c - half;
        x1 = c + half;
    }
    // trục y: các giá trị đặc biệt; hàm đơn điệu thì lấy thêm giá trị trên khung x
    const ys = [0];
    for (const e of r.marks.extrema) ys.push(e.y);
    if (r.marks.oy) ys.push(r.marks.oy.y);
    for (const h of r.asym.h) ys.push(h.y);
    for (const c of r.table.cols) for (const v of [c.l, c.r]) if (v && isFinite(v.v) && isFinite(c.x) && Math.abs(v.v) < 1e6) ys.push(v.v);
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (y1 - y0 < 2 && !r.marks.extrema.length) {
        // phần giữa khung x (bỏ 5% giá trị lớn nhất / nhỏ nhất: gần tiệm cận đứng)
        const vals = [];
        for (let i = 0; i <= 400; i++) {
            const v = r.f(x0 + (x1 - x0) * (0.25 + (0.5 * i) / 400));
            if (isFinite(v)) vals.push(v);
        }
        vals.sort((a, b) => a - b);
        if (vals.length) {
            y0 = Math.min(y0, vals[Math.floor(vals.length * 0.05)]);
            y1 = Math.max(y1, vals[Math.floor(vals.length * 0.95)]);
        }
    }
    if (y1 - y0 < 2) {
        const c = (y0 + y1) / 2;
        y0 = c - 1;
        y1 = c + 1;
    }
    const m = 0.35 * (y1 - y0) + (r.asym.v.length ? 2 : 0.5);
    return { x0, x1, y0: y0 - m, y1: y1 + m };
}
