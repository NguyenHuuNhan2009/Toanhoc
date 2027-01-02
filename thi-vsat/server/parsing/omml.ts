// Chuyển công thức Word (Office Math Markup Language — OMML) sang LaTeX để hiển thị bằng KaTeX.
// Hỗ trợ: phân số, căn, mũ/chỉ số, tích phân/tổng (n-ary), ngoặc, hệ phương trình (cases), ma trận,
// hàm (sin, log, lim...), giới hạn dưới/trên, dấu mũ/vector/gạch trên, ký hiệu tập hợp, chữ Hy Lạp...
import { attr, child, children, kids, tagOf, textOf, type XNode } from './xml.ts';

const CHAR_MAP: Record<string, string> = {
    '\u2212': '-',
    '\u00d7': '\\times ',
    '\u00b7': '\\cdot ',
    '\u22c5': '\\cdot ',
    '\u2219': '\\cdot ',
    '\u00f7': '\\div ',
    '\u00b1': '\\pm ',
    '\u2213': '\\mp ',
    '\u2264': '\\le ',
    '\u2265': '\\ge ',
    '\u2260': '\\ne ',
    '\u2248': '\\approx ',
    '\u2261': '\\equiv ',
    '\u223c': '\\sim ',
    '\u2245': '\\cong ',
    '\u221d': '\\propto ',
    '\u226a': '\\ll ',
    '\u226b': '\\gg ',
    '\u221e': '\\infty ',
    '\u2202': '\\partial ',
    '\u2207': '\\nabla ',
    '\u2208': '\\in ',
    '\u2209': '\\notin ',
    '\u220b': '\\ni ',
    '\u2282': '\\subset ',
    '\u2283': '\\supset ',
    '\u2286': '\\subseteq ',
    '\u2287': '\\supseteq ',
    '\u2284': '\\not\\subset ',
    '\u222a': '\\cup ',
    '\u2229': '\\cap ',
    '\u2205': '\\emptyset ',
    '\u2216': '\\setminus ',
    '\u2200': '\\forall ',
    '\u2203': '\\exists ',
    '\u00ac': '\\neg ',
    '\u2227': '\\wedge ',
    '\u2228': '\\vee ',
    '\u2192': '\\rightarrow ',
    '\u2190': '\\leftarrow ',
    '\u2194': '\\leftrightarrow ',
    '\u21d2': '\\Rightarrow ',
    '\u21d0': '\\Leftarrow ',
    '\u21d4': '\\Leftrightarrow ',
    '\u27f6': '\\longrightarrow ',
    '\u21a6': '\\mapsto ',
    '\u22a5': '\\perp ',
    '\u2225': '\\parallel ',
    '\u2220': '\\angle ',
    '\u25b3': '\\triangle ',
    '\u2206': '\\Delta ',
    '\u221a': '\\surd ',
    '\u2218': '\\circ ',
    '\u00b0': '^{\\circ}',
    '\u2032': "'",
    '\u2033': "''",
    '\u02b9': "'",
    '\u2026': '\\ldots ',
    '\u22ef': '\\cdots ',
    '\u22ee': '\\vdots ',
    '\u22f1': '\\ddots ',
    '\u2113': '\\ell ',
    '\u2217': '\\ast ',
    '\u27e8': '\\langle ',
    '\u27e9': '\\rangle ',
    '\u2016': '\\| ',
    '\u2223': '\\mid ',
    '\u211d': '\\mathbb{R}',
    '\u2115': '\\mathbb{N}',
    '\u2124': '\\mathbb{Z}',
    '\u211a': '\\mathbb{Q}',
    '\u2102': '\\mathbb{C}',
    '\u00a0': ' ',
    '\u2009': ' ',
    '\u200b': '',
    '{': '\\{',
    '}': '\\}',
    '%': '\\%',
    '#': '\\#',
    '$': '\\$',
    '_': '\\_',
    '&': '\\&',
    '~': '\\sim ',
    '\\': '\\backslash '
};

