// Phần chữ của bộ đọc đề: đưa đề bài (gõ tay, LaTeX, chép từ PDF) về một dạng thống nhất,
// và đọc các giá trị (độ dài, diện tích, thể tích theo a; góc theo độ).

/** Bỏ dấu tiếng Việt, giữ nguyên độ dài chuỗi (vị trí khớp với bản gốc) */
export function strip(s: string): string {
    let out = '';
    for (const ch of s) {
        if (ch === 'đ') out += 'd';
        else if (ch === 'Đ') out += 'D';
        else {
            const b = ch.normalize('NFD')[0];
            out += b.length === ch.length ? b : ch;
        }
    }
    return out;
}

// ------------------------------------------------------------------ LaTeX → chữ thường

const SYMBOLS: Record<string, string> = {
    perp: '⊥',
    bot: '⊥',
    parallel: '∥',
    approx: '≈',
    simeq: '≈',
    pi: 'π',
    cdot: '·',
    times: '×',
    in: ' thuộc ',
    cap: '∩',
    circ: '°',
    degree: '°',
    alpha: 'α',
    beta: 'β',
    gamma: 'γ',
    varphi: 'φ',
    phi: 'φ',
    theta: 'θ',
    Rightarrow: '⇒',
    angle: ' góc ',
    sphericalangle: ' góc ',
    measuredangle: ' góc ',
    ne: '≠',
    neq: '≠',
    le: '≤',
    leq: '≤',
    ge: '≥',
    geq: '≥',
    cos: 'cos ',
    sin: 'sin ',
    tan: 'tan ',
    cot: 'cot ',
    ldots: '…',
    dots: '…'
};
const DROP = new Set(['left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'displaystyle', 'textstyle', 'rm', 'mathrm', 'mathbf', 'mathit', 'bf', 'it', 'text', 'textbf', 'textit', 'mbox', 'operatorname', 'limits', 'nolimits', 'hfill', 'noindent', 'underline']);
const SPACES = new Set(['quad', 'qquad', 'hspace', 'vspace', 'par', 'newline', 'enspace', 'thinspace']);
const SUP: Record<string, string> = { '2': '²', '3': '³' };

/** đối số kế tiếp của một lệnh: nhóm {…}, một lệnh (kèm đối số của nó) hoặc một ký tự */
function argument(s: string, i: number): [string, number] {
    while (s[i] === ' ') i++;
    if (s[i] === '{') {
        let d = 0;
        for (let j = i; j < s.length; j++) {
            if (s[j] === '{') d++;
            else if (s[j] === '}' && --d === 0) return [s.slice(i + 1, j), j + 1];
        }
        return [s.slice(i + 1), s.length];
    }
    if (s[i] === '\\') {
        const m = /^\\[a-zA-Z]+/.exec(s.slice(i));
        if (!m) return [s.slice(i, i + 2), i + 2];
        let e = i + m[0].length;
        if (/^\\(?:d|t)?frac$/.test(m[0])) {
            e = argument(s, e)[1];
            e = argument(s, e)[1];
        } else if (/^\\(?:sqrt|widehat|hat|text|mathrm|vec|overrightarrow)$/.test(m[0])) e = argument(s, e)[1];
        return [s.slice(i, e), e];
    }
    return [s[i] ?? '', i + 1];
}

const needsParen = (x: string) => /[+\-/]/.test(x.replace(/^\(.*\)$/, ''));

function delatex(s: string): string {
    let out = '';
    let i = 0;
    while (i < s.length) {
        const c = s[i];
        if (c === '$') {
            i++;
            continue;
        }
        if (c === '~') {
            out += ' ';
            i++;
            continue;
        }
        if (c === '^' || c === '_') {
            const [raw, e] = argument(s, i + 1);
            const a = delatex(raw).trim();
            i = e;
            if (c === '^') {
                if (a === '°' || ((a === '0' || a === 'o' || a === 'O') && /\d\s*$/.test(out))) out = `${out.trimEnd()}°`;
                else if (SUP[a]) out += SUP[a];
                else if (/^'+$/.test(a)) out += a;
                else out += `^${a}`;
            } else if (/[A-Z]$/.test(out) && /^\d$/.test(a)) out += a;
            else if (/[VSdRrh]$/.test(out)) out += `(${a.replace(/^\((.*)\)$/, '$1')})`;
            else out += a;
            continue;
        }
        if (c === '{' || c === '}') {
            i++;
            continue;
        }
        if (c !== '\\') {
            out += c;
            i++;
            continue;
        }
        const m = /^\\([a-zA-Z]+)/.exec(s.slice(i));
        if (!m) {
            // \( \) \[ \] \, \; \! \% \{ …
            const n = s[i + 1] ?? '';
            out += /[,;:!\\ ]/.test(n) ? ' ' : /[()[\]]/.test(n) ? ' ' : /[{}]/.test(n) ? '' : n;
            i += 2;
            continue;
        }
        const cmd = m[1];
        i += m[0].length;
        if (/^(?:d|t|c)?frac$/.test(cmd)) {
            const [n, e1] = argument(s, i);
            const [d, e2] = argument(s, e1);
            i = e2;
            let num = delatex(n).trim(),
                den = delatex(d).trim();
            if (needsParen(num)) num = `(${num})`;
            if (needsParen(den) || /^\d+[a-z√(]/.test(den)) den = `(${den})`;
            const frac = `${num}/${den}`;
            // còn thừa số đứng sau phân số: a/2·√3
            const nx = s.slice(i).replace(/^\s+/, '');
            out += /^(?:\\sqrt|[a-z√](?![a-zà-ỹ])|[A-Z])/.test(nx) && !/^[A-Z]/.test(nx) ? `(${frac})` : frac;
            if (/^[A-Z]/.test(nx)) out += ' ';
            continue;
        }
        if (cmd === 'sqrt') {
            let root = '';
            if (s[i] === '[') {
                const j = s.indexOf(']', i);
                root = s.slice(i + 1, j);
                i = j + 1;
            }
            const [a, e] = argument(s, i);
            i = e;
            const r = delatex(a).trim();
            out += root && root !== '2' ? `${root}√(${r})` : /^\d+$/.test(r) ? `√${r}` : `√(${r})`;
            continue;
        }
        if (cmd === 'widehat' || cmd === 'hat') {
            const [a, e] = argument(s, i);
            i = e;
            out += ` góc ${delatex(a).trim()} `;
            continue;
        }
        if (cmd === 'overrightarrow' || cmd === 'vec') {
            const [a, e] = argument(s, i);
            i = e;
            out += ` vectơ ${delatex(a).trim()} `;
            continue;
        }
        if (cmd === 'begin' || cmd === 'end') {
            i = argument(s, i)[1];
            continue;
        }
        if (SYMBOLS[cmd] !== undefined) {
            out += SYMBOLS[cmd];
            continue;
        }
        if (DROP.has(cmd)) continue;
        out += SPACES.has(cmd) ? ' ' : cmd;
    }
    return out;
}

// ------------------------------------------------------------------ chuẩn hoá đề

/** các phương án A. B. C. D. của câu trắc nghiệm (không phải dữ kiện) */
const CHOICES = /\s+A\s*[.:)]\s*(?![A-Z])[^]*?\s+B\s*[.:)]\s*(?![A-Z])[^]*?\s+C\s*[.:)]\s*(?![A-Z])[^]*?\s+D\s*[.:)]\s*(?![A-Z])[^]*$/;

