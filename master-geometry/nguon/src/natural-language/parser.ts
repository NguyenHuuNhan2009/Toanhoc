// Trợ lý nhập đề (luật, KHÔNG dùng AI): đọc đề bài tiếng Việt → dữ kiện có cấu trúc.
// Nguyên tắc: chỉ dùng những gì đề nêu; dữ kiện thiếu được đánh dấu "minh họa" và hiển thị rõ để sửa;
// dữ kiện không đọc được được liệt kê là "chưa hỗ trợ" chứ không đoán.

import { evaluate } from '../geometry-core/expr';
import { BASE } from '../solids/bases';
import { defaults, TEMPLATES } from '../solids/templates';

export type FactStatus = 'used' | 'derived' | 'illustrative' | 'unsupported' | 'info';

export interface PFact {
    text: string;
    status: FactStatus;
    note?: string;
}

export type PRef = { type: 'point'; name: string } | { type: 'line'; a: string; b: string } | { type: 'plane'; pts: string[] } | { type: 'base' } | { type: 'solid'; name: string };

export type PConstruction =
    | { kind: 'midpoint'; name: string; a: string; b: string }
    | { kind: 'centroid'; name: string; pts: string[] }
    | { kind: 'project'; name: string; p: string; target: PRef }
    | { kind: 'intersect'; name: string; l1: [string, string]; l2: [string, string] }
    | { kind: 'ratio'; name: string; a: string; b: string; k: number; text: string }
    | { kind: 'center'; name: string; of: string }
    | { kind: 'coords'; name: string; x: number; y: number; z: number };

export type PQuestion = { at?: number } & (
    | { kind: 'distance'; a: PRef; b: PRef; text: string }
    | { kind: 'angle'; a: PRef; b: PRef; text: string }
    | { kind: 'volume'; of: PRef | null; text: string }
    | { kind: 'surface'; text: string }
    | { kind: 'length'; a: string; b: string; text: string }
    | { kind: 'section'; plane: PRef; text: string }
    | { kind: 'circumsphere'; text: string }
    | { kind: 'planeEq'; plane: PRef; text: string });

export interface ParsedProblem {
    raw: string;
    template: string | null;
    params: Record<string, number>;
    title: string;
    /** ký hiệu độ dài (a) nếu đề dùng đơn vị chữ */
    unit: string;
    facts: PFact[];
    constructions: PConstruction[];
    questions: PQuestion[];
    planes: { name: string; eq: [number, number, number, number] }[];
    warnings: string[];
    /** độ chắc chắn nhận dạng khối */
    recognized: boolean;
}

// ------------------------------------------------------------------ tiện ích văn bản

/** đề bài đã chuẩn hoá (cùng độ dài với bản bỏ dấu) — để trích lại văn bản gốc có dấu */
let RAW = '';
const orig = (index: number | undefined, length: number) => (index == null ? '' : RAW.slice(index, index + length).trim().replace(/[,.;]$/, ''));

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

const PRIME = "['′’]";
const NAME = `[A-Z](?:${PRIME})?(?:\\d)?`;
const NAMES_RE = new RegExp(NAME, 'g');

function names(s: string): string[] {
    return (s.match(NAMES_RE) ?? []).map((n) => n.replace(/[′’]/g, "'"));
}

/** Biểu thức độ dài: "2a", "a√3", "a căn 2", "3a/2", "4,5", "\sqrt{2}a" → số (a = 1) */
export function lengthValue(src: string): number | null {
    let s = strip(src).toLowerCase().trim();
    if (!s) return null;
    s = s
        .replace(/\\sqrt\{([^}]*)\}/g, '√($1)')
        .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)')
        .replace(/can\s*bac\s*hai\s*(cua)?/g, '√')
        .replace(/can\s*/g, '√')
        .replace(/sqrt/g, '√')
        .replace(/(\d),(\d)/g, '$1.$2')
        .replace(/\s*(cm|dm|mm|m|don vi)\b/g, '')
        .replace(/\s+/g, '');
    if (!/[0-9a]/.test(s)) return null;
    s = s.replace(/√\(?(\d+(?:\.\d+)?)\)?/g, 'sqrt($1)');
    // phép nhân ngầm: 2a, a sqrt(3), 2(…), )a
    s = s.replace(/(\d|\))(?=a|sqrt|\()/g, '$1*').replace(/a(?=\d|sqrt|\()/g, 'a*').replace(/\)(?=\d)/g, ')*');
    try {
        const v = evaluate(s, { a: 1 });
        return Number.isFinite(v) && v > 0 ? v : null;
    } catch {
        return null;
    }
}

const LEN = `((?:\\d+(?:[.,]\\d+)?)?\\s*a?\\s*(?:(?:√|\\\\sqrt|can(?:\\s*bac\\s*hai(?:\\s*cua)?)?)\\s*\\{?\\(?\\s*\\d+(?:[.,]\\d+)?\\s*\\)?\\}?)?\\s*a?(?:\\s*\\/\\s*\\d+(?:[.,]\\d+)?)?(?:\\s*(?:cm|dm|mm|m)\\b)?)`;
const EQ = `\\s*(?:(?:=|bang|la|co do dai(?: bang)?|dai)\\s*)?`;

function readLen(t: string, label: string): { v: number; text: string } | null {
    const re = new RegExp(`(?<![A-Za-z'])${label}(?![A-Za-z'])${EQ}${LEN}`, 'g');
    for (const m of t.matchAll(re)) {
        if (!m[1] || !m[1].trim()) continue;
        const v = lengthValue(m[1]);
        if (v) return { v, text: orig(m.index, m[0].length) || m[0].trim() };
    }
    return null;
}

const deg = Math.PI / 180;

// ------------------------------------------------------------------ đọc đề