const GREEK = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ');
'αβγδεζηθικλμνξοπρστυφχψω'.split('').forEach((c, i) => {
    CHAR_MAP[c] = GREEK[i] === 'omicron' ? 'o' : `\\${GREEK[i]} `;
});
CHAR_MAP['ς'] = '\\varsigma ';
CHAR_MAP['ϕ'] = '\\phi ';
CHAR_MAP['φ'] = '\\varphi ';
CHAR_MAP['ε'] = '\\varepsilon ';
CHAR_MAP['ϵ'] = '\\epsilon ';
CHAR_MAP['ϑ'] = '\\vartheta ';
const CAP: Record<string, string> = { Γ: 'Gamma', Δ: 'Delta', Θ: 'Theta', Λ: 'Lambda', Ξ: 'Xi', Π: 'Pi', Σ: 'Sigma', Υ: 'Upsilon', Φ: 'Phi', Ψ: 'Psi', Ω: 'Omega' };
for (const [c, n] of Object.entries(CAP)) CHAR_MAP[c] = `\\${n} `;

const FUNCS = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh coth log ln lg exp lim max min sup inf det gcd deg arg'.split(' '));

export function mapMathChars(s: string, ctx: { inEqArr?: boolean } = {}): string {
    let out = '';
    for (const ch of s) {
        const cp = ch.codePointAt(0) ?? 0;
        if (ctx.inEqArr && ch === '&') continue; // điểm canh lề của Word trong hệ phương trình
        if (CHAR_MAP[ch] !== undefined) out += CHAR_MAP[ch];
        else if (cp >= 0x1d400 && cp <= 0x1d7ff) out += ch.normalize('NFKC'); // chữ toán học nghiêng/đậm -> chữ thường
        else if (cp >= 0x00c0 && /\p{L}/u.test(ch)) out += `\\text{${ch}}`; // chữ có dấu tiếng Việt trong công thức
        else out += ch;
    }
    return out;
}