/** dấu mở đầu mỗi ý: ①–⑤ cho a) … e), Ⓐ–Ⓓ cho bốn phương án của câu "mệnh đề nào đúng", ➊–➎ cho 1) … 5), Ⅰ–Ⅴ cho (I) … (V) */
export const ITEM = /[①-⑤Ⓐ-Ⓓ➊-➎Ⅰ-Ⅴ]/;
const MARKS: [string, string[]][] = [
    ['①②③④⑤', ['a', 'b', 'c', 'd', 'e']],
    ['ⒶⒷⒸⒹ', ['A', 'B', 'C', 'D']],
    ['➊➋➌➍➎', ['1', '2', '3', '4', '5']],
    ['ⅠⅡⅢⅣⅤ', ['I', 'II', 'III', 'IV', 'V']]
];
export const itemName = (c: string): string => {
    for (const [marks, names] of MARKS) if (marks.includes(c)) return names[marks.indexOf(c)];
    return '';
};

/** bốn phương án theo đúng thứ tự A, B, C, D; mỗi dấu đứng sau dấu câu hoặc đầu dòng */
function choiceMarks(s: string): number[] | null {
    const at: number[] = [];
    let from = 0;
    for (const L of 'ABCD') {
        const strict = new RegExp(`(?:^|[\\n.;:?!)°]\\s*|\\s{2,})${L}\\s*[.:)]\\s`, 'g');
        const loose = new RegExp(`\\s${L}\\s*[.:)]\\s`, 'g');
        strict.lastIndex = loose.lastIndex = from;
        const m = strict.exec(s) ?? loose.exec(s);
        if (!m) return null;
        const i = m.index + m[0].lastIndexOf(L);
        at.push(i);
        from = i + 2;
    }
    return at;
}