export function parseProblem(raw: string): ParsedProblem {
    RAW = raw.normalize('NFC').replace(/\s+/g, ' ').replace(/[′’]/g, "'");
    // chữ hoa đầu câu → chữ thường (giữ nguyên tên điểm như SA, ABCD)
    const T = strip(RAW).replace(/(^|[.!?:;]\s*)([A-Z])(?=[a-z])/g, (_m, p: string, c: string) => p + c.toLowerCase());
    const t = T.toLowerCase();
    const P: ParsedProblem = { raw, template: null, params: {}, title: 'Bài toán', unit: '', facts: [], constructions: [], questions: [], planes: [], warnings: [], recognized: false };
    const usesA = /(canh|bang|=|la)\s*\d*\s*a\b|\ba\s*(√|can|\\sqrt)|\d\s*a\b|\ba\/\d/.test(t);
    if (usesA) P.unit = 'a';
    const fact = (text: string, status: FactStatus, note?: string) => P.facts.push({ text, status, note });

    // ---------------- nhận dạng khối
    const solidName = T.match(new RegExp(`(${NAME}(?:${NAME})*)\\.(${NAME}(?:${NAME})+)`));
    if (/tu dien deu/.test(t)) {
        P.template = 'tetra-regular';
        P.title = 'Tứ diện đều';
        const e = readLen(t, 'canh') ?? readLen(t, 'co canh');
        P.params.a = e?.v ?? 1;
        fact(`Tứ diện đều, cạnh ${e ? e.text : 'a'}`, e ? 'used' : 'illustrative', e ? undefined : 'Không thấy độ dài cạnh: dùng a = 1');
    } else if (/tu dien/.test(t) && /doi mot vuong goc/.test(t)) {
        P.template = 'tetra-trirect';
        P.title = 'Tứ diện vuông';
        const nm = T.match(/tu dien\s+([A-Z]{4})/i)?.[1] ?? 'OABC';
        const o = nm[0];
        P.params.lbl = o === 'O' ? 0 : 1;
        const L = o === 'O' ? ['O', 'A', 'B', 'C'] : ['A', 'B', 'C', 'D'];
        const ks = ['a', 'b', 'c'];
        for (let i = 1; i <= 3; i++) {
            const r = readLen(T, `${L[0]}${L[i]}`) ?? readLen(T, `${L[i]}${L[0]}`);
            P.params[ks[i - 1]] = r?.v ?? [1, 1.5, 2][i - 1];
            fact(r ? r.text : `${L[0]}${L[i]} (chưa cho)`, r ? 'used' : 'illustrative', r ? undefined : 'Giá trị minh họa');
        }
        fact(`${L[0]}${L[1]}, ${L[0]}${L[2]}, ${L[0]}${L[3]} đôi một vuông góc`, 'used');
    } else if (/lap phuong/.test(t)) {
        P.template = 'cube';
        P.title = 'Hình lập phương';
        const e = readLen(t, 'canh') ?? readLen(t, 'co canh');
        P.params.a = e?.v ?? 1;
        fact(`Hình lập phương cạnh ${e ? e.text.replace(/^.*?(=|bang|la)\s*/, '') : 'a'}`, e ? 'used' : 'illustrative');
    } else if (/hinh hop chu nhat|khoi hop chu nhat/.test(t)) {
        P.template = 'cuboid';
        P.title = 'Hình hộp chữ nhật';
        const ab = readLen(T, 'AB') ?? readLen(t, 'chieu dai');
        const ad = readLen(T, 'AD') ?? readLen(T, 'BC') ?? readLen(t, 'chieu rong');
        const aa = readLen(T, "AA'") ?? readLen(t, 'chieu cao') ?? readLen(t, 'canh ben');
        const dims = t.match(new RegExp(`(?:ba )?kich thuoc(?: lan luot)?(?: la| bang)?\\s*${LEN}\\s*[,;]\\s*${LEN}\\s*(?:,|;|va)\\s*${LEN}`));
        if (dims) {
            P.params.a = lengthValue(dims[1]) ?? 1;
            P.params.b = lengthValue(dims[2]) ?? 1;
            P.params.c = lengthValue(dims[3]) ?? 1;
            fact(dims[0], 'used');
        } else {
            P.params.a = ab?.v ?? 2;
            P.params.b = ad?.v ?? 1.5;
            P.params.c = aa?.v ?? 1;
            for (const [r, nm] of [
                [ab, 'AB'],
                [ad, 'AD'],
                [aa, "AA'"]
            ] as const)
                fact(r ? r.text : `${nm} (chưa cho)`, r ? 'used' : 'illustrative', r ? undefined : 'Giá trị minh họa');
        }
    } else if (/lang tru/.test(t)) {
        parsePrism(T, t, P, fact);
    } else if (/hinh chop|khoi chop/.test(t) && !/non/.test(t)) {
        parsePyramid(T, t, P, fact, solidName);
    } else if (/non cut/.test(t)) {
        P.template = 'cone-frustum';
        P.title = 'Hình nón cụt';
        const R = readLen(t, 'ban kinh (?:day )?lon') ?? readLen(T, 'R');
        const r = readLen(t, 'ban kinh (?:day )?(?:nho|be)') ?? readLen(T, 'r');
        const h = readLen(t, 'chieu cao') ?? readLen(T, 'h');
        P.params = { R: R?.v ?? 3, r: r?.v ?? 1.5, h: h?.v ?? 3 };
        fact(R ? R.text : 'R (chưa cho)', R ? 'used' : 'illustrative');
        fact(r ? r.text : 'r (chưa cho)', r ? 'used' : 'illustrative');
        fact(h ? h.text : 'h (chưa cho)', h ? 'used' : 'illustrative');
    } else if (/hinh non|khoi non/.test(t)) {
        parseCone(T, t, P, fact);
    } else if (/hinh tru|khoi tru/.test(t)) {
        P.template = 'cylinder';
        P.title = 'Hình trụ';
        let r = readLen(t, 'ban kinh(?: day)?(?: r)?') ?? readLen(T, 'r');
        let h = readLen(t, 'chieu cao(?: h)?') ?? readLen(T, 'h') ?? readLen(t, 'duong sinh(?: l)?');
        const sq = t.match(new RegExp(`thiet dien qua truc la (?:mot )?hinh vuong(?: co)? canh${EQ}${LEN}`));
        if (sq && lengthValue(sq[1])) {
            const x = lengthValue(sq[1])!;
            r = { v: x / 2, text: sq[0] };
            h = { v: x, text: sq[0] };
            fact(sq[0], 'derived', `r = ${fmt(x / 2)}, h = ${fmt(x)}`);
        } else {
            fact(r ? r.text : 'bán kính (chưa cho)', r ? 'used' : 'illustrative');
            fact(h ? h.text : 'chiều cao (chưa cho)', h ? 'used' : 'illustrative');
        }
        P.params = { r: r?.v ?? 2, h: h?.v ?? 4 };
    } else if (/mat cau|khoi cau|hinh cau/.test(t)) {
        P.template = 'sphere';
        P.title = 'Mặt cầu';
        const R = readLen(t, 'ban kinh(?: r)?') ?? readLen(T, 'R');
        const d = readLen(t, 'duong kinh');
        P.params.R = R?.v ?? (d ? d.v / 2 : 3);
        fact(R ? R.text : d ? `${d.text} → R = ${fmt(d.v / 2)}` : 'bán kính (chưa cho)', R ? 'used' : d ? 'derived' : 'illustrative');
    }

    // ---------------- tọa độ Oxyz: A(1;2;3)
    const coordRe = new RegExp(`(${NAME})\\s*\\(\\s*(-?\\d+(?:[.,]\\d+)?)\\s*[;,]\\s*(-?\\d+(?:[.,]\\d+)?)\\s*[;,]\\s*(-?\\d+(?:[.,]\\d+)?)\\s*\\)`, 'g');
    let cm: RegExpExecArray | null;
    const coordPts: string[] = [];
    while ((cm = coordRe.exec(T))) {
        const nm = cm[1].replace(/[′’]/g, "'");
        if (coordPts.includes(nm)) continue;
        coordPts.push(nm);
        P.constructions.push({ kind: 'coords', name: nm, x: Number(cm[2].replace(',', '.')), y: Number(cm[3].replace(',', '.')), z: Number(cm[4].replace(',', '.')) });
        fact(`${nm}(${cm[2]}; ${cm[3]}; ${cm[4]})`, 'used');
    }
    if (coordPts.length && !P.template) {
        P.title = 'Bài toán tọa độ Oxyz';
        P.recognized = true;
    }
    // mặt phẳng theo phương trình (P): x + 2y - z + 3 = 0
    const planeRe = /\(([A-Z]|alpha|beta|α|β)\)\s*:\s*([-+0-9xyz.,\s]+)=\s*0/g;
    let pm: RegExpExecArray | null;
    while ((pm = planeRe.exec(T))) {
        const eq = planeCoeffs(pm[2]);
        if (eq) {
            P.planes.push({ name: `(${pm[1]})`, eq });
            fact(`Mặt phẳng (${pm[1]}): ${pm[2].trim()} = 0`, 'used');
        }
    }

    // ---------------- phép dựng điểm
    parseConstructions(T, t, P, fact);
    // ---------------- câu hỏi
    parseQuestions(T, t, P);

    if (P.template) P.recognized = true;
    if (!P.recognized) P.warnings.push('Chưa nhận dạng được loại hình. Hãy chọn hình trong thư viện hoặc viết rõ hơn (ví dụ: "hình chóp tứ giác đều S.ABCD cạnh đáy a, chiều cao 2a").');
    return P;
}