function escapeText(s: string): string {
    return s.replace(/[\\{}$&#%_^~]/g, (c) => (c === '\\' ? '\\backslash ' : c === '^' ? '\\^{}' : c === '~' ? '\\sim ' : `\\${c}`));
}

const DELIM: Record<string, string> = {
    '(': '(',
    ')': ')',
    '[': '[',
    ']': ']',
    '{': '\\{',
    '}': '\\}',
    '|': '|',
    '\u2016': '\\|',
    '\u27e8': '\\langle',
    '\u2329': '\\langle',
    '\u27e9': '\\rangle',
    '\u232a': '\\rangle',
    '\u230a': '\\lfloor',
    '\u230b': '\\rfloor',
    '\u2308': '\\lceil',
    '\u2309': '\\rceil',
    '': '.'
};

const NARY: Record<string, string> = {
    '\u2211': '\\sum',
    '\u220f': '\\prod',
    '\u2210': '\\coprod',
    '\u222b': '\\int',
    '\u222c': '\\iint',
    '\u222d': '\\iiint',
    '\u222e': '\\oint',
    '\u22c3': '\\bigcup',
    '\u22c2': '\\bigcap',
    '\u22c1': '\\bigvee',
    '\u22c0': '\\bigwedge'
};

const ACCENT: Record<string, [string, string]> = {
    '\u0302': ['\\hat', '\\widehat'],
    '\u0303': ['\\tilde', '\\widetilde'],
    '\u0304': ['\\bar', '\\overline'],
    '\u0305': ['\\overline', '\\overline'],
    '\u00af': ['\\overline', '\\overline'],
    '\u0307': ['\\dot', '\\dot'],
    '\u0308': ['\\ddot', '\\ddot'],
    '\u030c': ['\\check', '\\check'],
    '\u0306': ['\\breve', '\\breve'],
    '\u0301': ['\\acute', '\\acute'],
    '\u0300': ['\\grave', '\\grave'],
    '\u20d7': ['\\vec', '\\overrightarrow'],
    '\u2192': ['\\vec', '\\overrightarrow'],
    '\u20d6': ['\\overleftarrow', '\\overleftarrow'],
    '\u2190': ['\\overleftarrow', '\\overleftarrow'],
    '\u20e1': ['\\overleftrightarrow', '\\overleftrightarrow']
};

interface Ctx {
    inEqArr?: boolean;
    inFunc?: boolean;
}

/** Giá trị m:val của phần tử thuộc tính con (vd m:chr trong m:naryPr) */
function prop(n: XNode | undefined, prTag: string, tag: string): string | undefined {
    const pr = child(n, prTag);
    const c = child(pr, tag);
    if (!c) return undefined;
    return attr(c, 'm:val') ?? '';
}

function isOn(v: string | undefined) {
    return v !== undefined && v !== '0' && v !== 'off' && v !== 'false';
}

function group(s: string): string {
    const t = s.trim();
    if (/^[A-Za-z0-9]$/.test(t) || /^\\[A-Za-z]+\s*$/.test(t)) return t;
    return `{${t}}`;
}

function plainLen(s: string): number {
    return s.replace(/\\[A-Za-z]+/g, 'x').replace(/[{}\s]/g, '').length;
}

function conv(nodes: XNode[], ctx: Ctx): string {
    return nodes.map((n) => node(n, ctx)).join('');
}

function arg(n: XNode | undefined, tag: string, ctx: Ctx): string {
    return conv(kids(child(n, tag)), ctx).trim();
}

function node(n: XNode, ctx: Ctx): string {
    const tag = tagOf(n);
    if (!tag || tag === '#text') return '';
    if (tag.endsWith('Pr')) return ''; // phần tử thuộc tính
    switch (tag) {
        case 'm:r': {
            const rPr = child(n, 'm:rPr');
            const normal = !!child(rPr, 'm:nor');
            const plain = attr(child(rPr, 'm:sty'), 'm:val') === 'p';
            const scr = attr(child(rPr, 'm:scr'), 'm:val');
            const raw = children(n, 'm:t')
                .map((t) => textOf(t))
                .join('') + children(n, 'w:t').map((t) => textOf(t)).join('');
            if (!raw) return '';
            const trimmed = raw.trim();
            if (FUNCS.has(trimmed) && (ctx.inFunc || plain || trimmed === 'lim' || trimmed === 'log' || trimmed === 'ln')) return `\\${trimmed} `;
            if (normal) {
                if (/^[\x20-\x7e]*$/.test(raw) && /^[\d\s.,+\-=()]*$/.test(raw)) return raw;
                return `\\text{${escapeText(raw)}}`;
            }
            const mapped = mapMathChars(raw, ctx);
            if (scr === 'double-struck') return `\\mathbb{${mapped}}`;
            if (scr === 'script') return `\\mathcal{${mapped}}`;
            if (scr === 'fraktur') return `\\mathfrak{${mapped}}`;
            return mapped;
        }
        case 'm:f': {
            const type = prop(n, 'm:fPr', 'm:type');
            const num = arg(n, 'm:num', ctx);
            const den = arg(n, 'm:den', ctx);
            if (type === 'lin') return `${group(num)}/${group(den)}`;
            if (type === 'noBar') return `\\genfrac{}{}{0pt}{}{${num}}{${den}}`;
            return `\\frac{${num}}{${den}}`;
        }
        case 'm:rad': {
            const hide = isOn(prop(n, 'm:radPr', 'm:degHide'));
            const deg = arg(n, 'm:deg', ctx);
            const e = arg(n, 'm:e', ctx);
            return hide || !deg ? `\\sqrt{${e}}` : `\\sqrt[${deg}]{${e}}`;
        }
        case 'm:sSup':
            return `${group(arg(n, 'm:e', ctx))}^{${arg(n, 'm:sup', ctx)}}`;
        case 'm:sSub':
            return `${group(arg(n, 'm:e', ctx))}_{${arg(n, 'm:sub', ctx)}}`;
        case 'm:sSubSup':
            return `${group(arg(n, 'm:e', ctx))}_{${arg(n, 'm:sub', ctx)}}^{${arg(n, 'm:sup', ctx)}}`;
        case 'm:sPre':
            return `{}_{${arg(n, 'm:sub', ctx)}}^{${arg(n, 'm:sup', ctx)}}${group(arg(n, 'm:e', ctx))}`;
        case 'm:nary': {
            const chr = prop(n, 'm:naryPr', 'm:chr');
            const op = NARY[chr === undefined ? '\u222b' : chr] ?? (chr ? mapMathChars(chr) : '\\int');
            const subHide = isOn(prop(n, 'm:naryPr', 'm:subHide'));
            const supHide = isOn(prop(n, 'm:naryPr', 'm:supHide'));
            const sub = subHide ? '' : arg(n, 'm:sub', ctx);
            const sup = supHide ? '' : arg(n, 'm:sup', ctx);
            return `${op}${sub ? `_{${sub}}` : ''}${sup ? `^{${sup}}` : ''} ${arg(n, 'm:e', ctx)}`;
        }
        case 'm:d': {
            const pr = child(n, 'm:dPr');
            const beg = child(pr, 'm:begChr') ? (attr(child(pr, 'm:begChr'), 'm:val') ?? '') : '(';
            const end = child(pr, 'm:endChr') ? (attr(child(pr, 'm:endChr'), 'm:val') ?? '') : ')';
            const sep = child(pr, 'm:sepChr') ? (attr(child(pr, 'm:sepChr'), 'm:val') ?? '') : '|';
            const es = children(n, 'm:e');
            // hệ phương trình / hệ "hoặc": { hoặc [ bao quanh m:eqArr, không có ngoặc đóng
            if (es.length === 1 && (beg === '{' || beg === '[') && end === '') {
                const arr = child(es[0], 'm:eqArr');
                if (arr && kids(es[0]).filter((k) => tagOf(k) && !tagOf(k).endsWith('Pr')).length === 1) {
                    const rows = children(arr, 'm:e').map((r) => conv(kids(r), { ...ctx, inEqArr: true }).trim());
                    if (beg === '{') return `\\begin{cases} ${rows.join(' \\\\ ')} \\end{cases}`;
                    return `\\left[ \\begin{array}{l} ${rows.join(' \\\\ ')} \\end{array} \\right.`;
                }
            }
            const inner = es.map((e) => conv(kids(e), ctx).trim()).join(sep ? ` ${sep === '|' ? '\\mid' : mapMathChars(sep)} ` : ', ');
            const l = DELIM[beg] ?? mapMathChars(beg);
            const r = DELIM[end] ?? mapMathChars(end);
            return `\\left${l} ${inner} \\right${r}`;
        }
        case 'm:eqArr': {
            const rows = children(n, 'm:e').map((r) => conv(kids(r), { ...ctx, inEqArr: true }).trim());
            return `\\begin{array}{l} ${rows.join(' \\\\ ')} \\end{array}`;
        }
        case 'm:m': {
            const rows = children(n, 'm:mr').map((r) =>
                children(r, 'm:e')
                    .map((e) => conv(kids(e), ctx).trim())
                    .join(' & ')
            );
            return `\\begin{matrix} ${rows.join(' \\\\ ')} \\end{matrix}`;
        }
        case 'm:func': {
            const name = conv(kids(child(n, 'm:fName')), { ...ctx, inFunc: true }).trim();
            return `${name} ${arg(n, 'm:e', ctx)}`;
        }
        case 'm:limLow': {
            const base = arg(n, 'm:e', { ...ctx, inFunc: true });
            const lim = arg(n, 'm:lim', ctx);
            if (/^\\(lim|max|min|sup|inf)\s*$/.test(base)) return `${base.trim()}_{${lim}} `;
            return `\\underset{${lim}}{${base}}`;
        }
        case 'm:limUpp':
            return `\\overset{${arg(n, 'm:lim', ctx)}}{${arg(n, 'm:e', ctx)}}`;
        case 'm:acc': {
            const chr = prop(n, 'm:accPr', 'm:chr');
            const e = arg(n, 'm:e', ctx);
            const [one, wide] = ACCENT[chr === undefined ? '\u0302' : chr] ?? ['\\hat', '\\widehat'];
            return `${plainLen(e) > 1 ? wide : one}{${e}}`;
        }
        case 'm:bar':
            return prop(n, 'm:barPr', 'm:pos') === 'top' ? `\\overline{${arg(n, 'm:e', ctx)}}` : `\\underline{${arg(n, 'm:e', ctx)}}`;
        case 'm:groupChr': {
            const chr = prop(n, 'm:groupChrPr', 'm:chr');
            const pos = prop(n, 'm:groupChrPr', 'm:pos');
            const e = arg(n, 'm:e', ctx);
            if (chr === '\u23de' || (pos === 'top' && (chr === undefined || chr === '\u23de'))) return `\\overbrace{${e}}`;
            if (chr === '\u2192' || chr === '\u27f6') return pos === 'top' ? `\\overset{${e}}{\\longrightarrow}` : `\\underset{${e}}{\\longrightarrow}`;
            return `\\underbrace{${e}}`;
        }
        case 'm:borderBox':
            return `\\boxed{${arg(n, 'm:e', ctx)}}`;
        case 'm:phant':
            return prop(n, 'm:phantPr', 'm:show') === '0' ? `\\phantom{${arg(n, 'm:e', ctx)}}` : arg(n, 'm:e', ctx);
        case 'w:r':
            return mapMathChars(children(n, 'w:t').map((t) => textOf(t)).join(''), ctx);
        default:
            return conv(kids(n), ctx);
    }
}

/** Chuyển một phần tử m:oMath thành LaTeX */
export function ommlToLatex(oMath: XNode): string {
    return conv(kids(oMath), {})
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([}^_])/g, '$1')
        .trim();
}