/** câu hỏi chọn mệnh đề: các phương án là mệnh đề cần kiểm tra, không phải đáp số */
const PICK = /(?:mệnh đề|khẳng định|phát biểu|kết luận|câu)(?:\s+(?:nào|sau|dưới|đây|trên|là))*\s+(?:nào|sau|đây)\s+(?:là\s+)?(?:không\s+)?(?:đúng|sai)|(?:mệnh đề|khẳng định|phát biểu)\s+(?:đúng|sai)/i;

/** "a) … b) …", "1) … 2) …", "(I) … (II) …": mỗi ý thành một câu mở đầu bằng dấu riêng */
function numbered(s: string, names: string[], marks: string, loose: boolean): string {
    const re = new RegExp(`([.;:?!,]?)(^|\\s+)(${loose ? '\\(?' : ''})(${[...names].sort((x, y) => y.length - x.length).join('|')})\\s*\\)\\s*(?=(\\S))`, 'g');
    const hits: { at: number; end: number; p: string; k: number; upper: boolean }[] = [];
    let open = 0,
        from = 0;
    for (const m of s.matchAll(re)) {
        if (!m[1] && !m[2] && m.index) continue;
        // "(cạnh bằng a) và…": dấu ngoặc đang mở thì đây không phải số thứ tự
        for (const c of s.slice(from, m.index)) open = c === '(' ? open + 1 : c === ')' ? Math.max(0, open - 1) : c === '\n' ? 0 : open;
        from = m.index + m[0].length;
        if (open > 0 && !m[3]) {
            open--;
            continue;
        }
        if (m[4] !== names[hits.length]) continue;
        hits.push({ at: m.index, end: from, p: m[1], k: hits.length, upper: /[A-ZĐ[(√∠]/.test(m[5]) });
    }
    // một ý đứng một mình thì phải mở đầu bằng chữ hoa; "1)", "(I)" thì cần ít nhất hai ý
    if (hits.length < (loose ? 2 : 1) || (hits.length < 2 && !hits[0].upper)) return s;
    let out = '',
        i = 0;
    for (const h of hits) {
        const p = h.p === ',' ? ';' : h.p;
        out += `${s.slice(i, h.at)}${p || h.at === 0 ? p : '.'} ${[...marks][h.k]} `;
        i = h.end;
    }
    return out + s.slice(i);
}

function markItems(raw: string): string {
    // "a. Tính…", "1. Tính…" ở đầu dòng cũng là một ý
    let s = raw.replace(/(^|\n)[ ]*([a-e]|[1-5]|I{1,3}|IV|V)\s*[.)]\s+(?=[A-ZĐ[(])/g, '$1 $2) ');
    const at = choiceMarks(s);
    if (at) {
        if (PICK.test(s.slice(0, at[0]))) {
            const cut = [...at, s.length];
            s = s.slice(0, at[0]) + at.map((i, k) => `. ${'ⒶⒷⒸⒹ'[k]} ${s.slice(i + 1, cut[k + 1]).replace(/^\s*[.:)]\s*/, '')}`).join(' ');
        } else s = s.slice(0, at[0]);
    }
    return s.replace(CHOICES, ' ');
}

/** Đề bài ở dạng thống nhất (vẫn có dấu tiếng Việt, dùng để hiển thị lại dữ kiện) */
export function normalizeStatement(raw: string): string {
    let s = raw.normalize('NFC').replace(/[\u00a0\u2000-\u200b\ufeff\t]/g, ' ');
    s = delatex(s);
    s = s
        .replace(/[′’‘`´]/g, "'")
        .replace(/″/g, "''")
        .replace(/[₀-₉]/g, (d) => String(d.charCodeAt(0) - 0x2080))
        .replace(/[⟂┴⏊]/g, '⊥')
        .replace(/‖|\/\//g, '∥')
        .replace(/[º˚ᵒ]/g, '°')
        .replace(/[−–—]/g, '-')
        .replace(/[∠∡∢]/g, ' góc ')
        .replace(/∈/g, ' thuộc ');
    // phương án trắc nghiệm, số thứ tự câu
    s = markItems(s).replace(/\r?\n/g, ' ');
    s = s.replace(/^\s*(?:câu|bài|ví dụ|vd|bt)\s*\d*\s*(?:[.:)]|(?=\())\s*/i, '').replace(/^\s*[([][^)\]]*(?:\d{4}|đề|thpt|sở|chuyên)[^)\]]*[)\]]\s*/i, '');
    for (const [marks, names] of MARKS) if (names[0] !== 'A') s = numbered(s, names, marks, names[0] !== 'a');
    s = s
        .replace(/c[ăa]n(?:\s*(?:bậc|bac)\s*(?:hai|2))?(?:\s*(?:của|cua))?\s*(?=[\d(])/gi, '√')
        .replace(/sqrt\s*(?=[\d(])/g, '√')
        .replace(/√\s+(?=[\d(])/g, '√')
        .replace(/(\d)\s*(?:độ|do)(?![a-zà-ỹ])/gi, '$1°')
        .replace(/(\d)\s*\^\s*[0oO](?!\d)/g, '$1°')
        .replace(/(\d)[oO](?![a-zà-ỹA-Z\d])/g, '$1°')
        .replace(/(\d)\s+°/g, '$1°')
        .replace(/\^\s*2(?!\d)/g, '²')
        .replace(/\^\s*3(?!\d)/g, '³')
        .replace(/(^|[^a-zà-ỹ])pi(?![a-zà-ỹ])/gi, '$1π')
        .replace(/(^|[^a-zà-ỹ])mp\.?\s*(?=[(A-Z]|đáy|qua|đi|chứa|này)/gi, '$1mặt phẳng ')
        .replace(/(^|[^a-zà-ỹ])đt\.?\s+(?=[A-Z])/gi, '$1đường thẳng ')
        .replace(/(^|[^a-zà-ỹ])hcn(?![a-zà-ỹ])/gi, '$1hình chữ nhật')
        .replace(/(^|[^a-zà-ỹ])hbh(?![a-zà-ỹ])/gi, '$1hình bình hành')
        .replace(/góc\s+góc/gi, 'góc')
        // tên điểm dính vào chữ: "SAvà", "đáyABCD"
        .replace(/([A-Z]{2,}'*)(?=[a-zà-ỹ])/g, '$1 ')
        .replace(/([a-zà-ỹ])(?=[A-Z]{2,})/g, '$1 ')
        .replace(/((?:chóp|chop|diện|dien|trụ|tru|đều|deu|đứng|dung|hộp|hop|phương|phuong)\s+[A-Z]+'?)\s*\.\s*(?=[A-Z])/g, '$1.')
        .replace(/\.((?:[A-Z]'\s*){3,6})/g, (_m, g: string) => `.${g.replace(/\s+/g, '')} `)
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\s+([,;.?!])/g, '$1')
        .replace(/\s*([⊥∥])\s*/g, ' $1 ')
        .replace(/\s*=\s*/g, ' = ')
        .replace(/\s+/g, ' ')
        .trim();
    return s;
}

/** vị trí các chữ "xấp xỉ", "gần bằng", "khoảng 4,2", "≈" trong đề */
export function approxAt(S: string): [number, number][] {
    const re = /[≈≃]|(?<![a-z])(?:(?:xap xi|gan (?:bang|dung))(?: (?:la|bang))?(?![a-z])(?! nhau)|(?:vao )?khoang(?= ?\d))/g;
    return [...strip(S).toLowerCase().matchAll(re)].map((m) => [m.index, m.index + m[0].length]);
}

/** Khung chữ để dò mẫu: cùng độ dài với đề đã chuẩn hoá; chữ thường không dấu, tên điểm giữ chữ hoa */
export function skeleton(S: string): string {
    // "xấp xỉ", "gần bằng", "≈" đọc như "bằng"; chỗ nào là giá trị làm tròn thì approxAt ghi lại
    let base = strip(S);
    for (const [i, end] of approxAt(S)) base = base.slice(0, i) + (end - i < 4 ? '='.padStart(end - i) : 'bang'.padStart(end - i)) + base.slice(end);
    return base.replace(/[A-Za-z]+/g, (w, i: number) => {
        if (/[a-z]/.test(w)) return w.toLowerCase();
        // "Ở", "À"… đứng một mình: là chữ, không phải tên điểm
        for (let k = 0; k < w.length; k++) if (S[i + k] !== base[i + k]) return w.toLowerCase();
        return w;
    });
}

/** "làm tròn đến hàng phần trăm" → 2 chữ số thập phân (âm: hàng chục, hàng trăm); không nói rõ thì null */
export function roundDigits(t: string): number | null {
    const WORD: Record<string, number> = { mot: 1, hai: 2, ba: 3, bon: 4, tu: 4, nhat: 1, muoi: 1, tram: 2, nghin: 3, ngan: 3 };
    let m: RegExpExecArray | null;
    if (/hang phan (?:muoi|chuc) (?:nghin|ngan)|hang phan van/.test(t)) return 4;
    if ((m = /hang phan (muoi|tram|nghin|ngan)/.exec(t))) return WORD[m[1]];
    if ((m = /(\d|mot|hai|ba|bon) (?:chu )?so (?:le )?(?:thap phan|sau dau phay)/.exec(t))) return WORD[m[1]] ?? Number(m[1]);
    if ((m = /thap phan thu (nhat|mot|hai|ba|tu|\d)/.exec(t))) return WORD[m[1]] ?? Number(m[1]);
    if ((m = /(?:den|toi) 0[,.](0*1)(?!\d)/.exec(t))) return m[1].length;
    if (/hang don vi|so nguyen|(?:den|toi) do(?![a-z])/.test(t)) return 0;
    if (/hang chuc/.test(t)) return -1;
    if (/hang tram/.test(t)) return -2;
    return null;
}

// ------------------------------------------------------------------ giá trị

export interface Val {
    v: number;
    /** bậc của a trong biểu thức: 0 (số), 1 (độ dài), 2 (diện tích), 3 (thể tích) */
    pow: number;
    end: number;
    pi?: boolean;
    /** đã hiểu "a 3" là a√3 (dấu căn mất khi chép từ PDF) */
    lost?: boolean;
}

/** chữ cái Latinh có dấu (không gồm chữ Hy Lạp: "3πa²") */
const isWordChar = (c: string | undefined) => !!c && /[A-Za-z\u00c0-\u024f\u1ea0-\u1ef9]/.test(c);

/**
 * Đọc biểu thức độ dài / diện tích / thể tích từ vị trí i: "2a", "a√3", "(a√3)/2", "√15a", "4,5", "3πa²", "a³√2/3"…
 * unit: chữ dùng làm đơn vị độ dài. dim: bậc mong đợi (để hiểu "a3" là a³ khi đọc thể tích).
 */
export function readValue(S: string, i: number, unit = 'a', dim = 1): Val | null {
    let pi = false,
        lost = false;
    const sp = (j: number) => {
        while (S[j] === ' ') j++;
        return j;
    };
    type R = { v: number; pow: number; end: number } | null;
    const number = (j: number): R => {
        const m = /^\d+(?:[.,]\d+)?/.exec(S.slice(j));
        if (!m) return null;
        return { v: Number(m[0].replace(',', '.')), pow: 0, end: j + m[0].length };
    };
    const factor = (j: number): R => {
        const c = S[j];
        if (c === undefined) return null;
        if (/\d/.test(c)) {
            const n = number(j)!;
            // căn bậc ba: 3√(…) do \sqrt[3]{} sinh ra thì không hỗ trợ
            return n;
        }
        if (c === '√') {
            const k = sp(j + 1);
            if (S[k] === '(') {
                const e = expr(k + 1);
                if (!e || S[sp(e.end)] !== ')' || e.v < 0) return null;
                return { v: Math.sqrt(e.v), pow: e.pow / 2, end: sp(e.end) + 1 };
            }
            const n = number(k);
            return n && { v: Math.sqrt(n.v), pow: 0, end: n.end };
        }
        if (c === '(') {
            const e = expr(j + 1);
            if (!e || S[sp(e.end)] !== ')') return null;
            return { v: e.v, pow: e.pow, end: sp(e.end) + 1 };
        }
        if (c === 'π') {
            pi = true;
            return { v: Math.PI, pow: 0, end: j + 1 };
        }
        if (c === unit && !isWordChar(S[j + 1]) && !(isWordChar(S[j - 1]) && !/\d/.test(S[j - 1] ?? ''))) {
            const n = S[j + 1];
            if (n === '²') return { v: 1, pow: 2, end: j + 2 };
            if (n === '³') return { v: 1, pow: 3, end: j + 2 };
            // "a3", "a2" dính liền: số mũ bị mất khi chép
            if (dim > 1 && n === String(dim) && !/\d/.test(S[j + 2] ?? '')) return { v: 1, pow: dim, end: j + 2 };
            return { v: 1, pow: 1, end: j + 1 };
        }
        return null;
    };
    const term = (j: number): R => {
        const f0 = factor(j);
        if (!f0) return null;
        let { v, pow, end } = f0;
        let lastUnit = S[f0.end - 1] === unit;
        for (;;) {
            let k = sp(end);
            const explicit = /[·*×]/.test(S[k] ?? '') || (S[k] === '.' && /[\da√π(]/.test(S[k + 1] ?? ''));
            if (S[k] === '/') {
                const d = factor(sp(k + 1));
                if (!d || d.v === 0) break;
                v /= d.v;
                pow -= d.pow;
                end = d.end;
                lastUnit = false;
                continue;
            }
            if (explicit) k = sp(k + 1);
            const c = S[k];
            if (c === undefined) break;
            if (/\d/.test(c) && !explicit) {
                // "a 3", "2a 6/3": dấu căn mất khi chép từ PDF
                const n = number(k);
                if (!lastUnit || dim !== 1 || !n || !Number.isInteger(n.v) || n.v < 2 || Number.isInteger(Math.sqrt(n.v)) || n.v > 200) break;
                if (!/^\s*(?:[,.;:)/?]|$|(?:và|va|vuông|góc|tính|biết|gọi|thì|là|khi|với)(?![a-zà-ỹ]))/i.test(S.slice(n.end))) break;
                lost = true;
                v *= Math.sqrt(n.v);
                end = n.end;
                lastUnit = false;
                continue;
            }
            const f = factor(k);
            if (!f) break;
            v *= f.v;
            pow += f.pow;
            end = f.end;
            lastUnit = S[f.end - 1] === unit;
        }
        return { v, pow, end };
    };
    const expr = (j: number): R => {
        const t0 = term(sp(j));
        if (!t0) return null;
        let { v, pow, end } = t0;
        for (;;) {
            const k = sp(end);
            if (S[k] !== '+' && S[k] !== '-') break;
            const t = term(sp(k + 1));
            if (!t || t.pow !== pow) break;
            v += S[k] === '+' ? t.v : -t.v;
            end = t.end;
        }
        return { v, pow, end };
    };
    const r = expr(sp(i));
    if (!r || !(r.v > 0) || !Number.isFinite(r.v)) return null;
    // tên điểm liền sau (2AD): đây là hệ số, không phải giá trị
    let end = r.end;
    const u = /^\s*(?:đơn vị|đvtt|đvdt|cm|dm|mm|km|m)(?:²|³|[23](?!\d))?(?![a-zà-ỹA-Z])/i.exec(S.slice(end));
    if (u) end += u[0].length;
    return { v: r.v, pow: r.pow, end, ...(pi ? { pi } : {}), ...(lost ? { lost } : {}) };
}

/** Biểu thức độ dài: "2a", "a√3", "a căn 2", "3a/2", "4,5", "\sqrt{2}a" → số (a = 1) */
export function lengthValue(src: string): number | null {
    const s = normalizeStatement(src);
    const r = readValue(s, 0);
    return r && r.end >= s.length ? r.v : null;
}

/** các góc hay gặp bị chép thiếu dấu mũ: 60° → "600" */
const LOST_DEG: Record<number, number> = { 300: 30, 450: 45, 600: 60, 900: 90, 1200: 120, 1350: 135, 1500: 150 };

/** Đọc số đo góc (độ): "60°", "60", "600" (chép mất dấu mũ), "π/3" */
export function readDegrees(S: string, i: number): { v: number; end: number } | null {
    let j = i;
    while (S[j] === ' ') j++;
    const m = /^(\d+(?:[.,]\d+)?)(\s*°)?/.exec(S.slice(j));
    if (m) {
        let v = Number(m[1].replace(',', '.'));
        let end = j + m[0].length;
        if (!m[2]) {
            if (LOST_DEG[v]) v = LOST_DEG[v];
            const z = /^\s+0(?![\d.,])/.exec(S.slice(end));
            if (z) end += z[0].length;
        }
        return v > 0 && v <= 180 ? { v, end } : null;
    }
    const p = readValue(S, j, '\u0000');
    if (p?.pi) {
        const v = (p.v * 180) / Math.PI;
        return v > 0 && v <= 180 ? { v, end: p.end } : null;
    }
    return null;
}

/** các mốc câu: vị trí bắt đầu của câu chứa i */
export function sentenceStart(S: string, i: number): number {
    for (let j = i - 1; j >= 0; j--) if (/[.;?!]/.test(S[j]) && (S[j + 1] === ' ' || S[j + 1] === undefined)) return j + 1;
    return 0;
}