function fmt(x: number): string {
    return (Math.round(x * 1000) / 1000).toString().replace('.', ',');
}

function planeCoeffs(s: string): [number, number, number, number] | null {
    const src = s.replace(/\s+/g, '').replace(/,/g, '.');
    const re = /([+-]?)(\d*(?:\.\d+)?)([xyz]?)/g;
    const c: Record<string, number> = { x: 0, y: 0, z: 0, '': 0 };
    let m: RegExpExecArray | null;
    let any = false;
    while ((m = re.exec(src))) {
        if (!m[0]) {
            re.lastIndex++;
            continue;
        }
        const sign = m[1] === '-' ? -1 : 1;
        const n = m[2] === '' ? 1 : Number(m[2]);
        if (m[2] === '' && m[3] === '') continue;
        c[m[3]] += sign * n;
        any = true;
    }
    if (!any || (c.x === 0 && c.y === 0 && c.z === 0)) return null;
    return [c.x, c.y, c.z, c['']];
}

type FactFn = (text: string, status: FactStatus, note?: string) => void;

// ------------------------------------------------------------------ đáy

function parseBase(T: string, t: string, P: ParsedProblem, fact: FactFn, triangleDefault: boolean) {
    const day = t.match(/day(?: [a-z']{2,6})? la (?:mot |cac )?([^,.;]*)/);
    const kind = day?.[1] ?? '';
    let base: number = triangleDefault ? BASE.TRI_EQUI : BASE.SQUARE;
    if (/tam giac deu/.test(t) && (!kind || /tam giac deu/.test(kind))) base = BASE.TRI_EQUI;
    if (/vuong can tai b/.test(kind) || (/tam giac vuong can tai b/.test(t) && !kind)) base = BASE.TRI_RIGHT_B;
    else if (/vuong can tai a/.test(kind) || (/tam giac vuong can tai a/.test(t) && !kind)) base = BASE.TRI_RIGHT_A;
    else if (/vuong tai b/.test(kind) || /tam giac vuong tai b/.test(t)) base = BASE.TRI_RIGHT_B;
    else if (/vuong tai a/.test(kind) || /tam giac vuong tai a/.test(t)) base = BASE.TRI_RIGHT_A;
    else if (/can tai a/.test(kind)) base = BASE.TRI_ISO;
    else if (/tam giac deu/.test(kind)) base = BASE.TRI_EQUI;
    else if (/tam giac/.test(kind)) base = BASE.TRI_GENERAL;
    else if (/hinh vuong/.test(kind)) base = BASE.SQUARE;
    else if (/chu nhat/.test(kind)) base = BASE.RECT;
    else if (/hinh thoi/.test(kind)) base = BASE.RHOMBUS;
    else if (/binh hanh/.test(kind)) base = BASE.PARA;
    else if (/thang vuong/.test(kind)) base = BASE.TRAP_RIGHT;
    else if (/thang can/.test(kind)) base = BASE.TRAP_ISO;
    else if (/luc giac/.test(kind)) {
        base = BASE.REGULAR;
        P.params.n = 6;
    }
    P.params.base = base;
    const vuongCan = /vuong can/.test(kind) || /vuong can/.test(t);
    // kích thước
    const side = readLen(t, 'canh day') ?? readLen(t, 'co canh') ?? readLen(t, 'canh');
    const AB = readLen(T, 'AB') ?? readLen(T, 'BA');
    const AC = readLen(T, 'AC') ?? readLen(T, 'CA');
    const BC = readLen(T, 'BC') ?? readLen(T, 'CB');
    const AD = readLen(T, 'AD') ?? readLen(T, 'DA');
    const DC = readLen(T, 'CD') ?? readLen(T, 'DC');
    const angBAD = t.match(/goc ?(?:bad|abc|bac|\\widehat\{bad\})\s*(?:=|bang)\s*(\d+)/);
    const used = (r: { text: string } | null) => r && fact(r.text, 'used');
    switch (base) {
        case BASE.TRI_EQUI:
        case BASE.SQUARE:
        case BASE.REGULAR: {
            const r = side ?? AB;
            P.params.a = r?.v ?? 1;
            if (r) used(r);
            else fact('Cạnh đáy (chưa cho)', 'illustrative', 'Dùng a = 1');
            break;
        }
        case BASE.TRI_RIGHT_A: {
            P.params.a = AB?.v ?? side?.v ?? 1;
            P.params.b = AC?.v ?? (vuongCan ? P.params.a : 1.5);
            if (AB) used(AB);
            else if (side) used(side);
            if (AC) used(AC);
            else if (!vuongCan) fact('AC (chưa cho)', 'illustrative');
            if (vuongCan) fact('Tam giác vuông cân tại A ⇒ AB = AC', 'derived');
            break;
        }
        case BASE.TRI_RIGHT_B: {
            P.params.a = AB?.v ?? side?.v ?? 1;
            P.params.b = BC?.v ?? (vuongCan ? P.params.a : AC && AB ? Math.sqrt(Math.max(0.01, AC.v ** 2 - AB.v ** 2)) : 1.5);
            if (AB) used(AB);
            else if (side) used(side);
            if (BC) used(BC);
            else if (AC && AB) fact(`${AC.text} ⇒ BC = √(AC² − AB²) = ${fmt(P.params.b)}`, 'derived');
            else if (!vuongCan) fact('BC (chưa cho)', 'illustrative');
            if (vuongCan) fact('Tam giác vuông cân tại B ⇒ BA = BC', 'derived');
            break;
        }
        case BASE.TRI_ISO:
            P.params.a = BC?.v ?? 1;
            P.params.b = AB?.v ?? AC?.v ?? 1.2;
            used(BC);
            used(AB ?? AC);
            break;
        case BASE.TRI_GENERAL:
            P.params.a = AB?.v ?? 1;
            P.params.b = AC?.v ?? 1.2;
            P.params.ang = angBAD ? Number(angBAD[1]) : 60;
            used(AB);
            used(AC);
            break;
        case BASE.RECT:
        case BASE.PARA:
            P.params.a = AB?.v ?? side?.v ?? 1.5;
            P.params.b = AD?.v ?? BC?.v ?? 1;
            used(AB ?? side);
            used(AD ?? BC);
            if (!AD && !BC) fact('AD (chưa cho)', 'illustrative');
            if (base === BASE.PARA) P.params.ang = angBAD ? Number(angBAD[1]) : 60;
            break;
        case BASE.RHOMBUS: {
            P.params.a = side?.v ?? AB?.v ?? 1;
            used(side ?? AB);
            if (angBAD) {
                P.params.ang = Number(angBAD[1]);
                fact(angBAD[0], 'used');
            } else if (AC) {
                // AC² = 2a²(1 + cos BAD) với đường chéo AC đối diện góc ABC
                const a = P.params.a;
                const cosv = AC.v ** 2 / (2 * a * a) - 1;
                P.params.ang = (Math.acos(Math.max(-1, Math.min(1, cosv))) * 180) / Math.PI;
                fact(`${AC.text} ⇒ góc BAD = ${fmt(P.params.ang)}°`, 'derived');
            } else {
                P.params.ang = 60;
                fact('Góc của hình thoi (chưa cho)', 'illustrative', 'Dùng 60°');
            }
            break;
        }
        case BASE.TRAP_RIGHT:
        case BASE.TRAP_ISO:
            P.params.a = AB?.v ?? 2;
            P.params.b = DC?.v ?? 1;
            P.params.bh = AD?.v ?? 1;
            used(AB);
            used(DC);
            used(AD);
            break;
    }
    if (day && /tam giac|hinh|giac/.test(kind)) fact(orig(day.index, day[0].length), 'used');
}


// ------------------------------------------------------------------ hình chóp

function parsePyramid(T: string, t: string, P: ParsedProblem, fact: FactFn, solidName: RegExpMatchArray | null) {
    P.template = 'pyramid';
    const deu = /chop (tam giac|tu giac|luc giac|ngu giac)? ?deu/.test(t);
    const triangle = /chop tam giac/.test(t) || (solidName ? names(solidName[2]).length === 3 : false);
    if (/chop luc giac deu/.test(t)) {
        P.params.base = BASE.REGULAR;
        P.params.n = 6;
        const s = readLen(t, 'canh day') ?? readLen(t, 'canh');
        P.params.a = s?.v ?? 1;
        if (s) fact(s.text, 'used');
    } else if (deu) {
        P.params.base = triangle ? BASE.TRI_EQUI : BASE.SQUARE;
        const s = readLen(t, 'canh day') ?? readLen(T, 'AB') ?? readLen(t, 'canh');
        P.params.a = s?.v ?? 1;
        if (s) fact(s.text, 'used');
        else fact('Cạnh đáy (chưa cho)', 'illustrative', 'Dùng a = 1');
    } else parseBase(T, t, P, fact, triangle);
    P.title = deu ? (triangle ? 'Hình chóp tam giác đều' : /luc giac/.test(t) ? 'Hình chóp lục giác đều' : 'Hình chóp tứ giác đều') : 'Hình chóp';
    if (deu) fact('Chóp đều: chân đường cao là tâm đáy', 'used');

    // chân đường cao
    P.params.foot = 0;
    const saPerp = /sa\s*(?:vuong goc|⊥|\\perp|_\|_)\s*(?:voi\s*)?(?:mat phang\s*)?(?:\(?\s*day|\(abcd?\)|\(abc\)|mat day)/.test(t) || /sa\s*(?:vuong goc|⊥)\s*(?:voi\s*)?\(/.test(t);
    const faceFoot = /\(sab\)\s*(?:vuong goc|⊥)\s*(?:voi\s*)?(?:mat phang\s*)?(?:\(?day|\(abc)/.test(t) || /(sab|tam giac sab)[a-z ,]*nam trong mat phang vuong goc (?:voi )?(?:mat phang )?(?:day|\(abc)/.test(t) || /hinh chieu (?:vuong goc )?cua (?:dinh )?s (?:len|tren|xuong) (?:mat phang )?(?:\(abcd?\)|day|mat day) la trung diem (?:cua )?(?:canh )?ab/.test(t);
    const projCenter = /hinh chieu (?:vuong goc )?cua (?:dinh )?s (?:len|tren|xuong) (?:mat phang )?(?:\(abcd?\)|day|mat day) la (?:trong tam|tam|giao diem)/.test(t);
    if (saPerp) {
        P.params.foot = 1;
        fact('SA ⟂ mặt đáy', 'used');
    } else if (faceFoot) {
        P.params.foot = 2;
        fact('(SAB) ⟂ đáy ⇒ chân đường cao là trung điểm H của AB', 'used');
    } else if (projCenter) {
        P.params.foot = 0;
        fact('Hình chiếu của S lên đáy là tâm đáy', 'used');
    }

    // chiều cao
    const pyr = (h: number) => {
        P.params.h = h;
    };
    const tmp = { ...P.params, h: 1 };
    const geom = pyramidGeom(tmp);
    const sa = readLen(T, 'SA');
    const height = readLen(t, 'chieu cao(?: cua (?:hinh|khoi) chop)?') ?? readLen(T, 'SO') ?? readLen(T, 'SH');
    const lateral = readLen(t, 'canh ben');
    const angLine = t.match(/goc (?:giua )?(?:canh ben |duong thang )?s([a-d])\s*(?:va|voi)\s*(?:mat phang\s*)?(?:\(?\s*day|mat day|\(abcd?\))[a-z ]*?(?:bang|=|la)\s*(\d+(?:[.,]\d+)?)/);
    const angFace = t.match(/goc (?:giua )?(?:mat (?:phang|ben)\s*)?\(s([a-d])([a-d])\)\s*(?:va|voi)\s*(?:mat phang\s*)?(?:\(?\s*day|mat day|\(abcd?\))[a-z ]*?(?:bang|=|la)\s*(\d+(?:[.,]\d+)?)/);
    const angLatReg = t.match(/canh ben (?:tao voi|hop voi) (?:mat )?(?:phang )?day (?:mot )?goc (?:bang )?(\d+(?:[.,]\d+)?)/);
    const angFaceReg = t.match(/mat ben (?:tao voi|hop voi) (?:mat )?(?:phang )?day (?:mot )?goc (?:bang )?(\d+(?:[.,]\d+)?)/);
    const sabEq = /tam giac sab (?:la tam giac )?deu/.test(t);
    if (P.params.foot === 1 && sa) {
        pyr(sa.v);
        fact(sa.text, 'used');
    } else if (height) {
        pyr(height.v);
        fact(height.text, 'used');
    } else if (P.params.foot === 2 && sabEq) {
        pyr((P.params.a * Math.sqrt(3)) / 2);
        fact('Tam giác SAB đều ⇒ SH = AB·√3/2', 'derived', `h = ${fmt(P.params.h)}`);
    } else if (lateral && P.params.foot === 0) {
        const R = geom.distHV[1];
        if (lateral.v > R) {
            pyr(Math.sqrt(lateral.v ** 2 - R ** 2));
            fact(`${lateral.text} ⇒ h = √(cạnh bên² − R²) = ${fmt(P.params.h)}`, 'derived');
        } else P.warnings.push('Cạnh bên không lớn hơn bán kính đường tròn ngoại tiếp đáy: không tồn tại hình chóp');
    } else if (angLine) {
        const i = 'abcd'.indexOf(angLine[1]) + 1;
        const phi = Number(angLine[2].replace(',', '.'));
        const d = geom.distHV[i];
        if (d > 1e-9 && phi > 0 && phi < 90) {
            pyr(d * Math.tan(phi * deg));
            fact(`Góc giữa S${angLine[1].toUpperCase()} và đáy bằng ${phi}° ⇒ h = H${angLine[1].toUpperCase()}·tan ${phi}° = ${fmt(P.params.h)}`, 'derived');
        } else P.warnings.push('Không dùng được dữ kiện góc giữa cạnh bên và đáy (chân đường cao trùng đỉnh đó)');
    } else if (angFace) {
        const i = 'abcd'.indexOf(angFace[1]) + 1,
            j = 'abcd'.indexOf(angFace[2]) + 1;
        const phi = Number(angFace[3].replace(',', '.'));
        const d = distPointSeg2(geom.H, geom.V[i], geom.V[j]);
        if (d > 1e-9 && phi > 0 && phi < 90) {
            pyr(d * Math.tan(phi * deg));
            fact(`Góc giữa (S${angFace[1].toUpperCase()}${angFace[2].toUpperCase()}) và đáy bằng ${phi}° ⇒ h = d(H, ${angFace[1].toUpperCase()}${angFace[2].toUpperCase()})·tan ${phi}° = ${fmt(P.params.h)}`, 'derived');
        } else P.warnings.push('Không dùng được dữ kiện góc giữa mặt bên và đáy');
    } else if (angLatReg) {
        const phi = Number(angLatReg[1].replace(',', '.'));
        pyr(geom.distHV[1] * Math.tan(phi * deg));
        fact(`Cạnh bên tạo với đáy góc ${phi}° ⇒ h = R·tan ${phi}° = ${fmt(P.params.h)}`, 'derived');
    } else if (angFaceReg) {
        const phi = Number(angFaceReg[1].replace(',', '.'));
        const d = distPointSeg2(geom.H, geom.V[1], geom.V[2]);
        pyr(d * Math.tan(phi * deg));
        fact(`Mặt bên tạo với đáy góc ${phi}° ⇒ h = r·tan ${phi}° = ${fmt(P.params.h)}`, 'derived');
    } else if (sa && P.params.foot !== 1) {
        // SA cho nhưng chân đường cao không ở A: suy ra h từ |HA|
        const d = geom.distHV[1];
        if (sa.v > d) {
            pyr(Math.sqrt(sa.v ** 2 - d ** 2));
            fact(`${sa.text} ⇒ h = √(SA² − HA²) = ${fmt(P.params.h)}`, 'derived');
        }
    }
    if (P.params.h == null) {
        P.params.h = Math.max(1, (P.params.a ?? 1) * 1.2);
        fact('Chiều cao (chưa cho)', 'illustrative', `Dùng h = ${fmt(P.params.h)} — hãy sửa nếu đề có dữ kiện khác`);
    }
}

/** Hình học đáy chóp với h = 1 (để suy ra chiều cao từ góc / cạnh bên) */
function pyramidGeom(p: Record<string, number>): { V: [number, number][]; H: [number, number]; distHV: number[] } {
    const out = TEMPLATES.pyramid.build({ ...defaults(TEMPLATES.pyramid), ...p, h: 1 });
    const V = out.pts.map((q) => [q[0], q[1]] as [number, number]);
    const H: [number, number] = [out.pts[0][0], out.pts[0][1]];
    return { V, H, distHV: V.map((v) => Math.hypot(v[0] - H[0], v[1] - H[1])) };
}

function distPointSeg2(p: [number, number], a: [number, number], b: [number, number]): number {
    // khoảng cách tới ĐƯỜNG THẲNG ab
    const vx = b[0] - a[0],
        vy = b[1] - a[1];
    const L = Math.hypot(vx, vy) || 1;
    return Math.abs((p[0] - a[0]) * vy - (p[1] - a[1]) * vx) / L;
}


// ------------------------------------------------------------------ lăng trụ

function parsePrism(T: string, t: string, P: ParsedProblem, fact: FactFn) {
    P.template = 'prism';
    const dung = /lang tru dung|lang tru (tam giac|tu giac|luc giac)? ?deu/.test(t);
    const deu = /lang tru (tam giac|tu giac|luc giac) deu/.test(t);
    const triangle = /lang tru (dung )?tam giac/.test(t) || /ABC\.A'B'C'/.test(T) || /tam giac/.test(t);
    if (deu) {
        if (/luc giac/.test(t)) {
            P.params.base = BASE.REGULAR;
            P.params.n = 6;
        } else P.params.base = /tam giac/.test(t) ? BASE.TRI_EQUI : BASE.SQUARE;
        const s = readLen(t, 'canh day') ?? readLen(T, 'AB') ?? readLen(t, 'canh');
        P.params.a = s?.v ?? 1;
        if (s) fact(s.text, 'used');
        else fact('Cạnh đáy (chưa cho)', 'illustrative');
    } else parseBase(T, t, P, fact, triangle && !/ABCD\./.test(T));
    P.title = deu ? 'Lăng trụ đều' : dung ? 'Lăng trụ đứng' : 'Lăng trụ';
    const AA = readLen(T, "AA'") ?? readLen(t, 'canh ben');
    const height = readLen(t, 'chieu cao(?: cua (?:hinh|khoi) lang tru)?');
    const projCenter = /hinh chieu (?:vuong goc )?cua a' (?:len|tren|xuong) (?:mat phang )?(?:\(abc\)|day|mat day) (?:la|trung voi) (?:trong tam|tam)/.test(t);
    const projMid = /hinh chieu (?:vuong goc )?cua a' (?:len|tren|xuong) (?:mat phang )?(?:\(abc\)|day|mat day) (?:la|trung voi) trung diem (?:cua )?(?:canh )?bc/.test(t);
    const tilt = t.match(/canh ben (?:tao voi|hop voi) (?:mat )?(?:phang )?day (?:mot )?goc (?:bang )?(\d+(?:[.,]\d+)?)/) ?? t.match(/goc giua (?:canh ben |duong thang )?aa' va (?:mat phang )?(?:\(abc\)|day|mat day) (?:bang|=|la) (\d+(?:[.,]\d+)?)/);
    if (dung) {
        P.params.lat = 0;
        fact('Lăng trụ đứng: cạnh bên ⟂ đáy', 'used');
    } else if (projCenter) {
        P.params.lat = 2;
        fact("A' chiếu xuống tâm đáy", 'used');
    } else if (projMid) {
        P.params.lat = 3;
        fact("A' chiếu xuống trung điểm BC", 'used');
    } else if (tilt) {
        P.params.lat = 1;
        P.params.tilt = Number(tilt[1].replace(',', '.'));
        P.params.az = 30;
        fact(`Cạnh bên tạo với đáy góc ${P.params.tilt}°`, 'used', 'Hướng nghiêng (phương vị) không ảnh hưởng thể tích; dùng 30° để minh họa');
    } else {
        P.params.lat = 0;
        if (!/lang tru dung/.test(t)) fact('Đề không nói lăng trụ đứng hay xiên', 'illustrative', 'Vẽ lăng trụ đứng');
    }
    // chiều cao
    const geomFoot = (): number => {
        const out = TEMPLATES.prism.build({ ...defaults(TEMPLATES.prism), ...P.params, h: 1 });
        const n = out.pts.length / 2;
        const A = out.pts[0],
            A1 = out.pts[n];
        return Math.hypot(A1[0] - A[0], A1[1] - A[1]);
    };
    if (height) {
        P.params.h = height.v;
        fact(height.text, 'used');
    } else if (AA) {
        if (P.params.lat === 0) {
            P.params.h = AA.v;
            fact(AA.text, 'used');
        } else if (P.params.lat === 1) {
            P.params.h = AA.v * Math.sin(P.params.tilt * deg);
            fact(`${AA.text} ⇒ h = AA'·sin ${P.params.tilt}° = ${fmt(P.params.h)}`, 'derived');
        } else {
            const d = geomFoot();
            if (AA.v > d) {
                P.params.h = Math.sqrt(AA.v ** 2 - d ** 2);
                fact(`${AA.text} ⇒ h = √(AA'² − AH²) = ${fmt(P.params.h)}`, 'derived');
            } else P.warnings.push("AA' quá ngắn so với khoảng cách từ A tới hình chiếu của A'");
        }
    }
    if (P.params.h == null) {
        P.params.h = Math.max(1, (P.params.a ?? 1) * 1.4);
        fact('Chiều cao / cạnh bên (chưa cho)', 'illustrative', `Dùng h = ${fmt(P.params.h)}`);
    }
}

// ------------------------------------------------------------------ hình nón

function parseCone(T: string, t: string, P: ParsedProblem, fact: FactFn) {
    P.template = 'cone';
    P.title = 'Hình nón';
    let r = readLen(t, 'ban kinh(?: day| duong tron day)?(?: r)?') ?? readLen(T, 'r');
    let h = readLen(t, 'chieu cao(?: h)?') ?? readLen(T, 'h');
    const l = readLen(t, 'duong sinh(?: l)?') ?? readLen(T, 'l');
    const tri = t.match(new RegExp(`thiet dien qua truc la (?:mot )?tam giac deu(?: co)? canh${EQ}${LEN}`));
    const triVC = t.match(new RegExp(`thiet dien qua truc la (?:mot )?tam giac vuong can(?: co)?(?: canh huyen${EQ}${LEN})?`));
    const apex = t.match(/goc o dinh(?: cua hinh non)? (?:bang|=|la) (\d+(?:[.,]\d+)?)/);
    if (tri && lengthValue(tri[1])) {
        const x = lengthValue(tri[1])!;
        r = { v: x / 2, text: tri[0] };
        h = { v: (x * Math.sqrt(3)) / 2, text: tri[0] };
        fact(tri[0], 'derived', `r = ${fmt(x / 2)}, h = ${fmt(h.v)}`);
    } else if (triVC && triVC[1] && lengthValue(triVC[1])) {
        const x = lengthValue(triVC[1])!;
        r = { v: x / 2, text: triVC[0] };
        h = { v: x / 2, text: triVC[0] };
        fact(triVC[0], 'derived', `r = h = ${fmt(x / 2)}`);
    } else {
        if (r && !h && l && l.v > r.v) {
            h = { v: Math.sqrt(l.v ** 2 - r.v ** 2), text: l.text };
            fact(`${l.text} ⇒ h = √(l² − r²) = ${fmt(h.v)}`, 'derived');
        }
        if (!r && h && l && l.v > h.v) {
            r = { v: Math.sqrt(l.v ** 2 - h.v ** 2), text: l.text };
            fact(`${l.text} ⇒ r = √(l² − h²) = ${fmt(r.v)}`, 'derived');
        }
        if (r && !h && apex) {
            const half = (Number(apex[1].replace(',', '.')) / 2) * deg;
            h = { v: r.v / Math.tan(half), text: apex[0] };
            fact(`${apex[0]} ⇒ h = r / tan(${fmt(half / deg)}°) = ${fmt(h.v)}`, 'derived');
        }
        if (r) fact(r.text, 'used');
        else fact('Bán kính đáy (chưa cho)', 'illustrative');
        if (h && !/duong sinh|goc o dinh/.test(h.text)) fact(h.text, 'used');
        if (!h) fact('Chiều cao (chưa cho)', 'illustrative');
    }
    P.params = { r: r?.v ?? 2, h: h?.v ?? 3 };
}

// ------------------------------------------------------------------ phép dựng

function parseConstructions(T: string, t: string, P: ParsedProblem, fact: FactFn) {
    void t;
    const S = T;
    // trung điểm: "M, N lần lượt là trung điểm của SA, SB"
    const midRe = new RegExp(`((?:${NAME})(?:\\s*(?:,|va|và)\\s*${NAME})*)\\s+(?:lan luot\\s+)?la\\s+trung diem\\s+(?:cua\\s+)?(?:cac\\s+)?(?:canh\\s+|doan(?: thang)?\\s+)?((?:${NAME}${NAME})(?:\\s*(?:,|va|và)\\s*(?:canh\\s+)?${NAME}${NAME})*)`, 'g');
    let m: RegExpExecArray | null;
    while ((m = midRe.exec(S))) {
        const ps = names(m[1]);
        const segs = (m[2].match(new RegExp(`${NAME}${NAME}`, 'g')) ?? []).map((s) => names(s));
        ps.forEach((nm, i) => {
            const sg = segs[i];
            if (sg && sg.length === 2) {
                P.constructions.push({ kind: 'midpoint', name: nm, a: sg[0], b: sg[1] });
                fact(`${nm} là trung điểm của ${sg.join('')}`, 'used');
            }
        });
    }
    // trọng tâm
    const cenRe = new RegExp(`(${NAME})\\s+(?:lan luot\\s+)?la\\s+trong tam\\s+(?:cua\\s+)?(?:tam giac\\s+)?(${NAME}${NAME}${NAME})`, 'g');
    while ((m = cenRe.exec(S))) {
        P.constructions.push({ kind: 'centroid', name: names(m[1])[0], pts: names(m[2]) });
        fact(`${names(m[1])[0]} là trọng tâm tam giác ${m[2]}`, 'used');
    }
    // hình chiếu
    const projRe = new RegExp(`(${NAME})\\s+(?:lan luot\\s+)?la\\s+hinh chieu(?: vuong goc)?\\s+(?:cua\\s+)?(?:diem\\s+)?(${NAME})\\s+(?:len|tren|xuong)\\s+(?:duong thang\\s+|canh\\s+|mat phang\\s+|mat\\s+)?(\\(\\s*(?:${NAME}){3,4}\\s*\\)|(?:${NAME}){2}|day|mat day)`, 'g');
    while ((m = projRe.exec(S))) {
        const tg = m[3];
        const target: PRef = tg.startsWith('(') ? { type: 'plane', pts: names(tg) } : /day/i.test(tg) ? { type: 'base' } : { type: 'line', a: names(tg)[0], b: names(tg)[1] };
        P.constructions.push({ kind: 'project', name: names(m[1])[0], p: names(m[2])[0], target });
        fact(`${names(m[1])[0]} là hình chiếu của ${names(m[2])[0]} lên ${tg}`, 'used');
    }
    // giao điểm hai đường chéo / hai đường thẳng
    const intRe = new RegExp(`(${NAME})\\s+la\\s+giao diem\\s+(?:cua\\s+)?(?:hai duong cheo\\s+|hai duong thang\\s+|duong thang\\s+)?(${NAME}${NAME})\\s+(?:va|và)\\s+(?:duong thang\\s+)?(${NAME}${NAME})`, 'g');
    while ((m = intRe.exec(S))) {
        const a = names(m[2]),
            b = names(m[3]);
        P.constructions.push({ kind: 'intersect', name: names(m[1])[0], l1: [a[0], a[1]], l2: [b[0], b[1]] });
        fact(`${names(m[1])[0]} = ${m[2]} ∩ ${m[3]}`, 'used');
    }
    // tâm của đáy
    const tamRe = new RegExp(`(${NAME})\\s+la\\s+tam\\s+(?:cua\\s+)?(?:hinh vuong|hinh chu nhat|hinh thoi|hinh binh hanh|day|mat day|tam giac(?: deu)?)\\s*((?:${NAME}){3,4})?`, 'g');
    while ((m = tamRe.exec(S))) {
        P.constructions.push({ kind: 'center', name: names(m[1])[0], of: m[2] ?? '' });
        fact(`${names(m[1])[0]} là tâm ${m[2] ?? 'đáy'}`, 'used');
    }
    // điểm chia: "M thuộc cạnh SA sao cho SM = 2MA" | "SM = 2/3 SA" | "MA = 2MS"
    const ratRe = new RegExp(`(${NAME})\\s+(?:thuoc|nam tren|tren|la diem tren|la diem thuoc)\\s+(?:canh\\s+|doan(?: thang)?\\s+|duong thang\\s+)?(${NAME})(${NAME})\\s+(?:sao cho|thoa man|voi)\\s+([^.;]*)`, 'g');
    while ((m = ratRe.exec(S))) {
        const M = names(m[1])[0],
            A = names(m[2])[0],
            B = names(m[3])[0];
        const cond = m[4].replace(/\s+/g, '');
        const k = ratioFrom(cond, M, A, B);
        if (k != null) {
            P.constructions.push({ kind: 'ratio', name: M, a: A, b: B, k, text: m[0] });
            fact(`${M} thuộc ${A}${B}, ${m[4].trim()} ⇒ ${A}${M} = ${fmt(k)}·${A}${B}`, 'derived');
        } else fact(m[0], 'unsupported', 'Chưa đọc được tỉ số');
    }
}

/** Từ điều kiện "SM=2MA", "SM=2/3SA", "MA=2MS", "AM/AB=1/3" → k với AM = k·AB (vectơ từ A) */
function ratioFrom(cond: string, M: string, A: string, B: string): number | null {
    const num = (s: string): number | null => {
        if (!s) return 1;
        const v = lengthValue(s.replace(/a$/, ''));
        return v;
    };
    const seg = (x: string, y: string) => `(?:${x}${y}|${y}${x})`;
    const qa = (s: string) => s.replace(/'/g, "'");
    const [m, a, b] = [qa(M), qa(A), qa(B)];
    // XM = k MY
    let r = cond.match(new RegExp(`^${seg(a, m)}=([\\d.,/√]*)${seg(m, b)}`));
    if (r) {
        const k = num(r[1]);
        return k != null ? k / (1 + k) : null;
    }
    r = cond.match(new RegExp(`^${seg(b, m)}=([\\d.,/√]*)${seg(m, a)}`));
    if (r) {
        const k = num(r[1]);
        return k != null ? 1 / (1 + k) : null;
    }
    r = cond.match(new RegExp(`^${seg(a, m)}=([\\d.,/√]*)${seg(a, b)}`));
    if (r) return num(r[1]);
    r = cond.match(new RegExp(`^${seg(b, m)}=([\\d.,/√]*)${seg(a, b)}`));
    if (r) {
        const k = num(r[1]);
        return k != null ? 1 - k : null;
    }
    r = cond.match(new RegExp(`^${seg(a, m)}/${seg(a, b)}=([\\d.,/]+)`));
    if (r) return num(r[1]);
    r = cond.match(new RegExp(`^${seg(a, m)}/${seg(m, b)}=([\\d.,/]+)`));
    if (r) {
        const k = num(r[1]);
        return k != null ? k / (1 + k) : null;
    }
    return null;
}

// ------------------------------------------------------------------ câu hỏi

function ref(s: string): PRef | null {
    const x = s.trim();
    if (/^\(?\s*(?:mat\s+)?day\s*\)?$/i.test(x) || /^mat phang day$/i.test(x)) return { type: 'base' };
    if (x.startsWith('(')) {
        const ns = names(x);
        if (ns.length >= 3) return { type: 'plane', pts: ns };
        return null;
    }
    const ns = names(x);
    if (ns.length === 1) return { type: 'point', name: ns[0] };
    if (ns.length === 2) return { type: 'line', a: ns[0], b: ns[1] };
    return null;
}

function parseQuestions(T: string, t: string, P: ParsedProblem) {
    const OBJ = `(\\(\\s*(?:${NAME}){3,4}\\s*\\)|(?:${NAME}){1,2}|mat day|day|\\(day\\))`;
    const q = (re: RegExp) => [...T.matchAll(re)];
    // khoảng cách
    for (const m of q(new RegExp(`khoang cach\\s+(?:tu\\s+)?(?:diem\\s+)?${OBJ}\\s+(?:den|toi)\\s+(?:mat phang\\s+|duong thang\\s+|mat\\s+)?${OBJ}`, 'g'))) {
        const a = ref(m[1]),
            b = ref(m[2]);
        if (a && b) P.questions.push({ kind: 'distance', a, b, text: orig(m.index, m[0].length), at: m.index });
    }
    for (const m of q(new RegExp(`khoang cach\\s+giua\\s+(?:hai\\s+)?(?:duong thang\\s+|mat phang\\s+)?${OBJ}\\s+(?:va|và)\\s+(?:duong thang\\s+|mat phang\\s+)?${OBJ}`, 'g'))) {
        const a = ref(m[1]),
            b = ref(m[2]);
        if (a && b) P.questions.push({ kind: 'distance', a, b, text: orig(m.index, m[0].length), at: m.index });
    }
    // góc
    for (const m of q(new RegExp(`(?:tinh|xac dinh|tim|so do)?\\s*goc\\s+giua\\s+(?:hai\\s+)?(?:duong thang\\s+|canh ben\\s+|mat phang\\s+|mat ben\\s+)?${OBJ}\\s+(?:va|và|voi)\\s+(?:duong thang\\s+|mat phang\\s+|mat\\s+)?${OBJ}(?![^.;]*?(?:bang|=)\\s*\\d)`, 'g'))) {
        const a = ref(m[1]),
            b = ref(m[2]);
        if (a && b) P.questions.push({ kind: 'angle', a, b, text: orig(m.index, m[0].length), at: m.index });
    }
    // thể tích
    if (/the tich/.test(t)) {
        const vm = T.match(new RegExp(`the tich\\s+(?:cua\\s+)?(?:khoi\\s+)?(?:chop|tu dien|lang tru|hop|lap phuong|da dien|non|tru|cau)?\\s*((?:${NAME})+(?:\\.(?:${NAME})+)?)?`));
        const nm = vm?.[1];
        P.questions.push({ kind: 'volume', of: nm ? { type: 'solid', name: nm.replace(/[′’]/g, "'") } : null, text: vm ? orig(vm.index, vm[0].length) : 'Thể tích', at: vm?.index ?? t.indexOf('the tich') });
    }
    if (/dien tich (xung quanh|toan phan|mat cau)/.test(t)) P.questions.push({ kind: 'surface', text: 'Diện tích xung quanh / toàn phần' });
    // độ dài
    for (const m of q(new RegExp(`(?:tinh\\s+)?(?:do dai\\s+)(?:duong cheo\\s+|doan(?: thang)?\\s+|canh\\s+)?(${NAME})(${NAME})`, 'g'))) P.questions.push({ kind: 'length', a: names(m[1])[0], b: names(m[2])[0], text: orig(m.index, m[0].length), at: m.index });
    // thiết diện
    for (const m of q(new RegExp(`thiet dien[^.;]*?(?:cat boi|boi|voi)\\s+(?:mat phang\\s+)?(\\(\\s*(?:${NAME}){3}\\s*\\))`, 'g'))) {
        const r = ref(m[1]);
        if (r) P.questions.push({ kind: 'section', plane: r, text: orig(m.index, m[0].length), at: m.index });
    }
    if (/mat cau ngoai tiep/.test(t)) P.questions.push({ kind: 'circumsphere', text: 'Mặt cầu ngoại tiếp' });
    for (const m of q(new RegExp(`phuong trinh (?:tong quat\\s+)?(?:cua\\s+)?mat phang\\s+(\\(\\s*(?:${NAME}){3}\\s*\\))`, 'g'))) {
        const r = ref(m[1]);
        if (r) P.questions.push({ kind: 'planeEq', plane: r, text: orig(m.index, m[0].length), at: m.index });
    }
    P.questions.sort((x, y) => (x.at ?? 1e9) - (y.at ?? 1e9));
}
